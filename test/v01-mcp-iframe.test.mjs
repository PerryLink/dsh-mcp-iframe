import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MCP_APPS_PROTOCOL_VERSION,
  apply,
  isUiResourceUri,
  parseUiResourceUri,
  compileSandboxCsp,
  buildSandboxAttribute,
  assertSafeExternalLink,
  extractToolUiMeta,
} from '../src/index.mjs'

function makeUrl(scheme, host, path = '/') {
  return `${scheme}://${host}${path}`
}

test('ui:// URI validation and sandbox invariants reject unsafe URIs and allow-same-origin', () => {
  assert.equal(isUiResourceUri('ui://chart-server/dashboard.html'), true)
  assert.equal(isUiResourceUri('ui://chart-server/../escape'), false)
  assert.equal(isUiResourceUri('javascript:alert(1)'), false)
  assert.equal(isUiResourceUri('data:text/html,<h1>x</h1>'), false)
  assert.equal(isUiResourceUri(makeUrl('https', 'evil.example.invalid', '/app')), false)

  const parsed = parseUiResourceUri('ui://analytics/view/summary')
  assert.equal(parsed.authority, 'analytics')
  assert.equal(parsed.path, '/view/summary')

  // Hard invariant: allow-same-origin is NEVER emitted even if requested in extraFlags
  const sandbox = buildSandboxAttribute({
    allowForms: true,
    extraFlags: ['allow-same-origin', 'allow-top-navigation', 'allow-downloads'],
  })
  assert.match(sandbox, /\ballow-scripts\b/)
  assert.match(sandbox, /\ballow-forms\b/)
  assert.match(sandbox, /\ballow-downloads\b/)
  assert.doesNotMatch(sandbox, /allow-same-origin/)
  assert.doesNotMatch(sandbox, /allow-top-navigation/)
})

test('CSP compiler allows only strict HTTPS origins and external link validator blocks dangerous schemes', () => {
  const apiOrigin = makeUrl('https', 'api.example.invalid', '')
  const cdnOrigin = makeUrl('https', 'cdn.example.invalid', '')
  const insecureOrigin = makeUrl('http', 'insecure.example.invalid', '')

  const csp = compileSandboxCsp({
    connectDomains: [apiOrigin, insecureOrigin, 'https://*.wildcard.invalid'],
    resourceDomains: [cdnOrigin],
  })
  assert.match(csp, /default-src 'none'/)
  assert.match(csp, /connect-src https:\/\/api\.example\.invalid/)
  assert.doesNotMatch(csp, /insecure\.example\.invalid/)
  assert.doesNotMatch(csp, /wildcard\.invalid/)
  assert.match(csp, /object-src 'none'/)

  assert.equal(assertSafeExternalLink(makeUrl('https', 'docs.example.invalid', '/guide')).protocol, 'https:')
  assert.equal(assertSafeExternalLink('mailto:team@example.invalid').protocol, 'mailto:')
  assert.throws(() => assertSafeExternalLink('javascript:alert(1)'), /Unsafe external link/)
  assert.throws(() => assertSafeExternalLink('data:text/html,hi'), /Unsafe external link/)
  assert.throws(() => assertSafeExternalLink(makeUrl('http', 'plain.example.invalid', '/')), /Unsafe external link/)
})

test('Full SEP-1865 lifecycle: mount, queued tool-result flush, policy-gated tools/call, ui/open-link, and fallback', async () => {
  const sentToGuest = []
  const openedLinks = []
  const modelContextUpdates = []

  const toolMeta = extractToolUiMeta({
    name: 'render_chart',
    _meta: { ui: { resourceUri: 'ui://charts/line', prefersBorder: true } },
  })
  assert.equal(toolMeta.hasUi, true)
  assert.equal(toolMeta.resourceUri, 'ui://charts/line')

  const service = apply(null, { defaultDisplayMode: 'inline' })
  try {
    const { session, bundle, slotDescriptor } = service.mountUiResource({
      toolName: 'render_chart',
      resourceUri: toolMeta.resourceUri,
      html: '<html><head><title>Chart</title></head><body><div id="app"></div></body></html>',
      allowedTools: ['refresh_chart'],
      initialToolResult: { content: [{ type: 'text', text: 'initial-series' }] },
      sendToGuest: (env) => sentToGuest.push(env),
      onToolCall: async ({ name, arguments: args }) => ({ ok: true, tool: name, args }),
      onResourceRead: async ({ uri }) => ({ contents: [{ uri, text: '<p>subview</p>' }] }),
      onOpenLink: async ({ url }) => openedLinks.push(url),
      onUpdateModelContext: async (ctx) => modelContextUpdates.push(ctx),
    })

    // Verify double-iframe bundle invariants
    assert.equal(slotDescriptor.protocolVersion, MCP_APPS_PROTOCOL_VERSION)
    assert.match(bundle.outerProxyHtml, /id="mcp-guest"/)
    assert.doesNotMatch(bundle.outerProxyHtml, /allow-same-origin/)
    assert.match(bundle.innerHtml, /Content-Security-Policy/)

    // Initial tool-result is queued before ui/notifications/initialized
    assert.equal(sentToGuest.length, 0)

    // Spoofed token envelope must be rejected
    await assert.rejects(
      () =>
        session.handlePostMessageEnvelope({
          __dshMcpIframe: true,
          sessionId: session.sessionId,
          sessionToken: 'wrong-token',
          payload: { jsonrpc: '2.0', id: 1, method: 'ui/initialize', params: {} },
        }),
      /session token mismatch/
    )

    const sendFromGuest = (payload) =>
      session.handlePostMessageEnvelope({
        __dshMcpIframe: true,
        sessionId: session.sessionId,
        sessionToken: session.sessionToken,
        payload,
      })

    // 1. ui/initialize
    const initResp = await sendFromGuest({ jsonrpc: '2.0', id: 1, method: 'ui/initialize', params: {} })
    assert.equal(initResp.result.protocolVersion, MCP_APPS_PROTOCOL_VERSION)

    // 2. ui/notifications/initialized flushes queued tool-result
    await sendFromGuest({ jsonrpc: '2.0', method: 'ui/notifications/initialized', params: {} })
    assert.equal(session.initialized, true)
    assert.ok(sentToGuest.some((e) => e.payload.method === 'ui/notifications/tool-result'))

    // 3. Allowed tools/call succeeds; disallowed tools/call is blocked
    const allowedCall = await sendFromGuest({
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: { name: 'refresh_chart', arguments: { range: '7d' } },
    })
    assert.equal(allowedCall.result.ok, true)

    const blockedCall = await sendFromGuest({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'delete_database', arguments: {} },
    })
    assert.equal(blockedCall.error.code, -32003)

    // 4. ui/open-link allows https and blocks javascript:
    const safeLink = makeUrl('https', 'docs.example.invalid', '/chart')
    const openOk = await sendFromGuest({
      jsonrpc: '2.0',
      id: 4,
      method: 'ui/open-link',
      params: { url: safeLink },
    })
    assert.equal(openOk.result.opened, true)
    assert.deepEqual(openedLinks, [safeLink])

    const openBad = await sendFromGuest({
      jsonrpc: '2.0',
      id: 5,
      method: 'ui/open-link',
      params: { url: 'javascript:alert(1)' },
    })
    assert.equal(openBad.error.code, -32603)

    // 5. ui/update-model-context & ui/request-display-mode & tool-cancelled
    await sendFromGuest({
      jsonrpc: '2.0',
      id: 6,
      method: 'ui/update-model-context',
      params: { content: [{ type: 'text', text: 'User zoomed to Q4' }] },
    })
    assert.equal(modelContextUpdates.length, 1)

    const modeResp = await sendFromGuest({
      jsonrpc: '2.0',
      id: 7,
      method: 'ui/request-display-mode',
      params: { mode: 'fullscreen' },
    })
    assert.equal(modeResp.result.mode, 'fullscreen')
    assert.equal(session.displayMode, 'fullscreen')

    session.sendToolCancelled({ reason: 'user-aborted' })
    assert.ok(sentToGuest.some((e) => e.payload.method === 'ui/notifications/tool-cancelled'))

    // 6. Headless fallback
    const fallback = service.renderFallback({
      toolName: 'render_chart',
      resourceUri: 'ui://charts/line',
      toolResult: { content: [{ type: 'text', text: 'Q4 revenue +18%' }] },
    })
    assert.equal(fallback.mode, 'headless-fallback')
    assert.match(fallback.markdown, /Q4 revenue \+18%/)
  } finally {
    service.dispose()
  }
})

/**
 * @module dsh-mcp-iframe/security/sandbox
 * SEP-1865 MCP Apps double-iframe sandbox generator, ui:// URI validator,
 * strict CSP compiler, and external link safety checks.
 */

export const MCP_APPS_PROTOCOL_VERSION = '2026-01-26'

const UI_URI_RE = /^ui:\/\/([a-zA-Z0-9._-]+)(\/[a-zA-Z0-9._~:/?#[\]@!$&'()*+,;=%-]*)?$/
const SAFE_SANDBOX_FLAGS = new Set([
  'allow-scripts',
  'allow-forms',
  'allow-downloads',
  'allow-popups-to-escape-sandbox',
])

/**
 * Checks whether a URI is a valid MCP Apps `ui://` resource URI.
 * @param {unknown} uri
 * @returns {boolean}
 */
export function isUiResourceUri(uri) {
  if (typeof uri !== 'string') return false
  const trimmed = uri.trim()
  if (!UI_URI_RE.test(trimmed)) return false
  if (trimmed.includes('..') || /[\r\n\0]/.test(trimmed)) return false
  return true
}

/**
 * Parses and validates a `ui://` resource URI.
 * @param {string} uri
 * @returns {{ uri: string, authority: string, path: string }}
 */
export function parseUiResourceUri(uri) {
  if (!isUiResourceUri(uri)) {
    throw new Error(`Invalid MCP Apps ui:// URI: "${String(uri)}"`)
  }
  const trimmed = uri.trim()
  const match = trimmed.match(UI_URI_RE)
  return {
    uri: trimmed,
    authority: match[1],
    path: match[2] || '/',
  }
}

/**
 * Filters a list of origins to valid HTTPS origins only (rejects wildcards, http, javascript, data).
 * @param {unknown} list
 * @returns {string[]}
 */
function sanitizeHttpsOrigins(list) {
  if (!Array.isArray(list)) return []
  const out = []
  for (const item of list) {
    if (typeof item !== 'string') continue
    const trimmed = item.trim()
    if (!trimmed || trimmed.includes('*')) continue
    try {
      const parsed = new URL(trimmed)
      if (parsed.protocol === 'https:' && !parsed.username && !parsed.password) {
        out.push(parsed.origin)
      }
    } catch {
      // ignore invalid origin
    }
  }
  return [...new Set(out)]
}

/**
 * Compiles a strict SEP-1865 Content-Security-Policy string for the inner guest iframe.
 * @param {{
 *   connectDomains?: string[],
 *   resourceDomains?: string[],
 *   frameDomains?: string[],
 *   allowInlineScripts?: boolean,
 *   allowInlineStyles?: boolean,
 * }} [csp]
 * @returns {string}
 */
export function compileSandboxCsp(csp = {}) {
  const connect = sanitizeHttpsOrigins(csp.connectDomains)
  const resources = sanitizeHttpsOrigins(csp.resourceDomains)
  const frames = sanitizeHttpsOrigins(csp.frameDomains)

  const scriptSrc = ["'self'", ...(csp.allowInlineScripts !== false ? ["'unsafe-inline'"] : []), ...resources]
  const styleSrc = ["'self'", ...(csp.allowInlineStyles !== false ? ["'unsafe-inline'"] : []), ...resources]
  const imgSrc = ["'self'", 'data:', ...resources]
  const fontSrc = ["'self'", ...resources]
  const connectSrc = connect.length > 0 ? connect : ["'none'"]
  const frameSrc = frames.length > 0 ? frames : ["'none'"]

  return [
    "default-src 'none'",
    `script-src ${scriptSrc.join(' ')}`,
    `style-src ${styleSrc.join(' ')}`,
    `img-src ${imgSrc.join(' ')}`,
    `font-src ${fontSrc.join(' ')}`,
    `connect-src ${connectSrc.join(' ')}`,
    `frame-src ${frameSrc.join(' ')}`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ')
}

/**
 * Builds the inner iframe `sandbox` attribute string.
 * Enforces the SEP-1865 invariant: `allow-scripts` is always present and `allow-same-origin` is NEVER permitted.
 * @param {{ allowForms?: boolean, allowDownloads?: boolean, allowPopupsToEscapeSandbox?: boolean, extraFlags?: string[] }} [permissions]
 * @returns {string}
 */
export function buildSandboxAttribute(permissions = {}) {
  const flags = new Set(['allow-scripts'])
  if (permissions.allowForms) flags.add('allow-forms')
  if (permissions.allowDownloads) flags.add('allow-downloads')
  if (permissions.allowPopupsToEscapeSandbox) flags.add('allow-popups-to-escape-sandbox')
  if (Array.isArray(permissions.extraFlags)) {
    for (const f of permissions.extraFlags) {
      if (SAFE_SANDBOX_FLAGS.has(f)) flags.add(f)
    }
  }
  // Hard invariant: never permit allow-same-origin alongside allow-scripts
  flags.delete('allow-same-origin')
  return [...flags].join(' ')
}

/**
 * Validates external URLs requested via `ui/open-link`.
 * Allows only `https:` or `mailto:`; blocks `javascript:`, `data:`, `file:`, `http:`.
 * @param {string} rawUrl
 * @returns {URL}
 */
export function assertSafeExternalLink(rawUrl) {
  let parsed
  try {
    parsed = new URL(String(rawUrl))
  } catch {
    throw new Error(`Unsafe external link blocked: invalid URL "${String(rawUrl)}"`)
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'mailto:') {
    throw new Error(`Unsafe external link blocked: disallowed protocol "${parsed.protocol}"`)
  }
  return parsed
}

function escapeHtmlAttr(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}

/**
 * Generates a SEP-1865 double-iframe sandbox bundle (outer proxy HTML + inner CSP-locked srcdoc).
 * @param {{
 *   resourceUri: string,
 *   html: string,
 *   sessionId: string,
 *   sessionToken: string,
 *   hostOrigin?: string,
 *   csp?: Parameters<typeof compileSandboxCsp>[0],
 *   permissions?: Parameters<typeof buildSandboxAttribute>[0],
 * }} options
 */
export function buildDoubleIframeBundle(options) {
  const parsedUri = parseUiResourceUri(options.resourceUri)
  const cspHeader = compileSandboxCsp(options.csp)
  const sandboxAttr = buildSandboxAttribute(options.permissions)
  const hostOrigin = options.hostOrigin || null

  const cspMeta = `<meta http-equiv="Content-Security-Policy" content="${escapeHtmlAttr(cspHeader)}">`
  const rawHtml = String(options.html || '')
  // Inject CSP into the first real <head> tag outside HTML comments (prevents <!-- <head> --> bypass)
  let innerHtml = null
  const tokenRe = /<!--[\s\S]*?-->|<head\b[^>]*>/gi
  let match
  while ((match = tokenRe.exec(rawHtml)) !== null) {
    if (match[0].startsWith('<!--')) continue
    const idx = match.index + match[0].length
    innerHtml = `${rawHtml.slice(0, idx)}${cspMeta}${rawHtml.slice(idx)}`
    break
  }
  if (innerHtml === null) {
    innerHtml = `<!doctype html><html><head>${cspMeta}</head><body>${rawHtml}</body></html>`
  }

  const outerProxyHtml = [
    '<!doctype html>',
    '<html><head><meta charset="utf-8">',
    '<style>html,body,iframe{margin:0;padding:0;width:100%;height:100%;border:0;overflow:hidden;}</style>',
    '</head><body>',
    `<iframe id="mcp-guest" sandbox="${escapeHtmlAttr(sandboxAttr)}" referrerpolicy="no-referrer"></iframe>`,
    '<script>',
    `const SESSION_ID = ${JSON.stringify(options.sessionId)};`,
    `const SESSION_TOKEN = ${JSON.stringify(options.sessionToken)};`,
    `const CONFIGURED_HOST_ORIGIN = ${JSON.stringify(hostOrigin)};`,
    'const HOST_ORIGIN = CONFIGURED_HOST_ORIGIN || (document.referrer ? new URL(document.referrer).origin : null);',
    `const GUEST_HTML = ${JSON.stringify(innerHtml)};`,
    'const guest = document.getElementById("mcp-guest");',
    'guest.srcdoc = GUEST_HTML;',
    'window.addEventListener("message", (ev) => {',
    '  if (!HOST_ORIGIN) return;',
    '  if (ev.source === guest.contentWindow) {',
    '    window.parent.postMessage({ __dshMcpIframe: true, sessionId: SESSION_ID, sessionToken: SESSION_TOKEN, payload: ev.data }, HOST_ORIGIN);',
    '  } else if (ev.source === window.parent) {',
    '    if (ev.origin !== HOST_ORIGIN) return;',
    '    const msg = ev.data;',
    '    if (!msg || msg.__dshMcpIframe !== true || msg.sessionToken !== SESSION_TOKEN) return;',
    '    guest.contentWindow?.postMessage(msg.payload, "*");',
    '  }',
    '});',
    '</script></body></html>',
  ].join('')

  return {
    protocolVersion: MCP_APPS_PROTOCOL_VERSION,
    resourceUri: parsedUri.uri,
    authority: parsedUri.authority,
    path: parsedUri.path,
    csp: cspHeader,
    sandbox: sandboxAttr,
    innerHtml,
    outerProxyHtml,
  }
}

/**
 * @module dsh-mcp-iframe/host/slot
 * Extracts `_meta.ui.resourceUri` from MCP tool definitions, builds DSH Web Client UI Slot
 * mount descriptors (`@deepseek-ai/dsh-client-ui-slots`), and renders headless CLI fallbacks.
 */

import { isUiResourceUri, parseUiResourceUri } from '../security/sandbox.mjs'

/**
 * Extracts SEP-1865 UI metadata from an MCP Tool definition (`tool._meta.ui` or `tool.meta.ui`).
 * @param {any} tool
 * @returns {{
 *   hasUi: boolean,
 *   resourceUri: string | null,
 *   prefersBorder: boolean,
 *   csp?: Record<string, any>,
 *   permissions?: Record<string, any>,
 * }}
 */
export function extractToolUiMeta(tool) {
  const uiMeta = tool?._meta?.ui || tool?.meta?.ui || null
  const uri = uiMeta?.resourceUri || tool?._meta?.['ui/resourceUri'] || null
  if (!uri || !isUiResourceUri(uri)) {
    return { hasUi: false, resourceUri: null, prefersBorder: true }
  }
  const parsed = parseUiResourceUri(uri)
  return {
    hasUi: true,
    resourceUri: parsed.uri,
    prefersBorder: uiMeta?.prefersBorder !== false,
    ...(uiMeta?.csp ? { csp: uiMeta.csp } : {}),
    ...(uiMeta?.permissions ? { permissions: uiMeta.permissions } : {}),
  }
}

/**
 * Builds a serializable DSH UI Slot descriptor for rendering the double-iframe bundle
 * inside `@deepseek-ai/dsh-client-ui-slots`.
 * @param {{
 *   sessionId: string,
 *   toolName: string,
 *   bundle: ReturnType<import('../security/sandbox.mjs').buildDoubleIframeBundle>,
 *   displayMode?: 'inline' | 'fullscreen' | 'pip',
 *   prefersBorder?: boolean,
 * }} options
 */
export function buildUiSlotDescriptor(options) {
  return {
    slot: 'message.tool-result.after',
    kind: 'dsh-mcp-iframe/sep-1865',
    sessionId: options.sessionId,
    toolName: options.toolName,
    resourceUri: options.bundle.resourceUri,
    protocolVersion: options.bundle.protocolVersion,
    displayMode: options.displayMode || 'inline',
    prefersBorder: options.prefersBorder !== false,
    sandbox: options.bundle.sandbox,
    csp: options.bundle.csp,
    outerProxyHtml: options.bundle.outerProxyHtml,
  }
}

/**
 * Renders a safe headless/CLI fallback representation when no graphical UI slot is active.
 * Compatible with plain terminals and `dsh-hitl-form` structured payloads.
 * @param {{
 *   toolName: string,
 *   resourceUri: string,
 *   toolResult?: any,
 * }} options
 */
export function renderHeadlessFallback(options) {
  const parsed = parseUiResourceUri(options.resourceUri)
  const textParts = []
  if (Array.isArray(options.toolResult?.content)) {
    for (const item of options.toolResult.content) {
      if (item?.type === 'text' && typeof item.text === 'string') {
        textParts.push(item.text)
      }
    }
  }
  const summary =
    textParts.join('\n').trim() ||
    (options.toolResult?.structuredContent
      ? JSON.stringify(options.toolResult.structuredContent, null, 2)
      : 'Interactive MCP App UI available in graphical DSH client.')

  return {
    mode: 'headless-fallback',
    toolName: options.toolName,
    resourceUri: parsed.uri,
    summary,
    markdown: `[MCP App \`${parsed.uri}\` — headless fallback]\n\n${summary}`,
  }
}

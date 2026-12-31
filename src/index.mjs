/**
 * @module dsh-mcp-iframe
 * Cordis plugin entry point providing SEP-1865 MCP Apps (`ui://`) double-iframe
 * sandbox mounting, postMessage JSON-RPC 2.0 sessions, and headless fallback.
 */

import {
  MCP_APPS_PROTOCOL_VERSION,
  isUiResourceUri,
  parseUiResourceUri,
  compileSandboxCsp,
  buildSandboxAttribute,
  assertSafeExternalLink,
  buildDoubleIframeBundle,
} from './security/sandbox.mjs'
import { ALLOWED_DISPLAY_MODES, McpIframeBridgeSession } from './protocol/bridge.mjs'
import { extractToolUiMeta, buildUiSlotDescriptor, renderHeadlessFallback } from './host/slot.mjs'

export const name = 'dsh-mcp-iframe'
export const inject = { optional: ['mcpManager', 'hitlForm'] }

/**
 * Cordis plugin entry point.
 * @param {any} ctx
 * @param {{
 *   defaultDisplayMode?: 'inline' | 'fullscreen' | 'pip',
 *   allowForms?: boolean,
 *   allowDownloads?: boolean,
 *   allowPopupsToEscapeSandbox?: boolean,
 *   hostOrigin?: string,
 *   maxActiveSessions?: number,
 *   headlessFallback?: boolean,
 *   onToolCall?: ConstructorParameters<typeof McpIframeBridgeSession>[0]['onToolCall'],
 *   onResourceRead?: ConstructorParameters<typeof McpIframeBridgeSession>[0]['onResourceRead'],
 *   onUiMessage?: ConstructorParameters<typeof McpIframeBridgeSession>[0]['onUiMessage'],
 *   onUpdateModelContext?: ConstructorParameters<typeof McpIframeBridgeSession>[0]['onUpdateModelContext'],
 *   onOpenLink?: ConstructorParameters<typeof McpIframeBridgeSession>[0]['onOpenLink'],
 * }} [config]
 */
export function apply(ctx, config = {}) {
  const maxSessions = Math.max(1, Number(config.maxActiveSessions) || 32)
  /** @type {Map<string, McpIframeBridgeSession>} */
  const sessions = new Map()

  const service = {
    inspectToolUiMeta(tool) {
      return extractToolUiMeta(tool)
    },

    /**
     * Mounts an MCP Apps `ui://` HTML resource into a double-iframe sandbox and opens a bridge session.
     * @param {{
     *   toolName: string,
     *   resourceUri: string,
     *   html: string,
     *   serverName?: string,
     *   allowedTools?: string[],
     *   csp?: Parameters<typeof compileSandboxCsp>[0],
     *   permissions?: Parameters<typeof buildSandboxAttribute>[0],
     *   prefersBorder?: boolean,
     *   displayMode?: 'inline' | 'fullscreen' | 'pip',
     *   initialToolResult?: Record<string, any>,
     *   sendToGuest?: (envelope: Record<string, any>) => void,
     *   onToolCall?: ConstructorParameters<typeof McpIframeBridgeSession>[0]['onToolCall'],
     *   onResourceRead?: ConstructorParameters<typeof McpIframeBridgeSession>[0]['onResourceRead'],
     *   onUiMessage?: ConstructorParameters<typeof McpIframeBridgeSession>[0]['onUiMessage'],
     *   onUpdateModelContext?: ConstructorParameters<typeof McpIframeBridgeSession>[0]['onUpdateModelContext'],
     *   onOpenLink?: ConstructorParameters<typeof McpIframeBridgeSession>[0]['onOpenLink'],
     * }} opts
     */
    mountUiResource(opts) {
      if (sessions.size >= maxSessions) {
        const oldestKey = sessions.keys().next().value
        if (oldestKey) {
          sessions.get(oldestKey)?.dispose()
          sessions.delete(oldestKey)
        }
      }

      const session = new McpIframeBridgeSession({
        resourceUri: opts.resourceUri,
        serverName: opts.serverName,
        allowedTools: opts.allowedTools,
        hostContext: { displayMode: opts.displayMode || config.defaultDisplayMode || 'inline' },
        sendToGuest: opts.sendToGuest,
        onToolCall: opts.onToolCall || config.onToolCall,
        onResourceRead: opts.onResourceRead || config.onResourceRead,
        onUiMessage: opts.onUiMessage || config.onUiMessage,
        onUpdateModelContext: opts.onUpdateModelContext || config.onUpdateModelContext,
        onOpenLink: opts.onOpenLink || config.onOpenLink,
      })

      const bundle = buildDoubleIframeBundle({
        resourceUri: opts.resourceUri,
        html: opts.html,
        sessionId: session.sessionId,
        sessionToken: session.sessionToken,
        hostOrigin: config.hostOrigin,
        csp: opts.csp,
        permissions: {
          allowForms: config.allowForms !== false,
          allowDownloads: config.allowDownloads === true,
          allowPopupsToEscapeSandbox: config.allowPopupsToEscapeSandbox === true,
          ...(opts.permissions || {}),
        },
      })

      const slotDescriptor = buildUiSlotDescriptor({
        sessionId: session.sessionId,
        toolName: opts.toolName,
        bundle,
        displayMode: opts.displayMode || config.defaultDisplayMode || 'inline',
        prefersBorder: opts.prefersBorder,
      })

      if (opts.initialToolResult) {
        session.sendToolResult(opts.initialToolResult)
      }

      sessions.set(session.sessionId, session)
      return { session, bundle, slotDescriptor }
    },

    getSession(sessionId) {
      return sessions.get(sessionId) ?? null
    },

    listSessions() {
      return [...sessions.keys()]
    },

    closeSession(sessionId) {
      const s = sessions.get(sessionId)
      if (!s) return false
      s.dispose()
      sessions.delete(sessionId)
      return true
    },

    renderFallback(opts) {
      return renderHeadlessFallback(opts)
    },

    dispose() {
      for (const s of sessions.values()) {
        s.dispose()
      }
      sessions.clear()
    },
  }

  if (typeof ctx?.provide === 'function') {
    try {
      ctx.provide('mcpIframe', service)
    } catch {
      // Service may already be provided
    }
  }

  if (typeof ctx?.effect === 'function') {
    ctx.effect(() => () => service.dispose(), 'dsh-mcp-iframe: sessions')
  }

  return service
}

export {
  MCP_APPS_PROTOCOL_VERSION,
  ALLOWED_DISPLAY_MODES,
  isUiResourceUri,
  parseUiResourceUri,
  compileSandboxCsp,
  buildSandboxAttribute,
  assertSafeExternalLink,
  buildDoubleIframeBundle,
  McpIframeBridgeSession,
  extractToolUiMeta,
  buildUiSlotDescriptor,
  renderHeadlessFallback,
}

/**
 * @module dsh-mcp-iframe/protocol/bridge
 * SEP-1865 MCP Apps postMessage JSON-RPC 2.0 Host Bridge session state machine.
 */

import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import {
  MCP_APPS_PROTOCOL_VERSION,
  assertSafeExternalLink,
  isUiResourceUri,
} from '../security/sandbox.mjs'

export const ALLOWED_DISPLAY_MODES = Object.freeze(['inline', 'fullscreen', 'pip'])

/**
 * Host-side JSON-RPC 2.0 bridge managing a single mounted MCP Apps `ui://` iframe instance.
 */
export class McpIframeBridgeSession {
  /**
   * @param {{
   *   sessionId?: string,
   *   sessionToken?: string,
   *   resourceUri: string,
   *   serverName?: string,
   *   allowedTools?: string[],
   *   hostInfo?: { name: string, version: string },
   *   hostContext?: Record<string, any>,
   *   sendToGuest?: (envelope: Record<string, any>) => void,
   *   onToolCall?: (params: { name: string, arguments?: Record<string, any> }) => Promise<any>,
   *   onResourceRead?: (params: { uri: string }) => Promise<any>,
   *   onUiMessage?: (params: { role?: string, content?: any }) => Promise<any> | void,
   *   onUpdateModelContext?: (params: { content?: any, structuredContent?: any }) => Promise<any> | void,
   *   onOpenLink?: (params: { url: string }) => Promise<any> | void,
   *   onDisplayModeChange?: (mode: 'inline' | 'fullscreen' | 'pip') => Promise<any> | void,
   * }} options
   */
  constructor(options) {
    if (!options?.resourceUri || !isUiResourceUri(options.resourceUri)) {
      throw new Error(`McpIframeBridgeSession requires a valid ui:// resourceUri`)
    }
    this.sessionId = options.sessionId || `mcpui_${randomUUID()}`
    this.sessionToken = options.sessionToken || randomBytes(24).toString('hex')
    this.resourceUri = options.resourceUri
    this.serverName = options.serverName || 'mcp-server'
    this.allowedTools = new Set(Array.isArray(options.allowedTools) ? options.allowedTools : [])
    this.hostInfo = options.hostInfo || { name: 'DeepSeek Harness (dsh-mcp-iframe)', version: '0.1.0' }
    this.hostContext = {
      theme: 'dark',
      displayMode: 'inline',
      ...(options.hostContext || {}),
    }
    this.sendToGuest = options.sendToGuest || (() => {})
    this.onToolCall = options.onToolCall
    this.onResourceRead = options.onResourceRead
    this.onUiMessage = options.onUiMessage
    this.onUpdateModelContext = options.onUpdateModelContext
    this.onOpenLink = options.onOpenLink
    this.onDisplayModeChange = options.onDisplayModeChange

    this.initialized = false
    this.disposed = false
    /** @type {Array<Record<string, any>>} */
    this.pendingNotifications = []
    this.displayMode = this.hostContext.displayMode || 'inline'
  }

  _emitToGuest(payload) {
    if (this.disposed) return
    this.sendToGuest({
      __dshMcpIframe: true,
      sessionId: this.sessionId,
      sessionToken: this.sessionToken,
      payload,
    })
  }

  _sendNotificationOrQueue(method, params) {
    const msg = { jsonrpc: '2.0', method, params }
    if (!this.initialized) {
      if (this.pendingNotifications.length >= 100) {
        this.pendingNotifications.shift()
      }
      this.pendingNotifications.push(msg)
      return false
    }
    this._emitToGuest(msg)
    return true
  }

  /**
   * Pushes `ui/notifications/tool-result` to the guest (queued automatically until `ui/notifications/initialized`).
   * @param {Record<string, any>} result
   */
  sendToolResult(result) {
    return this._sendNotificationOrQueue('ui/notifications/tool-result', result)
  }

  /**
   * Pushes `ui/notifications/tool-cancelled` to the guest.
   * @param {{ reason?: string }} [params]
   */
  sendToolCancelled(params = {}) {
    return this._sendNotificationOrQueue('ui/notifications/tool-cancelled', {
      reason: params.reason || 'cancelled',
    })
  }

  /**
   * Pushes `ui/notifications/host-context-changed` to the guest.
   * @param {Record<string, any>} patch
   */
  sendHostContextChanged(patch) {
    this.hostContext = { ...this.hostContext, ...patch }
    return this._sendNotificationOrQueue('ui/notifications/host-context-changed', this.hostContext)
  }

  /**
   * Handles a verified envelope coming from the outer Sandbox Proxy via `window.postMessage`.
   * Rejects envelopes with missing or mismatched `sessionToken`.
   * @param {any} envelope
   * @returns {Promise<Record<string, any> | null>}
   */
  async handlePostMessageEnvelope(envelope) {
    if (this.disposed) {
      return null
    }
    const tokA = typeof envelope?.sessionToken === 'string' ? Buffer.from(envelope.sessionToken, 'utf8') : null
    const tokB = Buffer.from(this.sessionToken, 'utf8')
    const tokenOk = Boolean(tokA && tokA.length === tokB.length && timingSafeEqual(tokA, tokB))
    if (
      !envelope ||
      envelope.__dshMcpIframe !== true ||
      envelope.sessionId !== this.sessionId ||
      !tokenOk
    ) {
      throw new Error('Unauthorized postMessage envelope: session token mismatch')
    }
    return this.handleGuestMessage(envelope.payload)
  }

  /**
   * Handles a JSON-RPC 2.0 request or notification emitted by the guest iframe.
   * @param {any} msg
   * @returns {Promise<Record<string, any> | null>}
   */
  async handleGuestMessage(msg) {
    if (!msg || typeof msg !== 'object' || typeof msg.method !== 'string') {
      const err = { jsonrpc: '2.0', id: msg?.id ?? null, error: { code: -32600, message: 'Invalid JSON-RPC request' } }
      this._emitToGuest(err)
      return err
    }

    const { id, method, params = {} } = msg
    const hasId = id !== undefined && id !== null

    const reply = (result) => {
      if (!hasId) return null
      const resp = { jsonrpc: '2.0', id, result }
      this._emitToGuest(resp)
      return resp
    }

    const fail = (code, message) => {
      if (!hasId) return null
      const resp = { jsonrpc: '2.0', id, error: { code, message } }
      this._emitToGuest(resp)
      return resp
    }

    try {
      if (method === 'ui/initialize') {
        return reply({
          protocolVersion: MCP_APPS_PROTOCOL_VERSION,
          hostInfo: this.hostInfo,
          hostCapabilities: {
            openLinks: {},
            serverTools: { listChanged: false },
            serverResources: { listChanged: false },
            updateModelContext: { text: {} },
            displayModes: [...ALLOWED_DISPLAY_MODES],
          },
          hostContext: this.hostContext,
        })
      }

      if (method === 'ui/notifications/initialized') {
        this.initialized = true
        while (this.pendingNotifications.length > 0) {
          this._emitToGuest(this.pendingNotifications.shift())
        }
        return null
      }

      if (method === 'tools/call') {
        const toolName = String(params.name || '')
        if (!toolName) return fail(-32602, 'Missing tool "name"')
        if (!this.allowedTools.has(toolName)) {
          return fail(-32003, `Tool "${toolName}" is not permitted for this MCP App session`)
        }
        if (!this.onToolCall) {
          return fail(-32601, 'Host has no tools/call handler bound')
        }
        const result = await this.onToolCall({ name: toolName, arguments: params.arguments || {} })
        return reply(result)
      }

      if (method === 'resources/read') {
        const uri = String(params.uri || '')
        if (!uri) return fail(-32602, 'Missing resource "uri"')
        if (!isUiResourceUri(uri)) {
          return fail(-32003, `Disallowed resource URI "${uri}" (ui:// required)`)
        }
        if (!this.onResourceRead) {
          return fail(-32601, 'Host has no resources/read handler bound')
        }
        const result = await this.onResourceRead({ uri })
        return reply(result)
      }

      if (method === 'ui/message') {
        if (this.onUiMessage) {
          await this.onUiMessage(params)
        }
        return reply({ accepted: true })
      }

      if (method === 'ui/update-model-context') {
        if (this.onUpdateModelContext) {
          await this.onUpdateModelContext(params)
        }
        return reply({ updated: true })
      }

      if (method === 'ui/open-link') {
        const safeUrl = assertSafeExternalLink(params.url)
        if (this.onOpenLink) {
          await this.onOpenLink({ url: safeUrl.toString() })
        }
        return reply({ opened: true, url: safeUrl.toString() })
      }

      if (method === 'ui/request-display-mode') {
        const mode = String(params.mode || '')
        if (!ALLOWED_DISPLAY_MODES.includes(mode)) {
          return fail(-32602, `Unsupported display mode "${mode}"`)
        }
        this.displayMode = mode
        this.hostContext = { ...this.hostContext, displayMode: mode }
        if (this.onDisplayModeChange) {
          await this.onDisplayModeChange(mode)
        }
        return reply({ mode })
      }

      return fail(-32601, `Method not found: ${method}`)
    } catch (err) {
      return fail(-32603, err.message)
    }
  }

  dispose() {
    this.disposed = true
    this.pendingNotifications.length = 0
  }
}

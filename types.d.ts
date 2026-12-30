export declare const name: 'dsh-mcp-iframe'
export declare const inject: { readonly optional: readonly ['mcpManager', 'hitlForm'] }

export declare const MCP_APPS_PROTOCOL_VERSION: '2026-01-26'
export declare const ALLOWED_DISPLAY_MODES: readonly ['inline', 'fullscreen', 'pip']

export interface SandboxCspConfig {
  connectDomains?: string[]
  resourceDomains?: string[]
  frameDomains?: string[]
  allowInlineScripts?: boolean
  allowInlineStyles?: boolean
}

export interface SandboxPermissions {
  allowForms?: boolean
  allowDownloads?: boolean
  allowPopupsToEscapeSandbox?: boolean
  extraFlags?: string[]
}

export interface DoubleIframeBundle {
  protocolVersion: string
  resourceUri: string
  authority: string
  path: string
  csp: string
  sandbox: string
  innerHtml: string
  outerProxyHtml: string
}

export declare function isUiResourceUri(uri: unknown): boolean
export declare function parseUiResourceUri(uri: string): { uri: string; authority: string; path: string }
export declare function compileSandboxCsp(csp?: SandboxCspConfig): string
export declare function buildSandboxAttribute(permissions?: SandboxPermissions): string
export declare function assertSafeExternalLink(rawUrl: string): URL
export declare function buildDoubleIframeBundle(options: {
  resourceUri: string
  html: string
  sessionId: string
  sessionToken: string
  hostOrigin?: string
  csp?: SandboxCspConfig
  permissions?: SandboxPermissions
}): DoubleIframeBundle

export declare class McpIframeBridgeSession {
  readonly sessionId: string
  readonly sessionToken: string
  readonly resourceUri: string
  initialized: boolean
  displayMode: string
  constructor(options: Record<string, any>)
  sendToolResult(result: Record<string, any>): boolean
  sendToolCancelled(params?: { reason?: string }): boolean
  sendHostContextChanged(patch: Record<string, any>): boolean
  handlePostMessageEnvelope(envelope: unknown): Promise<Record<string, any> | null>
  handleGuestMessage(msg: unknown): Promise<Record<string, any> | null>
  dispose(): void
}

export declare function extractToolUiMeta(tool: unknown): {
  hasUi: boolean
  resourceUri: string | null
  prefersBorder: boolean
  csp?: Record<string, any>
  permissions?: Record<string, any>
}
export declare function buildUiSlotDescriptor(options: Record<string, any>): Record<string, any>
export declare function renderHeadlessFallback(options: {
  toolName: string
  resourceUri: string
  toolResult?: any
}): { mode: 'headless-fallback'; toolName: string; resourceUri: string; summary: string; markdown: string }

export declare function apply(ctx: any, config?: Record<string, any>): any

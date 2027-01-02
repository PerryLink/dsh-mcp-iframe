<div align="center">

# dsh-mcp-iframe

**Double-iframe Sandboxed `ui://` Resource Host Plugin for MCP Apps**

`v0.1.2` · `DSH ^0.4.1-alpha.1` · `Node ^24.22.3 || >=26.13.1` · `Zero Runtime Deps` · `Apache-2.0`

[简体中文](README.md) · **English** · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<!-- automd:compat -->
DSH `^0.4.1-alpha.1` · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Zero runtime deps
<!-- /automd:compat -->

## Why dsh-mcp-iframe

Rendering third-party HTML/JS returned by MCP servers via `ui://` resources directly inside a host page exposes the application to XSS, same-origin credential theft, and unauthorized tool execution. `dsh-mcp-iframe` provides a **fail-closed double-iframe sandbox, strict CSP injection, JSON-RPC 2.0 bridge, and tool allowlist** for DSH, with automatic fallback to text forms or plain text on headless clients.

- **Zero runtime dependencies**: Built on native ESM and Node `crypto`.
- **Double-iframe isolation**: Both the outer proxy and inner app iframes enforce `sandbox="allow-scripts"` and **never emit `allow-same-origin`**, blocking host DOM and cookie access.
- **Pluggable host service**: Registers `ctx.provide('mcpIframe', service)` with optional integration for `mcpManager` and `hitlForm`.

## Architecture & Flow

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-mcp-iframe-flow-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-mcp-iframe-flow-light.svg">
  <img alt="dsh-mcp-iframe double-iframe sandbox and JSON-RPC bridge architecture" src="docs/assets/dsh-mcp-iframe-flow-light.svg">
</picture>

1. **Host resolves `ui://` resource**: Parses the MCP HTML payload and injects a strict CSP into the first real `<head>` tag (skipping HTML comments to prevent comment-spoofing bypasses).
2. **Double-iframe isolation**: The outer proxy iframe and inner app iframe form an opaque boundary, forwarding messages only after validating an explicit `hostOrigin` (or `new URL(document.referrer).origin`, rejecting `null` and `'*'`).
3. **Token & allowlist verification**: Every bridged call validates `sessionToken` via `crypto.timingSafeEqual`; `tools/call` enforces `allowedTools` and fails closed when the allowlist is empty.
4. **Controlled capabilities & headless fallback**: `ui/open-link` permits only `https:` and `mailto:` schemes; headless clients automatically fall back to `hitlForm` or plain-text prompts via `headlessFallback`.

## Quickstart

### 1. Install

```bash
dsh plugin --profile <name> add dsh-mcp-iframe
```

### 2. Basic Usage

```js
import { createSandboxHtml } from 'dsh-mcp-iframe/sandbox';
import { createBridge } from 'dsh-mcp-iframe/bridge';
import { renderSlot } from 'dsh-mcp-iframe/slot';

// 1. Build double-iframe sandbox HTML with strict CSP
const html = createSandboxHtml({
  appHtml: '<html><head></head><body><div id="app"></div></body></html>',
  connectDomains: ['https://api.example.com'],
  hostOrigin: 'https://host.example.com',
});

// 2. Create JSON-RPC bridge with session token and tool allowlist
const bridge = createBridge({
  sessionToken: 'secure-random-token',
  allowedTools: ['search_docs'],
  onToolCall: async (name, args) => ({ content: [{ type: 'text', text: `${name} ok` }] }),
});

// 3. Render host slot or headless fallback
const slot = renderSlot({ displayMode: 'inline', headlessFallback: true });
```

### 3. Verify Sandbox Isolation & Fallback

Restart the DSH profile after installation. In the repository, run `pnpm run check` to verify strict CSP injection, anti-`allow-same-origin` assertions, fail-closed bridge auth, and headless fallback tests.

## Capabilities & Security Boundaries

| Module | Export Path | Core Mechanism & Security Hardening |
| :--- | :--- | :--- |
| **Plugin Entry** | `dsh-mcp-iframe` | Registers `ctx.provide('mcpIframe', service)` with optional `mcpManager` and `hitlForm` hooks |
| **Double Sandbox & CSP** | `dsh-mcp-iframe/sandbox` | Enforces `sandbox="allow-scripts"` (never `allow-same-origin`); strict `default-src 'none'` CSP with explicit `https:` domains only; skips HTML comments when targeting `<head>` |
| **JSON-RPC 2.0 Bridge** | `dsh-mcp-iframe/bridge` | Constant-time `crypto.timingSafeEqual` check on `sessionToken`; fail-closed `tools/call` when `allowedTools` is empty; `pendingNotifications` capped at 100; `ui/open-link` restricted to `https:` and `mailto:` |
| **Host Slot & Fallback** | `dsh-mcp-iframe/slot` | Supports `inline`, `fullscreen`, and `pip` display modes, enforces `maxActiveSessions`, and degrades cleanly in headless environments |

## Configuration

| Key | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `defaultDisplayMode` | `'inline' \| 'fullscreen' \| 'pip'` | `'inline'` | Default UI slot display mode |
| `allowForms` | `boolean` | `false` | Whether to allow form submission inside the sandbox (`allow-forms`) |
| `allowDownloads` | `boolean` | `false` | Whether to allow file downloads inside the sandbox (`allow-downloads`) |
| `allowPopupsToEscapeSandbox` | `boolean` | `false` | Whether popups may escape sandbox restrictions |
| `hostOrigin` | `string` | `document.referrer` origin | Explicit host origin; rejects `'*'` and `null` |
| `maxActiveSessions` | `number` | `32` | Maximum number of concurrent active sandbox sessions |
| `headlessFallback` | `boolean` | `true` | Automatically fall back to text forms or plain text in headless clients |

## Development & License

```bash
# Run unit tests
npm test

# Verify 11-language README structure and config sync
npm run check:readmes

# Run full check (tests + README sync)
npm run check
```

- **Requirements**: Node `^24.22.3 || >=26.13.1`, DSH `^0.4.1-alpha.1`
- **License**: [Apache-2.0](LICENSE)

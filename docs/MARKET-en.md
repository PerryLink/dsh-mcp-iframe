# MCP Apps Sandbox Host (`dsh-mcp-iframe`)

Zero-dependency double-iframe sandbox host and postMessage JSON-RPC 2.0 bridge for MCP Apps (`SEP-1865`, `ui://`) in DeepSeek Harness: strict CSP compilation, anti-same-origin enforcement, and automatic headless fallback.

## Trust & Resource Footprint

| Dimension | Specification |
| :--- | :--- |
| Runtime dependencies | Zero third-party runtime dependencies |
| Double-iframe isolation | Both outer proxy and inner app enforce `sandbox="allow-scripts"`—never emits `allow-same-origin` |
| Strict CSP compilation | `default-src 'none'` allowing only explicit `https:` domains; skips HTML comments when injecting into `<head>` |
| Fail-Closed bridge auth | `timingSafeEqual` `sessionToken` checks, rejects `*`/`null` origins, and denies all `tools/call` when `allowedTools` is empty |
| Headless fallback | Degrades cleanly to `hitlForm` or plain text in CLI / headless clients |

![dsh-mcp-iframe double-iframe sandbox and JSON-RPC bridge architecture](docs/assets/dsh-mcp-iframe-flow-light.svg)

## Why `ui://` Resources Need Double-Iframe Isolation

- **No host cookie or DOM exposure**: Rendering untrusted MCP HTML directly in the host page risks XSS and credential theft; double-iframe sandboxing blocks same-origin access completely.
- **Bounded links & queues**: `ui/open-link` permits only `https:` and `mailto:`; `pendingNotifications` caps at 100 entries to prevent memory growth.
- **Slot-native display modes**: Exposes `ctx.provide('mcpIframe', service)` with `inline`, `fullscreen`, and `pip` modes under `maxActiveSessions`.

## Quick Install

### Option 1: DSH Official Market (Recommended)

Open **Discover** in DeepSeek Harness, search for `dsh-mcp-iframe` or `MCP Apps Sandbox Host`, click **Install**, and restart the profile when prompted.

### Option 2: CLI

```bash
dsh plugin --profile <name> add dsh-mcp-iframe
```

## Core Configuration

| Key | Default | Description |
| :--- | :--- | :--- |
| `defaultDisplayMode` | `inline` | Default UI slot mode (`inline`, `fullscreen`, `pip`) |
| `allowForms` | `false` | Permit form submission inside the sandbox |
| `allowDownloads` | `false` | Permit file downloads inside the sandbox |
| `allowPopupsToEscapeSandbox` | `false` | Permit popups to escape sandbox restrictions |
| `hostOrigin` | `document.referrer` origin | Explicit host origin (rejects `*` and `null`) |
| `maxActiveSessions` | `32` | Maximum concurrent UI sandbox sessions |
| `headlessFallback` | `true` | Auto-degrade to text forms or plain text when headless |

## Security & Privacy Boundaries

- **Strict anti-same-origin isolation**: Neither the outer proxy nor inner app iframe ever emits `allow-same-origin`, preventing untrusted `ui://` pages from reading host cookies, storage, or DOM.
- **Fail-closed bridge auth**: Every JSON-RPC call validates `sessionToken` with `crypto.timingSafeEqual` and rejects `*` / `null` origins; `tools/call` denies all calls when `allowedTools` is empty.
- **Bounded links and queues**: `ui/open-link` permits only `https:` and `mailto:`, the plugin makes no undeclared outbound requests, and `pendingNotifications` caps at 100 entries to prevent memory growth.

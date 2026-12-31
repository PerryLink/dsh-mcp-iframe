# dsh-mcp-iframe

[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE)

[简体中文](README.md) | English

**Zero-dependency MCP Apps (`SEP-1865`, `ui://`) double-iframe sandbox host and `postMessage` JSON-RPC 2.0 bridge for DeepSeek Harness (DSH).**

> Compatibility: DSH `^0.4.1-alpha.1` · Node `^24.22.3 || >=26.13.1` · Version `0.1.1` · Apache-2.0 · Community plugin by PerryLink (not affiliated with DeepSeek).

## Install & Uninstall

```sh
# Install into a DSH profile
dsh plugin --profile <name> add dsh-mcp-iframe

# Uninstall
dsh plugin --profile <name> remove dsh-mcp-iframe
```

## Capabilities

- **SEP-1865 Double-Iframe Isolation (`dsh-mcp-iframe/sandbox`)**
  - Outer separate-origin Sandbox Proxy paired with an inner strict-CSP frame locked to `sandbox="allow-scripts"`.
  - Hard security invariant: **never emits `allow-same-origin`**, preventing sandbox escape and host Cookie/Storage leakage.
  - `compileSandboxCsp` defaults to `default-src 'none'` and admits only explicitly declared `https:` origins (rejecting wildcards and plaintext HTTP).
- **`postMessage` JSON-RPC 2.0 Host Bridge (`dsh-mcp-iframe/bridge`)**
  - Enforces per-session random `sessionToken` verification to block cross-frame spoofing.
  - Implements `ui/initialize`, `ui/notifications/initialized` (flushing queued pre-init `tool-result` notifications), `ui/notifications/tool-result`, `ui/notifications/tool-cancelled`, allowlist-gated `tools/call`, `ui://`-scoped `resources/read`, `ui/message`, `ui/update-model-context`, `ui/open-link` (`https:` / `mailto:` only), and `ui/request-display-mode`.
- **DSH UI Slot & Headless Fallback (`dsh-mcp-iframe/slot`)**
  - Parses tool `_meta.ui.resourceUri` metadata into `@deepseek-ai/dsh-client-ui-slots` descriptors.
  - Gracefully degrades to structured text summaries in CLI or headless sessions.

## Package Exports

| Subpath | Purpose |
| :--- | :--- |
| `dsh-mcp-iframe` | Cordis plugin entry registering the `dshMcpIframe` service |
| `dsh-mcp-iframe/sandbox` | `ui://` validator, strict CSP compiler, and double-iframe proxy builder |
| `dsh-mcp-iframe/bridge` | Session-token verified `postMessage` JSON-RPC 2.0 host bridge |
| `dsh-mcp-iframe/slot` | `_meta.ui.resourceUri` parser, UI Slot descriptors, and headless fallback |

## Local Verification

```powershell
cd D:\DSHproject\repos\dsh-mcp-iframe
npm.cmd test
```

## Changelog & License

See [CHANGELOG.md](CHANGELOG.md). Licensed under Apache-2.0.

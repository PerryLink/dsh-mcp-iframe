# Changelog

All notable changes to `dsh-mcp-iframe` are documented in this file.

## [Unreleased]

## [0.1.3] - 2027-01-02

- Docs: standardize the 11-language READMEs, market docs, and documentation gate.
- Release: patch version bump.

## [0.1.2] - 2026-12-31

### Security

- Skip leading HTML comments during CSP injection, remove the wildcard postMessage target-origin fallback, and enforce fail-closed tool allowlists plus timing-safe session-token checks.
- Cap pending notifications at 100 and provide the `mcpIframe` service.

### Changed

- Standardize 11-language READMEs, add dual-theme SVGs, and add the README sync gate.

## [0.1.1] - 2026-12-31

### Changed
- Add npm Trusted Publishing (OIDC) publish workflow and repository metadata; publish with provenance.

## [0.1.0] - 2026-12-31

### Added
- Initial release of `dsh-mcp-iframe` (bare npm package, zero third-party runtime dependencies, Node `^24.22.3 || >=26.13.1`, DSH `^0.4.1-alpha.1`).
- SEP-1865 `ui://` URI validator, strict CSP compiler, anti-`allow-same-origin` sandbox builder, and double-iframe proxy bundle generator.
- Session-token verified `postMessage` JSON-RPC 2.0 host bridge (`McpIframeBridgeSession`) covering the full MCP Apps lifecycle and allowlist-gated `tools/call`.
- `_meta.ui.resourceUri` parser, `@deepseek-ai/dsh-client-ui-slots` descriptor builder, and headless CLI fallback renderer.

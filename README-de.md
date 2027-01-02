<div align="center">

# dsh-mcp-iframe

**Doppel-iframe-Sandbox-Host-Plugin für `ui://`-Ressourcen in MCP Apps**

`v0.1.3` · `DSH ^0.4.1-alpha.1` · `Node ^24.22.3 || >=26.13.1` · `Zero Runtime Deps` · `Apache-2.0`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · **Deutsch** · [Русский](README-ru.md)

</div>

<!-- automd:compat -->
DSH `^0.4.1-alpha.1` · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Zero runtime deps
<!-- /automd:compat -->

## Problem und Positionierung

Das direkte Rendern von interaktivem HTML/JS aus `ui://`-Ressourcen von MCP-Servern in der Host-Seite birgt Risiken für XSS, Same-Origin-Credential-Leaks und unbefugte Tool-Aufrufe. `dsh-mcp-iframe` liefert für DSH eine **Fail-Closed-Doppel-iframe-Sandbox, strikte CSP-Injektion, JSON-RPC-2.0-Bridge und Tool-Allowlist** mit automatischem Fallback auf Textformulare oder Klartext auf Headless-Clients.

- **Keine Laufzeitabhängigkeiten**: Basiert ausschließlich auf nativem ESM und Node `crypto`.
- **Doppelte Isolationsgrenze**: Sowohl das äußere Proxy-iframe als auch das innere App-iframe erzwingen `sandbox="allow-scripts"` und **setzen niemals `allow-same-origin`**, sodass Host-DOM und Cookies vollständig abgeschottet bleiben.
- **Erweiterbarer Host-Service**: Registriert `ctx.provide('mcpIframe', service)` mit optionaler Anbindung an `mcpManager` und `hitlForm`.

## Architektur und Datenfluss

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-mcp-iframe-flow-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-mcp-iframe-flow-light.svg">
  <img alt="dsh-mcp-iframe Doppel-Sandbox- und JSON-RPC-Bridge-Architektur" src="docs/assets/dsh-mcp-iframe-flow-light.svg">
</picture>

1. **Host löst `ui://`-Ressource auf**: Parst das MCP-HTML und injiziert eine strikte CSP in das erste echte `<head>`-Tag (HTML-Kommentare werden übersprungen, um Bypass-Versuche zu verhindern).
2. **Doppel-iframe-Isolation**: Äußeres Proxy- und inneres App-iframe bilden eine opake Grenze und leiten Nachrichten nur nach Prüfung eines expliziten `hostOrigin` (oder `new URL(document.referrer).origin`, Ablehnung von `null` und `'*'`) weiter.
3. **Token- und Allowlist-Prüfung**: Jeder Bridge-Aufruf prüft `sessionToken` mit `crypto.timingSafeEqual`; `tools/call` erzwingt `allowedTools` und sperrt fail-closed bei leerer Liste.
4. **Kontrollierte Fähigkeiten & Headless-Fallback**: `ui/open-link` erlaubt nur `https:` und `mailto:`; auf Clients ohne GUI fällt `headlessFallback` automatisch auf `hitlForm` oder Klartext zurück.

## Schnellstart

### 1. Installation

```bash
dsh plugin --profile <name> add dsh-mcp-iframe
```

### 2. Basisbeispiel

```js
import { createSandboxHtml } from 'dsh-mcp-iframe/sandbox';
import { createBridge } from 'dsh-mcp-iframe/bridge';
import { renderSlot } from 'dsh-mcp-iframe/slot';

// 1. Doppel-Sandbox-HTML mit strikter CSP erzeugen
const html = createSandboxHtml({
  appHtml: '<html><head></head><body><div id="app"></div></body></html>',
  connectDomains: ['https://api.example.com'],
  hostOrigin: 'https://host.example.com',
});

// 2. JSON-RPC-Bridge mit Session-Token und Tool-Allowlist erstellen
const bridge = createBridge({
  sessionToken: 'secure-random-token',
  allowedTools: ['search_docs'],
  onToolCall: async (name, args) => ({ content: [{ type: 'text', text: `${name} ok` }] }),
});

// 3. Host-Slot rendern oder Headless-Fallback ausführen
const slot = renderSlot({ displayMode: 'inline', headlessFallback: true });
```

### 3. Sandbox-Isolation & Headless-Fallback prüfen

Starten Sie das DSH-Profil nach der Installation neu. Im Repository prüft `pnpm run check` die strikte CSP-Injektion, das Verbot von `allow-same-origin`, die Fail-Closed-Bridge-Auth und den Headless-Fallback.

## Funktionen und Sicherheitsgrenzen

| Modul | Export-Pfad | Kernmechanismus & Sicherheits-Hardening |
| :--- | :--- | :--- |
| **Plugin-Einstieg** | `dsh-mcp-iframe` | Registriert `ctx.provide('mcpIframe', service)` mit optionalen Hooks für `mcpManager` und `hitlForm` |
| **Doppel-Sandbox & CSP** | `dsh-mcp-iframe/sandbox` | Erzwingt `sandbox="allow-scripts"` (niemals `allow-same-origin`); strikte `default-src 'none'`-CSP nur für explizite `https:`-Domains; überspringt HTML-Kommentare vor `<head>` |
| **JSON-RPC-2.0-Bridge** | `dsh-mcp-iframe/bridge` | Zeitkonstante Prüfung von `sessionToken` via `crypto.timingSafeEqual`; Fail-Closed-`tools/call` bei leerer `allowedTools`-Liste; Obergrenze 100 für `pendingNotifications`; `ui/open-link` nur für `https:` und `mailto:` |
| **Host-Slot & Fallback** | `dsh-mcp-iframe/slot` | Unterstützt `inline`, `fullscreen` und `pip`, begrenzt `maxActiveSessions` und degradiert sauber im Headless-Betrieb |

## Konfiguration

| Schlüssel | Typ | Standard | Beschreibung |
| :--- | :--- | :--- | :--- |
| `defaultDisplayMode` | `'inline' \| 'fullscreen' \| 'pip'` | `'inline'` | Standard-Anzeigemodus für den UI-Slot |
| `allowForms` | `boolean` | `false` | Formularübermittlung innerhalb der Sandbox erlauben (`allow-forms`) |
| `allowDownloads` | `boolean` | `false` | Dateidownloads innerhalb der Sandbox erlauben (`allow-downloads`) |
| `allowPopupsToEscapeSandbox` | `boolean` | `false` | Popups das Verlassen der Sandbox-Beschränkungen erlauben |
| `hostOrigin` | `string` | `document.referrer`-Origin | Expliziter Host-Origin; lehnt `'*'` und `null` ab |
| `maxActiveSessions` | `number` | `32` | Maximale Anzahl gleichzeitig aktiver Sandbox-Sitzungen |
| `headlessFallback` | `boolean` | `true` | Automatischer Fallback auf Textformulare oder Klartext bei Headless-Clients |

## Entwicklung und Lizenz

```bash
# Unit-Tests ausführen
npm test

# Struktur und Konfiguration aller 11 README-Dateien prüfen
npm run check:readmes

# Vollständige Prüfung ausführen (Tests + README-Sync)
npm run check
```

- **Voraussetzungen**: Node `^24.22.3 || >=26.13.1`, DSH `^0.4.1-alpha.1`
- **Lizenz**: [Apache-2.0](LICENSE)

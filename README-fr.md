<div align="center">

# dsh-mcp-iframe

**Plugin hôte de ressources `ui://` en double iframe isolé pour MCP Apps**

`v0.1.2` · `DSH ^0.4.1-alpha.1` · `Node ^24.22.3 || >=26.13.1` · `Zero Runtime Deps` · `Apache-2.0`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · **Français** · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<!-- automd:compat -->
DSH `^0.4.1-alpha.1` · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Zero runtime deps
<!-- /automd:compat -->

## Problème et positionnement

Afficher directement dans la page hôte le HTML/JS interactif renvoyé par un serveur MCP via `ui://` expose l'application aux attaques XSS, au vol d'identifiants de même origine et à l'exécution non autorisée d'outils. `dsh-mcp-iframe` fournit à DSH un **double iframe sandbox fail-closed, une injection CSP stricte, un pont JSON-RPC 2.0 et une liste blanche d'outils**, avec bascule automatique vers des formulaires texte ou du texte brut sur les clients headless.

- **Zéro dépendance d'exécution** : Basé uniquement sur ESM natif et Node `crypto`.
- **Double frontière d'isolation** : L'iframe proxy externe et l'iframe applicative interne imposent `sandbox="allow-scripts"` et **n'émettent jamais `allow-same-origin`**, bloquant tout accès au DOM et aux cookies de l'hôte.
- **Service hôte enfichable** : Enregistre `ctx.provide('mcpIframe', service)` avec intégration optionnelle pour `mcpManager` et `hitlForm`.

## Architecture et flux de données

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-mcp-iframe-flow-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-mcp-iframe-flow-light.svg">
  <img alt="Architecture double sandbox et pont JSON-RPC de dsh-mcp-iframe" src="docs/assets/dsh-mcp-iframe-flow-light.svg">
</picture>

1. **Résolution de `ui://` côté hôte** : Analyse le HTML renvoyé par MCP et injecte une CSP stricte dans la première vraie balise `<head>` (en ignorant les commentaires HTML pour éviter tout contournement).
2. **Isolation par double iframe** : Le proxy externe et l'iframe interne forment une frontière opaque et ne relaient les messages qu'après validation d'un `hostOrigin` explicite (ou `new URL(document.referrer).origin`, en rejetant `null` et `'*'`).
3. **Vérification du jeton et de la liste blanche** : Chaque appel vérifie `sessionToken` via `crypto.timingSafeEqual` ; `tools/call` impose `allowedTools` et échoue en mode fermé si la liste est vide.
4. **Capacités contrôlées et repli headless** : `ui/open-link` n'autorise que `https:` et `mailto:` ; sans interface graphique, `headlessFallback` bascule automatiquement vers `hitlForm` ou du texte brut.

## Démarrage rapide

### 1. Installation

```bash
dsh plugin --profile <name> add dsh-mcp-iframe
```

### 2. Exemple d'utilisation

```js
import { createSandboxHtml } from 'dsh-mcp-iframe/sandbox';
import { createBridge } from 'dsh-mcp-iframe/bridge';
import { renderSlot } from 'dsh-mcp-iframe/slot';

// 1. Générer le HTML double sandbox avec CSP stricte
const html = createSandboxHtml({
  appHtml: '<html><head></head><body><div id="app"></div></body></html>',
  connectDomains: ['https://api.example.com'],
  hostOrigin: 'https://host.example.com',
});

// 2. Créer un pont JSON-RPC avec jeton de session et liste blanche d'outils
const bridge = createBridge({
  sessionToken: 'secure-random-token',
  allowedTools: ['search_docs'],
  onToolCall: async (name, args) => ({ content: [{ type: 'text', text: `${name} ok` }] }),
});

// 3. Monter le slot hôte ou déclencher le repli headless
const slot = renderSlot({ displayMode: 'inline', headlessFallback: true });
```

### 3. Vérifier l'isolation et le repli headless

Redémarrez le profil DSH après installation. Dans le dépôt, exécutez `pnpm run check` pour vérifier l'injection CSP stricte, l'interdiction de `allow-same-origin`, l'authentification fail-closed du pont et les tests de repli headless.

## Capacités et limites de sécurité

| Module | Chemin d'export | Mécanisme central et durcissement |
| :--- | :--- | :--- |
| **Entrée du plugin** | `dsh-mcp-iframe` | Enregistre `ctx.provide('mcpIframe', service)` avec intégration optionnelle de `mcpManager` et `hitlForm` |
| **Double sandbox & CSP** | `dsh-mcp-iframe/sandbox` | Impose `sandbox="allow-scripts"` (jamais `allow-same-origin`) ; CSP stricte `default-src 'none'` avec domaines `https:` explicites uniquement ; ignore les commentaires HTML pour cibler `<head>` |
| **Pont JSON-RPC 2.0** | `dsh-mcp-iframe/bridge` | Vérification en temps constant via `crypto.timingSafeEqual` sur `sessionToken` ; `tools/call` bloqué par défaut si `allowedTools` est vide ; plafond de 100 pour `pendingNotifications` ; `ui/open-link` limité à `https:` et `mailto:` |
| **Slot hôte & repli** | `dsh-mcp-iframe/slot` | Prend en charge `inline`, `fullscreen` et `pip`, applique `maxActiveSessions` et gère proprement le repli headless |

## Configuration

| Clé | Type | Défaut | Description |
| :--- | :--- | :--- | :--- |
| `defaultDisplayMode` | `'inline' \| 'fullscreen' \| 'pip'` | `'inline'` | Mode d'affichage par défaut du slot UI |
| `allowForms` | `boolean` | `false` | Autoriser la soumission de formulaires dans le sandbox (`allow-forms`) |
| `allowDownloads` | `boolean` | `false` | Autoriser le téléchargement de fichiers dans le sandbox (`allow-downloads`) |
| `allowPopupsToEscapeSandbox` | `boolean` | `false` | Autoriser les popups à sortir des restrictions du sandbox |
| `hostOrigin` | `string` | origine de `document.referrer` | Origine hôte explicite ; rejette `'*'` et `null` |
| `maxActiveSessions` | `number` | `32` | Nombre maximal de sessions sandbox actives simultanément |
| `headlessFallback` | `boolean` | `true` | Bascule automatique vers des formulaires texte ou du texte brut sur les clients headless |

## Développement et licence

```bash
# Lancer les tests unitaires
npm test

# Vérifier la structure et la synchronisation des 11 README
npm run check:readmes

# Lancer la vérification complète (tests + synchronisation README)
npm run check
```

- **Prérequis** : Node `^24.22.3 || >=26.13.1`, DSH `^0.4.1-alpha.1`
- **Licence** : [Apache-2.0](LICENSE)

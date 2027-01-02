<div align="center">

# dsh-mcp-iframe

**Plugin host de recursos `ui://` em sandbox de duplo iframe para MCP Apps**

`v0.1.2` · `DSH ^0.4.1-alpha.1` · `Node ^24.22.3 || >=26.13.1` · `Zero Runtime Deps` · `Apache-2.0`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · **Português** · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<!-- automd:compat -->
DSH `^0.4.1-alpha.1` · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Zero runtime deps
<!-- /automd:compat -->

## Problema e objetivo

Renderizar HTML/JS interativo retornado por servidores MCP via `ui://` diretamente na página principal expõe o host a XSS, vazamento de credenciais de mesma origem e execução não autorizada de ferramentas. O `dsh-mcp-iframe` fornece ao DSH um **sandbox de duplo iframe fail-closed, injeção estrita de CSP, ponte JSON-RPC 2.0 e lista de permissões de ferramentas**, com fallback automático para formulários de texto ou texto simples em clientes headless.

- **Zero dependências de runtime**: Construído apenas com ESM nativo e Node `crypto`.
- **Fronteira dupla de isolamento**: Tanto o iframe proxy externo quanto o iframe interno aplicam `sandbox="allow-scripts"` e **nunca emitem `allow-same-origin`**, bloqueando acesso ao DOM e cookies do host.
- **Serviço host conectável**: Registra `ctx.provide('mcpIframe', service)` com integração opcional para `mcpManager` e `hitlForm`.

## Arquitetura e fluxo de dados

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-mcp-iframe-flow-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-mcp-iframe-flow-light.svg">
  <img alt="Arquitetura de duplo sandbox e ponte JSON-RPC do dsh-mcp-iframe" src="docs/assets/dsh-mcp-iframe-flow-light.svg">
</picture>

1. **Resolução de `ui://` no host**: Analisa o HTML do servidor MCP e injeta uma CSP estrita na primeira tag `<head>` real (ignorando comentários HTML para evitar bypasses).
2. **Isolamento em duplo iframe**: O iframe proxy externo e o iframe da aplicação formam uma fronteira opaca e só encaminham mensagens após validar um `hostOrigin` explícito (ou `new URL(document.referrer).origin`, rejeitando `null` e `'*'`).
3. **Verificação de token e allowlist**: Toda chamada da ponte valida `sessionToken` via `crypto.timingSafeEqual`; `tools/call` exige `allowedTools` e falha fechado quando a lista está vazia.
4. **Recursos controlados e fallback headless**: `ui/open-link` aceita apenas esquemas `https:` e `mailto:`; em ambientes sem GUI, `headlessFallback` degrada automaticamente para `hitlForm` ou texto simples.

## Início rápido

### 1. Instalação

```bash
dsh plugin --profile <name> add dsh-mcp-iframe
```

### 2. Uso básico

```js
import { createSandboxHtml } from 'dsh-mcp-iframe/sandbox';
import { createBridge } from 'dsh-mcp-iframe/bridge';
import { renderSlot } from 'dsh-mcp-iframe/slot';

// 1. Gerar HTML de duplo sandbox com CSP estrita
const html = createSandboxHtml({
  appHtml: '<html><head></head><body><div id="app"></div></body></html>',
  connectDomains: ['https://api.example.com'],
  hostOrigin: 'https://host.example.com',
});

// 2. Criar ponte JSON-RPC com token de sessão e allowlist de ferramentas
const bridge = createBridge({
  sessionToken: 'secure-random-token',
  allowedTools: ['search_docs'],
  onToolCall: async (name, args) => ({ content: [{ type: 'text', text: `${name} ok` }] }),
});

// 3. Renderizar slot do host ou fallback headless
const slot = renderSlot({ displayMode: 'inline', headlessFallback: true });
```

### 3. Verificar isolamento e fallback headless

Reinicie o perfil do DSH após a instalação. No repositório, execute `pnpm run check` para validar a injeção estrita de CSP, a proibição de `allow-same-origin`, a autenticação fail-closed da ponte e os testes de fallback headless.

## Capacidades e limites de segurança

| Módulo | Caminho de exportação | Mecanismo central e endurecimento |
| :--- | :--- | :--- |
| **Entrada do plugin** | `dsh-mcp-iframe` | Registra `ctx.provide('mcpIframe', service)` com integração opcional a `mcpManager` e `hitlForm` |
| **Duplo sandbox e CSP** | `dsh-mcp-iframe/sandbox` | Impõe `sandbox="allow-scripts"` (nunca `allow-same-origin`); CSP estrita `default-src 'none'` apenas com domínios `https:` explícitos; ignora comentários HTML ao localizar `<head>` |
| **Ponte JSON-RPC 2.0** | `dsh-mcp-iframe/bridge` | Verificação em tempo constante com `crypto.timingSafeEqual` para `sessionToken`; `tools/call` fail-closed se `allowedTools` estiver vazio; limite de 100 em `pendingNotifications`; `ui/open-link` restrito a `https:` e `mailto:` |
| **Slot do host e fallback** | `dsh-mcp-iframe/slot` | Suporta modos `inline`, `fullscreen` e `pip`, controla `maxActiveSessions` e faz fallback limpo em ambientes headless |

## Configuração

| Chave | Tipo | Padrão | Descrição |
| :--- | :--- | :--- | :--- |
| `defaultDisplayMode` | `'inline' \| 'fullscreen' \| 'pip'` | `'inline'` | Modo de exibição padrão do slot de UI |
| `allowForms` | `boolean` | `false` | Permite envio de formulários dentro do sandbox (`allow-forms`) |
| `allowDownloads` | `boolean` | `false` | Permite download de arquivos dentro do sandbox (`allow-downloads`) |
| `allowPopupsToEscapeSandbox` | `boolean` | `false` | Permite que popups escapem das restrições do sandbox |
| `hostOrigin` | `string` | origem de `document.referrer` | Origem explícita do host; rejeita `'*'` e `null` |
| `maxActiveSessions` | `number` | `32` | Número máximo de sessões sandbox ativas simultaneamente |
| `headlessFallback` | `boolean` | `true` | Fallback automático para formulários de texto ou texto simples em clientes headless |

## Desenvolvimento e licença

```bash
# Executar testes unitários
npm test

# Verificar estrutura e sincronização dos 11 READMEs
npm run check:readmes

# Executar verificação completa (testes + sincronização README)
npm run check
```

- **Requisitos**: Node `^24.22.3 || >=26.13.1`, DSH `^0.4.1-alpha.1`
- **Licença**: [Apache-2.0](LICENSE)

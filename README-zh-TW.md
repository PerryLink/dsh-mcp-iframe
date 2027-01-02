<div align="center">

# dsh-mcp-iframe

**面向 MCP Apps 的雙層沙箱隔離 `ui://` 資源宿主外掛**

`v0.1.3` · `DSH ^0.4.1-alpha.1` · `Node ^24.22.3 || >=26.13.1` · `Zero Runtime Deps` · `Apache-2.0`

[简体中文](README.md) · [English](README-en.md) · **繁體中文** · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<!-- automd:compat -->
DSH `^0.4.1-alpha.1` · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Zero runtime deps
<!-- /automd:compat -->

## 痛點與定位

當 MCP 伺服器透過 `ui://` 回傳互動式前端元件時，直接在主頁面渲染第三方 HTML/JS 極易引發 XSS、同源憑證外洩或越權呼叫工具。`dsh-mcp-iframe` 作為 DSH 的 UI 宿主外掛，為 `ui://` 資源提供**預設拒絕（Fail-Closed）的雙層 iframe 沙箱、嚴格 CSP 注入、JSON-RPC 2.0 橋接與權限白名單**，並在無頭終端（CLI / 無 UI 用戶端）下自動降級為文字表單或純文字提示。

- **零執行期相依**：純原生 ESM 與 Node `crypto`，開箱即用。
- **雙層隔離邊界**：外層代理與內層應用 iframe 均強制 `sandbox="allow-scripts"`，**永不輸出 `allow-same-origin`**，徹底隔絕主站 Cookie 與 DOM 存取。
- **可插拔橋接服務**：透過 `ctx.provide('mcpIframe', service)` 暴露統一服務，按需整合 `mcpManager` 與 `hitlForm`。

## 架構與資料流

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-mcp-iframe-flow-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-mcp-iframe-flow-light.svg">
  <img alt="dsh-mcp-iframe 雙層沙箱與 JSON-RPC 橋接架構圖" src="docs/assets/dsh-mcp-iframe-flow-light.svg">
</picture>

1. **宿主解析 `ui://` 資源**：解析 MCP 伺服器回傳的 HTML 與中繼資料，在首個真實 `<head>` 標籤處注入嚴格 CSP（自動略過 HTML 註解，防止註解偽造繞過）。
2. **雙層沙箱隔離**：外層代理 iframe 與內層應用 iframe 形成隔離層，僅在明確校驗 `hostOrigin`（或 `new URL(document.referrer).origin`，拒絕 `null` / `'*'`）後轉發訊息。
3. **權杖與白名單校驗**：每筆橋接請求皆使用 `crypto.timingSafeEqual` 校驗 `sessionToken`；`tools/call` 嚴格校驗 `allowedTools` 白名單，白名單為空時預設拒絕（Fail-Closed）。
4. **受控能力與無頭降級**：`ui/open-link` 僅允許 `https:` 與 `mailto:` 協定；在無圖形介面環境下透過 `headlessFallback` 自動退化為 `hitlForm` 或純文字互動。

## 3 分鐘上手

### 1. 安裝外掛

```bash
dsh plugin --profile <name> add dsh-mcp-iframe
```

### 2. 基礎使用範例

```js
import { createSandboxHtml } from 'dsh-mcp-iframe/sandbox';
import { createBridge } from 'dsh-mcp-iframe/bridge';
import { renderSlot } from 'dsh-mcp-iframe/slot';

// 1. 產生注入嚴格 CSP 的雙層沙箱文件
const html = createSandboxHtml({
  appHtml: '<html><head></head><body><div id="app"></div></body></html>',
  connectDomains: ['https://api.example.com'],
  hostOrigin: 'https://host.example.com',
});

// 2. 建立帶工作階段權杖與工具白名單的 JSON-RPC 橋接器
const bridge = createBridge({
  sessionToken: 'secure-random-token',
  allowedTools: ['search_docs'],
  onToolCall: async (name, args) => ({ content: [{ type: 'text', text: `${name} ok` }] }),
});

// 3. 掛載或執行無頭降級渲染
const slot = renderSlot({ displayMode: 'inline', headlessFallback: true });
```

### 3. 本機校驗沙箱隔離與降級

安裝後重新啟動 profile 生效；在原始碼目錄可執行 `pnpm run check` 校驗 CSP 注入、反 `allow-same-origin` 斷言、Fail-Closed 橋接鑑權與無頭降級測試。

## 核心能力與安全邊界

| 能力模組 | 匯出路徑 | 核心機制與安全加固 |
| :--- | :--- | :--- |
| **外掛入口** | `dsh-mcp-iframe` | 註冊 `ctx.provide('mcpIframe', service)`，按需協同 `mcpManager` 與 `hitlForm` |
| **雙層沙箱與 CSP** | `dsh-mcp-iframe/sandbox` | 強制 `sandbox="allow-scripts"`（絕不附加 `allow-same-origin`）；`default-src 'none'` 嚴格 CSP，僅放行顯式 `https:` 網域；略過 HTML 註解注入首個真實 `<head>` |
| **JSON-RPC 2.0 橋接** | `dsh-mcp-iframe/bridge` | `crypto.timingSafeEqual` 校驗 `sessionToken`；`allowedTools` 為空時拒絕所有 `tools/call`；`pendingNotifications` 佇列上限 100 筆防記憶體膨脹；`ui/open-link` 僅放行 `https:` / `mailto:` |
| **宿主槽位與降級** | `dsh-mcp-iframe/slot` | 支援 `inline` / `fullscreen` / `pip` 三種顯示模式，限制 `maxActiveSessions` 並發工作階段數，無頭環境自動降級 |

## 設定

| 鍵 | 類型 | 預設值 | 說明 |
| :--- | :--- | :--- | :--- |
| `defaultDisplayMode` | `'inline' \| 'fullscreen' \| 'pip'` | `'inline'` | UI 槽位預設顯示模式 |
| `allowForms` | `boolean` | `false` | 是否允許沙箱內表單提交（`allow-forms`） |
| `allowDownloads` | `boolean` | `false` | 是否允許沙箱內觸發檔案下載（`allow-downloads`） |
| `allowPopupsToEscapeSandbox` | `boolean` | `false` | 是否允許彈窗脫離沙箱限制 |
| `hostOrigin` | `string` | `document.referrer` 來源 | 顯式宿主 Origin，拒絕 `'*'` 與 `null` |
| `maxActiveSessions` | `number` | `32` | 允許同時活躍的最大 UI 沙箱工作階段數 |
| `headlessFallback` | `boolean` | `true` | 無頭用戶端下是否自動降級為文字表單或純文字輸出 |

## 開發與授權

```bash
# 執行單元測試
npm test

# 校驗 11 語 README 結構與配置同步
npm run check:readmes

# 執行完整檢查（測試 + 文件同步）
npm run check
```

- **執行環境**：Node `^24.22.3 || >=26.13.1`，DSH `^0.4.1-alpha.1`
- **開源授權**：[Apache-2.0](LICENSE)

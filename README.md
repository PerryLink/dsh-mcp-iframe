<div align="center">

# dsh-mcp-iframe

**面向 MCP Apps 的双层沙箱隔离 `ui://` 资源宿主插件**

`v0.1.2` · `DSH ^0.4.1-alpha.1` · `Node ^24.22.3 || >=26.13.1` · `Zero Runtime Deps` · `Apache-2.0`

**简体中文** · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<!-- automd:compat -->
DSH `^0.4.1-alpha.1` · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Zero runtime deps
<!-- /automd:compat -->

## 痛点与定位

当 MCP 服务器通过 `ui://` 返回交互式前端组件时，直接在主页面渲染第三方 HTML/JS 极易引发 XSS、同源凭证泄露或越权调用工具。`dsh-mcp-iframe` 作为 DSH 的 UI 宿主插件，为 `ui://` 资源提供**默认拒绝（Fail-Closed）的双层 iframe 沙箱、严格 CSP 注入、JSON-RPC 2.0 桥接与权限白名单**，并在无头终端（CLI / 无 UI 客户端）下自动降级为文本表单或纯文本提示。

- **零运行时依赖**：纯原生 ESM 与 Node `crypto`，开箱即用。
- **双层隔离边界**：外层代理与内层应用 iframe 均强制 `sandbox="allow-scripts"`，**永不输出 `allow-same-origin`**，彻底隔绝主站 Cookie 与 DOM 访问。
- **可插拔桥接服务**：通过 `ctx.provide('mcpIframe', service)` 暴露统一服务，按需集成 `mcpManager` 与 `hitlForm`。

## 架构与数据流

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-mcp-iframe-flow-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-mcp-iframe-flow-light.svg">
  <img alt="dsh-mcp-iframe 双层沙箱与 JSON-RPC 桥接架构图" src="docs/assets/dsh-mcp-iframe-flow-light.svg">
</picture>

1. **宿主解析 `ui://` 资源**：解析 MCP 服务器返回的 HTML 与元信息，在首个真实 `<head>` 标签处注入严格 CSP（自动跳过 HTML 注释，避免注释伪造绕过）。
2. **双层沙箱隔离**：外层代理 iframe 与内层应用 iframe 形成隔离层，仅在明确校验 `hostOrigin`（或 `new URL(document.referrer).origin`，拒绝 `null` / `'*'`）后转发消息。
3. **令牌与白名单校验**：每条桥接请求均使用 `crypto.timingSafeEqual` 校验 `sessionToken`；`tools/call` 严格校验 `allowedTools` 白名单，白名单为空时默认拒绝（Fail-Closed）。
4. **受控能力与无头降级**：`ui/open-link` 仅允许 `https:` 与 `mailto:` 协议；在无图形界面环境下通过 `headlessFallback` 自动退化为 `hitlForm` 或纯文本交互。

## 3 分钟上手

### 1. 安装插件

```bash
dsh plugin --profile <name> add dsh-mcp-iframe
```

### 2. 基础使用示例

```js
import { createSandboxHtml } from 'dsh-mcp-iframe/sandbox';
import { createBridge } from 'dsh-mcp-iframe/bridge';
import { renderSlot } from 'dsh-mcp-iframe/slot';

// 1. 生成注入严格 CSP 的双层沙箱文档
const html = createSandboxHtml({
  appHtml: '<html><head></head><body><div id="app"></div></body></html>',
  connectDomains: ['https://api.example.com'],
  hostOrigin: 'https://host.example.com',
});

// 2. 创建带会话令牌与工具白名单的 JSON-RPC 桥接器
const bridge = createBridge({
  sessionToken: 'secure-random-token',
  allowedTools: ['search_docs'],
  onToolCall: async (name, args) => ({ content: [{ type: 'text', text: `${name} ok` }] }),
});

// 3. 挂载或执行无头降级渲染
const slot = renderSlot({ displayMode: 'inline', headlessFallback: true });
```

### 3. 本地校验沙箱隔离与降级

安装后重启 profile 生效；在源码目录可运行 `pnpm run check` 校验 CSP 注入、反 `allow-same-origin` 断言、Fail-Closed 桥接鉴权与无头降级测试。

## 核心能力与安全边界

| 能力模块 | 导出路径 | 核心机制与安全加固 |
| :--- | :--- | :--- |
| **插件入口** | `dsh-mcp-iframe` | 注册 `ctx.provide('mcpIframe', service)`，按需协同 `mcpManager` 与 `hitlForm` |
| **双层沙箱与 CSP** | `dsh-mcp-iframe/sandbox` | 强制 `sandbox="allow-scripts"`（绝不附加 `allow-same-origin`）；`default-src 'none'` 严格 CSP，仅放行显式 `https:` 域名；跳过 HTML 注释注入首个真实 `<head>` |
| **JSON-RPC 2.0 桥接** | `dsh-mcp-iframe/bridge` | `crypto.timingSafeEqual` 校验 `sessionToken`；`allowedTools` 为空时拒绝所有 `tools/call`；`pendingNotifications` 队列上限 100 条防内存膨胀；`ui/open-link` 仅放行 `https:` / `mailto:` |
| **宿主槽位与降级** | `dsh-mcp-iframe/slot` | 支持 `inline` / `fullscreen` / `pip` 三种显示模式，限制 `maxActiveSessions` 并发会话数，无头环境自动降级 |

## 配置说明

| 键 | 类型 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| `defaultDisplayMode` | `'inline' \| 'fullscreen' \| 'pip'` | `'inline'` | UI 槽位默认展示模式 |
| `allowForms` | `boolean` | `false` | 是否允许沙箱内表单提交（`allow-forms`） |
| `allowDownloads` | `boolean` | `false` | 是否允许沙箱内触发文件下载（`allow-downloads`） |
| `allowPopupsToEscapeSandbox` | `boolean` | `false` | 是否允许弹窗脱离沙箱限制 |
| `hostOrigin` | `string` | `document.referrer` 来源 | 显式宿主 Origin，拒绝 `'*'` 与 `null` |
| `maxActiveSessions` | `number` | `32` | 允许同时活跃的最大 UI 沙箱会话数 |
| `headlessFallback` | `boolean` | `true` | 无头客户端下是否自动降级为文本表单或纯文本输出 |

## 开发与许可

```bash
# 运行单元测试
npm test

# 校验 11 语 README 结构与配置同步
npm run check:readmes

# 运行完整检查（测试 + 文档同步）
npm run check
```

- **运行环境**：Node `^24.22.3 || >=26.13.1`，DSH `^0.4.1-alpha.1`
- **开源协议**：[Apache-2.0](LICENSE)

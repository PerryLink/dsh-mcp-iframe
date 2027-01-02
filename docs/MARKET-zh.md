# MCP Apps 双层沙箱宿主（dsh-mcp-iframe）

面向 MCP Apps（`SEP-1865` / `ui://`）的双层 iframe 隔离沙箱与 JSON-RPC 2.0 桥接宿主：零第三方依赖、永不输出 `allow-same-origin`、严格 CSP 编译与无头终端自动降级。

## 信任与资源边界

| 维度 | 当前规格 |
| :--- | :--- |
| 运行时依赖 | 零第三方运行时依赖，纯原生 ESM 与 Node `crypto` |
| 双层隔离沙箱 | 外层代理与内层应用 iframe 强制 `sandbox="allow-scripts"`，**永不附加 `allow-same-origin`** |
| 严格 CSP 与注释防护 | `default-src 'none'` 仅放行显式 `https:` 域名；跳过 HTML 注释注入首个真实 `<head>` |
| Fail-Closed 桥接鉴权 | `timingSafeEqual` 校验 `sessionToken`，拒绝 `*`/`null` Origin；`allowedTools` 为空默认拒绝所有 `tools/call` |
| 无头降级 | 无 UI 客户端自动经 `headlessFallback` 退化为 `hitlForm` 或纯文本交互 |

![dsh-mcp-iframe 双层沙箱与 JSON-RPC 桥接架构](docs/assets/dsh-mcp-iframe-flow-light.svg)

## 为什么渲染 `ui://` 必须走双层沙箱

- **隔绝主站 Cookie 与 DOM**：直接渲染外部 MCP 服务器返回的 HTML/JS 极易引发 XSS 或凭证泄露；双层 iframe 隔离彻底切断同源访问。
- **可控的链接与通知边界**：`ui/open-link` 仅放行 `https:` 与 `mailto:` 协议；`pendingNotifications` 队列硬上限 100 条，防止内存膨胀。
- **多展示模式与槽位协同**：通过 `ctx.provide('mcpIframe', service)` 暴露统一服务，支持 `inline` / `fullscreen` / `pip` 三种展示模式与 `maxActiveSessions` 并发上限。

## 快速安装

### 方式一：DSH 官方市场（推荐）

在 DeepSeek Harness 打开 **Discover（插件市场）**，搜索 `dsh-mcp-iframe` 或 `MCP Apps 双层沙箱宿主`，点击 **Install** 并按提示重启 profile 生效。

### 方式二：CLI 命令安装

```bash
dsh plugin --profile <name> add dsh-mcp-iframe
```

## 常用配置项

| 配置键 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `defaultDisplayMode` | `inline` | UI 槽位默认展示模式（`inline` / `fullscreen` / `pip`） |
| `allowForms` | `false` | 是否允许沙箱内表单提交 |
| `allowDownloads` | `false` | 是否允许沙箱内触发文件下载 |
| `allowPopupsToEscapeSandbox` | `false` | 是否允许弹窗脱离沙箱限制 |
| `hostOrigin` | `document.referrer` 来源 | 显式宿主 Origin（拒绝 `*` 与 `null`） |
| `maxActiveSessions` | `32` | 同时活跃的最大 UI 沙箱会话数 |
| `headlessFallback` | `true` | 无头客户端下自动降级为文本表单或纯文本 |

## 安全与隐私边界

- **严格反同源隔离**：外层代理与内层应用 iframe 始终不输出 `allow-same-origin`，阻断第三方 `ui://` 页面读取宿主 Cookie、LocalStorage 或 DOM。
- **Fail-Closed 权限门禁**：每条 JSON-RPC 请求使用 `crypto.timingSafeEqual` 校验 `sessionToken` 并拒绝 `*` / `null` 来源；`allowedTools` 为空时默认拒绝所有 `tools/call`。
- **受控外链与有界队列**：`ui/open-link` 仅放行 `https:` 与 `mailto:`，插件自身不发起未声明外网请求；`pendingNotifications` 硬上限 100 条，防止内存膨胀。

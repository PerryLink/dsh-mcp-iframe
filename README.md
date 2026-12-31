# dsh-mcp-iframe

[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE)

简体中文 | [English](README-en.md)

**DeepSeek Harness（DSH）零第三方依赖的 MCP Apps（`SEP-1865`, `ui://`）双层 iframe 沙箱宿主与 `postMessage` JSON-RPC 2.0 桥接插件。**

> 兼容性：DSH `^0.4.1-alpha.1` · Node `^24.22.3 || >=26.13.1` · 版本 `0.1.1` · Apache-2.0 · PerryLink 社区插件，与 DeepSeek 无官方关联。

## 安装与卸载

```sh
# 安装到指定 DSH profile
dsh plugin --profile <name> add dsh-mcp-iframe

# 卸载
dsh plugin --profile <name> remove dsh-mcp-iframe
```

## 核心能力

- **SEP-1865 双层 iframe 强隔离（`dsh-mcp-iframe/sandbox`）**
  - 外层独立 origin Sandbox Proxy + 内层严格 CSP 锁死 `sandbox="allow-scripts"`。
  - 硬性安全不变量：**永不输出 `allow-same-origin`**，防止沙箱逃逸与宿主 Cookie / Storage 泄漏。
  - `compileSandboxCsp` 默认 `default-src 'none'`，仅放行显式声明的 `https:` 域名（拒绝通配符与明文 HTTP）。
- **`postMessage` JSON-RPC 2.0 双向宿主桥（`dsh-mcp-iframe/bridge`）**
  - 会话级随机 `sessionToken` 校验，阻断跨帧伪造消息。
  - 完整实现 `ui/initialize`、`ui/notifications/initialized`（自动冲刷初始化前排队的 `tool-result`）、`ui/notifications/tool-result`、`ui/notifications/tool-cancelled`、白名单门控 `tools/call`、`ui://` 限定的 `resources/read`、`ui/message`、`ui/update-model-context`、`ui/open-link`（仅允许 `https:` / `mailto:`）与 `ui/request-display-mode`。
- **DSH UI Slot 与无头降级（`dsh-mcp-iframe/slot`）**
  - 自动解析工具 `_meta.ui.resourceUri`，生成 `@deepseek-ai/dsh-client-ui-slots` 挂载描述符。
  - 在 CLI 或无图形客户端下自动降级为结构化文本摘要。

## 导出入口

| 导出路径 | 说明 |
| :--- | :--- |
| `dsh-mcp-iframe` | Cordis 插件主入口（注册 `dshMcpIframe` 服务） |
| `dsh-mcp-iframe/sandbox` | `ui://` URI 校验、严格 CSP 编译与双层 iframe 代理生成 |
| `dsh-mcp-iframe/bridge` | 会话令牌校验的 `postMessage` JSON-RPC 2.0 宿主桥 |
| `dsh-mcp-iframe/slot` | `_meta.ui.resourceUri` 解析、UI Slot 描述符与无头降级 |

## 本地开发与验收

```powershell
cd D:\DSHproject\repos\dsh-mcp-iframe
npm.cmd test
```

## 变更日志与许可

详见 [CHANGELOG.md](CHANGELOG.md)。本仓库采用 Apache-2.0 许可证。

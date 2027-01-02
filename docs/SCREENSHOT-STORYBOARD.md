# dsh-mcp-iframe 3-Shot 实拍分镜与无头实拍方案

> 本文档为内部实拍分镜脚本（已在 `package.json#files` 中通过 `!docs/SCREENSHOT-STORYBOARD.md` 排除发包）。在真实 `1440×900` PNG 落地并通过脱敏复检前，严禁在 11 语 `README*.md` 中写入不存在的图片路径。

## 一、3-Shot 分镜矩阵（1440×900，统一深色或浅色主题）

| 镜头编号 | 目标文件名 | 画面主题 | 真实 UI / 实测要素（零虚构） | 脱敏检查要点 |
| :--- | :--- | :--- | :--- | :--- |
| **Shot 01（全宽首图）** | `docs/assets/shot01-double-sandbox-ui.png` | DSH 聊天槽位内渲染 `ui://` 双层 iframe 沙箱卡片 | 展示 `dsh-mcp-iframe` 在 DSH `inline` UI 槽位中加载 MCP Apps 交互组件，右侧或下方同时呈现严格 CSP 与 `sandbox="allow-scripts"`（无 `allow-same-origin`）隔离状态标识 | 使用合成示例域名 `api.example.com` / `host.example.com`，不暴露真实 API Key 或本机用户名 |
| **Shot 02（左栏对比）** | `docs/assets/shot02-bridge-fail-closed.png` | JSON-RPC 2.0 桥接白名单与 Fail-Closed 拦截视图 | 展示允许列表内的 `search_docs` 调用成功返回，同时展示未在 `allowedTools` 中或 `sessionToken` 无效的 `tools/call` 被 Fail-Closed 拦截的审计输出 | 会话令牌使用占位符 `secure-random-token` 或掩码前缀 |
| **Shot 03（右栏降级）** | `docs/assets/shot03-headless-fallback.png` | 无头客户端 / CLI 下的 `headlessFallback` 自动降级 | 展示当客户端无图形 UI 槽位时，`renderSlot({ headlessFallback: true })` 自动降级为 `hitlForm` 结构化表单或纯文本交互回显 | 终端提示符统一脱敏为 `$ `，隐藏本机绝对路径 |

## 二、无头 Playwright 隔离实拍方案（遵循 `C:\dshcap\` 规范）

1. **隔离目录**：在 `C:\dshcap\dsh-mcp-iframe\` 下创建独立临时 profile 与合成示例 MCP `ui://` 测试页，严禁读取用户真实 `~/.dsh` 或生产凭据。
2. **启动与视口**：以 `1440×900`、`deviceScaleFactor: 1` 启动无头 Chromium，加载本地 DSH UI 槽位宿主并触发 3 个真实场景：
   - 场景 1：渲染 `createSandboxHtml()` 输出的双层 iframe（`inline` 模式）并截取主视口为 `shot01-double-sandbox-ui.png`；
   - 场景 2：触发一次合法 `search_docs` 与一次未授权工具调用，截取桥接鉴权日志为 `shot02-bridge-fail-closed.png`；
   - 场景 3：切换无头模式调用 `renderSlot({ headlessFallback: true })`，截取 `hitlForm` / 文本降级结果为 `shot03-headless-fallback.png`。
3. **落盘与嵌入**：人工复检 3 张 PNG 无个人路径、无真实令牌后，复制到 `docs/assets/`，并在 `package.json#files` 中补充 `"docs/assets/*.png"`，再按 11 语规范嵌入全部 11 份 `README*.md` 第 11 行 `</div>` 之后。

<div align="center">

# dsh-mcp-iframe

**MCP Apps 向け二重 iframe サンドボックス `ui://` リソースホストプラグイン**

`v0.1.2` · `DSH ^0.4.1-alpha.1` · `Node ^24.22.3 || >=26.13.1` · `Zero Runtime Deps` · `Apache-2.0`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · **日本語** · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<!-- automd:compat -->
DSH `^0.4.1-alpha.1` · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Zero runtime deps
<!-- /automd:compat -->

## 課題と位置づけ

MCP サーバーが `ui://` 経由で返すインタラクティブな HTML/JS をホストページ上で直接描画すると、XSS や同一オリジン認証情報の漏えい、不正なツール呼び出しのリスクが生じます。`dsh-mcp-iframe` は DSH の UI ホストプラグインとして、**フェイルクローズ設計の二重 iframe サンドボックス、厳格な CSP 注入、JSON-RPC 2.0 ブリッジ、ツール許可リスト**を提供し、ヘッドレス環境（CLI / 非 UI クライアント）ではテキストフォームまたはプレーンテキストへ自動フォールバックします。

- **ランタイム依存ゼロ**：ネイティブ ESM と Node `crypto` のみで構成。
- **二重隔離境界**：外側のプロキシ iframe と内側のアプリ iframe の双方で `sandbox="allow-scripts"` を強制し、**`allow-same-origin` は一切出力しません**。
- **プラガブルなホストサービス**：`ctx.provide('mcpIframe', service)` を公開し、必要に応じて `mcpManager` や `hitlForm` と連携します。

## アーキテクチャとデータフロー

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-mcp-iframe-flow-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-mcp-iframe-flow-light.svg">
  <img alt="dsh-mcp-iframe 二重サンドボックスおよび JSON-RPC ブリッジ構成図" src="docs/assets/dsh-mcp-iframe-flow-light.svg">
</picture>

1. **ホストによる `ui://` 解決**：MCP の HTML ペイロードを解析し、HTML コメントをスキップした最初の実 `<head>` タグへ厳格な CSP を注入します。
2. **二重 iframe 隔離**：外側プロキシと内側アプリ iframe で不透明な境界を形成し、明示的な `hostOrigin`（または `new URL(document.referrer).origin`、`null` / `'*'` は拒否）を検証した場合のみメッセージを転送します。
3. **トークンと許可リスト検証**：全リクエストで `crypto.timingSafeEqual` により `sessionToken` を検証。`tools/call` は `allowedTools` を強制し、空リスト時はフェイルクローズで拒否します。
4. **制限付き機能とヘッドレスフォールバック**：`ui/open-link` は `https:` と `mailto:` のみ許可。GUI がない環境では `headlessFallback` により `hitlForm` またはプレーンテキストへ自動フォールバックします。

## クイックスタート

### 1. インストール

```bash
dsh plugin --profile <name> add dsh-mcp-iframe
```

### 2. 基本的な使い方

```js
import { createSandboxHtml } from 'dsh-mcp-iframe/sandbox';
import { createBridge } from 'dsh-mcp-iframe/bridge';
import { renderSlot } from 'dsh-mcp-iframe/slot';

// 1. 厳格な CSP を注入した二重サンドボックス HTML を生成
const html = createSandboxHtml({
  appHtml: '<html><head></head><body><div id="app"></div></body></html>',
  connectDomains: ['https://api.example.com'],
  hostOrigin: 'https://host.example.com',
});

// 2. セッショントークンとツール許可リスト付き JSON-RPC ブリッジを作成
const bridge = createBridge({
  sessionToken: 'secure-random-token',
  allowedTools: ['search_docs'],
  onToolCall: async (name, args) => ({ content: [{ type: 'text', text: `${name} ok` }] }),
});

// 3. スロット描画またはヘッドレスフォールバックを実行
const slot = renderSlot({ displayMode: 'inline', headlessFallback: true });
```

### 3. サンドボックス隔離とフォールバックの検証

インストール後にプロファイルを再起動します。リポジトリ内で `pnpm run check` を実行すると、厳格な CSP 注入、`allow-same-origin` 禁止アサーション、フェイルクローズ認証、ヘッドレスフォールバックを検証できます。

## 主な機能とセキュリティ境界

| モジュール | エクスポートパス | コア機構とセキュリティ強化 |
| :--- | :--- | :--- |
| **プラグイン入口** | `dsh-mcp-iframe` | `ctx.provide('mcpIframe', service)` を登録し、`mcpManager`・`hitlForm` と任意連携 |
| **二重サンドボックス & CSP** | `dsh-mcp-iframe/sandbox` | `sandbox="allow-scripts"` を強制（`allow-same-origin` は付与しない）；`default-src 'none'` の厳格 CSP で明示 `https:` ドメインのみ許可；HTML コメントを飛ばして実 `<head>` に注入 |
| **JSON-RPC 2.0 ブリッジ** | `dsh-mcp-iframe/bridge` | `crypto.timingSafeEqual` で `sessionToken` を検証；`allowedTools` が空なら `tools/call` を全拒否；`pendingNotifications` は上限 100 件；`ui/open-link` は `https:` / `mailto:` 限定 |
| **ホストスロット & 降格** | `dsh-mcp-iframe/slot` | `inline` / `fullscreen` / `pip` モードに対応し、`maxActiveSessions` で同時セッション数を制御、ヘッドレス環境では自動降格 |

## 設定

| キー | 型 | デフォルト | 説明 |
| :--- | :--- | :--- | :--- |
| `defaultDisplayMode` | `'inline' \| 'fullscreen' \| 'pip'` | `'inline'` | UI スロットのデフォルト表示モード |
| `allowForms` | `boolean` | `false` | サンドボックス内でのフォーム送信を許可するか（`allow-forms`） |
| `allowDownloads` | `boolean` | `false` | サンドボックス内でのファイルダウンロードを許可するか（`allow-downloads`） |
| `allowPopupsToEscapeSandbox` | `boolean` | `false` | ポップアップがサンドボックス制限を抜けることを許可するか |
| `hostOrigin` | `string` | `document.referrer` のオリジン | 明示的なホストオリジン（`'*'` と `null` は拒否） |
| `maxActiveSessions` | `number` | `32` | 同時にアクティブにできる最大サンドボックスセッション数 |
| `headlessFallback` | `boolean` | `true` | ヘッドレスクライアントでテキストフォームまたはプレーンテキストへ自動降格するか |

## 開発とライセンス

```bash
# ユニットテストを実行
npm test

# 11 言語 README の構造と設定同期を検証
npm run check:readmes

# 全チェックを実行（テスト + README 同期）
npm run check
```

- **動作要件**：Node `^24.22.3 || >=26.13.1`、DSH `^0.4.1-alpha.1`
- **ライセンス**：[Apache-2.0](LICENSE)

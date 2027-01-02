<div align="center">

# dsh-mcp-iframe

**MCP Apps를 위한 이중 iframe 샌드박스 `ui://` 리소스 호스트 플러그인**

`v0.1.2` · `DSH ^0.4.1-alpha.1` · `Node ^24.22.3 || >=26.13.1` · `Zero Runtime Deps` · `Apache-2.0`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · **한국어** · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<!-- automd:compat -->
DSH `^0.4.1-alpha.1` · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Zero runtime deps
<!-- /automd:compat -->

## 문제와 역할

MCP 서버가 `ui://`를 통해 반환하는 대화형 HTML/JS를 호스트 페이지에 직접 렌더링하면 XSS, 동일 출처 자격 증명 유출, 무단 도구 실행 위험이 발생합니다. `dsh-mcp-iframe`은 DSH용 UI 호스트 플러그인으로서 **기본 차단(Fail-Closed) 이중 iframe 샌드박스, 엄격한 CSP 주입, JSON-RPC 2.0 브리지, 도구 허용 목록**을 제공하며, 헤드리스 클라이언트(CLI/비 GUI)에서는 텍스트 폼이나 일반 텍스트로 자동 폴백합니다.

- **런타임 의존성 제로**: 네이티브 ESM과 Node `crypto`만으로 동작합니다.
- **이중 격리 경계**: 외부 프록시와 내부 앱 iframe 모두 `sandbox="allow-scripts"`를 강제하며 **`allow-same-origin`을 절대 출력하지 않아** 호스트 쿠키와 DOM 접근을 차단합니다.
- **플러그형 호스트 서비스**: `ctx.provide('mcpIframe', service)`를 등록하며 `mcpManager` 및 `hitlForm`과 선택적으로 연동됩니다.

## 아키텍처 및 데이터 흐름

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-mcp-iframe-flow-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-mcp-iframe-flow-light.svg">
  <img alt="dsh-mcp-iframe 이중 샌드박스 및 JSON-RPC 브리지 아키텍처" src="docs/assets/dsh-mcp-iframe-flow-light.svg">
</picture>

1. **호스트의 `ui://` 리소스 해석**: MCP HTML 페이로드를 파싱하고 HTML 주석을 건너뛴 첫 번째 실제 `<head>` 태그에 엄격한 CSP를 주입합니다.
2. **이중 iframe 격리**: 외부 프록시와 내부 앱 iframe이 불투명 경계를 형성하며, 명시적 `hostOrigin`(또는 `new URL(document.referrer).origin`, `null` / `'*'` 거부)을 검증한 뒤에만 메시지를 전달합니다.
3. **토큰 및 허용 목록 검증**: 모든 브리지 호출에서 `crypto.timingSafeEqual`로 `sessionToken`을 검증하며, `tools/call`은 `allowedTools`가 비어 있을 때 기본 차단(Fail-Closed)합니다.
4. **제어된 기능 및 헤드리스 폴백**: `ui/open-link`는 `https:` 및 `mailto:`만 허용하고, 헤드리스 환경에서는 `headlessFallback`을 통해 `hitlForm` 또는 일반 텍스트로 자동 전환됩니다.

## 빠른 시작

### 1. 설치

```bash
dsh plugin --profile <name> add dsh-mcp-iframe
```

### 2. 기본 사용 예시

```js
import { createSandboxHtml } from 'dsh-mcp-iframe/sandbox';
import { createBridge } from 'dsh-mcp-iframe/bridge';
import { renderSlot } from 'dsh-mcp-iframe/slot';

// 1. 엄격한 CSP가 주입된 이중 샌드박스 HTML 생성
const html = createSandboxHtml({
  appHtml: '<html><head></head><body><div id="app"></div></body></html>',
  connectDomains: ['https://api.example.com'],
  hostOrigin: 'https://host.example.com',
});

// 2. 세션 토큰과 도구 허용 목록이 적용된 JSON-RPC 브리지 생성
const bridge = createBridge({
  sessionToken: 'secure-random-token',
  allowedTools: ['search_docs'],
  onToolCall: async (name, args) => ({ content: [{ type: 'text', text: `${name} ok` }] }),
});

// 3. 호스트 슬롯 렌더링 또는 헤드리스 폴백 실행
const slot = renderSlot({ displayMode: 'inline', headlessFallback: true });
```

### 3. 샌드박스 격리 및 폴백 검증

설치 후 프로파일을 재시작하세요. 저장소에서 `pnpm run check`를 실행해 엄격한 CSP 주입, `allow-same-origin` 차단 검증, Fail-Closed 브리지 인증 및 헤드리스 폴백 테스트를 확인할 수 있습니다.

## 핵심 기능 및 보안 경계

| 모듈 | 내보내기 경로 | 핵심 메커니즘 및 보안 강화 |
| :--- | :--- | :--- |
| **플러그인 진입점** | `dsh-mcp-iframe` | `ctx.provide('mcpIframe', service)` 등록, `mcpManager` 및 `hitlForm` 선택적 연동 |
| **이중 샌드박스 & CSP** | `dsh-mcp-iframe/sandbox` | `sandbox="allow-scripts"` 강제(`allow-same-origin` 미출력); `default-src 'none'` 엄격 CSP로 명시적 `https:` 도메인만 허용; HTML 주석을 건너뛰어 실제 `<head>`에 주입 |
| **JSON-RPC 2.0 브리지** | `dsh-mcp-iframe/bridge` | `crypto.timingSafeEqual`로 `sessionToken` 검증; `allowedTools`가 비어 있으면 `tools/call` 전면 차단; `pendingNotifications` 최대 100건 제한; `ui/open-link`는 `https:` / `mailto:`만 허용 |
| **호스트 슬롯 & 폴백** | `dsh-mcp-iframe/slot` | `inline` / `fullscreen` / `pip` 표시 모드 지원, `maxActiveSessions` 동시 세션 제한, 헤드리스 환경 자동 폴백 |

## 설정

| 키 | 타입 | 기본값 | 설명 |
| :--- | :--- | :--- | :--- |
| `defaultDisplayMode` | `'inline' \| 'fullscreen' \| 'pip'` | `'inline'` | UI 슬롯 기본 표시 모드 |
| `allowForms` | `boolean` | `false` | 샌드박스 내부 폼 제출 허용 여부 (`allow-forms`) |
| `allowDownloads` | `boolean` | `false` | 샌드박스 내부 파일 다운로드 허용 여부 (`allow-downloads`) |
| `allowPopupsToEscapeSandbox` | `boolean` | `false` | 팝업이 샌드박스 제한을 벗어나도록 허용할지 여부 |
| `hostOrigin` | `string` | `document.referrer` 출처 | 명시적 호스트 Origin (`'*'` 및 `null` 거부) |
| `maxActiveSessions` | `number` | `32` | 동시 활성 가능한 최대 UI 샌드박스 세션 수 |
| `headlessFallback` | `boolean` | `true` | 헤드리스 클라이언트에서 텍스트 폼이나 일반 텍스트로 자동 폴백할지 여부 |

## 개발 및 라이선스

```bash
# 단위 테스트 실행
npm test

# 11개 언어 README 구조 및 설정 동기화 검사
npm run check:readmes

# 전체 검사 실행 (테스트 + 문서 동기화)
npm run check
```

- **요구 사항**: Node `^24.22.3 || >=26.13.1`, DSH `^0.4.1-alpha.1`
- **라이선스**: [Apache-2.0](LICENSE)

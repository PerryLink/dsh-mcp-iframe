<div align="center">

# dsh-mcp-iframe

**Хост-плагин двойной iframe-песочницы для `ui://`-ресурсов MCP Apps**

`v0.1.3` · `DSH ^0.4.1-alpha.1` · `Node ^24.22.3 || >=26.13.1` · `Zero Runtime Deps` · `Apache-2.0`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · **Русский**

</div>

<!-- automd:compat -->
DSH `^0.4.1-alpha.1` · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Zero runtime deps
<!-- /automd:compat -->

## Проблема и назначение

Прямой рендеринг интерактивного HTML/JS из `ui://`-ресурсов MCP-серверов на странице хоста открывает путь к XSS, утечке учётных данных того же источника и несанкционированному вызову инструментов. `dsh-mcp-iframe` предоставляет DSH **двойную iframe-песочницу с политикой fail-closed, строгую инъекцию CSP, мост JSON-RPC 2.0 и белый список инструментов**, а на headless-клиентах автоматически переходит на текстовые формы или обычный текст.

- **Ноль зависимостей времени выполнения**: Построен только на нативном ESM и Node `crypto`.
- **Двойная граница изоляции**: И внешний прокси-iframe, и внутренний iframe приложения принудительно используют `sandbox="allow-scripts"` и **никогда не добавляют `allow-same-origin`**, полностью блокируя доступ к DOM и cookie хоста.
- **Подключаемый хост-сервис**: Регистрирует `ctx.provide('mcpIframe', service)` с опциональной интеграцией `mcpManager` и `hitlForm`.

## Архитектура и поток данных

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-mcp-iframe-flow-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-mcp-iframe-flow-light.svg">
  <img alt="Архитектура двойной песочницы и моста JSON-RPC dsh-mcp-iframe" src="docs/assets/dsh-mcp-iframe-flow-light.svg">
</picture>

1. **Разрешение `ui://` на хосте**: Разбирает HTML-ответ MCP-сервера и внедряет строгий CSP в первый реальный тег `<head>` (пропуская HTML-комментарии для защиты от обхода).
2. **Изоляция двойным iframe**: Внешний прокси-iframe и внутренний iframe приложения создают непрозрачный барьер и пересылают сообщения только после проверки явного `hostOrigin` (или `new URL(document.referrer).origin`, отклоняя `null` и `'*'`).
3. **Проверка токена и белого списка**: Каждый вызов проверяет `sessionToken` через `crypto.timingSafeEqual`; `tools/call` требует `allowedTools` и блокируется (fail-closed) при пустом списке.
4. **Контролируемые возможности и headless-режим**: `ui/open-link` разрешает только схемы `https:` и `mailto:`; без графического интерфейса `headlessFallback` автоматически переходит на `hitlForm` или текст.

## Быстрый старт

### 1. Установка

```bash
dsh plugin --profile <name> add dsh-mcp-iframe
```

### 2. Базовый пример

```js
import { createSandboxHtml } from 'dsh-mcp-iframe/sandbox';
import { createBridge } from 'dsh-mcp-iframe/bridge';
import { renderSlot } from 'dsh-mcp-iframe/slot';

// 1. Создать HTML двойной песочницы со строгим CSP
const html = createSandboxHtml({
  appHtml: '<html><head></head><body><div id="app"></div></body></html>',
  connectDomains: ['https://api.example.com'],
  hostOrigin: 'https://host.example.com',
});

// 2. Создать мост JSON-RPC с токеном сессии и белым списком инструментов
const bridge = createBridge({
  sessionToken: 'secure-random-token',
  allowedTools: ['search_docs'],
  onToolCall: async (name, args) => ({ content: [{ type: 'text', text: `${name} ok` }] }),
});

// 3. Отрендерить слот хоста или выполнить headless-фолбэк
const slot = renderSlot({ displayMode: 'inline', headlessFallback: true });
```

### 3. Проверка изоляции и headless-фолбэка

Перезапустите профиль DSH после установки. В репозитории выполните `pnpm run check` для проверки строгой инъекции CSP, запрета `allow-same-origin`, fail-closed аутентификации моста и тестов headless-фолбэка.

## Возможности и границы безопасности

| Модуль | Путь экспорта | Основной механизм и усиление безопасности |
| :--- | :--- | :--- |
| **Точка входа плагина** | `dsh-mcp-iframe` | Регистрирует `ctx.provide('mcpIframe', service)` с опциональной привязкой `mcpManager` и `hitlForm` |
| **Двойная песочница и CSP** | `dsh-mcp-iframe/sandbox` | Принудительный `sandbox="allow-scripts"` (без `allow-same-origin`); строгий CSP `default-src 'none'` только для явных `https:`-доменов; пропуск HTML-комментариев при поиске `<head>` |
| **Мост JSON-RPC 2.0** | `dsh-mcp-iframe/bridge` | Проверка `sessionToken` за константное время через `crypto.timingSafeEqual`; fail-closed `tools/call` при пустом `allowedTools`; лимит 100 в `pendingNotifications`; `ui/open-link` ограничен `https:` и `mailto:` |
| **Слот хоста и фолбэк** | `dsh-mcp-iframe/slot` | Поддержка режимов `inline`, `fullscreen` и `pip`, ограничение `maxActiveSessions` и корректная работа в headless-среде |

## Конфигурация

| Ключ | Тип | По умолчанию | Описание |
| :--- | :--- | :--- | :--- |
| `defaultDisplayMode` | `'inline' \| 'fullscreen' \| 'pip'` | `'inline'` | Режим отображения UI-слота по умолчанию |
| `allowForms` | `boolean` | `false` | Разрешить отправку форм внутри песочницы (`allow-forms`) |
| `allowDownloads` | `boolean` | `false` | Разрешить загрузку файлов внутри песочницы (`allow-downloads`) |
| `allowPopupsToEscapeSandbox` | `boolean` | `false` | Разрешить всплывающим окнам выходить за ограничения песочницы |
| `hostOrigin` | `string` | origin из `document.referrer` | Явный origin хоста; отклоняет `'*'` и `null` |
| `maxActiveSessions` | `number` | `32` | Максимальное число одновременно активных сессий песочницы |
| `headlessFallback` | `boolean` | `true` | Автоматический переход на текстовые формы или обычный текст в headless-клиентах |

## Разработка и лицензия

```bash
# Запустить модульные тесты
npm test

# Проверить структуру и синхронизацию 11 README
npm run check:readmes

# Запустить полную проверку (тесты + синхронизация README)
npm run check
```

- **Требования**: Node `^24.22.3 || >=26.13.1`, DSH `^0.4.1-alpha.1`
- **Лицензия**: [Apache-2.0](LICENSE)

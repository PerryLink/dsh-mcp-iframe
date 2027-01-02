<div align="center">

# dsh-mcp-iframe

**Plugin host de recursos `ui://` en doble iframe aislado para MCP Apps**

`v0.1.2` · `DSH ^0.4.1-alpha.1` · `Node ^24.22.3 || >=26.13.1` · `Zero Runtime Deps` · `Apache-2.0`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · **Español** · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<!-- automd:compat -->
DSH `^0.4.1-alpha.1` · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Zero runtime deps
<!-- /automd:compat -->

## Problema y propósito

Renderizar directamente en la página principal el HTML/JS interactivo devuelto por servidores MCP mediante `ui://` expone al host a XSS, robo de credenciales del mismo origen y ejecución no autorizada de herramientas. `dsh-mcp-iframe` proporciona a DSH un **doble iframe sandbox con política fail-closed, inyección estricta de CSP, puente JSON-RPC 2.0 y lista blanca de herramientas**, con degradación automática a formularios de texto o texto plano en clientes headless.

- **Cero dependencias de ejecución**: Construido solo con ESM nativo y Node `crypto`.
- **Doble frontera de aislamiento**: Tanto el iframe proxy exterior como el iframe interno fuerzan `sandbox="allow-scripts"` y **nunca emiten `allow-same-origin`**, bloqueando el acceso al DOM y las cookies del host.
- **Servicio host enchufable**: Registra `ctx.provide('mcpIframe', service)` con integración opcional para `mcpManager` y `hitlForm`.

## Arquitectura y flujo de datos

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-mcp-iframe-flow-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-mcp-iframe-flow-light.svg">
  <img alt="Arquitectura de doble sandbox y puente JSON-RPC de dsh-mcp-iframe" src="docs/assets/dsh-mcp-iframe-flow-light.svg">
</picture>

1. **Resolución de `ui://` en el host**: Analiza el HTML del servidor MCP e inyecta una CSP estricta en la primera etiqueta `<head>` real (saltando comentarios HTML para evitar evasiones).
2. **Aislamiento en doble iframe**: El iframe proxy exterior y el iframe de aplicación forman un límite opaco y solo reenvían mensajes tras validar un `hostOrigin` explícito (o `new URL(document.referrer).origin`, rechazando `null` y `'*'`).
3. **Verificación de token y lista blanca**: Cada llamada del puente valida `sessionToken` mediante `crypto.timingSafeEqual`; `tools/call` aplica `allowedTools` y falla cerrado cuando la lista está vacía.
4. **Capacidades controladas y degradación headless**: `ui/open-link` solo permite esquemas `https:` y `mailto:`; en clientes sin interfaz gráfica, `headlessFallback` degrada automáticamente a `hitlForm` o texto plano.

## Inicio rápido

### 1. Instalación

```bash
dsh plugin --profile <name> add dsh-mcp-iframe
```

### 2. Uso básico

```js
import { createSandboxHtml } from 'dsh-mcp-iframe/sandbox';
import { createBridge } from 'dsh-mcp-iframe/bridge';
import { renderSlot } from 'dsh-mcp-iframe/slot';

// 1. Generar HTML de doble sandbox con CSP estricta
const html = createSandboxHtml({
  appHtml: '<html><head></head><body><div id="app"></div></body></html>',
  connectDomains: ['https://api.example.com'],
  hostOrigin: 'https://host.example.com',
});

// 2. Crear puente JSON-RPC con token de sesión y lista blanca de herramientas
const bridge = createBridge({
  sessionToken: 'secure-random-token',
  allowedTools: ['search_docs'],
  onToolCall: async (name, args) => ({ content: [{ type: 'text', text: `${name} ok` }] }),
});

// 3. Renderizar slot del host o degradación headless
const slot = renderSlot({ displayMode: 'inline', headlessFallback: true });
```

### 3. Verificar aislamiento y degradación headless

Reinicia el perfil de DSH tras la instalación. En el repositorio, ejecuta `pnpm run check` para validar la inyección estricta de CSP, el bloqueo de `allow-same-origin`, la autenticación fail-closed del puente y las pruebas de degradación headless.

## Capacidades y límites de seguridad

| Módulo | Ruta de exportación | Mecanismo central y endurecimiento |
| :--- | :--- | :--- |
| **Entrada del plugin** | `dsh-mcp-iframe` | Registra `ctx.provide('mcpIframe', service)` con enlaces opcionales a `mcpManager` y `hitlForm` |
| **Doble sandbox y CSP** | `dsh-mcp-iframe/sandbox` | Impone `sandbox="allow-scripts"` (nunca `allow-same-origin`); CSP estricta `default-src 'none'` solo con dominios `https:` explícitos; ignora comentarios HTML al ubicar `<head>` |
| **Puente JSON-RPC 2.0** | `dsh-mcp-iframe/bridge` | Verificación en tiempo constante con `crypto.timingSafeEqual` para `sessionToken`; `tools/call` fail-closed si `allowedTools` está vacío; límite de 100 en `pendingNotifications`; `ui/open-link` restringido a `https:` y `mailto:` |
| **Slot del host y fallback** | `dsh-mcp-iframe/slot` | Soporta modos `inline`, `fullscreen` y `pip`, controla `maxActiveSessions` y degrada limpiamente en entornos headless |

## Configuración

| Clave | Tipo | Predeterminado | Descripción |
| :--- | :--- | :--- | :--- |
| `defaultDisplayMode` | `'inline' \| 'fullscreen' \| 'pip'` | `'inline'` | Modo de visualización predeterminado del slot UI |
| `allowForms` | `boolean` | `false` | Permite el envío de formularios dentro del sandbox (`allow-forms`) |
| `allowDownloads` | `boolean` | `false` | Permite descargas de archivos dentro del sandbox (`allow-downloads`) |
| `allowPopupsToEscapeSandbox` | `boolean` | `false` | Permite que las ventanas emergentes escapen de las restricciones del sandbox |
| `hostOrigin` | `string` | origen de `document.referrer` | Origen explícito del host; rechaza `'*'` y `null` |
| `maxActiveSessions` | `number` | `32` | Número máximo de sesiones sandbox activas simultáneamente |
| `headlessFallback` | `boolean` | `true` | Degradación automática a formularios de texto o texto plano en clientes headless |

## Desarrollo y licencia

```bash
# Ejecutar pruebas unitarias
npm test

# Verificar estructura y sincronización de los 11 README
npm run check:readmes

# Ejecutar verificación completa (pruebas + sincronización README)
npm run check
```

- **Requisitos**: Node `^24.22.3 || >=26.13.1`, DSH `^0.4.1-alpha.1`
- **Licencia**: [Apache-2.0](LICENSE)

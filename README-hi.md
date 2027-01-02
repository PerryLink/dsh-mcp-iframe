<div align="center">

# dsh-mcp-iframe

**MCP Apps के लिए डबल-iframe सैंडबॉक्स `ui://` रिसोर्स होस्ट प्लगइन**

`v0.1.3` · `DSH ^0.4.1-alpha.1` · `Node ^24.22.3 || >=26.13.1` · `Zero Runtime Deps` · `Apache-2.0`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · **हिन्दी** · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<!-- automd:compat -->
DSH `^0.4.1-alpha.1` · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Zero runtime deps
<!-- /automd:compat -->

## समस्या और उद्देश्य

MCP सर्वर द्वारा `ui://` के माध्यम से लौटाए गए इंटरैक्टिव HTML/JS को सीधे मुख्य पृष्ठ में रेंडर करने से XSS, सेम-ऑरिजिन क्रेडेंशियल लीक और अनधिकृत टूल निष्पादन का खतरा होता है। `dsh-mcp-iframe` DSH के लिए एक UI होस्ट प्लगइन है जो **फेल-क्लोज्ड डबल-iframe सैंडबॉक्स, सख्त CSP इंजेक्शन, JSON-RPC 2.0 ब्रिज और टूल अलाउलिस्ट** प्रदान करता है, तथा हेडलेस क्लाइंट्स (CLI / बिना UI) पर अपने आप टेक्स्ट फॉर्म या सादे टेक्स्ट पर फॉलबैक करता है।

- **शून्य रनटाइम निर्भरता**: केवल नेटिव ESM और Node `crypto` पर निर्मित।
- **दोहरी आइसोलेशन सीमा**: बाहरी प्रॉक्सी और आंतरिक ऐप iframe दोनों `sandbox="allow-scripts"` लागू करते हैं और **कभी भी `allow-same-origin` नहीं जोड़ते**।
- **प्लगेबल होस्ट सेवा**: `ctx.provide('mcpIframe', service)` पंजीकृत करता है और वैकल्पिक रूप से `mcpManager` व `hitlForm` से जुड़ता है।

## आर्किटेक्चर और डेटा प्रवाह

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-mcp-iframe-flow-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-mcp-iframe-flow-light.svg">
  <img alt="dsh-mcp-iframe डबल सैंडबॉक्स और JSON-RPC ब्रिज आर्किटेक्चर" src="docs/assets/dsh-mcp-iframe-flow-light.svg">
</picture>

1. **होस्ट द्वारा `ui://` रिज़ॉल्यूशन**: MCP HTML पेलोड को पार्स करता है और HTML टिप्पणियों को छोड़कर पहले वास्तविक `<head>` टैग में सख्त CSP इंजेक्ट करता है।
2. **डबल-iframe आइसोलेशन**: बाहरी प्रॉक्सी और आंतरिक ऐप iframe एक पृथक सीमा बनाते हैं और केवल स्पष्ट `hostOrigin` (या `new URL(document.referrer).origin`, `null` / `'*'` अस्वीकृत) की पुष्टि होने पर ही संदेश आगे भेजते हैं।
3. **टोकन और अलाउलिस्ट सत्यापन**: हर ब्रिज अनुरोध `crypto.timingSafeEqual` से `sessionToken` जाँचता है; `allowedTools` खाली होने पर `tools/call` फेल-क्लोज्ड होकर अस्वीकार कर देता है।
4. **नियंत्रित क्षमताएँ और हेडलेस फॉलबैक**: `ui/open-link` केवल `https:` और `mailto:` की अनुमति देता है; बिना GUI वाले वातावरण में `headlessFallback` के ज़रिए `hitlForm` या सादे टेक्स्ट पर ऑटो-फॉलबैक होता है।

## त्वरित शुरुआत

### 1. इंस्टॉलेशन

```bash
dsh plugin --profile <name> add dsh-mcp-iframe
```

### 2. बुनियादी उपयोग

```js
import { createSandboxHtml } from 'dsh-mcp-iframe/sandbox';
import { createBridge } from 'dsh-mcp-iframe/bridge';
import { renderSlot } from 'dsh-mcp-iframe/slot';

// 1. सख्त CSP के साथ डबल-iframe सैंडबॉक्स HTML बनाएँ
const html = createSandboxHtml({
  appHtml: '<html><head></head><body><div id="app"></div></body></html>',
  connectDomains: ['https://api.example.com'],
  hostOrigin: 'https://host.example.com',
});

// 2. सेशन टोकन और टूल अलाउलिस्ट के साथ JSON-RPC ब्रिज बनाएँ
const bridge = createBridge({
  sessionToken: 'secure-random-token',
  allowedTools: ['search_docs'],
  onToolCall: async (name, args) => ({ content: [{ type: 'text', text: `${name} ok` }] }),
});

// 3. होस्ट स्लॉट रेंडर करें या हेडलेस फॉलबैक चलाएँ
const slot = renderSlot({ displayMode: 'inline', headlessFallback: true });
```

### 3. सैंडबॉक्स आइसोलेशन और फॉलबैक सत्यापित करें

इंस्टॉलेशन के बाद DSH प्रोफ़ाइल को पुनः प्रारंभ करें। रिपॉज़िटरी में `pnpm run check` चलाकर सख्त CSP इंजेक्शन, `allow-same-origin` रोकथाम, फेल-क्लोज्ड ब्रिज ऑथ और हेडलेस फॉलबैक परीक्षण सत्यापित करें।

## मुख्य क्षमताएँ और सुरक्षा सीमाएँ

| मॉड्यूल | एक्सपोर्ट पथ | मुख्य तंत्र और सुरक्षा सुदृढ़ीकरण |
| :--- | :--- | :--- |
| **प्लगइन एंट्री** | `dsh-mcp-iframe` | `ctx.provide('mcpIframe', service)` पंजीकृत करता है; `mcpManager` और `hitlForm` के साथ वैकल्पिक एकीकरण |
| **डबल सैंडबॉक्स व CSP** | `dsh-mcp-iframe/sandbox` | `sandbox="allow-scripts"` अनिवार्य (`allow-same-origin` कभी नहीं); `default-src 'none'` सख्त CSP केवल स्पष्ट `https:` डोमेन के साथ; HTML टिप्पणियाँ छोड़कर `<head>` में इंजेक्शन |
| **JSON-RPC 2.0 ब्रिज** | `dsh-mcp-iframe/bridge` | `crypto.timingSafeEqual` द्वारा `sessionToken` सत्यापन; खाली `allowedTools` पर `tools/call` अवरुद्ध; `pendingNotifications` सीमा 100; `ui/open-link` केवल `https:` / `mailto:` तक सीमित |
| **होस्ट स्लॉट व फॉलबैक** | `dsh-mcp-iframe/slot` | `inline`, `fullscreen`, `pip` मोड का समर्थन, `maxActiveSessions` सीमा, और हेडलेस वातावरण में सहज फॉलबैक |

## कॉन्फ़िगरेशन

| कुंजी | प्रकार | डिफ़ॉल्ट | विवरण |
| :--- | :--- | :--- | :--- |
| `defaultDisplayMode` | `'inline' \| 'fullscreen' \| 'pip'` | `'inline'` | UI स्लॉट का डिफ़ॉल्ट डिस्प्ले मोड |
| `allowForms` | `boolean` | `false` | सैंडबॉक्स के भीतर फ़ॉर्म सबमिट करने की अनुमति (`allow-forms`) |
| `allowDownloads` | `boolean` | `false` | सैंडबॉक्स के भीतर फ़ाइल डाउनलोड की अनुमति (`allow-downloads`) |
| `allowPopupsToEscapeSandbox` | `boolean` | `false` | क्या पॉपअप सैंडबॉक्स प्रतिबंध से बाहर निकल सकते हैं |
| `hostOrigin` | `string` | `document.referrer` ऑरिजिन | स्पष्ट होस्ट ऑरिजिन (`'*'` और `null` अस्वीकृत) |
| `maxActiveSessions` | `number` | `32` | एक साथ सक्रिय सैंडबॉक्स सत्रों की अधिकतम संख्या |
| `headlessFallback` | `boolean` | `true` | हेडलेस क्लाइंट में टेक्स्ट फ़ॉर्म या सादे टेक्स्ट पर ऑटो-फॉलबैक |

## विकास और लाइसेंस

```bash
# यूनिट टेस्ट चलाएँ
npm test

# 11-भाषा README संरचना और कॉन्फ़िग सिंक जाँचें
npm run check:readmes

# पूर्ण जाँच चलाएँ (टेस्ट + README सिंक)
npm run check
```

- **आवश्यकताएँ**: Node `^24.22.3 || >=26.13.1`, DSH `^0.4.1-alpha.1`
- **लाइसेंस**: [Apache-2.0](LICENSE)

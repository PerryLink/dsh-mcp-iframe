#!/usr/bin/env node
// 11-language README sync gate aligned with github.com/PerryLink
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const README_RE = /^README(?:[-.](?:[a-z]{2}(?:-[a-zA-Z]{2})?))?\.md$/u
const CONFIG_HEADING_RE =
  /^##\s+(?:Configuration|Config|Configuración|Configuração|Konfiguration|Конфигурация|Настройка|配置|配置项|配置说明|設定|설정|कॉन्फ़िगरेशन|कॉन्फ़िगर)(?:\s|$)/iu
const SEPARATOR_ROW_RE = /^\|\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)+\|?\s*$/u
const INSTALL_RE = /\b(?:dsh|dsh1024)\s+plugin\s+(?:(?:--profile\s+\S+\s+)?add|install)\s+[^\r\n`"|)]+/gu

const HEADER_CELLS = new Set([
  'key', 'flag', 'option', 'name', 'setting', 'field', 'parameter', 'param', 'env', 'variable', 'property',
  '键', '配置键', '配置项', '参数', '选项', '字段', '属性', '名称', '变量',
  '鍵', '設定鍵', '設定項', '參數', '選項', '欄位', '屬性', '名稱', '變數',
  'キー', '設定キー', 'フィールド', '項目', 'オプション', 'パラメータ', '名前',
  '키', '필드', '항목', '옵션', '매개변수', '이름', '설정',
  'clave', 'opción', 'opcion', 'nombre', 'parámetro', 'parametro', 'campo', 'configuración', 'configuracion', 'ajuste',
  'chave', 'opção', 'opcao', 'nome', 'parâmetro', 'parametro', 'configuração', 'configuracao',
  'clé', 'cle', 'champ', 'paramètre', 'parametre', 'nom',
  'schlüssel', 'schluessel', 'feld', 'einstellung', 'wert',
  'ключ', 'поле', 'параметр', 'опция', 'настройка', 'имя',
  'कुंजी', 'विकल्प', 'नाम', 'पैरामीटर', 'फ़ील्ड', 'सेटिंग',
])

const discoverReadmes = (dir) =>
  readdirSync(dir)
    .filter((name) => README_RE.test(name))
    .sort((a, b) => (a === 'README.md' ? -1 : b === 'README.md' ? 1 : a.localeCompare(b)))

const sectionCount = (text) => (text.match(/^## /gmu) ?? []).length
const extractInstallCommands = (text) => [...new Set((text.match(INSTALL_RE) ?? []).map((m) => m.replace(/\s+#.*$/u, '').trim()).filter(Boolean))]
const extractConfigSection = (text) => {
  const lines = text.split(/\r?\n/u)
  const start = lines.findIndex((line) => CONFIG_HEADING_RE.test(line.trim()))
  if (start === -1) return null
  const end = lines.findIndex((line, idx) => idx > start && /^##\s+/u.test(line))
  return lines.slice(start + 1, end === -1 ? undefined : end)
}
const extractTableKeys = (sectionLines) => {
  const keys = []
  for (let i = 0; i < sectionLines.length; i++) {
    const line = sectionLines[i].trim()
    if (!line.startsWith('|')) continue
    const nextLine = (sectionLines[i + 1] ?? '').trim()
    if (SEPARATOR_ROW_RE.test(nextLine)) { i++; continue }
    if (SEPARATOR_ROW_RE.test(line)) continue
    const rawKey = line.split('|').map((c) => c.trim())[1]
    if (!rawKey || /^[\s:-]+$/u.test(rawKey)) continue
    if (HEADER_CELLS.has(rawKey.replace(/[*_`]/gu, '').trim().toLowerCase())) continue
    const tokens = [...rawKey.matchAll(/`([^`]+)`/gu)].map((m) => m[1].trim()).filter(Boolean)
    if (tokens.length > 0) keys.push(...tokens)
    else keys.push(rawKey.replace(/[*_]/gu, '').trim())
  }
  return [...new Set(keys)]
}
const extractSwitcherTargets = (text) => [...new Set([...text.matchAll(/\((README(?:[-.][a-zA-Z-]+)?\.md)\)/gu)].map((m) => m[1]))]

const files = discoverReadmes(root)
const failures = []
if (!files.includes('README.md')) failures.push('README.md is missing')
if (files.length < 2) failures.push(`expected at least 2 README language files, found ${files.length}`)

const contents = new Map()
for (const file of files) {
  const p = path.join(root, file)
  if (!existsSync(p)) { failures.push(`${file} is missing`); continue }
  const text = readFileSync(p, 'utf8')
  if (!text.trim()) { failures.push(`${file} is empty`); continue }
  contents.set(file, text)
}

const src = contents.get('README.md')
if (!src) { console.error('readme-sync failed:\n  - README.md missing'); process.exit(1) }

const srcSections = sectionCount(src)
const srcInstalls = extractInstallCommands(src)
const srcConfigSection = extractConfigSection(src)
const srcConfigKeys = srcConfigSection ? extractTableKeys(srcConfigSection) : []

for (const [file, text] of contents.entries()) {
  if (sectionCount(text) !== srcSections) failures.push(`${file}: section count ${sectionCount(text)} !== ${srcSections}`)
  const installs = extractInstallCommands(text)
  for (const cmd of srcInstalls) if (!installs.includes(cmd)) failures.push(`${file}: missing install command "${cmd}"`)
  if (srcConfigKeys.length > 0) {
    const sec = extractConfigSection(text)
    if (!sec) failures.push(`${file}: missing Configuration section`)
    else {
      const keys = extractTableKeys(sec)
      for (const k of srcConfigKeys) if (!keys.includes(k)) failures.push(`${file}: missing config key "${k}"`)
    }
  }
  const targets = extractSwitcherTargets(text)
  for (const peer of files) if (peer !== file && !targets.includes(peer)) failures.push(`${file}: missing switcher link to ${peer}`)
}

if (failures.length > 0) {
  console.error('readme-sync failed:')
  for (const f of failures) console.error(`  - ${f}`)
  process.exit(1)
}
console.log(`readme-sync passed: ${files.length} language files (${srcSections} sections, ${srcConfigKeys.length} config keys)`)

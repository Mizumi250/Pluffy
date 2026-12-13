// ============================================================
// ARKZEN ENGINE — NUXT ROUTER v1.0
// Nuxt 4 stack. Reads the same ParsedTatemono as the Vue stack and only the
// @arkzen:web:*:vue blocks (parsed.webFrameworks.vue). The React page blocks
// are ignored here.
//
// Nuxt routes come from files, so each page gets two layers:
//   app/routes/{tat}/{page}.vue                   ← thin Nuxt route file (dir.pages = 'routes'):
//                                                   definePageMeta (head + config live in generated <name>.meta.ts, applied by app.vue), renders the wrapper
//   app/routes/{tat}/index.vue                    ← root redirect to the first page (when there is no index page)
//   app/routes/{tat}/[...slug].vue                ← @arkzen:web:error:404:vue, answered with HTTP 404
//   app/pages/{tat}/{page}.vue                    ← page wrapper (guard, layouts, transition, config)
//   app/pages/{tat}/{Pascal}Page.vue              ← author's @arkzen:web:page:vue:{page} SFC
//   app/pages/{tat}/components/{File}.vue|.ts     ← @@file bodies of @arkzen:web:components:vue:*
//   app/pages/{tat}/components/constants.ts       ← preamble: constants
//   app/pages/{tat}/components/hooks.ts           ← preamble: composables (use*)
//   app/pages/{tat}/components/utils.ts           ← preamble: functions
//   app/pages/{tat}/components/types.ts           ← preamble: types / interfaces / enums
//   app/pages/{tat}/styles/global.css             ← @arkzen:web:style:vue
//   app/pages/{tat}/styles/{Name}.module.css      ← @arkzen:web:style:vue:{Name}
//   app/pages/{tat}/not-found.vue                 ← @arkzen:web:error:404:vue
//   app/pages/{tat}/ServerErrorPage.vue           ← @arkzen:web:error:500:vue
//   app/pages/{tat}/error-boundary.vue            ← generated onErrorCaptured boundary
//   app/pages/{tat}/offline.vue                   ← PWA offline page (pwa-builder.ts)
//   arkzen/core/layouts/custom/{tat}-{name}.vue   ← @arkzen:web:layout:vue:{name}
//   app/arkzen/generated/{tat}.animations.ts      ← @arkzen:web:animation:vue + pageVariants
//   app/arkzen/generated/{tat}.scripts.ts         ← @arkzen:web:script:vue
//   app/arkzen/generated/{tat}.{name}.script.ts   ← @arkzen:web:script:vue:{name}
//
// app/pages/ is a plain source folder for Nuxt (it is not scanned for routes), so
// the wrapper, component and layout code is the same as the Vue stack's.
// Every route file carries `tatemono: '<tat>'` in its page meta and lives in
// app/routes/<tat>/, so export.js scopes by folder, then hoists '/<tat>/' to '/'.
// ============================================================

import * as fs   from 'fs'
import * as path from 'path'
import ts from 'typescript'
import type { ParsedTatemono, ArkzenFrameworkBlocks, ArkzenFrameworkPage } from '../types'
import { emitTatemonoStyles } from './lib/dsl-style-emitter'
import { copyAssetsToPublic, cleanOldAssets } from './assets'
import { writeSitemap } from './sitemap'
import { getRegistry } from './registry'
import { pageHeadTags, mergeHeadTags, headLiteral } from './parser'
import { parsePWAConfig } from './pwa-builder.shared'

const APP_DIR       = path.resolve(process.cwd(), 'app')
const PAGES_DIR     = path.join(APP_DIR, 'pages')
const ROUTES_DIR    = path.join(APP_DIR, 'routes')
const GENERATED_DIR = path.join(APP_DIR, 'arkzen', 'generated')
const LAYOUTS_DIR   = path.join(process.cwd(), 'arkzen', 'core', 'layouts', 'custom')
const LABEL         = 'Arkzen Nuxt Router'

type VueBlocks = ArkzenFrameworkBlocks
type VueLayout = VueBlocks['layouts'][number]

// ─── Helpers ──────────────────────────────────────────────────────────────────

export function toPascalCase(str: string): string {
  return str.split(/[-_\s]+/).filter(Boolean).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join('')
}

function toCamelCase(str: string): string {
  const p = toPascalCase(str)
  return p.charAt(0).toLowerCase() + p.slice(1)
}

function toKebabCase(str: string): string {
  return str.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/([A-Z])([A-Z][a-z])/g, '$1-$2').toLowerCase()
}

function writeIfChanged(file: string, body: string): void {
  if (fs.existsSync(file) && fs.readFileSync(file, 'utf-8') === body) return
  fs.writeFileSync(file, body, 'utf-8')
}

function ensureDir(dir: string): void {
  fs.mkdirSync(dir, { recursive: true })
}

function header(title: string, extra = ''): string {
  return `ARKZEN GENERATED — ${title} [Nuxt]${extra ? `\n${extra}` : ''}\nDO NOT EDIT — edit the tatemono instead\nGenerated: ${new Date().toISOString()}`
}

function tsHeader(title: string, extra = ''): string {
  return `// ============================================================\n${header(title, extra).split('\n').map(l => `// ${l}`).join('\n')}\n// ============================================================\n`
}

function htmlHeader(title: string, extra = ''): string {
  return `<!--\n  ${header(title, extra).split('\n').join('\n  ')}\n-->\n`
}

// The Vue blocks of a tatemono (always defined; empty when it has none).
export function vueBlocksOf(tatemono: ParsedTatemono): VueBlocks {
  return tatemono.webFrameworks?.vue ?? { pages: [], layouts: [], components: [], styles: [], scripts: [], errorHandlers: [] }
}

export function hasNuxtPages(tatemono: ParsedTatemono): boolean {
  return vueBlocksOf(tatemono).pages.length > 0
}

// Rewrites './{tat}.scripts' / './{tat}.{name}.script' imports to the generated folder.
function rewriteScriptImports(code: string): string {
  return code.replace(
    /from\s+['"]\.\/([\w-]+\.scripts|[\w-]+\.[\w-]+\.script)['"]/g,
    `from '@/arkzen/generated/$1'`,
  )
}

// ─── SFC import injection ─────────────────────────────────────────────────────
// Pages and component files may use the tatemono's own components, constants,
// composables, utilities and types without importing them (same rule as the
// React stacks). The generator adds the import lines to <script setup>.

interface LocalNames {
  components: string[]       // .vue files in components/
  constants:  Set<string>
  hooks:      Set<string>
  utils:      Set<string>
  types:      Set<string>
  styleModules: string[]     // named style blocks
}

const SCRIPT_SETUP_RE = /<script\b[^>]*\bsetup\b[^>]*>/
const SCRIPT_ANY_RE   = /<script\b([^>]*)>/

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function stripComments(code: string): string {
  return code
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:'"`])\/\/[^\n]*/g, '$1')
}

function isDeclaredOrImported(code: string, name: string): boolean {
  const n = escapeRe(name)
  // The import clause may only hold identifiers, braces, commas and whitespace.
  // Tatemonos are often written without semicolons, so a looser pattern would
  // run from one import into later template text.
  return new RegExp(`\\bimport\\s+(?:type\\s+)?[\\w$\\s,{}*]*?\\b${n}\\b[\\w$\\s,{}*]*?\\bfrom\\s*['"]`).test(code) ||
    new RegExp(`\\b(?:const|let|var|function|class|interface|type|enum)\\s+${n}\\b`).test(code)
}

function references(code: string, name: string): boolean {
  return new RegExp(`(?<![\\w$.])${escapeRe(name)}(?![\\w$])`).test(code)
}

// Template use of a component: <Name …> or <name-kebab …>. A one-word
// kebab name (Table → table, Form → form) is a native HTML tag, so only
// multi-word kebab names count.
function usedAsTag(code: string, name: string): boolean {
  const kebab = toKebabCase(name)
  return new RegExp(`<${escapeRe(name)}[\\s/>]`).test(code) ||
    (kebab.includes('-') && new RegExp(`<${escapeRe(kebab)}[\\s/>]`).test(code))
}

function referencesComponent(code: string, name: string): boolean {
  return usedAsTag(code, name) || references(code, name)
}

// Built-in components and the Link adapter are imported automatically when
// a template uses them as a tag (an explicit import always wins).
const BUILTIN_COMPONENTS: Record<string, string> = {
  Link:           `import { Link } from '@/arkzen/core/adapters/Link'`,
  Modal:          `import { Modal } from '@/arkzen/core/components/Modal'`,
  Drawer:         `import { Drawer } from '@/arkzen/core/components/Drawer'`,
  Dialog:         `import { Dialog } from '@/arkzen/core/components/Dialog'`,
  Tooltip:        `import { Tooltip } from '@/arkzen/core/components/Tooltip'`,
  Breadcrumb:     `import { Breadcrumb } from '@/arkzen/core/components/Breadcrumb'`,
  Table:          `import { Table } from '@/arkzen/core/components/Table'`,
  Form:           `import { Form } from '@/arkzen/core/components/Form'`,
  Field:          `import { Field } from '@/arkzen/core/components/Form'`,
  Pagination:     `import { Pagination } from '@/arkzen/core/components/Pagination'`,
  Loading:        `import { Loading } from '@/arkzen/core/components/Loading'`,
  PageTransition: `import { PageTransition } from '@/arkzen/core/components/PageTransition'`,
  Badge:          `import { Badge } from '@/arkzen/core/components/Badge'`,
  Avatar:         `import { Avatar } from '@/arkzen/core/components/Avatar'`,
  EmptyState:     `import { EmptyState } from '@/arkzen/core/components/EmptyState'`,
  Chart:          `import { Chart } from '@/arkzen/core/components/Chart'`,
  FileUpload:     `import { FileUpload } from '@/arkzen/core/components/FileUpload'`,
  Map:            `import { Map } from '@/arkzen/core/components/Map'`,
  RichTextEditor: `import { RichTextEditor } from '@/arkzen/core/components/RichTextEditor'`,
  SortableList:   `import { SortableList } from '@/arkzen/core/components/SortableList'`,
}

function scriptLang(sfc: string): string {
  const m = sfc.match(SCRIPT_ANY_RE)
  const lang = m?.[1].match(/\blang=["']([\w]+)["']/)?.[1]
  return lang ?? 'ts'
}

// selfName: the component's own name, never self-imported.
// fromDir: 'page' (app/pages/{tat}/) or 'components' (app/pages/{tat}/components/).
function buildLocalImports(sfc: string, names: LocalNames, fromDir: 'page' | 'components', selfName?: string): string[] {
  const code  = stripComments(sfc)
  const comps = fromDir === 'page' ? './components/' : './'
  const style = fromDir === 'page' ? './styles/' : '../styles/'
  const lines: string[] = []

  for (const c of names.components) {
    if (c === selfName) continue
    if (isDeclaredOrImported(code, c)) continue
    if (referencesComponent(code, c)) lines.push(`import ${c} from '${comps}${c}.vue'`)
  }
  const named = (set: Set<string>, file: string, typeOnly = false) => {
    const used = [...set].filter(n => n !== selfName && !isDeclaredOrImported(code, n) && references(code, n)).sort()
    if (used.length) lines.push(`import ${typeOnly ? 'type ' : ''}{ ${used.join(', ')} } from '${comps}${file}'`)
  }
  named(names.constants, 'constants')
  named(names.hooks, 'hooks')
  named(names.utils, 'utils')
  named(names.types, 'types', true)

  const template = code.replace(/<script\b[\s\S]*?<\/script>/g, ' ')
  for (const [name, line] of Object.entries(BUILTIN_COMPONENTS)) {
    if (names.components.includes(name) || name === selfName) continue
    if (isDeclaredOrImported(code, name)) continue
    if (usedAsTag(template, name)) lines.push(line)
  }

  // A named style block whose name matches this file gets `styles` in scope
  if (selfName && names.styleModules.includes(selfName) && !isDeclaredOrImported(code, 'styles')) {
    lines.push(`import styles from '${style}${selfName}.module.css'`)
  }
  return lines
}

export function injectScriptSetupImports(sfc: string, importLines: string[]): string {
  if (importLines.length === 0) return sfc
  const block = importLines.join('\n')
  const setup = sfc.match(SCRIPT_SETUP_RE)
  if (setup && setup.index !== undefined) {
    const at = setup.index + setup[0].length
    return `${sfc.slice(0, at)}\n${block}${sfc.slice(at)}`
  }
  // No <script setup>: add one next to the existing <script> (same lang), or at the top.
  return `<script setup lang="${scriptLang(sfc)}">\n${block}\n</script>\n\n${sfc}`
}

// ─── Components block: preamble split ─────────────────────────────────────────

interface PreambleSplit {
  imports:   string[]
  constants: Map<string, string>
  hooks:     Map<string, string>
  utils:     Map<string, string>
  types:     Map<string, string>
}

// Leading comments stay above the declaration; `export` goes on the declaration itself
function withExport(text: string): string {
  const lead = text.match(/^(?:\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/)*/)?.[0] ?? ''
  const rest = text.slice(lead.length)
  return /^export\b/.test(rest) ? text : `${lead}export ${rest}`
}

function splitPreamble(code: string): PreambleSplit {
  const out: PreambleSplit = { imports: [], constants: new Map(), hooks: new Map(), utils: new Map(), types: new Map() }
  if (!code.trim()) return out
  const sf = ts.createSourceFile('preamble.ts', code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  for (const st of sf.statements) {
    const text = code.slice(st.getFullStart(), st.getEnd()).trim()
    if (ts.isImportDeclaration(st)) { out.imports.push(text); continue }
    if (ts.isInterfaceDeclaration(st) || ts.isTypeAliasDeclaration(st) || ts.isEnumDeclaration(st)) {
      out.types.set(st.name.text, withExport(text)); continue
    }
    if (ts.isFunctionDeclaration(st) && st.name) {
      const n = st.name.text
      ;(/^use[A-Z]/.test(n) ? out.hooks : out.utils).set(n, withExport(text)); continue
    }
    if (ts.isClassDeclaration(st) && st.name) { out.utils.set(st.name.text, withExport(text)); continue }
    if (ts.isVariableStatement(st)) {
      const decl = st.declarationList.declarations[0]
      if (decl && ts.isIdentifier(decl.name)) {
        const n = decl.name.text
        const init = decl.initializer
        const isFn = !!init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init))
        const target = /^use[A-Z]/.test(n) ? out.hooks
          : /^[A-Z][A-Z0-9_]*$/.test(n) ? out.constants
          : isFn ? out.utils
          : out.constants
        target.set(n, withExport(text))
        continue
      }
    }
    // Anything else (expression statements, export lists…) goes with the utilities.
    out.utils.set(`__stmt_${out.utils.size}`, text)
  }
  return out
}

function importedNames(importText: string): string[] {
  const names: string[] = []
  const def = importText.match(/^import\s+(?:type\s+)?([A-Za-z_$][\w$]*)\s*(?:,|from)/)
  if (def) names.push(def[1])
  const ns = importText.match(/\*\s+as\s+([A-Za-z_$][\w$]*)/)
  if (ns) names.push(ns[1])
  const braces = importText.match(/\{([^}]*)\}/)
  if (braces) {
    for (const part of braces[1].split(',')) {
      const p = part.trim().replace(/^type\s+/, '')
      if (!p) continue
      const alias = p.split(/\s+as\s+/)
      names.push((alias[1] ?? alias[0]).trim())
    }
  }
  return names
}

function writePreambleFile(
  dir: string, file: string, decls: Map<string, string>, imports: string[],
  siblings: Record<string, Map<string, string>>, title: string,
): void {
  const target = path.join(dir, `${file}.ts`)
  if (decls.size === 0) { if (fs.existsSync(target)) fs.rmSync(target); return }
  const body = [...decls.values()].join('\n\n')
  const code = stripComments(body)
  const lines: string[] = []
  for (const imp of imports) {
    if (importedNames(imp).some(n => references(code, n))) lines.push(rewriteScriptImports(imp))
  }
  for (const [sib, map] of Object.entries(siblings)) {
    if (sib === file) continue
    const used = [...map.keys()].filter(n => !n.startsWith('__stmt_') && references(code, n)).sort()
    if (used.length) lines.push(`import ${sib === 'types' ? 'type ' : ''}{ ${used.join(', ')} } from './${sib}'`)
  }
  fs.writeFileSync(target, `${tsHeader(title)}\n${lines.length ? lines.join('\n') + '\n\n' : ''}${body}\n`, 'utf-8')
}

function generateComponentFiles(tatName: string, blocks: VueBlocks, tatDir: string, styleModules: string[]): LocalNames {
  const compDir = path.join(tatDir, 'components')
  const names: LocalNames = { components: [], constants: new Set(), hooks: new Set(), utils: new Set(), types: new Set(), styleModules }

  if (blocks.components.length === 0) {
    if (fs.existsSync(compDir)) fs.rmSync(compDir, { recursive: true, force: true })
    return names
  }
  if (fs.existsSync(compDir)) fs.rmSync(compDir, { recursive: true, force: true })
  ensureDir(compDir)

  // Preambles of all blocks share the four files.
  const merged: PreambleSplit = { imports: [], constants: new Map(), hooks: new Map(), utils: new Map(), types: new Map() }
  const files: Array<{ name: string; raw: string }> = []
  for (const section of blocks.components) {
    const preamble = section.files ? (section.preamble ?? '') : section.raw
    const split = splitPreamble(preamble)
    merged.imports.push(...split.imports)
    for (const k of ['constants', 'hooks', 'utils', 'types'] as const) {
      for (const [n, t] of split[k]) merged[k].set(merged[k].has(n) ? `${n}__${merged[k].size}` : n, t)
    }
    for (const f of section.files ?? []) files.push({ name: f.name, raw: f.raw })
  }

  const realNames = (m: Map<string, string>) => new Set([...m.keys()].filter(k => !k.startsWith('__stmt_') && !k.includes('__')))
  names.constants = realNames(merged.constants)
  names.hooks     = realNames(merged.hooks)
  names.utils     = realNames(merged.utils)
  names.types     = realNames(merged.types)
  names.components = files.filter(f => f.name.endsWith('.vue')).map(f => f.name.replace(/\.vue$/, ''))

  const siblings = { constants: merged.constants, hooks: merged.hooks, utils: merged.utils, types: merged.types }
  for (const k of ['constants', 'hooks', 'utils', 'types'] as const) {
    writePreambleFile(compDir, k, merged[k], merged.imports, siblings, `${tatName}/components/${k}`)
  }

  for (const f of files) {
    const target = path.join(compDir, f.name)
    if (f.name.endsWith('.vue')) {
      const self = f.name.replace(/\.vue$/, '')
      const sfc = rewriteScriptImports(f.raw)
      const withImports = injectScriptSetupImports(sfc, buildLocalImports(sfc, names, 'components', self))
      fs.writeFileSync(target, `${htmlHeader(`${tatName}/components/${f.name}`)}${withImports}\n`, 'utf-8')
    } else {
      fs.writeFileSync(target, `${tsHeader(`${tatName}/components/${f.name}`)}\n${rewriteScriptImports(f.raw)}\n`, 'utf-8')
    }
    console.log(`[${LABEL}] ✓ Component file: components/${f.name}`)
  }
  return names
}

// ─── Layouts ─────────────────────────────────────────────────────────────────

function parsePageLayoutDecl(raw: string): { guard?: 'auth' | 'guest'; layout?: string } {
  const t = raw.trim()
  const m = t.match(/^\+?(auth|guest)(?::([a-zA-Z0-9_-]+))?$/)
  if (m) return { guard: m[1] as 'auth' | 'guest', layout: m[2] ?? undefined }
  return { layout: t || undefined }
}

function resolveLayoutChain(layoutName: string, allLayouts: VueLayout[]): string[] {
  const chain: string[] = []
  const visited = new Set<string>()
  let current: string | undefined = layoutName
  while (current) {
    if (visited.has(current)) throw new Error(`[${LABEL}] Layout chain cycle at: "${current}"`)
    visited.add(current)
    chain.unshift(current)
    current = allLayouts.find(l => l.name === current)?.parent
  }
  return chain
}

function layoutComponentName(layout: string): string {
  if (layout === 'guest') return 'GuestLayout'
  if (layout === 'auth')  return 'AuthLayout'
  return `${toPascalCase(layout)}Layout`
}

function layoutImport(layout: string, tatName: string): string {
  if (layout === 'guest') return `import { GuestLayout } from '@/arkzen/core/layouts/GuestLayout'`
  if (layout === 'auth')  return `import { AuthLayout } from '@/arkzen/core/layouts/AuthLayout'`
  return `import ${layoutComponentName(layout)} from '@/arkzen/core/layouts/custom/${tatName}-${layout}.vue'`
}

function generateCustomLayouts(tatName: string, blocks: VueBlocks, names: LocalNames): void {
  // Remove stale layout files of this tatemono first
  if (fs.existsSync(LAYOUTS_DIR)) {
    for (const f of fs.readdirSync(LAYOUTS_DIR)) {
      if (f.startsWith(`${tatName}-`) && f.endsWith('.vue')) fs.rmSync(path.join(LAYOUTS_DIR, f), { force: true })
    }
  }
  if (blocks.layouts.length === 0) return
  ensureDir(LAYOUTS_DIR)
  for (const layout of blocks.layouts) {
    const file = `${tatName}-${layout.name}.vue`
    let sfc = rewriteScriptImports(layout.raw.trim())
    // Layouts live outside the pages folder: point local imports at the pages folder
    const local = buildLocalImports(sfc, names, 'page').map(l =>
      l.replace(/from '\.\/(components|styles)\//, `from '@/pages/${tatName}/$1/`))
    sfc = injectScriptSetupImports(sfc, local)
    fs.writeFileSync(path.join(LAYOUTS_DIR, file), `${htmlHeader(`custom layout ${tatName}/${layout.name}`)}${sfc}\n`, 'utf-8')
    console.log(`[${LABEL}] ✓ Custom layout: ${file}`)
  }
}

// ─── Animation file ───────────────────────────────────────────────────────────

function generateAnimationFile(tatemono: ParsedTatemono, blocks: VueBlocks): string | null {
  if (!blocks.animation) return null
  const animFnName = toCamelCase(tatemono.meta.name) + 'Animations'

  let clean = blocks.animation.raw
    .replace(/^\s*import\s+\{?\s*gsap\s*\}?\s+from\s+['"]gsap['"];?\s*$/gm, '')
    .replace(/^\s*import\s+\{\s*ScrollTrigger\s*\}\s+from\s+['"]gsap\/ScrollTrigger['"];?\s*$/gm, '')
    .replace(/gsap\.registerPlugin\(.*\)\s*;?\n?/g, '')
    .replace(new RegExp(`\\bexport\\s+const\\s+${animFnName}\\b`), `const ${animFnName}`)
    .replace(`const ${animFnName}`, `export const ${animFnName}`)
    .replace(/\*\/\s*$/, '')
    .trim()

  clean = clean.replace(
    /(export\s+const\s+pageVariants\s*=\s*\{[\s\S]*?^\})(?!\s*as const)/m,
    '$1 as const',
  )
  const pageVariantsBlock = /export\s+const\s+pageVariants\b/.test(clean) ? '' : `

export const pageVariants = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' } },
  exit:    { opacity: 0, y: -8, transition: { duration: 0.2 } },
} as const`

  return `${tsHeader(`animations ${tatemono.meta.name}`, `The wrapper calls ${animFnName}(pageRef) on mount when it exists;\npageRef.current and pageRef.value are the page element.`)}
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

${rewriteScriptImports(clean)}${pageVariantsBlock}
`
}

// ─── Script files ─────────────────────────────────────────────────────────────

function cleanScriptFiles(tatName: string): void {
  if (!fs.existsSync(GENERATED_DIR)) return
  for (const f of fs.readdirSync(GENERATED_DIR)) {
    if (f === `${tatName}.scripts.ts` || (f.startsWith(`${tatName}.`) && f.endsWith('.script.ts'))) {
      fs.rmSync(path.join(GENERATED_DIR, f), { force: true })
    }
  }
}

function generateScriptFiles(tatName: string, blocks: VueBlocks): void {
  cleanScriptFiles(tatName)
  if (!blocks.script && blocks.scripts.length === 0) return
  ensureDir(GENERATED_DIR)
  if (blocks.script) {
    fs.writeFileSync(path.join(GENERATED_DIR, `${tatName}.scripts.ts`),
      `${tsHeader(`script ${tatName}`, 'Source: @arkzen:web:script:vue (global)')}\n${rewriteScriptImports(blocks.script.raw.replace(/\*\/\s*$/, '').trim())}\n`, 'utf-8')
    console.log(`[${LABEL}] ✓ Global script file generated`)
  }
  for (const s of blocks.scripts) {
    fs.writeFileSync(path.join(GENERATED_DIR, `${tatName}.${s.name}.script.ts`),
      `${tsHeader(`script ${tatName}/${s.name}`, `Source: @arkzen:web:script:vue:${s.name}`)}\n${rewriteScriptImports(s.raw.replace(/\*\/\s*$/, '').trim())}\n`, 'utf-8')
    console.log(`[${LABEL}] ✓ Named script: ${tatName}.${s.name}.script.ts`)
  }
}

// ─── web:config → runtime config literal ─────────────────────────────────────

function configLiteral(tatemono: ParsedTatemono): string {
  return JSON.stringify(tatemono.config ?? {})
}

// ─── Page files ───────────────────────────────────────────────────────────────

function pageComponentName(pageName: string): string {
  return `${toPascalCase(pageName)}Page`
}

function generatePageFiles(
  tatemono: ParsedTatemono, blocks: VueBlocks, page: ArkzenFrameworkPage, tatDir: string,
  names: LocalNames, hasGlobalStyle: boolean, hasAnimation: boolean, hasBoundary: boolean,
): void {
  const tatName = tatemono.meta.name
  const compName = pageComponentName(page.name)

  // 1. Author SFC
  const sfc = rewriteScriptImports(page.raw)
  const withImports = injectScriptSetupImports(sfc, buildLocalImports(sfc, names, 'page', compName))
  fs.writeFileSync(path.join(tatDir, `${compName}.vue`),
    `${htmlHeader(`${tatName}/${page.name} (page body)`, `Source: @arkzen:web:page:vue:${page.name}`)}${withImports}\n`, 'utf-8')

  // 2. Wrapper
  const decl = parsePageLayoutDecl(page.layout)
  const imports: string[] = []
  const opens: string[] = []
  const closes: string[] = []
  const layoutCfg = (tatemono.config?.layout ?? {}) as Record<string, { className?: string; container?: string } | undefined>
  const classAttr = (layout: string) => {
    const c = layoutCfg[layout]?.className
    return c ? ` class="${c.replace(/"/g, '&quot;')}"` : ''
  }
  const containers: string[] = []

  if (decl.guard) {
    const isGuestOnly = decl.guard === 'guest' && tatemono.meta.auth &&
      ['login', 'register', 'forgot-password', 'reset-password'].includes(page.name)
    imports.push(layoutImport(decl.guard, tatName))
    const comp = layoutComponentName(decl.guard)
    // redirect-to is a string literal so export.js rewrites '/<tat>/' with the other paths
    const props = [
      `tatemono="${tatName}"`,
      decl.guard === 'auth' ? `redirect-to="/${tatName}/login"` : `redirect-to="/${tatName}/dashboard"`,
      decl.guard === 'auth' ? ':require-auth="true"' : isGuestOnly ? ':guest-only="true"' : '',
    ].filter(Boolean).join(' ')
    opens.push(`<${comp} ${props}${classAttr(decl.guard)}>`)
    closes.unshift(`</${comp}>`)
    if (layoutCfg[decl.guard]?.container) containers.push(layoutCfg[decl.guard]!.container!)
  }
  if (decl.layout) {
    for (const name of resolveLayoutChain(decl.layout, blocks.layouts)) {
      imports.push(layoutImport(name, tatName))
      const comp = layoutComponentName(name)
      opens.push(`<${comp}${classAttr(name)}>`)
      closes.unshift(`</${comp}>`)
      if (layoutCfg[name]?.container) containers.push(layoutCfg[name]!.container!)
    }
  }

  const animFnName = toCamelCase(tatName) + 'Animations'
  const animImport = hasAnimation
    ? `import * as arkzenAnimations from '@/arkzen/generated/${tatName}.animations'`
    : ''
  const boundaryImport = hasBoundary ? `import ArkzenErrorBoundary from './error-boundary.vue'` : ''

  const indent = (n: number) => '  '.repeat(n)
  let depth = 1
  const lines: string[] = []
  for (const o of opens) lines.push(indent(depth++) + o)
  if (hasBoundary) lines.push(indent(depth++) + '<ArkzenErrorBoundary>')
  for (const c of containers) lines.push(indent(depth++) + `<div class="${c.replace(/"/g, '&quot;')}">`)
  lines.push(indent(depth++) + `<motion.div :variants="pageVariants" initial="initial" animate="animate" exit="exit">`)
  lines.push(indent(depth++) + `<div ref="pageEl" class="arkzen-page">`)
  lines.push(indent(depth) + `<${compName} />`)
  lines.push(indent(--depth) + `</div>`)
  lines.push(indent(--depth) + `</motion.div>`)
  for (let i = 0; i < containers.length; i++) lines.push(indent(--depth) + '</div>')
  if (hasBoundary) lines.push(indent(--depth) + '</ArkzenErrorBoundary>')
  for (const c of closes) lines.push(indent(--depth) + c)

  const wrapper = `${htmlHeader(`${tatName}/${page.name}`, `Layout: ${page.layout}`)}<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { motion } from 'motion-v'
import { setActiveTatemono } from '@/arkzen/core/stores/authStore'
import { setArkzenConfig } from '@/arkzen/core/lib/config'
${[...new Set(imports)].join('\n')}
${[animImport, boundaryImport].filter(Boolean).join('\n')}
import ${compName} from './${compName}.vue'
${hasGlobalStyle ? `import './styles/global.css'\n` : ''}
setActiveTatemono('${tatName}')
setArkzenConfig(${configLiteral(tatemono)})

${hasAnimation
    ? `const pageVariants = (arkzenAnimations as Record<string, any>).pageVariants ?? {}
const animate = (arkzenAnimations as Record<string, any>).${animFnName} as ((pageRef: { current: HTMLElement | null; value: HTMLElement | null }) => void | (() => void)) | undefined`
    : `const pageVariants = {}
const animate: ((pageRef: { current: HTMLElement | null; value: HTMLElement | null }) => void | (() => void)) | undefined = undefined`}
const pageEl = ref<HTMLElement | null>(null)
let cleanup: void | (() => void)

onMounted(() => {
  if (!pageEl.value || !animate) return
  cleanup = animate({ current: pageEl.value, value: pageEl.value })
})
onBeforeUnmount(() => { if (typeof cleanup === 'function') cleanup() })
</script>

<template>
${lines.join('\n')}
</template>
`
  fs.writeFileSync(path.join(tatDir, `${page.name}.vue`), wrapper, 'utf-8')
}

// ─── Error pages ──────────────────────────────────────────────────────────────

function generateErrorPages(tatName: string, blocks: VueBlocks, tatDir: string, names: LocalNames): { has404: boolean; has500: boolean } {
  let has404 = false
  let has500 = false
  for (const f of ['not-found.vue', 'ServerErrorPage.vue', 'error-boundary.vue']) {
    const p = path.join(tatDir, f)
    if (fs.existsSync(p)) fs.rmSync(p)
  }
  for (const handler of blocks.errorHandlers) {
    const sfc = rewriteScriptImports(handler.raw)
    if (handler.type === '404') {
      has404 = true
      const body = injectScriptSetupImports(sfc, buildLocalImports(sfc, names, 'page', 'NotFoundPage'))
      fs.writeFileSync(path.join(tatDir, 'not-found.vue'),
        `${htmlHeader(`${tatName}/not-found`, `Rendered by /${tatName}/:pathMatch(.*)* for unmatched sub-paths.`)}${body}\n`, 'utf-8')
      console.log(`[${LABEL}] ✓ Not-found page: /${tatName}/* → not-found.vue`)
    }
    if (handler.type === '500') {
      has500 = true
      const body = injectScriptSetupImports(sfc, buildLocalImports(sfc, names, 'page', 'ServerErrorPage'))
      fs.writeFileSync(path.join(tatDir, 'ServerErrorPage.vue'),
        `${htmlHeader(`${tatName}/ServerErrorPage`, 'Source: @arkzen:web:error:500:vue. Receives a `reset` prop and may emit "reset".')}${body}\n`, 'utf-8')
      fs.writeFileSync(path.join(tatDir, 'error-boundary.vue'), `${htmlHeader(`${tatName}/error-boundary`, 'Catches render and lifecycle errors of every page of this tatemono.')}<script setup lang="ts">
import { ref, onErrorCaptured } from 'vue'
import ServerErrorPage from './ServerErrorPage.vue'

const hasError = ref(false)
const declaresReset = (() => {
  const props = (ServerErrorPage as { props?: unknown }).props
  if (Array.isArray(props)) return props.includes('reset')
  return !!props && typeof props === 'object' && 'reset' in props
})()

function reset(): void {
  hasError.value = false
}

onErrorCaptured((error, _instance, info) => {
  console.error('[Arkzen] ${tatName} error boundary caught:', error, info)
  hasError.value = true
  return false
})
</script>

<template>
  <ServerErrorPage v-if="hasError" v-bind="declaresReset ? { reset } : {}" @reset="reset" />
  <slot v-else />
</template>
`, 'utf-8')
      console.log(`[${LABEL}] ✓ Error boundary: ${tatName}/error-boundary.vue`)
    }
  }
  return { has404, has500 }
}

// ─── Route files ──────────────────────────────────────────────────────────────

export interface NuxtRoute {
  tatName:   string
  pageName:  string
  path:      string
  auth:      boolean
  redirect?: string
}

function attr(s: string): string {
  return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
}

/**
 * Service worker registration for a PWA tatemono, done by app.vue on the client. An inline
 * <script> in the head breaks Vite's dev CSS handling in Nuxt (stylesheets get requested as
 * module scripts), and a plain client-side register() needs no script tag at all.
 */
function swFor(tatemono: ParsedTatemono): { url: string; scope: string } | null {
  if (!(tatemono.meta.pwa || tatemono.webMeta?.pwa) || !parsePWAConfig(tatemono)) return null
  return { url: `/sw-${tatemono.meta.name}.js`, scope: `/${tatemono.meta.name}/` }
}

/** Full head for each page that has @arkzen:meta:web:page metadata, keyed by page name. */
function pageHeads(tatemono: ParsedTatemono, pages: ArkzenFrameworkPage[]): Record<string, unknown> {
  const heads: Record<string, unknown> = {}
  for (const page of pages) {
    const tags = pageHeadTags(tatemono, page.name)
    if (tags) heads[page.name] = mergeHeadTags(headFor(tatemono), tags)
  }
  return heads
}

/** The useHead() argument for one tatemono: meta:web title, description, favicon, og, twitter, and the PWA tags. */
function headFor(tatemono: ParsedTatemono): Record<string, unknown> {
  const webMeta = tatemono.webMeta
  const meta = tatemono.meta
  const title = webMeta?.title ?? webMeta?.label ?? meta.name
  const description = webMeta?.description ?? meta.description ?? ''
  const favicon = webMeta?.favicon ?? meta.favicon
  const og = webMeta?.og
  const twitter = webMeta?.twitter

  const metaTags: Record<string, string>[] = []
  if (description) metaTags.push({ name: 'description', content: description })
  metaTags.push({ property: 'og:title', content: og?.title ?? title })
  if (description || og?.description) metaTags.push({ property: 'og:description', content: og?.description ?? description })
  if (og?.image) metaTags.push({ property: 'og:image', content: og.image })
  if (og?.url)   metaTags.push({ property: 'og:url', content: og.url })
  metaTags.push({ property: 'og:type', content: og?.type ?? 'website' })
  if (twitter) {
    metaTags.push({ name: 'twitter:card', content: twitter.card ?? 'summary_large_image' })
    metaTags.push({ name: 'twitter:title', content: twitter.title ?? title })
    if (twitter.description || description) metaTags.push({ name: 'twitter:description', content: twitter.description ?? description })
    if (twitter.image) metaTags.push({ name: 'twitter:image', content: twitter.image })
  }

  const link: Record<string, string>[] = []
  if (favicon) {
    link.push({
      rel: 'icon',
      href: [...favicon].length <= 2
        ? `data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>${favicon}</text></svg>`
        : favicon,
    })
  }

  const head: Record<string, unknown> = { title }
  if (tatemono.meta.pwa || tatemono.webMeta?.pwa) {
    const pwa = parsePWAConfig(tatemono)
    if (pwa) {
      link.push({ rel: 'manifest', href: `/manifest-${tatemono.meta.name}.json` })
      metaTags.push({ name: 'theme-color', content: pwa.theme_color })
    }
  }
  head.meta = metaTags
  if (link.length) head.link = link
  return head
}

function routeFileHeader(tatName: string, what: string): string {
  return `<!--
  ARKZEN GENERATED — Nuxt route file (${tatName}: ${what})
  Auto-generated by the Arkzen engine. DO NOT EDIT — managed by the engine.
-->
`
}

// Route files are what Nuxt's page scanner watches. Rewriting them in place (and
// only when the content changed) keeps the route table stable during a rebuild;
// deleting the folder and recreating it makes the scanner miss the re-added files.
const writtenRouteFiles = new Set<string>()

function writeRouteFile(tatName: string, file: string, body: string): void {
  ensureDir(path.join(ROUTES_DIR, tatName))
  const target = path.join(ROUTES_DIR, tatName, file)
  writtenRouteFiles.add(target)
  if (fs.existsSync(target) && fs.readFileSync(target, 'utf-8') === body) return
  // Write-then-rename: the scanner never reads a truncated, half written route file
  const tmp = `${target}.tmp`
  fs.writeFileSync(tmp, body, 'utf-8')
  fs.renameSync(tmp, target)
}

/** Removes route files of this tatemono that this build did not write (pages that were deleted). */
function pruneStaleRouteFiles(tatName: string): void {
  const dir = path.join(ROUTES_DIR, tatName)
  if (!fs.existsSync(dir)) return
  for (const f of fs.readdirSync(dir)) {
    const full = path.join(dir, f)
    if (!writtenRouteFiles.has(full)) fs.rmSync(full, { recursive: true, force: true })
  }
}

/** One thin Nuxt route file per page. */
function writePageRouteFile(tatemono: ParsedTatemono, pageName: string, file: string): void {
  const tatName = tatemono.meta.name
  writeRouteFile(tatName, file, `${routeFileHeader(tatName, pageName)}<script setup lang="ts">
import Page from '@/pages/${tatName}/${pageName}.vue'

definePageMeta({ name: '${tatName}:${pageName}', tatemono: '${tatName}', auth: ${tatemono.meta.auth} })
</script>

<template>
  <Page />
</template>
`)
}

function writeRedirectRouteFile(tatName: string, auth: boolean, redirect: string): void {
  writeRouteFile(tatName, 'index.vue', `${routeFileHeader(tatName, 'root redirect')}<script setup lang="ts">
definePageMeta({ name: '${tatName}:__root_redirect', tatemono: '${tatName}', auth: ${auth}, redirect: '${redirect}' })
</script>

<template>
  <div />
</template>
`)
}

function writeNotFoundRouteFile(tatName: string): void {
  writeRouteFile(tatName, '[...slug].vue', `${routeFileHeader(tatName, '404')}<script setup lang="ts">
import NotFound from '@/pages/${tatName}/not-found.vue'

definePageMeta({ name: '${tatName}:not-found', tatemono: '${tatName}', auth: false })
if (import.meta.server) setResponseStatus(useRequestEvent()!, 404)
</script>

<template>
  <NotFound />
</template>
`)
}

function rootRedirectTarget(tatemono: ParsedTatemono, pages: ArkzenFrameworkPage[]): string | null {
  if (pages.some(p => p.name === 'index')) return null
  const guard = (p: ArkzenFrameworkPage) => parsePageLayoutDecl(p.layout).guard
  const firstGuest = pages.find(p => guard(p) === 'guest')
  const firstAuth  = pages.find(p => guard(p) === 'auth')
  const target = tatemono.meta.auth
    ? (firstGuest ?? firstAuth ?? pages[0])
    : (firstAuth ?? firstGuest ?? pages[0])
  return target ? `/${tatemono.meta.name}/${target.name}` : null
}

// ─── Main: register tatemono pages ────────────────────────────────────────────

export function registerNuxtPages(tatemono: ParsedTatemono): void {
  const tatName = tatemono.meta.name
  const blocks  = vueBlocksOf(tatemono)
  const tatDir  = path.join(PAGES_DIR, tatName)

  if (blocks.pages.length === 0) {
    throw new Error(`[${LABEL}] ${tatName} has no @arkzen:web:page:vue:<name> block. The Nuxt stack only reads :vue page blocks.`)
  }

  // Clean rebuild of this tatemono's page folder (keeps nothing stale)
  if (fs.existsSync(tatDir)) fs.rmSync(tatDir, { recursive: true, force: true })
  ensureDir(tatDir)
  console.log(`[${LABEL}] Registering ${blocks.pages.length} page(s) for: ${tatName}`)

  const styleSource = {
    styles: [
      ...(blocks.styleGlobal ? [{ raw: blocks.styleGlobal.raw }] : []),
      ...blocks.styles.map(s => ({ name: s.name, raw: s.raw })),
    ],
  }
  const styleInfo = emitTatemonoStyles(styleSource, tatDir, { loggerLabel: LABEL })

  const names = generateComponentFiles(tatName, blocks, tatDir, styleInfo.namedStyles)
  generateCustomLayouts(tatName, blocks, names)
  const { has404, has500 } = generateErrorPages(tatName, blocks, tatDir, names)

  ensureDir(GENERATED_DIR)
  const animPath = path.join(GENERATED_DIR, `${tatName}.animations.ts`)
  const animContent = generateAnimationFile(tatemono, blocks)
  if (animContent) {
    fs.writeFileSync(animPath, animContent, 'utf-8')
    console.log(`[${LABEL}] ✓ Animation file generated`)
  } else if (fs.existsSync(animPath)) {
    fs.rmSync(animPath)
  }
  generateScriptFiles(tatName, blocks)

  // Route files are rewritten in place; stale ones are pruned after the pass below
  const routesDir = path.join(ROUTES_DIR, tatName)
  ensureDir(routesDir)
  for (const f of [...writtenRouteFiles]) if (f.startsWith(routesDir + path.sep)) writtenRouteFiles.delete(f)

  // Page head and web:config live in a generated module, not in the route files: the route
  // files then only change when pages are added, removed or their auth changes, and Nuxt's
  // page scanner (and with it the route table) stays untouched by metadata edits.
  ensureDir(GENERATED_DIR)
  writeIfChanged(path.join(GENERATED_DIR, `${tatName}.meta.ts`),
    `// ARKZEN GENERATED — ${tatName} head + config [Nuxt]. DO NOT EDIT — edit the tatemono instead.\nexport default {\n  config: ${configLiteral(tatemono)},\n  head: ${headLiteral(headFor(tatemono))},\n  pages: ${headLiteral(pageHeads(tatemono, blocks.pages))},\n  sw: ${JSON.stringify(swFor(tatemono))},\n}\n`)
  let routeCount = 0
  for (const page of blocks.pages) {
    generatePageFiles(tatemono, blocks, page, tatDir, names, styleInfo.hasGlobalStyle, !!animContent, has500)
    writePageRouteFile(tatemono, page.name, `${page.name}.vue`)
    routeCount++
    console.log(`[${LABEL}] ✓ ${page.name === 'index' ? `/${tatName}` : `/${tatName}/${page.name}`} [nuxt]`)
  }

  const redirect = rootRedirectTarget(tatemono, blocks.pages)
  if (redirect) {
    writeRedirectRouteFile(tatName, tatemono.meta.auth, redirect)
    routeCount++
    console.log(`[${LABEL}] ✓ Root redirect: /${tatName} → ${redirect}`)
  }
  if (tatemono.meta.pwa || tatemono.webMeta?.pwa) {
    // offline.vue is written by pwa-builder.ts; the route is written here
    writePageRouteFile(tatemono, 'offline', 'offline.vue')
    routeCount++
  }
  if (has404) {
    writeNotFoundRouteFile(tatName)
    routeCount++
    console.log(`[${LABEL}] ✓ Catch-all 404 route: /${tatName}/* (HTTP 404)`)
  }
  pruneStaleRouteFiles(tatName)
  console.log(`[${LABEL}] ✓ Route files written: ${routeCount} route(s)`)

  try {
    writeSitemap(getRegistry())
    writeRobotsTxt()
  } catch {
    console.log(`[${LABEL}] ⚠ Sitemap generation skipped`)
  }

  try {
    const tatemonosDir = path.resolve(process.cwd(), '..', '..', '..', 'tatemonos')
    const assetsPath   = path.join(tatemonosDir, tatName, 'assets')
    const publicDir    = path.resolve(process.cwd(), 'public')
    cleanOldAssets(tatName, publicDir)
    if (!copyAssetsToPublic(tatName, assetsPath, publicDir)) console.log(`[Arkzen Assets] No assets folder for ${tatName}`)
  } catch (e) {
    console.log(`[Arkzen Assets] ⚠ Asset distribution skipped: ${e}`)
  }
}

function writeRobotsTxt(): void {
  const publicDir = path.resolve(process.cwd(), 'public')
  ensureDir(publicDir)
  fs.writeFileSync(path.join(publicDir, 'robots.txt'), `User-agent: *
Allow: /

Sitemap: ${process.env.VITE_SITE_URL || 'http://localhost:5173'}/sitemap.xml
`, 'utf-8')
  console.log(`[${LABEL}] ✓ robots.txt generated`)
}

// ─── Unregister ───────────────────────────────────────────────────────────────

export function softUnregisterNuxtPages(tatName: string): void {
  const animPath = path.join(GENERATED_DIR, `${tatName}.animations.ts`)
  if (fs.existsSync(animPath)) fs.rmSync(animPath)
  const metaPath = path.join(GENERATED_DIR, `${tatName}.meta.ts`)
  if (fs.existsSync(metaPath)) fs.rmSync(metaPath)
  cleanScriptFiles(tatName)
  const routesDir = path.join(ROUTES_DIR, tatName)
  if (fs.existsSync(routesDir)) fs.rmSync(routesDir, { recursive: true, force: true })
}

export function unregisterNuxtPages(tatName: string): void {
  const tatDir = path.join(PAGES_DIR, tatName)
  if (fs.existsSync(tatDir)) {
    fs.rmSync(tatDir, { recursive: true, force: true })
    console.log(`[${LABEL}] ✓ Removed pages: ${tatName}`)
  }
  softUnregisterNuxtPages(tatName)
  if (fs.existsSync(LAYOUTS_DIR)) {
    for (const f of fs.readdirSync(LAYOUTS_DIR)) {
      if (f.startsWith(`${tatName}-`) && f.endsWith('.vue')) fs.rmSync(path.join(LAYOUTS_DIR, f), { force: true })
    }
  }
}

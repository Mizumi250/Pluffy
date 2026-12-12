// ============================================================
// ARKZEN ENGINE — VUE+INERTIA ROUTER v1.0
// Vue 3 + Inertia equivalent of react-inertia/arkzen/core/inertia-router.ts.
// Generation rules (imports, components, layouts, styles, errors, scripts,
// animations) are the Vue+Vite rules (vue/arkzen/core/vue-router.ts);
// only the output places differ. Reads parsed.webFrameworks.vue.
//
// Output (all inside engine/backend/laravel-inertia/):
//   resources/js/vue/Pages/{Tat}/{Page}.vue                 ← page wrapper (guard, layouts, transition, config)
//   resources/js/vue/Pages/{Tat}/{Page}Page.vue             ← author's @arkzen:web:page:vue:{page} SFC
//   resources/js/vue/Pages/{Tat}/components/*               ← @@file bodies + preamble files
//   resources/js/vue/Pages/{Tat}/styles/*                   ← @arkzen:web:style:vue[:Name]
//   resources/js/vue/Pages/{Tat}/NotFound.vue               ← @arkzen:web:error:404:vue
//   resources/js/vue/Pages/{Tat}/ServerErrorPage.vue        ← @arkzen:web:error:500:vue
//   resources/js/vue/Pages/{Tat}/error-boundary.vue         ← generated onErrorCaptured boundary
//   resources/js/vue/Pages/{Tat}/Offline.vue                ← PWA offline page (pwa-builder.ts)
//   resources/js/vue/arkzen/core/layouts/custom/{tat}-{name}.vue ← @arkzen:web:layout:vue:{name}
//   resources/js/vue/arkzen/generated/{tat}.animations.ts   ← @arkzen:web:animation:vue + pageVariants
//   resources/js/vue/arkzen/generated/{tat}.scripts.ts      ← @arkzen:web:script:vue
//   resources/js/vue/arkzen/generated/{tat}.{name}.script.ts← @arkzen:web:script:vue:{name}
//   resources/js/vue/arkzen/generated/{tat}.pwa.ts          ← SW registration (pwa-builder.ts)
//   routes/modules/{tat}.pages.php                          ← Inertia::render('{Tat}/{Page}') routes
//   routes/modules/hub.pages.php                            ← GET / → 'Hub' (written once)
//   resources/views/app.blade.php                           ← meta:web head + @vite(vue entry, 'build-vue')
//   public/sitemap.xml, public/robots.txt, public/assets/{tat}/…
//
// {Tat} and {Page} are PascalCase (inventory-app/item-list → InventoryApp/ItemList),
// the same component names react-inertia gives Inertia::render().
// resources/js/vue/app.ts resolves them with import.meta.glob('./Pages/**/*.vue').
// ============================================================

import * as fs   from 'fs'
import * as path from 'path'
import ts from 'typescript'
import type { ParsedTatemono, ArkzenFrameworkBlocks, ArkzenFrameworkPage } from '../types'
import { emitTatemonoStyles } from './lib/dsl-style-emitter'
import { copyAssetsToPublic, cleanOldAssets } from './assets'
import { writeSitemap } from './sitemap'
import { getRegistry } from './registry'
import { pageHeadTags, headLiteral, CLIENT_HEAD_HELPER } from './parser'
import { parsePWAConfig } from './pwa-builder'

const ROOT_DIR      = path.resolve(process.cwd(), '..', '..', '..')
export const BACKEND_DIR = path.join(ROOT_DIR, 'engine', 'backend', 'laravel-inertia')
const VUE_DIR       = path.join(BACKEND_DIR, 'resources', 'js', 'vue')
const PAGES_DIR     = path.join(VUE_DIR, 'Pages')
const GENERATED_DIR = path.join(VUE_DIR, 'arkzen', 'generated')
const LAYOUTS_DIR   = path.join(VUE_DIR, 'arkzen', 'core', 'layouts', 'custom')
const ROUTES_DIR    = path.join(BACKEND_DIR, 'routes', 'modules')
const PUBLIC_DIR    = path.join(BACKEND_DIR, 'public')
const LABEL         = 'Arkzen Vue Inertia Router'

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

function ensureDir(dir: string): void {
  fs.mkdirSync(dir, { recursive: true })
}

function header(title: string, extra = ''): string {
  return `ARKZEN GENERATED — ${title} [Vue+Inertia]${extra ? `\n${extra}` : ''}\nDO NOT EDIT — edit the tatemono instead\nGenerated: ${new Date().toISOString()}`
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

export function hasVuePages(tatemono: ParsedTatemono): boolean {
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
// fromDir: 'page' (Pages/{Tat}/) or 'components' (Pages/{Tat}/components/).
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
      l.replace(/from '\.\/(components|styles)\//, `from '@/Pages/${toPascalCase(tatName)}/$1/`))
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

  const pageHead = pageHeadTags(tatemono, page.name)
  const headScript = pageHead
    ? `\n${CLIENT_HEAD_HELPER}let releaseHead: (() => void) | undefined
onMounted(() => { releaseHead = arkzenApplyHead(${headLiteral({ ...pageHead, title: undefined })}) })
onBeforeUnmount(() => releaseHead?.())\n`
    : ''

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
  lines.push(indent(depth) + `<${compName} v-bind="bodyProps" />`)
  lines.push(indent(--depth) + `</div>`)
  lines.push(indent(--depth) + `</motion.div>`)
  for (let i = 0; i < containers.length; i++) lines.push(indent(--depth) + '</div>')
  if (hasBoundary) lines.push(indent(--depth) + '</ArkzenErrorBoundary>')
  for (const c of closes) lines.push(indent(--depth) + c)

  // Inertia <Head>: the tatemono title (the blade only carries the last-built
  // tatemono's meta, so each page sets its own) plus, for PWA, the manifest
  // link and theme color (there is no index.html on this stack).
  const pwa = (tatemono.meta.pwa || tatemono.webMeta?.pwa) ? parsePWAConfig(tatemono) : null
  const pageTitle = String(pageHead?.title ?? tatemono.webMeta?.title ?? tatemono.webMeta?.label ?? tatemono.meta.name)
  const headLines = [`    <title>${pageTitle.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</title>`]
  if (pwa) {
    headLines.push(`    <link rel="manifest" href="/manifest-${tatName}.json" />`)
    headLines.push(`    <meta name="theme-color" content="${String(pwa.theme_color).replace(/"/g, '&quot;')}" />`)
  }
  const headBlock = `  <Head>\n${headLines.join('\n')}\n  </Head>\n`

  const wrapper = `${htmlHeader(`${tatName}/${page.name}`, `Layout: ${page.layout}\nInertia component: ${toPascalCase(tatName)}/${toPascalCase(page.name)}`)}<script setup lang="ts">
import { ref, computed, useAttrs, onMounted, onBeforeUnmount } from 'vue'
import { motion } from 'motion-v'
import { Head } from '@inertiajs/vue3'
import { setActiveTatemono } from '@/arkzen/core/stores/authStore'
import { setArkzenConfig } from '@/arkzen/core/lib/config'
${[...new Set(imports)].join('\n')}
${[animImport, boundaryImport].filter(Boolean).join('\n')}
import ${compName} from './${compName}.vue'
${hasGlobalStyle ? `import './styles/global.css'\n` : ''}
defineOptions({ inheritAttrs: false })

setActiveTatemono('${tatName}')
setArkzenConfig(${configLiteral(tatemono)})

// Inertia passes the page props (Inertia::render data + shared props) to this
// wrapper. The body receives the ones it declares with defineProps; the rest
// stay readable through usePage().props.
const attrs = useAttrs()
const declaredProps: string[] = (() => {
  const p = (${compName} as { props?: unknown }).props
  if (Array.isArray(p)) return p as string[]
  return p && typeof p === 'object' ? Object.keys(p) : []
})()
const bodyProps = computed(() => {
  const out: Record<string, unknown> = {}
  for (const k of declaredProps) if (k in attrs) out[k] = attrs[k]
  return out
})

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
${headScript}</script>

<template>
${headBlock}${lines.join('\n')}
</template>
`
  fs.writeFileSync(path.join(tatDir, `${toPascalCase(page.name)}.vue`), wrapper, 'utf-8')
}

// ─── Error pages ──────────────────────────────────────────────────────────────

function generateErrorPages(tatName: string, blocks: VueBlocks, tatDir: string, names: LocalNames): { has404: boolean; has500: boolean } {
  let has404 = false
  let has500 = false
  for (const f of ['NotFound.vue', 'ServerErrorPage.vue', 'error-boundary.vue']) {
    const p = path.join(tatDir, f)
    if (fs.existsSync(p)) fs.rmSync(p)
  }
  for (const handler of blocks.errorHandlers) {
    const sfc = rewriteScriptImports(handler.raw)
    if (handler.type === '404') {
      has404 = true
      const body = injectScriptSetupImports(sfc, buildLocalImports(sfc, names, 'page', 'NotFoundPage'))
      fs.writeFileSync(path.join(tatDir, 'NotFound.vue'),
        `${htmlHeader(`${tatName}/NotFound`, `Rendered by the /${tatName}/{any} catch-all route for unmatched sub-paths.`)}${body}\n`, 'utf-8')
      console.log(`[${LABEL}] ✓ Not-found page: /${tatName}/* → NotFound.vue`)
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

// ─── File-name collisions ─────────────────────────────────────────────────────
// Every file of Pages/{Tat}/ shares one folder: wrappers ({Page}.vue), bodies
// ({Page}Page.vue) and the reserved NotFound / ServerErrorPage / Offline /
// error-boundary files. Two pages whose names map to the same file would
// overwrite each other, so the build stops with a clear message instead.

function checkFileCollisions(tatemono: ParsedTatemono, pages: ArkzenFrameworkPage[]): void {
  const owners = new Map<string, string>()
  const claim = (file: string, owner: string) => {
    const prev = owners.get(file.toLowerCase())
    if (prev) throw new Error(`[${LABEL}] ${tatemono.meta.name}: ${owner} and ${prev} both map to Pages/${toPascalCase(tatemono.meta.name)}/${file}. Rename one of the pages.`)
    owners.set(file.toLowerCase(), owner)
  }
  claim('NotFound.vue', 'the 404 page')
  claim('ServerErrorPage.vue', 'the 500 page')
  claim('Offline.vue', 'the PWA offline page')
  claim('error-boundary.vue', 'the error boundary')
  for (const page of pages) {
    claim(`${toPascalCase(page.name)}.vue`, `page "${page.name}"`)
    claim(`${pageComponentName(page.name)}.vue`, `page "${page.name}" (body)`)
  }
}

// ─── PHP page routes ──────────────────────────────────────────────────────────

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

function generatePageRouteFile(tatemono: ParsedTatemono, pages: ArkzenFrameworkPage[], has404: boolean, hasOffline: boolean): string {
  const tatName   = tatemono.meta.name
  const tatPascal = toPascalCase(tatName)
  const redirect  = rootRedirectTarget(tatemono, pages)
  const lines: string[] = []

  lines.push(`<?php`)
  lines.push(`// ============================================================`)
  lines.push(`// ARKZEN GENERATED PAGE ROUTES — ${tatName} [Vue+Inertia]`)
  lines.push(`// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.`)
  lines.push(`// Generated: ${new Date().toISOString()}`)
  lines.push(`// Pages: ${pages.map(p => p.name).join(', ')}`)
  lines.push(`// ============================================================`)
  lines.push(``)
  lines.push(`use Illuminate\\Support\\Facades\\Route;`)
  lines.push(``)
  lines.push(`// ── Inertia Page Routes ──────────────────────────────────────`)
  lines.push(`Route::middleware(['web'])->group(function () {`)
  if (redirect) {
    lines.push(`    // No index page — redirect root to first landing page (same rule as the other stacks)`)
    lines.push(`    Route::redirect('/${tatName}', '${redirect}');`)
    lines.push(``)
  }
  for (const page of pages) {
    const routePath = page.name === 'index' ? `/${tatName}` : `/${tatName}/${page.name}`
    lines.push(`    // Page: ${page.name}`)
    lines.push(`    Route::get('${routePath}', function () {`)
    lines.push(`        return \\Inertia\\Inertia::render('${tatPascal}/${toPascalCase(page.name)}');`)
    lines.push(`    });`)
    lines.push(``)
  }
  if (hasOffline) {
    lines.push(`    // Offline page (PWA)`)
    lines.push(`    Route::get('/${tatName}/offline', function () {`)
    lines.push(`        return \\Inertia\\Inertia::render('${tatPascal}/Offline');`)
    lines.push(`    })->name('${tatName}.offline');`)
    lines.push(``)
  }
  if (has404) {
    lines.push(`    // Catch-all 404 for unmatched sub-paths of this tatemono`)
    lines.push(`    Route::get('/${tatName}/{any}', function () {`)
    lines.push(`        return \\Inertia\\Inertia::render('${tatPascal}/NotFound');`)
    lines.push(`    })->where('any', '.*');`)
    lines.push(``)
  }
  lines.push(`});`)
  lines.push(``)
  return lines.join('\n')
}

// GET / → the Hub page (resources/js/vue/Pages/Hub.vue). Same file react-inertia
// writes; only written when missing.
function ensureHubRoute(): void {
  const hubRouteFile = path.join(ROUTES_DIR, 'hub.pages.php')
  if (!fs.existsSync(hubRouteFile)) {
    ensureDir(ROUTES_DIR)
    fs.writeFileSync(hubRouteFile, [
      `<?php`,
      `// ============================================================`,
      `// ARKZEN ENGINE — HUB ROUTE [Inertia/Web]`,
      `// Serves the Arkzen Hub at GET /`,
      `// DO NOT EDIT — engine-managed file.`,
      `// ============================================================`,
      ``,
      `use Illuminate\\Support\\Facades\\Route;`,
      ``,
      `Route::middleware(['web'])->group(function () {`,
      `    Route::get('/', function () {`,
      `        return \\Inertia\\Inertia::render('Hub');`,
      `    });`,
      `});`,
      ``,
    ].join('\n'), 'utf-8')
    console.log(`[${LABEL}] ✓ Hub route written: routes/modules/hub.pages.php`)
  }
  if (!fs.existsSync(path.join(PAGES_DIR, 'Hub.vue'))) {
    console.warn(`[${LABEL}] ⚠ Hub.vue missing — expected at resources/js/vue/Pages/Hub.vue`)
  }
}

// ─── Main: register tatemono pages ────────────────────────────────────────────

export function registerVueInertiaPages(tatemono: ParsedTatemono): void {
  const tatName = tatemono.meta.name
  const blocks  = vueBlocksOf(tatemono)
  const tatDir  = path.join(PAGES_DIR, toPascalCase(tatName))

  if (blocks.pages.length === 0) {
    throw new Error(`[${LABEL}] ${tatName} has no @arkzen:web:page:vue:<name> block. The Vue+Inertia stack only reads :vue page blocks.`)
  }
  checkFileCollisions(tatemono, blocks.pages)

  // Clean rebuild of this tatemono's page folder (keeps nothing stale)
  if (fs.existsSync(tatDir)) fs.rmSync(tatDir, { recursive: true, force: true })
  ensureDir(tatDir)
  ensureDir(ROUTES_DIR)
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

  for (const page of blocks.pages) {
    generatePageFiles(tatemono, blocks, page, tatDir, names, styleInfo.hasGlobalStyle, !!animContent, has500)
    const routePath = page.name === 'index' ? `/${tatName}` : `/${tatName}/${page.name}`
    console.log(`[${LABEL}] ✓ ${routePath} → Pages/${toPascalCase(tatName)}/${toPascalCase(page.name)}.vue`)
  }

  const redirect = rootRedirectTarget(tatemono, blocks.pages)
  if (redirect) console.log(`[${LABEL}] ✓ Root redirect: /${tatName} → ${redirect}`)

  // offline.vue is written by pwa-builder.ts; its route is part of the page route file
  const hasOffline = !!(tatemono.meta.pwa || tatemono.webMeta?.pwa)
  fs.writeFileSync(path.join(ROUTES_DIR, `${tatName}.pages.php`),
    generatePageRouteFile(tatemono, blocks.pages, has404, hasOffline), 'utf-8')
  console.log(`[${LABEL}] ✓ Page routes written: routes/modules/${tatName}.pages.php`)

  try {
    cleanOldAssets(tatName, PUBLIC_DIR)
    const assetsPath = path.join(ROOT_DIR, 'tatemonos', tatName, 'assets')
    if (!copyAssetsToPublic(tatName, assetsPath, PUBLIC_DIR)) console.log(`[Arkzen Assets] No assets folder for ${tatName}`)
  } catch (e) {
    console.log(`[Arkzen Assets] ⚠ Asset distribution skipped: ${e}`)
  }

  ensureHubRoute()

  try {
    writeSitemap(getRegistry(), PUBLIC_DIR)
    writeRobotsTxt()
  } catch {
    console.log(`[${LABEL}] ⚠ Sitemap generation skipped`)
  }

  generateVueInertiaBlade(tatemono)
}

// ─── app.blade.php (meta:web + the Vue entry) ────────────────────────────────

function attr(s: string): string {
  return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
}

// Head tags from @arkzen:meta:web, the same set react-inertia writes. The
// Vue entry is built into public/build-vue/ (vite.vue.config.js), so the
// @vite directive names that build directory. No @viteReactRefresh.
export function generateVueInertiaBlade(tatemono: ParsedTatemono | null): void {
  const bladePath = path.join(BACKEND_DIR, 'resources', 'views', 'app.blade.php')
  const webMeta = tatemono?.webMeta
  const meta = tatemono?.meta
  const title = webMeta?.title ?? webMeta?.label ?? meta?.name ?? 'Arkzen'
  const description = webMeta?.description ?? meta?.description ?? ''
  const favicon = webMeta?.favicon ?? meta?.favicon
  const og = webMeta?.og
  const twitter = webMeta?.twitter

  let faviconTag = ''
  if (favicon) {
    faviconTag = [...favicon].length <= 2
      ? `        <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>${favicon}</text></svg>" />`
      : `        <link rel="icon" href="${attr(favicon)}" />`
  }
  const tags: string[] = []
  if (tatemono) {
    if (description) tags.push(`        <meta name="description" content="${attr(description)}" />`)
    tags.push(`        <meta property="og:title" content="${attr(og?.title ?? title)}" />`)
    if (description || og?.description) tags.push(`        <meta property="og:description" content="${attr(og?.description ?? description)}" />`)
    if (og?.image) tags.push(`        <meta property="og:image" content="${attr(og.image)}" />`)
    if (og?.url)   tags.push(`        <meta property="og:url" content="${attr(og.url)}" />`)
    tags.push(`        <meta property="og:type" content="${attr(og?.type ?? 'website')}" />`)
    if (twitter) {
      tags.push(`        <meta name="twitter:card" content="${attr(twitter.card ?? 'summary_large_image')}" />`)
      tags.push(`        <meta name="twitter:title" content="${attr(twitter.title ?? title)}" />`)
      if (twitter.description || description) tags.push(`        <meta name="twitter:description" content="${attr(twitter.description ?? description)}" />`)
      if (twitter.image) tags.push(`        <meta name="twitter:image" content="${attr(twitter.image)}" />`)
    }
  }

  const content = `{{-- ============================================================ --}}
{{-- ARKZEN GENERATED BLADE — [Laravel Inertia · Vue]             --}}
{{-- Auto-generated from @arkzen:meta:web — do not edit directly. --}}
{{-- ============================================================ --}}
<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">

        <title inertia>{{ config('app.name', '${attr(title).replace(/'/g, "\\'")}') }}</title>

${faviconTag ? faviconTag + '\n' : ''}${tags.length ? tags.join('\n') + '\n' : ''}
        <!-- Fonts -->
        <link rel="preconnect" href="https://fonts.bunny.net">
        <link href="https://fonts.bunny.net/css?family=inter:400,500,600,700&display=swap" rel="stylesheet" />

        <!-- Scripts + Styles via Laravel Vite plugin (Vue entry, public/build-vue) -->
        @vite(['resources/css/app.css', 'resources/js/vue/app.ts'], 'build-vue')

        @inertiaHead
    </head>
    <body>
        @inertia
    </body>
</html>
`
  fs.writeFileSync(bladePath, content, 'utf-8')
  console.log(`[${LABEL}] ✓ app.blade.php updated (Vue entry) — title: "${title}"`)
}

function writeRobotsTxt(): void {
  ensureDir(PUBLIC_DIR)
  fs.writeFileSync(path.join(PUBLIC_DIR, 'robots.txt'), `User-agent: *
Allow: /

Sitemap: ${process.env.VITE_SITE_URL || 'http://localhost:8000'}/sitemap.xml
`, 'utf-8')
  console.log(`[${LABEL}] ✓ robots.txt generated`)
}

// ─── Unregister ───────────────────────────────────────────────────────────────

// Rebuild: drop generated files that live outside the page folder.
export function softUnregisterVueInertiaPages(tatName: string): void {
  const animPath = path.join(GENERATED_DIR, `${tatName}.animations.ts`)
  if (fs.existsSync(animPath)) fs.rmSync(animPath)
  const pwaPath = path.join(GENERATED_DIR, `${tatName}.pwa.ts`)
  if (fs.existsSync(pwaPath)) fs.rmSync(pwaPath)
  cleanScriptFiles(tatName)
}

// Remove (or a tatemono without :vue pages): pages, route file, generated files, layouts.
export function unregisterVueInertiaPages(tatName: string): void {
  const tatDir = path.join(PAGES_DIR, toPascalCase(tatName))
  if (fs.existsSync(tatDir)) {
    fs.rmSync(tatDir, { recursive: true, force: true })
    console.log(`[${LABEL}] ✓ Removed pages: ${tatName}`)
  }
  const routeFile = path.join(ROUTES_DIR, `${tatName}.pages.php`)
  if (fs.existsSync(routeFile)) {
    fs.rmSync(routeFile, { force: true })
    console.log(`[${LABEL}] ✓ Removed page routes: ${tatName}.pages.php`)
  }
  softUnregisterVueInertiaPages(tatName)
  if (fs.existsSync(LAYOUTS_DIR)) {
    for (const f of fs.readdirSync(LAYOUTS_DIR)) {
      if (f.startsWith(`${tatName}-`) && f.endsWith('.vue')) fs.rmSync(path.join(LAYOUTS_DIR, f), { force: true })
    }
  }
}

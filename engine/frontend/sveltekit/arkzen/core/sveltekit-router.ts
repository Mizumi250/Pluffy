// ============================================================
// ARKZEN ENGINE — SVELTEKIT ROUTER v1.0
// SvelteKit stack equivalent of react-vite/arkzen/core/vite-router.ts
// (a port of svelte/arkzen/core/svelte-router.ts and nuxt/arkzen/core/nuxt-router.ts). Reads the same
// ParsedTatemono, but only the @arkzen:web:*:svelte blocks
// (parsed.webFrameworks.svelte). The React page blocks are ignored here.
//
// Output:
//   src/pages/{tat}/{page}.svelte                  ← page wrapper (guard, layouts, transition, config)
//   src/pages/{tat}/{Pascal}Page.svelte            ← author's @arkzen:web:page:svelte:{page} component
//   src/pages/{tat}/components/{File}.svelte|.ts   ← @@file bodies of @arkzen:web:components:svelte:*
//   src/pages/{tat}/components/constants.svelte.ts ← preamble: constants        (runes allowed)
//   src/pages/{tat}/components/hooks.svelte.ts     ← preamble: hooks (use*)    (runes allowed)
//   src/pages/{tat}/components/utils.svelte.ts     ← preamble: functions       (runes allowed)
//   src/pages/{tat}/components/types.ts            ← preamble: types / interfaces / enums
//   src/pages/{tat}/styles/global.css              ← @arkzen:web:style:svelte
//   src/pages/{tat}/styles/{Name}.module.css       ← @arkzen:web:style:svelte:{Name}
//   src/pages/{tat}/not-found.svelte               ← @arkzen:web:error:404:svelte
//   src/pages/{tat}/ServerErrorPage.svelte         ← @arkzen:web:error:500:svelte
//   src/pages/{tat}/error-boundary.svelte          ← generated <svelte:boundary>
//   src/pages/{tat}/offline.svelte                 ← PWA offline page (pwa-builder.ts)
//   arkzen/core/layouts/custom/{tat}-{name}.svelte ← @arkzen:web:layout:svelte:{name}
//   src/routes/{tat}/{page}/+page.svelte           ← thin route shell (renders the wrapper); index → src/routes/{tat}/+page.svelte
//   src/routes/{tat}/+page.ts                      ← root redirect (when the tatemono has no index page)
//   src/routes/{tat}/[...rest]/+page.ts            ← 404 catch-all (error(404)), rendered by +error.svelte
//   src/routes/{tat}/+error.svelte                 ← not-found.svelte for 404, ServerErrorPage.svelte otherwise
//   src/arkzen/generated/{tat}.meta.ts             ← web:config, head tags, PWA service worker (applied by the root layout)
//   src/arkzen/generated/{tat}.animations.ts       ← @arkzen:web:animation:svelte + pageVariants
//   src/arkzen/generated/{tat}.scripts.ts          ← @arkzen:web:script:svelte
//   src/arkzen/generated/{tat}.{name}.script.ts    ← @arkzen:web:script:svelte:{name}
//
// Route files are written in place (only when changed, via a .tmp rename) and stale ones
// are pruned. export.js hoists src/routes/<tat> to the app root.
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
import { parsePWAConfig } from './pwa-builder'

const SRC_DIR       = path.resolve(process.cwd(), 'src')
const PAGES_DIR     = path.join(SRC_DIR, 'pages')
const GENERATED_DIR = path.join(SRC_DIR, 'arkzen', 'generated')
const LAYOUTS_DIR   = path.join(process.cwd(), 'arkzen', 'core', 'layouts', 'custom')
const ROUTES_DIR    = path.join(SRC_DIR, 'routes')
const LABEL         = 'Arkzen SvelteKit Router'

type SvelteBlocks = ArkzenFrameworkBlocks
type SvelteLayout = SvelteBlocks['layouts'][number]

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
  return `ARKZEN GENERATED — ${title} [SvelteKit]${extra ? `\n${extra}` : ''}\nDO NOT EDIT — edit the tatemono instead\nGenerated: ${new Date().toISOString()}`
}

function tsHeader(title: string, extra = ''): string {
  return `// ============================================================\n${header(title, extra).split('\n').map(l => `// ${l}`).join('\n')}\n// ============================================================\n`
}

function htmlHeader(title: string, extra = ''): string {
  return `<!--\n  ${header(title, extra).split('\n').join('\n  ')}\n-->\n`
}

// The Svelte blocks of a tatemono (always defined; empty when it has none).
export function svelteBlocksOf(tatemono: ParsedTatemono): SvelteBlocks {
  return tatemono.webFrameworks?.svelte ?? { pages: [], layouts: [], components: [], styles: [], scripts: [], errorHandlers: [] }
}

export function hasSvelteKitPages(tatemono: ParsedTatemono): boolean {
  return svelteBlocksOf(tatemono).pages.length > 0
}

// Rewrites './{tat}.scripts' / './{tat}.{name}.script' imports to the generated folder.
function rewriteScriptImports(code: string): string {
  return code.replace(
    /from\s+['"]\.\/([\w-]+\.scripts|[\w-]+\.[\w-]+\.script)['"]/g,
    `from '@/arkzen/generated/$1'`,
  )
}

// ─── Import injection ─────────────────────────────────────────────────────────
// Pages and component files may use the tatemono's own components, constants,
// hooks, utilities and types without importing them (same rule as the
// React stacks). The generator adds the import lines to the instance
// <script> (not <script module>).

interface LocalNames {
  components: string[]       // .svelte files in components/
  constants:  Set<string>
  hooks:      Set<string>
  utils:      Set<string>
  types:      Set<string>
  styleModules: string[]     // named style blocks
}

const SCRIPT_TAG_RE = /<script\b([^>]*)>/g
const SCRIPT_ANY_RE = /<script\b([^>]*)>/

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

// Markup use of a component: <Name …> (Svelte components are always capitalised).
function usedAsTag(code: string, name: string): boolean {
  return new RegExp(`<${escapeRe(name)}[\\s/>]`).test(code)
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
// fromDir: 'page' (src/pages/{tat}/) or 'components' (src/pages/{tat}/components/).
function buildLocalImports(sfc: string, names: LocalNames, fromDir: 'page' | 'components', selfName?: string): string[] {
  const code  = stripComments(sfc)
  const comps = fromDir === 'page' ? './components/' : './'
  const style = fromDir === 'page' ? './styles/' : '../styles/'
  const lines: string[] = []

  for (const c of names.components) {
    if (c === selfName) continue
    if (isDeclaredOrImported(code, c)) continue
    if (referencesComponent(code, c)) lines.push(`import ${c} from '${comps}${c}.svelte'`)
  }
  const named = (set: Set<string>, file: string, typeOnly = false) => {
    const used = [...set].filter(n => n !== selfName && !isDeclaredOrImported(code, n) && references(code, n)).sort()
    if (used.length) lines.push(`import ${typeOnly ? 'type ' : ''}{ ${used.join(', ')} } from '${comps}${file}'`)
  }
  // constants / hooks / utils are .svelte.ts modules (runes allowed), imported as './x.svelte'
  named(names.constants, 'constants.svelte')
  named(names.hooks, 'hooks.svelte')
  named(names.utils, 'utils.svelte')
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

// The instance script: the first <script> without the `module` / context="module" attribute.
function instanceScript(sfc: string): RegExpExecArray | null {
  SCRIPT_TAG_RE.lastIndex = 0
  let m: RegExpExecArray | null
  while ((m = SCRIPT_TAG_RE.exec(sfc))) {
    if (!/\bmodule\b|context\s*=\s*["']module["']/.test(m[1])) return m
  }
  return null
}

export function injectScriptImports(sfc: string, importLines: string[]): string {
  if (importLines.length === 0) return sfc
  const block = importLines.join('\n')
  const script = instanceScript(sfc)
  if (script) {
    const at = script.index + script[0].length
    return `${sfc.slice(0, at)}\n${block}${sfc.slice(at)}`
  }
  // No instance <script>: add one (same lang as a module script, else ts), after any module script.
  const moduleScript = sfc.match(/<script\b[^>]*>[\s\S]*?<\/script>/)
  const tag = `<script lang="${scriptLang(sfc)}">\n${block}\n</script>\n`
  if (moduleScript && moduleScript.index !== undefined) {
    const at = moduleScript.index + moduleScript[0].length
    return `${sfc.slice(0, at)}\n${tag}${sfc.slice(at)}`
  }
  return `${tag}\n${sfc}`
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
  // types.ts is type-only; the other three are .svelte.ts so hooks and
  // shared state can use runes ($state, $derived, $effect)
  const target = path.join(dir, file === 'types' ? 'types.ts' : `${file}.svelte.ts`)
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
    if (used.length) lines.push(`import ${sib === 'types' ? 'type ' : ''}{ ${used.join(', ')} } from './${sib === 'types' ? 'types' : `${sib}.svelte`}'`)
  }
  fs.writeFileSync(target, `${tsHeader(title)}\n${lines.length ? lines.join('\n') + '\n\n' : ''}${body}\n`, 'utf-8')
}

function generateComponentFiles(tatName: string, blocks: SvelteBlocks, tatDir: string, styleModules: string[]): LocalNames {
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
  names.components = files.filter(f => f.name.endsWith('.svelte')).map(f => f.name.replace(/\.svelte$/, ''))

  const siblings = { constants: merged.constants, hooks: merged.hooks, utils: merged.utils, types: merged.types }
  for (const k of ['constants', 'hooks', 'utils', 'types'] as const) {
    writePreambleFile(compDir, k, merged[k], merged.imports, siblings, `${tatName}/components/${k}`)
  }

  for (const f of files) {
    const target = path.join(compDir, f.name)
    if (f.name.endsWith('.svelte')) {
      const self = f.name.replace(/\.svelte$/, '')
      const sfc = rewriteScriptImports(f.raw)
      const withImports = injectScriptImports(sfc, buildLocalImports(sfc, names, 'components', self))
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

function resolveLayoutChain(layoutName: string, allLayouts: SvelteLayout[]): string[] {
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
  return `import ${layoutComponentName(layout)} from '@/arkzen/core/layouts/custom/${tatName}-${layout}.svelte'`
}

function generateCustomLayouts(tatName: string, blocks: SvelteBlocks, names: LocalNames): void {
  // Remove stale layout files of this tatemono first
  if (fs.existsSync(LAYOUTS_DIR)) {
    for (const f of fs.readdirSync(LAYOUTS_DIR)) {
      if (f.startsWith(`${tatName}-`) && f.endsWith('.svelte')) fs.rmSync(path.join(LAYOUTS_DIR, f), { force: true })
    }
  }
  if (blocks.layouts.length === 0) return
  ensureDir(LAYOUTS_DIR)
  for (const layout of blocks.layouts) {
    const file = `${tatName}-${layout.name}.svelte`
    let sfc = rewriteScriptImports(layout.raw.trim())
    // Layouts live outside the pages folder: point local imports at the pages folder
    const local = buildLocalImports(sfc, names, 'page').map(l =>
      l.replace(/from '\.\/(components|styles)\//, `from '@/pages/${tatName}/$1/`))
    sfc = injectScriptImports(sfc, local)
    fs.writeFileSync(path.join(LAYOUTS_DIR, file), `${htmlHeader(`custom layout ${tatName}/${layout.name}`)}${sfc}\n`, 'utf-8')
    console.log(`[${LABEL}] ✓ Custom layout: ${file}`)
  }
}

// ─── Animation file ───────────────────────────────────────────────────────────

function generateAnimationFile(tatemono: ParsedTatemono, blocks: SvelteBlocks): string | null {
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

  return `${tsHeader(`animations ${tatemono.meta.name}`, `The wrapper calls ${animFnName}(pageRef) on mount when it exists;\npageRef.current and pageRef.value are the page element.\npageVariants drives the page transition (lib/motion.ts variantsIn / variantsOut).`)}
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

function generateScriptFiles(tatName: string, blocks: SvelteBlocks): void {
  cleanScriptFiles(tatName)
  if (!blocks.script && blocks.scripts.length === 0) return
  ensureDir(GENERATED_DIR)
  if (blocks.script) {
    fs.writeFileSync(path.join(GENERATED_DIR, `${tatName}.scripts.ts`),
      `${tsHeader(`script ${tatName}`, 'Source: @arkzen:web:script:svelte (global)')}\n${rewriteScriptImports(blocks.script.raw.replace(/\*\/\s*$/, '').trim())}\n`, 'utf-8')
    console.log(`[${LABEL}] ✓ Global script file generated`)
  }
  for (const s of blocks.scripts) {
    fs.writeFileSync(path.join(GENERATED_DIR, `${tatName}.${s.name}.script.ts`),
      `${tsHeader(`script ${tatName}/${s.name}`, `Source: @arkzen:web:script:svelte:${s.name}`)}\n${rewriteScriptImports(s.raw.replace(/\*\/\s*$/, '').trim())}\n`, 'utf-8')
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
  tatemono: ParsedTatemono, blocks: SvelteBlocks, page: ArkzenFrameworkPage, tatDir: string,
  names: LocalNames, hasGlobalStyle: boolean, hasAnimation: boolean, hasBoundary: boolean,
): void {
  const tatName = tatemono.meta.name
  const compName = pageComponentName(page.name)

  // 1. Author component
  const sfc = rewriteScriptImports(page.raw)
  const withImports = injectScriptImports(sfc, buildLocalImports(sfc, names, 'page', compName))
  fs.writeFileSync(path.join(tatDir, `${compName}.svelte`),
    `${htmlHeader(`${tatName}/${page.name} (page body)`, `Source: @arkzen:web:page:svelte:${page.name}`)}${withImports}\n`, 'utf-8')

  // 2. Wrapper
  const decl = parsePageLayoutDecl(page.layout)
  const imports: string[] = []
  const opens: string[] = []
  const closes: string[] = []
  const layoutCfg = (tatemono.config?.layout ?? {}) as Record<string, { className?: string; container?: string } | undefined>
  // web:config layout.<name>.className → className prop (the built-in layouts declare it;
  // a custom layout reads it with $props() when it wants it)
  const classAttr = (layout: string) => {
    const c = layoutCfg[layout]?.className
    return c ? ` className="${c.replace(/"/g, '&quot;')}"` : ''
  }
  const containers: string[] = []

  if (decl.guard) {
    const isGuestOnly = decl.guard === 'guest' && tatemono.meta.auth &&
      ['login', 'register', 'forgot-password', 'reset-password'].includes(page.name)
    imports.push(layoutImport(decl.guard, tatName))
    const comp = layoutComponentName(decl.guard)
    // redirectTo is a string literal so export.js rewrites '/<tat>/' with the other paths
    const props = [
      `tatemono="${tatName}"`,
      decl.guard === 'auth' ? `redirectTo="/${tatName}/login"` : `redirectTo="/${tatName}/dashboard"`,
      decl.guard === 'auth' ? 'requireAuth={true}' : isGuestOnly ? 'guestOnly={true}' : '',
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
    ? `  import * as arkzenAnimations from '@/arkzen/generated/${tatName}.animations'`
    : ''
  const boundaryImport = hasBoundary ? `  import ArkzenErrorBoundary from './error-boundary.svelte'` : ''

  const indent = (n: number) => '  '.repeat(n)
  let depth = 0
  const lines: string[] = []
  for (const o of opens) lines.push(indent(depth++) + o)
  if (hasBoundary) lines.push(indent(depth++) + '<ArkzenErrorBoundary>')
  for (const c of containers) lines.push(indent(depth++) + `<div class="${c.replace(/"/g, '&quot;')}">`)
  lines.push(indent(depth++) + `<div bind:this={pageEl} class="arkzen-page" in:variantsInAfter|global={{ variants: pageVariants, wait: enterWait }} out:variantsOut|global={pageVariants}>`)
  lines.push(indent(depth) + `<${compName} />`)
  lines.push(indent(--depth) + `</div>`)
  for (let i = 0; i < containers.length; i++) lines.push(indent(--depth) + '</div>')
  if (hasBoundary) lines.push(indent(--depth) + '</ArkzenErrorBoundary>')
  for (const c of closes) lines.push(indent(--depth) + c)

  const wrapper = `${htmlHeader(`${tatName}/${page.name}`, `Layout: ${page.layout}`)}<script lang="ts">
  import { variantsInAfter, variantsOut, type Variants } from '@/arkzen/core/lib/motion'
  import { registerPageVariants, pageExitDuration } from '@/arkzen/core/adapters/router'
  import { setActiveTatemono } from '@/arkzen/core/stores/authStore'
  import { setArkzenConfig } from '@/arkzen/core/lib/config'
${[...new Set(imports)].map(l => `  ${l}`).join('\n')}
${[animImport, boundaryImport].filter(Boolean).join('\n')}
  import ${compName} from './${compName}.svelte'
${hasGlobalStyle ? `  import './styles/global.css'\n` : ''}
  setActiveTatemono('${tatName}')
  setArkzenConfig(${configLiteral(tatemono)})

${hasAnimation
    ? `  const pageVariants = ((arkzenAnimations as Record<string, unknown>).pageVariants ?? null) as Variants | null
  const animate = (arkzenAnimations as Record<string, unknown>).${animFnName} as ((pageRef: { current: HTMLElement | null; value: HTMLElement | null }) => void | (() => void)) | undefined`
    : `  const pageVariants: Variants | null = null
  const animate: ((pageRef: { current: HTMLElement | null; value: HTMLElement | null }) => void | (() => void)) | undefined = undefined`}
  // SvelteKit mounts this page while the previous one is still leaving: wait for its exit first
  const enterWait = pageExitDuration()
  registerPageVariants(pageVariants)

  let pageEl: HTMLElement | null = $state(null)

  // Runs once the page element exists (after a guard layout finishes its check)
  $effect(() => {
    if (!pageEl || !animate) return
    const cleanup = animate({ current: pageEl, value: pageEl })
    return () => { if (typeof cleanup === 'function') cleanup() }
  })
</script>

${lines.join('\n')}
`
  fs.writeFileSync(path.join(tatDir, `${page.name}.svelte`), wrapper, 'utf-8')
}

// ─── Error pages ──────────────────────────────────────────────────────────────

function generateErrorPages(tatName: string, blocks: SvelteBlocks, tatDir: string, names: LocalNames): { has404: boolean; has500: boolean } {
  let has404 = false
  let has500 = false
  for (const f of ['not-found.svelte', 'ServerErrorPage.svelte', 'error-boundary.svelte']) {
    const p = path.join(tatDir, f)
    if (fs.existsSync(p)) fs.rmSync(p)
  }
  for (const handler of blocks.errorHandlers) {
    const sfc = rewriteScriptImports(handler.raw)
    if (handler.type === '404') {
      has404 = true
      const body = injectScriptImports(sfc, buildLocalImports(sfc, names, 'page', 'NotFoundPage'))
      fs.writeFileSync(path.join(tatDir, 'not-found.svelte'),
        `${htmlHeader(`${tatName}/not-found`, `Rendered by /${tatName}/* for unmatched sub-paths.`)}${body}\n`, 'utf-8')
      console.log(`[${LABEL}] ✓ Not-found page: /${tatName}/* → not-found.svelte`)
    }
    if (handler.type === '500') {
      has500 = true
      const body = injectScriptImports(sfc, buildLocalImports(sfc, names, 'page', 'ServerErrorPage'))
      fs.writeFileSync(path.join(tatDir, 'ServerErrorPage.svelte'),
        `${htmlHeader(`${tatName}/ServerErrorPage`, 'Source: @arkzen:web:error:500:svelte. Receives `error` and `reset` props.')}${body}\n`, 'utf-8')
      fs.writeFileSync(path.join(tatDir, 'error-boundary.svelte'), `${htmlHeader(`${tatName}/error-boundary`, 'Catches render and effect errors of every page of this tatemono (<svelte:boundary>).')}<script lang="ts">
  import type { Snippet } from 'svelte'
  import ServerErrorPage from './ServerErrorPage.svelte'

  let { children }: { children?: Snippet } = $props()

  function onerror(error: unknown): void {
    console.error('[Arkzen] ${tatName} error boundary caught:', error)
  }
</script>

<svelte:boundary {onerror}>
  {@render children?.()}
  {#snippet failed(error, reset)}
    <ServerErrorPage {error} {reset} />
  {/snippet}
</svelte:boundary>
`, 'utf-8')
      console.log(`[${LABEL}] ✓ Error boundary: ${tatName}/error-boundary.svelte`)
    }
  }
  return { has404, has500 }
}

// ─── Route files ──────────────────────────────────────────────────────────────
// SvelteKit routes are files: src/routes/<tatemono>/<page>/+page.svelte. They are thin shells
// that render the generated wrapper in src/pages/<tatemono>/<page>.svelte. Head and web:config
// live in a generated meta module (src/arkzen/generated/<tatemono>.meta.ts) applied by the root
// layout, so editing metadata never touches the route files.

/**
 * Service worker registration for a PWA tatemono, done by the root layout on the client.
 * No inline head script: the worker is registered in production only (see +layout.svelte).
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

/** Head tags for one tatemono: meta:web title, description, favicon, og, twitter, and the PWA tags. */
function headFor(tatemono: ParsedTatemono): { title: string; meta: Record<string, string>[]; link: Record<string, string>[] } {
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
  if (tatemono.meta.pwa || tatemono.webMeta?.pwa) {
    const pwa = parsePWAConfig(tatemono)
    if (pwa) {
      link.push({ rel: 'manifest', href: `/manifest-${tatemono.meta.name}.json` })
      metaTags.push({ name: 'theme-color', content: pwa.theme_color })
    }
  }
  return { title, meta: metaTags, link }
}

function routeFileHeader(tatName: string, what: string): string {
  return `<!--
  ARKZEN GENERATED — SvelteKit route file (${tatName}: ${what})
  Auto-generated by the Arkzen engine. DO NOT EDIT — managed by the engine.
-->
`
}

function writeIfChanged(file: string, body: string): void {
  if (fs.existsSync(file) && fs.readFileSync(file, 'utf-8') === body) return
  fs.writeFileSync(file, body, 'utf-8')
}

// Route files are what SvelteKit's dev router watches. Rewriting them in place (and only when
// the content changed) keeps the route table stable during a rebuild; deleting the folder and
// recreating it makes the router drop the tatemono's routes until the next restart.
const writtenRouteFiles = new Set<string>()

/** `rel` is relative to src/routes/<tatemono>/, e.g. 'login/+page.svelte'. */
function writeRouteFile(tatName: string, rel: string, body: string): void {
  const target = path.join(ROUTES_DIR, tatName, rel)
  ensureDir(path.dirname(target))
  writtenRouteFiles.add(target)
  if (fs.existsSync(target) && fs.readFileSync(target, 'utf-8') === body) return
  // Write-then-rename: the router never reads a truncated, half written route file
  const tmp = `${target}.tmp`
  fs.writeFileSync(tmp, body, 'utf-8')
  fs.renameSync(tmp, target)
}

/** Removes files (and then empty folders) of this tatemono that this build did not write. */
function pruneStaleRouteFiles(tatName: string): void {
  const walk = (dir: string): void => {
    for (const f of fs.readdirSync(dir)) {
      const full = path.join(dir, f)
      if (fs.statSync(full).isDirectory()) {
        walk(full)
        if (fs.readdirSync(full).length === 0) fs.rmdirSync(full)
      } else if (!writtenRouteFiles.has(full)) {
        fs.rmSync(full, { force: true })
      }
    }
  }
  const dir = path.join(ROUTES_DIR, tatName)
  if (fs.existsSync(dir)) walk(dir)
}

/** Route file of a page: 'index' is /<tat>, any other page is /<tat>/<page>. */
function pageRouteRel(pageName: string, file: string): string {
  return pageName === 'index' ? file : `${pageName}/${file}`
}

function writePageRouteFile(tatName: string, pageName: string): void {
  writeRouteFile(tatName, pageRouteRel(pageName, '+page.svelte'), `${routeFileHeader(tatName, pageName)}<script lang="ts">
  import Page from '@/pages/${tatName}/${pageName}.svelte'
</script>

<Page />
`)
}

function writeRedirectRouteFiles(tatName: string, redirect: string): void {
  writeRouteFile(tatName, '+page.ts', `// ARKZEN GENERATED — ${tatName} root redirect [SvelteKit]. DO NOT EDIT.
import { redirect } from '@sveltejs/kit'

export const load = () => {
  redirect(307, '${redirect}')
}
`)
  writeRouteFile(tatName, '+page.svelte', `${routeFileHeader(tatName, 'root redirect')}<div></div>
`)
}

/**
 * +error.svelte of a tatemono: its 404 page for unmatched sub-paths (real HTTP 404) and its
 * 500 page for anything else. The catch-all route throws error(404); the page is rendered inside
 * the root layout, so head and config are applied.
 */
function writeErrorRouteFiles(tatName: string, has404: boolean, has500: boolean): void {
  if (has404) {
    writeRouteFile(tatName, '[...rest]/+page.ts', `// ARKZEN GENERATED — ${tatName} 404 [SvelteKit]. DO NOT EDIT.
import { error } from '@sveltejs/kit'

export const load = () => {
  error(404, 'Not found')
}
`)
    writeRouteFile(tatName, '[...rest]/+page.svelte', `${routeFileHeader(tatName, '404')}<div></div>
`)
  }
  writeRouteFile(tatName, '+error.svelte', `${routeFileHeader(tatName, 'errors')}<script lang="ts">
  import { page } from '$app/state'
${has404 ? `  import NotFound from '@/pages/${tatName}/not-found.svelte'\n` : `  import NotFoundScreen from '@/NotFoundScreen.svelte'\n`}${has500 ? `  import ServerErrorPage from '@/pages/${tatName}/ServerErrorPage.svelte'\n` : ''}
  const reset = () => window.location.reload()
</script>

{#if page.status === 404}
  ${has404 ? '<NotFound />' : '<NotFoundScreen />'}
{:else}
${has500
    ? `  <ServerErrorPage error={page.error} {reset} />`
    : `  <div style="min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:system-ui,sans-serif">
    <p>{page.error?.message ?? 'Something went wrong'}</p>
  </div>`}
{/if}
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

export function registerSvelteKitPages(tatemono: ParsedTatemono): void {
  const tatName = tatemono.meta.name
  const blocks  = svelteBlocksOf(tatemono)
  const tatDir  = path.join(PAGES_DIR, tatName)

  if (blocks.pages.length === 0) {
    throw new Error(`[${LABEL}] ${tatName} has no @arkzen:web:page:svelte:<name> block. The SvelteKit stack only reads :svelte page blocks.`)
  }

  // Clean rebuild of this tatemono's page folder (keeps nothing stale). The route files are
  // not part of it: they are rewritten in place below.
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

  const routesDir = path.join(ROUTES_DIR, tatName)
  ensureDir(routesDir)
  for (const f of [...writtenRouteFiles]) if (f.startsWith(routesDir + path.sep)) writtenRouteFiles.delete(f)

  writeIfChanged(path.join(GENERATED_DIR, `${tatName}.meta.ts`),
    `// ARKZEN GENERATED — ${tatName} head + config [SvelteKit]. DO NOT EDIT — edit the tatemono instead.\nexport default {\n  config: ${configLiteral(tatemono)},\n  head: ${headLiteral(headFor(tatemono))},\n  pages: ${headLiteral(pageHeads(tatemono, blocks.pages))},\n  sw: ${JSON.stringify(swFor(tatemono))},\n}\n`)

  let routeCount = 0
  for (const page of blocks.pages) {
    generatePageFiles(tatemono, blocks, page, tatDir, names, styleInfo.hasGlobalStyle, !!animContent, has500)
    writePageRouteFile(tatName, page.name)
    routeCount++
    console.log(`[${LABEL}] ✓ ${page.name === 'index' ? `/${tatName}` : `/${tatName}/${page.name}`} [svelte]`)
  }

  const redirect = rootRedirectTarget(tatemono, blocks.pages)
  if (redirect) {
    writeRedirectRouteFiles(tatName, redirect)
    routeCount++
    console.log(`[${LABEL}] ✓ Root redirect: /${tatName} → ${redirect}`)
  }
  if (tatemono.meta.pwa || tatemono.webMeta?.pwa) {
    // offline.svelte is written by pwa-builder.ts; the route is written here
    writePageRouteFile(tatName, 'offline')
    routeCount++
  }
  if (has404) {
    routeCount++
    console.log(`[${LABEL}] ✓ Catch-all 404 route: /${tatName}/* (HTTP 404)`)
  }
  writeErrorRouteFiles(tatName, has404, has500)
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

export function softUnregisterSvelteKitPages(tatName: string): void {
  const animPath = path.join(GENERATED_DIR, `${tatName}.animations.ts`)
  if (fs.existsSync(animPath)) fs.rmSync(animPath)
  const metaPath = path.join(GENERATED_DIR, `${tatName}.meta.ts`)
  if (fs.existsSync(metaPath)) fs.rmSync(metaPath)
  cleanScriptFiles(tatName)
  const routesDir = path.join(ROUTES_DIR, tatName)
  if (fs.existsSync(routesDir)) fs.rmSync(routesDir, { recursive: true, force: true })
}

export function unregisterSvelteKitPages(tatName: string): void {
  const tatDir = path.join(PAGES_DIR, tatName)
  if (fs.existsSync(tatDir)) {
    fs.rmSync(tatDir, { recursive: true, force: true })
    console.log(`[${LABEL}] ✓ Removed pages: ${tatName}`)
  }
  softUnregisterSvelteKitPages(tatName)
  if (fs.existsSync(LAYOUTS_DIR)) {
    for (const f of fs.readdirSync(LAYOUTS_DIR)) {
      if (f.startsWith(`${tatName}-`) && f.endsWith('.svelte')) fs.rmSync(path.join(LAYOUTS_DIR, f), { force: true })
    }
  }
}

// ============================================================
// ARKZEN ENGINE — ANGULAR ROUTER v1.0
// Angular stack equivalent of svelte/arkzen/core/svelte-router.ts. Reads the
// same ParsedTatemono, but only the @arkzen:web:*:angular blocks
// (parsed.webFrameworks.angular). The React page blocks are ignored here.
//
// An Angular author writes complete standalone `@Component` classes in
// TypeScript. The generator patches the @Component decorator (selector,
// imports, styleUrl), adds the TS imports the author left out, and wraps
// every page in a routed component.
//
// Output:
//   src/pages/{tat}/{page}.route.ts                ← routed wrapper (guard, layouts, transition, config)
//   src/pages/{tat}/{Pascal}Page.ts                ← author's @arkzen:web:page:angular:{page} component
//   src/pages/{tat}/components/{File}.ts           ← @@file bodies of @arkzen:web:components:angular:*
//   src/pages/{tat}/components/constants.ts        ← preamble: constants
//   src/pages/{tat}/components/hooks.ts            ← preamble: hooks (use*)
//   src/pages/{tat}/components/utils.ts            ← preamble: functions
//   src/pages/{tat}/components/types.ts            ← preamble: types / interfaces / enums
//   src/pages/{tat}/styles/{Name}.css              ← @arkzen:web:style:angular:{Name} (component styleUrl)
//   src/arkzen/styles/{tat}.css                    ← @arkzen:web:style:angular (global; @import in src/styles.css)
//   src/pages/{tat}/not-found.ts                   ← @arkzen:web:error:404:angular (default export)
//   src/pages/{tat}/ServerErrorPage.ts             ← @arkzen:web:error:500:angular
//   src/pages/{tat}/error-boundary.ts              ← generated boundary component
//   src/pages/{tat}/offline.ts                     ← PWA offline page (pwa-builder.ts)
//   arkzen/core/layouts/custom/{tat}-{name}.ts     ← @arkzen:web:layout:angular:{name}
//   src/arkzen/generated/routes.ts                 ← route registry (src/app/routes.ts reads it)
//   src/arkzen/generated/{tat}.animations.ts       ← @arkzen:web:animation:angular + pageVariants
//   src/arkzen/generated/{tat}.scripts.ts          ← @arkzen:web:script:angular
//   src/arkzen/generated/{tat}.{name}.script.ts    ← @arkzen:web:script:angular:{name}
//
// Route registry format: one route per line, each line holds the tatemono
// name (`tatemono: '<tat>'`). export.js scopes the file by keeping only the
// lines of the exported tatemono, then hoists '/<tat>/' paths to '/'.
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

const SRC_DIR       = path.resolve(process.cwd(), 'src')
const PAGES_DIR     = path.join(SRC_DIR, 'pages')
const GENERATED_DIR = path.join(SRC_DIR, 'arkzen', 'generated')
const STYLES_DIR    = path.join(SRC_DIR, 'arkzen', 'styles')
const GLOBAL_CSS    = path.join(SRC_DIR, 'styles.css')
const INDEX_HTML    = path.join(SRC_DIR, 'index.html')
const LAYOUTS_DIR   = path.join(process.cwd(), 'arkzen', 'core', 'layouts', 'custom')
const ROUTES_FILE   = path.join(GENERATED_DIR, 'routes.ts')
const LABEL         = 'Arkzen Angular Router'

type AngularBlocks = ArkzenFrameworkBlocks
type AngularLayout = AngularBlocks['layouts'][number]

// ─── Helpers ──────────────────────────────────────────────────────────────────

export function toPascalCase(str: string): string {
  return str.split(/[-_\s]+/).filter(Boolean).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join('')
}

function toCamelCase(str: string): string {
  const p = toPascalCase(str)
  return p.charAt(0).toLowerCase() + p.slice(1)
}

function ensureDir(dir: string): void {
  fs.mkdirSync(dir, { recursive: true })
}

function tsHeader(title: string, extra = ''): string {
  const lines = [`ARKZEN GENERATED — ${title} [Angular]`, ...(extra ? extra.split('\n') : []), 'DO NOT EDIT — edit the tatemono instead', `Generated: ${new Date().toISOString()}`]
  return `// ============================================================\n${lines.map(l => `// ${l}`).join('\n')}\n// ============================================================\n`
}

// The Angular blocks of a tatemono (always defined; empty when it has none).
export function angularBlocksOf(tatemono: ParsedTatemono): AngularBlocks {
  return tatemono.webFrameworks?.angular ?? { pages: [], layouts: [], components: [], styles: [], scripts: [], errorHandlers: [] }
}

export function hasAngularPages(tatemono: ParsedTatemono): boolean {
  return angularBlocksOf(tatemono).pages.length > 0
}

// Rewrites './{tat}.scripts' / './{tat}.{name}.script' imports to the generated folder.
function rewriteScriptImports(code: string): string {
  return code.replace(
    /from\s+['"]\.\/([\w-]+\.scripts|[\w-]+\.[\w-]+\.script)['"]/g,
    `from '@/arkzen/generated/$1'`,
  )
}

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

function escapeTemplate(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${')
}

// ─── Component decorator patching ────────────────────────────────────────────
// The author's file holds a full @Component class. The generator needs the
// class name and selector, and sets selector / imports / styleUrl.

interface ComponentInfo {
  className: string
  selector:  string | null
  template:  string
}

interface FoundComponent {
  cls:      ts.ClassDeclaration
  obj:      ts.ObjectLiteralExpression
  info:     ComponentInfo
}

function parseTs(code: string): ts.SourceFile {
  return ts.createSourceFile('component.ts', code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
}

function propName(p: ts.ObjectLiteralElementLike): string | null {
  if (!p.name) return null
  return ts.isIdentifier(p.name) || ts.isStringLiteral(p.name) ? p.name.text : null
}

function findComponents(sf: ts.SourceFile): FoundComponent[] {
  const out: FoundComponent[] = []
  for (const st of sf.statements) {
    if (!ts.isClassDeclaration(st) || !st.name) continue
    for (const dec of ts.getDecorators(st) ?? []) {
      const call = dec.expression
      if (!ts.isCallExpression(call) || !ts.isIdentifier(call.expression) || call.expression.text !== 'Component') continue
      const obj = call.arguments[0]
      if (!obj || !ts.isObjectLiteralExpression(obj)) continue
      let selector: string | null = null
      let template = ''
      for (const p of obj.properties) {
        if (!ts.isPropertyAssignment(p)) continue
        const n = propName(p)
        if (n === 'selector' && (ts.isStringLiteral(p.initializer) || ts.isNoSubstitutionTemplateLiteral(p.initializer))) selector = p.initializer.text
        if (n === 'template' && (ts.isStringLiteral(p.initializer) || ts.isNoSubstitutionTemplateLiteral(p.initializer) || ts.isTemplateExpression(p.initializer))) {
          template = p.initializer.getText().slice(1, -1)
        }
      }
      out.push({ cls: st, obj, info: { className: st.name.text, selector, template } })
    }
  }
  return out
}

interface PatchOptions {
  selector?:   string             // forced selector
  addImports:  string[]           // class names to add to the decorator's imports: [...]
  styleUrl?:   string             // set when the decorator has no styleUrl/styleUrls/styles
  exportDefault?: boolean         // append `export default <Class>` when missing
}

interface Edit { start: number; end: number; text: string }

// Returns the patched source, or throws when there is no @Component class.
function patchComponent(code: string, which: 'first' | string, opts: PatchOptions): { code: string; info: ComponentInfo } {
  const sf = parseTs(code)
  const found = findComponents(sf)
  const comp = which === 'first' ? found[0] : found.find(f => f.info.className === which)
  if (!comp) throw new Error(`[${LABEL}] no exported @Component class found${which === 'first' ? '' : ` named ${which}`}`)
  const edits: Edit[] = []
  const open = comp.obj.getStart() + 1
  const props = comp.obj.properties

  // selector
  if (opts.selector) {
    const sel = props.find(p => ts.isPropertyAssignment(p) && propName(p) === 'selector') as ts.PropertyAssignment | undefined
    if (sel) edits.push({ start: sel.initializer.getStart(), end: sel.initializer.getEnd(), text: `'${opts.selector}'` })
    else edits.push({ start: open, end: open, text: `\n  selector: '${opts.selector}',` })
  }

  // imports
  if (opts.addImports.length) {
    const imp = props.find(p => ts.isPropertyAssignment(p) && propName(p) === 'imports') as ts.PropertyAssignment | undefined
    if (imp && ts.isArrayLiteralExpression(imp.initializer)) {
      const have = new Set(imp.initializer.elements.map(e => e.getText()))
      const add = opts.addImports.filter(n => !have.has(n))
      if (add.length) {
        const els = imp.initializer.elements
        if (els.length === 0) edits.push({ start: imp.initializer.getStart() + 1, end: imp.initializer.getStart() + 1, text: add.join(', ') })
        else edits.push({ start: els[els.length - 1].getEnd(), end: els[els.length - 1].getEnd(), text: `, ${add.join(', ')}` })
      }
    } else if (!imp) {
      edits.push({ start: open, end: open, text: `\n  imports: [${opts.addImports.join(', ')}],` })
    }
  }

  // styleUrl
  if (opts.styleUrl) {
    const has = props.some(p => { const n = propName(p); return n === 'styleUrl' || n === 'styleUrls' || n === 'styles' })
    if (!has) edits.push({ start: open, end: open, text: `\n  styleUrl: '${opts.styleUrl}',` })
  }

  // export
  const isExported = !!ts.getModifiers(comp.cls)?.some(m => m.kind === ts.SyntaxKind.ExportKeyword)
  if (!isExported) {
    const kw = comp.cls.getChildren(sf).find(c => c.kind === ts.SyntaxKind.ClassKeyword)
    if (kw) edits.push({ start: kw.getStart(sf), end: kw.getStart(sf), text: 'export ' })
  }

  let out = code
  for (const e of edits.sort((a, b) => b.start - a.start)) out = out.slice(0, e.start) + e.text + out.slice(e.end)
  if (opts.exportDefault && !/\bexport\s+default\b/.test(out)) out += `\nexport default ${comp.info.className}\n`
  return { code: out, info: { ...comp.info, selector: opts.selector ?? comp.info.selector } }
}

// Adds TS import lines after the last existing import (or at the top).
function injectImports(code: string, lines: string[]): string {
  if (lines.length === 0) return code
  const sf = parseTs(code)
  let at = 0
  for (const st of sf.statements) if (ts.isImportDeclaration(st)) at = st.getEnd()
  const block = lines.join('\n')
  return at === 0 ? `${block}\n${code}` : `${code.slice(0, at)}\n${block}${code.slice(at)}`
}

// ─── Built-in components and directives ──────────────────────────────────────
// Pages, components and layouts use the ark-* tags and the arkSlot / arkLink
// directives without importing them: the generator adds the class to the
// decorator's `imports` and the matching TS import (an explicit import wins).

interface Builtin { cls: string; from: string }
const C = '@/arkzen/core/components/'
const L = '@/arkzen/core/layouts/'
const BUILTIN_TAGS: Record<string, Builtin> = {
  'ark-modal':           { cls: 'Modal',          from: `${C}Modal` },
  'ark-drawer':          { cls: 'Drawer',         from: `${C}Drawer` },
  'ark-dialog':          { cls: 'Dialog',         from: `${C}Dialog` },
  'ark-tooltip':         { cls: 'Tooltip',        from: `${C}Tooltip` },
  'ark-breadcrumb':      { cls: 'Breadcrumb',     from: `${C}Breadcrumb` },
  'ark-table':           { cls: 'Table',          from: `${C}Table` },
  'ark-form':            { cls: 'Form',           from: `${C}Form` },
  'ark-field':           { cls: 'Field',          from: `${C}Field` },
  'ark-pagination':      { cls: 'Pagination',     from: `${C}Pagination` },
  'ark-loading':         { cls: 'Loading',        from: `${C}Loading` },
  'ark-page-transition': { cls: 'PageTransition', from: `${C}PageTransition` },
  'ark-badge':           { cls: 'Badge',          from: `${C}Badge` },
  'ark-avatar':          { cls: 'Avatar',         from: `${C}Avatar` },
  'ark-empty-state':     { cls: 'EmptyState',     from: `${C}EmptyState` },
  'ark-toast-provider':  { cls: 'ToastProvider',  from: `${C}Toast` },
  'ark-toast':           { cls: 'ToastProvider',  from: `${C}Toast` },
  'ark-chart':           { cls: 'Chart',          from: `${C}Chart` },
  'ark-file-upload':     { cls: 'FileUpload',     from: `${C}FileUpload` },
  'ark-map':             { cls: 'ArkMap',         from: `${C}Map` },
  'ark-rich-text-editor': { cls: 'RichTextEditor', from: `${C}RichTextEditor` },
  'ark-sortable-list':   { cls: 'SortableList',   from: `${C}SortableList` },
  'ark-base-layout':     { cls: 'BaseLayout',     from: `${L}BaseLayout` },
  'ark-auth-layout':     { cls: 'AuthLayout',     from: `${L}AuthLayout` },
  'ark-guest-layout':    { cls: 'GuestLayout',    from: `${L}GuestLayout` },
  'ark-blank-layout':    { cls: 'BlankLayout',    from: `${L}BlankLayout` },
}
const BUILTIN_DIRECTIVES: Record<string, Builtin> = {
  arkSlot:   { cls: 'ArkSlot',   from: '@/arkzen/core/lib/slot' },
  arkLink:   { cls: 'Link',      from: '@/arkzen/core/adapters/Link' },
  arkPortal: { cls: 'ArkPortal', from: '@/arkzen/core/lib/portal' },
  arkEnter:  { cls: 'ArkEnter',  from: '@/arkzen/core/lib/enter' },
}

// ─── Local names (the tatemono's own components, constants, hooks…) ──────────

interface LocalComponent { cls: string; selector: string; file: string }

interface LocalNames {
  components: LocalComponent[]
  constants:  Set<string>
  hooks:      Set<string>
  utils:      Set<string>
  types:      Set<string>
  styleModules: string[]     // named style blocks (component class names)
}

type FromDir = 'page' | 'components' | 'layout'

interface Resolved { importLines: string[]; classes: string[] }

// What a component source needs: TS import lines and decorator imports.
// selfName: the component's own class, never self-imported.
function resolveNeeds(code: string, template: string, names: LocalNames, fromDir: FromDir, tat: string, selfName?: string): Resolved {
  const src = stripComments(code)
  const compsBase = fromDir === 'page' ? './components/' : fromDir === 'components' ? './' : `@/pages/${tat}/components/`
  const importLines: string[] = []
  const classes: string[] = []

  // The tatemono's own components, by selector
  for (const c of names.components) {
    if (c.cls === selfName) continue
    if (new RegExp(`<${escapeRe(c.selector)}[\\s/>]`).test(template)) {
      classes.push(c.cls)
      if (!isDeclaredOrImported(src, c.cls)) importLines.push(`import { ${c.cls} } from '${compsBase}${c.file}'`)
    }
  }
  // Built-in ark-* tags and directives
  const addBuiltin = (b: Builtin) => {
    if (classes.includes(b.cls) || b.cls === selfName) return
    classes.push(b.cls)
    if (!isDeclaredOrImported(src, b.cls)) importLines.push(`import { ${b.cls} } from '${b.from}'`)
  }
  for (const [tag, b] of Object.entries(BUILTIN_TAGS)) {
    if (new RegExp(`<${escapeRe(tag)}[\\s/>]`).test(template)) addBuiltin(b)
  }
  for (const [dir, b] of Object.entries(BUILTIN_DIRECTIVES)) {
    if (new RegExp(`(?<![\\w-])${dir}(?![\\w-])`).test(template)) addBuiltin(b)
  }
  // Shared constants / hooks / utils / types of this tatemono
  const named = (set: Set<string>, file: string, typeOnly = false) => {
    const used = [...set].filter(n => n !== selfName && !isDeclaredOrImported(src, n) && references(src, n)).sort()
    if (used.length) importLines.push(`import ${typeOnly ? 'type ' : ''}{ ${used.join(', ')} } from '${compsBase}${file}'`)
  }
  named(names.constants, 'constants')
  named(names.hooks, 'hooks')
  named(names.utils, 'utils')
  named(names.types, 'types', true)
  return { importLines, classes }
}

// styleUrl for a component whose class name matches a named style block
function styleUrlFor(cls: string, names: LocalNames, tat: string, fromFile: string): string | undefined {
  if (!names.styleModules.includes(cls)) return undefined
  const target = path.join(PAGES_DIR, tat, 'styles', `${cls}.css`)
  const rel = path.relative(path.dirname(fromFile), target).split(path.sep).join('/')
  return rel.startsWith('.') ? rel : `./${rel}`
}

interface PatchedFile { code: string; info: ComponentInfo }

// Patches one author component file: selector, imports, styleUrl, imports.
function prepareComponent(
  raw: string, names: LocalNames, fromDir: FromDir, tat: string, targetFile: string,
  forcedSelector: string | undefined, exportDefault = false,
): PatchedFile {
  const source = rewriteScriptImports(raw.replace(/\*\/\s*$/, '').trim())
  const first = findComponents(parseTs(source))[0]
  if (!first) throw new Error(`[${LABEL}] ${tat}: ${path.basename(targetFile)} has no exported @Component class`)
  const cls = first.info.className
  const needs = resolveNeeds(source, first.info.template, names, fromDir, tat, cls)
  const patched = patchComponent(source, 'first', {
    selector: forcedSelector, addImports: needs.classes, styleUrl: styleUrlFor(cls, names, tat, targetFile), exportDefault,
  })
  return { code: injectImports(patched.code, needs.importLines), info: patched.info }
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

function generateComponentFiles(tatName: string, blocks: AngularBlocks, tatDir: string, styleModules: string[]): LocalNames {
  const compDir = path.join(tatDir, 'components')
  const names: LocalNames = { components: [], constants: new Set(), hooks: new Set(), utils: new Set(), types: new Set(), styleModules }

  if (fs.existsSync(compDir)) fs.rmSync(compDir, { recursive: true, force: true })
  if (blocks.components.length === 0) return names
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

  // Component files: selector and class name are read from the author's decorator
  for (const f of files) {
    const comp = findComponents(parseTs(f.raw))[0]
    if (!comp) continue
    const file = f.name.replace(/\.ts$/, '')
    const selector = comp.info.selector ?? `ark-${tatName}-${file.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()}`
    names.components.push({ cls: comp.info.className, selector, file })
  }

  const siblings = { constants: merged.constants, hooks: merged.hooks, utils: merged.utils, types: merged.types }
  for (const k of ['constants', 'hooks', 'utils', 'types'] as const) {
    writePreambleFile(compDir, k, merged[k], merged.imports, siblings, `${tatName}/components/${k}`)
  }

  for (const f of files) {
    const target = path.join(compDir, f.name)
    const file = f.name.replace(/\.ts$/, '')
    const local = names.components.find(c => c.file === file)
    let body: string
    if (local) {
      body = prepareComponent(f.raw, names, 'components', tatName, target, local.selector).code
    } else {
      body = rewriteScriptImports(f.raw.replace(/\*\/\s*$/, '').trim())
    }
    fs.writeFileSync(target, `${tsHeader(`${tatName}/components/${f.name}`)}\n${body}\n`, 'utf-8')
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

function resolveLayoutChain(layoutName: string, allLayouts: AngularLayout[]): string[] {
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

const layoutSelector = (tat: string, name: string) => `ark-${tat}-${name}-layout`

interface LayoutRef { cls: string; selector: string; importLine: string; builtin: boolean }

function builtinLayoutRef(kind: 'auth' | 'guest'): LayoutRef {
  return kind === 'guest'
    ? { cls: 'GuestLayout', selector: 'ark-guest-layout', importLine: `import { GuestLayout } from '${L}GuestLayout'`, builtin: true }
    : { cls: 'AuthLayout',  selector: 'ark-auth-layout',  importLine: `import { AuthLayout } from '${L}AuthLayout'`,   builtin: true }
}

// class names of the generated custom layouts, filled by generateCustomLayouts
const customLayoutClass = new Map<string, string>()

function customLayoutRef(tat: string, name: string): LayoutRef {
  const cls = customLayoutClass.get(`${tat}/${name}`) ?? `${toPascalCase(name)}Layout`
  return { cls, selector: layoutSelector(tat, name), importLine: `import { ${cls} } from '@/arkzen/core/layouts/custom/${tat}-${name}'`, builtin: false }
}

function generateCustomLayouts(tatName: string, blocks: AngularBlocks, names: LocalNames): void {
  // Remove stale layout files of this tatemono first
  if (fs.existsSync(LAYOUTS_DIR)) {
    for (const f of fs.readdirSync(LAYOUTS_DIR)) {
      if (f.startsWith(`${tatName}-`) && f.endsWith('.ts')) fs.rmSync(path.join(LAYOUTS_DIR, f), { force: true })
    }
  }
  for (const k of [...customLayoutClass.keys()]) if (k.startsWith(`${tatName}/`)) customLayoutClass.delete(k)
  if (blocks.layouts.length === 0) return
  ensureDir(LAYOUTS_DIR)
  for (const layout of blocks.layouts) {
    const file = path.join(LAYOUTS_DIR, `${tatName}-${layout.name}.ts`)
    const { code, info } = prepareComponent(layout.raw, names, 'layout', tatName, file, layoutSelector(tatName, layout.name))
    customLayoutClass.set(`${tatName}/${layout.name}`, info.className)
    fs.writeFileSync(file, `${tsHeader(`custom layout ${tatName}/${layout.name}`)}\n${code}\n`, 'utf-8')
    console.log(`[${LABEL}] ✓ Custom layout: ${tatName}-${layout.name}.ts`)
  }
}

// ─── Animation file ───────────────────────────────────────────────────────────

function generateAnimationFile(tatemono: ParsedTatemono, blocks: AngularBlocks): string | null {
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

  return `${tsHeader(`animations ${tatemono.meta.name}`, `The wrapper calls ${animFnName}(pageRef) once the page element is attached;\npageRef.current and pageRef.value are the page element.\npageVariants drives the page transition (lib/motion.ts playVariants).`)}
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

function generateScriptFiles(tatName: string, blocks: AngularBlocks): void {
  cleanScriptFiles(tatName)
  if (!blocks.script && blocks.scripts.length === 0) return
  ensureDir(GENERATED_DIR)
  if (blocks.script) {
    fs.writeFileSync(path.join(GENERATED_DIR, `${tatName}.scripts.ts`),
      `${tsHeader(`script ${tatName}`, 'Source: @arkzen:web:script:angular (global)')}\n${rewriteScriptImports(blocks.script.raw.replace(/\*\/\s*$/, '').trim())}\n`, 'utf-8')
    console.log(`[${LABEL}] ✓ Global script file generated`)
  }
  for (const s of blocks.scripts) {
    fs.writeFileSync(path.join(GENERATED_DIR, `${tatName}.${s.name}.script.ts`),
      `${tsHeader(`script ${tatName}/${s.name}`, `Source: @arkzen:web:script:angular:${s.name}`)}\n${rewriteScriptImports(s.raw.replace(/\*\/\s*$/, '').trim())}\n`, 'utf-8')
    console.log(`[${LABEL}] ✓ Named script: ${tatName}.${s.name}.script.ts`)
  }
}

// ─── Global style import (src/styles.css) ────────────────────────────────────
// One `@import` line per tatemono inside a marked region, right after the
// Tailwind import. The path holds the tatemono name so export.js can scope it.

const IMPORT_START = '/* arkzen:imports:start */'
const IMPORT_END   = '/* arkzen:imports:end */'

function readImportLines(css: string): string[] {
  const m = css.match(new RegExp(`${escapeRe(IMPORT_START)}\\n([\\s\\S]*?)${escapeRe(IMPORT_END)}`))
  return m ? m[1].split('\n').filter(l => l.trim()) : []
}

function writeImportLines(lines: string[]): void {
  if (!fs.existsSync(GLOBAL_CSS)) return
  let css = fs.readFileSync(GLOBAL_CSS, 'utf-8')
  const region = `${IMPORT_START}\n${lines.map(l => l + '\n').join('')}${IMPORT_END}`
  if (css.includes(IMPORT_START)) {
    css = css.replace(new RegExp(`${escapeRe(IMPORT_START)}[\\s\\S]*?${escapeRe(IMPORT_END)}`), region)
  } else {
    css = css.replace(/^(@import\s+["']tailwindcss["'];?[^\n]*\n)/m, `$1${region}\n`)
  }
  fs.writeFileSync(GLOBAL_CSS, css, 'utf-8')
}

const importLine = (tat: string) => `@import './arkzen/styles/${tat}.css';`

function setGlobalStyleImport(tat: string, enabled: boolean): void {
  if (!fs.existsSync(GLOBAL_CSS)) return
  const css = fs.readFileSync(GLOBAL_CSS, 'utf-8')
  const lines = readImportLines(css).filter(l => l !== importLine(tat))
  if (enabled) lines.push(importLine(tat))
  writeImportLines(lines.sort())
}

// ─── web:config → runtime config literal ─────────────────────────────────────

function configLiteral(tatemono: ParsedTatemono): string {
  return JSON.stringify(tatemono.config ?? {})
}

// ─── Page files ───────────────────────────────────────────────────────────────

const pageSelector = (tat: string, page: string) => `ark-${tat}-${page}-page`
const routeSelector = (tat: string, page: string) => `ark-${tat}-${page}-route`
const routeClass = (page: string) => `${toPascalCase(page)}Route`

function generatePageFiles(
  tatemono: ParsedTatemono, blocks: AngularBlocks, page: ArkzenFrameworkPage, tatDir: string,
  names: LocalNames, hasAnimation: boolean, hasBoundary: boolean,
): void {
  const tatName = tatemono.meta.name
  const pascal = toPascalCase(page.name)

  // 1. Author component
  const authorFile = path.join(tatDir, `${pascal}Page.ts`)
  const author = prepareComponent(page.raw, names, 'page', tatName, authorFile, pageSelector(tatName, page.name))
  fs.writeFileSync(authorFile,
    `${tsHeader(`${tatName}/${page.name} (page body)`, `Source: @arkzen:web:page:angular:${page.name}`)}\n${author.code}\n`, 'utf-8')
  const pageCls = author.info.className

  // 2. Wrapper
  const decl = parsePageLayoutDecl(page.layout)
  const layoutRefs: Array<{ ref: LayoutRef; props: string; name: string }> = []
  const layoutCfg = (tatemono.config?.layout ?? {}) as Record<string, { className?: string; container?: string } | undefined>
  const containers: string[] = []
  const q = (s: string) => s.replace(/"/g, '&quot;')

  if (decl.guard) {
    const isGuestOnly = decl.guard === 'guest' && tatemono.meta.auth &&
      ['login', 'register', 'forgot-password', 'reset-password'].includes(page.name)
    // redirectTo is a string literal so export.js rewrites '/<tat>/' with the other paths
    const props = [
      `tatemono="${tatName}"`,
      decl.guard === 'auth' ? `redirectTo="/${tatName}/login"` : `redirectTo="/${tatName}/dashboard"`,
      decl.guard === 'auth' ? '[requireAuth]="true"' : isGuestOnly ? '[guestOnly]="true"' : '',
      layoutCfg[decl.guard]?.className ? `className="${q(layoutCfg[decl.guard]!.className!)}"` : '',
    ].filter(Boolean).join(' ')
    layoutRefs.push({ ref: builtinLayoutRef(decl.guard), props, name: decl.guard })
    if (layoutCfg[decl.guard]?.container) containers.push(layoutCfg[decl.guard]!.container!)
  }
  if (decl.layout) {
    for (const name of resolveLayoutChain(decl.layout, blocks.layouts)) {
      // web:config layout.<name>.className is the host `class` of a custom layout
      const cn = layoutCfg[name]?.className
      layoutRefs.push({ ref: customLayoutRef(tatName, name), props: cn ? `class="${q(cn)}"` : '', name })
      if (layoutCfg[name]?.container) containers.push(layoutCfg[name]!.container!)
    }
  }

  const imports = [...new Set(layoutRefs.map(l => l.ref.importLine))]
  const classes = [...new Set(layoutRefs.map(l => l.ref.cls)), pageCls]
  if (hasBoundary) classes.unshift('ArkzenErrorBoundary')

  const indent = (n: number) => '  '.repeat(n + 2)
  let depth = 0
  const lines: string[] = []
  for (const l of layoutRefs) lines.push(indent(depth++) + `<${l.ref.selector}${l.props ? ' ' + l.props : ''}>`)
  if (hasBoundary) lines.push(indent(depth++) + `<ark-${tatName}-error-boundary>`)
  for (const c of containers) lines.push(indent(depth++) + `<div class="${q(c)}">`)
  lines.push(indent(depth++) + `<div #pageEl class="arkzen-page">`)
  lines.push(indent(depth) + `<${pageSelector(tatName, page.name)} />`)
  lines.push(indent(--depth) + `</div>`)
  for (let i = 0; i < containers.length; i++) lines.push(indent(--depth) + '</div>')
  if (hasBoundary) lines.push(indent(--depth) + `</ark-${tatName}-error-boundary>`)
  for (const l of [...layoutRefs].reverse()) lines.push(indent(--depth) + `</${l.ref.selector}>`)

  const pageHead = pageHeadTags(tatemono, page.name)
  const animFnName = toCamelCase(tatName) + 'Animations'
  const cls = routeClass(page.name)
  const wrapper = `${tsHeader(`${tatName}/${page.name}`, `Layout: ${page.layout}`)}
import { AfterViewInit, ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, viewChild } from '@angular/core'
import { playVariants, resolveVariants, setPose, whenConnected, type Variants } from '@/arkzen/core/lib/motion'
import { registerPageVariants } from '@/arkzen/core/adapters/router'
import { setActiveTatemono } from '@/arkzen/core/stores/authStore'
import { setArkzenConfig } from '@/arkzen/core/lib/config'
${imports.join('\n')}
${hasAnimation ? `import * as arkzenAnimations from '@/arkzen/generated/${tatName}.animations'\n` : ''}${hasBoundary ? `import { ArkzenErrorBoundary } from './error-boundary'\n` : ''}import { ${pageCls} } from './${pascal}Page'

type PageRef = { current: HTMLElement | null; value: HTMLElement | null }
${pageHead ? '\n' + CLIENT_HEAD_HELPER : ''}
${hasAnimation
    ? `const pageVariants = ((arkzenAnimations as Record<string, unknown>)['pageVariants'] ?? null) as Variants | null
const animate = (arkzenAnimations as Record<string, unknown>)['${animFnName}'] as ((pageRef: PageRef) => void | (() => void)) | undefined`
    : `const pageVariants: Variants | null = null
const animate: ((pageRef: PageRef) => void | (() => void)) | undefined = undefined`}

@Component({
  selector: '${routeSelector(tatName, page.name)}',
  imports: [${classes.join(', ')}],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: \`
${escapeTemplate(lines.join('\n'))}
  \`,
})
export default class ${cls} implements AfterViewInit {
  private readonly pageEl = viewChild.required<ElementRef<HTMLElement>>('pageEl')
  private readonly destroyRef = inject(DestroyRef)

  constructor() {
    setActiveTatemono('${tatName}')
    setArkzenConfig(${configLiteral(tatemono)})${pageHead ? `\n    this.destroyRef.onDestroy(arkzenApplyHead(${headLiteral(pageHead)}))` : ''}
  }

  ngAfterViewInit(): void {
    const el = this.pageEl().nativeElement
    let alive = true
    let unregister: (() => void) | null = null
    let cleanup: void | (() => void)
    this.destroyRef.onDestroy(() => {
      alive = false
      unregister?.()
      if (typeof cleanup === 'function') cleanup()
    })
    setPose(el, resolveVariants(pageVariants).initial)
    // A guard layout keeps the page element detached until its check finishes
    void whenConnected(el, () => alive).then(async connected => {
      if (!connected) return
      unregister = registerPageVariants(el, pageVariants)
      if (animate) cleanup = animate({ current: el, value: el })
      await playVariants(el, pageVariants, 'enter')
    })
  }
}
`
  fs.writeFileSync(path.join(tatDir, `${page.name}.route.ts`), wrapper, 'utf-8')
}

// ─── Error pages ──────────────────────────────────────────────────────────────

function generateErrorPages(tatName: string, blocks: AngularBlocks, tatDir: string, names: LocalNames): { has404: boolean; has500: boolean } {
  let has404 = false
  let has500 = false
  for (const f of ['not-found.ts', 'ServerErrorPage.ts', 'error-boundary.ts']) {
    const p = path.join(tatDir, f)
    if (fs.existsSync(p)) fs.rmSync(p)
  }
  for (const handler of blocks.errorHandlers) {
    if (handler.type === '404') {
      has404 = true
      const file = path.join(tatDir, 'not-found.ts')
      const { code } = prepareComponent(handler.raw, names, 'page', tatName, file, `ark-${tatName}-not-found`, true)
      fs.writeFileSync(file, `${tsHeader(`${tatName}/not-found`, `Rendered by /${tatName}/* for unmatched sub-paths.`)}\n${code}\n`, 'utf-8')
      console.log(`[${LABEL}] ✓ Not-found page: /${tatName}/* → not-found.ts`)
    }
    if (handler.type === '500') {
      has500 = true
      const file = path.join(tatDir, 'ServerErrorPage.ts')
      const { code, info } = prepareComponent(handler.raw, names, 'page', tatName, file, `ark-${tatName}-server-error`)
      fs.writeFileSync(file, `${tsHeader(`${tatName}/ServerErrorPage`, 'Source: @arkzen:web:error:500:angular. Needs the inputs `error` and `reset`.')}\n${code}\n`, 'utf-8')
      fs.writeFileSync(path.join(tatDir, 'error-boundary.ts'), `${tsHeader(`${tatName}/error-boundary`, 'Swaps the page for ServerErrorPage while an unhandled error is recorded (lib/error.ts).')}
import { ChangeDetectionStrategy, Component } from '@angular/core'
import { arkzenError, clearArkzenError } from '@/arkzen/core/lib/error'
import { ${info.className} } from './ServerErrorPage'

@Component({
  selector: 'ark-${tatName}-error-boundary',
  imports: [${info.className}],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: \`
    @if (error() !== null) {
      <ark-${tatName}-server-error [error]="error()" [reset]="reset" />
    } @else {
      <ng-content />
    }
  \`,
})
export class ArkzenErrorBoundary {
  protected readonly error = arkzenError
  protected readonly reset = (): void => clearArkzenError()
}
`, 'utf-8')
      console.log(`[${LABEL}] ✓ Error boundary: ${tatName}/error-boundary.ts`)
    }
  }
  return { has404, has500 }
}

// ─── Route registry ───────────────────────────────────────────────────────────

export interface AngularRoute {
  tatName:   string
  pageName:  string
  path:      string
  auth:      boolean
  redirect?: string
}

const SPECIAL_FILES: Record<string, string> = { 'not-found': 'not-found', offline: 'offline' }
function routeTarget(r: AngularRoute): string {
  return `@/pages/${r.tatName}/${SPECIAL_FILES[r.pageName] ?? `${r.pageName}.route`}`
}

function readExistingRoutes(): AngularRoute[] {
  if (!fs.existsSync(ROUTES_FILE)) return []
  const content = fs.readFileSync(ROUTES_FILE, 'utf-8')
  const out: AngularRoute[] = []
  for (const line of content.split('\n')) {
    const m = line.match(/^\s*\{ path: '([^']*)', name: '([^']*)', tatemono: '([^']*)', (?:component: [^,]+|redirect: '([^']*)'), auth: (true|false) \},?\s*$/)
    if (!m) continue
    const tatName = m[3]
    out.push({
      tatName,
      pageName: m[2].slice(tatName.length + 1),
      path:     m[1],
      auth:     m[5] === 'true',
      ...(m[4] ? { redirect: m[4] } : {}),
    })
  }
  return out
}

function routeLine(r: AngularRoute): string {
  const name = `${r.tatName}:${r.pageName}`
  const target = r.redirect
    ? `redirect: '${r.redirect}'`
    : `component: () => import('${routeTarget(r)}')`
  return `  { path: '${r.path}', name: '${name}', tatemono: '${r.tatName}', ${target}, auth: ${r.auth} },`
}

export function writeRouteRegistry(routes: AngularRoute[]): void {
  ensureDir(GENERATED_DIR)
  // Real pages first, then redirects, then catch-alls. src/app/routes.ts
  // matches exact paths before '/<tat>/*' catch-alls, so order is for readability.
  const rank = (r: AngularRoute) => r.path.endsWith('/*') ? 2 : r.redirect ? 1 : 0
  const sorted = [...routes].sort((a, b) => rank(a) - rank(b))
  const content = `// ============================================================
// ARKZEN GENERATED — Route Registry (Angular)
// Auto-updated when tatemonos are built/removed.
// One route per line: export.js keeps the lines of one tatemono.
// A path ending in '/*' matches every sub-path (the tatemono's 404 page).
// DO NOT EDIT — managed by Arkzen engine
// ============================================================
import type { Type } from '@angular/core'

export interface ArkzenRoute {
  path:       string
  name:       string
  tatemono:   string
  component?: () => Promise<{ default: Type<unknown> }>
  redirect?:  string
  auth:       boolean
}

export const ARKZEN_ROUTES: ArkzenRoute[] = [
${sorted.map(routeLine).join('\n')}
]
`
  fs.writeFileSync(ROUTES_FILE, content, 'utf-8')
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

export function registerAngularPages(tatemono: ParsedTatemono): void {
  const tatName = tatemono.meta.name
  const blocks  = angularBlocksOf(tatemono)
  const tatDir  = path.join(PAGES_DIR, tatName)

  if (blocks.pages.length === 0) {
    throw new Error(`[${LABEL}] ${tatName} has no @arkzen:web:page:angular:<name> block. The Angular stack only reads :angular page blocks.`)
  }

  // Clean rebuild of this tatemono's page folder (keeps nothing stale)
  if (fs.existsSync(tatDir)) fs.rmSync(tatDir, { recursive: true, force: true })
  ensureDir(tatDir)
  console.log(`[${LABEL}] Registering ${blocks.pages.length} page(s) for: ${tatName}`)

  // Styles: named blocks become component stylesheets (styleUrl), the global
  // block becomes src/arkzen/styles/<tat>.css imported by src/styles.css
  const styleSource = {
    styles: [
      ...(blocks.styleGlobal ? [{ raw: blocks.styleGlobal.raw }] : []),
      ...blocks.styles.map(s => ({ name: s.name, raw: s.raw })),
    ],
  }
  const styleInfo = emitTatemonoStyles(styleSource, tatDir, { loggerLabel: LABEL })
  const stylesDir = path.join(tatDir, 'styles')
  for (const n of styleInfo.namedStyles) {
    const from = path.join(stylesDir, `${n}.module.css`)
    if (fs.existsSync(from)) fs.renameSync(from, path.join(stylesDir, `${n}.css`))
  }
  const globalCss = path.join(stylesDir, 'global.css')
  const globalTarget = path.join(STYLES_DIR, `${tatName}.css`)
  if (styleInfo.hasGlobalStyle && fs.existsSync(globalCss)) {
    ensureDir(STYLES_DIR)
    fs.renameSync(globalCss, globalTarget)
    setGlobalStyleImport(tatName, true)
  } else {
    if (fs.existsSync(globalTarget)) fs.rmSync(globalTarget)
    setGlobalStyleImport(tatName, false)
  }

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

  const newRoutes: AngularRoute[] = []
  for (const page of blocks.pages) {
    generatePageFiles(tatemono, blocks, page, tatDir, names, !!animContent, has500)
    const routePath = page.name === 'index' ? `/${tatName}` : `/${tatName}/${page.name}`
    newRoutes.push({ tatName, pageName: page.name, path: routePath, auth: tatemono.meta.auth })
    console.log(`[${LABEL}] ✓ ${routePath} [angular]`)
  }

  const redirect = rootRedirectTarget(tatemono, blocks.pages)
  if (redirect) {
    newRoutes.push({ tatName, pageName: '__root_redirect', path: `/${tatName}`, auth: tatemono.meta.auth, redirect })
    console.log(`[${LABEL}] ✓ Root redirect: /${tatName} → ${redirect}`)
  }
  if (tatemono.meta.pwa || tatemono.webMeta?.pwa) {
    // offline.ts is written by pwa-builder.ts; the route is registered here
    newRoutes.push({ tatName, pageName: 'offline', path: `/${tatName}/offline`, auth: false })
  }
  if (has404) {
    newRoutes.push({ tatName, pageName: 'not-found', path: `/${tatName}/*`, auth: false })
    console.log(`[${LABEL}] ✓ Catch-all 404 route: /${tatName}/*`)
  }

  const existing = readExistingRoutes().filter(r => r.tatName !== tatName)
  writeRouteRegistry([...existing, ...newRoutes])
  console.log(`[${LABEL}] ✓ Route registry updated: ${newRoutes.length} route(s)`)

  generateIndexHtml(tatemono)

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

// ─── index.html (meta:web) ────────────────────────────────────────────────────

function attr(s: string): string {
  return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
}

function generateIndexHtml(tatemono: ParsedTatemono): void {
  const webMeta = tatemono.webMeta
  const meta = tatemono.meta
  const title = webMeta?.title ?? webMeta?.label ?? meta.name
  const description = webMeta?.description ?? meta.description ?? ''
  const favicon = webMeta?.favicon ?? meta.favicon
  const og = webMeta?.og
  const twitter = webMeta?.twitter

  let faviconTag = ''
  if (favicon) {
    faviconTag = [...favicon].length <= 2
      ? `  <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>${favicon}</text></svg>" />`
      : `  <link rel="icon" href="${attr(favicon)}" />`
  }
  const tags: string[] = []
  if (description) tags.push(`  <meta name="description" content="${attr(description)}" />`)
  tags.push(`  <meta property="og:title" content="${attr(og?.title ?? title)}" />`)
  if (description || og?.description) tags.push(`  <meta property="og:description" content="${attr(og?.description ?? description)}" />`)
  if (og?.image) tags.push(`  <meta property="og:image" content="${attr(og.image)}" />`)
  if (og?.url)   tags.push(`  <meta property="og:url" content="${attr(og.url)}" />`)
  tags.push(`  <meta property="og:type" content="${attr(og?.type ?? 'website')}" />`)
  if (twitter) {
    tags.push(`  <meta name="twitter:card" content="${attr(twitter.card ?? 'summary_large_image')}" />`)
    tags.push(`  <meta name="twitter:title" content="${attr(twitter.title ?? title)}" />`)
    if (twitter.description || description) tags.push(`  <meta name="twitter:description" content="${attr(twitter.description ?? description)}" />`)
    if (twitter.image) tags.push(`  <meta name="twitter:image" content="${attr(twitter.image)}" />`)
  }
  const head = [
    `  <meta charset="UTF-8" />`,
    `  <base href="/" />`,
    `  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0" />`,
    `  <title>${attr(title)}</title>`,
    faviconTag,
    ...tags,
  ].filter(Boolean).join('\n')

  fs.writeFileSync(INDEX_HTML, `<!DOCTYPE html>
<html lang="en">
  <head>
${head}
  </head>
  <body>
    <ark-root></ark-root>
  </body>
</html>
`, 'utf-8')
  console.log(`[${LABEL}] ✓ index.html updated — title: "${title}"`)
}

function writeRobotsTxt(): void {
  const publicDir = path.resolve(process.cwd(), 'public')
  ensureDir(publicDir)
  fs.writeFileSync(path.join(publicDir, 'robots.txt'), `User-agent: *
Allow: /

Sitemap: ${process.env.VITE_SITE_URL || 'http://localhost:3000'}/sitemap.xml
`, 'utf-8')
  console.log(`[${LABEL}] ✓ robots.txt generated`)
}

// ─── Unregister ───────────────────────────────────────────────────────────────

export function softUnregisterAngularPages(tatName: string): void {
  const animPath = path.join(GENERATED_DIR, `${tatName}.animations.ts`)
  if (fs.existsSync(animPath)) fs.rmSync(animPath)
  cleanScriptFiles(tatName)
  const css = path.join(STYLES_DIR, `${tatName}.css`)
  if (fs.existsSync(css)) fs.rmSync(css)
  setGlobalStyleImport(tatName, false)
  writeRouteRegistry(readExistingRoutes().filter(r => r.tatName !== tatName))
}

export function unregisterAngularPages(tatName: string): void {
  const tatDir = path.join(PAGES_DIR, tatName)
  if (fs.existsSync(tatDir)) {
    fs.rmSync(tatDir, { recursive: true, force: true })
    console.log(`[${LABEL}] ✓ Removed pages: ${tatName}`)
  }
  softUnregisterAngularPages(tatName)
  if (fs.existsSync(LAYOUTS_DIR)) {
    for (const f of fs.readdirSync(LAYOUTS_DIR)) {
      if (f.startsWith(`${tatName}-`) && f.endsWith('.ts')) fs.rmSync(path.join(LAYOUTS_DIR, f), { force: true })
    }
  }
}

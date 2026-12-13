// ============================================================
// ARKZEN NATIVE-SWIFT EMITTER v1.0 (Phase 13)
//
// Turns @arkzen:native:*:swift blocks into an Xcode project for one target,
// `ios` (category app) or `macos` (category desktop). Both targets share
// this emitter and the same runtime sources; they differ in the project
// spec, the Info.plist, the window code and the frame.
//
// The Swift the author writes is copied into the project as written. The
// emitter only adds what the DSL promises around it:
//   - the runtime (Sources/Arkzen/*.swift): Api, AuthStore, Nav, router, query
//     and mutation classes, toasts, built-in views, guards, JSONValue
//   - the theme enum `C` and the font enum `F` from @arkzen:native:config
//   - one folder per tatemono (Sources/Tat/<name>/) with a generated
//     Routes.swift that applies guards and layouts and builds each `<Name>Screen`
//   - project.yml, an XcodeGen spec. `xcodegen generate` turns it into the
//     .xcodeproj (this emitter does not write pbxproj files by hand).
//   - the @main App (window from desktop:config on macOS), the Frame
//
// The same code serves the engine (every tatemono in tatemonos/ into
// generated/) and the exporter (one tatemono into the exported project).
//
// All sources are one Swift module, so two tatemonos in one project cannot
// define the same type name. A tatemono that clashes is skipped with a
// warning (export one tatemono per project to avoid this).
//
// UNVERIFIED: the generated project was not built with Xcode (no Mac in the
// sandbox that wrote this). See versions.ts. Synced into
// engine/frontend/<ios|macos>/arkzen/core/native-swift/ by that stack's sync.ts.
// ============================================================

import * as fs   from 'fs'
import * as path from 'path'
import * as yaml from 'js-yaml'
import type { ParsedTatemono, ArkzenFrameworkPage } from '../../types'
import { SWIFT_VERSIONS } from './versions'

export type SwiftTarget = 'ios' | 'macos'

export interface SwiftGenerateOptions {
  target:    SwiftTarget
  tatemonos: ParsedTatemono[]
  /** The project root. Files this emitter owns are rewritten. */
  outDir:    string
  /** Backend address baked in as the default of ARKZEN_BACKEND_URL. */
  apiUrl?:   string
  /** Project and module name. Default: the tatemono name, or `arkzen` for several. */
  projectName?: string
  /** The tatemono whose root opens first. Default: the first one by name. */
  startTatemono?: string
}

export interface SwiftGenerateResult {
  files:     string[]
  warnings:  string[]
  tatemonos: string[]
  skipped:   string[]
  /** The Swift module, the Xcode target and the scheme name. */
  moduleName: string
}

// ─── Paths ───────────────────────────────────────────────────────────────────

function nativeSwiftHome(): string {
  if (process.env.ARKZEN_SWIFT_HOME) return path.resolve(process.env.ARKZEN_SWIFT_HOME)
  const synced = path.join(process.cwd(), 'arkzen', 'core', 'native-swift')
  if (fs.existsSync(path.join(synced, 'templates'))) return synced
  return typeof __dirname !== 'undefined' ? __dirname : path.join(process.cwd(), 'arkzen', 'core', 'native-swift')
}

function readTemplate(rel: string): string {
  return fs.readFileSync(path.join(nativeSwiftHome(), 'templates', rel), 'utf-8')
}

function render(template: string, vars: Record<string, string | number>): string {
  return template.replace(/__([A-Z_]+)__/g, (whole, key: string) => (key in vars ? String(vars[key]) : whole))
}

// ─── Names ───────────────────────────────────────────────────────────────────

export function toPascal(name: string): string {
  return name
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join('')
}

/** snake_case for identifiers and folder names. Never starts with a digit. */
export function snake(name: string): string {
  const base = name
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
  return /^[0-9]/.test(base) || base === '' ? `t_${base}` : base
}

const SWIFT_RESERVED = new Set([
  'associatedtype', 'class', 'deinit', 'enum', 'extension', 'fileprivate', 'func', 'import', 'init', 'inout', 'internal',
  'let', 'open', 'operator', 'private', 'precedencegroup', 'protocol', 'public', 'rethrows', 'static', 'struct', 'subscript',
  'typealias', 'var', 'break', 'case', 'catch', 'continue', 'default', 'defer', 'do', 'else', 'fallthrough', 'for', 'guard',
  'if', 'in', 'repeat', 'return', 'throw', 'switch', 'where', 'while', 'any', 'as', 'false', 'is', 'nil', 'self', 'super',
  'throws', 'true', 'try',
])

/** A valid Swift module name (also the Xcode target and the scheme). */
export function moduleName(name: string): string {
  let base = toPascal(name)
  if (base === '' || /^[0-9]/.test(base)) base = `App${base}`
  if (['Swift', 'SwiftUI', 'Foundation', 'XCTest', 'Arkzen', 'UIKit', 'AppKit', 'Combine', 'CoreText'].includes(base)) base = `${base}App`
  return base
}

function camel(key: string): string {
  const parts = key.split(/[^A-Za-z0-9]+/).filter(Boolean)
  if (parts.length === 0) return ''
  const joined = parts[0].charAt(0).toLowerCase() + parts[0].slice(1) + parts.slice(1).map(p => p.charAt(0).toUpperCase() + p.slice(1)).join('')
  const safe = /^[0-9]/.test(joined) ? `v${joined}` : joined
  return SWIFT_RESERVED.has(safe) ? `${safe}_` : safe
}

export function swiftString(value: string): string {
  return '"' + value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, '\\n').replace(/\t/g, '\\t') + '"'
}

// ─── Colors ──────────────────────────────────────────────────────────────────

/** `#RGB`, `#RRGGBB` and `#RRGGBBAA` (CSS order). */
function parseHex(value: string): { rgb: [number, number, number]; alpha: number } | null {
  const m = value.trim().match(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/)
  if (!m) return null
  let h = m[1].toUpperCase()
  if (h.length === 3) h = h.split('').map(c => c + c).join('')
  const n = parseInt(h.slice(0, 6), 16)
  const alpha = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1
  return { rgb: [(n >> 16) & 255, (n >> 8) & 255, n & 255], alpha }
}

function swiftColor(hex: { rgb: [number, number, number]; alpha: number }): string {
  const f = (v: number) => (v / 255).toFixed(4).replace(/0+$/, '').replace(/\.$/, '.0')
  return `Color(.sRGB, red: ${f(hex.rgb[0])}, green: ${f(hex.rgb[1])}, blue: ${f(hex.rgb[2])}, opacity: ${Number(hex.alpha.toFixed(4))})`
}

function onColor(rgb: [number, number, number]): string {
  const lin = (c: number) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4) }
  const lum = 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2])
  return lum > 0.4 ? 'Color.black' : 'Color.white'
}

// ─── Reading the author's Swift ──────────────────────────────────────────────

const STD_IMPORTS = ['Foundation', 'SwiftUI']

/** Leading `import` lines of a body are hoisted above the declarations; the rest is returned untouched. */
export function splitImports(body: string): { imports: string[]; rest: string } {
  const lines = body.replace(/\r\n/g, '\n').split('\n')
  const imports: string[] = []
  let i = 0
  for (; i < lines.length; i++) {
    const line = lines[i].trim()
    if (line === '' || line.startsWith('//')) continue
    const m = line.match(/^import\s+((?:(?:struct|class|enum|protocol|typealias|func|var|let)\s+)?[A-Za-z_][\w.]*)\s*;?$/)
    if (!m) break
    imports.push(m[1])
  }
  return { imports, rest: lines.slice(i).join('\n').trim() }
}

function fileHeader(body: string): string {
  const { imports, rest } = splitImports(body)
  const all = Array.from(new Set([...STD_IMPORTS, ...imports]))
  return `${all.map(i => `import ${i}`).join('\n')}\n\n${rest}\n`
}

export interface SwiftParam {
  /** Argument label at the call site; `_` means none. */
  label: string
  name:  string
  type:  string
  hasDefault: boolean
}

function matchClose(source: string, openIndex: number, open: string, close: string): number {
  let depth = 0
  for (let i = openIndex; i < source.length; i++) {
    const ch = source[i]
    if (ch === open) depth++
    else if (ch === close) { depth--; if (depth === 0) return i }
  }
  return -1
}

function splitTopLevel(text: string): string[] {
  const parts: string[] = []
  let cur = ''
  let nest = 0
  let prev = ''
  for (const ch of text) {
    if (ch === '(' || ch === '<' || ch === '{' || ch === '[') nest++
    else if ((ch === ')' || ch === '}' || ch === ']') || (ch === '>' && prev !== '-')) nest--
    if (ch === ',' && nest === 0) { parts.push(cur); cur = '' } else cur += ch
    prev = ch
  }
  if (cur.trim()) parts.push(cur)
  return parts.map(p => p.trim()).filter(Boolean)
}

const SKIPPED_WRAPPERS = /^@(?:State|StateObject|Environment|EnvironmentObject|AppStorage|SceneStorage|FocusState|Namespace|GestureState|FocusedValue|ScaledMetric)\b/

/**
 * Reads `struct <Name>` and returns the parameters of its initializer, or null when the struct is not there.
 * An explicit `init(...)` wins (the first one). Without one, the memberwise initializer is rebuilt from the stored
 * properties: `let` and `var` that are not private, static, computed, or a @State / @StateObject / @Environment wrapper.
 * A `let` with a default value is not a parameter; a `var` with a default value or an optional `var` is optional.
 */
export function findSwiftStruct(source: string, name: string): (SwiftParam[] & { privateMemberwise?: boolean }) | null {
  const head = new RegExp(`(?:^|[\\s;}])(?:public\\s+|internal\\s+|final\\s+)*struct\\s+${name}\\b`).exec(source)
  if (!head) return null
  const open = source.indexOf('{', head.index + head[0].length)
  if (open === -1) return null
  const close = matchClose(source, open, '{', '}')
  const body = source.slice(open + 1, close === -1 ? source.length : close)

  // top-level text of the struct body: nested braces blanked out, so a method body never looks like a property
  let top = ''
  let depth = 0
  for (const ch of body) {
    if (ch === '{') { depth++; top += ch; continue }
    if (ch === '}') { depth--; top += ch; continue }
    top += depth === 0 ? ch : (ch === '\n' ? '\n' : ' ')
  }

  const init = /(?<![\w.])init\s*\(/.exec(top)
  if (init) {
    const parenOpen = init.index + init[0].length - 1
    const parenClose = matchClose(top, parenOpen, '(', ')')
    const inner = top.slice(parenOpen + 1, parenClose === -1 ? top.length : parenClose)
    const params: SwiftParam[] = []
    for (const raw of splitTopLevel(inner)) {
      const text = raw.replace(/@\w+(\([^)]*\))?\s*/g, '').replace(/\binout\s+/, '').trim()
      const colon = text.indexOf(':')
      if (colon === -1) continue
      const names = text.slice(0, colon).trim().split(/\s+/)
      let typeText = text.slice(colon + 1).trim()
      let hasDefault = false
      const eq = typeText.search(/\s=\s|=(?!=)/)
      if (eq !== -1) { hasDefault = true; typeText = typeText.slice(0, eq).trim() }
      typeText = typeText.replace(/^@escaping\s+/, '').replace(/^some\s+/, '').trim()
      const label = names[0]
      const pname = names.length > 1 ? names[1] : names[0]
      params.push({ label, name: pname, type: typeText, hasDefault })
    }
    return params
  }

  const params: SwiftParam[] & { privateMemberwise?: boolean } = []
  for (const line of top.split('\n')) {
    let text = line.trim()
    if (!text || text.startsWith('//')) continue
    const plain = text.replace(/@\w+(\([^)]*\))?\s*/g, '')
    // a private stored property makes the synthesized memberwise initializer private, so other files cannot call it
    if (/^(?:private|fileprivate)\b/.test(plain) && /\b(?:let|var)\s+\w+/.test(plain.split(/[:=]/)[0]) && !/\bstatic\b/.test(plain.split(/[:=]/)[0])) params.privateMemberwise = true
    if (SKIPPED_WRAPPERS.test(text)) continue
    text = plain
    if (/\b(?:private|fileprivate|static|lazy|class)\b/.test(text.split(/[:=]/)[0])) continue
    const m = /^(?:(?:public|internal|final)\s+)*(let|var)\s+(\w+)\s*:\s*(.+)$/.exec(text)
    if (!m) continue
    let rest = m[3].trim()
    if (/\{\s*$/.test(rest) && !/=/.test(rest)) continue          // computed property
    if (/\{[^}]*\}\s*$/.test(rest) && !/=/.test(rest)) continue   // computed property on one line
    let hasDefault = false
    const eq = rest.search(/\s=\s|=(?!=)/)
    if (eq !== -1) { hasDefault = true; rest = rest.slice(0, eq).trim() }
    if (m[1] === 'let' && hasDefault) continue
    if (m[1] === 'var' && !hasDefault && /\?$/.test(rest)) hasDefault = true
    params.push({ label: m[2], name: m[2], type: rest.replace(/\{.*$/, '').trim(), hasDefault })
  }
  return params
}

const INJECT_BY_TYPE: Record<string, string> = {
  Api:       'api',
  Nav:       'nav',
  AuthStore: 'auth',
}

const isClosure = (type: string): boolean => type.includes('->')

/**
 * The call `Name(args)` for a screen, a layout, the Frame or an error screen. `content` is the Swift expression of the
 * wrapped view (layouts and the Frame take it as a parameter named `content`). Throws for a parameter nothing can fill.
 */
function buildCall(owner: string, typeName: string, params: SwiftParam[], opts: { content?: string; reset?: boolean } = {}): string {
  const args: string[] = []
  let trailing = ''
  let sawContent = false
  for (const p of params) {
    const type = p.type.replace(/[?!]$/, '').trim()
    const arg = (value: string) => (p.label === '_' ? value : `${p.label}: ${value}`)
    if (opts.content !== undefined && p.name === 'content') {
      sawContent = true
      if (isClosure(p.type)) {
        if (p.label === '_') trailing = ` { ${opts.content} }`
        else args.push(`${p.label}: { ${opts.content} }`)
      } else {
        args.push(arg(opts.content))
      }
      continue
    }
    if (opts.reset && p.name === 'reset') { args.push(arg('reset')); continue }
    if (INJECT_BY_TYPE[type]) { args.push(arg(INJECT_BY_TYPE[type])); continue }
    if (p.hasDefault) continue
    throw new Error(
      `${owner}: parameter "${p.name}: ${p.type}" cannot be filled. A screen may take Api, Nav and AuthStore` +
      `${opts.reset ? ', and `reset: () -> Void` for an error screen' : ''}${opts.content !== undefined ? ', and `content` for a layout' : ''}; ` +
      'any other parameter needs a default value or must be optional.',
    )
  }
  if (opts.content !== undefined && !sawContent) {
    throw new Error(`${owner}: ${typeName} needs a \`content\` parameter (\`let content: Content\` or \`init(@ViewBuilder content: () -> Content)\`): the wrapped view is passed in as the content.`)
  }
  return `${typeName}(${args.join(', ')})${trailing}`
}

// ─── meta:native, read here (the shared parser only maps the `expo:` map) ────

interface SwiftPlatformMeta {
  bundle_id?: string
  version?: string
  build?: number | string
  deployment_target?: string | number
  icon?: string
  orientation?: 'portrait' | 'landscape' | 'default'
  status_bar_style?: string
  permissions?: string[]
  splash?: unknown
}

interface SwiftNativeMeta {
  label?: string
  description?: string
  ios?: SwiftPlatformMeta
  macos?: SwiftPlatformMeta
}

function readNativeMeta(tatemono: ParsedTatemono): SwiftNativeMeta {
  try {
    const content = fs.readFileSync(tatemono.filePath, 'utf-8')
    const m = content.match(/\/\*\s*@arkzen:meta:native[ \t]*\r?\n([\s\S]*?)\*\//)
    if (!m) return {}
    const data = yaml.load(m[1])
    return data && typeof data === 'object' ? (data as SwiftNativeMeta) : {}
  } catch {
    return {}
  }
}

// ─── Output collection ───────────────────────────────────────────────────────

class Out {
  readonly files = new Map<string, string | Buffer>()
  constructor(readonly root: string) {}
  text(rel: string, content: string): void {
    const key = rel.replace(/\\/g, '/')
    if (this.files.has(key)) throw new Error(`Two blocks write the same file: ${key}`)
    this.files.set(key, content.endsWith('\n') ? content : content + '\n')
  }
  binary(rel: string, content: Buffer): void { this.files.set(rel.replace(/\\/g, '/'), content) }
}

// Config/ (Info.plist and the entitlements, written by XcodeGen) is not owned, so a regeneration never deletes it.
const OWNED_DIRS = ['Sources', 'Tests', 'Resources']
const OWNED_FILES = ['project.yml', '.gitignore', 'README.md']

interface Routing {
  tatemono: ParsedTatemono
  id:       string
}

/** Top-level `struct|class|enum|protocol|typealias <Name>` declared in the author's blocks of one tatemono. */
function declaredTypes(t: ParsedTatemono): Set<string> {
  const swift = t.nativeToolkits?.swift
  const names = new Set<string>()
  if (!swift) return names
  const sources: string[] = []
  for (const p of swift.pages) sources.push(p.raw)
  for (const l of swift.layouts) sources.push(l.raw)
  for (const c of swift.components) { sources.push(c.raw ?? ''); if (c.preamble) sources.push(c.preamble); for (const f of c.files ?? []) sources.push(f.raw) }
  for (const s of [swift.styleGlobal, swift.animation, swift.script, ...swift.styles, ...swift.scripts]) if (s) sources.push(s.raw)
  for (const e of swift.errorHandlers) sources.push(e.raw)
  for (const src of sources) {
    for (const m of src.matchAll(/^(?:(?:public|internal|final|private|fileprivate)\s+)*(?:struct|class|enum|protocol|typealias|actor)\s+([A-Za-z_]\w*)/gm)) names.add(m[1])
  }
  return names
}

// ─── Generation ──────────────────────────────────────────────────────────────

export function generateSwiftProject(opts: SwiftGenerateOptions): SwiftGenerateResult {
  const target = opts.target
  const isMac = target === 'macos'
  const warnings: string[] = []
  const skipped: string[] = []
  const tatemonos = [...opts.tatemonos].sort((a, b) => a.meta.name.localeCompare(b.meta.name))

  const usable: Routing[] = []
  const claimed = new Map<string, string>()
  for (const t of tatemonos) {
    const swift = t.nativeToolkits?.swift
    const pages = (swift?.pages ?? []).filter(p => !p.targets || p.targets.includes(target))
    if (pages.length === 0) { skipped.push(t.meta.name); continue }
    const names = declaredTypes(t)
    const clash = [...names].find(n => claimed.has(n))
    if (clash) {
      warnings.push(`[${t.meta.name}] defines the type ${clash}, which "${claimed.get(clash)}" already defines. Swift has one namespace per module, so this tatemono is skipped. Rename the type, or export one tatemono per project.`)
      skipped.push(t.meta.name)
      continue
    }
    for (const n of names) claimed.set(n, t.meta.name)
    usable.push({ tatemono: t, id: snake(t.meta.name) })
  }
  if (usable.length === 0) {
    throw new Error(`No tatemono has @arkzen:native:page:swift blocks for ${target}. Nothing to generate.`)
  }

  const out = new Out(opts.outDir)
  const single = usable.length === 1
  const metas = usable.map(u => readNativeMeta(u.tatemono))
  const own = (m: SwiftNativeMeta): SwiftPlatformMeta | undefined => (isMac ? (m.macos ?? m.ios) : m.ios)
  const platformMeta: SwiftPlatformMeta = {
    ...(isMac ? (metas.find(m => m.ios)?.ios ?? {}) : {}),
    ...(metas.map(own).find(Boolean) ?? {}),
  }
  const projectLabel = opts.projectName ?? (single ? usable[0].tatemono.meta.name : 'arkzen')
  const module = moduleName(projectLabel)
  const label = metas.find(m => m.label)?.label ?? toPascal(projectLabel).replace(/([a-z])([A-Z])/g, '$1 $2')

  const bundleId = platformMeta.bundle_id ?? `com.pluff.${module.toLowerCase()}`
  if (!/^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(bundleId)) {
    throw new Error(`meta:native ${isMac ? 'macos' : 'ios'}.bundle_id "${bundleId}" is not a valid bundle id (letters, digits and hyphens separated by dots, at least two segments).`)
  }
  const version = platformMeta.version ?? usable[0].tatemono.meta.version ?? '1.0.0'
  const semver = /^\d+\.\d+(\.\d+)?/.test(String(version)) ? String(version).match(/^\d+\.\d+(\.\d+)?/)![0] : '1.0.0'
  const build = String(platformMeta.build ?? 1)
  const deployment = String(platformMeta.deployment_target ?? (isMac ? SWIFT_VERSIONS.macosDeployment : SWIFT_VERSIONS.iosDeployment))
  const backendUrl = opts.apiUrl ?? 'http://localhost:8000'
  const startSlug = opts.startTatemono && usable.some(u => u.tatemono.meta.name === opts.startTatemono)
    ? opts.startTatemono
    : usable[0].tatemono.meta.name

  if (platformMeta.status_bar_style) warnings.push(`meta:native ${isMac ? 'macos' : 'ios'}.status_bar_style is not supported; set the status bar style in your Frame (preferredColorScheme, toolbarColorScheme) instead.`)
  if (platformMeta.splash) warnings.push(`meta:native ${isMac ? 'macos' : 'ios'}.splash is not supported by the generator; the launch screen is the system default (UILaunchScreen).`)

  // ── Fonts, assets ─────────────────────────────────────────────────────────
  const fonts = collectFonts(out, usable, warnings)
  let hasIcon = false
  if (platformMeta.icon) {
    const owner = usable[Math.max(0, metas.findIndex(m => own(m)?.icon === platformMeta.icon))].tatemono
    const iconPath = path.resolve(path.dirname(owner.filePath), platformMeta.icon)
    if (isMac) {
      warnings.push('meta:native macos.icon is not supported (a Mac icon needs ten sizes); add an AppIcon set in Xcode, or use the default icon.')
    } else if (/\.png$/i.test(iconPath) && fs.existsSync(iconPath)) {
      out.text('Resources/Assets.xcassets/Contents.json', JSON.stringify({ info: { author: 'xcode', version: 1 } }, null, 2))
      out.text('Resources/Assets.xcassets/AppIcon.appiconset/Contents.json', JSON.stringify({
        images: [{ filename: 'icon.png', idiom: 'universal', platform: 'ios', size: '1024x1024' }],
        info: { author: 'xcode', version: 1 },
      }, null, 2))
      out.binary('Resources/Assets.xcassets/AppIcon.appiconset/icon.png', fs.readFileSync(iconPath))
      hasIcon = true
    } else {
      warnings.push(`meta:native ios.icon "${platformMeta.icon}" is not an existing 1024x1024 .png file next to the tatemono; the default icon is used.`)
    }
  }

  // ── Runtime sources ───────────────────────────────────────────────────────
  for (const name of ['Json', 'Api', 'Auth', 'Nav', 'Hooks', 'Components', 'Platform']) {
    out.text(`Sources/Arkzen/${name}.swift`, readTemplate(`runtime/${name}.swift.tpl`))
  }
  out.text('Sources/Arkzen/Config.swift', `import Foundation

/// The backend address, in this order: the \`ARKZEN_BACKEND_URL\` environment variable of the run (Xcode scheme or shell),
/// the \`ArkzenBackendUrl\` entry of Info.plist (the \`ARKZEN_BACKEND_URL\` build setting), then the address baked in at generation.
/// Generated; do not edit.
enum ArkzenConfig {
    static let backendUrl: String = {
        if let value = ProcessInfo.processInfo.environment["ARKZEN_BACKEND_URL"], !value.isEmpty { return value }
        if let value = Bundle.main.object(forInfoDictionaryKey: "ArkzenBackendUrl") as? String,
           !value.isEmpty, !value.hasPrefix("$(") { return value }
        return ${swiftString(backendUrl)}
    }()
}
`)

  // ── Frames ────────────────────────────────────────────────────────────────
  const iosFrames = usable.map(u => u.tatemono.frames?.ios).filter(Boolean)
  const macFrames = usable.map(u => u.tatemono.frames?.macos).filter(Boolean)
  if (!isMac && iosFrames.length > 1) warnings.push('More than one tatemono declares a native:frame:ios block. Only the first one is used.')
  if (isMac && macFrames.length > 1) warnings.push('More than one tatemono declares a desktop:frame:macos block. Only the first one is used.')
  if (isMac && iosFrames.length > 0) warnings.push('native:frame:ios is for the ios stack; the macos stack ignores it.')
  if (!isMac && macFrames.length > 0) warnings.push('desktop:frame:macos is for the macos stack; the ios stack ignores it.')

  const appFrame = isMac ? undefined : iosFrames[0]
  let frameSource = readTemplate('runtime/Frame.swift.tpl')
  if (appFrame) {
    frameSource = fileHeader(appFrame.raw)
    if (!findSwiftStruct(appFrame.raw, 'Frame')) throw new Error('native:frame:ios must define a `struct Frame: View` that wraps every screen.')
  }
  const frameParams = findSwiftStruct(frameSource, 'Frame')
  if (!frameParams) throw new Error('The Frame struct was not found.')
  out.text('Sources/Arkzen/Frame.swift', frameSource)

  const scenes: string[] = []
  const commands: string[] = []
  if (isMac && macFrames[0]) {
    const raw = macFrames[0].raw
    for (const m of raw.matchAll(/(?:^|\n)\s*(?:public\s+|internal\s+)?struct\s+(\w+)\s*(?:<[^>]*>)?\s*:\s*([^{]+)\{/g)) {
      const conforms = m[2].split(',').map(s => s.trim().replace(/\s+where.*$/, ''))
      const params = findSwiftStruct(raw, m[1]) ?? []
      const required = params.filter(p => !p.hasDefault)
      if (conforms.includes('Scene') || conforms.includes('Commands')) {
        if (required.length > 0) throw new Error(`desktop:frame:macos: ${m[1]} must have an initializer without required parameters (the app creates it as ${m[1]}()).`)
        if (conforms.includes('Scene')) scenes.push(`${m[1]}()`)
        else commands.push(`${m[1]}()`)
      }
    }
    if (scenes.length + commands.length === 0) {
      throw new Error('desktop:frame:macos must define a `struct <Name>: Scene` or `struct <Name>: Commands` (a menu bar extra, a settings window, menu commands).')
    }
    out.text('Sources/Arkzen/MacFrame.swift', fileHeader(raw))
  }

  // ── Theme, config ─────────────────────────────────────────────────────────
  emitTheme(out, usable, fonts.families, warnings)

  // ── One folder per tatemono ───────────────────────────────────────────────
  const platform = isMac ? 'desktop' : 'mobile'
  if (wantsPageMeta(usable.map(u => u.tatemono))) {
    const dict = (entries: string[]) => entries.length ? `[${entries.join(', ')}]` : '[:]'
    const tatemonos = usable.map(u => `    ${swiftString(u.tatemono.meta.name)}: ${dict((u.tatemono.nativeToolkits?.swift?.pages ?? []).filter(p => !p.targets || p.targets.includes(target)).map(p =>
      `${swiftString(p.name)}: ${dict(Object.entries(screenMeta(u.tatemono, p.name, platform).data).map(([k, v]) => `${swiftString(k)}: ${swiftString(v)}`))}`))},\n`)
    out.text('Sources/Arkzen/PageMeta.swift', `/// Fields of @arkzen:meta:native:page blocks, by tatemono and page. Generated; do not edit.
let arkzenPageMeta: [String: [String: [String: String]]] = [
${tatemonos.join('')}]
`)
  }
  if (usable.some(u => (u.tatemono.nativeToolkits?.swift?.pages ?? []).some(p => screenMeta(u.tatemono, p.name, platform).header))) {
    out.text('Sources/Arkzen/ScreenHeader.swift', `import SwiftUI

/// Top bar for screens with a meta:native:page header.
struct ArkzenScreenHeader<Content: View>: View {
    let title: String
    var subtitle: String? = nil
    var background: Color = .clear
    var foreground: Color = .primary
    var onBack: (() -> Void)? = nil
    @ViewBuilder var content: () -> Content

    var body: some View {
        VStack(spacing: 0) {
            HStack(spacing: 12) {
                if let onBack {
                    Button(action: onBack) { Text("‹ Back") }
                }
                VStack(alignment: .leading) {
                    Text(title).font(.headline)
                    if let subtitle { Text(subtitle).font(.caption) }
                }
                Spacer()
            }
            .foregroundColor(foreground)
            .padding()
            .background(background)
            content().frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }
}
`)
  }

  for (const u of usable) emitTatemono(out, u, target, warnings)

  // ── App, root view ────────────────────────────────────────────────────────
  const tatList = usable.map(u => `arkzenTatemono_${u.id}`).join(', ')
  const frameCall = buildCall('Frame', 'Frame', frameParams, { content: 'ArkzenRouter(nav: nav, tatemonos: [' + tatList + '])' })
  out.text('Sources/Arkzen/Root.swift', `import SwiftUI

/// The whole app: frame, the tatemonos' routes, toasts. Generated; do not edit.
struct ArkzenRoot: View {
    @ObservedObject var nav: Nav

    var body: some View {
        ZStack {
            ${frameCall}
            ArkzenToastHost()
        }
        .background(C.background.ignoresSafeArea())
        .tint(C.primary)
    }
}
`)
  out.text('Sources/Arkzen/ArkzenApp.swift', emitApp(module, label, startSlug, usable, isMac, scenes, commands, warnings))

  // ── Project spec, tests, docs ─────────────────────────────────────────────
  out.text('project.yml', emitProjectYml({
    module, label, target, bundleId, semver, build, deployment, backendUrl, hasIcon,
    fontFiles: fonts.files.length > 0 || hasIcon, meta: platformMeta, warnings,
  }))
  out.text('Tests/ArkzenSmokeTests.swift', render(readTemplate('project/SmokeTests.swift.tpl'), { MODULE: module }))
  out.text('.gitignore', readTemplate('project/gitignore.tpl'))
  out.text('README.md', readme(module, target, backendUrl, usable.map(u => u.tatemono.meta.name)))

  const written = flush(out)
  return { files: written, warnings, tatemonos: usable.map(u => u.tatemono.meta.name), skipped, moduleName: module }
}

// ─── Fonts and theme ─────────────────────────────────────────────────────────

interface FontResult { files: string[]; families: Map<string, string | null> }

function collectFonts(out: Out, usable: Routing[], warnings: string[]): FontResult {
  const families = new Map<string, string | null>()
  const files: string[] = []
  for (const u of usable) {
    const fonts = u.tatemono.nativeConfig?.fonts
    if (!fonts) continue
    for (const [role, fileName] of Object.entries(fonts)) {
      const key = camel(role)
      if (!key || families.has(key)) continue
      const dir = path.join(path.dirname(u.tatemono.filePath), 'assets', 'fonts')
      const candidates = /\.(ttf|otf)$/i.test(fileName) ? [fileName] : [`${fileName}.ttf`, `${fileName}.otf`]
      const found = candidates.find(c => fs.existsSync(path.join(dir, c)))
      if (!found) {
        warnings.push(`native:config fonts.${role}: no file "${fileName}.ttf" or ".otf" in ${path.relative(process.cwd(), dir) || dir}. F.${key} is nil and the system font is used.`)
        families.set(key, null)
        continue
      }
      out.binary(`Resources/Fonts/${found}`, fs.readFileSync(path.join(dir, found)))
      files.push(found)
      // Font.custom needs the font's own name (PostScript or family name); the file name is the usual one.
      families.set(key, path.basename(found, path.extname(found)))
    }
  }
  return { files, families }
}

function emitTheme(out: Out, usable: Routing[], families: Map<string, string | null>, warnings: string[]): void {
  const theme: Record<string, unknown> = {}
  for (const u of usable) {
    const t = u.tatemono.nativeConfig?.theme
    if (!t) continue
    for (const [k, v] of Object.entries(t)) {
      if (k in theme && JSON.stringify(theme[k]) !== JSON.stringify(v)) {
        warnings.push(`native:config theme key "${k}" differs between tatemonos; the first value is used for the shared enum C.`)
        continue
      }
      theme[k] = v
    }
  }
  const defaults: Record<string, string> = { primary: '#6366F1', background: '#FAFAF9', surface: '#FFFFFF', text: '#0F172A', muted: '#94A3B8' }
  const merged: Record<string, unknown> = { ...defaults }
  for (const [k, v] of Object.entries(theme)) {
    // the built-in views read these five as colors
    if (k in defaults && !(typeof v === 'string' && parseHex(v))) {
      warnings.push(`native:config theme.${k} must be a hex color (#RRGGBB); the default ${defaults[k]} is used.`)
      continue
    }
    merged[k] = v
  }
  if (!('bg' in merged)) merged.bg = merged.background

  const lines: string[] = []
  const seen = new Set<string>()
  for (const [rawKey, value] of Object.entries(merged)) {
    const key = camel(rawKey)
    if (!key || seen.has(key)) continue
    seen.add(key)
    if (typeof value === 'string') {
      const hex = parseHex(value)
      lines.push(hex ? `    static let ${key} = ${swiftColor(hex)}` : `    static let ${key}: String = ${swiftString(value)}`)
    } else if (typeof value === 'number') {
      lines.push(`    static let ${key}: ${Number.isInteger(value) ? 'Int' : 'Double'} = ${value}`)
    } else if (typeof value === 'boolean') {
      lines.push(`    static let ${key}: Bool = ${value}`)
    } else {
      warnings.push(`native:config theme key "${rawKey}" is not a color, string, number or boolean and was skipped.`)
    }
  }
  const fontLines = Array.from(families.entries()).map(([key, family]) =>
    `    static let ${key}: String? = ${family ? swiftString(family) : 'nil'}`)

  out.text('Sources/Arkzen/Theme.swift', `import SwiftUI

/// Theme tokens from @arkzen:native:config. Generated; change the tokens in the tatemono.
enum C {
${lines.join('\n')}
}

/// Font names from @arkzen:native:config fonts (nil when the font file was not found). Use \`Font.custom(F.body ?? "", size: 16)\`
/// only when it is not nil. The name must be the font's own name; the files are registered at launch. Generated.
enum F {
${fontLines.length ? fontLines.join('\n') : '    // no fonts declared'}
}
`)
}

// ─── One tatemono ────────────────────────────────────────────────────────────

function parsePageLayoutDecl(raw: string): { guard?: 'auth' | 'guest'; layout?: string } {
  const t = raw.trim()
  const m = t.match(/^\+?(auth|guest)(?::([a-zA-Z0-9_-]+))?$/)
  if (m) return { guard: m[1] as 'auth' | 'guest', layout: m[2] ?? undefined }
  return { layout: t || undefined }
}

/** @arkzen:meta:native:page for one screen, already resolved by the parser. */
interface ScreenMeta { title?: string; header: boolean; subtitle?: string; icon?: string; color?: string; textColor?: string; data: Record<string, string> }
function screenMeta(tatemono: ParsedTatemono, pageName: string, platform: 'mobile' | 'desktop'): ScreenMeta {
  const pages = (tatemono as { pageMeta?: { native?: Record<string, { screens?: Record<string, ScreenMeta> }> } }).pageMeta?.native
  return pages?.[pageName]?.screens?.[platform] ?? { header: false, data: {} }
}

/** True when the app should carry `arkzenPageMeta`: a page has metadata, or screen code asks for it. */
function wantsPageMeta(tatemonos: ParsedTatemono[]): boolean {
  return tatemonos.some(t => (t as { pageMeta?: { native?: object } }).pageMeta?.native !== undefined || JSON.stringify(t).includes('arkzenPageMeta'))
}

function emitTatemono(out: Out, u: Routing, target: SwiftTarget, warnings: string[]): void {
  const t = u.tatemono
  const slug = t.meta.name
  const swift = t.nativeToolkits!.swift!
  const dir = `Sources/Tat/${u.id}`
  const pages = swift.pages.filter(p => !p.targets || p.targets.includes(target))
  const layouts = swift.layouts.filter(l => !l.targets || l.targets.includes(target))
  const used = new Set<string>()
  const put = (file: string, body: string) => {
    if (used.has(file)) throw new Error(`[${slug}] two swift blocks produce the same file ${file}`)
    used.add(file)
    out.text(`${dir}/${file}`, fileHeader(body))
  }
  const fileName = (name: string, suffix: string) => `${toPascal(name)}${suffix}.swift`

  // Layouts
  const layoutSigs = new Map<string, SwiftParam[]>()
  for (const l of layouts) {
    const P = toPascal(l.name)
    const sig = findSwiftStruct(l.raw, `${P}Layout`)
    if (!sig) throw new Error(`[${slug}] layout "${l.name}" must define a struct ${P}Layout (\`struct ${P}Layout<Content: View>: View\`)`)
    if (!sig.some(p => p.name === 'content')) throw new Error(`[${slug}] ${P}Layout needs a \`content\` parameter (\`let content: Content\` or \`init(@ViewBuilder content: () -> Content)\`)`)
    layoutSigs.set(l.name, sig)
    put(fileName(l.name, 'Layout'), l.raw)
  }

  // Components
  for (const c of swift.components) {
    const base = toPascal(c.name ?? 'components')
    if (c.files && c.files.length > 0) {
      if (c.preamble && c.preamble.trim()) put(`${base}Shared.swift`, c.preamble)
      for (const f of c.files) {
        const fname = f.name.replace(/[\\/]/g, '_')
        put(/\.swift$/i.test(fname) ? fname : `${toPascal(fname)}.swift`, f.raw)
      }
    } else {
      put(`${base}Components.swift`, c.raw)
    }
  }

  // Styles, animation, scripts
  if (swift.styleGlobal) put('Style.swift', swift.styleGlobal.raw)
  for (const s of swift.styles) put(`Style${toPascal(s.name ?? 'extra')}.swift`, s.raw)
  if (swift.animation) put('Animation.swift', swift.animation.raw)
  if (swift.script) put('Script.swift', swift.script.raw)
  for (const s of swift.scripts) put(`Script${toPascal(s.name ?? 'extra')}.swift`, s.raw)

  // Error screens
  let notFoundSig: SwiftParam[] | null = null
  let errorSig: SwiftParam[] | null = null
  for (const e of swift.errorHandlers) {
    if (e.type === '404') {
      notFoundSig = findSwiftStruct(e.raw, 'NotFoundScreen')
      if (!notFoundSig) throw new Error(`[${slug}] the 404 block must define a struct NotFoundScreen`)
      put('NotFound.swift', e.raw)
    } else {
      errorSig = findSwiftStruct(e.raw, 'ErrorScreen')
      if (!errorSig) throw new Error(`[${slug}] the 500 block must define a struct ErrorScreen`)
      put('ErrorScreen.swift', e.raw)
    }
  }

  // Pages and routes
  const guardOf = (p: ArkzenFrameworkPage) => parsePageLayoutDecl(p.layout).guard
  const firstGuest = pages.find(p => guardOf(p) === 'guest')
  const firstAuth = pages.find(p => guardOf(p) === 'auth')
  const loginPath = `/${slug}/${(firstGuest ?? { name: 'login' }).name}`
  const homePath = `/${slug}/${(firstAuth ?? { name: 'dashboard' }).name}`

  const chainOf = (name: string): string[] => {
    const chain: string[] = []
    const seen = new Set<string>()
    let cur: string | undefined = name
    while (cur) {
      if (seen.has(cur)) throw new Error(`[${slug}] layout chain cycle at "${cur}"`)
      seen.add(cur)
      chain.unshift(cur)
      cur = layouts.find(l => l.name === cur)?.parent
    }
    return chain
  }

  const routeCode: string[] = []
  for (const p of pages) {
    const P = toPascal(p.name)
    const sig = findSwiftStruct(p.raw, `${P}Screen`)
    if (!sig) throw new Error(`[${slug}] page "${p.name}" must define a struct ${P}Screen (\`struct ${P}Screen: View\`)`)
    put(fileName(p.name, 'Screen'), p.raw)
    if (sig.privateMemberwise) warnings.push(`[${slug}] ${P}Screen has a private stored property and no init. Swift makes the memberwise initializer private then, and Routes.swift cannot call it. Add an explicit init(...).`)
    const decl = parsePageLayoutDecl(p.layout)

    let inner = buildCall(`[${slug}] ${P}Screen`, `${P}Screen`, sig)
    const layoutName = decl.layout && decl.layout !== 'default' ? decl.layout : undefined
    const defaultLayout = layouts.find(l => l.name === 'default')
    const wanted = layoutName ?? (defaultLayout ? 'default' : undefined)
    if (wanted) {
      if (!layouts.some(l => l.name === wanted)) {
        warnings.push(`[${slug}] page "${p.name}" asks for layout "${wanted}" but no swift layout block has that name; the page is drawn without a layout.`)
      } else {
        for (const name of [...chainOf(wanted)].reverse()) {
          const L = toPascal(name)
          inner = buildCall(`[${slug}] ${L}Layout`, `${L}Layout`, layoutSigs.get(name) ?? [], { content: inner })
        }
      }
    }
    const screen = screenMeta(t, p.name, target === 'macos' ? 'desktop' : 'mobile')
    if (screen.title !== undefined) {
      if (screen.header) {
        const rgb = (hex: string) => {
          const [r, g, b] = [1, 3, 5].map(i => `${parseInt(hex.slice(i, i + 2), 16)}.0 / 255`)
          return `Color(red: ${r}, green: ${g}, blue: ${b})`
        }
        const args = [
          `title: ${swiftString(screen.icon ? `${screen.icon} ${screen.title}` : screen.title)}`,
          ...(screen.subtitle !== undefined ? [`subtitle: ${swiftString(screen.subtitle)}`] : []),
          ...(screen.color ? [`background: ${rgb(screen.color)}`, `foreground: ${rgb(screen.textColor!)}`] : []),
          'onBack: nav.canGoBack ? { _ = nav.back() } : nil',
        ]
        inner = `ArkzenScreenHeader(${args.join(', ')}) { ${inner} }`
      }
      // navigationTitle names the macOS window, and shows inside a NavigationStack if the Frame has one
      inner = `${inner}.navigationTitle(${swiftString(screen.title)})`
    }
    if (decl.guard === 'auth') inner = `ArkzenAuthGuard(auth: auth, nav: nav, loginPath: ${swiftString(loginPath)}) { ${inner} }`
    if (decl.guard === 'guest') inner = `ArkzenGuestGuard(auth: auth, nav: nav, homePath: ${swiftString(homePath)}, guestOnly: ${t.meta.auth ? 'true' : 'false'}) { ${inner} }`

    routeCode.push(`        ArkzenRoute(${swiftString(`/${slug}/${p.name}`)}) { nav in
            let api = Arkzen.api(${swiftString(slug)}); _ = api
            let auth = Arkzen.auth(${swiftString(slug)}); _ = auth
            return AnyView(${inner})
        },`)
  }

  const hasIndex = pages.some(p => p.name === 'index')
  let redirectTarget: string
  if (!hasIndex) {
    const target0 = t.meta.auth ? (firstGuest ?? firstAuth ?? pages[0]) : (firstAuth ?? firstGuest ?? pages[0])
    redirectTarget = `/${slug}/${target0.name}`
  } else {
    redirectTarget = `/${slug}/index`
  }

  const nf = notFoundSig
    ? `{ nav in
            let api = Arkzen.api(${swiftString(slug)}); _ = api
            let auth = Arkzen.auth(${swiftString(slug)}); _ = auth
            return AnyView(${buildCall(`[${slug}] NotFoundScreen`, 'NotFoundScreen', notFoundSig)})
        }`
    : 'nil'
  const er = errorSig
    ? `{ nav, reset in
            let api = Arkzen.api(${swiftString(slug)}); _ = api
            let auth = Arkzen.auth(${swiftString(slug)}); _ = auth
            return AnyView(${buildCall(`[${slug}] ErrorScreen`, 'ErrorScreen', errorSig, { reset: true })})
        }`
    : 'nil'

  out.text(`${dir}/Routes.swift`, `import SwiftUI

/// Routes of the tatemono "${slug}". Generated; change the pages in the tatemono.
@MainActor
let arkzenTatemono_${u.id} = ArkzenTatemono(
    slug: ${swiftString(slug)},
    routes: [
${routeCode.join('\n')}
    ],
    redirects: [${swiftString(`/${slug}`)}: ${swiftString(redirectTarget)}],
    notFound: ${nf},
    error: ${er}
)
`)
}

// ─── App ─────────────────────────────────────────────────────────────────────

function emitApp(module: string, label: string, startSlug: string, usable: Routing[], isMac: boolean, scenes: string[], commands: string[], warnings: string[]): string {
  let windowModifiers = ''
  let contentModifiers = ''
  if (isMac) {
    const win = usable.map(u => u.tatemono.desktopConfig?.window).find(Boolean) ?? {}
    if (win.fullscreenable !== undefined) warnings.push('desktop:config window.fullscreenable is not supported by the macos stack and was ignored.')
    const width = win.width ?? 1100
    const height = win.height ?? 760
    if (win.resizable === false) {
      contentModifiers = `\n            .frame(width: ${width}, height: ${height})`
      windowModifiers = '\n        .windowResizability(.contentSize)'
    } else {
      const min: string[] = []
      if (win.min_width) min.push(`minWidth: ${win.min_width}`)
      if (win.min_height) min.push(`minHeight: ${win.min_height}`)
      if (min.length) contentModifiers = `\n            .frame(${min.join(', ')})`
      windowModifiers = `\n        .defaultSize(width: ${width}, height: ${height})`
    }
    if (commands.length) windowModifiers += `\n        .commands {\n${commands.map(c => `            ${c}`).join('\n')}\n        }`
    const title = win.title ?? label
    return `import SwiftUI

/// Entry point. Window settings come from @arkzen:desktop:config. Generated; do not edit.
@main
struct ${module}App: App {
    @StateObject private var nav = Nav(${swiftString('/' + startSlug)})

    init() {
        ArkzenPlatform.registerFonts()
    }

    var body: some Scene {
        WindowGroup(${swiftString(title)}) {
            ArkzenRoot(nav: nav)${contentModifiers}
        }${windowModifiers}${scenes.length ? '\n' + scenes.map(s => `        ${s}`).join('\n') : ''}
    }
}
`
  }
  return `import SwiftUI

/// Entry point. Generated; do not edit.
@main
struct ${module}App: App {
    @StateObject private var nav = Nav(${swiftString('/' + startSlug)})

    init() {
        ArkzenPlatform.registerFonts()
    }

    var body: some Scene {
        WindowGroup {
            ArkzenRoot(nav: nav)
        }
    }
}
`
}

// ─── project.yml (XcodeGen) ──────────────────────────────────────────────────

interface ProjectSpecInput {
  module: string; label: string; target: SwiftTarget; bundleId: string; semver: string; build: string
  deployment: string; backendUrl: string; hasIcon: boolean; fontFiles: boolean
  meta: SwiftPlatformMeta; warnings: string[]
}

function emitProjectYml(i: ProjectSpecInput): string {
  const isMac = i.target === 'macos'
  const platform = isMac ? 'macOS' : 'iOS'
  const info: Record<string, unknown> = {
    CFBundleDisplayName: i.label,
    ArkzenBackendUrl: '$(ARKZEN_BACKEND_URL)',
    // http://localhost and LAN addresses of a development backend (App Transport Security)
    NSAppTransportSecurity: { NSAllowsArbitraryLoads: true },
  }
  if (!isMac) {
    info.UILaunchScreen = {}
    const portrait = ['UIInterfaceOrientationPortrait']
    const landscape = ['UIInterfaceOrientationLandscapeLeft', 'UIInterfaceOrientationLandscapeRight']
    const all = [...portrait, ...landscape, 'UIInterfaceOrientationPortraitUpsideDown']
    const o = i.meta.orientation
    info.UISupportedInterfaceOrientations = o === 'portrait' ? portrait : o === 'landscape' ? landscape : all.slice(0, 3)
    info['UISupportedInterfaceOrientations~ipad'] = o === 'portrait' ? portrait : o === 'landscape' ? landscape : all
  }
  for (const p of i.meta.permissions ?? []) {
    if (/^NS\w+UsageDescription$/.test(p)) info[p] = `${i.label} needs this permission.`
    else i.warnings.push(`meta:native permissions entry "${p}" is not an Info.plist usage description key (for example NSCameraUsageDescription) and was ignored.`)
  }

  const settings: Record<string, unknown> = {
    PRODUCT_BUNDLE_IDENTIFIER: i.bundleId,
    ARKZEN_BACKEND_URL: i.backendUrl,
    CODE_SIGN_STYLE: 'Automatic',
  }
  if (!isMac) settings.TARGETED_DEVICE_FAMILY = '1,2'
  if (i.hasIcon) settings.ASSETCATALOG_COMPILER_APPICON_NAME = 'AppIcon'

  const sources: unknown[] = [{ path: 'Sources' }]
  if (i.fontFiles) sources.push({ path: 'Resources' })

  const appTarget: Record<string, unknown> = {
    type: 'application',
    platform,
    deploymentTarget: i.deployment,
    sources,
    info: { path: 'Config/Info.plist', properties: info },
    settings: { base: settings },
  }
  if (isMac) {
    appTarget.entitlements = {
      path: 'Config/App.entitlements',
      properties: { 'com.apple.security.app-sandbox': true, 'com.apple.security.network.client': true },
    }
  }

  const testName = `${i.module}Tests`
  const spec = {
    name: i.module,
    options: { bundleIdPrefix: 'com.pluff', createIntermediateGroups: true, minimumXcodeGenVersion: SWIFT_VERSIONS.xcodegenMinimum },
    settings: { base: { SWIFT_VERSION: SWIFT_VERSIONS.swiftLanguage, MARKETING_VERSION: i.semver, CURRENT_PROJECT_VERSION: i.build } },
    targets: {
      [i.module]: appTarget,
      [testName]: {
        type: 'bundle.unit-test',
        platform,
        deploymentTarget: i.deployment,
        sources: [{ path: 'Tests' }],
        dependencies: [{ target: i.module }],
        settings: { base: { PRODUCT_BUNDLE_IDENTIFIER: `${i.bundleId}.tests`, GENERATE_INFOPLIST_FILE: 'YES' } },
      },
    },
    schemes: {
      [i.module]: {
        build: { targets: { [i.module]: 'all' } },
        run: { config: 'Debug' },
        test: { config: 'Debug', targets: [testName] },
      },
    },
  }
  return `# Generated by Arkzen (${i.target}). Run \`xcodegen generate\` to create ${i.module}.xcodeproj.\n` + yaml.dump(spec, { lineWidth: 120, noRefs: true })
}

// ─── README ──────────────────────────────────────────────────────────────────

function readme(module: string, target: SwiftTarget, url: string, tatemonos: string[]): string {
  const isMac = target === 'macos'
  const dest = isMac ? "'platform=macOS'" : "'generic/platform=iOS Simulator'"
  return `# ${module}

Generated by Arkzen (${target}). Do not edit the generated files; change the tatemono and generate again.

Tatemonos: ${tatemonos.join(', ')}

## First run

Needs a Mac with Xcode and XcodeGen (\`brew install xcodegen\`). The Xcode project is not part of the generated files:

\`\`\`
xcodegen generate
open ${module}.xcodeproj
\`\`\`

Run \`xcodegen generate\` again whenever files were added or removed. The Arkzen watcher does this for you when XcodeGen is installed.

## Build and run

From the command line (no code signing needed for the ${isMac ? 'Mac' : 'simulator'}):

\`\`\`
xcodebuild -project ${module}.xcodeproj -scheme ${module} -destination ${dest} CODE_SIGNING_ALLOWED=NO build
xcodebuild -project ${module}.xcodeproj -scheme ${module} -destination ${dest} CODE_SIGNING_ALLOWED=NO test
\`\`\`

Or press Run in Xcode${isMac ? '' : ' with a simulator or a device selected (set your team under Signing & Capabilities for a device)'}.

## Backend address

The default is \`${url}\`${isMac ? '' : ' (the iOS simulator shares your computer\'s network, so localhost works; a phone needs your computer\'s LAN address)'}. Change it for one build:

\`\`\`
xcodebuild ... ARKZEN_BACKEND_URL=http://192.168.1.10:8000 build
\`\`\`

or with the \`ARKZEN_BACKEND_URL\` environment variable in the Xcode scheme. App Transport Security allows plain http for development; remove NSAllowsArbitraryLoads in project.yml before you ship.
${isMac ? '\nThe app runs in the App Sandbox with the outgoing network entitlement (com.apple.security.network.client).\n' : ''}
This project was generated without an Xcode build to check it. If something does not compile, fix the tatemono or the runtime in engine/shared/arkzen/native-swift and generate again.
`
}

// ─── Writing ─────────────────────────────────────────────────────────────────

function flush(out: Out): string[] {
  const written: string[] = []
  for (const [rel, content] of out.files) {
    const abs = path.join(out.root, rel)
    fs.mkdirSync(path.dirname(abs), { recursive: true })
    const same = fs.existsSync(abs) && (typeof content === 'string'
      ? fs.readFileSync(abs, 'utf-8') === content
      : fs.readFileSync(abs).equals(content))
    if (!same) fs.writeFileSync(abs, content)
    written.push(rel)
  }
  // prune what a previous run wrote and this one did not
  const keep = new Set(written)
  const prune = (relDir: string) => {
    const absDir = path.join(out.root, relDir)
    if (!fs.existsSync(absDir)) return
    for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
      const rel = `${relDir}/${entry.name}`
      if (entry.isDirectory()) {
        prune(rel)
        if (fs.readdirSync(path.join(out.root, rel)).length === 0) fs.rmdirSync(path.join(out.root, rel))
      } else if (!keep.has(rel)) {
        fs.unlinkSync(path.join(out.root, rel))
      }
    }
  }
  for (const d of OWNED_DIRS) prune(d)
  for (const f of OWNED_FILES) if (!keep.has(f) && fs.existsSync(path.join(out.root, f))) fs.unlinkSync(path.join(out.root, f))
  return written
}

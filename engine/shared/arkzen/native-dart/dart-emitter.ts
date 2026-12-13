// ============================================================
// ARKZEN NATIVE-DART EMITTER v1.0 (Phase 11)
//
// Turns @arkzen:native:*:dart blocks into a Flutter project (one stack,
// `flutter`, which serves the `app` and the `desktop` category: the same
// project runs on Android, iOS, Windows, macOS and Linux).
//
// The Dart the author writes is copied into the project as written. The
// emitter only adds what the DSL promises around it:
//   - the runtime (lib/arkzen/*.dart): Api, AuthStore, Nav, router, query and
//     mutation classes, toasts, built-in widgets, guards
//   - the theme class `C` and the font class `F` from @arkzen:native:config
//   - one folder per tatemono (lib/tat/<name>/) with a generated routes.dart
//     that applies guards and layouts and builds each `<Name>Screen`
//   - pubspec.yaml, lib/main.dart (window from desktop:config), the optional
//     Frame and desktop setup, and tool/setup_platforms.dart, which runs
//     `flutter create` for the platform folders and patches them (network
//     access, label, permissions)
//
// The same code serves the engine (every tatemono in tatemonos/ into
// generated/) and the exporter (one tatemono into the exported project).
//
// UNVERIFIED: the generated project was not analyzed or built with Flutter
// (see versions.ts). Synced into engine/frontend/flutter as
// arkzen/core/native-dart/ by that stack's sync.ts.
// ============================================================

import * as fs   from 'fs'
import * as path from 'path'
import * as yaml from 'js-yaml'
import type { ParsedTatemono, ArkzenFrameworkPage } from '../../types'
import { DART_VERSIONS } from './versions'

export interface DartGenerateOptions {
  tatemonos: ParsedTatemono[]
  /** The Flutter project root. Files this emitter owns are rewritten; platform folders are left alone. */
  outDir:    string
  /** Backend address baked in as the default of ARKZEN_BACKEND_URL. */
  apiUrl?:   string
  /** Project folder / Dart package name. Default: the tatemono name, or `arkzen` for several. */
  projectName?: string
  /** The tatemono whose root opens first. Default: the first one by name. */
  startTatemono?: string
}

export interface DartGenerateResult {
  files:     string[]
  warnings:  string[]
  tatemonos: string[]
  skipped:   string[]
  /** The Dart package name (also the `--project-name` for flutter create). */
  packageName: string
}

// ─── Paths ───────────────────────────────────────────────────────────────────

function nativeDartHome(): string {
  if (process.env.ARKZEN_DART_HOME) return path.resolve(process.env.ARKZEN_DART_HOME)
  const synced = path.join(process.cwd(), 'arkzen', 'core', 'native-dart')
  if (fs.existsSync(path.join(synced, 'templates'))) return synced
  return typeof __dirname !== 'undefined' ? __dirname : path.join(process.cwd(), 'arkzen', 'core', 'native-dart')
}

function readTemplate(rel: string): string {
  return fs.readFileSync(path.join(nativeDartHome(), 'templates', rel), 'utf-8')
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

/** snake_case for file names and package segments. Never starts with a digit. */
export function snake(name: string): string {
  const base = name
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
  return /^[0-9]/.test(base) || base === '' ? `t_${base}` : base
}

const DART_RESERVED = new Set([
  'abstract', 'as', 'assert', 'async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue', 'covariant',
  'default', 'deferred', 'do', 'dynamic', 'else', 'enum', 'export', 'extends', 'extension', 'external', 'factory',
  'false', 'final', 'finally', 'for', 'function', 'get', 'hide', 'if', 'implements', 'import', 'in', 'interface', 'is',
  'late', 'library', 'mixin', 'new', 'null', 'of', 'on', 'operator', 'part', 'required', 'rethrow', 'return', 'set',
  'show', 'static', 'super', 'switch', 'sync', 'this', 'throw', 'true', 'try', 'typedef', 'var', 'void', 'while',
  'with', 'yield', 'flutter', 'test',
])

/** A valid Dart package name: lowercase letters, digits, underscores, no reserved word. */
export function packageName(name: string): string {
  const base = snake(name)
  return DART_RESERVED.has(base) ? `${base}_app` : base
}

function camel(key: string): string {
  const parts = key.split(/[^A-Za-z0-9]+/).filter(Boolean)
  if (parts.length === 0) return ''
  const joined = parts[0].charAt(0).toLowerCase() + parts[0].slice(1) + parts.slice(1).map(p => p.charAt(0).toUpperCase() + p.slice(1)).join('')
  const safe = /^[0-9]/.test(joined) ? `v${joined}` : joined
  return DART_RESERVED.has(safe) ? `${safe}_` : safe
}

export function dartString(value: string): string {
  return "'" + value.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\$/g, '\\$').replace(/\r?\n/g, '\\n') + "'"
}

// ─── Colors ──────────────────────────────────────────────────────────────────

/** `#RGB`, `#RRGGBB` and `#RRGGBBAA` (CSS order) to a Flutter `Color(0xAARRGGBB)` value. */
function parseHex(value: string): { argb: string; rgb: [number, number, number] } | null {
  const m = value.trim().match(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/)
  if (!m) return null
  let h = m[1].toUpperCase()
  if (h.length === 3) h = h.split('').map(c => c + c).join('')
  const rgbHex = h.slice(0, 6)
  const alpha = h.length === 8 ? h.slice(6, 8) : 'FF'
  const n = parseInt(rgbHex, 16)
  return { argb: alpha + rgbHex, rgb: [(n >> 16) & 255, (n >> 8) & 255, n & 255] }
}

function onColor(rgb: [number, number, number]): string {
  const lin = (c: number) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4) }
  const lum = 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2])
  return lum > 0.4 ? 'Color(0xFF111111)' : 'Color(0xFFFFFFFF)'
}

// ─── Reading the author's Dart ───────────────────────────────────────────────

const STD_IMPORTS = [
  "'dart:async'",
  "'dart:convert'",
  "'package:flutter/material.dart'",
]

/** Generated files import the shared barrels whether or not a given file uses them. */
const IGNORE_LINT = '// ignore_for_file: unused_import, deprecated_member_use'

/** Leading `import` lines of a body are hoisted above the declarations; the rest is returned untouched. */
export function splitImports(body: string): { imports: string[]; rest: string } {
  const lines = body.replace(/\r\n/g, '\n').split('\n')
  const imports: string[] = []
  let i = 0
  for (; i < lines.length; i++) {
    const line = lines[i].trim()
    if (line === '' || line.startsWith('//')) continue
    const m = line.match(/^import\s+((['"])[^'"]+\2[^;]*);$/)
    if (!m) break
    imports.push(m[1].replace(/^"([^"]+)"/, "'$1'"))
  }
  return { imports, rest: lines.slice(i).join('\n').trim() }
}

function fileHeader(body: string, extraImports: string[] = []): string {
  const { imports, rest } = splitImports(body)
  const all = Array.from(new Set([...STD_IMPORTS, ...extraImports, ...imports]))
  return `${IGNORE_LINT}\n${all.map(i => `import ${i};`).join('\n')}\n\n${rest}\n`
}

export interface DartParam { name: string; type: string; named: boolean; required: boolean; hasDefault: boolean }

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
  for (const ch of text) {
    if (ch === '(' || ch === '<' || ch === '{' || ch === '[') nest++
    else if (ch === ')' || ch === '>' || ch === '}' || ch === ']') nest--
    if (ch === ',' && nest === 0) { parts.push(cur); cur = '' } else cur += ch
  }
  if (cur.trim()) parts.push(cur)
  return parts.map(p => p.trim()).filter(Boolean)
}

/**
 * Reads `class <Name> ... { const <Name>({...}) }` and returns the constructor parameters, or null when the class
 * is not there. A class without a constructor has no parameters. `this.x` parameters take the type of the
 * `final <Type> x;` field. `super.key` is skipped.
 */
export function findDartClass(source: string, name: string): DartParam[] | null {
  const head = new RegExp(`(?:^|[\\s;}])(?:abstract\\s+)?class\\s+${name}\\b`).exec(source)
  if (!head) return null
  const open = source.indexOf('{', head.index + head[0].length)
  if (open === -1) return null
  const close = matchClose(source, open, '{', '}')
  const body = source.slice(open + 1, close === -1 ? source.length : close)

  const ctor = new RegExp(`(?<![\\w$.])(?:const\\s+)?${name}\\s*\\(`).exec(body)
  if (!ctor) return []
  const parenOpen = ctor.index + ctor[0].length - 1
  const parenClose = matchClose(body, parenOpen, '(', ')')
  const inner = body.slice(parenOpen + 1, parenClose === -1 ? body.length : parenClose)

  // the named section starts at the first `{` that is not inside <>, [] or ()
  let nest = 0
  let braceAt = -1
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i]
    if (ch === '(' || ch === '<' || ch === '[') nest++
    else if (ch === ')' || ch === '>' || ch === ']') nest--
    else if (ch === '{' && nest === 0) { braceAt = i; break }
  }
  const positional = braceAt === -1 ? inner : inner.slice(0, braceAt)
  const namedEnd = braceAt === -1 ? -1 : matchClose(inner, braceAt, '{', '}')
  const named = braceAt === -1 ? '' : inner.slice(braceAt + 1, namedEnd === -1 ? inner.length : namedEnd)

  const fieldType = (field: string): string => {
    const m = new RegExp(`(?:final|var)\\s+([^;=(){}]+?)\\s+${field}\\s*(?:;|=)`).exec(body)
    return m ? m[1].replace(/^late\s+/, '').trim() : 'dynamic'
  }

  const parse = (raw: string, isNamed: boolean): DartParam | null => {
    let text = raw.replace(/@\w+(\([^)]*\))?\s*/g, '').trim()
    const required = /^required\s+/.test(text)
    text = text.replace(/^required\s+/, '').replace(/^covariant\s+/, '').trim()
    const eq = text.indexOf('=')
    const hasDefault = eq !== -1
    const headText = (hasDefault ? text.slice(0, eq) : text).trim()
    const rawBrackets = headText.replace(/^\[|\]$/g, '').trim()
    let m = rawBrackets.match(/^this\.(\w+)$/)
    if (m) return { name: m[1], type: fieldType(m[1]), named: isNamed, required, hasDefault }
    m = rawBrackets.match(/^super\.(\w+)$/)
    if (m) return null
    const nameMatch = rawBrackets.match(/(\w+)$/)
    if (!nameMatch) return null
    const type = rawBrackets.slice(0, rawBrackets.length - nameMatch[1].length).trim() || 'dynamic'
    return { name: nameMatch[1], type, named: isNamed, required, hasDefault }
  }

  const params: DartParam[] = []
  for (const p of splitTopLevel(positional)) { const r = parse(p, false); if (r) params.push(r) }
  for (const p of splitTopLevel(named)) { const r = parse(p, true); if (r) params.push(r) }
  return params
}

const INJECT_BY_TYPE: Record<string, string> = {
  Api:       'api',
  Nav:       'nav',
  AuthStore: 'auth',
}

/** `name: value` arguments for a screen, a layout or an error screen. Throws for a parameter nothing can fill. */
function injectArgs(owner: string, params: DartParam[], opts: { child?: string; reset?: boolean } = {}): string[] {
  const args: string[] = []
  for (const p of params) {
    const type = p.type.replace(/\?$/, '').trim()
    if (opts.child !== undefined && p.name === 'child') { args.push(`child: ${opts.child}`); continue }
    if (opts.reset && p.name === 'reset') { args.push('reset: reset'); continue }
    if (!p.named) {
      throw new Error(`${owner}: constructor parameter "${p.name}" is positional. Use named parameters (\`const X({super.key, required this.api})\`).`)
    }
    if (INJECT_BY_TYPE[type]) { args.push(`${p.name}: ${INJECT_BY_TYPE[type]}`); continue }
    if (p.hasDefault || p.type.trim().endsWith('?') || !p.required) continue
    throw new Error(
      `${owner}: parameter "${p.type} ${p.name}" cannot be filled. A screen may take Api, Nav and AuthStore` +
      `${opts.reset ? ', and `VoidCallback reset` for an error screen' : ''}${opts.child !== undefined ? ', and `Widget child` for a layout' : ''}; ` +
      'any other parameter needs a default value or must be nullable.',
    )
  }
  return args
}

// ─── meta:native, read here (the shared parser only maps the `expo:` map) ────

interface DartNativeMeta {
  label?: string
  description?: string
  flutter?: {
    application_id?: string
    version?: string
    version_code?: number
    min_sdk?: number
    icon?: string
    orientation?: 'portrait' | 'landscape' | 'default'
    status_bar_style?: string
    permissions?: string[]
    splash?: unknown
  }
}

function readNativeMeta(tatemono: ParsedTatemono): DartNativeMeta {
  try {
    const content = fs.readFileSync(tatemono.filePath, 'utf-8')
    const m = content.match(/\/\*\s*@arkzen:meta:native[ \t]*\r?\n([\s\S]*?)\*\//)
    if (!m) return {}
    const data = yaml.load(m[1])
    return data && typeof data === 'object' ? (data as DartNativeMeta) : {}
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
    const body = content.endsWith('\n') ? content : content + '\n'
    const lint = key.startsWith('lib/') && key.endsWith('.dart') && !body.startsWith('// ignore_for_file:')
    this.files.set(key, lint ? `${IGNORE_LINT}\n${body}` : body)
  }
  binary(rel: string, content: Buffer): void { this.files.set(rel.replace(/\\/g, '/'), content) }
}

const OWNED_DIRS = ['lib', 'test', 'tool', 'assets/fonts']
const OWNED_FILES = ['pubspec.yaml', 'analysis_options.yaml', '.gitignore', 'README.md', 'assets/icon.png']

interface Routing {
  tatemono: ParsedTatemono
  id:       string
}

// ─── Generation ──────────────────────────────────────────────────────────────

export function generateFlutterProject(opts: DartGenerateOptions): DartGenerateResult {
  const warnings: string[] = []
  const skipped: string[] = []
  const tatemonos = [...opts.tatemonos].sort((a, b) => a.meta.name.localeCompare(b.meta.name))

  const usable: Routing[] = []
  for (const t of tatemonos) {
    const dart = t.nativeToolkits?.dart
    const pages = (dart?.pages ?? []).filter(p => !p.targets || p.targets.includes('flutter'))
    if (pages.length === 0) { skipped.push(t.meta.name); continue }
    usable.push({ tatemono: t, id: snake(t.meta.name) })
  }
  if (usable.length === 0) {
    throw new Error('No tatemono has @arkzen:native:page:dart blocks for flutter. Nothing to generate.')
  }

  const out = new Out(opts.outDir)
  const single = usable.length === 1
  const metas = usable.map(u => readNativeMeta(u.tatemono))
  const flutterMeta = metas.find(m => m.flutter)?.flutter ?? {}
  const projectLabel = opts.projectName ?? (single ? usable[0].tatemono.meta.name : 'arkzen')
  const label = metas.find(m => m.label)?.label ?? toPascal(projectLabel).replace(/([a-z])([A-Z])/g, '$1 $2')
  const description = metas.find(m => m.description)?.description ?? `${label} (generated by Arkzen)`

  const applicationId = flutterMeta.application_id
  if (applicationId !== undefined && !/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(applicationId)) {
    throw new Error(`meta:native flutter.application_id "${applicationId}" is not a valid application id (lowercase segments separated by dots, at least two).`)
  }
  // flutter create builds the Android application id as <org>.<project name>
  const org = applicationId ? applicationId.split('.').slice(0, -1).join('.') : 'com.pluff'
  const pkg = packageName(applicationId ? applicationId.split('.').slice(-1)[0] : projectLabel)

  const version = flutterMeta.version ?? usable[0].tatemono.meta.version ?? '1.0.0'
  const semver = /^\d+\.\d+\.\d+/.test(version) ? version.match(/^\d+\.\d+\.\d+/)![0] : '1.0.0'
  const build = flutterMeta.version_code ?? 1
  const backendUrl = opts.apiUrl ?? 'http://localhost:8000'
  const startSlug = opts.startTatemono && usable.some(u => u.tatemono.meta.name === opts.startTatemono)
    ? opts.startTatemono
    : usable[0].tatemono.meta.name

  if (flutterMeta.status_bar_style) warnings.push('meta:native flutter.status_bar_style is not supported; set the status bar in your Frame (AnnotatedRegion) instead.')
  if (flutterMeta.splash) warnings.push('meta:native flutter.splash is not supported by the generator; configure flutter_native_splash in the project if you need one.')

  // ── pubspec, analysis options, gitignore ──────────────────────────────────
  const fonts = collectFonts(out, usable, warnings)
  out.text('pubspec.yaml', render(readTemplate('project/pubspec.yaml.tpl'), {
    PKG: pkg,
    DESCRIPTION: description.replace(/"/g, "'").replace(/\r?\n/g, ' '),
    VERSION: semver,
    BUILD: build,
    DART_SDK: DART_VERSIONS.dartSdk,
    HTTP: DART_VERSIONS.http,
    SHARED_PREFERENCES: DART_VERSIONS.sharedPreferences,
    WINDOW_MANAGER: DART_VERSIONS.windowManager,
    FLUTTER_LINTS: DART_VERSIONS.flutterLints,
    FONTS: fonts.pubspec,
  }).replace(/\n+$/, ''))
  out.text('analysis_options.yaml', readTemplate('project/analysis_options.yaml.tpl'))
  out.text('.gitignore', readTemplate('project/gitignore.tpl'))
  out.text('test/arkzen_smoke_test.dart', render(readTemplate('project/smoke_test.dart.tpl'), { PKG: pkg }))

  // ── Runtime sources ───────────────────────────────────────────────────────
  const pageMeta = wantsPageMeta(usable.map(u => u.tatemono))
  for (const name of ['api', 'auth', 'nav', 'hooks', 'components', 'platform', 'arkzen']) {
    const extra = name === 'arkzen' && pageMeta ? `export 'page_meta.dart';\n` : ''
    out.text(`lib/arkzen/${name}.dart`, readTemplate(`runtime/${name}.dart.tpl`) + extra)
  }
  if (pageMeta) {
    const map = (entries: string[]) => `{${entries.join(', ')}}`
    const tatemonos = usable.map(u => `  ${dartString(u.tatemono.meta.name)}: ${map((u.tatemono.nativeToolkits?.dart?.pages ?? []).filter(p => !p.targets || p.targets.includes('flutter')).map(p =>
      `${dartString(p.name)}: ${map(Object.entries(screenMeta(u.tatemono, p.name, 'mobile').data).map(([k, v]) => `${dartString(k)}: ${dartString(v)}`))}`))},\n`)
    out.text('lib/arkzen/page_meta.dart', `/// Fields of @arkzen:meta:native:page blocks, by tatemono and page. Generated; do not edit.
const Map<String, Map<String, Map<String, String>>> arkzenPageMeta = {
${tatemonos.join('')}};
`)
  }
  out.text('lib/arkzen/config.dart', `/// The backend address. Override at run time: flutter run --dart-define=ARKZEN_BACKEND_URL=http://192.168.1.10:8000
/// (the Android emulator reaches the host machine at http://10.0.2.2:8000). Generated; do not edit.
class ArkzenConfig {
  ArkzenConfig._();

  static const String backendUrl = String.fromEnvironment('ARKZEN_BACKEND_URL', defaultValue: ${dartString(backendUrl)});
}
`)

  // ── Frames ────────────────────────────────────────────────────────────────
  const frames = usable.map(u => u.tatemono.frames?.flutter).filter(Boolean)
  const desktopFrames = usable.map(u => u.tatemono.frames?.['flutter-desktop']).filter(Boolean)
  if (frames.length > 1) warnings.push(`More than one tatemono declares a native:frame:flutter block. Only the first one is used.`)
  if (desktopFrames.length > 1) warnings.push(`More than one tatemono declares a desktop:frame:flutter block. Only the first one is used.`)
  const appFrame = frames[0]
  const desktopFrame = desktopFrames[0]

  if (appFrame) {
    const params = findDartClass(appFrame.raw, 'Frame')
    if (!params) throw new Error('native:frame:flutter must define a `Frame` widget class.')
    if (!params.some(p => p.name === 'child')) throw new Error('The Frame widget needs a `child` parameter (`const Frame({super.key, required this.child})`): the router is passed in as the child.')
    out.text('lib/arkzen/frame.dart', fileHeader(appFrame.raw, [`'theme.dart'`]))
  } else {
    out.text('lib/arkzen/frame.dart', readTemplate('runtime/frame.dart.tpl'))
  }

  let setupReturnsFuture = true
  if (desktopFrame) {
    const m = desktopFrame.raw.match(/(?:^|[\s;}])([A-Za-z_][\w<>?]*)\s+setup\s*\(/)
    setupReturnsFuture = !m || /^Future\b/.test(m[1])
    out.text('lib/arkzen/desktop_frame.dart', fileHeader(desktopFrame.raw))
  } else {
    out.text('lib/arkzen/desktop_frame.dart', readTemplate('runtime/desktop_frame.dart.tpl'))
  }

  // ── Theme, config ─────────────────────────────────────────────────────────
  emitTheme(out, usable, fonts.families, warnings)

  // ── One folder per tatemono ───────────────────────────────────────────────
  for (const u of usable) emitTatemono(out, pkg, u, warnings)

  // ── App and main ──────────────────────────────────────────────────────────
  const imports = usable.map(u => `import 'package:${pkg}/tat/${u.id}/routes.dart' as tat_${u.id};`).join('\n')
  const tatList = usable.map(u => `tat_${u.id}.tatemono`).join(', ')
  out.text('lib/arkzen/app.dart', `import 'package:flutter/material.dart';
import 'package:${pkg}/arkzen/arkzen.dart';
import 'package:${pkg}/arkzen/frame.dart';
${imports}

/// The whole app: theme, back stack, the tatemonos' routes, toasts. Generated; do not edit.
class ArkzenApp extends StatefulWidget {
  const ArkzenApp({super.key});

  @override
  State<ArkzenApp> createState() => _ArkzenAppState();
}

class _ArkzenAppState extends State<ArkzenApp> {
  final Nav _nav = Nav(${dartString('/' + startSlug)});

  @override
  void dispose() {
    _nav.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: ${dartString(label)},
      debugShowCheckedModeBanner: false,
      theme: arkzenTheme(),
      home: ListenableBuilder(
        listenable: _nav,
        builder: (context, _) => PopScope(
          canPop: !_nav.canGoBack,
          onPopInvokedWithResult: (didPop, result) {
            if (!didPop) _nav.back();
          },
          child: Stack(
            children: <Widget>[
              Frame(
                child: Material(
                  color: C.background,
                  child: ArkzenRouter(nav: _nav, tatemonos: <ArkzenTatemono>[${tatList}]),
                ),
              ),
              const ArkzenToastHost(),
            ],
          ),
        ),
      ),
    );
  }
}
`)
  emitMain(out, pkg, usable, label, setupReturnsFuture, warnings)

  // ── Platform setup script ─────────────────────────────────────────────────
  let hasIcon = false
  if (flutterMeta.icon) {
    const owner = usable.find((_, i) => metas[i].flutter === flutterMeta)?.tatemono ?? usable[0].tatemono
    const iconPath = path.resolve(path.dirname(owner.filePath), flutterMeta.icon)
    if (/\.png$/i.test(iconPath) && fs.existsSync(iconPath)) {
      out.binary('assets/icon.png', fs.readFileSync(iconPath))
      hasIcon = true
    } else {
      warnings.push(`meta:native flutter.icon "${flutterMeta.icon}" is not an existing .png file next to the tatemono; the default launcher icon is used.`)
    }
  }
  const perms = Array.from(new Set((flutterMeta.permissions ?? []).map(p => (p.includes('.') ? p : `android.permission.${p}`))))
    .filter(p => p !== 'android.permission.INTERNET')
  const orientation = flutterMeta.orientation === 'portrait' || flutterMeta.orientation === 'landscape' ? flutterMeta.orientation : ''
  out.text('tool/setup_platforms.dart', render(readTemplate('tool/setup_platforms.dart.tpl'), {
    ORG: org,
    PROJECT: pkg,
    LABEL: label.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\$/g, '\\$'),
    PERMISSIONS: perms.map(p => dartString(p)).join(', '),
    ORIENTATION: orientation,
    MIN_SDK: flutterMeta.min_sdk ?? 0,
    HAS_ICON: hasIcon ? 'true' : 'false',
  }))

  out.text('README.md', readme(pkg, backendUrl, usable.map(u => u.tatemono.meta.name)))

  const written = flush(out)
  return { files: written, warnings, tatemonos: usable.map(u => u.tatemono.meta.name), skipped, packageName: pkg }
}

// ─── Fonts and theme ─────────────────────────────────────────────────────────

interface FontResult { pubspec: string; families: Map<string, string | null> }

function collectFonts(out: Out, usable: Routing[], warnings: string[]): FontResult {
  const families = new Map<string, string | null>()
  const blocks: string[] = []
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
        warnings.push(`native:config fonts.${role}: no file "${fileName}.ttf" or ".otf" in ${path.relative(process.cwd(), dir) || dir}. F.${key} is null and the default font is used.`)
        families.set(key, null)
        continue
      }
      const ext = path.extname(found).toLowerCase()
      const res = snake(path.basename(found, ext))
      out.binary(`assets/fonts/${res}${ext}`, fs.readFileSync(path.join(dir, found)))
      const family = `arkzen_${res}`
      families.set(key, family)
      blocks.push(`    - family: ${family}\n      fonts:\n        - asset: assets/fonts/${res}${ext}`)
    }
  }
  return { pubspec: blocks.length ? `  fonts:\n${blocks.join('\n')}\n` : '', families }
}

function emitTheme(out: Out, usable: Routing[], families: Map<string, string | null>, warnings: string[]): void {
  const theme: Record<string, unknown> = {}
  for (const u of usable) {
    const t = u.tatemono.nativeConfig?.theme
    if (!t) continue
    for (const [k, v] of Object.entries(t)) {
      if (k in theme && JSON.stringify(theme[k]) !== JSON.stringify(v)) {
        warnings.push(`native:config theme key "${k}" differs between tatemonos; the first value is used for the shared class C.`)
        continue
      }
      theme[k] = v
    }
  }
  const defaults: Record<string, string> = { primary: '#6366F1', background: '#FAFAF9', surface: '#FFFFFF', text: '#0F172A', muted: '#94A3B8' }
  const merged: Record<string, unknown> = { ...defaults }
  for (const [k, v] of Object.entries(theme)) {
    // the built-in widgets read these five as colors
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
      lines.push(hex ? `  static const Color ${key} = Color(0x${hex.argb});` : `  static const String ${key} = ${dartString(value)};`)
    } else if (typeof value === 'number') {
      lines.push(`  static const ${Number.isInteger(value) ? 'int' : 'double'} ${key} = ${value};`)
    } else if (typeof value === 'boolean') {
      lines.push(`  static const bool ${key} = ${value};`)
    } else {
      warnings.push(`native:config theme key "${rawKey}" is not a color, string, number or boolean and was skipped.`)
    }
  }

  const fontLines = Array.from(families.entries()).map(([key, family]) =>
    `  static const String? ${key} = ${family ? dartString(family) : 'null'};`)

  const primary = parseHex(String(merged.primary))?.rgb ?? [99, 102, 241]
  const optional: string[] = []
  if (typeof merged.secondary === 'string' && parseHex(merged.secondary)) optional.push('secondary: C.secondary')
  if (typeof merged.error === 'string' && parseHex(merged.error)) optional.push('error: C.error')
  if (typeof merged.border === 'string' && parseHex(merged.border)) optional.push('outline: C.border')
  const bodyFont = families.get('body')

  out.text('lib/arkzen/theme.dart', `import 'package:flutter/material.dart';

/// Theme tokens from @arkzen:native:config. Generated; change the tokens in the tatemono.
class C {
  C._();

${lines.join('\n')}
}

/// Font families from @arkzen:native:config fonts (null when the font file was not found). Generated.
class F {
  F._();

${fontLines.join('\n')}
}

ThemeData arkzenTheme() {
  final base = ColorScheme.fromSeed(seedColor: C.primary);
  return ThemeData(
    useMaterial3: true,
    colorScheme: base.copyWith(
      primary: C.primary,
      onPrimary: ${onColor(primary)},
      surface: C.surface,
      onSurface: C.text,
      onSurfaceVariant: C.muted,${optional.length ? '\n      ' + optional.join(',\n      ') + ',' : ''}
    ),
    scaffoldBackgroundColor: C.background,${bodyFont ? `\n    fontFamily: ${dartString(bodyFont)},` : ''}
  );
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

function emitTatemono(out: Out, pkg: string, u: Routing, warnings: string[]): void {
  const t = u.tatemono
  const slug = t.meta.name
  const dart = t.nativeToolkits!.dart!
  const dir = `lib/tat/${u.id}`
  const pages = dart.pages.filter(p => !p.targets || p.targets.includes('flutter'))
  const layouts = dart.layouts.filter(l => !l.targets || l.targets.includes('flutter'))
  const barrelImports = [`'package:${pkg}/arkzen/arkzen.dart'`, `'package:${pkg}/tat/${u.id}/tat.dart'`]
  const used = new Set<string>()
  const exported: string[] = []
  const put = (file: string, body: string, opts: { barrel?: boolean } = {}) => {
    if (used.has(file)) throw new Error(`[${slug}] two dart blocks produce the same file ${file}`)
    used.add(file)
    out.text(`${dir}/${file}`, opts.barrel === false ? body : fileHeader(body, barrelImports))
    if (opts.barrel !== false) exported.push(file)
  }

  // Layouts
  const layoutSigs = new Map<string, DartParam[]>()
  for (const l of layouts) {
    const P = toPascal(l.name)
    const sig = findDartClass(l.raw, `${P}Layout`)
    if (!sig) throw new Error(`[${slug}] layout "${l.name}" must define a widget class ${P}Layout`)
    if (!sig.some(p => p.name === 'child')) throw new Error(`[${slug}] ${P}Layout needs a \`child\` parameter (\`const ${P}Layout({super.key, required this.child})\`)`)
    layoutSigs.set(l.name, sig)
    put(`${snake(l.name)}_layout.dart`, l.raw)
  }

  // Components
  for (const c of dart.components) {
    const base = snake(c.name ?? 'components')
    if (c.files && c.files.length > 0) {
      if (c.preamble && c.preamble.trim()) put(`${base}_shared.dart`, c.preamble)
      for (const f of c.files) {
        const fname = f.name.replace(/[\\/]/g, '_')
        put(/\.dart$/i.test(fname) ? fname : `${snake(fname)}.dart`, f.raw)
      }
    } else {
      put(`${base}_components.dart`, c.raw)
    }
  }

  // Styles, animation, scripts
  if (dart.styleGlobal) put('style.dart', dart.styleGlobal.raw)
  for (const s of dart.styles) put(`style_${snake(s.name ?? 'extra')}.dart`, s.raw)
  if (dart.animation) put('animation.dart', dart.animation.raw)
  if (dart.script) put('script.dart', dart.script.raw)
  for (const s of dart.scripts) put(`script_${snake(s.name ?? 'extra')}.dart`, s.raw)

  // Error screens
  let notFoundSig: DartParam[] | null = null
  let errorSig: DartParam[] | null = null
  for (const e of dart.errorHandlers) {
    if (e.type === '404') {
      notFoundSig = findDartClass(e.raw, 'NotFoundScreen')
      if (!notFoundSig) throw new Error(`[${slug}] the 404 block must define a widget class NotFoundScreen`)
      put('not_found.dart', e.raw)
    } else {
      errorSig = findDartClass(e.raw, 'ErrorScreen')
      if (!errorSig) throw new Error(`[${slug}] the 500 block must define a widget class ErrorScreen`)
      put('error_screen.dart', e.raw)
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
    const sig = findDartClass(p.raw, `${P}Screen`)
    if (!sig) throw new Error(`[${slug}] page "${p.name}" must define a widget class ${P}Screen`)
    put(`${snake(p.name)}_screen.dart`, p.raw)
    const args = injectArgs(`[${slug}] ${P}Screen`, sig)
    const decl = parsePageLayoutDecl(p.layout)

    let inner = `${P}Screen(${args.join(', ')})`
    const layoutName = decl.layout && decl.layout !== 'default' ? decl.layout : undefined
    const defaultLayout = layouts.find(l => l.name === 'default')
    const wanted = layoutName ?? (defaultLayout ? 'default' : undefined)
    if (wanted) {
      if (!layouts.some(l => l.name === wanted)) {
        warnings.push(`[${slug}] page "${p.name}" asks for layout "${wanted}" but no dart layout block has that name; the page is drawn without a layout.`)
      } else {
        const chain = chainOf(wanted)
        for (const name of [...chain].reverse()) {
          const L = toPascal(name)
          const largs = injectArgs(`[${slug}] ${L}Layout`, layoutSigs.get(name) ?? [], { child: inner })
          inner = `${L}Layout(${largs.join(', ')})`
        }
      }
    }
    const screen = screenMeta(t, p.name, 'mobile')
    if (screen.header) {
      const color = screen.color
        ? `backgroundColor: const Color(0xFF${screen.color.slice(1)}), foregroundColor: const Color(0xFF${screen.textColor!.slice(1)}), `
        : ''
      const lines = [
        `Text(${dartString(screen.icon ? `${screen.icon} ${screen.title}` : screen.title!)})`,
        ...(screen.subtitle !== undefined ? [`Text(${dartString(screen.subtitle)}, style: TextStyle(fontSize: 12))`] : []),
      ]
      inner = `Scaffold(appBar: AppBar(automaticallyImplyLeading: false, leading: nav.canGoBack ? BackButton(onPressed: () => nav.back()) : null, ${color}title: const Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [${lines.join(', ')}])), body: ${inner})`
    } else if (screen.title !== undefined) {
      inner = `Title(title: ${dartString(screen.title)}, color: const Color(0xFF000000), child: ${inner})`
    }
    if (decl.guard === 'auth') inner = `ArkzenAuthGuard(auth: auth, nav: nav, loginPath: ${dartString(loginPath)}, child: ${inner})`
    if (decl.guard === 'guest') inner = `ArkzenGuestGuard(auth: auth, nav: nav, homePath: ${dartString(homePath)}, guestOnly: ${t.meta.auth ? 'true' : 'false'}, child: ${inner})`

    routeCode.push(`      ArkzenRoute(${dartString(`/${slug}/${p.name}`)}, (context, nav) {
        final api = Arkzen.api(_slug); // ignore: unused_local_variable
        final auth = Arkzen.auth(_slug); // ignore: unused_local_variable
        return ${inner};
      }),`)
  }

  const hasIndex = pages.some(p => p.name === 'index')
  const redirects: string[] = []
  if (!hasIndex) {
    const target0 = t.meta.auth ? (firstGuest ?? firstAuth ?? pages[0]) : (firstAuth ?? firstGuest ?? pages[0])
    redirects.push(`${dartString(`/${slug}`)}: ${dartString(`/${slug}/${target0.name}`)}`)
  } else {
    redirects.push(`${dartString(`/${slug}`)}: ${dartString(`/${slug}/index`)}`)
  }

  const nf = notFoundSig
    ? `(context, nav) {
        final api = Arkzen.api(_slug); // ignore: unused_local_variable
        final auth = Arkzen.auth(_slug); // ignore: unused_local_variable
        return NotFoundScreen(${injectArgs(`[${slug}] NotFoundScreen`, notFoundSig).join(', ')});
      }`
    : 'null'
  const er = errorSig
    ? `(context, nav, reset) {
        final api = Arkzen.api(_slug); // ignore: unused_local_variable
        final auth = Arkzen.auth(_slug); // ignore: unused_local_variable
        return ErrorScreen(${injectArgs(`[${slug}] ErrorScreen`, errorSig, { reset: true }).join(', ')});
      }`
    : 'null'

  out.text(`${dir}/routes.dart`, `${IGNORE_LINT}
import 'package:flutter/material.dart';
import 'package:${pkg}/arkzen/arkzen.dart';
import 'package:${pkg}/tat/${u.id}/tat.dart';

const String _slug = ${dartString(slug)};

/// Routes of the tatemono "${slug}". Generated; change the pages in the tatemono.
final ArkzenTatemono tatemono = ArkzenTatemono(
  slug: _slug,
  routes: <ArkzenRoute>[
${routeCode.join('\n')}
  ],
  redirects: <String, String>{${redirects.join(', ')}},
  notFound: ${nf},
  error: ${er},
);
`)
  out.text(`${dir}/tat.dart`, `// Everything the tatemono "${slug}" defines, in one import. Generated.

${exported.map(f => `export '${f}';`).join('\n')}
`)
}

// ─── Entry point ─────────────────────────────────────────────────────────────

function emitMain(out: Out, pkg: string, usable: Routing[], label: string, setupReturnsFuture: boolean, warnings: string[]): void {
  const win = usable.map(u => u.tatemono.desktopConfig?.window).find(Boolean) ?? {}
  if (win.fullscreenable !== undefined) warnings.push('desktop:config window.fullscreenable is not supported by the flutter stack and was ignored.')
  const width = win.width ?? 1100
  const height = win.height ?? 760
  const title = win.title ?? label
  const minimum = win.min_width || win.min_height
    ? `\n      minimumSize: Size(${win.min_width ?? 0}, ${win.min_height ?? 0}),`
    : ''
  out.text('lib/main.dart', `import 'package:flutter/material.dart';
import 'package:window_manager/window_manager.dart';

import 'package:${pkg}/arkzen/app.dart';
import 'package:${pkg}/arkzen/arkzen.dart';
import 'package:${pkg}/arkzen/desktop_frame.dart' as desktop_frame;

/// Window settings come from @arkzen:desktop:config (desktop only). Generated; do not edit.
Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await ArkzenPlatform.init();
  if (ArkzenPlatform.isDesktop) {
    await windowManager.ensureInitialized();
    final options = WindowOptions(
      size: Size(${width}, ${height}),${minimum}
      title: ${dartString(title)},
    );
    await windowManager.waitUntilReadyToShow(options, () async {
      await windowManager.show();
      await windowManager.focus();
    });
${win.resizable === false ? '    await windowManager.setResizable(false);\n' : ''}  }
  ${setupReturnsFuture ? 'await ' : ''}desktop_frame.setup();
  runApp(const ArkzenApp());
}
`)
}

function readme(pkg: string, url: string, tatemonos: string[]): string {
  return `# ${pkg}

Generated by Arkzen (flutter). Do not edit the generated files; change the tatemono and generate again.

Tatemonos: ${tatemonos.join(', ')}

## First run

Needs the Flutter SDK (\`flutter doctor\`). The platform folders are not part of the generated files; create them once:

\`\`\`
dart tool/setup_platforms.dart
flutter pub get
\`\`\`

\`setup_platforms.dart\` runs \`flutter create\` for android, ios, linux, macos and windows, then allows network access
on each platform (Android INTERNET and cleartext http, macOS client entitlement, iOS App Transport Security) and applies
the label, permissions and orientation from the tatemono.

## Run

\`\`\`
flutter run -d <device>
\`\`\`

The backend address is \`${url}\` unless you pass it at run time. The Android emulator reaches the host machine at
\`10.0.2.2\`, a phone needs your computer's LAN address:

\`\`\`
flutter run --dart-define=ARKZEN_BACKEND_URL=http://10.0.2.2:8000
\`\`\`

Build: \`flutter build apk\`, \`flutter build windows\`, \`flutter build macos\`, \`flutter build linux\`, \`flutter build ios\`.
Check: \`flutter analyze\` and \`flutter test\`.

Versions of the Dart SDK and the packages are pinned in pubspec.yaml (engine/shared/arkzen/native-dart/versions.ts).
This project was generated without a Flutter build to check it; if a version does not resolve, change it there and generate again.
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

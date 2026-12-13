// ============================================================
// ARKZEN NATIVE-KT EMITTER v1.0 (Phase 10)
//
// Turns @arkzen:native:*:kt blocks into a Gradle project, for two stacks
// that read the same syntax:
//
//   android          Jetpack Compose app (AGP 9, one `app` module)
//   compose-desktop  Compose Multiplatform for Desktop (JVM, one `app` module)
//
// The Kotlin the author writes is copied into the project as written.
// The emitter only adds what the DSL promises around it:
//   - the runtime (arkzen/*.kt): Api, AuthStore, Nav, router, query and
//     mutation hooks, toasts, built-in components, guards
//   - the theme object `C` and the font object `F` from @arkzen:native:config
//   - one Kotlin package per tatemono (tat.<name>) with a generated Routes.kt
//     that applies guards and layouts and calls each `<Name>Screen`
//   - the Gradle files, the manifest (Android) or Main.kt (desktop), the
//     Gradle wrapper, and the app icon / fonts when the tatemono has them
//
// The same code serves the engine (every tatemono in tatemonos/ into
// generated/) and the exporter (one tatemono into the exported project).
//
// UNVERIFIED: the generated project was not built with Gradle (see
// versions.ts). The emitter itself is covered by tests.
//
// Synced into engine/frontend/android and engine/frontend/compose-desktop
// as arkzen/core/native-kt/ (shared-sync.ts, NATIVE_KT_STACKS).
// ============================================================

import * as fs   from 'fs'
import * as path from 'path'
import * as yaml from 'js-yaml'
import type { ParsedTatemono, ArkzenFrameworkPage } from '../../types'
import { KT_VERSIONS } from './versions'

export type KtTarget = 'android' | 'compose-desktop'

export interface KtGenerateOptions {
  target:    KtTarget
  tatemonos: ParsedTatemono[]
  /** The Gradle project root. Files this emitter owns are rewritten; build/ and .gradle/ are left alone. */
  outDir:    string
  /** Backend address baked in as the default. Android: gradle.properties arkzenBackendUrl. Desktop: ArkzenConfig. */
  apiUrl?:   string
  /** Gradle project name. Default: the tatemono name, or `arkzen` for several. */
  projectName?: string
  /** The tatemono whose root opens first. Default: the first one by name. */
  startTatemono?: string
}

export interface KtGenerateResult {
  files:     string[]
  warnings:  string[]
  tatemonos: string[]
  skipped:   string[]
}

// ─── Paths ───────────────────────────────────────────────────────────────────

/** The folder that holds templates/ and wrapper/. cwd is the stack folder, as everywhere in arkzen/core. */
function nativeKtHome(): string {
  if (process.env.ARKZEN_KT_HOME) return path.resolve(process.env.ARKZEN_KT_HOME)
  const synced = path.join(process.cwd(), 'arkzen', 'core', 'native-kt')
  if (fs.existsSync(path.join(synced, 'templates'))) return synced
  return typeof __dirname !== 'undefined' ? __dirname : path.join(process.cwd(), 'arkzen', 'core', 'native-kt')
}

function readTemplate(rel: string): string {
  return fs.readFileSync(path.join(nativeKtHome(), 'templates', rel), 'utf-8')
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

/** A Kotlin package segment: letters, digits and `_`, never starting with a digit. */
export function ident(name: string): string {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
  return /^[0-9]/.test(base) || base === '' ? `t_${base}` : base
}

const KOTLIN_KEYWORDS = new Set([
  'as', 'break', 'class', 'continue', 'do', 'else', 'false', 'for', 'fun', 'if', 'in', 'interface', 'is', 'null',
  'object', 'package', 'return', 'super', 'this', 'throw', 'true', 'try', 'typealias', 'typeof', 'val', 'var', 'when', 'while',
])

function camel(key: string): string {
  const parts = key.split(/[^A-Za-z0-9]+/).filter(Boolean)
  if (parts.length === 0) return ''
  const joined = parts[0].charAt(0).toLowerCase() + parts[0].slice(1) + parts.slice(1).map(p => p.charAt(0).toUpperCase() + p.slice(1)).join('')
  const safe = /^[0-9]/.test(joined) ? `v${joined}` : joined
  return KOTLIN_KEYWORDS.has(safe) ? `\`${safe}\`` : safe
}

export function kotlinString(value: string): string {
  return '"' + value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\$/g, '\\$').replace(/\r?\n/g, '\\n') + '"'
}

function xmlEscape(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, "\\'")
}

// ─── Colors ──────────────────────────────────────────────────────────────────

/** `#RGB`, `#RRGGBB` and `#RRGGBBAA` (CSS order) to a Compose Color literal and to an Android resource color. */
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

// ─── Reading the author's Kotlin ─────────────────────────────────────────────

const STD_IMPORTS = [
  'androidx.compose.foundation.*',
  'androidx.compose.foundation.layout.*',
  'androidx.compose.foundation.lazy.*',
  'androidx.compose.foundation.shape.RoundedCornerShape',
  'androidx.compose.material3.*',
  'androidx.compose.runtime.*',
  'androidx.compose.ui.*',
  'androidx.compose.ui.draw.*',
  'androidx.compose.ui.graphics.*',
  'androidx.compose.ui.text.font.FontWeight',
  'androidx.compose.ui.text.style.TextAlign',
  'androidx.compose.ui.unit.*',
  'kotlinx.coroutines.*',
  'kotlinx.serialization.json.*',
  'arkzen.*',
]

/** Leading `import` lines of a body are hoisted above the declarations; the rest is returned untouched. */
export function splitImports(body: string): { imports: string[]; rest: string } {
  const lines = body.replace(/\r\n/g, '\n').split('\n')
  const imports: string[] = []
  let i = 0
  for (; i < lines.length; i++) {
    const line = lines[i].trim()
    if (line === '' || line.startsWith('//')) continue
    const m = line.match(/^import\s+([\w.*`]+(?:\s+as\s+\w+)?)\s*;?$/)
    if (!m) break
    imports.push(m[1])
  }
  // keep the comment and blank lines that came before the first declaration
  const rest = lines.slice(i).join('\n').trim()
  return { imports, rest }
}

function fileHeader(pkg: string, body: string, extraImports: string[] = []): string {
  const { imports, rest } = splitImports(body)
  const all = Array.from(new Set([...STD_IMPORTS, ...extraImports, ...imports]))
  return `package ${pkg}\n\n${all.map(i => `import ${i}`).join('\n')}\n\n${rest}\n`
}

export interface KtParam { name: string; type: string; hasDefault: boolean }

/** Reads `fun <name>(<params>)` and returns the parameters, or null when the function is not there. */
export function findFunction(source: string, name: string, receiverOk = false): KtParam[] | null {
  const re = new RegExp(`fun\\s+${receiverOk ? '(?:[\\w.<>?]+\\.)?' : ''}${name}\\s*\\(`)
  const m = re.exec(source)
  if (!m) return null
  let depth = 1
  let i = m.index + m[0].length
  const start = i
  for (; i < source.length && depth > 0; i++) {
    const ch = source[i]
    if (ch === '(') depth++
    else if (ch === ')') depth--
  }
  const inner = source.slice(start, i - 1)
  const parts: string[] = []
  let cur = ''
  let nest = 0
  for (const ch of inner) {
    if (ch === '(' || ch === '<' || ch === '{' || ch === '[') nest++
    else if (ch === ')' || ch === '>' || ch === '}' || ch === ']') nest--
    if (ch === ',' && nest === 0) { parts.push(cur); cur = '' } else cur += ch
  }
  if (cur.trim()) parts.push(cur)
  return parts
    .map(p => p.trim())
    .filter(Boolean)
    .map(p => {
      const hasDefault = /=(?!=)/.test(p.replace(/->/g, ''))
      const head = p.split('=')[0].replace(/^(vararg|noinline|crossinline)\s+/, '').trim()
      const colon = head.indexOf(':')
      return { name: head.slice(0, colon).trim(), type: head.slice(colon + 1).trim(), hasDefault }
    })
}

const INJECT_BY_TYPE: Record<string, string> = {
  Api:       'api',
  Nav:       'nav',
  AuthStore: 'auth',
  Toasts:    'Toasts',
}

/** `name = value` arguments for a screen, a layout or an error screen. Throws for a parameter nothing can fill. */
function injectArgs(owner: string, params: KtParam[], opts: { contentParam?: boolean; reset?: boolean } = {}): string[] {
  const args: string[] = []
  for (const p of params) {
    const type = p.type.replace(/\?$/, '').trim()
    if (opts.contentParam && (p.name === 'content' || /^@Composable\s*\(\)\s*->\s*Unit$/.test(type))) continue
    if (opts.reset && p.name === 'reset') { args.push('reset = reset'); continue }
    if (INJECT_BY_TYPE[type]) { args.push(`${p.name} = ${INJECT_BY_TYPE[type]}`); continue }
    if (p.hasDefault) continue
    throw new Error(
      `${owner}: parameter "${p.name}: ${p.type}" cannot be filled. A screen may take Api, Nav, AuthStore and Toasts` +
      `${opts.reset ? ', and `reset: () -> Unit` for an error screen' : ''}; any other parameter needs a default value.`,
    )
  }
  return args
}

// ─── meta:native, read here (the shared parser only maps the `expo:` map) ────

interface KtNativeMeta {
  label?: string
  description?: string
  android?: {
    application_id?: string
    version?: string
    version_code?: number
    min_sdk?: number
    icon?: string
    orientation?: 'portrait' | 'landscape' | 'default'
    status_bar_style?: string
    permissions?: string[]
    splash?: { background_color?: string; image?: string }
  }
}

function readNativeMeta(tatemono: ParsedTatemono): KtNativeMeta {
  try {
    const content = fs.readFileSync(tatemono.filePath, 'utf-8')
    const m = content.match(/\/\*\s*@arkzen:meta:native[ \t]*\r?\n([\s\S]*?)\*\//)
    if (!m) return {}
    const data = yaml.load(m[1])
    return data && typeof data === 'object' ? (data as KtNativeMeta) : {}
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

// ─── Generation ──────────────────────────────────────────────────────────────

const OWNED_DIRS = ['app/src', 'gradle']
const OWNED_FILES = ['settings.gradle.kts', 'build.gradle.kts', 'gradle.properties', '.gitignore', 'README.md', 'gradlew', 'gradlew.bat']

interface Routing {
  tatemono: ParsedTatemono
  id:       string
}

export function generateKotlinProject(opts: KtGenerateOptions): KtGenerateResult {
  const { target } = opts
  const warnings: string[] = []
  const skipped: string[] = []
  const isAndroid = target === 'android'
  const tatemonos = [...opts.tatemonos].sort((a, b) => a.meta.name.localeCompare(b.meta.name))

  const usable: Routing[] = []
  for (const t of tatemonos) {
    const kt = t.nativeToolkits?.kt
    const pages = (kt?.pages ?? []).filter(p => !p.targets || p.targets.includes(target))
    if (pages.length === 0) { skipped.push(t.meta.name); continue }
    usable.push({ tatemono: t, id: ident(t.meta.name) })
  }
  if (usable.length === 0) {
    throw new Error(`No tatemono has @arkzen:native:page:kt blocks for ${target}. Nothing to generate.`)
  }

  const out = new Out(opts.outDir)
  const single = usable.length === 1
  const metas = usable.map(u => readNativeMeta(u.tatemono))
  const firstAndroid = metas.find(m => m.android)?.android ?? {}
  const projectName = opts.projectName ?? (single ? usable[0].tatemono.meta.name : 'arkzen')
  const label = metas.find(m => m.label)?.label ?? toPascal(projectName).replace(/([a-z])([A-Z])/g, '$1 $2')
  const applicationId = firstAndroid.application_id ?? `com.pluff.${ident(projectName)}`
  if (isAndroid && !/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(applicationId)) {
    throw new Error(`meta:native android.application_id "${applicationId}" is not a valid application id (lowercase segments separated by dots, at least two).`)
  }
  const version = firstAndroid.version ?? usable[0].tatemono.meta.version ?? '1.0.0'
  const backendUrl = opts.apiUrl ?? (isAndroid ? 'http://10.0.2.2:8000' : 'http://localhost:8000')
  const startSlug = opts.startTatemono && usable.some(u => u.tatemono.meta.name === opts.startTatemono)
    ? opts.startTatemono
    : usable[0].tatemono.meta.name

  // ── Gradle project files ──────────────────────────────────────────────────
  const versionVars = {
    KOTLIN: KT_VERSIONS.kotlin, COMPOSE: KT_VERSIONS.compose, AGP: KT_VERSIONS.agp,
    COROUTINES: KT_VERSIONS.coroutines, SERIALIZATION: KT_VERSIONS.serialization,
    ACTIVITY_COMPOSE: KT_VERSIONS.activityCompose,
  }
  out.text('settings.gradle.kts', render(readTemplate('gradle/settings.gradle.kts.tpl'), { PROJECT_NAME: projectName }))
  out.text('build.gradle.kts', render(readTemplate(isAndroid ? 'gradle/build.android.gradle.kts.tpl' : 'gradle/build.desktop.gradle.kts.tpl'), versionVars))
  out.text('.gitignore', readTemplate('gradle/gitignore.tpl'))
  out.text('gradle.properties', [
    'org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8',
    'kotlin.code.style=official',
    ...(isAndroid ? ['android.useAndroidX=true', `arkzenBackendUrl=${backendUrl}`, 'arkzenCleartext=true'] : []),
  ].join('\n'))

  const minSdk = firstAndroid.min_sdk ?? KT_VERSIONS.minSdkDefault
  const versionCode = firstAndroid.version_code ?? 1
  const numericVersion = /^\d+\.\d+\.\d+/.test(version) ? version.match(/^\d+\.\d+\.\d+/)![0] : '1.0.0'
  const packageVersion = numericVersion.startsWith('0.') ? `1${numericVersion.slice(1)}` : numericVersion
  out.text('app/build.gradle.kts', render(readTemplate(isAndroid ? 'gradle/app.android.gradle.kts.tpl' : 'gradle/app.desktop.gradle.kts.tpl'), {
    ...versionVars,
    APPLICATION_ID: applicationId,
    COMPILE_SDK: KT_VERSIONS.compileSdk,
    TARGET_SDK: KT_VERSIONS.targetSdk,
    MIN_SDK: minSdk,
    VERSION_CODE: versionCode,
    VERSION: version,
    BACKEND_URL: backendUrl,
    PACKAGE_NAME: projectName,
    PACKAGE_VERSION: packageVersion,
  }))

  // Gradle wrapper (the jar is a binary copy)
  const wrapperDir = path.join(nativeKtHome(), 'wrapper')
  for (const rel of ['gradlew', 'gradlew.bat', 'gradle/wrapper/gradle-wrapper.properties']) {
    out.text(rel, fs.readFileSync(path.join(wrapperDir, rel), 'utf-8'))
  }
  out.binary('gradle/wrapper/gradle-wrapper.jar', fs.readFileSync(path.join(wrapperDir, 'gradle/wrapper/gradle-wrapper.jar')))

  // ── Runtime sources ───────────────────────────────────────────────────────
  const kotlinRoot = 'app/src/main/kotlin'
  const runtimeFiles: Array<[string, string]> = [
    ['Api.kt', 'common/Api.kt.tpl'], ['Auth.kt', 'common/Auth.kt.tpl'], ['Runtime.kt', 'common/Runtime.kt.tpl'],
    ['Hooks.kt', 'common/Hooks.kt.tpl'], ['Components.kt', 'common/Components.kt.tpl'],
    ['Platform.kt', isAndroid ? 'android/Platform.kt.tpl' : 'desktop/Platform.kt.tpl'],
  ]
  for (const [name, tpl] of runtimeFiles) {
    out.text(`${kotlinRoot}/arkzen/${name}`, render(readTemplate(tpl), { PREFS_NODE: ident(projectName) }))
  }

  // Android hosts the app in an activity; the desktop in a window.
  const frames = usable.map(u => (isAndroid ? u.tatemono.frames?.android : u.tatemono.frames?.compose)).filter(Boolean)
  if (frames.length > 1) warnings.push(`More than one tatemono declares a ${isAndroid ? 'native:frame:android' : 'desktop:frame:compose'} block. Only the first one (${usable.find(u => (isAndroid ? u.tatemono.frames?.android : u.tatemono.frames?.compose))!.tatemono.meta.name}) is used.`)

  const androidFrame = isAndroid ? usable.map(u => u.tatemono.frames?.android).find(Boolean) : undefined
  const desktopFrame = !isAndroid ? usable.map(u => u.tatemono.frames?.compose).find(Boolean) : undefined

  if (androidFrame) {
    out.text(`${kotlinRoot}/arkzen/FrameImpl.kt`, fileHeader('arkzen', androidFrame.raw, ['androidx.compose.runtime.Composable']))
  } else {
    out.text(`${kotlinRoot}/arkzen/Frame.kt`, readTemplate('common/Frame.kt.tpl'))
  }
  // an author-written Frame lives in FrameImpl.kt; the default is only emitted when there is none

  // ── Theme, fonts, config ──────────────────────────────────────────────────
  emitTheme(out, kotlinRoot, usable, warnings)
  emitFonts(out, kotlinRoot, usable, target, applicationId, warnings)
  out.text(`${kotlinRoot}/arkzen/ArkzenConfig.kt`, isAndroid
    ? `package arkzen\n\nimport ${applicationId}.BuildConfig\n\nobject ArkzenConfig {\n    val BACKEND_URL: String = BuildConfig.ARKZEN_BACKEND_URL\n}\n`
    : `package arkzen\n\nobject ArkzenConfig {\n    val BACKEND_URL: String = ${kotlinString(backendUrl)}\n}\n`)

  if (wantsPageMeta(usable.map(u => u.tatemono))) {
    const platform = isAndroid ? 'mobile' : 'desktop'
    const map = (entries: string[]) => entries.length ? `mapOf(${entries.join(', ')})` : 'emptyMap()'
    const tatemonos = usable.map(u => `    ${kotlinString(u.tatemono.meta.name)} to ${map((u.tatemono.nativeToolkits?.kt?.pages ?? []).filter(p => !p.targets || p.targets.includes(target)).map(p =>
      `${kotlinString(p.name)} to ${map(Object.entries(screenMeta(u.tatemono, p.name, platform).data).map(([k, v]) => `${kotlinString(k)} to ${kotlinString(v)}`))}`))},\n`)
    out.text(`${kotlinRoot}/arkzen/PageMeta.kt`, `package arkzen

/** Fields of @arkzen:meta:native:page blocks, by tatemono and page. Generated; do not edit. */
val arkzenPageMeta: Map<String, Map<String, Map<String, String>>> = mapOf(
${tatemonos.join('')})
`)
  }

  // ── One package per tatemono ──────────────────────────────────────────────
  for (const u of usable) emitTatemono(out, kotlinRoot, u, target, warnings)

  // ── App.kt (router host) ──────────────────────────────────────────────────
  const tatList = usable.map(u => `tat.${u.id}.Tatemono`).join(', ')
  out.text(`${kotlinRoot}/arkzen/App.kt`, `package arkzen

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier

/** The whole app: theme, back stack, the tatemonos' routes, toasts. Generated; do not edit. */
@Composable
fun ArkzenApp() {
    ArkzenTheme {
        val nav = remember { Nav(${kotlinString('/' + startSlug)}) }
        PlatformBackHandler(nav.canGoBack) { nav.back() }
        Box(Modifier.fillMaxSize().background(C.background)) {
            Frame {
                ArkzenRouter(nav, listOf(${tatList}))
            }
            ArkzenToastHost()
        }
    }
}
`)

  // ── Entry point and resources ─────────────────────────────────────────────
  if (isAndroid) emitAndroidShell(out, kotlinRoot, usable, metas, { applicationId, label, firstAndroid }, warnings)
  else emitDesktopMain(out, kotlinRoot, usable, label, !!desktopFrame, warnings)
  if (desktopFrame) {
    out.text(`${kotlinRoot}/FrameWindow.kt`, fileHeader('', desktopFrame.raw, [
      'androidx.compose.ui.window.ApplicationScope', 'androidx.compose.ui.window.FrameWindowScope',
    ]).replace(/^package \n\n/, ''))
  }

  out.text('README.md', readme(target, projectName, backendUrl, usable.map(u => u.tatemono.meta.name)))

  // ── Write, then drop what an earlier run wrote and this one did not ──────
  const written = flush(out)
  return { files: written, warnings, tatemonos: usable.map(u => u.tatemono.meta.name), skipped }
}

// ─── Theme and fonts ─────────────────────────────────────────────────────────

function emitTheme(out: Out, kotlinRoot: string, usable: Routing[], warnings: string[]): void {
  const theme: Record<string, unknown> = {}
  for (const u of usable) {
    const t = u.tatemono.nativeConfig?.theme
    if (!t) continue
    for (const [k, v] of Object.entries(t)) {
      if (k in theme && JSON.stringify(theme[k]) !== JSON.stringify(v)) {
        warnings.push(`native:config theme key "${k}" differs between tatemonos; the first value is used for the shared object C.`)
        continue
      }
      theme[k] = v
    }
  }
  const defaults: Record<string, string> = { primary: '#6366F1', background: '#FAFAF9', surface: '#FFFFFF', text: '#0F172A', muted: '#94A3B8' }
  const merged: Record<string, unknown> = { ...defaults }
  for (const [k, v] of Object.entries(theme)) merged[k] = v
  if (!('bg' in merged)) merged.bg = merged.background

  const lines: string[] = []
  const seen = new Set<string>()
  for (const [rawKey, value] of Object.entries(merged)) {
    const key = camel(rawKey)
    if (!key || seen.has(key)) continue
    seen.add(key)
    if (typeof value === 'string') {
      const hex = parseHex(value)
      lines.push(hex ? `    val ${key} = Color(0x${hex.argb})` : `    val ${key} = ${kotlinString(value)}`)
    } else if (typeof value === 'number') {
      lines.push(Number.isInteger(value) ? `    val ${key} = ${value}` : `    val ${key} = ${value}`)
    } else if (typeof value === 'boolean') {
      lines.push(`    val ${key} = ${value}`)
    } else {
      warnings.push(`native:config theme key "${rawKey}" is not a color, string, number or boolean and was skipped.`)
    }
  }

  const primary = parseHex(String(merged.primary))?.rgb ?? [99, 102, 241]
  const optional: string[] = []
  if (typeof merged.secondary === 'string' && parseHex(merged.secondary)) optional.push('secondary = C.secondary')
  if (typeof merged.error === 'string' && parseHex(merged.error)) optional.push('error = C.error')
  if (typeof merged.border === 'string' && parseHex(merged.border)) optional.push('outline = C.border')

  out.text(`${kotlinRoot}/arkzen/ArkzenTheme.kt`, `package arkzen

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

/** Theme tokens from @arkzen:native:config. Generated; change the tokens in the tatemono. */
object C {
${lines.join('\n')}
}

@Composable
fun ArkzenTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = lightColorScheme(
            primary = C.primary,
            onPrimary = ${onColor(primary)},
            background = C.background,
            surface = C.surface,
            onBackground = C.text,
            onSurface = C.text,
            onSurfaceVariant = C.muted,${optional.length ? '\n            ' + optional.join(',\n            ') + ',' : ''}
        ),
        content = content,
    )
}
`)
}

function emitFonts(out: Out, kotlinRoot: string, usable: Routing[], target: KtTarget, applicationId: string, warnings: string[]): void {
  const isAndroid = target === 'android'
  const entries: string[] = []
  const imports = isAndroid
    ? ['androidx.compose.ui.text.font.Font', 'androidx.compose.ui.text.font.FontFamily', `${applicationId}.R`]
    : ['androidx.compose.ui.text.font.FontFamily', 'androidx.compose.ui.text.platform.Font']
  const used = new Set<string>()
  for (const u of usable) {
    const fonts = u.tatemono.nativeConfig?.fonts
    if (!fonts) continue
    for (const [role, fileName] of Object.entries(fonts)) {
      const key = camel(role)
      if (!key || used.has(key)) continue
      const dir = path.join(path.dirname(u.tatemono.filePath), 'assets', 'fonts')
      const candidates = /\.(ttf|otf)$/i.test(fileName) ? [fileName] : [`${fileName}.ttf`, `${fileName}.otf`]
      const found = candidates.find(c => fs.existsSync(path.join(dir, c)))
      if (!found) {
        warnings.push(`native:config fonts.${role}: no file "${fileName}.ttf" or ".otf" in ${path.relative(process.cwd(), dir) || dir}. F.${role} falls back to the default font.`)
        entries.push(`    val ${key}: FontFamily = FontFamily.Default`)
        used.add(key)
        continue
      }
      const ext = path.extname(found).toLowerCase()
      const res = ident(path.basename(found, ext))
      const buf = fs.readFileSync(path.join(dir, found))
      if (isAndroid) {
        out.binary(`app/src/main/res/font/${res}${ext}`, buf)
        entries.push(`    val ${key}: FontFamily = FontFamily(Font(R.font.${res}))`)
      } else {
        out.binary(`app/src/main/resources/fonts/${res}${ext}`, buf)
        entries.push(`    val ${key}: FontFamily = FontFamily(Font("fonts/${res}${ext}"))`)
      }
      used.add(key)
    }
  }
  out.text(`${kotlinRoot}/arkzen/ArkzenFonts.kt`, `package arkzen

${imports.map(i => `import ${i}`).join('\n')}

/** Font families from @arkzen:native:config fonts. Generated. */
object F {
${entries.join('\n')}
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

function emitTatemono(out: Out, kotlinRoot: string, u: Routing, target: KtTarget, warnings: string[]): void {
  const t = u.tatemono
  const slug = t.meta.name
  const kt = t.nativeToolkits!.kt!
  const pkg = `tat.${u.id}`
  const dir = `${kotlinRoot}/tat/${u.id}`
  const pages = kt.pages.filter(p => !p.targets || p.targets.includes(target))
  const layouts = kt.layouts.filter(l => !l.targets || l.targets.includes(target))
  const used = new Set<string>()
  const put = (name: string, content: string) => {
    let file = name
    if (used.has(file)) throw new Error(`[${slug}] two kt blocks produce the same file ${file}`)
    used.add(file)
    out.text(`${dir}/${file}`, content)
  }

  // Layouts
  const layoutSigs = new Map<string, KtParam[]>()
  for (const l of layouts) {
    const P = toPascal(l.name)
    const sig = findFunction(l.raw, `${P}Layout`)
    if (!sig) throw new Error(`[${slug}] layout "${l.name}" must define a @Composable fun ${P}Layout(...)`)
    layoutSigs.set(l.name, sig)
    put(`${P}Layout.kt`, fileHeader(pkg, l.raw))
  }

  // Components
  for (const c of kt.components) {
    const base = toPascal(c.name ?? 'Components')
    if (c.files && c.files.length > 0) {
      if (c.preamble && c.preamble.trim()) put(`${base}Shared.kt`, fileHeader(pkg, c.preamble))
      for (const f of c.files) {
        const fname = f.name.replace(/[\\/]/g, '_')
        put(/\.kt$/i.test(fname) ? fname : `${fname}.kt`, fileHeader(pkg, f.raw))
      }
    } else {
      put(`${base}Components.kt`, fileHeader(pkg, c.raw))
    }
  }

  // Styles, animation, scripts
  if (kt.styleGlobal) put('Style.kt', fileHeader(pkg, kt.styleGlobal.raw))
  for (const s of kt.styles) put(`Style${toPascal(s.name ?? 'Extra')}.kt`, fileHeader(pkg, s.raw))
  if (kt.animation) put('Animation.kt', fileHeader(pkg, kt.animation.raw))
  if (kt.script) put('Script.kt', fileHeader(pkg, kt.script.raw))
  for (const s of kt.scripts) put(`Script${toPascal(s.name ?? 'Extra')}.kt`, fileHeader(pkg, s.raw))

  // Error screens
  let notFoundSig: KtParam[] | null = null
  let errorSig: KtParam[] | null = null
  for (const e of kt.errorHandlers) {
    if (e.type === '404') {
      notFoundSig = findFunction(e.raw, 'NotFoundScreen')
      if (!notFoundSig) throw new Error(`[${slug}] the 404 block must define a @Composable fun NotFoundScreen(...)`)
      put('NotFound.kt', fileHeader(pkg, e.raw))
    } else {
      errorSig = findFunction(e.raw, 'ErrorScreen')
      if (!errorSig) throw new Error(`[${slug}] the 500 block must define a @Composable fun ErrorScreen(...)`)
      put('ErrorScreen.kt', fileHeader(pkg, e.raw))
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
    const sig = findFunction(p.raw, `${P}Screen`)
    if (!sig) throw new Error(`[${slug}] page "${p.name}" must define a @Composable fun ${P}Screen(...)`)
    put(`${P}Screen.kt`, fileHeader(pkg, p.raw))
    const args = injectArgs(`[${slug}] ${P}Screen`, sig)
    const decl = parsePageLayoutDecl(p.layout)

    let inner = `${P}Screen(${args.join(', ')})`
    const layoutName = decl.layout && decl.layout !== 'default' ? decl.layout : undefined
    const defaultLayout = layouts.find(l => l.name === 'default')
    const wanted = layoutName ?? (defaultLayout ? 'default' : undefined)
    if (wanted) {
      if (!layouts.some(l => l.name === wanted)) {
        warnings.push(`[${slug}] page "${p.name}" asks for layout "${wanted}" but no kt layout block has that name; the page is drawn without a layout.`)
      } else {
        const chain = chainOf(wanted)
        for (const name of [...chain].reverse()) {
          const L = toPascal(name)
          const largs = injectArgs(`[${slug}] ${L}Layout`, layoutSigs.get(name) ?? [], { contentParam: true })
          inner = `${L}Layout(${largs.join(', ')}) { ${inner} }`
        }
      }
    }
    const screen = screenMeta(t, p.name, target === 'android' ? 'mobile' : 'desktop')
    if (screen.header) {
      const args = [
        kotlinString(screen.icon ? `${screen.icon} ${screen.title}` : screen.title!),
        ...(screen.subtitle !== undefined ? [`subtitle = ${kotlinString(screen.subtitle)}`] : []),
        ...(screen.color ? [`background = androidx.compose.ui.graphics.Color(0xFF${screen.color.slice(1)})`, `foreground = androidx.compose.ui.graphics.Color(0xFF${screen.textColor!.slice(1)})`] : []),
        'canGoBack = nav.canGoBack',
        'onBack = { nav.back() }',
      ]
      inner = `ArkzenScreenHeader(${args.join(', ')}) { ${inner} }`
    } else if (screen.title !== undefined) {
      inner = `ArkzenScreenTitle(${kotlinString(screen.title)}) { ${inner} }`
    }
    if (decl.guard === 'auth') inner = `ArkzenAuthGuard(auth, nav, ${kotlinString(loginPath)}) { ${inner} }`
    if (decl.guard === 'guest') inner = `ArkzenGuestGuard(auth, nav, ${kotlinString(homePath)}, guestOnly = ${t.meta.auth ? 'true' : 'false'}) { ${inner} }`

    routeCode.push(`        ArkzenRoute(${kotlinString(`/${slug}/${p.name}`)}) { nav ->
            val api = Arkzen.api(slug)
            val auth = Arkzen.auth(slug)
            ${inner}
        },`)
  }

  const hasIndex = pages.some(p => p.name === 'index')
  const redirects: string[] = []
  if (!hasIndex) {
    const target0 = t.meta.auth ? (firstGuest ?? firstAuth ?? pages[0]) : (firstAuth ?? firstGuest ?? pages[0])
    redirects.push(`${kotlinString(`/${slug}`)} to ${kotlinString(`/${slug}/${target0.name}`)}`)
  } else {
    redirects.push(`${kotlinString(`/${slug}`)} to ${kotlinString(`/${slug}/index`)}`)
  }

  const nf = notFoundSig
    ? `{ nav ->\n            val api = Arkzen.api(slug)\n            val auth = Arkzen.auth(slug)\n            NotFoundScreen(${injectArgs(`[${slug}] NotFoundScreen`, notFoundSig).join(', ')})\n        }`
    : 'null'
  const er = errorSig
    ? `{ nav, reset ->\n            val api = Arkzen.api(slug)\n            val auth = Arkzen.auth(slug)\n            ErrorScreen(${injectArgs(`[${slug}] ErrorScreen`, errorSig, { reset: true }).join(', ')})\n        }`
    : 'null'

  const metas = pages.map(p => screenMeta(t, p.name, target === 'android' ? 'mobile' : 'desktop'))
  if (metas.some(m => m.header)) {
    put('ScreenHeader.kt', fileHeader(pkg, `import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

/** Top bar for pages with a meta:native:page header. */
@Composable
fun ArkzenScreenHeader(
    title: String,
    subtitle: String? = null,
    background: Color = Color.Transparent,
    foreground: Color = Color.Unspecified,
    canGoBack: Boolean = false,
    onBack: () -> Unit = {},
    content: @Composable () -> Unit,
) {
    Column {
        Row(Modifier.fillMaxWidth().background(background).padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
            if (canGoBack) TextButton(onClick = onBack) { Text("‹ Back", color = foreground) }
            Column(Modifier.padding(horizontal = 8.dp)) {
                Text(title, style = MaterialTheme.typography.titleLarge, color = foreground)
                if (subtitle != null) Text(subtitle, style = MaterialTheme.typography.bodySmall, color = foreground)
            }
        }
        Box(Modifier.weight(1f)) { content() }
    }
}
`))
  }
  if (metas.some(m => m.title !== undefined && !m.header)) {
    // Android shows the activity title in the app switcher; desktop sets the window title
    put('ScreenTitle.kt', fileHeader(pkg, target === 'android'
      ? `import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.ui.platform.LocalContext

@Composable
fun ArkzenScreenTitle(title: String, content: @Composable () -> Unit) {
    val activity = LocalContext.current as? android.app.Activity
    SideEffect { activity?.title = title }
    content()
}
`
      : `import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect

@Composable
fun ArkzenScreenTitle(title: String, content: @Composable () -> Unit) {
    DisposableEffect(title) {
        val window = java.awt.Window.getWindows().filterIsInstance<java.awt.Frame>().firstOrNull { it.isShowing }
        val before = window?.title
        window?.title = title
        onDispose { if (before != null) window?.title = before }
    }
    content()
}
`))
  }

  put('Routes.kt', `package ${pkg}

import arkzen.*
import androidx.compose.runtime.Composable

private const val slug = ${kotlinString(slug)}

/** Routes of the tatemono "${slug}". Generated; change the pages in the tatemono. */
val Tatemono = ArkzenTatemono(
    slug = slug,
    routes = listOf(
${routeCode.join('\n')}
    ),
    redirects = mapOf(${redirects.join(', ')}),
    notFound = ${nf},
    error = ${er},
)
`)
}

// ─── Entry points ────────────────────────────────────────────────────────────

function emitAndroidShell(
  out: Out, kotlinRoot: string, usable: Routing[], metas: KtNativeMeta[],
  ctx: { applicationId: string; label: string; firstAndroid: NonNullable<KtNativeMeta['android']> },
  warnings: string[],
): void {
  const a = ctx.firstAndroid
  const pkgPath = ctx.applicationId.replace(/\./g, '/')
  out.text(`${kotlinRoot}/${pkgPath}/MainActivity.kt`, render(readTemplate('android/MainActivity.kt.tpl'), { APPLICATION_ID: ctx.applicationId }))

  const perms = Array.from(new Set((a.permissions ?? []).map(p => (p.includes('.') ? p : `android.permission.${p}`))))
    .filter(p => p !== 'android.permission.INTERNET')
  const permLines = perms.map(p => `    <uses-permission android:name="${xmlEscape(p)}" />\n`).join('')

  // icon: a PNG next to the tatemono
  let iconAttr = ''
  if (a.icon) {
    const owner = usable.find((_, i) => metas[i].android === a)?.tatemono ?? usable[0].tatemono
    const iconPath = path.resolve(path.dirname(owner.filePath), a.icon)
    if (/\.png$/i.test(iconPath) && fs.existsSync(iconPath)) {
      out.binary('app/src/main/res/mipmap-xxxhdpi/ic_launcher.png', fs.readFileSync(iconPath))
      iconAttr = '        android:icon="@mipmap/ic_launcher"\n'
    } else {
      warnings.push(`meta:native android.icon "${a.icon}" is not an existing .png file next to the tatemono; the default launcher icon is used.`)
    }
  }
  const orientation = a.orientation === 'portrait' ? 'portrait' : a.orientation === 'landscape' ? 'landscape' : null
  const orientationAttr = orientation ? `            android:screenOrientation="${orientation}"\n` : ''

  out.text('app/src/main/AndroidManifest.xml', render(readTemplate('android/AndroidManifest.xml.tpl'), {
    PERMISSIONS: permLines,
    LABEL: xmlEscape(ctx.label),
    ICON: iconAttr,
    ORIENTATION: orientationAttr,
  }))

  const style = (a.status_bar_style ?? '').toLowerCase()
  const lightStatusBar = style === 'dark' || style === 'dark-content'
  const splashBg = a.splash?.background_color ? parseHex(a.splash.background_color) : null
  if (a.splash?.image) warnings.push('meta:native android.splash.image is not supported; only splash.background_color is used.')
  out.text('app/src/main/res/values/themes.xml', render(readTemplate('android/themes.xml.tpl'), { LIGHT_STATUS_BAR: lightStatusBar ? 'true' : 'false' }))
  out.text('app/src/main/res/values/colors.xml', render(readTemplate('android/colors.xml.tpl'), {
    WINDOW_BACKGROUND: splashBg ? `#${splashBg.argb}` : '#FFFFFFFF',
  }))
}

function emitDesktopMain(out: Out, kotlinRoot: string, usable: Routing[], label: string, hasFrame: boolean, warnings: string[]): void {
  const win = usable.map(u => u.tatemono.desktopConfig?.window).find(Boolean) ?? {}
  if (win.fullscreenable !== undefined) warnings.push('desktop:config window.fullscreenable is not supported by Compose Desktop and was ignored.')
  const width = win.width ?? 1100
  const height = win.height ?? 760
  const title = win.title ?? label
  out.text(`${kotlinRoot}/Main.kt`, `import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Window
import androidx.compose.ui.window.application
import androidx.compose.ui.window.rememberWindowState
import arkzen.ArkzenApp

/** Window settings come from @arkzen:desktop:config. Generated; do not edit. */
fun main() = application {
    val state = rememberWindowState(width = ${width}.dp, height = ${height}.dp)
    Window(
        onCloseRequest = ::exitApplication,
        title = ${kotlinString(title)},
        state = state,
        resizable = ${win.resizable === false ? 'false' : 'true'},
    ) {
${win.min_width || win.min_height ? `        window.minimumSize = java.awt.Dimension(${win.min_width ?? 0}, ${win.min_height ?? 0})\n` : ''}${hasFrame ? '        frame(this, this@application)\n' : ''}        ArkzenApp()
    }
}
`)
}

function readme(target: KtTarget, name: string, url: string, tatemonos: string[]): string {
  const android = target === 'android'
  return `# ${name}

Generated by Arkzen (${target}). Do not edit the generated files; change the tatemono and generate again.

Tatemonos: ${tatemonos.join(', ')}

## Run

${android
    ? `Needs JDK 17 or newer and the Android SDK (set \`sdk.dir\` in local.properties or ANDROID_HOME).

\`\`\`
./gradlew :app:installDebug
\`\`\`

The backend address is a build setting (default \`${url}\`, which is the host machine seen from the Android emulator):

\`\`\`
./gradlew :app:installDebug -ParkzenBackendUrl=http://192.168.1.10:8000
\`\`\`

Plain http is allowed by default so a local backend works. For a release build over https only, pass \`-ParkzenCleartext=false\`.`
    : `Needs JDK 17 or newer.

\`\`\`
./gradlew :app:run
\`\`\`

The backend address is \`${url}\` unless the ARKZEN_BACKEND_URL variable is set when the app starts.

Installers: \`./gradlew :app:packageDistributionForCurrentOS\`.`}

Versions of Kotlin, Compose and the Android Gradle plugin are pinned in the Gradle files (engine/shared/arkzen/native-kt/versions.ts).
This project was generated without a Gradle build to check it; if a version does not resolve, change it there and generate again.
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
    if (rel === 'gradlew') fs.chmodSync(abs, 0o755)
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
        if (entry.name === 'build' || entry.name === '.gradle') continue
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

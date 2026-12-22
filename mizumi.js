#!/usr/bin/env node

// ============================================================
//  みずみ CLI — PLUFF
//  Interactive prompt selector + direct command mode
//  Usage:
//    node mizumi.js              ← interactive picker
//    node mizumi.js start        ← start engine


//    node mizumi.js setup
//    node mizumi.js export <name>
//    node mizumi.js export dino-runner unity
//    node mizumi.js export unreal-scene-starter unreal
//    node mizumi.js export ext-tab-notes extension   ← Chrome extension (.zip + unpacked folder)
//    node mizumi.js export os-tiny-kernel os --arch=x86_64   ← kernel, bootloader, firmware, distro or host driver (engine/os)
//    node mizumi.js export <name> --backend=none   ← frontend only, no backend
//    node mizumi.js export <name> <stack> --openapi ← also write openapi.json + Swagger UI page
//    node mizumi.js openapi <name>  ← generate OpenAPI docs only → projects/openapi/<name>/
//    node mizumi.js web <stack>  ← switch web stack
//    node mizumi.js app <stack>  ← switch app stack
//    node mizumi.js desktop <stack> ← switch desktop stack
//    node mizumi.js backend <name> ← switch active backend (laravel, express, fastapi, spring-boot, aspnet, go, rust)
//    node mizumi.js deps         ← install / uninstall stack and package-builder dependencies
//    node mizumi.js stack        ← show active web + app + desktop stack + backend + database
//    node mizumi.js stacks       ← list all stacks
//    node mizumi.js modules      ← list registered tatemonos
//    node mizumi.js new <name>   ← create a hand-written tatemono from a template
//    node mizumi.js block        ← add a DSL block (with backend variant) to a tatemono
//    node mizumi.js check [name] ← lint tatemonos (tag shapes, names, layouts, cross-references)
//    node mizumi.js ai           ← Pluffy AI (checkbox options, then your app idea)
//    node mizumi.js scan         ← scan tatemonos into training data
//    node mizumi.js chat         ← open the Pluffy chat window (Electron)
//    node mizumi.js tui          ← Pluffy TUI: the GUI's menu in the terminal, with falling petals
//    node mizumi.js bridge       ← let the Pluffy phone app control this computer (prints a pairing PIN)
// ============================================================

import { execFileSync, spawn } from 'node:child_process'
import readline from 'node:readline'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { supportsDocker, dockerRejectionMessage } from './export-docker.js'
import { tauriWebSupport, TAURI_WEB_STACKS } from './engine/frontend/tauri/web-stacks.mjs'
import { cmdNew as scaffoldNew, cmdBlock as scaffoldBlock, cmdCheck as scaffoldCheck } from './scaffold.js'

const ROOT_DIR  = path.dirname(fileURLToPath(import.meta.url))
const JSON_PATH = path.join(ROOT_DIR, 'arkzen.json')
const TATEMONOS_DIR = path.join(ROOT_DIR, 'tatemonos')

// ─── KAOMOJI POOL ─────────────────────────────────────────────
const KAOMOJI_BANNER  = ['(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧','(｡◕‿◕｡)','(*＾▽＾)／','(ﾉ´ヮ`)ﾉ*: ･ﾟ','٩(◕‿◕｡)۶','(づ｡◕‿‿◕｡)づ','✧ヽ(◕ヮ◕ヽ)','(ง •̀_•́)ง']
const KAOMOJI_SUCCESS = ['(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧','٩(◕‿◕｡)۶','(*＾▽＾)／','(づ｡◕‿‿◕｡)づ']
const KAOMOJI_ERROR   = ['(╥﹏╥)','(；一_一)','(>_<)','｡ﾟ(ﾟ´Д｀ﾟ)ﾟ｡']
const KAOMOJI_WAIT    = ['(￣▽￣)ノ','(・・;)','(＞﹏＜)','(・_・;)']
const pick = arr => arr[Math.floor(Math.random() * arr.length)]

// ─── COLORS ───────────────────────────────────────────────────
const c = {
  reset:'\x1b[0m', bold:'\x1b[1m', dim:'\x1b[2m',
  cyan:'\x1b[36m', magenta:'\x1b[35m', yellow:'\x1b[33m',
  green:'\x1b[32m', red:'\x1b[31m', blue:'\x1b[34m',
  white:'\x1b[97m', gray:'\x1b[90m',
}
const paint = (color, str) => `${color}${str}${c.reset}`

// ─── LOGGING ──────────────────────────────────────────────────
const log     = msg => console.log(`  ${paint(c.cyan,    '✦')} ${msg}`)
const success = msg => console.log(`  ${paint(c.green,   '✓')} ${msg} ${paint(c.gray, pick(KAOMOJI_SUCCESS))}`)
const error   = msg => console.log(`  ${paint(c.red,     '✗')} ${msg} ${paint(c.gray, pick(KAOMOJI_ERROR))}`)
const warn    = msg => console.log(`  ${paint(c.yellow,  '⚠')} ${msg}`)
const info    = msg => console.log(`  ${paint(c.gray,    '·')} ${msg}`)
const divider = ()  => console.log(`\n${paint(c.gray, '  ' + '─'.repeat(46))}\n`)

// ─── ARKZEN.JSON ──────────────────────────────────────────────
function readConfig() {
  try { return JSON.parse(fs.readFileSync(JSON_PATH, 'utf-8')) }
  catch { return { engine: '?', activeStack: 'nextjs', activeAppStack: 'expo', activeDesktopStack: null, activeBackend: 'laravel', modules: [], stacks: {} } }
}
function writeConfig(config) {
  fs.writeFileSync(JSON_PATH, JSON.stringify(config, null, 2), 'utf-8')
}

function discoverTatemonos(config) {
  if (!fs.existsSync(TATEMONOS_DIR)) return []
  const registry = new Map((config.modules ?? []).map(module => [module.name, module]))
  return fs.readdirSync(TATEMONOS_DIR, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => {
      const sourcePath = path.join(TATEMONOS_DIR, entry.name, 'core.tsx')
      if (!fs.existsSync(sourcePath)) return null
      const registered = registry.get(entry.name)
      const source = fs.readFileSync(sourcePath, 'utf8')
      const declaredPages = [...source.matchAll(/@arkzen:web:page:([a-zA-Z0-9_-]+)/g)]
        .map(match => match[1])
        .filter(page => !['layout', 'end'].includes(page))
      let generatedPages = []
      if (config.activeStack === 'nextjs') {
        const routeRoot = path.join(ROOT_DIR, 'engine', 'frontend', 'nextjs', 'app', entry.name)
        if (fs.existsSync(path.join(routeRoot, 'page.tsx')) || fs.existsSync(path.join(routeRoot, 'page.js'))) generatedPages.push('index')
        if (fs.existsSync(routeRoot)) {
          generatedPages.push(...fs.readdirSync(routeRoot, { withFileTypes: true })
            .filter(route => route.isDirectory())
            .filter(route => fs.existsSync(path.join(routeRoot, route.name, 'page.tsx')) || fs.existsSync(path.join(routeRoot, route.name, 'page.js')))
            .map(route => route.name))
        }
      }
      const pages = declaredPages.length > 0
        ? [...new Set(declaredPages)]
        : registered?.pages ?? (generatedPages.length > 0 ? [...new Set(generatedPages)] : ['index'])
      return {
        ...registered,
        name: entry.name,
        status: 'active',
        filePath: `tatemonos/${entry.name}/core.tsx`,
        pages,
        auth: registered?.auth ?? false,
      }
    })
    .filter(Boolean)
    .sort((a, b) => a.name.localeCompare(b.name))
}

// ─── STACKS ───────────────────────────────────────────────────
const WEB_STACKS = {
  'nextjs':         'engine/frontend/nextjs',
  'react-vite':     'engine/frontend/react-vite',
  'react-inertia':  'engine/frontend/react-inertia',
  'astro':          'engine/frontend/astro',
  'tanstack-start': 'engine/frontend/tanstack-start',
  'vue':            'engine/frontend/vue',
  'vue-inertia':    'engine/frontend/vue-inertia',
  'svelte':         'engine/frontend/svelte',
  'angular':        'engine/frontend/angular',
  'nuxt':           'engine/frontend/nuxt',
  'sveltekit':      'engine/frontend/sveltekit',
}
// Laravel monolith web stacks: the backend is always laravel-inertia.
const INERTIA_STACKS = ['react-inertia', 'vue-inertia']
const APP_STACKS = {
  'expo':         'engine/frontend/expo',
  'react-native': 'engine/frontend/react-native',
  'lynx':         'engine/frontend/lynx',
  'android':      'engine/frontend/android',
  'flutter':      'engine/frontend/flutter',
  'ios':          'engine/frontend/ios',
}
const DESKTOP_STACKS = {
  'tauri':    'engine/frontend/tauri',
  'electron': 'engine/frontend/electron',
  'compose-desktop': 'engine/frontend/compose-desktop',
  'flutter': 'engine/frontend/flutter',
  'macos':   'engine/frontend/macos',
}
const EXTENSION_STACKS = {
  'wxt': 'engine/frontend/wxt',
}
const WEB_LABELS = {
  'nextjs':         'Next.js',
  'react-vite':     'React + Vite',
  'react-inertia':  'React + Inertia (Laravel monolith)',
  'astro':          'Astro',
  'tanstack-start': 'TanStack Start',
  'vue':            'Vue + Vite',
  'vue-inertia':    'Vue + Inertia (Laravel monolith)',
  'svelte':         'Svelte + Vite',
  'angular':        'Angular',
  'nuxt':           'Nuxt',
  'sveltekit':      'SvelteKit',
}
const APP_LABELS = {
  'expo':         'Expo (SDK 58, Expo Go)',
  'react-native': 'React Native (bare)',
  'lynx':         'Lynx (Rspeedy / ReactLynx)',
  'android':      'Android (Kotlin, Jetpack Compose, Gradle project)',
  'flutter':      'Flutter (Dart; Android, iOS, Windows, macOS, Linux)',
  'ios':          'iOS (Swift, SwiftUI, Xcode project; needs a Mac to build)',
}
const DESKTOP_LABELS = {
  'tauri':    'Tauri desktop (wraps the running web stack)',
  'electron': 'Electron desktop (wraps the running web stack)',
  'compose-desktop': 'Compose Desktop (Kotlin, Gradle project, no web wrap)',
  'flutter': 'Flutter desktop (Dart; the same project as the flutter app stack, no web wrap)',
  'macos':   'macOS (Swift, SwiftUI, Xcode project, no web wrap; needs a Mac to build)',
}
const EXTENSION_LABELS = {
  'wxt': 'WXT browser extension toolchain',
}
function listGodotTatemonoNames() {
  if (!fs.existsSync(TATEMONOS_DIR)) return []
  return fs.readdirSync(TATEMONOS_DIR, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .filter(entry => {
      const corePath = path.join(TATEMONOS_DIR, entry.name, 'core.tsx')
      return fs.existsSync(corePath) && fs.readFileSync(corePath, 'utf8').includes('/* @arkzen:godot:project')
    })
    .map(entry => entry.name)
}
function listUnityTatemonoNames() {
  if (!fs.existsSync(TATEMONOS_DIR)) return []
  return fs.readdirSync(TATEMONOS_DIR, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .filter(entry => {
      const corePath = path.join(TATEMONOS_DIR, entry.name, 'core.tsx')
      return fs.existsSync(corePath) && fs.readFileSync(corePath, 'utf8').includes('/* @arkzen:unity:project')
    })
    .map(entry => entry.name)
}
function listUnrealTatemonoNames() {
  if (!fs.existsSync(TATEMONOS_DIR)) return []
  return fs.readdirSync(TATEMONOS_DIR, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .filter(entry => {
      const corePath = path.join(TATEMONOS_DIR, entry.name, 'core.tsx')
      return fs.existsSync(corePath) && fs.readFileSync(corePath, 'utf8').includes('/* @arkzen:unreal:project')
    })
    .map(entry => entry.name)
}
function listExtensionTatemonoNames() {
  if (!fs.existsSync(TATEMONOS_DIR)) return []
  return fs.readdirSync(TATEMONOS_DIR, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .filter(entry => {
      const corePath = path.join(TATEMONOS_DIR, entry.name, 'core.tsx')
      return fs.existsSync(corePath) && fs.readFileSync(corePath, 'utf8').includes('/* @arkzen:ext:project')
    })
    .map(entry => entry.name)
}
// Tatemonos that describe a package (an @arkzen:pkg:project block): the export wizard offers "Package" for them.
function listPackageTatemonoNames() {
  const dir = path.join(ROOT_DIR, 'tatemonos')
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter(d => d.isDirectory())
    .filter(d => {
      const file = path.join(dir, d.name, 'core.tsx')
      return fs.existsSync(file) && /@arkzen:pkg:project\b/.test(fs.readFileSync(file, 'utf8'))
    })
    .map(d => d.name)
}

// Tatemonos that describe an operating system project (an @arkzen:os:project block): the export wizard offers "Operating system".
function listOsTatemonoNames() {
  const dir = path.join(ROOT_DIR, 'tatemonos')
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter(d => d.isDirectory())
    .filter(d => {
      const file = path.join(dir, d.name, 'core.tsx')
      return fs.existsSync(file) && /@arkzen:os:project\b/.test(fs.readFileSync(file, 'utf8'))
    })
    .map(d => d.name)
}
function runOsCli(cliArgs) {
  const child = spawn(process.execPath, [path.join(ROOT_DIR, 'engine', 'os', 'bin.js'), ...cliArgs], { cwd: ROOT_DIR, stdio: 'inherit' })
  child.on('exit', code => { process.exitCode = code ?? 1 })
}

function listTerminalTatemonoNames() {
  const dir = path.join(ROOT_DIR, 'tatemonos')
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter(d => d.isDirectory())
    .filter(d => {
      const file = path.join(dir, d.name, 'core.tsx')
      return fs.existsSync(file) && /@arkzen:term:project\b/.test(fs.readFileSync(file, 'utf8'))
    })
    .map(d => d.name)
}

// Backends that setup.js / deps know how to install today.
const BACKEND_STACKS = {
  'laravel':         'engine/backend/laravel',
  'laravel-inertia': 'engine/backend/laravel-inertia',
  'express':         'engine/backend/express',
  'fastapi':         'engine/backend/fastapi',
  'aspnet':          'engine/backend/aspnet',
  'spring-boot':     'engine/backend/spring-boot',
  'go':              'engine/backend/go',
  'rust':            'engine/backend/rust',
}
// Backends you can select as the active one (arkzen.json "activeBackend").
// `variant` is the DSL block suffix the backend reads (names not final, see TEMP_PLUFF_FEATURE_PLAN.md).
// laravel-inertia is not listed: it is forced whenever the web stack is react-inertia or vue-inertia.
const BACKEND_TARGETS = {
  'laravel':     { dir: 'engine/backend/laravel',     variant: 'php',  label: 'Laravel (PHP), reference backend' },
  'express':     { dir: 'engine/backend/express',     variant: 'ts',   label: 'Express (TypeScript)' },
  'fastapi':     { dir: 'engine/backend/fastapi',     variant: 'py',   label: 'FastAPI (Python)' },
  'spring-boot': { dir: 'engine/backend/spring-boot', variant: 'java', label: 'Spring Boot (Java)' },
  'aspnet':      { dir: 'engine/backend/aspnet',      variant: 'cs',   label: 'ASP.NET Core (C#)' },
  'go':          { dir: 'engine/backend/go',          variant: 'go',   label: 'Go (Chi)' },
  'rust':        { dir: 'engine/backend/rust',        variant: 'rs',   label: 'Rust (Axum)' },
}
const BACKEND_ALIASES = {
  php: 'laravel', node: 'express', ts: 'express', spring: 'spring-boot', java: 'spring-boot',
  'asp.net': 'aspnet', dotnet: 'aspnet', csharp: 'aspnet', cs: 'aspnet',
  golang: 'go', rs: 'rust', rustlang: 'rust',
}
const BACKEND_LABELS = {
  'laravel':         'Laravel backend (API for web stacks)',
  'laravel-inertia': 'Laravel + Inertia backend (react-inertia, vue-inertia)',
  'express':         BACKEND_TARGETS['express'].label,
  'fastapi':         BACKEND_TARGETS['fastapi'].label,
  'spring-boot':     BACKEND_TARGETS['spring-boot'].label,
  'aspnet':          BACKEND_TARGETS['aspnet'].label,
  'go':              BACKEND_TARGETS['go'].label,
  'rust':            BACKEND_TARGETS['rust'].label,
}
const DATABASES = {
  'sqlite': 'SQLite (one .sqlite file per tatemono)',
  'pgsql':  'PostgreSQL (one database per tatemono)',
}
const DB_ALIASES = { sqlite: 'sqlite', pgsql: 'pgsql', postgres: 'pgsql', postgresql: 'pgsql', pg: 'pgsql' }
// Effective backend: the Inertia stacks force laravel-inertia, otherwise arkzen.json "activeBackend" (default laravel).
const resolveBackend = config =>
  INERTIA_STACKS.includes(config.activeStack ?? 'nextjs')
    ? 'laravel-inertia'
    : (BACKEND_TARGETS[config.activeBackend] ? config.activeBackend : 'laravel')
const backendVariant = name => name === 'laravel-inertia' ? 'php' : (BACKEND_TARGETS[name]?.variant ?? '?')
const backendPath = name => {
  const rel = BACKEND_STACKS[name] ?? BACKEND_TARGETS[name]?.dir
  return rel ? path.join(ROOT_DIR, rel) : null
}
const ALL_STACKS = { ...WEB_STACKS, ...APP_STACKS, ...DESKTOP_STACKS, ...EXTENSION_STACKS, ...BACKEND_STACKS }
const ALL_LABELS = { ...WEB_LABELS, ...APP_LABELS, ...DESKTOP_LABELS, ...EXTENSION_LABELS, ...BACKEND_LABELS }

function stackDir(stack) {
  return ALL_STACKS[stack] ? path.join(ROOT_DIR, ALL_STACKS[stack]) : null
}

function isBackendBuilt(name) {
  const dir = backendPath(name)
  return !!(dir && fs.existsSync(dir))
}

function isBackendInstalled(name) {
  const dir = backendPath(name)
  if (!dir || !fs.existsSync(dir)) return false
  if (name === 'laravel' || name === 'laravel-inertia') return fs.existsSync(path.join(dir, 'vendor', 'autoload.php'))
  if (name === 'express') return fs.existsSync(path.join(dir, 'node_modules', 'tsx', 'dist', 'cli.mjs')) &&
    fs.existsSync(path.join(dir, 'node_modules', 'better-sqlite3', 'build', 'Release', 'better_sqlite3.node'))
  if (name === 'fastapi') return fs.existsSync(path.join(dir, '.venv', process.platform === 'win32' ? 'Scripts' : 'bin',
    process.platform === 'win32' ? 'python.exe' : 'python'))
  if (name === 'aspnet') return fs.existsSync(path.join(dir, 'obj', 'project.assets.json'))
  if (name === 'spring-boot') return fs.existsSync(path.join(dir, 'target', 'classpath.txt'))
  if (name === 'go') return fs.existsSync(path.join(dir, 'go.sum'))
  if (name === 'rust') return fs.existsSync(path.join(dir, 'Cargo.lock'))
  return true
}

function isStackInstalled(stack) {
  if (BACKEND_STACKS[stack]) return isBackendInstalled(stack)
  const dir = stackDir(stack)
  if (stack === 'wxt') {
    return !!dir &&
      fs.existsSync(path.join(dir, 'node_modules', 'wxt', 'bin', 'wxt.mjs')) &&
      fs.existsSync(path.join(dir, 'node_modules', 'tsx', 'dist', 'cli.mjs')) &&
      fs.existsSync(path.join(dir, 'node_modules', 'vite', 'package.json'))
  }
  return !!(dir && fs.existsSync(path.join(dir, 'node_modules')))
}

function hintIfMissing(stack) {
  if (!stack || stack === 'none' || isStackInstalled(stack)) return
  info(`${BACKEND_TARGETS[stack] ? 'Backend dependencies' : 'node_modules'} missing for ${stack}`)
  info(`Install: node mizumi.js deps install ${stack}`)
}

function runSetup(args, extraEnv = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, ['setup.js', ...args], { cwd: ROOT_DIR, stdio: 'inherit', env: { ...process.env, ...extraEnv } })
    child.on('exit', code => resolve(code ?? 1))
  })
}

// ─── BANNER ───────────────────────────────────────────────────
function printBanner() {
  const config   = readConfig()
  const webStack = config.activeStack    ?? 'nextjs'
  const appStack = config.activeAppStack ?? 'none'
  const deskStack = config.activeDesktopStack ?? 'none'
  const mods     = (config.modules ?? []).length
  const emoji    = pick(KAOMOJI_BANNER)

  console.log()
  console.log(paint(c.magenta, '  ╔══════════════════════════════════════════╗'))
  console.log(paint(c.magenta, '  ║') + paint(c.bold + c.white, '       ✦ アークゼン エンジン ✦            ') + paint(c.magenta, '║'))
  console.log(paint(c.magenta, '  ║') + paint(c.cyan,           `         みずみ CLI  v${config.engine ?? '1.0.0'}              `) + paint(c.magenta, '║'))
  console.log(paint(c.magenta, '  ╚══════════════════════════════════════════╝'))
  console.log()
  console.log(`  ${paint(c.gray, 'Web スタック:')}  ${paint(c.cyan + c.bold, webStack)}  ${paint(c.gray, WEB_LABELS[webStack] ?? '')}`)
  console.log(`  ${paint(c.gray, 'App スタック:')}  ${paint(c.green + c.bold, appStack)}  ${paint(c.gray, APP_LABELS[appStack] ?? '')}`)
  console.log(`  ${paint(c.gray, 'Desktop:')}       ${paint(c.magenta + c.bold, deskStack)}  ${paint(c.gray, DESKTOP_LABELS[deskStack] ?? '')}`)
  const backend = resolveBackend(config)
  const backendNote = !isBackendBuilt(backend) ? paint(c.red, '  (not built)') : (isBackendInstalled(backend) ? '' : paint(c.red, '  (deps missing)'))
  console.log(`  ${paint(c.gray, 'Backend:')}       ${paint(c.yellow + c.bold, backend)}  ${paint(c.gray, `:${backendVariant(backend)}`)}${backendNote}`)
  console.log(`  ${paint(c.gray, 'Database:')}      ${paint(c.cyan + c.bold, config.activeDatabase ?? 'sqlite')}  ${paint(c.gray, DATABASES[config.activeDatabase ?? 'sqlite'] ?? '')}`)
  console.log(`  ${paint(c.gray, 'モジュール:')}    ${paint(c.yellow, String(mods))} tatemonos`)
  console.log(`  ${paint(c.gray, emoji)}`)
  console.log()
}

// ─── PICKER ───────────────────────────────────────────────────
async function picker(question, options) {
  return new Promise((resolve) => {
    let idx = 0
    const total = options.length
    const LINES = total + 1

    const buildBlock = () => {
      const lines = []
      lines.push(`  ${paint(c.cyan + c.bold, '◆')} ${paint(c.white, question)}`)
      options.forEach((opt, i) => {
        const selected = i === idx
        const bullet   = selected ? paint(c.magenta + c.bold, '●') : paint(c.gray, '○')
        const label    = selected ? paint(c.white + c.bold, opt.label) : paint(c.gray, opt.label)
        const sub      = opt.sub ? paint(c.gray, `  ${opt.sub}`) : ''
        lines.push(`  ${bullet} ${label}${sub}`)
      })
      return lines
    }

    const firstDraw = () => buildBlock().forEach(line => process.stdout.write(line + '\n'))
    const redraw    = () => {
      process.stdout.write(`\x1b[${LINES}A`)
      buildBlock().forEach(line => process.stdout.write(`\x1b[2K${line}\n`))
    }

    const rl = readline.createInterface({ input: process.stdin })
    process.stdin.setRawMode(true)
    process.stdin.resume()
    process.stdin.setEncoding('utf8')
    firstDraw()

    process.stdin.on('data', function handler(key) {
      if      (key === '\u001b[A' || key === '\u001b[D') { idx = (idx - 1 + total) % total; redraw() }
      else if (key === '\u001b[B' || key === '\u001b[C') { idx = (idx + 1) % total; redraw() }
      else if (key === '\r' || key === '\n' || key === ' ') {
        process.stdin.removeListener('data', handler)
        process.stdin.setRawMode(false)
        rl.close()
        console.log()
        resolve(options[idx])
      } else if (key === '\u0003') {
        process.stdin.removeListener('data', handler)
        process.stdin.setRawMode(false)
        rl.close()
        console.log()
        console.log(`  ${paint(c.gray, 'またね！ (Bye!) (￣▽￣)ノ')}`)
        console.log()
        process.exit(0)
      }
    })
  })
}

// Multi-select: ↑/↓ move, SPACE toggles, ENTER confirms. Returns array of selected values.
async function checkboxPicker(question, options) {
  return new Promise((resolve) => {
    let idx = 0
    const total = options.length
    const LINES = total + 2
    const checked = options.map(o => !!o.checked)

    const buildBlock = () => {
      const lines = []
      lines.push(`  ${paint(c.cyan + c.bold, '◆')} ${paint(c.white, question)}`)
      options.forEach((opt, i) => {
        const here = i === idx
        const box  = checked[i] ? paint(c.green + c.bold, '[x]') : paint(c.gray, '[ ]')
        const ptr  = here ? paint(c.magenta + c.bold, '›') : ' '
        const label = here ? paint(c.white + c.bold, opt.label) : paint(c.gray, opt.label)
        const sub  = opt.sub ? paint(c.gray, `  ${opt.sub}`) : ''
        lines.push(`  ${ptr} ${box} ${label}${sub}`)
      })
      lines.push(`  ${paint(c.gray, '  space = toggle   enter = start')}`)
      return lines
    }

    const firstDraw = () => buildBlock().forEach(line => process.stdout.write(line + '\n'))
    const redraw    = () => {
      process.stdout.write(`\x1b[${LINES}A`)
      buildBlock().forEach(line => process.stdout.write(`\x1b[2K${line}\n`))
    }

    const rl = readline.createInterface({ input: process.stdin })
    process.stdin.setRawMode(true)
    process.stdin.resume()
    process.stdin.setEncoding('utf8')
    firstDraw()

    process.stdin.on('data', function handler(key) {
      if      (key === '\u001b[A') { idx = (idx - 1 + total) % total; redraw() }
      else if (key === '\u001b[B') { idx = (idx + 1) % total; redraw() }
      else if (key === ' ')        { checked[idx] = !checked[idx]; redraw() }
      else if (key === '\r' || key === '\n') {
        process.stdin.removeListener('data', handler)
        process.stdin.setRawMode(false)
        rl.close()
        console.log()
        resolve(options.filter((_, i) => checked[i]).map(o => o.value))
      } else if (key === '\u0003') {
        process.stdin.removeListener('data', handler)
        process.stdin.setRawMode(false)
        rl.close()
        console.log()
        console.log(`  ${paint(c.gray, 'またね！ (Bye!) (￣▽￣)ノ')}`)
        console.log()
        process.exit(0)
      }
    })
  })
}

// "Start engine" from the menu: choose which platforms to activate this run.
async function cmdStartPicker() {
  const config = readConfig()
  const options = [
    { label: 'Web',     sub: config.activeStack ?? 'nextjs',        value: 'web',     checked: true },
  ]
  if (config.activeAppStack)     options.push({ label: 'App',     sub: config.activeAppStack,     value: 'app',     checked: true })
  if (config.activeDesktopStack) options.push({ label: 'Desktop', sub: config.activeDesktopStack, value: 'desktop', checked: true })
  options.push({ label: 'Terminal', sub: 'watch and rebuild terminal tatemonos', value: 'terminal', checked: false })

  divider()
  const picked = await checkboxPicker('どのプラットフォーム？ Which platforms to activate?', options)
  if (picked.length === 0) { warn('Nothing selected — not starting.'); return }
  cmdStart([`--only=${picked.join(',')}`])
}

async function prompt(question, defaultVal = '') {
  return new Promise((resolve) => {
    const rl   = readline.createInterface({ input: process.stdin, output: process.stdout })
    const hint = defaultVal ? paint(c.gray, ` (${defaultVal})`) : ''
    rl.question(`  ${paint(c.cyan, '◆')} ${paint(c.white, question)}${hint}: `, (answer) => {
      rl.close()
      resolve(answer.trim() || defaultVal)
    })
  })
}

function runGit(args, cwd) {
  return execFileSync('git', args, { cwd, stdio: 'pipe', encoding: 'utf8' }).trim()
}

async function publishProject(tatName, stack = 'existing export') {
  divider()
  const publish = await picker('GitHub に公開？ Publish this export to GitHub?', [
    { label: 'No',  sub: 'Keep the export local', value: false },
    { label: 'Yes', sub: 'Commit and push using your existing Git authentication', value: true },
  ])
  if (!publish.value) return

  const projectDir = path.join(ROOT_DIR, 'projects', tatName)
  const repoUrl = await prompt('GitHub repository URL (existing repository)', '')
  if (!repoUrl) { warn('No repository URL provided — export remains local.'); return }
  if (!/^(https:\/\/github\.com\/|git@github\.com:)/i.test(repoUrl)) {
    warn('Use an HTTPS or SSH GitHub repository URL. Export remains local.')
    return
  }
  const branch = await prompt('Branch', 'main')
  const commitMessage = await prompt('Commit message', `Export ${tatName} (${stack})`)
  const authorName = await prompt('Commit author name', '')
  const authorEmail = await prompt('Commit author email', '')

  try {
    runGit(['init'], projectDir)
    runGit(['remote', 'remove', 'origin'], projectDir)
  } catch {
    // A new export has no origin yet.
  }
  try {
    runGit(['remote', 'add', 'origin', repoUrl], projectDir)
    runGit(['symbolic-ref', 'HEAD', `refs/heads/${branch}`], projectDir)
    // Re-exporting wipes projects/<name>/, including its .git, so this repo starts with no history.
    // If the remote branch already has commits, build on top of them (soft reset keeps the files)
    // so the push is a normal fast-forward and nothing on GitHub is overwritten.
    let remoteHasBranch = false
    try {
      runGit(['fetch', 'origin', branch], projectDir)
      runGit(['reset', '--soft', 'FETCH_HEAD'], projectDir)
      remoteHasBranch = true
    } catch {
      // Empty remote or branch does not exist yet: first push, plain commit.
    }
    runGit(['add', '-A'], projectDir)
    if (remoteHasBranch && !runGit(['status', '--porcelain'], projectDir).toString().trim()) {
      success(`Nothing to publish: ${repoUrl} (${branch}) already matches this export.`)
      return
    }
    const configArgs = authorName && authorEmail
      ? ['-c', `user.name=${authorName}`, '-c', `user.email=${authorEmail}`]
      : []
    runGit([...configArgs, 'commit', '-m', commitMessage], projectDir)
    log(`Pushing to ${repoUrl}...`)
    runGit(['push', '-u', 'origin', branch], projectDir)
    success(`Published → ${repoUrl} (${branch})`)
  } catch (e) {
    const detail = (e.stdout || e.stderr || e.message || '').toString().trim().split('\n').slice(-4).join('\n')
    error('GitHub publish failed. Check your Git/SSH authentication and repository permissions.')
    if (detail) warn(detail)
  }
}

function directoriesWithin(dir) {
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name)
    .sort((a, b) => a.localeCompare(b))
}

function publishTargets(projectsDir) {
  const nestedGroups = {
    extension: { depth: 1, label: 'Extension' },
    package: { depth: 3, label: 'Package' },
    terminal: { depth: 2, label: 'Terminal' },
    openapi: { depth: 1, label: 'OpenAPI' },
    godot: { depth: 1, label: 'Godot' },
    unity: { depth: 1, label: 'Unity' },
    unreal: { depth: 1, label: 'Unreal' },
  }
  const targets = []

  for (const name of directoriesWithin(projectsDir)) {
    const group = nestedGroups[name]
    if (!group) {
      targets.push({ label: name, value: name })
      continue
    }

    const collect = (dir, parts) => {
      for (const child of directoriesWithin(dir)) {
        const nextParts = [...parts, child]
        if (nextParts.length === group.depth) {
          const labelParts = name === 'package' && nextParts[0] === nextParts[1]
            ? [`${nextParts[0]} (${nextParts[2]})`]
            : nextParts
          targets.push({
            label: `${group.label}: ${labelParts.join(' / ')}`,
            value: path.join(name, ...nextParts),
          })
        } else {
          collect(path.join(dir, child), nextParts)
        }
      }
    }
    collect(path.join(projectsDir, name), [])
  }

  return targets
}

const PACKAGE_STORE_LABELS = {
  npm: 'npm',
  github: 'GitHub Packages',
  jsr: 'JSR',
  pypi: 'PyPI',
  crates: 'crates.io',
  go: 'Go modules',
  maven: 'Maven Central',
  nuget: 'NuGet',
  packagist: 'Packagist',
}

async function cmdPublish(tatName) {
  const projectsDir = path.resolve(ROOT_DIR, 'projects')
  if (!tatName) {
    const targets = publishTargets(projectsDir)
    if (targets.length === 0) { warn('No exported projects found in projects/.'); return }
    divider()
    const chosen = await picker('どのプロジェクト？ Which exported project should be published?', targets)
    tatName = chosen.value
  }

  const projectDir = path.resolve(projectsDir, tatName)
  const relativeTarget = path.relative(projectsDir, projectDir)
  if (!relativeTarget || relativeTarget === '..' || relativeTarget.startsWith(`..${path.sep}`) || path.isAbsolute(relativeTarget)) {
    error('Publish target must be an export folder inside projects/.')
    return
  }
  if (!fs.existsSync(projectDir) || !fs.statSync(projectDir).isDirectory()) {
    error(`Exported project not found: projects/${relativeTarget}`)
    return
  }

  const targetParts = relativeTarget.split(path.sep)
  if (targetParts[0] === 'package' && targetParts.length === 4) {
    const registry = targetParts[3]
    const store = await picker('どこに公開？ Publish this package where?', [
      { label: 'GitHub repository', sub: 'Push this package folder to a GitHub repository', value: 'github-repository' },
      { label: `Package store: ${PACKAGE_STORE_LABELS[registry] ?? registry}`, sub: 'Publish this package to its registry (final confirmation required)', value: 'store' },
      { label: 'Cancel', sub: 'Keep this package local', value: 'cancel' },
    ])
    if (store.value === 'cancel') return
    if (store.value === 'store') {
      runPackageCli(['publish', relativeTarget])
      return
    }
  }

  await publishProject(relativeTarget)
}

// ─── COMMANDS ─────────────────────────────────────────────────

function cmdStart(extraArgs = []) {
  console.log()
  log(`エンジン起動中... Starting Pluff ${paint(c.gray, pick(KAOMOJI_WAIT))}`)
  console.log()
  const child = spawn(process.execPath, ['start.js', ...extraArgs], { cwd: ROOT_DIR, stdio: 'inherit' })
  child.on('exit', code => { if (code !== 0) error(`Engine exited with code ${code}`) })
}

function cmdSetup() {
  console.log()
  log(`セットアップ中... Running setup ${paint(c.gray, pick(KAOMOJI_WAIT))}`)
  console.log()
  const child = spawn(process.execPath, ['setup.js'], { cwd: ROOT_DIR, stdio: 'inherit' })
  child.on('exit', code => {
    if (code === 0) success('Setup complete!')
    else error(`Setup exited with code ${code}`)
  })
}

// Package tools (engine/package): build, pack, verify and optionally publish packages to their registries.
function runPackageCli(cliArgs) {
  const child = spawn(process.execPath, [path.join(ROOT_DIR, 'engine', 'package', 'cli.js'), ...cliArgs], { cwd: ROOT_DIR, stdio: 'inherit' })
  child.on('exit', code => { process.exitCode = code ?? 1 })
}

function packageToolsInstalled() {
  const dir = path.join(ROOT_DIR, 'engine', 'package', 'node_modules')
  return ['tsdown', 'typescript', 'tsx'].every(name => fs.existsSync(path.join(dir, name, 'package.json')))
}

function runTerminalCli(cliArgs) {
  const child = spawn(process.execPath, [path.join(ROOT_DIR, 'engine', 'terminal', 'cli.js'), ...cliArgs], { cwd: ROOT_DIR, stdio: 'inherit' })
  child.on('exit', code => { process.exitCode = code ?? 1 })
}

function terminalToolsInstalled() {
  const dir = path.join(ROOT_DIR, 'engine', 'terminal', 'node_modules')
  return ['tsx', 'js-yaml', 'tar', 'fflate'].every(name => fs.existsSync(path.join(dir, name, 'package.json')))
}

async function cmdExport(tatName, stackArg, dockerFlag = false, backendArg, openapiFlag = false, apiUrlArg, webArg) {
  const config = readConfig()
  if (stackArg === 'extension') stackArg = 'wxt'   // `export <tat> extension` builds with the wxt stack

  // --docker is for web stacks only. Reject early when the stack is already known.
  if (dockerFlag && stackArg && !supportsDocker(stackArg) && !APP_STACKS[stackArg]) {
    error(dockerRejectionMessage(stackArg))
    return
  }

  // Step 1 — pick tatemono
  if (!tatName) {
    // Scan tatemonos/ (like the openapi command does) instead of trusting only arkzen.json: the registry gets an
    // entry only after the engine has built a tatemono, so a new one (or one added while the engine was off)
    // would otherwise be missing from this list.
    const modules = [...new Set([...discoverTatemonos(config).map(m => m.name), ...listGodotTatemonoNames(), ...listUnityTatemonoNames(), ...listUnrealTatemonoNames(), ...listExtensionTatemonoNames(), ...listOsTatemonoNames(), ...listPackageTatemonoNames(), ...listTerminalTatemonoNames()])]
    if (modules.length === 0) { warn('タテモノなし — No tatemonos registered yet.'); return }
    divider()
    const chosen = await picker('どのタテモノ？ Which tatemono to export?', modules.map(m => ({ label: m, value: m })))
    tatName = chosen.value
  }

  // Step 2 — pick platform (web, app, desktop, Godot, Unity, or Unreal), Step 3 — pick a stack
  // This is purely for export.js's --stack=<name> override — it does NOT
  // touch arkzen.json, so the live activeStack/activeAppStack/activeDesktopStack used by
  // `node start.js` / `node mizumi.js start` is left untouched.
  let stack = stackArg
  if (!stack) {
    divider()
    const platforms = [
      { label: 'Web',     sub: `current: ${config.activeStack ?? 'nextjs'}`,         value: 'web' },
      { label: 'App',     sub: `current: ${config.activeAppStack ?? 'expo'}`,        value: 'app' },
      { label: 'Desktop', sub: `current: ${config.activeDesktopStack ?? 'none'}`,    value: 'desktop' },
    ]
    if (listGodotTatemonoNames().includes(tatName)) {
      platforms.push({ label: 'Godot 4 game', sub: 'generate an isolated Godot game project', value: 'godot' })
    }
    if (listUnityTatemonoNames().includes(tatName)) {
      platforms.push({ label: 'Unity game', sub: 'generate an isolated Unity project', value: 'unity' })
    }
    if (listUnrealTatemonoNames().includes(tatName)) {
      platforms.push({ label: 'Unreal Engine game', sub: 'generate an isolated Unreal Engine 5 C++ project', value: 'unreal' })
    }
    if (listExtensionTatemonoNames().includes(tatName)) {
      platforms.push({ label: 'Browser extension', sub: 'build a browser extension for Chrome and Firefox (.zip + unpacked folders)', value: 'extension' })
    }
    if (listPackageTatemonoNames().includes(tatName)) {
      platforms.push({ label: 'Package', sub: 'build, pack and verify its packages (npm, PyPI, JSR, crates.io, Go, Maven, NuGet, Packagist)', value: 'package' })
    }
    if (listOsTatemonoNames().includes(tatName)) {
      platforms.push({ label: 'Operating system', sub: 'generate, build and boot-test a kernel, firmware, distro or driver project (needs the OS toolchain: see engine/os/README.md)', value: 'os' })
    }
    if (listTerminalTatemonoNames().includes(tatName)) {
      platforms.push({ label: 'Terminal program', sub: 'build and verify a command line or terminal UI program', value: 'terminal' })
    }
    const platform = await picker('どのプラットフォーム？ Export for which platform?', platforms)

    if (platform.value === 'godot' || platform.value === 'unity' || platform.value === 'unreal') {
      stack = platform.value
    } else if (platform.value === 'package') {
      runPackageCli(['build', tatName])
      return
    } else if (platform.value === 'terminal') {
      runTerminalCli(['export', tatName])
      return
    } else if (platform.value === 'os') {
      runOsCli(['export', tatName])
      return
    } else if (platform.value === 'extension') {
      stack = 'wxt'
    } else {
      const STACKS = platform.value === 'web' ? WEB_STACKS : (platform.value === 'app' ? APP_STACKS : DESKTOP_STACKS)
      const LABELS = platform.value === 'web' ? WEB_LABELS : (platform.value === 'app' ? APP_LABELS : DESKTOP_LABELS)
      const current = platform.value === 'web' ? (config.activeStack ?? 'nextjs') : (platform.value === 'app' ? (config.activeAppStack ?? 'expo') : (config.activeDesktopStack ?? 'none'))

      divider()
      const chosenStack = await picker(
        `${platform.value === 'web' ? 'Web' : platform.value === 'app' ? 'App' : 'Desktop'} スタック — Export with which stack?`,
        Object.entries(STACKS).map(([key]) => ({
          label: `${key === current ? '→ ' : '  '}${LABELS[key] ?? key}`,
          sub:   key === current ? '(active)' : key,
          value: key,
        }))
      )
      stack = chosenStack.value

      // A desktop shell wraps a web stack: ask which one (default: the active web stack when it has static output).
      if (platform.value === 'desktop' && !webArg) {
        const activeWeb = config.activeStack ?? 'nextjs'
        const defaultWeb = tauriWebSupport(activeWeb).ok ? activeWeb : 'react-vite'
        divider()
        const chosenWeb = await picker('レンダラー？ Which web stack does the desktop app wrap?',
          Object.keys(TAURI_WEB_STACKS).map(key => ({
            label: `${key === defaultWeb ? '→ ' : '  '}${WEB_LABELS[key] ?? key}`,
            sub:   key === defaultWeb ? '(active web stack)' : key,
            value: key,
          })))
        webArg = chosenWeb.value
      }

      // Docker is only offered for stacks that can use it (web). Mobile/desktop never see this question.
      if (!dockerFlag && supportsDocker(stack)) {
        divider()
        const withDocker = await picker('Docker？ Also generate Docker files (Dockerfile + docker-compose)?', [
          { label: 'No',  sub: 'DEPLOY.md only',                         value: false },
          { label: 'Yes', sub: 'Dockerfiles, docker-compose.yml + DEPLOY.md', value: true },
        ])
        dockerFlag = withDocker.value
      }

      // OpenAPI is offered only when the tatemono actually declares an API (or auth).
      if (!openapiFlag && !['android', 'compose-desktop', 'flutter', 'ios', 'macos'].includes(stack) && tatemonoDeclaresApi(tatName)) {
        divider()
        const withOpenApi = await picker('OpenAPI？ Also generate API docs (openapi.json + Swagger UI page)?', [
          { label: 'No',  sub: 'skip',                                         value: false },
          { label: 'Yes', sub: 'openapi/openapi.json + openapi/api-docs.html', value: true },
        ])
        openapiFlag = withOpenApi.value
      }
    }
  }

  if (stack === 'terminal') {
    runTerminalCli(['export', tatName])
    return
  }
  if (stack === 'os') {
    runOsCli(['export', tatName])
    return
  }

  let backend = backendArg
  const gameStack = stack === 'godot' || stack === 'unity' || stack === 'unreal'
  const extensionStack = stack === 'wxt'   // no backend, docker or openapi (an extension is built on its own)
  const kotlinStack = stack === 'android' || stack === 'compose-desktop' || stack === 'flutter' || stack === 'ios' || stack === 'macos'   // generated native projects (Kotlin, Dart, Swift): frontend-only
  if (kotlinStack && backend) warn('Native Kotlin, Flutter and Swift exports are frontend-only; the selected backend is ignored. Export it separately.')
  const backendEligible = stack && !gameStack && !extensionStack && !kotlinStack && !APP_STACKS[stack] && stack !== 'expo' && stack !== 'react-native' && stack !== 'lynx' && stack !== 'native'
  if (backendEligible && !INERTIA_STACKS.includes(stack)) {
    if (!backend) {
      divider()
      const currentBackend = config.activeBackend && BACKEND_TARGETS[config.activeBackend]
        ? config.activeBackend
        : 'laravel'
      const chosenBackend = await picker('バックエンド？ Export with which backend?', [
        ...Object.entries(BACKEND_TARGETS).map(([key, target]) => ({
          label: `${key === currentBackend ? '→ ' : '  '}${target.label}`,
          sub: key === currentBackend ? '(active)' : key,
          value: key,
        })),
        { label: '  No backend (frontend only)', sub: 'none', value: 'none' },
      ])
      backend = chosenBackend.value
    } else if (backend !== 'none' && !BACKEND_TARGETS[backend]) {
      error(`Unknown export backend: ${backend} (use: ${Object.keys(BACKEND_TARGETS).join(', ')}, none)`)
      return
    }
  } else if (INERTIA_STACKS.includes(stack)) {
    backend = 'laravel-inertia'
  }

  if (dockerFlag && !supportsDocker(stack) && !APP_STACKS[stack]) {
    error(dockerRejectionMessage(stack))
    return
  }

  console.log()
  log(`エクスポート中... Exporting ${paint(c.cyan, tatName)} ${paint(c.gray, `(${stack}${dockerFlag ? ' + docker' : ''})`)} ${paint(c.gray, pick(KAOMOJI_WAIT))}`)
  console.log()
  const exportArgs = [
    'export.js',
    tatName,
    `--stack=${stack}`,
    ...(backend && !gameStack && !extensionStack && !kotlinStack ? [`--backend=${backend}`] : []),
    ...(webArg && (stack === 'tauri' || stack === 'electron') ? [`--web=${webArg}`] : []),
    ...(dockerFlag ? ['--docker'] : []),
    ...(openapiFlag && !gameStack && !extensionStack ? ['--openapi'] : []),
    ...(openapiFlag && !gameStack && !extensionStack && !kotlinStack && apiUrlArg ? [`--api-url=${apiUrlArg}`] : []),
    ...(extensionStack && apiUrlArg ? [`--api-url=${apiUrlArg}`] : []),   // the backend an extension talks to
    ...(kotlinStack && apiUrlArg ? [`--api-url=${apiUrlArg}`] : []),
  ]
  const child = spawn(process.execPath, exportArgs, { cwd: ROOT_DIR, stdio: 'inherit' })
  child.on('exit', async code => {
    if (code === 0) {
      if (stack === 'godot') {
        success(`Generated → projects/godot/${tatName}/  ${paint(c.gray, '(Godot 4)')}`)
        info(`Open projects/godot/${tatName}/project.godot in Godot 4`)
      } else if (stack === 'unity') {
        success(`Generated → projects/unity/${tatName}/  ${paint(c.gray, '(Unity)')}`)
        info(`Open projects/unity/${tatName}/ in Unity Hub`)
      } else if (stack === 'unreal') {
        success(`Generated → projects/unreal/${tatName}/  ${paint(c.gray, '(Unreal Engine 5)')}`)
        info(`Open the .uproject in projects/unreal/${tatName}/ with Unreal Engine (it builds the C++ module on first open)`)
      } else if (stack === 'wxt') {
        success(`Built → projects/extension/${tatName}/  ${paint(c.gray, '(browser extension)')}`)
        info(`See projects/extension/${tatName}/INSTALL.md to load it in Chrome or Firefox. The .zip files next to it are for the stores.`)
      } else if (kotlinStack) {
        success(`Generated → projects/${stack}/${tatName}/  ${paint(c.gray, `(${stack})`)}`)
        info(stack === 'android'
          ? 'Open the project in Android Studio or build it with gradlew.bat assembleDebug (Windows) / ./gradlew assembleDebug.'
          : stack === 'flutter'
            ? 'In the project folder run: dart tool/setup_platforms.dart, then flutter pub get and flutter run. See README.md there.'
            : 'Run gradlew.bat run (Windows) / ./gradlew run from the generated project folder.')
      } else {
        success(`Exported → projects/${tatName}/  ${paint(c.gray, `(${stack})`)}`)
        info(`Deploy steps: projects/${tatName}/DEPLOY.md${dockerFlag ? '   Docker: docker compose --env-file deploy.env up -d --build' : ''}`)
        if (openapiFlag && fs.existsSync(path.join(ROOT_DIR, 'projects', tatName, 'openapi', 'api-docs.html'))) info(`API docs: projects/${tatName}/openapi/api-docs.html`)
      }
    }
    else error(`Export failed with code ${code}`)
  })
}

// True when a tatemono declares something OpenAPI can describe: @arkzen:api, @arkzen:routes, or meta auth: true.
function tatemonoDeclaresApi(tatName) {
  try {
    const src = fs.readFileSync(path.join(TATEMONOS_DIR, tatName, 'core.tsx'), 'utf-8')
    return src.includes('/* @arkzen:api') || src.includes('/* @arkzen:routes') || /@arkzen:meta[\s\S]*?\bauth:\s*true/.test(src)
  } catch { return false }
}

// `mizumi openapi [name] [--backend=<name>] [--stack=<name>] [--api-url=<url>] [--out=<dir>]`
// Generates openapi.json + api-docs.html (Swagger UI) without exporting the whole project.
async function cmdOpenApi(tatName, passthrough = []) {
  const config = readConfig()
  if (!tatName) {
    const modules = discoverTatemonos(config).map(m => m.name).filter(tatemonoDeclaresApi)
    if (modules.length === 0) { warn('API を持つタテモノなし — No tatemono declares an API yet.'); return }
    divider()
    const chosen = await picker('どのタテモノ？ Which tatemono needs API docs?', modules.map(m => ({ label: m, value: m })))
    tatName = chosen.value
  }
  if (!fs.existsSync(path.join(ROOT_DIR, 'export-openapi.js'))) { error('export-openapi.js not found in the repo root'); return }

  console.log()
  log(`OpenAPI 生成中... Generating API docs for ${paint(c.cyan, tatName)} ${paint(c.gray, pick(KAOMOJI_WAIT))}`)
  console.log()
  const code = await runNode('export-openapi.js', [tatName, ...passthrough])
  console.log()
  if (code === 0) info('Open api-docs.html in a browser, or import openapi.json into Postman / Insomnia.')
  else error(`export-openapi.js exited with code ${code}`)
}

async function cmdSwitchWeb(stackArg) {
  let stack = stackArg
  if (!stack) {
    const config  = readConfig()
    const current = config.activeStack ?? 'nextjs'
    divider()
    const chosen = await picker(
      'Web スタック切替 — Switch web stack?',
      Object.entries(WEB_STACKS).map(([key]) => ({
        label: `${key === current ? paint(c.cyan, '→ ') : '  '}${WEB_LABELS[key] ?? key}`,
        sub:   key === current ? paint(c.cyan, '(current)') : key,
        value: key,
      }))
    )
    stack = chosen.value
  }
  if (!WEB_STACKS[stack]) { error(`Unknown web stack: "${stack}"`); return }
  const stackDir = path.join(ROOT_DIR, WEB_STACKS[stack])
  if (!fs.existsSync(stackDir)) { error(`Stack not found at: ${WEB_STACKS[stack]}`); return }

  const config = readConfig()
  const prev   = config.activeStack ?? 'nextjs'
  if (prev === stack) { warn(`すでに ${stack} です — Already on web stack: ${stack}`); return }
  config.activeStack = stack
  writeConfig(config)
  success(`Web スタック切替完了！ ${paint(c.yellow, prev)} → ${paint(c.cyan + c.bold, stack)}`)
  if (INERTIA_STACKS.includes(stack) && (config.activeBackend ?? 'laravel') !== 'laravel') {
    warn(`${stack} is a Laravel monolith. Backend runs as laravel-inertia while this stack is active (saved backend: ${config.activeBackend}).`)
  }
  hintIfMissing(stack)
  warnDesktopNeedsStatic(config)
  info(`Restart: node mizumi.js start  (runs web + app together)`)
}

// Tauri packages static files. In dev it wraps whatever the web dev server serves, so this is a warning, and
// the real stop is `npm run build` in engine/frontend/tauri (and the desktop export), which refuse these stacks.
function warnDesktopNeedsStatic(config) {
  if (config.activeDesktopStack !== 'tauri') return
  const web = config.activeStack ?? 'nextjs'
  const support = tauriWebSupport(web)
  if (!support.ok) warn(`Tauri dev works with ${web}, but a Tauri build will be refused: ${support.reason}`)
}

async function cmdSwitchApp(stackArg) {
  let stack = stackArg
  if (!stack) {
    const config  = readConfig()
    const current = config.activeAppStack ?? 'none'
    divider()
    const chosen = await picker(
      'App スタック切替 — Switch app stack?',
      [
        ...Object.entries(APP_STACKS).map(([key]) => ({
          label: `${key === current ? paint(c.green, '→ ') : '  '}${APP_LABELS[key] ?? key}`,
          sub:   key === current ? paint(c.green, '(current)') : key,
          value: key,
        })),
        { label: 'None', sub: 'app off', value: 'none' },
      ]
    )
    stack = chosen.value
  }
  if (stack === 'none' || stack === 'off') {
    const config = readConfig()
    const prev = config.activeAppStack ?? 'none'
    config.activeAppStack = null
    writeConfig(config)
    success(`App スタックオフ！ ${paint(c.yellow, prev)} → ${paint(c.gray, 'none')}`)
    info(`Restart: node mizumi.js start  (runs web + desktop)`)
    return
  }
  if (!APP_STACKS[stack]) { error(`Unknown app stack: "${stack}"`); return }
  const stackDir = path.join(ROOT_DIR, APP_STACKS[stack])
  if (!fs.existsSync(stackDir)) { error(`Stack not found at: ${APP_STACKS[stack]}`); return }

  const config = readConfig()
  const prev   = config.activeAppStack ?? 'none'
  if (prev === stack) { warn(`すでに ${stack} です — Already on app stack: ${stack}`); return }
  config.activeAppStack = stack
  if (stack === 'android' || stack === 'flutter' || stack === 'ios') {
    config.stacks = config.stacks ?? {}
    config.stacks[stack] = APP_STACKS[stack]
  }
  writeConfig(config)
  success(`App スタック切替完了！ ${paint(c.yellow, prev)} → ${paint(c.green + c.bold, stack)}`)
  hintIfMissing(stack)
  info(`Restart: node mizumi.js start  (runs web + app + desktop together)`)
}

async function cmdSwitchDesktop(stackArg) {
  let stack = stackArg
  if (!stack) {
    const config  = readConfig()
    const current = config.activeDesktopStack ?? 'none'
    divider()
    const chosen = await picker(
      'Desktop スタック切替 — Switch desktop stack?',
      [
        ...Object.entries(DESKTOP_STACKS).map(([key]) => ({
          label: `${key === current ? paint(c.cyan, '→ ') : '  '}${DESKTOP_LABELS[key] ?? key}`,
          sub:   key === current ? paint(c.cyan, '(current)') : key,
          value: key,
        })),
        { label: 'None', sub: 'desktop off', value: 'none' },
      ]
    )
    stack = chosen.value
  }
  if (stack === 'none' || stack === 'off') {
    const config = readConfig()
    const prev = config.activeDesktopStack ?? 'none'
    config.activeDesktopStack = null
    writeConfig(config)
    success(`Desktop スタックオフ！ ${paint(c.yellow, prev)} → ${paint(c.gray, 'none')}`)
    info(`Restart: node mizumi.js start  (runs web + app)`)
    return
  }
  if (!DESKTOP_STACKS[stack]) { error(`Unknown desktop stack: "${stack}"`); return }
  const stackDir = path.join(ROOT_DIR, DESKTOP_STACKS[stack])
  if (!fs.existsSync(stackDir)) { error(`Stack not found at: ${DESKTOP_STACKS[stack]}`); return }

  const config = readConfig()
  const prev   = config.activeDesktopStack ?? 'none'
  if (prev === stack) { warn(`すでに ${stack} です — Already on desktop stack: ${stack}`); return }
  config.activeDesktopStack = stack
  if (stack === 'compose-desktop' || stack === 'flutter' || stack === 'macos') {
    config.stacks = config.stacks ?? {}
    config.stacks[stack] = DESKTOP_STACKS[stack]
  }
  writeConfig(config)
  success(`Desktop スタック切替完了！ ${paint(c.yellow, prev)} → ${paint(c.magenta + c.bold, stack)}`)
  hintIfMissing(stack)
  warnDesktopNeedsStatic(config)
  info(`Restart: node mizumi.js start  (runs web + app + desktop together)`)
}

async function cmdSwitchBackend(backendArg) {
  const config  = readConfig()
  const current = config.activeBackend ?? 'laravel'
  let backend = backendArg ? backendArg.toLowerCase() : null
  if (backend && BACKEND_ALIASES[backend]) backend = BACKEND_ALIASES[backend]

  if (backend === 'laravel-inertia') {
    error('laravel-inertia is picked automatically when the web stack is react-inertia or vue-inertia')
    return
  }
  if (backend && !BACKEND_TARGETS[backend]) {
    error(`Unknown backend: "${backendArg}" (use: ${Object.keys(BACKEND_TARGETS).join(', ')})`)
    return
  }
  if (!backend) {
    divider()
    const chosen = await picker('Backend 切替 — Which backend?',
      Object.entries(BACKEND_TARGETS).map(([key, t]) => ({
        label: `${key === current ? paint(c.yellow, '→ ') : '  '}${t.label}`,
        sub:   `${key}  :${t.variant}${key === current ? paint(c.yellow, '  (current)') : ''}${isBackendBuilt(key) ? '' : paint(c.red, '  (not built)')}`,
        value: key,
      }))
    )
    backend = chosen.value
  }

  const webStack = config.activeStack ?? 'nextjs'
  if (INERTIA_STACKS.includes(webStack) && backend !== 'laravel') {
    error(`${webStack} is a Laravel monolith. Switch the web stack first: node mizumi.js web <stack>`)
    return
  }
  if (current === backend) { warn(`すでに ${backend} です — Already on backend: ${backend}`); return }

  config.activeBackend = backend
  writeConfig(config)
  success(`Backend 切替完了！ ${paint(c.yellow, current)} → ${paint(c.yellow + c.bold, backend)}  ${paint(c.gray, `:${backendVariant(backend)}`)}`)
  if (!isBackendBuilt(backend)) {
    warn(`${BACKEND_TARGETS[backend].dir} does not exist yet (backend not built)`)
  } else if (!isBackendInstalled(backend)) {
    info(`Dependencies missing for ${backend}`)
  }
  if (['express', 'fastapi', 'aspnet', 'spring-boot', 'go', 'rust'].includes(backend)) info(`start.js, setup.js, and export.js support ${backend}.`)
  else if (backend !== 'laravel') info('start.js refuses to run this backend until it is built')
  info(`Tatemonos without a :${backendVariant(backend)} variant will be inactive on this backend`)
}

function cmdStack() {
  const config   = readConfig()
  const webStack = config.activeStack    ?? 'nextjs'
  const appStack = config.activeAppStack ?? 'none'
  const desktopStack = config.activeDesktopStack ?? 'none'
  divider()
  console.log(`  ${paint(c.gray, 'Web スタック:')}  ${paint(c.cyan + c.bold, webStack)}  ${paint(c.gray, WEB_LABELS[webStack] ?? '')}`)
  console.log(`  ${paint(c.gray, 'App スタック:')}  ${paint(c.green + c.bold, appStack)}  ${paint(c.gray, APP_LABELS[appStack] ?? '')}`)
  console.log(`  ${paint(c.gray, 'Desktop スタック:')}  ${paint(c.magenta + c.bold, desktopStack)}  ${paint(c.gray, DESKTOP_LABELS[desktopStack] ?? '')}`)
  const backend = resolveBackend(config)
  console.log(`  ${paint(c.gray, 'Backend:')}  ${paint(c.yellow + c.bold, backend)}  ${paint(c.gray, `:${backendVariant(backend)}  ${BACKEND_LABELS[backend] ?? ''}`)}`)
  console.log(`  ${paint(c.gray, 'Database:')}  ${paint(c.cyan + c.bold, config.activeDatabase ?? 'sqlite')}  ${paint(c.gray, DATABASES[config.activeDatabase ?? 'sqlite'] ?? '')}`)
  divider()
}

function cmdStacks() {
  const config   = readConfig()
  const activeWeb = config.activeStack    ?? 'nextjs'
  const activeApp = config.activeAppStack ?? 'none'
  const activeDesktop = config.activeDesktopStack ?? 'none'
  divider()
  console.log(`  ${paint(c.white + c.bold, 'Web スタック:')}`)
  console.log()
  for (const [key, dir] of Object.entries(WEB_STACKS)) {
    const installed = fs.existsSync(path.join(ROOT_DIR, dir, 'node_modules'))
    const isCurrent = key === activeWeb
    const arrow  = isCurrent ? paint(c.cyan + c.bold, '→') : ' '
    const name   = isCurrent ? paint(c.cyan + c.bold, key.padEnd(18)) : paint(c.gray, key.padEnd(18))
    const status = installed ? paint(c.green, '✓') : paint(c.red, '✗')
    const tag    = isCurrent ? paint(c.cyan, ' (active)') : ''
    console.log(`  ${arrow} ${name} ${status}  ${paint(c.gray, WEB_LABELS[key] ?? '')}${tag}`)
  }
  console.log()
  console.log(`  ${paint(c.white + c.bold, 'App スタック:')}`)
  console.log()
  for (const [key, dir] of Object.entries(APP_STACKS)) {
    const installed = fs.existsSync(path.join(ROOT_DIR, dir, 'node_modules'))
    const isCurrent = key === activeApp
    const arrow  = isCurrent ? paint(c.green + c.bold, '→') : ' '
    const name   = isCurrent ? paint(c.green + c.bold, key.padEnd(18)) : paint(c.gray, key.padEnd(18))
    const status = installed ? paint(c.green, '✓') : paint(c.red, '✗')
    const tag    = isCurrent ? paint(c.green, ' (active)') : ''
    console.log(`  ${arrow} ${name} ${status}  ${paint(c.gray, APP_LABELS[key] ?? '')}${tag}`)
  }
  console.log()
  console.log(`  ${paint(c.white + c.bold, 'Desktop スタック:')}`)
  console.log()
  for (const [key, dir] of Object.entries(DESKTOP_STACKS)) {
    const installed = fs.existsSync(path.join(ROOT_DIR, dir, 'node_modules'))
    const isCurrent = key === activeDesktop
    const arrow  = isCurrent ? paint(c.magenta + c.bold, '→') : ' '
    const name   = isCurrent ? paint(c.magenta + c.bold, key.padEnd(18)) : paint(c.gray, key.padEnd(18))
    const status = installed ? paint(c.green, '✓') : paint(c.red, '✗')
    const tag    = isCurrent ? paint(c.magenta, ' (active)') : ''
    console.log(`  ${arrow} ${name} ${status}  ${paint(c.gray, DESKTOP_LABELS[key] ?? '')}${tag}`)
  }
  console.log()
  console.log(`  ${paint(c.white + c.bold, 'Backend:')}`)
  console.log()
  const activeBackend = resolveBackend(config)
  for (const key of [...Object.keys(BACKEND_TARGETS), 'laravel-inertia']) {
    const isCurrent = key === activeBackend
    const arrow  = isCurrent ? paint(c.yellow + c.bold, '→') : ' '
    const name   = isCurrent ? paint(c.yellow + c.bold, key.padEnd(18)) : paint(c.gray, key.padEnd(18))
    const status = isBackendInstalled(key) ? paint(c.green, '✓') : paint(c.red, '✗')
    const tag    = isCurrent ? paint(c.yellow, ' (active)') : ''
    const built  = isBackendBuilt(key) ? '' : paint(c.red, ' (not built)')
    console.log(`  ${arrow} ${name} ${status}  ${paint(c.gray, `:${backendVariant(key).padEnd(5)} ${BACKEND_LABELS[key] ?? ''}`)}${tag}${built}`)
  }
  divider()
}

function cmdTerminalDeps(action) {
  if (action === 'install') {
    const child = spawn(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['install', '--no-audit', '--no-fund'], {
      cwd: path.join(ROOT_DIR, 'engine', 'terminal'),
      stdio: 'inherit',
      shell: process.platform === 'win32',
    })
    child.on('error', err => {
      error(`Could not start npm for terminal tools: ${err.message}`)
      process.exitCode = 1
    })
    child.on('exit', code => {
      process.exitCode = code ?? 1
      if (code === 0) success('Terminal program tools installed')
    })
    return
  }

  const dir = path.join(ROOT_DIR, 'engine', 'terminal', 'node_modules')
  if (!fs.existsSync(dir)) { info('The terminal tools are not installed.'); return }
  fs.rmSync(dir, { recursive: true, force: true })
  success('Removed engine/terminal/node_modules')
}

async function cmdDeps(actionArg, stackArg) {
  if (stackArg === 'package' && (actionArg === 'install' || actionArg === 'uninstall')) {
    runPackageCli([actionArg === 'install' ? 'deps' : 'uninstall'])
    return
  }
  if (stackArg === 'terminal' && (actionArg === 'install' || actionArg === 'uninstall')) {
    cmdTerminalDeps(actionArg)
    return
  }
  const config = readConfig()
  const active = new Set([config.activeStack, config.activeAppStack, config.activeDesktopStack, resolveBackend(config)].filter(Boolean))
  const stackOptions = [
    ...Object.keys(ALL_STACKS).map(key => ({
      label: `${isStackInstalled(key) ? '✓' : '✗'}  ${ALL_LABELS[key] ?? key}`,
      sub:   `${key}${active.has(key) ? '  (active)' : isStackInstalled(key) ? '  installed' : '  not installed'}`,
      value: key,
    })),
    {
      label: `${packageToolsInstalled() ? '✓' : '✗'}  Package build tools`,
      sub: `package${packageToolsInstalled() ? '  installed' : '  not installed'}; Python/PyPI tools are optional`,
      value: 'package',
    },
    {
      label: `${terminalToolsInstalled() ? '✓' : '✗'}  Terminal program tools`,
      sub: `terminal${terminalToolsInstalled() ? '  installed' : '  not installed'}; build and release command line and terminal UI programs`,
      value: 'terminal',
    },
  ]

  let action = actionArg
  if (!action) {
    divider()
    const chosen = await picker('node_modules — install / free disk space?', [
      { label: 'Show disk usage',                 sub: 'which stacks are installed', value: 'status' },
      { label: 'Install a stack',                 sub: 'npm install (frontend, WXT, package tools, express) / dotnet restore (aspnet) / mvn dependency resolve (spring-boot) / composer install (laravel)', value: 'install' },
      { label: 'Uninstall a stack',               sub: 'remove node_modules / managed package Python tools / backend dependencies', value: 'uninstall' },
      { label: 'Prune unused',                    sub: 'keep only active web + app + desktop + backend', value: 'prune' },
    ])
    action = chosen.value
  }

  if (action === 'status') {
    await runSetup(['--deps-status'])
    console.log(`  ${paint(terminalToolsInstalled() ? c.green : c.red, terminalToolsInstalled() ? '✓' : '✗')}  ${'terminal'.padEnd(18)} ${paint(c.gray, 'Terminal program tools (engine/terminal)')}`)
    runPackageCli(['status'])
    return
  }

  if (action === 'prune') {
    console.log()
    log('Removing deps from stacks that are not active...')
    info(`Keeping: ${[...active].join(', ') || '(none)'}`)
    await runSetup(['--prune-unused'])
    return
  }

  if (action === 'install' || action === 'uninstall') {
    let stack = stackArg
    if (!stack) {
      divider()
      const chosen = await picker(
        action === 'install' ? 'どのスタックをインストール？ Install which stack?' : 'どのスタックを削除？ Uninstall which stack?',
        stackOptions
      )
      stack = chosen.value
    }
    if (stack === 'package') {
      runPackageCli([action === 'install' ? 'deps' : 'uninstall'])
      return
    }
    if (stack === 'terminal') {
      cmdTerminalDeps(action)
      return
    }
    if (!ALL_STACKS[stack]) { error(`Unknown stack: "${stack}"`); return }
    if (action === 'uninstall' && active.has(stack)) {
      warn(`${stack} is active. Switch away first, or run: node setup.js --uninstall ${stack} --force`)
      return
    }
    console.log()
    const code = await runSetup(action === 'install' ? ['--install', stack] : ['--uninstall', stack])
    if (action === 'install' && code === 0) {
      const next = readConfig()
      if (APP_STACKS[stack] && !next.activeAppStack) {
        next.activeAppStack = stack
        writeConfig(next)
        success(`App stack was none — now using ${stack}`)
      }
      if (DESKTOP_STACKS[stack] && !next.activeDesktopStack) {
        next.activeDesktopStack = stack
        writeConfig(next)
        success(`Desktop stack was none — now using ${stack}`)
      }
    }
    return
  }

  error(`Unknown deps action: "${action}"`)
  info('Use: deps status | deps install <stack> | deps uninstall <stack> | deps prune   (stack may be package or terminal)')
}

function cmdModules() {
  const config  = readConfig()
  const modules = discoverTatemonos(config)
  divider()
  console.log(`  ${paint(c.white + c.bold, 'タテモノ一覧 / Registered tatemonos:')}`)
  console.log()
  if (modules.length === 0) {
    warn('タテモノなし — No tatemonos registered yet.')
  } else {
    modules.forEach((m, i) => {
      const num    = paint(c.gray, String(i + 1).padStart(2) + '.')
      const name   = paint(c.cyan, m.name.padEnd(28))
      const status = m.status === 'active' ? paint(c.green, '● active') : paint(c.gray, '○ ' + (m.status ?? 'unknown'))
      const pages  = m.pages?.length ? paint(c.gray, `${m.pages.length} page${m.pages.length > 1 ? 's' : ''}`) : ''
      console.log(`  ${num} ${name} ${status}  ${pages}`)
    })
  }
  divider()
}

async function cmdScreenshot(moduleArg, waitArg) {
  const config = readConfig()
  const modules = discoverTatemonos(config)
  if (modules.length === 0) {
    warn('No active Tatemono available for screenshots.')
    return
  }

  let selected = moduleArg
  if (!selected) {
    divider()
    const picked = await picker('スクリーンショットするタテモノ？ Which Tatemono should be captured?', [
      ...modules.map(module => ({
        label: module.name,
        sub: `${module.pages?.length ?? 0} web page${module.pages?.length === 1 ? '' : 's'} — ${config.activeStack ?? 'nextjs'}`,
        value: module.name,
      })),
    ])
    selected = picked.value
  }

  if (!modules.some(module => module.name === selected)) {
    error(`Unknown or inactive Tatemono: "${selected}"`)
    return
  }

  divider()
  info(`Capturing web pages for Tatemono: ${selected}`)
  info(`Web stack: ${config.activeStack ?? 'nextjs'}`)
  info('Wait: 8 seconds, plus page-ready and loading-indicator checks.')
  info('Desktop and mobile screenshot capture is disabled for now.')
  const screenshotArgs = ['--web', `--module=${selected}`]
  if (waitArg) screenshotArgs.push(waitArg)
  process.exitCode = await runNode('screenshots.js', screenshotArgs)
}

async function cmdCheckPicker() {
  const modules = discoverTatemonos(readConfig())
  if (modules.length === 0) {
    warn('タテモノなし — No tatemonos found.')
    return
  }

  const picked = await picker('チェックするタテモノ？ Which Tatemono should be checked?', modules.map(module => ({
    label: module.name,
    sub: `tatemonos/${module.name}/core.tsx`,
    value: module.name,
  })))
  await cmdCheckTatemono([picked.value])
}

// ─── SCAFFOLD (hand-written tatemonos) ────────────────────────
const scaffoldCtx = () => ({
  ROOT_DIR, TATEMONOS_DIR, BACKEND_ALIASES, backendVariant, resolveBackend, readConfig,
  picker, prompt, log, success, error, warn, info, divider, paint, c,
})
const cmdNewTatemono = (rest = []) => scaffoldNew(scaffoldCtx(), rest)
const cmdAddBlock    = (rest = []) => scaffoldBlock(scaffoldCtx(), rest)
const cmdCheckTatemono = (rest = []) => scaffoldCheck(scaffoldCtx(), rest)

// ─── INTERACTIVE MENU ─────────────────────────────────────────
function readEnvFile(file) {
  const out = {}
  if (!fs.existsSync(file)) return out
  for (const line of fs.readFileSync(file, 'utf-8').split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/)
    if (m) out[m[1]] = m[2].trim().replace(/^"(.*)"$/, '$1')
  }
  return out
}

async function cmdSwitchDatabase(dbArg) {
  let db = dbArg ? DB_ALIASES[dbArg.toLowerCase()] : null
  if (dbArg && !db) { error(`Unknown database: "${dbArg}" (use: sqlite, postgresql)`); return }
  const config  = readConfig()
  const current = config.activeDatabase ?? 'sqlite'
  if (!db) {
    divider()
    const chosen = await picker('Database 切替 — Which database?',
      Object.entries(DATABASES).map(([key, label]) => ({
        label: `${key === current ? paint(c.cyan, '→ ') : '  '}${label}`,
        sub:   key === current ? paint(c.cyan, '(current)') : key,
        value: key,
      }))
    )
    db = chosen.value
  }

  const env = {}
  if (db === 'pgsql') {
    const backend = resolveBackend(config)
    const cur     = readEnvFile(path.join(backendPath(backend), '.env'))
    const wasPg   = cur.DB_CONNECTION === 'pgsql' || cur.ARKZEN_DB_DRIVER === 'pgsql'
    info('PostgreSQL connection — press Enter to keep the value in brackets')
    env.PLUFF_DB_HOST     = await prompt('Host', (wasPg && cur.DB_HOST) || '127.0.0.1')
    env.PLUFF_DB_PORT     = await prompt('Port', (wasPg && cur.DB_PORT) || '5432')
    env.PLUFF_DB_USERNAME = await prompt('Username', (wasPg && cur.DB_USERNAME) || 'postgres')
    const curPw           = (wasPg && cur.DB_PASSWORD) || ''
    env.PLUFF_DB_PASSWORD = (await prompt(curPw ? 'Password (Enter = keep current)' : 'Password', '')) || curPw
    env.PLUFF_DB_DATABASE = await prompt('Main database name', (wasPg && cur.DB_DATABASE) || 'pluff')
  }

  config.activeDatabase = db
  writeConfig(config)
  success(`Database 切替完了！ ${paint(c.yellow, current)} → ${paint(c.cyan + c.bold, db)}`)
  const code = await runSetup(['--database'], env)
  if (code === 0) info('Restart: node mizumi.js start  (each tatemono gets its database on the next build)')
}

// ─── AI + TRAINING DATA ───────────────────────────────────────
const AI_PREFS_PATH = path.join(ROOT_DIR, '.mizumi-ai.json')   // remembers your toggles (never the API key)
const AI_PERSIST    = ['ref', 'guide', 'tries', 'server', 'model']

// Each option = one pluffy-ai.js flag. `fixed` = on/off toggle, `ask` = needs a value.
const AI_OPTIONS = [
  { key: 'ref',    flag: '--ref',    label: 'Reference snippets', fixed: 'on',   sub: 'similar tatemono blocks + guideline section' },
  { key: 'guide',  flag: '--guide',  label: 'Full guideline',     fixed: 'full', sub: 'whole PLUFF_GUIDELINES in every request (needs num_ctx 32768)' },
  { key: 'tables', flag: '--tables', label: 'Set tables',         ask: 'Tables, e.g. tasks(title:string,done:boolean);notes(body:text)', sub: 'skip auto-plan' },
  { key: 'pages',  flag: '--pages',  label: 'Set pages',          ask: 'Pages, comma separated, e.g. index,admin' },
  { key: 'slug',   flag: '--slug',   label: 'Set tatemono name',  ask: 'Tatemono folder name (kebab-case)' },
  { key: 'tries',  flag: '--tries',  label: 'Retries per block',  ask: 'Max tries per block', def: '3' },
  { key: 'server', flag: '--server', label: 'Server URL',         ask: 'Model server URL (Colab tunnel URL or http://127.0.0.1:8080)' },
  { key: 'model',  flag: '--model',  label: 'Model name',         ask: 'Model name', def: 'pluffy-v11' },
  { key: 'key',    flag: '--key',    label: 'API key',            ask: 'API key', secret: true },
]

function runNode(script, scriptArgs = []) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [script, ...scriptArgs], { cwd: ROOT_DIR, stdio: 'inherit' })
    child.on('exit', code => resolve(code ?? 1))
  })
}

function loadAiPrefs() {
  try { return JSON.parse(fs.readFileSync(AI_PREFS_PATH, 'utf8')) } catch { return {} }
}
function saveAiPrefs(sel) {
  const out = {}
  for (const k of AI_PERSIST) if (sel[k] !== undefined) out[k] = sel[k]
  try { fs.writeFileSync(AI_PREFS_PATH, JSON.stringify(out, null, 2) + '\n') } catch { /* not fatal */ }
}
const aiArgs = sel => AI_OPTIONS.filter(o => sel[o.key] !== undefined).flatMap(o => [o.flag, String(sel[o.key])])

// Numbered checkbox menu: type numbers (e.g. "1 2") to toggle, Enter to continue.
async function aiOptionsMenu(sel) {
  while (true) {
    console.log()
    console.log(`  ${paint(c.cyan + c.bold, '◆')} ${paint(c.white, 'AI options')} ${paint(c.gray, '— type numbers to toggle (e.g. 1 2), Enter to continue')}`)
    AI_OPTIONS.forEach((o, i) => {
      const on  = sel[o.key] !== undefined
      const box = on ? paint(c.green + c.bold, '[x]') : paint(c.gray, '[ ]')
      const val = on && !o.fixed ? paint(c.yellow, `  = ${o.secret ? '••••' : sel[o.key]}`) : ''
      const sub = o.sub ? paint(c.gray, `  ${o.sub}`) : ''
      console.log(`  ${paint(c.gray, String(i + 1).padStart(2))}. ${box} ${paint(on ? c.white : c.gray, o.label)} ${paint(c.gray, o.flag)}${val}${sub}`)
    })
    const ans = await prompt('Toggle')
    if (!ans) return sel
    for (const tok of ans.split(/[\s,]+/).filter(Boolean)) {
      const o = AI_OPTIONS[Number(tok) - 1]
      if (!o) { warn(`No option "${tok}"`); continue }
      if (o.fixed) {                                   // on/off checkbox
        if (sel[o.key] !== undefined) delete sel[o.key]; else sel[o.key] = o.fixed
        continue
      }
      const cur = sel[o.key] ?? o.def ?? ''            // value option: ask, "-" turns it off
      const v   = await prompt(`${o.ask} ${paint(c.gray, '(- = off)')}`, o.secret ? '' : cur)
      if (v === '-') delete sel[o.key]
      else if (v) sel[o.key] = v
    }
  }
}

async function cmdScan() {
  console.log()
  log(`訓練データをスキャン中... Scanning tatemonos for training data ${paint(c.gray, pick(KAOMOJI_WAIT))}`)
  console.log()
  if (!fs.existsSync(path.join(ROOT_DIR, 'scan.js'))) { error('scan.js not found in the repo root'); return }
  const code = await runNode('scan.js')
  console.log()
  if (code === 0) {
    success('Scan finished')
    info('Wrote: dataset.jsonl, block-dataset.jsonl, blocks.jsonl, descriptions.json, scan-report.txt')
    info('If the summary shows missing descriptions, fill them in descriptions.json and scan again.')
    info('If it says "Engine validator available: no", run: node mizumi.js deps install <your web stack>, then scan again.')
    info('Next: git push, then run Colab Cell 2 to train.')
  } else error(`scan.js exited with code ${code}`)
}

// `mizumi index`   → rewrite the online tatemono index inside the guidelines
// `mizumi index --check` exits 1 when the guidelines are out of date
async function cmdIndex(rest = []) {
  if (!fs.existsSync(path.join(ROOT_DIR, 'tatemono-index.js'))) { error('tatemono-index.js not found in the repo root'); return }
  console.log()
  log(`インデックス更新中... Rebuilding the online tatemono index ${paint(c.gray, pick(KAOMOJI_WAIT))}`)
  console.log()
  const code = await runNode('tatemono-index.js', rest)
  console.log()
  if (code === 0) {
    if (!rest.includes('--check') && !rest.includes('--dry')) info('Commit + push the guidelines so AIs reading the repo online see the new index.')
  } else if (rest.includes('--check')) {
    process.exitCode = code
  } else error(`tatemono-index.js exited with code ${code}`)
}

// `mizumi ai`                         → options menu + request loop
// `mizumi ai "an idea" --ref on ...`  → straight to pluffy-ai.js with your flags
async function cmdAi(rest = []) {
  if (!fs.existsSync(path.join(ROOT_DIR, 'pluffy-ai.js'))) { error('pluffy-ai.js not found in the repo root'); return }
  if (rest.length) { process.exitCode = await runNode('pluffy-ai.js', rest); return }

  const sel = loadAiPrefs()
  divider()
  info('Start the model first (Colab Cell 1 prints the server URL), then set it below.')
  while (true) {
    await aiOptionsMenu(sel)
    saveAiPrefs(sel)
    const idea = await prompt('アイデア What should the AI build? (blank = back)')
    if (!idea) return
    console.log()
    const code = await runNode('pluffy-ai.js', [idea, ...aiArgs(sel)])
    console.log()
    if (code === 0) success('Done — check the Engine validator line above')
    else error(`pluffy-ai.js exited with code ${code} (is the model server running and the URL right?)`)
    for (const k of ['tables', 'pages', 'slug']) delete sel[k]   // per-request options reset
    divider()
  }
}

// `mizumi review`                       → asks folder / task / mode, then runs pluffy-review.js
// `mizumi review engine --task "..."`   → straight to pluffy-review.js with your flags
// A SECOND (hosted) model reviews the repo. Config: .pluffy-review.json or PLUFFY_REVIEW_* env vars.
async function cmdReview(rest = []) {
  if (!fs.existsSync(path.join(ROOT_DIR, 'pluffy-review.js'))) { error('pluffy-review.js not found in the repo root'); return }
  if (rest.length) { process.exitCode = await runNode('pluffy-review.js', rest); return }
  if (!process.stdin.isTTY) { error('No keyboard here. Use: mizumi review <folder> [--task "..."] [--dry-run]'); process.exitCode = 1; return }

  divider()
  info('A second AI reviews your folder. Set it up in .pluffy-review.json (provider, server, model, key).')
  const folder = (await prompt('フォルダ Folder to review (blank = whole repo)')) || ''
  const task   = (await prompt('タスク What should it look for? (blank = general review)')) || ''
  const apply  = ((await prompt('Let it propose edits too? y/N')) || '').trim().toLowerCase() === 'y'
  const flags  = [...(folder ? [folder] : []), ...(task ? ['--task', task] : []), ...(apply ? ['--apply'] : [])]
  console.log()
  const dry = await runNode('pluffy-review.js', [...flags, '--dry-run'])
  if (dry !== 0) { error(`pluffy-review.js exited with code ${dry}`); return }
  const go = ((await prompt('Send these files to the review API? y/N')) || '').trim().toLowerCase() === 'y'
  if (!go) return
  console.log()
  const code = await runNode('pluffy-review.js', flags)
  if (code === 0) success('Review done. The report is in .pluffy-review/')
  else error(`pluffy-review.js exited with code ${code}`)
}

async function cmdChat(rest = []) {
  if (!fs.existsSync(path.join(ROOT_DIR, 'chat.js'))) { error('chat.js not found in the repo root'); return }
  process.exitCode = await runNode('chat.js', rest)
}

// The TUI is a skin over this file (like gui/): it only ever runs `node mizumi.js <command>`.
async function cmdTui(rest = []) {
  const entry = path.join(ROOT_DIR, 'PluffyStudio', 'tui', 'main.js')
  if (!fs.existsSync(entry)) { error('PluffyStudio/tui/main.js not found'); process.exitCode = 1; return }
  if (!process.stdin.isTTY || !process.stdout.isTTY) { error('The TUI needs a real terminal. In scripts, call the commands directly (mizumi help).'); process.exitCode = 1; return }
  process.exitCode = await runNode('PluffyStudio/tui/main.js', rest)
}

// The bridge lets the phone app run mizumi.js commands on this computer. It never leaves your network on its own.
async function cmdBridge(rest = []) {
  const entry = path.join(ROOT_DIR, 'bridge', 'server.js')
  if (!fs.existsSync(entry)) { error('bridge/server.js not found in the repo root'); process.exitCode = 1; return }
  process.exitCode = await runNode('bridge/server.js', rest)
}

async function interactiveMenu() {
  printBanner()

  const MENU = [
    { label: 'エンジン起動     Start engine',           sub: 'pick which platforms: web / app / desktop / terminal',  value: 'start'      },
    { label: 'スクリーンショット Screenshot web page',  sub: 'select one active Tatemono', value: 'screenshots' },
    
    { label: 'セットアップ     Setup',                   sub: 'node setup.js',             value: 'setup'      },
    { label: 'プロジェクト出力  Export project',          sub: 'tatemono → web/app/desktop/games/extensions/packages/terminal',value: 'export'     },
    { label: 'API文書          OpenAPI docs',            sub: 'openapi.json + Swagger UI page for a tatemono', value: 'openapi' },
    { label: 'GitHub公開       Publish to GitHub',         sub: 'publish an existing projects/ folder', value: 'publish'    },
    { label: 'Webスタック切替  Switch web stack',        sub: 'nextjs / vite / astro ...',  value: 'web'        },
    { label: 'Appスタック切替  Switch app stack',        sub: 'expo / react-native',        value: 'app'        },
    { label: 'Desktopスタック切替 Switch desktop stack', sub: 'tauri / electron',            value: 'desktop'    },
    { label: 'Backend切替      Switch backend',          sub: 'laravel / express / fastapi / spring-boot / aspnet / go / rust', value: 'backend' },
    { label: 'Database切替     Switch database',         sub: 'sqlite / postgresql',          value: 'db'         },
    { label: 'パッケージ管理    Install / uninstall deps', sub: 'stack dependencies + package builder + terminal tools', value: 'deps' },
    { label: 'スタック情報     Stack info',              sub: 'web + app + desktop active stacks',    value: 'stacks'     },
    { label: '新規タテモノ     New tatemono',            sub: 'start from a template (web, crud, routes, auth, native, multi, lynx, vue, svelte, angular, flutter, android, compose, ios, macos, files, godot, unity, unreal, extension, package, cli, tui, records, game)', value: 'new' },
    { label: 'ブロック追加     Add DSL block',           sub: 'insert a block + backend variant into a tatemono', value: 'block' },
    { label: 'タテモノ検査     Check tatemono',            sub: 'choose one tatemono to lint for DSL errors and warnings', value: 'check' },
    { label: 'タテモノ一覧     List modules',            sub: 'registered tatemonos',       value: 'modules'    },
    { label: 'AI生成           Pluffy AI',               sub: 'generate a tatemono with your model (toggle options)', value: 'ai' },
    { label: 'レビュー         Review project',          sub: 'a second AI reviews the whole folder', value: 'review' },
    { label: 'チャット         Pluffy chat',             sub: 'open the chat window (sessions saved in SQLite)', value: 'chat' },
    { label: '訓練データ       Scan training data',      sub: 'node scan.js → dataset.jsonl',  value: 'scan'       },
    { label: 'インデックス     Update tatemono index',   sub: 'refresh the online tatemono list in the guidelines', value: 'index' },
    { label: 'おわり           Exit',                    sub: 'またね！(￣▽￣)ノ',           value: 'exit'       },
  ]

  const chosen = await picker('何をしますか？ What do you want to do?', MENU)

  switch (chosen.value) {
    case 'start':     await cmdStartPicker();  break
    case 'screenshots': await cmdScreenshot(); break
    
    case 'setup':     cmdSetup();              break
    case 'export':    await cmdExport();       break
    case 'publish':   await cmdPublish();      break
    case 'openapi':   await cmdOpenApi();      break
    case 'web':       await cmdSwitchWeb();    break
    case 'app':       await cmdSwitchApp();    break
    case 'desktop':   await cmdSwitchDesktop(); break
    case 'backend':   await cmdSwitchBackend(); break
    case 'db':        await cmdSwitchDatabase(); break
    case 'deps':      await cmdDeps();         break
    case 'stacks':    cmdStacks();             break
    case 'modules':   cmdModules();            break
    case 'new':       await cmdNewTatemono();  break
    case 'block':     await cmdAddBlock();     break
    case 'check':     await cmdCheckPicker(); break
    case 'ai':        await cmdAi();           break
    case 'scan':      await cmdScan();         break
    case 'index':     await cmdIndex();        break
    case 'chat':      await cmdChat();         break
    case 'review':    await cmdReview();       break
    case 'exit':
      console.log()
      console.log(`  ${paint(c.gray, 'またね！ See you! (￣▽￣)ノ')}`)
      console.log()
      process.exit(0)
  }
}

// ─── HELP ─────────────────────────────────────────────────────
function printHelp() {
  printBanner()
  console.log(`  ${paint(c.white + c.bold, 'コマンド / Commands:')}`)
  console.log()
  const cmds = [
    ['mizumi',                   '→ Interactive menu'],
    ['mizumi start',             '→ Start engine (web + app + desktop; terminal watcher is opt-in)'],


    ['mizumi setup',             '→ Run setup'],
    ['mizumi export',            '→ Export wizard (web/app/desktop/games/extensions/packages/terminal)'],
    ['mizumi export <name>',     '→ Export tatemono (then pick platform/stack)'],
    ['mizumi export <name> <stack>', '→ Export directly with given stack'],
    ['mizumi export <name> <stack> --backend=<name>', '→ Choose the backend for the export'],
    ['mizumi export <godot-tatemono> godot', '→ Generate isolated Godot 4 project'],
    ['mizumi export <unity-tatemono> unity', '→ Generate isolated Unity project'],
    ['mizumi export <unreal-tatemono> unreal', '→ Generate isolated Unreal Engine 5 C++ project'],
    ['mizumi export <ext-tatemono> extension', '→ Build a browser extension for Chrome and Firefox (.zip + unpacked folders)'],
    ['mizumi export <os-tatemono> os', '→ Generate, build and boot-test an operating system project (--arch= --id= --out= --kdir= --no-build --no-test)'],
    ['mizumi export <term-tatemono> terminal', '→ Build, verify and release a terminal program (--lang=ts --format=archive,source,npm_bin --no-verify)'],
    ['mizumi export <name> tauri --web=<stack>', '→ Desktop export that wraps a web stack (react-vite, vue, svelte, angular, nuxt, sveltekit; default react-vite)'],
    ['mizumi export <name> <stack> --docker', '→ Also write Dockerfile + docker-compose (web stacks only)'],
    ['mizumi export <name> <stack> --openapi', '→ Also write openapi.json + Swagger UI page (openapi/)'],
    ['mizumi openapi',          '→ OpenAPI docs for one tatemono (openapi.json + api-docs.html)'],
    ['mizumi openapi <name> --backend=<name>', '→ Same, with that backend\'s response shapes'],
    ['mizumi publish',           '→ Choose a GitHub repository or registry store for an individual package export'],
    ['mizumi publish <path>',    '→ Publish projects/<path>; package outputs offer GitHub or their registry store'],
    ['mizumi web <stack>',       '→ Switch web stack'],
    ['mizumi start --only=web,app', '→ Start only chosen platforms (web / app / desktop)'],
    ['mizumi start --only=terminal', '→ Watch and rebuild terminal programs (opt in)'],
    ['mizumi start --skip=desktop',  '→ Start everything except chosen platforms'],
    ['mizumi app <stack>',       '→ Switch app stack'],
    ['mizumi desktop <stack>',   '→ Switch desktop stack (tauri / electron)'],
    ['mizumi backend <name>',   '→ Switch backend (laravel, express, fastapi, spring-boot, aspnet, go, rust)'],
    ['mizumi db <sqlite|postgresql>', '→ Switch database (one isolated DB per tatemono)'],
    ['mizumi deps',              '→ Install / uninstall stack, package-builder and terminal deps'],
    ['mizumi deps prune',        '→ Delete deps of unused stacks'],
    ['mizumi deps install <stack>', '→ Install one stack (e.g. nextjs, wxt, laravel)'],
    ['mizumi deps install package', '→ Install the package tools (tsdown, typescript, tsx) used by `export <tat> package`'],
    ['mizumi deps install terminal', '→ Install the terminal engine tools used by `export <tat> terminal`'],
    ['mizumi deps uninstall terminal', '→ Remove engine/terminal/node_modules'],
    ['mizumi deps uninstall package', '→ Remove package-builder node_modules and its isolated PyPI-tools venv'],
    ['mizumi export <tat> package', '→ Build, pack and verify the tatemono\'s packages (--id=<package-id> --target=npm --no-verify)'],
    ['mizumi deps uninstall <stack>', '→ Remove one stack\'s node_modules / vendor'],
    ['mizumi stack',             '→ Show active web + app + desktop stacks'],
    ['mizumi stacks',            '→ List all stacks'],
    ['mizumi modules',           '→ List tatemonos'],
    ['mizumi new <name>',        '→ Create a tatemono (--template=web|crud|routes|auth|native|multi|lynx|vue|svelte|angular|flutter|android|compose|ios|macos|files|godot|unity|unreal|extension|package|cli|tui|records|game)'],
    ['mizumi block',             '→ Add a DSL block to a tatemono (pick tatemono, DSL, block, backend)'],
    ['mizumi block [t] <block> [names..] --ts', '→ Same, no prompts; t is optional (latest edited), several names add several blocks (--list, --dry, --help)'],
    ['mizumi check [t ...]',      '→ Lint tatemonos without the engine: tag shapes, names, layouts, endpoint/handler cross-references'],
    ['mizumi ai',                '→ Pluffy AI: option checkboxes, then ask for apps'],
    ['mizumi ai "idea" --ref on','→ Pluffy AI direct (flags go to pluffy-ai.js)'],
    ['mizumi scan',              '→ Scan tatemonos → training data (scan.js)'],
    ['mizumi index',             '→ Refresh the online tatemono index in the guidelines (--check / --dry)'],
    ['mizumi chat',              '→ Open the Pluffy chat window (Electron)'],
    ['mizumi tui',               '→ Pluffy TUI (same cards as Studio, in your terminal)'],
    ['mizumi bridge',            '→ Connect the Pluffy phone app to this computer (PIN pairing)'],
    ['mizumi review',            '→ Second AI reviews the repo (menu), report in .pluffy-review/'],
    ['mizumi review engine --apply', '→ Review one folder and approve edits one by one'],
  ]
  cmds.forEach(([cmd, desc]) => {
    console.log(`  ${paint(c.cyan, cmd.padEnd(30))} ${paint(c.gray, desc)}`)
  })
  console.log()
  console.log(`  ${paint(c.gray, 'Web:')} nextjs, react-vite, react-inertia, astro, tanstack-start, vue, vue-inertia`)
  console.log(`  ${paint(c.gray, 'App:')} expo, react-native, lynx, android, flutter, ios`)
  console.log(`  ${paint(c.gray, 'Desktop:')} tauri, electron, compose-desktop, flutter, macos`)
  console.log(`  ${paint(c.gray, 'Backend:')} laravel, express, fastapi, spring-boot, aspnet, go, rust  (laravel-inertia is automatic with react-inertia and vue-inertia)`)
  console.log()
}

// ─── ENTRY POINT ──────────────────────────────────────────────
const args    = process.argv.slice(2)
const command = args[0]
const arg     = args[1]

switch (command) {
  case 'start':   cmdStart(args.slice(1)); break
  case 'setup':   cmdSetup();                  break
  case 'export': {
    // Flags (--docker, --backend=...) are not positional.
    const positional = args.slice(1).filter(a => !a.startsWith('--'))
    const backendFlag = args.find(a => a.startsWith('--backend='))
    const backendArg = backendFlag ? backendFlag.slice('--backend='.length) : undefined
    const apiUrlFlag = args.find(a => a.startsWith('--api-url='))
    const apiUrlArg = apiUrlFlag ? apiUrlFlag.slice('--api-url='.length) : undefined
    if (positional[1] === 'package') {
      runPackageCli(['build', ...(positional[0] ? [positional[0]] : []), ...args.slice(1).filter(a => a.startsWith('--') && a !== '--docker')])
      break
    }
    if (positional[1] === 'terminal') {
      const terminalFlags = args.slice(1).filter(a =>
        /^--(?:lang|format|release|out)=/.test(a) || ['--no-build', '--no-install', '--no-verify'].includes(a)
      )
      runTerminalCli(['export', ...(positional[0] ? [positional[0]] : []), ...terminalFlags])
      break
    }
    if (positional[1] === 'os') {
      const osFlags = args.slice(1).filter(a => /^--(?:arch|id|out|kdir)=/.test(a) || ['--no-build', '--no-test'].includes(a))
      runOsCli(['export', ...(positional[0] ? [positional[0]] : []), ...osFlags])
      break
    }
    const webFlag = args.find(a => a.startsWith('--web='))
    const webArg = webFlag ? webFlag.slice('--web='.length) : undefined
    cmdExport(positional[0], positional[1], args.includes('--docker'), backendArg, args.includes('--openapi'), apiUrlArg, webArg)
    break
  }
  case 'openapi': {
    const positional = args.slice(1).filter(a => !a.startsWith('--'))
    cmdOpenApi(positional[0], args.slice(1).filter(a => a.startsWith('--')))
    break
  }
  case 'publish': cmdPublish(arg);             break
  case 'web':     cmdSwitchWeb(arg);           break
  case 'app':     cmdSwitchApp(arg);           break
  case 'desktop': cmdSwitchDesktop(arg);       break
  case 'backend': cmdSwitchBackend(arg);       break
  case 'db':
  case 'database': cmdSwitchDatabase(arg);     break
  case 'deps':    cmdDeps(arg, args[2]);       break
  case 'stack':   cmdStack();                  break
  case 'stacks':  cmdStacks();                 break
  case 'screenshots':
  case 'screenshot': {
    const waitArg = args.find(value => value.startsWith('--wait=') || value.startsWith('--wait-ms='))
    cmdScreenshot(arg, waitArg)
    break
  }
  case 'modules': cmdModules();                break
  case 'new':     cmdNewTatemono(args.slice(1)); break
  case 'block':   cmdAddBlock(args.slice(1));  break
  case 'check':   cmdCheckTatemono(args.slice(1)); break
  case 'ai':      cmdAi(args.slice(1));        break
  case 'scan':    cmdScan();                   break
  case 'index':   cmdIndex(args.slice(1));     break
  case 'chat':    cmdChat(args.slice(1));      break
  case 'tui':
  case 'dash':    cmdTui(args.slice(1));       break
  case 'bridge':  cmdBridge(args.slice(1));    break
  case 'review':  cmdReview(args.slice(1));    break
  case 'help':
  case '--help':
  case '-h':      printHelp();                 break
  case undefined: interactiveMenu();           break
  default:
    error(`Unknown command: "${command}"`)
    printHelp()
    process.exit(1)
}
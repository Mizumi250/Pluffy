// ============================================================
// ARKZEN NATIVE-KT STACK RUNNER v1.0 (Phase 10)
//
// The builder, watcher and exporter for the two Kotlin stacks. The stack
// folders (engine/frontend/android, engine/frontend/compose-desktop) only
// hold arkzen.ts and sync.ts; both call runKtStack(<stack id>).
//
//   tsx watch arkzen.ts                       watch tatemonos/, write generated/
//   tsx arkzen.ts --export <tatemono> --out <dir> [--api-url <url>]
//                                             one tatemono into <dir> (export.js)
//
// Per tatemono, the same steps as the Vue stack: parse, backend build,
// registry. Then one Gradle project for all tatemonos is generated
// (kt-emitter.ts). The Kotlin is never compiled here: run ./gradlew in
// generated/ (UNVERIFIED in the sandbox that wrote this, see versions.ts).
// ============================================================

import * as fs   from 'fs'
import * as path from 'path'
import chokidar  from 'chokidar'
import { parseTatemono }                              from '../parser'
import { syncSharedCoreToCurrentStack }               from '../shared-sync'
import { triggerBackendBuild, triggerBackendRemove, checkBackendHealth } from '../backend-bridge'
import type { ParsedTatemono }                        from '../../types'
import { generateKotlinProject, type KtTarget }       from './kt-emitter'

const ROOT_DIR    = path.resolve(process.cwd(), '..', '..', '..')
const MODULES_DIR = path.join(ROOT_DIR, 'tatemonos')
const OUT_DIR     = path.join(process.cwd(), 'generated')
const DEBOUNCE_MS = 500

const LABELS: Record<KtTarget, string> = { 'android': 'Arkzen Android', 'compose-desktop': 'Arkzen Compose Desktop' }

const debounceMap = new Map<string, ReturnType<typeof setTimeout>>()
function debounce(key: string, fn: () => void, delay: number = DEBOUNCE_MS): void {
  const existing = debounceMap.get(key)
  if (existing) clearTimeout(existing)
  debounceMap.set(key, setTimeout(() => { fn(); debounceMap.delete(key) }, delay))
}

function isValidTatemono(filePath: string): boolean {
  if (path.basename(filePath) !== 'core.tsx') return false
  if (!fs.existsSync(filePath)) return false
  return fs.readFileSync(filePath, 'utf-8').includes('/* @arkzen:meta')
}

// ─── Registry (<stack>-registry.json, like expo-registry.json) ───────────────

interface RegistryEntry {
  name: string; version: string; status: 'active' | 'removed'; filePath: string
  screens: string[]; auth: boolean; registered: string; lastUpdated: string
}

function registryPath(target: KtTarget): string { return path.join(process.cwd(), `${target}-registry.json`) }

function readRegistry(target: KtTarget): { engine: string; project: string; modules: RegistryEntry[] } {
  const file = registryPath(target)
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf-8'))
  return { engine: '1.0.0', project: path.basename(process.cwd()), modules: [] }
}

function updateRegistry(target: KtTarget, t: ParsedTatemono): void {
  const reg = readRegistry(target)
  const now = new Date().toISOString()
  const old = reg.modules.find(m => m.name === t.meta.name)
  const entry: RegistryEntry = {
    name: t.meta.name, version: t.meta.version, status: 'active', filePath: t.filePath,
    screens: (t.nativeToolkits?.kt?.pages ?? []).map(p => p.name), auth: t.meta.auth,
    registered: old?.registered ?? now, lastUpdated: now,
  }
  reg.modules = [...reg.modules.filter(m => m.name !== t.meta.name), entry]
  fs.writeFileSync(registryPath(target), JSON.stringify(reg, null, 2), 'utf-8')
}

function removeFromRegistry(target: KtTarget, name: string): void {
  const reg = readRegistry(target)
  reg.modules = reg.modules.filter(m => m.name !== name)
  fs.writeFileSync(registryPath(target), JSON.stringify(reg, null, 2), 'utf-8')
}

// ─── Build ───────────────────────────────────────────────────────────────────

const parsedCache = new Map<string, ParsedTatemono>()

function regenerate(target: KtTarget): void {
  const label = LABELS[target]
  const tatemonos = [...parsedCache.values()]
  try {
    const result = generateKotlinProject({ target, tatemonos, outDir: OUT_DIR })
    console.log(`[${label}] ✓ Generated ${result.files.length} file(s) in generated/ for: ${result.tatemonos.join(', ')}`)
    for (const w of result.warnings) console.warn(`[${label}] ⚠ ${w}`)
    if (result.skipped.length) console.log(`[${label}] ○ No kt pages for ${target}: ${result.skipped.join(', ')}`)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.error(`[${label}] ✗ Generation failed: ${message}`)
  }
}

async function buildOne(target: KtTarget, corePath: string): Promise<boolean> {
  const label   = LABELS[target]
  const tatName = path.basename(path.dirname(corePath))
  console.log(`\n[${label}] ════════════════════════════════`)
  console.log(`[${label}] Building: ${tatName}`)

  let parsed: ParsedTatemono
  try {
    parsed = parseTatemono(corePath)
    parsedCache.set(tatName, parsed)
    const pages = parsed.nativeToolkits?.kt?.pages ?? []
    console.log(`[${label}] ✓ Parsed ${tatName} v${parsed.meta.version} - ${pages.length} kt page(s)`)
  } catch (err) {
    parsedCache.delete(tatName)
    console.error(`[${label}] ✗ Parse failed:`, err instanceof Error ? err.message : String(err))
    return false
  }

  let ok = true
  try {
    await triggerBackendBuild(parsed)
    console.log(`[${label}] ✓ Backend build complete`)
  } catch (err) {
    ok = false
    console.error(`[${label}] ✗ Backend build failed:`, err instanceof Error ? err.message : String(err))
  }
  try { updateRegistry(target, parsed) } catch (err) {
    console.warn(`[${label}] ⚠ Registry update failed (non-fatal):`, err instanceof Error ? err.message : String(err))
  }
  return ok
}

function removeOne(target: KtTarget, tatName: string): void {
  parsedCache.delete(tatName)
  removeFromRegistry(target, tatName)
  triggerBackendRemove(tatName).catch(() => {})
  console.log(`[${LABELS[target]}] ✓ Removed: ${tatName}`)
}

// ─── Watcher ─────────────────────────────────────────────────────────────────

async function startWatcher(target: KtTarget): Promise<void> {
  const label = LABELS[target]
  console.log(`\n╔════════════════════════════════════════╗`)
  console.log(`║  ARKZEN ENGINE v1.0 - ${target.toUpperCase().padEnd(16)}║`)
  console.log(`╚════════════════════════════════════════╝`)
  console.log(`[${label}] Watching tatemonos at: ${MODULES_DIR}`)

  fs.mkdirSync(MODULES_DIR, { recursive: true })
  syncSharedCoreToCurrentStack(label)

  if (await checkBackendHealth()) console.log(`[${label}] ✓ Backend engine is running`)
  else console.warn(`[${label}] ⚠ Backend engine not reachable`)

  const folders = fs.readdirSync(MODULES_DIR).filter(f => fs.existsSync(path.join(MODULES_DIR, f, 'core.tsx')))
  console.log(`[${label}] Found ${folders.length} tatemono(s). Building...`)
  for (const folder of folders) await buildOne(target, path.join(MODULES_DIR, folder, 'core.tsx'))
  regenerate(target)
  console.log(`\n[${label}] ✓ Engine ready. Open generated/ with ./gradlew (see generated/README.md).\n`)

  const watcher = chokidar.watch(MODULES_DIR, {
    ignored: /(^|[\/\\])\../, persistent: true, ignoreInitial: true,
    awaitWriteFinish: { stabilityThreshold: 300, pollInterval: 100 },
  })
  const onChange = (kind: string) => (filePath: string) => {
    if (!isValidTatemono(filePath)) return
    const name = path.basename(path.dirname(filePath))
    debounce(`${kind}:${filePath}`, async () => {
      console.log(`\n[${label}] ${kind === 'add' ? '📥 New tatemono' : '🔄 Tatemono changed'}: ${name}`)
      await buildOne(target, filePath)
      regenerate(target)
    })
  }
  watcher.on('add', onChange('add'))
  watcher.on('change', onChange('change'))
  watcher.on('unlink', (filePath: string) => {
    if (path.basename(filePath) !== 'core.tsx') return
    const name = path.basename(path.dirname(filePath))
    debounce(`unlink:${filePath}`, () => {
      console.log(`\n[${label}] 🗑 Tatemono removed: ${name}`)
      removeOne(target, name)
      regenerate(target)
    })
  })
  process.on('SIGINT',  () => { watcher.close(); process.exit(0) })
  process.on('SIGTERM', () => { watcher.close(); process.exit(0) })
}

// ─── Export ──────────────────────────────────────────────────────────────────

function argValue(name: string): string | undefined {
  const i = process.argv.indexOf(name)
  if (i !== -1 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--')) return process.argv[i + 1]
  const eq = process.argv.find(a => a.startsWith(`${name}=`))
  return eq ? eq.slice(name.length + 1) : undefined
}

function exportOne(target: KtTarget): void {
  const tatName = argValue('--export')
  const outDir  = argValue('--out')
  if (!tatName || !outDir) {
    console.error('usage: tsx arkzen.ts --export <tatemono> --out <dir> [--api-url <url>]')
    process.exit(2)
  }
  const corePath = path.join(MODULES_DIR, tatName, 'core.tsx')
  if (!fs.existsSync(corePath)) { console.error(`Tatemono not found: ${corePath}`); process.exit(1) }
  const parsed = parseTatemono(corePath)
  const result = generateKotlinProject({
    target, tatemonos: [parsed], outDir: path.resolve(outDir), apiUrl: argValue('--api-url'), projectName: tatName,
  })
  for (const w of result.warnings) console.warn(`[export] ⚠ ${w}`)
  console.log(`[export] ✓ ${result.files.length} file(s) written to ${path.resolve(outDir)}`)
}

export async function runKtStack(target: KtTarget): Promise<void> {
  if (process.argv.includes('--export') || process.argv.some(a => a.startsWith('--export='))) {
    syncSharedCoreToCurrentStack(LABELS[target])
    exportOne(target)
    return
  }
  await startWatcher(target)
}

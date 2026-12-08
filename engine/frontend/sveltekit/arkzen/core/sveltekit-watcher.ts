// ============================================================
// ARKZEN ENGINE — SVELTE WATCHER v1.0
// Copy of react-vite/arkzen/core/vite-watcher.ts for the Svelte 5 + Vite stack.
// Watches same tatemonos/ folder — same DSL, different output.
//
// v2.0: Imports now resolve locally — no ../../../nextjs/ paths.
//       backend-bridge and shared-sync come from arkzen/core/
//       (synced from engine/shared at startup).
//
// v1.1 (kept): Write src/arkzen/generated/.arkzen-ready after
//   initial build so vite.config.ts plugin can delay server
//   start until all pages are freshly generated.
// ============================================================

import * as path from 'path'
import * as fs   from 'fs'
import chokidar  from 'chokidar'
import { buildSvelteKitTatemono, rebuildSvelteKitTatemono, removeSvelteKitTatemono } from './sveltekit-builder'
import { checkBackendHealth }         from './backend-bridge'
import { syncSharedCoreToCurrentStack } from './shared-sync'

const ROOT_DIR      = path.resolve(process.cwd(), '..', '..', '..')
const MODULES_DIR   = path.join(ROOT_DIR, 'tatemonos')
const GENERATED_DIR = path.join(process.cwd(), 'src', 'arkzen', 'generated')
const READY_FLAG    = path.join(GENERATED_DIR, '.arkzen-ready')
const DEBOUNCE_MS   = 500

const debounceMap = new Map<string, ReturnType<typeof setTimeout>>()

function debounce(key: string, fn: () => void, delay: number = DEBOUNCE_MS): void {
  const existing = debounceMap.get(key)
  if (existing) clearTimeout(existing)
  const timer = setTimeout(() => { fn(); debounceMap.delete(key) }, delay)
  debounceMap.set(key, timer)
}

function isValidTatemono(filePath: string): boolean {
  if (path.basename(filePath) !== 'core.tsx') return false
  if (!fs.existsSync(filePath)) return false
  const content = fs.readFileSync(filePath, 'utf-8')
  return content.includes('/* @arkzen:meta')
}

async function rebuildAllFromRoot(): Promise<void> {
  console.log(`\n[Arkzen SvelteKit] Scanning existing tatemonos...`)

  if (!fs.existsSync(MODULES_DIR)) {
    console.log(`[Arkzen SvelteKit] No tatemonos directory found. Skipping.`)
    return
  }

  const folders = fs.readdirSync(MODULES_DIR).filter(f => {
    const corePath = path.join(MODULES_DIR, f, 'core.tsx')
    return fs.existsSync(corePath)
  })

  if (folders.length === 0) {
    console.log(`[Arkzen SvelteKit] No tatemonos found. Engine ready.`)
    return
  }

  console.log(`[Arkzen SvelteKit] Found ${folders.length} tatemono(s). Building...`)
  for (const folder of folders) {
    const corePath = path.join(MODULES_DIR, folder, 'core.tsx')
    await rebuildSvelteKitTatemono(corePath)
  }
  console.log(`[Arkzen SvelteKit] ✓ All tatemonos rebuilt`)
}

export async function startSvelteKitWatcher(): Promise<void> {
  console.log(`\n╔════════════════════════════════════════╗`)
  console.log(`║    ARKZEN ENGINE v2.0 — SVELTE+VITE    ║`)
  console.log(`╚════════════════════════════════════════╝`)
  console.log(`[Arkzen SvelteKit] Watching tatemonos at: ${MODULES_DIR}`)

  fs.mkdirSync(MODULES_DIR,   { recursive: true })
  fs.mkdirSync(GENERATED_DIR, { recursive: true })
  syncSharedCoreToCurrentStack('Arkzen SvelteKit')

  if (fs.existsSync(READY_FLAG)) fs.unlinkSync(READY_FLAG)

  const backendHealthy = await checkBackendHealth()
  if (backendHealthy) {
    console.log(`[Arkzen SvelteKit] ✓ Backend engine is running`)
  } else {
    console.warn(`[Arkzen SvelteKit] ⚠ Backend engine not reachable`)
  }

  await rebuildAllFromRoot()

  fs.writeFileSync(READY_FLAG, Date.now().toString(), 'utf-8')
  console.log(`[Arkzen SvelteKit] ✓ Ready flag written — Vite will now start dep scan`)
  console.log(`\n[Arkzen SvelteKit] ✓ Engine ready. Drop tatemonos at: tatemonos/<name>/core.tsx\n`)

  const watcher = chokidar.watch(MODULES_DIR, {
    ignored:          /(^|[\/\\])\../,
    persistent:       true,
    ignoreInitial:    true,
    awaitWriteFinish: { stabilityThreshold: 300, pollInterval: 100 },
  })

  watcher.on('add', (filePath: string) => {
    if (!isValidTatemono(filePath)) return
    const name = path.basename(path.dirname(filePath))
    debounce(`add:${filePath}`, async () => {
      console.log(`\n[Arkzen SvelteKit] 📥 New tatemono: ${name}`)
      await buildSvelteKitTatemono(filePath)
    })
  })

  watcher.on('change', (filePath: string) => {
    if (!isValidTatemono(filePath)) return
    const name = path.basename(path.dirname(filePath))
    debounce(`change:${filePath}`, async () => {
      console.log(`\n[Arkzen SvelteKit] 🔄 Tatemono changed: ${name}`)
      await rebuildSvelteKitTatemono(filePath)
    })
  })

  watcher.on('unlink', (filePath: string) => {
    if (path.basename(filePath) !== 'core.tsx') return
    const name = path.basename(path.dirname(filePath))
    debounce(`unlink:${filePath}`, () => {
      console.log(`\n[Arkzen SvelteKit] 🗑 Tatemono removed: ${name}`)
      removeSvelteKitTatemono(name)
    })
  })

  process.on('SIGINT',  () => { watcher.close(); process.exit(0) })
  process.on('SIGTERM', () => { watcher.close(); process.exit(0) })
}
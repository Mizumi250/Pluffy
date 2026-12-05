// ============================================================
// ARKZEN ENGINE — VUE+INERTIA WATCHER v1.0
// Copy of vue/arkzen/core/vue-watcher.ts for the Vue 3 + Inertia stack.
// Watches the same tatemonos/ folder. No ready flag: Vite runs from
// laravel-inertia (vite.vue.config.js) and resolves pages lazily, and
// start.js starts it after this watcher's first build.
// ============================================================

import * as path from 'path'
import * as fs   from 'fs'
import chokidar  from 'chokidar'
import { buildVueInertiaTatemono, rebuildVueInertiaTatemono, removeVueInertiaTatemono, syncCoreToLaravelInertia } from './vue-inertia-builder'
import { generateVueInertiaBlade } from './vue-inertia-router'
import { checkBackendHealth }         from './backend-bridge'
import { syncSharedCoreToCurrentStack } from './shared-sync'

const ROOT_DIR      = path.resolve(process.cwd(), '..', '..', '..')
const MODULES_DIR   = path.join(ROOT_DIR, 'tatemonos')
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
  console.log(`\n[Arkzen Vue Inertia] Scanning existing tatemonos...`)

  if (!fs.existsSync(MODULES_DIR)) {
    console.log(`[Arkzen Vue Inertia] No tatemonos directory found. Skipping.`)
    return
  }

  const folders = fs.readdirSync(MODULES_DIR).filter(f => {
    const corePath = path.join(MODULES_DIR, f, 'core.tsx')
    return fs.existsSync(corePath)
  })

  if (folders.length === 0) {
    console.log(`[Arkzen Vue Inertia] No tatemonos found. Engine ready.`)
    return
  }

  console.log(`[Arkzen Vue Inertia] Found ${folders.length} tatemono(s). Building...`)
  for (const folder of folders) {
    const corePath = path.join(MODULES_DIR, folder, 'core.tsx')
    await rebuildVueInertiaTatemono(corePath)
  }
  console.log(`[Arkzen Vue Inertia] ✓ All tatemonos rebuilt`)
}

export async function startVueInertiaWatcher(): Promise<void> {
  console.log(`\n╔════════════════════════════════════════╗`)
  console.log(`║    ARKZEN ENGINE v2.0 — VUE+INERTIA    ║`)
  console.log(`╚════════════════════════════════════════╝`)
  console.log(`[Arkzen Vue Inertia] Watching tatemonos at: ${MODULES_DIR}`)

  fs.mkdirSync(MODULES_DIR,   { recursive: true })
  syncSharedCoreToCurrentStack('Arkzen Vue Inertia')
  syncCoreToLaravelInertia()
  // The blade must point at the Vue entry even before the first tatemono
  // build (an empty project still serves the Hub).
  generateVueInertiaBlade(null)

  const backendHealthy = await checkBackendHealth()
  if (backendHealthy) {
    console.log(`[Arkzen Vue Inertia] ✓ Backend engine is running`)
  } else {
    console.warn(`[Arkzen Vue Inertia] ⚠ Backend engine not reachable`)
  }

  await rebuildAllFromRoot()

  console.log(`\n[Arkzen Vue Inertia] ✓ Engine ready. Drop tatemonos at: tatemonos/<name>/core.tsx\n`)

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
      console.log(`\n[Arkzen Vue Inertia] 📥 New tatemono: ${name}`)
      await buildVueInertiaTatemono(filePath)
    })
  })

  watcher.on('change', (filePath: string) => {
    if (!isValidTatemono(filePath)) return
    const name = path.basename(path.dirname(filePath))
    debounce(`change:${filePath}`, async () => {
      console.log(`\n[Arkzen Vue Inertia] 🔄 Tatemono changed: ${name}`)
      await rebuildVueInertiaTatemono(filePath)
    })
  })

  watcher.on('unlink', (filePath: string) => {
    if (path.basename(filePath) !== 'core.tsx') return
    const name = path.basename(path.dirname(filePath))
    debounce(`unlink:${filePath}`, () => {
      console.log(`\n[Arkzen Vue Inertia] 🗑 Tatemono removed: ${name}`)
      removeVueInertiaTatemono(name)
    })
  })

  process.on('SIGINT',  () => { watcher.close(); process.exit(0) })
  process.on('SIGTERM', () => { watcher.close(); process.exit(0) })
}
// ============================================================
// ARKZEN ENGINE — VUE+INERTIA BUILDER v1.0
// Orchestrates a tatemono build for the Vue 3 + Inertia stack.
// Same steps as react-inertia/arkzen/core/inertia-builder.ts:
//   sync core (engine copy + laravel-inertia/resources/js/vue/arkzen/core)
//   → parse → register pages → backend build → PWA → registry.
// Pages are written straight into the Laravel app; the backend build goes
// through the bridge to laravel-inertia (activeStack vue-inertia always
// resolves to the laravel-inertia backend, see backends.ts).
//
// A tatemono without @arkzen:web:page:vue blocks still gets its backend
// built and its registry entry written (pages: []), so a backend-only
// tatemono works the same here as in the React stacks. The page step is
// reported as skipped, not failed.
// ============================================================

import * as fs   from 'fs'
import * as path from 'path'
import { parseTatemono }                          from './parser'
import { syncSharedCoreToCurrentStack, syncSharedCoreToDir } from './shared-sync'
import { registerVueInertiaPages, unregisterVueInertiaPages, hasVuePages, BACKEND_DIR } from './vue-inertia-router'
import { triggerBackendBuild, triggerBackendRemove } from './backend-bridge'
import { parsePWAConfig, generatePWAFiles }       from './pwa-builder'
import { updateRegistry, removeFromRegistry }     from './registry'

export interface VueInertiaBuildResult {
  success:  boolean
  tatemono: string
  errors:   string[]
  steps:    { name: string; status: 'success' | 'failed' | 'skipped'; message?: string }[]
}

const LABEL = 'Arkzen Vue Inertia Builder'

// ─── Sync → laravel-inertia/resources/js/vue/arkzen/core/ ─────────────────────
// Vite runs from laravel-inertia, so the runtime core (vue-core + engine-core +
// the web-core build helpers) must also live there. The Inertia adapters
// (router.ts, Link.ts) are overlaid last so they win over anything synced.
export function syncCoreToLaravelInertia(): void {
  const rootDir     = path.resolve(process.cwd(), '..', '..', '..')
  const destCoreDir = path.join(BACKEND_DIR, 'resources', 'js', 'vue', 'arkzen', 'core')
  const adapters    = path.join(process.cwd(), 'arkzen', 'core', 'adapters')
  syncSharedCoreToDir(rootDir, 'vue-inertia', destCoreDir, LABEL)
  if (fs.existsSync(adapters)) fs.cpSync(adapters, path.join(destCoreDir, 'adapters'), { recursive: true })
  // lib/config.ts imports '../../types' (the stack's arkzen/types), so the types ship too
  const types = path.join(process.cwd(), 'arkzen', 'types')
  if (fs.existsSync(types)) fs.cpSync(types, path.join(destCoreDir, '..', 'types'), { recursive: true })
}

export async function buildVueInertiaTatemono(corePath: string): Promise<VueInertiaBuildResult> {
  syncSharedCoreToCurrentStack(LABEL)
  syncCoreToLaravelInertia()

  const tatName = path.basename(path.dirname(corePath))
  const steps: VueInertiaBuildResult['steps'] = []
  const errors: string[] = []

  console.log(`\n[${LABEL}] ════════════════════════════════`)
  console.log(`[${LABEL}] Building: ${tatName}`)
  console.log(`[${LABEL}] ════════════════════════════════`)

  let parsed: ReturnType<typeof parseTatemono>
  try {
    parsed = parseTatemono(corePath)
    const pages = parsed.webFrameworks?.vue?.pages ?? []
    steps.push({ name: 'Parse Tatemono', status: 'success', message: `Parsed ${tatName} — ${pages.length} Vue page(s)` })
    console.log(`[Arkzen Vue Parser] ✓ Parsed: ${tatName} v${parsed.meta.version}`)
    console.log(`[Arkzen Vue Parser]   Vue pages: ${pages.map(p => p.name).join(', ') || '(none)'}`)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    steps.push({ name: 'Parse Tatemono', status: 'failed', message })
    console.error(`[${LABEL}] ✗ Parse failed:`, message)
    return { success: false, tatemono: tatName, errors: [message], steps }
  }

  const withPages = hasVuePages(parsed)
  if (withPages) {
    try {
      registerVueInertiaPages(parsed)
      steps.push({ name: 'Register Vue Pages', status: 'success', message: `${parsed.webFrameworks!.vue!.pages.length} page(s) registered` })
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      steps.push({ name: 'Register Vue Pages', status: 'failed', message })
      errors.push(message)
      console.error(`[${LABEL}] ✗ Page registration failed:`, message)
    }
  } else {
    unregisterVueInertiaPages(tatName)
    steps.push({ name: 'Register Vue Pages', status: 'skipped', message: `${tatName} has no web:page:vue blocks` })
  }

  // triggerBackendBuild() owns the static/backend decision (same as react-inertia).
  try {
    await triggerBackendBuild(parsed)
    steps.push({ name: 'Trigger Backend Build', status: 'success', message: 'Backend build complete' })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    steps.push({ name: 'Trigger Backend Build', status: 'failed', message })
    errors.push(message)
    console.error(`[${LABEL}] ✗ Backend build failed:`, message)
  }

  // ── PWA (meta:web pwa, or the deprecated meta pwa) ─────────
  if (withPages && (parsed.webMeta?.pwa || parsed.meta.pwa)) {
    try {
      const pwaConfig = parsePWAConfig(parsed)
      if (pwaConfig) {
        generatePWAFiles(parsed, pwaConfig)
        steps.push({ name: 'PWA', status: 'success', message: `PWA files generated for ${tatName}` })
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      steps.push({ name: 'PWA', status: 'failed', message })
      errors.push(message)
      console.error(`[${LABEL}] ✗ PWA generation failed:`, message)
    }
  }

  try {
    updateRegistry(parsed)
    steps.push({ name: 'Registry', status: 'success', message: `${tatName} registered in arkzen.json` })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    steps.push({ name: 'Registry', status: 'failed', message })
    console.warn(`[${LABEL}] ⚠ Registry update failed (non-fatal):`, message)
  }

  const success = errors.length === 0
  console.log(`\n[${LABEL}] Build ${success ? '✓ COMPLETE' : '✗ FAILED'}: ${tatName}`)
  steps.forEach(s => console.log(`  ${s.status === 'success' ? '✓' : s.status === 'skipped' ? '○' : '✗'} ${s.name}: ${s.message ?? ''}`))
  return { success, tatemono: tatName, errors, steps }
}

export async function rebuildVueInertiaTatemono(corePath: string): Promise<VueInertiaBuildResult> {
  const tatName = path.basename(path.dirname(corePath))
  unregisterVueInertiaPages(tatName)
  return buildVueInertiaTatemono(corePath)
}

export function removeVueInertiaTatemono(tatName: string): void {
  unregisterVueInertiaPages(tatName)
  removeFromRegistry(tatName)
  triggerBackendRemove(tatName).catch(() => {})
  console.log(`[${LABEL}] ✓ Removed: ${tatName}`)
}

// ============================================================
// ARKZEN ENGINE — SVELTEKIT BUILDER v1.0
// Orchestrates a tatemono build for the SvelteKit stack.
// Same steps as svelte/arkzen/core/svelte-builder.ts:
//   parse → register pages → backend build → PWA → registry.
//
// A tatemono without @arkzen:web:page:svelte blocks still gets its backend
// built and its registry entry written (pages: []), so a backend-only
// tatemono works the same here as in the React stacks. The page step is
// reported as skipped, not failed.
// ============================================================

import * as path from 'path'
import { parseTatemono }                          from './parser'
import { syncSharedCoreToCurrentStack }           from './shared-sync'
import { registerSvelteKitPages, unregisterSvelteKitPages, hasSvelteKitPages } from './sveltekit-router'
import { triggerBackendBuild, triggerBackendRemove } from './backend-bridge'
import { parsePWAConfig, generatePWAFiles }       from './pwa-builder'
import { updateRegistry, removeFromRegistry }     from './registry'

export interface SvelteBuildResult {
  success:  boolean
  tatemono: string
  errors:   string[]
  steps:    { name: string; status: 'success' | 'failed' | 'skipped'; message?: string }[]
}

const LABEL = 'Arkzen SvelteKit Builder'

export async function buildSvelteKitTatemono(corePath: string): Promise<SvelteBuildResult> {
  syncSharedCoreToCurrentStack(LABEL)

  const tatName = path.basename(path.dirname(corePath))
  const steps: SvelteBuildResult['steps'] = []
  const errors: string[] = []

  console.log(`\n[${LABEL}] ════════════════════════════════`)
  console.log(`[${LABEL}] Building: ${tatName}`)
  console.log(`[${LABEL}] ════════════════════════════════`)

  let parsed: ReturnType<typeof parseTatemono>
  try {
    parsed = parseTatemono(corePath)
    const pages = parsed.webFrameworks?.svelte?.pages ?? []
    steps.push({ name: 'Parse Tatemono', status: 'success', message: `Parsed ${tatName} — ${pages.length} Svelte page(s)` })
    console.log(`[Arkzen SvelteKit Parser] ✓ Parsed: ${tatName} v${parsed.meta.version}`)
    console.log(`[Arkzen SvelteKit Parser]   Svelte pages: ${pages.map(p => p.name).join(', ') || '(none)'}`)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    steps.push({ name: 'Parse Tatemono', status: 'failed', message })
    console.error(`[${LABEL}] ✗ Parse failed:`, message)
    return { success: false, tatemono: tatName, errors: [message], steps }
  }

  const withPages = hasSvelteKitPages(parsed)
  if (withPages) {
    try {
      registerSvelteKitPages(parsed)
      steps.push({ name: 'Register Svelte Pages', status: 'success', message: `${parsed.webFrameworks!.svelte!.pages.length} page(s) registered` })
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      steps.push({ name: 'Register Svelte Pages', status: 'failed', message })
      errors.push(message)
      console.error(`[${LABEL}] ✗ Page registration failed:`, message)
    }
  } else {
    unregisterSvelteKitPages(tatName)
    steps.push({ name: 'Register Svelte Pages', status: 'skipped', message: `${tatName} has no web:page:svelte blocks` })
  }

  // triggerBackendBuild() owns the static/backend decision (same as react-vite).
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

export async function rebuildSvelteKitTatemono(corePath: string): Promise<SvelteBuildResult> {
  // No unregister first: registerSvelteKitPages rewrites route files in place and prunes stale ones.
  // Deleting the route folder here makes SvelteKit's dev router drop the tatemono's routes on every save.
  return buildSvelteKitTatemono(corePath)
}

export function removeSvelteKitTatemono(tatName: string): void {
  unregisterSvelteKitPages(tatName)
  removeFromRegistry(tatName)
  triggerBackendRemove(tatName).catch(() => {})
  console.log(`[${LABEL}] ✓ Removed: ${tatName}`)
}

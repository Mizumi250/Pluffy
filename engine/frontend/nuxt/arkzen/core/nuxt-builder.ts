// ============================================================
// ARKZEN ENGINE — VUE BUILDER v1.0
// Orchestrates a tatemono build for the Nuxt 4 stack.
// Same steps as react-vite/arkzen/core/vite-builder.ts:
//   parse → register pages → backend build → PWA → registry.
//
// A tatemono without @arkzen:web:page:vue blocks still gets its backend
// built and its registry entry written (pages: []), so a backend-only
// tatemono works the same here as in the React stacks. The page step is
// reported as skipped, not failed.
// ============================================================

import * as fs from 'fs'
import * as path from 'path'
import { parseTatemono }                          from './parser'
import { syncSharedCoreToCurrentStack }           from './shared-sync'
import { registerNuxtPages, unregisterNuxtPages, hasNuxtPages } from './nuxt-router'
import { triggerBackendBuild, triggerBackendRemove } from './backend-bridge'
import { parsePWAConfig, generatePWAFiles }       from './pwa-builder'
import { updateRegistry, removeFromRegistry }     from './registry'

export interface NuxtBuildResult {
  success:  boolean
  tatemono: string
  errors:   string[]
  steps:    { name: string; status: 'success' | 'failed' | 'skipped'; message?: string }[]
}

const LABEL = 'Arkzen Nuxt Builder'

export async function buildNuxtTatemono(corePath: string): Promise<NuxtBuildResult> {
  syncSharedCoreToCurrentStack(LABEL)

  const tatName = path.basename(path.dirname(corePath))
  const steps: NuxtBuildResult['steps'] = []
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
    console.log(`[Arkzen Vue Parser]   Vue pages (Nuxt): ${pages.map(p => p.name).join(', ') || '(none)'}`)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    steps.push({ name: 'Parse Tatemono', status: 'failed', message })
    console.error(`[${LABEL}] ✗ Parse failed:`, message)
    return { success: false, tatemono: tatName, errors: [message], steps }
  }

  // A tatemono that imports @inertiajs/* is written for the vue-inertia stack (its pages
  // need Inertia's page props). It shares the vue syntax but cannot compile here, so it
  // is skipped instead of putting a compile error in front of every Nuxt page.
  const inertiaOnly = /from\s+['"]@inertiajs\//.test(fs.readFileSync(corePath, 'utf-8'))
  if (inertiaOnly) console.log(`[${LABEL}] ⚠ ${tatName} imports @inertiajs/* (vue-inertia stack only) — skipped on Nuxt`)
  const withPages = !inertiaOnly && hasNuxtPages(parsed)
  if (withPages) {
    try {
      registerNuxtPages(parsed)
      steps.push({ name: 'Register Nuxt Pages', status: 'success', message: `${parsed.webFrameworks!.vue!.pages.length} page(s) registered` })
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      steps.push({ name: 'Register Nuxt Pages', status: 'failed', message })
      errors.push(message)
      console.error(`[${LABEL}] ✗ Page registration failed:`, message)
    }
  } else {
    unregisterNuxtPages(tatName)
    steps.push({ name: 'Register Nuxt Pages', status: 'skipped', message: inertiaOnly ? `${tatName} is written for the vue-inertia stack (imports @inertiajs/*)` : `${tatName} has no web:page:vue blocks` })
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

export async function rebuildNuxtTatemono(corePath: string): Promise<NuxtBuildResult> {
  // No unregister first: registerNuxtPages rewrites route files in place and prunes stale ones.
  // Deleting the route folder here would make Nuxt's page scanner drop (and sometimes fail to
  // re-add) the tatemono's routes on every save.
  return buildNuxtTatemono(corePath)
}

export function removeNuxtTatemono(tatName: string): void {
  unregisterNuxtPages(tatName)
  removeFromRegistry(tatName)
  triggerBackendRemove(tatName).catch(() => {})
  console.log(`[${LABEL}] ✓ Removed: ${tatName}`)
}

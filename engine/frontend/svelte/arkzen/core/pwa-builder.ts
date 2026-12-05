// ============================================================
// ARKZEN ENGINE — SVELTE+VITE PWA BUILDER v1.0
// Stack wrapper over pwa-builder.shared.ts (synced from engine/shared).
// Uses the shared manifest, service worker and SW registration snippet.
// The shared React pieces (generatePWAHook, writePWAHook,
// generateOfflinePageJSX) are NOT used: this file writes the Svelte versions.
//   public/manifest-{name}.json, public/sw-{name}.js  ← shared
//   arkzen/core/hooks/usePWA-{name}.ts                 ← Svelte hook (stores)
//   src/pages/{name}/offline.svelte                    ← offline route
//   index.html                                         ← manifest + SW registration
// ============================================================

import * as fs   from 'fs'
import * as path from 'path'
import type { ParsedTatemono } from '../types'
import { generateSWRegistration, writePWAPublicFiles } from './pwa-builder.shared'

export { parsePWAConfig } from './pwa-builder.shared'
export type { ArkzenPWAConfig } from './pwa-builder.shared'

import type { ArkzenPWAConfig } from './pwa-builder.shared'

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

export function generateSveltePWAHook(tatName: string): string {
  return `// ============================================================
// ARKZEN PWA HOOK — ${tatName} [Svelte+Vite]
// Provides: online status, sync status, pending count, install prompt
// Usage: const { isOnline, isSyncing, pendingCount, installApp } = usePWA()
// (each state field is a Svelte store: $isOnline). Call it while a component
// initialises. Auto-generated — do not edit directly
// ============================================================

import { onMount, onDestroy } from 'svelte'
import { writable, type Readable } from 'svelte/store'

export interface PWAState {
  isOnline:      Readable<boolean>
  isSyncing:     Readable<boolean>
  pendingCount:  Readable<number>
  isInstallable: Readable<boolean>
  isInstalled:   Readable<boolean>
  installApp:    () => Promise<void>
  triggerSync:   () => void
}

let deferredPrompt: any = null

export function usePWA(): PWAState {
  const isOnline      = writable(typeof navigator !== 'undefined' ? navigator.onLine : true)
  const isSyncing     = writable(false)
  const pendingCount  = writable(0)
  const isInstallable = writable(false)
  const isInstalled   = writable(false)

  const triggerSync = () => {
    if (!('serviceWorker' in navigator)) return
    navigator.serviceWorker.ready.then(reg => {
      isSyncing.set(true)
      reg.active?.postMessage({ type: 'ARKZEN_TRIGGER_SYNC' })
      if ('sync' in reg) (reg as any).sync.register('arkzen-sync-${tatName}').catch(() => {})
    })
  }

  const installApp = async () => {
    if (!deferredPrompt) return
    deferredPrompt.prompt()
    const { outcome } = await deferredPrompt.userChoice
    if (outcome === 'accepted') { isInstalled.set(true); isInstallable.set(false) }
    deferredPrompt = null
  }

  const onOnline        = () => { isOnline.set(true); triggerSync() }
  const onOffline       = () => { isOnline.set(false) }
  const onBeforeInstall = (e: Event) => { e.preventDefault(); deferredPrompt = e; isInstallable.set(true) }
  const onAppInstalled  = () => { isInstalled.set(true); isInstallable.set(false); deferredPrompt = null }

  onMount(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw-${tatName}.js', { scope: '/${tatName}/' })
        .then(reg => {
          navigator.serviceWorker.addEventListener('message', (event) => {
            if (event.data?.tatemono !== '${tatName}') return
            if (event.data.type === 'ARKZEN_SYNC_COMPLETE') { isSyncing.set(false); pendingCount.set(event.data.pending ?? 0) }
            if (event.data.type === 'ARKZEN_PENDING_COUNT') { pendingCount.set(event.data.count ?? 0) }
            if (event.data.type === 'ARKZEN_SYNC_SUCCESS')  { isSyncing.set(true) }
          })
          reg.active?.postMessage({ type: 'ARKZEN_GET_PENDING' })
        })
        .catch(err => console.warn('[Arkzen PWA] SW registration failed:', err))
    }
    window.addEventListener('online',  onOnline)
    window.addEventListener('offline', onOffline)
    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onAppInstalled)
    if (window.matchMedia('(display-mode: standalone)').matches) isInstalled.set(true)
  })

  onDestroy(() => {
    if (typeof window === 'undefined') return
    window.removeEventListener('online',  onOnline)
    window.removeEventListener('offline', onOffline)
    window.removeEventListener('beforeinstallprompt', onBeforeInstall)
    window.removeEventListener('appinstalled', onAppInstalled)
  })

  const ro = <T>(w: { subscribe: Readable<T>['subscribe'] }): Readable<T> => ({ subscribe: w.subscribe })
  return {
    isOnline: ro(isOnline), isSyncing: ro(isSyncing), pendingCount: ro(pendingCount),
    isInstallable: ro(isInstallable), isInstalled: ro(isInstalled), installApp, triggerSync,
  }
}
`
}

export function generateSvelteOfflinePage(tatName: string, pwa: ArkzenPWAConfig): string {
  return `<!--
  ARKZEN OFFLINE PAGE — ${tatName} [Svelte+Vite]
  Auto-generated — do not edit directly
-->
<script lang="ts">
  function retry(): void {
    window.location.reload()
  }
</script>

  <div style="min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; background: #f5f5f0; font-family: system-ui, sans-serif; padding: 24px;">
    <div style="text-align: center; max-width: 360px;">
      <div style="font-size: 64px; margin-bottom: 24px;">📴</div>
      <h1 style="font-size: 24px; font-weight: 800; color: #0a0a0a; margin-bottom: 12px; letter-spacing: -0.5px;">You're offline</h1>
      <p style="font-size: 14px; color: #888; line-height: 1.6; margin-bottom: 32px;">
        ${esc(pwa.name)} isn't available right now. Any changes you make will be saved and synced automatically when you reconnect.
      </p>
      <button
        type="button"
        style="background: #0a0a0a; color: #fff; border: none; border-radius: 14px; padding: 14px 28px; font-size: 15px; font-weight: 700; cursor: pointer; width: 100%;"
        onclick={retry}
      >Try Again</button>
    </div>
  </div>
`
}

export function generatePWAFiles(tatemono: ParsedTatemono, pwa: ArkzenPWAConfig): void {
  const tatName   = tatemono.meta.name
  const publicDir = path.resolve(process.cwd(), 'public')
  const pagesDir  = path.resolve(process.cwd(), 'src', 'pages', tatName)
  const hooksDir  = path.resolve(process.cwd(), 'arkzen', 'core', 'hooks')

  writePWAPublicFiles(tatName, pwa, publicDir)

  fs.mkdirSync(hooksDir, { recursive: true })
  fs.writeFileSync(path.join(hooksDir, `usePWA-${tatName}.ts`), generateSveltePWAHook(tatName), 'utf-8')
  console.log(`[Arkzen PWA] ✓ PWA hook: arkzen/core/hooks/usePWA-${tatName}.ts`)

  fs.mkdirSync(pagesDir, { recursive: true })
  fs.writeFileSync(path.join(pagesDir, 'offline.svelte'), generateSvelteOfflinePage(tatName, pwa), 'utf-8')
  console.log(`[Arkzen PWA] ✓ Offline page: src/pages/${tatName}/offline.svelte`)

  const indexPath = path.resolve(process.cwd(), 'index.html')
  if (fs.existsSync(indexPath)) {
    let html = fs.readFileSync(indexPath, 'utf-8')
    if (!html.includes(`manifest-${tatName}`)) {
      const manifestTag = `  <link rel="manifest" href="/manifest-${tatName}.json" />\n  <meta name="theme-color" content="${pwa.theme_color}" />`
      html = html.replace('</head>', `${manifestTag}\n</head>`)
      const swSnippet = `  <script>\n  ${generateSWRegistration(tatName)}\n  </script>`
      html = html.replace('</body>', `${swSnippet}\n</body>`)
      fs.writeFileSync(indexPath, html, 'utf-8')
      console.log(`[Arkzen PWA] ✓ index.html updated with manifest + SW registration`)
    }
  }

  console.log(`[Arkzen PWA] ✓ PWA fully generated for: ${tatName}`)
}

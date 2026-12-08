// ============================================================
// ARKZEN ENGINE — SVELTEKIT ROUTER ADAPTER
// arkzen/core/adapters/router.svelte.ts  (SvelteKit stack; router.ts re-exports it)
// Concrete implementation of the shared router interface
// (engine/shared/arkzen/web-core/adapters/router.ts) over SvelteKit's own
// router ($app/navigation, $app/state). Same names as the Svelte stack:
//
//   useArkzenRouter()   → { replace(path), push(path) }
//   useArkzenPathname() → current pathname (a Svelte store; $pathname)
//   Link                → <a> (SvelteKit intercepts the click)
//
// Server side rendering: navigation only exists in the browser (push and
// replace do nothing on the server), the pathname store holds the pathname of
// the request being rendered.
// ============================================================

import { browser } from '$app/env'
import { goto } from '$app/navigation'
import { page } from '$app/state'
import type { Readable } from 'svelte/store'

export interface ArkzenRouter {
  replace: (path: string) => void
  push:    (path: string) => void
}

/** Client-side navigation. External or cross-origin URLs do a full load. */
export function navigate(to: string, options: { replace?: boolean } = {}): void {
  if (!browser) return
  const url = new URL(to, window.location.href)
  if (url.origin !== window.location.origin) {
    window.location.assign(url.href)
    return
  }
  void goto(url.pathname + url.search + url.hash, { replace: options.replace ?? false })
}

export function useArkzenRouter(): ArkzenRouter {
  return {
    replace: (path: string) => navigate(path, { replace: true }),
    push:    (path: string) => navigate(path),
  }
}

/** The current pathname as a store (works during server rendering too). */
export const pathname: Readable<string> = {
  subscribe(run) {
    run(page.url.pathname)
    return $effect.root(() => {
      $effect(() => { run(page.url.pathname) })
    })
  },
}

export function useArkzenPathname(): Readable<string> {
  return pathname
}

// ─── Page transitions ─────────────────────────────────────────────────────────
// Each generated page wrapper registers its pageVariants. The next wrapper reads the
// exit duration of the page it replaces, so its enter transition starts after the old
// page finished leaving (Motion's AnimatePresence mode="wait").

type TransitionPose = { transition?: { duration?: number; delay?: number } }
let currentVariants: { exit?: TransitionPose } | null = null
let hasPage = false

export function registerPageVariants(variants: unknown): void {
  hasPage = true
  currentVariants = (variants && typeof variants === 'object') ? variants as { exit?: TransitionPose } : null
}

/** Milliseconds the current page's exit transition takes. */
export function pageExitDuration(): number {
  // Nothing to wait for on the first page of a visit, or on the server
  if (!browser || !hasPage) return 0
  const t = currentVariants?.exit?.transition
  return Math.round(((t?.duration ?? 0.2) + (t?.delay ?? 0)) * 1000)
}

export { Link, ArkzenLink } from './Link'

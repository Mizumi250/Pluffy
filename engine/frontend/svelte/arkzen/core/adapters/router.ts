// ============================================================
// ARKZEN ENGINE — SVELTE ROUTER ADAPTER
// arkzen/core/adapters/router.ts  (Svelte stack)
// Concrete implementation of the shared router interface
// (engine/shared/arkzen/web-core/adapters/router.ts).
//
// Svelte has no official SPA router, so this file is the router: a
// History API location store plus navigate(). src/Router.svelte matches
// the generated route registry against it.
//
//   useArkzenRouter()   → { replace(path), push(path) }
//   useArkzenPathname() → current pathname (a Svelte store; $pathname)
//   Link                → <a> that navigates without a reload (href or to)
// ============================================================

import { writable, type Readable } from 'svelte/store'

export interface ArkzenRouter {
  replace: (path: string) => void
  push:    (path: string) => void
}

const initialPath = typeof window !== 'undefined' ? window.location.pathname : '/'
const pathStore = writable(initialPath)

/** The current pathname as a store. */
export const pathname: Readable<string> = { subscribe: pathStore.subscribe }

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => pathStore.set(window.location.pathname))
}

/** Client-side navigation. External or cross-origin URLs do a full load. */
export function navigate(to: string, options: { replace?: boolean } = {}): void {
  if (typeof window === 'undefined') return
  const url = new URL(to, window.location.href)
  if (url.origin !== window.location.origin) {
    window.location.assign(url.href)
    return
  }
  const target = url.pathname + url.search + url.hash
  if (options.replace) window.history.replaceState(null, '', target)
  else window.history.pushState(null, '', target)
  pathStore.set(url.pathname)
  if (!url.hash) window.scrollTo(0, 0)
}

export function useArkzenRouter(): ArkzenRouter {
  return {
    replace: (path: string) => navigate(path, { replace: true }),
    push:    (path: string) => navigate(path),
  }
}

export function useArkzenPathname(): Readable<string> {
  return pathname
}

// ─── Page transitions ─────────────────────────────────────────────────────────
// Each generated page wrapper registers its pageVariants. src/Router.svelte
// reads the exit duration so the old page finishes its exit before the new
// page enters (Motion's AnimatePresence mode="wait").

type TransitionPose = { transition?: { duration?: number; delay?: number } }
let currentVariants: { exit?: TransitionPose } | null = null

export function registerPageVariants(variants: unknown): void {
  currentVariants = (variants && typeof variants === 'object') ? variants as { exit?: TransitionPose } : null
}

/** Milliseconds the current page's exit transition takes. */
export function pageExitDuration(): number {
  const t = currentVariants?.exit?.transition
  return Math.round(((t?.duration ?? 0.2) + (t?.delay ?? 0)) * 1000)
}

export { Link, ArkzenLink } from './Link'

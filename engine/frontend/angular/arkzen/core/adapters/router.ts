// ============================================================
// ARKZEN ANGULAR ROUTER ADAPTER
// arkzen/core/adapters/router.ts  (Angular stack)
// Concrete implementation of the shared router interface
// (engine/shared/arkzen/web-core/adapters/router.ts) on top of the real
// Angular Router. initArkzenRouter() is called once by the app shell, so
// these helpers also work outside an injection context (event handlers,
// timers, stores).
//
//   useArkzenRouter()   → { replace(path), push(path) }
//   useArkzenPathname() → current pathname (a Signal<string>)
//   Link                → a[arkLink] directive (href or to), see ./Link
//
// Page transitions: each generated page wrapper registers its element and
// pageVariants. The route's canDeactivate guard (pageExitGuard) plays the
// exit animation and waits for it, so the old page finishes before the
// next one enters (Motion's AnimatePresence mode="wait").
// ============================================================

import { signal, type Signal } from '@angular/core'
import { NavigationEnd, NavigationStart, type CanDeactivateFn, type Router } from '@angular/router'
import { clearArkzenError } from '../lib/error'
import { playVariants, type Variants } from '../lib/motion'

export interface ArkzenRouter {
  replace: (path: string) => void
  push:    (path: string) => void
}

let router: Router | null = null
const pathSignal = signal(typeof window !== 'undefined' ? window.location.pathname : '/')

/** The current pathname as a signal. */
export const pathname: Signal<string> = pathSignal.asReadonly()

/** Called once by the app shell with the injected Router. */
export function initArkzenRouter(r: Router): void {
  router = r
  r.events.subscribe(e => {
    if (e instanceof NavigationStart) clearArkzenError()
    if (e instanceof NavigationEnd) pathSignal.set(e.urlAfterRedirects.split(/[?#]/)[0] || '/')
  })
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
  if (router) {
    void router.navigateByUrl(target, { replaceUrl: !!options.replace })
    return
  }
  if (options.replace) window.history.replaceState(null, '', target)
  else window.history.pushState(null, '', target)
  pathSignal.set(url.pathname)
}

export function useArkzenRouter(): ArkzenRouter {
  return {
    replace: (path: string) => navigate(path, { replace: true }),
    push:    (path: string) => navigate(path),
  }
}

export function useArkzenPathname(): Signal<string> {
  return pathname
}

// ─── Page transitions ─────────────────────────────────────────────────────────

let current: { el: HTMLElement; variants: Variants | null | undefined } | null = null

/** Called by each page wrapper: the element to animate out and its pageVariants. */
export function registerPageVariants(el: HTMLElement, variants: unknown): () => void {
  const entry = { el, variants: (variants && typeof variants === 'object') ? variants as Variants : undefined }
  current = entry
  return () => { if (current === entry) current = null }
}

/** canDeactivate guard: plays the current page's exit transition, then lets the navigation continue. */
export const pageExitGuard: CanDeactivateFn<unknown> = async () => {
  const c = current
  if (c && c.el.isConnected) await playVariants(c.el, c.variants, 'exit')
  return true
}

export { Link, ArkzenLink } from './Link'

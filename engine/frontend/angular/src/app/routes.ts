// ============================================================
// ARKZEN Angular — Router configuration
// Builds the Angular Routes from the generated registry
// (src/arkzen/generated/routes.ts):
//   1. exact page paths
//   2. redirects ('/<tat>' → its first page)
//   3. '/<tat>/*' catch-alls (the tatemono's 404 page)
//   4. '/' → the engine hub (development)
//   5. anything else → NotFoundScreen
// Every page route carries the exit guard, so the old page finishes its exit
// transition before the new one enters.
// ============================================================
import type { Route, UrlMatchResult, UrlSegment } from '@angular/router'
import { ARKZEN_ROUTES, type ArkzenRoute } from '@/arkzen/generated/routes'
import { pageExitGuard } from '@/arkzen/core/adapters/router'

const trim = (p: string): string => p.replace(/^\/+|\/+$/g, '')

function prefixMatcher(prefix: string) {
  const parts = prefix.split('/').filter(Boolean)
  return (segments: UrlSegment[]): UrlMatchResult | null => {
    if (segments.length <= parts.length) return null
    return parts.every((p, i) => segments[i].path === p) ? { consumed: segments } : null
  }
}

const isCatchAll = (r: ArkzenRoute): boolean => r.path.endsWith('/*')

const exact: Route[] = ARKZEN_ROUTES
  .filter(r => !isCatchAll(r) && !r.redirect && r.component)
  .map(r => ({ path: trim(r.path), loadComponent: r.component!, canDeactivate: [pageExitGuard] }))

const redirects: Route[] = ARKZEN_ROUTES
  .filter(r => r.redirect)
  .map(r => ({ path: trim(r.path), pathMatch: 'full' as const, redirectTo: r.redirect! }))

const catchAlls: Route[] = ARKZEN_ROUTES
  .filter(r => isCatchAll(r) && r.component)
  .sort((a, b) => b.path.length - a.path.length)
  .map(r => ({ matcher: prefixMatcher(trim(r.path.slice(0, -2))), loadComponent: r.component!, canDeactivate: [pageExitGuard] }))

export const APP_ROUTES: Route[] = [
  ...exact,
  ...redirects,
  ...catchAlls,
  // arkzen:hub:start
  { path: '', pathMatch: 'full', loadComponent: () => import('../arkzen/hub-screen') },
  // arkzen:hub:end
  { path: '**', loadComponent: () => import('./not-found') },
]

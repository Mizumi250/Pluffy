// ============================================================
// ARKZEN GENERATED — Route Registry (Vue+Vite)
// Auto-updated when tatemonos are built/removed.
// One route per line: export.js keeps the lines of one tatemono.
// DO NOT EDIT — managed by Arkzen engine
// ============================================================
import type { RouteComponent } from 'vue-router'

export interface ArkzenRoute {
  path:       string
  name:       string
  tatemono:   string
  component?: () => Promise<RouteComponent | { default: RouteComponent }>
  redirect?:  string
  auth:       boolean
}

export const ARKZEN_ROUTES: ArkzenRoute[] = [
]

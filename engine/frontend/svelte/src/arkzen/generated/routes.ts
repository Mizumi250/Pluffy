// ============================================================
// ARKZEN GENERATED — Route Registry (Svelte+Vite)
// Auto-updated when tatemonos are built/removed.
// One route per line: export.js keeps the lines of one tatemono.
// A path ending in '/*' matches every sub-path (the tatemono's 404 page).
// DO NOT EDIT — managed by Arkzen engine
// ============================================================
import type { Component } from 'svelte'

export interface ArkzenRoute {
  path:       string
  name:       string
  tatemono:   string
  component?: () => Promise<{ default: Component }>
  redirect?:  string
  auth:       boolean
}

export const ARKZEN_ROUTES: ArkzenRoute[] = [
]

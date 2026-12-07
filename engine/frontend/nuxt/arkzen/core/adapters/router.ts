// ============================================================
// ARKZEN ENGINE — NUXT ROUTER ADAPTER
// arkzen/core/adapters/router.ts  (Nuxt stack)
// Concrete implementation of the shared router interface
// (engine/shared/arkzen/web-core/adapters/router.ts) on Nuxt's router.
//
//   useArkzenRouter()   → { replace(path), push(path) }
//   useArkzenPathname() → current pathname (a computed ref; read .value)
//   Link                → <NuxtLink> that also accepts `href`
//
// Both composables are safe during server rendering: the route is the
// request's route there, and navigation only happens from client events.
// ============================================================

import { computed, type ComputedRef } from 'vue'
import { useRouter, useRoute } from '#imports'

export interface ArkzenRouter {
  replace: (path: string) => void
  push:    (path: string) => void
}

export function useArkzenRouter(): ArkzenRouter {
  const router = useRouter()
  return {
    replace: (path: string) => { router.replace(path).catch(() => {}) },
    push:    (path: string) => { router.push(path).catch(() => {}) },
  }
}

export function useArkzenPathname(): ComputedRef<string> {
  const route = useRoute()
  return computed(() => route.path)
}

export { Link, ArkzenLink } from './Link'

// ============================================================
// ARKZEN ENGINE — VUE+VITE ROUTER ADAPTER
// arkzen/core/adapters/router.ts  (Vue+Vite stack)
// Concrete implementation of the shared router interface
// (engine/shared/arkzen/web-core/adapters/router.ts) on vue-router.
//
//   useArkzenRouter()   → { replace(path), push(path) }
//   useArkzenPathname() → current pathname (a computed ref; read .value)
//   Link                → <RouterLink> that also accepts `href`
// ============================================================

import { computed, type ComputedRef } from 'vue'
import { useRouter, useRoute } from 'vue-router'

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

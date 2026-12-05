// ============================================================
// ARKZEN ENGINE — VUE+INERTIA ROUTER ADAPTER
// arkzen/core/adapters/router.ts  (Vue+Inertia stack)
// Concrete implementation of the shared router interface
// (engine/shared/arkzen/web-core/adapters/router.ts) on @inertiajs/vue3.
//
//   useArkzenRouter()   → { replace(path), push(path) }  (Inertia visits)
//   useArkzenPathname() → current pathname (a computed ref; read .value)
//   Link                → Inertia <Link> that also accepts `to`
// ============================================================

import { computed, type ComputedRef } from 'vue'
import { router, usePage } from '@inertiajs/vue3'

export interface ArkzenRouter {
  replace: (path: string) => void
  push:    (path: string) => void
}

export function useArkzenRouter(): ArkzenRouter {
  return {
    replace: (path: string) => { router.visit(path, { replace: true }) },
    push:    (path: string) => { router.visit(path) },
  }
}

export function useArkzenPathname(): ComputedRef<string> {
  const page = usePage()
  return computed(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost'
    return new URL(page.url, origin).pathname
  })
}

export { Link, ArkzenLink } from './Link'

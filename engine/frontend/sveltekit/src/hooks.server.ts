// ============================================================
// ARKZEN SvelteKit — server hooks
// Forwards /api/** and /storage/** to the backend (BACKEND_URL, see lib/server/backend.ts),
// so the browser only ever talks to this origin. The engine's own /api/arkzen/registry
// (dev only, served by a Vite middleware) is never forwarded.
// ============================================================
import type { Handle } from '@sveltejs/kit/hooks'
import { proxyToBackend } from '@/lib/server/backend'

export const handle: Handle = async ({ event, resolve }) => {
  const p = event.url.pathname
  if ((p === '/api' || p.startsWith('/api/') || p === '/storage' || p.startsWith('/storage/')) && !p.startsWith('/api/arkzen/')) {
    return proxyToBackend(event.request, event.url)
  }
  return resolve(event)
}

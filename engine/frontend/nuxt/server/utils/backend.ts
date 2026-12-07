// ============================================================
// ARKZEN Nuxt — backend proxy helper
// /api/** and /storage/** are forwarded to the backend. The base URL is read per
// request, first match wins:
//   1. BACKEND_URL (or NUXT_BACKEND_URL) in the environment of the running server
//   2. a BACKEND_URL= line in .env.local / .env.production / .env of the working folder
//      (Node does not load .env files in production by itself, so the server does)
//   3. the value baked into runtimeConfig when the app was built
// ============================================================
import type { H3Event } from 'h3'
import { readFileSync } from 'node:fs'

let fromFile: string | null | undefined

function readEnvFile(): string | null {
  if (fromFile !== undefined) return fromFile
  fromFile = null
  for (const f of ['.env.local', '.env.production', '.env']) {
    try {
      const m = readFileSync(f, 'utf8').match(/^BACKEND_URL=(.+)$/m)
      if (m) { fromFile = m[1]!.trim().replace(/^["']|["']$/g, ''); break }
    } catch { /* no such file */ }
  }
  return fromFile
}

export function backendBase(event: H3Event): string {
  const fromEnv = process.env.BACKEND_URL || process.env.NUXT_BACKEND_URL
  const fromConfig = useRuntimeConfig(event).backendUrl as string
  return (fromEnv || readEnvFile() || fromConfig).replace(/\/+$/, '')
}

export function proxyToBackend(event: H3Event) {
  return proxyRequest(event, backendBase(event) + event.path)
}

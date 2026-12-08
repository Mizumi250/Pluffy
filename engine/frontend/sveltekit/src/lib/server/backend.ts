// ============================================================
// ARKZEN SvelteKit — backend proxy helper
// /api/** and /storage/** are forwarded to the backend by src/hooks.server.ts, in dev and in the
// production server alike. The base URL is read per request, first match wins:
//   1. BACKEND_URL in the environment of the running server
//   2. a BACKEND_URL= line in .env.local / .env.production / .env of the working folder
//      (Node does not load .env files in production by itself, so the server does)
//   3. the value below, which export.js rewrites to the exported backend
// ============================================================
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

export function backendBase(): string {
  return (process.env.BACKEND_URL || readEnvFile() || 'http://127.0.0.1:8000').replace(/\/+$/, '')
}

const HOP_BY_HOP = ['connection', 'keep-alive', 'transfer-encoding', 'upgrade', 'proxy-authorization', 'te', 'trailer', 'host', 'content-length']

/** Streams the request to the backend and the response back (status, headers and body untouched). */
export async function proxyToBackend(request: Request, url: URL): Promise<Response> {
  const target = backendBase() + url.pathname + url.search
  const headers = new Headers(request.headers)
  for (const h of HOP_BY_HOP) headers.delete(h)
  const hasBody = request.method !== 'GET' && request.method !== 'HEAD'
  let upstream: Response
  try {
    upstream = await fetch(target, {
      method: request.method,
      headers,
      body: hasBody ? request.body : undefined,
      // @ts-expect-error duplex is required by Node's fetch for streamed request bodies
      duplex: hasBody ? 'half' : undefined,
      redirect: 'manual',
    })
  } catch (e) {
    return new Response(JSON.stringify({ message: 'Backend unreachable', target: backendBase() }), {
      status: 502, headers: { 'content-type': 'application/json' },
    })
  }
  const out = new Headers(upstream.headers)
  // fetch already decoded the body
  out.delete('content-encoding'); out.delete('content-length')
  return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers: out })
}

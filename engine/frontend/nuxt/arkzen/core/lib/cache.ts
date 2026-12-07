// ============================================================
// ARKZEN ENGINE — CACHE (Vue+Vite stack)
// arkzen/core/lib/cache.ts
//
// Framework-free port of web-core/lib/cache.ts (which uses zustand).
// Same API: useCache() returns { set, get, invalidate, invalidatePrefix,
// clear, isStale, setInFlight, getInFlight, clearInFlight }.
//   - TTL per entry, dedup of in-flight requests, manual invalidation.
//   - subscribe(): useQuery listens so mounted queries refetch when
//     their key is invalidated by a mutation.
// ============================================================

interface CacheEntry<T = unknown> {
  data:      T
  timestamp: number
  ttl:       number      // ms, 0 = forever
}

export const DEFAULT_TTL = 5 * 60 * 1000

const entries  = new Map<string, CacheEntry>()
const inFlight = new Map<string, Promise<unknown>>()
const listeners = new Set<(keys: string[]) => void>()

function notify(keys: string[]): void {
  if (keys.length === 0) return
  for (const l of listeners) l(keys)
}

const cache = {
  set(key: string, data: unknown, ttl: number = DEFAULT_TTL): void {
    entries.set(key, { data, timestamp: Date.now(), ttl })
  },
  get<T>(key: string): T | null {
    const entry = entries.get(key)
    if (!entry) return null
    if (entry.ttl > 0 && Date.now() - entry.timestamp > entry.ttl) {
      entries.delete(key)
      return null
    }
    return entry.data as T
  },
  isStale(key: string): boolean {
    const entry = entries.get(key)
    if (!entry) return true
    if (entry.ttl === 0) return false
    return Date.now() - entry.timestamp > entry.ttl
  },
  invalidate(key: string): void {
    entries.delete(key)
    notify([key])
  },
  invalidatePrefix(prefix: string): void {
    const removed: string[] = []
    for (const k of [...entries.keys()]) {
      if (k.startsWith(prefix)) { entries.delete(k); removed.push(k) }
    }
    // Also tell queries that have no entry yet (still loading / errored)
    notify([...removed, `prefix:${prefix}`])
  },
  clear(): void {
    entries.clear()
    inFlight.clear()
  },
  setInFlight(key: string, promise: Promise<unknown>): void {
    inFlight.set(key, promise)
  },
  getInFlight(key: string): Promise<unknown> | null {
    return inFlight.get(key) ?? null
  },
  clearInFlight(key: string): void {
    inFlight.delete(key)
  },
  subscribe(listener: (keys: string[]) => void): () => void {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  },
}

export type ArkzenCache = typeof cache

export function useCache(): ArkzenCache {
  return cache
}
useCache.getState = (): ArkzenCache => cache

export function cacheKey(url: string, params?: Record<string, unknown>): string {
  if (!params) return url
  const sorted = Object.keys(params).sort().reduce((acc, k) => {
    acc[k] = params[k]
    return acc
  }, {} as Record<string, unknown>)
  return `${url}?${JSON.stringify(sorted)}`
}

/** True when an invalidation notice covers this cache key. */
export function invalidationHits(key: string, keys: string[]): boolean {
  return keys.some(k => k === key || (k.startsWith('prefix:') && key.startsWith(k.slice(7))))
}

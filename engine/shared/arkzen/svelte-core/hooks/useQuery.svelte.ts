// ============================================================
// ARKZEN ENGINE — useQuery (Svelte stack)
// arkzen/core/hooks/useQuery.ts
//
// Svelte port of web-core/hooks/useQuery.ts. Same options and result
// fields; each result field is a Svelte store (destructuring is safe):
//   const { data, isLoading, error, refetch } = useQuery<Note[]>('/api/notes/notes')
//   {#each $data ?? [] as n}
//
// `url`, `params` and `enabled` may be plain values, getters or stores;
// the query refetches when they change:
//   let page = $state(1)
//   const { data } = useQuery(() => `/api/notes/notes?page=${page}`)
// Call it while a component initialises (like a React hook).
//
// Features: TTL cache, request dedup, retry with exponential backoff,
// stale-while-revalidate, refetch on window focus, manual refetch, and
// refetch when a mutation invalidates this query's cache key.
// ============================================================

import { onDestroy } from 'svelte'
import { writable, get, type Readable } from 'svelte/store'
import { useCache, cacheKey, DEFAULT_TTL, invalidationHits } from '../lib/cache'
import { arkzenFetch } from '../stores/authStore.svelte'

/** A plain value, a getter (reads $state) or a Svelte store. */
export type MaybeReactive<T> = T | (() => T) | Readable<T>

export interface UseQueryOptions {
  ttl?:            number                                         // cache TTL in ms (default: 5min)
  enabled?:        MaybeReactive<boolean>                         // false = don't fetch yet
  retry?:          number                                         // retry attempts (default: 3)
  retryDelay?:     number                                         // base delay ms (default: 1000, doubles each attempt)
  refetchOnFocus?: boolean                                        // refetch when window regains focus (default: true)
  params?:         MaybeReactive<Record<string, unknown> | undefined>  // appended to URL as query string
}

export interface UseQueryResult<T> {
  data:       Readable<T | null>
  isLoading:  Readable<boolean>
  isFetching: Readable<boolean>
  isError:    Readable<boolean>
  error:      Readable<string | null>
  refetch:    () => Promise<void>
}

function isStore<T>(v: unknown): v is Readable<T> {
  return !!v && typeof v === 'object' && typeof (v as Readable<T>).subscribe === 'function'
}

/** Current value of a plain value, getter or store. */
export function read<T>(v: MaybeReactive<T>): T {
  if (typeof v === 'function') return (v as () => T)()
  if (isStore<T>(v)) return get(v)
  return v
}

export function useQuery<T = unknown>(
  url: MaybeReactive<string>,
  options: UseQueryOptions = {}
): UseQueryResult<T> {
  const {
    ttl            = DEFAULT_TTL,
    enabled: enabledOpt = true,
    retry          = 3,
    retryDelay     = 1000,
    refetchOnFocus = true,
    params: paramsOpt,
  } = options

  const cache = useCache()

  // Current inputs (updated by the tracking effect below)
  let curUrl     = read(url)
  let curParams  = paramsOpt === undefined ? undefined : read(paramsOpt)
  let curEnabled = read(enabledOpt) !== false
  const key     = () => cacheKey(curUrl, curParams)
  const fullUrl = () => (curParams ? buildUrl(curUrl, curParams) : curUrl)

  const initial    = cache.get<T>(key())
  const data       = writable<T | null>(initial)
  const isLoading  = writable<boolean>(!initial && curEnabled)
  const isFetching = writable<boolean>(false)
  const isError    = writable<boolean>(false)
  const error      = writable<string | null>(null)

  let alive = true

  async function fetchData(isBackground = false): Promise<void> {
    if (!curEnabled) return
    const k = key()
    const target = fullUrl()

    const existing = cache.getInFlight(k)
    if (existing) {
      try { await existing } catch { /* handled by the owner */ }
      const cached = cache.get<T>(k)
      if (cached && alive && k === key()) data.set(cached)
      return
    }

    if (!isBackground) isLoading.set(true)
    isFetching.set(true)
    isError.set(false)
    error.set(null)

    let attempt = 0
    const attemptFetch = async (): Promise<void> => {
      try {
        const res = await arkzenFetch(target)
        if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`)
        const json: T = await res.json()
        cache.set(k, json, ttl)
        if (alive && k === key()) {
          data.set(json)
          isError.set(false)
          error.set(null)
        }
      } catch (err) {
        attempt++
        if (attempt < retry) {
          await sleep(retryDelay * Math.pow(2, attempt - 1))
          return attemptFetch()
        }
        if (alive && k === key()) {
          isError.set(true)
          error.set(err instanceof Error ? err.message : 'Unknown error')
        }
      }
    }

    const promise = attemptFetch()
    cache.setInFlight(k, promise)
    try {
      await promise
    } finally {
      cache.clearInFlight(k)
      if (alive) {
        isLoading.set(false)
        isFetching.set(false)
      }
    }
  }

  function load(): void {
    if (!curEnabled) return
    const cached = cache.get<T>(key())
    if (cached) {
      data.set(cached)
      isLoading.set(false)
      if (cache.isStale(key())) fetchData(true)
    } else {
      fetchData(false)
    }
  }

  // Initial fetch + refetch when url / params / enabled change.
  // $effect tracks getters that read $state; stores are subscribed.
  let lastSig = ''
  const sync = () => {
    curUrl = read(url)
    curParams = paramsOpt === undefined ? undefined : read(paramsOpt)
    curEnabled = read(enabledOpt) !== false
    const sig = `${key()}|${curEnabled}`
    if (sig === lastSig) return
    lastSig = sig
    load()
  }
  $effect.pre(() => { sync() })
  const unsubs: Array<() => void> = []
  for (const input of [url, enabledOpt, paramsOpt]) {
    if (isStore(input)) unsubs.push(input.subscribe(() => { if (lastSig) sync() }))
  }

  // Refetch on window focus
  let onFocus: (() => void) | null = null
  if (refetchOnFocus && typeof window !== 'undefined') {
    onFocus = () => { if (curEnabled && cache.isStale(key())) fetchData(true) }
    window.addEventListener('focus', onFocus)
  }

  // Refetch when a mutation invalidates this key
  const unsubscribe = cache.subscribe(keys => {
    if (curEnabled && invalidationHits(key(), keys)) fetchData(true)
  })

  onDestroy(() => {
    alive = false
    unsubscribe()
    for (const u of unsubs) u()
    if (onFocus) window.removeEventListener('focus', onFocus)
  })

  return {
    data:       { subscribe: data.subscribe },
    isLoading:  { subscribe: isLoading.subscribe },
    isFetching: { subscribe: isFetching.subscribe },
    isError:    { subscribe: isError.subscribe },
    error:      { subscribe: error.subscribe },
    refetch:    () => fetchData(false),
  }
}

function buildUrl(url: string, params: Record<string, unknown>): string {
  const qs = new URLSearchParams(
    Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== null && v !== '')
      .map(([k, v]) => [k, String(v)])
  ).toString()
  return qs ? `${url}${url.includes('?') ? '&' : '?'}${qs}` : url
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

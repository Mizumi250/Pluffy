// ============================================================
// ARKZEN ENGINE — useQuery (Angular stack)
// arkzen/core/hooks/useQuery.ts
//
// Angular port of web-core/hooks/useQuery.ts. Same options and result
// fields; each result field is a Signal (destructuring is safe):
//   const { data, isLoading, error, refetch } = useQuery<Note[]>('/api/notes/notes')
//   @for (n of data() ?? []; track n.id) { … }
//
// `url`, `params` and `enabled` may be plain values, getters or signals;
// the query refetches when they change:
//   page = signal(1)
//   q = useQuery(() => `/api/notes/notes?page=${this.page()}`)
// Call it in an injection context (a field initializer or the
// constructor of a component, directive or service), like a React hook.
//
// Features: TTL cache, request dedup, retry with exponential backoff,
// stale-while-revalidate, refetch on window focus, manual refetch, and
// refetch when a mutation invalidates this query's cache key.
// ============================================================

import { DestroyRef, effect, inject, signal, untracked, type Signal } from '@angular/core'
import { useCache, cacheKey, DEFAULT_TTL, invalidationHits } from '../lib/cache'
import { arkzenFetch } from '../stores/authStore'

/** A plain value, a getter (may read signals) or a Signal. */
export type MaybeReactive<T> = T | (() => T) | Signal<T>

export interface UseQueryOptions {
  ttl?:            number                                              // cache TTL in ms (default: 5min)
  enabled?:        MaybeReactive<boolean>                              // false = don't fetch yet
  retry?:          number                                              // retry attempts (default: 3)
  retryDelay?:     number                                              // base delay ms (default: 1000, doubles each attempt)
  refetchOnFocus?: boolean                                             // refetch when window regains focus (default: true)
  params?:         MaybeReactive<Record<string, unknown> | undefined>  // appended to URL as query string
}

export interface UseQueryResult<T> {
  data:       Signal<T | null>
  isLoading:  Signal<boolean>
  isFetching: Signal<boolean>
  isError:    Signal<boolean>
  error:      Signal<string | null>
  refetch:    () => Promise<void>
}

/** Current value of a plain value, getter or signal (tracked when called in a reactive context). */
export function read<T>(v: MaybeReactive<T>): T {
  return typeof v === 'function' ? (v as () => T)() : v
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
  const destroyRef = inject(DestroyRef)

  // Current inputs (updated by the tracking effect below)
  let curUrl     = untracked(() => read(url))
  let curParams  = paramsOpt === undefined ? undefined : untracked(() => read(paramsOpt))
  let curEnabled = untracked(() => read(enabledOpt)) !== false
  const key     = () => cacheKey(curUrl, curParams)
  const fullUrl = () => (curParams ? buildUrl(curUrl, curParams) : curUrl)

  const initial    = cache.get<T>(key())
  const data       = signal<T | null>(initial)
  const isLoading  = signal<boolean>(!initial && curEnabled)
  const isFetching = signal<boolean>(false)
  const isError    = signal<boolean>(false)
  const error      = signal<string | null>(null)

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
  // The effect tracks every signal read by the url / params / enabled getters.
  let lastSig = ''
  effect(() => {
    const u = read(url)
    const p = paramsOpt === undefined ? undefined : read(paramsOpt)
    const e = read(enabledOpt) !== false
    untracked(() => {
      curUrl = u
      curParams = p
      curEnabled = e
      const sig = `${key()}|${curEnabled}`
      if (sig === lastSig) return
      lastSig = sig
      load()
    })
  })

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

  destroyRef.onDestroy(() => {
    alive = false
    unsubscribe()
    if (onFocus) window.removeEventListener('focus', onFocus)
  })

  return {
    data:       data.asReadonly(),
    isLoading:  isLoading.asReadonly(),
    isFetching: isFetching.asReadonly(),
    isError:    isError.asReadonly(),
    error:      error.asReadonly(),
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

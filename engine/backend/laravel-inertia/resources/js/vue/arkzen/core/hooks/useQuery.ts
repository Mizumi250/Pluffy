// ============================================================
// ARKZEN ENGINE — useQuery (Vue+Vite stack)
// arkzen/core/hooks/useQuery.ts
//
// Vue composable port of web-core/hooks/useQuery.ts. Same options and
// result fields; each result field is a Vue ref:
//   const { data, isLoading, error, refetch } = useQuery<Note[]>('/api/notes/notes')
//   <li v-for="n in data ?? []">   (refs unwrap in templates)
//
// `url`, `params` and `enabled` may be plain values, refs or getters;
// the query refetches when they change.
//
// Features: TTL cache, request dedup, retry with exponential backoff,
// stale-while-revalidate, refetch on window focus, manual refetch, and
// refetch when a mutation invalidates this query's cache key.
// ============================================================

import { ref, computed, watch, onScopeDispose, toValue, type Ref, type MaybeRefOrGetter } from 'vue'
import { useCache, cacheKey, DEFAULT_TTL, invalidationHits } from '../lib/cache'
import { arkzenFetch } from '../stores/authStore'

export interface UseQueryOptions {
  ttl?:            number                                        // cache TTL in ms (default: 5min)
  enabled?:        MaybeRefOrGetter<boolean>                     // false = don't fetch yet
  retry?:          number                                        // retry attempts (default: 3)
  retryDelay?:     number                                        // base delay ms (default: 1000, doubles each attempt)
  refetchOnFocus?: boolean                                       // refetch when window regains focus (default: true)
  params?:         MaybeRefOrGetter<Record<string, unknown> | undefined>  // appended to URL as query string
}

export interface UseQueryResult<T> {
  data:       Ref<T | null>
  isLoading:  Ref<boolean>
  isFetching: Ref<boolean>
  isError:    Ref<boolean>
  error:      Ref<string | null>
  refetch:    () => Promise<void>
}

export function useQuery<T = unknown>(
  url: MaybeRefOrGetter<string>,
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

  const cache   = useCache()
  const enabled = computed(() => toValue(enabledOpt) !== false)
  const key     = computed(() => cacheKey(toValue(url), toValue(paramsOpt)))
  const fullUrl = computed(() => {
    const p = toValue(paramsOpt)
    return p ? buildUrl(toValue(url), p) : toValue(url)
  })

  const initial = cache.get<T>(key.value)
  const data       = ref(initial) as Ref<T | null>
  const isLoading  = ref<boolean>(!initial && enabled.value)
  const isFetching = ref<boolean>(false)
  const isError    = ref<boolean>(false)
  const error      = ref<string | null>(null)

  let alive = true
  onScopeDispose(() => { alive = false })

  async function fetchData(isBackground = false): Promise<void> {
    if (!enabled.value) return
    const k = key.value
    const target = fullUrl.value

    const existing = cache.getInFlight(k)
    if (existing) {
      try { await existing } catch { /* handled by the owner */ }
      const cached = cache.get<T>(k)
      if (cached && alive && k === key.value) data.value = cached
      return
    }

    if (!isBackground) isLoading.value = true
    isFetching.value = true
    isError.value = false
    error.value = null

    let attempt = 0
    const attemptFetch = async (): Promise<void> => {
      try {
        const res = await arkzenFetch(target)
        if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`)
        const json: T = await res.json()
        cache.set(k, json, ttl)
        if (alive && k === key.value) {
          data.value = json
          isError.value = false
          error.value = null
        }
      } catch (err) {
        attempt++
        if (attempt < retry) {
          await sleep(retryDelay * Math.pow(2, attempt - 1))
          return attemptFetch()
        }
        if (alive && k === key.value) {
          isError.value = true
          error.value = err instanceof Error ? err.message : 'Unknown error'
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
        isLoading.value = false
        isFetching.value = false
      }
    }
  }

  // Initial fetch + refetch when url / params / enabled change
  watch([key, enabled], () => {
    if (!enabled.value) return
    const cached = cache.get<T>(key.value)
    if (cached) {
      data.value = cached
      isLoading.value = false
      if (cache.isStale(key.value)) fetchData(true)
    } else {
      fetchData(false)
    }
  }, { immediate: true })

  // Refetch on window focus
  if (refetchOnFocus && typeof window !== 'undefined') {
    const handler = () => { if (enabled.value && cache.isStale(key.value)) fetchData(true) }
    window.addEventListener('focus', handler)
    onScopeDispose(() => window.removeEventListener('focus', handler))
  }

  // Refetch when a mutation invalidates this key
  const unsubscribe = cache.subscribe(keys => {
    if (enabled.value && invalidationHits(key.value, keys)) fetchData(true)
  })
  onScopeDispose(unsubscribe)

  return { data, isLoading, isFetching, isError, error, refetch: () => fetchData(false) }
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

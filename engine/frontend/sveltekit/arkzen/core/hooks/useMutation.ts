// ============================================================
// ARKZEN ENGINE — useMutation (Svelte stack)
// arkzen/core/hooks/useMutation.ts
//
// Svelte port of web-core/hooks/useMutation.ts. Same options;
// state fields are Svelte stores ($isLoading in markup):
//   const { mutate, isLoading, error } = useMutation<Note, NoteInput>({
//     method: 'POST', invalidates: ['/api/notes/notes'],
//   })
//   await mutate('/api/notes/notes', { title, body })
//
// POST / PUT / PATCH / DELETE, optimistic update + rollback, cache
// invalidation on success (mounted queries on those keys refetch),
// onSuccess / onError / onSettled callbacks.
// ============================================================

import { writable, type Readable } from 'svelte/store'
import { useCache } from '../lib/cache'
import { arkzenFetch } from '../stores/authStore'

type HttpMethod = 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export interface UseMutationOptions<TData, TVariables> {
  method?:           HttpMethod
  invalidates?:      string[]
  onSuccess?:        (data: TData, variables: TVariables) => void
  onError?:          (error: string, variables: TVariables) => void
  onSettled?:        () => void
  optimisticUpdate?: (variables: TVariables) => void
  rollback?:         () => void
}

export interface UseMutationResult<TData, TVariables> {
  mutate:    (url: string, variables: TVariables) => Promise<TData | null>
  isLoading: Readable<boolean>
  variables: Readable<TVariables | null>
  isError:   Readable<boolean>
  isSuccess: Readable<boolean>
  error:     Readable<string | null>
  data:      Readable<TData | null>
  reset:     () => void
}

export function useMutation<TData = unknown, TVariables = unknown>(
  options: UseMutationOptions<TData, TVariables> = {}
): UseMutationResult<TData, TVariables> {
  const {
    method      = 'POST',
    invalidates = [],
    onSuccess,
    onError,
    onSettled,
    optimisticUpdate,
    rollback,
  } = options

  const cache = useCache()

  const isLoading = writable(false)
  const isError   = writable(false)
  const isSuccess = writable(false)
  const variablesRef = writable<TVariables | null>(null)
  const error     = writable<string | null>(null)
  const data      = writable<TData | null>(null)

  async function mutate(url: string, variables: TVariables): Promise<TData | null> {
    isLoading.set(true)
    variablesRef.set(variables)
    isError.set(false)
    isSuccess.set(false)
    error.set(null)

    if (optimisticUpdate) {
      try { optimisticUpdate(variables) } catch { /* ignore */ }
    }

    try {
      const isForm = typeof FormData !== 'undefined' && variables instanceof FormData
      const body = isForm ? (variables as unknown as FormData) : JSON.stringify(variables)
      const headers: Record<string, string> = {}
      if (!isForm) headers['Content-Type'] = 'application/json'

      const res = await arkzenFetch(url, {
        method,
        headers,
        body: method === 'DELETE' ? undefined : body,
      })

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({ message: res.statusText }))
        throw new Error(errBody.message ?? `HTTP ${res.status}`)
      }

      const result: TData = method === 'DELETE'
        ? ({ message: 'Deleted successfully' } as TData)
        : await res.json()

      data.set(result)
      isSuccess.set(true)

      for (const prefix of invalidates) cache.invalidatePrefix(prefix)

      onSuccess?.(result, variables)
      return result
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      isError.set(true)
      error.set(msg)
      if (rollback) {
        try { rollback() } catch { /* ignore */ }
      }
      onError?.(msg, variables)
      return null
    } finally {
      isLoading.set(false)
      onSettled?.()
    }
  }

  function reset(): void {
    isLoading.set(false)
    isError.set(false)
    isSuccess.set(false)
    variablesRef.set(null)
    error.set(null)
    data.set(null)
  }

  const ro = <V>(s: { subscribe: Readable<V>['subscribe'] }): Readable<V> => ({ subscribe: s.subscribe })
  return {
    mutate, reset,
    isLoading: ro(isLoading), variables: ro(variablesRef), isError: ro(isError),
    isSuccess: ro(isSuccess), error: ro(error), data: ro(data),
  }
}

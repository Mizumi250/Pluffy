// ============================================================
// ARKZEN ENGINE — useMutation (Angular stack)
// arkzen/core/hooks/useMutation.ts
//
// Angular port of web-core/hooks/useMutation.ts. Same options;
// state fields are Signals (isLoading() in templates):
//   const { mutate, isLoading, error } = useMutation<Note, NoteInput>({
//     method: 'POST', invalidates: ['/api/notes/notes'],
//   })
//   await mutate('/api/notes/notes', { title, body })
//
// POST / PUT / PATCH / DELETE, optimistic update + rollback, cache
// invalidation on success (mounted queries on those keys refetch),
// onSuccess / onError / onSettled callbacks.
// ============================================================

import { signal, type Signal } from '@angular/core'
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
  isLoading: Signal<boolean>
  variables: Signal<TVariables | null>
  isError:   Signal<boolean>
  isSuccess: Signal<boolean>
  error:     Signal<string | null>
  data:      Signal<TData | null>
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

  const isLoading = signal(false)
  const isError   = signal(false)
  const isSuccess = signal(false)
  const variablesRef = signal<TVariables | null>(null)
  const error     = signal<string | null>(null)
  const data      = signal<TData | null>(null)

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

  return {
    mutate, reset,
    isLoading: isLoading.asReadonly(), variables: variablesRef.asReadonly(), isError: isError.asReadonly(),
    isSuccess: isSuccess.asReadonly(), error: error.asReadonly(), data: data.asReadonly(),
  }
}

// ============================================================
// ARKZEN ENGINE — useMutation (Vue+Vite stack)
// arkzen/core/hooks/useMutation.ts
//
// Vue composable port of web-core/hooks/useMutation.ts. Same options;
// state fields are refs:
//   const { mutate, isLoading, error } = useMutation<Note, NoteInput>({
//     method: 'POST', invalidates: ['/api/notes/notes'],
//   })
//   await mutate('/api/notes/notes', { title, body })
//
// POST / PUT / PATCH / DELETE, optimistic update + rollback, cache
// invalidation on success (mounted queries on those keys refetch),
// onSuccess / onError / onSettled callbacks.
// ============================================================

import { ref, type Ref } from 'vue'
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
  isLoading: Ref<boolean>
  variables: Ref<TVariables | null>
  isError:   Ref<boolean>
  isSuccess: Ref<boolean>
  error:     Ref<string | null>
  data:      Ref<TData | null>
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

  const isLoading = ref(false)
  const isError   = ref(false)
  const isSuccess = ref(false)
  const variablesRef = ref(null) as Ref<TVariables | null>
  const error     = ref<string | null>(null)
  const data      = ref(null) as Ref<TData | null>

  async function mutate(url: string, variables: TVariables): Promise<TData | null> {
    isLoading.value = true
    variablesRef.value = variables
    isError.value = false
    isSuccess.value = false
    error.value = null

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

      data.value = result
      isSuccess.value = true

      for (const prefix of invalidates) cache.invalidatePrefix(prefix)

      onSuccess?.(result, variables)
      return result
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      isError.value = true
      error.value = msg
      if (rollback) {
        try { rollback() } catch { /* ignore */ }
      }
      onError?.(msg, variables)
      return null
    } finally {
      isLoading.value = false
      onSettled?.()
    }
  }

  function reset(): void {
    isLoading.value = false
    isError.value = false
    isSuccess.value = false
    variablesRef.value = null
    error.value = null
    data.value = null
  }

  return { mutate, isLoading, variables: variablesRef, isError, isSuccess, error, data, reset }
}

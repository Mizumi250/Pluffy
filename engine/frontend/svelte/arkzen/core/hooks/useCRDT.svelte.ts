// ============================================================
// ARKZEN ENGINE — useCRDT (Svelte stack)
// arkzen/core/hooks/useCRDT.svelte.ts
//
// Svelte port of web-core/hooks/useCRDT.ts: Last-Write-Wins register per
// field with Lamport timestamps. `state` is a reactive ($state) object,
// read it as state.title; `clock` is a Svelte store.
//   const { state, update, merge } = useCRDT({ id: 'doc-1', initial: { title: '' } })
//   const change = update('title', 'New')   // broadcast `change` over useWebSocket
//   merge(incoming)                          // apply a remote change
// ============================================================

import { writable, get, type Readable } from 'svelte/store'

type LWWField<T> = { value: T; timestamp: number; clientId: string }

type CRDTDocument<T extends Record<string, unknown>> = { [K in keyof T]: LWWField<T[K]> }

export interface CRDTChange<T extends Record<string, unknown>> {
  field:     keyof T
  value:     T[keyof T]
  timestamp: number
  clientId:  string
}

export interface UseCRDTOptions<T extends Record<string, unknown>> {
  id:      string
  initial: T
}

export interface UseCRDTResult<T extends Record<string, unknown>> {
  state:     Readonly<T>
  update:    (field: keyof T, value: T[keyof T]) => CRDTChange<T>
  merge:     (change: CRDTChange<T>) => void
  mergeMany: (changes: CRDTChange<T>[]) => void
  clock:     Readable<number>
}

const CLIENT_ID = (() => {
  try {
    if (typeof sessionStorage === 'undefined') return 'server'
    const stored = sessionStorage.getItem('arkzen_crdt_client_id')
    if (stored) return stored
    const id = `client_${Math.random().toString(36).slice(2, 9)}`
    sessionStorage.setItem('arkzen_crdt_client_id', id)
    return id
  } catch {
    return `client_${Math.random().toString(36).slice(2, 9)}`
  }
})()

export function useCRDT<T extends Record<string, unknown>>(options: UseCRDTOptions<T>): UseCRDTResult<T> {
  const { initial } = options

  const doc = {} as CRDTDocument<T>
  for (const key in initial) doc[key] = { value: initial[key], timestamp: 0, clientId: CLIENT_ID }

  const state = $state({ ...initial }) as T
  const clock = writable(0)

  function apply(field: keyof T, entry: LWWField<T[keyof T]>): void {
    doc[field] = entry as CRDTDocument<T>[keyof T]
    ;(state as Record<keyof T, unknown>)[field] = entry.value
  }

  function update(field: keyof T, value: T[keyof T]): CRDTChange<T> {
    clock.update(c => c + 1)
    const now = get(clock)
    const change: CRDTChange<T> = { field, value, timestamp: now, clientId: CLIENT_ID }
    apply(field, { value, timestamp: now, clientId: CLIENT_ID })
    return change
  }

  function merge(change: CRDTChange<T>): void {
    const { field, value, timestamp, clientId } = change
    const current = doc[field]
    clock.set(Math.max(get(clock), timestamp) + 1)
    if (!current || timestamp > current.timestamp) {
      apply(field, { value, timestamp, clientId })
    } else if (timestamp === current.timestamp && clientId < current.clientId) {
      apply(field, { value, timestamp, clientId })
    }
  }

  function mergeMany(changes: CRDTChange<T>[]): void {
    for (const c of changes) merge(c)
  }

  return { state: state as Readonly<T>, update, merge, mergeMany, clock: { subscribe: clock.subscribe } }
}

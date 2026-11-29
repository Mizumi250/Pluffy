// ext.storage: typed access to the extension storage areas (local, sync, session).
//
//   await ext.storage.set('theme', 'dark')            // local area
//   const theme = await ext.storage.get('theme', 'light')
//   const unwatch = ext.storage.watch<string>('theme', (value) => { ... })
//   await ext.storage.sync.set('prefs', { a: 1 })     // synced between the person's browsers
//
// Needs the "storage" permission, which the emitter adds when the code uses ext.storage or ext.auth.
import { storage as wxtStorage } from 'wxt/utils/storage'

export type StorageArea = 'local' | 'sync' | 'session'

function area(name: StorageArea) {
  const full = (key: string) => `${name}:${key}` as `${StorageArea}:${string}`
  return {
    /** Reads a value. `fallback` is returned when nothing is stored. */
    async get<T>(key: string, fallback?: T): Promise<T | undefined> {
      const value = await wxtStorage.getItem<T>(full(key))
      return value ?? fallback
    },
    set:    <T>(key: string, value: T) => wxtStorage.setItem<T>(full(key), value),
    remove: (key: string)              => wxtStorage.removeItem(full(key)),
    /** Calls `callback` when the value changes. Returns a function that stops watching. */
    watch:  <T>(key: string, callback: (value: T | null, previous: T | null) => void) => wxtStorage.watch<T>(full(key), callback),
  }
}

export const storage = { ...area('local'), local: area('local'), sync: area('sync'), session: area('session') }

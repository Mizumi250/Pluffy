// ============================================================
// ARKZEN ENGINE - EXTENSION AUTH STORE v1
//
// The extension counterpart of the shared web auth store. It has the same exports at the same import path
// (@/arkzen/core/stores/authStore), so shared code written for the web (useQuery, useMutation and
// components that call arkzenFetch) runs in an extension unchanged.
//
// Differences from the web store:
//   - The backend is reached at an absolute base URL (the extension has no page origin to be relative to).
//   - The token lives in chrome.storage.local (key arkzen-auth-<slug>), not in localStorage and a cookie.
//     It needs the "storage" permission, which the emitter adds automatically.
//   - Popup, side panel, pages and the background are separate JavaScript contexts. A change of the token in
//     one of them reaches the others through storage.onChanged.
//   - Social sign-in is not available yet.
// ============================================================
import { create } from 'zustand'
import { persist, createJSONStorage, type StateStorage } from 'zustand/middleware'
import { useEffect, useState } from 'react'
import { browser } from 'wxt/browser'
import { getSlug, resolveApiUrl, setSlug } from '../../runtime/config'

// ── helpers ───────────────────────────────────────────────────────────

/** Parses a JSON response, and turns an HTML or empty answer into a message a person can act on. */
export async function safeJson<T = Record<string, unknown>>(res: Response): Promise<T> {
  const text = await res.text()
  try {
    return JSON.parse(text) as T
  } catch {
    const status = res.status
    if (status === 0 || !res.url) throw new Error('Cannot reach the server. Is the backend running?')
    if (status >= 500)            throw new Error(`Backend request failed (${status}). Confirm the backend is running and check its logs.`)
    if (status === 404)           throw new Error(`API route not found (${status}). Check your backend routes.`)
    throw new Error(`Unexpected server response (${status}). Expected JSON.`)
  }
}

const authBase = () => resolveApiUrl(`/api/${getSlug()}/auth`)

// ── types ─────────────────────────────────────────────────────────────

export interface ArkzenUser {
  id:         number
  name:       string
  email:      string
  role?:      string
  created_at: string
  updated_at: string
}

interface AuthState {
  user:            ArkzenUser | null
  token:           string | null
  isAuthenticated: boolean
  isLoading:       boolean

  login:       (email: string, password: string) => Promise<void>
  register:    (name: string, email: string, password: string, passwordConfirmation: string) => Promise<void>
  logout:      () => Promise<void>
  fetchMe:     () => Promise<void>
  refreshUser: () => Promise<void>
  setToken:    (token: string, user: ArkzenUser) => void
  clear:       () => void
}

// ── storage ───────────────────────────────────────────────────────────

const storageKey = (): string => {
  try { return `arkzen-auth-${getSlug()}` } catch { return 'arkzen-auth-default' }
}

const hasStorageApi = (): boolean => {
  try { return typeof browser?.storage?.local?.get === 'function' } catch { return false }
}

const extensionStorage: StateStorage = {
  getItem: async (name) => {
    const found = await browser.storage.local.get(name)
    const value = found[name]
    return typeof value === 'string' ? value : null
  },
  setItem:    async (name, value) => { await browser.storage.local.set({ [name]: value }) },
  removeItem: async (name)        => { await browser.storage.local.remove(name) },
}

// ── store ─────────────────────────────────────────────────────────────

const JSON_HEADERS = { 'Content-Type': 'application/json', 'Accept': 'application/json' }

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user:            null,
      token:           null,
      isAuthenticated: false,
      isLoading:       false,

      login: async (email, password) => {
        set({ isLoading: true })
        try {
          const res  = await fetch(`${authBase()}/login`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ email, password }) })
          const data = await safeJson<{ user: ArkzenUser; token: string; message?: string }>(res)
          if (!res.ok) throw new Error(data.message ?? 'Login failed. Check your credentials.')
          set({ user: data.user, token: data.token, isAuthenticated: true })
        } finally {
          set({ isLoading: false })
        }
      },

      register: async (name, email, password, passwordConfirmation) => {
        set({ isLoading: true })
        try {
          const res  = await fetch(`${authBase()}/register`, {
            method: 'POST', headers: JSON_HEADERS,
            body: JSON.stringify({ name, email, password, password_confirmation: passwordConfirmation }),
          })
          const data = await safeJson<{ user: ArkzenUser; token: string; message?: string }>(res)
          if (!res.ok) throw new Error(data.message ?? 'Registration failed.')
          set({ user: data.user, token: data.token, isAuthenticated: true })
        } finally {
          set({ isLoading: false })
        }
      },

      logout: async () => {
        const { token } = get()
        try {
          await fetch(`${authBase()}/logout`, { method: 'POST', headers: { ...JSON_HEADERS, 'Authorization': `Bearer ${token}` } })
        } catch {
          // log out locally even if the request fails
        } finally {
          set({ user: null, token: null, isAuthenticated: false })
        }
      },

      fetchMe: async () => {
        const { token } = get()
        if (!token) { set({ isAuthenticated: false }); return }
        set({ isLoading: true })
        try {
          const res = await fetch(`${authBase()}/me`, { headers: { 'Authorization': `Bearer ${token}`, 'Accept': 'application/json' } })
          if (!res.ok) { set({ user: null, token: null, isAuthenticated: false }); return }
          const user = await safeJson<ArkzenUser>(res)
          set({ user, isAuthenticated: true })
        } catch {
          set({ user: null, token: null, isAuthenticated: false })
        } finally {
          set({ isLoading: false })
        }
      },

      refreshUser: async () => { await get().fetchMe() },

      setToken: (token, user) => { set({ token, user, isAuthenticated: true }) },

      clear: () => { set({ user: null, token: null, isAuthenticated: false }) },
    }),
    {
      // resolved lazily, so a slug set with setActiveTatemono() after import is still honoured
      get name() { return storageKey() },
      storage:       createJSONStorage(() => extensionStorage),
      partialize:    (state) => ({ token: state.token }),
      // hydration starts below, and only when the storage API exists (tests and plain pages have none)
      skipHydration: true,
    }
  )
)

if (hasStorageApi()) {
  void useAuthStore.persist.rehydrate()

  // The popup, the side panel and the background each have their own copy of this store.
  // When one of them logs in or out, the others follow. The new token is applied directly: rehydrate()
  // keeps the current state when nothing is stored any more, so it would never carry a logout across.
  browser.storage.onChanged.addListener((changes, area) => {
    const change = changes[storageKey()]
    if (area !== 'local' || !change) return
    let token: string | null = null
    try { token = (JSON.parse(String(change.newValue ?? 'null')) as { state?: { token?: string | null } } | null)?.state?.token ?? null } catch { /* removed or malformed */ }
    if (token === useAuthStore.getState().token) return   // our own write
    if (!token) {
      useAuthStore.setState({ token: null, user: null, isAuthenticated: false })
    } else {
      useAuthStore.setState({ token })
      void useAuthStore.getState().fetchMe()   // learn who the new token belongs to
    }
  })
}

// ── hydration hook ────────────────────────────────────────────────────
// true once the token has been read from storage. Call it at the top of a layout and render nothing until it is.

export function useAuthStoreHydrated(tatemono?: string): boolean {
  if (tatemono) setSlug(tatemono)
  const [hydrated, setHydrated] = useState(() => useAuthStore.persist?.hasHydrated() ?? true)

  useEffect(() => {
    if (hydrated) return
    if (!useAuthStore.persist) { setHydrated(true); return }
    const unsubscribe = useAuthStore.persist.onFinishHydration(() => setHydrated(true))
    if (useAuthStore.persist.hasHydrated()) setHydrated(true)
    return unsubscribe
  }, [])

  return hydrated
}

// ── fetch helpers ─────────────────────────────────────────────────────
// Relative urls (/api/<slug>/...) are resolved against the backend base URL of the extension.

export async function arkzenFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const token = useAuthStore.getState().token
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData

  return fetch(resolveApiUrl(url), {
    ...options,
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      'Accept': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
      ...options.headers,
    },
  })
}

export async function arkzenGet<T = unknown>(url: string): Promise<T> {
  const res = await arkzenFetch(url)
  return safeJson<T>(res)
}

// ── social sign-in: not available in extensions yet ───────────────────
// These exist so shared code that imports them still builds.

export async function getOAuthProviders(): Promise<string[]> { return [] }
export function oauthLoginUrl(_provider: string): string {
  throw new Error('[Arkzen] Social sign-in is not available in extensions yet.')
}
export function consumeOAuthError(): string | null { return null }

// ── tatemono helper ───────────────────────────────────────────────────

export function setActiveTatemono(slug: string): void {
  setSlug(slug)
}

// ============================================================
// ARKZEN ENGINE — AUTH STORE (Svelte stack) v1.0
// Svelte 5 port of engine/shared/arkzen/web-core/stores/authStore.ts.
// Same API names, same backend routes (/api/<slug>/auth/*), same
// persisted slot (localStorage `arkzen-auth-<slug>` holding
// {"state":{"token":...},"version":0}) and cookie, so a session and
// the OAuth hash hand-off behave exactly as on the React stacks.
//
// The state is a Svelte 5 `$state` object (this file is .svelte.ts):
//   const auth = useAuthStore()      // reactive: auth.user, auth.isAuthenticated…
//   await auth.login(email, password)
//   useAuthStore.getState().token    // same object, same as zustand
// Read fields from the object (auth.user); destructuring a field reads it once.
//
// Hydration is synchronous (localStorage), so useAuthStoreHydrated()
// is a readable store that is already true. It exists for API parity.
// ============================================================

import { readable, type Readable } from 'svelte/store'

declare global {
  interface Window {
    __ARKZEN_TATEMONO__?: string
  }
}

function currentSlug(): string | undefined {
  return typeof window !== 'undefined' ? window.__ARKZEN_TATEMONO__ : undefined
}

function getSlug(): string {
  const s = currentSlug()
  if (!s) throw new Error('[Arkzen] window.__ARKZEN_TATEMONO__ is not set. Did you forget to call setActiveTatemono() in your tatemono?')
  return s
}

function getAuthBase(): string {
  return `/api/${getSlug()}/auth`
}

function storageKey(slug?: string): string {
  return `arkzen-auth-${slug ?? currentSlug() ?? 'default'}`
}

// ─── Cookie helpers ──────────────────────────────────────────

function setCookie(slug: string, token: string): void {
  if (typeof document === 'undefined') return
  document.cookie = `arkzen-auth-${slug}=${token}; path=/; SameSite=Lax`
}

function clearCookie(slug: string): void {
  if (typeof document === 'undefined') return
  document.cookie = `arkzen-auth-${slug}=; path=/; max-age=0`
}

// ─── Safe JSON ───────────────────────────────────────────────

async function safeJson<T = Record<string, unknown>>(res: Response): Promise<T> {
  const text = await res.text()
  try {
    return JSON.parse(text) as T
  } catch {
    const status = res.status
    if (status === 0 || !res.url) throw new Error('Cannot reach the server. Is the backend running?')
    if (status >= 500)            throw new Error(`Backend request failed (${status}). Confirm the selected backend is running and check its logs.`)
    if (status === 404)           throw new Error(`API route not found (${status}). Check your backend routes.`)
    throw new Error(`Unexpected server response (${status}). Expected JSON but got HTML.`)
  }
}

// ─── Types ───────────────────────────────────────────────────

export interface ArkzenUser {
  id:         number
  name:       string
  email:      string
  role?:      string
  created_at: string
  updated_at: string
}

export interface AuthState {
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

// ─── Persistence (same format as zustand/persist) ────────────

function readToken(slug?: string): string | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(storageKey(slug))
    if (!raw) return null
    const parsed = JSON.parse(raw) as { state?: { token?: string | null } }
    return parsed.state?.token ?? null
  } catch {
    return null
  }
}

function writeToken(token: string | null): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(storageKey(), JSON.stringify({ state: { token }, version: 0 }))
  } catch { /* storage blocked */ }
}

// ─── Social sign-in hash pickup (same as the React store) ────

const OAUTH_HASH_TOKEN = 'arkzen_oauth_token'
const OAUTH_HASH_SLUG  = 'arkzen_oauth_slug'
const OAUTH_HASH_ERROR = 'arkzen_oauth_error'

function consumeOAuthHash(): void {
  if (typeof window === 'undefined' || !window.location.hash) return
  try {
    const params = new URLSearchParams(window.location.hash.replace(/^#/, ''))
    const token  = params.get(OAUTH_HASH_TOKEN)
    const slug   = params.get(OAUTH_HASH_SLUG)
    const error  = params.get(OAUTH_HASH_ERROR)
    if (!token && !error) return

    if (token && slug && /^[a-z0-9][a-z0-9-]*$/.test(slug)) {
      window.localStorage.setItem(`arkzen-auth-${slug}`, JSON.stringify({ state: { token }, version: 0 }))
      setCookie(slug, token)
    }
    if (error) window.sessionStorage.setItem('arkzen-oauth-error', error)

    params.delete(OAUTH_HASH_TOKEN); params.delete(OAUTH_HASH_SLUG); params.delete(OAUTH_HASH_ERROR)
    const rest = params.toString()
    window.history.replaceState(null, '', window.location.pathname + window.location.search + (rest ? `#${rest}` : ''))
  } catch {
    // storage blocked or malformed hash
  }
}

consumeOAuthHash()

// ─── Store ───────────────────────────────────────────────────

const state: AuthState = $state({
  user:            null as ArkzenUser | null,
  token:           readToken(),
  isAuthenticated: false,
  isLoading:       false,

  async login(email: string, password: string) {
    state.isLoading = true
    try {
      const res  = await fetch(`${getAuthBase()}/login`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body:    JSON.stringify({ email, password }),
      })
      const data = await safeJson<{ user: ArkzenUser; token: string; message?: string }>(res)
      if (!res.ok) throw new Error(data.message ?? 'Login failed. Check your credentials.')
      applySession(data.token, data.user)
    } finally {
      state.isLoading = false
    }
  },

  async register(name: string, email: string, password: string, passwordConfirmation: string) {
    state.isLoading = true
    try {
      const res  = await fetch(`${getAuthBase()}/register`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body:    JSON.stringify({ name, email, password, password_confirmation: passwordConfirmation }),
      })
      const data = await safeJson<{ user: ArkzenUser; token: string; message?: string }>(res)
      if (!res.ok) throw new Error(data.message ?? 'Registration failed.')
      applySession(data.token, data.user)
    } finally {
      state.isLoading = false
    }
  },

  async logout() {
    const token = state.token
    try {
      await fetch(`${getAuthBase()}/logout`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'Authorization': `Bearer ${token}` },
      })
    } catch {
      // logout locally even if the request fails
    } finally {
      state.clear()
    }
  },

  async fetchMe() {
    const token = state.token
    if (!token) { state.isAuthenticated = false; return }
    state.isLoading = true
    try {
      const res = await fetch(`${getAuthBase()}/me`, {
        headers: { 'Authorization': `Bearer ${token}`, 'Accept': 'application/json' },
      })
      if (!res.ok) { state.clear(); return }
      const user = await safeJson<ArkzenUser>(res)
      state.user = user
      state.isAuthenticated = true
    } catch {
      state.clear()
    } finally {
      state.isLoading = false
    }
  },

  async refreshUser() {
    await state.fetchMe()
  },

  setToken(token: string, user: ArkzenUser) {
    applySession(token, user)
  },

  clear() {
    state.user = null
    state.token = null
    state.isAuthenticated = false
    writeToken(null)
    const slug = currentSlug()
    if (slug) clearCookie(slug)
  },
})

function applySession(token: string, user: ArkzenUser): void {
  state.token = token
  state.user = user
  state.isAuthenticated = true
  writeToken(token)
  setCookie(getSlug(), token)
}

type AuthStoreFn = {
  (): AuthState
  getState: () => AuthState
}

/** Reactive auth state + actions. Destructure actions freely; read fields from the object. */
export const useAuthStore: AuthStoreFn = Object.assign(() => state, { getState: () => state })

const hydrated = readable(true)

/** Always true on this stack (localStorage is read synchronously). */
export function useAuthStoreHydrated(tatemono?: string): Readable<boolean> {
  if (tatemono && currentSlug() !== tatemono) setActiveTatemono(tatemono)
  return hydrated
}

// ─── Fetch helpers ───────────────────────────────────────────

export async function arkzenFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const token = state.token
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData
  return fetch(url, {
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

// ─── Social sign-in helpers ──────────────────────────────────

export async function getOAuthProviders(): Promise<string[]> {
  try {
    const res  = await fetch(`${getAuthBase()}/oauth/providers`, { headers: { 'Accept': 'application/json' } })
    if (!res.ok) return []
    const data = await safeJson<{ providers?: { id: string; enabled?: boolean }[] }>(res)
    return (data.providers ?? []).filter(p => p.enabled !== false).map(p => p.id)
  } catch {
    return []
  }
}

export function oauthLoginUrl(provider: string): string {
  return `${getAuthBase()}/oauth/${encodeURIComponent(provider)}/redirect`
}

export function consumeOAuthError(): string | null {
  if (typeof window === 'undefined') return null
  try {
    const msg = window.sessionStorage.getItem('arkzen-oauth-error')
    if (msg) window.sessionStorage.removeItem('arkzen-oauth-error')
    return msg
  } catch {
    return null
  }
}

// ─── Active tatemono ─────────────────────────────────────────
// Switching tatemono (the hub hosts several in one SPA) loads that
// tatemono's own persisted token, so sessions never leak across them.

export function setActiveTatemono(slug: string): void {
  if (typeof window === 'undefined') return
  if (window.__ARKZEN_TATEMONO__ === slug) return
  window.__ARKZEN_TATEMONO__ = slug
  state.token = readToken(slug)
  state.user = null
  state.isAuthenticated = false
}

export function getActiveTatemono(): string | undefined {
  return currentSlug()
}

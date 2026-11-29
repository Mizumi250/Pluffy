// Tests for ext.api, ext.auth, ext.storage and ext.messages against mocked browser APIs. Run: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'

// ── mocks (they have to exist before the runtime is imported) ──────────

type Listener = (...args: any[]) => unknown
const sleep = (ms = 5) => new Promise(r => setTimeout(r, ms))

function makeArea(name: string, onChanged: Listener[]) {
  const data: Record<string, unknown> = {}
  const listeners: Listener[] = []
  const changed = (changes: Record<string, { oldValue?: unknown; newValue?: unknown }>) => {
    for (const l of [...listeners, ...onChanged]) l(changes, name)
  }
  return {
    data,
    get: async (keys?: string | string[] | null) => {
      const list = keys == null ? Object.keys(data) : Array.isArray(keys) ? keys : [keys]
      return Object.fromEntries(list.filter(k => k in data).map(k => [k, data[k]]))
    },
    set: async (items: Record<string, unknown>) => {
      const changes: Record<string, { oldValue?: unknown; newValue?: unknown }> = {}
      for (const [k, v] of Object.entries(items)) { changes[k] = { oldValue: data[k], newValue: v }; data[k] = v }
      changed(changes)
    },
    remove: async (keys: string | string[]) => {
      const changes: Record<string, { oldValue?: unknown; newValue?: unknown }> = {}
      for (const k of Array.isArray(keys) ? keys : [keys]) { if (k in data) { changes[k] = { oldValue: data[k] }; delete data[k] } }
      changed(changes)
    },
    clear: async () => { for (const k of Object.keys(data)) delete data[k] },
    onChanged: { addListener: (l: Listener) => listeners.push(l), removeListener: (l: Listener) => { const i = listeners.indexOf(l); if (i >= 0) listeners.splice(i, 1) } },
    setAccessLevel: async () => {},
    listeners,
  }
}

const globalChanged: Listener[] = []
const areas = { local: makeArea('local', globalChanged), sync: makeArea('sync', globalChanged), session: makeArea('session', globalChanged) }
const messageListeners: Listener[] = []

function deliver(message: unknown): Promise<unknown> {
  return new Promise(resolve => {
    let async = false
    for (const l of [...messageListeners]) {
      if (l(message, { id: 'sender' }, (reply: unknown) => resolve(reply)) === true) async = true
    }
    if (!async) resolve(undefined)
  })
}

;(globalThis as any).__ARKZEN_EXT__ = { slug: 'notes', apiBase: 'https://api.test/' }
;(globalThis as any).chrome = {
  runtime: {
    id: 'test-ext',
    sendMessage: (message: unknown) => deliver(message),
    onMessage: { addListener: (l: Listener) => messageListeners.push(l), removeListener: (l: Listener) => { const i = messageListeners.indexOf(l); if (i >= 0) messageListeners.splice(i, 1) } },
  },
  tabs: { sendMessage: (_tabId: number, message: unknown) => deliver(message) },
  storage: { ...areas, onChanged: { addListener: (l: Listener) => globalChanged.push(l), removeListener: () => {} } },
}

// the token is already stored when the runtime starts, as after a browser restart
areas.local.data['arkzen-auth-notes'] = JSON.stringify({ state: { token: 'stored-token' }, version: 0 })

// fetch is mocked per test
interface Call { url: string; init: RequestInit & { headers: Record<string, string> } }
let calls: Call[] = []
let respond: (url: string, init: RequestInit) => { status?: number; body?: unknown; text?: string } = () => ({ body: {} })
const mockFetch = async (url: string, init: any = {}) => {
  calls.push({ url, init })
  const r = respond(url, init)
  const status = r.status ?? 200
  const text = r.text ?? (r.status === 204 ? '' : JSON.stringify(r.body ?? {}))
  return { ok: status >= 200 && status < 300, status, url, text: async () => text }
}
;(globalThis as any).fetch = mockFetch
// every test starts from the same fetch, because some tests replace it
const reset = () => { calls = []; respond = () => ({ body: {} }); ;(globalThis as any).fetch = mockFetch }

const { extConfig, resolveApiUrl, getSlug, setSlug } = await import('./config')
const { useAuthStore, arkzenFetch, arkzenGet, useAuthStoreHydrated, getOAuthProviders, oauthLoginUrl, consumeOAuthError } = await import('../core/stores/authStore')
const { api, ApiError } = await import('./api')
const { storage } = await import('./storage')
const { messages } = await import('./messages')
const { ext } = await import('./ext')

const USER = { id: 1, name: 'Ada', email: 'ada@example.com', created_at: 'x', updated_at: 'x' }

// ── config ──

test('config: the build settings, base URL resolution and the missing cases', () => {
  assert.deepEqual(extConfig(), { slug: 'notes', apiBase: 'https://api.test/' })
  assert.equal(getSlug(), 'notes')
  assert.equal(resolveApiUrl('/api/notes/items'), 'https://api.test/api/notes/items')
  assert.equal(resolveApiUrl('api/notes/items'), 'https://api.test/api/notes/items')
  assert.equal(resolveApiUrl('https://elsewhere.test/x'), 'https://elsewhere.test/x')
  assert.equal(resolveApiUrl('chrome-extension://abc/page.html'), 'chrome-extension://abc/page.html')
  setSlug('other'); assert.equal(getSlug(), 'other'); setSlug('notes')
})

// ── auth store ──

test('auth: the token stored before startup is loaded (hydration from chrome.storage)', async () => {
  await sleep(20)
  assert.equal(useAuthStore.persist.hasHydrated(), true)
  assert.equal(useAuthStore.getState().token, 'stored-token')
})

test('auth: login posts to the absolute auth url, keeps user and token, persists only the token', async () => {
  reset()
  respond = () => ({ body: { user: USER, token: 'T1' } })
  await useAuthStore.getState().login('ada@example.com', 'secret')
  assert.equal(calls[0]!.url, 'https://api.test/api/notes/auth/login')
  assert.equal(calls[0]!.init.method, 'POST')
  assert.deepEqual(JSON.parse(String(calls[0]!.init.body)), { email: 'ada@example.com', password: 'secret' })
  const s = useAuthStore.getState()
  assert.deepEqual([s.token, s.user, s.isAuthenticated, s.isLoading], ['T1', USER, true, false])
  await sleep()
  assert.deepEqual(JSON.parse(String(areas.local.data['arkzen-auth-notes'])), { state: { token: 'T1' }, version: 0 })
})

test('auth: a failed login throws the server message and clears the loading flag', async () => {
  reset()
  respond = () => ({ status: 422, body: { message: 'Invalid credentials.' } })
  await assert.rejects(useAuthStore.getState().login('a@b.c', 'x'), /Invalid credentials\./)
  assert.equal(useAuthStore.getState().isLoading, false)
  respond = () => ({ status: 500, text: '<html>oops</html>' })
  await assert.rejects(useAuthStore.getState().login('a@b.c', 'x'), /Backend request failed \(500\)/)
})

test('auth: register sends password_confirmation', async () => {
  reset()
  respond = () => ({ body: { user: USER, token: 'T2' } })
  await useAuthStore.getState().register('Ada', 'ada@example.com', 'secret', 'secret')
  assert.equal(calls[0]!.url, 'https://api.test/api/notes/auth/register')
  assert.deepEqual(JSON.parse(String(calls[0]!.init.body)), { name: 'Ada', email: 'ada@example.com', password: 'secret', password_confirmation: 'secret' })
  assert.equal(useAuthStore.getState().token, 'T2')
})

test('auth: fetchMe sends the bearer token and sets the user; a rejected token logs out', async () => {
  reset()
  respond = () => ({ body: USER })
  await useAuthStore.getState().fetchMe()
  assert.equal(calls[0]!.url, 'https://api.test/api/notes/auth/me')
  assert.equal(calls[0]!.init.headers['Authorization'], 'Bearer T2')
  assert.deepEqual(useAuthStore.getState().user, USER)
  respond = () => ({ status: 401, body: { message: 'Unauthenticated.' } })
  await useAuthStore.getState().fetchMe()
  assert.deepEqual([useAuthStore.getState().token, useAuthStore.getState().isAuthenticated], [null, false])
})

test('auth: logout calls the backend with the token and clears locally even when the call fails', async () => {
  reset()
  useAuthStore.getState().setToken('T3', USER)
  respond = () => ({ body: {} })
  await useAuthStore.getState().logout()
  assert.equal(calls[0]!.url, 'https://api.test/api/notes/auth/logout')
  assert.equal(calls[0]!.init.headers['Authorization'], 'Bearer T3')
  assert.equal(useAuthStore.getState().token, null)
  useAuthStore.getState().setToken('T4', USER)
  ;(globalThis as any).fetch = async () => { throw new Error('offline') }
  await useAuthStore.getState().logout()
  assert.equal(useAuthStore.getState().token, null)
})

test('auth: fetchMe without a token does not call the backend', async () => {
  reset()
  useAuthStore.getState().clear()
  await useAuthStore.getState().fetchMe()
  assert.equal(calls.length, 0)
})

test('auth: a token changed in another context (popup vs background) reaches this store', async () => {
  reset()
  respond = (url) => url.endsWith('/auth/me') ? { body: USER } : { body: {} }
  useAuthStore.getState().clear(); await sleep()
  // another context logged in: this one adopts the token and learns the user
  await areas.local.set({ 'arkzen-auth-notes': JSON.stringify({ state: { token: 'FROM-OTHER' }, version: 0 }) })
  await sleep(20)
  assert.equal(useAuthStore.getState().token, 'FROM-OTHER')
  assert.equal(calls.find(c => c.url.endsWith('/auth/me'))?.init.headers['Authorization'], 'Bearer FROM-OTHER')
  assert.deepEqual(useAuthStore.getState().user, USER)
  // and it logged out
  await areas.local.remove('arkzen-auth-notes')
  await sleep(20)
  assert.deepEqual([useAuthStore.getState().token, useAuthStore.getState().user, useAuthStore.getState().isAuthenticated], [null, null, false])
})

test('auth: our own write does not trigger a rehydrate loop', async () => {
  let writes = 0
  const original = areas.local.set
  areas.local.set = async (items: Record<string, unknown>) => { writes++; return original(items) }
  useAuthStore.getState().setToken('LOOP-CHECK', USER)
  await sleep(50)
  areas.local.set = original
  assert.ok(writes <= 2, `storage was written ${writes} times for one change`)
  assert.equal(useAuthStore.getState().token, 'LOOP-CHECK')
})

test('auth: social sign-in stubs exist, so shared code still imports, and say they are unavailable', async () => {
  assert.deepEqual(await getOAuthProviders(), [])
  assert.equal(consumeOAuthError(), null)
  assert.throws(() => oauthLoginUrl('github'), /not available in extensions/)
  assert.equal(typeof useAuthStoreHydrated, 'function')
})

// ── arkzenFetch ──

test('arkzenFetch: resolves relative urls, adds json headers and the token, lets callers override', async () => {
  reset()
  useAuthStore.getState().setToken('TOK', USER)
  await arkzenFetch('/api/notes/items', { method: 'POST', body: '{}' })
  assert.equal(calls[0]!.url, 'https://api.test/api/notes/items')
  assert.deepEqual(calls[0]!.init.headers, { 'Content-Type': 'application/json', 'Accept': 'application/json', 'Authorization': 'Bearer TOK' })
  await arkzenFetch('https://other.test/x', { headers: { 'Content-Type': 'text/plain' } })
  assert.equal(calls[1]!.url, 'https://other.test/x')
  assert.equal(calls[1]!.init.headers['Content-Type'], 'text/plain')
  const form = new FormData(); form.append('a', 'b')
  await arkzenFetch('/upload', { method: 'POST', body: form })
  assert.equal(calls[2]!.init.headers['Content-Type'], undefined, 'the browser sets the multipart boundary')
  useAuthStore.getState().clear()
  await arkzenFetch('/api/notes/public')
  assert.equal(calls[3]!.init.headers['Authorization'], undefined)
})

test('arkzenGet: parsed json, and a clear error for html', async () => {
  reset()
  respond = () => ({ body: [{ id: 1 }] })
  assert.deepEqual(await arkzenGet('/api/notes/items'), [{ id: 1 }])
  respond = () => ({ status: 404, text: 'Not Found' })
  await assert.rejects(arkzenGet('/api/notes/nope'), /API route not found \(404\)/)
})

// ── ext.api ──

test('ext.api: verbs, bodies, ApiError on failure, undefined on 204', async () => {
  reset()
  useAuthStore.getState().setToken('API', USER)
  respond = () => ({ body: { id: 9 } })
  assert.deepEqual(await ext.api.get('/api/notes/items/9'), { id: 9 })
  assert.deepEqual(await ext.api.post('/api/notes/items', { body: 'hi' }), { id: 9 })
  await ext.api.put('/api/notes/items/9', { body: 'a' }); await ext.api.patch('/api/notes/items/9', { body: 'b' }); await ext.api.delete('/api/notes/items/9')
  assert.deepEqual(calls.map(c => c.init.method ?? 'GET'), ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'])
  assert.equal(calls[1]!.init.body, JSON.stringify({ body: 'hi' }))
  assert.equal(calls[0]!.init.body, undefined)
  assert.equal(ext.api.url('/api/notes/x'), 'https://api.test/api/notes/x')

  respond = () => ({ status: 422, body: { message: 'The body field is required.', errors: { body: ['required'] } } })
  const failure = await ext.api.post('/api/notes/items', {}).catch(e => e)
  assert.ok(failure instanceof ApiError)
  assert.deepEqual([failure.message, failure.status, (failure.data as any).errors.body], ['The body field is required.', 422, ['required']])
  respond = () => ({ status: 204 })
  assert.equal(await ext.api.delete('/api/notes/items/9'), undefined)
})

// ── ext.storage ──

test('ext.storage: get with fallback, set, remove, watch, and the other areas', async () => {
  assert.equal(await ext.storage.get('theme'), undefined)
  assert.equal(await ext.storage.get('theme', 'light'), 'light')
  await ext.storage.set('theme', 'dark')
  assert.equal(await ext.storage.get('theme', 'light'), 'dark')
  assert.equal(areas.local.data['theme'], 'dark', 'the plain local area, not a private format')

  const seen: unknown[] = []
  const stop = ext.storage.watch<string>('theme', (value) => { seen.push(value) })
  await ext.storage.set('theme', 'blue'); await sleep()
  stop()
  await ext.storage.set('theme', 'green'); await sleep()
  assert.deepEqual(seen, ['blue'])

  await ext.storage.remove('theme')
  assert.equal(await ext.storage.get('theme'), undefined)

  await ext.storage.sync.set('prefs', { a: 1 })
  assert.deepEqual(areas.sync.data['prefs'], { a: 1 })
  assert.deepEqual(await ext.storage.sync.get('prefs'), { a: 1 })
  await ext.storage.session.set('tmp', 5)
  assert.equal(areas.session.data['tmp'], 5)
  assert.equal(areas.local.data['prefs'], undefined, 'areas are separate')
})

// ── ext.messages ──

test('ext.messages: a handler answers, async handlers too, the sender is passed', async () => {
  const stopA = ext.messages.on<string, string>('greet', (name, sender) => `hello ${name} from ${(sender as any).id}`)
  const stopB = ext.messages.on<number, number>('double', async (n) => { await sleep(); return n * 2 })
  assert.equal(await ext.messages.send<string>('greet', 'Ada'), 'hello Ada from sender')
  assert.equal(await ext.messages.send<number>('double', 21), 42)
  stopA(); stopB()
  await assert.rejects(ext.messages.send('greet', 'Ada'), /Nobody answered the message "greet"/)
})

test('ext.messages: errors in a handler reject the sender, other message types and plain messages are ignored', async () => {
  const stop = ext.messages.on('boom', () => { throw new Error('exploded') })
  await assert.rejects(ext.messages.send('boom'), /exploded/)
  const stopAsync = ext.messages.on('boom-async', async () => { throw new Error('async exploded') })
  await assert.rejects(ext.messages.send('boom-async'), /async exploded/)
  // a listener for "boom" must not answer "other", and a foreign message must not reach it
  assert.equal(await deliver({ hello: 'world' }), undefined)
  assert.equal(await deliver('just a string'), undefined)
  assert.equal(await deliver(null), undefined)
  stop(); stopAsync()
})

test('ext.messages.define: typed send and on, and sending to a tab', async () => {
  const m = ext.messages.define<{ 'note:save': { req: string; res: boolean }; 'note:count': { res: number } }>()
  const seen: unknown[] = []
  const stop1 = m.on('note:save', (text) => { seen.push(text); return true })
  const stop2 = m.on('note:count', () => 3)
  assert.equal(await m.send('note:save', 'hello'), true)
  assert.equal(await m.send('note:count', undefined, { tabId: 12 }), 3)
  assert.deepEqual(seen, ['hello'])
  stop1(); stop2()
})

test('ext.messages: handlers can be removed, and two handlers for different types coexist', async () => {
  const stopA = ext.messages.on('a', () => 'A')
  const stopB = ext.messages.on('b', () => 'B')
  assert.deepEqual([await ext.messages.send('a'), await ext.messages.send('b')], ['A', 'B'])
  stopA()
  await assert.rejects(ext.messages.send('a'), /Nobody answered/)
  assert.equal(await ext.messages.send('b'), 'B')
  stopB()
})

test('ext: has everything the DSL talks about', () => {
  for (const key of ['api', 'auth', 'storage', 'messages', 'commands', 'menus'] as const) assert.ok(ext[key], key)
  assert.equal(ext.auth, useAuthStore)
})

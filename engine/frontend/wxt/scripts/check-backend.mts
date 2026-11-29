// Checks a RUNNING backend against what the extension runtime needs: register, login, token persistence,
// bearer-token calls, validation errors, create/list/delete, and a revoked token after logout.
//
//   npm run check:backend -- http://localhost:8000
//   npm run check:backend -- http://localhost:8000 ext-side-journal
//
// It runs the real extension runtime (ext.auth, ext.api) over real HTTP. Only chrome.storage is replaced by an
// in-memory copy. The backend must already have built the tatemono (start it with the watcher running, or build
// it with `node mizumi.js`), and the tatemono must have the journal shape of tatemonos/ext-side-journal:
// auth: true plus /api/<slug>/entries with title and body.
//
// It leaves one test account (check+<time>@example.com) in the backend's users table. Entries it creates are deleted.
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const BASE = (process.argv[2] ?? 'http://localhost:8000').replace(/\/+$/, '')
const SLUG = process.argv[3] ?? 'ext-side-journal'
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

// ── a minimal chrome.storage, so the runtime can persist the token ──
const store: Record<string, unknown> = {}
const listeners: Array<(changes: Record<string, unknown>, area: string) => void> = []
;(globalThis as any).__ARKZEN_EXT__ = { slug: SLUG, apiBase: BASE }
;(globalThis as any).chrome = {
  runtime: { id: 'check-backend' },
  storage: {
    local: {
      get: async (k: string | string[]) => Object.fromEntries((Array.isArray(k) ? k : [k]).filter(x => x in store).map(x => [x, store[x]])),
      set: async (o: Record<string, unknown>) => { const ch: Record<string, unknown> = {}; for (const [k, v] of Object.entries(o)) { ch[k] = { oldValue: store[k], newValue: v }; store[k] = v } listeners.forEach(l => l(ch, 'local')) },
      remove: async (k: string) => { delete store[k] },
      onChanged: { addListener: () => {}, removeListener: () => {} },
    },
    onChanged: { addListener: (l: (c: Record<string, unknown>, a: string) => void) => listeners.push(l), removeListener: () => {} },
  },
}

const { useAuthStore } = await import(resolve(root, 'arkzen/core/stores/authStore.ts'))
const { ext }          = await import(resolve(root, 'arkzen/runtime/ext.ts'))
const { ApiError }     = await import(resolve(root, 'arkzen/runtime/api.ts'))

let passed = 0
let failed = 0
function check(name: string, ok: boolean, detail = ''): void {
  if (ok) passed++; else failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `\n        ${detail}`}`)
}
const sleep = (ms = 40) => new Promise(r => setTimeout(r, ms))
const auth = () => useAuthStore.getState()
const ENTRIES = `/api/${SLUG}/entries`
const email = `check+${Date.now()}@example.com`
type Page = { data: Array<{ id: number; title: string; body: string | null }> }

console.log(`Checking ${BASE} for tatemono "${SLUG}"\n`)

try {
  await fetch(`${BASE}/api/${SLUG}/auth/me`, { headers: { Accept: 'application/json' } })
} catch {
  console.log(`Cannot reach ${BASE}. Is the backend running?`)
  process.exit(2)
}

const anon = await ext.api.get(ENTRIES).catch((e: unknown) => e)
check('without a token the backend answers 401', anon instanceof ApiError && anon.status === 401, `got ${anon instanceof ApiError ? anon.status : String(anon)}`)

await auth().register('Check', email, 'password123', 'password123').catch((e: Error) => check('register works', false, e.message))
check('register returns a token and the user', !!auth().token && auth().user?.email === email && auth().isAuthenticated, JSON.stringify(auth().user))
await sleep()
const stored = store[`arkzen-auth-${SLUG}`]
check('only the token is persisted, in chrome.storage.local', typeof stored === 'string' && JSON.parse(stored).state.token === auth().token && Object.keys(JSON.parse(stored).state).length === 1)

const before = await ext.api.get<Page>(ENTRIES).catch((e: Error) => e)
check('list with the token returns a page with a data array', !(before instanceof Error) && Array.isArray((before as Page).data), String((before as Error)?.message ?? ''))
const baseline = (before as Page).data?.length ?? 0

const created = await ext.api.post<{ id: number; title: string; body: string }>(ENTRIES, { title: 'check entry', body: 'created by check-backend' }).catch((e: Error) => e)
check('create returns the entry with its id', !(created instanceof Error) && typeof (created as { id: number }).id === 'number' && (created as { title: string }).title === 'check entry', String((created as Error)?.message ?? ''))
const id = (created as { id: number }).id

const afterCreate = await ext.api.get<Page>(ENTRIES)
check('the new entry shows up in the list', afterCreate.data.some(e => e.id === id), JSON.stringify(afterCreate).slice(0, 160))

const invalid = await ext.api.post(ENTRIES, {}).catch((e: unknown) => e)
check('a missing title is a 422 with field errors', invalid instanceof ApiError && invalid.status === 422 && !!(invalid.data as any)?.errors?.title, JSON.stringify([(invalid as ApiError)?.status, (invalid as ApiError)?.data]).slice(0, 200))
const tooLong = await ext.api.post(ENTRIES, { title: 'x'.repeat(300) }).catch((e: unknown) => e)
check('a title longer than 255 is a 422', tooLong instanceof ApiError && tooLong.status === 422, String((tooLong as ApiError)?.status))

const removed = await ext.api.delete<{ message: string }>(`${ENTRIES}/${id}`).catch((e: Error) => e)
check('delete answers with a message', !(removed instanceof Error) && typeof (removed as { message: string }).message === 'string', String((removed as Error)?.message ?? ''))
const afterDelete = await ext.api.get<Page>(ENTRIES)
check('the list is back to its size before the test', afterDelete.data.length === baseline && !afterDelete.data.some(e => e.id === id), `${afterDelete.data.length} vs ${baseline}`)

const oldToken = auth().token as string
await auth().logout()
check('logout clears the local state', auth().token === null && !auth().isAuthenticated)
const revoked = await fetch(BASE + ENTRIES, { headers: { Authorization: `Bearer ${oldToken}`, Accept: 'application/json' } })
check('the old token is rejected by the backend after logout (revoked, not just forgotten)', revoked.status === 401, `status ${revoked.status}`)

const bad = await auth().login(email, 'wrong-password').then(() => null, (e: Error) => e)
check('a wrong password is refused with a message and leaves you signed out', !!bad && auth().token === null && !auth().isLoading, String((bad as Error)?.message))
await auth().login(email, 'password123').catch((e: Error) => check('login works', false, e.message))
check('login with the right password returns a token and the user', !!auth().token && auth().user?.email === email)

const reborn = await import(`${resolve(root, 'arkzen/core/stores/authStore.ts')}?restart=${Date.now()}`)
await sleep(80)
check('a fresh store (browser restart) reads the token back from storage', reborn.useAuthStore.getState().token === auth().token)
await reborn.useAuthStore.getState().fetchMe()
check('fetchMe turns the stored token back into the user', reborn.useAuthStore.getState().user?.email === email)

await auth().logout()
const dup = await auth().register('Check', email, 'password123', 'password123').then(() => null, (e: Error) => e)
check('registering the same email again is refused', !!dup && auth().token === null, String((dup as Error)?.message))

console.log(`\n${passed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)

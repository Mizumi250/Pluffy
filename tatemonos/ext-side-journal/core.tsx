/* @arkzen:meta
name: ext-side-journal
version: 1.0.0
description: A shared notebook in the browser side panel
auth: true
*/

/* @arkzen:database:entries
table: entries
timestamps: true
columns:
  title:
    type: string
    length: 255
  body:
    type: text
    nullable: true
*/

/* @arkzen:api:entries
model: Entry
controller: EntryController
prefix: /api/ext-side-journal
middleware: [auth:sanctum]
endpoints:
  index:
    method: GET
    route: /entries
    description: List entries
    query:
      per_page: integer|default:50
    response:
      type: collection
  store:
    method: POST
    route: /entries
    description: Add an entry
    validation:
      title: required|string|max:255
      body: sometimes|string
    response:
      type: single
  destroy:
    method: DELETE
    route: /entries/{id}
    description: Delete an entry
    response:
      type: message
      value: Entry deleted
*/

/* @arkzen:ext:project
name: Side Journal
description: A shared notebook in the browser side panel
api:
  dev_base_url: http://localhost:8000
firefox:
  id: side-journal@pluffy.example
  data_collection_permissions:
    required: [personallyIdentifyingInfo, authenticationInfo]
*/

/* @arkzen:ext:sidepanel
title: Side Journal
open_on_action_click: true
*/
import { useEffect, useState, type FormEvent } from 'react'
import { useAuthStore, useAuthStoreHydrated } from '@/arkzen/core/stores/authStore'
import { useQuery } from '@/arkzen/core/hooks/useQuery'
import { useMutation } from '@/arkzen/core/hooks/useMutation'
import { useCache } from '@/arkzen/core/lib/cache'

interface Entry {
  id: number
  title: string
  body: string | null
  created_at: string
}

const ENTRIES = '/api/ext-side-journal/entries'

const field = 'w-full rounded border border-neutral-300 px-2 py-1.5 text-sm outline-none focus:border-neutral-900'
const button = 'rounded bg-neutral-900 px-3 py-1.5 text-sm text-white disabled:opacity-50'

export default function Panel() {
  const hydrated = useAuthStoreHydrated()
  const token = useAuthStore((s) => s.token)
  const user = useAuthStore((s) => s.user)
  const fetchMe = useAuthStore((s) => s.fetchMe)

  // a token that was stored earlier still has to be turned back into a user
  useEffect(() => {
    if (hydrated && token && !user) void fetchMe()
  }, [hydrated, token, user, fetchMe])

  if (!hydrated) return null

  return (
    <main className="flex h-full flex-col gap-4 bg-white p-4 text-sm text-neutral-900">
      <h1 className="text-base font-semibold">Side Journal</h1>
      {token ? <Journal /> : <SignIn />}
    </main>
  )
}

function SignIn() {
  const login = useAuthStore((s) => s.login)
  const register = useAuthStore((s) => s.register)
  const isLoading = useAuthStore((s) => s.isLoading)
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    try {
      if (creating) await register(name, email, password, password)
      else await login(email, password)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.')
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <p className="text-neutral-600">{creating ? 'Create an account to keep a journal.' : 'Sign in to read and write entries.'}</p>
      {creating && <input aria-label="Name" className={field} placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />}
      <input aria-label="Email" type="email" className={field} placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input aria-label="Password" type="password" className={field} placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
      {error && <p role="alert" className="text-red-700">{error}</p>}
      <button type="submit" className={button} disabled={isLoading}>{creating ? 'Create account' : 'Sign in'}</button>
      <button type="button" className="text-left text-xs text-neutral-600 underline" onClick={() => { setCreating(!creating); setError(null) }}>
        {creating ? 'I already have an account' : 'I need an account'}
      </button>
    </form>
  )
}

function Journal() {
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const { data, isLoading, isError, error, refetch } = useQuery<{ data: Entry[] }>(ENTRIES, { params: { per_page: 50 } })
  const add = useMutation<Entry, { title: string; body: string }>({ invalidates: [ENTRIES] })
  const remove = useMutation<{ message: string }, Record<string, never>>({ method: 'DELETE', invalidates: [ENTRIES] })
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    const saved = await add.mutate(ENTRIES, { title, body })
    if (saved) {
      setTitle('')
      setBody('')
      await refetch()   // useQuery does not watch the cache, so the list is asked for again
    }
  }

  async function removeEntry(id: number) {
    await remove.mutate(`${ENTRIES}/${id}`, {})
    await refetch()
  }

  async function signOut() {
    await logout()
    useCache.getState().clear()
  }

  return (
    <>
      <div className="flex items-center justify-between text-xs text-neutral-600">
        <span>{user ? `Signed in as ${user.name}` : 'Signed in'}</span>
        <button className="underline" onClick={signOut}>Sign out</button>
      </div>

      <form onSubmit={submit} className="flex flex-col gap-2">
        <input aria-label="Title" className={field} placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
        <textarea aria-label="Entry" className={`${field} resize-none`} rows={3} placeholder="Write something..." value={body} onChange={(e) => setBody(e.target.value)} />
        {add.error && <p role="alert" className="text-red-700">{add.error}</p>}
        <button type="submit" className={button} disabled={add.isLoading || title.trim() === ''}>Add entry</button>
      </form>

      <ul className="flex flex-col gap-2 overflow-y-auto">
        {isLoading && <li className="text-neutral-500">Loading...</li>}
        {isError && <li role="alert" className="text-red-700">{error}</li>}
        {!isLoading && !isError && (data?.data ?? []).length === 0 && <li className="text-neutral-500">No entries yet.</li>}
        {(data?.data ?? []).map((entry) => (
          <li key={entry.id} className="rounded border border-neutral-200 p-2">
            <div className="flex items-start justify-between gap-2">
              <strong className="break-words">{entry.title}</strong>
              <button className="text-xs text-neutral-600 underline" onClick={() => removeEntry(entry.id)}>Delete</button>
            </div>
            {entry.body && <p className="mt-1 whitespace-pre-wrap break-words text-neutral-700">{entry.body}</p>}
          </li>
        ))}
      </ul>
    </>
  )
}
/* @arkzen:ext:sidepanel:end */

/* @arkzen:ext:export
browsers: [chrome, firefox]
zip: true
*/

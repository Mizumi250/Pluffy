/* @arkzen:meta
name: sveltekit-notes
version: 1.0.0
description: "SvelteKit stack fixture (server rendered Svelte 5): auth, notes CRUD over the shared database:notes / api:notes data layer, layouts with parent, both error blocks, named styles, animation and scripts."
auth: true
*/

/* @arkzen:meta:web
title: SvelteKit Notes
description: Notes app written in Svelte 5 components on the Pluffy SvelteKit stack.
pwa:
  name: SvelteKit Notes
  short_name: SKNotes
  theme_color: "#ea580c"
  background_color: "#f6f4ef"
  display: standalone
favicon: "📝"
og:
  type: website
*/

/* @arkzen:web:config
toast:
  position: bottom-right
  duration: 2500
table:
  striped: false
  hoverable: true
modal:
  borderRadius: 2xl
  backdrop: dark
dialog:
  size: sm
layout:
  app:
    container: max-w-4xl mx-auto px-6 py-10
*/

/* @arkzen:database:notes
table: notes
timestamps: true
columns:
  id:
    type: integer
    primary: true
    autoIncrement: true
  title:
    type: string
    length: 160
    nullable: false
  body:
    type: text
    nullable: true
  pinned:
    type: boolean
    nullable: false
    default: false
seeder:
  data:
    - id: 1
      title: SvelteKit stack ready
      body: This note comes from the shared notes table, rendered by a SvelteKit page.
      pinned: true
    - id: 2
      title: Second note
      body: Edit or delete me from the dashboard.
      pinned: false
*/

/* @arkzen:api:notes
model: Note
controller: NoteController
prefix: /api/sveltekit-notes/notes
middleware: [auth:sanctum]
endpoints:
  index:
    method: GET
    route: /
    query:
      per_page: default:10
    response:
      type: paginated
  store:
    method: POST
    route: /
    validation:
      title: required|string|max:160
      body: sometimes|nullable|string
      pinned: sometimes|boolean
  show:
    method: GET
    route: /{id}
  update:
    method: PUT
    route: /{id}
    validation:
      title: sometimes|string|max:160
      body: sometimes|nullable|string
      pinned: sometimes|boolean
  destroy:
    method: DELETE
    route: /{id}
*/

/* @arkzen:web:layout:svelte:shell */
<script lang="ts">
  import type { Snippet } from 'svelte'
  let { children }: { children?: Snippet } = $props()
  const year = new Date().getFullYear()
</script>

<div class="min-h-screen bg-[#f6f4ef] text-neutral-900 flex flex-col">
  <div class="flex-1">{@render children?.()}</div>
  <footer class="py-6 text-center text-xs text-neutral-400">SvelteKit Notes · {year}</footer>
</div>
/* @arkzen:web:layout:svelte:shell:end */

/* @arkzen:web:layout:svelte:app
parent: shell
*/
<script lang="ts">
  import type { Snippet } from 'svelte'
  import { useAuthStore } from '@/arkzen/core/stores/authStore'
  import { useArkzenRouter } from '@/arkzen/core/adapters/router'

  let { children }: { children?: Snippet } = $props()
  const auth = useAuthStore()
  const router = useArkzenRouter()

  async function signOut(): Promise<void> {
    await auth.logout()
    router.replace('/sveltekit-notes/login')
  }
</script>

<div>
  <header class="border-b border-neutral-200 bg-white/70 backdrop-blur">
    <div class="max-w-4xl mx-auto px-6 h-14 flex items-center justify-between">
      <Link href="/sveltekit-notes/dashboard" class="font-semibold tracking-tight">SvelteKit Notes</Link>
      <div class="flex items-center gap-3 text-sm">
        <span class="text-neutral-500" data-testid="user-name">{auth.user?.name}</span>
        <button type="button" class="px-3 py-1.5 rounded-lg border border-neutral-200 hover:bg-neutral-100" onclick={signOut}>Sign out</button>
      </div>
    </div>
  </header>
  {@render children?.()}
</div>
/* @arkzen:web:layout:svelte:app:end */

/* @arkzen:web:components:svelte:shared */
export const PAGE_SIZE = 10
export const API = '/api/sveltekit-notes/notes'

export interface Note {
  id: number
  title: string
  body: string | null
  pinned: boolean | number
  created_at?: string
  updated_at?: string
}

export interface NoteInput {
  title: string
  body: string
  pinned: boolean
}

export interface Paginated<T> {
  data: T[]
  current_page?: number
  last_page?: number
  total?: number
  meta?: { current_page: number; last_page: number; total: number }
}

export function excerpt(text: string | null, max = 120): string {
  if (!text) return ''
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}

export function pageInfo<T>(res: Paginated<T> | null): { current: number; last: number; total: number } {
  const m = res?.meta ?? res
  return { current: m?.current_page ?? 1, last: m?.last_page ?? 1, total: m?.total ?? res?.data.length ?? 0 }
}

// hooks.svelte.ts: runes are allowed in the shared preamble
export function useNoteForm(initial?: Partial<NoteInput>) {
  const blank = (v?: Partial<NoteInput>): NoteInput => ({ title: v?.title ?? '', body: v?.body ?? '', pinned: v?.pinned ?? false })
  // One $state object, so a page can bind:form={x.form} to a child form component
  const self = $state({
    form: blank(initial),
    reset(next?: Partial<NoteInput>) { self.form = blank(next) },
  })
  return self
}

@@file NoteCard.svelte
<script lang="ts">
  let { note, onEdit, onDelete }: { note: Note; onEdit: (n: Note) => void; onDelete: (n: Note) => void } = $props()
</script>

<article class={styles.card} data-testid="note-card">
  <div class="flex items-start justify-between gap-3">
    <h3 class="font-semibold text-neutral-900">{note.title}</h3>
    {#if note.pinned}<Badge label="Pinned" variant="warning" dot />{/if}
  </div>
  <p class="mt-2 text-sm text-neutral-600">{excerpt(note.body)}</p>
  <div class="mt-4 flex gap-2 text-sm">
    <button type="button" class="px-3 py-1 rounded-lg bg-neutral-100 hover:bg-neutral-200" onclick={() => onEdit(note)}>Edit</button>
    <button type="button" class="px-3 py-1 rounded-lg text-red-600 hover:bg-red-50" onclick={() => onDelete(note)}>Delete</button>
  </div>
</article>

@@file NoteForm.svelte
<script lang="ts">
  let { form = $bindable(), busy = false, submitLabel = 'Save', onSubmit }:
    { form: NoteInput; busy?: boolean; submitLabel?: string; onSubmit: () => void } = $props()

  function submit(e: SubmitEvent): void {
    e.preventDefault()
    onSubmit()
  }
</script>

<form class="space-y-4" onsubmit={submit}>
  <Field label="Title" required>
    <input bind:value={form.title} name="title" class="arkzen-input w-full px-3 py-2 rounded-lg border border-neutral-200" maxlength="160" required />
  </Field>
  <Field label="Body" hint="Plain text">
    <textarea bind:value={form.body} name="body" rows="4" class="w-full px-3 py-2 rounded-lg border border-neutral-200"></textarea>
  </Field>
  <label class="flex items-center gap-2 text-sm"><input bind:checked={form.pinned} type="checkbox" name="pinned" /> Pin this note</label>
  <button type="submit" disabled={busy} class="w-full py-2.5 rounded-xl bg-neutral-900 text-white font-medium disabled:opacity-50">{submitLabel}</button>
</form>
/* @arkzen:web:components:svelte:shared:end */

/* @arkzen:web:style:svelte */
.sveltekit-notes-auth-card {
  width: 100%;
  max-width: 24rem;
  padding: 2rem;
  border-radius: 1.25rem;
  background: #ffffff;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04), 0 12px 32px rgba(0, 0, 0, 0.06);
}
/* @arkzen:web:style:svelte:end */

/* @arkzen:web:style:svelte:NoteCard */
.card {
  padding: 1.25rem;
  border-radius: 1rem;
  background: #ffffff;
  border: 1px solid #ece8e0;
  transition: box-shadow 0.2s ease;
}
.card:hover {
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.06);
}
/* @arkzen:web:style:svelte:NoteCard:end */

/* @arkzen:web:animation:svelte */
import { gsap } from 'gsap'

export const pageVariants = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' } },
  exit:    { opacity: 0, y: -6, transition: { duration: 0.15 } },
}

export const sveltekitNotesAnimations = (pageRef: { current: HTMLElement | null }) => {
  if (!pageRef.current) return
  const cards = pageRef.current.querySelectorAll('[data-animate="rise"]')
  if (!cards.length) return
  const tween = gsap.from(cards, { opacity: 0, y: 12, stagger: 0.05, duration: 0.4, ease: 'power2.out' })
  return () => { tween.kill() }
}
/* @arkzen:web:animation:svelte:end */

/* @arkzen:web:script:svelte */
export function greeting(name?: string | null): string {
  const h = new Date().getHours()
  const part = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
  return name ? `${part}, ${name}` : part
}
/* @arkzen:web:script:svelte:end */

/* @arkzen:web:script:svelte:format */
export function formatDate(iso?: string): string {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}
/* @arkzen:web:script:svelte:format:end */

/* @arkzen:web:page:svelte:login */
/* @arkzen:web:page:layout:+guest:shell */
<script lang="ts">
  import { useAuthStore } from '@/arkzen/core/stores/authStore'
  import { useToast } from '@/arkzen/core/components/Toast'

  const auth = useAuthStore()
  const { toast } = useToast()
  let email = $state('')
  let password = $state('')
  let error = $state('')

  async function submit(e: SubmitEvent): Promise<void> {
    e.preventDefault()
    error = ''
    try {
      await auth.login(email, password)
      toast.success('Signed in')
    } catch (err) {
      error = err instanceof Error ? err.message : 'Login failed'
    }
  }
</script>

<div class="min-h-[80vh] flex items-center justify-center px-4">
  <form class="sveltekit-notes-auth-card space-y-4" data-animate="rise" onsubmit={submit}>
    <h1 class="text-2xl font-semibold tracking-tight">Sign in</h1>
    <Field label="Email" required>
      <input bind:value={email} name="email" type="email" class="w-full px-3 py-2 rounded-lg border border-neutral-200" required />
    </Field>
    <Field label="Password" required>
      <input bind:value={password} name="password" type="password" class="w-full px-3 py-2 rounded-lg border border-neutral-200" required />
    </Field>
    {#if error}<p class="text-sm text-red-600" role="alert">{error}</p>{/if}
    <button type="submit" disabled={auth.isLoading} class="w-full py-2.5 rounded-xl bg-neutral-900 text-white font-medium disabled:opacity-50">
      {auth.isLoading ? 'Signing in…' : 'Sign in'}
    </button>
    <p class="text-sm text-neutral-500">No account? <Link href="/sveltekit-notes/register" class="underline">Create one</Link></p>
  </form>
</div>
/* @arkzen:web:page:svelte:login:end */

/* @arkzen:web:page:svelte:register */
/* @arkzen:web:page:layout:+guest:shell */
<script lang="ts">
  import { useAuthStore } from '@/arkzen/core/stores/authStore'

  const auth = useAuthStore()
  let name = $state('')
  let email = $state('')
  let password = $state('')
  let error = $state('')

  async function submit(e: SubmitEvent): Promise<void> {
    e.preventDefault()
    error = ''
    try {
      await auth.register(name, email, password, password)
    } catch (err) {
      error = err instanceof Error ? err.message : 'Registration failed'
    }
  }
</script>

<div class="min-h-[80vh] flex items-center justify-center px-4">
  <form class="sveltekit-notes-auth-card space-y-4" onsubmit={submit}>
    <h1 class="text-2xl font-semibold tracking-tight">Create account</h1>
    <Field label="Name" required><input bind:value={name} name="name" class="w-full px-3 py-2 rounded-lg border border-neutral-200" required /></Field>
    <Field label="Email" required><input bind:value={email} name="email" type="email" class="w-full px-3 py-2 rounded-lg border border-neutral-200" required /></Field>
    <Field label="Password" hint="At least 8 characters" required><input bind:value={password} name="password" type="password" minlength="8" class="w-full px-3 py-2 rounded-lg border border-neutral-200" required /></Field>
    {#if error}<p class="text-sm text-red-600" role="alert">{error}</p>{/if}
    <button type="submit" disabled={auth.isLoading} class="w-full py-2.5 rounded-xl bg-neutral-900 text-white font-medium disabled:opacity-50">Create account</button>
    <p class="text-sm text-neutral-500">Have an account? <Link href="/sveltekit-notes/login" class="underline">Sign in</Link></p>
  </form>
</div>
/* @arkzen:web:page:svelte:register:end */

/* @arkzen:web:page:svelte:dashboard */
/* @arkzen:web:page:layout:+auth:app */
<script lang="ts">
  import { useQuery } from '@/arkzen/core/hooks/useQuery'
  import { useMutation } from '@/arkzen/core/hooks/useMutation'
  import { useAuthStore } from '@/arkzen/core/stores/authStore'
  import { useToast } from '@/arkzen/core/components/Toast'
  import { greeting } from './sveltekit-notes.scripts'
  import { formatDate } from './sveltekit-notes.format.script'

  const auth = useAuthStore()
  const { toast } = useToast()
  let page = $state(1)
  // A getter: useQuery refetches when page changes
  const { data, isLoading, error, refetch } = useQuery<Paginated<Note>>(API, { params: () => ({ page, per_page: PAGE_SIZE }) })
  const notes = $derived($data?.data ?? [])
  const info = $derived(pageInfo($data))

  // bind:form below needs a member expression, so keep the hook result whole
  const note = useNoteForm()
  let editing = $state<Note | null>(null)
  let showForm = $state(false)
  let toDelete = $state<Note | null>(null)

  const save = useMutation<Note, NoteInput>({
    method: 'POST',
    invalidates: [API],
    onSuccess: () => { toast.success('Note saved'); showForm = false },
    onError: (msg) => toast.error(msg),
  })
  const update = useMutation<Note, NoteInput>({
    method: 'PUT',
    invalidates: [API],
    onSuccess: () => { toast.success('Note updated'); showForm = false },
    onError: (msg) => toast.error(msg),
  })
  const remove = useMutation<unknown, null>({
    method: 'DELETE',
    invalidates: [API],
    onSuccess: () => toast.info('Note deleted'),
    onError: (msg) => toast.error(msg),
  })
  const { isLoading: saving } = save
  const { isLoading: updating } = update

  function openCreate(): void {
    editing = null
    note.reset()
    showForm = true
  }
  function openEdit(n: Note): void {
    editing = n
    note.reset({ title: n.title, body: n.body ?? '', pinned: !!n.pinned })
    showForm = true
  }
  async function submit(): Promise<void> {
    if (editing) await update.mutate(`${API}/${editing.id}`, { ...note.form })
    else await save.mutate(API, { ...note.form })
  }
  async function confirmDelete(): Promise<void> {
    if (!toDelete) return
    await remove.mutate(`${API}/${toDelete.id}`, null)
    toDelete = null
  }
</script>

<section>
  <div class="flex items-end justify-between mb-8">
    <div>
      <p class="text-sm text-neutral-500">{greeting(auth.user?.name)}</p>
      <h1 class="text-3xl font-semibold tracking-tight">Your notes</h1>
    </div>
    <button type="button" class="px-4 py-2 rounded-xl bg-neutral-900 text-white text-sm font-medium" data-testid="new-note" onclick={openCreate}>New note</button>
  </div>

  {#if $isLoading}
    <Loading label="Loading notes" />
  {:else if $error}
    <p class="text-sm text-red-600" role="alert">{$error} <button type="button" class="underline" onclick={refetch}>Retry</button></p>
  {:else if notes.length === 0}
    <EmptyState title="No notes yet" description="Create your first note." />
  {:else}
    <div class="grid gap-4 sm:grid-cols-2" data-testid="note-list">
      {#each notes as n (n.id)}
        <div data-animate="rise">
          <NoteCard note={n} onEdit={openEdit} onDelete={(x) => (toDelete = x)} />
          <p class="mt-1 text-xs text-neutral-400">{formatDate(n.updated_at)}</p>
        </div>
      {/each}
    </div>
  {/if}

  <div class="mt-8">
    <Pagination currentPage={info.current} lastPage={info.last} total={info.total} onPageChange={(p) => (page = p)} />
  </div>

  <Modal bind:open={showForm} title={editing ? 'Edit note' : 'New note'}>
    <NoteForm bind:form={note.form} busy={$saving || $updating} submitLabel={editing ? 'Update' : 'Create'} onSubmit={submit} />
  </Modal>

  <Dialog
    open={!!toDelete}
    title="Delete this note?"
    description={toDelete ? `“${toDelete.title}” will be removed.` : ''}
    confirmLabel="Delete"
    onConfirm={confirmDelete}
    onCancel={() => (toDelete = null)}
  />
</section>
/* @arkzen:web:page:svelte:dashboard:end */

/* @arkzen:web:page:svelte:widgets */
/* @arkzen:web:page:layout:+auth:app */
<script lang="ts">
  import { useQuery } from '@/arkzen/core/hooks/useQuery'
  import { useCRDT } from '@/arkzen/core/hooks/useCRDT'
  import { useToast } from '@/arkzen/core/components/Toast'
  import type { TableColumn } from '@/arkzen/core/components/Table'

  const { toast } = useToast()
  const { data } = useQuery<Paginated<Note>>(API, { params: { per_page: 50 } })
  const columns: TableColumn<Note>[] = [
    { key: 'id', label: '#', sortable: true, width: '60px' },
    { key: 'title', label: 'Title', sortable: true },
    { key: 'pinned', label: 'Pinned', render: (v) => (v ? 'yes' : 'no') },
  ]
  let sortKey = $state('id')
  let sortDir = $state<'asc' | 'desc'>('asc')
  function onSort(key: string): void {
    sortDir = sortKey === key && sortDir === 'asc' ? 'desc' : 'asc'
    sortKey = key
  }
  const series = [
    { month: 'Jan', total: 4 }, { month: 'Feb', total: 7 }, { month: 'Mar', total: 5 }, { month: 'Apr', total: 9 },
  ]
  const split = [{ label: 'Pinned', value: 1 }, { label: 'Other', value: 3 }]
  let tasks = $state([{ id: 1, text: 'Write' }, { id: 2, text: 'Review' }, { id: 3, text: 'Ship' }])
  let html = $state('<p>Hello <strong>Svelte</strong></p>')
  let drawer = $state(false)
  let crashed = $state(false)
  function boom(): string { throw new Error('boom') }
  const doc = useCRDT({ id: 'widgets', initial: { title: 'Draft' } })
</script>

<section class="space-y-10" data-testid="widgets">
  <Breadcrumb items={[{ label: 'Notes', href: '/sveltekit-notes/dashboard' }, { label: 'Widgets' }]} showHome={false} />
  <div class="flex items-center gap-3">
    <Avatar name="SvelteKit Notes" />
    <Tooltip content="Opens a drawer"><button type="button" class="px-3 py-1.5 rounded-lg border" onclick={() => (drawer = true)}>Drawer</button></Tooltip>
    <button type="button" class="px-3 py-1.5 rounded-lg border" data-testid="toast-btn" onclick={() => toast.warning('Heads up')}>Toast</button>
    <span data-testid="crdt">{doc.state.title}</span>
    <button type="button" class="px-3 py-1.5 rounded-lg border" onclick={() => doc.update('title', 'Edited')}>CRDT</button>
    <button type="button" class="px-3 py-1.5 rounded-lg border" data-testid="boom" onclick={() => (crashed = true)}>Crash</button>
    {#if crashed}<span>{boom()}</span>{/if}
  </div>
  <Table {columns} data={$data?.data ?? []} {sortKey} {sortDir} searchable columnToggles rowKey="id" {onSort} />
  <div class="grid sm:grid-cols-2 gap-6">
    <Chart type="bar" data={series} xKey="month" yKey="total" title="Notes per month" />
    <Chart type="donut" data={split} title="Pinned share" />
    <Chart type="area" data={series} xKey="month" yKey="total" />
  </div>
  <SortableList bind:items={tasks} keyExtractor={(t) => t.id}>
    {#snippet item({ item })}<div class="p-3 rounded-lg border bg-white">{item.text}</div>{/snippet}
  </SortableList>
  <RichTextEditor bind:value={html} />
  <FileUpload uploadUrl="/api/sveltekit-notes/upload" hint="Images only" />
  <Map center={[14.5995, 120.9842]} zoom={12} markers={[{ lat: 14.5995, lng: 120.9842, title: 'Manila' }]} height="240px" />
  <Drawer bind:open={drawer} title="Drawer"><p>Drawer body</p></Drawer>
</section>
/* @arkzen:web:page:svelte:widgets:end */

/* @arkzen:web:error:404:svelte */
<div class="min-h-screen flex flex-col items-center justify-center gap-3 bg-[#f6f4ef]">
  <p class="text-5xl font-semibold">404</p>
  <p class="text-neutral-500">This note page does not exist.</p>
  <Link href="/sveltekit-notes/dashboard" class="underline text-sm">Back to notes</Link>
</div>
/* @arkzen:web:error:404:svelte:end */

/* @arkzen:web:error:500:svelte */
<script lang="ts">
  let { reset }: { error?: unknown; reset?: () => void } = $props()
</script>

<div class="min-h-[60vh] flex flex-col items-center justify-center gap-3">
  <p class="text-2xl font-semibold">Something went wrong</p>
  <button type="button" class="px-4 py-2 rounded-xl bg-neutral-900 text-white text-sm" onclick={() => reset?.()}>Try again</button>
</div>
/* @arkzen:web:error:500:svelte:end */

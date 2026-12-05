/* @arkzen:meta
name: vue-inertia-notes
version: 1.0.0
description: "Vue 3 + Inertia stack fixture: auth, notes CRUD over the shared database:notes / api:notes data layer, layouts with parent, both error blocks, named styles, animation and scripts."
auth: true
*/

/* @arkzen:meta:web
title: Vue Inertia Notes
description: Notes app written in Vue single file components on the Pluffy Vue + Inertia stack.
pwa:
  name: Vue Inertia Notes
  short_name: VINotes
  theme_color: "#1f2937"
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
      title: Vue stack ready
      body: This note comes from the shared notes table, rendered by a Vue page.
      pinned: true
    - id: 2
      title: Second note
      body: Edit or delete me from the dashboard.
      pinned: false
*/

/* @arkzen:api:notes
model: Note
controller: NoteController
prefix: /api/vue-inertia-notes/notes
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

/* @arkzen:web:layout:vue:shell */
<script setup lang="ts">
const year = new Date().getFullYear()
</script>

<template>
  <div class="min-h-screen bg-[#f6f4ef] text-neutral-900 flex flex-col">
    <div class="flex-1"><slot /></div>
    <footer class="py-6 text-center text-xs text-neutral-400">Vue Inertia Notes · {{ year }}</footer>
  </div>
</template>
/* @arkzen:web:layout:vue:shell:end */

/* @arkzen:web:layout:vue:app */
/*
parent: shell
*/
<script setup lang="ts">
import { useAuthStore } from '@/arkzen/core/stores/authStore'
import { useArkzenRouter } from '@/arkzen/core/adapters/router'

const auth = useAuthStore()
const router = useArkzenRouter()

async function signOut(): Promise<void> {
  await auth.logout()
  router.replace('/vue-inertia-notes/login')
}
</script>

<template>
  <div>
    <header class="border-b border-neutral-200 bg-white/70 backdrop-blur">
      <div class="max-w-4xl mx-auto px-6 h-14 flex items-center justify-between">
        <Link href="/vue-inertia-notes/dashboard" class="font-semibold tracking-tight">Vue Inertia Notes</Link>
        <div class="flex items-center gap-3 text-sm">
          <span class="text-neutral-500" data-testid="user-name">{{ auth.user?.name }}</span>
          <button type="button" class="px-3 py-1.5 rounded-lg border border-neutral-200 hover:bg-neutral-100" @click="signOut">Sign out</button>
        </div>
      </div>
    </header>
    <slot />
  </div>
</template>
/* @arkzen:web:layout:vue:app:end */

/* @arkzen:web:components:vue:shared */
import { ref } from 'vue'
import { Link } from '@/arkzen/core/adapters/Link'

export const PAGE_SIZE = 10
export const API = '/api/vue-inertia-notes/notes'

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

export function useNoteForm(initial?: Partial<NoteInput>) {
  const form = ref<NoteInput>({ title: initial?.title ?? '', body: initial?.body ?? '', pinned: initial?.pinned ?? false })
  const reset = (next?: Partial<NoteInput>) => {
    form.value = { title: next?.title ?? '', body: next?.body ?? '', pinned: next?.pinned ?? false }
  }
  return { form, reset }
}

@@file NoteCard.vue
<script setup lang="ts">
const props = defineProps<{ note: Note }>()
const emit = defineEmits<{ (e: 'edit', note: Note): void; (e: 'delete', note: Note): void }>()
</script>

<template>
  <article :class="styles.card" data-testid="note-card">
    <div class="flex items-start justify-between gap-3">
      <h3 class="font-semibold text-neutral-900">{{ props.note.title }}</h3>
      <Badge v-if="props.note.pinned" label="Pinned" variant="warning" dot />
    </div>
    <p class="mt-2 text-sm text-neutral-600">{{ excerpt(props.note.body) }}</p>
    <div class="mt-4 flex gap-2 text-sm">
      <button type="button" class="px-3 py-1 rounded-lg bg-neutral-100 hover:bg-neutral-200" @click="emit('edit', props.note)">Edit</button>
      <button type="button" class="px-3 py-1 rounded-lg text-red-600 hover:bg-red-50" @click="emit('delete', props.note)">Delete</button>
    </div>
  </article>
</template>

@@file NoteForm.vue
<script setup lang="ts">
const model = defineModel<NoteInput>({ required: true })
defineProps<{ busy?: boolean; submitLabel?: string }>()
const emit = defineEmits<{ (e: 'submit'): void }>()
</script>

<template>
  <form class="space-y-4" @submit.prevent="emit('submit')">
    <Field label="Title" required>
      <input v-model="model.title" name="title" class="arkzen-input w-full px-3 py-2 rounded-lg border border-neutral-200" maxlength="160" required />
    </Field>
    <Field label="Body" hint="Plain text">
      <textarea v-model="model.body" name="body" rows="4" class="w-full px-3 py-2 rounded-lg border border-neutral-200" />
    </Field>
    <label class="flex items-center gap-2 text-sm"><input v-model="model.pinned" type="checkbox" name="pinned" /> Pin this note</label>
    <button type="submit" :disabled="busy" class="w-full py-2.5 rounded-xl bg-neutral-900 text-white font-medium disabled:opacity-50">{{ submitLabel ?? 'Save' }}</button>
  </form>
</template>
/* @arkzen:web:components:vue:shared:end */

/* @arkzen:web:style:vue */
.vue-inertia-notes-auth-card {
  width: 100%;
  max-width: 24rem;
  padding: 2rem;
  border-radius: 1.25rem;
  background: #ffffff;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04), 0 12px 32px rgba(0, 0, 0, 0.06);
}
/* @arkzen:web:style:vue:end */

/* @arkzen:web:style:vue:NoteCard */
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
/* @arkzen:web:style:vue:NoteCard:end */

/* @arkzen:web:animation:vue */
import { gsap } from 'gsap'

export const pageVariants = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' } },
  exit:    { opacity: 0, y: -6, transition: { duration: 0.15 } },
}

export const vueInertiaNotesAnimations = (pageRef: { current: HTMLElement | null }) => {
  if (!pageRef.current) return
  const cards = pageRef.current.querySelectorAll('[data-animate="rise"]')
  const tween = gsap.from(cards, { opacity: 0, y: 12, stagger: 0.05, duration: 0.4, ease: 'power2.out' })
  return () => { tween.kill() }
}
/* @arkzen:web:animation:vue:end */

/* @arkzen:web:script:vue */
export function greeting(name?: string | null): string {
  const h = new Date().getHours()
  const part = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
  return name ? `${part}, ${name}` : part
}
/* @arkzen:web:script:vue:end */

/* @arkzen:web:script:vue:format */
export function formatDate(iso?: string): string {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}
/* @arkzen:web:script:vue:format:end */

/* @arkzen:web:page:vue:login */
/* @arkzen:web:page:layout:+guest:shell */
<script setup lang="ts">
import { ref } from 'vue'
import { useAuthStore } from '@/arkzen/core/stores/authStore'
import { useToast } from '@/arkzen/core/components/Toast'

const auth = useAuthStore()
const { toast } = useToast()
const email = ref('')
const password = ref('')
const error = ref('')

async function submit(): Promise<void> {
  error.value = ''
  try {
    await auth.login(email.value, password.value)
    toast.success('Signed in')
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Login failed'
  }
}
</script>

<template>
  <div class="min-h-[80vh] flex items-center justify-center px-4">
    <form class="vue-inertia-notes-auth-card space-y-4" data-animate="rise" @submit.prevent="submit">
      <h1 class="text-2xl font-semibold tracking-tight">Sign in</h1>
      <Field label="Email" required>
        <input v-model="email" name="email" type="email" class="w-full px-3 py-2 rounded-lg border border-neutral-200" required />
      </Field>
      <Field label="Password" required>
        <input v-model="password" name="password" type="password" class="w-full px-3 py-2 rounded-lg border border-neutral-200" required />
      </Field>
      <p v-if="error" class="text-sm text-red-600" role="alert">{{ error }}</p>
      <button type="submit" :disabled="auth.isLoading" class="w-full py-2.5 rounded-xl bg-neutral-900 text-white font-medium disabled:opacity-50">
        {{ auth.isLoading ? 'Signing in…' : 'Sign in' }}
      </button>
      <p class="text-sm text-neutral-500">No account? <Link href="/vue-inertia-notes/register" class="underline">Create one</Link></p>
    </form>
  </div>
</template>
/* @arkzen:web:page:vue:login:end */

/* @arkzen:web:page:vue:register */
/* @arkzen:web:page:layout:+guest:shell */
<script setup lang="ts">
import { ref } from 'vue'
import { useAuthStore } from '@/arkzen/core/stores/authStore'

const auth = useAuthStore()
const name = ref('')
const email = ref('')
const password = ref('')
const error = ref('')

async function submit(): Promise<void> {
  error.value = ''
  try {
    await auth.register(name.value, email.value, password.value, password.value)
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Registration failed'
  }
}
</script>

<template>
  <div class="min-h-[80vh] flex items-center justify-center px-4">
    <form class="vue-inertia-notes-auth-card space-y-4" @submit.prevent="submit">
      <h1 class="text-2xl font-semibold tracking-tight">Create account</h1>
      <Field label="Name" required><input v-model="name" name="name" class="w-full px-3 py-2 rounded-lg border border-neutral-200" required /></Field>
      <Field label="Email" required><input v-model="email" name="email" type="email" class="w-full px-3 py-2 rounded-lg border border-neutral-200" required /></Field>
      <Field label="Password" hint="At least 8 characters" required><input v-model="password" name="password" type="password" minlength="8" class="w-full px-3 py-2 rounded-lg border border-neutral-200" required /></Field>
      <p v-if="error" class="text-sm text-red-600" role="alert">{{ error }}</p>
      <button type="submit" :disabled="auth.isLoading" class="w-full py-2.5 rounded-xl bg-neutral-900 text-white font-medium disabled:opacity-50">Create account</button>
      <p class="text-sm text-neutral-500">Have an account? <Link href="/vue-inertia-notes/login" class="underline">Sign in</Link></p>
    </form>
  </div>
</template>
/* @arkzen:web:page:vue:register:end */

/* @arkzen:web:page:vue:dashboard */
/* @arkzen:web:page:layout:+auth:app */
<script setup lang="ts">
import { ref, computed } from 'vue'
import { useQuery } from '@/arkzen/core/hooks/useQuery'
import { useMutation } from '@/arkzen/core/hooks/useMutation'
import { useAuthStore } from '@/arkzen/core/stores/authStore'
import { useToast } from '@/arkzen/core/components/Toast'
import { greeting } from './vue-inertia-notes.scripts'
import { formatDate } from './vue-inertia-notes.format.script'

const auth = useAuthStore()
const { toast } = useToast()
const page = ref(1)
const params = computed(() => ({ page: page.value, per_page: PAGE_SIZE }))
const { data, isLoading, error, refetch } = useQuery<Paginated<Note>>(API, { params })
const notes = computed(() => data.value?.data ?? [])
const info = computed(() => pageInfo(data.value))

const { form, reset } = useNoteForm()
const editing = ref<Note | null>(null)
const showForm = ref(false)
const toDelete = ref<Note | null>(null)

const save = useMutation<Note, NoteInput>({
  method: 'POST',
  invalidates: [API],
  onSuccess: () => { toast.success('Note saved'); showForm.value = false },
  onError: (msg) => toast.error(msg),
})
const update = useMutation<Note, NoteInput>({
  method: 'PUT',
  invalidates: [API],
  onSuccess: () => { toast.success('Note updated'); showForm.value = false },
  onError: (msg) => toast.error(msg),
})
const remove = useMutation<unknown, null>({
  method: 'DELETE',
  invalidates: [API],
  onSuccess: () => toast.info('Note deleted'),
  onError: (msg) => toast.error(msg),
})

function openCreate(): void {
  editing.value = null
  reset()
  showForm.value = true
}
function openEdit(note: Note): void {
  editing.value = note
  reset({ title: note.title, body: note.body ?? '', pinned: !!note.pinned })
  showForm.value = true
}
async function submit(): Promise<void> {
  if (editing.value) await update.mutate(`${API}/${editing.value.id}`, form.value)
  else await save.mutate(API, form.value)
}
async function confirmDelete(): Promise<void> {
  if (!toDelete.value) return
  await remove.mutate(`${API}/${toDelete.value.id}`, null)
  toDelete.value = null
}
</script>

<template>
  <section>
    <div class="flex items-end justify-between mb-8">
      <div>
        <p class="text-sm text-neutral-500">{{ greeting(auth.user?.name) }}</p>
        <h1 class="text-3xl font-semibold tracking-tight">Your notes</h1>
      </div>
      <button type="button" class="px-4 py-2 rounded-xl bg-neutral-900 text-white text-sm font-medium" data-testid="new-note" @click="openCreate">New note</button>
    </div>

    <Loading v-if="isLoading" label="Loading notes" />
    <p v-else-if="error" class="text-sm text-red-600" role="alert">{{ error }} <button type="button" class="underline" @click="refetch">Retry</button></p>
    <EmptyState v-else-if="notes.length === 0" title="No notes yet" description="Create your first note." />
    <div v-else class="grid gap-4 sm:grid-cols-2" data-testid="note-list">
      <div v-for="n in notes" :key="n.id" data-animate="rise">
        <NoteCard :note="n" @edit="openEdit" @delete="toDelete = $event" />
        <p class="mt-1 text-xs text-neutral-400">{{ formatDate(n.updated_at) }}</p>
      </div>
    </div>

    <div class="mt-8">
      <Pagination :current-page="info.current" :last-page="info.last" :total="info.total" @page-change="page = $event" />
    </div>

    <Modal :open="showForm" :title="editing ? 'Edit note' : 'New note'" @close="showForm = false">
      <NoteForm v-model="form" :busy="save.isLoading.value || update.isLoading.value" :submit-label="editing ? 'Update' : 'Create'" @submit="submit" />
    </Modal>

    <Dialog
      :open="!!toDelete"
      title="Delete this note?"
      :description="toDelete ? `“${toDelete.title}” will be removed.` : ''"
      confirm-label="Delete"
      @confirm="confirmDelete"
      @cancel="toDelete = null"
    />
  </section>
</template>
/* @arkzen:web:page:vue:dashboard:end */

/* @arkzen:web:page:vue:widgets */
/* @arkzen:web:page:layout:+auth:app */
<script setup lang="ts">
import { ref, h } from 'vue'
import { useQuery } from '@/arkzen/core/hooks/useQuery'
import { useCRDT } from '@/arkzen/core/hooks/useCRDT'
import { useToast } from '@/arkzen/core/components/Toast'
import type { TableColumn } from '@/arkzen/core/components/vue/Table.vue'

const { toast } = useToast()
const { data } = useQuery<Paginated<Note>>(API, { params: { per_page: 50 } })
const columns: TableColumn<Note>[] = [
  { key: 'id', label: '#', sortable: true, width: '60px' },
  { key: 'title', label: 'Title', sortable: true },
  { key: 'pinned', label: 'Pinned', render: (v) => h('span', v ? 'yes' : 'no') },
]
const sortKey = ref('id')
const sortDir = ref<'asc' | 'desc'>('asc')
function onSort(key: string): void {
  sortDir.value = sortKey.value === key && sortDir.value === 'asc' ? 'desc' : 'asc'
  sortKey.value = key
}
const series = [
  { month: 'Jan', total: 4 }, { month: 'Feb', total: 7 }, { month: 'Mar', total: 5 }, { month: 'Apr', total: 9 },
]
const split = [{ label: 'Pinned', value: 1 }, { label: 'Other', value: 3 }]
const tasks = ref([{ id: 1, text: 'Write' }, { id: 2, text: 'Review' }, { id: 3, text: 'Ship' }])
const html = ref('<p>Hello <strong>Vue</strong></p>')
const drawer = ref(false)
const doc = useCRDT({ id: 'widgets', initial: { title: 'Draft' } })
</script>

<template>
  <section class="space-y-10" data-testid="widgets">
    <Breadcrumb :items="[{ label: 'Notes', href: '/vue-inertia-notes/dashboard' }, { label: 'Widgets' }]" :show-home="false" />
    <div class="flex items-center gap-3">
      <Avatar name="Vue Inertia Notes" />
      <Tooltip content="Opens a drawer"><button type="button" class="px-3 py-1.5 rounded-lg border" @click="drawer = true">Drawer</button></Tooltip>
      <button type="button" class="px-3 py-1.5 rounded-lg border" data-testid="toast-btn" @click="toast.warning('Heads up')">Toast</button>
      <span data-testid="crdt">{{ doc.state.title }}</span>
      <button type="button" class="px-3 py-1.5 rounded-lg border" @click="doc.update('title', 'Edited')">CRDT</button>
    </div>
    <Table :columns="columns" :data="data?.data ?? []" :sort-key="sortKey" :sort-dir="sortDir" searchable column-toggles row-key="id" @sort="onSort" />
    <div class="grid sm:grid-cols-2 gap-6">
      <Chart type="bar" :data="series" x-key="month" y-key="total" title="Notes per month" />
      <Chart type="donut" :data="split" title="Pinned share" />
      <Chart type="area" :data="series" x-key="month" y-key="total" />
    </div>
    <SortableList v-model:items="tasks" :key-extractor="(t) => t.id">
      <template #item="{ item }"><div class="p-3 rounded-lg border bg-white">{{ item.text }}</div></template>
    </SortableList>
    <RichTextEditor v-model="html" />
    <FileUpload upload-url="/api/vue-inertia-notes/upload" hint="Images only" />
    <Map :center="[14.5995, 120.9842]" :zoom="12" :markers="[{ lat: 14.5995, lng: 120.9842, title: 'Manila' }]" height="240px" />
    <Drawer :open="drawer" title="Drawer" @close="drawer = false"><p>Drawer body</p></Drawer>
  </section>
</template>
/* @arkzen:web:page:vue:widgets:end */

/* @arkzen:web:page:vue:about */
/* @arkzen:web:page:layout:shell */
<script setup lang="ts">
import { usePage } from '@inertiajs/vue3'

// Inertia page props: shared props from HandleInertiaRequests arrive as props
const props = defineProps<{ arkzen?: { tatemono?: string } }>()
const page = usePage()
</script>

<template>
  <section class="max-w-xl mx-auto px-6 py-16 space-y-3" data-animate="rise">
    <h1 class="text-3xl font-semibold tracking-tight">About</h1>
    <p data-testid="about-tatemono">Tatemono: {{ props.arkzen?.tatemono }}</p>
    <p data-testid="about-url">URL: {{ page.url }}</p>
    <Link href="/vue-inertia-notes/login" class="underline text-sm">Sign in</Link>
  </section>
</template>
/* @arkzen:web:page:vue:about:end */

/* @arkzen:web:error:404:vue */
<template>
  <div class="min-h-screen flex flex-col items-center justify-center gap-3 bg-[#f6f4ef]">
    <p class="text-5xl font-semibold">404</p>
    <p class="text-neutral-500">This note page does not exist.</p>
    <Link href="/vue-inertia-notes/dashboard" class="underline text-sm">Back to notes</Link>
  </div>
</template>
/* @arkzen:web:error:404:vue:end */

/* @arkzen:web:error:500:vue */
<script setup lang="ts">
defineProps<{ reset?: () => void }>()
</script>

<template>
  <div class="min-h-[60vh] flex flex-col items-center justify-center gap-3">
    <p class="text-2xl font-semibold">Something went wrong</p>
    <button type="button" class="px-4 py-2 rounded-xl bg-neutral-900 text-white text-sm" @click="reset?.()">Try again</button>
  </div>
</template>
/* @arkzen:web:error:500:vue:end */

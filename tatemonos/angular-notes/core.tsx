/* @arkzen:meta
name: angular-notes
version: 1.0.0
description: "Angular stack fixture: auth, notes CRUD over the shared database:notes / api:notes data layer, layouts with parent, both error blocks, named styles, animation and scripts."
auth: true
*/

/* @arkzen:meta:web
title: Angular Notes
description: Notes app written in Angular standalone components on the Pluffy Angular stack.
pwa:
  name: Angular Notes
  short_name: ANotes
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
      title: Angular stack ready
      body: This note comes from the shared notes table, rendered by an Angular page.
      pinned: true
    - id: 2
      title: Second note
      body: Edit or delete me from the dashboard.
      pinned: false
*/

/* @arkzen:api:notes
model: Note
controller: NoteController
prefix: /api/angular-notes/notes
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

/* @arkzen:web:layout:angular:shell */
import { ChangeDetectionStrategy, Component } from '@angular/core'

@Component({
  selector: 'ark-notes-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-screen bg-[#f6f4ef] text-neutral-900 flex flex-col">
      <div class="flex-1"><ng-content /></div>
      <footer class="py-6 text-center text-xs text-neutral-400">Angular Notes · {{ year }}</footer>
    </div>
  `,
})
export class ShellLayout {
  protected readonly year = new Date().getFullYear()
}
/* @arkzen:web:layout:angular:shell:end */

/* @arkzen:web:layout:angular:app
parent: shell
*/
import { ChangeDetectionStrategy, Component } from '@angular/core'
import { useAuthStore } from '@/arkzen/core/stores/authStore'
import { useArkzenRouter } from '@/arkzen/core/adapters/router'

@Component({
  selector: 'ark-notes-app',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div>
      <header class="border-b border-neutral-200 bg-white/70 backdrop-blur">
        <div class="max-w-4xl mx-auto px-6 h-14 flex items-center justify-between">
          <a arkLink href="/angular-notes/dashboard" class="font-semibold tracking-tight">Angular Notes</a>
          <div class="flex items-center gap-3 text-sm">
            <span class="text-neutral-500" data-testid="user-name">{{ auth.user?.name }}</span>
            <button type="button" class="px-3 py-1.5 rounded-lg border border-neutral-200 hover:bg-neutral-100" (click)="signOut()">Sign out</button>
          </div>
        </div>
      </header>
      <ng-content />
    </div>
  `,
})
export class AppLayout {
  protected readonly auth = useAuthStore()
  private readonly router = useArkzenRouter()

  protected async signOut(): Promise<void> {
    await this.auth.logout()
    this.router.replace('/angular-notes/login')
  }
}
/* @arkzen:web:layout:angular:app:end */

/* @arkzen:web:components:angular:shared */
import { signal } from '@angular/core'

export const PAGE_SIZE = 10
export const API = '/api/angular-notes/notes'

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

// hooks.ts: signals, so a page can bind [(form)]="note.form"
export function useNoteForm(initial?: Partial<NoteInput>) {
  const blank = (v?: Partial<NoteInput>): NoteInput => ({ title: v?.title ?? '', body: v?.body ?? '', pinned: v?.pinned ?? false })
  const form = signal<NoteInput>(blank(initial))
  return { form, reset(next?: Partial<NoteInput>) { form.set(blank(next)) } }
}

@@file NoteCard.ts
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core'

@Component({
  selector: 'ark-note-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="card" data-testid="note-card">
      <div class="flex items-start justify-between gap-3">
        <h3 class="font-semibold text-neutral-900">{{ note().title }}</h3>
        @if (note().pinned) { <ark-badge label="Pinned" variant="warning" [dot]="true" /> }
      </div>
      <p class="mt-2 text-sm text-neutral-600">{{ text() }}</p>
      <div class="mt-4 flex gap-2 text-sm">
        <button type="button" class="px-3 py-1 rounded-lg bg-neutral-100 hover:bg-neutral-200" (click)="edit.emit(note())">Edit</button>
        <button type="button" class="px-3 py-1 rounded-lg text-red-600 hover:bg-red-50" (click)="remove.emit(note())">Delete</button>
      </div>
    </article>
  `,
})
export class NoteCard {
  readonly note = input.required<Note>()
  readonly edit = output<Note>()
  readonly remove = output<Note>()
  protected text(): string { return excerpt(this.note().body) }
}

@@file NoteForm.ts
import { ChangeDetectionStrategy, Component, input, model, output } from '@angular/core'

@Component({
  selector: 'ark-note-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="space-y-4" (submit)="submit($event)">
      <ark-field label="Title" [required]="true">
        <input [value]="form().title" (input)="set('title', $any($event.target).value)" name="title" class="arkzen-input w-full px-3 py-2 rounded-lg border border-neutral-200" maxlength="160" required />
      </ark-field>
      <ark-field label="Body" hint="Plain text">
        <textarea [value]="form().body" (input)="set('body', $any($event.target).value)" name="body" rows="4" class="w-full px-3 py-2 rounded-lg border border-neutral-200"></textarea>
      </ark-field>
      <label class="flex items-center gap-2 text-sm"><input type="checkbox" name="pinned" [checked]="form().pinned" (change)="set('pinned', $any($event.target).checked)" /> Pin this note</label>
      <button type="submit" [disabled]="busy()" class="w-full py-2.5 rounded-xl bg-neutral-900 text-white font-medium disabled:opacity-50">{{ submitLabel() }}</button>
    </form>
  `,
})
export class NoteForm {
  readonly form = model.required<NoteInput>()
  readonly busy = input(false)
  readonly submitLabel = input('Save')
  readonly saved = output<void>()

  protected set<K extends keyof NoteInput>(key: K, value: NoteInput[K]): void {
    this.form.set({ ...this.form(), [key]: value })
  }
  protected submit(e: Event): void {
    e.preventDefault()
    this.saved.emit()
  }
}
/* @arkzen:web:components:angular:shared:end */

/* @arkzen:web:style:angular */
.angular-notes-auth-card {
  width: 100%;
  max-width: 24rem;
  padding: 2rem;
  border-radius: 1.25rem;
  background: #ffffff;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04), 0 12px 32px rgba(0, 0, 0, 0.06);
}
/* @arkzen:web:style:angular:end */

/* @arkzen:web:style:angular:NoteCard */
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
/* @arkzen:web:style:angular:NoteCard:end */

/* @arkzen:web:animation:angular */
import { gsap } from 'gsap'

export const pageVariants = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' } },
  exit:    { opacity: 0, y: -6, transition: { duration: 0.15 } },
}

export const angularNotesAnimations = (pageRef: { current: HTMLElement | null }) => {
  if (!pageRef.current) return
  const cards = pageRef.current.querySelectorAll('[data-animate="rise"]')
  if (!cards.length) return
  const tween = gsap.from(cards, { opacity: 0, y: 12, stagger: 0.05, duration: 0.4, ease: 'power2.out' })
  return () => { tween.kill() }
}
/* @arkzen:web:animation:angular:end */

/* @arkzen:web:script:angular */
export function greeting(name?: string | null): string {
  const h = new Date().getHours()
  const part = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
  return name ? `${part}, ${name}` : part
}
/* @arkzen:web:script:angular:end */

/* @arkzen:web:script:angular:format */
export function formatDate(iso?: string): string {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}
/* @arkzen:web:script:angular:format:end */

/* @arkzen:web:page:angular:login */
/* @arkzen:web:page:layout:+guest:shell */
import { ChangeDetectionStrategy, Component, signal } from '@angular/core'
import { useAuthStore } from '@/arkzen/core/stores/authStore'
import { useToast } from '@/arkzen/core/components/Toast'

@Component({
  selector: 'ark-login-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-[80vh] flex items-center justify-center px-4">
      <form class="angular-notes-auth-card space-y-4" data-animate="rise" (submit)="submit($event)">
        <h1 class="text-2xl font-semibold tracking-tight">Sign in</h1>
        <ark-field label="Email" [required]="true">
          <input [value]="email()" (input)="email.set($any($event.target).value)" name="email" type="email" class="w-full px-3 py-2 rounded-lg border border-neutral-200" required />
        </ark-field>
        <ark-field label="Password" [required]="true">
          <input [value]="password()" (input)="password.set($any($event.target).value)" name="password" type="password" class="w-full px-3 py-2 rounded-lg border border-neutral-200" required />
        </ark-field>
        @if (error()) { <p class="text-sm text-red-600" role="alert">{{ error() }}</p> }
        <button type="submit" [disabled]="auth.isLoading" class="w-full py-2.5 rounded-xl bg-neutral-900 text-white font-medium disabled:opacity-50">
          {{ auth.isLoading ? 'Signing in…' : 'Sign in' }}
        </button>
        <p class="text-sm text-neutral-500">No account? <a arkLink href="/angular-notes/register" class="underline">Create one</a></p>
      </form>
    </div>
  `,
})
export class LoginPage {
  protected readonly auth = useAuthStore()
  private readonly toast = useToast().toast
  protected readonly email = signal('')
  protected readonly password = signal('')
  protected readonly error = signal('')

  protected async submit(e: Event): Promise<void> {
    e.preventDefault()
    this.error.set('')
    try {
      await this.auth.login(this.email(), this.password())
      this.toast.success('Signed in')
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Login failed')
    }
  }
}
/* @arkzen:web:page:angular:login:end */

/* @arkzen:web:page:angular:register */
/* @arkzen:web:page:layout:+guest:shell */
import { ChangeDetectionStrategy, Component, signal } from '@angular/core'
import { useAuthStore } from '@/arkzen/core/stores/authStore'

@Component({
  selector: 'ark-register-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-[80vh] flex items-center justify-center px-4">
      <form class="angular-notes-auth-card space-y-4" (submit)="submit($event)">
        <h1 class="text-2xl font-semibold tracking-tight">Create account</h1>
        <ark-field label="Name" [required]="true"><input [value]="name()" (input)="name.set($any($event.target).value)" name="name" class="w-full px-3 py-2 rounded-lg border border-neutral-200" required /></ark-field>
        <ark-field label="Email" [required]="true"><input [value]="email()" (input)="email.set($any($event.target).value)" name="email" type="email" class="w-full px-3 py-2 rounded-lg border border-neutral-200" required /></ark-field>
        <ark-field label="Password" hint="At least 8 characters" [required]="true"><input [value]="password()" (input)="password.set($any($event.target).value)" name="password" type="password" minlength="8" class="w-full px-3 py-2 rounded-lg border border-neutral-200" required /></ark-field>
        @if (error()) { <p class="text-sm text-red-600" role="alert">{{ error() }}</p> }
        <button type="submit" [disabled]="auth.isLoading" class="w-full py-2.5 rounded-xl bg-neutral-900 text-white font-medium disabled:opacity-50">Create account</button>
        <p class="text-sm text-neutral-500">Have an account? <a arkLink href="/angular-notes/login" class="underline">Sign in</a></p>
      </form>
    </div>
  `,
})
export class RegisterPage {
  protected readonly auth = useAuthStore()
  protected readonly name = signal('')
  protected readonly email = signal('')
  protected readonly password = signal('')
  protected readonly error = signal('')

  protected async submit(e: Event): Promise<void> {
    e.preventDefault()
    this.error.set('')
    try {
      await this.auth.register(this.name(), this.email(), this.password(), this.password())
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Registration failed')
    }
  }
}
/* @arkzen:web:page:angular:register:end */

/* @arkzen:web:page:angular:dashboard */
/* @arkzen:web:page:layout:+auth:app */
import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core'
import { useQuery } from '@/arkzen/core/hooks/useQuery'
import { useMutation } from '@/arkzen/core/hooks/useMutation'
import { useAuthStore } from '@/arkzen/core/stores/authStore'
import { useToast } from '@/arkzen/core/components/Toast'
import { greeting } from './angular-notes.scripts'
import { formatDate } from './angular-notes.format.script'

@Component({
  selector: 'ark-dashboard-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section>
      <div class="flex items-end justify-between mb-8">
        <div>
          <p class="text-sm text-neutral-500">{{ greet() }}</p>
          <h1 class="text-3xl font-semibold tracking-tight">Your notes</h1>
        </div>
        <button type="button" class="px-4 py-2 rounded-xl bg-neutral-900 text-white text-sm font-medium" data-testid="new-note" (click)="openCreate()">New note</button>
      </div>

      @if (q.isLoading()) {
        <ark-loading label="Loading notes" />
      } @else if (q.error()) {
        <p class="text-sm text-red-600" role="alert">{{ q.error() }} <button type="button" class="underline" (click)="q.refetch()">Retry</button></p>
      } @else if (notes().length === 0) {
        <ark-empty-state title="No notes yet" description="Create your first note." />
      } @else {
        <div class="grid gap-4 sm:grid-cols-2" data-testid="note-list">
          @for (n of notes(); track n.id) {
            <div data-animate="rise">
              <ark-note-card [note]="n" (edit)="openEdit($event)" (remove)="toDelete.set($event)" />
              <p class="mt-1 text-xs text-neutral-400">{{ date(n.updated_at) }}</p>
            </div>
          }
        </div>
      }

      <div class="mt-8">
        <ark-pagination [currentPage]="info().current" [lastPage]="info().last" [total]="info().total" (pageChange)="page.set($event)" />
      </div>

      <ark-modal [(open)]="showForm" [title]="editing() ? 'Edit note' : 'New note'">
        <ark-note-form [(form)]="note.form" [busy]="saving() || updating()" [submitLabel]="editing() ? 'Update' : 'Create'" (saved)="submit()" />
      </ark-modal>

      <ark-dialog
        [open]="!!toDelete()"
        title="Delete this note?"
        [description]="toDelete() ? '“' + toDelete()!.title + '” will be removed.' : ''"
        confirmLabel="Delete"
        (confirmed)="confirmDelete()"
        (cancelled)="toDelete.set(null)"
      />
    </section>
  `,
})
export class DashboardPage {
  private readonly auth = useAuthStore()
  private readonly toast = useToast().toast
  protected readonly page = signal(1)
  // A getter: useQuery refetches when page changes
  protected readonly q = useQuery<Paginated<Note>>(API, { params: () => ({ page: this.page(), per_page: PAGE_SIZE }) })
  protected readonly notes = computed(() => this.q.data()?.data ?? [])
  protected readonly info = computed(() => pageInfo(this.q.data()))

  protected readonly note = useNoteForm()
  protected readonly editing = signal<Note | null>(null)
  protected readonly showForm = signal(false)
  protected readonly toDelete = signal<Note | null>(null)

  private readonly save = useMutation<Note, NoteInput>({
    method: 'POST',
    invalidates: [API],
    onSuccess: () => { this.toast.success('Note saved'); this.showForm.set(false) },
    onError: (msg) => this.toast.error(msg),
  })
  private readonly update = useMutation<Note, NoteInput>({
    method: 'PUT',
    invalidates: [API],
    onSuccess: () => { this.toast.success('Note updated'); this.showForm.set(false) },
    onError: (msg) => this.toast.error(msg),
  })
  private readonly remove = useMutation<unknown, null>({
    method: 'DELETE',
    invalidates: [API],
    onSuccess: () => this.toast.info('Note deleted'),
    onError: (msg) => this.toast.error(msg),
  })
  protected readonly saving = this.save.isLoading
  protected readonly updating = this.update.isLoading

  protected greet(): string { return greeting(this.auth.user?.name) }
  protected date(iso?: string): string { return formatDate(iso) }

  protected openCreate(): void {
    this.editing.set(null)
    this.note.reset()
    this.showForm.set(true)
  }
  protected openEdit(n: Note): void {
    this.editing.set(n)
    this.note.reset({ title: n.title, body: n.body ?? '', pinned: !!n.pinned })
    this.showForm.set(true)
  }
  protected async submit(): Promise<void> {
    const e = this.editing()
    if (e) await this.update.mutate(`${API}/${e.id}`, { ...this.note.form() })
    else await this.save.mutate(API, { ...this.note.form() })
  }
  protected async confirmDelete(): Promise<void> {
    const d = this.toDelete()
    if (!d) return
    await this.remove.mutate(`${API}/${d.id}`, null)
    this.toDelete.set(null)
  }
}
/* @arkzen:web:page:angular:dashboard:end */

/* @arkzen:web:page:angular:widgets */
/* @arkzen:web:page:layout:+auth:app */
import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core'
import { useQuery } from '@/arkzen/core/hooks/useQuery'
import { useCRDT } from '@/arkzen/core/hooks/useCRDT'
import { useToast } from '@/arkzen/core/components/Toast'
import type { TableColumn } from '@/arkzen/core/components/Table'

@Component({
  selector: 'ark-widgets-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="space-y-10" data-testid="widgets">
      <ark-breadcrumb [items]="[{ label: 'Notes', href: '/angular-notes/dashboard' }, { label: 'Widgets' }]" [showHome]="false" />
      <div class="flex items-center gap-3">
        <ark-avatar name="Angular Notes" />
        <ark-tooltip content="Opens a drawer"><button type="button" class="px-3 py-1.5 rounded-lg border" (click)="drawer.set(true)">Drawer</button></ark-tooltip>
        <button type="button" class="px-3 py-1.5 rounded-lg border" data-testid="toast-btn" (click)="toast.warning('Heads up')">Toast</button>
        <span data-testid="crdt">{{ doc.state.title }}</span>
        <button type="button" class="px-3 py-1.5 rounded-lg border" (click)="doc.update('title', 'Edited')">CRDT</button>
        <button type="button" class="px-3 py-1.5 rounded-lg border" data-testid="boom" (click)="boom()">Crash</button>
      </div>
      <ark-table [columns]="columns" [data]="rows()" [sortKey]="sortKey()" [sortDir]="sortDir()" [searchable]="true" [columnToggles]="true" rowKey="id" (sortChange)="onSort($event)" />
      <div class="grid sm:grid-cols-2 gap-6">
        <ark-chart type="bar" [data]="series" xKey="month" yKey="total" title="Notes per month" />
        <ark-chart type="donut" [data]="split" title="Pinned share" />
        <ark-chart type="area" [data]="series" xKey="month" yKey="total" />
      </div>
      <ark-sortable-list [(items)]="tasks" [keyExtractor]="taskKey">
        <ng-template arkSlot="item" let-item><div class="p-3 rounded-lg border bg-white">{{ item.text }}</div></ng-template>
      </ark-sortable-list>
      <ark-rich-text-editor [(value)]="html" />
      <ark-file-upload uploadUrl="/api/angular-notes/upload" hint="Images only" />
      <ark-map [center]="[14.5995, 120.9842]" [zoom]="12" [markers]="[{ lat: 14.5995, lng: 120.9842, title: 'Manila' }]" height="240px" />
      <ark-drawer [(open)]="drawer" title="Drawer"><p>Drawer body</p></ark-drawer>
    </section>
  `,
})
export class WidgetsPage {
  protected readonly toast = useToast().toast
  private readonly q = useQuery<Paginated<Note>>(API, { params: { per_page: 50 } })
  protected readonly rows = computed(() => this.q.data()?.data ?? [])
  protected readonly columns: TableColumn<Note>[] = [
    { key: 'id', label: '#', sortable: true, width: '60px' },
    { key: 'title', label: 'Title', sortable: true },
    { key: 'pinned', label: 'Pinned', render: (v) => (v ? 'yes' : 'no') },
  ]
  protected readonly sortKey = signal('id')
  protected readonly sortDir = signal<'asc' | 'desc'>('asc')
  protected onSort(key: string): void {
    this.sortDir.set(this.sortKey() === key && this.sortDir() === 'asc' ? 'desc' : 'asc')
    this.sortKey.set(key)
  }
  protected readonly series = [
    { month: 'Jan', total: 4 }, { month: 'Feb', total: 7 }, { month: 'Mar', total: 5 }, { month: 'Apr', total: 9 },
  ]
  protected readonly split = [{ label: 'Pinned', value: 1 }, { label: 'Other', value: 3 }]
  protected readonly tasks = signal([{ id: 1, text: 'Write' }, { id: 2, text: 'Review' }, { id: 3, text: 'Ship' }])
  protected readonly taskKey = (t: { id: number }) => t.id
  protected readonly html = signal('<p>Hello <strong>Angular</strong></p>')
  protected readonly drawer = signal(false)
  protected readonly doc = useCRDT({ id: 'widgets', initial: { title: 'Draft' } })
  protected boom(): void { throw new Error('boom from the widgets page') }
}
/* @arkzen:web:page:angular:widgets:end */

/* @arkzen:web:error:404:angular */
import { ChangeDetectionStrategy, Component } from '@angular/core'

@Component({
  selector: 'ark-not-found-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-screen flex flex-col items-center justify-center gap-3 bg-[#f6f4ef]">
      <p class="text-5xl font-semibold">404</p>
      <p class="text-neutral-500">This note page does not exist.</p>
      <a arkLink href="/angular-notes/dashboard" class="underline text-sm">Back to notes</a>
    </div>
  `,
})
export class NotFoundPage {}
/* @arkzen:web:error:404:angular:end */

/* @arkzen:web:error:500:angular */
import { ChangeDetectionStrategy, Component, input } from '@angular/core'

@Component({
  selector: 'ark-server-error-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-[60vh] flex flex-col items-center justify-center gap-3">
      <p class="text-2xl font-semibold">Something went wrong</p>
      <button type="button" class="px-4 py-2 rounded-xl bg-neutral-900 text-white text-sm" (click)="reset()?.()">Try again</button>
    </div>
  `,
})
export class ServerErrorPage {
  readonly error = input<unknown>()
  readonly reset = input<() => void>()
}
/* @arkzen:web:error:500:angular:end */

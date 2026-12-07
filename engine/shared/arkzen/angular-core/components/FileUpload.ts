// ============================================================
// ARKZEN ENGINE — FileUpload (Angular). Port of web-core FileUpload.
// Native drag-and-drop + file picker (no extra dependency), image preview,
// accept / maxSize / multiple checks with react-dropzone-style messages,
// automatic upload to uploadUrl through arkzenFetch (Bearer token).
//   <ark-file-upload uploadUrl="/api/notes/upload" (uploadComplete)="cover = $event.url" />
// Outputs: uploadComplete({ url, file }), uploadError({ message, file }),
//   filesChange(files). open() opens the picker (template ref / viewChild).
// ============================================================

import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, inject, input, output, signal, viewChild } from '@angular/core'
import { LucideAlertCircle, LucideCheckCircle, LucideFile, LucideImage, LucideUpload, LucideX } from '@lucide/angular'
import { arkzenFetch } from '../stores/authStore'
import { cx } from '../lib/cx'

// Exported for pages: import type { UploadedFile } from '@/arkzen/core/components/FileUpload'
export interface UploadedFile {
  file:     File
  preview?: string
  status:   'pending' | 'uploading' | 'done' | 'error'
  progress: number
  url?:     string
  error?:   string
}

@Component({
  selector: 'ark-file-upload',
  imports: [LucideAlertCircle, LucideCheckCircle, LucideFile, LucideImage, LucideUpload, LucideX],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div [class]="rootClass()">
      <div role="button" tabindex="0" [class]="dropClass()"
        (click)="open()" (keydown)="onKey($event)"
        (dragenter)="dragOn($event)" (dragover)="dragOn($event)" (dragleave)="dragOff($event)" (drop)="onDrop($event)">
        <input #picker type="file" class="hidden" [accept]="acceptAttr()" [multiple]="multiple()" [disabled]="disabled()" (change)="onPick($event)" />
        <div class="flex flex-col items-center gap-3 transition-transform duration-200" [style.transform]="isDragActive() ? 'scale(1.05)' : 'scale(1)'">
          <div [class]="iconBoxClass()">
            <svg lucideUpload [size]="20" [class]="isDragActive() ? 'text-white dark:text-neutral-900' : 'text-neutral-400'"></svg>
          </div>
          <div>
            <p class="text-sm font-medium text-neutral-700 dark:text-neutral-300">{{ label() }}</p>
            @if (hint()) { <p class="text-xs text-neutral-400 mt-1">{{ hint() }}</p> }
            <p class="text-xs text-neutral-400 mt-1">Max size: {{ maxMb() }}MB</p>
          </div>
        </div>
      </div>

      @if (rejection()) { <p class="text-xs text-red-500">{{ rejection() }}</p> }

      @for (f of files(); track f.file.name + '-' + $index; let i = $index) {
        <div class="flex items-center gap-3 p-3 rounded-xl border border-neutral-100 dark:border-neutral-800 bg-white dark:bg-neutral-900">
          <div class="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center">
            @if (f.preview) {
              <img [src]="f.preview" alt="" class="w-full h-full object-cover" />
            } @else if (f.file.type.startsWith('image/')) {
              <svg lucideImage [size]="18" class="text-neutral-400"></svg>
            } @else {
              <svg lucideFile [size]="18" class="text-neutral-400"></svg>
            }
          </div>
          <div class="flex-1 min-w-0">
            <p class="text-sm font-medium text-neutral-700 dark:text-neutral-300 truncate">{{ f.file.name }}</p>
            <p class="text-xs text-neutral-400">{{ kb(f.file.size) }} KB</p>
            @if (f.status === 'uploading') {
              <div class="mt-1.5 h-1 bg-neutral-100 dark:bg-neutral-800 rounded-full overflow-hidden">
                <div class="h-full bg-neutral-900 dark:bg-white rounded-full transition-all" [style.width.%]="f.progress"></div>
              </div>
            }
            @if (f.status === 'error') { <p class="text-xs text-red-500 mt-0.5">{{ f.error }}</p> }
          </div>
          <div class="flex-shrink-0">
            @if (f.status === 'done') {
              <svg lucideCheckCircle [size]="16" class="text-emerald-500"></svg>
            } @else if (f.status === 'error') {
              <svg lucideAlertCircle [size]="16" class="text-red-500"></svg>
            } @else if (f.status === 'uploading') {
              <div class="w-4 h-4 border-2 border-neutral-300 border-t-neutral-700 rounded-full animate-spin"></div>
            }
          </div>
          @if (f.status !== 'uploading') {
            <button type="button" aria-label="Remove file" class="flex-shrink-0 p-1 rounded-lg text-neutral-300 hover:text-neutral-600 dark:hover:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors" (click)="removeFile(i)">
              <svg lucideX [size]="14"></svg>
            </button>
          }
        </div>
      }
    </div>
  `,
})
export class FileUpload {
  readonly accept    = input<Record<string, string[]>>({ 'image/*': ['.jpg', '.jpeg', '.png', '.webp', '.gif'] })
  readonly multiple  = input(false)
  readonly maxSize   = input(10 * 1024 * 1024)
  readonly uploadUrl = input('/api/upload')
  readonly fieldName = input('file')
  readonly className = input('')
  readonly disabled  = input(false)
  readonly label     = input('Drop files here or click to browse')
  readonly hint      = input<string>()
  readonly uploadComplete = output<{ url: string; file: File }>()
  readonly uploadError    = output<{ message: string; file: File }>()
  readonly filesChange    = output<UploadedFile[]>()

  protected readonly files = signal<UploadedFile[]>([])
  protected readonly isDragActive = signal(false)
  protected readonly rejection = signal<string | null>(null)
  private readonly picker = viewChild.required<ElementRef<HTMLInputElement>>('picker')

  protected readonly acceptAttr = computed(() => Object.entries(this.accept()).flatMap(([mime, exts]) => [mime, ...exts]).join(','))
  protected readonly maxMb = computed(() => Math.round(this.maxSize() / 1024 / 1024))
  protected readonly rootClass = computed(() => cx('space-y-3', this.className()))
  protected readonly dropClass = computed(() => cx(
    'relative border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all',
    this.isDragActive() ? 'border-neutral-900 dark:border-white bg-neutral-50 dark:bg-neutral-800' : 'border-neutral-200 dark:border-neutral-700 hover:border-neutral-400 dark:hover:border-neutral-500 bg-neutral-50/50 dark:bg-neutral-900/50',
    this.disabled() ? 'opacity-50 cursor-not-allowed pointer-events-none' : ''))
  protected readonly iconBoxClass = computed(() => cx('w-12 h-12 rounded-2xl flex items-center justify-center transition-colors', this.isDragActive() ? 'bg-neutral-900 dark:bg-white' : 'bg-neutral-100 dark:bg-neutral-800'))

  constructor() {
    inject(DestroyRef).onDestroy(() => { for (const f of this.files()) if (f.preview) URL.revokeObjectURL(f.preview) })
  }

  protected kb(size: number): string { return (size / 1024).toFixed(0) }

  private accepts(file: File): boolean {
    const entries = Object.entries(this.accept())
    if (entries.length === 0) return true
    const name = file.name.toLowerCase()
    return entries.some(([mime, exts]) => {
      const mimeOk = mime.endsWith('/*') ? file.type.startsWith(mime.slice(0, -1)) : file.type === mime
      const extOk = exts.some(e => name.endsWith(e.toLowerCase()))
      return mimeOk || extOk
    })
  }

  private async uploadFile(entry: UploadedFile): Promise<void> {
    let current = entry
    const update = (change: Partial<UploadedFile>): void => {
      const next = { ...current, ...change }
      this.files.update(list => list.map(f => f === current ? next : f))
      current = next
    }
    update({ status: 'uploading', progress: 0 })
    const form = new FormData()
    form.append(this.fieldName(), entry.file)
    try {
      const res = await arkzenFetch(this.uploadUrl(), { method: 'POST', body: form })
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({ message: 'Upload failed' }))
        throw new Error(errBody.message ?? `HTTP ${res.status}`)
      }
      const result = await res.json() as { url?: string; path?: string }
      const url = result.url ?? result.path ?? ''
      update({ status: 'done', progress: 100, url })
      this.uploadComplete.emit({ url, file: entry.file })
      this.filesChange.emit(this.files())
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Upload failed'
      update({ status: 'error', error: message })
      this.uploadError.emit({ message, file: entry.file })
    }
  }

  private addFiles(list: FileList | File[]): void {
    this.rejection.set(null)
    const incoming = Array.from(list)
    if (!this.multiple() && incoming.length > 1) {
      this.rejection.set('Too many files')
      return
    }
    const accepted: File[] = []
    for (const f of incoming) {
      if (!this.accepts(f)) { this.rejection.set(`File type must be ${this.acceptAttr()}`); continue }
      if (f.size > this.maxSize()) { this.rejection.set(`File is larger than ${this.maxSize()} bytes`); continue }
      accepted.push(f)
    }
    if (accepted.length === 0) return
    const newOnes: UploadedFile[] = accepted.map(file => ({
      file,
      preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined,
      status: 'pending' as const,
      progress: 0,
    }))
    this.files.set(this.multiple() ? [...this.files(), ...newOnes] : newOnes)
    this.filesChange.emit(this.files())
    if (this.uploadUrl()) newOnes.forEach(n => void this.uploadFile(n))
  }

  protected onDrop(e: DragEvent): void {
    e.preventDefault()
    this.isDragActive.set(false)
    if (this.disabled() || !e.dataTransfer) return
    this.addFiles(e.dataTransfer.files)
  }
  protected onPick(e: Event): void {
    const el = e.currentTarget as HTMLInputElement
    if (el.files) this.addFiles(el.files)
    el.value = ''
  }
  open(): void { if (!this.disabled()) this.picker().nativeElement.click() }
  protected removeFile(index: number): void {
    const f = this.files()[index]
    if (f?.preview) URL.revokeObjectURL(f.preview)
    this.files.set(this.files().filter((_, i) => i !== index))
    this.filesChange.emit(this.files())
  }
  protected onKey(e: KeyboardEvent): void {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.open() }
  }
  protected dragOn(e: DragEvent): void { e.preventDefault(); this.isDragActive.set(true) }
  protected dragOff(e: DragEvent): void { e.preventDefault(); this.isDragActive.set(false) }
}

<!--
  ARKZEN ENGINE — FileUpload (Svelte). Port of web-core FileUpload.
  Native drag-and-drop + file picker (no extra dependency), image preview,
  accept / maxSize / multiple checks with react-dropzone-style messages,
  automatic upload to uploadUrl through arkzenFetch (Bearer token).
    <FileUpload uploadUrl="/api/notes/upload" onUploadComplete={(url) => (cover = url)} />
  Callbacks: onUploadComplete(url, file), onUploadError(message, file), onFilesChange(files).
  bind:this gives open().
-->
<script module lang="ts">
  // Exported for pages: import type { UploadedFile } from '@/arkzen/core/components/FileUpload'
  export interface UploadedFile {
    file:     File
    preview?: string
    status:   'pending' | 'uploading' | 'done' | 'error'
    progress: number
    url?:     string
    error?:   string
  }
</script>

<script lang="ts">
  import { onDestroy } from 'svelte'
  import { fly } from 'svelte/transition'
  import { Upload, X, CheckCircle, AlertCircle, Image as ImageIcon, File as FileIcon } from '@lucide/svelte'
  import { arkzenFetch } from '../../stores/authStore.svelte'


  interface Props {
    accept?:           Record<string, string[]>
    multiple?:         boolean
    maxSize?:          number
    uploadUrl?:        string
    fieldName?:        string
    className?:        string
    disabled?:         boolean
    label?:            string
    hint?:             string
    onUploadComplete?: (url: string, file: File) => void
    onUploadError?:    (message: string, file: File) => void
    onFilesChange?:    (files: UploadedFile[]) => void
  }
  let {
    accept = { 'image/*': ['.jpg', '.jpeg', '.png', '.webp', '.gif'] },
    multiple = false, maxSize = 10 * 1024 * 1024, uploadUrl = '/api/upload', fieldName = 'file',
    className = '', disabled = false, label = 'Drop files here or click to browse', hint,
    onUploadComplete, onUploadError, onFilesChange,
  }: Props = $props()

  let files = $state<UploadedFile[]>([])
  let isDragActive = $state(false)
  let rejection = $state<string | null>(null)
  let input: HTMLInputElement | null = $state(null)

  const acceptAttr = $derived(Object.entries(accept).flatMap(([mime, exts]) => [mime, ...exts]).join(','))

  function accepts(file: File): boolean {
    const entries = Object.entries(accept)
    if (entries.length === 0) return true
    const name = file.name.toLowerCase()
    return entries.some(([mime, exts]) => {
      const mimeOk = mime.endsWith('/*') ? file.type.startsWith(mime.slice(0, -1)) : file.type === mime
      const extOk = exts.some(e => name.endsWith(e.toLowerCase()))
      return mimeOk || extOk
    })
  }

  async function uploadFile(index: number): Promise<void> {
    const entry = files[index]
    if (!entry) return
    entry.status = 'uploading'
    entry.progress = 0
    const form = new FormData()
    form.append(fieldName, entry.file)
    try {
      const res = await arkzenFetch(uploadUrl, { method: 'POST', body: form })
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({ message: 'Upload failed' }))
        throw new Error(errBody.message ?? `HTTP ${res.status}`)
      }
      const result = await res.json() as { url?: string; path?: string }
      const url = result.url ?? result.path ?? ''
      entry.status = 'done'
      entry.progress = 100
      entry.url = url
      onUploadComplete?.(url, entry.file)
      onFilesChange?.(files)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Upload failed'
      entry.status = 'error'
      entry.error = message
      onUploadError?.(message, entry.file)
    }
  }

  function addFiles(list: FileList | File[]): void {
    rejection = null
    const incoming = Array.from(list)
    if (!multiple && incoming.length > 1) {
      rejection = 'Too many files'
      return
    }
    const accepted: File[] = []
    for (const f of incoming) {
      if (!accepts(f)) { rejection = `File type must be ${acceptAttr}`; continue }
      if (f.size > maxSize) { rejection = `File is larger than ${maxSize} bytes`; continue }
      accepted.push(f)
    }
    if (accepted.length === 0) return
    const start = multiple ? files.length : 0
    const newOnes: UploadedFile[] = accepted.map(file => ({
      file,
      preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined,
      status: 'pending',
      progress: 0,
    }))
    files = multiple ? [...files, ...newOnes] : newOnes
    onFilesChange?.(files)
    if (uploadUrl) newOnes.forEach((_, i) => uploadFile(start + i))
  }

  function onDrop(e: DragEvent): void {
    e.preventDefault()
    isDragActive = false
    if (disabled || !e.dataTransfer) return
    addFiles(e.dataTransfer.files)
  }
  function onPick(e: Event): void {
    const el = e.currentTarget as HTMLInputElement
    if (el.files) addFiles(el.files)
    el.value = ''
  }
  export function open(): void { if (!disabled) input?.click() }
  function removeFile(index: number): void {
    const f = files[index]
    if (f?.preview) URL.revokeObjectURL(f.preview)
    files = files.filter((_, i) => i !== index)
    onFilesChange?.(files)
  }
  function onKey(e: KeyboardEvent): void {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open() }
  }
  const dragOn = (e: DragEvent) => { e.preventDefault(); isDragActive = true }

  onDestroy(() => { for (const f of files) if (f.preview) URL.revokeObjectURL(f.preview) })
</script>

<div class={['space-y-3', className]}>
  <div
    role="button" tabindex="0"
    class={['relative border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all',
      isDragActive ? 'border-neutral-900 dark:border-white bg-neutral-50 dark:bg-neutral-800' : 'border-neutral-200 dark:border-neutral-700 hover:border-neutral-400 dark:hover:border-neutral-500 bg-neutral-50/50 dark:bg-neutral-900/50',
      disabled ? 'opacity-50 cursor-not-allowed pointer-events-none' : '']}
    onclick={open} onkeydown={onKey}
    ondragenter={dragOn} ondragover={dragOn}
    ondragleave={(e) => { e.preventDefault(); isDragActive = false }} ondrop={onDrop}
  >
    <input bind:this={input} type="file" class="hidden" accept={acceptAttr} {multiple} {disabled} onchange={onPick} />
    <div class="flex flex-col items-center gap-3 transition-transform duration-200" style={`transform: scale(${isDragActive ? 1.05 : 1})`}>
      <div class={['w-12 h-12 rounded-2xl flex items-center justify-center transition-colors', isDragActive ? 'bg-neutral-900 dark:bg-white' : 'bg-neutral-100 dark:bg-neutral-800']}>
        <Upload size={20} class={isDragActive ? 'text-white dark:text-neutral-900' : 'text-neutral-400'} />
      </div>
      <div>
        <p class="text-sm font-medium text-neutral-700 dark:text-neutral-300">{label}</p>
        {#if hint}<p class="text-xs text-neutral-400 mt-1">{hint}</p>{/if}
        <p class="text-xs text-neutral-400 mt-1">Max size: {Math.round(maxSize / 1024 / 1024)}MB</p>
      </div>
    </div>
  </div>

  {#if rejection}<p class="text-xs text-red-500">{rejection}</p>{/if}

  {#each files as f, i (`${f.file.name}-${i}`)}
    <div in:fly={{ y: 8, duration: 200 }} out:fly={{ x: -20, duration: 150 }} class="flex items-center gap-3 p-3 rounded-xl border border-neutral-100 dark:border-neutral-800 bg-white dark:bg-neutral-900">
      <div class="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center">
        {#if f.preview}
          <img src={f.preview} alt="" class="w-full h-full object-cover" />
        {:else if f.file.type.startsWith('image/')}
          <ImageIcon size={18} class="text-neutral-400" />
        {:else}
          <FileIcon size={18} class="text-neutral-400" />
        {/if}
      </div>
      <div class="flex-1 min-w-0">
        <p class="text-sm font-medium text-neutral-700 dark:text-neutral-300 truncate">{f.file.name}</p>
        <p class="text-xs text-neutral-400">{(f.file.size / 1024).toFixed(0)} KB</p>
        {#if f.status === 'uploading'}
          <div class="mt-1.5 h-1 bg-neutral-100 dark:bg-neutral-800 rounded-full overflow-hidden">
            <div class="h-full bg-neutral-900 dark:bg-white rounded-full transition-all" style={`width: ${f.progress}%`}></div>
          </div>
        {/if}
        {#if f.status === 'error'}<p class="text-xs text-red-500 mt-0.5">{f.error}</p>{/if}
      </div>
      <div class="flex-shrink-0">
        {#if f.status === 'done'}
          <CheckCircle size={16} class="text-emerald-500" />
        {:else if f.status === 'error'}
          <AlertCircle size={16} class="text-red-500" />
        {:else if f.status === 'uploading'}
          <div class="w-4 h-4 border-2 border-neutral-300 border-t-neutral-700 rounded-full animate-spin"></div>
        {/if}
      </div>
      {#if f.status !== 'uploading'}
        <button type="button" aria-label="Remove file" class="flex-shrink-0 p-1 rounded-lg text-neutral-300 hover:text-neutral-600 dark:hover:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors" onclick={() => removeFile(i)}>
          <X size={14} />
        </button>
      {/if}
    </div>
  {/each}
</div>

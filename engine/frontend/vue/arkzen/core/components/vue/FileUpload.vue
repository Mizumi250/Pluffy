<!--
  ARKZEN ENGINE — FileUpload (Vue). Port of web-core FileUpload.
  Native drag-and-drop + file picker (no extra dependency), image preview,
  accept / maxSize / multiple checks with react-dropzone-style messages,
  automatic upload to uploadUrl through arkzenFetch (Bearer token).
    <FileUpload upload-url="/api/notes/upload" @upload-complete="(url) => cover = url" />
  Emits: upload-complete (url, file), upload-error (message, file), files-change (files).
-->
<script setup lang="ts">
import { ref, onBeforeUnmount } from 'vue'
import { motion, AnimatePresence } from 'motion-v'
import { Upload, X, CheckCircle, AlertCircle, Image as ImageIcon, File as FileIcon } from 'lucide-vue-next'
import { arkzenFetch } from '../../stores/authStore'

export interface UploadedFile {
  file:     File
  preview?: string
  status:   'pending' | 'uploading' | 'done' | 'error'
  progress: number
  url?:     string
  error?:   string
}

const props = withDefaults(defineProps<{
  accept?:    Record<string, string[]>
  multiple?:  boolean
  maxSize?:   number
  uploadUrl?: string
  fieldName?: string
  className?: string
  disabled?:  boolean
  label?:     string
  hint?:      string
}>(), {
  accept: () => ({ 'image/*': ['.jpg', '.jpeg', '.png', '.webp', '.gif'] }),
  multiple: false, maxSize: 10 * 1024 * 1024, uploadUrl: '/api/upload', fieldName: 'file',
  className: '', disabled: false, label: 'Drop files here or click to browse',
})
const emit = defineEmits<{
  (e: 'upload-complete', url: string, file: File): void
  (e: 'upload-error', message: string, file: File): void
  (e: 'files-change', files: UploadedFile[]): void
}>()

const files = ref<UploadedFile[]>([])
const isDragActive = ref(false)
const rejection = ref<string | null>(null)
const input = ref<HTMLInputElement | null>(null)

const acceptAttr = Object.entries(props.accept).flatMap(([mime, exts]) => [mime, ...exts]).join(',')

function accepts(file: File): boolean {
  const entries = Object.entries(props.accept)
  if (entries.length === 0) return true
  const name = file.name.toLowerCase()
  return entries.some(([mime, exts]) => {
    const mimeOk = mime.endsWith('/*') ? file.type.startsWith(mime.slice(0, -1)) : file.type === mime
    const extOk = exts.some(e => name.endsWith(e.toLowerCase()))
    return mimeOk || extOk
  })
}

async function uploadFile(index: number): Promise<void> {
  const entry = files.value[index]
  if (!entry) return
  entry.status = 'uploading'
  entry.progress = 0
  const form = new FormData()
  form.append(props.fieldName, entry.file)
  try {
    const res = await arkzenFetch(props.uploadUrl, { method: 'POST', body: form })
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({ message: 'Upload failed' }))
      throw new Error(errBody.message ?? `HTTP ${res.status}`)
    }
    const result = await res.json() as { url?: string; path?: string }
    const url = result.url ?? result.path ?? ''
    entry.status = 'done'
    entry.progress = 100
    entry.url = url
    emit('upload-complete', url, entry.file)
    emit('files-change', files.value)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Upload failed'
    entry.status = 'error'
    entry.error = message
    emit('upload-error', message, entry.file)
  }
}

function addFiles(list: FileList | File[]): void {
  rejection.value = null
  let incoming = Array.from(list)
  if (!props.multiple && incoming.length > 1) {
    rejection.value = 'Too many files'
    return
  }
  const accepted: File[] = []
  for (const f of incoming) {
    if (!accepts(f)) { rejection.value = `File type must be ${acceptAttr}`; continue }
    if (f.size > props.maxSize) { rejection.value = `File is larger than ${props.maxSize} bytes`; continue }
    accepted.push(f)
  }
  if (accepted.length === 0) return
  const start = props.multiple ? files.value.length : 0
  const newOnes: UploadedFile[] = accepted.map(file => ({
    file,
    preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined,
    status: 'pending',
    progress: 0,
  }))
  files.value = props.multiple ? [...files.value, ...newOnes] : newOnes
  emit('files-change', files.value)
  if (props.uploadUrl) newOnes.forEach((_, i) => uploadFile(start + i))
}

function onDrop(e: DragEvent): void {
  isDragActive.value = false
  if (props.disabled || !e.dataTransfer) return
  addFiles(e.dataTransfer.files)
}
function onPick(e: Event): void {
  const el = e.target as HTMLInputElement
  if (el.files) addFiles(el.files)
  el.value = ''
}
function open(): void { if (!props.disabled) input.value?.click() }
function removeFile(index: number): void {
  const f = files.value[index]
  if (f?.preview) URL.revokeObjectURL(f.preview)
  files.value = files.value.filter((_, i) => i !== index)
  emit('files-change', files.value)
}

onBeforeUnmount(() => { for (const f of files.value) if (f.preview) URL.revokeObjectURL(f.preview) })
defineExpose({ open, files })
</script>

<template>
  <div :class="['space-y-3', className]">
    <div
      role="button" tabindex="0"
      :class="['relative border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all',
        isDragActive ? 'border-neutral-900 dark:border-white bg-neutral-50 dark:bg-neutral-800' : 'border-neutral-200 dark:border-neutral-700 hover:border-neutral-400 dark:hover:border-neutral-500 bg-neutral-50/50 dark:bg-neutral-900/50',
        disabled ? 'opacity-50 cursor-not-allowed pointer-events-none' : '']"
      @click="open" @keydown.enter.prevent="open" @keydown.space.prevent="open"
      @dragenter.prevent="isDragActive = true" @dragover.prevent="isDragActive = true"
      @dragleave.prevent="isDragActive = false" @drop.prevent="onDrop"
    >
      <input ref="input" type="file" class="hidden" :accept="acceptAttr" :multiple="multiple" :disabled="disabled" @change="onPick" />
      <motion.div :animate="{ scale: isDragActive ? 1.05 : 1 }" :transition="{ type: 'spring', stiffness: 400, damping: 25 }" class="flex flex-col items-center gap-3">
        <div :class="['w-12 h-12 rounded-2xl flex items-center justify-center transition-colors', isDragActive ? 'bg-neutral-900 dark:bg-white' : 'bg-neutral-100 dark:bg-neutral-800']">
          <Upload :size="20" :class="isDragActive ? 'text-white dark:text-neutral-900' : 'text-neutral-400'" />
        </div>
        <div>
          <p class="text-sm font-medium text-neutral-700 dark:text-neutral-300">{{ label }}</p>
          <p v-if="hint" class="text-xs text-neutral-400 mt-1">{{ hint }}</p>
          <p class="text-xs text-neutral-400 mt-1">Max size: {{ Math.round(maxSize / 1024 / 1024) }}MB</p>
        </div>
      </motion.div>
    </div>

    <p v-if="rejection" class="text-xs text-red-500">{{ rejection }}</p>

    <AnimatePresence>
      <motion.div
        v-for="(f, i) in files" :key="`${f.file.name}-${i}`"
        :initial="{ opacity: 0, y: 8 }" :animate="{ opacity: 1, y: 0 }" :exit="{ opacity: 0, x: -20 }"
        class="flex items-center gap-3 p-3 rounded-xl border border-neutral-100 dark:border-neutral-800 bg-white dark:bg-neutral-900"
      >
        <div class="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center">
          <img v-if="f.preview" :src="f.preview" alt="" class="w-full h-full object-cover" />
          <ImageIcon v-else-if="f.file.type.startsWith('image/')" :size="18" class="text-neutral-400" />
          <FileIcon v-else :size="18" class="text-neutral-400" />
        </div>
        <div class="flex-1 min-w-0">
          <p class="text-sm font-medium text-neutral-700 dark:text-neutral-300 truncate">{{ f.file.name }}</p>
          <p class="text-xs text-neutral-400">{{ (f.file.size / 1024).toFixed(0) }} KB</p>
          <div v-if="f.status === 'uploading'" class="mt-1.5 h-1 bg-neutral-100 dark:bg-neutral-800 rounded-full overflow-hidden">
            <motion.div class="h-full bg-neutral-900 dark:bg-white rounded-full" :initial="{ width: 0 }" :animate="{ width: `${f.progress}%` }" />
          </div>
          <p v-if="f.status === 'error'" class="text-xs text-red-500 mt-0.5">{{ f.error }}</p>
        </div>
        <div class="flex-shrink-0">
          <CheckCircle v-if="f.status === 'done'" :size="16" class="text-emerald-500" />
          <AlertCircle v-else-if="f.status === 'error'" :size="16" class="text-red-500" />
          <div v-else-if="f.status === 'uploading'" class="w-4 h-4 border-2 border-neutral-300 border-t-neutral-700 rounded-full animate-spin" />
        </div>
        <button v-if="f.status !== 'uploading'" type="button" class="flex-shrink-0 p-1 rounded-lg text-neutral-300 hover:text-neutral-600 dark:hover:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors" @click="removeFile(i)">
          <X :size="14" />
        </button>
      </motion.div>
    </AnimatePresence>
  </div>
</template>

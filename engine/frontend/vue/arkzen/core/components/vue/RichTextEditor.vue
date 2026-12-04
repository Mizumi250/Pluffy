<!--
  ARKZEN ENGINE — RichTextEditor (Vue). Port of web-core RichTextEditor (TipTap).
    <RichTextEditor v-model="html" placeholder="Write something..." />
  Also accepts :value + @change (same names as the React props).
-->
<script setup lang="ts">
import { watch, onBeforeUnmount } from 'vue'
import { useEditor, EditorContent } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import { Bold, Italic, Strikethrough, Code, Heading2, List, ListOrdered, Quote, Minus, Undo, Redo } from 'lucide-vue-next'

const props = withDefaults(defineProps<{
  modelValue?:  string
  value?:       string
  placeholder?: string
  minHeight?:   string
  disabled?:    boolean
  className?:   string
  hideToolbar?: boolean
}>(), { placeholder: 'Write something...', minHeight: '180px', disabled: false, className: '', hideToolbar: false })
const emit = defineEmits<{ (e: 'update:modelValue', html: string): void; (e: 'change', html: string): void }>()

const editor = useEditor({
  extensions: [StarterKit, Placeholder.configure({ placeholder: props.placeholder })],
  content: props.modelValue ?? props.value ?? '',
  editable: !props.disabled,
  onUpdate: ({ editor }) => {
    const html = editor.getHTML()
    emit('update:modelValue', html)
    emit('change', html)
  },
})

watch(() => props.modelValue ?? props.value, (html) => {
  const e = editor.value
  if (!e || html === undefined || html === e.getHTML()) return
  e.commands.setContent(html, { emitUpdate: false })
})
watch(() => props.disabled, (d) => editor.value?.setEditable(!d))
onBeforeUnmount(() => editor.value?.destroy())

const btn = (active?: boolean, disabled?: boolean) => [
  'p-1.5 rounded-lg transition-colors text-sm',
  active ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900' : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800',
  disabled ? 'opacity-40 cursor-not-allowed' : '',
]
</script>

<template>
  <div v-if="editor" :class="['border border-neutral-200 dark:border-neutral-700 rounded-xl overflow-hidden bg-white dark:bg-neutral-900', className]">
    <div v-if="!hideToolbar" class="flex items-center gap-0.5 flex-wrap px-3 py-2 border-b border-neutral-100 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/50">
      <button type="button" title="Bold" :class="btn(editor.isActive('bold'))" @click="editor.chain().focus().toggleBold().run()"><Bold :size="14" /></button>
      <button type="button" title="Italic" :class="btn(editor.isActive('italic'))" @click="editor.chain().focus().toggleItalic().run()"><Italic :size="14" /></button>
      <button type="button" title="Strikethrough" :class="btn(editor.isActive('strike'))" @click="editor.chain().focus().toggleStrike().run()"><Strikethrough :size="14" /></button>
      <button type="button" title="Inline code" :class="btn(editor.isActive('code'))" @click="editor.chain().focus().toggleCode().run()"><Code :size="14" /></button>
      <div class="w-px h-4 bg-neutral-200 dark:bg-neutral-700 mx-1" />
      <button type="button" title="Heading" :class="btn(editor.isActive('heading', { level: 2 }))" @click="editor.chain().focus().toggleHeading({ level: 2 }).run()"><Heading2 :size="14" /></button>
      <button type="button" title="Bullet list" :class="btn(editor.isActive('bulletList'))" @click="editor.chain().focus().toggleBulletList().run()"><List :size="14" /></button>
      <button type="button" title="Numbered list" :class="btn(editor.isActive('orderedList'))" @click="editor.chain().focus().toggleOrderedList().run()"><ListOrdered :size="14" /></button>
      <button type="button" title="Blockquote" :class="btn(editor.isActive('blockquote'))" @click="editor.chain().focus().toggleBlockquote().run()"><Quote :size="14" /></button>
      <button type="button" title="Divider" :class="btn()" @click="editor.chain().focus().setHorizontalRule().run()"><Minus :size="14" /></button>
      <div class="w-px h-4 bg-neutral-200 dark:bg-neutral-700 mx-1" />
      <button type="button" title="Undo" :disabled="!editor.can().undo()" :class="btn(false, !editor.can().undo())" @click="editor.chain().focus().undo().run()"><Undo :size="14" /></button>
      <button type="button" title="Redo" :disabled="!editor.can().redo()" :class="btn(false, !editor.can().redo())" @click="editor.chain().focus().redo().run()"><Redo :size="14" /></button>
    </div>
    <EditorContent
      :editor="editor"
      :style="{ minHeight }"
      :class="['prose prose-sm dark:prose-invert max-w-none px-4 py-3 focus:outline-none',
        '[&_.ProseMirror]:outline-none [&_.ProseMirror]:min-h-[inherit]',
        '[&_.ProseMirror_p.is-editor-empty:first-child::before]:content-[attr(data-placeholder)]',
        '[&_.ProseMirror_p.is-editor-empty:first-child::before]:text-neutral-400',
        '[&_.ProseMirror_p.is-editor-empty:first-child::before]:float-left',
        '[&_.ProseMirror_p.is-editor-empty:first-child::before]:pointer-events-none',
        disabled ? 'opacity-60 cursor-not-allowed' : '']"
    />
  </div>
</template>

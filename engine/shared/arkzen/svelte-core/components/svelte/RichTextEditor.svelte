<!--
  ARKZEN ENGINE — RichTextEditor (Svelte). Port of web-core RichTextEditor (TipTap).
  TipTap has no official Svelte binding, so this mounts @tiptap/core's Editor directly.
    <RichTextEditor bind:value={html} placeholder="Write something..." />
  Also accepts value + onChange (same names as the React props).
-->
<script lang="ts">
  import { onMount, onDestroy } from 'svelte'
  import { Editor } from '@tiptap/core'
  import StarterKit from '@tiptap/starter-kit'
  import Placeholder from '@tiptap/extension-placeholder'
  import { Bold, Italic, Strikethrough, Code, Heading2, List, ListOrdered, Quote, Minus, Undo, Redo } from '@lucide/svelte'

  interface Props {
    value?:       string
    placeholder?: string
    minHeight?:   string
    disabled?:    boolean
    className?:   string
    hideToolbar?: boolean
    onChange?:    (html: string) => void
  }
  let {
    value = $bindable(''), placeholder = 'Write something...', minHeight = '180px',
    disabled = false, className = '', hideToolbar = false, onChange,
  }: Props = $props()

  let element: HTMLDivElement | null = $state(null)
  let editor: Editor | null = $state.raw(null)
  let tick = $state(0)   // bumped on every transaction so toolbar state re-renders

  onMount(() => {
    editor = new Editor({
      element: element!,
      extensions: [StarterKit, Placeholder.configure({ placeholder })],
      content: value ?? '',
      editable: !disabled,
      onTransaction: () => { tick++ },
      onUpdate: ({ editor: e }) => {
        const html = e.getHTML()
        value = html
        onChange?.(html)
      },
    })
  })

  $effect(() => {
    const html = value
    const e = editor
    if (!e || html === undefined || html === e.getHTML()) return
    e.commands.setContent(html, { emitUpdate: false })
  })
  $effect(() => { editor?.setEditable(!disabled) })
  onDestroy(() => editor?.destroy())

  const btn = (active?: boolean, off?: boolean) => [
    'p-1.5 rounded-lg transition-colors text-sm',
    active ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900' : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800',
    off ? 'opacity-40 cursor-not-allowed' : '',
  ]
  const is = (name: string, attrs?: Record<string, unknown>) => { void tick; return editor?.isActive(name, attrs) ?? false }
  const canUndo = $derived.by(() => { void tick; return editor?.can().undo() ?? false })
  const canRedo = $derived.by(() => { void tick; return editor?.can().redo() ?? false })
  const run = (fn: (e: Editor) => void) => () => { if (editor) fn(editor) }
</script>

<div class={['border border-neutral-200 dark:border-neutral-700 rounded-xl overflow-hidden bg-white dark:bg-neutral-900', className]}>
  {#if !hideToolbar && editor}
    <div class="flex items-center gap-0.5 flex-wrap px-3 py-2 border-b border-neutral-100 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/50">
      <button type="button" title="Bold" class={btn(is('bold'))} onclick={run(e => e.chain().focus().toggleBold().run())}><Bold size={14} /></button>
      <button type="button" title="Italic" class={btn(is('italic'))} onclick={run(e => e.chain().focus().toggleItalic().run())}><Italic size={14} /></button>
      <button type="button" title="Strikethrough" class={btn(is('strike'))} onclick={run(e => e.chain().focus().toggleStrike().run())}><Strikethrough size={14} /></button>
      <button type="button" title="Inline code" class={btn(is('code'))} onclick={run(e => e.chain().focus().toggleCode().run())}><Code size={14} /></button>
      <div class="w-px h-4 bg-neutral-200 dark:bg-neutral-700 mx-1"></div>
      <button type="button" title="Heading" class={btn(is('heading', { level: 2 }))} onclick={run(e => e.chain().focus().toggleHeading({ level: 2 }).run())}><Heading2 size={14} /></button>
      <button type="button" title="Bullet list" class={btn(is('bulletList'))} onclick={run(e => e.chain().focus().toggleBulletList().run())}><List size={14} /></button>
      <button type="button" title="Numbered list" class={btn(is('orderedList'))} onclick={run(e => e.chain().focus().toggleOrderedList().run())}><ListOrdered size={14} /></button>
      <button type="button" title="Blockquote" class={btn(is('blockquote'))} onclick={run(e => e.chain().focus().toggleBlockquote().run())}><Quote size={14} /></button>
      <button type="button" title="Divider" class={btn()} onclick={run(e => e.chain().focus().setHorizontalRule().run())}><Minus size={14} /></button>
      <div class="w-px h-4 bg-neutral-200 dark:bg-neutral-700 mx-1"></div>
      <button type="button" title="Undo" disabled={!canUndo} class={btn(false, !canUndo)} onclick={run(e => e.chain().focus().undo().run())}><Undo size={14} /></button>
      <button type="button" title="Redo" disabled={!canRedo} class={btn(false, !canRedo)} onclick={run(e => e.chain().focus().redo().run())}><Redo size={14} /></button>
    </div>
  {/if}
  <div
    bind:this={element}
    style={`min-height: ${minHeight}`}
    class={['prose prose-sm dark:prose-invert max-w-none px-4 py-3 focus:outline-none',
      '[&_.ProseMirror]:outline-none [&_.ProseMirror]:min-h-[inherit]',
      '[&_.ProseMirror_p.is-editor-empty:first-child::before]:content-[attr(data-placeholder)]',
      '[&_.ProseMirror_p.is-editor-empty:first-child::before]:text-neutral-400',
      '[&_.ProseMirror_p.is-editor-empty:first-child::before]:float-left',
      '[&_.ProseMirror_p.is-editor-empty:first-child::before]:pointer-events-none',
      disabled ? 'opacity-60 cursor-not-allowed' : '']}
  ></div>
</div>

// ============================================================
// ARKZEN ENGINE — RichTextEditor (Angular). Port of web-core RichTextEditor (TipTap).
// Mounts @tiptap/core's Editor directly.
//   <ark-rich-text-editor [(value)]="html" placeholder="Write something..." />
// Output `changed` emits the HTML on every edit (React onChange).
// ============================================================

import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, input, model, output, signal, untracked, viewChild } from '@angular/core'
import { Editor } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import { LucideBold, LucideCode, LucideHeading2, LucideItalic, LucideList, LucideListOrdered, LucideMinus, LucideQuote, LucideRedo, LucideStrikethrough, LucideUndo } from '@lucide/angular'
import { cx } from '../lib/cx'

@Component({
  selector: 'ark-rich-text-editor',
  imports: [LucideBold, LucideCode, LucideHeading2, LucideItalic, LucideList, LucideListOrdered, LucideMinus, LucideQuote, LucideRedo, LucideStrikethrough, LucideUndo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div [class]="rootClass()">
      @if (!hideToolbar() && editorReady()) {
        <div class="flex items-center gap-0.5 flex-wrap px-3 py-2 border-b border-neutral-100 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/50">
          <button type="button" title="Bold" [class]="btn(is('bold'))" (click)="run(e => e.chain().focus().toggleBold().run())"><svg lucideBold [size]="14"></svg></button>
          <button type="button" title="Italic" [class]="btn(is('italic'))" (click)="run(e => e.chain().focus().toggleItalic().run())"><svg lucideItalic [size]="14"></svg></button>
          <button type="button" title="Strikethrough" [class]="btn(is('strike'))" (click)="run(e => e.chain().focus().toggleStrike().run())"><svg lucideStrikethrough [size]="14"></svg></button>
          <button type="button" title="Inline code" [class]="btn(is('code'))" (click)="run(e => e.chain().focus().toggleCode().run())"><svg lucideCode [size]="14"></svg></button>
          <div class="w-px h-4 bg-neutral-200 dark:bg-neutral-700 mx-1"></div>
          <button type="button" title="Heading" [class]="btn(is('heading', { level: 2 }))" (click)="run(e => e.chain().focus().toggleHeading({ level: 2 }).run())"><svg lucideHeading2 [size]="14"></svg></button>
          <button type="button" title="Bullet list" [class]="btn(is('bulletList'))" (click)="run(e => e.chain().focus().toggleBulletList().run())"><svg lucideList [size]="14"></svg></button>
          <button type="button" title="Numbered list" [class]="btn(is('orderedList'))" (click)="run(e => e.chain().focus().toggleOrderedList().run())"><svg lucideListOrdered [size]="14"></svg></button>
          <button type="button" title="Blockquote" [class]="btn(is('blockquote'))" (click)="run(e => e.chain().focus().toggleBlockquote().run())"><svg lucideQuote [size]="14"></svg></button>
          <button type="button" title="Divider" [class]="btn(false)" (click)="run(e => e.chain().focus().setHorizontalRule().run())"><svg lucideMinus [size]="14"></svg></button>
          <div class="w-px h-4 bg-neutral-200 dark:bg-neutral-700 mx-1"></div>
          <button type="button" title="Undo" [disabled]="!canUndo()" [class]="btn(false, !canUndo())" (click)="run(e => e.chain().focus().undo().run())"><svg lucideUndo [size]="14"></svg></button>
          <button type="button" title="Redo" [disabled]="!canRedo()" [class]="btn(false, !canRedo())" (click)="run(e => e.chain().focus().redo().run())"><svg lucideRedo [size]="14"></svg></button>
        </div>
      }
      <div #element [style.min-height]="minHeight()" [class]="bodyClass()"></div>
    </div>
  `,
})
export class RichTextEditor {
  readonly value       = model('')
  readonly placeholder = input('Write something...')
  readonly minHeight   = input('180px')
  readonly disabled    = input(false)
  readonly className   = input('')
  readonly hideToolbar = input(false)
  readonly changed     = output<string>()

  private readonly element = viewChild.required<ElementRef<HTMLDivElement>>('element')
  private editor: Editor | null = null
  protected readonly editorReady = signal(false)
  private readonly tick = signal(0)   // bumped on every transaction so toolbar state re-renders

  protected readonly rootClass = computed(() => cx('border border-neutral-200 dark:border-neutral-700 rounded-xl overflow-hidden bg-white dark:bg-neutral-900', this.className()))
  protected readonly bodyClass = computed(() => cx(
    'prose prose-sm dark:prose-invert max-w-none px-4 py-3 focus:outline-none',
    '[&_.ProseMirror]:outline-none [&_.ProseMirror]:min-h-[inherit]',
    '[&_.ProseMirror_p.is-editor-empty:first-child::before]:content-[attr(data-placeholder)]',
    '[&_.ProseMirror_p.is-editor-empty:first-child::before]:text-neutral-400',
    '[&_.ProseMirror_p.is-editor-empty:first-child::before]:float-left',
    '[&_.ProseMirror_p.is-editor-empty:first-child::before]:pointer-events-none',
    this.disabled() ? 'opacity-60 cursor-not-allowed' : ''))
  protected readonly canUndo = computed(() => { this.tick(); return this.editor?.can().undo() ?? false })
  protected readonly canRedo = computed(() => { this.tick(); return this.editor?.can().redo() ?? false })

  protected btn(active: boolean, off = false): string {
    return cx(
      'p-1.5 rounded-lg transition-colors text-sm',
      active ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900' : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800',
      off ? 'opacity-40 cursor-not-allowed' : '')
  }
  protected is(name: string, attrs?: Record<string, unknown>): boolean { this.tick(); return this.editor?.isActive(name, attrs) ?? false }
  protected run(fn: (e: Editor) => void): void { if (this.editor) fn(this.editor) }

  constructor() {
    inject(DestroyRef).onDestroy(() => { this.editor?.destroy(); this.editor = null })
    afterNextRender(() => {
      this.editor = new Editor({
        element: this.element().nativeElement,
        extensions: [StarterKit, Placeholder.configure({ placeholder: this.placeholder() })],
        content: this.value() ?? '',
        editable: !this.disabled(),
        onTransaction: () => this.tick.update(n => n + 1),
        onUpdate: ({ editor: e }) => {
          const html = e.getHTML()
          this.value.set(html)
          this.changed.emit(html)
        },
      })
      this.editorReady.set(true)
    })
    effect(() => {
      const html = this.value()
      untracked(() => {
        const e = this.editor
        if (!e || html === undefined || html === e.getHTML()) return
        e.commands.setContent(html, { emitUpdate: false })
      })
    })
    effect(() => {
      const off = this.disabled()
      untracked(() => this.editor?.setEditable(!off))
    })
  }
}

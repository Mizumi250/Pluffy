// ============================================================
// ARKZEN ENGINE — SortableList (Angular). Port of web-core SortableList.
// Pointer-events drag-and-drop (mouse + touch), no DnD library.
//   <ark-sortable-list [(items)]="tasks" [keyExtractor]="byId">
//     <ng-template arkSlot="item" let-item let-isDragging="isDragging"> … </ng-template>
//   </ark-sortable-list>
// Slot `item` context: $implicit/item, index, isDragging, isOver.
// Output `reorder(newItems)`; [(items)] updates the bound array.
// ============================================================

import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, computed, contentChildren, inject, input, model, output, signal } from '@angular/core'
import { NgTemplateOutlet } from '@angular/common'
import { LucideGripVertical } from '@lucide/angular'
import { ArkSlot, findSlot } from '../lib/slot'
import { cx } from '../lib/cx'

@Component({
  selector: 'ark-sortable-list',
  imports: [NgTemplateOutlet, LucideGripVertical],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div [class]="rootClass()">
      @for (it of items(); track keyExtractor()(it); let idx = $index) {
        <div [attr.data-sortable-index]="idx" [attr.data-sortable-key]="keyExtractor()(it)" [class]="itemClass(idx)" [attr.style]="itemStyle(idx)">
          <div class="flex items-start gap-2">
            @if (handle() && !disabled()) {
              <div class="flex-shrink-0 mt-1 cursor-grab active:cursor-grabbing text-neutral-300 hover:text-neutral-500 dark:hover:text-neutral-400 transition-colors touch-none"
                role="button" tabindex="-1" aria-label="Drag to reorder"
                (pointerdown)="onPointerDown($event, idx)" (pointermove)="onPointerMove($event)" (pointerup)="onPointerUp()" (pointercancel)="onPointerUp()">
                <svg lucideGripVertical [size]="16"></svg>
              </div>
              <div class="flex-1 min-w-0">
                @if (slot('item'); as t) {
                  <ng-container *ngTemplateOutlet="t; context: { $implicit: it, item: it, index: idx, isDragging: draggingIdx() === idx, isOver: overIdx() === idx }" />
                }
              </div>
            } @else {
              <div class="flex-1 min-w-0" role="listitem"
                (pointerdown)="!disabled() && onPointerDown($event, idx)" (pointermove)="onPointerMove($event)" (pointerup)="onPointerUp()" (pointercancel)="onPointerUp()">
                @if (slot('item'); as t) {
                  <ng-container *ngTemplateOutlet="t; context: { $implicit: it, item: it, index: idx, isDragging: draggingIdx() === idx, isOver: overIdx() === idx }" />
                }
              </div>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class SortableList<T> {
  readonly items         = model.required<T[]>()
  readonly keyExtractor  = input.required<(item: T) => string | number>()
  readonly handle        = input(true)
  readonly direction     = input<'vertical' | 'horizontal'>('vertical')
  readonly className     = input('')
  readonly itemClassName = input('')
  readonly disabled      = input(false)
  readonly reorder       = output<T[]>()

  protected readonly slots = contentChildren(ArkSlot)
  protected readonly slot = (name: string) => findSlot(this.slots(), name)
  protected readonly draggingIdx = signal<number | null>(null)
  protected readonly overIdx = signal<number | null>(null)
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef)
  private readonly injector = inject(Injector)

  protected readonly rootClass = computed(() => cx(this.direction() === 'horizontal' ? 'flex flex-row flex-wrap gap-3' : 'flex flex-col gap-2', this.className()))
  protected itemClass(idx: number): string {
    const d = this.draggingIdx(), o = this.overIdx()
    return cx('relative select-none transition-all duration-150', o === idx && d !== null && d !== idx ? 'ring-2 ring-neutral-900 dark:ring-white ring-offset-2 rounded-xl' : '', this.itemClassName())
  }
  protected itemStyle(idx: number): string | null {
    return this.draggingIdx() === idx ? 'opacity: 0.5; transform: scale(1.02); box-shadow: 0 8px 30px rgba(0,0,0,0.12); z-index: 50;' : null
  }

  protected onPointerDown(e: PointerEvent, idx: number): void {
    if (this.disabled()) return
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    this.draggingIdx.set(idx)
    this.overIdx.set(idx)
  }

  // With pointer capture the other items get no pointerenter, so find the
  // item under the pointer from its coordinates.
  protected onPointerMove(e: PointerEvent): void {
    if (this.draggingIdx() === null) return
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-sortable-index]') as HTMLElement | null
    if (el) this.overIdx.set(Number(el.dataset['sortableIndex']))
  }

  protected onPointerUp(): void {
    const from = this.draggingIdx(), to = this.overIdx()
    this.draggingIdx.set(null)
    this.overIdx.set(null)
    if (from === null || to === null || from === to) return
    const before = this.rects()
    const next = [...this.items()]
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved)
    this.items.set(next)
    this.reorder.emit(next)
    afterNextRender(() => this.flip(before), { injector: this.injector })
  }

  private rects(): Map<string, DOMRect> {
    const out = new Map<string, DOMRect>()
    this.host.nativeElement.querySelectorAll<HTMLElement>('[data-sortable-key]').forEach(el => out.set(el.dataset['sortableKey']!, el.getBoundingClientRect()))
    return out
  }

  // FLIP: animate each item from its old position to its new one
  private flip(before: Map<string, DOMRect>): void {
    this.host.nativeElement.querySelectorAll<HTMLElement>('[data-sortable-key]').forEach(el => {
      const old = before.get(el.dataset['sortableKey']!)
      if (!old) return
      const now = el.getBoundingClientRect()
      const dx = old.left - now.left, dy = old.top - now.top
      if (!dx && !dy) return
      el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }], { duration: 200, easing: 'ease-out' })
    })
  }
}

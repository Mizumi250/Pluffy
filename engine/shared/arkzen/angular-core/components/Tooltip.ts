// ARKZEN ENGINE — Tooltip (Angular). Projected content = trigger.
// <ark-tooltip content="Hint" side="top"><button>…</button></ark-tooltip>
// Slot (arkSlot="tooltip", context content) replaces the bubble.
import { ChangeDetectionStrategy, Component, computed, contentChildren, input, signal } from '@angular/core'
import { NgTemplateOutlet } from '@angular/common'
import { ArkSlot, findSlot } from '../lib/slot'

const POS = {
  top: 'bottom-full left-1/2 -translate-x-1/2 mb-2', bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
  left: 'right-full top-1/2 -translate-y-1/2 mr-2', right: 'left-full top-1/2 -translate-y-1/2 ml-2',
}

@Component({
  selector: 'ark-tooltip',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative inline-flex" (mouseenter)="visible.set(true)" (mouseleave)="visible.set(false)">
      <ng-content />
      @if (visible()) {
        <div [class]="posClass()">
          @if (slot('tooltip'); as t) {
            <ng-container *ngTemplateOutlet="t; context: { content: content() }" />
          } @else {
            <span class="px-2.5 py-1.5 text-xs font-medium bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 rounded-lg whitespace-nowrap">{{ content() }}</span>
          }
        </div>
      }
    </div>
  `,
})
export class Tooltip {
  readonly content = input.required<string>()
  readonly side    = input<'top' | 'bottom' | 'left' | 'right'>('top')
  protected readonly visible = signal(false)
  protected readonly slots = contentChildren(ArkSlot)
  protected readonly slot = (name: string) => findSlot(this.slots(), name)
  protected readonly posClass = computed(() => 'absolute z-50 pointer-events-none ' + POS[this.side()])
}

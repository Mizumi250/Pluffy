// ARKZEN ENGINE — Badge (Angular). Slot (arkSlot="content", context label) = renderContent.
import { ChangeDetectionStrategy, Component, computed, contentChildren, input } from '@angular/core'
import { NgTemplateOutlet } from '@angular/common'
import { ArkSlot, findSlot } from '../lib/slot'
import { cx } from '../lib/cx'

const VARIANTS = {
  default: 'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300',
  success: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  error:   'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300',
  warning: 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  info:    'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  neutral: 'bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400',
}
const DOTS = {
  default: 'bg-neutral-400', success: 'bg-emerald-500', error: 'bg-red-500',
  warning: 'bg-amber-500', info: 'bg-blue-500', neutral: 'bg-neutral-400',
}

@Component({
  selector: 'ark-badge',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span [class]="cls()">
      @if (dot()) { <span [class]="dotCls()"></span> }
      @if (slot('content'); as c) { <ng-container *ngTemplateOutlet="c; context: { label: label() }" /> } @else { {{ label() }} }
    </span>
  `,
})
export class Badge {
  readonly label   = input.required<string>()
  readonly variant = input<'default' | 'success' | 'error' | 'warning' | 'info' | 'neutral'>('default')
  readonly size    = input<'sm' | 'md'>('sm')
  readonly dot     = input(false)
  protected readonly slots = contentChildren(ArkSlot)
  protected readonly slot = (name: string) => findSlot(this.slots(), name)
  protected readonly cls = computed(() => cx('inline-flex items-center gap-1.5 font-medium rounded-full', this.size() === 'sm' ? 'text-xs px-2 py-0.5' : 'text-sm px-3 py-1', VARIANTS[this.variant()]))
  protected readonly dotCls = computed(() => cx('w-1.5 h-1.5 rounded-full', DOTS[this.variant()]))
}

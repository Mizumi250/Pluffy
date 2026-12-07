// ARKZEN ENGINE — Avatar (Angular). Slot (arkSlot="fallback", context initials) = renderFallback.
import { ChangeDetectionStrategy, Component, computed, contentChildren, input } from '@angular/core'
import { NgTemplateOutlet } from '@angular/common'
import { ArkSlot, findSlot } from '../lib/slot'
import { cx } from '../lib/cx'

const SIZES = { sm: 'w-7 h-7 text-xs', md: 'w-9 h-9 text-sm', lg: 'w-12 h-12 text-base', xl: 'w-16 h-16 text-lg' }
const COLORS = ['bg-violet-100 text-violet-700', 'bg-blue-100 text-blue-700', 'bg-emerald-100 text-emerald-700', 'bg-amber-100 text-amber-700', 'bg-rose-100 text-rose-700']

@Component({
  selector: 'ark-avatar',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (src()) {
      <img [src]="src()" [alt]="name() ?? ''" [class]="imgClass()" />
    } @else if (slot('fallback'); as f) {
      <ng-container *ngTemplateOutlet="f; context: { initials: initials() }" />
    } @else {
      <div [class]="boxClass()">{{ initials() }}</div>
    }
  `,
})
export class Avatar {
  readonly name = input<string>()
  readonly src  = input<string>()
  readonly size = input<'sm' | 'md' | 'lg' | 'xl'>('md')
  protected readonly slots = contentChildren(ArkSlot)
  protected readonly slot = (name: string) => findSlot(this.slots(), name)
  protected readonly initials = computed(() => {
    const n = this.name()
    return n ? n.split(' ').map(p => p[0]).slice(0, 2).join('').toUpperCase() : '?'
  })
  protected readonly imgClass = computed(() => cx(SIZES[this.size()], 'rounded-full object-cover ring-2 ring-white dark:ring-neutral-900'))
  protected readonly boxClass = computed(() => {
    const n = this.name()
    return cx(SIZES[this.size()], 'rounded-full flex items-center justify-center font-semibold ring-2 ring-white dark:ring-neutral-900', COLORS[n ? n.charCodeAt(0) % COLORS.length : 0])
  })
}

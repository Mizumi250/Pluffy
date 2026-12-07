// ARKZEN ENGINE — Loading (Angular). Slot (arkSlot="spinner") replaces the spinner.
import { ChangeDetectionStrategy, Component, computed, contentChildren, input } from '@angular/core'
import { NgTemplateOutlet } from '@angular/common'
import { LucideLoaderCircle } from '@lucide/angular'
import { ArkSlot, findSlot } from '../lib/slot'

const SIZES = { sm: 14, md: 20, lg: 28 }

@Component({
  selector: 'ark-loading',
  imports: [NgTemplateOutlet, LucideLoaderCircle],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div [class]="fullPage() ? 'fixed inset-0 flex items-center justify-center bg-white/80 dark:bg-neutral-900/80 backdrop-blur-sm z-50' : 'flex items-center justify-center p-8'">
      <div class="flex flex-col items-center gap-3">
        @if (slot('spinner'); as s) {
          <ng-container *ngTemplateOutlet="s" />
        } @else {
          <svg lucideLoaderCircle [size]="px()" class="text-neutral-400 animate-spin"></svg>
        }
        @if (label()) { <p class="text-sm text-neutral-500">{{ label() }}</p> }
      </div>
    </div>
  `,
})
export class Loading {
  readonly size     = input<'sm' | 'md' | 'lg'>('md')
  readonly label    = input<string>()
  readonly fullPage = input(false)
  protected readonly slots = contentChildren(ArkSlot)
  protected readonly slot = (name: string) => findSlot(this.slots(), name)
  protected readonly px = computed(() => SIZES[this.size()])
}

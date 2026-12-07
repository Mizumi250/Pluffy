// ============================================================
// ARKZEN ENGINE — Breadcrumb (Angular).
// <ark-breadcrumb [items]="[{ label: 'Notes', href: '/notes' }, { label: 'Edit' }]" />
// Slots (arkSlot): item (context item, index, isLast), separator.
// separator default comes from web:config breadcrumb.separator.
// ============================================================
import { ChangeDetectionStrategy, Component, computed, contentChildren, input } from '@angular/core'
import { NgTemplateOutlet } from '@angular/common'
import { LucideHouse } from '@lucide/angular'
import { Link } from '../adapters/Link'
import { useArkzenConfig } from '../lib/config'
import { ArkSlot, findSlot } from '../lib/slot'
import { cx } from '../lib/cx'

// Exported for pages: import type { BreadcrumbItem } from '@/arkzen/core/components/Breadcrumb'
export interface BreadcrumbItem { label: string; href?: string }

@Component({
  selector: 'ark-breadcrumb',
  imports: [NgTemplateOutlet, Link, LucideHouse],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav [class]="navClass()">
      @for (it of all(); track $index; let idx = $index; let last = $last) {
        @if (idx > 0) {
          @if (slot('separator'); as s) { <ng-container *ngTemplateOutlet="s" /> } @else { <span class="text-neutral-300 dark:text-neutral-600 select-none">{{ sep() }}</span> }
        }
        @if (slot('item'); as t) {
          <ng-container *ngTemplateOutlet="t; context: { item: it, index: idx, isLast: last }" />
        } @else if (it.href && !last) {
          <a arkLink [href]="it.href" class="text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100 transition-colors">
            @if (idx === 0 && showHome()) { <svg lucideHouse [size]="14"></svg> } @else { {{ it.label }} }
          </a>
        } @else {
          <span class="text-neutral-900 dark:text-neutral-100 font-medium">{{ it.label }}</span>
        }
      }
    </nav>
  `,
})
export class Breadcrumb {
  readonly items     = input.required<BreadcrumbItem[]>()
  readonly separator = input<'/' | '>' | '→'>()
  readonly showHome  = input(true)
  protected readonly slots = contentChildren(ArkSlot)
  protected readonly slot = (name: string) => findSlot(this.slots(), name)
  private readonly config = useArkzenConfig()
  protected readonly sep = computed(() => this.separator() ?? this.config.value.breadcrumb?.separator ?? '/')
  protected readonly all = computed<BreadcrumbItem[]>(() => this.showHome() ? [{ label: 'Home', href: '/' }, ...this.items()] : this.items())
  protected readonly navClass = computed(() => cx('flex items-center gap-1.5 text-sm', this.config.value.breadcrumb?.style ?? ''))
}

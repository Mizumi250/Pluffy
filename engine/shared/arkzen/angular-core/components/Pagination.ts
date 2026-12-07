// ============================================================
// ARKZEN ENGINE — Pagination (Angular).
// <ark-pagination [currentPage]="page" [lastPage]="last" [total]="n" (pageChange)="page = $event" />
// Slots (arkSlot): pageButton (context page, isActive, onClick),
//   controls (context prev, next, canPrev, canNext).
// ============================================================
import { ChangeDetectionStrategy, Component, computed, contentChildren, input, output } from '@angular/core'
import { NgTemplateOutlet } from '@angular/common'
import { LucideChevronLeft, LucideChevronRight } from '@lucide/angular'
import { ArkSlot, findSlot } from '../lib/slot'

type PageItem = number | '...'

@Component({
  selector: 'ark-pagination',
  imports: [NgTemplateOutlet, LucideChevronLeft, LucideChevronRight],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (lastPage() > 1) {
      <div class="flex items-center justify-between">
        @if (showCount() && total() != null) { <p class="text-sm text-neutral-500">Page {{ currentPage() }} of {{ lastPage() }} · {{ total() }} total</p> }
        <div class="flex items-center gap-1 ml-auto">
          @if (slot('controls'); as c) {
            <ng-container *ngTemplateOutlet="c; context: { prev: prev, next: next, canPrev: currentPage() > 1, canNext: currentPage() < lastPage() }" />
          } @else {
            <button type="button" aria-label="Previous page" [disabled]="currentPage() === 1" class="p-2 rounded-lg text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-30 disabled:cursor-not-allowed transition-colors" (click)="prev()">
              <svg lucideChevronLeft [size]="16"></svg>
            </button>
            @for (page of pages(); track $index) {
              @if (slot('pageButton'); as pb) {
                <ng-container *ngTemplateOutlet="pb; context: { page: page, isActive: page === currentPage(), onClick: clickerFor(page) }" />
              } @else if (page === '...') {
                <span class="px-2 text-neutral-400 text-sm">…</span>
              } @else {
                <button type="button" [class]="pageClass(page)" (click)="go(+page)">{{ page }}</button>
              }
            }
            <button type="button" aria-label="Next page" [disabled]="currentPage() === lastPage()" class="p-2 rounded-lg text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-30 disabled:cursor-not-allowed transition-colors" (click)="next()">
              <svg lucideChevronRight [size]="16"></svg>
            </button>
          }
        </div>
      </div>
    }
  `,
})
export class Pagination {
  readonly currentPage = input.required<number>()
  readonly lastPage    = input.required<number>()
  readonly showCount   = input(true)
  readonly total       = input<number>()
  readonly pageChange  = output<number>()
  protected readonly slots = contentChildren(ArkSlot)
  protected readonly slot = (name: string) => findSlot(this.slots(), name)

  protected readonly go = (p: number): void => this.pageChange.emit(p)
  protected readonly prev = (): void => this.go(this.currentPage() - 1)
  protected readonly next = (): void => this.go(this.currentPage() + 1)
  protected clickerFor(page: PageItem): () => void { return () => { if (typeof page === 'number') this.go(page) } }
  protected pageClass(page: PageItem): string {
    return 'w-8 h-8 rounded-lg text-sm font-medium transition-colors ' + (this.currentPage() === page
      ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900'
      : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800')
  }

  protected readonly pages = computed<PageItem[]>(() => {
    const cur = this.currentPage(), last = this.lastPage()
    const out: PageItem[] = []
    if (last <= 7) {
      for (let i = 1; i <= last; i++) out.push(i)
    } else {
      out.push(1)
      if (cur > 3) out.push('...')
      for (let i = Math.max(2, cur - 1); i <= Math.min(last - 1, cur + 1); i++) out.push(i)
      if (cur < last - 2) out.push('...')
      out.push(last)
    }
    return out
  })
}

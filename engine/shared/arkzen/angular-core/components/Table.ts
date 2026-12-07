// ============================================================
// ARKZEN ENGINE — Table (Angular). Port of web-core Table v2.0.
// <ark-table [columns]="cols" [data]="rows" [loading]="loading()" (sortChange)="sort($event)" />
// Inputs: columns, data, loading, striped, hoverable, border (defaults from
//   web:config table.*), sortKey, sortDir, emptyTitle, emptyDescription,
//   rowKey, searchable, searchPlaceholder, columnToggles, filterable,
//   className, tableClassName, headerClassName. Output: sortChange(key).
// Column `render(value, row)` returns a string.
// Slots (arkSlot): row (context row, index), head, empty, skeleton, toolbar,
//   and per-cell `cell-<key>` (context value, row).
// ============================================================

import { ChangeDetectionStrategy, Component, computed, contentChildren, input, output, signal, untracked } from '@angular/core'
import { NgTemplateOutlet } from '@angular/common'
import { LucideChevronDown, LucideChevronUp, LucideChevronsUpDown, LucideSearch, LucideSlidersHorizontal, LucideX } from '@lucide/angular'
import { EmptyState } from './EmptyState'
import { useArkzenConfig } from '../lib/config'
import { ArkSlot, findSlot } from '../lib/slot'
import { cx } from '../lib/cx'

// Exported for pages: import type { TableColumn } from '@/arkzen/core/components/Table'
export interface TableColumn<R> {
  key:         keyof R | string
  label:       string
  sortable?:   boolean
  filterable?: boolean
  render?:     (value: unknown, row: R) => string
  width?:      string
  align?:      'left' | 'center' | 'right'
  hidden?:     boolean
}

const alignText = (a?: string): string => a === 'center' ? 'text-center' : a === 'right' ? 'text-right' : 'text-left'
const alignFlex = (a?: string): string => a === 'center' ? 'justify-center' : a === 'right' ? 'justify-end' : ''

@Component({
  selector: 'ark-table',
  imports: [NgTemplateOutlet, EmptyState, LucideChevronDown, LucideChevronUp, LucideChevronsUpDown, LucideSearch, LucideSlidersHorizontal, LucideX],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div [class]="rootClass()">
      @if (slot('toolbar'); as tb) {
        <ng-container *ngTemplateOutlet="tb" />
      } @else if (searchable() || columnToggles()) {
        <div class="flex items-center justify-between gap-3 flex-wrap">
          @if (searchable()) {
            <div class="relative flex-1 min-w-48 max-w-xs">
              <svg lucideSearch [size]="15" class="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"></svg>
              <input type="text" [value]="search()" (input)="search.set($any($event.target).value)" [placeholder]="searchPlaceholder()" class="arkzen-input pl-9 pr-8 py-2 text-sm w-full" />
              @if (search()) {
                <button type="button" aria-label="Clear search" class="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600" (click)="search.set('')">
                  <svg lucideX [size]="13"></svg>
                </button>
              }
            </div>
          }
          @if (columnToggles()) {
            <div class="relative">
              <button type="button" class="flex items-center gap-2 px-3 py-2 rounded-xl text-sm text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors border border-neutral-200 dark:border-neutral-700" (click)="showToggle.set(!showToggle())">
                <svg lucideSlidersHorizontal [size]="14"></svg>
                Columns
                @if (hidden().size > 0) { <span class="w-4 h-4 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs flex items-center justify-center font-semibold">{{ hidden().size }}</span> }
              </button>
              @if (showToggle()) {
                <div class="absolute right-0 top-full mt-2 z-20 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-lg p-2 min-w-40">
                  @for (col of columns(); track str(col.key)) {
                    <label class="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer text-sm text-neutral-700 dark:text-neutral-300">
                      <input type="checkbox" [checked]="!hidden().has(str(col.key))" class="w-3.5 h-3.5 rounded accent-neutral-900" (change)="toggleColumn(str(col.key))" />
                      {{ col.label }}
                    </label>
                  }
                </div>
              }
            </div>
          }
        </div>
      }

      <div [class]="wrapClass()">
        <table [class]="tableClass()">
          <thead>
            @if (slot('head'); as h) {
              <ng-container *ngTemplateOutlet="h" />
            } @else {
              <tr class="border-b border-neutral-200 dark:border-neutral-800">
                @for (col of visible(); track str(col.key)) {
                  <th [style.width]="col.width ?? null" [class]="thClass(col)" (click)="col.sortable && sortChange.emit(str(col.key))">
                    <div [class]="'flex items-center gap-1 ' + flex(col.align)">
                      {{ col.label }}
                      @if (col.sortable) {
                        @if (str(col.key) !== sortKey()) {
                          <svg lucideChevronsUpDown [size]="14" class="text-neutral-300"></svg>
                        } @else if (sortDir() === 'asc') {
                          <svg lucideChevronUp [size]="14" class="text-neutral-700 dark:text-neutral-300"></svg>
                        } @else {
                          <svg lucideChevronDown [size]="14" class="text-neutral-700 dark:text-neutral-300"></svg>
                        }
                      }
                    </div>
                  </th>
                }
              </tr>
              @if (filterable() && hasFilterable()) {
                <tr class="border-b border-neutral-100 dark:border-neutral-800/60 bg-neutral-50/50 dark:bg-neutral-900/50">
                  @for (col of visible(); track str(col.key)) {
                    <td class="px-2 py-1.5">
                      @if (col.filterable !== false) {
                        <div class="relative">
                          <input type="text" [value]="columnFilters()[str(col.key)] ?? ''" [placeholder]="'Filter ' + col.label.toLowerCase() + '...'"
                            class="w-full text-xs px-2.5 py-1.5 pr-6 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 placeholder-neutral-300 focus:outline-none focus:border-neutral-400"
                            (input)="setFilter(str(col.key), $any($event.target).value)" />
                          @if (columnFilters()[str(col.key)]) {
                            <button type="button" aria-label="Clear filter" class="absolute right-1.5 top-1/2 -translate-y-1/2 text-neutral-300 hover:text-neutral-500" (click)="clearFilter(str(col.key))">
                              <svg lucideX [size]="11"></svg>
                            </button>
                          }
                        </div>
                      }
                    </td>
                  }
                </tr>
              }
            }
          </thead>
          <tbody>
            @if (loading()) {
              @if (slot('skeleton'); as sk) {
                <ng-container *ngTemplateOutlet="sk" />
              } @else {
                @for (i of skeletonRows; track i) {
                  <tr>
                    @for (col of visible(); track str(col.key)) {
                      <td class="px-4 py-3"><div class="h-4 bg-neutral-100 dark:bg-neutral-800 rounded animate-pulse"></div></td>
                    }
                  </tr>
                }
              }
            } @else if (filtered().length === 0) {
              <tr>
                <td [attr.colspan]="visible().length" class="py-16">
                  @if (slot('empty'); as em) { <ng-container *ngTemplateOutlet="em" /> } @else { <ark-empty-state [title]="emptyTitle()" [description]="emptyDescription()" /> }
                </td>
              </tr>
            } @else {
              @for (r of filtered(); track keyOf(r, $index); let rowIdx = $index) {
                @if (slot('row'); as rt) {
                  <ng-container *ngTemplateOutlet="rt; context: { row: r, index: rowIdx }" />
                } @else {
                  <tr [class]="rowClass(rowIdx)">
                    @for (col of visible(); track str(col.key)) {
                      <td [class]="tdClass(col)">
                        @if (slot('cell-' + str(col.key)); as ct) {
                          <ng-container *ngTemplateOutlet="ct; context: { value: valueOf(r, str(col.key)), row: r, $implicit: valueOf(r, str(col.key)) }" />
                        } @else {
                          <span>{{ cellText(col, r) }}</span>
                        }
                      </td>
                    }
                  </tr>
                }
              }
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class Table<T extends Record<string, any>> {
  readonly columns           = input.required<TableColumn<T>[]>()
  readonly data              = input.required<T[]>()
  readonly loading           = input(false)
  readonly striped           = input<boolean>()
  readonly hoverable         = input<boolean>()
  readonly border            = input<'full' | 'row' | 'none'>()
  readonly sortKey           = input<string>()
  readonly sortDir           = input<'asc' | 'desc'>()
  readonly emptyTitle        = input('No data')
  readonly emptyDescription  = input('Nothing to show here yet.')
  readonly rowKey            = input<keyof T>()
  readonly searchable        = input(false)
  readonly searchPlaceholder = input('Search...')
  readonly columnToggles     = input(false)
  readonly filterable        = input(false)
  readonly className         = input('')
  readonly tableClassName    = input('')
  readonly headerClassName   = input('')
  readonly sortChange        = output<string>()

  protected readonly slots = contentChildren(ArkSlot)
  protected readonly slot = (name: string) => findSlot(this.slots(), name)
  private readonly config = useArkzenConfig()
  protected readonly skeletonRows = [1, 2, 3, 4, 5]

  protected readonly search = signal('')
  protected readonly columnFilters = signal<Record<string, string>>({})
  // Initial hidden columns only; the user toggles them afterwards
  protected readonly hidden = signal<Set<string>>(new Set())
  protected readonly showToggle = signal(false)
  private seeded = false

  protected readonly visible = computed(() => {
    if (!this.seeded) {
      this.seeded = true
      const init = new Set(this.columns().filter(c => c.hidden).map(c => String(c.key)))
      untracked(() => this.hidden.set(init))
      return this.columns().filter(c => !init.has(String(c.key)))
    }
    return this.columns().filter(c => !this.hidden().has(String(c.key)))
  })
  protected readonly hasFilterable = computed(() => this.visible().some(c => c.filterable !== false))

  private readonly isStriped   = computed(() => this.striped()   ?? this.config.value.table?.striped ?? true)
  private readonly isHoverable = computed(() => this.hoverable() ?? this.config.value.table?.hoverable ?? true)
  private readonly borderKind  = computed(() => this.border() ?? (this.config.value.table?.border as 'full' | 'row' | 'none' | undefined) ?? 'row')

  protected readonly rootClass = computed(() => cx('w-full space-y-3', this.className()))
  protected readonly wrapClass = computed(() => cx('w-full overflow-x-auto rounded-xl', this.borderKind() === 'full' ? 'border border-neutral-200 dark:border-neutral-800' : ''))
  protected readonly tableClass = computed(() => cx('w-full text-sm', this.tableClassName()))

  protected readonly filtered = computed(() => {
    let result = [...this.data()]
    const s = this.search()
    if (s.trim()) {
      const q = s.toLowerCase()
      result = result.filter(r => Object.values(r).some(v => String(v ?? '').toLowerCase().includes(q)))
    }
    for (const [key, val] of Object.entries(this.columnFilters())) {
      if (!val.trim()) continue
      const q = val.toLowerCase()
      result = result.filter(r => String(r[key] ?? '').toLowerCase().includes(q))
    }
    return result
  })

  protected str(k: unknown): string { return String(k) }
  protected flex(a?: string): string { return alignFlex(a) }
  protected valueOf(r: T, key: string): unknown {
    return key.split('.').reduce<unknown>((acc, k) => (acc && typeof acc === 'object' ? (acc as Record<string, unknown>)[k] : undefined), r)
  }
  protected keyOf(r: T, idx: number): string | number {
    const rk = this.rowKey()
    return rk ? String(r[rk]) : idx
  }
  protected cellText(col: TableColumn<T>, r: T): string {
    const value = this.valueOf(r, String(col.key))
    if (col.render) return col.render(value, r)
    return String(value ?? '—')
  }
  protected thClass(col: TableColumn<T>): string {
    return cx('px-4 py-3 text-xs font-medium text-neutral-500 dark:text-neutral-400', alignText(col.align), col.sortable ? 'cursor-pointer select-none hover:text-neutral-900 dark:hover:text-neutral-100' : '', this.headerClassName())
  }
  protected tdClass(col: TableColumn<T>): string {
    return cx('px-4 py-3 text-neutral-700 dark:text-neutral-300', alignText(col.align))
  }
  protected rowClass(rowIdx: number): string {
    return cx('border-b border-neutral-100 dark:border-neutral-800/60 last:border-0', this.isStriped() && rowIdx % 2 === 1 ? 'bg-neutral-50/50 dark:bg-neutral-800/20' : '', this.isHoverable() ? 'hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition-colors' : '')
  }

  protected toggleColumn(key: string): void {
    const next = new Set(this.hidden())
    if (next.has(key)) next.delete(key); else next.add(key)
    this.hidden.set(next)
  }
  protected clearFilter(key: string): void {
    const n = { ...this.columnFilters() }; delete n[key]; this.columnFilters.set(n)
  }
  protected setFilter(key: string, v: string): void {
    this.columnFilters.set({ ...this.columnFilters(), [key]: v })
  }
}

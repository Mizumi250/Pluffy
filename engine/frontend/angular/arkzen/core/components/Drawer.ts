// ============================================================
// ARKZEN ENGINE — Drawer (Angular). Port of web-core Drawer.
// <ark-drawer [(open)]="show" title="Filters" side="right">body</ark-drawer>
// Inputs: title, description, side, size, showClose, panelClassName,
//   bodyClassName, backdropClassName. Output: closed.
// Slot (arkSlot): header (context onClose). Scroll lock + Escape handled.
// ============================================================

import { ChangeDetectionStrategy, Component, computed, contentChildren, ElementRef, input, model, output, viewChild } from '@angular/core'
import { NgTemplateOutlet } from '@angular/common'
import { LucideX } from '@lucide/angular'
import { ArkPortal } from '../lib/portal'
import { ArkSlot, findSlot } from '../lib/slot'
import { usePresence, useOverlayBehavior } from '../lib/presence'
import { tween } from '../lib/motion'
import { cx } from '../lib/cx'

const SIZES = { sm: 'w-72', md: 'w-96', lg: 'w-[480px]', full: 'w-screen' }

@Component({
  selector: 'ark-drawer',
  imports: [NgTemplateOutlet, ArkPortal, LucideX],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (present()) {
      <div arkPortal class="fixed inset-0 z-50 flex">
        <div #backdropEl [class]="backdropClass()" (click)="close()"></div>
        <div #panelEl role="dialog" aria-modal="true" [class]="panelClass()">
          @if (slot('header'); as h) {
            <ng-container *ngTemplateOutlet="h; context: { onClose: close }" />
          } @else if (title() || showClose()) {
            <div class="flex items-start justify-between px-6 py-5 border-b border-neutral-100 dark:border-neutral-800">
              <div>
                @if (title()) { <h2 class="text-base font-semibold text-neutral-900 dark:text-white">{{ title() }}</h2> }
                @if (description()) { <p class="mt-0.5 text-sm text-neutral-500">{{ description() }}</p> }
              </div>
              @if (showClose()) {
                <button type="button" aria-label="Close" class="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-600 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors" (click)="close()">
                  <svg lucideX [size]="18"></svg>
                </button>
              }
            </div>
          }
          <div [class]="bodyClass()"><ng-content /></div>
        </div>
      </div>
    }
  `,
})
export class Drawer {
  readonly open              = model(false)
  readonly title             = input<string>()
  readonly description       = input<string>()
  readonly side              = input<'left' | 'right'>('right')
  readonly size              = input<'sm' | 'md' | 'lg' | 'full'>('md')
  readonly showClose         = input(true)
  readonly panelClassName    = input('')
  readonly bodyClassName     = input('')
  readonly backdropClassName = input('')
  readonly closed            = output<void>()

  protected readonly slots = contentChildren(ArkSlot)
  protected readonly slot = (name: string) => findSlot(this.slots(), name)
  private readonly panelEl = viewChild<ElementRef<HTMLElement>>('panelEl')
  private readonly backdropEl = viewChild<ElementRef<HTMLElement>>('backdropEl')

  protected readonly close = (): void => { this.closed.emit(); this.open.set(false) }

  protected readonly backdropClass = computed(() => cx('absolute inset-0 backdrop-blur-sm bg-black/40', this.backdropClassName()))
  protected readonly panelClass = computed(() => cx('absolute top-0 h-full', this.side() === 'right' ? 'right-0' : 'left-0', SIZES[this.size()], 'bg-white dark:bg-neutral-900 shadow-2xl flex flex-col', this.panelClassName()))
  protected readonly bodyClass = computed(() => cx('flex-1 overflow-y-auto px-6 py-5', this.bodyClassName()))

  protected readonly present = usePresence(() => this.open(), async (phase) => {
    const panel = this.panelEl()?.nativeElement
    const backdrop = this.backdropEl()?.nativeElement
    const off = { x: this.side() === 'right' ? 480 : -480 }
    await Promise.all([
      backdrop ? tween(backdrop, phase === 'enter' ? { opacity: 0 } : { opacity: 1 }, phase === 'enter' ? { opacity: 1 } : { opacity: 0 }, 200) : undefined,
      panel ? (phase === 'enter' ? tween(panel, off, {}, 280) : tween(panel, {}, off, 280)) : undefined,
    ])
  })

  constructor() {
    useOverlayBehavior(() => this.open(), () => this.close())
  }
}

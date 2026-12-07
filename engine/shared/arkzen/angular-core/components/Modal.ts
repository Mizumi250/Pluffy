// ============================================================
// ARKZEN ENGINE — Modal (Angular). Port of web-core Modal.
// <ark-modal [(open)]="show" title="Edit" (closed)="…">body</ark-modal>
// Inputs: title, description, size, showClose, closeOnBackdrop,
//   borderRadius, backdrop, animation (defaults from web:config modal.*),
//   panelClassName, backdropClassName, className.
// Slots (arkSlot): header (context onClose), footer (context onClose).
// The body is projected content. Scroll lock and Escape are handled.
// ============================================================

import { ChangeDetectionStrategy, Component, computed, contentChildren, ElementRef, input, model, output, viewChild } from '@angular/core'
import { NgTemplateOutlet } from '@angular/common'
import { LucideX } from '@lucide/angular'
import { useArkzenConfig } from '../lib/config'
import { ArkPortal } from '../lib/portal'
import { ArkSlot, findSlot } from '../lib/slot'
import { usePresence, useOverlayBehavior } from '../lib/presence'
import { tween } from '../lib/motion'
import { cx } from '../lib/cx'

const ANIMATIONS = {
  fadeScale: { initial: { opacity: 0, scale: 0.92, y: 8 }, exit: { opacity: 0, scale: 0.95, y: 4 } },
  slideUp:   { initial: { opacity: 0, y: 40 },  exit: { opacity: 0, y: 20 } },
  slideDown: { initial: { opacity: 0, y: -40 }, exit: { opacity: 0, y: -20 } },
  fade:      { initial: { opacity: 0 }, exit: { opacity: 0 } },
}
const SIZES = { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-lg', xl: 'max-w-2xl', full: 'max-w-full mx-4' }
const BACKDROPS = { blur: 'backdrop-blur-md bg-black/40', dark: 'bg-black/60', none: 'bg-transparent' }
const RADII: Record<string, string> = {
  none: 'rounded-none', sm: 'rounded-sm', md: 'rounded-md', lg: 'rounded-lg', xl: 'rounded-xl',
  '2xl': 'rounded-2xl', '3xl': 'rounded-3xl', full: 'rounded-full',
}

@Component({
  selector: 'ark-modal',
  imports: [NgTemplateOutlet, ArkPortal, LucideX],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (present()) {
      <div arkPortal [class]="rootClass()">
        <div #backdropEl [class]="backdropClass()" (click)="closeOnBackdrop() && close()"></div>
        <div #panelEl role="dialog" aria-modal="true" [class]="panelClass()">
          @if (slot('header'); as h) {
            <ng-container *ngTemplateOutlet="h; context: { onClose: close }" />
          } @else if (title() || showClose()) {
            <div class="flex items-start justify-between px-6 pt-6 pb-4">
              <div>
                @if (title()) { <h2 class="text-lg font-semibold text-neutral-900 dark:text-white leading-tight">{{ title() }}</h2> }
                @if (description()) { <p class="mt-1 text-sm text-neutral-500 dark:text-neutral-400">{{ description() }}</p> }
              </div>
              @if (showClose()) {
                <button type="button" aria-label="Close" class="ml-4 flex-shrink-0 p-1.5 rounded-lg text-neutral-400 hover:text-neutral-600 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors" (click)="close()">
                  <svg lucideX [size]="18"></svg>
                </button>
              }
            </div>
          }
          <div [class]="bodyClass()"><ng-content /></div>
          @if (slot('footer'); as f) {
            <div class="px-6 pb-6"><ng-container *ngTemplateOutlet="f; context: { onClose: close }" /></div>
          }
        </div>
      </div>
    }
  `,
})
export class Modal {
  readonly open              = model(false)
  readonly title             = input<string>()
  readonly description       = input<string>()
  readonly size              = input<'sm' | 'md' | 'lg' | 'xl' | 'full'>('md')
  readonly showClose         = input(true)
  readonly closeOnBackdrop   = input(true)
  readonly borderRadius      = input<string>()
  readonly backdrop          = input<'blur' | 'dark' | 'none'>()
  readonly animation         = input<'fadeScale' | 'slideUp' | 'slideDown' | 'fade'>()
  readonly panelClassName    = input('')
  readonly backdropClassName = input('')
  readonly className         = input('')
  readonly closed            = output<void>()

  protected readonly slots = contentChildren(ArkSlot)
  protected readonly slot = (name: string) => findSlot(this.slots(), name)
  private readonly config = useArkzenConfig()
  private readonly panelEl = viewChild<ElementRef<HTMLElement>>('panelEl')
  private readonly backdropEl = viewChild<ElementRef<HTMLElement>>('backdropEl')

  protected readonly close = (): void => { this.closed.emit(); this.open.set(false) }

  private readonly variant = computed(() => ANIMATIONS[(this.animation() ?? this.config.value.modal?.animation ?? 'fadeScale') as keyof typeof ANIMATIONS] ?? ANIMATIONS.fadeScale)
  protected readonly rootClass = computed(() => cx('fixed inset-0 z-50 flex items-center justify-center p-4', this.className()))
  protected readonly backdropClass = computed(() => cx('absolute inset-0', BACKDROPS[(this.backdrop() ?? this.config.value.modal?.backdrop ?? 'blur') as keyof typeof BACKDROPS] ?? BACKDROPS.blur, this.backdropClassName()))
  protected readonly panelClass = computed(() => cx('relative w-full', SIZES[this.size()], 'bg-white dark:bg-neutral-900', RADII[this.borderRadius() ?? this.config.value.modal?.borderRadius ?? '2xl'] ?? 'rounded-2xl', 'shadow-2xl ring-1 ring-black/5', this.panelClassName()))
  protected readonly bodyClass = computed(() => cx('px-6', this.title() || this.slot('header') ? 'pb-6' : 'py-6'))

  protected readonly present = usePresence(() => this.open(), async (phase) => {
    const panel = this.panelEl()?.nativeElement
    const backdrop = this.backdropEl()?.nativeElement
    const v = this.variant()
    const rest = { opacity: 1 }
    await Promise.all([
      backdrop ? tween(backdrop, phase === 'enter' ? { opacity: 0 } : rest, phase === 'enter' ? rest : { opacity: 0 }, 200) : undefined,
      panel ? (phase === 'enter' ? tween(panel, v.initial, {}, 250) : tween(panel, {}, v.exit, 180)) : undefined,
    ])
  })

  constructor() {
    useOverlayBehavior(() => this.open(), () => this.close())
  }
}

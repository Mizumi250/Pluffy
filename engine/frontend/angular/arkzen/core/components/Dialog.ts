// ============================================================
// ARKZEN ENGINE — Dialog (Angular). Port of web-core Dialog (confirm dialog).
// <ark-dialog [open]="ask" title="Delete?" (confirmed)="…" (cancelled)="…" />
// Inputs: open, title, description, confirmLabel, cancelLabel, variant,
//   size, animation (size/animation default from web:config dialog.*),
//   panelClassName.
// Slots (arkSlot): icon, content (context title, description),
//   actions (context onConfirm, onCancel).
// ============================================================

import { ChangeDetectionStrategy, Component, computed, contentChildren, ElementRef, input, output, viewChild } from '@angular/core'
import { NgTemplateOutlet } from '@angular/common'
import { LucideAlertTriangle, LucideCheckCircle, LucideInfo, LucideTrash2 } from '@lucide/angular'
import { useArkzenConfig } from '../lib/config'
import { ArkPortal } from '../lib/portal'
import { ArkSlot, findSlot } from '../lib/slot'
import { usePresence } from '../lib/presence'
import { tween } from '../lib/motion'
import { cx } from '../lib/cx'

const VARIANTS = {
  danger:  { iconBg: 'bg-red-100 dark:bg-red-950',         iconColor: 'text-red-600 dark:text-red-400',         confirmBtn: 'bg-red-600 hover:bg-red-700 text-white' },
  warning: { iconBg: 'bg-amber-100 dark:bg-amber-950',     iconColor: 'text-amber-600 dark:text-amber-400',     confirmBtn: 'bg-amber-600 hover:bg-amber-700 text-white' },
  info:    { iconBg: 'bg-blue-100 dark:bg-blue-950',       iconColor: 'text-blue-600 dark:text-blue-400',       confirmBtn: 'bg-blue-600 hover:bg-blue-700 text-white' },
  success: { iconBg: 'bg-emerald-100 dark:bg-emerald-950', iconColor: 'text-emerald-600 dark:text-emerald-400', confirmBtn: 'bg-emerald-600 hover:bg-emerald-700 text-white' },
}
const ANIMATIONS = {
  slideUp:   { initial: { opacity: 0, y: 32 }, exit: { opacity: 0, y: 16 } },
  fadeScale: { initial: { opacity: 0, scale: 0.9 }, exit: { opacity: 0, scale: 0.95 } },
}

@Component({
  selector: 'ark-dialog',
  imports: [NgTemplateOutlet, ArkPortal, LucideAlertTriangle, LucideCheckCircle, LucideInfo, LucideTrash2],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (present()) {
      <div arkPortal class="fixed inset-0 z-[60] flex items-center justify-center p-4">
        <div #backdropEl class="absolute inset-0 backdrop-blur-sm bg-black/40" (click)="onCancel()"></div>
        <div #panelEl role="alertdialog" aria-modal="true" [class]="panelClass()">
          @if (slot('icon'); as ic) {
            <ng-container *ngTemplateOutlet="ic" />
          } @else {
            <div [class]="iconBoxClass()">
              @switch (variant()) {
                @case ('danger')  { <svg lucideTrash2 [size]="22" [class]="look().iconColor"></svg> }
                @case ('warning') { <svg lucideAlertTriangle [size]="22" [class]="look().iconColor"></svg> }
                @case ('info')    { <svg lucideInfo [size]="22" [class]="look().iconColor"></svg> }
                @case ('success') { <svg lucideCheckCircle [size]="22" [class]="look().iconColor"></svg> }
              }
            </div>
          }
          @if (slot('content'); as c) {
            <ng-container *ngTemplateOutlet="c; context: { title: title(), description: description() }" />
          } @else {
            <h3 class="text-base font-semibold text-neutral-900 dark:text-white mb-1">{{ title() }}</h3>
            @if (description()) { <p class="text-sm text-neutral-500 dark:text-neutral-400 leading-relaxed">{{ description() }}</p> }
          }
          @if (slot('actions'); as a) {
            <ng-container *ngTemplateOutlet="a; context: { onConfirm: onConfirm, onCancel: onCancel }" />
          } @else {
            <div class="flex gap-3 mt-6">
              <button type="button" class="flex-1 px-4 py-2.5 text-sm font-medium rounded-xl border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors" (click)="onCancel()">{{ cancelLabel() }}</button>
              <button type="button" [class]="confirmClass()" (click)="onConfirm()">{{ confirmLabel() }}</button>
            </div>
          }
        </div>
      </div>
    }
  `,
})
export class Dialog {
  readonly open           = input(false)
  readonly title          = input.required<string>()
  readonly description    = input<string>()
  readonly confirmLabel   = input('Confirm')
  readonly cancelLabel    = input('Cancel')
  readonly variant        = input<'danger' | 'warning' | 'info' | 'success'>('danger')
  readonly size           = input<'sm' | 'md'>()
  readonly animation      = input<'slideUp' | 'fadeScale'>()
  readonly panelClassName = input('')
  readonly confirmed      = output<void>()
  readonly cancelled      = output<void>()

  protected readonly slots = contentChildren(ArkSlot)
  protected readonly slot = (name: string) => findSlot(this.slots(), name)
  private readonly config = useArkzenConfig()
  private readonly panelEl = viewChild<ElementRef<HTMLElement>>('panelEl')
  private readonly backdropEl = viewChild<ElementRef<HTMLElement>>('backdropEl')

  protected readonly onConfirm = (): void => this.confirmed.emit()
  protected readonly onCancel = (): void => this.cancelled.emit()

  protected readonly look = computed(() => VARIANTS[this.variant()])
  private readonly anim = computed(() => ANIMATIONS[(this.animation() ?? this.config.value.dialog?.animation ?? 'fadeScale') as keyof typeof ANIMATIONS] ?? ANIMATIONS.fadeScale)
  protected readonly panelClass = computed(() => cx('relative w-full', (this.size() ?? this.config.value.dialog?.size ?? 'sm') === 'sm' ? 'max-w-sm' : 'max-w-md', 'bg-white dark:bg-neutral-900 rounded-2xl shadow-2xl ring-1 ring-black/5 p-6', this.panelClassName()))
  protected readonly iconBoxClass = computed(() => cx('w-12 h-12 rounded-2xl flex items-center justify-center mb-4', this.look().iconBg))
  protected readonly confirmClass = computed(() => cx('flex-1 px-4 py-2.5 text-sm font-medium rounded-xl transition-colors', this.look().confirmBtn))

  protected readonly present = usePresence(() => this.open(), async (phase) => {
    const panel = this.panelEl()?.nativeElement
    const backdrop = this.backdropEl()?.nativeElement
    const a = this.anim()
    await Promise.all([
      backdrop ? tween(backdrop, phase === 'enter' ? { opacity: 0 } : { opacity: 1 }, phase === 'enter' ? { opacity: 1 } : { opacity: 0 }, 200) : undefined,
      panel ? (phase === 'enter' ? tween(panel, a.initial, {}, 220) : tween(panel, {}, a.exit, 160)) : undefined,
    ])
  })
}

// ============================================================
// ARKZEN ENGINE — ToastProvider (Angular). Port of web-core Toast.
// The app shell mounts <ark-toast-provider> once; pages call useToast().
// Wrapping content in <ark-toast-provider> (or <ark-toast>) works too: it
// renders its content. Inputs: position, defaultDuration (defaults from
// web:config toast.*). Slot (arkSlot="toast", context toast, onClose)
// replaces each toast (= renderToast).
// ============================================================

import { ChangeDetectionStrategy, Component, DestroyRef, computed, contentChildren, effect, inject, input, untracked } from '@angular/core'
import { NgTemplateOutlet } from '@angular/common'
import { LucideAlertCircle, LucideCheckCircle, LucideInfo, LucideX, LucideXCircle } from '@lucide/angular'
import { dismissToast, registerToastHost, toastHosts, toastItems, toastProviderDuration, unregisterToastHost, type ToastPosition } from '../lib/toast'
import { useArkzenConfig } from '../lib/config'
import { ArkPortal } from '../lib/portal'
import { ArkEnter } from '../lib/enter'
import { ArkSlot, findSlot } from '../lib/slot'
import { cx } from '../lib/cx'

const POSITIONS: Record<ToastPosition, string> = {
  'top-right': 'top-4 right-4', 'top-left': 'top-4 left-4', 'top-center': 'top-4 left-1/2 -translate-x-1/2',
  'bottom-right': 'bottom-4 right-4', 'bottom-left': 'bottom-4 left-4',
}
const LOOK = {
  success: { bg: 'bg-emerald-50 dark:bg-emerald-950', border: 'border-emerald-200 dark:border-emerald-800', text: 'text-emerald-800 dark:text-emerald-200', iconColor: 'text-emerald-500' },
  error:   { bg: 'bg-red-50 dark:bg-red-950',         border: 'border-red-200 dark:border-red-800',         text: 'text-red-800 dark:text-red-200',         iconColor: 'text-red-500' },
  warning: { bg: 'bg-amber-50 dark:bg-amber-950',     border: 'border-amber-200 dark:border-amber-800',     text: 'text-amber-800 dark:text-amber-200',     iconColor: 'text-amber-500' },
  info:    { bg: 'bg-blue-50 dark:bg-blue-950',       border: 'border-blue-200 dark:border-blue-800',       text: 'text-blue-800 dark:text-blue-200',       iconColor: 'text-blue-500' },
}

@Component({
  selector: 'ark-toast-provider, ark-toast',
  imports: [NgTemplateOutlet, ArkPortal, ArkEnter, LucideAlertCircle, LucideCheckCircle, LucideInfo, LucideX, LucideXCircle],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-content />
    @if (isHost()) {
      <div arkPortal [class]="stackClass()">
        @for (t of items(); track t.id) {
          <div arkEnter [arkEnterY]="-20">
            @if (slot('toast'); as ts) {
              <ng-container *ngTemplateOutlet="ts; context: { toast: t, onClose: closer(t.id) }" />
            } @else {
              <div role="status" [class]="toastClass(t.type)">
                @switch (t.type) {
                  @case ('success') { <svg lucideCheckCircle [size]="18" [class]="iconClass(t.type)"></svg> }
                  @case ('error')   { <svg lucideXCircle [size]="18" [class]="iconClass(t.type)"></svg> }
                  @case ('warning') { <svg lucideAlertCircle [size]="18" [class]="iconClass(t.type)"></svg> }
                  @case ('info')    { <svg lucideInfo [size]="18" [class]="iconClass(t.type)"></svg> }
                }
                <p [class]="textClass(t.type)">{{ t.message }}</p>
                <button type="button" aria-label="Dismiss" [class]="closeClass(t.type)" (click)="dismiss(t.id)"><svg lucideX [size]="14"></svg></button>
              </div>
            }
          </div>
        }
      </div>
    }
  `,
})
export class ToastProvider {
  readonly position        = input<ToastPosition>()
  readonly defaultDuration = input<number>()

  protected readonly slots = contentChildren(ArkSlot)
  protected readonly slot = (name: string) => findSlot(this.slots(), name)
  private readonly config = useArkzenConfig()
  private readonly hostId = registerToastHost()
  protected readonly items = toastItems
  protected readonly isHost = computed(() => { const h = toastHosts(); return h[h.length - 1] === this.hostId })
  protected readonly stackClass = computed(() => cx('fixed z-[100] flex flex-col gap-2', POSITIONS[this.position() ?? (this.config.value.toast?.position as ToastPosition | undefined) ?? 'top-right']))

  constructor() {
    inject(DestroyRef).onDestroy(() => unregisterToastHost(this.hostId))
    effect(() => {
      const d = this.defaultDuration()
      if (d !== undefined) untracked(() => toastProviderDuration.set(d))
    })
  }

  protected dismiss(id: string): void { dismissToast(id) }
  protected closer(id: string): () => void { return () => dismissToast(id) }
  protected toastClass(t: keyof typeof LOOK): string {
    return cx('flex items-start gap-3 w-80 px-4 py-3.5 rounded-xl border shadow-lg shadow-black/5', LOOK[t].bg, LOOK[t].border, this.config.value.toast?.style ?? '')
  }
  protected iconClass(t: keyof typeof LOOK): string { return 'flex-shrink-0 mt-0.5 ' + LOOK[t].iconColor }
  protected textClass(t: keyof typeof LOOK): string { return 'flex-1 text-sm font-medium leading-snug ' + LOOK[t].text }
  protected closeClass(t: keyof typeof LOOK): string { return 'flex-shrink-0 mt-0.5 opacity-60 hover:opacity-100 transition-opacity ' + LOOK[t].text }
}

export const Toast = ToastProvider
export { useToast } from '../lib/toast'
export type { ToastType, ToastPosition, ToastItem, ToastApi } from '../lib/toast'

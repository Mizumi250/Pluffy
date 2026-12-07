// ARKZEN ENGINE — EmptyState (Angular).
// Slots (arkSlot): icon, title (context title), content (context title, description), action.
import { ChangeDetectionStrategy, Component, contentChildren, input } from '@angular/core'
import { NgTemplateOutlet } from '@angular/common'
import { LucidePackageOpen } from '@lucide/angular'
import { ArkSlot, findSlot } from '../lib/slot'

@Component({
  selector: 'ark-empty-state',
  imports: [NgTemplateOutlet, LucidePackageOpen],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col items-center justify-center py-12 px-4 text-center">
      <div class="w-14 h-14 rounded-2xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center mb-4">
        @if (slot('icon'); as i) { <ng-container *ngTemplateOutlet="i" /> } @else { <svg lucidePackageOpen [size]="24" class="text-neutral-400"></svg> }
      </div>
      @if (slot('content'); as c) {
        <ng-container *ngTemplateOutlet="c; context: { title: title(), description: description() }" />
      } @else {
        @if (slot('title'); as t) {
          <ng-container *ngTemplateOutlet="t; context: { title: title() }" />
        } @else {
          <h3 class="text-sm font-semibold text-neutral-900 dark:text-neutral-100 mb-1">{{ title() }}</h3>
        }
        @if (description()) { <p class="text-sm text-neutral-500 dark:text-neutral-400 max-w-xs">{{ description() }}</p> }
      }
      @if (slot('action'); as a) { <div class="mt-4"><ng-container *ngTemplateOutlet="a" /></div> }
    </div>
  `,
})
export class EmptyState {
  readonly title       = input.required<string>()
  readonly description = input<string>()
  protected readonly slots = contentChildren(ArkSlot)
  protected readonly slot = (name: string) => findSlot(this.slots(), name)
}

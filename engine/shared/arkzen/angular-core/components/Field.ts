// ARKZEN ENGINE — Field (Angular). Projected content = the input.
// <ark-field label="Title" [error]="err" [required]="true"><input …/></ark-field>
// Slots (arkSlot): label (context label, required), error (context error).
import { ChangeDetectionStrategy, Component, contentChildren, input } from '@angular/core'
import { NgTemplateOutlet } from '@angular/common'
import { ArkSlot, findSlot } from '../lib/slot'

@Component({
  selector: 'ark-field',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col gap-1.5">
      @if (slot('label'); as l) {
        <ng-container *ngTemplateOutlet="l; context: { label: label(), required: required() }" />
      } @else {
        <label class="text-sm font-medium text-neutral-700 dark:text-neutral-300">{{ label() }}@if (required()) { <span class="text-red-500 ml-0.5">*</span> }</label>
      }
      <ng-content />
      @if (hint() && !error()) { <p class="text-xs text-neutral-400">{{ hint() }}</p> }
      @if (error()) {
        @if (slot('error'); as e) { <ng-container *ngTemplateOutlet="e; context: { error: error() }" /> } @else { <p class="text-xs text-red-500">{{ error() }}</p> }
      }
    </div>
  `,
})
export class Field {
  readonly label    = input.required<string>()
  readonly error    = input<string>()
  readonly required = input(false)
  readonly hint     = input<string>()
  protected readonly slots = contentChildren(ArkSlot)
  protected readonly slot = (name: string) => findSlot(this.slots(), name)
}

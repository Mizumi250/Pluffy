// ============================================================
// ARKZEN ENGINE — Form (Angular).
// Same behaviour as the React Form: Enter inside an <input> does not submit;
// submit through the `submit` slot (context onSubmit) or (submitted).
//   <ark-form (submitted)="save()">
//     fields…
//     <ng-template arkSlot="submit" let-onSubmit="onSubmit"><button (click)="onSubmit()">Save</button></ng-template>
//   </ark-form>
// ============================================================
import { ChangeDetectionStrategy, Component, contentChildren, output } from '@angular/core'
import { NgTemplateOutlet } from '@angular/common'
import { ArkSlot, findSlot } from '../lib/slot'

@Component({
  selector: 'ark-form',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div (keydown)="onKeydown($event)">
      <ng-content />
      @if (slot('submit'); as s) {
        <ng-container *ngTemplateOutlet="s; context: { onSubmit: onSubmit }" />
      } @else {
        <button type="button" class="hidden" aria-hidden="true" tabindex="-1" (click)="onSubmit($event)"></button>
      }
    </div>
  `,
})
export class Form {
  readonly submitted = output<Event>()
  protected readonly slots = contentChildren(ArkSlot)
  protected readonly slot = (name: string) => findSlot(this.slots(), name)
  protected readonly onSubmit = (ev?: Event): void => this.submitted.emit(ev ?? new Event('submit'))
  protected onKeydown(e: KeyboardEvent): void {
    if (e.key === 'Enter' && e.target instanceof HTMLInputElement) e.preventDefault()
  }
}

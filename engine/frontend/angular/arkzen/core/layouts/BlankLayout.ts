// ARKZEN ENGINE — BlankLayout (Angular). Zero wrapper: renders its content only.
import { ChangeDetectionStrategy, Component, input } from '@angular/core'

@Component({
  selector: 'ark-blank-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ng-content />`,
})
export class BlankLayout {
  readonly auth = input(false)
}

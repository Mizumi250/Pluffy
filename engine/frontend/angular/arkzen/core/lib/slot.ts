// ============================================================
// ARKZEN ENGINE — arkSlot (Angular stack)
// Named template slots, the Angular counterpart of Vue slots, Svelte
// snippets and React render props:
//
//   <ark-modal [(open)]="show">
//     <ng-template arkSlot="header" let-onClose="onClose">
//       <h2>Custom header</h2><button (click)="onClose()">x</button>
//     </ng-template>
//     body content (default slot, plain projection)
//   </ark-modal>
//
// A component collects its slots with contentChildren(ArkSlot) and
// renders one with findSlot(...). The slot's context fields are bound
// with `let-name="field"`.
// ============================================================

import { Directive, TemplateRef, inject, input } from '@angular/core'

@Directive({ selector: 'ng-template[arkSlot]' })
export class ArkSlot {
  readonly name = input.required<string>({ alias: 'arkSlot' })
  readonly template = inject<TemplateRef<unknown>>(TemplateRef)
}

/** The template registered under `name`, or null. */
export function findSlot(slots: readonly ArkSlot[], name: string): TemplateRef<unknown> | null {
  for (const s of slots) if (s.name() === name) return s.template
  return null
}

// ARKZEN Angular — engine hub page ("/"), rendered through Preact by ./hub.ts.
// Development only: the export removes the hub.
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject, viewChild } from '@angular/core'
import { mountHub } from './hub'

@Component({
  selector: 'ark-hub',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div #host></div>`,
})
export default class HubScreen {
  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host')
  constructor() {
    const destroyRef = inject(DestroyRef)
    afterNextRender(() => {
      const unmount = mountHub(this.host().nativeElement, { platform: 'Angular', registryPath: '/arkzen-registry.json' })
      destroyRef.onDestroy(unmount)
    })
  }
}

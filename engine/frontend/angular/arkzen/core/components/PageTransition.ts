// ARKZEN ENGINE — PageTransition (Angular). Wraps its content in the default
// enter transition (or the given framer-motion style `variants`).
// The exit animation of a routed page is played by the route's canDeactivate
// guard (see adapters/router.ts); this component only animates the enter.
import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, inject, input } from '@angular/core'
import { playVariants, type Variants } from '../lib/motion'

@Component({
  selector: 'ark-page-transition',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div #box [class]="className()"><ng-content /></div>`,
})
export class PageTransition implements AfterViewInit {
  readonly variants  = input<Variants>()
  readonly className = input('')
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef)
  ngAfterViewInit(): void {
    const box = this.host.nativeElement.firstElementChild as HTMLElement | null
    if (box) void playVariants(box, this.variants(), 'enter')
  }
}

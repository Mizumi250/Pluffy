// ARKZEN ENGINE — arkEnter (Angular stack): plays a short enter animation
// (fade + slide) when the element is created. <div arkEnter [arkEnterY]="-20">
import { AfterViewInit, Directive, ElementRef, inject, input } from '@angular/core'

@Directive({ selector: '[arkEnter]' })
export class ArkEnter implements AfterViewInit {
  readonly arkEnterX = input(0)
  readonly arkEnterY = input(8)
  readonly arkEnterDuration = input(220)
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  ngAfterViewInit(): void {
    this.el.animate(
      [{ opacity: 0, transform: `translate(${this.arkEnterX()}px, ${this.arkEnterY()}px)` }, { opacity: 1, transform: 'translate(0, 0)' }],
      { duration: this.arkEnterDuration(), easing: 'ease-out' },
    )
  }
}

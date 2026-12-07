// ============================================================
// ARKZEN ENGINE — arkPortal (Angular stack)
// Moves the host element to document.body (Vue's <Teleport to="body">,
// React's createPortal). Used by Modal, Drawer, Dialog and toasts:
//   <div arkPortal> … </div>
// ============================================================

import { Directive, DestroyRef, ElementRef, OnInit, inject } from '@angular/core'

@Directive({ selector: '[arkPortal]' })
export class ArkPortal implements OnInit {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  constructor() {
    inject(DestroyRef).onDestroy(() => this.el.remove())
  }
  ngOnInit(): void {
    document.body.appendChild(this.el)
  }
}

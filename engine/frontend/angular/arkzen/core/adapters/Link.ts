// ============================================================
// ARKZEN ADAPTER — Link (Angular stack)
// Same import path as the other stacks:
//   import { Link } from '@/arkzen/core/adapters/Link'
//   <a arkLink href="/notes/list">Notes</a>      (or  to="/notes/list")
// Navigates through the Angular Router without a reload. External URLs,
// target=_blank, download links and modified clicks keep the browser default.
// Optional input `replace` replaces the history entry.
// ============================================================
import { Directive, input } from '@angular/core'
import { navigate } from './router'

@Directive({
  selector: 'a[arkLink]',
  host: {
    '[attr.href]': 'target()',
    '(click)': 'onClick($event)',
  },
})
export class Link {
  readonly href = input<string>()
  readonly to = input<string>()
  readonly replace = input(false)

  protected target(): string | null { return this.to() ?? this.href() ?? null }

  protected onClick(e: MouseEvent): void {
    const t = this.target()
    const a = e.currentTarget as HTMLAnchorElement
    if (!t || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    if ((a.target && a.target !== '_self') || a.hasAttribute('download')) return
    const url = new URL(t, window.location.href)
    if (url.origin !== window.location.origin) return
    e.preventDefault()
    navigate(t, { replace: this.replace() })
  }
}

export const ArkzenLink = Link

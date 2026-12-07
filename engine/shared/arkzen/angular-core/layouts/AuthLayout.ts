// ============================================================
// ARKZEN ENGINE — AuthLayout (Angular). Port of web-core AuthLayout v1.3.
// Guards a page: no token or a rejected token → redirect to the login page.
// Inputs: requireAuth (default true), redirectTo (login path), tatemono,
// className. Toasts are rendered by the app-level ToastProvider.
// ============================================================

import { ChangeDetectionStrategy, Component, afterNextRender, input, signal, untracked } from '@angular/core'
import { useArkzenRouter, useArkzenPathname } from '../adapters/router'
import { useAuthStore, setActiveTatemono } from '../stores/authStore'

@Component({
  selector: 'ark-auth-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (checking()) {
      <div class="min-h-screen flex items-center justify-center bg-neutral-50">
        <div class="w-5 h-5 border-2 border-neutral-300 border-t-neutral-700 rounded-full animate-spin"></div>
      </div>
    } @else {
      <div [class]="className()"><ng-content /></div>
    }
  `,
})
export class AuthLayout {
  readonly requireAuth = input(true)
  readonly redirectTo  = input<string>()
  readonly tatemono    = input<string>()
  readonly className   = input('')

  private readonly router = useArkzenRouter()
  private readonly auth = useAuthStore()
  protected readonly checking = signal(true)
  private slug = ''

  constructor() {
    afterNextRender(async () => {
      // Read once on mount: a layout instance belongs to a single page
      this.slug = this.tatemono() ?? untracked(useArkzenPathname)().split('/').filter(Boolean)[0] ?? ''
      if (this.slug) setActiveTatemono(this.slug)
      if (!this.requireAuth()) { this.checking.set(false); return }
      if (!this.auth.token) { this.router.replace(this.loginPage()); return }
      if (!this.auth.isAuthenticated) await this.auth.fetchMe()
      if (!this.auth.isAuthenticated) { this.router.replace(this.loginPage()); return }
      this.checking.set(false)
    })
  }

  private loginPage(): string { return this.redirectTo() ?? (this.slug ? `/${this.slug}/login` : '/login') }
}

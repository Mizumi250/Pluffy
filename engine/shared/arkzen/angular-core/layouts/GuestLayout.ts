// ============================================================
// ARKZEN ENGINE — GuestLayout (Angular). Port of web-core GuestLayout v1.4.
// With guestOnly / redirectIfAuth: a signed-in user is sent to redirectTo
// (the dashboard) on mount, and again as soon as login() succeeds here.
// Inputs: guestOnly, redirectIfAuth, redirectTo, tatemono, className.
// ============================================================

import { ChangeDetectionStrategy, Component, afterNextRender, effect, input, signal, untracked } from '@angular/core'
import { useArkzenRouter, useArkzenPathname } from '../adapters/router'
import { useAuthStore, setActiveTatemono } from '../stores/authStore'

@Component({
  selector: 'ark-guest-layout',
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
export class GuestLayout {
  readonly redirectIfAuth = input(false)
  readonly guestOnly      = input(false)
  readonly redirectTo     = input<string>()
  readonly tatemono       = input<string>()
  readonly className      = input('')

  private readonly router = useArkzenRouter()
  private readonly auth = useAuthStore()
  protected readonly checking = signal(true)
  private readonly ready = signal(false)
  private slug = ''
  private shouldGuard = false

  constructor() {
    afterNextRender(async () => {
      this.slug = this.tatemono() ?? untracked(useArkzenPathname)().split('/').filter(Boolean)[0] ?? ''
      if (this.slug) setActiveTatemono(this.slug)
      this.shouldGuard = this.redirectIfAuth() || this.guestOnly()
      if (!this.shouldGuard) { this.checking.set(false); this.ready.set(true); return }
      if (this.auth.isAuthenticated) { this.router.replace(this.dashboard()); return }
      if (this.auth.token) {
        await this.auth.fetchMe()
        if (this.auth.isAuthenticated) { this.router.replace(this.dashboard()); return }
      }
      this.checking.set(false)
      this.ready.set(true)
    })
    // Redirect when login()/register() succeeds while on this page
    effect(() => {
      if (this.ready() && this.shouldGuard && this.auth.isAuthenticated) untracked(() => this.router.replace(this.dashboard()))
    })
  }

  private dashboard(): string { return this.redirectTo() ?? (this.slug ? `/${this.slug}/dashboard` : '/dashboard') }
}

// ============================================================
// ARKZEN ENGINE — BaseLayout (Angular). Port of web-core BaseLayout v1.0.
// Sidebar + topbar app shell.
//   1. Default    — pass nothing
//   2. Configured — brandName, navItems, userName, userAvatar, slot brandLogo
//   3. Custom     — slots (arkSlot): sidebar (collapsed, onCollapse),
//                   topbar (onMobileMenuOpen), mobileDrawer (onClose)
// NavItem.icon is a lucide icon class (e.g. LucideLayoutDashboard from '@lucide/angular').
// auth: true checks the session and sends a signed-out user to /login.
// ============================================================

import { ChangeDetectionStrategy, Component, computed, contentChildren, effect, input, signal, untracked } from '@angular/core'
import { NgTemplateOutlet } from '@angular/common'
import { LucideBell, LucideChevronRight, LucideLayoutDashboard, LucideMenu, LucideSearch, LucideSettings, LucideX, LucideDynamicIcon, type LucideIconInput } from '@lucide/angular'
import { Link } from '../adapters/Link'
import { useArkzenRouter, useArkzenPathname } from '../adapters/router'
import { Avatar } from '../components/Avatar'
import { Tooltip } from '../components/Tooltip'
import { ArkSlot, findSlot } from '../lib/slot'
import { ArkEnter } from '../lib/enter'
import { useAuthStore } from '../stores/authStore'
import { cx } from '../lib/cx'

export interface NavItem {
  label: string
  href:  string
  icon:  LucideIconInput
}

@Component({
  selector: 'ark-base-layout',
  imports: [NgTemplateOutlet, Link, Avatar, Tooltip, ArkEnter, LucideDynamicIcon, LucideBell, LucideChevronRight, LucideMenu, LucideSearch, LucideX],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div [class]="rootClass()">
      @if (slot('sidebar'); as sb) {
        <ng-container *ngTemplateOutlet="sb; context: { collapsed: collapsed(), onCollapse: toggle }" />
      } @else {
        <aside [style.width.px]="collapsed() ? 72 : 240" class="hidden md:flex flex-col h-full bg-white dark:bg-neutral-900 border-r border-neutral-100 dark:border-neutral-800 overflow-hidden flex-shrink-0 transition-[width] duration-300">
          <div [class]="brandClass()">
            <div class="w-8 h-8 rounded-xl bg-neutral-900 dark:bg-white flex items-center justify-center flex-shrink-0">
              @if (slot('brandLogo'); as bl) { <ng-container *ngTemplateOutlet="bl" /> } @else { <span class="text-white dark:text-neutral-900 text-xs font-bold">{{ brandName()[0] }}</span> }
            </div>
            @if (!collapsed()) { <span class="font-semibold text-neutral-900 dark:text-white overflow-hidden whitespace-nowrap">{{ brandName() }}</span> }
          </div>
          <nav class="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
            @for (item of navItems(); track item.href) {
              @if (collapsed()) {
                <ark-tooltip [content]="item.label" side="right">
                  <a arkLink [href]="item.href" [class]="linkClass(item.href, true)">
                    <span class="flex-shrink-0"><svg [lucideIcon]="item.icon" [size]="18"></svg></span>
                  </a>
                </ark-tooltip>
              } @else {
                <a arkLink [href]="item.href" [class]="linkClass(item.href, false)">
                  <span class="flex-shrink-0"><svg [lucideIcon]="item.icon" [size]="18"></svg></span>
                  <span class="overflow-hidden whitespace-nowrap">{{ item.label }}</span>
                  @if (pathname() === item.href) { <svg lucideChevronRight [size]="14" class="ml-auto opacity-60"></svg> }
                </a>
              }
            }
          </nav>
          <div class="px-3 py-4 border-t border-neutral-100 dark:border-neutral-800">
            <button type="button" [class]="collapseBtnClass()" (click)="toggle()">
              <div class="transition-transform duration-300" [style.transform]="'rotate(' + (collapsed() ? 0 : 180) + 'deg)'"><svg lucideChevronRight [size]="16"></svg></div>
              @if (!collapsed()) { <span class="overflow-hidden whitespace-nowrap">Collapse</span> }
            </button>
          </div>
        </aside>
      }

      @if (mobileOpen()) {
        <div arkEnter [arkEnterY]="0" class="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm md:hidden" (click)="closeMobile()"></div>
        @if (slot('mobileDrawer'); as md) {
          <ng-container *ngTemplateOutlet="md; context: { onClose: closeMobile }" />
        } @else {
          <aside arkEnter [arkEnterX]="-256" [arkEnterY]="0" [arkEnterDuration]="280" class="fixed left-0 top-0 h-full w-64 z-50 bg-white dark:bg-neutral-900 flex flex-col md:hidden">
            <div class="flex items-center justify-between h-16 px-4 border-b border-neutral-100 dark:border-neutral-800">
              <span class="font-semibold text-neutral-900 dark:text-white">{{ brandName() }}</span>
              <button type="button" aria-label="Close menu" class="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800" (click)="closeMobile()"><svg lucideX [size]="18" class="text-neutral-500"></svg></button>
            </div>
            <nav class="flex-1 px-3 py-4 space-y-1">
              @for (item of navItems(); track item.href) {
                <a arkLink [href]="item.href" [class]="linkClass(item.href, false)" (click)="closeMobile()">
                  <span class="flex-shrink-0"><svg [lucideIcon]="item.icon" [size]="18"></svg></span>
                  <span class="overflow-hidden whitespace-nowrap">{{ item.label }}</span>
                </a>
              }
            </nav>
          </aside>
        }
      }

      <div class="flex-1 flex flex-col min-w-0 overflow-hidden">
        @if (slot('topbar'); as tb) {
          <ng-container *ngTemplateOutlet="tb; context: { onMobileMenuOpen: openMobile }" />
        } @else {
          <header class="h-16 flex items-center justify-between px-6 bg-white dark:bg-neutral-900 border-b border-neutral-100 dark:border-neutral-800 flex-shrink-0">
            <button type="button" aria-label="Open menu" class="md:hidden p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors" (click)="openMobile()">
              <svg lucideMenu [size]="20" class="text-neutral-600 dark:text-neutral-400"></svg>
            </button>
            <div class="flex items-center gap-2 ml-auto">
              <button type="button" aria-label="Search" class="p-2 rounded-xl text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"><svg lucideSearch [size]="18"></svg></button>
              <button type="button" aria-label="Notifications" class="p-2 rounded-xl text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"><svg lucideBell [size]="18"></svg></button>
              <div class="w-px h-5 bg-neutral-200 dark:bg-neutral-700 mx-1"></div>
              <ark-avatar size="sm" [name]="userName() ?? 'User'" [src]="userAvatar()" />
            </div>
          </header>
        }
        <main [class]="mainClass()"><ng-content /></main>
      </div>
    </div>
  `,
})
export class BaseLayout {
  readonly auth          = input(false)
  readonly brandName     = input('Arkzen')
  readonly navItems      = input<NavItem[]>([
    { label: 'Dashboard', href: '/', icon: LucideLayoutDashboard },
    { label: 'Settings', href: '/settings', icon: LucideSettings },
  ])
  readonly userName      = input<string>()
  readonly userAvatar    = input<string>()
  readonly className     = input('')
  readonly mainClassName = input('')

  protected readonly slots = contentChildren(ArkSlot)
  protected readonly slot = (name: string) => findSlot(this.slots(), name)
  protected readonly collapsed = signal(false)
  protected readonly mobileOpen = signal(false)
  protected readonly toggle = (): void => this.collapsed.update(c => !c)
  protected readonly openMobile = (): void => this.mobileOpen.set(true)
  protected readonly closeMobile = (): void => this.mobileOpen.set(false)

  private readonly router = useArkzenRouter()
  protected readonly pathname = useArkzenPathname()
  private readonly store = useAuthStore()

  protected readonly rootClass = computed(() => cx('flex h-screen bg-neutral-50 dark:bg-neutral-950 overflow-hidden', this.className()))
  protected readonly mainClass = computed(() => cx('flex-1 overflow-y-auto', this.mainClassName()))
  protected readonly brandClass = computed(() => cx('flex items-center h-16 px-4 border-b border-neutral-100 dark:border-neutral-800', this.collapsed() ? 'justify-center' : 'gap-3'))
  protected readonly collapseBtnClass = computed(() => cx('flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors', this.collapsed() ? 'justify-center' : ''))

  protected linkClass(href: string, isCollapsed: boolean): string {
    return cx(
      'relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200',
      this.pathname() === href
        ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900'
        : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800',
      isCollapsed ? 'justify-center' : '')
  }

  constructor() {
    effect(() => {
      const token = this.store.token
      if (!this.auth()) return
      untracked(() => {
        if (!token) { this.router.replace('/login'); return }
        void this.store.fetchMe().then(() => { if (!this.store.isAuthenticated) this.router.replace('/login') })
      })
    })
  }
}

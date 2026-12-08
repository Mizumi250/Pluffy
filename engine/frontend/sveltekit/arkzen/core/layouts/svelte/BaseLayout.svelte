<!--
  ARKZEN ENGINE — BaseLayout (Svelte). Port of web-core BaseLayout v1.0.
  Sidebar + topbar app shell.
    1. Default    — pass nothing
    2. Configured — brandName, brandLogo (snippet), navItems, userName, userAvatar
    3. Custom     — snippets: sidebar({ collapsed, onCollapse }), topbar({ onMobileMenuOpen }),
                    mobileDrawer({ onClose })
  NavItem.icon is a component (e.g. LayoutDashboard from @lucide/svelte).
  auth: true checks the session and sends a signed-out user to /login.
-->
<script lang="ts">
  import type { Component, Snippet } from 'svelte'
  import { fade, fly } from 'svelte/transition'
  import { LayoutDashboard, Settings, Menu, X, ChevronRight, Bell, Search } from '@lucide/svelte'
  import Link from '../../adapters/Link.svelte'
  import { useArkzenRouter, useArkzenPathname } from '../../adapters/router'
  import Avatar from '../../components/svelte/Avatar.svelte'
  import Tooltip from '../../components/svelte/Tooltip.svelte'
  import { useAuthStore } from '../../stores/authStore.svelte'

  interface NavItem {
    label: string
    href:  string
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    icon:  Component<any>
  }
  interface Props {
    auth?:          boolean
    brandName?:     string
    navItems?:      NavItem[]
    userName?:      string
    userAvatar?:    string
    className?:     string
    mainClassName?: string
    children?:      Snippet
    brandLogo?:     Snippet
    sidebar?:       Snippet<[{ collapsed: boolean; onCollapse: () => void }]>
    topbar?:        Snippet<[{ onMobileMenuOpen: () => void }]>
    mobileDrawer?:  Snippet<[{ onClose: () => void }]>
  }
  let {
    auth = false, brandName = 'Arkzen',
    navItems = [
      { label: 'Dashboard', href: '/', icon: LayoutDashboard },
      { label: 'Settings', href: '/settings', icon: Settings },
    ],
    userName, userAvatar, className = '', mainClassName = '',
    children, brandLogo, sidebar, topbar, mobileDrawer,
  }: Props = $props()

  let collapsed = $state(false)
  let mobileOpen = $state(false)
  const router = useArkzenRouter()
  const pathname = useArkzenPathname()
  const store = useAuthStore()

  $effect(() => {
    const token = store.token
    if (!auth) return
    if (!token) { router.replace('/login'); return }
    store.fetchMe().then(() => { if (!store.isAuthenticated) router.replace('/login') })
  })

  const linkClass = (href: string, isCollapsed: boolean, current: string) => [
    'relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200',
    current === href
      ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900'
      : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800',
    isCollapsed ? 'justify-center' : '',
  ]
</script>

<div class={['flex h-screen bg-neutral-50 dark:bg-neutral-950 overflow-hidden', className]}>
  {#if sidebar}
    {@render sidebar({ collapsed, onCollapse: () => (collapsed = !collapsed) })}
  {:else}
    <aside
      style={`width: ${collapsed ? 72 : 240}px`}
      class="hidden md:flex flex-col h-full bg-white dark:bg-neutral-900 border-r border-neutral-100 dark:border-neutral-800 overflow-hidden flex-shrink-0 transition-[width] duration-300"
    >
      <div class={['flex items-center h-16 px-4 border-b border-neutral-100 dark:border-neutral-800', collapsed ? 'justify-center' : 'gap-3']}>
        <div class="w-8 h-8 rounded-xl bg-neutral-900 dark:bg-white flex items-center justify-center flex-shrink-0">
          {#if brandLogo}{@render brandLogo()}{:else}<span class="text-white dark:text-neutral-900 text-xs font-bold">{brandName[0]}</span>{/if}
        </div>
        {#if !collapsed}<span transition:fade={{ duration: 200 }} class="font-semibold text-neutral-900 dark:text-white overflow-hidden whitespace-nowrap">{brandName}</span>{/if}
      </div>
      <nav class="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {#each navItems as item (item.href)}
          {@const Icon = item.icon}
          {#if collapsed}
            <Tooltip content={item.label} side="right">
              <Link href={item.href} class={linkClass(item.href, true, $pathname)}>
                <span class="flex-shrink-0"><Icon size={18} /></span>
              </Link>
            </Tooltip>
          {:else}
            <Link href={item.href} class={linkClass(item.href, false, $pathname)}>
              <span class="flex-shrink-0"><Icon size={18} /></span>
              <span class="overflow-hidden whitespace-nowrap">{item.label}</span>
              {#if $pathname === item.href}<ChevronRight size={14} class="ml-auto opacity-60" />{/if}
            </Link>
          {/if}
        {/each}
      </nav>
      <div class="px-3 py-4 border-t border-neutral-100 dark:border-neutral-800">
        <button type="button" class={['flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors', collapsed ? 'justify-center' : '']} onclick={() => (collapsed = !collapsed)}>
          <div class="transition-transform duration-300" style={`transform: rotate(${collapsed ? 0 : 180}deg)`}><ChevronRight size={16} /></div>
          {#if !collapsed}<span transition:fade={{ duration: 200 }} class="overflow-hidden whitespace-nowrap">Collapse</span>{/if}
        </button>
      </div>
    </aside>
  {/if}

  {#if mobileOpen}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm md:hidden" transition:fade={{ duration: 200 }} onclick={() => (mobileOpen = false)}></div>
    {#if mobileDrawer}
      {@render mobileDrawer({ onClose: () => (mobileOpen = false) })}
    {:else}
      <aside class="fixed left-0 top-0 h-full w-64 z-50 bg-white dark:bg-neutral-900 flex flex-col md:hidden" transition:fly={{ x: -256, duration: 280, opacity: 1 }}>
        <div class="flex items-center justify-between h-16 px-4 border-b border-neutral-100 dark:border-neutral-800">
          <span class="font-semibold text-neutral-900 dark:text-white">{brandName}</span>
          <button type="button" aria-label="Close menu" class="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800" onclick={() => (mobileOpen = false)}><X size={18} class="text-neutral-500" /></button>
        </div>
        <nav class="flex-1 px-3 py-4 space-y-1">
          {#each navItems as item (item.href)}
            {@const Icon = item.icon}
            <Link href={item.href} class={linkClass(item.href, false, $pathname)} onclick={() => (mobileOpen = false)}>
              <span class="flex-shrink-0"><Icon size={18} /></span>
              <span class="overflow-hidden whitespace-nowrap">{item.label}</span>
            </Link>
          {/each}
        </nav>
      </aside>
    {/if}
  {/if}

  <div class="flex-1 flex flex-col min-w-0 overflow-hidden">
    {#if topbar}
      {@render topbar({ onMobileMenuOpen: () => (mobileOpen = true) })}
    {:else}
      <header class="h-16 flex items-center justify-between px-6 bg-white dark:bg-neutral-900 border-b border-neutral-100 dark:border-neutral-800 flex-shrink-0">
        <button type="button" aria-label="Open menu" class="md:hidden p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors" onclick={() => (mobileOpen = true)}>
          <Menu size={20} class="text-neutral-600 dark:text-neutral-400" />
        </button>
        <div class="flex items-center gap-2 ml-auto">
          <button type="button" aria-label="Search" class="p-2 rounded-xl text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"><Search size={18} /></button>
          <button type="button" aria-label="Notifications" class="p-2 rounded-xl text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"><Bell size={18} /></button>
          <div class="w-px h-5 bg-neutral-200 dark:bg-neutral-700 mx-1"></div>
          <Avatar size="sm" name={userName ?? 'User'} src={userAvatar} />
        </div>
      </header>
    {/if}
    <main class={['flex-1 overflow-y-auto', mainClassName]}>{@render children?.()}</main>
  </div>
</div>

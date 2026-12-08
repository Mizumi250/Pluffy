<!--
  ARKZEN ENGINE — GuestLayout (Svelte). Port of web-core GuestLayout v1.4.
  With guestOnly / redirectIfAuth: a signed-in user is sent to redirectTo
  (the dashboard) on mount, and again as soon as login() succeeds here.
  Props: guestOnly, redirectIfAuth, redirectTo, tatemono, className.
-->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import { onMount, untrack } from 'svelte'
  import { get } from 'svelte/store'
  import { useArkzenRouter, useArkzenPathname } from '../../adapters/router'
  import { useAuthStore, setActiveTatemono } from '../../stores/authStore.svelte'

  interface Props {
    redirectIfAuth?: boolean
    guestOnly?:      boolean
    redirectTo?:     string
    tatemono?:       string
    className?:      string
    children?:       Snippet
  }
  let { redirectIfAuth = false, guestOnly = false, redirectTo, tatemono: tatProp, className = '', children }: Props = $props()

  const router   = useArkzenRouter()
  const pathname = useArkzenPathname()
  // Read once on mount: a layout instance belongs to a single page
  const tatemono = untrack(() => tatProp) ?? get(pathname).split('/').filter(Boolean)[0] ?? ''
  if (tatemono) setActiveTatemono(tatemono)

  const auth = useAuthStore()
  const shouldGuard = untrack(() => redirectIfAuth || guestOnly)
  let checking = $state(shouldGuard)
  let ready = $state(false)
  const dashboard = () => redirectTo ?? (tatemono ? `/${tatemono}/dashboard` : '/dashboard')

  onMount(async () => {
    if (!shouldGuard) { checking = false; ready = true; return }
    if (auth.isAuthenticated) { router.replace(dashboard()); return }
    if (auth.token) {
      await auth.fetchMe()
      if (auth.isAuthenticated) { router.replace(dashboard()); return }
    }
    checking = false
    ready = true
  })

  // Redirect when login()/register() succeeds while on this page
  $effect(() => {
    if (ready && shouldGuard && auth.isAuthenticated) router.replace(dashboard())
  })
</script>

{#if checking}
  <div class="min-h-screen flex items-center justify-center bg-neutral-50">
    <div class="w-5 h-5 border-2 border-neutral-300 border-t-neutral-700 rounded-full animate-spin"></div>
  </div>
{:else}
  <div class={className}>{@render children?.()}</div>
{/if}

<!--
  ARKZEN ENGINE — AuthLayout (Svelte). Port of web-core AuthLayout v1.3.
  Guards a page: no token or a rejected token → redirect to the login page.
  Props: requireAuth (default true), redirectTo (login path), tatemono,
  className. Toasts are rendered by the app-level ToastProvider.
-->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import { onMount, untrack } from 'svelte'
  import { get } from 'svelte/store'
  import { useArkzenRouter, useArkzenPathname } from '../../adapters/router'
  import { useAuthStore, setActiveTatemono } from '../../stores/authStore.svelte'

  interface Props {
    requireAuth?: boolean
    redirectTo?:  string
    tatemono?:    string
    className?:   string
    children?:    Snippet
  }
  let { requireAuth = true, redirectTo, tatemono: tatProp, className = '', children }: Props = $props()

  const router   = useArkzenRouter()
  const pathname = useArkzenPathname()
  // Read once on mount: a layout instance belongs to a single page
  const tatemono = untrack(() => tatProp) ?? get(pathname).split('/').filter(Boolean)[0] ?? ''
  if (tatemono) setActiveTatemono(tatemono)

  const auth = useAuthStore()
  let checking = $state(untrack(() => requireAuth))
  const loginPage = () => redirectTo ?? (tatemono ? `/${tatemono}/login` : '/login')

  onMount(async () => {
    if (!requireAuth) { checking = false; return }
    if (!auth.token) { router.replace(loginPage()); return }
    if (!auth.isAuthenticated) await auth.fetchMe()
    if (!auth.isAuthenticated) { router.replace(loginPage()); return }
    checking = false
  })
</script>

{#if checking}
  <div class="min-h-screen flex items-center justify-center bg-neutral-50">
    <div class="w-5 h-5 border-2 border-neutral-300 border-t-neutral-700 rounded-full animate-spin"></div>
  </div>
{:else}
  <div class={className}>{@render children?.()}</div>
{/if}

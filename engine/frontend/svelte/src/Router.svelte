<!--
  ARKZEN Svelte+Vite — Router
  Matches the current pathname (arkzen/core/adapters/router.ts) against
  the generated route registry (src/arkzen/generated/routes.ts):
    1. exact page paths and redirects
    2. '/<tat>/*' catch-alls (the tatemono's 404 page)
    3. '/' → the engine hub
    4. anything else → NotFoundScreen
  The old page finishes its exit transition before the new one enters.
-->
<script lang="ts">
  import type { Component } from 'svelte'
  import { ARKZEN_ROUTES, type ArkzenRoute } from '@/arkzen/generated/routes'
  import { pathname, navigate, pageExitDuration } from '@/arkzen/core/adapters/router'
  import NotFoundScreen from './NotFoundScreen.svelte'

  const HUB_PATH = '/'

  function normalize(p: string): string {
    return p.length > 1 ? p.replace(/\/+$/, '') : p
  }

  function match(path: string): ArkzenRoute | 'hub' | null {
    const p = normalize(path)
    const exact = ARKZEN_ROUTES.find(r => !r.path.endsWith('/*') && r.path === p)
    if (exact) return exact
    const catchAll = ARKZEN_ROUTES
      .filter(r => r.path.endsWith('/*'))
      .sort((a, b) => b.path.length - a.path.length)
      .find(r => p.startsWith(r.path.slice(0, -1)))
    if (catchAll) return catchAll
    if (p === HUB_PATH) return 'hub'
    return null
  }

  let shown = $state<{ key: string; component: Component } | null>(null)
  let token = 0

  async function resolve(path: string): Promise<void> {
    const id = ++token
    const route = match(path)
    if (route && route !== 'hub' && route.redirect) {
      navigate(route.redirect, { replace: true })
      return
    }
    let component: Component
    if (route === 'hub') component = (await import('./arkzen/Hub.svelte')).default as Component
    else if (route) component = (await route.component!()).default
    else component = NotFoundScreen as Component
    if (id !== token) return

    const key = normalize(path)
    if (shown && shown.key === key) return
    if (shown) {
      // Let the current page play its exit transition first
      const wait = pageExitDuration()
      shown = null
      await new Promise(r => setTimeout(r, wait))
      if (id !== token) return
    }
    shown = { key, component }
  }

  $effect(() => { resolve($pathname) })
</script>

{#if shown}
  {#key shown.key}
    <shown.component />
  {/key}
{/if}

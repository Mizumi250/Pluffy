<!--
  ARKZEN SvelteKit — root layout
  Applies the active tatemono's head + web:config before the shell renders (ToastProvider reads
  toast.position), on the server and the client alike, and again on every navigation. Because
  it runs per request on the server, one visitor's tatemono config never leaks into another's
  render. Registers the tatemono's PWA service worker (production only), mounts the app-wide
  ToastProvider so useToast() works on every page, and stacks the leaving and entering page in
  one grid cell so a page transition plays like Motion's AnimatePresence mode="wait".
-->
<script lang="ts">
  import '../app.css'
  import { onMount, type Snippet } from 'svelte'
  import { page } from '$app/state'
  import { ToastProvider } from '@/arkzen/core/components/Toast'
  import { setArkzenConfig } from '@/arkzen/core/lib/config'
  import { setActiveTatemono } from '@/arkzen/core/stores/authStore'

  type Head = { title: string; meta: Record<string, string>[]; link: Record<string, string>[] }
  type TatemonoMeta = { config: Record<string, unknown>; head: Head; pages?: Record<string, Head>; sw: { url: string; scope: string } | null }

  let { children }: { children?: Snippet } = $props()

  // src/arkzen/generated/<name>.meta.ts, written next to the route files by the generator
  const metas = import.meta.glob<TatemonoMeta>('../arkzen/generated/*.meta.ts', { eager: true, import: 'default' })
  // export.js sets this to the exported tatemono (its pages are hoisted to "/", so the URL has no slug)
  const FIXED_TATEMONO: string | null = null
  const tatemonoName = (): string | undefined => FIXED_TATEMONO ?? page.url.pathname.split('/').filter(Boolean)[0]
  const current = $derived.by<TatemonoMeta | undefined>(() => {
    const name = tatemonoName()
    return name ? metas[`../arkzen/generated/${name}.meta.ts`] : undefined
  })

  // @arkzen:meta:page: the last path segment names the page; the tatemono root is "index"
  const head = $derived.by<Head | undefined>(() => {
    if (!current) return undefined
    const last = page.url.pathname.split('/').filter(Boolean).pop()
    return current.pages?.[!last || last === tatemonoName() ? 'index' : last] ?? current.head
  })

  // Runs during server rendering and hydration too, before the shell below
  const initialMeta = current
  setArkzenConfig((initialMeta?.config ?? undefined) as never)
  setActiveTatemono(tatemonoName() ?? 'default')
  $effect.pre(() => {
    setArkzenConfig((current?.config ?? undefined) as never)
  })

  // PWA: production only. A development server serves a stylesheet and its JS module at the same
  // URL, and the service worker caches by URL, so it would hand one to the other.
  const registered = new Set<string>()
  function registerServiceWorker(): void {
    if (!('serviceWorker' in navigator)) return
    if (import.meta.env.DEV) {
      navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister())).catch(() => {})
      return
    }
    const sw = current?.sw
    if (!sw || registered.has(sw.url)) return
    registered.add(sw.url)
    navigator.serviceWorker.register(sw.url, { scope: sw.scope })
      .catch(err => console.warn('[Arkzen PWA] SW failed:', err))
  }
  onMount(() => {
    if (document.readyState === 'complete') registerServiceWorker()
    else window.addEventListener('load', registerServiceWorker, { once: true })
  })
  $effect(() => { void current; if (document.readyState === 'complete') registerServiceWorker() })
</script>

<svelte:head>
  {#if head}
    <title>{head.title}</title>
    {#each head.meta as m}
      <meta {...m} />
    {/each}
    {#each head.link as l}
      <link {...l} />
    {/each}
  {/if}
</svelte:head>

<ToastProvider>
  <div class="arkzen-stage">
    {@render children?.()}
  </div>
</ToastProvider>

<style>
  .arkzen-stage { display: grid; }
  .arkzen-stage > :global(*) { grid-area: 1 / 1; min-width: 0; }
</style>

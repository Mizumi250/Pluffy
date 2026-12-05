<!-- ARKZEN ENGINE — Breadcrumb (Svelte). Snippets: item({ item, index, isLast }), separator().
     separator default comes from web:config breadcrumb.separator. -->
<script module lang="ts">
  // Exported for pages: import type { BreadcrumbItem } from '@/arkzen/core/components/Breadcrumb'
  export interface BreadcrumbItem { label: string; href?: string }
</script>

<script lang="ts">
  import type { Snippet } from 'svelte'
  import { House } from '@lucide/svelte'
  import Link from '../../adapters/Link.svelte'
  import { useArkzenConfig } from '../../lib/config.svelte'

  interface Props {
    items:      BreadcrumbItem[]
    separator?: '/' | '>' | '→'
    showHome?:  boolean
    item?:      Snippet<[{ item: BreadcrumbItem; index: number; isLast: boolean }]>
    separatorSnippet?: Snippet
  }
  let { items, separator, showHome = true, item: itemSnippet, separatorSnippet }: Props = $props()
  const config = useArkzenConfig()
  const sep = $derived(separator ?? config.value.breadcrumb?.separator ?? '/')
  const all = $derived<BreadcrumbItem[]>(showHome ? [{ label: 'Home', href: '/' }, ...items] : items)
</script>

<nav class={['flex items-center gap-1.5 text-sm', config.value.breadcrumb?.style ?? '']}>
  {#each all as it, idx (idx)}
    {#if idx > 0}
      {#if separatorSnippet}{@render separatorSnippet()}{:else}<span class="text-neutral-300 dark:text-neutral-600 select-none">{sep}</span>{/if}
    {/if}
    {#if itemSnippet}
      {@render itemSnippet({ item: it, index: idx, isLast: idx === all.length - 1 })}
    {:else if it.href && idx !== all.length - 1}
      <Link href={it.href} class="text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100 transition-colors">
        {#if idx === 0 && showHome}<House size={14} />{:else}{it.label}{/if}
      </Link>
    {:else}
      <span class="text-neutral-900 dark:text-neutral-100 font-medium">{it.label}</span>
    {/if}
  {/each}
</nav>

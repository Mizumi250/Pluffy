<!-- ARKZEN ENGINE — Pagination (Svelte).
     Props currentPage/lastPage/total/showCount; calls onPageChange(page).
     Snippets: pageButton({ page, isActive, onClick }), controls({ prev, next, canPrev, canNext }). -->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import { ChevronLeft, ChevronRight } from '@lucide/svelte'
  type PageItem = number | '...'
  interface Props {
    currentPage:   number
    lastPage:      number
    showCount?:    boolean
    total?:        number
    onPageChange?: (page: number) => void
    pageButton?:   Snippet<[{ page: PageItem; isActive: boolean; onClick: () => void }]>
    controls?:     Snippet<[{ prev: () => void; next: () => void; canPrev: boolean; canNext: boolean }]>
  }
  let { currentPage, lastPage, showCount = true, total, onPageChange, pageButton, controls }: Props = $props()
  const go = (p: number) => onPageChange?.(p)

  const pages = $derived.by<PageItem[]>(() => {
    const out: PageItem[] = []
    if (lastPage <= 7) {
      for (let i = 1; i <= lastPage; i++) out.push(i)
    } else {
      out.push(1)
      if (currentPage > 3) out.push('...')
      for (let i = Math.max(2, currentPage - 1); i <= Math.min(lastPage - 1, currentPage + 1); i++) out.push(i)
      if (currentPage < lastPage - 2) out.push('...')
      out.push(lastPage)
    }
    return out
  })
</script>

{#if lastPage > 1}
  <div class="flex items-center justify-between">
    {#if showCount && total != null}<p class="text-sm text-neutral-500">Page {currentPage} of {lastPage} · {total} total</p>{/if}
    <div class="flex items-center gap-1 ml-auto">
      {#if controls}
        {@render controls({ prev: () => go(currentPage - 1), next: () => go(currentPage + 1), canPrev: currentPage > 1, canNext: currentPage < lastPage })}
      {:else}
        <button type="button" aria-label="Previous page" disabled={currentPage === 1} class="p-2 rounded-lg text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-30 disabled:cursor-not-allowed transition-colors" onclick={() => go(currentPage - 1)}>
          <ChevronLeft size={16} />
        </button>
        {#each pages as page, idx (idx)}
          {#if pageButton}
            {@render pageButton({ page, isActive: page === currentPage, onClick: () => { if (typeof page === 'number') go(page) } })}
          {:else if page === '...'}
            <span class="px-2 text-neutral-400 text-sm">…</span>
          {:else}
            <button type="button" class={['w-8 h-8 rounded-lg text-sm font-medium transition-colors', currentPage === page ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900' : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800']} onclick={() => go(page)}>
              {page}
            </button>
          {/if}
        {/each}
        <button type="button" aria-label="Next page" disabled={currentPage === lastPage} class="p-2 rounded-lg text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-30 disabled:cursor-not-allowed transition-colors" onclick={() => go(currentPage + 1)}>
          <ChevronRight size={16} />
        </button>
      {/if}
    </div>
  </div>
{/if}

<!-- ARKZEN ENGINE — Tooltip (Svelte). children = trigger. Snippet tooltip({ content }) = renderTooltip. -->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import { scale } from 'svelte/transition'

  interface Props {
    content:   string
    side?:     'top' | 'bottom' | 'left' | 'right'
    children?: Snippet
    tooltip?:  Snippet<[{ content: string }]>
  }
  let { content, side = 'top', children, tooltip }: Props = $props()
  let visible = $state(false)
  const pos = {
    top: 'bottom-full left-1/2 -translate-x-1/2 mb-2', bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
    left: 'right-full top-1/2 -translate-y-1/2 mr-2', right: 'left-full top-1/2 -translate-y-1/2 ml-2',
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="relative inline-flex" onmouseenter={() => (visible = true)} onmouseleave={() => (visible = false)}>
  {@render children?.()}
  {#if visible}
    <div class={['absolute z-50 pointer-events-none', pos[side]]} transition:scale={{ start: 0.92, duration: 120 }}>
      {#if tooltip}
        {@render tooltip({ content })}
      {:else}
        <span class="px-2.5 py-1.5 text-xs font-medium bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 rounded-lg whitespace-nowrap">{content}</span>
      {/if}
    </div>
  {/if}
</div>

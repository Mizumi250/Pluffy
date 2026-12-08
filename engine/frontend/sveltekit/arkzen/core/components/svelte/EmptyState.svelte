<!-- ARKZEN ENGINE — EmptyState (Svelte). Snippets: icon(), titleSnippet({ title }), content({ title, description }), action() (= React action prop). -->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import { PackageOpen } from '@lucide/svelte'
  interface Props {
    title:         string
    description?:  string
    icon?:         Snippet
    titleSnippet?: Snippet<[{ title: string }]>
    content?:      Snippet<[{ title: string; description?: string }]>
    action?:       Snippet
  }
  let { title, description, icon, titleSnippet, content, action }: Props = $props()
</script>

<div class="flex flex-col items-center justify-center py-12 px-4 text-center">
  <div class="w-14 h-14 rounded-2xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center mb-4">
    {#if icon}{@render icon()}{:else}<PackageOpen size={24} class="text-neutral-400" />{/if}
  </div>
  {#if content}
    {@render content({ title, description })}
  {:else}
    {#if titleSnippet}
      {@render titleSnippet({ title })}
    {:else}
      <h3 class="text-sm font-semibold text-neutral-900 dark:text-neutral-100 mb-1">{title}</h3>
    {/if}
    {#if description}<p class="text-sm text-neutral-500 dark:text-neutral-400 max-w-xs">{description}</p>{/if}
  {/if}
  {#if action}<div class="mt-4">{@render action()}</div>{/if}
</div>

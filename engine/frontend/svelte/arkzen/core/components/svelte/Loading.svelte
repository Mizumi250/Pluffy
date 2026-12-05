<!-- ARKZEN ENGINE — Loading (Svelte). Snippet spinner() = renderSpinner. -->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import { LoaderCircle } from '@lucide/svelte'
  interface Props {
    size?:     'sm' | 'md' | 'lg'
    label?:    string
    fullPage?: boolean
    spinner?:  Snippet
  }
  let { size = 'md', label, fullPage = false, spinner }: Props = $props()
  const sizes = { sm: 14, md: 20, lg: 28 }
</script>

<div class={fullPage ? 'fixed inset-0 flex items-center justify-center bg-white/80 dark:bg-neutral-900/80 backdrop-blur-sm z-50' : 'flex items-center justify-center p-8'}>
  <div class="flex flex-col items-center gap-3">
    {#if spinner}{@render spinner()}{:else}<LoaderCircle size={sizes[size]} class="text-neutral-400 animate-spin" />{/if}
    {#if label}<p class="text-sm text-neutral-500">{label}</p>{/if}
  </div>
</div>

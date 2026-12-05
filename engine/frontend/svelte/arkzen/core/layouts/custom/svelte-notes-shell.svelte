<!--
  ARKZEN GENERATED — custom layout svelte-notes/shell [Svelte+Vite]
  DO NOT EDIT — edit the tatemono instead
  Generated: 2026-12-05T23:00:10.220Z
-->
<script lang="ts">
  import type { Snippet } from 'svelte'
  let { children }: { children?: Snippet } = $props()
  const year = new Date().getFullYear()
</script>

<div class="min-h-screen bg-[#f6f4ef] text-neutral-900 flex flex-col">
  <div class="flex-1">{@render children?.()}</div>
  <footer class="py-6 text-center text-xs text-neutral-400">Svelte Notes · {year}</footer>
</div>

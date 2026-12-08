<!-- ARKZEN ENGINE — BlankLayout (Svelte). Zero wrapper: renders its children only. -->
<script lang="ts">
  import type { Snippet } from 'svelte'
  let { children }: { auth?: boolean; children?: Snippet } = $props()
</script>

{@render children?.()}

<!-- ARKZEN ENGINE — PageTransition (Svelte). Wraps its children in the default enter/exit transition
     (or the given framer-motion style `variants`). -->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import { variantsIn, variantsOut, type Variants } from '../../lib/motion'
  interface Props { variants?: Variants; className?: string; children?: Snippet }
  let { variants, className = '', children }: Props = $props()
</script>

<div class={className} in:variantsIn={variants} out:variantsOut={variants}>
  {@render children?.()}
</div>

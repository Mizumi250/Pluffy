<!-- ARKZEN Svelte+Vite — engine hub page ("/"), rendered by src/arkzen/hub.ts -->
<script lang="ts">
  import { mountHub } from './hub'

  let el: HTMLDivElement | null = $state(null)
  $effect(() => {
    if (!el) return
    return mountHub(el, { platform: 'Svelte + Vite' })
  })
</script>

<div bind:this={el}></div>

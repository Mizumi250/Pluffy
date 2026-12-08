<!-- ARKZEN SvelteKit — errors outside every tatemono (tatemonos have their own +error.svelte) -->
<script lang="ts">
  import { page } from '$app/state'
  import NotFoundScreen from '@/NotFoundScreen.svelte'
</script>

{#if page.status === 404}
  <NotFoundScreen />
{:else}
  <div style="min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:system-ui,sans-serif">
    <p>{page.error?.message ?? 'Something went wrong'}</p>
  </div>
{/if}

<!--
  ARKZEN Svelte+Vite — App shell
  Renders the current route (src/Router.svelte, with exit/enter page
  transitions) and mounts the app-wide ToastProvider so useToast()
  works on every page.
-->
<script lang="ts">
  import { ToastProvider } from '@/arkzen/core/components/Toast'
  import Router from './Router.svelte'
</script>

<ToastProvider>
  <Router />
</ToastProvider>

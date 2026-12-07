<!-- ARKZEN Nuxt — fallback 404 for paths no tatemono owns -->
<script setup lang="ts">
if (import.meta.server) setResponseStatus(useRequestEvent()!, 404)
</script>

<template>
  <div style="min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; background: #f5f5f0; font-family: system-ui;">
    <div style="font-size: 48px; margin-bottom: 16px;">404</div>
    <div style="font-size: 14px; color: #aaa;">Page not found</div>
  </div>
</template>

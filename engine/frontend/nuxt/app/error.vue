<!-- ARKZEN Nuxt — fallback error screen for errors no tatemono boundary caught -->
<script setup lang="ts">
import type { NuxtError } from '#app'
defineProps<{ error: NuxtError }>()
</script>

<template>
  <div style="min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; background: #f5f5f0; font-family: system-ui;">
    <div style="font-size: 48px; margin-bottom: 16px;">{{ error.statusCode }}</div>
    <div style="font-size: 14px; color: #aaa;">{{ error.statusCode === 404 ? 'Page not found' : 'Something went wrong' }}</div>
  </div>
</template>

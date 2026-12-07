<!--
  ARKZEN Nuxt — engine hub at "/" (development only).
  export.js deletes this file; the exported tatemono's own root route replaces it.
-->
<script setup lang="ts">
import { createVueHub } from '@/arkzen/hub'

const ArkzenHub = createVueHub({ platform: 'Nuxt' })
</script>

<template>
  <ClientOnly>
    <component :is="ArkzenHub" />
  </ClientOnly>
</template>

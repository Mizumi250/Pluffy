<!--
  ARKZEN GENERATED — custom layout vue-notes/shell [Vue+Vite]
  DO NOT EDIT — edit the tatemono instead
  Generated: 2026-12-05T06:27:44.299Z
-->
<script setup lang="ts">
const year = new Date().getFullYear()
</script>

<template>
  <div class="min-h-screen bg-[#f6f4ef] text-neutral-900 flex flex-col">
    <div class="flex-1"><slot /></div>
    <footer class="py-6 text-center text-xs text-neutral-400">Vue Notes · {{ year }}</footer>
  </div>
</template>

<!-- ARKZEN ENGINE — BlankLayout (Vue). Zero wrapper: renders its slot only. -->
<script setup lang="ts">
defineProps<{ auth?: boolean }>()
</script>

<template>
  <slot />
</template>

<!-- ARKZEN ENGINE — Loading (Vue). Slot "spinner" = renderSpinner. -->
<script setup lang="ts">
import { Loader2 } from 'lucide-vue-next'

export interface LoadingProps {
  size?:     'sm' | 'md' | 'lg'
  label?:    string
  fullPage?: boolean
}
withDefaults(defineProps<LoadingProps>(), { size: 'md', fullPage: false })
const sizes = { sm: 14, md: 20, lg: 28 }
</script>

<template>
  <div :class="fullPage ? 'fixed inset-0 flex items-center justify-center bg-white/80 dark:bg-neutral-900/80 backdrop-blur-sm z-50' : 'flex items-center justify-center p-8'">
    <div class="flex flex-col items-center gap-3">
      <slot name="spinner"><Loader2 :size="sizes[size]" class="text-neutral-400 animate-spin" /></slot>
      <p v-if="label" class="text-sm text-neutral-500">{{ label }}</p>
    </div>
  </div>
</template>

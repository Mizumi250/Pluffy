<!-- ARKZEN ENGINE — EmptyState (Vue). Slots: icon, title, content, action (= React action prop). -->
<script setup lang="ts">
import { PackageOpen } from 'lucide-vue-next'

export interface EmptyStateProps {
  title:        string
  description?: string
}
defineProps<EmptyStateProps>()
</script>

<template>
  <div class="flex flex-col items-center justify-center py-12 px-4 text-center">
    <div class="w-14 h-14 rounded-2xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center mb-4">
      <slot name="icon"><PackageOpen :size="24" class="text-neutral-400" /></slot>
    </div>
    <slot name="content" :title="title" :description="description">
      <slot name="title" :title="title">
        <h3 class="text-sm font-semibold text-neutral-900 dark:text-neutral-100 mb-1">{{ title }}</h3>
      </slot>
      <p v-if="description" class="text-sm text-neutral-500 dark:text-neutral-400 max-w-xs">{{ description }}</p>
    </slot>
    <div v-if="$slots.action" class="mt-4"><slot name="action" /></div>
  </div>
</template>

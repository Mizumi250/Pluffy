<!-- ARKZEN ENGINE — Tooltip (Vue). Default slot = trigger. Slot "tooltip" { content } = renderTooltip. -->
<script setup lang="ts">
import { ref } from 'vue'
import { motion, AnimatePresence } from 'motion-v'

export interface TooltipProps {
  content: string
  side?:   'top' | 'bottom' | 'left' | 'right'
}
withDefaults(defineProps<TooltipProps>(), { side: 'top' })
const visible = ref(false)
const pos = {
  top: 'bottom-full left-1/2 -translate-x-1/2 mb-2', bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
  left: 'right-full top-1/2 -translate-y-1/2 mr-2', right: 'left-full top-1/2 -translate-y-1/2 ml-2',
}
</script>

<template>
  <div class="relative inline-flex" @mouseenter="visible = true" @mouseleave="visible = false">
    <slot />
    <AnimatePresence>
      <motion.div
        v-if="visible"
        :initial="{ opacity: 0, scale: 0.92 }" :animate="{ opacity: 1, scale: 1 }"
        :exit="{ opacity: 0, scale: 0.92 }" :transition="{ duration: 0.12 }"
        :class="['absolute z-50 pointer-events-none', pos[side]]"
      >
        <slot name="tooltip" :content="content">
          <span class="px-2.5 py-1.5 text-xs font-medium bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 rounded-lg whitespace-nowrap">{{ content }}</span>
        </slot>
      </motion.div>
    </AnimatePresence>
  </div>
</template>

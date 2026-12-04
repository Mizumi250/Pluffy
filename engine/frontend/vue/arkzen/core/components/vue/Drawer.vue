<!--
  ARKZEN ENGINE — Drawer (Vue). Port of web-core Drawer.
  :open + @close (or v-model:open). Props: title, description, side, size,
  showClose, panelClassName, bodyClassName, backdropClassName.
  Slot "header" { onClose } replaces the header. Scroll lock + Escape handled.
-->
<script setup lang="ts">
import { computed, watch, onBeforeUnmount } from 'vue'
import { motion, AnimatePresence } from 'motion-v'
import { X } from 'lucide-vue-next'

export interface DrawerProps {
  open:               boolean
  title?:             string
  description?:       string
  side?:              'left' | 'right'
  size?:              'sm' | 'md' | 'lg' | 'full'
  showClose?:         boolean
  panelClassName?:    string
  bodyClassName?:     string
  backdropClassName?: string
}
const props = withDefaults(defineProps<DrawerProps>(), {
  side: 'right', size: 'md', showClose: true, panelClassName: '', bodyClassName: '', backdropClassName: '',
})
const emit = defineEmits<{ (e: 'close'): void; (e: 'update:open', v: boolean): void }>()
const slots = defineSlots<{ default?: () => unknown; header?: (p: { onClose: () => void }) => unknown }>()
const onClose = () => { emit('close'); emit('update:open', false) }

const sizeMap = { sm: 'w-72', md: 'w-96', lg: 'w-[480px]', full: 'w-screen' }
const xFrom = computed(() => props.side === 'right' ? '100%' : '-100%')

function onKey(e: KeyboardEvent): void { if (e.key === 'Escape' && props.open) onClose() }
watch(() => props.open, (open) => {
  if (typeof document === 'undefined') return
  document.body.style.overflow = open ? 'hidden' : ''
  if (open) document.addEventListener('keydown', onKey)
  else document.removeEventListener('keydown', onKey)
}, { immediate: true })
onBeforeUnmount(() => {
  document.body.style.overflow = ''
  document.removeEventListener('keydown', onKey)
})
</script>

<template>
  <Teleport to="body">
    <AnimatePresence>
      <div v-if="open" class="fixed inset-0 z-50 flex">
        <motion.div
          :class="['absolute inset-0 backdrop-blur-sm bg-black/40', backdropClassName]"
          :initial="{ opacity: 0 }" :animate="{ opacity: 1 }" :exit="{ opacity: 0 }"
          @click="onClose"
        />
        <motion.div
          :class="['absolute top-0 h-full', side === 'right' ? 'right-0' : 'left-0', sizeMap[size], 'bg-white dark:bg-neutral-900 shadow-2xl flex flex-col', panelClassName]"
          :initial="{ x: xFrom }" :animate="{ x: 0 }" :exit="{ x: xFrom }"
          :transition="{ type: 'spring', stiffness: 350, damping: 35 }"
        >
          <slot v-if="slots.header" name="header" :on-close="onClose" />
          <div v-else-if="title || showClose" class="flex items-start justify-between px-6 py-5 border-b border-neutral-100 dark:border-neutral-800">
            <div>
              <h2 v-if="title" class="text-base font-semibold text-neutral-900 dark:text-white">{{ title }}</h2>
              <p v-if="description" class="mt-0.5 text-sm text-neutral-500">{{ description }}</p>
            </div>
            <button v-if="showClose" type="button" class="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-600 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors" @click="onClose">
              <X :size="18" />
            </button>
          </div>
          <div :class="['flex-1 overflow-y-auto px-6 py-5', bodyClassName]">
            <slot />
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  </Teleport>
</template>

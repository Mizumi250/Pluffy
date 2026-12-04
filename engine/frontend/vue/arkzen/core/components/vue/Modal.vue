<!--
  ARKZEN ENGINE — Modal (Vue). Port of web-core Modal.
  Open state: :open="show" @close="show = false"  (or v-model:open="show").
  Tier 2 props: title, description, size, showClose, closeOnBackdrop,
    borderRadius, backdrop, animation (defaults from web:config modal.*).
  Tier 3 slots: header { onClose }, footer { onClose }; panelClassName,
    backdropClassName, className. Scroll lock and Escape are handled.
-->
<script setup lang="ts">
import { computed, watch, onBeforeUnmount } from 'vue'
import { motion, AnimatePresence } from 'motion-v'
import { X } from 'lucide-vue-next'
import { useArkzenConfig } from '../../lib/config'

export interface ModalProps {
  open:               boolean
  title?:             string
  description?:       string
  size?:              'sm' | 'md' | 'lg' | 'xl' | 'full'
  showClose?:         boolean
  closeOnBackdrop?:   boolean
  borderRadius?:      string
  backdrop?:          'blur' | 'dark' | 'none'
  animation?:         'fadeScale' | 'slideUp' | 'slideDown' | 'fade'
  panelClassName?:    string
  backdropClassName?: string
  className?:         string
}
const props = withDefaults(defineProps<ModalProps>(), {
  size: 'md', showClose: true, closeOnBackdrop: true,
  borderRadius: undefined, backdrop: undefined, animation: undefined,
  panelClassName: '', backdropClassName: '', className: '',
})
const emit = defineEmits<{ (e: 'close'): void; (e: 'update:open', v: boolean): void }>()
const slots = defineSlots<{
  default?: () => unknown
  header?: (p: { onClose: () => void }) => unknown
  footer?: (p: { onClose: () => void }) => unknown
}>()

const config = useArkzenConfig()
const onClose = () => { emit('close'); emit('update:open', false) }

const animations = {
  fadeScale: { initial: { opacity: 0, scale: 0.92, y: 8 }, animate: { opacity: 1, scale: 1, y: 0 }, exit: { opacity: 0, scale: 0.95, y: 4 } },
  slideUp:   { initial: { opacity: 0, y: 40 },  animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: 20 } },
  slideDown: { initial: { opacity: 0, y: -40 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -20 } },
  fade:      { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } },
}
const sizeMap = { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-lg', xl: 'max-w-2xl', full: 'max-w-full mx-4' }
const backdropMap = { blur: 'backdrop-blur-md bg-black/40', dark: 'bg-black/60', none: 'bg-transparent' }

const radius   = computed(() => props.borderRadius ?? config.value.modal?.borderRadius ?? '2xl')
const backdrop = computed(() => (props.backdrop ?? config.value.modal?.backdrop ?? 'blur') as keyof typeof backdropMap)
const variant  = computed(() => animations[(props.animation ?? config.value.modal?.animation ?? 'fadeScale') as keyof typeof animations] ?? animations.fadeScale)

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
      <div v-if="open" :class="['fixed inset-0 z-50 flex items-center justify-center p-4', className]">
        <motion.div
          :class="['absolute inset-0', backdropMap[backdrop] ?? backdropMap.blur, backdropClassName]"
          :initial="{ opacity: 0 }" :animate="{ opacity: 1 }" :exit="{ opacity: 0 }" :transition="{ duration: 0.2 }"
          @click="closeOnBackdrop && onClose()"
        />
        <motion.div
          :class="['relative w-full', sizeMap[size], 'bg-white dark:bg-neutral-900', `rounded-${radius}`, 'shadow-2xl ring-1 ring-black/5', panelClassName]"
          :variants="variant" initial="initial" animate="animate" exit="exit"
          :transition="{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }"
        >
          <slot v-if="slots.header" name="header" :on-close="onClose" />
          <div v-else-if="title || showClose" class="flex items-start justify-between px-6 pt-6 pb-4">
            <div>
              <h2 v-if="title" class="text-lg font-semibold text-neutral-900 dark:text-white leading-tight">{{ title }}</h2>
              <p v-if="description" class="mt-1 text-sm text-neutral-500 dark:text-neutral-400">{{ description }}</p>
            </div>
            <button v-if="showClose" type="button" class="ml-4 flex-shrink-0 p-1.5 rounded-lg text-neutral-400 hover:text-neutral-600 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors" @click="onClose">
              <X :size="18" />
            </button>
          </div>
          <div :class="['px-6', title || slots.header ? 'pb-6' : 'py-6']">
            <slot />
          </div>
          <div v-if="slots.footer" class="px-6 pb-6">
            <slot name="footer" :on-close="onClose" />
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  </Teleport>
</template>

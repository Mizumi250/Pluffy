<!--
  ARKZEN ENGINE — Dialog (Vue). Port of web-core Dialog (confirm dialog).
  :open, @confirm, @cancel. Props: title, description, confirmLabel,
  cancelLabel, variant, size, animation (size/animation default from
  web:config dialog.*), panelClassName.
  Slots: icon, content { title, description }, actions { onConfirm, onCancel }.
-->
<script setup lang="ts">
import { computed } from 'vue'
import { motion, AnimatePresence } from 'motion-v'
import { AlertTriangle, Trash2, Info, CheckCircle } from 'lucide-vue-next'
import { useArkzenConfig } from '../../lib/config'

export interface DialogProps {
  open:           boolean
  title:          string
  description?:   string
  confirmLabel?:  string
  cancelLabel?:   string
  variant?:       'danger' | 'warning' | 'info' | 'success'
  size?:          'sm' | 'md'
  animation?:     'slideUp' | 'fadeScale'
  panelClassName?: string
}
const props = withDefaults(defineProps<DialogProps>(), {
  confirmLabel: 'Confirm', cancelLabel: 'Cancel', variant: 'danger',
  size: undefined, animation: undefined, panelClassName: '',
})
const emit = defineEmits<{ (e: 'confirm'): void; (e: 'cancel'): void }>()
const onConfirm = () => emit('confirm')
const onCancel = () => emit('cancel')
const config = useArkzenConfig()

const variants = {
  danger:  { icon: Trash2,        iconBg: 'bg-red-100 dark:bg-red-950',         iconColor: 'text-red-600 dark:text-red-400',         confirmBtn: 'bg-red-600 hover:bg-red-700 text-white' },
  warning: { icon: AlertTriangle, iconBg: 'bg-amber-100 dark:bg-amber-950',     iconColor: 'text-amber-600 dark:text-amber-400',     confirmBtn: 'bg-amber-600 hover:bg-amber-700 text-white' },
  info:    { icon: Info,          iconBg: 'bg-blue-100 dark:bg-blue-950',       iconColor: 'text-blue-600 dark:text-blue-400',       confirmBtn: 'bg-blue-600 hover:bg-blue-700 text-white' },
  success: { icon: CheckCircle,   iconBg: 'bg-emerald-100 dark:bg-emerald-950', iconColor: 'text-emerald-600 dark:text-emerald-400', confirmBtn: 'bg-emerald-600 hover:bg-emerald-700 text-white' },
}
const animations = {
  slideUp:   { initial: { opacity: 0, y: 32 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: 16 } },
  fadeScale: { initial: { opacity: 0, scale: 0.9 }, animate: { opacity: 1, scale: 1 }, exit: { opacity: 0, scale: 0.95 } },
}
const look = computed(() => variants[props.variant])
const anim = computed(() => animations[(props.animation ?? config.value.dialog?.animation ?? 'fadeScale') as keyof typeof animations] ?? animations.fadeScale)
const sizeClass = computed(() => (props.size ?? config.value.dialog?.size ?? 'sm') === 'sm' ? 'max-w-sm' : 'max-w-md')
</script>

<template>
  <Teleport to="body">
    <AnimatePresence>
      <div v-if="open" class="fixed inset-0 z-[60] flex items-center justify-center p-4">
        <motion.div
          class="absolute inset-0 backdrop-blur-sm bg-black/40"
          :initial="{ opacity: 0 }" :animate="{ opacity: 1 }" :exit="{ opacity: 0 }"
          @click="onCancel"
        />
        <motion.div
          :class="['relative w-full', sizeClass, 'bg-white dark:bg-neutral-900 rounded-2xl shadow-2xl ring-1 ring-black/5 p-6', panelClassName]"
          :variants="anim" initial="initial" animate="animate" exit="exit"
          :transition="{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }"
        >
          <slot name="icon">
            <div :class="['w-12 h-12 rounded-2xl flex items-center justify-center mb-4', look.iconBg]">
              <component :is="look.icon" :size="22" :class="look.iconColor" />
            </div>
          </slot>
          <slot name="content" :title="title" :description="description">
            <h3 class="text-base font-semibold text-neutral-900 dark:text-white mb-1">{{ title }}</h3>
            <p v-if="description" class="text-sm text-neutral-500 dark:text-neutral-400 leading-relaxed">{{ description }}</p>
          </slot>
          <slot name="actions" :on-confirm="onConfirm" :on-cancel="onCancel">
            <div class="flex gap-3 mt-6">
              <button type="button" class="flex-1 px-4 py-2.5 text-sm font-medium rounded-xl border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors" @click="onCancel">{{ cancelLabel }}</button>
              <button type="button" :class="['flex-1 px-4 py-2.5 text-sm font-medium rounded-xl transition-colors', look.confirmBtn]" @click="onConfirm">{{ confirmLabel }}</button>
            </div>
          </slot>
        </motion.div>
      </div>
    </AnimatePresence>
  </Teleport>
</template>

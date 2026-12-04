<!--
  ARKZEN ENGINE — ToastProvider (Vue). Port of web-core Toast.
  App.vue mounts it once; pages call useToast(). Wrapping content in
  <ToastProvider> (or <Toast>) works too: it renders its default slot.
  Props: position, defaultDuration (defaults from web:config toast.*).
  Slot "toast" { toast, onClose } replaces each toast (= renderToast).
-->
<script setup lang="ts">
import { computed, watchEffect, onBeforeUnmount } from 'vue'
import { motion, AnimatePresence } from 'motion-v'
import { CheckCircle, XCircle, AlertCircle, Info, X } from 'lucide-vue-next'
import { toastState, dismissToast, registerToastHost, unregisterToastHost, type ToastPosition } from '../../lib/toast'
import { useArkzenConfig } from '../../lib/config'

const props = defineProps<{ position?: ToastPosition; defaultDuration?: number }>()
const hostId = registerToastHost()
onBeforeUnmount(() => unregisterToastHost(hostId))
const isHost = computed(() => toastState.hosts[toastState.hosts.length - 1] === hostId)
const config = useArkzenConfig()

watchEffect(() => { if (props.defaultDuration !== undefined) toastState.providerDuration = props.defaultDuration })

const position = computed<ToastPosition>(() => props.position ?? (config.value.toast?.position as ToastPosition | undefined) ?? 'top-right')
const positionMap: Record<ToastPosition, string> = {
  'top-right': 'top-4 right-4', 'top-left': 'top-4 left-4', 'top-center': 'top-4 left-1/2 -translate-x-1/2',
  'bottom-right': 'bottom-4 right-4', 'bottom-left': 'bottom-4 left-4',
}
const look = {
  success: { icon: CheckCircle, bg: 'bg-emerald-50 dark:bg-emerald-950', border: 'border-emerald-200 dark:border-emerald-800', text: 'text-emerald-800 dark:text-emerald-200', iconColor: 'text-emerald-500' },
  error:   { icon: XCircle,     bg: 'bg-red-50 dark:bg-red-950',         border: 'border-red-200 dark:border-red-800',         text: 'text-red-800 dark:text-red-200',         iconColor: 'text-red-500' },
  warning: { icon: AlertCircle, bg: 'bg-amber-50 dark:bg-amber-950',     border: 'border-amber-200 dark:border-amber-800',     text: 'text-amber-800 dark:text-amber-200',     iconColor: 'text-amber-500' },
  info:    { icon: Info,        bg: 'bg-blue-50 dark:bg-blue-950',       border: 'border-blue-200 dark:border-blue-800',       text: 'text-blue-800 dark:text-blue-200',       iconColor: 'text-blue-500' },
}
</script>

<template>
  <slot />
  <Teleport v-if="isHost" to="body">
    <div :class="['fixed z-[100] flex flex-col gap-2', positionMap[position]]">
      <AnimatePresence mode="popLayout">
        <template v-for="t in toastState.items" :key="t.id">
          <slot name="toast" :toast="t" :on-close="() => dismissToast(t.id)">
            <motion.div
              layout
              :initial="{ opacity: 0, y: -20, scale: 0.95 }"
              :animate="{ opacity: 1, y: 0, scale: 1 }"
              :exit="{ opacity: 0, scale: 0.9, transition: { duration: 0.15 } }"
              :transition="{ type: 'spring', stiffness: 400, damping: 30 }"
              :class="['flex items-start gap-3 w-80 px-4 py-3.5 rounded-xl border shadow-lg shadow-black/5', look[t.type].bg, look[t.type].border, config.toast?.style ?? '']"
            >
              <component :is="look[t.type].icon" :size="18" :class="['flex-shrink-0 mt-0.5', look[t.type].iconColor]" />
              <p :class="['flex-1 text-sm font-medium leading-snug', look[t.type].text]">{{ t.message }}</p>
              <button type="button" :class="['flex-shrink-0 mt-0.5 opacity-60 hover:opacity-100 transition-opacity', look[t.type].text]" @click="dismissToast(t.id)">
                <X :size="14" />
              </button>
            </motion.div>
          </slot>
        </template>
      </AnimatePresence>
    </div>
  </Teleport>
</template>

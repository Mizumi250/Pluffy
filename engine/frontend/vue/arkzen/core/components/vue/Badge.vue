<!-- ARKZEN ENGINE — Badge (Vue). Port of web-core utils Badge. Slot "content" = renderContent. -->
<script setup lang="ts">
import { computed } from 'vue'

export interface BadgeProps {
  label:    string
  variant?: 'default' | 'success' | 'error' | 'warning' | 'info' | 'neutral'
  size?:    'sm' | 'md'
  dot?:     boolean
}
const props = withDefaults(defineProps<BadgeProps>(), { variant: 'default', size: 'sm', dot: false })

const variants = {
  default: 'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300',
  success: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  error:   'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300',
  warning: 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  info:    'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  neutral: 'bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400',
}
const dots = {
  default: 'bg-neutral-400', success: 'bg-emerald-500', error: 'bg-red-500',
  warning: 'bg-amber-500', info: 'bg-blue-500', neutral: 'bg-neutral-400',
}
const cls = computed(() => `inline-flex items-center gap-1.5 font-medium rounded-full ${props.size === 'sm' ? 'text-xs px-2 py-0.5' : 'text-sm px-3 py-1'} ${variants[props.variant]}`)
</script>

<template>
  <span :class="cls">
    <span v-if="dot" :class="['w-1.5 h-1.5 rounded-full', dots[variant]]" />
    <slot name="content" :label="label">{{ label }}</slot>
  </span>
</template>

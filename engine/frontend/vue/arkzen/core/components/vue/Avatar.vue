<!-- ARKZEN ENGINE — Avatar (Vue). Port of web-core utils Avatar. Slot "fallback" = renderFallback. -->
<script setup lang="ts">
import { computed, useSlots } from 'vue'

export interface AvatarProps {
  name?: string
  src?:  string
  size?: 'sm' | 'md' | 'lg' | 'xl'
}
const props = withDefaults(defineProps<AvatarProps>(), { size: 'md' })
const slots = useSlots()

const sizes  = { sm: 'w-7 h-7 text-xs', md: 'w-9 h-9 text-sm', lg: 'w-12 h-12 text-base', xl: 'w-16 h-16 text-lg' }
const colors = ['bg-violet-100 text-violet-700', 'bg-blue-100 text-blue-700', 'bg-emerald-100 text-emerald-700', 'bg-amber-100 text-amber-700', 'bg-rose-100 text-rose-700']
const initials = computed(() => props.name ? props.name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase() : '?')
const color = computed(() => colors[props.name ? props.name.charCodeAt(0) % colors.length : 0])
</script>

<template>
  <img v-if="src" :src="src" :alt="name" :class="[sizes[size], 'rounded-full object-cover ring-2 ring-white dark:ring-neutral-900']" />
  <slot v-else-if="slots.fallback" name="fallback" :initials="initials" />
  <div v-else :class="[sizes[size], 'rounded-full flex items-center justify-center font-semibold ring-2 ring-white dark:ring-neutral-900', color]">
    {{ initials }}
  </div>
</template>

<!-- ARKZEN ENGINE — Breadcrumb (Vue). Slots: item { item, index, isLast }, separator.
     separator default comes from web:config breadcrumb.separator. -->
<script setup lang="ts">
import { computed } from 'vue'
import { Home } from 'lucide-vue-next'
import { Link } from '../../adapters/Link'
import { useArkzenConfig } from '../../lib/config'

export interface BreadcrumbItem { label: string; href?: string }
export interface BreadcrumbProps {
  items:      BreadcrumbItem[]
  separator?: '/' | '>' | '→'
  showHome?:  boolean
}
const props = withDefaults(defineProps<BreadcrumbProps>(), { separator: undefined, showHome: true })
const config = useArkzenConfig()
const sep = computed(() => props.separator ?? config.value.breadcrumb?.separator ?? '/')
const all = computed<BreadcrumbItem[]>(() => props.showHome ? [{ label: 'Home', href: '/' }, ...props.items] : props.items)
</script>

<template>
  <nav :class="['flex items-center gap-1.5 text-sm', config.breadcrumb?.style ?? '']">
    <template v-for="(item, idx) in all" :key="idx">
      <slot v-if="idx > 0" name="separator">
        <span class="text-neutral-300 dark:text-neutral-600 select-none">{{ sep }}</span>
      </slot>
      <slot name="item" :item="item" :index="idx" :is-last="idx === all.length - 1">
        <Link v-if="item.href && idx !== all.length - 1" :href="item.href" class="text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100 transition-colors">
          <Home v-if="idx === 0 && showHome" :size="14" />
          <template v-else>{{ item.label }}</template>
        </Link>
        <span v-else class="text-neutral-900 dark:text-neutral-100 font-medium">{{ item.label }}</span>
      </slot>
    </template>
  </nav>
</template>

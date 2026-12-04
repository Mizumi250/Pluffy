<!-- ARKZEN ENGINE — Pagination (Vue).
     Props currentPage/lastPage/total/showCount; emits page-change (or pass onPageChange).
     Slots: page-button { page, isActive, onClick }, controls { prev, next, canPrev, canNext }. -->
<script setup lang="ts">
import { computed } from 'vue'
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'

export interface PaginationProps {
  currentPage: number
  lastPage:    number
  showCount?:  boolean
  total?:      number
}
const props = withDefaults(defineProps<PaginationProps>(), { showCount: true })
const emit = defineEmits<{ (e: 'page-change', page: number): void }>()
const go = (p: number) => emit('page-change', p)

const pages = computed<(number | '...')[]>(() => {
  const { currentPage, lastPage } = props
  const out: (number | '...')[] = []
  if (lastPage <= 7) {
    for (let i = 1; i <= lastPage; i++) out.push(i)
  } else {
    out.push(1)
    if (currentPage > 3) out.push('...')
    for (let i = Math.max(2, currentPage - 1); i <= Math.min(lastPage - 1, currentPage + 1); i++) out.push(i)
    if (currentPage < lastPage - 2) out.push('...')
    out.push(lastPage)
  }
  return out
})
</script>

<template>
  <div v-if="lastPage > 1" class="flex items-center justify-between">
    <p v-if="showCount && total != null" class="text-sm text-neutral-500">Page {{ currentPage }} of {{ lastPage }} · {{ total }} total</p>
    <div class="flex items-center gap-1 ml-auto">
      <slot name="controls" :prev="() => go(currentPage - 1)" :next="() => go(currentPage + 1)" :can-prev="currentPage > 1" :can-next="currentPage < lastPage">
        <button type="button" :disabled="currentPage === 1" class="p-2 rounded-lg text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-30 disabled:cursor-not-allowed transition-colors" @click="go(currentPage - 1)">
          <ChevronLeft :size="16" />
        </button>
        <template v-for="(page, idx) in pages" :key="idx">
          <slot name="page-button" :page="page" :is-active="page === currentPage" :on-click="() => typeof page === 'number' && go(page)">
            <span v-if="page === '...'" class="px-2 text-neutral-400 text-sm">…</span>
            <button v-else type="button" :class="['w-8 h-8 rounded-lg text-sm font-medium transition-colors', currentPage === page ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900' : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800']" @click="go(page)">
              {{ page }}
            </button>
          </slot>
        </template>
        <button type="button" :disabled="currentPage === lastPage" class="p-2 rounded-lg text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-30 disabled:cursor-not-allowed transition-colors" @click="go(currentPage + 1)">
          <ChevronRight :size="16" />
        </button>
      </slot>
    </div>
  </div>
</template>

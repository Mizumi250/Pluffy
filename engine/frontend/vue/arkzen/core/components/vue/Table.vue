<!--
  ARKZEN ENGINE — Table (Vue). Port of web-core Table v2.0.
  Props: columns, data, loading, striped, hoverable, border (defaults from
  web:config table.*), sortKey, sortDir, emptyTitle, emptyDescription, rowKey,
  searchable, searchPlaceholder, columnToggles, filterable, className,
  tableClassName, headerClassName. Emits "sort" (key) — or pass onSort.
  Column `render(value, row)` may return a string or a VNode (h(...)).
  Slots (= React render props): row { row, index }, head, empty, skeleton,
  toolbar, and per-cell "cell-<key>" { value, row }.
-->
<script setup lang="ts" generic="T extends Record<string, any>">
import { ref, computed, h, type VNodeChild } from 'vue'
import { ChevronUp, ChevronDown, ChevronsUpDown, SlidersHorizontal, Search, X } from 'lucide-vue-next'
import { motion, AnimatePresence } from 'motion-v'
import EmptyState from './EmptyState.vue'
import { useArkzenConfig } from '../../lib/config'

export interface TableColumn<R> {
  key:         keyof R | string
  label:       string
  sortable?:   boolean
  filterable?: boolean
  render?:     (value: unknown, row: R) => VNodeChild
  width?:      string
  align?:      'left' | 'center' | 'right'
  hidden?:     boolean
}

const props = withDefaults(defineProps<{
  columns:            TableColumn<T>[]
  data:               T[]
  loading?:           boolean
  striped?:           boolean
  hoverable?:         boolean
  border?:            'full' | 'row' | 'none'
  sortKey?:           string
  sortDir?:           'asc' | 'desc'
  emptyTitle?:        string
  emptyDescription?:  string
  rowKey?:            keyof T
  searchable?:        boolean
  searchPlaceholder?: string
  columnToggles?:     boolean
  filterable?:        boolean
  className?:         string
  tableClassName?:    string
  headerClassName?:   string
}>(), {
  loading: false, striped: undefined, hoverable: undefined, border: undefined,
  emptyTitle: 'No data', emptyDescription: 'Nothing to show here yet.',
  searchable: false, searchPlaceholder: 'Search...', columnToggles: false, filterable: false,
  className: '', tableClassName: '', headerClassName: '',
})
const emit = defineEmits<{ (e: 'sort', key: string): void }>()
const config = useArkzenConfig()

const striped   = computed(() => props.striped ?? config.value.table?.striped ?? true)
const hoverable = computed(() => props.hoverable ?? config.value.table?.hoverable ?? true)
const border    = computed(() => props.border ?? (config.value.table?.border as 'full' | 'row' | 'none' | undefined) ?? 'row')

const search = ref('')
const columnFilters = ref<Record<string, string>>({})
const hidden = ref<Set<string>>(new Set(props.columns.filter(c => c.hidden).map(c => String(c.key))))
const showToggle = ref(false)

const visible = computed(() => props.columns.filter(c => !hidden.value.has(String(c.key))))

const getValue = (row: T, key: string): unknown =>
  key.split('.').reduce<unknown>((acc, k) => (acc && typeof acc === 'object' ? (acc as Record<string, unknown>)[k] : undefined), row)

const filtered = computed(() => {
  let result = [...props.data]
  if (search.value.trim()) {
    const q = search.value.toLowerCase()
    result = result.filter(row => Object.values(row).some(v => String(v ?? '').toLowerCase().includes(q)))
  }
  for (const [key, val] of Object.entries(columnFilters.value)) {
    if (!val.trim()) continue
    const q = val.toLowerCase()
    result = result.filter(row => String(row[key] ?? '').toLowerCase().includes(q))
  }
  return result
})

function toggleColumn(key: string): void {
  const next = new Set(hidden.value)
  if (next.has(key)) next.delete(key); else next.add(key)
  hidden.value = next
}
function clearFilter(key: string): void {
  const n = { ...columnFilters.value }; delete n[key]; columnFilters.value = n
}
function setFilter(key: string, v: string): void {
  columnFilters.value = { ...columnFilters.value, [key]: v }
}
const alignText = (a?: string) => a === 'center' ? 'text-center' : a === 'right' ? 'text-right' : 'text-left'
const alignFlex = (a?: string) => a === 'center' ? 'justify-center' : a === 'right' ? 'justify-end' : ''
const keyOf = (row: T, idx: number) => props.rowKey ? String(row[props.rowKey]) : idx

// Renders a column's render() result (string or VNode)
const Cell = (p: { col: TableColumn<T>; row: T }) => {
  const value = getValue(p.row, String(p.col.key))
  if (p.col.render) return p.col.render(value, p.row) as any
  return h('span', String(value ?? '—'))
}
</script>

<template>
  <div :class="['w-full space-y-3', className]">
    <slot name="toolbar">
      <div v-if="searchable || columnToggles" class="flex items-center justify-between gap-3 flex-wrap">
        <div v-if="searchable" class="relative flex-1 min-w-48 max-w-xs">
          <Search :size="15" class="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input v-model="search" type="text" :placeholder="searchPlaceholder" class="arkzen-input pl-9 pr-8 py-2 text-sm w-full" />
          <button v-if="search" type="button" class="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600" @click="search = ''">
            <X :size="13" />
          </button>
        </div>
        <div v-if="columnToggles" class="relative">
          <button type="button" class="flex items-center gap-2 px-3 py-2 rounded-xl text-sm text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors border border-neutral-200 dark:border-neutral-700" @click="showToggle = !showToggle">
            <SlidersHorizontal :size="14" />
            Columns
            <span v-if="hidden.size > 0" class="w-4 h-4 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs flex items-center justify-center font-semibold">{{ hidden.size }}</span>
          </button>
          <AnimatePresence>
            <motion.div
              v-if="showToggle"
              :initial="{ opacity: 0, y: -8, scale: 0.96 }" :animate="{ opacity: 1, y: 0, scale: 1 }" :exit="{ opacity: 0, y: -8, scale: 0.96 }" :transition="{ duration: 0.15 }"
              class="absolute right-0 top-full mt-2 z-20 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-lg p-2 min-w-40"
            >
              <label v-for="col in columns" :key="String(col.key)" class="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer text-sm text-neutral-700 dark:text-neutral-300">
                <input type="checkbox" :checked="!hidden.has(String(col.key))" class="w-3.5 h-3.5 rounded accent-neutral-900" @change="toggleColumn(String(col.key))" />
                {{ col.label }}
              </label>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </slot>

    <div :class="['w-full overflow-x-auto rounded-xl', border === 'full' ? 'border border-neutral-200 dark:border-neutral-800' : '']">
      <table :class="['w-full text-sm', tableClassName]">
        <thead>
          <slot name="head">
            <tr class="border-b border-neutral-200 dark:border-neutral-800">
              <th
                v-for="col in visible" :key="String(col.key)"
                :style="col.width ? { width: col.width } : undefined"
                :class="['px-4 py-3 text-xs font-medium text-neutral-500 dark:text-neutral-400', alignText(col.align), col.sortable ? 'cursor-pointer select-none hover:text-neutral-900 dark:hover:text-neutral-100' : '', headerClassName]"
                @click="col.sortable && emit('sort', String(col.key))"
              >
                <div :class="['flex items-center gap-1', alignFlex(col.align)]">
                  {{ col.label }}
                  <template v-if="col.sortable">
                    <ChevronsUpDown v-if="String(col.key) !== sortKey" :size="14" class="text-neutral-300" />
                    <ChevronUp v-else-if="sortDir === 'asc'" :size="14" class="text-neutral-700 dark:text-neutral-300" />
                    <ChevronDown v-else :size="14" class="text-neutral-700 dark:text-neutral-300" />
                  </template>
                </div>
              </th>
            </tr>
            <tr v-if="filterable && visible.some(c => c.filterable !== false)" class="border-b border-neutral-100 dark:border-neutral-800/60 bg-neutral-50/50 dark:bg-neutral-900/50">
              <td v-for="col in visible" :key="String(col.key)" class="px-2 py-1.5">
                <div v-if="col.filterable !== false" class="relative">
                  <input
                    type="text" :value="columnFilters[String(col.key)] ?? ''" :placeholder="`Filter ${col.label.toLowerCase()}...`"
                    class="w-full text-xs px-2.5 py-1.5 pr-6 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 placeholder-neutral-300 focus:outline-none focus:border-neutral-400"
                    @input="setFilter(String(col.key), ($event.target as HTMLInputElement).value)"
                  />
                  <button v-if="columnFilters[String(col.key)]" type="button" class="absolute right-1.5 top-1/2 -translate-y-1/2 text-neutral-300 hover:text-neutral-500" @click="clearFilter(String(col.key))">
                    <X :size="11" />
                  </button>
                </div>
              </td>
            </tr>
          </slot>
        </thead>
        <tbody>
          <template v-if="loading">
            <slot name="skeleton">
              <tr v-for="i in 5" :key="i">
                <td v-for="c in visible.length" :key="c" class="px-4 py-3"><div class="h-4 bg-neutral-100 dark:bg-neutral-800 rounded animate-pulse" /></td>
              </tr>
            </slot>
          </template>
          <tr v-else-if="filtered.length === 0">
            <td :colspan="visible.length" class="py-16">
              <slot name="empty"><EmptyState :title="emptyTitle" :description="emptyDescription" /></slot>
            </td>
          </tr>
          <template v-else>
            <template v-for="(row, rowIdx) in filtered" :key="keyOf(row, rowIdx)">
              <slot name="row" :row="row" :index="rowIdx">
                <tr :class="['border-b border-neutral-100 dark:border-neutral-800/60 last:border-0', striped && rowIdx % 2 === 1 ? 'bg-neutral-50/50 dark:bg-neutral-800/20' : '', hoverable ? 'hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition-colors' : '']">
                  <td v-for="col in visible" :key="String(col.key)" :class="['px-4 py-3 text-neutral-700 dark:text-neutral-300', alignText(col.align)]">
                    <slot :name="`cell-${String(col.key)}`" :value="getValue(row, String(col.key))" :row="row">
                      <Cell :col="col" :row="row" />
                    </slot>
                  </td>
                </tr>
              </slot>
            </template>
          </template>
        </tbody>
      </table>
    </div>
  </div>
</template>

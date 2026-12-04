<!--
  ARKZEN ENGINE — SortableList (Vue). Port of web-core SortableList.
  Pointer-events drag-and-drop (mouse + touch), no DnD library.
    <SortableList v-model:items="tasks" :key-extractor="t => t.id">
      <template #item="{ item, isDragging }"><TaskCard :task="item" /></template>
    </SortableList>
  Emits "reorder" (newItems) and "update:items" (for v-model:items).
-->
<script setup lang="ts" generic="T">
import { ref } from 'vue'
import { motion, AnimatePresence } from 'motion-v'
import { GripVertical } from 'lucide-vue-next'

const props = withDefaults(defineProps<{
  items:          T[]
  keyExtractor:   (item: T) => string | number
  handle?:        boolean
  direction?:     'vertical' | 'horizontal'
  className?:     string
  itemClassName?: string
  disabled?:      boolean
}>(), { handle: true, direction: 'vertical', className: '', itemClassName: '', disabled: false })
const emit = defineEmits<{ (e: 'reorder', items: T[]): void; (e: 'update:items', items: T[]): void }>()
defineSlots<{ item(props: { item: T; index: number; isDragging: boolean; isOver: boolean }): unknown }>()

const draggingIdx = ref<number | null>(null)
const overIdx = ref<number | null>(null)

function onPointerDown(e: PointerEvent, idx: number): void {
  if (props.disabled) return
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  draggingIdx.value = idx
  overIdx.value = idx
}

// With pointer capture the other items get no pointerenter, so find the
// item under the pointer from its coordinates.
function onPointerMove(e: PointerEvent): void {
  if (draggingIdx.value === null) return
  const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-sortable-index]') as HTMLElement | null
  if (el) overIdx.value = Number(el.dataset.sortableIndex)
}

function onPointerUp(): void {
  const from = draggingIdx.value, to = overIdx.value
  draggingIdx.value = null
  overIdx.value = null
  if (from === null || to === null || from === to) return
  const next = [...props.items]
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved)
  emit('reorder', next)
  emit('update:items', next)
}
</script>

<template>
  <div :class="[direction === 'horizontal' ? 'flex flex-row flex-wrap gap-3' : 'flex flex-col gap-2', className]">
    <AnimatePresence :initial="false">
      <motion.div
        v-for="(item, idx) in items" :key="keyExtractor(item)"
        layout
        :data-sortable-index="idx"
        :initial="{ opacity: 0, scale: 0.97 }"
        :animate="{
          opacity: draggingIdx === idx ? 0.5 : 1,
          scale: draggingIdx === idx ? 1.02 : 1,
          boxShadow: draggingIdx === idx ? '0 8px 30px rgba(0,0,0,0.12)' : '0 0 0 rgba(0,0,0,0)',
          zIndex: draggingIdx === idx ? 50 : 0,
        }"
        :exit="{ opacity: 0, scale: 0.97 }"
        :transition="{ type: 'spring', stiffness: 400, damping: 30 }"
        :class="['relative select-none', overIdx === idx && draggingIdx !== null && draggingIdx !== idx ? 'ring-2 ring-neutral-900 dark:ring-white ring-offset-2 rounded-xl' : '', itemClassName]"
      >
        <div class="flex items-start gap-2">
          <div
            v-if="handle && !disabled"
            class="flex-shrink-0 mt-1 cursor-grab active:cursor-grabbing text-neutral-300 hover:text-neutral-500 dark:hover:text-neutral-400 transition-colors touch-none"
            @pointerdown="onPointerDown($event, idx)" @pointermove="onPointerMove" @pointerup="onPointerUp" @pointercancel="onPointerUp"
          >
            <GripVertical :size="16" />
          </div>
          <div
            class="flex-1 min-w-0"
            v-on="!handle && !disabled ? { pointerdown: (e: PointerEvent) => onPointerDown(e, idx), pointermove: onPointerMove, pointerup: onPointerUp, pointercancel: onPointerUp } : {}"
          >
            <slot name="item" :item="item" :index="idx" :is-dragging="draggingIdx === idx" :is-over="overIdx === idx" />
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  </div>
</template>

<!--
  ARKZEN ENGINE — SortableList (Svelte). Port of web-core SortableList.
  Pointer-events drag-and-drop (mouse + touch), no DnD library.
    <SortableList bind:items={tasks} keyExtractor={t => t.id}>
      {#snippet item({ item, isDragging })}<TaskCard task={item} />{/snippet}
    </SortableList>
  Calls onReorder(newItems); bind:items updates the bound array.
-->
<script lang="ts" generics="T">
  import type { Snippet } from 'svelte'
  import { flip } from 'svelte/animate'
  import { GripVertical } from '@lucide/svelte'

  interface Props {
    items:          T[]
    keyExtractor:   (item: T) => string | number
    handle?:        boolean
    direction?:     'vertical' | 'horizontal'
    className?:     string
    itemClassName?: string
    disabled?:      boolean
    onReorder?:     (items: T[]) => void
    item:           Snippet<[{ item: T; index: number; isDragging: boolean; isOver: boolean }]>
  }
  let {
    items = $bindable(), keyExtractor, handle = true, direction = 'vertical', className = '',
    itemClassName = '', disabled = false, onReorder, item: itemSnippet,
  }: Props = $props()

  let draggingIdx = $state<number | null>(null)
  let overIdx = $state<number | null>(null)

  function onPointerDown(e: PointerEvent, idx: number): void {
    if (disabled) return
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    draggingIdx = idx
    overIdx = idx
  }

  // With pointer capture the other items get no pointerenter, so find the
  // item under the pointer from its coordinates.
  function onPointerMove(e: PointerEvent): void {
    if (draggingIdx === null) return
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-sortable-index]') as HTMLElement | null
    if (el) overIdx = Number(el.dataset.sortableIndex)
  }

  function onPointerUp(): void {
    const from = draggingIdx, to = overIdx
    draggingIdx = null
    overIdx = null
    if (from === null || to === null || from === to) return
    const next = [...items]
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved)
    items = next
    onReorder?.(next)
  }
</script>

<div class={[direction === 'horizontal' ? 'flex flex-row flex-wrap gap-3' : 'flex flex-col gap-2', className]}>
  {#each items as it, idx (keyExtractor(it))}
    <div
      animate:flip={{ duration: 200 }}
      data-sortable-index={idx}
      class={['relative select-none transition-all duration-150', overIdx === idx && draggingIdx !== null && draggingIdx !== idx ? 'ring-2 ring-neutral-900 dark:ring-white ring-offset-2 rounded-xl' : '', itemClassName]}
      style={draggingIdx === idx ? 'opacity: 0.5; transform: scale(1.02); box-shadow: 0 8px 30px rgba(0,0,0,0.12); z-index: 50;' : ''}
    >
      <div class="flex items-start gap-2">
        {#if handle && !disabled}
          <div
            class="flex-shrink-0 mt-1 cursor-grab active:cursor-grabbing text-neutral-300 hover:text-neutral-500 dark:hover:text-neutral-400 transition-colors touch-none"
            role="button" tabindex="-1" aria-label="Drag to reorder"
            onpointerdown={(e) => onPointerDown(e, idx)} onpointermove={onPointerMove} onpointerup={onPointerUp} onpointercancel={onPointerUp}
          >
            <GripVertical size={16} />
          </div>
          <div class="flex-1 min-w-0">
            {@render itemSnippet({ item: it, index: idx, isDragging: draggingIdx === idx, isOver: overIdx === idx })}
          </div>
        {:else}
          <div
            class="flex-1 min-w-0" role="listitem"
            onpointerdown={(e) => { if (!disabled) onPointerDown(e, idx) }} onpointermove={onPointerMove} onpointerup={onPointerUp} onpointercancel={onPointerUp}
          >
            {@render itemSnippet({ item: it, index: idx, isDragging: draggingIdx === idx, isOver: overIdx === idx })}
          </div>
        {/if}
      </div>
    </div>
  {/each}
</div>

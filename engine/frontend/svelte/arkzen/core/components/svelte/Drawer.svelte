<!--
  ARKZEN ENGINE — Drawer (Svelte). Port of web-core Drawer.
  open + onClose (or bind:open). Props: title, description, side, size,
  showClose, panelClassName, bodyClassName, backdropClassName.
  Snippet header({ onClose }) replaces the header. Scroll lock + Escape handled.
-->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import { fade, fly } from 'svelte/transition'
  import { X } from '@lucide/svelte'
  import { portal } from '../../lib/portal'

  interface Props {
    open:               boolean
    title?:             string
    description?:       string
    side?:              'left' | 'right'
    size?:              'sm' | 'md' | 'lg' | 'full'
    showClose?:         boolean
    panelClassName?:    string
    bodyClassName?:     string
    backdropClassName?: string
    onClose?:           () => void
    children?:          Snippet
    header?:            Snippet<[{ onClose: () => void }]>
  }
  let {
    open = $bindable(false), title, description, side = 'right', size = 'md', showClose = true,
    panelClassName = '', bodyClassName = '', backdropClassName = '', onClose: onCloseProp, children, header,
  }: Props = $props()
  const onClose = () => { onCloseProp?.(); open = false }

  const sizeMap = { sm: 'w-72', md: 'w-96', lg: 'w-[480px]', full: 'w-screen' }
  const flyX = $derived(side === 'right' ? 480 : -480)

  function onKey(e: KeyboardEvent): void { if (e.key === 'Escape' && open) onClose() }
  $effect(() => {
    if (typeof document === 'undefined') return
    document.body.style.overflow = open ? 'hidden' : ''
    if (open) document.addEventListener('keydown', onKey)
    else document.removeEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      document.removeEventListener('keydown', onKey)
    }
  })
</script>

{#if open}
  <div use:portal class="fixed inset-0 z-50 flex">
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class={['absolute inset-0 backdrop-blur-sm bg-black/40', backdropClassName]} transition:fade={{ duration: 200 }} onclick={onClose}></div>
    <div
      role="dialog" aria-modal="true"
      class={['absolute top-0 h-full', side === 'right' ? 'right-0' : 'left-0', sizeMap[size], 'bg-white dark:bg-neutral-900 shadow-2xl flex flex-col', panelClassName]}
      transition:fly={{ x: flyX, duration: 280, opacity: 1 }}
    >
      {#if header}
        {@render header({ onClose })}
      {:else if title || showClose}
        <div class="flex items-start justify-between px-6 py-5 border-b border-neutral-100 dark:border-neutral-800">
          <div>
            {#if title}<h2 class="text-base font-semibold text-neutral-900 dark:text-white">{title}</h2>{/if}
            {#if description}<p class="mt-0.5 text-sm text-neutral-500">{description}</p>{/if}
          </div>
          {#if showClose}
            <button type="button" aria-label="Close" class="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-600 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors" onclick={onClose}>
              <X size={18} />
            </button>
          {/if}
        </div>
      {/if}
      <div class={['flex-1 overflow-y-auto px-6 py-5', bodyClassName]}>
        {@render children?.()}
      </div>
    </div>
  </div>
{/if}

<!--
  ARKZEN ENGINE — Modal (Svelte). Port of web-core Modal.
  Open state: open={show} onClose={() => (show = false)}  (or bind:open={show}).
  Tier 2 props: title, description, size, showClose, closeOnBackdrop,
    borderRadius, backdrop, animation (defaults from web:config modal.*).
  Tier 3 snippets: header({ onClose }), footer({ onClose }); panelClassName,
    backdropClassName, className. Scroll lock and Escape are handled.
-->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import { fade } from 'svelte/transition'
  import { X } from '@lucide/svelte'
  import { useArkzenConfig } from '../../lib/config.svelte'
  import { portal } from '../../lib/portal'
  import { pose } from '../../lib/motion'

  interface Props {
    open:               boolean
    title?:             string
    description?:       string
    size?:              'sm' | 'md' | 'lg' | 'xl' | 'full'
    showClose?:         boolean
    closeOnBackdrop?:   boolean
    borderRadius?:      string
    backdrop?:          'blur' | 'dark' | 'none'
    animation?:         'fadeScale' | 'slideUp' | 'slideDown' | 'fade'
    panelClassName?:    string
    backdropClassName?: string
    className?:         string
    onClose?:           () => void
    children?:          Snippet
    header?:            Snippet<[{ onClose: () => void }]>
    footer?:            Snippet<[{ onClose: () => void }]>
  }
  let {
    open = $bindable(false), title, description, size = 'md', showClose = true, closeOnBackdrop = true,
    borderRadius, backdrop, animation, panelClassName = '', backdropClassName = '', className = '',
    onClose: onCloseProp, children, header, footer,
  }: Props = $props()

  const config = useArkzenConfig()
  const onClose = () => { onCloseProp?.(); open = false }

  const animations = {
    fadeScale: { initial: { opacity: 0, scale: 0.92, y: 8 }, exit: { opacity: 0, scale: 0.95, y: 4 } },
    slideUp:   { initial: { opacity: 0, y: 40 },  exit: { opacity: 0, y: 20 } },
    slideDown: { initial: { opacity: 0, y: -40 }, exit: { opacity: 0, y: -20 } },
    fade:      { initial: { opacity: 0 }, exit: { opacity: 0 } },
  }
  const sizeMap = { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-lg', xl: 'max-w-2xl', full: 'max-w-full mx-4' }
  const backdropMap = { blur: 'backdrop-blur-md bg-black/40', dark: 'bg-black/60', none: 'bg-transparent' }

  const radius   = $derived(borderRadius ?? config.value.modal?.borderRadius ?? '2xl')
  const backdropKey = $derived((backdrop ?? config.value.modal?.backdrop ?? 'blur') as keyof typeof backdropMap)
  const variant  = $derived(animations[(animation ?? config.value.modal?.animation ?? 'fadeScale') as keyof typeof animations] ?? animations.fadeScale)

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
  <div use:portal class={['fixed inset-0 z-50 flex items-center justify-center p-4', className]}>
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div
      class={['absolute inset-0', backdropMap[backdropKey] ?? backdropMap.blur, backdropClassName]}
      transition:fade={{ duration: 200 }}
      onclick={() => closeOnBackdrop && onClose()}
    ></div>
    <div
      role="dialog" aria-modal="true"
      class={['relative w-full', sizeMap[size], 'bg-white dark:bg-neutral-900', `rounded-${radius}`, 'shadow-2xl ring-1 ring-black/5', panelClassName]}
      in:pose={{ from: variant.initial, duration: 250 }} out:pose={{ from: variant.exit, duration: 180 }}
    >
      {#if header}
        {@render header({ onClose })}
      {:else if title || showClose}
        <div class="flex items-start justify-between px-6 pt-6 pb-4">
          <div>
            {#if title}<h2 class="text-lg font-semibold text-neutral-900 dark:text-white leading-tight">{title}</h2>{/if}
            {#if description}<p class="mt-1 text-sm text-neutral-500 dark:text-neutral-400">{description}</p>{/if}
          </div>
          {#if showClose}
            <button type="button" aria-label="Close" class="ml-4 flex-shrink-0 p-1.5 rounded-lg text-neutral-400 hover:text-neutral-600 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors" onclick={onClose}>
              <X size={18} />
            </button>
          {/if}
        </div>
      {/if}
      <div class={['px-6', title || header ? 'pb-6' : 'py-6']}>
        {@render children?.()}
      </div>
      {#if footer}
        <div class="px-6 pb-6">{@render footer({ onClose })}</div>
      {/if}
    </div>
  </div>
{/if}

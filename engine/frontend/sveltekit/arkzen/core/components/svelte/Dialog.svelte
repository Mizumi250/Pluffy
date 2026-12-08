<!--
  ARKZEN ENGINE — Dialog (Svelte). Port of web-core Dialog (confirm dialog).
  open, onConfirm, onCancel. Props: title, description, confirmLabel,
  cancelLabel, variant, size, animation (size/animation default from
  web:config dialog.*), panelClassName.
  Snippets: icon(), content({ title, description }), actions({ onConfirm, onCancel }).
-->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import { fade } from 'svelte/transition'
  import { AlertTriangle, Trash2, Info, CheckCircle } from '@lucide/svelte'
  import { useArkzenConfig } from '../../lib/config.svelte'
  import { portal } from '../../lib/portal'
  import { pose } from '../../lib/motion'

  interface Props {
    open:            boolean
    title:           string
    description?:    string
    confirmLabel?:   string
    cancelLabel?:    string
    variant?:        'danger' | 'warning' | 'info' | 'success'
    size?:           'sm' | 'md'
    animation?:      'slideUp' | 'fadeScale'
    panelClassName?: string
    onConfirm?:      () => void
    onCancel?:       () => void
    icon?:           Snippet
    content?:        Snippet<[{ title: string; description?: string }]>
    actions?:        Snippet<[{ onConfirm: () => void; onCancel: () => void }]>
  }
  let {
    open, title, description, confirmLabel = 'Confirm', cancelLabel = 'Cancel', variant = 'danger',
    size, animation, panelClassName = '', onConfirm: confirmProp, onCancel: cancelProp, icon, content, actions,
  }: Props = $props()
  const onConfirm = () => confirmProp?.()
  const onCancel = () => cancelProp?.()
  const config = useArkzenConfig()

  const variants = {
    danger:  { icon: Trash2,        iconBg: 'bg-red-100 dark:bg-red-950',         iconColor: 'text-red-600 dark:text-red-400',         confirmBtn: 'bg-red-600 hover:bg-red-700 text-white' },
    warning: { icon: AlertTriangle, iconBg: 'bg-amber-100 dark:bg-amber-950',     iconColor: 'text-amber-600 dark:text-amber-400',     confirmBtn: 'bg-amber-600 hover:bg-amber-700 text-white' },
    info:    { icon: Info,          iconBg: 'bg-blue-100 dark:bg-blue-950',       iconColor: 'text-blue-600 dark:text-blue-400',       confirmBtn: 'bg-blue-600 hover:bg-blue-700 text-white' },
    success: { icon: CheckCircle,   iconBg: 'bg-emerald-100 dark:bg-emerald-950', iconColor: 'text-emerald-600 dark:text-emerald-400', confirmBtn: 'bg-emerald-600 hover:bg-emerald-700 text-white' },
  }
  const animations = {
    slideUp:   { initial: { opacity: 0, y: 32 }, exit: { opacity: 0, y: 16 } },
    fadeScale: { initial: { opacity: 0, scale: 0.9 }, exit: { opacity: 0, scale: 0.95 } },
  }
  const look = $derived(variants[variant])
  const anim = $derived(animations[(animation ?? config.value.dialog?.animation ?? 'fadeScale') as keyof typeof animations] ?? animations.fadeScale)
  const sizeClass = $derived((size ?? config.value.dialog?.size ?? 'sm') === 'sm' ? 'max-w-sm' : 'max-w-md')
</script>

{#if open}
  <div use:portal class="fixed inset-0 z-[60] flex items-center justify-center p-4">
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="absolute inset-0 backdrop-blur-sm bg-black/40" transition:fade={{ duration: 200 }} onclick={onCancel}></div>
    <div
      role="alertdialog" aria-modal="true"
      class={['relative w-full', sizeClass, 'bg-white dark:bg-neutral-900 rounded-2xl shadow-2xl ring-1 ring-black/5 p-6', panelClassName]}
      in:pose={{ from: anim.initial, duration: 220 }} out:pose={{ from: anim.exit, duration: 160 }}
    >
      {#if icon}
        {@render icon()}
      {:else}
        {@const Icon = look.icon}
        <div class={['w-12 h-12 rounded-2xl flex items-center justify-center mb-4', look.iconBg]}>
          <Icon size={22} class={look.iconColor} />
        </div>
      {/if}
      {#if content}
        {@render content({ title, description })}
      {:else}
        <h3 class="text-base font-semibold text-neutral-900 dark:text-white mb-1">{title}</h3>
        {#if description}<p class="text-sm text-neutral-500 dark:text-neutral-400 leading-relaxed">{description}</p>{/if}
      {/if}
      {#if actions}
        {@render actions({ onConfirm, onCancel })}
      {:else}
        <div class="flex gap-3 mt-6">
          <button type="button" class="flex-1 px-4 py-2.5 text-sm font-medium rounded-xl border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors" onclick={onCancel}>{cancelLabel}</button>
          <button type="button" class={['flex-1 px-4 py-2.5 text-sm font-medium rounded-xl transition-colors', look.confirmBtn]} onclick={onConfirm}>{confirmLabel}</button>
        </div>
      {/if}
    </div>
  </div>
{/if}

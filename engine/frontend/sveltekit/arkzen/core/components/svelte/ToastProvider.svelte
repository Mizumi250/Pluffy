<!--
  ARKZEN ENGINE — ToastProvider (Svelte). Port of web-core Toast.
  App.svelte mounts it once; pages call useToast(). Wrapping content in
  <ToastProvider> (or <Toast>) works too: it renders its children.
  Props: position, defaultDuration (defaults from web:config toast.*).
  Snippet toast({ toast, onClose }) replaces each toast (= renderToast).
-->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import { onDestroy } from 'svelte'
  import { fly, scale } from 'svelte/transition'
  import { flip } from 'svelte/animate'
  import { CheckCircle, XCircle, AlertCircle, Info, X } from '@lucide/svelte'
  import { toastState, dismissToast, registerToastHost, unregisterToastHost, type ToastPosition, type ToastItem } from '../../lib/toast.svelte'
  import { useArkzenConfig } from '../../lib/config.svelte'
  import { portal } from '../../lib/portal'

  interface Props {
    position?:        ToastPosition
    defaultDuration?: number
    children?:        Snippet
    toast?:           Snippet<[{ toast: ToastItem; onClose: () => void }]>
  }
  let { position: positionProp, defaultDuration, children, toast: toastSnippet }: Props = $props()
  const hostId = registerToastHost()
  onDestroy(() => unregisterToastHost(hostId))
  const isHost = $derived(toastState.hosts[toastState.hosts.length - 1] === hostId)
  const config = useArkzenConfig()

  $effect(() => { if (defaultDuration !== undefined) toastState.providerDuration = defaultDuration })

  const position = $derived<ToastPosition>(positionProp ?? (config.value.toast?.position as ToastPosition | undefined) ?? 'top-right')
  const positionMap: Record<ToastPosition, string> = {
    'top-right': 'top-4 right-4', 'top-left': 'top-4 left-4', 'top-center': 'top-4 left-1/2 -translate-x-1/2',
    'bottom-right': 'bottom-4 right-4', 'bottom-left': 'bottom-4 left-4',
  }
  const look = {
    success: { icon: CheckCircle, bg: 'bg-emerald-50 dark:bg-emerald-950', border: 'border-emerald-200 dark:border-emerald-800', text: 'text-emerald-800 dark:text-emerald-200', iconColor: 'text-emerald-500' },
    error:   { icon: XCircle,     bg: 'bg-red-50 dark:bg-red-950',         border: 'border-red-200 dark:border-red-800',         text: 'text-red-800 dark:text-red-200',         iconColor: 'text-red-500' },
    warning: { icon: AlertCircle, bg: 'bg-amber-50 dark:bg-amber-950',     border: 'border-amber-200 dark:border-amber-800',     text: 'text-amber-800 dark:text-amber-200',     iconColor: 'text-amber-500' },
    info:    { icon: Info,        bg: 'bg-blue-50 dark:bg-blue-950',       border: 'border-blue-200 dark:border-blue-800',       text: 'text-blue-800 dark:text-blue-200',       iconColor: 'text-blue-500' },
  }
</script>

{@render children?.()}
{#if isHost}
  <div use:portal class={['fixed z-[100] flex flex-col gap-2', positionMap[position]]}>
    {#each toastState.items as t (t.id)}
      <div animate:flip={{ duration: 200 }} in:fly={{ y: -20, duration: 250 }} out:scale={{ start: 0.9, duration: 150 }}>
        {#if toastSnippet}
          {@render toastSnippet({ toast: t, onClose: () => dismissToast(t.id) })}
        {:else}
          {@const Icon = look[t.type].icon}
          <div role="status" class={['flex items-start gap-3 w-80 px-4 py-3.5 rounded-xl border shadow-lg shadow-black/5', look[t.type].bg, look[t.type].border, config.value.toast?.style ?? '']}>
            <Icon size={18} class={['flex-shrink-0 mt-0.5', look[t.type].iconColor]} />
            <p class={['flex-1 text-sm font-medium leading-snug', look[t.type].text]}>{t.message}</p>
            <button type="button" aria-label="Dismiss" class={['flex-shrink-0 mt-0.5 opacity-60 hover:opacity-100 transition-opacity', look[t.type].text]} onclick={() => dismissToast(t.id)}>
              <X size={14} />
            </button>
          </div>
        {/if}
      </div>
    {/each}
  </div>
{/if}

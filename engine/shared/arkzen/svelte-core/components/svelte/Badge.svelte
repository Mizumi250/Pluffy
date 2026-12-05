<!-- ARKZEN ENGINE — Badge (Svelte). Port of web-core utils Badge. Snippet content({ label }) = renderContent. -->
<script lang="ts">
  import type { Snippet } from 'svelte'
  interface Props {
    label:    string
    variant?: 'default' | 'success' | 'error' | 'warning' | 'info' | 'neutral'
    size?:    'sm' | 'md'
    dot?:     boolean
    content?: Snippet<[{ label: string }]>
  }
  let { label, variant = 'default', size = 'sm', dot = false, content }: Props = $props()

  const variants = {
    default: 'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300',
    success: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
    error:   'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300',
    warning: 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
    info:    'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
    neutral: 'bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400',
  }
  const dots = {
    default: 'bg-neutral-400', success: 'bg-emerald-500', error: 'bg-red-500',
    warning: 'bg-amber-500', info: 'bg-blue-500', neutral: 'bg-neutral-400',
  }
  const cls = $derived(`inline-flex items-center gap-1.5 font-medium rounded-full ${size === 'sm' ? 'text-xs px-2 py-0.5' : 'text-sm px-3 py-1'} ${variants[variant]}`)
</script>

<span class={cls}>
  {#if dot}<span class={['w-1.5 h-1.5 rounded-full', dots[variant]]}></span>{/if}
  {#if content}{@render content({ label })}{:else}{label}{/if}
</span>

<!-- ARKZEN ENGINE — Field (Svelte). Snippets: children (the input), labelSnippet({ label, required }), errorSnippet({ error }). -->
<script lang="ts">
  import type { Snippet } from 'svelte'
  interface Props {
    label:         string
    error?:        string
    required?:     boolean
    hint?:         string
    children?:     Snippet
    labelSnippet?: Snippet<[{ label: string; required?: boolean }]>
    errorSnippet?: Snippet<[{ error: string }]>
  }
  let { label, error, required, hint, children, labelSnippet, errorSnippet }: Props = $props()
</script>

<div class="flex flex-col gap-1.5">
  {#if labelSnippet}
    {@render labelSnippet({ label, required })}
  {:else}
    <!-- svelte-ignore a11y_label_has_associated_control -->
    <label class="text-sm font-medium text-neutral-700 dark:text-neutral-300">
      {label}{#if required}<span class="text-red-500 ml-0.5">*</span>{/if}
    </label>
  {/if}
  {@render children?.()}
  {#if hint && !error}<p class="text-xs text-neutral-400">{hint}</p>{/if}
  {#if error}
    {#if errorSnippet}{@render errorSnippet({ error })}{:else}<p class="text-xs text-red-500">{error}</p>{/if}
  {/if}
</div>

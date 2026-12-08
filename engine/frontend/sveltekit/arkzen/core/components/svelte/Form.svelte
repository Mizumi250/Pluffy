<!-- ARKZEN ENGINE — Form (Svelte).
     Same behaviour as the React Form: Enter inside an <input> does not submit;
     submit through the submit({ onSubmit }) snippet or children({ onSubmit }).
     Calls onSubmit(event). -->
<script lang="ts">
  import type { Snippet } from 'svelte'
  interface Props {
    onSubmit?: (ev: Event) => void
    children?: Snippet<[{ onSubmit: (ev?: Event) => void }]>
    submit?:   Snippet<[{ onSubmit: (ev?: Event) => void }]>
  }
  let { onSubmit: onSubmitProp, children, submit }: Props = $props()
  const onSubmit = (ev?: Event) => onSubmitProp?.(ev ?? new Event('submit'))
  function onKeydown(e: KeyboardEvent): void {
    if (e.key === 'Enter' && e.target instanceof HTMLInputElement) e.preventDefault()
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div onkeydown={onKeydown}>
  {@render children?.({ onSubmit })}
  {#if submit}
    {@render submit({ onSubmit })}
  {:else}
    <button type="button" class="hidden" aria-hidden="true" tabindex="-1" onclick={(e) => onSubmit(e)}></button>
  {/if}
</div>

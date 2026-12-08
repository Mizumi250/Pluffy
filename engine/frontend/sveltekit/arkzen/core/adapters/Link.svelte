<!--
  ARKZEN ADAPTER — Link (SvelteKit stack)
  An <a> that SvelteKit navigates without a page reload (it intercepts the click).
  Accepts `href` or `to` (same as the other stacks) and `replace`.
-->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { HTMLAnchorAttributes } from 'svelte/elements'

  interface Props extends HTMLAnchorAttributes {
    href?:     string
    to?:       string
    replace?:  boolean
    children?: Snippet
  }
  let { href, to, replace = false, children, ...rest }: Props = $props()
  const target = $derived(to ?? href ?? '/')
</script>

<a {...rest} href={target} data-sveltekit-replacestate={replace ? '' : undefined}>{@render children?.()}</a>

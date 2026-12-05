<!--
  ARKZEN ADAPTER — Link (Svelte stack)
  An <a> that navigates through the Arkzen router without a page reload.
  Accepts `href` or `to` (same as the other stacks) and `replace`.
  Modified clicks (ctrl, meta, shift, middle button), target="_blank"
  and other origins fall back to the browser.
-->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { HTMLAnchorAttributes } from 'svelte/elements'
  import { navigate } from './router'

  interface Props extends HTMLAnchorAttributes {
    href?:     string
    to?:       string
    replace?:  boolean
    children?: Snippet
  }
  let { href, to, replace = false, children, onclick, ...rest }: Props = $props()
  const target = $derived(to ?? href ?? '/')

  function handle(e: MouseEvent & { currentTarget: EventTarget & HTMLAnchorElement }): void {
    onclick?.(e)
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    if (rest.target && rest.target !== '_self') return
    const url = new URL(target, window.location.href)
    if (url.origin !== window.location.origin) return
    e.preventDefault()
    navigate(target, { replace })
  }
</script>

<a {...rest} href={target} onclick={handle}>{@render children?.()}</a>

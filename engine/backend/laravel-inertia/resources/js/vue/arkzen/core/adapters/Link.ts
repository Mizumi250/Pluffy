// ============================================================
// ARKZEN ADAPTER — Link (Vue+Inertia stack)
// Inertia's <Link> takes `href`. This wrapper accepts `to` too, so
// author code written for the Vue+Vite stack (<Link to="…">) works
// unchanged, and <Link href="…"> works as on every other stack.
// ============================================================
import { defineComponent, h } from 'vue'
import { Link as InertiaLink } from '@inertiajs/vue3'

export const Link = defineComponent({
  name: 'ArkzenLink',
  inheritAttrs: false,
  props: {
    href:    { type: String, default: undefined },
    to:      { type: String, default: undefined },
    replace: { type: Boolean, default: false },
  },
  setup(props, { slots, attrs }) {
    return () => h(InertiaLink, { ...attrs, href: props.href ?? props.to ?? '/', replace: props.replace }, slots)
  },
})

export const ArkzenLink = Link
export default Link

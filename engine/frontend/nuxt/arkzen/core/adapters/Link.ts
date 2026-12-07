// ============================================================
// ARKZEN ADAPTER — Link (Nuxt stack)
// <NuxtLink> takes `to`. This wrapper accepts `href` too, so author
// code can write <Link href="/notes/list"> the same way as on the
// React stacks. Links to tatemono routes are prefetched by Nuxt.
// ============================================================
import { defineComponent, h, type PropType } from 'vue'
import { NuxtLink } from '#components'

export const Link = defineComponent({
  name: 'ArkzenLink',
  inheritAttrs: false,
  props: {
    href:    { type: String, default: undefined },
    to:      { type: [String, Object] as PropType<string | Record<string, unknown>>, default: undefined },
    replace: { type: Boolean, default: false },
  },
  setup(props, { slots, attrs }) {
    return () => h(NuxtLink, { ...attrs, to: (props.to ?? props.href ?? '/') as string, replace: props.replace }, slots)
  },
})

export const ArkzenLink = Link
export default Link

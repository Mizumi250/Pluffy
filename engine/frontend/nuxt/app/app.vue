<!--
  ARKZEN Nuxt — App shell
  Applies the active tatemono head + web:config, then renders the route with exit/enter page transitions
  (AnimatePresence + each wrapper's motion.div) and mounts the
  app-wide ToastProvider so useToast() works on every page.
-->
<script setup lang="ts">
import { AnimatePresence } from 'motion-v'
import { ToastProvider } from '@/arkzen/core/components/Toast'
import { setArkzenConfig } from '@/arkzen/core/lib/config'

// Per-tatemono head + web:config, generated next to the pages (app/arkzen/generated/<name>.meta.ts).
// Applied here, before the shell renders (ToastProvider reads toast.position), on the server and the
// client alike and again on every navigation. That also resets the config per request on the server,
// so one visitor's tatemono config never leaks into another's render. Keeping this out of the route
// files means metadata edits never touch Nuxt's page scanner.
type TatemonoMeta = { config: Record<string, unknown>; head: Record<string, unknown>; pages?: Record<string, Record<string, unknown>>; sw: { url: string; scope: string } | null }
const metas = import.meta.glob<TatemonoMeta>('./arkzen/generated/*.meta.ts', { eager: true, import: 'default' })
const route = useRoute()
const current = computed<TatemonoMeta | undefined>(() => {
  const name = route.meta.tatemono as string | undefined
  return name ? metas[`./arkzen/generated/${name}.meta.ts`] : undefined
})
watchEffect(() => setArkzenConfig(current.value?.config as never))
// @arkzen:meta:page: the last path segment names the page; the tatemono root is "index"
const head = computed(() => {
  const meta = current.value
  if (!meta) return {}
  const last = route.path.split('/').filter(Boolean).pop()
  return meta.pages?.[!last || last === route.meta.tatemono ? 'index' : last] ?? meta.head
})
useHead(() => head.value as never)

// PWA: register the tatemono's service worker once the page has loaded (client only, production only).
// Done here and not with an inline head <script>: that breaks Vite's dev CSS handling in Nuxt.
const registeredSw = new Set<string>()
function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator)) return
  if (import.meta.dev) {
    // `nuxt dev` serves a stylesheet and its JS module at the same URL (told apart by request
    // type). The service worker caches by URL, so it would hand one to the other. PWA is a
    // production feature; in dev, drop any worker an earlier build left behind.
    navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister())).catch(() => {})
    return
  }
  const sw = current.value?.sw
  if (!sw || registeredSw.has(sw.url)) return
  registeredSw.add(sw.url)
  navigator.serviceWorker.register(sw.url, { scope: sw.scope })
    .catch(err => console.warn('[Arkzen PWA] SW failed:', err))
}
onMounted(() => {
  if (document.readyState === 'complete') registerServiceWorker()
  else window.addEventListener('load', registerServiceWorker, { once: true })
})
watch(current, registerServiceWorker)
</script>

<template>
  <ToastProvider>
    <NuxtPage :transition="false">
      <template #default="{ Component, route }">
        <AnimatePresence mode="wait">
          <component :is="Component" :key="route.path" />
        </AnimatePresence>
      </template>
    </NuxtPage>
  </ToastProvider>
</template>

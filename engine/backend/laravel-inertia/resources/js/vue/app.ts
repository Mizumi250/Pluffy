// ============================================================
// ARKZEN — INERTIA VUE ROOT
// resources/js/vue/app.ts  (Vue+Inertia stack)
//
// Static entry point — do NOT edit. The vue-inertia engine generates
// pages into resources/js/vue/Pages/{Tat}/{Page}.vue; Laravel renders
// them with Inertia::render('{Tat}/{Page}').
// Built by vite.vue.config.js into public/build-vue/.
// ============================================================

import '../bootstrap'
import '../../css/app.css'

import { createApp, h, type DefineComponent } from 'vue'
import { createInertiaApp } from '@inertiajs/vue3'
import { ToastProvider } from '@/arkzen/core/components/Toast'
import { setActiveTatemono } from '@/arkzen/core/stores/authStore'

interface ArkzenSharedProps {
  tatemono?: string
  reverb?: { host?: string; port?: string | number; scheme?: string; appKey?: string }
}

declare global {
  interface Window {
    __ARKZEN_REVERB__?: { host: string; port: string; scheme: string; appKey: string }
  }
}

// PWA service worker registrations written by the engine (one per PWA tatemono)
import.meta.glob('./arkzen/generated/*.pwa.ts', { eager: true })

const appName = import.meta.env.VITE_APP_NAME || 'Arkzen'
const pages = import.meta.glob<DefineComponent>('./Pages/**/*.vue')

createInertiaApp({
  // Each generated page sets the tatemono title through <Head>
  title: (title) => title || appName,

  // 'InventoryApp/ItemList' → ./Pages/InventoryApp/ItemList.vue (lazy chunk per page)
  resolve: async (name) => {
    const load = pages[`./Pages/${name}.vue`]
    if (!load) throw new Error(`[Arkzen Inertia] Page not found: ${name}`)
    const mod = await load() as unknown as { default: DefineComponent }
    return mod.default
  },

  setup({ el, App, props, plugin }) {
    // Tatemono slug and Reverb settings come from HandleInertiaRequests::share()
    const arkzen = ((props.initialPage?.props as Record<string, unknown>)?.arkzen ?? {}) as ArkzenSharedProps
    setActiveTatemono(arkzen.tatemono || 'default')

    const reverb = arkzen.reverb ?? {}
    window.__ARKZEN_REVERB__ = {
      host:   String(reverb.host   ?? 'localhost'),
      port:   String(reverb.port   ?? '8080'),
      scheme: String(reverb.scheme ?? 'ws'),
      appKey: String(reverb.appKey ?? 'arkzen-key'),
    }

    createApp({ render: () => h(ToastProvider, null, { default: () => h(App, props) }) })
      .use(plugin)
      .mount(el)
  },

  progress: {
    color: '#6366f1',
  },
})

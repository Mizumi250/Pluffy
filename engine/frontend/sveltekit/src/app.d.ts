// ARKZEN SvelteKit — global types
declare global {
  /** true in the static build (ARKZEN_STATIC=1): no server rendering, adapter-static fallback page */
  const __ARKZEN_STATIC__: boolean

  interface ImportMetaEnv {
    readonly VITE_REVERB_HOST?: string
    readonly VITE_REVERB_PORT?: string
    readonly VITE_REVERB_SCHEME?: string
    readonly VITE_REVERB_APP_KEY?: string
    readonly VITE_SITE_URL?: string
  }
}

export {}

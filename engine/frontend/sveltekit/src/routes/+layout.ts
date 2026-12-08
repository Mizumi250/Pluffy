// Server rendering is on, except for the static build (ARKZEN_STATIC=1, used for Tauri / Capacitor),
// which is a single page app: adapter-static writes index.html as the fallback.
export const ssr = !__ARKZEN_STATIC__
export const trailingSlash = 'never'

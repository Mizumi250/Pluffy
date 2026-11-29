// Build settings the emitter writes for the running extension: the tatemono name (used in /api/<slug>/...
// routes and storage keys) and the backend base URL. Vite replaces __ARKZEN_EXT__ when WXT builds.
export interface ExtConfig {
  slug:    string
  apiBase: string | null
}

export function extConfig(): ExtConfig {
  return typeof __ARKZEN_EXT__ !== 'undefined' && __ARKZEN_EXT__ ? __ARKZEN_EXT__ : { slug: '', apiBase: null }
}

let slugOverride: string | undefined

/** Same role as setActiveTatemono() in the web stacks. Normally not needed, the slug comes from the build. */
export function setSlug(slug: string): void {
  slugOverride = slug
}

export function getSlug(): string {
  const slug = slugOverride ?? extConfig().slug
  if (!slug) throw new Error('[Arkzen] This extension build has no tatemono name. Export it with `node mizumi.js export <tatemono> extension`.')
  return slug
}

/**
 * Relative paths such as /api/<slug>/items are resolved against the backend base URL.
 * Absolute URLs are returned as they are.
 */
export function resolveApiUrl(path: string): string {
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(path)) return path
  const base = extConfig().apiBase
  if (!base) {
    throw new Error('[Arkzen] This extension has no API base URL. Set api.base_url in @arkzen:ext:project, or pass --api-url when exporting.')
  }
  return base.replace(/\/+$/, '') + (path.startsWith('/') ? path : `/${path}`)
}

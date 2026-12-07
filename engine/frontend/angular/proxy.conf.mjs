// ============================================================
// ARKZEN — dev server proxy (Angular stack)
// /api and /storage go to the backend. The target is written as the literal
// 'http://127.0.0.1:8000' because export.js matches that literal and rewrites
// it to BACKEND_URL (same rule as the Vite stacks, contract section 8).
// The engine hub (dev only) reads /arkzen-registry.json, a static file in
// public/ that the engine watcher writes. It does not go through this proxy.
// ============================================================
export default {
  '/api': {
    target: 'http://127.0.0.1:8000',
    changeOrigin: true,
  },
  '/storage': {
    target: 'http://127.0.0.1:8000',
    changeOrigin: true,
  },
}

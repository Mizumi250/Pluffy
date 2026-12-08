// ============================================================
// ARKZEN TAURI — which web stacks can feed a Tauri bundle
//
// A Tauri bundle serves plain files (no server), so it needs a static build of the web stack.
// This table says, for each web stack, how to make that build and where it lands, in two layouts:
//   engine  — engine/frontend/<dir>/        (node mizumi.js, `npm run build` in engine/frontend/tauri)
//   export  — projects/<name>/frontend/     (node export.js <name> --stack=tauri --web=<stack>)
//
// Stacks that need a server to render (Next.js, TanStack Start, Astro, the two Inertia monoliths) have no
// entry: a desktop build is refused for them, with the reason below, instead of wrapping the wrong files.
// ============================================================

export const TAURI_WEB_STACKS = {
  'react-vite': { dir: 'react-vite', buildScript: 'build',        dist: 'dist' },
  'vue':        { dir: 'vue',        buildScript: 'build',        dist: 'dist' },
  'svelte':     { dir: 'svelte',     buildScript: 'build',        dist: 'dist' },
  'angular':    { dir: 'angular',    buildScript: 'build',        dist: 'dist' },
  // `nuxt generate`: prerendered pages + assets, plain static files
  'nuxt':       { dir: 'nuxt',       buildScript: 'generate',     dist: '.output/public' },
  // adapter-static with a single page fallback, single page app (ARKZEN_STATIC=1)
  'sveltekit':  { dir: 'sveltekit',  buildScript: 'build:static', dist: 'build-static' },
}

const REFUSED = {
  'nextjs':         'Next.js renders on a server and has no static output in this engine',
  'tanstack-start': 'TanStack Start renders on a server and has no static output in this engine',
  'astro':          'Astro is built for a server here and has no static output in this engine',
  'react-inertia':  'Inertia pages are rendered by the Laravel monolith, there is no static bundle',
  'vue-inertia':    'Inertia pages are rendered by the Laravel monolith, there is no static bundle',
}

/** { ok: true, ...entry } for a web stack a Tauri bundle can wrap, { ok: false, reason } otherwise. */
export function tauriWebSupport(stack) {
  const entry = TAURI_WEB_STACKS[stack]
  if (entry) return { ok: true, stack, ...entry }
  return {
    ok: false,
    stack,
    reason: `${REFUSED[stack] ?? `"${stack}" is not a web stack Tauri can wrap`}. Static web stacks: ${Object.keys(TAURI_WEB_STACKS).join(', ')}.`,
  }
}

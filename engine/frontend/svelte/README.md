# svelte

Svelte 5 + Vite web stack (counterpart of `react-vite` and `vue`). Reads the `svelte` token blocks of a
tatemono (`@arkzen:web:page:svelte:<name>`, `web:layout:svelte`, `web:components:svelte`,
`web:style:svelte`, `web:animation:svelte`, `web:script:svelte`, `web:error:404|500:svelte`) plus the
shared `meta`, `meta:web`, `web:config`, `assets` and backend blocks.

- Dev: `npm run dev` (engine watcher + Vite on port 3000, hub at `/`)
- Check: `npm run check` (`svelte-check`); `npm run build` runs sync, `svelte-check` and `vite build`
- Generator: `arkzen/core/svelte-router.ts`, builder `arkzen/core/svelte-builder.ts`, watcher `arkzen/core/svelte-watcher.ts`
- Runtime (synced from `engine/shared/arkzen/svelte-core`): `arkzen/core/stores`, `hooks`, `lib`, `components`, `layouts`
- Stack-owned: `arkzen/core/adapters` (History API router, `Link`), `src/Router.svelte`, `src/App.svelte`, hub (`src/arkzen/hub.ts`, rendered through Preact)
- Export: `node export.js <tatemono> --stack=svelte`

Contract: `Documentation/Frontend-Stack-Contract.md` section 6.8. DSL: `PLUFF_DSL_CATALOG.md` (Svelte section).
Plan: `PLUFFY_FRONTEND_EXTEND_PLAN.md`

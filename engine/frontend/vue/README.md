# vue

Vue 3 + Vite web stack (counterpart of `react-vite`). Reads the `vue` token blocks of a tatemono
(`@arkzen:web:page:vue:<name>`, `web:layout:vue`, `web:components:vue`, `web:style:vue`,
`web:animation:vue`, `web:script:vue`, `web:error:404|500:vue`) plus the shared `meta`, `meta:web`,
`web:config`, `assets` and backend blocks.

- Dev: `npm run dev` (engine watcher + Vite on port 3000, hub at `/`)
- Generator: `arkzen/core/vue-router.ts`, builder `arkzen/core/vue-builder.ts`, watcher `arkzen/core/vue-watcher.ts`
- Runtime: `arkzen/core/stores`, `adapters`, `hooks`, `lib`, `components`, `layouts`
- Export: `node export.js <tatemono> --stack=vue`

Contract: `Documentation/Frontend-Stack-Contract.md` section 6.6. DSL: `PLUFF_DSL_CATALOG.md` (Vue section).
Plan: `PLUFFY_FRONTEND_EXTEND_PLAN.md`

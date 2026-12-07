# angular

Angular web stack for Pluffy: Angular 22, zoneless, signals, standalone components, the esbuild application builder, TypeScript 6, Tailwind v4.

Needs Node.js `^22.22.3 || ^24.15.0 || >=26` (`node setup.js` checks it).

- Write tatemono pages as `web:page:angular:<name>` blocks: a complete `@Component` class named `<Pascal>Page`. See `PLUFF_DSL_CATALOG.md` (Angular) and `PLUFF_GUIDELINES_v14.md` sections 26 and 26B.
- Run: `node mizumi.js web angular`, then `node start.js`. The dev server is `ng serve` on port 3000; `/api` and `/storage` are proxied by `proxy.conf.mjs`.
- Runtime core: `engine/shared/arkzen/angular-core/`, copied into `arkzen/core/` by `arkzen/sync.ts`. Do not edit the synced copies.
- Generator: `arkzen/core/angular-router.ts` (output list in its header), `angular-builder.ts`, `angular-watcher.ts`.
- Contract: `Documentation/Frontend-Stack-Contract.md` section 6.9.
- Export: `node export.js <tatemono> --stack=angular` gives a standalone app with the hub removed, `ng build` output in `frontend/dist`, and `BACKEND_URL` in `frontend/.env`.

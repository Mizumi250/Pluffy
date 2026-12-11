# Frontend Stack Contract

What every stack added by `PLUFFY_FRONTEND_EXTEND_PLAN.md` must supply, what the engine gives it, and which engine files must learn its name. Written in Phase 2 (2026-12-03) from the current source. Section 6 of the plan is the summary; this file is the reference.

Status: spec only. No new stack exists yet. Everything marked "verified" was read in the repo on 2026-12-03. Everything else is a rule for Phases 3 to 13.

---

## 1. Stack identity

- The stack id IS the folder name: `engine/frontend/<id>/`. Three engine functions read `path.basename(process.cwd())` and nothing else: `activeUiToken()` and `detectNativeTarget()` in `parser.ts`, and `syncSharedCoreToCurrentStack()` in `shared-sync.ts` (verified). A stack folder that is renamed reads the wrong token and gets the wrong sync set.
- Every watcher, builder, export build and OpenAPI parse runs with `cwd` set to the stack folder (verified for `export.js` and `export-openapi.js`).
- Profiles (sync sets, `shared-sync.ts` v4.0):

| Profile | Stacks | Syntax token (`activeUiToken()`) |
|---|---|---|
| `react-web` | `nextjs`, `react-vite`, `tanstack-start`, `astro`, `react-inertia` | none |
| `expo`, `react-native`, `lynx` | one each | none, none, `lynx` blocks |
| `framework-web` | `vue`, `vue-inertia`, `nuxt` | `vue` |
| | `svelte`, `sveltekit` | `svelte` |
| | `angular` | `angular` |
| `toolkit-native` | `flutter` | `dart` |
| | `android`, `compose-desktop` | `kt` |
| | `ios`, `macos` | `swift` |

A name not in the table gets `react-web`, because v3.1 treated every non-mobile name as a web stack.

---

## 2. Toolchain baseline (every new stack, web and native)

| Need | Why (verified) |
|---|---|
| `tsx` in the stack's own `node_modules` | `export.js` runs the builder through `<stack>/node_modules/tsx/dist/cli.mjs`; `export-openapi.js` runs the parser the same way and skips any stack folder without it. |
| `js-yaml` and `@types/js-yaml` | `parser.ts` imports `js-yaml`. Every existing stack lists `js-yaml ^5.4.3`. |
| Node version | `setup.js` checks that a `node` command exists and, for `angular`, `nuxt` and `sveltekit`, the version (Angular in Phase 6, Nuxt in Phase 7, SvelteKit in Phase 8). SvelteKit 3.5 declares `>=22.17`. Nuxt 4.7 and Angular 22.3 declare `^22.22.3 \|\| ^24.15.0 \|\| >=26` (registry, 2026-11-25). Vite 8 and the Vue and Svelte plugins accept `^20.19 \|\| >=22.12`. The engine sandbox runs 22.23.5.  |
| Own `package.json`, own `node_modules` | Plan decision 7. Nothing is borrowed from another stack. |

Native stacks run their generator in Node, so they need the same `tsx` and `js-yaml`. The Gradle, Flutter or Xcode toolchain is checked and reported by `setup.js`, never installed.

---

## 3. Files each stack owns

Modeled on `react-vite` (verified layout):

```
engine/frontend/<id>/
  package.json
  arkzen.ts                       watcher entry ("arkzen": "tsx watch arkzen.ts"; "dev" runs sync:shared first)
  arkzen/sync.ts                  calls syncSharedCoreToCurrentStack('<Label>')
  arkzen/types/index.ts           OWN copy. The 8 existing copies all differ, so it is not synced.
  arkzen/core/<id>-watcher.ts     calls syncSharedCoreToCurrentStack on start, watches tatemonos
  arkzen/core/<id>-builder.ts     export: build<Id>Tatemono(tatPath): Promise<{ success: boolean; errors: string[] }>
  arkzen/core/<id>-router.ts      web: writes routes, pages, layouts, components, styles, errors
  arkzen/core/adapters/           web: router adapter and Link (never synced)
  generator/  generated/          native only: Node generator and the generated project (gitignored)
```

The builder signature is what `export.js` calls through `BUILDER_MAP` (`{ file, fn }`) and checks with `result.success` and `result.errors.join(', ')` (verified).

---

## 4. What the sync gives each profile

Source `engine/shared/arkzen/`, destination `<stack>/arkzen/core/`. The sync adds and overwrites, it never deletes.

| Entry | react-web | expo | react-native | lynx | framework-web | toolkit-native |
|---|---|---|---|---|---|---|
| engine-core: `parser.ts`, `validator.ts`, `backend-bridge.ts`, `backends.ts`, `file-writer.ts`, `shared-sync.ts` | yes | yes | yes | yes | yes | yes |
| web-core `hooks/` (React) | yes | yes | yes | yes | no | no |
| web-core `lib/cache.ts` (zustand, which imports react) | yes | yes | yes | yes | no | no |
| web-core `lib/dsl-style-emitter.ts` (fs, path) | yes | yes | yes | yes | yes | no |
| web-core `stores/` (React, zustand) | yes | no | no | no | no | no |
| web-core `components/`, `layouts/` (React, framer-motion) | yes | no | no | no | no | no |
| web-core `assets.ts`, `sitemap.ts` (fs, path) | yes | no | no | no | yes | no |
| web-core `pwa-builder.ts` as `pwa-builder.shared.ts` | yes | no | no | no | yes | no |
| native-core (every entry) | no | yes | minus `components/`, `layouts/` | no | no | no |
| vue-core (every entry: `stores/`, `hooks/`, `lib/cache.ts`, `lib/config.ts`, `lib/toast.ts`, `components/`, `layouts/`) | no | no | no | no | Vue stacks only (`vue`, `vue-inertia`, `nuxt`) | no |

Framework runtimes are picked by `FRAMEWORK_CORES` in `shared-sync.ts` (v4.3, 2026-12-07): `vue`, `vue-inertia` and `nuxt` get every entry of `engine/shared/arkzen/vue-core/`, `svelte` and `sveltekit` get every entry of `engine/shared/arkzen/svelte-core/`, on top of the framework-web set. `angular` gets every entry of `engine/shared/arkzen/angular-core/` the same way (Phase 6). Verified 2026-12-05 (v4.1) and 2026-12-06 (v4.2): the sync copies the same files as v4.0 for every stack that has no framework core, and v4.2 copies the same files as v4.1 for every stack except `svelte` and `sveltekit`.

Verified 2026-12-03: the four existing profiles copy the same files, byte for byte, as v3.1 (all 8 stacks plus `tauri`, `electron` and an unknown name); every synced framework-web file loads in Node with no `node_modules` present.

---

## 5. Input the stack reads

- Its blocks: `parsed.webFrameworks[token]` (web) or `parsed.nativeToolkits[token]` (native), where `token = activeUiToken()`. Shape `ArkzenFrameworkBlocks` (verified, `arkzen/types/index.ts`):
  - `pages[]`: `{ name, layout, raw, start, end, targets? }`. `layout` is the inline declaration (`+auth:app`, `app`, ...), default `guest` on web and `default` on native.
  - `layouts[]`: `{ name, raw, parent?, targets?, start, end }`
  - `components[]`: `{ name, raw, start, end, preamble?, files? }`. `files` exists only when the block holds `@@file` lines; `preamble` is the TypeScript before the first one.
  - `styleGlobal?`, `styles[]`, `animation?`, `script?`, `scripts[]`, `errorHandlers[]` (`{ type: '404' | '500', raw }`).
- Everything shared: `meta`, `webMeta` / `nativeMeta`, `config` (`web:config`), `nativeConfig`, `desktopConfig`, `databases`, `apis`, `customRoutes`, `realtimes`, `frames`. Backend generation is not the stack's job; `backend-bridge.ts` already does it.

---

## 6. Web runtime core (framework-web stacks)

Each framework-web stack writes its own versions of these, under the SAME import paths and public names, so a tatemono author writes the same imports as in React (Guideline Section 26). Framework idioms are fine (a Vue composable, a Svelte rune function, an Angular service) as long as the import line does not change.

### 6.1 Auth store: `@/arkzen/core/stores/authStore`

| Name | Contract (from `web-core/stores/authStore.ts`) |
|---|---|
| `useAuthStore` | State `user: ArkzenUser \| null`, `token: string \| null`. Actions `login(email, password)`, `register(name, email, password, passwordConfirmation)`, `logout()`, `refreshUser()`, `setToken(token, user)`. |
| `useAuthStoreHydrated(tatemono?)` | `true` once the persisted token has been read. |
| `arkzenFetch(url, options)` | Thin `fetch`: adds `Authorization: Bearer <token>` when logged in, JSON `Content-Type` and `Accept`. Returns the raw `Response`. |
| `arkzenGet<T>(url)` | Same, returns parsed JSON. |
| `getOAuthProviders()`, `oauthLoginUrl(provider)`, `consumeOAuthError()` | OAuth redirect flow. |
| `setActiveTatemono(slug)` | Sets `window.__ARKZEN_TATEMONO__`. |

Wire rules (must match byte for byte, the backends depend on them):
- Auth base URL is relative: `/api/<slug>/auth`. `slug` comes from `window.__ARKZEN_TATEMONO__`; when it is not set, throw the same error as React.
- Persist the token in `localStorage` key `arkzen-auth-<slug>` as `{ state: { token }, version: 0 }` and in cookie `arkzen-auth-<slug>=<token>; path=/; SameSite=Lax`. Logout clears both (`max-age=0`).
- OAuth returns with `#arkzen_oauth_token=<token>&arkzen_oauth_slug=<slug>`. Consume it when the module loads, validate the slug with `/^[a-z0-9][a-z0-9-]*$/`, store it as above.

### 6.2 Router adapter: `@/arkzen/core/adapters/router`

- `useArkzenRouter(): { push(path), replace(path) }`
- `useArkzenPathname(): string`
- `Link` accepting `href` or `to` (the React adapter accepts both).

### 6.3 Data hooks: `@/arkzen/core/hooks/<name>` (one file each, no barrel)

| Name | Options | Result |
|---|---|---|
| `useQuery(url, opts)` | `ttl` (default 5 min), `enabled`, `retry` (3), `retryDelay` (1000, doubles), `refetchOnFocus` (true), `params` | `data`, `isLoading`, `isFetching`, `isError`, `error`, `refetch()` |
| `useMutation(opts)` | `method` (POST), `invalidates` (cache key prefixes), `onSuccess`, `onError`, `onSettled`, `optimisticUpdate`, `rollback` | `mutate(url, variables)`, `isLoading`, `variables`, `isError`, `isSuccess`, `error`, `data`, `reset()` |
| `useWebSocket(opts)` | `channel`, `type` (public, private, presence), `events`, `onConnect`, `onDisconnect` | `isConnected`, `isConnecting`, `emit(event, data)`, `disconnect()` |
| `useCRDT(opts)` | `initial`, plus the React file's options | same as React |

- The cache behind `useQuery` and `useMutation` keeps `lib/cache.ts` semantics: TTL per entry, one in-flight request per key, `invalidatePrefix`, key = url plus sorted params. `lib/cache.ts` itself is React bound (`create` from `zustand`), so the stack writes its own, for example with `createStore` from `zustand/vanilla` or the framework's store.
- `useWebSocket` reads the Reverb host, port, scheme and app key from the framework's public env prefix (`VITE_REVERB_*` for Vite stacks, Nuxt, SvelteKit and Angular). React reads `NEXT_PUBLIC_REVERB_*` and `export.js` rewrites that for Vite and Astro; a new stack reads the right prefix directly.
- `useCRDT` has no library per framework yet. Until one is chosen, the validator warns when a page uses it (plan 7.6).

### 6.4 Components: `@/arkzen/core/components`

Barrel with `Modal, Drawer, Dialog, Tooltip, Breadcrumb, Table, Form, Field, Pagination, Loading, PageTransition, Badge, Avatar, EmptyState, Toast, useToast`. They read `web:config` (`toast`, `modal`, `table`, `breadcrumb`, `dialog`, `layout.<name>`). The React barrel also re-exports `motion` and `AnimatePresence` from `framer-motion`; each stack names its own animation export and documents it. `Chart`, `FileUpload`, `Map`, `RichTextEditor`, `SortableList` are separate files and optional.

### 6.5 Per framework

| Piece | Vue (`vue`, `vue-inertia`, `nuxt`) | Svelte (`svelte`, `sveltekit`) | Angular |
|---|---|---|---|
| Auth store | Pinia or `reactive` store | runes store in `.svelte.ts` | signal service |
| Data hooks | composables | rune functions | injectable functions |
| Components | SFCs | Svelte components | standalone components |
| Page transition | `motion-v` | `svelte/transition` driven by `pageVariants` | Angular animations or CSS |
| Router under the adapter | Vue Router (Nuxt: its router) | stack router (SvelteKit: its router) | Angular Router |
| Tailwind | same classes as React | same | same |

### 6.6 Vue reference implementation (`engine/frontend/vue`, done 2026-12-04)

The first framework-web stack. Later stacks copy its shape. Where it differs from React it is listed here.

Since Phase 4 the Vue runtime (store, cache, config, toast, hooks, components, layouts) lives once in `engine/shared/arkzen/vue-core/` and is synced into every Vue stack's `arkzen/core/` (section 4). Each Vue stack owns only its `adapters/`, its generator (`vue-*.ts`), `registry.ts` and `pwa-builder.ts`. The paths in the table are relative to `arkzen/core/`.

| Piece | File | Notes |
|---|---|---|
| Auth store | `stores/authStore.ts` | One `reactive` state object per app. `useAuthStore()` returns it (read `auth.user`, call `auth.login(...)`), `useAuthStore.getState()` returns the same object for non-component code. `useAuthStoreHydrated()` returns a `Ref<boolean>`. `setActiveTatemono` re-reads the token of the new slug. Wire rules of 6.1 unchanged. |
| Router adapter | `adapters/router.ts`, `adapters/Link.ts` | `useArkzenPathname()` returns a `ComputedRef<string>`. `Link` wraps `RouterLink` and accepts `href` or `to`. |
| Cache | `lib/cache.ts` | Plain `Map` with TTL, in-flight dedup, `invalidatePrefix`, and `subscribe`: a mounted `useQuery` refetches when its key is invalidated. |
| Data hooks | `hooks/*.ts` | Composables. Results are refs. `useQuery(url)` accepts a string, ref or getter; `enabled` and `params` too. The `retry = 3,` and `refetchOnFocus = true,` lines in `useQuery` and the `const REVERB_HOST` and `if (wsRef.current?.readyState === WebSocket.OPEN) return` lines in `useWebSocket` stay literal: `export.js` patches them for `--backend=none`. `useWebSocket` prefers `window.__ARKZEN_REVERB__` (set by the Inertia entry from shared props) over the `VITE_REVERB_*` values. |
| `web:config` | `lib/config.ts` | The page wrapper calls `setArkzenConfig(<web:config>)`; components read `useArkzenConfig()` (Modal, Dialog, Toast, Table, Breadcrumb). The `layout.<name>` container is applied by the wrapper. |
| Toast | `lib/toast.ts`, `components/vue/ToastProvider.vue` | Module state. `App.vue` mounts one `ToastProvider`; if several mount, the last one renders. `useToast()` returns `{ toast }`. |
| Components | `components/vue/*.vue`, `components/<Name>.ts` | One SFC each, re-exported by a `.ts` file so `@/arkzen/core/components/<Name>` works. The barrel holds the 6.4 list plus `ToastProvider`, and `motion`, `AnimatePresence` from `motion-v`. Heavy ones are separate files: `Chart` (SVG, no library), `FileUpload` (native drag and drop), `Map` (leaflet), `RichTextEditor` (tiptap, `v-model`), `SortableList` (pointer events). React props map to Vue as: `children` is the default slot, `onX` callbacks are events, render props are scoped slots. |
| Layouts | `layouts/vue/*.vue` | `AuthLayout`, `GuestLayout`, `BlankLayout`, `BaseLayout`. Guards take `tatemono` and `redirect-to` from the generator. |
| Page transition | wrapper | `motion.div` with the tatemono's `pageVariants` inside `AnimatePresence` in `App.vue`. |
| Hub | `src/arkzen/hub.ts` | Mounts the shared `engine/shared/arkzen/hub/Hub.js` through a small React-hooks shim over Vue. Dev only; export removes it. |
| PWA | `arkzen/core/pwa-builder.ts` | Shared manifest and service worker from `pwa-builder.shared.ts`, plus a Vue `usePWA` composable (`arkzen/core/hooks/usePWA-<tat>.ts`) and an `offline.vue` page. |

Generated output (all from `vue-router.ts`): `src/pages/<tat>/<page>.vue` wrappers, `<Pascal>Page.vue` bodies, `components/`, `styles/`, `NotFoundPage.vue`, `ServerErrorPage.vue`, `error-boundary.vue`; `arkzen/core/layouts/custom/<tat>-<name>.vue`; `src/arkzen/generated/routes.ts` (one route per line, each with `tatemono: '<tat>'`), `<tat>.animations.ts`, `<tat>.scripts.ts`, `<tat>.<name>.script.ts`; `index.html` meta, `robots.txt`, sitemap and assets like React+Vite.

### 6.7 Vue + Inertia (`engine/frontend/vue-inertia`, done 2026-12-05)

Laravel monolith, like `react-inertia`. The stack folder holds only the builder and watcher; the app is `engine/backend/laravel-inertia`, which serves one Inertia stack at a time. Generation rules are the Vue ones (6.6); only the places and the router differ.

| Piece | File (in `laravel-inertia/`) | Notes |
|---|---|---|
| Entry | `resources/js/vue/app.ts` | `createInertiaApp` from `@inertiajs/vue3`. `resolve` loads `./Pages/<Name>.vue` lazily (`import.meta.glob`). `setup` reads the shared `arkzen` prop (`tatemono`, `reverb`), calls `setActiveTatemono`, sets `window.__ARKZEN_REVERB__`, and mounts the app inside `ToastProvider`. Loads every `arkzen/generated/*.pwa.ts`. Static file, never edited by the engine. |
| Vite | `vite.vue.config.js` | Input `resources/js/vue/app.ts`, build folder `public/build-vue`, `@vitejs/plugin-vue`, aliases `@/arkzen/core*` → `resources/js/vue/arkzen/core`, `@` → `resources/js/vue`. Scripts `dev:vue`, `build:vue`. The React `vite.config.js` is untouched. |
| Blade | `resources/views/app.blade.php` | Rewritten on every build with `@vite([...app.css, 'resources/js/vue/app.ts'], 'build-vue')` and no `@viteReactRefresh`. The React builder rewrites it back when `react-inertia` runs. |
| Runtime core | `resources/js/vue/arkzen/core/` | Same sync set as the `vue` stack (engine-core, framework-web helpers, vue-core) plus the Inertia adapters and `../types`. Separate from the React core in `resources/js/arkzen/core/`, so neither stack sees the other's files. |
| Router adapter | `adapters/router.ts`, `adapters/Link.ts` | `useArkzenRouter()` calls `router.visit(path)` (`replace: true` for `replace`). `useArkzenPathname()` is a `ComputedRef` over `usePage().url`. `Link` wraps Inertia's `Link` and accepts `href` or `to`. |
| Pages | `resources/js/vue/Pages/<Tat>/<Page>.vue`, `<Page>Page.vue` | `<Tat>` and `<Page>` are PascalCase, the same names `react-inertia` passes to `Inertia::render`. The wrapper sets `inheritAttrs: false` and passes the body only the Inertia props it declares with `defineProps`; the rest stay on `usePage().props`. Each wrapper sets the tatemono title (and the PWA manifest link and theme color) through Inertia `<Head>`. Two pages that map to the same file stop the build with a message. |
| Errors | `Pages/<Tat>/NotFound.vue`, `ServerErrorPage.vue`, `error-boundary.vue` | 404 is the `/<tat>/{any}` catch-all route. 500 is the same `onErrorCaptured` boundary as `vue`. |
| Routes | `routes/modules/<tat>.pages.php` | One `Inertia::render('<Tat>/<Page>')` route per page, root redirect when there is no `index` page (same rule as every stack), offline route when PWA is on, catch-all 404 last. `hub.pages.php` (written once) renders `Hub`, which is `resources/js/vue/Pages/Hub.vue` here. |
| PWA | `public/manifest-<tat>.json`, `public/sw-<tat>.js`, `arkzen/core/hooks/usePWA-<tat>.ts`, `Pages/<Tat>/Offline.vue`, `arkzen/generated/<tat>.pwa.ts` | The service worker registration is a generated module, not an edit of the entry. |
| Backend | `laravel-inertia` | `activeStack: vue-inertia` resolves to `laravel-inertia` everywhere (`backends.ts`, `start.js`, `setup.js`, `mizumi.js`, `export.js`, hub). `HandleInertiaRequests` is unchanged: it already shares `arkzen.tatemono` and `arkzen.reverb`. `RegistryReader.php` reads `web:page:vue:<name>` page names. |
| Export | `export.js` | Same monolith copy as `react-inertia`, but only the Vue frontend ships: `resources/js/vue/` scoped to `Pages/<Tat>/`, this tatemono's generated files, layouts and `usePWA`; the React entry, `resources/js/Pages`, `resources/js/arkzen` and the React `vite.config.js` are left out, and `vite.vue.config.js` becomes `vite.config.js`. `public/build-vue` is never copied; `npm run build` rebuilds it. Docker builds the assets into `public/build-vue`. |

Generated folders (`Pages/*/`, `arkzen/generated/*`, `layouts/custom/`, `hooks/usePWA-*.ts`) are ignored by `resources/js/vue/.gitignore`. Type check: `npm run typecheck` in `engine/frontend/vue-inertia` (runs that folder's `vue-tsc` and TypeScript 5.9 on `resources/js/vue/tsconfig.json`; `laravel-inertia` has TypeScript 7, which `vue-tsc` does not support yet).

### 6.8 Svelte (`engine/frontend/svelte`, done 2026-12-06)

Svelte 5 with runes, Vite, `svelte-check`. Same shape as 6.6: the runtime lives once in `engine/shared/arkzen/svelte-core/` and is synced into `arkzen/core/`; the stack owns `adapters/`, its generator (`svelte-*.ts`), `registry.ts`, `pwa-builder.ts` and the app shell. Paths are relative to `arkzen/core/`.

| Piece | File | Notes |
|---|---|---|
| Rune modules | `*.svelte.ts` plus `.ts` re-export | Runes (`$state`, `$effect`) only compile in `.svelte.ts` files. Every module that uses them has a plain `.ts` file next to it that re-exports it, so the import paths of 6.1 to 6.3 do not change (`@/arkzen/core/stores/authStore`, `hooks/useQuery`, ...). |
| Auth store | `stores/authStore.svelte.ts` | One `$state` object. `useAuthStore()` returns it (read `auth.user` in markup, call `auth.login(...)`), `useAuthStore.getState()` returns the same object. Reading a field into a local `const` reads it once; read it from `auth` where it must stay live. `useAuthStoreHydrated()` returns a readable store (`$hydrated`). Wire rules of 6.1 unchanged. |
| Router adapter | `adapters/router.ts`, `adapters/Link.svelte`, `adapters/Link.ts` | Small History API router, no library. `pathname` is a writable store updated by `navigate` and `popstate`; `useArkzenPathname()` returns it (`$pathname`). `useArkzenRouter()` returns `{ push, replace }`. `navigate` sends other origins to `location.assign`. `Link` accepts `href` or `to` and `replace`, and lets modified clicks, `target` and other origins through. `registerPageVariants` / `pageExitDuration` let the app router wait for the exit transition. |
| App shell | `src/main.ts`, `src/App.svelte`, `src/Router.svelte`, `src/NotFoundScreen.svelte` | `mount(App, { intro: true })` so the first page plays its enter transition. `Router.svelte` matches exact paths and redirects, then the longest `/<tat>/*` catch-all, then `/` (hub), else `NotFoundScreen`. Mode wait: the old page is removed, its exit runs for `pageExitDuration()` ms, then the new page mounts (Motion's `AnimatePresence mode="wait"`). |
| Data hooks | `hooks/*.svelte.ts`, `hooks/useMutation.ts` | Results are Svelte stores, so destructuring keeps them live: `const { data, isLoading } = useQuery(url)`, then `$data`. `useQuery(url, { params, enabled })` accepts a value, a getter or a store for each; getters are tracked with `$effect.pre`, so call `useQuery` during component init. `useWebSocket` returns `isConnected` / `isConnecting` stores and reconnects when `auth.token` changes. `useCRDT` returns `state` (a `$state` object) and a `clock` store. The literal lines `export.js` patches (6.6) are kept in `useQuery.svelte.ts` and `useWebSocket.svelte.ts`; `export.js` targets those files for `svelte`. |
| `web:config` | `lib/config.svelte.ts` | `useArkzenConfig()` returns `{ value }` like Vue (`cfg.value.toast`). The page wrapper calls `setArkzenConfig`. |
| Toast | `lib/toast.svelte.ts`, `components/svelte/ToastProvider.svelte` | `$state` module state, last mounted provider renders. `useToast()` returns `{ toast }`. |
| Components | `components/svelte/*.svelte`, `components/<Name>.ts` | One component each, re-exported by a `.ts` file. React props map to Svelte as: `children` is the `children` snippet; callbacks keep their React names as props (`onClose`, `onConfirm`, `onCancel`, `onSort`, `onPageChange`, `onUploadComplete`, `onUploadError`, `onFilesChange`, `onMarkerClick`, `onMapClick`, `onReorder`, `onChange`); render props are snippets. Two-way props are `$bindable`: `bind:open` (Modal, Drawer), `bind:value` (RichTextEditor), `bind:items` (SortableList). Snippets whose name would clash with a prop are renamed: Breadcrumb `separatorSnippet`, Field `labelSnippet` / `errorSnippet`, EmptyState `titleSnippet`, Table cells as `cells={{ key: snippet }}`, BaseLayout `mobileDrawer`. `Table` exports `TableColumn`, `Map` `MapMarker`, `Breadcrumb` `BreadcrumbItem`, `FileUpload` `UploadedFile` (type imports from the `.ts` file). Portals use the `use:portal` action (`lib/portal.ts`). Heavy ones: `Chart` (SVG, `svelte/transition` `draw`), `FileUpload` (native drag and drop, exported `open()`), `Map` (leaflet, `getMap()`), `RichTextEditor` (`@tiptap/core` `Editor`, no binding package), `SortableList` (pointer events, `animate:flip`). Icons from `@lucide/svelte`. |
| Animation | `lib/motion.ts`, barrel | `variantsIn` / `variantsOut` turn framer-style variants (`initial`, `animate`, `exit` with `transition.duration`, `delay`, `ease`) into Svelte transitions; `pose` applies a variant once; `animate` is re-exported from `motion`. The barrel also re-exports `fade, fly, scale, slide, blur, draw`. |
| Layouts | `layouts/svelte/*.svelte` | `AuthLayout`, `GuestLayout`, `BlankLayout`, `BaseLayout`, children as the `children` snippet. Guards read the tatemono from the props or the first path segment. |
| Page transition | wrapper | The wrapper div uses `in:variantsIn|global={pageVariants}` and `out:variantsOut|global={pageVariants}` and calls `registerPageVariants(pageVariants)`. The `<tat>Animations(pageRef)` function runs in an `$effect`. |
| Errors | `error-boundary.svelte`, `ServerErrorPage.svelte`, `not-found.svelte` | 500 is `<svelte:boundary>` with a `failed(error, reset)` snippet that renders the tatemono's `web:error:500:svelte` block with `error` and `reset` props. 404 is the `/<tat>/*` route. |
| Shared preamble | `src/pages/<tat>/components/` | The preamble of `web:components:svelte` is split like Vue, but `constants`, `hooks` and `utils` are written as `.svelte.ts` (runes allowed, imported as `./hooks.svelte`); `types.ts` stays `.ts`. A hook that hands a form object to a child with `bind:` returns one `$state` object (`bind:form={x.form}`). |
| Hub | `src/arkzen/hub.ts`, `src/arkzen/Hub.svelte` | `Hub.js` renders through Preact (`h`, `render`, `preact/hooks`), with `htmlFor` and text-field `onChange` mapped. Dev only; export removes both files and the `preact` dependency. |
| PWA | `arkzen/core/pwa-builder.ts` | Shared manifest and service worker, plus `hooks/usePWA-<tat>.ts` (stores, `onMount`) and an `offline.svelte` page. |

Generated output (all from `svelte-router.ts`): `src/pages/<tat>/<page>.svelte` wrappers, `<Pascal>Page.svelte` bodies, `components/`, `styles/`, `not-found.svelte`, `ServerErrorPage.svelte`, `error-boundary.svelte`; `arkzen/core/layouts/custom/<tat>-<name>.svelte`; `src/arkzen/generated/routes.ts` (one route per line with `tatemono: '<tat>'`, `component: () => import(...)`, catch-all `/<tat>/*`), `<tat>.animations.ts`, `<tat>.scripts.ts`, `<tat>.<name>.script.ts`; `index.html` meta, `robots.txt`, sitemap and assets like React+Vite. Bare PascalCase tags in markup (`<Modal>`, `<Link>`) are imported automatically, like Vue.

---

### 6.9 Angular (`engine/frontend/angular`, done 2026-12-07)

Angular 22, zoneless, signals, standalone components, the `@angular/build:application` (esbuild) builder, TypeScript 6, Tailwind v4 through `.postcssrc.json`, `strictTemplates`. Same shape as 6.6 and 6.8: the runtime lives once in `engine/shared/arkzen/angular-core/` (`FRAMEWORK_CORES`: `angular` → `angular-core`) and is synced into `arkzen/core/`; the stack owns `adapters/`, its generator (`angular-router.ts`, `angular-builder.ts`, `angular-watcher.ts`), `registry.ts`, `pwa-builder.ts` and the app shell. Paths are relative to `arkzen/core/`. Needs Node `^22.22.3 || ^24.15.0 || >=26` (`setup.js` checks it).

| Piece | File | Notes |
|---|---|---|
| Auth store | `stores/authStore.ts` | `useAuthStore()` returns one object whose getters read signals (`auth.user`, `auth.token`, `auth.isAuthenticated`, methods `login`, `register`, `logout`, `fetchMe`), so templates and `computed()` stay live. `useAuthStore.getState()` returns the same object. `useAuthStoreHydrated()` returns a signal that is already `true`. Wire rules of 6.1 unchanged. |
| Router adapter | `adapters/router.ts`, `adapters/Link.ts` | Over `@angular/router`. `useArkzenRouter()` returns `{ push, replace }` and `useArkzenPathname()` returns a `Signal<string>` (read it with `()`). `Link` is the directive `a[arkLink]` (`href` or `to`, `replace`). `pageExitGuard` is the `canDeactivate` guard every page route carries; it plays the exit animation before the route changes. |
| App shell | `src/main.ts`, `src/app/app.ts`, `app.config.ts`, `routes.ts`, `not-found.ts` | `bootstrapApplication`, `ArkzenErrorHandler` as `ErrorHandler`, `ToastProvider` around the `router-outlet`. `routes.ts` orders exact paths, redirects, the `/<tat>/*` catch-alls (a prefix matcher that needs at least one more segment), the hub, then `**`. The hub route sits between `// arkzen:hub:start` and `// arkzen:hub:end` so export can remove it. |
| Data hooks | `hooks/*.ts` | Must run in an injection context (a component field initializer or constructor). Results are signals: `const q = useQuery<T>(url, { params, enabled })`, then `q.data()`, `q.isLoading()`, `q.refetch()`. `url`, `params` and `enabled` accept a value, a getter or a signal (`MaybeReactive<T>`); the query refetches when they change. `useWebSocket` returns `isConnected` and `isConnecting` signals. `useCRDT` returns `state` (a signal), `update`, `merge`, `mergeMany`, `clock`. The literal lines `export.js` patches (6.6) are kept; the Reverb values are read as `((import.meta as ...).env ?? {})`. |
| `web:config` | `lib/config.ts` | `useArkzenConfig()` returns `{ get value() }` (`cfg.value.toast`). The page wrapper calls `setArkzenConfig`. |
| Toast | `lib/toast.ts`, `components/Toast.ts` | `useToast()` returns `{ toast }`; `ToastProvider` (`ark-toast-provider`) renders them. |
| Components | `components/*.ts` | Standalone, selectors `ark-modal`, `ark-drawer`, `ark-table`, ... (the generator imports them from the tags a template uses). React props map to Angular as: `children` is projected content; named content is `<ng-template arkSlot="header">` (directive `ArkSlot`, read with `findSlot`); callbacks are outputs named `closed`, `confirmed`, `cancelled`, `pageChange`, `sortChange`, `submitted`, `saved`, `mapClick`, `markerClick`, `uploadComplete`, `uploadError`, `filesChange`, `reorder`, `changed`; two-way props are `model()` signals (`[(open)]` on Modal and Drawer, `[(value)]` on RichTextEditor, `[(items)]` on SortableList). Modal and Drawer content is projected, so it is created when the parent renders, not when the overlay opens. Heavy ones: `Chart` (SVG), `FileUpload` (native drag and drop), `Map` (class `ArkMap`, selector `ark-map`, leaflet CSS is a global style in `angular.json`, marker PNGs copied to `/leaflet/` by an assets glob), `RichTextEditor` (`@tiptap/core` `Editor`), `SortableList` (pointer events plus a FLIP animation). Icons through `@lucide/angular` (`[lucideIcon]`). |
| Animation | `lib/motion.ts` | `playVariants`, `tween`, `setPose`, `resolveVariants`, `whenConnected`, `animate` (from `motion`). The wrapper plays the enter variants after the element is connected; `pageExitGuard` plays the exit variants. |
| Layouts | `layouts/*.ts` | `AuthLayout`, `GuestLayout`, `BlankLayout`, `BaseLayout` (`NavItem.icon` is a Lucide icon). Guards take the tatemono from the `tatemono` input (the wrapper always sets it) and fall back to the first path segment. A custom layout gets the `web:config` layout `className` as a host `class` attribute, not an input. |
| Page transition | wrapper | `<page>.route.ts` is a routed component; `pageVariants` from `web:animation:angular` are registered with the adapter, the exit runs in the `canDeactivate` guard, the enter in the wrapper. |
| Errors | `error-boundary.ts`, `ServerErrorPage.ts`, `not-found.ts`, `lib/error.ts` | `ArkzenErrorHandler` stores the error in the `arkzenError` signal; the per-tatemono `ArkzenErrorBoundary` swaps the page for the tatemono's `web:error:500:angular` component (inputs `error` and `reset`); `reset` or any navigation clears it. 404 is the `/<tat>/*` route. |
| Shared preamble | `src/pages/<tat>/components/` | Split like Vue: `constants.ts`, `hooks.ts`, `utils.ts`, `types.ts`; imported by name automatically. |
| Styles | `styles/<Name>.css`, `src/arkzen/styles/<tat>.css` | Decision for the old gap in section 7: no CSS Module mapping. A named block `web:style:angular:Name` becomes `styles/Name.css`, and a component class called `Name` gets `styleUrl` pointing at it (Angular's emulated view encapsulation scopes it). The global block becomes `src/arkzen/styles/<tat>.css`, pulled in by one `@import` per tatemono between `/* arkzen:imports:start */` and `/* arkzen:imports:end */` in `src/styles.css`, right after the Tailwind import. |
| Hub | `src/arkzen/hub.ts`, `hub-screen.ts` | Dev only, rendered through Preact. Reads `/arkzen-registry.json`, a static file in `public/` that `registry.ts` writes (`writeHubRegistryFile()`). It does not go through the dev proxy (a proxy `bypass` did not take effect under `ng serve`). Export removes both files, the registry file and the `preact` dependency. |
| PWA | `pwa-builder.ts` | Shared manifest and service worker, `hooks/usePWA-<tat>.ts` (signals), `offline.ts` (default export) and the `src/index.html` patch. |
| Dev server | `proxy.conf.mjs`, `angular.json` | `/api` and `/storage` go to `http://127.0.0.1:8000` (rewritten by export to `BACKEND_URL`). `outputPath: { base: "dist", browser: "" }` gives a flat `dist/`. |

Generator model: the author writes complete `@Component` classes in TypeScript (`web:page:angular:name`, class `<Pascal>Page`). The generator patches the decorator: `selector` is forced to `ark-<tat>-<page>-page`, `ark-<tat>-<name>-layout`, `ark-<tat>-server-error`, `ark-<tat>-not-found`; `imports` gets the built in components and directives the template uses plus local `@@file` components found by selector; `styleUrl` is added when the class name matches a named style block. It also adds the TypeScript imports the author left out (an import is recognised only when the clause holds identifiers, braces, commas and whitespace, so tatemonos written without semicolons are safe). Each page gets a wrapper `<page>.route.ts` with a default export class `<Pascal>Route`. The route registry has one route per line; the targets `not-found` and `offline` have no `.route` file and a default export.

Generated output (all from `angular-router.ts`): see the header of that file. `public/sitemap.xml`, `robots.txt`, manifest and service worker as on the other stacks.

### 6.10 Nuxt (`engine/frontend/nuxt`, done 2026-12-08)

Nuxt 4.7, server side rendering on (`ssr: true`), Nitro, Vite based, `app/` as `srcDir`, Tailwind v4 through `@tailwindcss/vite` in `vite.plugins`. It reads `web:*:vue` blocks (same syntax as `vue` and `vue-inertia`) and gets `vue-core` through `FRAMEWORK_CORES`. Same `arkzen/core` import paths and public names as every other stack.

| Piece | Files | Decision |
|---|---|---|
| Route files | `app/routes/<tat>/<page>.vue`, `index.vue` (redirect), `[...slug].vue` (404) | `dir.pages` is `'routes'`, so Nuxt's page scanner reads `app/routes/` only. Each route file is a thin shell: `definePageMeta({ name: '<tat>:<page>', tatemono, auth })` plus `<Page />`. The generated page wrappers, SFC bodies, components and styles live in `app/pages/<tat>/` (not scanned as routes). Route files are written in place, atomically (write then rename), only when the content changed, and stale ones are pruned. Deleting the folder or half writing a file makes the dev scanner drop the routes. |
| Head and `web:config` | `app/arkzen/generated/<tat>.meta.ts`, read by `app/app.vue` | Not in the route files. `app.vue` picks the module by `route.meta.tatemono`, calls `setArkzenConfig` before the shell renders and passes the head (title, description, Open Graph, Twitter, favicon, manifest link, theme colour) to `useHead`. Both run on the server, so the head is in the HTML. Because `app.vue` sets the config on every request, one visitor's tatemono config cannot leak into another's render (config, auth and toast stores are module singletons). |
| Router adapter | `adapters/router.ts`, `adapters/Link.ts` | Over `useRouter` / `useRoute` from `#imports`; `Link` wraps `NuxtLink` imported from `#components` (a runtime `resolveComponent('NuxtLink')` is not resolved with `components.dirs` empty). |
| Server side behaviour | `vue-core` stores and hooks | The server only renders. The auth store has no token there (no `localStorage`), so protected pages render the signed-out shell and the guard redirects on the client. The four data hooks fetch on the client (in `onMounted`), never during SSR. Heavy browser-only components (Map, Editor) render client side. The hub page is wrapped in `ClientOnly`. |
| Backend URL | `server/utils/backend.ts`, `server/routes/api/[...path].ts`, `server/routes/storage/[...path].ts` | `/api/**` and `/storage/**` are proxied by Nitro (`proxyRequest`). The base URL is read per request: `BACKEND_URL` / `NUXT_BACKEND_URL` of the running server, then a `BACKEND_URL=` line in `.env.local`, `.env.production` or `.env` of the working folder (Node does not load `.env` in production, the server does), then `runtimeConfig.backendUrl` baked at build time (default `http://127.0.0.1:8000`, rewritten to 8001 by export). No rebuild is needed to change it. |
| Dev only modules | `modules/arkzen-alias.ts`, `arkzen-ready.ts`, `arkzen-hub-registry.ts` | `arkzen-alias` puts `@/arkzen/core` (root `arkzen/core/`) ahead of Nuxt's own `@` → `app/` alias in Vite; kept in exports. `arkzen-ready` waits for the engine watcher's first build; `arkzen-hub-registry` answers `GET /api/arkzen/registry` through a dev-server handler (it loads the shared hub reader through Node, which a bundled Nitro route cannot). Both are engine only and removed from exports. |
| PWA | `pwa-builder.ts`, `public/manifest-<tat>.json`, `sw-<tat>.js`, `offline.vue` | The manifest link and theme colour are part of the head. The service worker is registered by `app.vue` on the client in production only (an inline head `<script>` breaks Vite's dev CSS handling in Nuxt). In dev the app unregisters any worker: `nuxt dev` serves a stylesheet and its JS module under one URL and the service worker caches by URL. |
| Page transition | `app.vue` | `<NuxtPage :transition="false">` with `AnimatePresence mode="wait"` and the `pageVariants` of `web:animation:vue`. |
| Errors | `app/error.vue`, `NotFoundScreen.vue`, `app/pages/<tat>/error-boundary.vue`, `ServerErrorPage.vue`, `not-found.vue` | A tatemono 404 sets HTTP status 404 on the server (`setResponseStatus`). Render errors fall back to the tatemono's 500 page through the error boundary. |
| Styles | `app/assets/css/main.css`, `app/pages/<tat>/styles/` | `<Name>.module.css` through Vite CSS Modules, as in `vue`. |
| Inertia-only tatemonos | `nuxt-builder.ts` | A tatemono whose source imports `@inertiajs/*` is skipped with a warning (the vue-inertia fixture needs Inertia's page props and cannot compile here). |

Realtime: `useWebSocket` reads `import.meta.env.VITE_REVERB_*`; the export writes them to `.env`, Docker passes them as `VITE_` build arguments.

Outputs. Server build: `npm run build` creates `.output/`, `npm start` runs `node .output/server/index.mjs` (port from `PORT`, 3001 in exports and Docker). Static path: `npm run generate` (`nuxt generate`) creates `.output/public` with prerendered pages (checked: the login page hydrates from a plain static file server). Tauri wrapping of that folder is Phase 9 and UNVERIFIED.

Export (`export.js`, `export-docker.js`): `BUILDER_MAP.nuxt`; engine only files (`nuxt-builder`, `nuxt-watcher`, `nuxt-router`, hub route and `hub.ts`, the two dev modules, the engine `[...slug].vue`); `.nuxt`, `.output`, `.data`, `dist` never copied; `app/routes/<tat>/` and `app/pages/<tat>/` are hoisted to `app/routes/` and `app/pages/` with the `/<tat>/` prefix rewritten (manifest included); `package.json` scripts `dev`, `build`, `start`, `preview`, `generate`, `postinstall`; Docker image is Node: `npm ci`, `npm run build`, `node .output/server/index.mjs` behind Caddy.

### 6.11 SvelteKit (`engine/frontend/sveltekit`, done 2026-12-08)

SvelteKit 3.5, server side rendering on, Vite 8, Svelte 5.6, TypeScript 6, Tailwind v4 through `@tailwindcss/vite`. It reads `web:*:svelte` blocks (same syntax as `svelte`) and gets `svelte-core` through `FRAMEWORK_CORES`. Same `arkzen/core` import paths and public names as every other stack. Needs Node 22.17 or newer (`setup.js` checks it).

SvelteKit 3 reads its configuration from the `sveltekit({...})` Vite plugin: there is no `svelte.config.js` (its presence is an error), the `kit:` namespace is gone, and `config.alias` is deprecated. `vite.config.ts` therefore passes `preprocess`, `adapter` and `files` to the plugin and defines `@/arkzen/core` and `@` as Vite `resolve.alias` entries (the more specific one first), mirrored in `tsconfig.json` `paths`. `tsconfig.json` extends `$app/tsconfig` and keeps `$app/types` in `types`. `Handle` is imported from `@sveltejs/kit/hooks` and `browser` from `$app/env`.

| Piece | Files | Decision |
|---|---|---|
| Route files | `src/routes/<tat>/<page>/+page.svelte`, `src/routes/<tat>/+page.svelte` for `index`, `+page.ts` (root redirect), `[...rest]/+page.ts` (404), `+error.svelte` | Thin shells that render the generated wrapper `src/pages/<tat>/<page>.svelte`. The wrappers, component bodies, styles and layouts live in `src/pages/<tat>/` (not routes). Route files are written in place, atomically (write then rename), only when the content changed, and stale ones are pruned; the route folder is never deleted on a rebuild (the dev router drops routes when it is). The root redirect is a `load` that calls `redirect(307, ...)`, so it is a real HTTP redirect on the server and a client redirect in the static build. |
| Head and `web:config` | `src/arkzen/generated/<tat>.meta.ts`, read by `src/routes/+layout.svelte` | Not in the route files. The root layout picks the module by the first URL segment (`FIXED_TATEMONO` in an export), calls `setArkzenConfig` and `setActiveTatemono` while the layout initialises (before `ToastProvider` renders, on the server and in the browser) and again in `$effect.pre` on navigation, and puts title, description, Open Graph, Twitter, favicon, manifest link and theme colour in `<svelte:head>`. The layout runs per request, so one visitor's tatemono config cannot leak into another's render (config, auth and toast stores are module singletons). |
| Router adapter | `adapters/router.svelte.ts`, `router.ts`, `Link.svelte`, `Link.ts` | Over `goto` (`$app/navigation`) and `page` (`$app/state`); the `pathname` store follows `page.url.pathname`. `navigate()` does nothing on the server. Same exported names as the Svelte stack. |
| Server side behaviour | `svelte-core` stores and hooks | The server only renders. The auth store has no token there, so guarded pages render the guard's spinner and redirect on the client. The data hooks fetch in the browser only. Heavy browser-only components initialise in `onMount`. The hub page has `ssr = false`. |
| Page transition | `lib/motion.ts` `variantsInAfter`, the page wrapper, `src/routes/+layout.svelte` | SvelteKit mounts the next route while the old one plays its out transition. The root layout stacks the children in one CSS grid cell (`.arkzen-stage > * { grid-area: 1 / 1 }`) and each wrapper delays its `in:` transition by the exit duration of the page it replaces (`pageExitDuration()`, read before `registerPageVariants`; 0 on the first page of a visit and on the server). Result: the old page fades out, then the new one enters, like Motion's `AnimatePresence mode="wait"`. `variantsInAfter` is an additive export of the shared `svelte-core`, so the `svelte` stack gets the function too and does not use it. |
| Backend URL | `src/hooks.server.ts`, `src/lib/server/backend.ts` | `handle` forwards `/api/**` and `/storage/**` (not `/api/arkzen/*`, the dev registry endpoint) to the backend, streaming request and response bodies; an unreachable backend answers 502 JSON. Dev, preview and the production server behave the same. The base URL is read per request: `BACKEND_URL` of the running server, then a `BACKEND_URL=` line in `.env.local`, `.env.production` or `.env` of the working folder, then the literal `http://127.0.0.1:8000` in `backend.ts`, which export rewrites to 8001. No rebuild is needed to change it. |
| Dev only | `vite.config.ts` `arkzenReadyPlugin`, `arkzenApiPlugin`, `src/api/arkzen/registry.ts`, `src/arkzen/hub.ts`, `Hub.svelte`, `src/routes/+page.svelte`, `+page.ts` | `arkzenReadyPlugin` waits for the engine watcher's first build; `arkzenApiPlugin` answers `GET /api/arkzen/registry` for the hub through a dev-server middleware. All are engine only and removed from exports. |
| PWA | `pwa-builder.ts`, `public/manifest-<tat>.json`, `sw-<tat>.js`, `src/pages/<tat>/offline.svelte` | The manifest link and theme colour are part of the head. The service worker is registered by the root layout in the browser in production only; in dev the layout unregisters any worker (the dev server serves a stylesheet and its JS module under one URL and a worker caches by URL). `index.html` is not patched (there is none). |
| Errors | `src/routes/+error.svelte`, `src/routes/<tat>/+error.svelte`, `NotFoundScreen.svelte`, `error-boundary.svelte` | The catch-all route calls `error(404)`, so an unknown sub-path answers HTTP 404 and renders the tatemono's 404 page; other errors render its 500 page (`ServerErrorPage`, with `error` and `reset`). A render error inside a page falls back to the same page through `<svelte:boundary>`. A path no tatemono owns renders `NotFoundScreen`. |
| Styles | `src/app.css`, `src/pages/<tat>/styles/` | `<Name>.module.css` through Vite CSS Modules, as in `svelte`. |
| Generated output | `.gitignore` | `src/pages/`, `src/routes/<tat>/`, `src/arkzen/generated/*`, `public/*` and the per tatemono PWA hooks and layouts are generated on every start and are not committed (`.gitkeep` files keep the folders). |

Realtime: `useWebSocket` reads `import.meta.env.VITE_REVERB_*`; the export writes them to `.env`, Docker passes them as `VITE_` build arguments.

Outputs. Server build: `npm run build` (`svelte-kit sync`, `svelte-check`, `vite build` with `adapter-node`) creates `build/`, `npm start` runs `node build/index.js` (port from `PORT`, 3001 in exports and Docker). Static path: `npm run build:static` sets `ARKZEN_STATIC=1`, which selects `adapter-static` (`fallback: 'index.html'`, output `build-static/`) and defines `__ARKZEN_STATIC__`, which turns server rendering off in the root `+layout.ts`. The result is a single page app (checked: login form, 404 page and the root redirect work from a plain static file server that falls back to `index.html`). It has no server, so `/api` and `/storage` need a web server that forwards them. Tauri wrapping of `build-static/` is Phase 9 and UNVERIFIED.

Export (`export.js`, `export-docker.js`): `BUILDER_MAP.sveltekit`; engine only files (`sveltekit-builder`, `sveltekit-watcher`, `sveltekit-router`, hub files, the engine `+page.svelte`, `+page.ts` and `+error.svelte`, the dev plugins in `vite.config.ts`); `.svelte-kit`, `build`, `build-static`, `dist` never copied; `src/routes/<tat>/` and `src/pages/<tat>/` are hoisted with the `/<tat>/` prefix rewritten (manifest included), `FIXED_TATEMONO` in the root layout is set to the tatemono; `package.json` scripts `dev`, `check`, `build`, `build:static`, `start`, `preview`, `prepare`, with `preact`, `concurrently`, `tsx`, `chokidar` and `ts-morph` removed; Docker image is Node: `npm ci`, `npm run build`, `node build/index.js` behind Caddy. `npm ci` with only `package.json` and `package-lock.json` works (the `prepare` script does not fail without app files).

---

## 7. Build-time helpers a framework-web router may call

| Synced file | Allowed | Not allowed |
|---|---|---|
| `lib/dsl-style-emitter.ts` | `emitTatemonoStyles({ styles }, tatemonoDir)`. Pass `{ styles: [styleGlobal, ...styles] }` (the global section has no `name`, which is what the emitter expects). Writes `styles/global.css` and `styles/<Name>.module.css`. | |
| `assets.ts` | `categorizeAssets`, `copyAssetsToPublic`, `cleanOldAssets` | |
| `sitemap.ts` | `generateSitemap`, `writeSitemap` | |
| `pwa-builder.shared.ts` | `parsePWAConfig`, `generateManifest`, `generateServiceWorker`, `generateSWRegistration`, `writePWAPublicFiles` | `generatePWAHook`, `writePWAHook`, `generateOfflinePageJSX` (they emit React source) |

`<Name>.module.css` works through Vite CSS Modules in the Vue, Svelte, Nuxt and SvelteKit stacks. Angular has no CSS Module class mapping by default, so the Angular router does not call the emitter: it writes `web:style:angular:Name` as `styles/<Name>.css` and sets `styleUrl` on the component with that class name (6.9). `lib/dsl-style-emitter.ts` is excluded from the Angular app compile in `tsconfig.app.json`.

---

## 8. Dev server, production URL and export

Rules every web stack follows (from the 2026-12-02 export work, verified in `export.js`):
- The dev proxy forwards `/api` and `/storage` to the backend. Write the target exactly as `target: 'http://127.0.0.1:8001'` (or `localhost`, port `8000` or `8001`): `backendEnvPatch` matches that literal and rewrites it to `BACKEND_URL`. A config that does not match needs its own branch in `export.js`.
- Export writes `BACKEND_URL` to `.env` (`.env.local` for Next.js) and writes `.env.production.example`. Database file and secrets survive re-export.
- Engine-only files are left out of the export through `ENGINE_ONLY_FRONTEND` (watcher, builder, router, parser, validator, backend-bridge).

### 8.1 Desktop wrappers (Tauri and Electron), Phase 9

A desktop app wraps one web stack. The wrapper never renders anything itself.

**Dev.** `start.js` runs the active web stack and the shell loads its dev URL (`http://localhost:3000`, or `:5173` for an Inertia stack). Electron (`main.js`) loads `DESKTOP_DEV_URL`. Tauri dev merges `tauri.runtime.conf.json` with `devUrl`. This works for every web stack, SSR or not.

**Tauri production needs static files.** `engine/frontend/tauri/web-stacks.mjs` is the one table that says how each web stack makes them:

| Web stack | Command | `frontendDist` |
|---|---|---|
| `react-vite`, `vue`, `svelte`, `angular` | `npm run build` | `dist` |
| `nuxt` | `npm run generate` | `.output/public` |
| `sveltekit` | `npm run build:static` (`ARKZEN_STATIC=1`) | `build-static` |

`nextjs`, `tanstack-start`, `astro`, `react-inertia` and `vue-inertia` are refused: they need a server or a Laravel monolith. `tauriWebSupport(stack)` returns `{ ok, reason }` and is used by every guard below.

**Where it is enforced.**
- `engine/frontend/tauri/scripts/build.mjs` (`npm run build` in the Tauri folder): reads `activeStack` from `arkzen.json` (`ARKZEN_WEB_STACK` overrides), refuses a stack with no static output, runs its build command, checks `<dist>/index.html`, writes `tauri.runtime.conf.json` with the absolute `frontendDist`, runs `tauri build` (extra arguments pass through, for example `--no-bundle`) and removes the runtime file. The old command is `build:raw`.
- `export.js --stack=tauri|electron --web=<stack>`: `--web` is valid only with a desktop shell, the stack must be a web stack, and for Tauri it must pass `tauriWebSupport`. Without `--web` the export is `react-vite`, byte identical to before. The exported project is the web stack's frontend. For Tauri it gets `src-tauri/` (without `target/` and `gen/`), a rewritten `tauri.conf.json` (`devUrl` `http://localhost:3001`, `beforeDevCommand` `npm run dev`, `beforeBuildCommand` and `frontendDist` from the table), and, for a non react-vite web stack, `tauri:dev` and `tauri:build` scripts plus `@tauri-apps/cli` ^2.5.0 in `devDependencies`. Electron exports get `electron-shell/`.
- `mizumi.js`: the desktop export wizard asks which web stack to wrap, `mizumi export <name> tauri --web=<stack>` skips the question, and `mizumi web <stack>` and `mizumi desktop tauri` warn when the pair has no static output.
- `export-docker.js` rejects a desktop export (`--docker`); a Docker export is of the web stack.

**Known limits (same as the existing `react-vite` desktop export).**
- The packaged Tauri app fetches `/api` relative to `tauri://localhost`, so it cannot reach a backend. The window opens and renders; data calls fail until an API base is added. Not fixed in Phase 9.
- Electron loads only its dev URL. `electron-builder.json` `extraResources` still names `../react-vite/dist`, which is never loaded. Not fixed in Phase 9.
- `src-tauri/icons/icon.png` is a placeholder (a Tauri build stops without it). Replace it for a real app.

---

## 9. Engine files that must learn each new stack

Read 2026-12-03. Each phase adds its stack to these; Phase 10 adds Android and Compose Desktop.

| File | Entry | Today |
|---|---|---|
| `export.js` | `BUILDER_MAP` | 15 entries (`vue`, `vue-inertia`, `svelte`, `angular`, `nuxt`, `sveltekit` added). A stack missing from it falls back to the Next.js builder silently (`lynx` has no entry today). |
| `export.js` | `ENGINE_ONLY_FRONTEND` | lists watcher, builder and router files per stack by exact path |
| `export.js` | `FRONTEND_DIR`, `desktopWeb` | desktop exports use the web stack named by `--web=` (default `react-vite`); see section 8.1 |
| `export.js` | `isNative`, Kotlin export | `isNative` remains `native`, `expo`, `react-native`, `lynx`; a separate frontend-only branch exports `android` and `compose-desktop` Gradle projects. |
| `export.js` | `isInertia`, `isVueInertia` | `react-inertia` and `vue-inertia` are the monolith exports; `isVueInertia` switches the copied frontend (6.7). |
| `export.js` | BACKEND_URL branch | one `if` per stack: `nextjs`, `react-vite` or desktop, `astro`, `tanstack-start`, `vue`, `svelte`. `react-vite`, desktop, `vue` and `svelte` share `patchEngineViteConfig()` (proxy to `BACKEND_URL`, engine-only Vite plugins removed). `angular` patches `proxy.conf.mjs` (port 8000 to 8001, then the same `backendEnvPatch()`). `nuxt` has no dev proxy file: the Nitro proxy reads `BACKEND_URL` at runtime, and export patches only the baked default in `nuxt.config.ts` (8000 to 8001) and writes `BACKEND_URL` to `.env`. |
| `export.js` | WebSocket glue | patches `arkzen/core/hooks/useWebSocket.ts` for every non-Next web stack; a missing file is skipped without a message. `vue` and `svelte` read `VITE_REVERB_*` directly and are skipped. For `svelte` the `--backend=none` patches target `useWebSocket.svelte.ts` and `useQuery.svelte.ts`. |
| `export.js` | Vue route and file scoping | `vue` keeps only the lines of `routes.ts` with `tatemono: '<tat>'`, only `layouts/custom/<tat>-*.vue` and `hooks/usePWA-<tat>.ts`, adds `.vue` to the URL prefix rewrite, writes a standalone `src/router.ts`, and removes `src/api/arkzen`, `src/arkzen/hub.ts`, `arkzen/sync.ts`. |
| `export.js` | Svelte route and file scoping | `svelte` does the same with `.svelte` layouts and `.svelte` in the prefix rewrite (`/<tat>/*` becomes `/*`), writes a standalone `src/Router.svelte` without the hub branch, removes `src/arkzen/Hub.svelte` too, and drops `preact` from `package.json` and `package-lock.json` so `npm ci` works. Build script: `svelte-check && vite build`. |
| `export.js` | Angular route and file scoping | `angular` keeps only the lines of `routes.ts` with `tatemono: '<tat>'`, `layouts/custom/<tat>-*.ts`, `hooks/usePWA-<tat>.ts`, `src/arkzen/styles/<tat>.css`, `public/manifest-<tat>.json` and `sw-<tat>.js`; leaves out `dist/`, `.angular/`, `out-tsc/` and `public/arkzen-registry.json`; removes the hub region of `src/app/routes.ts`, `src/arkzen/hub.ts`, `hub-screen.ts`, `arkzen/sync.ts` and `preact` (also from the lockfile); scopes the `@import` lines in `src/styles.css`; rewrites the URL prefix in `src/index.html` and the manifest too (service worker scope, `start_url`); fixes the slug in `src/main.ts`. Angular's builder injects no `VITE_*` values, so `useWebSocket.ts` gets the Reverb host, port, scheme and key written into it (`localhost:8081`, `arkzen-key`); the Docker build rewrites them from its build arguments with `sed`. Scripts: `ng serve --port 3001`, `ng build`. |
| `export.js` | Nuxt route and file scoping | `nuxt` is its own branch in the copy filter, ahead of the generic `app/` rule (Nuxt's `app/` is its srcDir): it keeps `app/routes/<tat>/`, `app/pages/<tat>/`, `app/arkzen/generated/<tat>.*`, the tatemono's layouts, manifest and service worker, drops the hub and dev modules, and step 10 hoists the two folders (the generic `src/pages` hoist is skipped). |
| `export.js` | SvelteKit route and file scoping | `sveltekit` is its own branch in the copy filter: it keeps `src/routes/<tat>/`, `src/pages/<tat>/`, `src/arkzen/generated/<tat>.*`, the tatemono's layouts, manifest and service worker, and the root `+layout.svelte` and `+layout.ts`; it drops the hub (`src/routes/+page.svelte`, `+page.ts`, `+error.svelte`, `src/arkzen/hub.ts`, `Hub.svelte`, `src/api/arkzen`), `.svelte-kit`, `build`, `build-static` and `dist`. Step 10 hoists `src/routes/<tat>/` (own hoist) and `src/pages/<tat>/` (the generic hoist). Glue: `package.json` scripts, `vite.config.ts` loses the two engine plugins, `src/lib/server/backend.ts` default 8000 to 8001, `FIXED_TATEMONO` set in `src/routes/+layout.svelte`, manifest prefix stripped, `.env` Reverb values when realtime. No router file is written: the route files are the router. |
| `export-docker.js` | `DOCKER_STACKS`, `FRONTENDS` (`label`, `port`, `prefix`), `frontendDockerfile` switch, `MANUAL_FRONTEND` | 5 React stacks plus `vue`, `svelte` and `angular` (nginx static from `dist`, like `react-vite`), `sveltekit` (Node image, `node build/index.js`, port 3001, `.svelte-kit`, `build` and `build-static` in `.dockerignore`) and `nuxt` (Node image, `node .output/server/index.mjs`, port 3001, `VITE_` realtime build arguments) and `vue-inertia` (one Laravel image like `react-inertia`, assets in `public/build-vue`). Static SPA uses nginx (`react-vite`); SSR stacks run Node (`node:22-bookworm-slim`). An unknown stack is kind `unknown` and Docker is rejected. |
| `export-docker.js` | `MOBILE_STACKS`, `DESKTOP_STACKS` | `expo`, `react-native`, `lynx`, `native`, `android`; `tauri`, `electron`, `compose-desktop` |
| `export-openapi.js` | `FALLBACK_FRONTENDS` | Works with any stack that has `node_modules/tsx` and `arkzen/core/parser.ts`. `vue`, `vue-inertia`, `svelte`, `angular`, `nuxt` and `sveltekit` are last in the fallback list. |
| `setup.js` | `FRONTEND_STACKS` (`category`, `dir`), requirement checks, default `arkzen.json` `stacks` | 19 stacks total, including `android` (app) and `compose-desktop` (desktop). `INERTIA_STACKS` decides the `laravel-inertia` backend and its `node_modules`. For `angular` it checks the Node version (`^22.22.3 || ^24.15.0 || >=26`) and counts `.angular` and `dist` as cache. | For `sveltekit` it checks Node 22.17 or newer and counts `.svelte-kit`, `build` and `build-static` as cache.
| `mizumi.js` | stack maps, labels and export wizard | Adds `android` as an app stack and `compose-desktop` as a desktop stack. Kotlin exports skip backend selection; `--api-url` is passed to the generator. |
| `start.js` | `startAppStack`, desktop watcher | Android runs only its generator watcher, with no second bundler. Compose Desktop runs a generator watcher without forcing a web stack. Both write a Gradle project under their stack's `generated/` folder. |
| hub (`engine/shared/arkzen/hub`) | `Hub.js` `frontendLabels`, `filters.js` `FRONTEND_TARGETS.web`, `registry.ts` `WEB_FRAMEWORK_FRONTENDS` | `vue`, `vue-inertia`, `svelte` and `angular` (`Angular`) added. `registry.ts` lists the React web stacks only when a tatemono has plain `web:page` blocks (or web blocks and no framework pages), lists `Vue + Vite` and `Vue + Inertia` when it has `web:page:vue` blocks `Svelte + Vite` when it has `web:page:svelte` blocks and `Angular` when it has `web:page:angular` blocks, and reads page names from all of them. `laravel-inertia/app/Arkzen/Readers/RegistryReader.php` applies the same rules for the Laravel-served hub. | `nuxt` and `sveltekit` added: `registry.ts` lists `SvelteKit` next to `Svelte + Vite` for `web:page:svelte` tatemonos (and the Laravel `RegistryReader.php` mirror).
| `shared-sync.ts` | `STACK_SYNC_SETS`, `FRAMEWORK_CORES` | all 19 stack ids (done in Phase 2); `FRAMEWORK_CORES` adds `vue-core` for `vue`, `vue-inertia`, `nuxt` (Phase 4) `svelte-core` for `svelte`, `sveltekit` (Phase 5) and `angular-core` for `angular` (Phase 6); header v4.3 |
| `backends.ts` | `resolveActiveBackend` | `react-inertia` and `vue-inertia` resolve to `laravel-inertia` |

---

## 10. Native toolkit stacks

- Sync: engine-core only. No web-core or native-core file applies.
- The generator reads `parsed.nativeToolkits[token]`, `nativeConfig` (exposed as `C`), `nativeMeta` (the `android:`, `ios:`, `flutter:` maps), `desktopConfig` and `frames`, and writes a complete project into `generated/`.
- The generated project builds with no Pluffy file present.
- API base URL is a build setting, like `EXPO_PUBLIC_ARKZEN_BACKEND_URL` (default `http://localhost:8000`) in the Expo store. The auth wire rules of 6.1 apply (same endpoints, token as Bearer header); token storage is DataStore, Keychain or secure storage instead of `localStorage` and cookies.
- Export copies `generated/` to `projects/<stack>/<tat>/`.

### 10.1 Kotlin stacks: `android` and `compose-desktop` (Phase 10; Gradle builds verified in CI)

- **Shared emitter.** `engine/shared/arkzen/native-kt/` contains `kt-emitter.ts`, `kt-stack.ts`, templates, pinned versions and the Gradle wrapper. Each stack syncs engine-core with the existing `toolkit-native` profile, then copies `native-kt` into its gitignored `arkzen/core/native-kt/`. The parser and shared sync implementation are unchanged.
- **Stack folders.** `engine/frontend/android` and `engine/frontend/compose-desktop` contain `package.json`, `arkzen.ts` and `arkzen/sync.ts`. The generator writes a complete Gradle project to `generated/`; exports write to `projects/<stack>/<tat>/`.
- **Author code.** `@arkzen:native:page:kt:<name>` defines a `@Composable fun <Pascal>Screen(...)`; layouts define `<Pascal>Layout(..., content: @Composable () -> Unit)`; error blocks define `NotFoundScreen` and `ErrorScreen(reset)`. Parameters of type `Api`, `Nav`, `AuthStore` and `Toasts` are injected; other parameters require defaults. Imports at the top of a block are merged into the generated file. `@@file` splits a components block into files.
- **Runtime.** Generated projects include `Api`, `AuthStore`, `Nav`, `ArkzenRouter`, `rememberQuery`, `rememberMutation`, loading/empty states, modal, field, form, toasts and auth/guest guards. Requests use Bearer tokens; PATCH is sent as POST with `X-HTTP-Method-Override`. `rememberQuery` caches for five minutes by default, retries network/server failures three times, and does not retry 4xx responses.
- **Configuration.** Theme values from `native:config` are exposed through `C`. Android reads its `android:` map from `meta:native`; `native:frame:android` supplies `FrameImpl.kt`. Compose Desktop reads `desktop:config` for window settings and `desktop:frame:compose` for window/menu code.
- **Backend URL.** Android reads `arkzenBackendUrl` from `gradle.properties` (default `http://10.0.2.2:8000` for an emulator); desktop reads `ARKZEN_BACKEND_URL` at runtime (default `http://localhost:8000`). `--api-url=<url>` overrides the generated address.
- **Run and export.** `node start.js` runs only the generator watcher for Android and Compose Desktop; it does not launch Gradle. Use the generated Gradle wrapper to build/run. `node export.js <name> --stack=android|compose-desktop [--api-url=<url>]` exports the frontend only; export the backend separately. Docker is unsupported.
- **Toolchain.** Versions are pinned in `versions.ts`; builds need JDK 17+ and the Gradle wrapper downloads its distribution. Android additionally needs the Android SDK. CI run 2026-12-11 (`.github/workflows/verify-native.yml`): `compose-desktop-notes` passes `gradlew compileKotlin` and `android-notes` passes `gradlew assembleDebug` (Compose 1.12.x needs `compileSdk` 37, so `targetSdk` is pinned separately at 36). Live backend requests and running the apps are still UNVERIFIED.
- **Limits.** WebSocket realtime is not implemented. Android preferences use SharedPreferences and desktop uses `java.util.prefs`; neither uses DataStore. Fonts and Compose Desktop font resource loading, and running either app, remain UNVERIFIED.

### 10.2 Flutter stack: `flutter` (Phase 11; analyze, test and Android build verified in CI)

- **One stack, both categories.** `engine/frontend/flutter` is selectable as `app` (`node mizumi.js app flutter`) and as `desktop` (`node mizumi.js desktop flutter`). It is one generated Flutter project that targets Android, iOS, Windows, macOS and Linux. `node start.js` runs one generator watcher, with no web wrap and no Flutter auto-launch, even when both categories select it.
- **Shared emitter.** `engine/shared/arkzen/native-dart/` holds `dart-emitter.ts` (`generateFlutterProject`), `dart-stack.ts` (`runDartStack`: watcher and `--export`), the templates and `versions.ts`. `arkzen/sync.ts` of the stack runs `shared-sync` (profile `toolkit-native`, engine-core only) and copies `native-dart` to `arkzen/core/native-dart/` (gitignored). The parser, types and `shared-sync.ts` are unchanged.
- **Author code.** `@arkzen:native:page:dart:<name>` bodies define a widget class `<Pascal>Screen`; layouts `<Pascal>Layout` with a `child` parameter; 404 `NotFoundScreen`; 500 `ErrorScreen` with a `VoidCallback reset`. Constructors use named parameters. Parameters of type `Api`, `Nav` and `AuthStore` are injected; other parameters need a default or must be nullable. Imports at the top of a block are merged into the file header. `C` holds theme colors and `F` font families.
- **Frames.** `native:frame:flutter` defines `class Frame` with a `child` (the router); `desktop:frame:flutter` defines `setup()`, called in `main()` after the window is initialized.
- **Runtime** (generated under `lib/arkzen/`): `Api`, `AuthStore`, `Nav`, `ArkzenRouter`, `ArkzenQuery` and `ArkzenMutation` with builders, loading/empty states, modal, field, form, toasts and auth/guest guards. PATCH uses a real PATCH request. Layout and guard semantics match the Vue router (`+auth`, `+guest`, parent chains and root redirect).
- **Configuration.** Theme and fonts come from `native:config`; fonts are emitted to `assets/fonts` and `pubspec.yaml`. The `flutter:` map in `meta:native` supplies application id, version, Android minimum SDK, icon, orientation and permissions. `desktop:config` configures window size, title and resizability using `window_manager`.
- **Platform folders.** The generated project initially omits platform folders. `dart tool/setup_platforms.dart` runs `flutter create` and patches Android network access and app settings, macOS network entitlement and iOS development ATS settings. The watcher runs this once when the Flutter SDK is available; otherwise it prints the manual command.
- **Backend address.** `ARKZEN_BACKEND_URL` is a compile-time define (`flutter run --dart-define=ARKZEN_BACKEND_URL=http://192.168.1.10:8000`). The default is `http://localhost:8000`; the Android emulator generally needs `http://10.0.2.2:8000`. `--api-url` on export bakes in another URL.
- **Export.** `node export.js <name> --stack=flutter [--api-url=<url>]` writes a frontend-only project to `projects/flutter/<name>/`; export the backend separately. Docker is unsupported.
- **Limits.** WebSocket realtime and Flutter web output are not generated. Token storage uses `shared_preferences` and is not encrypted at rest. The custom navigation back stack does not support iOS swipe-back. Flutter exceptions during widget build are not automatically routed to the error screen.
- **Versions and verification.** Dart SDK `^3.9.0`, `http ^1.5.0`, `shared_preferences ^2.5.3`, `window_manager ^0.5.0`, `flutter_lints ^6.0.0`. The sandbox verified installation, sync, TypeScript checking, generation, watcher/export wiring and Dart syntax parsing. CI run 2026-12-11 on Linux: `dart tool/setup_platforms.dart`, `flutter pub get`, `flutter test` (3 tests) and `flutter build apk --debug` pass; `flutter analyze` reported no errors, and the lint infos are silenced by an `ignore_for_file` line the emitter writes at the top of every generated Dart file. The iOS, web, Windows, macOS and Linux builds, running the app, and live backend requests remain UNVERIFIED.

### 10.3 Swift stacks: `ios` and `macos` (Phase 13; Xcode builds and tests verified in CI)

- **Two stacks, one emitter.** `engine/frontend/ios` (category `app`: `node mizumi.js app ios`) and `engine/frontend/macos` (category `desktop`: `node mizumi.js desktop macos`). Both read `@arkzen:native:*:swift` blocks and write an Xcode project description into their own `generated/` folder. `node start.js` runs one generator watcher per selected stack, with no web wrap and no Xcode auto-launch.
- **Shared emitter.** `engine/shared/arkzen/native-swift/` holds `swift-emitter.ts` (`generateSwiftProject`, with `target: 'ios' | 'macos'`), `swift-stack.ts` (`runSwiftStack`: watcher and `--export`), the templates and `versions.ts`. Each stack's `arkzen/sync.ts` runs `shared-sync` (profile `toolkit-native`, engine-core only) and copies `native-swift` to `arkzen/core/native-swift/` (gitignored). The parser, types and `shared-sync.ts` are unchanged.
- **Project format.** The emitter writes `project.yml`, an XcodeGen spec, plus the Swift sources and a unit test target. `xcodegen generate` turns it into `<Module>.xcodeproj`; the emitter does not write `.pbxproj` files. The watcher runs `xcodegen generate` after each generation on a Mac with XcodeGen, and otherwise prints what is missing. Building is `xcodebuild -project <Module>.xcodeproj -scheme <Module> -destination ... CODE_SIGNING_ALLOWED=NO build`. The module, target and scheme name is the PascalCase tatemono name (`ios-notes` gives `IosNotes`).
- **One Swift module.** All generated and authored files share one module, so two tatemonos in one project cannot define the same type name. The emitter skips a clashing tatemono with a warning. `targets: [ios]` or `targets: [macos]` in a block header keeps a block (and, when all pages carry it, the whole tatemono) out of the other stack.
- **Author code.** `@arkzen:native:page:swift:<name>` bodies define `struct <Pascal>Screen: View`; layouts `struct <Pascal>Layout<Content: View>: View` with a `content` parameter (`let content: Content` or `init(@ViewBuilder content: () -> Content)`); 404 `struct NotFoundScreen`; 500 `struct ErrorScreen` with a `reset: () -> Void` property. The emitter reads the initializer: an explicit `init(...)` (the first one), else the memberwise one rebuilt from the stored properties. Parameters of type `Api`, `Nav` and `AuthStore` are injected by type, other parameters need a default value or must be optional. A struct with a private stored property (for example `@State private var`) and no explicit `init` gets a warning, because Swift makes its memberwise initializer private. Leading `import` lines of a block are merged into the file header; `Foundation` and `SwiftUI` are always imported. `C` holds theme colors and `F` font names.
- **Frames.** `native:frame:ios` defines `struct Frame<Content: View>: View` with a `content` parameter (the router is passed as the content). `desktop:frame:macos` defines one or more `struct <Name>: Scene` or `struct <Name>: Commands` with no required init parameters; the app adds scenes to its body and commands to `.commands { }`. Without a frame the default is a pass-through.
- **Runtime** (generated under `Sources/Arkzen/`): `JSONValue` (answers are decoded into it; reading never crashes), `Api`, `AuthStore`, `Nav`, `ArkzenRouter` (fade between screens), `ArkzenQuery` and `ArkzenMutation` with `ArkzenQueryView` and `ArkzenMutationView`, `ArkzenLoading`, `ArkzenEmptyState`, `ArkzenField`, `ArkzenForm`, the `.arkzenModal` modifier, `Toasts` and `ArkzenToastHost`, and the auth and guest guards. Cache, retry, error messages, per-tatemono token map (`arkzen-auth-tokens`) and layout and guard semantics match the Flutter and Vue runtimes. PATCH is a real PATCH request.
- **Configuration.** Theme and fonts come from `native:config`; font files are copied to `Resources/Fonts` and registered at launch (`F.<role>` is the file name, which must equal the font's own name for `Font.custom`). `meta:native` supplies the `ios:` map (`bundle_id`, `version`, `build`, `deployment_target`, `icon` as a 1024 pixel png, `orientation`, `permissions` as `NS...UsageDescription` keys). **Addition to the plan (7.3.4):** a `macos:` map with the same keys is read by the macos stack and falls back to the `ios:` map, so one tatemono can serve both. `status_bar_style` and `splash` are ignored with a warning; the macOS `icon` is ignored with a warning. `desktop:config` sets the window on macOS (`defaultSize`, minimum size, `windowResizability`, title).
- **Network and sandbox.** Info.plist gets `NSAppTransportSecurity` with `NSAllowsArbitraryLoads` (development; remove before shipping). The macOS app is sandboxed with the `com.apple.security.network.client` entitlement. Both are written through XcodeGen `info:` and `entitlements:`.
- **Backend address.** In this order: the `ARKZEN_BACKEND_URL` environment variable of the run, the `ArkzenBackendUrl` Info.plist entry (the `ARKZEN_BACKEND_URL` build setting, `xcodebuild ... ARKZEN_BACKEND_URL=http://192.168.1.10:8000`), then the address baked in at generation (`--api-url` on export, default `http://localhost:8000`). The iOS simulator shares the host network; a phone needs a LAN address.
- **Export.** `node export.js <name> --stack=ios|macos [--api-url=<url>]` writes a frontend-only project to `projects/<stack>/<name>/`; export the backend separately. Docker is unsupported.
- **Limits.** No WebSocket realtime. Token storage is `UserDefaults`, not the Keychain. The own back stack has no iOS swipe-back. Errors that Swift cannot catch are not routed to the error screen; use `ArkzenErrors.crash(error)` for failures you catch. Requires iOS 16 and macOS 13 as minimum deployment targets.
- **Versions and verification.** Swift language mode 5, deployment targets iOS 16.0 and macOS 13.0, XcodeGen 2.38 or newer. No package dependencies. The sandbox verified installation, sync, TypeScript checking, generation for both stacks, the export wiring and Swift syntax parsing (tree-sitter). CI run 2026-12-11 on a GitHub `macos-latest` runner (Xcode 26.6): `xcodegen generate`, `xcodebuild build` and `xcodebuild test` succeed for `ios-notes` (iOS Simulator, 4 tests) and `macos-notes` (4 tests), with no Swift source warnings. Running the apps on a simulator or device, the Info.plist, ATS and sandbox behavior at run time, and live backend requests remain UNVERIFIED.

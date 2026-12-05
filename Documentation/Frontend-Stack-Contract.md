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
| Node version | `setup.js` only checks that a `node` command exists. Nuxt 4.7 and Angular 22.3 declare `^22.22.3 \|\| ^24.15.0 \|\| >=26` (registry, 2026-11-25). Vite 8 and the Vue and Svelte plugins accept `^20.19 \|\| >=22.12`. The engine sandbox runs 22.23.5. Phase 6 and Phase 7 add a version check to `setup.js` before either stack is offered. |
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

Framework runtimes are picked by `FRAMEWORK_CORES` in `shared-sync.ts` (v4.2, 2026-12-06): `vue`, `vue-inertia` and `nuxt` get every entry of `engine/shared/arkzen/vue-core/`, `svelte` and `sveltekit` get every entry of `engine/shared/arkzen/svelte-core/`, on top of the framework-web set. Angular gets its core the same way when Phase 6 adds it. Verified 2026-12-05 (v4.1) and 2026-12-06 (v4.2): the sync copies the same files as v4.0 for every stack that has no framework core, and v4.2 copies the same files as v4.1 for every stack except `svelte` and `sveltekit`.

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
- `useWebSocket` reads the Reverb host, port, scheme and app key from the framework's public env prefix (`VITE_REVERB_*` for Vite stacks, Nuxt and Angular to be decided). React reads `NEXT_PUBLIC_REVERB_*` and `export.js` rewrites that for Vite and Astro; a new stack reads the right prefix directly.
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

## 7. Build-time helpers a framework-web router may call

| Synced file | Allowed | Not allowed |
|---|---|---|
| `lib/dsl-style-emitter.ts` | `emitTatemonoStyles({ styles }, tatemonoDir)`. Pass `{ styles: [styleGlobal, ...styles] }` (the global section has no `name`, which is what the emitter expects). Writes `styles/global.css` and `styles/<Name>.module.css`. | |
| `assets.ts` | `categorizeAssets`, `copyAssetsToPublic`, `cleanOldAssets` | |
| `sitemap.ts` | `generateSitemap`, `writeSitemap` | |
| `pwa-builder.shared.ts` | `parsePWAConfig`, `generateManifest`, `generateServiceWorker`, `generateSWRegistration`, `writePWAPublicFiles` | `generatePWAHook`, `writePWAHook`, `generateOfflinePageJSX` (they emit React source) |

`<Name>.module.css` works through Vite CSS Modules in the Vue, Svelte, Nuxt and SvelteKit stacks. Angular has no CSS Module class mapping by default; the Angular router maps `web:style:angular:Name` to component styles itself (unverified, decided in Phase 6).

---

## 8. Dev server, production URL and export

Rules every web stack follows (from the 2026-12-02 export work, verified in `export.js`):
- The dev proxy forwards `/api` and `/storage` to the backend. Write the target exactly as `target: 'http://127.0.0.1:8001'` (or `localhost`, port `8000` or `8001`): `backendEnvPatch` matches that literal and rewrites it to `BACKEND_URL`. A config that does not match needs its own branch in `export.js`.
- Export writes `BACKEND_URL` to `.env` (`.env.local` for Next.js) and writes `.env.production.example`. Database file and secrets survive re-export.
- Engine-only files are left out of the export through `ENGINE_ONLY_FRONTEND` (watcher, builder, router, parser, validator, backend-bridge).

---

## 9. Engine files that must learn each new stack

Read 2026-12-03. Each phase adds its stack to these; Phase 9 closes the desktop and Docker parts.

| File | Entry | Today |
|---|---|---|
| `export.js` | `BUILDER_MAP` | 12 entries (`vue`, `vue-inertia`, `svelte` added). A stack missing from it falls back to the Next.js builder silently (`lynx` has no entry today). |
| `export.js` | `ENGINE_ONLY_FRONTEND` | lists watcher, builder and router files per stack by exact path |
| `export.js` | `FRONTEND_DIR` | desktop exports use `react-vite` (hard wired) |
| `export.js` | `isNative` | `native`, `expo`, `react-native`, `lynx` |
| `export.js` | `isInertia`, `isVueInertia` | `react-inertia` and `vue-inertia` are the monolith exports; `isVueInertia` switches the copied frontend (6.7). |
| `export.js` | BACKEND_URL branch | one `if` per stack: `nextjs`, `react-vite` or desktop, `astro`, `tanstack-start`, `vue`, `svelte`. `react-vite`, desktop, `vue` and `svelte` share `patchEngineViteConfig()` (proxy to `BACKEND_URL`, engine-only Vite plugins removed). |
| `export.js` | WebSocket glue | patches `arkzen/core/hooks/useWebSocket.ts` for every non-Next web stack; a missing file is skipped without a message. `vue` and `svelte` read `VITE_REVERB_*` directly and are skipped. For `svelte` the `--backend=none` patches target `useWebSocket.svelte.ts` and `useQuery.svelte.ts`. |
| `export.js` | Vue route and file scoping | `vue` keeps only the lines of `routes.ts` with `tatemono: '<tat>'`, only `layouts/custom/<tat>-*.vue` and `hooks/usePWA-<tat>.ts`, adds `.vue` to the URL prefix rewrite, writes a standalone `src/router.ts`, and removes `src/api/arkzen`, `src/arkzen/hub.ts`, `arkzen/sync.ts`. |
| `export.js` | Svelte route and file scoping | `svelte` does the same with `.svelte` layouts and `.svelte` in the prefix rewrite (`/<tat>/*` becomes `/*`), writes a standalone `src/Router.svelte` without the hub branch, removes `src/arkzen/Hub.svelte` too, and drops `preact` from `package.json` and `package-lock.json` so `npm ci` works. Build script: `svelte-check && vite build`. |
| `export-docker.js` | `DOCKER_STACKS`, `FRONTENDS` (`label`, `port`, `prefix`), `frontendDockerfile` switch, `MANUAL_FRONTEND` | 5 React stacks plus `vue` and `svelte` (nginx static, like `react-vite`) and `vue-inertia` (one Laravel image like `react-inertia`, assets in `public/build-vue`). Static SPA uses nginx (`react-vite`); SSR stacks run Node (`node:22-bookworm-slim`). An unknown stack is kind `unknown` and Docker is rejected. |
| `export-docker.js` | `MOBILE_STACKS`, `DESKTOP_STACKS` | `expo`, `react-native`, `lynx`, `native`; `tauri`, `electron` |
| `export-openapi.js` | `FALLBACK_FRONTENDS` | Works with any stack that has `node_modules/tsx` and `arkzen/core/parser.ts`. `vue`, `vue-inertia` and `svelte` are last in the fallback list. |
| `setup.js` | `FRONTEND_STACKS` (`category`, `dir`), requirement checks, default `arkzen.json` `stacks` | 13 stacks (`vue`, `vue-inertia`, `svelte` added). `INERTIA_STACKS` decides the `laravel-inertia` backend and its `node_modules`. No Node version check. |
| `mizumi.js` | `WEB_STACKS`, `WEB_LABELS`, help line | `vue` (`Vue + Vite`), `vue-inertia` (`Vue + Inertia (Laravel monolith)`) and `svelte` (`Svelte + Vite`) added. `INERTIA_STACKS` forces the `laravel-inertia` backend. |
| `start.js` | `startWebStack` | `vue` and `svelte` run `npm run dev` in their folder like the other Vite stacks. `vue-inertia` runs `npm run dev:vue` in `laravel-inertia` plus `npm run watch` in its folder, like `react-inertia`. |
| hub (`engine/shared/arkzen/hub`) | `Hub.js` `frontendLabels`, `filters.js` `FRONTEND_TARGETS.web`, `registry.ts` `WEB_FRAMEWORK_FRONTENDS` | `vue`, `vue-inertia` and `svelte` added. `registry.ts` lists the React web stacks only when a tatemono has plain `web:page` blocks (or web blocks and no framework pages), lists `Vue + Vite` and `Vue + Inertia` when it has `web:page:vue` blocks and `Svelte + Vite` when it has `web:page:svelte` blocks, and reads page names from all of them. `laravel-inertia/app/Arkzen/Readers/RegistryReader.php` applies the same rules for the Laravel-served hub. |
| `shared-sync.ts` | `STACK_SYNC_SETS`, `FRAMEWORK_CORES` | all 19 stack ids (done in Phase 2); `FRAMEWORK_CORES` adds `vue-core` for `vue`, `vue-inertia`, `nuxt` (Phase 4) and `svelte-core` for `svelte`, `sveltekit` (Phase 5) |
| `backends.ts` | `resolveActiveBackend` | `react-inertia` and `vue-inertia` resolve to `laravel-inertia` |

---

## 10. Native toolkit stacks

- Sync: engine-core only. No web-core or native-core file applies.
- The generator reads `parsed.nativeToolkits[token]`, `nativeConfig` (exposed as `C`), `nativeMeta` (the `android:`, `ios:`, `flutter:` maps), `desktopConfig` and `frames`, and writes a complete project into `generated/`.
- The generated project builds with no Pluffy file present.
- API base URL is a build setting, like `EXPO_PUBLIC_ARKZEN_BACKEND_URL` (default `http://localhost:8000`) in the Expo store. The auth wire rules of 6.1 apply (same endpoints, token as Bearer header); token storage is DataStore, Keychain or secure storage instead of `localStorage` and cookies.
- Export copies `generated/` to `projects/<stack>/<tat>/`.

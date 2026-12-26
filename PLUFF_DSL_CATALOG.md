# Pluff Tatemono DSL Catalog

This is an inventory of supported Tatemono DSL markers and their purpose. It is
for finding the right block, not a syntax or field reference. For block shapes,
fields, examples, validation rules, and known limitations, use
[PLUFF_GUIDELINES_v14.md](./PLUFF_GUIDELINES_v14.md) and the corresponding
generator.

## Shared app metadata and configuration

| DSL marker | Purpose |
|---|---|
| `@arkzen:meta` | Identifies the Tatemono and configures shared app settings such as its name and authentication. |
| `@arkzen:meta:web` | Web title, branding, SEO/social metadata, favicon, and PWA settings. |
| `@arkzen:meta:web:page:<name>`, `@arkzen:meta:native:page:<name>`, `@arkzen:meta:term:screen:<name>`, `@arkzen:meta:ext:page:<name>`, `@arkzen:meta:godot:scene:<name>` (also `unity`, `unreal`) | Per-page metadata, one block per platform; `<name>` matches the page, screen or scene. See [Metadata by target](#metadata-by-target). |
| `@arkzen:meta:native` | Shared native app labels and supported Expo app metadata. |
| `@arkzen:web:config` | Web runtime configuration. |
| `@arkzen:native:config` | Native theme, fonts, and other native configuration. |
| `@arkzen:desktop:config` | Shared desktop window settings used by Electron and Tauri shells. The shells wrap the active web stack: any web stack in dev, and for a Tauri build `react-vite`, `vue`, `svelte`, `angular`, `nuxt` (`generate`) or `sveltekit` (`build:static`). Stacks with no static output (`nextjs`, `tanstack-start`, `astro`, `react-inertia`, `vue-inertia`) are refused for a Tauri build. Pick the wrapped stack with `node mizumi.js export <name> tauri --web=<stack>`. |
| `@arkzen:oauth` | Optional social sign-in (Google, GitHub, X, Apple, Microsoft, Facebook, Instagram, Discord). Requires `auth: true` in `@arkzen:meta`, is written once, and keeps provider secrets in the backend `.env`. |

## Metadata by target

| Per-page block | Fields |
|---|---|
| `@arkzen:meta:web:page:<name>` | `title`, `description`, `image`, `favicon`, `canonical`, `robots`, `theme_color`, `og`, `twitter` |
| `@arkzen:meta:native:page:<name>` | every web field, plus `header` (top bar, off unless `true`), `mobile`, `desktop` |
| `@arkzen:meta:term:screen:<name>` | `title`, `description`, `footer_hint` |
| `@arkzen:meta:ext:page:<name>` | `title` |
| `@arkzen:meta:godot:scene:<name>`, `meta:unity:scene`, `meta:unreal:scene` | `title`, `description`, `thumbnail`, `loading_image`, `tags` (exported to `arkzen_scenes.json`) |

Set inside other blocks:

| Block | Fields |
|---|---|
| `@arkzen:api` endpoint, `@arkzen:routes` route | `summary`, `description`, `tags`, `deprecated` (OpenAPI export) |
| `@arkzen:term:screen` | `description`, `footer_hint` |
| `@arkzen:term:command` | `description`, `aliases`, `examples`, `hidden`, `deprecated` |
| `@arkzen:os:userland` | `description` (shell `run` list) |
| `@arkzen:pkg:exports` | `docs` per entry: `description`, `since`, `deprecated` (generated npm README) |

## Data, APIs, and backend behavior

Backend-specific code variants use `php`, `ts`, `py`, `java`, `cs`, `go`, or
`rs` where that block supports the variant. A YAML-only declaration is shared
where supported; a code body belongs to its backend variant.

| DSL marker | Purpose |
|---|---|
| `@arkzen:database[:identifier]` | Declares one database table, its columns, relationships, indexes, and optional seed data. |
| `@arkzen:api[:identifier]` | Declares a model-backed API resource, CRUD/custom endpoints, validation, middleware, and response behavior. |
| `@arkzen:routes` | Declares custom routes that do not need a model-backed API resource. |
| `@arkzen:endpoint:<backend>:name` | Supplies custom code for a named API endpoint. |
| `@arkzen:handler:<backend>:name` | Supplies custom code for a named custom-route handler. |
| `@arkzen:policy:<backend>:method` | Implements a named authorization policy method. |
| `@arkzen:middleware:<backend>:name` | Defines reusable backend middleware. |
| `@arkzen:realtime:identifier` | Declares realtime channel configuration and, when needed, backend channel authorization code. A block that has a `channel:` key is a broadcast event rather than a channel registration. |
| `@arkzen:events[:identifier]` | Declares events and their listeners. |
| `@arkzen:listener:<backend>:Name` | Implements a backend event listener. |
| `@arkzen:jobs[:backend]:identifier` | Configures a background job and optionally provides its backend job body. |
| `@arkzen:notifications[:backend]:identifier` | Configures a notification's channels/content and optionally custom backend delivery code. |
| `@arkzen:mail[:backend]:identifier` | Declares an email and optional HTML/template body for the supported backend. |
| `@arkzen:console[:backend]:identifier` | Declares a CLI command and optional implementation and schedule. |
| `@arkzen:module:rs` | Supplies a Rust module snippet for the Rust backend. |

## Web UI

| DSL marker | Purpose |
|---|---|
| `@arkzen:web:page:name` | Declares a web page and its route. |
| `@arkzen:web:page:layout:<declaration>` | Inline page setting for a built-in guard and/or named layout (`+auth`, `+guest`, `+auth:<layout>`, `+guest:<layout>`, or `<layout>`; plain `auth`/`guest` are still accepted); it is not a standalone block. |
| `@arkzen:web:layout:name` | Defines a reusable web page wrapper; may declare a parent layout. |
| `@arkzen:web:components:name` | Defines reusable web components and shared hooks, stores, types, constants, and utilities. |
| `@arkzen:web:style` | Defines global web CSS. |
| `@arkzen:web:style:Name` | Defines component-scoped CSS Modules styles. |
| `@arkzen:web:animation` | Defines web animation setup and page animation variants. |
| `@arkzen:web:script` | Defines global web TypeScript helpers. |
| `@arkzen:web:script:name` | Defines a named web TypeScript helper module. |
| `@arkzen:web:error:404` / `@arkzen:web:error:500` | Defines web not-found and server-error UI. |

## Native UI: Expo and bare React Native

| DSL marker | Purpose |
|---|---|
| `@arkzen:import:expo` / `@arkzen:import:rn` | Selects code or imports for Expo versus bare React Native inside supported native blocks. |
| `@arkzen:native:page:name` | Declares an Expo/bare-RN screen and its route. |
| `@arkzen:native:page:layout:<declaration>` | Inline native page layout/guard setting; it is not a standalone block. |
| `@arkzen:native:layout:name` | Defines a reusable Expo/bare-RN screen wrapper; may declare a parent. |
| `@arkzen:native:components:name` | Defines reusable Expo/bare-RN components. |
| `@arkzen:native:style` | Defines global CSS-like native styles that the engine converts. |
| `@arkzen:native:style:name` | Defines a named React Native StyleSheet. |
| `@arkzen:native:error:404` / `@arkzen:native:error:500` | Defines native not-found and error screens, with target-specific code as needed. |
| `@arkzen:native:animation:expo` / `@arkzen:native:animation:rn` | Defines Expo or bare-RN animation hooks/helpers. |
| `@arkzen:native:script:expo` / `@arkzen:native:script:rn` | Defines global or named Expo/bare-RN TypeScript helpers. |

## Native UI: Lynx

Lynx is a separate renderer, not a React Native target. Its UI blocks use
Lynx-specific markers and do not use Expo/RN import pairs.

| DSL marker | Purpose |
|---|---|
| `@arkzen:native:page:lynx:name` | Declares a Lynx page and its route. |
| `@arkzen:native:page:lynx:layout:<declaration>` | Inline Lynx page layout/guard setting; it is not a standalone block. |
| `@arkzen:native:layout:lynx:name` | Defines a reusable Lynx page wrapper. |
| `@arkzen:native:components:lynx:name` | Defines reusable Lynx components. |
| `@arkzen:native:style:lynx` | Defines global Lynx styles. |
| `@arkzen:native:style:lynx:name` | Defines named Lynx styles. |
| `@arkzen:native:error:404:lynx` / `@arkzen:native:error:500:lynx` | Defines Lynx not-found and error UI. |
| `@arkzen:native:animation:lynx` | Defines Lynx animation helpers. |
| `@arkzen:native:script:lynx` / `@arkzen:native:script:lynx:name` | Defines global or named Lynx helpers. |

## Framework UI: Vue, Svelte, Angular, Flutter, Kotlin, Swift

Every stack folder reads one syntax token. React stacks read the unprefixed
`web:*` blocks above, and a React tatemono never needs to change. The tokens
below are extra blocks in the same tatemono: a stack reads only its own token and
ignores the rest, so one `core.tsx` can hold React and Vue pages side by side.

| Token | Family | Read by |
|---|---|---|
| `vue` | web | `vue`, `nuxt`, `vue-inertia` |
| `svelte` | web | `svelte`, `sveltekit` |
| `angular` | web | `angular` |
| `dart` | native | `flutter` (mobile and desktop) |
| `kt` | native | `android`, `compose-desktop` |
| `swift` | native | `ios`, `macos` |

`<t>` is the token and `<fam>` is `web` for `vue|svelte|angular` and `native` for `dart|kt|swift`.

| DSL marker | Purpose |
|---|---|
| `@arkzen:<fam>:page:<t>:name` | Page and its route. Body is the framework's own page code (Vue SFC, Svelte component, Angular standalone component, Dart widget, Composable, SwiftUI View). |
| `@arkzen:<fam>:layout:<t>:name` | Reusable page wrapper. Shape B header may hold `parent:`. |
| `@arkzen:<fam>:components:<t>:name` | Shared components. Split into files with a line exactly `@@file FileName.ext`. |
| `@arkzen:<fam>:style:<t>` / `@arkzen:<fam>:style:<t>:name` | Global or named styles (CSS for web tokens, theme code for native tokens). |
| `@arkzen:<fam>:animation:<t>` | Animation helpers. |
| `@arkzen:<fam>:script:<t>` / `@arkzen:<fam>:script:<t>:name` | Global or named helpers. |
| `@arkzen:<fam>:error:404:<t>` / `@arkzen:<fam>:error:500:<t>` | Not-found and error UI. |

Native pages and layouts may carry a Shape B header (`targets:` to limit a block to some
frame targets, `parent:` for layouts). Web page layout is set the same way as React, with the inline
`@arkzen:web:page:layout:+auth:app` line.

### Vue (`vue` token, `vue` stack)

| Block | Body | Generated as |
|---|---|---|
| `web:page:vue:name` | Vue SFC (`<script setup lang="ts">`, `<template>`, optional `<style>`) plus the inline `web:page:layout:` line | `src/pages/<tat>/<Pascal>Page.vue` and a route wrapper `<page>.vue`. Route `/<tat>/<page>`, `index` is the root; without an `index` page the root redirects like React (first guest page when `meta` has `auth: true`, otherwise the first auth page, otherwise the first page). |
| `web:layout:vue:name` | SFC that renders `<slot />`. Optional Shape B header `parent: <layout>` | `arkzen/core/layouts/custom/<tat>-<name>.vue`, nested outermost parent first |
| `web:components:vue:id` | Optional TypeScript preamble, then one `@@file X.vue` section per component | `src/pages/<tat>/components/X.vue`; the preamble is split into `constants.ts`, `hooks.ts`, `utils.ts`, `types.ts` |
| `web:style:vue` / `web:style:vue:Name` | CSS | `styles/global.css` (imported by every page) and `styles/Name.module.css` (`styles` in `Name.vue`) |
| `web:animation:vue` | TypeScript. Optional `pageVariants` (motion-v variants) and `<camelTat>Animations(pageRef)` | `src/arkzen/generated/<tat>.animations.ts`; the wrapper animates each page with `pageVariants` and calls the function with `{ current: pageEl }` on mount (a returned function runs on unmount) |
| `web:script:vue` / `web:script:vue:name` | TypeScript | `src/arkzen/generated/<tat>.scripts.ts` / `<tat>.<name>.script.ts`; import as `./<tat>.scripts` or `./<tat>.<name>.script` |
| `web:error:404:vue` | SFC | `NotFoundPage.vue`, route `/<tat>/:pathMatch(.*)*` |
| `web:error:500:vue` | SFC; declare `defineProps<{ reset?: () => void }>()` or emit `reset` | `ServerErrorPage.vue`, shown by the error boundary around every page |

Shared blocks used unchanged: `meta`, `meta:web` (title, icons, PWA, sitemap), `web:config` (applied to Modal, Dialog, Toast, Table, Breadcrumb and `layout.<name>` containers), `assets`, and every backend block. Guard layouts get the tatemono name and redirect from the generator: `+auth` sends a signed-out user to `/<tat>/login`, `+guest` sends a signed-in user to `/<tat>/dashboard`. The `vue` stack does not read unprefixed React `web:*` blocks, and React stacks do not read `vue` blocks. A tatemono with only `vue` pages shows as "Vue + Vite" and "Vue + Inertia" in the hub.

The same `vue` blocks also build on the `vue-inertia` stack (Laravel + Inertia, backend `laravel-inertia`). Output goes to `engine/backend/laravel-inertia/resources/js/vue/`: each page becomes `Pages/<Tat>/<Page>.vue` (a wrapper that sets the `<Head>` title, the PWA manifest link and the theme color) plus `Pages/<Tat>/<Page>Page.vue` (the body), and the routes go to `routes/modules/<tat>.pages.php` as `Inertia::render('<Tat>/<Page>')`. Pages receive Inertia props through `defineProps` (the shared `arkzen` prop holds `tatemono` and `reverb`), `useArkzenRouter()` uses `router.visit`, and `<Link href>` is the Inertia `Link`. The Vue app builds with `vite.vue.config.js` into `public/build-vue`, separate from the React Inertia app, so both can live in the same Laravel project. Layouts, `meta:web` (title, PWA, sitemap), `web:config`, `assets`, scripts and animations work as on the `vue` stack.

The same `vue` blocks also build on the `nuxt` stack (Nuxt 4, server rendered, backend any). Page wrappers go to `app/pages/<tat>/`, the file routes to `app/routes/<tat>/`, and the page head and `web:config` to `app/arkzen/generated/<tat>.meta.ts`. Server rendering means browser only code belongs in `onMounted` or event handlers; `useQuery` fetches in the browser. A `web:*:vue` tatemono that imports `@inertiajs/*` is skipped on `nuxt`. `web:error:404:vue` also answers with HTTP status 404.

### Svelte (`svelte` token, `svelte` stack)

| Block | Body | Generated as |
|---|---|---|
| `web:page:svelte:name` | Svelte 5 component (`<script lang="ts">` with runes, markup, optional `<style>`) plus the inline `web:page:layout:` line | `src/pages/<tat>/<Pascal>Page.svelte` and a route wrapper `<page>.svelte`. Route `/<tat>/<page>`, root and root redirect as on the `vue` stack. |
| `web:layout:svelte:name` | Component that renders `{@render children?.()}` (`let { children } = $props()`). Optional Shape B header `parent: <layout>` inside the opening marker comment | `arkzen/core/layouts/custom/<tat>-<name>.svelte`, nested outermost parent first |
| `web:components:svelte:id` | Optional TypeScript preamble, then one `@@file X.svelte` section per component | `src/pages/<tat>/components/X.svelte`; the preamble is split into `constants.svelte.ts`, `hooks.svelte.ts`, `utils.svelte.ts` (runes allowed) and `types.ts` |
| `web:style:svelte` / `web:style:svelte:Name` | CSS | `styles/global.css` (imported by every page) and `styles/Name.module.css` (`styles` in `Name.svelte`) |
| `web:animation:svelte` | TypeScript. Optional `pageVariants` (`initial`, `animate`, `exit`, each with an optional `transition: { duration, delay, ease }`) and `<camelTat>Animations(pageRef)` | `src/arkzen/generated/<tat>.animations.ts`; the wrapper turns `pageVariants` into Svelte enter and exit transitions (the old page exits before the new one enters) and calls the function with `{ current: pageEl }` in an `$effect` (a returned function runs on cleanup) |
| `web:script:svelte` / `web:script:svelte:name` | TypeScript | `src/arkzen/generated/<tat>.scripts.ts` / `<tat>.<name>.script.ts`; import as `./<tat>.scripts` or `./<tat>.<name>.script` |
| `web:error:404:svelte` | Component | `not-found.svelte`, route `/<tat>/*` |
| `web:error:500:svelte` | Component; `let { error, reset } = $props()` | `ServerErrorPage.svelte`, shown by a `<svelte:boundary>` around every page |

Built-in components, guard layouts and local `@@file` components are imported automatically when a page uses them as a PascalCase tag, as on the `vue` stack. Two-way props use `bind:` (`<Modal bind:open={show}>`, `<RichTextEditor bind:value={html} />`, `<SortableList bind:items={list}>`); callbacks keep their React names (`onClose`, `onConfirm`, `onPageChange`, ...); children and render props are snippets. Data hooks return Svelte stores, so read them with `$` (`const { data } = useQuery(url)`, then `$data`); pass a getter to refetch when state changes (`params: () => ({ page })`). Shared blocks are used unchanged as on the `vue` stack. A tatemono with only `svelte` pages shows as "Svelte + Vite" in the hub. The same blocks are read by `sveltekit` when Phase 8 adds it.

The same `svelte` blocks also build on the `sveltekit` stack (SvelteKit 3, server rendered, backend any). Page wrappers go to `src/pages/<tat>/`, the file routes to `src/routes/<tat>/`, and the page head and `web:config` to `src/arkzen/generated/<tat>.meta.ts`. Server rendering means browser only code belongs in `onMount` or event handlers; `useQuery` fetches in the browser. Rune modules still need the `.svelte.ts` extension. `web:error:404:svelte` also answers with HTTP status 404. Page transitions play in mode "wait": the old page leaves, then the new one enters.

### Angular (`angular` token, `angular` stack)

| Block | Body | Generated as |
|---|---|---|
| `web:page:angular:name` | A complete standalone `@Component` class in TypeScript, named `<Pascal>Page`, with an inline template (or `templateUrl`) plus the inline `web:page:layout:` line | `src/pages/<tat>/<Pascal>Page.ts` and a route wrapper `<page>.route.ts`. The generator sets the selector (`ark-<tat>-<page>-page`) and the `imports` array. Route `/<tat>/<page>`, root and root redirect as on the `vue` stack. |
| `web:layout:angular:name` | A `@Component` class that renders `<ng-content />`. Optional Shape B header `parent: <layout>` inside the opening marker comment | `arkzen/core/layouts/custom/<tat>-<name>.ts`, nested outermost parent first. The layout's `web:config` `className` arrives as a host `class` attribute. |
| `web:components:angular:id` | Optional TypeScript preamble, then one `@@file X.ts` section per `@Component` | `src/pages/<tat>/components/X.ts`; the preamble is split into `constants.ts`, `hooks.ts`, `utils.ts`, `types.ts` |
| `web:style:angular` / `web:style:angular:Name` | CSS | `src/arkzen/styles/<tat>.css` (imported by `src/styles.css`) and `styles/Name.css`, set as `styleUrl` on the component whose class is `Name` |
| `web:animation:angular` | TypeScript. Optional `pageVariants` and `<camelTat>Animations(pageRef)` | `src/arkzen/generated/<tat>.animations.ts`; the exit variants play in the route's `canDeactivate` guard, the enter variants in the wrapper |
| `web:script:angular` / `web:script:angular:name` | TypeScript | `src/arkzen/generated/<tat>.scripts.ts` / `<tat>.<name>.script.ts` |
| `web:error:404:angular` | `@Component` class | `not-found.ts` (default export), route `/<tat>/*` |
| `web:error:500:angular` | `@Component` class with `error` and `reset` inputs | `ServerErrorPage.ts`, shown by the tatemono's error boundary |

Built-in components (`<ark-modal>`, `<ark-table>`, ...), guard layouts, the `a[arkLink]` directive and local `@@file` components are added to `imports` automatically when the template uses them. Named content is `<ng-template arkSlot="header">`; outputs keep short names (`closed`, `confirmed`, `pageChange`, `saved`, ...); two-way props use `[(open)]`, `[(value)]`, `[(items)]`. Data hooks (`useQuery`, `useMutation`, `useWebSocket`, `useCRDT`) return signals and run in an injection context (field initializers). Shared blocks are used unchanged as on the `vue` stack. A tatemono with only `angular` pages shows as "Angular" in the hub.

### Kotlin (`kt` token, `android` and `compose-desktop` stacks)

Page bodies define `@Composable fun <Pascal>Screen(...)`; layouts define `<Pascal>Layout(..., content: @Composable () -> Unit)`. Error blocks define `NotFoundScreen` and `ErrorScreen(reset)`. Parameters typed `Api`, `Nav`, `AuthStore` or `Toasts` are injected; other parameters need defaults. Imports at the top of a block are merged into its generated file. Inline page layout and guard use the native form `@arkzen:native:page:layout:+auth:app`.

`native:config` becomes the `C` theme object. Android reads `android:` fields from `meta:native`; Compose Desktop reads the window from `desktop:config`. `native:frame:android` defines `@Composable fun Frame(content: @Composable () -> Unit)`; `desktop:frame:compose` defines `fun frame(window: FrameWindowScope, app: ApplicationScope)`. Screens receive an `Api`; call `api.get("/api/<tat>/...")`, `post`, `put`, `patch` or `delete`. `rememberQuery` caches requests, while `rememberMutation` can invalidate query paths after a successful write. See contract section 10.1. Gradle builds pass in CI; live backend requests are UNVERIFIED.

### Dart (`dart` token, `flutter` stack)

Page bodies define a widget class `<Pascal>Screen`, layouts `<Pascal>Layout` with a `child` parameter, the 404 block `NotFoundScreen`, and the 500 block `ErrorScreen` with a `VoidCallback reset`. Constructors use named parameters; `Api`, `Nav` and `AuthStore` are injected, while other parameters need a default or must be nullable. Imports at the top of a block are merged into its file. Inline layout and guard use `@arkzen:native:page:layout:+auth:app`. `native:config` becomes the `C` class and fonts the `F` class; `meta:native` uses a `flutter:` map. `native:frame:flutter` defines `Frame` with a `child`; `desktop:frame:flutter` defines `setup()`. Runtime helpers include `ArkzenQuery`, `ArkzenMutation`, `showArkzenModal`, `ArkzenField`, `ArkzenForm`, `ArkzenLoading`, `ArkzenEmptyState` and `Toasts`. See contract section 10.2. `flutter test` and the Android build pass in CI; other platform builds and live backend requests are UNVERIFIED.

### Swift (`swift` token, `ios` and `macos` stacks)

Page bodies define `struct <Pascal>Screen: View`, layouts `struct <Pascal>Layout: View` with a `content` parameter (`let content: Content` or `init(@ViewBuilder content: () -> Content)`), the 404 block `NotFoundScreen`, and the 500 block `ErrorScreen` with a `reset: () -> Void`. The emitter reads an explicit `init(...)` if there is one, otherwise it rebuilds the memberwise init from the stored properties. Parameters typed `Api`, `Nav` and `AuthStore` are injected; other parameters need a default or must be optional. Give a screen with private `@State` an explicit `init`, because a private stored property makes the synthesized init private. Imports at the top of a block are merged into its file. Inline layout and guard use `@arkzen:native:page:layout:+auth:app`. Use `targets: [ios]` or `targets: [macos]` in a page or layout header to keep a block out of the other stack, because both stacks share one Swift module and clashing type names are skipped with a warning.

`native:config` becomes the `C` enum and fonts the `F` enum. `meta:native` uses an `ios:` map (bundle_id, version, build, deployment_target, icon, orientation, permissions as `NS...UsageDescription` keys); `macos:` takes the same keys and falls back to `ios:`. `native:frame:ios` defines `struct Frame<Content: View>: View`; `desktop:frame:macos` defines a SwiftUI `Scene` or `Commands`; `desktop:config` sets the macOS window. Runtime helpers include `ArkzenQuery`, `ArkzenMutation`, `ArkzenQueryView`, `ArkzenMutationView`, `.arkzenModal`, `ArkzenField`, `ArkzenForm`, `ArkzenLoading`, `ArkzenEmptyState` and `Toasts`. The backend address is the `ARKZEN_BACKEND_URL` environment variable or build setting. Output is an XcodeGen `project.yml` plus SwiftUI sources, with no package dependencies. See contract section 10.3. `xcodegen` and `xcodebuild` build and test pass in CI; running the apps and live backend requests are UNVERIFIED.

New frames (opt-in, same rules as the frames above):

| DSL marker | Purpose |
|---|---|
| `@arkzen:native:frame:flutter` | Must define a `Frame` widget class with a `child` parameter. |
| `@arkzen:native:frame:android` | Must define `@Composable fun Frame(...)`. |
| `@arkzen:native:frame:ios` | Must define `struct Frame: View`. |
| `@arkzen:desktop:frame:flutter` | Must define `setup` (window, menu, tray). |
| `@arkzen:desktop:frame:compose` | Must define `fun frame(...)` (window, menu bar, tray, shortcuts). |
| `@arkzen:desktop:frame:macos` | Must define a SwiftUI `Scene` or `Commands` builder. |

Checks: duplicate names, reserved names, missing `:end`, empty bodies, layout parent cycles,
unknown `parent` or `targets`, and a warning when the active stack reads a token the tatemono has no blocks for.

## Frames: per-target parent chrome

A frame is the parent that wraps every screen of a Tatemono on one target:
navigator, header, tab bar and status bar on mobile; menu, tray and window code
on desktop. Each target has its own marker and is written in that target's own
language. Frames are opt-in: a Tatemono without a frame block generates exactly
what it did before. Web stacks do not use frames (they keep `@arkzen:web:layout`).

| DSL marker | Purpose |
|---|---|
| `@arkzen:native:frame:expo` | Expo Router layout (TSX) written to `app/{tatemono}/_layout.tsx`: your own `<Tabs>`, `<Stack>`, headers and status bar. |
| `@arkzen:native:frame:rn` | Bare React Native frame (TSX): `screenOptions` for the native stack and/or a `Frame` component that wraps every screen. |
| `@arkzen:native:frame:lynx` | Lynx frame (TSX): a `Frame` component, because Lynx has no navigator. |
| `@arkzen:desktop:frame:electron` | Electron main-process code (JavaScript): `windowOptions` and `setup(ctx)` for menus, tray, shortcuts and web-to-host events. |
| `@arkzen:desktop:frame:tauri` | Tauri shell code (Rust): `pub fn frame(app)` for menus, tray and events. Compiled into the shell by `build.rs`. |

## Games

Game blocks are separate export targets; they are not web or native UI blocks.

| DSL marker | Purpose |
|---|---|
| `@arkzen:godot:project` | Sets Godot project identity, version, renderer, main scene, and display settings. |
| `@arkzen:godot:world` | Configures the generated Godot world, including visuals, props, and NPCs. |
| `@arkzen:godot:input` | Declares Godot input actions and key bindings. |
| `@arkzen:godot:assets` | Declares assets for use by Godot scenes and world settings. |
| `@arkzen:godot:scene:name` | Declares a Godot scene, root node, and scene nodes/components. |
| `@arkzen:godot:behavior:player` | Configures the generated Godot player controller. |
| `@arkzen:godot:behavior:camera` | Configures the generated Godot follow camera. |
| `@arkzen:godot:multiplayer` | Enables and configures the generated Godot ENet multiplayer support. |
| `@arkzen:godot:export` | Declares Godot export presets and runnable settings. |
| `@arkzen:unity:project` | Configures a Unity runner project or general Unity scene-mode project. |
| `@arkzen:unity:game` | Configures the Unity dinosaur runner template. |
| `@arkzen:unity:visuals` | Configures optional dinosaur-runner visual settings. |
| `@arkzen:unity:controls` | Configures optional dinosaur-runner restart and pointer controls. |
| `@arkzen:unity:scene:name` | Declares a Unity scene and its object/component hierarchy in scene mode. |
| `@arkzen:unity:environment` | Configures optional Unity scene lighting and fog. |
| `@arkzen:unity:assets` | Declares source assets used by Unity runner or scene mode. |
| `@arkzen:unity:export` | Declares supported Unity scene-mode build targets. |
| `@arkzen:unreal:project` | Configures an Unreal Engine 5 scene-mode project (version, name, main scene, window size). |
| `@arkzen:unreal:scene:name` | Declares an Unreal scene and its object/component hierarchy (closes with `:end`). |
| `@arkzen:unreal:environment` | Configures optional Unreal ambient light and fog. |
| `@arkzen:unreal:export` | Declares Unreal packaging targets (Windows, Linux, macOS). |

## Terminal CLI and TUI

Terminal programs are standalone programs generated from `term:*` blocks. The TypeScript runtime currently supports Commander CLIs, Ink terminal UIs, data-driven screens, games, and hybrid command/UI mode. The Python runtime generates command-line programs with Click (commands, arguments, flags, output kinds, aliases, examples, completions, prompts, `term:data`, `term:config` and template scaffolders; handlers are `@arkzen:term:handler:py` blocks defining `handler(ctx)`). With `mode: tui` or `hybrid` it also generates a Textual terminal UI from `term:screen`, `term:data`, `term:keymap` and `term:theme` blocks (screens, forms, search, sort, delete with confirmation, help, themes, `min_size`, hybrid `--tui`); it also generates games from `term:loop` plus a `@arkzen:term:view:py` block that defines `init`, `update` and `draw`. Python builds and verifies with `engine/terminal/cli.js build|verify`, and `export` writes a ready-to-run archive, a source archive and a pip package (wheel and sdist). Other language blocks can be scaffolded, but their generators are not yet available.

| DSL marker | Purpose |
|---|---|
| `@arkzen:term:project` | Identifies the terminal program, its binary, mode (`cli`, `tui`, `hybrid`), runtimes, and license. |
| `@arkzen:term:runtime:<lang>` | Selects the language's CLI or TUI framework and build settings. |
| `@arkzen:term:command:<name>` | Declares a CLI command, its arguments, flags, examples, and output. |
| `@arkzen:term:handler:<lang>:<name>` | Implements a command in the selected language. |
| `@arkzen:term:prompt:<name>` | Declares an interactive prompt flow or scaffolder. |
| `@arkzen:term:data:<name>` | Defines a local record collection and its fields. |
| `@arkzen:term:screen:<name>` | Declares a TUI screen and its data-backed panes. A `term:data` block is required. |
| `@arkzen:term:keymap[:name]` | Binds keys to global or screen-scoped actions. |
| `@arkzen:term:theme` / `@arkzen:term:config` | Configures terminal colors and local program settings. |
| `@arkzen:term:loop:<name>` | Configures a terminal game loop, paired with a TypeScript `term:view` of `kind: loop`. |
| `@arkzen:term:view:<lang>:<name>` | Supplies custom view code. TypeScript game loops are generated; custom screens and widgets are not yet supported. |
| `@arkzen:term:script:<lang>:<name>` / `@arkzen:term:test:<lang>:<name>` | Adds a helper module or a test file. |
| `@arkzen:term:assets` | Selects files or project templates to bundle. |
| `@arkzen:term:export` | Selects release platforms, formats, shell completions, and man-page generation. |
| `@arkzen:term:readme` | Supplies the generated project's Markdown README. |

## Browser extensions

Extension blocks build a Chrome and Firefox extension (Manifest V3). A tatemono with `@arkzen:ext` blocks needs no web, native or Lynx page. It may also hold `database` and `api` blocks, which the extension calls. Details: `PLUFF_GUIDELINES_v14.md`, Part J.

| DSL marker | Purpose |
|---|---|
| `@arkzen:ext:project` | Extension name, permissions, icons, Firefox settings, API base URL and realtime settings. Required, once. |
| `@arkzen:ext:popup` | Toolbar popup, a React component. Header: `width`, `height`, `title`. |
| `@arkzen:ext:sidepanel` | Side panel (Chrome) or sidebar (Firefox), a React component. Header: `title`, `open_on_action_click`. |
| `@arkzen:ext:page:<name>` | A full-tab page. Header `role`: `standalone`, `options`, `newtab`, `history`, `bookmarks`, `devtools`, `devtools-panel`, `sandbox`, `offscreen`. |
| `@arkzen:ext:content:<name>` | A content script. Header `matches` and `mode`: `ui` (a React component in a shadow root or the page) or `script` (plain code). |
| `@arkzen:ext:background` | Service worker code. Handlers for commands, menus, alarms and the address bar go here. |
| `@arkzen:ext:script:<name>` | A shared TypeScript module, imported as `@ext/<name>`. |
| `@arkzen:ext:commands` | Keyboard shortcuts, a YAML list. |
| `@arkzen:ext:menus` | Context menu items, a YAML list. |
| `@arkzen:ext:rules` | Network rules (declarativeNetRequest) in named rule sets. |
| `@arkzen:ext:locale:<code>` | Translations for one language. Needs `default_locale` in `ext:project`. |
| `@arkzen:ext:export` | Browsers to build (`chrome`, `firefox`), zip and sources zip options. |

In extension code, `ext.api`, `ext.auth`, `ext.storage`, `ext.messages`, `ext.commands`, `ext.menus`, `ext.alarms` and `ext.omnibox` are available without an import.

## Free files (any stack, or none)

| DSL marker | Purpose |
|---|---|
| `@arkzen:file:id` | Writes any text file to a `path:` you choose. Default location is `engine/custom/<tatemono-name>/`; `{frontend}`, `{app}`, `{desktop}`, `{backend}` start the path inside the active stack; a leading `/` means the project root. Always overwrites. Valid in a tatemono that has only `@arkzen:meta` and file blocks. Also works in game tatemonos (generated project root), package tatemonos (package folder; optional `package:`, `registry:` and `ship:` keys), and browser-extension tatemonos (WXT `public/` or `entrypoints/`). |

## Packages

A tatemono can describe a reusable package. `node mizumi.js export <name> package`
builds it, packs it and checks the installed archive. Kinds, keys and limits are in
[PLUFF_GUIDELINES_v14.md](./PLUFF_GUIDELINES_v14.md) (Part I).

| DSL marker | Purpose |
|---|---|
| `@arkzen:pkg:project[:id]` | Package identity: name, kind, version, license, registry targets. |
| `@arkzen:pkg:target:<registry>[:id]` | Registry-specific fields for `npm`, `github`, `jsr`, `pypi`, `crates`, `go`, `maven`, `nuget` or `packagist`. |
| `@arkzen:pkg:exports[:id]` | Public surface: entry points, output formats, commands. |
| `@arkzen:pkg:build[:id]` | Build options for npm packages. |
| `@arkzen:pkg:verify[:id]` | What the installed package must export and which commands must run. |
| `@arkzen:pkg:sdk[:id]` | Typed HTTP client generated from the `api`, `routes` and auth blocks. |
| `@arkzen:pkg:types[:id]` | Types generated from `api` and `database` blocks. |
| `@arkzen:pkg:validators[:id]` | Validation rules as functions, checked against the shared conformance vectors. |
| `@arkzen:pkg:openapi[:id]` | The OpenAPI 3.1 document as a package. |
| `@arkzen:pkg:assets[:id]` | Files from `tatemonos/<name>/assets/` shipped byte for byte. |
| `@arkzen:pkg:template[:id]` | A project template with an `npm create` style scaffolder. |
| `@arkzen:pkg:plugin[:id]` | Settings for a bundler or linter plugin package. |
| `@arkzen:pkg:backend[:id]` | Reserved for installable backend modules (not implemented yet). |
| `@arkzen:pkg:source:<lang>:<name>` | One source file of the package, written as is (code block, needs `:end`). |
| `@arkzen:pkg:test:<lang>:<name>` | One test file of the package (code block, needs `:end`). |
| `@arkzen:pkg:readme[:id]` | README markdown body (code block, needs `:end`). |

## Related conventions (not block markers)

- Tatemono files reference files under `tatemonos/<name>/assets/`; the `assets/`
  folder itself is not a DSL block.
- `node mizumi.js new`, `block` and `check` create, extend and verify a
  Tatemono (`scaffold.js`). `crud` (a database plus its api resource in one
  step) and `realtime:event` are scaffold shortcuts, not separate DSL markers.
  The VS Code extension reuses the same scaffold for its linting and its
  Add Block command.
## Operating systems, firmware, distros and drivers

`@arkzen:os:*` blocks are built by `engine/os/`. `@arkzen:os:project` sets `kind`: `kernel`, `os`, `bootloader`, `bootapp`, `unikernel`, `firmware`, `driver` or `distro`. Every kind except `driver` and `distro` needs `arch` (x86_64, aarch64, riscv64 or arm-cortex-m). Your own code goes in `@arkzen:os:source:<rs|c|asm>:<name>` blocks and is written verbatim.

| Block | Fields |
|---|---|
| `os:project` | `name`, `kind`, `arch`, `language`, `host`, `license` |
| `os:target:<arch>` | `triple`, `machine` |
| `os:board` | `name` (a known board), `chip`, `runtime: bare`, `flash`, `ram`, `flash_tool` |
| `os:distro` | `builder` (buildroot, debootstrap, nixos, alpine, yocto), `base`, `init`, `packages`, `services`, `users`, `hostname`, `locale`, `overlay`, `kernel_fragments` |
| `os:driver:<name>` | `class`, `bus`, `module`, `params` (Linux module) or ports, mmio, irq (kernel drivers) |
| `os:image` | `formats`, `checksums` |
| `os:run`, `os:test:<name>` | `emulator`, `display`, `serial`; `kind: boot`, `timeout`, `expect`, `forbid`, `exit` |

The full reference, including what each kind builds and what is not generated yet, is `engine/os/README.md`.

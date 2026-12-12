# Pluffy Frontend Extension Plan (more web frameworks, native mobile, native desktop)

Status: plan only. Nothing in this document has been implemented. Rewritten 2026-12-02 from the 2026-11-25 draft, after Mizumi fixed the final stack list. Placeholder folders (README only) exist in `engine/frontend/` in a local commit that has not been pushed.

This is NOT a phase of `FUTURE_PLANS.md` yet. It widens what the existing `web`, `app` and `desktop` categories can produce. It is separate from Phase 6 (Operating System), but the two are connected (section 11).

All DSL names, header keys and CLI commands below are PROPOSALS. "Verified" means read in the repo or checked against a registry. Everything else is a design choice or an unverified assumption, listed in section 13.

Scope: the final list in section 2, in full. Section 12 gives the phases, which are order only.

---

## 1. What this is

Today every UI Pluffy generates is React in TypeScript (or ReactLynx): 5 web stacks, 3 app stacks, 2 desktop wrappers that load the web stack. The backends already cover 7 languages. This plan gives the UI side the same freedom, in the same way: the data layer stays shared and declarative, and UI bodies are written in the target's own language.

Decisions (settled with Mizumi):

1. **Add, never replace.** The React stacks stay. The AI training data, the guardrails, the Tauri wrapper and every existing tatemono depend on them.
2. **Everything lives in `engine/frontend/`.** New web stacks, new mobile stacks and new desktop stacks are all folders there, like `nextjs` and `expo` already are.
3. **New stacks are real stacks.** Each belongs to one of the three existing categories (`web`, `app`, `desktop`), is chosen with `node mizumi.js web|app|desktop <stack>`, and has a watcher that rebuilds from `core.tsx`. Native stacks regenerate a Gradle, Flutter or Xcode project instead of running a Vite server.
4. **No neutral UI language.** Declarative parts are shared (database, api, auth, routes, meta, config, assets). UI bodies are written per toolkit language. This is how backend bodies and Lynx already work.
5. **Same data layer.** Every new target talks to the existing backends over HTTP and uses the same `database`, `api`, `routes`, `oauth` and auth blocks. No backend change is needed, except the Inertia backend for `vue-inertia`.
6. **Existing React tatemonos are not translated.** A tatemono must provide blocks for the framework of the active stack, or the validator says so.
7. **Own toolchain per stack.** Nothing borrows packages from another stack.
8. **Java stays backend only for now.** Spring Boot is the Java story today. Where Java goes next is decided by the OS plan (section 11).

---

## 2. Final stack list

### 2.1 Web (category `web`)

| Stack id | Framework | Counterpart | Output | Syntax token |
|---|---|---|---|---|
| `nextjs`, `react-vite`, `tanstack-start`, `astro`, `react-inertia` | React | already in Pluffy | keep | none (unprefixed) |
| `vue` | Vue 3 + Vite | `react-vite` | static SPA | `vue` |
| `vue-inertia` | Vue + Inertia (Laravel monolith) | `react-inertia` | monolith | `vue` |
| `nuxt` | Nuxt 4 | `nextjs` | SSR | `vue` |
| `svelte` | Svelte 5 + Vite | `react-vite` | static SPA | `svelte` |
| `sveltekit` | SvelteKit | `nextjs` | SSR | `svelte` |
| `angular` | Angular | none | SPA | `angular` |

The syntax token is the framework syntax a stack reads. `vue`, `nuxt` and `vue-inertia` all read `vue` blocks. `svelte` and `sveltekit` read `svelte` blocks. This is why six new stacks need only three block families.

### 2.2 Mobile (category `app`)

| Stack id | Language | UI toolkit | Build tool | Syntax token |
|---|---|---|---|---|
| `expo`, `react-native`, `lynx` | TypeScript | already in Pluffy | keep | none and `lynx` |
| `flutter` | Dart | Flutter | `flutter build` | `dart` |
| `android` | Kotlin | Jetpack Compose | Gradle | `kt` |
| `ios` | Swift | SwiftUI | `xcodebuild` (needs a Mac) | `swift` |

### 2.3 Desktop (category `desktop`)

| Stack id | Language | UI toolkit | Syntax token |
|---|---|---|---|
| `tauri`, `electron` | web view | already in Pluffy, keep. Tauri `frontendDist` follows the active web stack (Phase 9, contract section 8.1) | web blocks |
| `flutter` (desktop output) | Dart | Flutter | `dart` |
| `compose-desktop` | Kotlin | Compose for Desktop (JVM) | `kt` |
| `macos` | Swift | SwiftUI (macOS), needs a Mac | `swift` |

`flutter` is one stack folder that serves both `app` and `desktop`. `android` and `compose-desktop` share the `kt` blocks. `ios` and `macos` share the `swift` blocks.

### 2.4 Cut (not planned)

Solid, plain `html`, Kotlin Multiplatform and Compose Multiplatform as a stack, Avalonia, .NET MAUI, WinUI, WPF, Qt, GTK, Java Swing and JavaFX. Reasons in section 11.

---

## 3. Verified findings

Verified in the 2026-12-02 session (read from the repo):

| # | Finding | Source |
|---|---|---|
| 1 | Stack table: 5 web, 3 app, 2 desktop, all React or ReactLynx or web wrappers. | Guideline Section 1B |
| 2 | Backends: laravel, laravel-inertia (only with `react-inertia`, chosen automatically), express, fastapi, spring-boot, aspnet, go, rust. Language codes `php ts py java cs go rs`. | Guideline 1B, catalog |
| 3 | Stacks are chosen with `node mizumi.js web\|app\|desktop <stack>`; `arkzen.json` holds `activeStack`, `activeAppStack`, `activeDesktopStack`, `activeBackend`, `activeDatabase`. | Guideline 1B, earlier draft |
| 4 | Block shapes A to E and inline declarations. Lynx is the precedent for a separate renderer: its own marker family, self contained, no `import:expo\|rn` pairs. | Guideline 3D, 25L |
| 5 | Web blocks: `page` (+ inline layout line), `layout` (optional `parent:`), `components`, `style`, `style:Name`, `animation`, `script`, `script:name`, `error:404`, `error:500`. Native has the same set, per stack. | Catalog, Guideline Parts D and E |
| 6 | `components` export names decide the target file: PascalCase one file per component, `useXxx` to hooks, ALL_CAPS to constants, camelCase to utils, `type`/`interface` to types. | Guideline Section 23 |
| 7 | Web pages are named `<Name>Page`; layouts export `<Pascal>Layout`; route is `/<tatemono>/<page>`, `index` is the root. Page layout line: `layout:app`, `+auth`, `+guest`, `+auth:panel`, `+guest:shell`. One chained name only. A page with no line defaults to `guest`. | Guideline 19 and 21 |
| 8 | Shared web imports: `Modal, Drawer, Dialog, Tooltip, Breadcrumb, Table, Form, Field, Pagination, Loading, PageTransition, Badge, Avatar, EmptyState, Toast, useToast, motion, AnimatePresence`; router adapter `useArkzenRouter`, `useArkzenPathname`, `Link`; auth `arkzenFetch`, `arkzenGet`, `useAuthStore`; hooks `useQuery`, `useMutation`, `useCRDT`, `useWebSocket`. Heavy components (`Chart`, `FileUpload`, `Map`, `RichTextEditor`, `SortableList`) are imported from their own files. | Guideline 26 and 26B |
| 9 | `web:config` keys: `toast`, `modal`, `table`, `breadcrumb`, `dialog`, `layout.<name>.className/container`. PWA belongs in `meta:web`. | Guideline Section 6 |
| 10 | `meta:web`: `title`, `label`, `description`, `favicon` (hand-authored SVG rule), `og`, `twitter`, `pwa`. `meta:native`: `label`, `description`, `expo:` map (`bundle_id`, `scheme`, `version`, `icon`, `orientation`, `status_bar_style`, `permissions`, `splash`). `native:config`: `theme` tokens exposed as a constants object `C`, plus `fonts`. | Guideline 5B, 5C, 6B |
| 11 | Frames: one marker per target in the target's language, opt-in, at most one per target per tatemono, Shape C. Web stacks do not use frames. | Guideline 19C |
| 12 | `desktop:config` has `width`, `height`, `min_width`, `min_height`, `resizable`, `fullscreenable`, `title`. Tauri cannot enforce `fullscreenable: false`. Menus, tray and host events go in frames. | Guideline 1D |
| 13 | `@arkzen:file` prefixes `{frontend}`, `{app}`, `{desktop}`, `{backend}` resolve to the ACTIVE stack of that category. New stacks need no new prefix. | Guideline Section 30 |
| 14 | Lynx has no WebSocket; live updates use SSE. | Guideline 25L |
| 15 | The OS plan (section 15) says the Java, Kotlin and Swift layer of the OS is added together with this plan, and that `kt` and `swift` are not language codes yet. | `PLUFFY_OS_PLAN.md` |
| 16 | `engine/frontend/` currently holds: astro, electron, expo, lynx, nextjs, react-inertia, react-native, react-vite, tanstack-start, tauri, wxt, plus 11 README-only placeholders (vue, vue-inertia, nuxt, svelte, sveltekit, angular, flutter, android, ios, compose-desktop, macos). | `ls engine/frontend` |

Carried from the 2026-11-25 draft (read then, not re-read now):

| # | Finding |
|---|---|
| 17 | Electron loads `DESKTOP_DEV_URL` (default `http://localhost:3000`). Tauri has `devUrl: http://localhost:3000` and `frontendDist: ../../react-vite/dist`, so Tauri production is hard wired to `react-vite`. |
| 18 | `engine/shared/arkzen/web-core/` holds `adapters/router.ts`, `hooks`, `lib`, `stores/authStore.ts`, plus components and layouts. The auth store imports React, so non-React stacks cannot take these files. |
| 19 | `shared-sync.ts` copies `engine-core` into each stack's `arkzen/core/`. Parser changes must be synced to every stack. `ext` is already partly in the parser, so work starts from the CURRENT `parser.ts`. |
| 20 | The native authStore uses an absolute base URL (`EXPO_PUBLIC_ARKZEN_BACKEND_URL`, default `http://localhost:8000`) instead of the Vite proxy. |
| 21 | The Lynx native bridge (`ArkzenBridge`) is declared but its native side does not exist. |
| 22 | Games are the precedent for generate-only targets with their own generators; they have no watcher. Native stacks here differ: they do have a watcher (decision 3). |

From the export work of 2026-12-02 (commit `2d92fab9`, unpushed): every web stack must read `BACKEND_URL` in its proxy or rewrite config, take part in `.env.production` generation, and keep the database file and secrets on re-export. Export also generates the engine secret and app key.

---

## 4. Registry check (npm, 2026-11-25, not rechecked)

| Package | Latest | Node engine |
|---|---|---|
| vue | 3.5.46 | not stated |
| nuxt | 4.7.0 | ^22.22.3, ^24.15.0 or >=26 |
| svelte | 5.59.1 | >=18 |
| @sveltejs/kit | 3.4.0 | >=22.17 |
| @angular/core | 22.3.0 | ^22.22.3, ^24.15.0 or >=26 |
| vite | 8.3.8 | ^20.19 or >=22.12 |
| @vitejs/plugin-vue | 6.0.11 | ^20.19 or >=22.12 |
| @sveltejs/vite-plugin-svelte | 7.3.2 | ^20.19, ^22.12 or >=24 |

Notes:
- Nuxt and Angular need a newer Node than the other tools. Check `setup.js` before promising them.
- Kotlin/Compose/Gradle and Flutter/Dart/Swift/Xcode versions remain UNVERIFIED. JDK 25 is available here, but there is no system Gradle or configured Android SDK; the Gradle wrapper's download was blocked by the sandbox. Maven dependency resolution and live backend fetches remain UNVERIFIED.
- Nothing was installed or built. Versions are registry metadata only. Recheck before Phase 3.

---

## 5. Architecture

### 5.1 Where things live

```
engine/frontend/
  vue/  vue-inertia/  nuxt/  svelte/  sveltekit/  angular/      new web stacks
    package.json         OWN dependencies, own node_modules
    arkzen.ts            watcher (same role as other stacks)
    arkzen/core/         synced engine-core files + this stack's router emitter and web-core equivalent
  flutter/  android/  ios/  compose-desktop/  macos/            new native stacks
    arkzen.ts            watcher: reads core.tsx, regenerates the project below
    generator/           Node generator for this target
    generated/           the Gradle, Flutter or Xcode project (gitignored)
    package.json         OWN tool dependencies
  (existing stacks unchanged)
engine/shared/arkzen/engine-core/    parser.ts, validator.ts: new block families
projects/<stack>/<tat>/              export output for native stacks (gitignored)
```

Why this layout:
- Web stacks are Vite or framework CLI projects and follow the existing web watcher model.
- Native stacks keep their generator and generated project in their own folder, so `deps prune` and stack switching treat them like any other stack. The toolchain (Gradle, Flutter SDK, Xcode) builds the generated project; Node never builds it.
- `android` and `compose-desktop` share the Kotlin page emitter. Put it in `engine/shared/arkzen/native-kt/` and sync it in, rather than copying it. The same applies to `swift`.

### 5.2 Data flow

Web:
1. Watcher reads `core.tsx`.
2. `parseTatemono` parses `web:*:<token>` blocks into `parsed.webFrameworks[<token>]`.
3. The stack's router emitter writes routes, pages, layouts, components, styles, errors and scripts in that framework.
4. Vite (or the framework CLI) builds. The dev proxy sends `/api` to the backend. Production reads `BACKEND_URL`.

Native:
1. Watcher reads `core.tsx`.
2. `parseTatemono` parses `native:*:<token>` blocks into `parsed.nativeToolkits[<token>]`.
3. The stack generator writes a full project into `generated/`: entry point, navigation from page routes and layouts, theme from `native:config`, API client from `api` and `routes`, auth store, asset wiring.
4. The toolchain builds it. Export copies it to `projects/<stack>/<tat>/`.

### 5.3 Commands (proposed)

- `node mizumi.js web <stack>` accepts `vue`, `vue-inertia`, `nuxt`, `svelte`, `sveltekit`, `angular`.
- `node mizumi.js app <stack>` accepts `flutter`, `android`, `ios`.
- `node mizumi.js desktop <stack>` accepts `flutter`, `compose-desktop`, `macos`.
- `node mizumi.js deps install|prune|uninstall <stack>` include all new stacks.
- `node mizumi.js export <tat> [stack]` works for every new stack. Native stacks write `projects/<stack>/<tat>/`.
- `node mizumi.js new <n> --template=vue|svelte|angular|flutter|android|ios|compose-desktop|macos`.
- `node export.js <tat> --api-url=<url>` sets the production backend URL for native builds, as it does for web.

### 5.4 Rules

- Each new web stack has its own `node_modules`, installed and pruned like the others.
- Non-React stacks never import from `web-core` React files.
- A native project must build with no Pluffy files present.
- Pluffy stores no signing credentials, keystores or provisioning profiles.
- A tatemono with no frame block gets default chrome (same as today).

---

## 6. The per-stack core (what each new web stack must supply)

React stacks get these from `web-core`. Each non-React web stack needs its own equivalent with the SAME contract and the SAME public names where the framework allows.

| Piece | Contract | Vue | Svelte | Angular |
|---|---|---|---|---|
| Router adapter | `useArkzenRouter()`, `useArkzenPathname()`, `Link` | composables over Vue Router (Nuxt: its router) | functions over the stack router (SvelteKit: its router) | functions over Angular Router |
| Auth store | `arkzenFetch`, `arkzenGet`, `useAuthStore`. Relative URL `/api/<slug>/auth`, token plus cookie `arkzen-auth-<slug>`, slug from `window.__ARKZEN_TATEMONO__` | Pinia or plain reactive store | runes store | signal service |
| Data hooks | `useQuery`, `useMutation`, `useWebSocket`, `useCRDT` | composables | rune based functions | injectable functions or services |
| Built in components | the barrel in finding 8, reading `web:config` | SFCs | Svelte components | standalone components |
| Heavy components | `Chart`, `FileUpload`, `Map`, `RichTextEditor`, `SortableList` | own files, optional | own files, optional | own files, optional |
| Page transition | `PageTransition`, consuming `pageVariants` from `web:animation` | framework transition | `svelte/transition` | Angular animations or CSS |
| Tailwind | same classes as React stacks | yes | yes | yes |

Rules:
- `useCRDT` needs a CRDT library per framework. If a stack lacks it, the validator warns when a page uses it.
- Which component libraries and animation libraries are installed is stack specific (as in Guideline 26). Each new stack documents its own list.
- Names above are written as functions and components. Framework idioms (an Angular service, a Vue composable) are fine as long as the imports a tatemono author writes stay the same.
- The full spec (exact public names, wire rules, what the sync delivers, which engine files must learn each stack) is `Documentation/Frontend-Stack-Contract.md` (Phase 2).

---

## 7. DSL reference

### 7.1 Patterns taken from the existing catalog

| Existing pattern | Reused as |
|---|---|
| `native:page:lynx:name`, `native:layout:lynx:name`, `native:components:lynx:name` (renderer token inside the marker) | `web:page:<token>:name`, `native:page:<token>:name` and the same for layout, components, style, error, animation, script |
| Unprefixed block means React (Expo and RN share names, Lynx has its own) | React stays unprefixed; every new family carries a token |
| `native:frame:<target>`, `desktop:frame:<target>`: one code block per target, own language, opt-in, at most one | new frames per target (7.3.3) |
| `meta:native` `expo:` map | new `android:`, `ios:`, `flutter:` maps with the same key names |
| `native:config` theme tokens exposed as `C` | same tokens exposed as `C` in Kotlin, Swift and Dart |
| `desktop:config` window keys | same seven keys mapped to Compose `Window`, SwiftUI `WindowGroup`, Flutter window |
| `@arkzen:file` with `{frontend}`, `{app}`, `{desktop}` | unchanged, resolves to the active new stack |
| Backend variant suffix (`:php :ts ...`) | the token plays the same role for UI |

Tokens: `vue`, `svelte`, `angular` (web); `dart`, `kt`, `swift` (native). `kt` and `swift` match the codes the OS plan says it will add (finding 15). `lynx` stays as is.

### 7.2 Shapes (existing, guideline Section 3D)

All new blocks use shapes that already exist:
- Shape C (code, `*/` on the opening line, closed by `:end */`): page, components, style, animation, script, error, frame.
- Shape B (YAML header in the opening comment, `*/`, body, `:end */`): layout when `parent:` is needed, and native page when `targets:` is needed.
- Shape A (YAML only): every config and meta block, unchanged.
- Inline declaration (no `:end`): the page layout line, written as in Lynx with the shorter form `/* @arkzen:web:page:layout:<decl> */` and `/* @arkzen:native:page:layout:<decl> */` directly after the opener. The Lynx note in Guideline 25L (validator rejects the long `lynx:layout` form) applies here too: use the short form.

### 7.3 New markers

#### 7.3.1 Web UI per framework (`<fw>` is `vue`, `svelte` or `angular`)

| Marker | Repeat | Purpose | Mirrors |
|---|---|---|---|
| `@arkzen:web:page:<fw>:name` | per page | A page in that framework's syntax. Route `/<tatemono>/<page>`, `index` is the root | `web:page:name` |
| `@arkzen:web:page:layout:<decl>` | per page | Same inline line, same declarations (`app`, `+auth`, `+guest`, `+auth:panel`, `+guest:shell`) | existing |
| `@arkzen:web:layout:<fw>:name` | per layout | Reusable wrapper, optional `parent:`, cycles are an error | `web:layout:name` |
| `@arkzen:web:components:<fw>:id` | per group | Components plus composables, constants, types, utils, sorted by export name | `web:components:id` |
| `@arkzen:web:style:<fw>` | once | Global CSS | `web:style` |
| `@arkzen:web:style:<fw>:Name` | per component | Component scoped CSS | `web:style:Name` |
| `@arkzen:web:animation:<fw>` | once | Animation setup and `pageVariants` | `web:animation` |
| `@arkzen:web:script:<fw>` | once | Global TypeScript helpers | `web:script` |
| `@arkzen:web:script:<fw>:name` | per module | Named helper module | `web:script:name` |
| `@arkzen:web:error:404:<fw>` | once | Not found UI | `web:error:404` |
| `@arkzen:web:error:500:<fw>` | once | Server error UI with `reset` | `web:error:500` |

That is 10 new markers per framework for 3 frameworks. The inline layout line is shared.

**Body conventions per framework** (what the author writes and what the engine looks for):

| | `vue` | `svelte` | `angular` |
|---|---|---|---|
| Page body | single file component: `<script setup lang="ts">`, `<template>`, optional `<style>` | Svelte 5 component: `<script lang="ts">`, markup, optional `<style>` | standalone component class `<Name>Page` with inline template |
| Page name the engine finds | file written as `<Name>Page.vue` | `<Name>Page.svelte` | exported class `<Name>Page` |
| Layout | SFC that renders `<slot />` (written as `layouts/custom/<tat>-<name>.vue`) | `<Pascal>Layout`, renders children snippet | `<Pascal>Layout` with `<ng-content />` |
| Error 404 | `NotFoundPage` | `NotFoundPage` | `NotFoundPage` |
| Error 500 | `ServerErrorPage`, `reset` prop or `reset` event | `ServerErrorPage` with a `reset` prop | `ServerErrorPage` with a `reset` input |
| Helpers | TypeScript, no template | TypeScript (runes allowed in `.svelte.ts`) | TypeScript |

**Components block with several files.** React components are TypeScript exports that the engine sorts into files. Vue, Svelte and Angular components are one file each, so a `components` block may contain several files separated by a line that is exactly `@@file <FileName>` (for example `@@file Card.vue`). The engine removes that line. Everything before the first `@@file` line is TypeScript and follows the existing export rules: `useXxx` to composables, ALL_CAPS to constants, camelCase to utils, `type` and `interface` to types. `@@file` does not start with `@arkzen:`, so the existing parser never reads it. The validator rejects a duplicate file name.

#### 7.3.2 Native UI per toolkit (`<tk>` is `dart`, `kt` or `swift`)

| Marker | Repeat | Purpose | Mirrors |
|---|---|---|---|
| `@arkzen:native:page:<tk>:name` | per screen | A screen. Route `/<tatemono>/<page>`, `index` is the root | `native:page:name` |
| `@arkzen:native:page:layout:<decl>` | per screen | Same inline line and declarations as Expo, RN and Lynx | existing |
| `@arkzen:native:layout:<tk>:name` | per layout | Reusable screen wrapper, optional `parent:` | `native:layout:name` |
| `@arkzen:native:components:<tk>:id` | per group | Reusable widgets, composables or views, plus helpers | `native:components:name` |
| `@arkzen:native:style:<tk>` | once | Theme tokens beyond `native:config` (typography, shapes, spacing) | `native:style` |
| `@arkzen:native:style:<tk>:name` | per style | Named style or theme part | `native:style:name` |
| `@arkzen:native:error:404:<tk>` | once | Not found screen | `native:error:404` |
| `@arkzen:native:error:500:<tk>` | once | Error screen | `native:error:500` |
| `@arkzen:native:animation:<tk>` | once | Animation helpers | `native:animation:*` |
| `@arkzen:native:script:<tk>` | once | Global helpers | `native:script:*` |
| `@arkzen:native:script:<tk>:name` | per file | Named helper file | `native:script:*:name` |

10 new markers per toolkit for 3 toolkits. Native pages use Shape C by default and Shape B when they need `targets:`.

**Body conventions per toolkit:**

| | `dart` (Flutter) | `kt` (Compose) | `swift` (SwiftUI) |
|---|---|---|---|
| Screen the engine finds | widget class `<Name>Screen` | `@Composable fun <Name>Screen(...)` | `struct <Name>Screen: View` |
| Layout | widget `<Pascal>Layout` taking `child` | `@Composable fun <Pascal>Layout(content)` | `struct <Pascal>Layout<Content: View>: View` |
| Error 404 and 500 | `NotFoundScreen`, `ErrorScreen(reset)` | same names as composables | same names as views |
| Theme tokens | `C.primary` etc. from `native:config` | `C.primary` etc. | `C.primary` etc. |
| Imports | inside the body, like Lynx (no `import:expo\|rn` pairs) | inside the body | inside the body |

Page header keys (Shape B, optional): `targets` is a list of stack ids the page feeds, default every stack that the token feeds (`kt`: `android` and `compose-desktop`; `swift`: `ios` and `macos`; `dart`: `flutter` on mobile and desktop). Platform differences inside a page use `targets` or a platform check in the code.

#### 7.3.3 Frames (new, one block per target, own language, opt-in, at most one)

| Marker | Language | What the engine does | Required in the body |
|---|---|---|---|
| `@arkzen:native:frame:flutter` | Dart | Written into the Flutter app shell | a `Frame` widget wrapping every screen |
| `@arkzen:native:frame:android` | Kotlin | Written into the Compose host | a `Frame` composable (NavHost, app bar, bottom bar, status bar) |
| `@arkzen:native:frame:ios` | Swift | Written into the SwiftUI app | a `Frame` view (NavigationStack, TabView, toolbar) |
| `@arkzen:desktop:frame:flutter` | Dart | Window and menu code for Flutter desktop | `setup` function |
| `@arkzen:desktop:frame:compose` | Kotlin | Window, menu bar, tray, shortcuts | `fun frame(...)` |
| `@arkzen:desktop:frame:macos` | Swift | `Scene`, `Commands`, menu bar extra | a `Scene` or `Commands` builder |

Same rules as Guideline 19C: Shape C, an empty body, a missing `:end` or a duplicate is a parser error, a body missing its required export is a validator error, and with no frame the engine writes default chrome. New web stacks do not use frames; they keep `web:layout`. The desktop frame only controls the host around the app (for Tauri and Electron, the web view stays the normal web stack).

#### 7.3.4 Configuration extensions (no new markers)

| Existing block | Extension |
|---|---|
| `@arkzen:meta:native` | New maps next to `expo:`: `android:` (`application_id`, `version`, `version_code`, `min_sdk`, `icon`, `orientation`, `status_bar_style`, `permissions`, `splash`), `ios:` (`bundle_id`, `version`, `build`, `deployment_target`, `icon`, `orientation`, `status_bar_style`, `permissions`, `splash`), `flutter:` (`application_id`, `bundle_id`, `version`, `icon`, `orientation`, `permissions`, `splash`). Keys match the `expo:` map where they mean the same thing. Maps for stacks that are not active are ignored. |
| `@arkzen:native:config` | `theme` and `fonts` unchanged. Each stack turns them into its own constants object `C`. Font names must be font files in `assets/fonts/`. |
| `@arkzen:desktop:config` | Same seven keys. Unenforceable keys give a warning, as Tauri does for `fullscreenable`. |
| `@arkzen:web:config` | Unchanged. Every new web stack's built in components read it. |
| `@arkzen:meta:web` | Unchanged. `vue`, `svelte` and `angular` stacks write title, SEO, OG, Twitter, PWA and favicon the same way. |

### 7.4 Existing DSL reused unchanged

All backend blocks (`database`, `api`, `routes`, `endpoint`, `handler`, `policy`, `middleware`, `realtime`, `events`, `listener`, `jobs`, `notifications`, `mail`, `console`, `module:rs`), `meta`, `oauth`, `file`, the `assets/` folder, the game blocks, `pkg` and the OS family. The backend variant suffix is unchanged.

### 7.5 Coverage matrix: every existing marker against the new targets

| Existing marker | New web stacks | New native stacks |
|---|---|---|
| `meta` | shared | shared |
| `meta:web` | shared | not used |
| `meta:native` | not used | shared, new `android:`, `ios:`, `flutter:` maps |
| `web:config` | shared | not used |
| `native:config` | not used | shared, exposed as `C` |
| `desktop:config` | used by Tauri and Electron with any web stack | used by `flutter`, `compose-desktop`, `macos` |
| `oauth` | shared, backend side; the stack's auth store supports the redirect flow | shared; each native auth store needs a browser or web auth session flow |
| backend blocks | shared | shared |
| `web:page` and inline layout | new `web:page:<fw>` | not used |
| `web:layout` (with `parent:`) | new `web:layout:<fw>` | not used |
| `web:components` | new `web:components:<fw>` | not used |
| `web:style`, `web:style:Name` | new `:<fw>` variants | not used |
| `web:animation` | new `:<fw>` | not used |
| `web:script`, `web:script:name` | new `:<fw>` | not used |
| `web:error:404`, `500` | new `:<fw>` | not used |
| `import:expo`, `import:rn` | not used | not used (imports live in the body, like Lynx) |
| `native:page` and inline layout | not used | new `native:page:<tk>` |
| `native:layout` | not used | new `:<tk>` |
| `native:components` | not used | new `:<tk>` |
| `native:style`, `style:name` | not used | new `:<tk>` |
| `native:error:404`, `500` | not used | new `:<tk>` |
| `native:animation:*`, `native:script:*` | not used | new `:<tk>` |
| `native:frame:*` | not used | new `flutter`, `android`, `ios` |
| `desktop:frame:*` | Tauri and Electron frames keep working with any web stack | new `flutter`, `compose`, `macos` |
| `file` | `{frontend}` resolves to the active new web stack | `{app}` and `{desktop}` resolve to the active new stack |
| `pkg:*`, `os:*`, game blocks | unchanged | unchanged |

### 7.6 Validator rules (proposed)

- Unique names per family. A page, layout or component name cannot be a reserved word: `layout`, `vue`, `svelte`, `angular`, `dart`, `kt`, `swift`, `lynx`. (The same risk for `lynx` pages is unchecked today.)
- The active stack's token must have at least one page, or the validator errors. If other tokens have pages, it says which tokens the tatemono provides and which the active stack needs.
- A page or component that imports a module of another framework gives a warning.
- Layout `parent:` must exist, no cycles, one chained name after a guard.
- `targets:` values must be stack ids the token feeds.
- `@@file` names must be unique inside a stack and must match the framework's file extension.
- A frame body missing its required export is an error. At most one frame per target.
- A native page that uses `useCRDT` style features (no native library) gives a warning.
- `meta:native` must declare the map of the active native stack, or the validator warns and uses defaults.
- Reserved page names must be checked in `parser.ts` and mirrored in `scaffold.js`.

---

## 8. Examples (illustrative, not compiled)

### 8.1 Vue page, layout and components

```tsx
/* @arkzen:web:layout:vue:app */
<template>
  <div class="min-h-screen"><main><slot /></main></div>
</template>
/* @arkzen:web:layout:vue:app:end */

/* @arkzen:web:components:vue:shared */
export const PAGE_SIZE = 20
export type Note = { id: number; name: string }

@@file NoteRow.vue
<script setup lang="ts">
defineProps<{ note: { id: number; name: string } }>()
</script>
<template><li>{{ note.name }}</li></template>
/* @arkzen:web:components:vue:shared:end */

/* @arkzen:web:page:vue:index */
/* @arkzen:web:page:layout:+auth:app */
<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { arkzenGet } from '@/arkzen/core/stores/authStore'
const items = ref<Note[]>([])
onMounted(async () => { items.value = (await arkzenGet<{ data: Note[] }>('/api/notes-demo/notes'))?.data ?? [] })
</script>
<template>
  <main><h1>Notes</h1><ul><NoteRow v-for="n in items" :key="n.id" :note="n" /></ul></main>
</template>
/* @arkzen:web:page:vue:index:end */
```

### 8.2 Flutter screen with frame

```tsx
/* @arkzen:native:frame:flutter */
import 'package:flutter/material.dart';
class Frame extends StatelessWidget {
  final Widget child;
  const Frame({super.key, required this.child});
  @override
  Widget build(BuildContext context) => Scaffold(appBar: AppBar(title: const Text('Notes')), body: child);
}
/* @arkzen:native:frame:flutter:end */

/* @arkzen:native:page:dart:index */
import 'package:flutter/material.dart';
class IndexScreen extends StatelessWidget {
  const IndexScreen({super.key});
  @override
  Widget build(BuildContext context) => Center(child: Text('Hello', style: TextStyle(color: C.primary)));
}
/* @arkzen:native:page:dart:index:end */
```

### 8.3 Compose screen that feeds both Android and desktop

```tsx
/* @arkzen:native:page:kt:index */
@Composable
fun IndexScreen(api: Api) {
  var items by remember { mutableStateOf(listOf<Note>()) }
  LaunchedEffect(Unit) { items = api.notes.list() }
  LazyColumn { items(items) { Text(it.name, color = C.primary) } }
}
/* @arkzen:native:page:kt:index:end */
```

### 8.4 Native config

```tsx
/* @arkzen:meta:native
label: Notes
android:
  application_id: com.company.notes
  min_sdk: 26
ios:
  bundle_id: com.company.notes
  deployment_target: "16.0"
flutter:
  application_id: com.company.notes
*/
```

---

## 9. Engine work list (file by file)

**Parser and validation (engine-core, then sync to every stack)**
- `parser.ts`: parse `web:<kind>:<fw>` into `webFrameworks`; `native:<kind>:<tk>` into `nativeToolkits`; the six new frame markers; `@@file` splitting; register all in `CODE_BLOCK_TAGS`; reserved name check; `validatePages` rule for the active token. One map each, not one field per block (Lynx added nine fields; 60 markers would add far too many).
- `validator.ts`: the rules in 7.6.
- Each stack's `arkzen/types/index.ts`: `ArkzenWebFramework`, `ArkzenNativeToolkit` types.
- Do this in the same pass as `ext`, `pkg`, `term` and `os`. Start from the CURRENT `parser.ts`.

**New web stacks**
- One folder per stack in `engine/frontend/` with `package.json`, config, `arkzen.ts` watcher and `arkzen/core/<stack>-router.ts` emitter. Model on `react-vite/arkzen/core/vite-router.ts` for the Vite based ones and on `nextjs` for SSR.
- Section 6 core: router adapter, auth store, hooks, built in components.
- `shared-sync.ts`: per-stack sets. Non-React stacks receive `engine-core` and the framework neutral `lib` files only.
- `BACKEND_URL` in each stack's proxy or rewrite config, and `.env.production.example`, as done for the React stacks.
- `vue-inertia`: Laravel monolith side. The `laravel-inertia` backend is chosen automatically for `react-inertia`; it must also accept `vue-inertia`. Its `package.json` holds the runtime dependencies (finding in Guideline 26), so the Vue adapter packages go there.

**New native stacks**
- `engine/shared/arkzen/native-kt/` and `native-swift/` for emitters shared by two stacks.
- Per stack: `generator/` (writes `generated/`), `arkzen.ts` watcher, tests with `node --test` in the style of `engine/game/unreal/generator.test.js`.
- Generated project parts: entry point, navigation from page routes and layouts, theme from `native:config`, API client from `api` and `routes`, auth store (DataStore, Keychain, secure storage), asset wiring, `meta:native` mapping.
- API base URL is a build setting (as `EXPO_PUBLIC_ARKZEN_BACKEND_URL`). Android emulator reaches the host at `10.0.2.2`; iOS needs an App Transport Security exception for `http://localhost` (both from knowledge, untested).
- Realtime: WebSocket (Pusher protocol, like Reverb) client per language; fall back to SSE as Lynx does. Not chosen, not checked.

**Shared**
- `mizumi.js`: stack switching for the three categories, `deps`, stack list, export menu, `new --template`.
- `setup.js`: install paths, Node version check for Nuxt and Angular, toolchain checks for Gradle, Flutter, Xcode (report, never auto install).
- `export.js`: web export per stack (static build for SPA stacks, server build for Nuxt and SvelteKit); native stack export to `projects/<stack>/<tat>/`; keep `.env.production`, secret generation and DB preservation working for every new stack.
- `export-docker.js`: build output directory and server versus static per stack. Not read since the 2026-11-25 draft; check first.
- `export-openapi.js`: assumptions about the web stack unread; check first.
- Tauri: `frontendDist` follows the active web stack. SSR stacks need static output (Nuxt generate, SvelteKit static adapter) or the validator blocks desktop export. Electron works in dev with any stack.
- `scaffold.js`: `BLOCKS` entries, `SHAPE_A_TAGS`, family parsing, templates for each new stack, cross-checks.
- `file-writer.ts`: no new prefixes (finding 13); add off-limits entries for new `generated/` folders.
- `gui/renderer/menu.js`: entries (coordinate with the desktop app work, which changes the same GUI).

**Editor tooling and docs**
- `vscode-extension/extension.js` (tag regex), `lib/snippets.js`, `lib/scaffold.mjs`, `syntaxes/tatemono.tmLanguage.json` (embed Vue, Svelte, Angular, Kotlin, Swift and Dart grammars).
- `PLUFF_GUIDELINES_v14.md`: Section 1B stack table, a new Part for the new families, Section 3D shape list, quick lookup table, Section 26 imports per stack, Section 29 AI checklist, Section 30 prefixes note.
- Design guardrails (Sections 2C to 2F: aesthetic, anti AI looking UI, the why layer) must be restated for the new frameworks. They apply to every UI block.
- `PLUFF_DSL_CATALOG.md`, `README.md`, `PLUFFY_RUN_GUIDE.md` (toolchains), `FUTURE_PLANS.md`.
- `scan.js`, `tatemono-index.js`, `descriptions.json`: AI training data needs Vue, Svelte, Angular, Dart, Kotlin and Swift examples once the DSL is stable.

**Fixtures (one per stack, same data layer)**
`vue-notes`, `vue-inertia-notes`, `svelte-notes`, `angular-notes`, `nuxt-notes`, `sveltekit-notes`, `android-notes`, `compose-desktop-notes`, `flutter-notes`, `ios-notes`, `macos-notes`. Each uses the same `database:notes` and `api:notes`, so the data layer is the identical test across stacks. One fixture per family also covers layouts with `parent:`, `+auth` and `+guest`, both error blocks, a frame, `native:config` and `desktop:config`, like `layout-test` and `frame-lab` do today.

---

## 10. Verification policy

- **Web:** build with the framework's own build command and load the output. A Vite based stack must serve `/api` through the proxy and a page must fetch data from a running backend. Production: the built output must use `BACKEND_URL`. Non-React stacks must not import `web-core` React files.
- **Android and Compose Desktop:** `gradle assembleDebug` or the desktop package task. Testable on Linux and Windows.
- **Flutter:** `flutter analyze` and `flutter build` for the target.
- **iOS and macOS:** `xcodebuild`. Only on a Mac.
- If a toolchain is missing, the stack still writes the project where it can, marks the result UNVERIFIED in the report, and never claims it passed. The planning sandbox has no JDK, Gradle, Android SDK, Flutter or Xcode.
- Generated native projects must build with no Pluffy files present.
- After every stack: all existing tatemonos still parse and generate exactly as before.

---

## 11. Out of scope, and the Java connection

Not chosen:
- Solid and plain `html` stacks: too new or not a framework people look for. Solid pages can be served through Astro islands later if wanted.
- Kotlin Multiplatform and Compose Multiplatform as a stack: overlaps with `android` and `flutter`. Revisit after `android` works.
- Avalonia, .NET MAUI, WinUI, WPF, Qt, GTK: each adds a toolkit and a verification path. `compose-desktop` and `flutter` cover Windows, macOS and Linux.
- Java Swing and JavaFX: dated, not what people start new apps with. Java stays a backend language (Spring Boot).
- Preact, Qwik, htmx, Lit: not checked, or not full app frameworks.
- Automatic translation of existing React tatemonos.
- A framework neutral UI language.
- Store submission, code signing, notarization, app store metadata, credentials.
- `pkg:sdk` generating Kotlin, Swift or Dart clients: possible later, not in this plan.

**Java and the OS plan.** `PLUFFY_OS_PLAN.md` section 15 says the Java, Kotlin and Swift layer of the OS is added together with this plan, and that `kt` and `swift` do not exist as language codes yet. Decision for now: Java is backend only. Where Java enters the OS application layer is decided in the OS plan, not here. This plan supplies the pieces the OS layer will reuse: the `kt` and `swift` tokens and the Kotlin and Swift emitters in `engine/shared/arkzen/native-kt` and `native-swift`. If the OS layer needs Java, it adds a `java` UI token later without changing any marker defined here.

---

## 12. Phases (order only, everything above is in scope)

Each phase ends with its "done when". A phase is not done while an existing tatemono generates differently than before.

### Phase 0: decisions (done)
Final list fixed (section 2). Placeholder folders created in `engine/frontend/` (not pushed). Java stays backend only.

### Phase 1: DSL registration (done 2026-12-03)
Register all new marker families in `parser.ts`, `validator.ts`, types, `scaffold.js` and the VS Code extension, in the same pass as `ext`, `pkg`, `term` and `os`.
Done when: a tatemono holding `web:*:vue|svelte|angular` and `native:*:dart|kt|swift` blocks and the six new frames parses with zero errors in every existing stack, and every existing tatemono parses identically.

### Phase 2: prerequisites and the per-stack contract (done 2026-12-03)
Check the unread items: `lib/cache.ts`, `lib/dsl-style-emitter.ts`, `export-docker.js`, `export-openapi.js`, `setup.js` Node requirement. Write the section 6 contract as a short spec. Split `shared-sync.ts` into per-stack sets.
Done when: each unchecked item is read and its result is recorded in the progress log, and a non-React stack folder can be synced without React files.

### Phase 3: `vue` (done 2026-12-04, Laravel run UNVERIFIED)
Vite stack, section 6 core, router adapter, auth store, hooks, built in components, `BACKEND_URL`, `.env.production`, export.
Done when: `vue-notes` runs against the Laravel and Express backends, exports with `.env.production`, and the build uses `BACKEND_URL`.

### Phase 4: `vue-inertia` (done 2026-12-05, Laravel run UNVERIFIED)
Laravel monolith with the Vue adapter. `laravel-inertia` accepts it.
Done when: `vue-inertia-notes` runs on `laravel-inertia` and exports.

### Phase 5: `svelte` (done 2026-12-06, Laravel run UNVERIFIED)
Vite stack on the Phase 3 model.
Done when: `svelte-notes` passes the same checks as `vue-notes`.

### Phase 6: `angular` (done 2026-12-07, Laravel run UNVERIFIED)
Angular stack (needs the newer Node, `setup.js` checks it).
Done when: `angular-notes` passes the same checks.

### Phase 7: `nuxt` (done 2026-12-08, Laravel, Docker and Tauri wrapping UNVERIFIED)
SSR stack on the Vue syntax family.
Done when: `nuxt-notes` runs and exports a server build, and a static generate path works for Tauri.
Result: see contract section 6.10. `nuxt generate` output was checked only as plain static files; the Tauri wrapper itself is Phase 9.

### Phase 8: `sveltekit` (done 2026-12-08, Laravel, Docker and Tauri wrapping UNVERIFIED)
SSR stack on the Svelte syntax family.
Done when: `sveltekit-notes` runs and exports a server build, and a static adapter path works for Tauri.
Result: see contract section 6.11. The `build:static` output was checked only as plain static files; the Tauri wrapper itself is Phase 9.

### Phase 9: desktop wrappers and Docker follow the web stack (done 2026-12-09, Docker image build and Laravel UNVERIFIED)
Tauri `frontendDist` follows the active web stack; the validator blocks SSR stacks without static output; `export-docker.js` and `export-openapi.js` handle every new web stack.
Done when: Tauri wraps `vue` and `svelte`, Electron wraps all new web stacks in dev, and a Docker export of each new web stack builds.

Result: see contract section 8.1. The Docker image build is UNVERIFIED (the sandbox has the Docker CLI but no daemon).

### Phase 10: `android` and `compose-desktop` (implementation merged; Gradle builds UNVERIFIED)
Kotlin emitter in `engine/shared/arkzen/native-kt`, `android` generator and watcher, then `compose-desktop` reusing it.
Done when: `android-notes` and `compose-desktop-notes` build with Gradle and fetch data from a running backend.
The implementation and CLI wiring are present. This environment has JDK 25, but no system Gradle or configured Android SDK; the bundled Gradle wrapper could not download Gradle because the sandbox denied network access. The Gradle builds and live backend fetches remain open.

### Phase 11: `flutter` (implementation written 2026-12-10; Flutter analyze and builds UNVERIFIED)
One stack for `app` and `desktop`.
Done when: `flutter-notes` builds for Android and for one desktop OS and fetches data from a running backend.
The implementation and CLI wiring are present (contract section 10.2). The sandbox had no Flutter or Dart SDK and no pub.dev access, so `flutter analyze`, `flutter build`, `flutter test` and live backend fetches remain open.

### Phase 12: tooling and docs (partly done 2026-12-10; see the progress log for what is left)
Scaffold templates, menus, VS Code grammars, guideline Part, catalog, README, run guide, `FUTURE_PLANS.md`, design guardrails, AI training data. (Each phase above also updates the docs it touches; this phase closes the gaps.)
Done when: `node mizumi.js new` offers a template for every new stack and the guideline and catalog cover every new marker.
Also: Inertia export prunes the other framework from the exported `package.json`. A `vue-inertia` export drops the React-only packages (`react`, `react-dom`, `@inertiajs/react`, `@vitejs/plugin-react`, `framer-motion`, `lucide-react`, `@tiptap/react` and the like), a `react-inertia` export drops the Vue-only ones (`vue`, `@inertiajs/vue3`, `@vitejs/plugin-vue`, `motion-v`, `@lucide/vue`, `@tiptap/vue-3`, `@vueuse/core`), and `npm install` plus the build still pass in both exports.

### Phase 13: `ios` and `macos` (implementation written 2026-12-11; Xcode builds UNVERIFIED)
Swift emitter in `engine/shared/arkzen/native-swift`, generators, only when a Mac is available.
Done when: `ios-notes` and `macos-notes` build with `xcodebuild` on a Mac. Until then they stay UNVERIFIED.

### Phase 14: OS layer link (future)
Add the Java, Kotlin and Swift layer to the OS plan using the `kt` and `swift` tokens and emitters from Phases 10 and 13.

---

## 13. Risks and unverified items

- Only Phases 3 (`vue`), 4 (`vue-inertia`), 5 (`svelte`) and 6 (`angular`) have been built and run. Other framework versions are registry metadata from 2026-11-25.
- `vue-notes`, `svelte-notes` and `angular-notes` against Laravel are UNVERIFIED: the sandbox has PHP 8.3.6 (the lock needs 8.4.1 or newer) and Packagist is blocked. Express was verified.
- `export.js` does not pass `--backend` to the engine build it triggers, so exporting with a backend other than `arkzen.json` `activeBackend` parses the wrong backend variant unless `PLUFF_BACKEND` is set (found 2026-12-04, pre-existing, same for React stacks, not fixed).
- The React web stacks' sitemap lists every module's pages, Vue-only tatemonos included (pre-existing behavior of the shared sitemap).
- Resolved in Phase 12: `node mizumi.js new` has templates `vue`, `svelte`, `angular`, `flutter`, `android` and `compose`.
- Kotlin, Compose, Gradle, Flutter, Dart, Swift and Xcode versions and APIs remain UNVERIFIED. JDK 25 is available, but there is no system Gradle or configured Android SDK in this environment.
- About 60 new markers plus six frames is a large parser change. It must be one pass with `ext`, `pkg`, `term` and `os`.
- Reserved page names can clash with a React page named like a token. The same risk for `lynx` pages is unchecked.
- The `@@file` separator is a new convention inside code blocks. It avoids one block per component but must not collide with real code.
- `web-core` `lib` coupling (checked 2026-12-03): `lib/cache.ts` is React bound (`create` from `zustand`), `lib/dsl-style-emitter.ts` is neutral. Each framework-web stack writes its own cache.
- `useCRDT` and the realtime client have no known library per framework and per native language. Validator warnings stand in until chosen.
- `export-docker.js` knows only the 5 React web stacks (checked 2026-12-03, contract section 9). `export-openapi.js` works with any stack that has `node_modules/tsx` and the synced parser.
- `export.js` `BUILDER_MAP` has no `lynx` entry, so a Lynx export runs the Next.js builder (found 2026-12-03, pre-existing, not fixed in Phase 2).
- Resolved in Phase 4: `vue-inertia` has its own app folder `laravel-inertia/resources/js/vue/` (own `arkzen/core`, `Pages`, `vite.vue.config.js`, build output `public/build-vue`), so it never shares a core folder with `react-inertia`.
- Resolved in Phase 12: Inertia exports drop the other framework's packages from `package.json` and ship an `.npmrc` with `legacy-peer-deps=true`.
- `vue-inertia-notes` on Laravel is UNVERIFIED (same PHP and Packagist limits). It was run against a Node stand-in for Laravel plus `inertia-laravel` v3 (renders the blade, answers X-Inertia requests, reads the generated `.pages.php` routes) with the API on Express.
- The committed `react-inertia` core copies of `authStore` and `backend-bridge` in `laravel-inertia/resources/js/arkzen/core/` are stale against `web-core`; a `react-inertia` sync rewrites them (found 2026-12-05, pre-existing, not changed).
- Resolved in Phase 8: `svelte-core` runs on `sveltekit` unchanged apart from the stack's own router adapter (`goto`, `$app/state`) and one additive helper (`variantsInAfter` in the shared `lib/motion.ts`). The module singleton stores (config, auth, toast) are set per request by the root layout; hooks fetch in the browser only.
- SvelteKit 3 changed its config model (found 2026-12-08): no `svelte.config.js` (an error), options go to the `sveltekit({...})` Vite plugin without a `kit:` namespace, `config.alias` is deprecated, `Handle` lives in `@sveltejs/kit/hooks`, `browser` in `$app/env`, `tsconfig.json` extends `$app/tsconfig`, and it needs TypeScript 6 or 7.1 and Node 22.17.
- Guarded pages (login, dashboard) render only the guard's spinner on the server, because the auth token lives in the browser. The title, head tags and HTTP statuses are real in the server HTML.
- Svelte rune modules: anything that uses `$state` or `$effect` must live in a `.svelte.ts` file. Authors writing their own shared modules outside the `web:components:svelte` preamble (scripts, animation) have no runes there; those files stay plain `.ts`.
- Resolved in Phase 6: `web:style:angular:Name` is written as `styles/Name.css` and set as `styleUrl` on the component with that class name (Angular's emulated encapsulation); the global block is `src/arkzen/styles/<tat>.css`.
- Angular's builder injects no `VITE_*` values, so an exported `useWebSocket.ts` has the Reverb settings written into it, and the Docker build rewrites them with `sed` from its build arguments (the `sed` step was run on the patched file by hand, no Docker here).
- Angular's dev server did not honour a proxy `bypass` that answers `/api/arkzen/registry`; the hub reads the static `/arkzen-registry.json` instead.
- Pre-existing, fixed in Phase 6 in the vue, vue-inertia, svelte and angular generators: the "is this name already imported" test read from one import into later template text when the tatemono had no semicolons, so a built in component or shared name could be left unimported. Output of `vue-notes` and `svelte-notes` is unchanged.
- The service worker and manifest of the other stacks keep `/<tat>/` URLs after an export; only the Angular export rewrites `index.html` and the manifest (pre-existing for the others, not changed).
- Resolved in Phase 9: Tauri production needs static output. `nuxt generate` (`.output/public`) and `sveltekit` `build:static` (`build-static`) both produced a bundle that a release Tauri binary renders. `nextjs`, `tanstack-start`, `astro`, `react-inertia` and `vue-inertia` are refused for a Tauri build (`web-stacks.mjs`).
- A packaged Tauri app fetches `/api` relative to `tauri://localhost`, so it cannot reach a backend (the window shows "Engine offline"). Pre-existing for `react-vite`, not fixed.
- Electron loads only `DESKTOP_DEV_URL`; `electron-builder.json` `extraResources` points at `../react-vite/dist` for every stack and is never loaded (pre-existing, not fixed). Electron production packaging is UNVERIFIED.
- Found and fixed in Phase 9 (pre-existing): `src-tauri/src/main.rs` did not compile (the `title` closure had no error type, E0283), so no Tauri build had ever succeeded from this tree; and `src-tauri/icons/icon.png` was missing, which stops `tauri build`. A placeholder icon is now committed. The export no longer copies `target/` or `gen/` into the project.
- Tauri was built on Linux (WebKitGTK) only. Windows (WebView2) and macOS (WKWebView) builds are UNVERIFIED. Bundling (`.deb`, `.AppImage`) was not run; builds used `--no-bundle`.
- Nuxt and Angular need Node `^22.22.3 || ^24.15.0 || >=26`. `setup.js` checks it for `angular` (Phase 6) and `nuxt` (Phase 7). SvelteKit 3.5 needs `>=22.17`, checked for `sveltekit` (Phase 8).
- Android emulator host `10.0.2.2` and iOS App Transport Security for `http://localhost` are from knowledge, untested.
- Compose draws its own widgets with Skia and Flutter draws its own with its own engine. Neither uses each OS's widget set. Mizumi accepted this as "native" for Pluffy.
- Native stacks have a watcher that regenerates a project, but a live reload loop is only as good as the toolchain (Flutter has hot reload; Gradle and Xcode rebuild).
- The desktop app work changes `gui/` in parallel. Menu changes here may conflict.
- A Swift generator cannot be verified without a Mac. It stays UNVERIFIED and is never reported as passing.
- The popularity ranking behind the stack list came from an unsourced AI search summary (2026-12-02). It decides order only, not feasibility.
- The placeholder folders and plan edits are in local commits that Mizumi has not pushed.

---

## 14. What the planning sessions did and did not read

Read fully: `FUTURE_PLANS.md`, `PLUFFY_EXTENSION_PLAN.md`, `PLUFFY_PACKAGE_PLAN.md`, `PLUFFY_TERMINAL_PLAN.md` (in the 2026-11-25 session); `PLUFF_DSL_CATALOG.md` (both sessions).
Read in the 2026-12-02 session: `PLUFF_GUIDELINES_v14.md` Sections 1B, 1D, 3D, 5B, 5C, 6, 6B, 19 to 26B, 19C, 25L, 30; the heading structure of `PLUFFY_OS_PLAN.md` and its sections 7.1 to 7.4 and 15; the section list of the terminal and package plans; `engine/frontend/` listing.
Read in code (2026-11-25 only): `parser.ts` Lynx parsing, native import resolution and frame list; `arkzen.json`; `mizumi.js` stack switching; `electron/main.js`; `tauri.conf.json`; `lynx/arkzen/core/native-bridge.ts`; folder listings of `web-core` and `engine/game`.
Read in the 2026-12-03 Phase 2 session: `shared-sync.ts` body; `parser.ts` `activeUiToken`, `detectNativeTarget`, `scanFrameworkBlocks`, `parseTatemono`; `lib/cache.ts`; `lib/dsl-style-emitter.ts`; imports of every `web-core` and `native-core` file; `web-core/stores/authStore.ts`, `hooks/*`, `components/index.ts`, `pwa-builder.ts` exports; `react-vite` adapters, `sync.ts`, `package.json`; the stack-relevant parts of `export.js` (`BUILDER_MAP`, `ENGINE_ONLY_FRONTEND`, `FRONTEND_DIR`, `isNative`, BACKEND_URL branches, WebSocket glue), `export-docker.js` (stack lists, `FRONTENDS`, `frontendDockerfile`, `stackKind`), `export-openapi.js` (stack discovery and parser run), `setup.js` (`FRONTEND_STACKS`, requirement checks); Guideline Sections 26 and 26B.
NOT read: Guideline Sections 2C to 2F body, 1E to 1G, 28, game appendices; `export.js` and `export-docker.js` outside the parts above; backend generators; Expo and react-native stack internals; `gui/`.
NOT checked: native toolchain versions, Inertia Vue adapter details, Astro island support for other frameworks.

---

## 15. Start here in the next session

Paste into the new Claude session along with the repo URL:

> Read `PLUFFY_FRONTEND_EXTEND_PLAN.md` (sections 2.2, 2.3, 5, 6, 7.3, 7.6, 8.3, 8.4, 11, phases 10 and 11, the risks and the progress log) and `Documentation/Frontend-Stack-Contract.md` in full (section 10 is the native toolkit stacks, section 8.1 the desktop wrappers). Then read `engine/frontend/android/`, `engine/frontend/compose-desktop/`, `engine/frontend/flutter/`, `engine/shared/arkzen/native-kt/`, `engine/shared/arkzen/native-dart/` and the Phase 10 and 11 wiring in `export.js`, `export-docker.js`, `setup.js`, `mizumi.js` and `start.js`. The Phase 10 and Phase 11 implementations are merged, but their builds and live backend fetches are still UNVERIFIED. First, when the SDKs and network access are available: `projects/compose-desktop/compose-desktop-notes/gradlew.bat compileKotlin`, `projects/android/android-notes/gradlew.bat assembleDebug`, and for `flutter-notes` (exported to `projects/flutter/flutter-notes/`) `dart tool/setup_platforms.dart`, `flutter pub get`, `flutter analyze`, `flutter test`, `flutter build apk` and one desktop build; test API reads against a running backend, and fix what breaks in `engine/shared/arkzen/native-kt` or `native-dart`. Keep anything that cannot run marked UNVERIFIED. The Phase 13 swift stacks `ios` and `macos` are written too: on a Mac, run `xcodegen generate` and `xcodebuild` for `ios-notes` and `macos-notes` (exported to `projects/ios/ios-notes/` and `projects/macos/macos-notes/`), test API reads against a running backend, and fix what breaks in `engine/shared/arkzen/native-swift`. Then proceed to Phase 14. Java stays backend only until the OS plan says otherwise.

Constraints Mizumi has stated for this work: direct and decisive answers instead of option lists, complete file outputs instead of snippets or diffs, no unsolicited feature suggestions, read the actual source files before suggesting fixes, no em dashes. Java stays backend only until the OS plan says otherwise.

---

## 16. Progress log

Phases 0 to 9 done. Phase 10 (`android` and `compose-desktop`), Phase 11 (`flutter`) and Phase 13 (`ios` and `macos`) are implemented; their Gradle, Flutter and Xcode builds and live backend fetches remain UNVERIFIED.

- 2026-12-02: plan rewritten with the final stack list, phases and the full DSL plan. Placeholder folders for 11 stacks exist in `engine/frontend/` (local commit, unpushed).
- 2026-12-03: Phase 1 done (DSL registration). Parser, validator, the 8 existing stack types files, all stack core copies, `scaffold.js` and the VS Code extension know the `vue|svelte|angular` and `dart|kt|swift` block families and the six new frames. New-family blocks are scanned first and masked out of the React parsers, so existing tatemonos are unaffected. Verified: parser output identical on all 90 tatemonos in 5 stacks (450/450), validator identical (270/270), scaffold lint identical (90/90), every new catalog block and frame lints with zero errors, no new TypeScript errors in any stack. NOT verified: the VS Code extension inside a live VS Code (syntax checked, grammar regexes tested, snippets not run in the editor).
- 2026-12-03: Phase 2 done (prerequisites and contract).
  - `shared-sync.ts` v4.0: per-stack sync sets (`STACK_SYNC_SETS`, `syncSetFor`). Profiles `react-web`, `expo`, `react-native`, `lynx` (unchanged), `framework-web` (vue, vue-inertia, nuxt, svelte, sveltekit, angular: engine-core plus `lib/dsl-style-emitter.ts`, `assets.ts`, `sitemap.ts`, `pwa-builder.shared.ts`) and `toolkit-native` (flutter, android, compose-desktop, ios, macos: engine-core only). Unlisted names keep the old web behavior. Copied to all 9 stack core copies. Only visible change for existing stacks: the mobile sync log says ", stack-owned" instead of " — stack-owned".
  - Verified: old and new sync produce byte-identical trees for all 8 existing stacks plus `tauri`, `electron` and an unknown name; the 6 framework-web stacks get no `hooks/`, `stores/`, `components/`, `layouts/` or `lib/cache.ts` and no file with a React-family import; every synced framework-web helper loads in Node with no `node_modules`; a re-sync leaves unchanged files untouched; `tsc --strict` clean on the new file.
  - New spec `Documentation/Frontend-Stack-Contract.md` (stack identity, toolchain baseline, owned files, sync table, block input, web runtime core names and wire rules, build helpers, dev proxy and export rules, engine file checklist, native stacks).
  - `lib/cache.ts`: zustand store with TTL, in-flight dedup and prefix invalidation. React bound through `create` from `zustand`. Not synced to framework-web.
  - `lib/dsl-style-emitter.ts`: build-time Node (fs, path only). Writes `styles/global.css` and `styles/<Name>.module.css`. Framework neutral for Vite stacks; Angular needs its own mapping.
  - `pwa-builder.ts`: Node only. Manifest, service worker and registration are neutral; `generatePWAHook`, `writePWAHook`, `generateOfflinePageJSX` emit React source and are off limits for non-React stacks.
  - `export.js`: `BUILDER_MAP` (9 stacks, missing `lynx`, unknown stacks fall back to the Next.js builder), `ENGINE_ONLY_FRONTEND` per stack, desktop `FRONTEND_DIR` hard wired to `react-vite`, `isNative` list, one BACKEND_URL branch per web stack matching the literal proxy target, WebSocket glue that silently skips a missing `hooks/useWebSocket.ts`.
  - `export-docker.js`: `DOCKER_STACKS` and `FRONTENDS` cover the 5 React web stacks only; `frontendDockerfile` has a case per stack (nginx for `react-vite`, `node:22-bookworm-slim` for SSR); unknown stacks are rejected for Docker.
  - `export-openapi.js`: needs a frontend folder with `node_modules/tsx` and `arkzen/core/parser.ts`; any stack qualifies, the fallback list is a preference order only.
  - `setup.js`: `FRONTEND_STACKS` lists 10 stacks; only checks that `node` exists, no version check.

- 2026-12-04: Phase 3 done (`vue`), Laravel run UNVERIFIED.
  - New stack `engine/frontend/vue/` (Vue 3.5, Vue Router, Vite 8, `vue-tsc`, `motion-v`, `@lucide/vue`, `gsap`, `leaflet`, `@tiptap/vue-3`, Tailwind). Engine side: `vue-builder.ts`, `vue-watcher.ts`, `vue-router.ts` (generator), `registry.ts`, `pwa-builder.ts`. Runtime: auth store, router adapter and `Link`, cache, the four data hooks, `web:config` store, toast, all 15 barrel components plus the 5 heavy ones as SFCs, the 4 guard and base layouts, page transition with `motion-v`, error boundary, 404 and 500 pages, PWA, sitemap, robots, assets, `index.html` meta. Details in contract section 6.6.
  - New conventions (documented in the catalog, guideline 26 and 26B, contract 6.6): built in components and local component files are auto-imported when used as a template tag; `styles` is auto-imported for a component whose name matches a `web:style:vue:Name` block; React `children` and render props map to slots, callbacks to events; data hook results are refs and `useQuery` accepts a getter.
  - Wiring: `export.js` (`BUILDER_MAP`, `ENGINE_ONLY_FRONTEND`, route and file scoping, `.vue` in the URL prefix rewrite, standalone router, hub removed, `patchEngineViteConfig()` shared with `react-vite`), `export-docker.js` (nginx static), `export-openapi.js` (fallback list), `setup.js`, `mizumi.js`, `start.js` (comment), hub (`Hub.js`, `filters.js`, `registry.ts`: Vue-only tatemonos show as "Vue + Vite" with their page names).
  - New fixture `tatemonos/vue-notes` (auth, paginated notes API, nested custom layouts, components with preamble, global and named styles, animation, global and named scripts, every heavy component, `useCRDT`, 404 and 500).
  - Verified: `vue-tsc --noEmit` clean and `vite build` passes on the engine stack and on the exported project; `vue-notes` built by the engine against the Express backend and passed a Playwright run with zero console errors (root redirect, login, notes fetched from Express, create, update, delete with refetch, Dialog, toasts, Table, Chart SVG, leaflet Map, tiptap editor, Drawer, `useCRDT`, tatemono 404, hub lists `vue-notes`, auth guard redirect). Export with `--backend=express --docker --openapi`: the exported frontend built, `vite preview` proxied `/api` to the exported Express backend through `BACKEND_URL`, and the same Playwright run passed on the exported app. `--backend=none` export: hook patches applied and the build passes. Regression: a `react-vite` export of `crud-test` from the old and new `export.js` is byte identical apart from timestamps; regenerating every React+Vite tatemono with the current engine changed nothing beyond timestamps, line endings and output that was already stale against its tatemono sources; hub registry output identical for all 93 tatemonos except `vue-notes`.
  - UNVERIFIED: `vue-notes` on Laravel (PHP 8.3.6 in the sandbox, lock needs 8.4.1 or newer, Packagist blocked); the 500 error boundary at runtime (compiled, not triggered); realtime `useWebSocket` against a running Reverb-compatible server (compiled, connection loop not exercised); the Docker image build (no Docker in the sandbox); PWA on a tatemono with `pwa` enabled (generator ported, `vue-notes` has PWA off).

- 2026-12-05: Phase 4 done (`vue-inertia`), Laravel run UNVERIFIED.
  - Vue runtime moved to `engine/shared/arkzen/vue-core/`. `shared-sync.ts` v4.1 adds `FRAMEWORK_CORES`, which syncs it into `vue`, `vue-inertia` and `nuxt`. Each stack keeps its own router adapter and `Link`. The `vue` stack output is unchanged apart from the icon package rename to `@lucide/vue`.
  - New stack `engine/frontend/vue-inertia/` (builder, watcher, generator `vue-inertia-router.ts`, `registry.ts`, `pwa-builder.ts`, Inertia `router` and `Link` adapters). The app lives in `engine/backend/laravel-inertia/resources/js/vue/` (`app.ts`, `Pages/<Tat>/<Page>.vue` wrapper with `<Head>` title, manifest link and theme color, plus `<Page>Page.vue` body, `NotFound`, `ServerErrorPage`, `Offline`, hub page). Routes go to `routes/modules/<tat>.pages.php`. Vite config `vite.vue.config.js`, output `public/build-vue`, scripts `dev:vue` and `build:vue`. Packages added to `laravel-inertia`: `vue`, `@inertiajs/vue3`, `motion-v`, `@lucide/vue`, `@tiptap/vue-3`, `@tiptap/pm` (pinned to the existing 3.33.1 line), `@vueuse/core`, `@vitejs/plugin-vue`.
  - `useWebSocket` reads the Reverb settings Laravel shares in the `arkzen.reverb` Inertia prop (through `window.__ARKZEN_REVERB__`), then falls back to `VITE_REVERB_*`.
  - Wiring: `backends.ts` (both Inertia stacks resolve to `laravel-inertia`), `export.js` (`BUILDER_MAP`, monolith copy that ships only the Vue app and renames `vite.vue.config.js`, scoping, README), `export-docker.js` (assets stage copies `public/build-vue`), `export-openapi.js`, `setup.js`, `mizumi.js`, `start.js`, hub (`Hub.js`, `filters.js`, `registry.ts`: "Vue + Inertia" label, one framework token maps to several stacks), PHP `RegistryReader` (accepts `web:page:vue:` page names and labels the Vue stacks).
  - Fixed, pre-existing on every web stack: the shared service worker template awaited inside a non-async `forEach`, so every generated `sw-*.js` failed to parse. The pending count is now read before the loop.
  - New fixture `tatemonos/vue-inertia-notes` (the `vue-notes` features plus PWA and an `about` page that reads Inertia props and uses an Inertia `Link`).
  - Verified: engine build of `vue-inertia-notes`, `vue-tsc` clean, `npm run build:vue` passes. Playwright run with zero console errors through a Node stand-in for Laravel plus `inertia-laravel` v3 with the API on Express: root redirect, login, notes fetched from Express, create, update, delete, Dialog, toasts, Table, Chart, Map, tiptap, Drawer, `useCRDT`, page props, Inertia client visit without reload, title, manifest and theme color, service worker registered, offline page, 404, hub lists the tatemono, auth guard. Export with `--stack=vue-inertia --docker`: only the Vue app ships, `npm run build` passes in the export, the same Playwright run passed on the exported project. Regression: a `react-inertia` export of `crud-test` from the old and new `export.js` is identical apart from timestamps, secrets and the absent Vue files; the `vue` stack still syncs, builds, type-checks and passes its full Playwright run after the vue-core move.
  - UNVERIFIED: Laravel runtime (the `.pages.php` routes, `HandleInertiaRequests` shared props, `RegistryReader` under Laravel, Laravel backend generation for the fixture); the 500 boundary at runtime; Reverb live; the Docker image build.

- 2026-12-06: Phase 5 done (`svelte`), Laravel run UNVERIFIED.
  - Svelte runtime in `engine/shared/arkzen/svelte-core/`, synced by `shared-sync.ts` v4.2 (`FRAMEWORK_CORES` adds `svelte` and `sveltekit` → `svelte-core`; all 14 engine copies updated). Svelte 5 runes: the auth store, `web:config`, toast and the data hooks live in `.svelte.ts` modules with plain `.ts` re-exports, so every import path matches React. Data hook results are Svelte stores (`$data`), `useQuery` takes values, getters or stores. All 15 barrel components plus `Chart`, `FileUpload`, `Map`, `RichTextEditor` (`@tiptap/core`), `SortableList`; React callback names kept as props, `$bindable` for `open`, `value`, `items`; snippets for children and render props; `use:portal`; `lib/motion.ts` turns `pageVariants` into Svelte transitions. The 4 guard and base layouts. Details in contract section 6.8.
  - New stack `engine/frontend/svelte/` (Svelte 5.60, Vite 8, `svelte-check`, `@sveltejs/vite-plugin-svelte`, `@lucide/svelte`, `motion`, `gsap`, `leaflet`, `@tiptap/core`, Tailwind, `preact` for the dev hub only). Engine side: `svelte-builder.ts`, `svelte-watcher.ts`, `svelte-router.ts` (generator), `registry.ts`, `pwa-builder.ts`. App shell: a History API router adapter and `Link`, `src/Router.svelte` (exact paths and redirects, `/<tat>/*` catch-all, hub, exit-then-enter page transitions), `App.svelte` with `ToastProvider`, hub rendered through Preact, 404 screen.
  - Generator conventions beyond Vue (catalog, guideline 26 and 26B, contract 6.8): the shared preamble's `constants`, `hooks` and `utils` are `.svelte.ts` so hooks can use runes; the 500 page is a `<svelte:boundary>`; the 404 route is `/<tat>/*`.
  - Wiring: `export.js` (`BUILDER_MAP`, `ENGINE_ONLY_FRONTEND`, route and file scoping with `.svelte` layouts, `.svelte` in the URL prefix rewrite, standalone `src/Router.svelte`, hub files and `preact` removed from `package.json` and `package-lock.json`, `--backend=none` patches aimed at the `.svelte.ts` hooks, `patchEngineViteConfig()`), `export-docker.js` (nginx static like `vue`), `export-openapi.js`, `setup.js`, `mizumi.js`, `start.js` (comment), hub (`Hub.js`, `filters.js`, `registry.ts`: "Svelte + Vite"), PHP `RegistryReader` (`svelte` token).
  - Fixed, pre-existing in the `vue` and `vue-inertia` generators: a preamble declaration that started with a comment got `export` in front of the comment, so the comment became invalid code. `export` now goes on the declaration. Output is unchanged for preambles without a leading comment (verified below).
  - Fixed in the `vue-notes` and `vue-inertia-notes` fixtures: the layout `parent: shell` header sat in a separate comment after the marker instead of inside the opening marker comment, so the parser never saw it. Vue drops top-level comments in an SFC, so it failed silently (no shell layout); Svelte rendered it as text. Both fixtures now use the documented form and `vue-notes` regenerates with the shell layout and type-checks.
  - New fixture `tatemonos/svelte-notes` (the `vue-notes` features plus PWA).
  - Verified: `svelte-check` 0 errors 0 warnings and `vite build` pass on the engine stack. `svelte-notes` built by the engine against the Express backend passed the Playwright run with zero console errors and no Svelte runtime warnings: root redirect, login, notes fetched from Express, create, update, delete with refetch, Dialog, toasts, Table, Chart SVG, leaflet Map, tiptap editor, Drawer, `useCRDT`, tatemono 404, hub lists `svelte-notes`, auth guard. Nested custom layouts and SortableList render (screenshots). PWA: manifest and service worker served, service worker registered with scope `/svelte-notes/`, offline page renders. The 500 boundary was triggered at runtime with a throwaway tatemono (caught, `ServerErrorPage` rendered). Export with `--backend=express --docker --openapi`: `npm ci` plus `npm run build` (`svelte-check` and `vite build`) pass in the exported frontend, and the same Playwright run passed on the exported app against the exported Express backend. Regression: v4.2 and HEAD `shared-sync.ts` produce identical trees for all 15 other stack names; `vue-notes` and `vue-inertia-notes` generate identically (apart from timestamps) with the old and new generators on the HEAD fixtures; `react-vite` export of `crud-test` and `vue` export of `vue-notes` are identical between the old and new `export.js` apart from timestamps and secrets.
  - UNVERIFIED: `svelte-notes` on Laravel (same PHP and Packagist limits as Phase 3); realtime `useWebSocket` against a running Reverb-compatible server (compiled, not exercised); the Docker image build (no Docker; `npm ci` and the build command it runs were exercised); `sveltekit` with `svelte-core` (Phase 8).

- 2026-12-07: Phase 6 done (`angular`), Laravel run UNVERIFIED.
  - Angular runtime in `engine/shared/arkzen/angular-core/`, synced by `shared-sync.ts` v4.3 (`FRAMEWORK_CORES` adds `angular` → `angular-core`; all 14 engine copies updated, identical). Signal backed auth store, `web:config`, toast and data hooks (injection context, `MaybeReactive` inputs), all 15 barrel components plus `Chart`, `FileUpload`, `Map` (`ArkMap`), `RichTextEditor` (`@tiptap/core`), `SortableList`; outputs and `model()` two-way props, `arkSlot` templates for named content; the 4 guard and base layouts; `lib/motion.ts`. Details in contract section 6.9.
  - New stack `engine/frontend/angular/` (Angular 22.3, zoneless, `@angular/build:application`, TypeScript 6, Tailwind v4, `@lucide/angular`, `motion`, `gsap`, `leaflet`, `@tiptap/core`, `preact` for the dev hub only). Engine side: `angular-router.ts` (generator that patches the author's `@Component` decorators), `angular-builder.ts`, `angular-watcher.ts`, `registry.ts` (writes `public/arkzen-registry.json`), `pwa-builder.ts`. App shell: router adapter over `@angular/router` with `pageExitGuard`, `a[arkLink]`, `App` with `ToastProvider`, dev hub through Preact, 404 screen, `proxy.conf.mjs`.
  - Decisions the plan left open: no CSS Module mapping (named style block = component `styleUrl`); the 500 boundary is an `ErrorHandler` plus a per-tatemono boundary component; Reverb settings are baked into the hook on export; the hub reads a static registry file.
  - Wiring: `export.js` (`BUILDER_MAP`, `ENGINE_ONLY_FRONTEND`, route and file scoping with `.ts` layouts, scoped styles and PWA files, `dist` and `.angular` left out, standalone routes without the hub, `index.html` and manifest prefix rewrite, `proxy.conf.mjs` and `BACKEND_URL`, `preact` removed from `package.json` and the lockfile, Reverb constants), `export-docker.js` (nginx static from `dist`, port 3001), `export-openapi.js`, `setup.js` (Node version check, cache dirs), `mizumi.js`, `start.js` (comment), hub (`Hub.js`, `filters.js`, `registry.ts`: "Angular"), PHP `RegistryReader` (`angular` token).
  - Fixed (pre-existing, see section 13): the import-detection regex in the vue, vue-inertia, svelte and angular generators.
  - New fixture `tatemonos/angular-notes` (the `svelte-notes` features plus a Crash button for the 500 boundary).
  - Verified: strict `ng build` (`strictTemplates`) passes on the engine stack and on the exported frontend after a clean `npm ci`. `angular-notes` built by the engine against the Express backend passed the Playwright run with zero console errors: root redirect, login, notes fetched from Express, create, update, delete with refetch, Dialog, toasts, Table, Chart SVG, leaflet Map, tiptap editor, Drawer, `useCRDT`, tatemono 404, hub lists `angular-notes`, auth guard; the 500 boundary (page shown, reset restores, navigation clears); PWA files served, service worker registered, offline page renders. Export with `--backend=express --docker --openapi`: the same Playwright run passed on the exported app (`ng serve` through `node start.js`, pages at `/`) against the exported Express backend, and the production `dist` serves as a static SPA (login form and 404 render). Regression: v4.3 and HEAD differ only by the angular entry (14 copies identical); `vue-notes` and `svelte-notes` generate identically with the old and new generators; `svelte-notes` and `vue-notes` exports, and `crud-test` exports for `react-vite`, `nextjs` and `astro`, are identical between the old and new `export.js` apart from timestamps.
  - UNVERIFIED: `angular-notes` on Laravel (same PHP and Packagist limits); realtime `useWebSocket` against a running Reverb-compatible server (compiled, not exercised) and the export's Reverb constant rewrite (checked on the file, not in a realtime export); the Docker image build (no Docker; `npm ci` and the build command were exercised, the `sed` realtime step was run by hand); `ng serve` in the engine with `PLUFF_BACKEND=laravel`.
- 2026-12-08: Phase 7 done (`nuxt`). Nuxt 4.7, SSR, `vue-core` through `FRAMEWORK_CORES`, file routes in `app/routes/<tat>/` (thin shells) with wrappers in `app/pages/<tat>/`, per tatemono head and `web:config` in `app/arkzen/generated/<tat>.meta.ts` applied by `app.vue` on server and client, runtime `/api` and `/storage` proxy in Nitro (`BACKEND_URL` read per request, `.env` fallback), hub registry as a dev-server handler, service worker registered client side in production only. Verified with Express: `vite`-based production build, dev server e2e (hub, login, register, notes CRUD, widgets: table, chart, map, editor, upload, sortable, toasts, CRDT, drawer, 404, 500 boundary, PWA), production server e2e on `node .output/server/index.mjs`, runtime `BACKEND_URL`, HTTP 404 on SSR, no hydration warnings, `nuxt generate` static output hydrates, and an export (`--stack=nuxt --backend=express --docker --openapi`) that was built (`npm run build`), started and passed the same e2e with the hoisted `/` routes, manifest `start_url` `/` and service worker scope `/`. `npm ci` with only the package files works (Docker layer order). Exports of `vue`, `svelte` and `angular` are byte identical to before apart from timestamps. Findings fixed on the way: route table lost when the route folder is deleted or a route file is half written; CSS requests served by a cached service worker in dev; inline head scripts; Vite re-optimizing deps mid session; `@/arkzen/core` losing to Nuxt's `@` alias. UNVERIFIED: Laravel backend, the Docker image build and run (no Docker daemon here, the Dockerfile steps were run by hand), realtime (no Reverb), Tauri wrapping of the generated output, `nuxt typecheck`.
- 2026-12-08: Phase 8 done (`sveltekit`). SvelteKit 3.5.1 (Vite 8, Svelte 5.6, TypeScript 6, adapter-node 6, adapter-static 4), SSR, `svelte-core` through `FRAMEWORK_CORES`, file routes in `src/routes/<tat>/` (thin shells) with wrappers in `src/pages/<tat>/`, per tatemono head and `web:config` in `src/arkzen/generated/<tat>.meta.ts` applied by the root `+layout.svelte` on server and client, runtime `/api` and `/storage` proxy in `hooks.server.ts` (`BACKEND_URL` read per request, `.env` fallback), HTTP 404 from a catch-all `error(404)`, page transition mode wait emulated with a grid stage and `variantsInAfter`, hub registry as a Vite middleware, service worker registered client side in production only, static path `ARKZEN_STATIC=1` (`adapter-static` fallback `index.html`, `build-static/`). Verified with Express: real `vite build` (with `svelte-check`), dev server e2e (hub, transition order, login, register, notes CRUD, widgets: table, chart, map, editor, upload, sortable, toasts, CRDT, drawer, 404, 500 boundary), production `node build/index.js` e2e (SSR head, HTTP 404, root 307 redirect, `/api` proxy, no hydration warnings, PWA manifest, offline route and service worker), runtime `BACKEND_URL` (bad value gives 502, `.env.production` and `.env` are read), `build:static` output served as a single page app (login, 404, root redirect), and an export (`--stack=sveltekit --backend=express --docker --openapi`) that was built, started through `node start.js` and passed the same e2e with the hoisted `/` routes. `npm ci` with only the package files works. Exports of `vue`, `svelte` and `nuxt` are identical to the previous `export.js` apart from timestamps and secrets. Findings fixed on the way: SvelteKit 3 config model (see section 14); `sync:shared` overwrote a helper added to the synced copy (it belongs in `engine/shared/arkzen/svelte-core`); route table lost on folder delete (same as Nuxt, so route files are written in place). UNVERIFIED: `sveltekit-notes` on Laravel (same PHP and Packagist limits); realtime `useWebSocket` against Reverb (compiled, not exercised); the Docker image build (a Docker client exists here but no daemon was reachable; `npm ci` and the build command were exercised); Tauri wrapping of `build-static/`; the static build against a live backend (no server to forward `/api`). Noticed, not changed: an Express export copies the generated backend modules of every tatemono in the engine, not only the exported one.
- 2026-12-09: Phase 9 done (desktop wrappers and Docker follow the web stack). Docker image build and Laravel UNVERIFIED.
  - New `engine/frontend/tauri/web-stacks.mjs` (`TAURI_WEB_STACKS`, `tauriWebSupport`) and `engine/frontend/tauri/scripts/build.mjs` (builds the active web stack's static output, then `tauri build` with a runtime `frontendDist`; refuses stacks with no static output). `npm run build` in the Tauri folder now runs it; `build:raw` is the old command.
  - `export.js`: `--web=<stack>` for `--stack=tauri|electron` (`desktopWeb`, default `react-vite`, `isReactDesktop`), per stack `beforeBuildCommand` and `frontendDist`, `tauri:dev` and `tauri:build` scripts and `@tauri-apps/cli` for non react-vite renderers, `src-tauri/target` and `gen` no longer copied. `mizumi.js`: wizard question, `--web=` flag, warnings in `web` and `desktop` switches.
  - Fixed (pre-existing): `src-tauri/src/main.rs` E0283 compile error; missing `src-tauri/icons/icon.png` (placeholder added).
  - Verified: default `--stack=tauri` and `--stack=electron` exports (no `--web`) are identical to the old `export.js`; web exports of `react-vite`, `nextjs`, `vue`, `svelte`, `sveltekit`, `nuxt` and `angular` are identical apart from timestamps and the sitemap date. Bad `--web` values, a refused stack, `--web` without a shell and `--docker` on a desktop export all exit 1 with a message. Static outputs produced and checked: `vue` and `svelte` `dist`, `nuxt` `.output/public`, `sveltekit` `build-static`. Tauri 2 (WebKitGTK, Xvfb): the dev window rendered the studio for `vue`, `svelte`, `nuxt`, `sveltekit` and `angular`; `scripts/build.mjs` built a release binary for `vue`, `svelte`, `nuxt`, `sveltekit` and `angular`, and each rendered its own bundle with no dev server; an exported `vue-notes` Tauri project passed `npm install` and `npm run tauri:build`. Electron 45 (Xvfb) rendered the studio against the dev server of all five new web stacks (`vue`, `svelte`, `nuxt`, `sveltekit`, `angular`). Exported Electron projects for `svelte`, `nuxt`, `sveltekit` and `angular` have the shell and each stack's own scripts. `export-docker.js` and `export-openapi.js` list every new web stack (done in Phases 3 to 8).
  - UNVERIFIED: any Docker image build (no daemon); Electron packaging with `electron-builder`; Tauri on Windows and macOS; Tauri bundles (`--no-bundle` only); a packaged Tauri app reaching a backend (not possible today, see section 13); the exported Tauri projects of `svelte`, `nuxt`, `sveltekit` and `angular` beyond their config and scripts (only `vue` was built from an export); Laravel as the backend for any of these.
- 2026-12-09: Phase 10 implementation merged (`android` and `compose-desktop`); Gradle builds and live backend fetches remain UNVERIFIED.
  - Added the shared Kotlin emitter, templates and Gradle wrapper, both stack folders, and the `android-notes` / `compose-desktop-notes` fixtures. Wired setup, stack selection, watcher startup, export and Docker rejection without changing the existing shared parser or sync profile.
  - Verified: `npm ci`, shared sync, strict TypeScript checks for both stack entry points, fixture lint, and exports (36 Android files, 34 Compose Desktop files).
  - UNVERIFIED: Compose Desktop `compileKotlin` (the wrapper download was blocked by sandbox network permission to `services.gradle.org`), Android Gradle/SDK build, dependency/version resolution, emulator run, and API reads from Laravel or Express.

- 2026-12-10: Phase 11 implementation written (`flutter`). `flutter analyze`, `flutter build`, `flutter test` and live backend fetches UNVERIFIED (no Flutter or Dart SDK, no pub.dev access in the sandbox).
  - Added `engine/shared/arkzen/native-dart/` (emitter, stack runner, runtime templates, pinned versions), the `engine/frontend/flutter` stack folder, and the `flutter-notes` fixture. Parser, types and `shared-sync.ts` unchanged; the stack's `sync.ts` copies `native-dart`. Wired `start.js` (one watcher, even when both the app and desktop category select flutter), `setup.js`, `mizumi.js` (app and desktop tables, frontend-only export), `export.js` (`--stack=flutter`, project in `projects/flutter/<name>/`), `export-docker.js` (rejected).
  - Design: one Flutter project for all five platforms. The platform folders come from `flutter create`, run by the generated `tool/setup_platforms.dart` (the watcher runs it once when `dart` is on the PATH), which also patches network access (Android INTERNET and cleartext, macOS client entitlement, iOS ATS), label, permissions and orientation. No state management package: `ChangeNotifier`, `ListenableBuilder`, own `Nav` and router. Packages: `http`, `shared_preferences`, `window_manager`.
  - Verified: install, sync, strict TypeScript check, generation of `flutter-notes` (31 files, no warnings), the watcher, `export.js --stack=flutter`, validator 0 errors, a tree-sitter Dart parse of all 27 generated `.dart` files (0 syntax errors; this checks syntax only, not types or the Flutter API).
  - UNVERIFIED: `flutter analyze`, `flutter test`, every `flutter build` and run, `flutter create` keeping `lib/` and `pubspec.yaml` (the script saves and restores them), the three platform patches, `window_manager` options and plugin versions, dependency versions, fonts, data fetching from Laravel and Express backends.

- 2026-12-10: Phase 12 (tooling and docs), first part.
  - `scaffold.js`: new `mizumi new` templates `vue`, `svelte`, `angular`, `flutter`, `android`, `compose` (meta, `meta:native` or `desktop:config` where the stack needs it, one page). The block builders for every new token already existed. Menu and help text in `mizumi.js` list them; `vscode-extension/lib/scaffold.mjs` re-synced with `sync-scaffold.js`.
  - `export.js`: Inertia exports remove the other framework's packages from `package.json` (React-only packages from `vue-inertia`, Vue-only from `react-inertia`) and write `.npmrc` with `legacy-peer-deps=true`, because the React peer ranges of some animation and 3D packages conflict with React 19 (the engine's own install already uses that flag).
  - VS Code grammar: embedded-language rules for `native:frame:flutter|android|ios`, `desktop:frame:flutter|compose|macos`.
  - Docs: guideline frame lists and table (flutter rows), run guide (new web stacks, Flutter, Android, Compose Desktop, export line), README mobile and desktop lines.
  - Verified: all six templates lint clean in `mizumi new --dry` and the real validator reports 0 errors on each generated tatemono; `vue-inertia-notes` exported (24 React-only packages removed), `npm install` and `vite build` pass; `crud-test` exported on `react-inertia` (7 Vue-only packages removed), `npm install` and `vite build` pass. Composer is not available here, so Laravel itself was not started (as before).
  - Not done, not started: `FUTURE_PLANS.md`, design guardrails, AI training data (`block-dataset.jsonl`, `blocks.jsonl`, `dataset.jsonl`), a TextMate grammar check inside VS Code itself (JSON validity only), the `ios` and `macos` templates (their stacks are Phase 13).

- 2026-12-11: Phase 13 implementation written (`ios` and `macos`). `xcodegen`, `xcodebuild`, simulator and macOS runs and live backend fetches UNVERIFIED (no Mac, Xcode or Swift in the sandbox).
  - Added `engine/shared/arkzen/native-swift/` (emitter, stack runner, runtime templates, pinned versions), the `engine/frontend/ios` and `engine/frontend/macos` stack folders, fixtures `tatemonos/ios-notes` and `macos-notes`, and wiring in `start.js`, `setup.js`, `mizumi.js`, `export.js`, `export-docker.js`, `scaffold.js` (templates `ios` and `macos`) and the VS Code scaffold copy.
  - Design: two stacks, one emitter with `target: 'ios' | 'macos'`. The output is an XcodeGen `project.yml` plus SwiftUI sources, so no `.pbxproj` is written by hand; `xcodegen generate` runs on a Mac with xcodegen installed. One Swift module for all tatemonos; clashing type names are skipped with a warning, so the fixtures use `targets: [ios]` and `targets: [macos]`. No package dependencies. Swift 5 mode, iOS 16, macOS 13.
  - Added a `macos:` map in `meta:native` (same keys as `ios:`, falls back to `ios:`), read by the emitter. Runtime mirrors the Dart and Kotlin ones (`Api`, `AuthStore`, `Nav`, `ArkzenQuery`, `ArkzenMutation`, modal, form, toasts, guards, router with fade transition, error screens).
  - Verified: install, sync, strict TypeScript check, generation of both fixtures (27 and 28 files across all tatemonos, no warnings), tree-sitter-swift syntax check of every generated file (0 errors), validator (0 errors on both fixtures and the `ios` and `macos` templates), `export.js` for both stacks, `node --check` on the edited scripts.
  - UNVERIFIED: `xcodegen generate`, `xcodebuild` build and test, simulator and macOS runs, Swift type checking and concurrency semantics (no compiler), Info.plist, ATS and sandbox entitlements, font registration, app icon catalog, live fetch from Laravel and Express.
  - Note: `engine/frontend/flutter/arkzen/core/parser.ts` differs from `engine/shared/arkzen/engine-core/parser.ts` (stale copy); `npm run sync:shared` in the flutter stack refreshes it.

- 2026-12-11: first CI run of `.github/workflows/verify-native.yml` (logs from the Actions artifacts).
  - `compose-desktop-notes`: `gradlew compileKotlin` BUILD SUCCESSFUL.
  - `flutter-notes`: `flutter pub get`, `flutter test` (3 tests) and `flutter build apk --debug` passed. `flutter analyze` reported 47 issues, no errors: unused imports in generated files, the new `material.dart` deprecation info, and one `unnecessary_underscores` info in the fixture. Fixed: generated Dart files now start with `// ignore_for_file: unused_import, deprecated_member_use`, and the fixture uses named separator parameters.
  - `android-notes`: `assembleDebug` failed in `checkDebugAarMetadata` because Compose 1.12.x needs compileSdk 37 (8 dependencies). Fixed: `compileSdk` is 37, `targetSdk` stays 36 (new `targetSdk` in `native-kt/versions.ts`). Re-run needed.
  - Still UNVERIFIED: android `assembleDebug` after the fix, `flutter analyze` after the fix, a desktop Flutter build, `ios` and `macos` (their CI logs were not sent yet), live backend fetches.

- 2026-12-11: second CI run. `android-notes` `assembleDebug` BUILD SUCCESSFUL (compileSdk 37). `flutter-notes`: `flutter test` and `flutter build apk --debug` passed, `flutter analyze` down to 6 `deprecated_member_use` infos in the hand-written runtime files; fixed by prefixing every generated `lib/**/*.dart` with `// ignore_for_file: unused_import, deprecated_member_use` in the emitter. The `ios` and `macos` jobs were cancelled by GitHub ("The configuration 'macos-14-arm64-us-default' is not supported"); the workflow now uses `macos-latest`. Re-run needed for `flutter analyze` (expect clean), `ios` and `macos`.

- 2026-12-11: third CI run. `ios-notes`: `xcodegen generate`, `xcodebuild build` (iOS Simulator, generic destination) and `xcodebuild test` (4 tests) all succeeded on `macos-latest` (Xcode 26.6), with no Swift source warnings. `macos-notes`: `xcodegen generate`, build and test (4 tests) succeeded; the only warnings were two linker notes that XCTest was built for macOS 14 while the target is 13. So Phase 10, 11 (Android build) and 13 are now verified at build level. Still UNVERIFIED: running any of the apps, live fetches from Laravel and Express backends, the Flutter iOS, web, Windows, macOS and Linux builds, and the regression diff of existing stacks' exports.

- 2026-12-11: verifying bare `react-native` (never run before). Run here (Linux): `npm install`, `tsc`, `jest`, `react-native bundle` for android and ios, all on an exported `hello-native`. Three export defects found and fixed:
  - `export.js` rewrote the React Navigation `src/arkzen/generated/routes.ts` with the React+Vite template (no `ARKZEN_NATIVE_ROUTES`, no screens), so the exported `App.tsx` did not compile. It now keeps this tatemono's entries (ROUTE markers, param list, route objects) and its frame line.
  - Hoisting `src/screens/<tat>/` up one level left relative imports one `../` too deep (`../../../arkzen/core/stores/authStore`). The export now recomputes every relative specifier that points outside the tatemono folder.
  - The export shipped the engine's `native-builder.ts`, `native-watcher.ts` and `native-router.ts` (they need the shared parser, which is not shipped) and other tatemonos' custom layouts and frames. They are now left out.
  - Bare RN had no `useRouter`/`usePathname`, so pages written for Expo (`router.push('/<tat>/<page>')`) failed. Added `src/hooks/useRouter.ts` (on React Navigation) and the generator imports it into screens that use either hook.
  - Added CI: `react-native-android` (tsc, jest, metro bundle, `gradlew assembleDebug`) and `react-native-ios` (bundle, `pod install`, `xcodebuild`) in `verify-native.yml`, and `.github/workflows/verify-live.yml`, which starts an Express or a Laravel backend, sends `flutter-notes`, `compose-desktop-notes`, `ios-notes` and `macos-notes` to it, and runs a live test through each runtime (register, list, create, update, query, delete, logout, login). The live tests are `scripts/ci/live/`. UNVERIFIED until those workflows are run: the RN Gradle and Xcode builds, every live test, and running the RN app.

- 2026-12-11: first CI run of `verify-live.yml` and of the two React Native jobs.
  - Live backend, Express: PASS for all four runtimes. `flutter test` (Flutter), the Gradle `test` (Compose Desktop), and `xcodebuild test` for iOS and macOS each registered, listed, created, updated, queried, deleted, logged out and logged back in against a running Express backend.
  - Live backend, Laravel: the jobs stopped at `composer install`, because `composer.lock` pins Symfony 8.1 packages that need PHP 8.4.1 or newer while the workflow installed 8.3 (`composer.json` says ^8.3). The workflow now installs PHP 8.4 and the run guide states the real minimum. A decision for the repo owner: re-lock on PHP 8.3 or raise `composer.json` to ^8.4. Laravel live tests UNVERIFIED until re-run.
  - React Native: `npm install`, `tsc`, `jest` and both Metro bundles passed on CI. Two stack defects found by the Android and iOS builds, both in `engine/frontend/react-native`: (1) `android/build.gradle` was a copy of `android/app/build.gradle` (it applied `com.android.application` and had no `buildscript` or React Native root project), so Gradle failed with "Plugin with id 'com.android.application' not found"; it is now the project-level file from the RN template (ext SDK versions from `react-native/gradle/libs.versions.toml`, the Android Gradle, React Native and Kotlin plugin classpath, `com.facebook.react.rootproject`); (2) `react-native-mmkv` needs `react-native-nitro-modules`, which was only an installed peer dependency, so autolinking never linked it and `pod install` failed with "Unable to find a specification for `NitroModules`"; it is now a direct dependency. RN Gradle and Xcode builds UNVERIFIED until re-run.
- 2026-12-12: second live run, correction and Laravel fix.
  - Correction to the entry above: the Flutter live test did not run on Express. `bool.fromEnvironment` only accepts `true`, and the workflow passed `ARKZEN_LIVE=1`, so the test was reported as skipped (0 passed, 1 skipped). Express live is verified for Compose Desktop (Gradle test), iOS and macOS only. The workflow now passes `ARKZEN_LIVE=true`; Flutter live is UNVERIFIED until re-run.
  - Laravel: the server starts and the routes register, but the backend build logged `Controller: NoteController: Undefined array key "description"` for every notes tatemono, so no controller class was written and the live tests failed with a missing controller. Cause: `ControllerBuilder.php` printed `$endpoint['description']` for index, show, store, update and destroy with no default, while the field is optional and Express ignores it. Eleven fixtures omit it, so this is an engine defect and the fix is in the engine: `generateMethod` now defaults the description. No tatemono changed. Laravel live tests UNVERIFIED until re-run.
- 2026-12-12: engine and verification sweep.
  - Live Laravel on iOS and macOS passes after the controller fix (4 and 4 assertions green, no `✗` in the backend build log).
  - `scripts/ci/` was removed by the repo owner after the live runs; the repo owner reports the remaining live runs (Linux Laravel, Flutter) and both React Native native builds passed. Those results were not seen by the assistant, so they are recorded as owner-reported, not assistant-verified. `verify-live.yml` and `.github/actions/start-backend/` still reference `scripts/ci/` and should be deleted too.
  - Package validators: `engine/package/derive/templates/validation-engine.ts` was an older copy of the Express rules and failed 11 of 196 shared vectors (`date_format`, `after`, `before` and their `_or_equal` forms, `digits_between`). It now carries the Express rules and passes all 196. The test no longer hardcodes the vector count.
  - Extension stack checked by running it (99 tests, four exports, Chromium load, 17 backend checks on Express). Plan header corrected.

# PLUFF GUIDELINES v14.0

  ## For AI - Generating & Editing Tatemono Files

  **VERSION:** 14.0
  **VERIFIED AGAINST:** shared engine parser and validator (including `backends.ts` variant resolution), desktop Electron and Tauri shells, Laravel builders, the Express, FastAPI, Spring Boot, ASP.NET Core, Go and Rust engine implementations under `engine/backend/`, and the TypeScript terminal engine; also `mizumi.js`, `start.js`, `setup.js`, `export.js`, and tatemonos under `tatemonos/`.
  **PURPOSE:** Complete reference for generating valid Pluff tatemono files. Paste into any AI (or use as the system prompt / training source for the Pluff AI).
  **SOURCE OF TRUTH ORDER:** (1) engine parser + builders, (2) real working tatemonos, (3) this document. If this document disagrees with the parser, the parser wins - and the doc should be fixed.

## READ THIS FIRST - HOW TO FIND THINGS IN THIS DOCUMENT

  This document is long. You do not need all of it for every task.

  0. **Optional, second tier:** if the repo has a `Library/` folder with a relevant reference for the UI task, use it to learn the owner's taste (Section 2C, Design Rule #2). This guideline and the tatemono index (Section 31) come first. Skip `Library/` silently if it is missing or has nothing relevant.
  1. **Always read Part A** (core rules, especially Sections 3D, 2D and 29).
     **For all design, copy and sample data, follow Sections 2C and 2D on every task:** anti-AI-looking UI, real-looking data entries with Japanese (romaji), German, Russian, Indonesian or Korean names, and no em dashes. Then think through Section 2F (the Why Layer) for every element, state and behavior: it is necessary but never a ban and never a limit on creativity.
  1b. **Optional, if you can run shell commands:** if you are unsure of a block's shape or want boilerplate fast, `node mizumi.js block <tatemono> <block> --dry` prints a correct starting block, and `node mizumi.js new <name> --template=<id>` creates a tatemono. See Section 1H. This never replaces this document; it is a shortcut.
  2. Find your task in the table below and read only the sections listed.
  3. Section numbers are stable labels, not a sequence. The document is grouped into Parts, so numbers are not in numeric order (for example Section 18 sits in Part C beside the other backend blocks). "SECTION 8" always means the same section.
  4. If you can open files, jump with the links. If this text was pasted into a chat, search for the heading text, for example `SECTION 8 -`.

  ### Quick lookup - what are you building?

  | If you are working on… | Read sections |
  |---|---|
  | Starting any new tatemono | [1](#section-1--what-is-pluff), [1B](#section-1b--stacks--cli), [3](#section-3--tatemono-file-rules), [3D](#️-section-3d--dsl-tag-format-rules-critical), [29](#section-29--ai-generation-checklist), [5](#section-5--arkzenmeta), [6](#section-6--arkzenwebconfig) |
  | File header: meta, web / native config | [5](#section-5--arkzenmeta), [5B](#section-5b--arkzenmetaweb), [5C](#section-5c--arkzenmetanative), [6](#section-6--arkzenwebconfig), [6B](#section-6b--arkzennativeconfig) |
  | Database tables, relationships, seeders, table names | [7](#section-7--arkzendatabase), [7B](#️-section-7b--relationships), [7C](#️-section-7c--seeders), [7D](#️-section-7d--physical-table-names--foreign-backend-specific) |
  | API endpoints, CRUD, custom endpoint code | [8](#section-8--arkzenapi), [18](#section-18--arkzenendpointphpname--arkzenendpointtsname) |
  | Custom routes, handlers, policies, middleware | [9](#section-9--arkzenroutes-custom-routes-no-model-needed), [9B](#️-section-9b--arkzenhandlerphpname--arkzenhandlertsname), [9C](#section-9c--arkzenpolicyphpmethod--arkzenpolicytsmethod), [10](#section-10--arkzenmiddlewarephpname--arkzenmiddlewaretsname) |
  | Choosing or targeting a backend (`:php :ts :py :java :cs :go :rs`) | [1E](#section-1e--backends--backend-variants), [1F](#section-1f---backend-body-reference-java-cs-go-rs), [1G](#section-1g---execution-model-capability-matrix--targeting-rules) |
  | Realtime, events, listeners | [11](#️-section-11--arkzenrealtimeidentifier-reverb), [12](#section-12--arkzeneventsidentifier), [13](#section-13--arkzenlistenerphpname--arkzenlistenertsname-singular) |
  | Jobs and scheduled commands | [14](#section-14--arkzenjobsidentifier-shared--arkzenjobsphpidentifier--arkzenjobstsidentifier), [17](#section-17--arkzenconsoleidentifier-shared--arkzenconsolephpidentifier--arkzenconsoletsidentifier-artisan--scheduler) |
  | Mail and notifications | [16](#section-16--arkzenmailidentifier-shared-php--ts--py--java--cs--go--rs-bodies), [15](#section-15--arkzennotificationsidentifier-shared-php--ts-only-with-a-body) |
  | Login, register, protected pages | [4](#section-4--auth), [8](#section-8--arkzenapi) |
  | Social sign-in (Google, GitHub, Apple, ...) | [4](#section-4--auth), [4B](#section-4b--arkzenoauth-social-sign-in), [26B](#section-26b--frontend-data-fetching) |
  | Web pages, layouts, error pages, components | [19](#section-19--arkzenweblayoutname), [21](#section-21--arkzenwebpagename), [22](#️-section-22--weberror404--weberror500), [23](#section-23--arkzenwebcomponentsidentifier) |
  | Styling, animation, scripts, assets | [2](#section-2--styling-policy), [2C](#section-2c--design-aesthetic--fallback-defaults-always-overrideable), [2D](#️-section-2d-anti-ai-looking-ui-guardrails-avoid-by-default-never-banned), [2F](#section-2f--the-why-layer-necessary-never-banned), [2E](#section-2e--design-defaults-digest), [20](#section-20--arkzenwebstyle--arkzenwebstylename), [24](#section-24--arkzenwebanimation), [24C/D](#section-24cd--arkzenwebscript--arkzenwebscriptname), [25](#section-25--assets) |
  | Imports and calling the API from the frontend | [26](#section-26--available-imports), [26B](#section-26b--frontend-data-fetching) |
  | Mobile app (Expo / React Native) | [23B](#section-23b--expo--bare-rn-arkzenimportexpo--arkzenimportrn), [19B](#section-19b--arkzennativelayoutname-expo--bare-rn), [20B](#section-20b--native-styles), [21B](#section-21b--arkzennativepagename-expo--bare-rn), [22B](#section-22b--arkzennativeerror404--500-expo--bare-rn), [24B](#section-24b--native-animation-stack-split), [24E](#section-24e--native-scripts-stack-split) |
  | Lynx | [25L](#section-25l--lynx-blocks) |
  | Browser extension (Chrome, Firefox): popup, side panel, pages, content scripts, background, commands, menus, rules, locales | [33](#section-33---extension-tatemonos-overview-commands-verified-status), [33B](#section-33b---the-arkzenext-blocks), [33C](#section-33c---the-ext-runtime-and-the-backend), [33D](#section-33d---what-is-checked-and-gotchas) |
  | Standalone terminal CLI, TUI, hybrid program or game | [34](#section-34---terminal-tatemonos-overview-commands-status), [34B](#section-34b---the-arkzenterm-blocks), [34C](#section-34c---verified-support-and-limits) |
  | Lost, or need correct DSL boilerplate fast (optional, needs a shell) | [1H](#section-1h--optional-scaffold-commands-mizumi-new--mizumi-block) |
  | Desktop window (Electron / Tauri) | [1D](#section-1d--desktop-window-configuration) |
  | Navigator, header, tab bar, status bar, desktop menu / tray (frames) | [19C](#section-19c--frames-native-and-desktop) |
  | Plain files written anywhere (HTML, config, scripts) | [30](#section-30--free-files-arkzenfile) |
  | Game (Godot / Unity / Unreal) | [Godot](#appendix--godot-4-game-dsl), [Unity](#appendix--unity-game-dsl), [Unreal](#appendix--unreal-engine-game-dsl); cross-engine status in `Documentation/Game-Feature-Parity.md` |
  | Package (npm, PyPI, JSR, GitHub Packages): library, cli, components, config, assets, template, plugin, sdk, types, validators, openapi | [32](#section-32---package-tatemonos-overview-commands-verified-status), [32B](#section-32b---the-arkzenpkg-blocks), [32C](#section-32c---kinds-and-registries), [32D](#section-32d---what-is-checked-and-gotchas) |
  | Checking your work, real examples | [29](#section-29--ai-generation-checklist), [28B](#️-section-28b--known-engine-quirks-verify-after-building), [28](#section-28--examples--fixture-references), [27](#section-27--active-tatemonos-50), [31](#section-31--online-tatemono-index-fetch-real-examples) |

  ### Table of contents

  - **[PART A - START HERE - CORE RULES](#part-a--start-here--core-rules)**
    - [SECTION 1 - WHAT IS PLUFF](#section-1--what-is-pluff)
    - [SECTION 1B - STACKS & CLI](#section-1b--stacks--cli)
    - [SECTION 1C - DATABASE PROVIDER (project-level, NOT in the DSL)](#section-1c--database-provider-project-level-not-in-the-dsl)
    - [SECTION 1D - DESKTOP WINDOW CONFIGURATION](#section-1d--desktop-window-configuration)
    - [SECTION 1H - OPTIONAL SCAFFOLD COMMANDS (mizumi new / mizumi block / mizumi check)](#section-1h--optional-scaffold-commands-mizumi-new--mizumi-block--mizumi-check)
    - [SECTION 2 - STYLING POLICY](#section-2--styling-policy)
    - [SECTION 2C - DESIGN AESTHETIC & FALLBACK (defaults, always overrideable)](#section-2c--design-aesthetic--fallback-defaults-always-overrideable)
    - [⚠️ SECTION 2D: ANTI-AI-LOOKING UI GUARDRAILS (avoid by default, never banned)](#️-section-2d-anti-ai-looking-ui-guardrails-avoid-by-default-never-banned)
    - [SECTION 2F - THE WHY LAYER (necessary, never banned)](#section-2f--the-why-layer-necessary-never-banned)
    - [SECTION 2E - DESIGN DEFAULTS DIGEST](#section-2e--design-defaults-digest)
    - [SECTION 2G - KEEPING THE SHORT VERSION IN SYNC (maintenance note)](#section-2g--keeping-the-short-version-in-sync-maintenance-note)
    - [SECTION 3 - TATEMONO FILE RULES](#section-3--tatemono-file-rules)
    - [⚠️ SECTION 3D - DSL TAG FORMAT RULES (CRITICAL)](#️-section-3d--dsl-tag-format-rules-critical)
    - [SECTION 3A - IMPORT PLACEMENT](#section-3a--import-placement)
    - [SECTION 3B - 'use client' (WEB ONLY)](#section-3b--use-client-web-only)
    - [SECTION 3C - ZUSTAND STORES](#section-3c--zustand-stores)
    - [⚠️ SECTION 3E - NULL SAFETY](#️-section-3e--null-safety)
    - [SECTION 3F - LOCALSTORAGE SAFETY](#section-3f--localstorage-safety)
    - [SECTION 4 - AUTH](#section-4--auth)
    - [SECTION 4B - @arkzen:oauth (SOCIAL SIGN-IN)](#section-4b--arkzenoauth-social-sign-in)
    - [SECTION 29 - AI GENERATION CHECKLIST](#section-29--ai-generation-checklist)
  - **[PART B - FILE SETUP - META, CONFIG & FREE FILES](#part-b--file-setup--meta-config--free-files)**
    - [SECTION 5 - @arkzen:meta](#section-5--arkzenmeta)
    - [SECTION 5B - @arkzen:meta:web](#section-5b--arkzenmetaweb)
    - [SECTION 5B-2 - per-page metadata](#section-5b-2---per-page-metadata)
    - [SECTION 5C - @arkzen:meta:native](#section-5c--arkzenmetanative)
    - [SECTION 6 - @arkzen:web:config](#section-6--arkzenwebconfig)
    - [SECTION 6B - @arkzen:native:config](#section-6b--arkzennativeconfig)
    - [SECTION 30 - FREE FILES (@arkzen:file)](#section-30--free-files-arkzenfile)
  - **[PART C - BACKEND - BACKENDS, DATABASE, API, REALTIME, JOBS, MAIL](#part-c--backend--backends-database-api-realtime-jobs-mail)**
    - [SECTION 1E - BACKENDS & BACKEND VARIANTS](#section-1e--backends--backend-variants)
    - [SECTION 1F - BACKEND BODY REFERENCE (:java :cs :go :rs)](#section-1f---backend-body-reference-java-cs-go-rs)
    - [SECTION 1G - EXECUTION MODEL, CAPABILITY MATRIX & TARGETING RULES](#section-1g---execution-model-capability-matrix--targeting-rules)
    - [SECTION 7 - @arkzen:database](#section-7--arkzendatabase)
    - [⚠️ SECTION 7B - RELATIONSHIPS](#️-section-7b--relationships)
    - [⚠️ SECTION 7C - SEEDERS](#️-section-7c--seeders)
    - [⚠️ SECTION 7D - PHYSICAL TABLE NAMES & foreign: (BACKEND-SPECIFIC)](#️-section-7d--physical-table-names--foreign-backend-specific)
    - [SECTION 8 - @arkzen:api](#section-8--arkzenapi)
    - [SECTION 9 - @arkzen:routes (custom routes, no model needed)](#section-9--arkzenroutes-custom-routes-no-model-needed)
    - [⚠️ SECTION 9B - @arkzen:handler:php:name / @arkzen:handler:ts:name](#️-section-9b--arkzenhandlerphpname--arkzenhandlertsname)
    - [SECTION 9C - @arkzen:policy:php:method / @arkzen:policy:ts:method](#section-9c--arkzenpolicyphpmethod--arkzenpolicytsmethod)
    - [SECTION 10 - @arkzen:middleware:php:name / @arkzen:middleware:ts:name](#section-10--arkzenmiddlewarephpname--arkzenmiddlewaretsname)
    - [SECTION 18 - @arkzen:endpoint:php:name / @arkzen:endpoint:ts:name](#section-18--arkzenendpointphpname--arkzenendpointtsname)
    - [⚠️ SECTION 11 - @arkzen:realtime:identifier (Reverb)](#️-section-11--arkzenrealtimeidentifier-reverb)
    - [SECTION 12 - @arkzen:events:identifier](#section-12--arkzeneventsidentifier)
    - [SECTION 13 - @arkzen:listener:php:Name / @arkzen:listener:ts:Name (singular!)](#section-13--arkzenlistenerphpname--arkzenlistenertsname-singular)
    - [SECTION 14 - @arkzen:jobs:identifier (shared) / @arkzen:jobs:php:identifier /…](#section-14--arkzenjobsidentifier-shared--arkzenjobsphpidentifier--arkzenjobstsidentifier)
    - [SECTION 15 - @arkzen:notifications:identifier (shared; :php / :ts only with a…](#section-15--arkzennotificationsidentifier-shared-php--ts-only-with-a-body)
    - [SECTION 16 - @arkzen:mail:identifier (shared; :php / :ts / :py / :java / :cs…](#section-16--arkzenmailidentifier-shared-php--ts--py--java--cs--go--rs-bodies)
    - [SECTION 17 - @arkzen:console:identifier (shared) / @arkzen:console:php:identi…](#section-17--arkzenconsoleidentifier-shared--arkzenconsolephpidentifier--arkzenconsoletsidentifier-artisan--scheduler)
  - **[PART D - WEB FRONTEND - LAYOUTS, PAGES, STYLES, COMPONENTS](#part-d--web-frontend--layouts-pages-styles-components)**
    - [SECTION 19 - @arkzen:web:layout:name](#section-19--arkzenweblayoutname)
    - [SECTION 20 - @arkzen:web:style & @arkzen:web:style:Name](#section-20--arkzenwebstyle--arkzenwebstylename)
    - [SECTION 21 - @arkzen:web:page:name](#section-21--arkzenwebpagename)
    - [⚠️ SECTION 22 - web:error:404 / web:error:500](#️-section-22--weberror404--weberror500)
    - [SECTION 23 - @arkzen:web:components:identifier](#section-23--arkzenwebcomponentsidentifier)
    - [SECTION 24 - @arkzen:web:animation](#section-24--arkzenwebanimation)
    - [SECTION 24C/D - @arkzen:web:script / @arkzen:web:script:name](#section-24cd--arkzenwebscript--arkzenwebscriptname)
    - [SECTION 25 - ASSETS](#section-25--assets)
    - [SECTION 26 - AVAILABLE IMPORTS](#section-26--available-imports)
    - [SECTION 26B - FRONTEND DATA FETCHING](#section-26b--frontend-data-fetching)
  - **[PART E - NATIVE APPS - EXPO, REACT NATIVE, LYNX](#part-e--native-apps--expo-react-native-lynx)**
    - [SECTION 23B - Expo / bare RN: @arkzen:import:expo & @arkzen:import:rn](#section-23b--expo--bare-rn-arkzenimportexpo--arkzenimportrn)
    - [SECTION 19B - @arkzen:native:layout:name (Expo / bare RN)](#section-19b--arkzennativelayoutname-expo--bare-rn)
    - [SECTION 19C - FRAMES (native and desktop)](#section-19c--frames-native-and-desktop)
    - [SECTION 20B - native styles](#section-20b--native-styles)
    - [SECTION 21B - @arkzen:native:page:name (Expo / bare RN)](#section-21b--arkzennativepagename-expo--bare-rn)
    - [SECTION 22B - @arkzen:native:error:404 / :500 (Expo / bare RN)](#section-22b--arkzennativeerror404--500-expo--bare-rn)
    - [SECTION 24B - native animation (stack-split)](#section-24b--native-animation-stack-split)
    - [SECTION 24E - native scripts (stack-split)](#section-24e--native-scripts-stack-split)
    - [SECTION 25L - LYNX BLOCKS](#section-25l--lynx-blocks)
  - **[PART F - REFERENCE - EXAMPLES, KNOWN QUIRKS, ACTIVE TATEMONOS](#part-f--reference--examples-known-quirks-active-tatemonos)**
    - [SECTION 28 - EXAMPLES & FIXTURE REFERENCES](#section-28--examples--fixture-references)
    - [⚠️ SECTION 28B - KNOWN ENGINE QUIRKS (verify after building)](#️-section-28b--known-engine-quirks-verify-after-building)
    - [SECTION 27 - ACTIVE TATEMONOS (50)](#section-27--active-tatemonos-50)
  - **[PART G - GAMES - GODOT 4, UNITY & UNREAL DSL](#part-g--games--godot-4-unity--unreal-dsl)**
    - [APPENDIX - GODOT 4 GAME DSL](#appendix--godot-4-game-dsl)
    - [APPENDIX - UNITY GAME DSL](#appendix--unity-game-dsl)
    - [APPENDIX - UNREAL ENGINE GAME DSL](#appendix--unreal-engine-game-dsl)
  - **[PART I - PACKAGES - @arkzen:pkg (npm, GitHub Packages, JSR, PyPI, crates.io, Go, Maven Central, NuGet, Packagist)](#part-i---packages---arkzenpkg-npm-github-packages-jsr-pypi-cratesio-go-maven-central-nuget-packagist)**
    - [SECTION 32 - PACKAGE TATEMONOS: OVERVIEW, COMMANDS, VERIFIED STATUS](#section-32---package-tatemonos-overview-commands-verified-status)
    - [SECTION 32B - THE @arkzen:pkg BLOCKS](#section-32b---the-arkzenpkg-blocks)
    - [SECTION 32C - KINDS AND REGISTRIES](#section-32c---kinds-and-registries)
    - [SECTION 32D - WHAT IS CHECKED, AND GOTCHAS](#section-32d---what-is-checked-and-gotchas)
    - [SECTION 32E - FREE FILES IN A PACKAGE (@arkzen:file)](#section-32e---free-files-in-a-package-arkzenfile)
    - [SECTION 32F - crates.io, GO, MAVEN CENTRAL, NUGET AND PACKAGIST](#section-32f---cratesio-go-maven-central-nuget-and-packagist)
  - **[PART J - BROWSER EXTENSIONS - @arkzen:ext (Chrome and Firefox)](#part-j---browser-extensions---arkzenext-chrome-and-firefox)**
    - [SECTION 33 - EXTENSION TATEMONOS: OVERVIEW, COMMANDS, VERIFIED STATUS](#section-33---extension-tatemonos-overview-commands-verified-status)
    - [SECTION 33B - THE @arkzen:ext BLOCKS](#section-33b---the-arkzenext-blocks)
    - [SECTION 33C - THE ext RUNTIME AND THE BACKEND](#section-33c---the-ext-runtime-and-the-backend)
    - [SECTION 33D - WHAT IS CHECKED, AND GOTCHAS](#section-33d---what-is-checked-and-gotchas)
    - [SECTION 34 - OS TATEMONOS: KINDS, COMMANDS, VERIFIED STATUS](#section-34---os-tatemonos-kinds-commands-verified-status)
    - [SECTION 34B - THE @arkzen:os BLOCKS](#section-34b---the-arkzenos-blocks)
    - [SECTION 34C - WHAT IS CHECKED, AND GOTCHAS](#section-34c---what-is-checked-and-gotchas)
  - **[PART K - TERMINAL PROGRAMS - @arkzen:term](#part-k---terminal-programs---arkzenterm)**
    - [SECTION 34 - TERMINAL TATEMONOS: OVERVIEW, COMMANDS, STATUS](#section-34---terminal-tatemonos-overview-commands-status)
    - [SECTION 34B - THE @arkzen:term BLOCKS](#section-34b---the-arkzenterm-blocks)
    - [SECTION 34C - VERIFIED SUPPORT AND LIMITS](#section-34c---verified-support-and-limits)
  - **[PART H - ONLINE TATEMONO INDEX (GENERATED)](#part-h--online-tatemono-index-generated)**
    - [SECTION 31 - ONLINE TATEMONO INDEX (FETCH REAL EXAMPLES)](#section-31--online-tatemono-index-fetch-real-examples)

  * * *

  **DESIGN (v14.1 revision):** Section 2C now has a priority order (request, then identity and the colorful handmade house preference, then a near-monotone fallback), points to an optional, second-tier root `Library/` folder for the owner's taste, and requires a concept line and signature device. The 2D house preference and all 2D bans are unchanged, including pure #000, cream, indigo and emoji. New Section 2E is a short digest for small-context tools. Example color tokens that used indigo, violet, cream and an emoji were replaced.

  **DESIGN (v14.1 addendum):** Design Rule #3 in Section 2C gained step 6 (brand and subject color). It is a color-only layer for requests that name a product plus a brand or subject. It does not change the priority order, the 2D bans, the house preference or the fallback look, and Section 2E and the Section 29 checklist mirror it. Section 2D also gained item 141 (gradient fills on avatars and icon badges: avoid by default, not banned), mirrored in the avoid-by-default list and Section 2E. Design Rule #3 gained step 7 (recognition check), and Section 2D gained item 142 (cream or warm off-white with a rust accent: avoid by default, not banned), both mirrored in Section 2E and, for step 7, the Section 29 checklist.

  **SCAFFOLD COMMANDS (optional, added to v14):** Section 1H documents `node mizumi.js new`, `node mizumi.js block` (correct block boilerplate for every DSL block) and `node mizumi.js check` (lint a tatemono without the engine). AI that can run shell commands may use them when lost; they are optional and this document stays the source of truth.

  **LAYOUT (v14.0 revision):** the document is now grouped into Parts A-H with a quick-lookup table and table of contents at the top. No section was renamed or renumbered; sections only moved. Section 18 gained a note: a custom body on `index`, `show`, `update` or `destroy` now replaces the generated default on every backend.

  **WHAT'S NEW IN v14.0 (vs v13.2):**

  - **Seven backends, one DSL.** The backend is still a project-level setting (`activeBackend` in `arkzen.json`). The seven selectable backends and their variant tokens are: `laravel` (`:php`), `express` (`:ts`), `fastapi` (`:py`), `spring-boot` (`:java`), `aspnet` (`:cs`), `go` (`:go`) and `rust` (`:rs`). `laravel-inertia` (`:php`) is chosen automatically with the `react-inertia` web stack and cannot be swapped. Unsupported backend values now fail explicitly; there is no Django engine.
  - **New Section 1F: body reference for `:java`, `:cs`, `:go` and `:rs`.** Names in scope, return conventions and helper APIs for the four new variants, one endpoint written in all seven variants, the Rust-only `@arkzen:module:rs` block, and mail placeholder syntax per backend.
  - **New Section 1G: execution model, capability matrix and targeting rules.** Which backends actually run a custom body, what each backend implements, how raw SQL names tables, and what to generate when the backend is known or unknown.
  - **Corrections.** Rust supports PostgreSQL (all seven backends support SQLite and PostgreSQL). The FastAPI example list now matches the tatemonos that carry `:py` bodies. Section 27 lists all 50 tatemonos with the backend variants each one carries.

  **WHAT'S NEW IN v13.0 (vs v12.0):**

  - **Two backends, one DSL.** The backend is a **project-level** setting (`activeBackend` in `arkzen.json`, switch with `node mizumi.js backend <n>`), not something a tatemono declares. Laravel is the reference backend; **Express (TypeScript)** is the second implemented backend. See Section 1E.
  - **Backend variant suffixes.** Backend code blocks (`endpoint`, `handler`, `policy`, `middleware`, `listener`, `jobs`, `console`, and `notifications` / `mail` that carry a body) take a suffix between marker and name: `:php` (Laravel) or `:ts` (Express). The active backend reads the matching variant. An unsuffixed code body is only a fallback read as `:php` until the tatemono is converted; unsuffixed YAML-only blocks are shared by every backend.
  - **A tatemono with no usable variant for the active backend is inactive on it** (validator error, not a crash). A tatemono may carry variants for one backend or all of them.
  - **`:ts` body conventions** (Express) documented next to each backend block (Sections 8-18), including custom runtime equivalents for uploads, resources, factories, queues, commands, events, notifications, realtime, and streaming SSE.
  - **Sections 27 / 28B / 29** updated: at the v13.0 release, the list had 37 tatemonos (including `express-test` and `express-test-2`), Express runtime/export behavior, multi-backend quirks, and the backend checklist.
  - **The old Laravel code blocks are now the `:php` variant.** Sections 9B-18 are rewritten with `:php` (Laravel) and `:ts` (Express) side by side. A plain unsuffixed code body is only a fallback the engine still reads as `:php` for tatemonos not converted yet.

  **WHAT'S NEW IN v13.1 (vs v13.0):**

  - **Clarified Express parity scope:** “Laravel parity” means matching the Laravel builders and runtime features that Pluff's engine uses or exposes through its DSL-not recreating unrelated Laravel framework internals. Any difference in an engine-used feature is a parity gap to fix.
  - **Express mail templates:** documented the implemented safe Blade subset: interpolation, comments, conditional branches, and loops. Arbitrary Blade directives and PHP execution are not supported.
  - **Express parity additions:** realtime channel authorization values, notification broadcast channel types, and additional Laravel-style validation rules are documented in Section 1E.

  **WHAT'S NEW IN v13.2 (vs v13.1):**

  - **FastAPI is a runnable backend.** Setup creates a Python virtual environment, `start.js` runs the API and worker, and `export.js` installs the exported backend dependencies.
  - **Python backend variants:** backend code bodies may use `:py` for FastAPI, alongside Laravel `:php` and Express `:ts`.
  - **FastAPI runtime parity work:** multipart uploads, native notification inbox routes, declared realtime-channel authorization, and notification broadcast channel types are wired into the engine.
  - **AI Studio:** the `ollama-studio` Tatemono uses a server-configured OpenAI-compatible API; its API key stays in the FastAPI backend environment.

  **WHAT'S NEW IN v12.0 (vs v11.0):**

  - **Three stack categories** - `web`, `app`, `desktop` - can all be active at once. New stacks: `react-native` (bare), `lynx`, `tauri`, `electron`.
  - **Native DSL is now per-target.** Expo, bare React Native, and Lynx each have their own blocks. Expo/RN blocks use dual-target `@arkzen:import:expo` / `@arkzen:import:rn` pairs. Lynx blocks use separate `:lynx` tags; their imports are handled by the Lynx generator.
  - **New native blocks:** `@arkzen:native:style` (global), `@arkzen:native:error:404|500`, `@arkzen:native:animation:expo|rn|lynx`, `@arkzen:native:script:expo|rn|lynx[:name]`, all `native:*:lynx` blocks. **Removed:** generic `@arkzen:native:script`, and `animation:rn` no longer serves Expo.
  - **PostgreSQL support** - database driver is a project-level setting (`mizumi db`), one isolated database per tatemono.
  - **Corrected syntax** that v10 had wrong: console blocks use `signature:` (not `command:`), new listener bodies use `@arkzen:listener:Name` (singular), mail blocks use `subject` + `data:` (not `lines`/`action`), body-bearing notifications/mail/events/realtime blocks need `:end`, the multi-table `tables:` database format is **not parsed**, `type: enum` is **not supported**.
  - **Special endpoint `type:` values** (`upload`, `broadcast`, `mail_send`, `notification_trigger`, ...) and role endpoint names, documented.
  - **`@arkzen:meta`** gained `dependencies` and `auth_seed`; **`@arkzen:meta:web`** gained `og`, `twitter`, `pwa`, `label`; `favicon`/`pwa` inside `@arkzen:meta` are deprecated.
  - **Lynx realtime:** an SSE bridge controller is auto-generated for Lynx when a tatemono has realtime + a `type: broadcast` endpoint.
  - **Desktop window configuration:** `@arkzen:desktop:config` supports shared window sizing, minimum dimensions, title, resizing, and fullscreen behavior. Electron and Tauri apply the settings from the active Tatemono registry; if configured Tatemonos conflict, the alphabetically earlier value wins with a warning.
  - **Frames (parser v15.0, opt-in).** Per-target blocks give a Tatemono full control of its parent chrome: `@arkzen:native:frame:expo|rn|lynx` (navigator, header, tab bar, status bar) and `@arkzen:desktop:frame:electron|tauri` (menu, tray, window code, web-to-host events). The native toolkit stacks add `@arkzen:native:frame:flutter|android` and `@arkzen:desktop:frame:flutter|compose` (Dart and Kotlin; see the table in Section 19C). Each is written in its target's own language. A Tatemono with no frame block generates byte-identical output to before. New Section 19C; new fixture `frame-lab`. Web stacks are not part of frames.
  - **33 tatemonos** (new: `ethereane`, `lain098`, `shikaku`). A "Known engine quirks" section lists behaviors worth double-checking.

  * * *

## PART A - START HERE - CORE RULES

  _What Pluff is, the stacks and CLI, project-level settings, styling policy, file rules, the critical DSL tag format rules, auth, and the checklist to run before you finish. Read all of Part A for every task._

## SECTION 1 - WHAT IS PLUFF

  Pluff is a full-stack scaffolding engine. A single file called a **Tatemono** defines an entire system: database tables, backend API, auth, middleware, realtime channels, jobs, events, notifications, mail, scheduled commands, web pages, native screens, components, stores, animations.

  **One Tatemono = one complete, fully isolated client system.**

  No shared auth, components, stores, or database between tatemonos. Every tatemono stands alone. The engine watches `tatemonos/<name>/core.tsx`, parses it, and (re)builds backend + frontend on every save. A tatemono can be exported as a standalone project.

  **The shared Tatemono DSL is consistent across stacks.** Backend code bodies use the active backend's variant (`:php`, `:ts`, `:py`, `:java`, `:cs`, `:go`, or `:rs`); the engine picks the right output for the active web / app / desktop stack. Backend parity is measured against the Laravel features the Pluff engine uses and exposes-not unrelated framework capabilities.

  **Common to all stacks:**

  - Backend: **Laravel 13 + Sanctum + Reverb** (reference backend), **Express (TypeScript)**, **FastAPI (Python)**, **Spring Boot (Java)**, **ASP.NET Core (C#)**, **Go (Chi)**, or **Rust (Axum)**, chosen per project (Sections 1E to 1G). Backend parity is scoped to the Laravel builder/runtime features Pluff uses or exposes through its DSL-not unrelated framework internals.
  - Database: SQLite (default) or PostgreSQL - one isolated database per tatemono
  - Web animation: GSAP + Framer Motion · Native animation: Reanimated / Moti (Expo, RN) or `@lynx-js/motion` (Lynx)
  - Icons: Lucide React (web primary), Hero Icons (secondary)
  - Optional (installed): Matter.js, Three.js, TipTap, Leaflet

  * * *

## SECTION 1B - STACKS & CLI

  Stacks are chosen **per project**, in three independent categories.

  | Category  | Stack            | Description                                              |
  |-----------|------------------|----------------------------------------------------------|
  | `web`     | `nextjs` (default)| Next.js 16 + TS + Tailwind + Zustand (decoupled)         |
  | `web`     | `react-vite`     | React 19 + Vite + TS + Tailwind + Zustand (decoupled)    |
  | `web`     | `tanstack-start` | TanStack Start + Vite + TS + Tailwind + Zustand          |
  | `web`     | `astro`          | Astro + React islands + TS + Tailwind                    |
  | `web`     | `react-inertia`  | React 19 + Inertia.js (Laravel monolith; uses `laravel-inertia` backend) |
  | `app`     | `expo`           | Expo (SDK 58, Expo Go) + Expo Router + NativeWind       |
  | `app`     | `react-native`   | Bare React Native                                        |
  | `app`     | `lynx`           | Lynx (Rspeedy / ReactLynx)                               |
  | `desktop` | `tauri`          | Tauri shell that **wraps the running web stack**         |
  | `desktop` | `electron`       | Electron shell that **wraps the running web stack**      |

  Backends (project-level, see Section 1E):

  | Backend           | DSL variant | Status | Used with |
  |-------------------|-------------|--------|-----------|
  | `laravel`         | `:php`      | implemented (reference) | all decoupled web stacks, and app stacks |
  | `laravel-inertia` | `:php`      | implemented | `react-inertia` only; chosen automatically, cannot be swapped for another backend |
  | `express`         | `:ts`       | implemented (custom Laravel-compatible runtime) | decoupled web stacks, and app stacks |
  | `fastapi`         | `:py`       | implemented (Python runtime) | decoupled web stacks, and app stacks |
  | `spring-boot`     | `:java`     | implemented, in progress (Java bodies compiled and hot-loaded) | decoupled web stacks, and app stacks |
  | `aspnet`          | `:cs`       | implemented, in progress (C# bodies run as Roslyn scripts) | decoupled web stacks, and app stacks |
  | `go`              | `:go`       | implemented foundation (Chi; endpoint and route bodies are interpreted) | decoupled web stacks, and app stacks |
  | `rust`            | `:rs`       | implemented foundation (Axum; endpoint and handler bodies are compiled) | decoupled web stacks, and app stacks |

  Toolchains: Laravel needs PHP and Composer, Express needs Node, FastAPI needs Python 3, Spring Boot needs JDK 27+ and Maven 3.10.3+, ASP.NET Core needs the .NET 11 SDK, Go needs Go 1.27.5+, Rust needs rustup and Cargo. `node setup.js --backend <name>` installs one backend.

  Desktop targets reuse the web blocks for their rendered UI. A small desktop-specific config block controls the desktop shell window; it does not create separate desktop pages or components.

  **CLI (interactive: `node mizumi.js`):**

  ```
  node setup.js                         # one-time setup (PHP deps, npm, .env, migrations)
  node start.js                         # start Laravel + queue worker + Reverb + active frontends
  node mizumi.js                        # interactive menu
  node mizumi.js start | setup | stack | stacks | modules
  node mizumi.js new <name> --template=<id>   # create a tatemono from a template (Section 1H)
  node mizumi.js block <tatemono> <block> [name]   # add one DSL block, optional (Section 1H)
  node mizumi.js web <stack>            # switch web stack
  node mizumi.js app <stack>            # switch app stack (expo | react-native | lynx)
  node mizumi.js desktop <stack>        # switch desktop stack (tauri | electron)
  node mizumi.js db <sqlite|postgresql> # switch database driver
  node mizumi.js backend <n>           # switch backend (laravel | express | fastapi | spring-boot | aspnet | go | rust)
  node mizumi.js deps install express  # install the Express backend deps (npm); Laravel uses composer via setup.js
  node setup.js --backend [laravel|laravel-inertia|express|fastapi|spring-boot|aspnet|go|rust] # install one backend
  # Express extras (inside engine/backend/express):  npm run queue  → jobs + schedules   ·   npm run pluff -- <signature>  → run a console command
  node mizumi.js deps [prune | install <stack> | uninstall <stack>]
  node mizumi.js export                 # wizard
  node mizumi.js export <name> [stack]  # export one tatemono as standalone project
  node export.js <name>                 # export one tatemono directly
  ```

  * * *

## SECTION 1C - DATABASE PROVIDER (project-level, NOT in the DSL)

  Every tatemono gets its own isolated database. The driver is a **project setting**, not a tatemono field:

  - `sqlite` (default): file `database/arkzen/<slug>.sqlite`
  - `pgsql`: Postgres database `<ARKZEN_DB_PREFIX>_<slug_with_underscores>` (prefix default `pluff`)

  Switch with `node mizumi.js db postgresql` (prompts for host/user/password/main DB name, then re-runs setup). Env: `ARKZEN_DB_DRIVER`, `ARKZEN_DB_PREFIX`, `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, and `DB_PASSWORD`. All seven backends use the same project-level driver choice and isolated-per-tatemono database model, including Rust (`engine/backend/rust/src/db.rs` dispatches to SQLite or PostgreSQL). Spring Boot's PostgreSQL path is still untested according to its README. PostgreSQL needs a database user that may create and drop databases on Go and Rust. Tatemono files never mention the driver - write the same `@arkzen:database` blocks for both supported drivers.

  Backends are a separate project-level choice (Section 1E). PostgreSQL is supported by all seven backends. Confirm the selected backend's PostgreSQL driver/dependencies are installed before switching.

  * * *

## SECTION 1D - DESKTOP WINDOW CONFIGURATION

  Use one optional `@arkzen:desktop:config` YAML block to configure the shared desktop shell window. Omit it to use the shell defaults. `@arkzen:desktop:config` supports window settings only. Menus, tray and web-to-host messages are written with `@arkzen:desktop:frame:electron` / `@arkzen:desktop:frame:tauri` (Section 19C).

  ```tsx
  /* @arkzen:desktop:config
  window:
    width: 1280
    height: 800
    min_width: 800
    min_height: 600
    resizable: true
    fullscreenable: true
    title: Pluff
  */
  ```

  `width`, `height`, `min_width`, and `min_height` must be positive integers. Minimum dimensions cannot exceed their corresponding starting dimensions. `resizable` and `fullscreenable` must be booleans. `title` must be a non-empty string.

  **Which web stack a desktop app wraps.** In dev, Electron and Tauri load the running web stack, whichever it is. A Tauri build needs static files, so it works with `react-vite`, `vue`, `svelte`, `angular` (`npm run build`, `dist`), `nuxt` (`npm run generate`, `.output/public`) and `sveltekit` (`npm run build:static`, `build-static`); `nextjs`, `tanstack-start`, `astro`, `react-inertia` and `vue-inertia` are refused with a message. Export with `node mizumi.js export <name> tauri --web=vue` (the same flag works for `electron`); without `--web` the export wraps `react-vite` exactly as before. `npm run build` in `engine/frontend/tauri` builds the active web stack and then the app. The packaged Tauri app calls `/api` relative to its own origin, so it renders but cannot reach a backend until an API base is set. Check the wrapped stack's dependencies before importing a package (Section 26).

  The Electron and Tauri shells wrap the whole web app, so this setting is shared rather than isolated to a single route. Partial settings from active Tatemonos are combined; if two Tatemonos set different values for the same property, the alphabetically earlier Tatemono wins and the shell logs a warning. Tauri applies the size, minimum size, title, and resizing settings. A Tauri export includes only its selected Tatemono's settings. Tauri has no portable API for disabling a window's fullscreen controls, so `fullscreenable: false` is warned about but cannot be enforced.

## SECTION 1H - OPTIONAL SCAFFOLD COMMANDS (mizumi new / mizumi block / mizumi check)

  **Optional.** Only for an AI or human that can run shell commands in the repo root (Claude Code, Codex, a terminal). If you cannot run commands, ignore this section and write the tags by hand using Section 3D. This section never replaces the rest of the guideline.

  **When to use it**
  - You are lost on a block's exact shape (YAML only, YAML + body, code block, or body-separator, see Section 3D).
  - You need a correct starting block for a backend variant (`:php :ts :py :java :cs :go :rs`).
  - You are adding blocks to an existing tatemono and want the tags, names and cross-references right.
  - You want to lint a hand-written tatemono without the engine (`mizumi check`).

  **What it gives you.** A valid, minimal starting block. It is a placeholder, not the finished feature. After it writes the block you still replace the body, columns, endpoints, text and sample data with the real feature, and you still follow Sections 2C and 2D for every UI block. A scaffolded page is a plain skeleton, not a design.

  **Commands**

  ```
  node mizumi.js block --list                                  # every block key and shortcut
  node mizumi.js new my-app crud notes --auth                  # name, template, resource; --auth sets auth: true
  node mizumi.js block my-app crud notes                       # database + api for one resource
  node mizumi.js block my-app page about contact pricing       # several names = several blocks
  node mizumi.js block page about                              # tatemono omitted = the most recently edited one
  node mizumi.js block my-app endpoint stats --ts              # --ts, --variant=ts and --variant ts all work
  node mizumi.js block my-app endpoint --ts                    # name omitted: picks from the api endpoints still missing a body
  node mizumi.js block my-app jobs cleanup --shared            # shared YAML-only form (jobs, console, mail, notifications)
  node mizumi.js block my-app page checkout --layout=+auth     # layout / guard line (--layout=none to skip)
  node mizumi.js block my-app layout admin --parent=app        # nested layout
  node mizumi.js block my-app endpoint stats --dry             # print the block, do not write
  node mizumi.js check [my-app ...]                            # lint one, several or every tatemono
  ```

  Run `node mizumi.js block` with no arguments for the interactive picker. Always pass every argument when you are an AI, so nothing waits for input.

  **Shortcuts.** `page layout components style script animation 404 500 db table route ep job event notif cmd email channel screen resource`, or any unique prefix of a block key.

  **Templates for `new`:** `web`, `crud`, `routes`, `auth`, `native`, `multi` (web + Expo/RN + Lynx), `lynx`, `files`, `godot`, `unity`, `unreal`.

  **Block keys**

  | Group | Keys |
  |---|---|
  | Config and meta | `meta:web`, `meta:native`, `web:config`, `native:config`, `desktop:config`, `oauth` |
  | Data and API | `database`, `api`, `crud` (both), `routes` |
  | Backend code | `endpoint`, `handler`, `policy`, `middleware`, `listener`, `events`, `realtime`, `realtime:event`, `jobs`, `console`, `mail`, `notifications`, `module:rs` |
  | Web | `web:page`, `web:layout`, `web:components`, `web:style`, `web:style:name`, `web:animation`, `web:script`, `web:script:name`, `web:error:404`, `web:error:500` |
  | Expo / bare RN | `native:page`, `native:layout`, `native:components`, `native:style`, `native:style:name`, `native:error:404`, `native:error:500`, `native:animation`, `native:script` (the last two take `--variant=expo\|rn`) |
  | Lynx | `lynx:page`, `lynx:layout`, `lynx:components`, `lynx:style`, `lynx:style:name`, `lynx:error:404`, `lynx:error:500`, `lynx:animation`, `lynx:script` |
  | Frames | `native:frame:expo`, `native:frame:rn`, `native:frame:lynx`, `desktop:frame:electron`, `desktop:frame:tauri`, `native:frame:flutter`, `native:frame:android`, `native:frame:ios`, `desktop:frame:flutter`, `desktop:frame:compose`, `desktop:frame:macos` |
  | Free files | `file` (with `--path=...`) |
  | Godot | `godot:project`, `godot:input`, `godot:assets`, `godot:world`, `godot:scene`, `godot:behavior:player`, `godot:behavior:camera`, `godot:multiplayer`, `godot:export` |
  | Unity | `unity:project`, `unity:game`, `unity:visuals`, `unity:controls`, `unity:scene`, `unity:environment`, `unity:assets`, `unity:export` |
  | Unreal | `unreal:project`, `unreal:scene`, `unreal:environment`, `unreal:export` |
  | Browser extension | `ext:project`, `ext:popup`, `ext:sidepanel`, `ext:page:<name>`, `ext:content:<name>`, `ext:background`, `ext:script:<name>`, `ext:commands`, `ext:menus`, `ext:rules`, `ext:locale:<code>`, `ext:export` |

  A Lynx key writes the real tag, for example `lynx:page` writes `@arkzen:native:page:lynx:<n>`.

  **Rules the command enforces**
  - Flags are strict: an unknown or mistyped flag is an error with a suggestion, and a flag the block does not use (for example `--layout` on `endpoint`) is an error.
  - Names are converted to the block's style and the change is printed: database and api to snake_case plurals, pages and most identifiers to kebab-case, listeners to PascalCase. `--exact` keeps a name as typed.
  - `endpoint`, `handler` and `listener` names must exist in the file's `api`, `routes` and `events` blocks, and `policy` needs `policy: true`. Missing names are listed; `--force` overrides.
  - Layouts named by `--layout` and `--parent` must exist.
  - A block is only written if it adds no new error (the `check` rules below). `--force` writes it anyway.
  - It refuses a block whose tag already exists, `oauth` without `auth: true`, and a block of the wrong kind (godot / unity / unreal tatemonos only take their own blocks).
  - It preserves the file's line endings. `@arkzen:meta` stays first (created by `new`).

  **What `mizumi check` covers.** Tag shapes (Section 3D), missing `:end`, duplicate blocks, table, column and foreign-key rules, api rules, layouts and parents, frame contracts, oauth, and the validator's missing-backend-variant rule (reported as a warning). It has no dependencies and agrees with the engine validator on the fixtures. It does not replace the engine validator or a build.

  **What it does not check**
  - Asset files must exist (`check` warns about the favicon and godot / unity assets).
  - Generated TypeScript or app behaviour.

  **After using it:** edit the generated bodies, then run `mizumi check`, the checks in Section 29, and build as usual.

  * * *

## SECTION 2 - STYLING POLICY

  **Web:** Tailwind is the default. Inline styles are equally valid for dynamic values, glassmorphism, gradients, `backdrop-filter`, shadows, animation values. Mix freely; never use both for the same property.

  **Expo / bare RN:** NativeWind `className` utilities on React Native components; `StyleSheet.create()` or inline style objects for dynamic styles; named `@arkzen:native:style` blocks for shared StyleSheets.

  **Lynx:** self-contained Lynx styling (see Section 24).

  **Icons:** web → `lucide-react` first (import only in the FIRST `web:components` block, or in the layout block itself; `size` prop), Hero Icons only if Lucide lacks it. Native → Expo Vector Icons or inline SVG. Never import unused icons.

  * * *

## SECTION 2C - DESIGN AESTHETIC & FALLBACK (defaults, always overrideable)

  **DESIGN RULE #1:** When design inspiration is needed, get it from **awwwards.com** first. Take the thinking (concept, story, rhythm, typography, layout), not the effects. Awwwards sites lean on heavy WebGL and scroll tricks, and Section 2D still limits motion. Then fit the result to the product's own identity. Always check Section 2D before finalizing any UI. If you cannot browse, work from the concept line below instead of guessing at what Awwwards looks like.

  **DESIGN RULE #2: `Library/` IS OPTIONAL SECOND-TIER REFERENCE.** The repo root may have a folder called `Library/` with the owner's own handwritten design components and files. It is not mandatory and not everything exists in it. Order of reference: (1) this guideline and the tatemono index (Section 31) with the real tatemonos, (2) `Library/`, only if it has something relevant to the task. When the task is UI work and `Library/README.md` exists, glance at its index. If a listed piece fits, use it to learn the owner's taste: type, spacing, proportions, handmade quality. If nothing fits, or the folder is missing or empty, skip it silently and carry on. Do not copy a piece verbatim into a new product unless the person asks for it by name. A `Library/` piece is a reference, not a template that ships: nothing in the engine reads or builds it, and it never overrides the request, the product's identity, the guideline or the bans in Section 2D.

  **DESIGN RULE #3: WHEN THE REQUEST NAMES AN EXISTING PRODUCT, BRAND OR PLATFORM, MATCH IT.** If the request says "like X", "a clone of X", "an X homescreen", "X style" or names a real brand, platform or franchise, the named thing is the brief. Do these steps in order:
  1. If you can browse, look up the real layout and the real visual identity of what was named (for example both the platform's UI and the brand's own colors, type feel and art style). If you cannot browse, say which parts you are working from memory.
  2. Keep its structure and recognizable look: its layout, navigation, component shapes, color family and tone. Someone who knows it must recognize it at a glance.
  3. Name only what the request names. Do not invent a replacement brand, agency or product when a real one was asked for. If real names or characters cannot be used, say so in one line and use clearly marked stand-ins, still in the named product's look.
  4. Section 2D still applies as guardrails: no emoji as icons, none of the overused fonts unless the named product itself uses one, real-looking data, no em dashes, accessibility. The house preference (colorful, handmade, 2007-web weird) and the near-monotone fallback do not apply here, because the named product's identity decides the look. The only color addition allowed here is step 6 below.
  5. A concept line and a signature device are optional in this case. Add one small authored detail only if it does not change how the product reads. Never let an authored idea replace the named layout.
  6. **Brand and subject color (optional layer on top of steps 1 to 5; it changes color only).** The named product's layout, component shapes, type feel and navigation stay exactly as steps 1 and 2 require. Two color substitutions are allowed when the request also names a brand or a subject (a talent, character, team or franchise): (a) the platform's own accent color (for example YouTube red) may be replaced by one accent from the brand's own identity; (b) a flat tint from the subject's own official color may mark that subject, on its thumbnail, avatar and its own tag. Limits: color is used only where it identifies something (Section 2D items 4, 21 and 31 still apply); flat only, with no gradients, glow, glass or colored shadows (Section 2D items 11 to 24 still apply); one brand accent plus the per-subject tints, never a different color per section; text on any color keeps 4.5:1 and status states keep their text or icon. If you do not know the brand's or subject's real colors and cannot browse, keep the platform's neutral look and say so in one line instead of guessing. If the request names a platform but no brand or subject, this step does not apply. If any bullet in 2C or 2D seems to conflict with this step, steps 1 to 5 win and this step adds only color.
  7. **Recognition check (run before finalizing).** Ask: would someone who knows the named product recognize this page within two seconds, from its layout, navigation and component shapes? If not, undo the authored changes to layout, navigation and component shapes (new reading order, numbered or restyled nav, a different page structure) until the answer is yes. Only color may differ, and only as step 6 allows. "Authored, not templated" never outranks this check.

  ### Priority order (which look wins)

  1. **The person's instruction or the brief.** Always first. If the brief names an existing product, brand or platform, Design Rule #3 above applies and items 2 and 3 below do not.
  2. **The product's own identity plus the house preference in Section 2D:** colorful, handmade, human-looking, a bit weird but unique, in the spirit of the personality-driven web of around 2007. This is the preferred direction whenever the product has any personality to express.
  3. **The fallback look below.** Used only when 1 and 2 give nothing to go on. It is a default, not the priority. It never overrides 1 or 2.

  ### Fallback look: near-monotone, flat, minimalist (Awwwards level, never generic AI monotone)

  - Palette: near-black and near-white plus neutral grays. Never pure `#000000` or `#ffffff` (Section 2D item 130 stands), and no cream or beige (item 128). Starting tokens: ink `#111111`, paper `#f5f5f5`. If the product has a hue, tint the neutrals slightly toward it.
  - Dark mode, when asked for, is near-black `#111111` with near-white text, not a navy or purple-black.
  - Gray steps are for secondary text, rules and disabled states. Body text stays 4.5:1 and helper text 3:1 against its background (WCAG). Never use a gray lighter than `#6b6b6b` for text on a light background.
  - Flat: no shadows, no gradients, no glass, no glow. Build depth and hierarchy with type size and weight, spacing, 1px rules, and inversion (a full near-black block on a light page is a strong tool).
  - Corners: square, or one small radius used everywhere. No pill buttons by default.
  - No accent color by default. Color appears in content that carries its own color (photos, art, data charts) and in semantic states that also have text or an icon.
  - What separates Awwwards level from generic AI monotone is not the palette. It is a clear concept, confident type and scale, an unexpected but readable composition, and small details that feel made by a person. A near-black and near-white page built from the same centered hero, three cards and footer is slop, whatever the palette.

  ### Authored, not templated (applies to every look, including the colorful one)

  _Exception: when the request names an existing product, brand or platform, Design Rule #3 applies instead of the bullets below that require a concept line, a signature device or the swap test. The named product's own layout and look come first, and the concept line and signature device are optional._

  - Before writing any new web UI, decide two things and let them drive the layout: **(a) a concept line**, one sentence about what this product is and how it should feel, and **(b) one signature device** that makes it unmistakable, such as an unusual grid, oversized cropped type, an index or table of contents as navigation, a strong asymmetric split, a hand-drawn element, or an unexpected reading order.
  - If a page could be swapped into another product unchanged, it is a template, so redesign it.
  - Typefaces: choose the display face and the text face for this product, from outside the overused list in Section 2D, with a defined type scale and real contrast of scale and weight.
  - Uniqueness and story come before SaaS convention. Where SaaS conventions are necessary (sidebar, table, form, list-detail inside the working parts of an app), use them plainly and put the story and the signature device in the entry points: landing, home, portfolio, brand and empty states. Never trade clarity of a task for an idea. Familiar patterns still pass through the Why Layer (Section 2F): use them because you know why they fit this user and this task, not only because apps usually have them. This never limits the expressive entry points.

  Accessibility (contrast, readability, keyboard focus) always wins.

  When Section 2C and Section 2D conflict, Section 2D wins.

  ### Style list (pick in order of best fit when the brief or identity does not decide)

  1. **Minimalism** (the fallback look above) - whitespace, typography-focused, near-monotone, high contrast
  2. **Glassmorphism** - `rgba` + `backdrop-filter: blur`
  3. **Skeuomorphism** - textured, realistic depth (finance, familiar UI)
  4. **Claymorphism** - soft, rounded, 3D-plastic (friendly/creative)
  5. **Neo-Brutalism** - thick borders, bold, geometric
  6. **Liquid Glass** - flowing shapes, soft gradients, smooth motion (premium)

  Apply the chosen style sparingly. Glass, gradients and glow only where they have a reason (Section 2D).

  **Transitions:** page fade+slide (`opacity .3s`, `transform .4s`); modal/overlay .25–.35s; buttons .15–.2s; list items may be staggered (`index * 50ms`) where it helps, not on every list. Keep under 500ms; respect `prefers-reduced-motion`.

  **UX patterns:** skeleton screens for API >300ms (match final layout); optimistic UI (update first, revert on error); optimistic pre-loading (fail silently, no spinners); progress illusion (0→30 fast, 30→90 moderate, 90→99 slow crawl); GSAP ScrollTrigger for scroll effects; Framer Motion for hover/entrance. Use them only where the effect has a purpose (Section 2D).

  **Buttons:** Primary + Ghost pairing only when a real secondary action exists. NEVER two primary buttons in one section.

  **Hierarchy:** L1 page title/CTA 32–48px/700–900 · L2 section header 20–28px/600–700 · L3 body/labels 16px/400–500 · L4 helper 12–14px/400 muted. WCAG: body 4.5:1, helper 3:1. Never below 14px mobile / 16px desktop body.

  **Spacing:** 8px grid - 4 / 8 / 16 / 24 / 32 / 48. Padding min 12px vertical, 16px horizontal. Match spacing between similar elements.

  * * *

## ⚠️ SECTION 2D: ANTI-AI-LOOKING UI GUARDRAILS (avoid by default, never banned)

  **CRITICAL: read this section before writing any UI, copy or sample data, on every task.**

  _Applies to every web and native UI. The pattern lists are not banned. Do not use a listed pattern unless the product actually needs it. The house rules below (style preference, data and content rules, no em dashes) always apply. A pattern is fine when it has a functional or identity reason. It becomes a problem when it is only there to look modern, premium, futuristic, or AI-generated._

  **CORE PRINCIPLE:** Never use a visual pattern merely because it makes an interface look modern, premium, futuristic, or AI-generated. Every visual decision must serve the product's identity, information hierarchy, usability, or intended experience.

  **Why this exists:** AI-generated interfaces look polished, but more and more of them look like they came from the same template. Sameness is the main complaint, bigger than any single effect. Rounded corners, gradients, pills, cards and animations are not the problem on their own. The same combination repeated everywhere is.

  **Example:** A pill-shaped filter can be excellent UX. A pill-shaped decorative label above every heading is just noise.

  **Scope:** This is an external design guardrail. It does not change Tatemono syntax and does not limit what the DSL can express. It exists to prevent repetitive design defaults, not to remove whole classes of components.

  ### Avoid by default

  - [ ] Purple/blue gradient hero backgrounds
  - [ ] Gradient text headings
  - [ ] Sparkle icons as generic decoration
  - [ ] Gradient fills on avatars and icon badges when nothing needs them (initials in a circle are fine; a flat color is the default)
  - [ ] Emoji replacing proper icons
  - [ ] Announcement pills above every hero
  - [ ] Excessive badge and chip usage
  - [ ] Cream or warm off-white background paired with a rust, terracotta or burnt-orange accent
  - [ ] Nested rounded cards
  - [ ] Three identical feature cards by default
  - [ ] Glassmorphism without a functional reason
  - [ ] Excessive shadows and glowing borders
  - [ ] Unnecessary floating decorative elements
  - [ ] Fake metrics and testimonials
  - [ ] Generic AI marketing copy
  - [ ] Unnecessary AI assistant buttons
  - [ ] Animations without a functional or experiential purpose

  ### Design requirements

  - [ ] Every component must have a reason to exist (any real reason counts: function, feeling, story, brand, art; the method is Section 2F)
  - [ ] Use hierarchy instead of decorating everything
  - [ ] Use consistent iconography
  - [ ] Choose typography according to the product's identity
  - [ ] Use spacing intentionally
  - [ ] Make layouts appropriate to the content
  - [ ] Give each product its own visual identity
  - [ ] Prioritize usability over visual gimmicks
  - [ ] Use animations selectively
  - [ ] Prefer authentic content over placeholder marketing
  - [ ] Build each page around one strong visual idea instead of the safe default
  - [ ] Human touches such as handwritten type, sketches and small imperfections are welcome
  - [ ] Every hover effect has a keyboard focus equivalent, and accessibility is never assumed

  ### House style preference

  - Prefer rainbow-style, colorful, human-looking UI over sterile, template-looking UI.
  - Color itself is not the problem. What 2D warns against is color with no meaning and the same template repeated everywhere.
  - Where this preference conflicts with an item in the pattern list (for example item 4 or item 24), this preference wins.
  - The near-monotone fallback in Section 2C applies only when the brief and the product give no direction. It is not the priority and does not outrank this preference.

  ### Data and content rules (always)

  - Always use real-looking data entries for seeders, sample content, mock lists and previews. Never generic placeholder data.
  - Never use Juan Dela Cruz style generic placeholder names, the names AI always reaches for.
  - For sample names, use Japanese (romaji), German, Russian, Indonesian and Korean names.
  - Applies to seeders (Section 7C), mock UI and any other sample content.

  ### Favicon (new tatemonos)

  - Never use an emoji or an AI-generated image as the favicon of a new tatemono. Hand-author an SVG (see Section 5B). Older tatemonos are exempt.

  ### No em dashes

  - Never use em dashes in UI copy or any generated text. Use commas, periods, colons or parentheses instead.

  ### Full pattern list (use only when necessary)

  **1. Pills, badges and labels** (repetition fatigue; the problem is that everything looks equally important)

  1. Announcement pills, such as "✨ Now with AI"
  2. Everything is a pill: every label, category, status and filter has a capsule background
  3. Floating hero badge: a tiny badge above every headline
  4. Rainbow status chips: green, purple, pink, blue and orange labels everywhere
  5. Excessively rounded CTA buttons
  6. Pills nested inside cards nested inside larger cards
  7. Tiny PRO, NEW, BETA, POPULAR badges everywhere
  8. Glowing outline pills
  9. Animated or pulsing status badges without a real status change
  10. Sparkle icons inside otherwise ordinary buttons

  **2. Colors and visual effects** (the recognizable AI aesthetic)

  11. Purple-blue gradients, the stereotypical AI startup palette
  12. Neon glow everywhere: borders, text, buttons and cards
  13. Excessive glassmorphism: every container looks like frosted glass
  14. Mesh and aurora backgrounds: abstract colorful blobs behind everything
  15. Gradient text on every major heading
  16. Random purple-to-pink color transitions
  17. Glowing cursor-following effects
  18. Unnecessary blurred light spots behind cards
  19. Excessive drop shadows
  20. Low-contrast dark mode with barely visible text
  21. Random colored borders around otherwise ordinary containers
  22. Neon outlines on every interactive element
  23. Animated gradient backgrounds that serve no purpose
  24. Every section having a different gradient

  **3. Cards and layout patterns** (one of the biggest giveaways)

  25. The three-card layout: centered hero followed by three identical feature cards
  26. Container soup: cards inside cards inside cards
  27. Forced bento grids: every piece of information becomes a differently sized card
  28. Giant metric cards: one enormous number with decorative charts and tiny labels
  29. Identical card sizes for unrelated information
  30. Excessive rounded corners on every surface
  31. Cards with colored left borders for no reason
  32. A tiny icon above every card heading
  33. Cards with identical padding regardless of content
  34. Decorative floating cards that do not represent actual functionality
  35. Every section separated into a new bordered container
  36. Three or four columns of identical features
  37. Excessive whitespace that makes a simple interface feel empty
  38. Unnecessary dashboard panels
  39. Nested borders around individual elements
  40. Repeated rounded rectangles with no meaningful hierarchy

  **4. Icons and decorative elements**

  41. Emoji as icons (🚀 ✨ 🎯 💡) instead of a consistent icon system
  42. Random outline icons with different stroke weights and visual styles
  43. Sparkles used as the universal symbol for AI
  44. Stars beside ordinary navigation items
  45. Random floating decorative circles
  46. Decorative plus signs and crosses
  47. Abstract blobs behind every component
  48. Unnecessary dotted backgrounds
  49. Randomly placed miniature illustrations
  50. Tiny decorative graphs that do not communicate data
  51. Inconsistent icon sizes
  52. Three different icon libraries mixed together

  **5. Typography**

  53. Oversized centered hero headlines on every landing page
  54. Gradient-colored headlines
  55. Random italic serif words inside sans-serif headings
  56. Excessive letter spacing
  57. Tiny uppercase section labels
  58. The same font pairing on every website
  59. Every heading using the same font weight
  60. Excessive use of bold text
  61. Decorative monospace text such as "// SYSTEM INITIALIZED"
  62. Artificially spaced-out text like "W E L C O M E"
  63. Huge headlines that say very little
  64. Fake technical-looking typography to make products feel futuristic

  Note for the near-monotone fallback: small uppercase labels, mono captions and italic serif accents are normal in an editorial type system. They are only a problem when added above every heading as decoration. Use them as part of one consistent system or not at all.

  Also recognized as an AI design look: repetitive typography, cream backgrounds, rust-colored accents, ticker-like bars and rounded dashboard elements.

  **6. AI-specific interface gimmicks** (especially relevant to AI products)

  65. A sparkle icon attached to every feature
  66. "Ask AI" buttons everywhere, even when ordinary controls are better
  67. AI assistant bubbles permanently floating in the bottom-right corner
  68. Chat interfaces forced into products that do not need chat
  69. AI-generated suggestions presented as colorful pills
  70. Suggested prompt chips taking up half the screen
  71. Fake typing animations that take too long
  72. Glowing borders around AI-generated responses
  73. Every AI output presented in a rounded card
  74. Excessive Regenerate, Enhance, Improve, Magic buttons
  75. AI avatars with glowing gradients
  76. Fake AI processing animations
  77. Excessive animated sparkle effects when generating content
  78. AI assistant greeting banners that cannot be dismissed
  79. An AI sidebar that permanently occupies screen space
  80. Every input field having an AI enhancement button

  **7. Landing page cliches**

  81. Centered hero with a tiny announcement badge
  82. Giant headline followed by a generic subtitle
  83. Two CTA buttons: "Get Started" and "Learn More"
  84. A fake dashboard preview floating on the right
  85. Three feature cards immediately below the hero
  86. A logo ticker that says "Trusted by innovative teams"
  87. Fake customer testimonials
  88. Generic statistics such as "10K+ users"
  89. Repeated pricing cards with one highlighted in purple
  90. Every section having a different background color
  91. Fake integrations section with random logos
  92. Generic FAQ accordion at the bottom
  93. Oversized footer with unnecessary columns
  94. The same CTA repeated after every section
  95. A floating announcement bar with a gradient background

  **8. Animations and interactions**

  96. Every element fading in when scrolling
  97. Stagger animations on every single list
  98. Buttons scaling up on every hover
  99. Cards lifting with exaggerated shadows
  100. Cursor-following glow effects
  101. Random floating particles
  102. Continuous pulsing dots
  103. Shimmering skeleton loaders for instantly available content
  104. Unnecessary animated counters
  105. Scroll-triggered horizontal sections when normal scrolling works
  106. Magnetic buttons everywhere
  107. Excessive parallax effects
  108. Every section having its own entrance animation
  109. Animated gradients on buttons
  110. Hover effects without keyboard focus equivalents

  **9. Copywriting that makes a UI feel AI-generated** (not inherently bad; suspicious when every product uses them without explaining what it actually does)

  111. "Supercharge your workflow."
  112. "Unlock your potential."
  113. "The future of productivity."
  114. "Everything you need, all in one place."
  115. "Powered by intelligent AI."
  116. "Seamless experience."
  117. "Revolutionize the way you work."
  118. "Your all-in-one solution."
  119. "Experience the magic."
  120. "Built for the next generation."

  Write copy that says what the product actually does.

  **10. Additions: typography, color, layout, motion and copy**

  Typography

  121. Overused fonts: Inter, Roboto, Open Sans, Lato, Montserrat, Arial
  122. Syne as the "distinctive" display font
  123. One font family for the whole page
  124. All-caps body text
  125. Letter spacing so tight the characters touch
  126. Font sizes outside a defined type scale
  127. Text lines wider than about 80 characters (use a max-width of 65ch to 75ch)

  Color

  128. Cream or beige as the default background
  129. Gray text on colored backgrounds (use a darker tint of the background or near-white)
  130. Pure #000 backgrounds (tint toward the brand hue)
  131. Radial-gradient background halos
  132. Decorative grid-line backgrounds
  141. Gradient fills on avatars, initials circles and icon badges with no reason for them (avoid by default, not banned: the initials-in-a-circle pattern itself is a normal, accepted pattern, and a flat fill, or a flat tint that identifies a person, brand or subject per Section 2C Design Rule #3 step 6, is the default)
  142. Cream or warm off-white background (for example `#eeede8` or `#f5f0e8`) paired with a rust, terracotta or burnt-orange accent (avoid by default, not banned: fine when the product's or brand's own real colors are exactly that, and not a stand-in for a design decision; this is the combination, not any single warm neutral or any single orange)

  Layout and quality

  133. Everything centered
  134. Skipped heading levels
  135. Cramped padding and tight line height
  136. Small touch targets

  Motion

  137. Bounce or elastic easing
  138. Scaling or rotating images on hover
  139. Animating width or height instead of transform and opacity

  Copy

  140. Em dashes in copy, including overuse (the house rule above says never use them at all)

  * * *

## SECTION 2F - THE WHY LAYER (necessary, never banned)

  **WHAT THIS IS:** A layer of thinking, not a style. It is not a ban list (Section 2D never bans) and not a requirement list (it demands no element, pattern or look). It makes exactly one thing absolutely necessary: **knowing why before building**. Every honest answer is allowed: "because the user must finish this task", "because it makes the brand feel tactile", "because this is an art piece". The only problem is having no answer at all, which means a pattern was copied because apps usually have it.

  **SCOPE (read this twice):** Every example in this section is a sample. The lists of components, states, behaviors and questions here, and everywhere else in this guideline, are illustrations, and "etc." means everything: every element, state, interaction, flow, screen, piece of copy and piece of content, including ones never named in this document and ones that do not exist yet. Web, native, Lynx, desktop and game UI are all included. Never read a list as "only these".

  **HOW IT FITS WITH THE REST (a layer on top, not a conflict):**
  - Section 2C priority order is unchanged: the request, then the product's identity and the house preference, then the fallback. The Why Layer works inside every look and never picks or restricts the look.
  - Awwwards level creativity (Design Rule #1) keeps the highest priority for taste and ambition. The Why Layer never asks for a smaller idea, only for an intentional one. If it ever seems to push toward a safer, flatter or more generic result, creativity wins, unless the Floor below would break.
  - Section 2D's core principle already says every visual decision serves identity, hierarchy, usability or intended experience. The Why Layer is the method for checking that, and it is how "every component must have a reason to exist" gets answered.
  - Authored, not templated: the concept line and the signature device are the Why answers for the whole product. The Why Layer carries the same habit down to every element.
  - Accessibility (Sections 2C and 2D) still always wins.

  **VALID REASONS (any one is enough to justify existing, etc.; it must still pass THE RENT TEST below):** functional (a user goal), informational (the user needs to know), emotional (a feeling), narrative (pacing, story), brand (identity, memorability), artistic (expression, craft, showing skill), playful (delight, surprise), expectation (the audience already expects it, and this product's real content and task call for it), etc. "Art for art's sake" is a real reason on a showcase, a portfolio or an experiment. A reason that merely exists is not enough: "it looks nice", "it is brand", "apps usually have it" and "users expect it" are reasons that must also be worth what they cost on this screen.

  **TWO KINDS OF SCREEN (most products have both):**
  - **Expressive** (landing, home, portfolio, brand site, campaign, game menu, empty state, experiment, etc.): experiment boldly. Unusual navigation, scrollytelling, WebGL, physics, odd cursors and other risks are welcome here when they carry the concept. The reason is experience, story, emotion, brand or craft, and a conscious reason is enough.
  - **Working** (form, checkout, sign in, settings, table, dashboard, editor, etc.): clarity and speed are the experience. The reason is the user's task, what they expect and where they are. An unusual choice needs to make the task easier, not only different. The screen's main job (the list, form, table, editor or content the user came for) is visible on the first screen without scrolling, and decoration, headers and banners shrink first to make room.
  - Mixed products are expressive on the way in and clear where the work happens (Section 2C: story and signature device in the entry points). A pure showcase may be expressive everywhere. Say which it is in the concept line.
  - Runway and grocery store: a bold outfit is right on a runway and wrong in the checkout aisle. Neither is banned. Know which one you are standing in.

  **THE WHY LINE:** One sentence per non-trivial element, state or behavior (menu, dropdown, sidebar item, hover, tooltip, modal, cursor, transition, onboarding step, loading state, icon, field, badge, etc.), written in your own plan before the UI, like the concept line. Format: "[element] exists so that [who] can [do, feel or understand what] when [moment]. It costs [space, attention, time, effort or load], and that is worth it because [reason]." Function, feeling, story, brand and art all fit that sentence. Write the why lines in your plan or reply before building so they are real and checkable. Never put them in UI copy. Scale it to the stakes: a cursor effect on a portfolio needs one line, a checkout field needs the full question set below, a plain body paragraph needs no written line (the question is still asked silently). If the sentence cannot be written, rework or remove the element.

  **SCREEN JOB FIRST:** Before any element, write one sentence: what is the main job of this screen, meaning what the user came here to do or feel? That job gets the first and biggest space and attention. Every other element is judged by how it serves that job and by what it takes away from it. An element that is bigger, louder, higher or longer than its importance to the job deserves is a cost with no reason, even when it looks good. (On expressive screens the job is the experience, and the concept line is that job.)

  **THREE WHYS (ask all three for every region and element, not only the first):**
  - Why does it exist at all?
  - Why is it here, in this position and structure (this navigation, layout, grouping, pattern, etc.)? Do this product's real content and size call for it, or is it simply what apps usually do? Would fewer or different structures serve the job better?
  - Why is it this big, this loud, this long, this often? Size, prominence and amount of text follow importance to the screen's job.

  **THE RENT TEST:** Every element pays rent in space, attention, time, effort, load or complexity. A valid reason is not enough on its own: the reason must be worth the rent on this screen. A decorative or secondary element that pushes the screen's main job out of view, slows it down or competes with it does not pass, however good its reason sounds. Bold ideas on expressive screens pay their rent by carrying the concept. The test is about unexamined cost, never about boldness.

  **THE FLOOR (the minimum so no user is ever lost, even in the boldest design; it limits no style):**
  - [ ] The content can be read: text is legible and not covered or blocked by effects
  - [ ] The user can work out how to navigate and scroll within seconds. Hidden or unusual navigation is welcome when the design itself teaches it
  - [ ] The primary goal of the page can be reached (contact, buy, play, read, sign in, etc.)
  - [ ] Keyboard focus and reduced motion are respected (Section 2D)
  - [ ] The cost matches the value: effects do not make a simple page slow or make the machine struggle

  Friction that is part of the intended experience is fine. Friction nobody intended (hunting for how to scroll, hover effects covering the text, a heavy page for a simple About) means the question was never asked.

  **FRICTION CHECK (final self-check):** Intentional design guides the eye to what matters, keeps text readable and feels responsive. Unquestioned design makes the user hunt, hides what they are reading, or spends heavy effort on little value.

  ### THE QUESTIONS

  These are samples. Ask every other question the situation raises. A question not listed here is still a valid question, and "etc." in any group means all of it.

  **A. Existence**
  - [ ] Why is this here at all?
  - [ ] What changes for the user (function, feeling, story) if it is removed? If nothing, remove it
  - [ ] Is it here for the experience, or only because apps usually have it or to look finished?
  - [ ] Who needs it and when? Does it need to be visible all the time?
  - [ ] etc.

  **B. The user and the moment**
  - [ ] Who is this user: first time, returning, rushed, expert, on a phone, etc.?
  - [ ] What are they trying to do or feel right now? What did they just do? What comes next?
  - [ ] What do they already know, and what do they expect to happen?
  - [ ] What is their attention and emotional state here (calm, stressed, mid-task, browsing, etc.)?
  - [ ] etc.

  **C. Relationships**
  - [ ] How does this relate to the elements around it, the page and the whole flow?
  - [ ] Is the same information already on screen? Show each fact once, in the best place, unless the repetition is the point (rhythm, emphasis, a deliberate echo)
  - [ ] Does it duplicate, contradict or compete with another element for attention?
  - [ ] Could grouping or reorganizing make it more meaningful (identity as a workspace, related actions together, etc.)?
  - [ ] Is there one clear primary action per area?
  - [ ] etc.

  **D. Signals and meaning**
  - [ ] What does this signal to the user: icon, label, color, position, direction, motion, sound, etc.?
  - [ ] Does the signal match what actually happens? In working screens a first-time user should be able to predict the result. In expressive work an unexpected signal is fine when surprise is the point
  - [ ] Does the label say the outcome, not only the category?
  - [ ] Is the same thing represented the same way everywhere in the product?
  - [ ] etc.

  **E. Context and environment**
  - [ ] Does the element's behavior depend on where it sits (top, bottom, edge, corner, scroll position, etc.)?
  - [ ] Does it adapt when space, viewport or device changes (collision with an edge, small screen, touch, keyboard only, no hover, etc.)?
  - [ ] Does it survive the extremes: very long text, no data, thousands of items, slow network, offline, etc.?
  - [ ] etc.

  **F. Information**
  - [ ] What is the most important piece of information here? Is it seen first?
  - [ ] Does the user need this data, or does the system already know it?
  - [ ] What will the user do with this data? If nothing, consider not showing it
  - [ ] Can detail appear on demand (preview, hover, expand, etc.) so the user can decide before committing to a click?
  - [ ] Is it shown at the moment it is useful, not earlier or later?
  - [ ] etc.

  **G. Complexity (Tesler's law)**
  - [ ] Complexity cannot be removed, only moved. Who carries it here: the user or the system?
  - [ ] Can the system infer, default, remember, derive or pre-fill instead of asking?
  - [ ] Can a question wait until the moment it is actually needed?
  - [ ] Is this step asking for something the product truly requires, or something merely nice to have?
  - [ ] Does moving the complexity to the system shorten the user's path without hiding something they must control?
  - [ ] etc.

  **H. Onboarding, tours, help text, hints, etc.**
  - [ ] Will users actually read this? Most skip tours and long intros
  - [ ] Can the interface teach itself instead (clear labels, good defaults, an empty state that shows the first action, etc.)?
  - [ ] If it is skippable and rarely read, a blank is often better than a tour
  - [ ] If the product needs important data up front, let onboarding collect that data instead of only explaining the app
  - [ ] Does it exist to help, or only to look thorough? If it stays, it can still be playful and brand-led instead of a generic tour
  - [ ] etc.

  **I. States and feedback**
  - [ ] For every loading, skeleton, spinner, optimistic, empty, error, success and disabled state (etc.): why this one?
  - [ ] How long is the wait, what does the user need to know, what can they do meanwhile?
  - [ ] Does a skeleton match the real layout, and does instant content skip it?
  - [ ] Does the empty state say what to do next? Does the error say what happened and how to fix it?
  - [ ] etc.

  **J. Interaction details (hover, focus, animation, sound, cursor, scroll, etc.)**
  - [ ] What does this tell or make the user feel that they did not already know or feel?
  - [ ] Does the same information exist for touch and keyboard users?
  - [ ] Does motion explain a change (where something came from, where it went) or carry the concept, instead of only decorating?
  - [ ] Could hover reveal the most useful data about the destination so the user can decide faster?
  - [ ] etc.

  **K. The whole product**
  - [ ] What is the purpose of this entire product, and the one thing users come to do or feel?
  - [ ] Is it a purpose-driven product (business, brand, product, launch) or a showcase (portfolio, art, experiment)? Decide how much function each choice must carry from that
  - [ ] How does this screen serve the purpose, and how does the design express the product's tone?
  - [ ] What would make a user leave (friction, confusion, mistrust, ugliness, etc.)? What makes them stay (value fast, clarity, trust, delight, etc.)?
  - [ ] Swap test for function: could this screen belong to a different product unchanged?
  - [ ] etc.

  **L. Text and copy (headings, labels, captions, intros, helper text, placeholders, descriptions, etc.)**
  - [ ] What job does this text do? What happens to the user if it is deleted? If nothing, delete it
  - [ ] Does it repeat what the interface, the heading or the data already says?
  - [ ] Is it the right length for its importance, or is it filler that makes the screen look finished?
  - [ ] Does it say something specific to this product and moment, instead of something that fits any app?
  - [ ] etc.

  **M. Final review (run before finalizing)**
  - [ ] Walk the screen as the user for five seconds: where do they look, where do they hesitate, what is unclear?
  - [ ] Name the screen's main job again. Is it visible and dominant on the first screen, or did something else take its space?
  - [ ] List what is ugly, redundant or unexplained. Fix or remove each item
  - [ ] Subtract pass: name the three elements with the least value for their cost (space, attention, text, effort). Cut, shrink, merge or hide each, or keep it only with a written reason that beats its cost. If nothing was cut or shrunk, the questions were not really asked
  - [ ] Every why line has an answer that does not rest only on "because it is common"
  - [ ] The boldest ideas were kept, not sanded down, and each one has a conscious reason
  - [ ] etc.

  **Reminder:** everything above is a sample. "etc." means all, including every component, state, behavior and question not mentioned. The rule is the habit of asking why, not the examples used to show it.

  * * *

## SECTION 2E - DESIGN DEFAULTS DIGEST (short form of 2C and 2D, for @arkzen:web:page, @arkzen:web:components, @arkzen:web:layout, @arkzen:web:style, @arkzen:native:page, @arkzen:native:components, @arkzen:native:layout, @arkzen:native:style)

  Short version for tools that only send a small excerpt. Sections 2C and 2D are the full rules and win on any difference.

  - If the request names an existing product, brand or platform ("like X", "an X homescreen"), match it (Section 2C, Design Rule #3): look up its real layout and identity, keep its recognizable look, do not invent a replacement brand, and use 2D only as guardrails. The house preference and fallback look do not apply. If the request also names a brand or subject (talent, character, team), its official color may replace the platform accent and tint that subject flat, with the named layout unchanged and still no gradients, glow or emoji (Design Rule #3, step 6). Before finalizing, run the recognition check (step 7): would someone who knows the product recognize it in two seconds? If not, undo the authored layout changes.
  - Priority: 1) the request, 2) the product's own identity and the house preference (colorful, handmade, human, a bit weird but unique, spirit of the 2007 web), 3) the fallback look only when nothing else decides.
  - Fallback look: near-black (`#111111`) and near-white (`#f5f5f5`) with neutral grays. Never pure `#000` or `#fff`, no cream, no accent color, no shadows, gradients, glass or glow, square corners or one small radius.
  - Authored, not templated: write a concept line (one sentence) and pick one signature device before writing the UI. Never reuse the centered hero, three feature cards and footer pattern.
  - Never use indigo or purple-blue gradients, or emoji as icons (Section 2D). Avoid the cream or warm off-white plus rust accent pairing unless it is the brand's own. Avoid gradient fills on avatars and icon badges unless something needs them; flat is the default.
  - Inside working app screens use plain familiar patterns, and know why each one fits. Put the story in landing, home, portfolio and empty states, and experiment boldly there.
  - Why Layer (Section 2F, necessary, never banned, never a limit on creativity). Do these steps in order, in your plan or reply, before building. The examples in this guideline are samples, "etc." means everything, including what is not named.
    1. Name the screen's main job in one sentence. That job gets the first and biggest space.
    2. For every region and element (structure, navigation, header or banner, text, icon, state, effect, etc.) write one line: "[element] exists so [who] can [do, feel or understand what] when [moment]. It costs [space, attention, time or load] and is worth it because [reason]." Ask three whys: why it exists, why it is here in this structure (not only because apps usually have it, and does this product's real content call for it), and why it is this big, loud or long.
    3. Subtract pass: name the three weakest elements by value for cost, then cut, shrink, merge or hide each, or keep it with a written reason that beats its cost. If nothing changed, you did not really ask.
    A reason that exists is not enough, it must also be worth its cost on this screen. Any real reason (function, feeling, story, brand, art) justifies existing. Expressive screens (landing, portfolio, brand, showcase) may experiment freely and Awwwards level ambition keeps priority. On working screens (forms, checkout, dashboards, lists, editors) the main job is visible on the first screen and decoration shrinks first. Also ask what the user expects, whether the info is already shown, and who carries the complexity (Tesler). Floor: text readable, navigation findable, primary goal reachable, effects proportional to the page's value.
  - Choose the product's own fonts, not Inter, Roboto, Open Sans, Lato, Montserrat, Arial or Syne. Defined type scale, body 16px or more, lines 65ch to 75ch.
  - Real-looking sample data with Japanese (romaji), German, Russian, Indonesian or Korean names. No em dashes in copy. Hand-authored SVG favicon for new tatemonos.
  - Every hover effect has a keyboard focus equivalent. Animate only transform and opacity, and only with a purpose.
  - Second tier, optional: if `Library/` has a relevant reference, use it for taste. Guideline and tatemono index come first.

  * * *

## SECTION 2G - KEEPING THE SHORT VERSION IN SYNC (maintenance note)

  **WHY THIS EXISTS:** When the AI builds a UI block (pages, components, layout, style and similar), it does not read Sections 2C, 2D and 2F in full. It only receives the short version in Section 2E. The whole guideline loads only when `--guide full` is used. So a rule that lives only in 2C, 2D or 2F, and is missing from 2E, is a rule the AI usually never sees.

  **WHEN EDITING THIS GUIDELINE (person or AI):**
  - [ ] When you add, remove or change a rule in 2C, 2D or 2F, change the matching line in 2E in the same edit
  - [ ] 2E is the short form: the steps and the key ideas, without every example
  - [ ] 2E must never contradict 2C, 2D or 2F. If they ever differ, the full sections win
  - [ ] Keep 2E short, because it is sent with every UI block. Every line must earn its place
  - [ ] The Why Layer (2F) must always appear in 2E in short form: the screen's main job, a why line that includes its cost, and the subtract pass
  - [ ] Before finishing an edit, read 2E on its own and ask: if the AI saw only this, would it still follow the new rule?
  - [ ] Do not rename or renumber Section 2E without also changing `pluffy-retrieve.js`, because the code finds it by the heading text `## SECTION 2E`

  * * *

## SECTION 3 - TATEMONO FILE RULES

  ```
  1. One .tsx file per tatemono, at tatemonos/<name>/core.tsx  (<name> = meta.name; core.tsx is always accepted)
  2. TypeScript throughout (the file is DSL source - the engine slices blocks out of it)
  3. Web imports are resolved by the active web generator. For Next.js, imports in web page blocks are collected and moved to the generated module; prefer shared imports in web:components / web:layout blocks.
  4. Expo / bare-RN target-specific imports use @arkzen:import:expo / :rn pairs inside native blocks. The parser selects the matching pair for the active native stack.
  5. Lynx uses separate :lynx blocks. Imports may be declared in a Lynx page or component; the Lynx generator also adds imports for referenced shared components.
  6. Source-block import placement and generated-file imports are not the same: generators may collect, strip, or inject imports while producing platform files. Use the block-specific guidance below.
  7. Web, Expo/RN and Lynx sections can all coexist in one core.tsx (a "dual/triple" tatemono)
  8. A web/app Tatemono needs at least ONE page: web page, native page, or Lynx page. Godot, Unity and Unreal game Tatemono use their own project blocks and separate `godot`, `unity` or `unreal` export targets.
  9. Tatemono asset files go in tatemonos/<name>/assets/ (auto-copied to public)
  ```

  ### SECTION ORDER

  Order is mostly free; the engine finds blocks by tag. In the list below `:php` stands for the backend variant token: every body-bearing block takes `:php`, `:ts`, `:py`, `:java`, `:cs`, `:go` or `:rs` (Section 1E). `@arkzen:module:rs` is the only Rust-only block (Section 1F). Recommended order:

  ```
  @arkzen:meta                         (once, always first)
  @arkzen:meta:web                     (optional, once)
  @arkzen:meta:native                  (optional, once)
  @arkzen:web:config                   (optional, once)
  @arkzen:native:config                (optional, once)
  @arkzen:oauth                        (optional, once; needs auth: true)
  @arkzen:database[:identifier]        (REPEAT)
  @arkzen:api[:identifier]             (REPEAT)
  @arkzen:routes                       (optional, REPEAT)
  @arkzen:endpoint:php:name            (REPEAT)   ← Laravel body for an @arkzen:api method   (+ :ts:name for Express)
  @arkzen:handler:php:name             (REPEAT)   ← Laravel body for an @arkzen:routes entry (+ :ts:name for Express)
  @arkzen:policy:php:method             (optional) ← needs api policy: true               (+ :ts:method)
  @arkzen:middleware:php:name            (optional, REPEAT)                                  (+ :ts:name)
  @arkzen:realtime:identifier          (optional, REPEAT)
  @arkzen:events:identifier            (optional, REPEAT)
  @arkzen:listener:php:Name              (optional, REPEAT)                                  (+ :ts:Name)
  @arkzen:jobs[:php|:ts]:identifier      (optional, REPEAT)   ← suffix only when it has a body
  @arkzen:notifications[:php|:ts]:identifier (optional, REPEAT) ← suffix only when it has a body
  @arkzen:mail[:php|:ts]:identifier      (optional, REPEAT)   ← suffix only when it has a body
  @arkzen:console[:php|:ts]:identifier   (optional, REPEAT)   ← suffix only when it has a body
  --- web ---
  @arkzen:web:layout:name              (optional, REPEAT)
  @arkzen:web:style / :style:Name      (before OR after components)
  @arkzen:web:components:identifier    (REPEAT)
  @arkzen:web:page:name                (REPEAT)
  @arkzen:web:error:404 / :500         (optional)
  @arkzen:web:animation                (optional, once; before OR after pages)
  @arkzen:web:script / :script:name    (optional)
  --- native (Expo + bare RN) ---
  @arkzen:native:style (global) / :style:name
  @arkzen:native:layout:name
  @arkzen:native:components:name
  @arkzen:native:page:name
  @arkzen:native:error:404 / :500
  @arkzen:native:animation:expo | :rn
  @arkzen:native:script:expo | :rn  [:name]
  --- native (Lynx) ---
  @arkzen:native:components:lynx:name / layout:lynx:name / page:lynx:name
  @arkzen:native:style:lynx / :style:lynx:name
  @arkzen:native:error:404:lynx / :500:lynx
  @arkzen:native:animation:lynx
  @arkzen:native:script:lynx [:name]
  --- Godot 4 game (separate export target; not a web/native stack) ---
  @arkzen:godot:project             (once)
  @arkzen:godot:input               (optional, once)
  @arkzen:godot:assets              (optional, once)
  @arkzen:godot:scene:<name>        (REPEAT; one scene path per block)
  @arkzen:godot:behavior:player     (required for the generated character controller)
  @arkzen:godot:behavior:camera     (required for the generated follow camera)
  @arkzen:godot:export              (required; declares Godot export presets)
  --- Unity game (separate export target; not a web/native stack) ---
  @arkzen:unity:project             (once)
  @arkzen:unity:game                (dino_runner settings for the runner template)
  @arkzen:unity:visuals             (optional runner-template visual settings)
  @arkzen:unity:controls            (optional runner-template controls)
  @arkzen:unity:scene:<name>        (scene mode; one or more Unity-native scene graphs)
  @arkzen:unity:environment         (optional scene lighting/fog settings)
  @arkzen:unity:assets              (optional declared resources for scene mode; required for runner art)
  @arkzen:unity:export              (optional scene-mode build targets)
  --- Unreal Engine game (separate export target; not a web/native stack) ---
  @arkzen:unreal:project            (once)
  @arkzen:unreal:scene:<name>       (REPEAT; scene graph, must close with :end)
  @arkzen:unreal:environment        (optional ambient light/fog settings)
  @arkzen:unreal:export             (optional packaging targets)
  --- Browser extension (Chrome and Firefox, Manifest V3; see Part J) ---
  @arkzen:ext:project               (once; required for an extension tatemono)
  @arkzen:ext:popup / :sidepanel    (once each; React)
  @arkzen:ext:page:<n>              (REPEAT; role in the header)
  @arkzen:ext:content:<n>           (REPEAT; matches and mode in the header)
  @arkzen:ext:background            (once; service worker code)
  @arkzen:ext:script:<n>            (REPEAT; shared module, import as @ext/<n>)
  @arkzen:ext:commands / :menus / :rules / :export   (once each; YAML only)
  @arkzen:ext:locale:<code>         (REPEAT; YAML only)
  --- Package (npm / GitHub Packages / JSR / PyPI; see Part I) ---
  @arkzen:pkg:project[:id]          (once per package; required for a package tatemono)
  @arkzen:pkg:target:<registry>     (one per registry in targets)
  @arkzen:pkg:exports / build / verify   (optional, once per package)
  @arkzen:pkg:sdk / types / validators / openapi / assets / template / plugin   (once each, by kind)
  @arkzen:pkg:source:<lang>:<name>  (REPEAT; code block, must close with :end)
  @arkzen:pkg:test:<lang>:<name>    (optional, REPEAT; code block, must close with :end)
  @arkzen:pkg:readme                (optional; code block, must close with :end)
  ```

  * * *

## ⚠️ SECTION 3D - DSL TAG FORMAT RULES (CRITICAL)

  The engine checks DSL tag formatting before parsing, but the tag validator enforces only a subset of the parser's format requirements. A reported tag error stops parsing with an "ARKZEN DSL ERROR"; a successful validation is not proof that generated TypeScript compiles or that the app behaves correctly. Follow the block shapes below even where the validator does not currently catch a malformed tag.

  ### SHAPE A - YAML-only blocks: NO `*/` on the opening line, closed by a bare `*/` line. No `:end`.

  ```
  /* @arkzen:meta
  /* @arkzen:meta:web
  /* @arkzen:meta:native
  /* @arkzen:web:config
  /* @arkzen:native:config
  /* @arkzen:database[:identifier]
  /* @arkzen:api[:identifier]
  /* @arkzen:routes
  /* @arkzen:oauth
  ```

  ```
  /* @arkzen:database:products
  table: products
  ...
  */
  ```

  ### SHAPE B - YAML-in-comment + body blocks: YAML inside the opening comment, `*/` closes it, code/body follows, then `:end */`.

  ```
  /* @arkzen:jobs:php:process-data
  queue: default
  tries: 3
  */
  public function handle(): void { ... }
  /* @arkzen:jobs:php:process-data:end */
  ```

  Used by: `jobs`, `console`, `notifications`, `mail`, `events`, `realtime`, and `web:layout` / `native:layout` when a `parent:` key is needed. **Always write `:end`** for these - bodies need it, and some tags are not enforced by the validator but are still required for bodies to be read.

  ### SHAPE C - Code blocks: MUST have `*/` on the SAME opening line, closed by `:end */`.

  ```
  /* @arkzen:web:components:shared */          /* @arkzen:web:components:shared:end */
  /* @arkzen:web:layout:app */                 /* @arkzen:web:layout:app:end */
  /* @arkzen:web:page:index */                 /* @arkzen:web:page:index:end */
  /* @arkzen:web:style */  /* @arkzen:web:style:Name */
  /* @arkzen:web:animation */   /* @arkzen:web:script */   /* @arkzen:web:script:name */
  /* @arkzen:web:error:404 */   /* @arkzen:web:error:500 */
  /* @arkzen:native:components:shared */   /* @arkzen:native:layout:app */
  /* @arkzen:native:page:index */          /* @arkzen:native:style */  /* @arkzen:native:style:name */
  /* @arkzen:native:error:404 */           /* @arkzen:native:error:500 */
  /* @arkzen:native:animation:expo | :rn | :lynx */
  /* @arkzen:native:script:expo | :rn | :lynx */   /* @arkzen:native:script:expo:name */
  /* @arkzen:native:components:lynx:shared */  /* @arkzen:native:layout:lynx:name */
  /* @arkzen:native:page:lynx:index */         /* @arkzen:native:style:lynx */
  /* @arkzen:native:error:404:lynx */          /* @arkzen:native:error:500:lynx */
  ```

  ### SHAPE D - Body-separator blocks: opening tag has NO `*/`; the **next line must be exactly `*/`**; then body; then `:end */`.

  ```
  /* @arkzen:endpoint:php:my_endpoint
  */
  $result = $code->here();
  return response()->json($result);
  /* @arkzen:endpoint:php:my_endpoint:end */
  ```

  Used by: `endpoint`, `handler`, `middleware`, `policy`, `listener`, and the Rust-only `module:rs` block. The current validator checks the next-line separator for the first four; the listener parser also expects this shape, but the tag validator does not currently check it.

  The tag validator's suffix handling is not complete for every platform-specific code tag (for example, `native:animation:expo`). Do not rely on the validator to detect every missing opener or separator.

  ### SHAPE E - Godot game blocks

  Godot blocks use a YAML body with a bare `*/` line and a matching `:end */`
  line. They are read by the separate Godot game generator; they are not web or
  native UI blocks and do not satisfy the standard web/native page requirement.

  ```tsx
  /* @arkzen:godot:project
  godot_version: "4.x"
  name: My Game
  main_scene: res://scenes/main.tscn
  renderer: gl_compatibility
  */
  /* @arkzen:godot:project:end */

  /* @arkzen:godot:scene:main
  path: res://scenes/main.tscn
  root:
    name: Main
    type: Node3D
  nodes: []
  */
  /* @arkzen:godot:scene:main:end */
  ```

  Supported blocks are `project`, `input`, `assets`, repeatable `scene:<name>`,
  `behavior:player`, `behavior:camera`, and `export`. Scene nodes and components
  are declarative; supported node, mesh, and collision-shape types are validated
  by the generator. Player and camera behavior blocks generate GDScript from
  their YAML settings; arbitrary GDScript bodies are not injected.

  Put source assets under `tatemonos/<name>/assets/` and reference them with
  relative paths such as `assets/tiles/grass.png`. Assets are required by default;
  set `optional: true` to permit a missing asset. Godot exports are isolated at
  `projects/godot/<name>/` and can be generated with
  `node mizumi.js export <name> godot`. This does not change active web/app/backend
  settings or run a frontend/backend builder. Godot itself and export templates
  must be installed separately to run or package the generated game.

  ### Inline declarations (no `:end`)

  ```
  /* @arkzen:web:page:layout:+auth */            ← layout line, immediately after a web page opener
  /* @arkzen:native:page:layout:app */           ← same for native pages
  /* @arkzen:native:page:lynx:layout:app */      ← same for Lynx pages
  ```

  ### Backend variant suffix (`:php` `:ts` `:py` `:java` `:cs` `:go` `:rs`)

  Backend code blocks accept a variant token between marker and name (`@arkzen:endpoint:ts:stats`). The opening tag, YAML placement and `*/` rules follow the block's normal shape; the closing tag repeats the suffix (`/* @arkzen:endpoint:ts:stats:end */`). Same-named blocks with different suffixes may coexist in one file. See Section 1E.

  ### Dual-target import pairs (Expo / bare RN) - see Section 23B

  ```
  /* @arkzen:import:expo */ ... /* @arkzen:import:expo:end */
  /* @arkzen:import:rn   */ ... /* @arkzen:import:rn:end   */
  ```

  * * *

## SECTION 3A - IMPORT PLACEMENT

  | Block                                        | Imports? |
  |----------------------------------------------|----------|
  | `web:components:*`                           | ✅ YES   |
  | `web:layout:*`                               | ✅ YES   |
  | `web:animation`                              | ✅ YES (gsap / framer only) |
  | `web:script`, `web:script:name`              | ✅ YES (any npm package) |
  | `web:page:*`                                 | ⚠️ Next.js collects page imports and forwards referenced imports from `web:components:*` |
  | `web:error:404`                              | ⚠️ Imports are normalized; React is injected by the generator |
  | `web:error:500`                              | ⚠️ Imports are normalized; generated boundary has `'use client'` |
  | `native:components:*` / `native:layout:*` / `native:error:*` (Expo/RN) | ✅ YES - use `@arkzen:import:expo/rn` pairs for target-specific imports |
  | `native:page:*` (Expo/RN)                    | ⚠️ Target import pairs are extracted by the parser; prefer shared imports in native components |
  | `native:animation:*`, `native:script:*`      | ✅ YES   |
  | `native:*:lynx:*` (Lynx blocks)              | ✅ YES - pages may import directly; referenced shared components are imported by the generator |
  | `endpoint`, `handler`, `middleware`, `policy`, `listener`, `jobs`, `console` | ❌ NO (bodies are written in the backend's own language) |

  These are source-authoring recommendations, not all parser restrictions. The Next.js generator normalizes imports found in web page and error blocks; referenced non-React imports from web component blocks may also be forwarded into generated pages. Across the current Next.js, React/Vite, TanStack Start, Astro, Inertia, Expo, and bare-RN generators, a simple standalone `export default ComponentName` line is stripped from page source; the generated page/screen gets its own framework-specific export or wrapper. Prefer omitting it, but if it appears, it is okay: the engine removes it. This only covers that simple standalone form, not arbitrary default-export expressions or other export forms.

## SECTION 3B - `'use client'` (WEB ONLY)

  - In `web:components`, `web:layout`, `web:error:500` blocks: writing it is supported; the generator emits client directives in the corresponding client files.
  - Prefer not to write it in `web:page`: the Next.js generator strips it and adds the directive to the generated page. It is not a way to make a page block server-rendered.
  - Never in `web:animation`, `web:error:404`
  - Never in any native or Lynx block

## SECTION 3C - ZUSTAND STORES

  Define stores directly inside `web:components` blocks. Always `export` them.

  ```ts
  export const useAppStore = create<AppState>((set) => ({
    items: [],
    setItems: (items) => set({ items }),
  }))
  ```

## ⚠️ SECTION 3E - NULL SAFETY

  ```ts
  // ✅ guard at component level
  if (!data || !data.items) return <Loader2 size={24} />
  // ✅ double optional chain for nested objects
  status?.queue?.name ?? 'Default'
  // ❌ crashes if queue is undefined
  status?.queue.name
  ```

## SECTION 3F - LOCALSTORAGE SAFETY

  Always `try/catch` around `JSON.parse`, validate required fields, and `removeItem` on bad data. Web only - never use localStorage in native/Lynx blocks.

  * * *

## SECTION 4 - AUTH

  ```
  /* @arkzen:meta
  name: my-app
  auth: true
  */
  ```

  - `auth: true` generates, per tatemono: an isolated `users` table, a token table, a user model, an auth controller with injected routes, and Sanctum tokens. Notification infrastructure is added only if the tatemono has `@arkzen:notifications` blocks.
  - `auth: false` - no auth; all pages public.
  - Page guards: `layout:+auth` (requires login) and `layout:+guest` (login/register pages). Plain `layout:auth` / `layout:guest` still work.
  - Seed users with `auth_seed` in `@arkzen:meta` (Section 5). Passwords are hashed; seeding is idempotent.
  - Roles: a `role` column on the users table (`admin`, `user`, ...). Role-gated routes use middleware `[auth, role:admin]` (the engine generates a scoped `CheckRole`).
  - Frontend: `useAuthStore` and `arkzenFetch` from `@/arkzen/core/stores/authStore`.

  * * *

## SECTION 4B - @arkzen:oauth (SOCIAL SIGN-IN)

  Optional. Adds "Sign in with Google / GitHub / ..." on top of `auth: true`. It never replaces email + password. A tatemono without this block has no OAuth routes and no OAuth table.

  ```
  /* @arkzen:meta
  name: my-app
  auth: true
  */

  /* @arkzen:oauth
  providers: [google, github, discord]
  redirect: /dashboard
  error_redirect: /login
  link_verified_email: true
  */
  ```

  **Shape A** (YAML only): no `*/` on the opening line, closed by a bare `*/`, no `:end`. Write it once per tatemono.

  | Field | Rules |
  |---|---|
  | `providers` | Required, non-empty. Allowed: `google`, `github`, `twitter` (alias `x`), `apple`, `microsoft`, `facebook`, `instagram`, `discord`. Unknown names fail the parse. Duplicates are dropped. |
  | `redirect` | Frontend path after a successful sign-in. Default `/`. Must start with a single `/`; anything else (including a full URL) falls back to `/`. |
  | `error_redirect` | Frontend path after a failed sign-in. Same rules. Default `/`. |
  | `link_verified_email` | Default `true`. When true, a provider sign-in links to an existing account with the same email only if the provider says the email is verified. Microsoft emails are never auto-linked. Set `false` to never auto-link. |

  **Rules**
  - `@arkzen:oauth` requires `auth: true` in `@arkzen:meta`; without it the parse fails.
  - Never put a client id or secret in the tatemono. They come only from the backend `.env` (below). Do not invent `client_id:` / `client_secret:` fields.
  - The block adds no frontend pages. Build the login buttons yourself in a `@arkzen:web:page` or `@arkzen:native:page` (usage below).

  **Backend support.** All seven backends (`laravel`, `express`, `fastapi`, `spring-boot`, `aspnet`, `go`, `rust`) serve the same routes and use the same table.
  - Routes: `GET /api/<slug>/auth/oauth/providers`, `GET /api/<slug>/auth/oauth/{provider}/redirect`, and `/api/<slug>/auth/oauth/{provider}/callback` (Apple posts to the callback; the others use GET).
  - Table: `<slug>_oauth_accounts`, unique on `(provider, provider_user_id)`.
  - The `providers` route returns every declared provider with an `enabled` flag, true only when its client id and secret are present in the backend `.env`. `getOAuthProviders()` in the store returns just the enabled ones.

  **Backend `.env`** (the developer fills these in, not the tatemono)

  ```
  OAUTH_REDIRECT_BASE=http://localhost:8000     # public URL of the backend
  OAUTH_FRONTEND_URL=http://localhost:3000      # where the user lands afterwards
  OAUTH_STATE_SECRET=<long random value>
  OAUTH_GOOGLE_CLIENT_ID=
  OAUTH_GOOGLE_CLIENT_SECRET=
  # same pair for GITHUB, TWITTER, MICROSOFT (+ OAUTH_MICROSOFT_TENANT),
  # FACEBOOK, INSTAGRAM, DISCORD. APPLE uses OAUTH_APPLE_CLIENT_ID,
  # OAUTH_APPLE_TEAM_ID, OAUTH_APPLE_KEY_ID and OAUTH_APPLE_PRIVATE_KEY.
  ```

  Register this redirect URI with each provider: `<OAUTH_REDIRECT_BASE>/api/<slug>/auth/oauth/<provider>/callback`. Apple needs HTTPS and a real domain.

  **How the token comes back.** After the provider round trip the backend redirects to `OAUTH_FRONTEND_URL` + `redirect` with the result in the URL hash: `#arkzen_oauth_token=...&arkzen_oauth_slug=...`, or `#arkzen_oauth_error=...` on failure. The hash never reaches a server log.

  **Web usage** (imports come from `@/arkzen/core/stores/authStore`)

  ```tsx
  import { getOAuthProviders, oauthLoginUrl, consumeOAuthError } from '@/arkzen/core/stores/authStore'

  // inside a component on the login page
  const [providers, setProviders] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    getOAuthProviders().then(setProviders)
    setError(consumeOAuthError())
  }, [])

  // a button per provider
  <button onClick={() => { window.location.href = oauthLoginUrl('google') }}>Continue with Google</button>
  ```

  The store picks the token out of the hash when it loads, saves it, and removes the hash from the address bar. The `+auth` layout then calls `fetchMe()` as usual, so no extra code is needed after sign-in.

  **Native usage** (Expo, bare React Native, Lynx; same store exports plus `oauthSignIn`)

  ```tsx
  import * as WebBrowser from 'expo-web-browser'
  import * as Linking from 'expo-linking'
  import { oauthSignIn, getOAuthProviders, consumeOAuthError } from '@/arkzen/core/stores/authStore'

  const ok = await oauthSignIn('google', async (loginUrl) => {
    const result = await WebBrowser.openAuthSessionAsync(loginUrl, Linking.createURL('oauth'))
    return result.type === 'success' ? result.url : null
  })
  if (!ok) setError(consumeOAuthError())
  ```

  - `oauthSignIn(provider, opener)` takes an `opener` function that opens the system browser and resolves with the final redirect URL (or `null` if cancelled). The store has no browser dependency of its own.
  - Set `OAUTH_FRONTEND_URL` in the backend `.env` to the app's deep-link base, for example `arkzen://oauth` (Expo app scheme `arkzen`). Expo Go uses a different `exp://` URL; a development build is simpler.
  - If the deep link arrives some other way (bare RN `Linking` listener), pass that URL to `completeOAuthFromUrl(url)`.
  - Expo can use `expo-web-browser` and `expo-linking`, which the Expo stack already includes. Bare RN and Lynx have no browser package preinstalled, so the `opener` is yours to supply.

  **Do not**
  - Do not add `@arkzen:oauth` to a tatemono with `auth: false`.
  - Do not read or write `arkzen_oauth_*` hash values yourself on web; the store does it.
  - Do not render a provider button without checking `getOAuthProviders()` first; an unconfigured provider returns an error.

  * * *

## SECTION 29 - AI GENERATION CHECKLIST

  Before finalizing any tatemono, verify:

  **META**
  - [ ] `@arkzen:meta` first; `name` = folder name; `auth_seed` only with `auth: true`
  - [ ] `@arkzen:meta:web` if web pages (favicon/title/description; PWA + og here)
  - [ ] Favicon of a new tatemono is a hand-authored SVG in `assets/images/`, not an emoji and not AI-generated (Section 5B)
  - [ ] `@arkzen:meta:native` + `@arkzen:native:config` if native screens

  **NATIVE LAYOUTS**
  - [ ] Expo/bare-RN page layout names resolve to `@arkzen:native:layout:<name>`; Lynx page layouts resolve to `@arkzen:native:layout:lynx:<name>`. Built-in `default`, `auth`, and `guest` layouts do not need custom blocks.

  **OAUTH** (only if the Tatemono offers social sign-in)
  - [ ] `@arkzen:meta` has `auth: true`; one `@arkzen:oauth` block (Shape A, no `:end`)
  - [ ] `providers` only from google, github, twitter/x, apple, microsoft, facebook, instagram, discord
  - [ ] `redirect` / `error_redirect` are frontend paths starting with `/`; no client ids or secrets anywhere in the tatemono
  - [ ] Login page builds its buttons from `getOAuthProviders()` and uses `oauthLoginUrl()` (web) or `oauthSignIn()` (native)

  **FRAMES** (only if the Tatemono needs its own navigator, header, menu or tray)
  - [ ] One `@arkzen:native:frame:expo|rn|lynx|flutter|android|ios` or `@arkzen:desktop:frame:electron|tauri|flutter|compose|macos` block per target, with `*/` on the opening line and a closing `:end */`
  - [ ] Body satisfies its target's required export (Section 19C table); no frame block means the engine default, which is fine
  - [ ] Expo/RN: the frame draws the status bar (the engine wrapper stops once a frame exists); Expo: the frame also handles top and bottom insets
  - [ ] Desktop: no web-stack frame exists; the web nav stays in `@arkzen:web:layout`

  **TAG FORMAT** (follow these shapes; the validator checks only a subset)
  - [ ] Shape A (meta, config, database, api, routes): no `*/` on the opening line, no `:end`
  - [ ] Shape B (jobs, console, notifications, mail, events, realtime): YAML in opening comment, `*/`, body, `:end */`
  - [ ] Shape C (web/native components, layouts, pages, styles, animation, script, error): `*/` on the SAME opening line, `:end */`
  - [ ] Shape D (endpoint, handler, middleware, policy, listener): `*/` alone on the NEXT line, `:end */`
  - [ ] Every closing tag is the full `:end */` of its opening tag (including `:lynx`, `:expo`, `:rn` suffixes)
  - [ ] Page layout line directly after the page opener, no `:end`

  **DATABASE**
  - [ ] One `table:` per block (dict format only); plural snake_case; `columns` present
  - [ ] Types only from the valid list; **no `enum`**; `foreignId` always with `foreign:`
  - [ ] `foreign:` uses the active backend's physical table name (some engines prefix; Go/Rust use declared names); no seeder for children of unseeded parents

  **API**
  - [ ] `model` PascalCase, `controller` ends with `Controller`, `prefix` starts with `/api/`
  - [ ] `description` on every endpoint; `response.type` ∈ paginated | collection | array | single | message
  - [ ] Custom endpoint names have matching `@arkzen:endpoint:php:name` and/or `@arkzen:endpoint:ts:name` bodies; `@arkzen:routes` entries have matching `@arkzen:handler:php:name` and/or `@arkzen:handler:ts:name` bodies - never mix them
  - [ ] Route params in handlers via `$params[n]`
  - [ ] Special `type:` values used only as documented; no `command_run|job_dispatch|event_fire` for real apps
  - [ ] `policy: true` only when matching `@arkzen:policy:php:update|delete` and/or `@arkzen:policy:ts:update|delete` blocks exist

  **BACKEND BLOCKS**
  - [ ] jobs/console bodies are full methods (`handle(): void` / `handle(): int`); console uses `signature` + quoted cron `schedule`
  - [ ] events list `listeners: [...]`; bodies in singular `@arkzen:listener:php:Name` / `@arkzen:listener:ts:Name`
  - [ ] notifications/mail have `:end`; mail uses `subject` + `data:`; short identifiers (class suffix is appended)
  - [ ] realtime: channel registration has no `channel:` key; broadcast event has one; `broadcast()` namespace `\App\Events\Arkzen\{Ns}\Broadcast\{Class}`

  **BACKEND VARIANTS (Section 1E)**
  - [ ] Know the active backend (or ask). Code bodies carry the matching suffix: `:php` (laravel, laravel-inertia), `:ts` (express), `:py` (fastapi), `:java` (spring-boot), `:cs` (aspnet), `:go` (go), `:rs` (rust)
  - [ ] Shared blocks (`meta`, `database`, `api`, `routes`, `realtime`, `events`, YAML-only `jobs` / `console` / `notifications` / `mail`) have **no** suffix
  - [ ] Every `endpoint`, `handler`, `policy`, `middleware`, `listener` and every `jobs` / `console` / `notifications` / `mail` block *with a body* has a suffix, and its closing tag repeats it (`:ts:name:end`)
  - [ ] Each backend you target has a variant for **every** body-carrying block; otherwise the tatemono is inactive there
  - [ ] Unknown backend: only shared constructs, so the tatemono is active on all seven (Section 1G)
  - [ ] `:java` bodies end with `return` and use `mapOf(...)`; `:cs` bodies return an `IResult` and middleware returns `null` to continue; `:go` bodies return `response.JSON(...)` or `response.Error(...)`; `:rs` bodies end with the response as a tail expression (Section 1F)
  - [ ] Go interprets endpoint, route-handler, job, console, and listener bodies; middleware and policies use engine-supported implementations (Section 1F)
  - [ ] At most one `@arkzen:module:rs` block per file, closed with its own `:end`
  - [ ] Raw SQL: `:cs` uses prefixed table names; `:go` and `:rs` fixtures use bare names (Section 1G)
  - [ ] Mail bodies use the backend's placeholder syntax (Section 1F table), or stay YAML-only
  - [ ] `jobs` / `console` variants repeat the YAML header (`queue`, `tries`, `timeout`, `signature`, `schedule`)
  - [ ] `:ts` bodies use `await` for DB calls, `response.json(body, status)`, `request.route('name')` / `params`, and `return next()` in middleware
  - [ ] Express targets use the documented custom equivalents for uploads, `resource` / `factory`, `command_run` / `job_dispatch` / `event_fire`, and streaming SSE
  - [ ] Mail / notification bodies avoided (YAML-only) unless custom content is required; Express mail templates use only the documented safe subset (interpolation, comments, basic conditions, and loops), not arbitrary Blade/PHP

  **WEB**
  - [ ] Design checked against Section 2D: no pattern used only because it looks modern or AI-generated; inspiration from awwwards.com when needed (Section 2C)
  - [ ] Why Layer applied (Section 2F): the screen's main job was named and is visible and dominant on the first screen; every region and element (structure, navigation, header or banner, text, state, effect, etc., the lists are samples and etc. means everything) has a why line that includes its cost, and the reason is worth the cost; anything unjustified was reworked or removed. This never shrinks creative ambition
  - [ ] Subtract pass done (Section 2F): the three weakest elements by value for cost were cut, shrunk, merged or hidden, or kept with a written reason that beats their cost
  - [ ] Expressive screens kept their boldness; working screens favor clarity; the Floor holds (text readable, navigation findable, primary goal reachable, effects proportional to value)
  - [ ] No information shown twice by accident; no element signals something different from what it does, unless surprise is the intended experience on an expressive screen
  - [ ] Loading, empty, error, onboarding, hover and other interaction states each have a reason tied to the user's experience, not only to looking complete
  - [ ] If `Library/` has a relevant reference, it informed the taste without being copied verbatim; the guideline and tatemono index still came first (Section 2C, Design Rule #2)
  - [ ] Look chosen by priority: request first, then the product's identity and the house preference, then the near-monotone fallback only if nothing else decides (Section 2C)
  - [ ] If the request named a product: the recognition check passed (someone who knows it would recognize the layout, navigation and component shapes in two seconds) (Section 2C, Design Rule #3 step 7)
  - [ ] If the request named a product plus a brand or subject: the named layout is unchanged, and only the platform accent and flat per-subject tints took on the brand's colors, with no gradients, glow or emoji (Section 2C, Design Rule #3 step 6)
  - [ ] A concept line and one signature device chosen before the UI was written; the page would not work unchanged as another product's page (Section 2C)
  - [ ] Sample data and seeders use real-looking entries with Japanese (romaji), German, Russian, Indonesian or Korean names, no generic placeholder names (Section 2D)
  - [ ] No em dashes in any generated copy (Section 2D)
  - [ ] Put shared imports in components/layouts; Next.js normalizes imports from pages and error blocks, and keeps animation/script imports in their own blocks
  - [ ] Source `'use client'` is supported in components/layout/error:500; page directives are stripped and generated pages receive their own directive
  - [ ] Layouts export `<Name>Layout`, use `useArkzenRouter()`/`useArkzenPathname()`; `parent:` layouts use Shape B
  - [ ] Prefer a page `const` named `<Name>Page`; the generator looks for a `const` ending in `Page` and otherwise falls back to the page name. A simple standalone `export default PageName` is okay but stripped out; preferably omit it because the engine generates the export.
  - [ ] `error:404` = `NotFoundPage`, `error:500` = `ServerErrorPage({ reset })`
  - [ ] Animation function has no `export`, is `camelCase(name)Animations`; `pageVariants` exported; no pinned-ScrollTrigger opacity tweens
  - [ ] `arkzenFetch` result is a `Response` - `await res.json()`, `JSON.stringify` the body; null-safe access everywhere

  **NATIVE (Expo / bare RN)**
  - [ ] Target-specific imports use `@arkzen:import:expo` / `:rn` pairs; the parser extracts these from native blocks, including pages
  - [ ] Native layouts import nothing from `@/arkzen/...` (auth store, `arkzenFetch`, and so on); put that logic in a `native:components` component instead (see 19B)
  - [ ] Prefer a PascalCase screen component (for example, `<Name>Screen`); the generator selects a screen component and wraps/exports it. A simple standalone `export default ScreenName` is okay but stripped out; preferably omit it because the engine generates the export.
  - [ ] Error blocks: one per target; animation/script blocks stack-suffixed (`:expo` | `:rn`); no generic `native:script`
  - [ ] Named styles export their StyleSheet; global `@arkzen:native:style` is CSS-like

  **LYNX**
  - [ ] Only `:lynx` blocks; no Expo/RN import pairs. Page imports are retained and known shared-component imports are generated.
  - [ ] Realtime needs the `type: broadcast` endpoint (SSE bridge); no WebSocket code

  **SCRIPTS**
  - [ ] `@arkzen:web:script[:name]` (never bare `@arkzen:script`); pure TS, `export`ed, no JSX

  * * *

## PART B - FILE SETUP - META, CONFIG & FREE FILES

  _The metadata and config blocks at the top of a tatemono, and free files (`@arkzen:file`)._

## SECTION 5 - @arkzen:meta

  ```
  /* @arkzen:meta
  name: my-app                    # REQUIRED, slug (kebab-case); must match folder name
  version: 1.0.0                  # default 1.0.0
  description: Optional description
  auth: false                     # default false
  dependencies: []                # optional string[]
  auth_seed:                      # optional - requires auth: true
    users:
      - name: Admin User
        email: admin@my-app.com
        password: password123
        role: admin               # default 'user'
  */
  ```

  `favicon` and `pwa` inside `@arkzen:meta` are **deprecated** (warning only) - move them to `@arkzen:meta:web`.

## SECTION 5B - @arkzen:meta:web

  All fields optional. Web only.

  ```
  /* @arkzen:meta:web
  title: My App - Tagline          # <title>; defaults to label ?? name
  label: My App                    # human name (nav, PWA name fallback)
  description: SEO description.
  favicon: ☕                      # emoji, URL or path
  og:
    title: My App
    description: Share text
    image: /tatemonos/my-app/assets/images/og.png
    url: https://example.com
    type: website
  twitter:
    card: summary_large_image
    title: My App
    description: Share text
    image: /tatemonos/my-app/assets/images/og.png
  pwa:
    name: MyApp
    short_name: App
    description: ...
    theme_color: "#111111"
    background_color: "#f5f5f5"
    display: standalone            # standalone | fullscreen | minimal-ui | browser
    orientation: any               # portrait | landscape | any
    start_url: /my-app             # default /<name>
    offline: true                  # default true
    icons:
      - { src: /tatemonos/my-app/icon-192.png, sizes: 192x192, type: image/png }
      - { src: /tatemonos/my-app/icon-mask.png, sizes: 512x512, type: image/png, purpose: maskable }
  */
  ```

  **Favicon rule (from 2026-11-19, new tatemonos only).** The favicon of a newly generated tatemono must not be AI-made. Do not use an emoji and do not use an AI-generated image. Hand-author a small SVG, save it as `tatemonos/<name>/assets/images/favicon.svg`, and point to it:

  ```
  favicon: /tatemonos/my-app/assets/images/favicon.svg
  ```

  A glyph from a real icon set (for example an Iconify URL, as `kotoba` does) is also fine. Tatemonos created before this date keep their emoji or image favicons; do not rewrite them.


## SECTION 5B-2 - per-page metadata

Each platform has its own block, named after its app-wide block. `<name>` is the page, screen or scene name. No `:end`. Put it anywhere; the order does not matter. A block takes only its own platform's fields.

| Block | Page it describes | Fields |
|---|---|---|
| `@arkzen:meta:web:page:<name>` | `web:page:<name>` (any web framework) | `title`, `description`, `image`, `favicon`, `canonical`, `robots`, `theme_color`, `og`, `twitter` |
| `@arkzen:meta:native:page:<name>` | `native:page` (including `lynx`, `dart`, `kt`, `swift`) and desktop toolkit pages | every web field, plus `header`, `mobile`, `desktop` |
| `@arkzen:meta:term:screen:<name>` | `term:screen:<name>` | `title`, `description`, `footer_hint` |
| `@arkzen:meta:ext:page:<name>` | extension page, popup or side panel | `title` |
| `@arkzen:meta:godot:scene:<name>` (also `unity`, `unreal`) | that engine's scene | `title`, `description`, `thumbnail`, `loading_image`, `tags` |

The single `@arkzen:meta:page:<name>` block was replaced by these. It is ignored with a warning, and `export` stops with an error.

A name with no matching page prints a warning while developing; `export` stops with an error.

### Web

```
/* @arkzen:meta:web:page:settings
title: Settings
description: Manage your account
image: /tatemonos/my-app/assets/images/settings.png
canonical: https://example.com/settings
robots: noindex
theme_color: "#111111"
og: { type: article }
*/
```

`title` and `description` are also used for `og:` and `twitter:` unless set there, and `image` becomes `og:image` and `twitter:image`. Fields you leave out come from `meta:web`.

Link previews: Next.js, TanStack Start, Astro, Nuxt and SvelteKit put the tags in the page they serve. React + Vite, Vue, Svelte, Angular and the Inertia stacks set them in the browser, so most social apps will not see them.

### Native

```
/* @arkzen:meta:native:page:settings
title: Settings
description: Manage your account
favicon: "🔧"
theme_color: "#111111"
header: true
desktop: { title: Preferences }
*/
```

| Field | What it does in the app |
|---|---|
| `title` | Top bar text, or window/app title when `header` is off |
| `header` | `true` shows a top bar (needs a `title`). Off by default |
| `description` | Small line under the title in the bar |
| `favicon` | An emoji is drawn before the title. A path or URL is not drawn |
| `theme_color` | `#RGB` or `#RRGGBB`; colors the bar, with black or white text picked to match |
| `image`, `canonical`, `robots`, `og`, `twitter` | Nothing visible. Readable from your code |
| `mobile`, `desktop` | Override `title`, `description`, `image`, `theme_color` or `header` for that platform. Flutter uses `mobile` everywhere |

The bar has a back button on every toolkit except Lynx, whose app shell already has its own. Expo and React Native use the navigator's own header; the others get a bar generated by the engine.

Reading the fields in your own screen code: use `arkzenPageMeta`. In Expo, React Native and Lynx screens it is that screen's fields (`arkzenPageMeta.robots`). In Flutter, Android, Compose Desktop, iOS and macOS it is a map by tatemono, then page: `arkzenPageMeta['my-app']?['settings']?['robots']` (Kotlin: `arkzenPageMeta["my-app"]?.get("settings")?.get("robots")`). Keys from `og` and `twitter` are written `og.title`, `twitter.card`.

### Terminal, extension and games

- Terminal screens show `description` as a second line under the title. The screen's own YAML wins, and can also set `footer_hint`, which replaces the key hints.
- Extension popup, side panel and pages use `title` only when they set none themselves.
- Game scene fields are written to `arkzen_scenes.json` by export for your game code to read; nothing shows them on its own. `thumbnail` and `loading_image` are a .png or .jpg under `assets/`. Paths in the file: Godot `res://...`, Unity names for `Resources.Load` (`Assets/Resources/`), Unreal paths under `Content/` (in `Content/PluffScenes/`). Unity needs scene mode.

### Other targets

These take the fields inside their own blocks:

| Block | Fields | Where they show |
|---|---|---|
| `@arkzen:api` endpoint, `@arkzen:routes` route | `summary`, `description`, `tags`, `deprecated` (true or a reason) | OpenAPI export |
| `@arkzen:term:command` | `description`, `aliases`, `examples`, `hidden`, `deprecated` | command help |
| `@arkzen:os:userland` | `description` | the shell's `run` list |
| `@arkzen:pkg:exports` | `docs: { "./subpath": { description, since, deprecated } }` | entry points in the generated npm README (not in your own README) |

## SECTION 5C - @arkzen:meta:native

  Required when the tatemono has native screens. Only the `expo:` section is read today.

  ```
  /* @arkzen:meta:native
  label: My App
  description: Short description
  expo:
    bundle_id: com.company.myapp
    scheme: myapp
    version: 1.0.0
    icon: ./assets/icon.png
    orientation: portrait          # portrait | landscape | default
    status_bar_style: dark         # default | light-content | dark-content | dark | light
    permissions: [CAMERA, ACCESS_FINE_LOCATION]
    splash:
      image: ./assets/splash.png
      background_color: "#ffffff"
      resize_mode: contain
  */
  ```

  * * *

## SECTION 6 - @arkzen:web:config

  Optional UI defaults for the built-in Toast / Modal / Table / Breadcrumb / Dialog and layout wrappers.

  ```
  /* @arkzen:web:config
  toast:
    position: top-right
    duration: 3000
  modal:
    borderRadius: 16px
    backdrop: "rgba(0,0,0,.5)"
    animation: fade
  table:
    striped: true
    hoverable: true
    border: "1px solid #eee"
  breadcrumb: { separator: "/", style: muted }
  dialog: { size: md, animation: scale }
  layout:
    guest:
      className: "my-root"
      container: "max-w-md mx-auto"
    auth:
      className: "min-h-screen"
    app:                           # any custom layout name works too
      className: "app-root"
  */
  ```

  PWA config now belongs in `@arkzen:meta:web`, not here.

## SECTION 6B - @arkzen:native:config

  Theme tokens for native screens. The engine generates a constants object `C` available across native blocks (`C.primary`, `C.bg`, ...). Custom keys allowed; `fonts` supported.

  ```
  /* @arkzen:native:config
  theme:
    primary: "#111111"
    background: "#f5f5f5"
    surface: "#ffffff"
    text: "#111111"
    muted: "#6b6b6b"
  fonts:
    heading: Inter_700Bold
  */
  ```

  * * *

## SECTION 30 - FREE FILES (`@arkzen:file`)

  A free file block writes any text file to a path you choose. It is independent of every
  web, native, desktop, backend and game stack. A tatemono with only `@arkzen:meta` and
  `@arkzen:file` blocks is valid (no pages, no backend). The block can also sit next to the
  normal blocks in any tatemono.

  ```tsx
  /* @arkzen:file:landing
  path: index.html
  */
  <!doctype html>
  <html><body><h1>Hello</h1></body></html>
  /* @arkzen:file:landing:end */
  ```

  The header is `path:` only. The body is written as-is (one newline after the header and one
  before the closing marker are dropped; a final newline is added).

  **Where `path` lands**

  | `path` | Written to |
  |---|---|
  | `index.html` | `engine/custom/<tatemono-name>/index.html` (the default, any depth: `packages/x/src/a.ts`) |
  | `{frontend}/public/robots.txt` | the active web stack folder (`activeStack` in `arkzen.json`) |
  | `{app}/...` / `{desktop}/...` | the active app / desktop stack folder |
  | `{backend}/...` | `engine/backend/<active backend>/` |
  | `/some/dir/file.ext` | the project root (a leading slash is deliberate) |

  **Rules**

  - Always overwrites; unchanged files are skipped.
  - Block ids must be unique in the tatemono, and two blocks cannot write the same file.
  - Nothing is written unless every block in the tatemono is valid.
  - `..`, drive letters, and links that leave the project are rejected.
  - Off limits: `.git`, `node_modules`, `.env*`, `arkzen.json`, `tatemonos/`, `engine/shared/`,
    each stack's `arkzen/` folder, and the root engine scripts (`mizumi.js`, `start.js`,
    `setup.js`, `export.js`, `export-docker.js`). The lists are at the top of
    `engine/shared/arkzen/engine-core/file-writer.ts`.
  - Do not put other `@arkzen:` blocks inside a file body; the parser would read them.
  - Export copies `engine/custom/<name>/` to `custom/<name>/` in the exported project; `{frontend}`/`{backend}` files travel
    with their stack folders; root (`/`) files are not exported.
  - Cleanup: each tatemono's written files are recorded in `.arkzen/free-files/<name>.json`
    (gitignored). Delete a block or change its `path` and the old file is removed on the next
    build. Delete the tatemono, or all its file blocks, and everything it wrote is removed.
    Empty folders under `engine/custom/` are pruned. A file also listed by another tatemono is kept.
    Files in the inactive stack folder are cleaned the same way after a stack switch.

  **Reference fixture:** [`tatemonos/free-demo/core.tsx`](./tatemonos/free-demo/core.tsx) has three file blocks and nothing else: a plain `index.html` and a `packages/my-lib/src/index.ts` (both land under `engine/custom/free-demo/`), and a `{frontend}/public/robots.txt` that lands in the active web stack. The maintainer reports that `free-demo` has been run and checked, and that it passes.

  **What running it looks like.** `free-demo` has no pages and no backend, so the dev server shows nothing for it and there is nothing to open at the web URL. It only writes its files when the watcher builds it. To see the result, open `engine/custom/free-demo/index.html` directly in a browser.

  **In browser-extension tatemonos**

  `@arkzen:file` also works beside `@arkzen:ext:*` blocks. Its `path` is relative to the WXT extension project; a leading `/` means the same root. To keep extension files scoped to the generated extension and protect the shared WXT project, paths must be inside `public/` or `entrypoints/`. Files in `public/` are included as extension assets; files in `entrypoints/` are processed by WXT.

  - Free files are written after generated extension files. A path that replaces a generated file is reported as a warning.
  - The emitter rebuilds `public/` and `entrypoints/` on every export, so removed or renamed free-file blocks leave no stale output.
  - `.git`, `node_modules`, `.env*`, paths containing `..`, and paths outside those two folders are rejected. Each file is limited to 5 MB.

  **In Godot, Unity and Unreal tatemonos**

  `@arkzen:file` also works next to `@arkzen:godot:*`, `@arkzen:unity:*` and `@arkzen:unreal:*` blocks. The game
  generators handle it (`engine/game/free-files.js`), not the web parser.

  - `path` is relative to the generated game project, for example `scripts/enemy.gd` or
    `Assets/Scripts/Enemy.cs` (Unity) or `Source/<Module>/Enemy.cpp` (Unreal). A leading `/` means the same root. `{frontend}`, `{app}`,
    `{desktop}` and `{backend}` are rejected.
  - Free files are written after everything else is generated, so a free file with the same path
    as a generated file replaces it. `node export.js` lists those as "replaced generated files".
  - Same checks as the web DSL: unique ids and paths, no `..`, no drive letters, no `.git`,
    `node_modules` or `.env*`, 5 MB limit. Nothing is written unless every block is valid, and
    validation runs before any output folder is touched.
  - No cleanup is needed: every export rebuilds the whole output folder, so a deleted block is
    simply not written again.
  - Binary files (sprites, audio) still go through the tatemono's `assets/` folder and the
    `assets` block.
  - Unity creates `.meta` files for new scripts when the project is opened. For a fixed GUID,
    write the `.meta` file yourself with another file block.

  **In package tatemonos**

  `@arkzen:file` also works next to `@arkzen:pkg:*` blocks (Part I, Section 32E). The package builder writes the files INTO the package (`projects/package/<tatemono>/<package-id>/<registry>/`) and the web watcher only checks them and writes nothing, so they never land in `custom/`.

  - `path` is relative to the package folder; `{package}/` and a leading `/` mean the same folder. The other tokens are not available.
  - Optional header keys: `package:` (several packages), `registry:` (one registry or a list), `ship:` (is it inside the published archive).
  - Written after the generator's own files and before the build; a free file with the same path as a generated one replaces it (reported). Manifests (`package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, `pom.xml`, `composer.json`, ...) cannot be replaced.

## PART C - BACKEND - BACKENDS, DATABASE, API, REALTIME, JOBS, MAIL

  _Backend selection and variants (`:php :ts :py :java :cs :go :rs`), tables, API endpoints and custom code, routes, policies, middleware, realtime, events, jobs, notifications, mail and scheduled commands._

## SECTION 1E - BACKENDS & BACKEND VARIANTS

  **The backend is not part of a tatemono.** It is a project setting (`arkzen.json` → `activeBackend`; `react-inertia` forces `laravel-inertia`). The same tatemono file can build on any backend that can read it, but available behavior depends on that engine's implementation. Laravel is the **reference backend**: the shared DSL uses Laravel-style vocabulary (rule strings like `required|string|max:255`, `role:admin`, `policy: true`, and queue/mail/notification blocks), while each backend implements its supported behavior behind the scenes. See Section 1G for the distinction between fixture parity and general feature support.

  **Spring Boot fixture coverage is not the same as engine capability.** The original planned `:java` parity set focused on Tatemono that already had Laravel (`:php`), Express (`:ts`), and FastAPI (`:py`) variants. Shared DSL operations can still be implemented directly by the Spring engine outside that fixture set; for example, it now handles the upload endpoint types used by `upload-test`, even though that Tatemono has no `:java` body variant.

  ### Shared blocks vs variant blocks

  A backend block is **shared** or a **variant**.

  | Kind | Blocks | Rule |
  |------|--------|------|
  | **Shared** (pure config, read by every backend, no suffix) | `meta`, `database:<table>`, `api:<n>`, `routes`, `realtime:<id>`, `events:<id>`, and `notifications:<id>` / `mail:<id>` **with no body** | Write once. Never add a suffix. |
  | **Variant** (contain backend-specific code) | `endpoint`, `handler`, `policy`, `middleware`, `listener`, `jobs`, `console`, and `notifications` / `mail` **with a body** | One block per backend that should run the tatemono. |

  Express and FastAPI consume the shared backend blocks through their runtimes: `database`
  creates the isolated schema, `api` creates Laravel-shaped controllers and routes, `routes`
  creates custom routes, `realtime` maps to Pusher-protocol broadcasting, `events` maps to
  events and listeners, YAML-only `jobs` and `console` create queue/command definitions, and
  YAML-only `mail` / `notifications` create transport classes. Body-bearing blocks use `:php` for Laravel, `:ts` for Express, `:py` for FastAPI, `:java`
  for Spring Boot, `:cs` for ASP.NET Core, `:go` for Go, and `:rs` for Rust where that feature is implemented; the shared YAML header is not discarded
  when the body differs.

  For `jobs` and `console` the YAML header (`queue`, `tries`, `timeout`, `signature`, `description`, `schedule`) is repeated in each variant; only the body differs. A `jobs` / `console` block with **no body** (YAML only) is shared and generates a stub on every backend.

  ### Suffix syntax

  The variant token sits **between the marker and the name**, and the closing tag repeats it:

  ```
  /* @arkzen:middleware:ts:requireJson
  */
  if (!request.isJson()) {
    return response.json({ message: 'Content-Type: application/json is required.' }, 415)
  }
  return next()
  /* @arkzen:middleware:ts:requireJson:end */

  /* @arkzen:middleware:php:requireJson
  */
  return $next($request);
  /* @arkzen:middleware:php:requireJson:end */
  ```

  Tokens: `php` (laravel, laravel-inertia) · `ts` (express) · `py` (fastapi) · `java` (spring-boot) · `cs` (aspnet) · `go` (go) · `rs` (rust). Tag *shape* (A/B/C/D, Section 3D) does not change with the suffix: `endpoint` / `handler` / `policy` / `middleware` / `listener` stay Shape D; `jobs` / `console` / `notifications` / `mail` stay Shape B.

  ```tsx
  /* @arkzen:endpoint:py:stats
  */
  total = await Ticket.count()
  return response.json({'total': total})
  /* @arkzen:endpoint:py:stats:end */
  ```

  Per-backend forms of every block: Sections 8 to 18 show `:php` and `:ts` (this section shows `:py`); Section 1F shows `:java`, `:cs`, `:go` and `:rs`, including one endpoint written in all seven variants. Section 1G says which backends actually execute a body.

  ### How the active backend picks a block

  For each (marker, name):

  1. A block with the **active variant suffix** wins.
  2. Else an **unsuffixed block with a code body** is read as `:php` (compatibility fallback for tatemonos not converted yet; usable only when the active variant is `php`).
  3. Else an **unsuffixed YAML-only block** is shared and usable everywhere.
  4. Else there is **no usable block**: that block is not emitted and the validator reports the tatemono as **inactive on this backend**, e.g. a missing `:py` variant while FastAPI is active. Add the active backend's variant or switch backend.

  Consequences for generating tatemonos:

  - Switching backend does not edit any file. It only changes which variants are read.
  - A tatemono may carry variants for one backend, a few, or all. There is no list of enabled backends to maintain.
  - **Keep code bodies to the minimum.** Prefer shared constructs (custom `routes`, YAML-only `mail` / `notifications`, standard CRUD endpoints, `policy: true` with simple rules) so fewer variants are needed. Every body you write must be written once per backend you want to support.
  - **`:php` is Laravel's form of every code block** (it is what used to be the plain, unsuffixed block). Always write the suffix. An unsuffixed code body is only a compatibility fallback that the engine still reads as `:php` for tatemonos that have not been converted yet.

  Authentication follows the same DSL split: Laravel uses Sanctum session/token middleware,
  while Express and FastAPI use Sanctum-shaped token tables and `auth:sanctum` middleware.
  Backend-specific implementations must preserve the shared request/response behavior.

  ### `:py` bodies (FastAPI)

  Python bodies are async function bodies generated into the FastAPI backend. They can use
  `request`, `response`, generated models, and public helpers imported by `pluff.runtime`.
  Await database/model operations, for example `await Ticket.where('status', 'open').get()`.
  `request.validate({...})` returns validated values and preserves Laravel's 422 error shape.
  Custom endpoint bodies may import standard-library modules as needed. See
  `tatemonos/fastapi-test/core.tsx` for working examples; `tatemonos/ollama-studio/core.tsx`
  shows a Python-only OpenAI-compatible API endpoint.

  FastAPI implements the DSL surface used by Pluff's Laravel builders, including isolated
  SQLite/PostgreSQL schemas, CRUD/auth/policies, queues and schedules, mail/notifications,
  Pusher-protocol realtime, and multipart upload endpoints. Its validation runtime supports
  common Laravel-style rule strings; verify any specific rule in the Python runtime before
  depending on it. Files are exposed through `request.files('field')` as a list of file
  metadata dictionaries (`originalname`, `mimetype`, `size`, `buffer`) and stored with
  `Storage.put(directory, file)`.

  ### `:ts` bodies (Express)

  Bodies are async function bodies. Names in scope: `request`, `response`, every generated model of the tatemono (plus `User` when `auth: true`), `Hash`, `DB`, `abort(status, message)`, `dispatch`, `event`, `broadcast`, `Mail`, `notify`, `Storage`, `Log`, `Command`, `Job`.

  | Block | Signature / what the body is | Notes |
  |-------|-------------------------------|-------|
  | `endpoint:ts:name` | `(request, response)`; return a response | `return response.json({ ... }, status?)` |
  | `handler:ts:name` | `(request, response, ...params)` | route params as `request.route('name')` **or** the `params` array |
  | `middleware:ts:name` | `(request, response, next)` | must `return next()` or return a response |
  | `policy:ts:update` / `policy:ts:delete` | `(user, <model>)` where `<model>` is the lower-camel model name (`ticket`); return boolean | requires `policy: true`; default is owner-or-admin |
  | `listener:ts:Name` | `handle(event)`; payload in `event.data` | no body → generated log stub into `event_log` |
  | `jobs:ts:name` | body of `handle()`; payload in `this.data` | the whole `async handle()` method is also accepted |
  | `console:ts:name` | body of `handle()`; `this.info(...)`; `return Command.SUCCESS` | `signature` + quoted cron `schedule`; the whole method is also accepted |
  | `notifications:ts:name` | body of `toMail(notifiable)`, returns `new MailMessage()...` | only if you need custom mail content; otherwise YAML-only (shared) |

  Model API is Eloquent-like: `Model.create({...})`, `Model.where('col', val)`, `.orWhere`, `.get()`, `.first()`, `.firstOrFail()`, `.findOrFail(id)`, `.count()`, `.paginate(perPage, page)`, `.update({...})`, `.delete()`, `.withTrashed()`, instance `.save()` / `.fill()` / `.delete()`. Request API: `request.input(key, default)`, `request.route(name)`, `request.user()`, `request.isJson()`, `request.bearerToken()`, `await request.validate({ field: 'required|string' })`. Validation errors use Laravel's 422 response shape. Parity is required for validation rules used by Pluff's Laravel builders and DSL; Laravel-only rules outside that surface are not implied.

  Differences from PHP to remember: no `$` prefix, `await` on every DB call, `request.route('name')` is allowed (PHP handlers must use `$params[n]`), and `return response.json(...)` replaces `response()->json(...)`.

  Express mail HTML supports escaped `{{ $value }}` and raw `{!! $value !!}` interpolation, Blade comments, `@if` / `@elseif` / `@else`, and `@foreach` over arrays or objects. Conditions support basic literals, property paths, boolean operators, and comparisons. This is a deliberately bounded subset: it does not execute PHP or support arbitrary Blade directives, components, layouts, or view helpers. Unsupported template behavior must be implemented in a `:ts` mail body or kept Laravel-only.

  ### Express compatibility notes

  - Upload endpoint types (`upload`, `upload_index`, `upload_destroy`, `upload_url`, `fileUrl`) use Multer and the Express storage runtime.
  - `resource` uses a Laravel-shaped JSON projection; `factory` provides `make`, `create`, `createMany`, `count`, and `state`.
  - `command_run`, `job_dispatch`, and `event_fire` use generated command/job/event registries and name matching; custom `:ts` endpoint bodies remain the most explicit option.
  - Realtime uses the Pusher protocol for WebSockets. Generated `/sse` routes are true streaming Server-Sent Events with keep-alive heartbeats; `/sse-poll` remains available for polling clients.
  - Realtime channel authorization reads declared private/presence channel patterns and supports `authenticated` (default), `owner`, and `admin`; `owner` compares the user's ID with a `{placeholder}` in the channel name. Public channels do not use the auth endpoint. Notification `channel_type` supports private, public, and presence broadcast destinations.
  - Express validation includes common Laravel-style rules, including conditional required/accepted/prohibited rules, `distinct`, IPv4/IPv6, string prefixes/suffixes, and decimal precision. Unsupported Laravel rules are not silently equivalent; confirm the runtime implementation before relying on one.
  - `export.js` selects the active backend: Express exports use the Express backend and npm; Laravel/Inertia exports use their Laravel backend and Composer.
  - Express needs `tsx` and the native `better-sqlite3` binding. `start.js` stops with an install hint if either is missing (a likely trouble spot on Termux/ARM64).

  ### FastAPI compatibility notes

  - Select `fastapi` with `node mizumi.js backend fastapi`, then install Python dependencies with `node setup.js --backend fastapi`.
  - `start.js` runs Uvicorn and the Python queue/scheduler worker from `engine/backend/fastapi/.venv`. Realtime WebSockets run inside the FastAPI service; there is no separate Reverb process.
  - FastAPI supports the shared Laravel-style authentication, CRUD, middleware, policies, jobs, schedules, mail, notifications, realtime, and upload builders. Notification inbox routes use the native notification table; declared private/presence channel rules are checked before signing.
  - FastAPI notification `MailMessage` supports `greeting()`, ordered `line()` / `action()` content, and `salutation()`. Python broadcast bodies can exclude the caller with `broadcast_to(channel, event, data, except_socket_id=request.header('X-Socket-ID'))`, matching Laravel's `toOthers()` behavior.
  - FastAPI-ready Tatemono examples with `:py` bodies: `body-endpoint-handler`, `body-mail-notification`, `crud-test`, `dtr-geofencing`, `events-test`, `fastapi-test`, `inventory-management`, `jo-payroll`, `job-test`, `kotoba`, `mail-test`, `middleware-test`, `notification-test`, `ollama-studio` (AI Studio), `queue-flow`, `roles-test`, and `scheduler-test`.
  - Tatemonos with no code bodies, such as `broadcast-test`, carry no variants and are active on every backend. A Tatemono that has bodies only for other variants is inactive on FastAPI; the validator names the missing `:py` block.
  - AI Studio (`tatemonos/ollama-studio/core.tsx`) defaults to Gemini's OpenAI-compatible endpoint (`https://generativelanguage.googleapis.com/v1beta/openai/`) and `gemini-3.6-flash`. Set `PLUFF_AI_API_KEY` to a Gemini API key from Google AI Studio in `engine/backend/fastapi/.env`; do not reuse an OpenAI key or put any key in Tatemono/browser code. Free-tier eligibility and rate limits depend on Google's current account, region, and model limits; HTTP 429 means a quota or rate limit has been reached. Prompts are sent to the configured provider. The endpoint accepts requests only from the local machine; add authentication and rate limiting before exposing it publicly.
  - Exported FastAPI backends create a local `.venv` and install `requirements.txt`. PostgreSQL settings are copied from the configured engine environment; SQLite remains the default.

  * * *

## SECTION 1F - BACKEND BODY REFERENCE (:java :cs :go :rs)

  Sections 8 to 18 show `:php` and `:ts` (Section 1E shows `:py`). This section gives the conventions for the other four variants. Block shapes (Section 3D), YAML headers, closing tags (`:<variant>:<name>:end`) and variant selection (Section 1E) are identical on every backend; only the language of the body and the names in scope change. A body is the inside of a generated method, never a whole class. Never mix languages inside one block, and never use another variant's helper names.

  ### One endpoint in all seven variants

  The api block and the endpoint name are shared. Only the body is written once per backend.

  ```
  /* @arkzen:endpoint:php:ping
  */
  return response()->json(['message' => 'hello']);
  /* @arkzen:endpoint:php:ping:end */

  /* @arkzen:endpoint:ts:ping
  */
  return response.json({ message: 'hello' })
  /* @arkzen:endpoint:ts:ping:end */

  /* @arkzen:endpoint:py:ping
  */
  return response.json({'message': 'hello'})
  /* @arkzen:endpoint:py:ping:end */

  /* @arkzen:endpoint:java:ping
  */
  return response.json(mapOf("message", "hello"));
  /* @arkzen:endpoint:java:ping:end */

  /* @arkzen:endpoint:cs:ping
  */
  return Results.Json(new { message = "hello" });
  /* @arkzen:endpoint:cs:ping:end */

  /* @arkzen:endpoint:go:ping
  */
  return response.JSON(200, map[string]any{"message": "hello"})
  /* @arkzen:endpoint:go:ping:end */

  /* @arkzen:endpoint:rs:ping
  */
  response.json(StatusCode::OK, json!({ "message": "hello" }))
  /* @arkzen:endpoint:rs:ping:end */
  ```

  ### :java bodies (Spring Boot)

  Bodies are compiled into a generated method that may `throws Exception`, with `--release 17`, so avoid Java 19+ APIs (for example virtual-thread executors). Implicit imports: `dev.pluff.runtime.*`, `static dev.pluff.runtime.Support.*` (so `mapOf(...)` and `sqlNow()` work bare), `java.util.*`, `java.math.*`, and the tatemono's generated models. End every body that returns a value with `return`.

  | Block | Names in scope | Returns |
  |---|---|---|
  | `endpoint`, `handler` | `Request request`, `Response response`; handlers also get `List<Object> params` | `Object` |
  | `middleware` | `request`, `response`, `Next next` (call `return next.run();`) | `Object` |
  | `policy` | `Model user`, `Model item` (item may be null) | `boolean` |
  | `jobs` | `this.data` (`Map<String,Object>`) | nothing |
  | `listener` | `Event event` (`event.data` is a `Map<String,Object>`) | nothing |
  | `console` | `this.info(String)` | `Command.SUCCESS` or `Command.FAILURE` |
  | `notifications` | `Model user` | `MailMessage` (`new MailMessage().subject(...).line(...)`) |

  Helpers: `Request` has `all()`, `input(k)`, `input(k, default)`, `validate(Map rules)` (Laravel rule strings, Laravel 422 shape), `user()`, `authUser()`, `route(name)`, `isJson()`, `ip()`. `Response` has `json(body)` and `json(body, status)`. Generated models have static `query()`, `count()`, `all()`, `find(id)`, `findOrFail(id)`, `create(Map)`; instances and the query builder follow the Eloquent-like `Model` and `QueryBuilder`. `mapOf(k, v, ...)` is insertion-ordered and allows null values (`Map.of` does not). `DB.transaction(() -> ...)` runs one transaction per tatemono database and rolls back on exception. `Json.stringify(map)` serializes a payload. Decimal columns come back as strings, so read them with `new BigDecimal(model.str("col"))`.

  ```
  /* @arkzen:policy:java:update
  */
  return item == null || !"archived".equals(item.str("status"));
  /* @arkzen:policy:java:update:end */

  /* @arkzen:listener:java:LogTicket
  */
  EventLog.create(mapOf("event_name", "ticket-created", "payload", Json.stringify(event.data)));
  /* @arkzen:listener:java:LogTicket:end */
  ```

  Jobs, events and the scheduler run in memory: queued work is not durable across restarts, and scheduled commands use an in-process minute-resolution cron. Reference tatemonos: `spring-test`, `spring-ledger`, `queue-flow`, `crud-test`.

  ### :cs bodies (ASP.NET Core)

  Bodies are C# script snippets compiled with Roslyn the first time they are invoked. A compile or runtime error returns HTTP 500 with a server-side diagnostic, so a bad body shows up at the first call, not at build time. Names in scope for `endpoint`, `handler`, and `middleware` scripts: `Context` (the `HttpContext`), `Body` (the JSON request body as a `JsonNode`), `Database`, `RouteValues`, and `user` when the request is authenticated.

  - Return an ASP.NET `IResult` (`Results.Json(obj, statusCode: 422)`). A non-null plain value is serialized as JSON.
  - `middleware` bodies return an `IResult` to stop the request; `return null;` (or returning nothing) continues to the route. There is no `next` delegate.
  - `policy` bodies see `user` and `item` as JSON objects and return `bool`, for example `return item?["status"]?.ToString() != "archived";`. Without a snippet the engine uses owner-column (`user_id`, `owner_id`, `created_by`, `author_id`) or admin-role checks.
  - Raw SQL goes through `ScriptDatabase.QueryAsync`, `ScalarAsync` and `ExecuteAsync` (parameterized ADO.NET, optional `DbTransaction`). Pass parameters as a `Dictionary<string, object?>` keyed `"@name"`. Use the prefixed table name (Section 1G).
  - `TatemonoValidator.ValidateAsync(Body, rules, Database, slug, table, null, Context.RequestAborted)` validates with Laravel rule strings; return the 422 body yourself: `{ message = "The given data was invalid.", errors = ... }`.
  - `jobs`, `console` and `listener` bodies are statements that use the same names (`Database`, `ScriptDatabase`).
  - `notifications` bodies return a `Dictionary<string, object?>` with `["subject"]` and `["lines"]` (a string array).

  ```
  /* @arkzen:middleware:cs:requireJson
  */
  if (!Context.Request.HasJsonContentType())
      return Results.Json(new { message = "Content-Type: application/json is required." }, statusCode: 415);
  return null;
  /* @arkzen:middleware:cs:requireJson:end */
  ```

  Jobs and events run through an in-process queue with retries and timeouts (not durable, queues not isolated). Console bodies can be run manually; cron scheduling is not implemented. Reference tatemonos: `aspnet-test`, `aspnet-ledger`, `crud-test`, `queue-flow`.

  ### :go bodies (Go, Chi)

  The Go backend reads and builds the same Tatemono DSL and supports the shipped Tatemono suite. Backend parity is about the behavior a Tatemono exposes, not whether each engine implements it with the same mechanism. Go generates and type-checks model/module scaffolding and route registrations. General custom endpoint, route-handler, `:go` job, `:go` console, and `:go` listener bodies are interpreted at runtime with generated models and `ctx`; job payloads and console trigger source are available as the `data` map, and listener payloads are available as `event.Data`. Built-in capability endpoints and named Tatemono workflows can instead be implemented by Go engine logic. Middleware and policies have supported engine-defined behavior but are not general body interpretation. Cron schedules invoke the matching console body, while a few legacy YAML-only scheduler commands retain their named fallback. These implementation differences do not by themselves mean a tested Tatemono behaves differently; arbitrary body code is not available for every block kind.

  For interpreted endpoint and route-handler bodies, use the runtime helpers available to the fixtures: `request` (`Input(k)`, `InputOr(k, default)`, `String`, `Int`, `IntOr`, `Float`, `Bool`, `NullableInt`, `QueryInt`, `Only`, `JSON()`, `Route(name)`, `User()`), `response.JSON(status, value)` and `response.Error(status, message)`, `ctx`, generated models with typed fields (`Ticket.Create(ctx, map[string]any{...})`, `Queue.FindOrFail(ctx, id)`, `Ticket.Query().Where(...).Count(ctx)`, `queue.Prefix`), and `database.Insert(table, map)` / `database.Query(...)`. Return a response value from each interpreted handler.

  Reference tatemonos: `go-backend-test`, `go-concurrency-lab`, `body-endpoint-handler`, `queue-flow`.

  ### :rs bodies (Rust, Axum)

  Endpoint and handler bodies are base64-decoded from the build payload into `storage/arkzen-modules/generated/<n>.rs` and compiled. Run the backend through `node start.js`: it debounces compilation until module builds settle, then restarts once to load the handlers. A compiler error is logged and the running process stays up.

  Names in scope for `endpoint` and `handler` bodies: `request` (`json_object()?` returns a `Map<String, Value>`, `body()`, `path()`, `query()`, `user()` as an `Option` when the tatemono uses auth), `database`, `response`. Available imports: `serde_json::{json, Map, Value}` and `StatusCode`.

  - `database.query(sql)`, `database.query_params(sql, Vec<Value>)`, `database.query_column(sql)`, `database.query_column_params(...)`, `database.execute(sql, params)`, `database.query_row(sql)` (returns a tuple of three `i64`), and `database.insert(table, json!({...}))`. All return `Result`, so use `?`.
  - `response.json(StatusCode::OK, json!({...}))` builds the response; `response.validation_error(message)` builds a 422 whose `errors` is an array of messages, not Laravel's keyed object. `utc_now_rfc3339()` gives a timestamp. `ValidationError::required(field)` builds a missing-field error.
  - A body ends with its response as a tail expression (no `return`, no trailing semicolon), or uses `?` for early exits.

  ```
  /* @arkzen:endpoint:rs:stats
  */
  let (total, passed, failed) = database.query_row(
      "SELECT COUNT(*), SUM(CASE WHEN ok THEN 1 ELSE 0 END), SUM(CASE WHEN NOT ok THEN 1 ELSE 0 END) FROM probe_results",
  )?;
  response.json(StatusCode::OK, json!({ "total": total, "passed": passed, "failed": failed }))
  /* @arkzen:endpoint:rs:stats:end */
  ```

  Rust compiles `endpoint:rs`, `handler:rs`, executable `jobs:rs`, and executable `console:rs` source bodies into generated module code; declared `listener:rs` bodies are also generated and run when their event is fired. Job bodies receive `request.body()["data"]`; console bodies receive `request.body()["triggered_by"]`. These bodies can use the generated `database` and `response` helpers. `module:rs` source is compiled alongside those bodies. The background scheduler runs executable console bodies matching five-field numeric cron schedules in UTC, with wildcard, list, range, and step fields; missed runs are not replayed after downtime. Pending database-queue rows are retried at startup, with at-least-once semantics if a process stops after job effects but before the row is removed. Middleware snippets and policy snippets are not implemented as general Rust bodies, and comment-only job placeholders retain the limited `job-test` emulation. The engine's supported middleware and named workflows can still provide the behavior used by tested Tatemono fixtures.

  **The Rust-only module block.** A tatemono may carry at most one `@arkzen:module:rs` block (Shape D: `*/` alone on the next line, closed by `/* @arkzen:module:rs:end */`). Its Rust source is compiled into the tatemono's module next to the endpoint and handler bodies, for shared helper functions or tests. A second block, or a missing end marker, stops the build with an error. It is read only when the active backend is `rust`.

  ```
  /* @arkzen:module:rs
  */
  fn clamp_position(value: i64) -> i64 { value.max(1) }
  /* @arkzen:module:rs:end */
  ```

  Reference tatemonos: `rust-backend-test`, `body-endpoint-handler`, `queue-flow` (has a module block), `kotoba`.

  ### Mail template placeholders per backend

  `mail` blocks with a body are variants, and each backend renders its own placeholder syntax. YAML-only mail blocks avoid the difference entirely.

  | Variant | Placeholder for the `username` field |
  |---|---|
  | `:php` | `{{ $username }}` (Blade) |
  | `:ts`, `:py` | `{{ $username }}`, `{{ username }}`, and raw `{!! username !!}` |
  | `:java` | `{{ username }}`, `{{ $username }}` (escaped), and raw `{!! username !!}` |
  | `:cs` | `{{ $username }}` |
  | `:go` | `{{ index . "username" }}` (Go `html/template` syntax) |
  | `:rs` | `{{ $username }}` (HTML-escaped) |

  * * *

## SECTION 1G - EXECUTION MODEL, CAPABILITY MATRIX & TARGETING RULES

  ### How backends implement body-bearing blocks

  | Backend | Variant | What happens to a custom body |
  |---|---|---|
  | `laravel`, `laravel-inertia` | `:php` | Generated into PHP classes and run. |
  | `express` | `:ts` | Bundled with esbuild and hot-swapped. Syntax errors fail the build. |
  | `fastapi` | `:py` | Generated into the Python backend and run. |
  | `spring-boot` | `:java` | Compiled to Java by the engine and hot-loaded. Runs every body kind (endpoint, handler, middleware, policy, jobs, listener, console, notifications). |
  | `aspnet` | `:cs` | Roslyn script, compiled on first call. Errors become HTTP 500. |
  | `go` | `:go` | Endpoint, custom-route handler, job, and console bodies are interpreted with generated models and `ctx`; job payload and console trigger source are available as `data`. Middleware, policies and listeners follow narrower engine-supported implementations. |
  | `rust` | `:rs` | Endpoint, custom-route handler, executable job, and manual/scheduled console bodies are compiled from the Tatemono into generated Rust. Job payload is available in `request.body()["data"]`, console trigger source in `request.body()["triggered_by"]`. Declared listener bodies and `module:rs` are also compiled. Middleware and policies still lack general body execution. |

  ### Capability matrix

  Validation rules are checked by the shared vectors in `engine/backend/conformance/` (177 cases, all seven backends run them). `role:a,b` returns 403 "Forbidden. Insufficient role." on every backend.

  This matrix describes the runtime mechanisms and generality of support, not whether a shipped Tatemono fixture passes. Behavioral parity means the Tatemono has the same expected behavior; engines may implement it with generated code, interpretation, built-ins or named workflows. The maintainer reports that all shipped Tatemono fixtures have been run on Go and Rust with the same behavior as the other backends. That test coverage does not guarantee arbitrary, untested combinations of DSL features. For a specific feature, check `engine/backend/<name>/README.md`; "named" means engine support for declared workflows, not general execution of arbitrary source bodies.

  | Feature | laravel | express | fastapi | spring-boot | aspnet | go | rust |
  |---|---|---|---|---|---|---|---|
  | Endpoint / custom-route bodies | generated | bundled | generated | compiled | interpreted | interpreted, with built-in operation overrides | generated and compiled |
  | Listener bodies | generated | bundled | generated | compiled | interpreted | interpreted with `event.Data` | generated and compiled |
  | Middleware / policy bodies | yes | yes | yes | yes | yes | supported middleware and restricted policy expressions | no general body execution; limited engine support |
  | SQLite and PostgreSQL | yes | yes | yes | yes (PostgreSQL untested) | yes | yes | yes |
  | Token auth (`auth: true`) | yes | yes | yes | yes | yes | yes | yes |
  | `roles-test` role workflows | yes | yes | yes | yes | yes | yes (engine-supported workflow) | yes (engine-supported workflow) |
  | Generic `role:` middleware | yes | yes | yes | yes | yes | yes | yes |
  | Jobs and queue | worker | worker | worker | in memory, not durable | in process, not durable | database queue with interpreted `:go` job bodies | generated `:rs` job bodies; pending rows retried at startup (at-least-once) |
  | Cron scheduler | yes | yes (`npm run queue`) | yes | in process, per minute | not implemented | supported console schedules, per minute | supported console schedules, per minute (UTC; missed runs not replayed) |
  | Realtime | Reverb | Pusher protocol | Pusher protocol | Pusher compatible | Pusher compatible hub | Pusher protocol | Pusher protocol |
  | Uploads | yes | yes (Multer) | yes (multipart) | yes (multipart) | yes (multipart) | yes (multipart) | yes (multipart) |
  | Mail | yes | yes | yes | yes (log or SMTP) | yes (log or SMTP) | yes (log or SMTP) | yes (log or SMTP) |
  | Notifications | database, mail, broadcast; notification-test inbox | database, mail, broadcast; notification-test inbox | database, mail, broadcast; notification-test inbox | database, mail, broadcast; notification-test inbox | database, mail, broadcast; notification-test inbox | named notification-test workflow (database/mail/broadcast + inbox); body-mail-notification is email-only | named notification-test workflow (database/mail/broadcast + inbox) |

  Mail uses the `log` mailer by default on every non-Laravel backend; set `MAIL_MAILER=smtp` with the `MAIL_*` variables to deliver. Go and Rust realtime listens on `REVERB_PORT` (default 8080).

  Notification delivery supports the database, mail, and broadcast channels shown above; "all channels" would overstate the engine's built-in support. Inbox operations are provided by the notification-test workflow/API, not automatically added to every Tatemono. Go and Rust implement that fixture as named engine workflows rather than general notification-body execution; Go's separate `body-mail-notification` workflow sends email only.

  All seven backends implement the shared `upload`, `upload_index`, `upload_destroy`, and `upload_url` endpoint types. Physical storage roots are backend-specific and are not portable between engines. Use `upload_url` for downloads and the returned image URL, when present, for previews.

  ### Table names in raw SQL

  Physical table naming depends on the backend. Go and Rust isolate each tatemono in its own database and use the declared table name directly; their helpers and fixtures therefore use bare names such as `probe_results`. Other engines may prefix physical table names; for example, `:cs` raw SQL uses `body_endpoint_handler_probe_results`. Generated models often hide this difference. The migration builder uses the `foreign:` value literally as the target table name, so set it to the physical name required by the active backend. Do not assume one table prefix applies to every backend.

  ### What to generate

  1. Find the active backend first (`node mizumi.js stack`, or `activeBackend` in `arkzen.json`), or ask. Write code bodies for that backend's variant.
  2. If the backend is unknown, write only shared constructs: standard CRUD `api` blocks, `auth: true`, `policy: true` with default rules, `routes` without bodies, YAML-only `mail`, `notifications`, `jobs` and `console`. That tatemono is active on all seven backends. Add variants only for backends the person names.
  3. Every body you write is written once per backend you target. Keep bodies minimal, and prefer a shared construct to a body.
  4. When converting an existing tatemono to another backend, copy its shared blocks unchanged and translate only the body blocks. Do not change the `api`, `routes`, `database` or `realtime` blocks to suit one backend.
  5. A tatemono with no usable variant for the active backend is inactive on it. Report that, name the missing `:<variant>` block, and add it or switch backend instead of editing shared blocks.

  * * *

## SECTION 7 - @arkzen:database

  **One block = one table. Only the dict format is parsed.** (The older multi-table `tables:` array format is NOT parsed - a block without `table:` is silently skipped.) Declare as many `@arkzen:database:<identifier>` blocks as you need.

  ```
  /* @arkzen:database:products
  table: products                  # plural snake_case; REQUIRED
  timestamps: true                 # default true
  softDeletes: false               # default false
  columns:                         # REQUIRED
    id:
      type: integer
      primary: true
      autoIncrement: true          # primary + autoIncrement → $table->id()
    name:
      type: string
      length: 255
      nullable: false
    price:
      type: decimal
      precision: 8
      scale: 2
    status:
      type: string
      default: active
    category_id:
      type: foreignId
      foreign: my_app_categories.id   # see Section 7D
      nullable: false
      onDelete: cascade            # default cascade
  indexes:
    - { columns: [status, category_id], unique: false }
  seeder:
    count: 3
    data:
      - name: "Product One"
        price: "99.99"
        status: active
  */
  ```

  **Valid column types:** `integer, bigInteger, string, text, longText, decimal, float, boolean, date, datetime, timestamp, json, uuid`, plus the marker `foreignId` used together with `foreign:`.

  **Column keys:** `type, length, nullable, default, unique, primary, autoIncrement, foreign, onDelete, precision, scale, unsigned`.

  **`type: enum` is NOT supported.** Validation rejects it, and schema generators now fail explicitly instead of silently coercing it to a string. `values:` is not a database type declaration. Use `type: string` and enforce allowed values with endpoint validation (`in:active,inactive`).

  `uuid` + `primary: true` → UUID primary key.

  **Updating a table:** schema sync adds missing columns where supported; it never alters or drops existing columns automatically. Laravel, Express, FastAPI, Spring Boot, Go, Rust, and ASP.NET report undeclared columns and retain them to avoid data loss. For changed column types/options or removals, write and review a manual migration with a database backup; do not delete the database file as a shortcut.

## ⚠️ SECTION 7B - RELATIONSHIPS

  Engine auto-generates `belongsTo` / `hasMany` from `foreign:` columns. Never write them by hand. Migrations are topologically sorted by foreign-key dependencies (parents first); circular dependencies are an error.

## ⚠️ SECTION 7C - SEEDERS

  Seed data follows the data and content rules in Section 2D (real-looking entries, no generic placeholder names).

  Seed parents only when children can reference known ids. Do not seed a child table whose `foreignId` points at rows that may not exist yet. Tables created at runtime (tickets, orders, logs) normally need **no seeder**.

## ⚠️ SECTION 7D - PHYSICAL TABLE NAMES & `foreign:` (BACKEND-SPECIFIC)

  Physical table naming depends on the active backend. Go and Rust use an isolated database per tatemono and create tables with the declared name (for example, `tickets`); they do not require a tatemono slug prefix. Some other engines prefix physical table names (for example, `queue-flow` + `tickets` → `queue_flow_tickets`). Models stay unprefixed (`Ticket`). The migration builder uses the `foreign:` value **literally** as the real table name, so use the physical target table name for the active backend:

  ```yaml
  # ✅ On a backend that prefixes tables, use the physical prefixed table name
  queue_id:
    type: foreignId
    foreign: queue_flow_queues.id
  ```

  For Go/Rust, use the declared physical table name. See "Known engine quirks" about `dtr-geofencing` and automatic relationship methods.

  * * *

## SECTION 8 - @arkzen:api

  ```
  /* @arkzen:api:products
  model: Product                   # REQUIRED, PascalCase, matches table (Product ↔ products)
  controller: ProductController    # REQUIRED, must end with "Controller", unique per tatemono
  prefix: /api/my-app/products     # REQUIRED, must start with /api/
  middleware: []                   # e.g. [auth] or [auth, role:admin] or custom [requireJson]
  resource: true                   # generate API Resource class
  policy: false                    # true → PolicyBuilder + $this->authorize() wiring
  factory: false
  endpoints:
    index:
      method: GET
      route: /
      description: List products   # description REQUIRED on every endpoint
      query:
        search: string
        per_page: integer|default:15
      response:
        type: paginated
    store:
      method: POST
      route: /
      description: Create a product
      validation:
        name: required|string|max:255
      response:
        type: single
    show:    { method: GET,    route: /{id}, description: Get a product,    response: { type: single } }
    update:  { method: PUT,    route: /{id}, description: Update a product, validation: { name: sometimes|string }, response: { type: single } }
    destroy:
      method: DELETE
      route: /{id}
      description: Delete a product
      response:
        type: message
        value: Product deleted
  */
  ```

  **Response types:** `paginated`, `collection`, `array` (index only; plain list), `single`, `message` (with `value:`). Optional `resource:` name.

  **Standard method names** map to generated CRUD: `index`, `show`, `store`, `update`, `destroy`. **Any other endpoint name** is a *custom method* - it gets a stub unless you provide an `@arkzen:endpoint:<name>` body.

  ### Special endpoint `type:` values (set on the endpoint, next to `method`)

  | Endpoint name | `type:`                | Generates |
  |---------------|------------------------|-----------|
  | `index`       | `upload_index`         | list uploaded files |
  | `store`       | `upload`               | multipart upload (validation `files: required|array`, `files.*: file|max:10240`) |
  | `destroy`     | `upload_destroy`       | delete record + file |
  | `fileUrl`     | `upload_url`           | public/download URL for a file |
  | `store`       | `broadcast`            | save then `broadcast()` on the realtime channel (also drives the Lynx SSE bridge) |
  | `store`       | `mail_send`            | send a `@arkzen:mail` mailable; declare `mail`, `to`, optional `data` in `validation:` |
  | `store`       | `notification_trigger` | `$user->notify()` a `@arkzen:notifications` class; declare `notification` in `validation:` |
  | `store`/`run` | `command_run`          | run a command declared in the current Tatemono |
  | `store`       | `job_dispatch`         | dispatch a job declared in the current Tatemono |
  | `store`       | `event_fire`           | fire an event declared in the current Tatemono |

  These endpoint types use declared names on Laravel, Laravel Inertia, Express, FastAPI, Spring Boot, and ASP.NET. Go and Rust have narrower emulation support; check Section 8 before relying on them for application-specific commands, jobs, or events.

  ### Role endpoint names (generate role-specific methods)

  `me`, `adminOnly`, `userOnly`, `promote`, `demote` - used with `auth: true` and role middleware (see `roles-test`).

  **Backend notes (Section 8):** the `api` block is shared: validation rule strings, `role:` middleware, `policy: true`, `response.type` and the standard CRUD methods behave the same on Laravel and Express. Only the *bodies* (`endpoint`, `policy`, `middleware`) are variants. Express provides custom runtime equivalents for uploads, resources, factories, command/job/event dispatch, mail, notifications, and realtime.

  * * *

## SECTION 9 - @arkzen:routes (custom routes, no model needed)

  ```
  /* @arkzen:routes
  controller: QueueController
  middleware: []
  routes:
    - method: POST
      route: /api/my-app/join
      handler: join_queue
    - method: GET
      route: /api/my-app/status/{queue_id}
      handler: queue_status
  */
  ```

  Multiple `@arkzen:routes` blocks allowed (one controller each). Controller defaults to `CustomController`. Route params arrive as `$params[0]`, `$params[1]`, … in handler bodies (**not** `$request->route('name')`).

  **Backend notes:** the `routes` block is shared. In `:ts` handlers the route params are available as `request.route('name')` or the `params` array (see 9B for the PHP `$params[n]` form). Other variants: `:java` handlers receive `List<Object> params` and `request.route(name)`, `:cs` reads `RouteValues`, `:go` reads `request.Route(...)` (Section 1F).

## ⚠️ SECTION 9B - @arkzen:handler:php:name / @arkzen:handler:ts:name

  Body for a route entry: `:php` for Laravel, `:ts` for Express. Shape D (`*/` on the next line).

  ```
  /* @arkzen:handler:php:join_queue
  */
  $queueId = $request->input('queue_id');
  $ticket = \App\Models\Arkzen\MyApp\Ticket::create([...]);
  return response()->json(['ticket' => $ticket]);
  /* @arkzen:handler:php:join_queue:end */
  ```

  Models live at `\App\Models\Arkzen\{SlugNamespace}\{Model}` (slug PascalCased: `queue-flow` → `QueueFlow`).

  | Scenario                                          | Use                     |
  |---------------------------------------------------|-------------------------|
  | Custom logic inside an `@arkzen:api` method       | `@arkzen:endpoint:php:name` (Laravel) / `@arkzen:endpoint:ts:name` (Express) |
  | Body for an `@arkzen:routes` entry                | `@arkzen:handler:php:name` (Laravel) / `@arkzen:handler:ts:name` (Express) |

  **Per-backend forms:** `@arkzen:handler:php:name` (Laravel, above) and `@arkzen:handler:ts:name` (Express). Express example:

  ```
  /* @arkzen:handler:ts:probe
  */
  return response.json({ probe: request.route('name'), params, at: 'express' })
  /* @arkzen:handler:ts:probe:end */
  ```

## SECTION 9C - @arkzen:policy:php:method / @arkzen:policy:ts:method

  Requires `policy: true` on the api. Supported methods: `update`, `delete`. Body has `$user` and the model instance (named after the model, e.g. `$item`/`$product` - see `crud-test`).

  ```
  /* @arkzen:policy:php:update
  */
  if ($item->status === 'archived') { return false; }
  return true;
  /* @arkzen:policy:php:update:end */
  ```

  **Per-backend forms:** `@arkzen:policy:php:update` / `@arkzen:policy:ts:update`. Express example (body receives `user` and the lower-camel model, e.g. `ticket`):

  ```
  /* @arkzen:policy:ts:delete
  */
  return user?.role === 'admin'
  /* @arkzen:policy:ts:delete:end */
  ```

## SECTION 10 - @arkzen:middleware:php:name / @arkzen:middleware:ts:name

  Declare in `middleware: [name]` on an api/routes block; the body becomes `handle()`. The alias is registered automatically. Include `return $next($request);`.

  ```
  /* @arkzen:middleware:php:requireJson
  */
  if (!$request->isJson()) {
      return response()->json(['message' => 'Content-Type: application/json required'], 415);
  }
  return $next($request);
  /* @arkzen:middleware:php:requireJson:end */
  ```

  **Per-backend forms:** `@arkzen:middleware:php:name` / `@arkzen:middleware:ts:name` (Section 1E has the paired example). The alias in `middleware: [name]` is registered on every backend.

## SECTION 18 - @arkzen:endpoint:php:name / @arkzen:endpoint:ts:name

  Body for an `@arkzen:api` method (the method name must exist in the api block).

  ```
  /* @arkzen:endpoint:php:index
  */
  $query = \App\Models\Arkzen\MyApp\Item::query()->orderBy('created_at', 'desc');
  return response()->json($query->paginate($request->get('per_page', 15)));
  /* @arkzen:endpoint:php:index:end */
  ```

  **Per-backend forms:** `@arkzen:endpoint:php:name` / `@arkzen:endpoint:ts:name`. Express example:

  ```
  /* @arkzen:endpoint:ts:stats
  */
  const total = await Ticket.count()
  const open = await Ticket.where('status', 'open').count()
  return response.json({ total, open, closed: total - open, by: request.user().email })
  /* @arkzen:endpoint:ts:stats:end */
  ```

  **Custom body on the standard CRUD names.** A body on `index`, `show`, `update` or `destroy` (and `store` on Laravel) replaces the generated default on every backend, so a scoped list (for example only the signed-in user's rows) can be written as the `index` body; no custom name is needed. On Express and Laravel the generated policy check is skipped when you supply a body, so enforce access in your own code. On Express, `show`, `update` and `destroy` bodies load the record themselves (`request.route('id')`); on Laravel the route-bound model is passed in as `$<modelName>` (for example `$ticket`).

  * * *

## ⚠️ SECTION 11 - @arkzen:realtime:identifier (Reverb)

  Two uses, decided by the `channel:` key. Always close with `:end`.

  ```
  # 1) Channel registration (NO channel: key) → channels.php
  /* @arkzen:realtime:my-app.{id}
  type: private
  */
  /* @arkzen:realtime:my-app.{id}:end */

  /* @arkzen:realtime:queue-flow-public
  type: public
  */
  /* @arkzen:realtime:queue-flow-public:end */

  # 2) Broadcast event (HAS channel: key) → ShouldBroadcast class
  /* @arkzen:realtime:queue-updated
  channel: queue-flow.{queueId}
  type: public
  */
  /* @arkzen:realtime:queue-updated:end */
  ```

  Fire from PHP (handlers / endpoints / listeners):

  ```php
  broadcast(new \App\Events\Arkzen\QueueFlow\Broadcast\QueueUpdated([...]))->toOthers();
  // namespace: \App\Events\Arkzen\{SlugNamespace}\Broadcast\{ClassName}
  ```

  Private channels with `{id}` generate events that take a user id and build the channel name dynamically.

  **Lynx bridge:** Lynx has no WebSocket. When a tatemono has realtime blocks **and** an api endpoint with `type: broadcast`, the engine also generates `SseController` + `GET /api/{slug}/sse/{channelType}` for Lynx. Web/Expo keep using Reverb.

  **Backend notes:** `realtime` blocks are shared (pure config); Express serves a Pusher-protocol realtime server (public / private / presence) instead of Reverb, and the browser-side client setup does not change. The `broadcast(new \App\Events\...)` call shown above is PHP; on Express use `broadcast(...)` with the generated broadcast event from a `:ts` body.

## SECTION 12 - @arkzen:events:identifier

  YAML in the opening comment; `listeners:` names the listener classes. Close with `:end`. No body.

  ```
  /* @arkzen:events:user-signed-up
  listeners: [SendWelcomeEmail, UpdateUserStats]
  */
  /* @arkzen:events:user-signed-up:end */
  ```

  Event class: `\App\Events\Arkzen\{SlugNs}\{StudlyName}` (e.g. `UserSignedUp`). Fire with `event(new \App\Events\Arkzen\EventsTest\UserSignedUp($payload));`.

  **Backend notes:** `events` blocks are shared. Event firing in a body is backend-specific (`event(new ...)` in PHP, the runtime's `event(...)` in `:ts`).

## SECTION 13 - @arkzen:listener:php:Name / @arkzen:listener:ts:Name (singular!)

  Body of the listener's `handle($event)` - **only the method body**, not a class. Shape D. If no body is given the engine generates a log-and-record stub (it inserts into the tatemono's `event_log` table).

  ```
  /* @arkzen:listener:php:SendWelcomeEmail
  */
  \Mail::to($event->data['email'] ?? '')->send(new \App\Mail\Arkzen\MyApp\WelcomeMail($event->data));
  /* @arkzen:listener:php:SendWelcomeEmail:end */
  ```

  > Legacy: `events-test` also contains plural `@arkzen:listeners:Name */ class ... { }` blocks with full PHP classes. These legacy full-class blocks are not converted into generated `handle()` method bodies; write a singular `@arkzen:listener:` body for new listener logic.

  **Per-backend forms:** `@arkzen:listener:php:Name` / `@arkzen:listener:ts:Name`. Express example:

  ```
  /* @arkzen:listener:ts:LogTicket
  */
  await EventLog.create({ event_name: 'ticket-created', listener: 'LogTicket', payload: JSON.stringify(event.data) })
  /* @arkzen:listener:ts:LogTicket:end */
  ```

## SECTION 14 - @arkzen:jobs:identifier (shared) / @arkzen:jobs:php:identifier / @arkzen:jobs:ts:identifier

  YAML (`queue`, `tries`, `timeout`) inside the opening comment; the body is the **whole `handle()` method**. Close with `:end`. Queue worker is started by `start.js`.

  ```
  /* @arkzen:jobs:php:process-data
  queue: default
  tries: 3
  timeout: 60
  */
  public function handle(): void
  {
      \App\Models\Arkzen\MyApp\Result::create(['status' => 'done']);
  }
  /* @arkzen:jobs:php:process-data:end */
  ```

  Job class namespace: `\App\Jobs\Arkzen\{SlugNs}\{Studly}Job` (e.g. `ProcessDataJob`). Dispatch from your own endpoint: `dispatch(new \App\Jobs\Arkzen\MyApp\ProcessDataJob());`.

  **Per-backend forms:** `@arkzen:jobs:php:name` (body = the whole `handle()` method, as above) / `@arkzen:jobs:ts:name` (body = the statements of `handle()`; the whole method is also accepted). Repeat `queue` / `tries` / `timeout` in each variant. Express example:

  ```
  /* @arkzen:jobs:ts:record-result
  queue: default
  tries: 2
  timeout: 20
  */
  const mode = this.data?.mode ?? 'default'
  await JobResult.create({ job_name: 'record-result', status: 'completed:' + mode })
  /* @arkzen:jobs:ts:record-result:end */
  ```

  A YAML-only `jobs` block (no body) is shared and generates a stub on every backend. Express runs jobs with `npm run queue` (started automatically by `start.js`).

## SECTION 15 - @arkzen:notifications:identifier (shared; `:php` / `:ts` only with a body)

  YAML inside the opening comment. Close with `:end`. Optional PHP body between `*/` and `:end` replaces the generated `toMail()` body.

  ```
  /* @arkzen:notifications:mail-ping
  channels: [mail]                 # database | mail | broadcast (combine freely)
  message: "This is a test mail notification"
  subject: "Mail Ping"
  */
  /* @arkzen:notifications:mail-ping:end */

  /* @arkzen:notifications:broadcast-ping
  channels: [broadcast, database]
  channel_type: private            # private | public
  message: "Real-time notification!"
  subject: "Broadcast Ping"
  */
  /* @arkzen:notifications:broadcast-ping:end */
  ```

  Class: `\App\Notifications\Arkzen\{SlugNs}\{Studly}Notification`. Requires `auth: true` for private/user notifications. Trigger via an api endpoint with `type: notification_trigger`.

  **Backend notes:** with **no body** a `notifications` block is shared (Express supports the `database`, `mail` and `broadcast` channels). A body makes it a variant: `:php` replaces `toMail()`; on Express use `@arkzen:notifications:ts:name` with a `toMail(notifiable)` body returning `new MailMessage().subject(...).line(...)`.

## SECTION 16 - @arkzen:mail:identifier (shared; `:php` / `:ts` / `:py` / `:java` / `:cs` / `:go` / `:rs` bodies)

  YAML inside the opening comment (`subject`, `data:` = field → type). Close with `:end`. Optional Blade/HTML body between `*/` and `:end` becomes the email view.

  ```
  /* @arkzen:mail:php:welcome-mail
  subject: "Welcome to My App"
  data:
    username: string
    app_name: string
  */
  <h1>Welcome, {{ $username }}!</h1>
  <p>Thanks for joining {{ $app_name }}.</p>
  /* @arkzen:mail:php:welcome-mail:end */
  ```

  Class: `\App\Mail\Arkzen\{SlugNs}\{Studly}Mail` (`welcome-mail` → `WelcomeMailMail`: the engine appends `Mail` to the studly name - keep identifiers short, e.g. `welcome`). Trigger via an api endpoint with `type: mail_send`.

  **Backend notes:** with **no body** a `mail` block is shared and gets a generated template. A Blade/HTML body makes it a variant. Express, FastAPI, and Spring Boot render `{{ var }}`, `{{ $var }}`, and `{!! var !!}` placeholders; Spring Boot escapes the double-brace forms. Spring Boot supports the `mail_send` endpoint and logs delivery by default; SMTP delivery requires `MAIL_MAILER=smtp` and SMTP environment settings. To stay shared on every backend, keep mail YAML-only unless you need custom markup.

## SECTION 17 - @arkzen:console:identifier (shared) / @arkzen:console:php:identifier / @arkzen:console:ts:identifier (Artisan + scheduler)

  YAML (`signature`, `description`, `schedule`) in the opening comment; body is the **whole `handle(): int` method**. `schedule` is a quoted cron string and is auto-registered with the scheduler. Close with `:end`.

  ```
  /* @arkzen:console:php:cleanup-temp
  signature: my-app:cleanup-temp
  description: Deletes temporary files older than 24h
  schedule: '0 * * * *'
  */
  public function handle(): int
  {
      $this->info('[my-app] cleanup running');
      \Storage::deleteDirectory('temp');
      return Command::SUCCESS;
  }
  /* @arkzen:console:php:cleanup-temp:end */
  ```

  `signature` defaults to `{slug}:{name}`. Do **not** use `command:` (v10 doc was wrong).

  **Per-backend forms:** `@arkzen:console:php:name` (body = the whole `handle(): int` method, as above) / `@arkzen:console:ts:name` (body = the statements of `handle()`; the whole method is also accepted). Repeat `signature`, `description` and `schedule` in each variant. Express example:

  ```
  /* @arkzen:console:ts:ping
  signature: express-test:ping
  description: Writes a job_results row
  schedule: '* * * * *'
  */
  await JobResult.create({ job_name: 'ping', status: 'ran' })
  this.info('[express-test] ping done')
  return Command.SUCCESS
  /* @arkzen:console:ts:ping:end */
  ```

  Express runs schedules from `npm run queue` and manual commands via `npm run pluff -- <signature>`.

  * * *

## PART D - WEB FRONTEND - LAYOUTS, PAGES, STYLES, COMPONENTS

  _Web blocks: layouts, styles, pages, error pages, components, animation, scripts, assets, imports and data fetching._

## SECTION 19 - @arkzen:web:layout:name

  Custom named layout wrapper for web pages.

  ```
  /* @arkzen:web:layout:app */

  'use client'

  import React from 'react'
  import { useArkzenRouter, useArkzenPathname } from '@/arkzen/core/adapters/router'
  import { Home, Settings } from 'lucide-react'

  export const AppLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const router   = useArkzenRouter()
    const pathname = useArkzenPathname()
    return <div style={{ minHeight: '100vh' }}><main>{children}</main></div>
  }

  /* @arkzen:web:layout:app:end */
  ```

  **Rules:** export `<PascalName>Layout` (`app` → `AppLayout`); `'use client'` required; use `useArkzenRouter()` / `useArkzenPathname()` (never stack-specific routers); a layout cannot import from `web:components`.

  ### Layout nesting

  A layout may declare `parent:` (Shape B - YAML inside the opening comment, then `*/`):

  ```
  /* @arkzen:web:layout:panel
  parent: shell
  */

  'use client'
  import React from 'react'
  export const PanelLayout = ({ children }: { children: React.ReactNode }) => <div className="flex">{children}</div>

  /* @arkzen:web:layout:panel:end */
  ```

  The engine walks parent links outermost → innermost (`shell > panel > modal`), and throws on cycles.

  **Page layout declarations** (line directly after the page opener):

  | Declaration            | Meaning |
  |------------------------|---------|
  | `layout:app`           | custom layout `app` (plus its parent chain) |
  | `layout:guest` / `layout:auth` | built-in guards (compat) |
  | `layout:+auth`         | auth guard, no custom layout |
  | `layout:+guest`        | guest guard, no custom layout |
  | `layout:+auth:panel`   | auth guard + custom layout chain `panel` |
  | `layout:+guest:shell`  | guest guard + custom layout chain `shell` |

  Only ONE chained name is allowed after the guard (`+auth:panel`, not `+auth:a:b`). A page with no layout line defaults to `guest`. Using an undefined layout name is an error. See `layout-test` for every combination.

  * * *

## SECTION 20 - @arkzen:web:style & @arkzen:web:style:Name

  Global stylesheet and per-component **CSS Modules**. Can appear before or after components (or be omitted entirely).

  ```
  /* @arkzen:web:style */
  .my-btn { transition: all .3s ease; }
  @keyframes shimmer { 0% { background-position: 200% 0 } 100% { background-position: -200% 0 } }
  /* @arkzen:web:style:end */

  /* @arkzen:web:style:ProductCard */
  .card { border-radius: 12px; }
  /* @arkzen:web:style:ProductCard:end */
  ```

  Inside CSS (not inline-style objects) use real CSS property names (`background-position`, not `backgroundPosition`).

  * * *

## SECTION 21 - @arkzen:web:page:name

  ```
  /* @arkzen:web:page:dashboard */
  /* @arkzen:web:page:layout:+auth */

  const DashboardPage = () => {
    const [data, setData] = useState(null)
    return <div>...</div>
  }

  /* @arkzen:web:page:dashboard:end */
  ```

  - Opening tag with `*/` on the same line; layout declaration on the NEXT line
  - The Next.js generator collects and relocates page imports, strips `'use client'`, and removes a simple `export default ComponentName` line before generating its own page export. Referenced non-React imports from `web:components` can also be forwarded. Keep page code self-contained apart from generated imports for declared shared components, hooks, constants, types, and utilities; do not rely on declarations sharing a lexical scope across blocks.
  - Put page-only dependencies in the page block. Imports declared in component blocks are available to generated components and may be forwarded to a page when the page references an imported identifier.
  - Define the page as a PascalCase `const` whose name ends in `Page` (for example, `IndexPage`). The generator looks for that shape; if it does not find one, it falls back to `<PageName>Page`.
  - Page name → route `/<tatemono>/<page>`; `index` = the tatemono root

## ⚠️ SECTION 22 - web:error:404 / web:error:500

  ```
  /* @arkzen:web:error:404 */

  const NotFoundPage = () => (<div>404 - Page not found</div>)

  /* @arkzen:web:error:404:end */

  /* @arkzen:web:error:500 */

  'use client'

  function ServerErrorPage({ reset }: { reset: () => void }) {
    return <button onClick={reset}>Try Again</button>
  }

  /* @arkzen:web:error:500:end */
  ```

  404: define `NotFoundPage`; imports are normalized and React is injected. 500: define `ServerErrorPage({ reset })`; the generated boundary has `'use client'`. In both cases, the generator adds the default export. These generate segment-scoped error files, not routed pages.

## SECTION 23 - @arkzen:web:components:identifier

  ```
  /* @arkzen:web:components:shared */

  'use client'

  import React, { useState, useEffect, useCallback, useRef } from 'react'
  import { create } from 'zustand'
  import { Plus, Trash2, Loader2 } from 'lucide-react'
  import { arkzenFetch } from '@/arkzen/core/stores/authStore'

  // Types, stores, utilities, components

  /* @arkzen:web:components:shared:end */
  ```

  The generator combines imports from all web component blocks and includes the resolved import set in each generated component file. Component declarations are still emitted as separate modules; use exported declarations and the generator's shared component/hook/constant/type/utility imports rather than relying on a shared lexical scope.

  Export names decide which file an export lands in. Top-level exports in web:components blocks are sorted by name: PascalCase becomes one file per component, useXxx goes to hooks.tsx, ALL_CAPS constants go to constants.tsx, camelCase functions and values go to utils.tsx, and type/interface go to types.ts. Pages and other components import what they use automatically. A theme object, language list or limit is an ALL_CAPS export. Dark-mode or state logic is a use* export, and a zustand store works as one. No extra block is needed.

## SECTION 24 - @arkzen:web:animation

  ```
  /* @arkzen:web:animation */

  import { gsap } from 'gsap'
  import { ScrollTrigger } from 'gsap/ScrollTrigger'
  import React from 'react'

  const queueFlowAnimations = (pageRef: React.RefObject<HTMLDivElement>) => {
    gsap.registerPlugin(ScrollTrigger)
    const ctx = gsap.context(() => {
      gsap.fromTo('.header-section', { opacity: 0, y: -16 }, { opacity: 1, y: 0, duration: .5, ease: 'power3.out' })
    }, pageRef)
    return () => ctx.revert()
  }

  export const pageVariants = {
    initial: { opacity: 0, y: 12 },
    animate: { opacity: 1, y: 0, transition: { duration: .35, ease: 'easeOut' } },
    exit:    { opacity: 0, y: -8, transition: { duration: .2 } },
  }

  /* @arkzen:web:animation:end */
  ```

  - Main function: **no `export`**, named `camelCase(tatemono-name) + Animations`
  - `pageVariants`: **keep `export const`**
  - GSAP target classes must exist on rendered elements
  - **Pinned ScrollTrigger:** never also tween `opacity`/`transform` on children of a pinned element (they vanish on refresh). Animate on mount with `clearProps: 'opacity,transform'`, use `invalidateOnRefresh: true`, and `requestAnimationFrame(() => ScrollTrigger.refresh())` after pin setup.

## SECTION 24C/D - @arkzen:web:script / @arkzen:web:script:name

  Pure-TypeScript helper blocks (Three.js factories, constants). No JSX; all exports use `export`.

  ```
  /* @arkzen:web:script */
  export const Colors = { primary: '#111111' }
  /* @arkzen:web:script:end */

  /* @arkzen:web:script:three-scene */
  import * as THREE from 'three'
  export function makeScene(canvas: HTMLCanvasElement) { /* ... */ }
  /* @arkzen:web:script:three-scene:end */
  ```

  Generated files: `<name>.scripts.ts` and `<name>.<block>.script.ts`; import path `@/arkzen/generated/<file-without-.ts>`. The old unprefixed `@arkzen:script` is gone - always `web:script`.

## SECTION 25 - ASSETS

  `tatemonos/<name>/assets/{images,svg,fonts,icons,audio,data}/` → copied to public. Web reference: `/tatemonos/<name>/assets/<category>/<file>`.

  * * *

  # NATIVE DSL - EXPO, BARE REACT NATIVE, LYNX

  Native blocks live in the same `core.tsx` (after the web blocks, or standalone for a native-only tatemono). There are **three native targets**, each with its own rules:

  | Target        | Stack dir        | Block family                         | Imports |
  |---------------|------------------|--------------------------------------|---------|
  | Expo          | `expo`           | `@arkzen:native:*` + `@arkzen:import:expo` pairs | inside `import:expo` pairs |
  | Bare RN       | `react-native`   | `@arkzen:native:*` + `@arkzen:import:rn` pairs   | inside `import:rn` pairs   |
  | Lynx          | `lynx`           | `@arkzen:native:*:lynx:*`                        | page imports are retained; known shared-component imports are generated |

  The engine runs once per active stack and keeps only what matches that stack. Expo and bare RN **share** the same block names and are separated only by the import pairs; Lynx has its own block names and never uses import pairs.

  * * *

## SECTION 26 - AVAILABLE IMPORTS

  **Web (`web:components` / `web:layout`) - always available:**

  ```ts
  import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react'
  import { create } from 'zustand'
  import { arkzenFetch, useAuthStore } from '@/arkzen/core/stores/authStore'
  import { Modal, Drawer, Dialog, Tooltip, Breadcrumb, Table, Form, Field,
    Pagination, Loading, PageTransition, Badge, Avatar, EmptyState,
    Toast, useToast, motion, AnimatePresence } from '@/arkzen/core/components'
  import { useArkzenRouter, useArkzenPathname } from '@/arkzen/core/adapters/router'
  ```

  The shared web component barrel exports the items shown above. Additional component files (`Chart`, `FileUpload`, `Map`, `RichTextEditor`, and `SortableList`) are not re-exported by that barrel; import those from their individual files and check that the active stack has their dependencies installed.

  Shared data hooks live in separate files (there is no hooks barrel):

  ```ts
  import { useQuery } from '@/arkzen/core/hooks/useQuery'
  import { useMutation } from '@/arkzen/core/hooks/useMutation'
  import { useCRDT } from '@/arkzen/core/hooks/useCRDT'
  import { useWebSocket } from '@/arkzen/core/hooks/useWebSocket'
  ```

  These are shared engine modules; use their documented options and verify the feature is supported by the active runtime/backend (for example, `useWebSocket` needs a compatible realtime service).

  **Third-party packages are stack-specific, not universally available.** Examples installed in some web stack manifests include `framer-motion`, `gsap`, `animejs`, `three` / `@react-three/fiber`, `pixi.js`, `phaser`, `leaflet`, `@tiptap/react`, and `lucide-react`. This is not a guarantee that every listed package is installed in every web stack: check the active stack's dependency manifest before importing it. React-Inertia's runtime dependencies are declared in `engine/backend/laravel-inertia/package.json`, not `engine/frontend/react-inertia/package.json`. Tauri and Electron wrap the selected web stack, so check that web stack's dependencies.

  For mobile, Expo and bare React Native have `nativewind` and `lucide-react-native`; Expo additionally provides Expo APIs such as `expo-router` and `expo-image`, while bare React Native uses `@react-navigation/native`. Lynx has a separate runtime and packages, including `@lynx-js/react` and `@lucide/icons`; do not assume React Native or Expo packages work there. Check the active mobile stack's package manifest.

  **Web routing:** prefer `useArkzenRouter()` / `useArkzenPathname()` so navigation follows Pluff's Tatemono routing conventions. The adapter is stack-specific: TanStack uses TanStack Router; React/Vite uses React Router; Inertia uses Inertia's `router.visit()` and page URL. Use the stack's `Link` adapter for links in shared code.

  The Next.js generator can resolve ordinary imports such as `next/navigation`, but does not rewrite their routing behavior. TanStack Start additionally normalizes common Next.js page patterns (`useRouter()`, `usePathname()`, `<Link href>` and `process.env.NEXT_PUBLIC_*`) into its own router adapter and Vite environment form; this is a targeted compatibility conversion, not support for every Next.js API. Native Expo uses `useRouter()` from `expo-router`; bare React Native uses React Navigation.

  **Vue stack (`vue`, blocks with the `vue` token).** Same import paths and names as React. Data hooks return Vue refs (`data.value` in script, `data` in the template), and the auth store is a reactive object:

  ```ts
  import { ref, computed, watch, onMounted } from 'vue'
  import { useAuthStore, arkzenFetch, arkzenGet } from '@/arkzen/core/stores/authStore'
  import { useArkzenRouter, useArkzenPathname } from '@/arkzen/core/adapters/router'   // pathname is a ComputedRef<string>
  import { Link } from '@/arkzen/core/adapters/Link'                                    // RouterLink that accepts href or to
  import { Modal, Drawer, Dialog, Tooltip, Breadcrumb, Table, Form, Field,
    Pagination, Loading, PageTransition, Badge, Avatar, EmptyState,
    Toast, ToastProvider, useToast, motion, AnimatePresence } from '@/arkzen/core/components'   // motion from motion-v
  import { Chart } from '@/arkzen/core/components/Chart'                    // also FileUpload, Map, RichTextEditor, SortableList
  import { useArkzenConfig } from '@/arkzen/core/lib/config'               // the tatemono's web:config
  ```

  Installed in the `vue` stack: `vue`, `vue-router`, `motion-v`, `@lucide/vue`, `gsap`, `leaflet`, `@tiptap/vue-3` with `@tiptap/starter-kit`, Tailwind. React packages are not available there.

  Imports the Vue generator adds by itself (write them anyway if you prefer, a declared name is never imported twice):
  - every component file of the tatemono's `web:components:vue:*` blocks, and every name exported from a components preamble (constants, composables, utils, types);
  - the built in components, when the template uses them as a tag (`<Modal>`, `<Table>`, `<Chart>`, `<Link>`, ...). `Link` comes from the adapter, the heavy ones from their own files;
  - `styles`, when a `web:style:vue:Name` block exists whose `Name` matches the component file (`NoteCard.vue` gets `styles` from `NoteCard.module.css`).

  Vue equivalents of the React component API: `children` is the default slot; `onClose`/`onConfirm`/`onCancel`/`onSort`/`onSubmit` props are events (`@close`, `@confirm`, `@cancel`, `@sort`, `@submit`); render props are scoped slots (`Modal` `#header`/`#footer` receive `onClose`, `Table` `#cell-<key>` receives `value` and `row`, `#row`, `#empty`, `#toolbar`); `RichTextEditor` uses `v-model`. `useToast()` returns `{ toast }` with `toast.success/error/warning/info(message)`; the app renders the toasts, no provider is needed in a page.

  **Vue routing:** `useArkzenRouter()` wraps Vue Router (`push`, `replace`). Write tatemono paths in full (`/vue-notes/dashboard`): the export rewrites them like React paths.

  **Vue + Inertia stack (`vue-inertia`).** The same `vue` blocks build here, with the same imports. The differences: `useArkzenRouter()` uses Inertia's `router.visit()` (`replace` adds `{ replace: true }`), `useArkzenPathname()` is computed from `usePage().url`, and `Link` is the Inertia `Link` (accepts `href` or `to`). Page props come from Laravel through `defineProps`; every page gets the shared `arkzen` prop:

  ```ts
  import { usePage, router, Head } from '@inertiajs/vue3'
  const props = defineProps<{ arkzen?: { tatemono?: string } }>()
  const page = usePage()                       // page.url, page.props
  ```

  Installed in `engine/backend/laravel-inertia/package.json` (not the stack folder): `vue`, `@inertiajs/vue3`, `motion-v`, `@lucide/vue`, `@tiptap/vue-3`, `@tiptap/pm`, `@vueuse/core`, plus the shared `gsap`, `leaflet`, `@tiptap/starter-kit` and Tailwind. Vue Router is not available there; use the adapter.

  **Nuxt stack (`nuxt`, the same `vue` blocks).** A tatemono with `web:*:vue` blocks builds on `nuxt` without changes: the same imports, the same refs, the same components. The difference is where it runs. Nuxt renders every page on the server first and then hydrates in the browser, so keep browser only code (`window`, `localStorage`, `document`, reading `useAuthStore().token`) inside `onMounted` or an event handler, and let `useQuery` fetch (it fetches in the browser; the server sends the page shell). A signed-out visitor to a protected page gets the shell and is redirected in the browser. The page `<title>`, description and Open Graph tags from `meta:web` are in the HTML the server sends. Pages that import `@inertiajs/*` belong to `vue-inertia` and are skipped on Nuxt. `/api` and `/storage` are proxied by the Nuxt server to the backend named by the `BACKEND_URL` environment variable (default `http://127.0.0.1:8000` in the engine); the exported project reads it again every time it starts, so you can change it without rebuilding. `npm run build` makes a Node server (`npm start`), `npm run generate` makes plain static files. A tatemono with only `vue` pages shows as "Vue + Vite", "Nuxt" and "Vue + Inertia" in the hub.

  **Svelte stack (`svelte`, blocks with the `svelte` token).** Svelte 5 with runes. Same import paths and names as React. The auth store is a `$state` object (read `auth.user` in markup); data hooks return Svelte stores, so destructure them and read with `$`:

  **SvelteKit stack (`sveltekit`, the same `svelte` blocks).** A tatemono with `web:*:svelte` blocks builds on `sveltekit` without changes: the same imports, the same runes, the same components. The difference is where it runs. SvelteKit renders every page on the server first and then hydrates in the browser, so keep browser only code (`window`, `localStorage`, `document`, reading `auth.token`) inside `onMount` or an event handler, and let `useQuery` fetch (it fetches in the browser; the server sends the page shell). A signed-out visitor to a protected page gets the guard's spinner and is redirected in the browser. The page `<title>`, description and Open Graph tags from `meta:web` are in the HTML the server sends. `/api` and `/storage` are proxied by the SvelteKit server to the backend named by the `BACKEND_URL` environment variable (default `http://127.0.0.1:8000` in the engine); the exported project reads it again every time it starts, so you can change it without rebuilding. `npm run build` makes a Node server (`npm start`), `npm run build:static` makes a plain single page app in `build-static/` (no server rendering, you forward `/api` yourself). A tatemono with `svelte` pages shows as "Svelte + Vite" and "SvelteKit" in the hub. Needs Node 22.17 or newer.

  ```ts
  import { useAuthStore, arkzenFetch, arkzenGet } from '@/arkzen/core/stores/authStore'
  import { useArkzenRouter, useArkzenPathname } from '@/arkzen/core/adapters/router'   // pathname is a store: $pathname
  import { Link } from '@/arkzen/core/adapters/Link'                                    // <a> that accepts href or to, and replace
  import { Modal, Drawer, Dialog, Tooltip, Breadcrumb, Table, Form, Field,
    Pagination, Loading, PageTransition, Badge, Avatar, EmptyState,
    Toast, ToastProvider, useToast, variantsIn, variantsOut, pose, animate,
    fade, fly, scale, slide, blur, draw } from '@/arkzen/core/components'   // animate from motion, the rest from svelte/transition
  import { Chart } from '@/arkzen/core/components/Chart'                    // also FileUpload, Map, RichTextEditor, SortableList
  import type { TableColumn } from '@/arkzen/core/components/Table'         // also MapMarker (Map), BreadcrumbItem, UploadedFile
  import { useArkzenConfig } from '@/arkzen/core/lib/config'               // { value }: the tatemono's web:config
  ```

  Installed in the `svelte` stack: `svelte`, `motion`, `@lucide/svelte`, `gsap`, `leaflet`, `@tiptap/core` with `@tiptap/starter-kit` and `@tiptap/extension-placeholder`, Tailwind. React and Vue packages are not available there.

  Imports the Svelte generator adds by itself are the same as on the `vue` stack: component files and preamble names of `web:components:svelte:*`, built in components used as a PascalCase tag, and `styles` for a component whose name matches a `web:style:svelte:Name` block. Runes (`$state`, `$derived`, `$effect`) work in pages, components and the components preamble (it is written to `.svelte.ts` files); a preamble hook that gives a form object to a child component returns one `$state` object, so the page can write `bind:form={note.form}`.

  Svelte equivalents of the React component API: `children` is the `children` snippet (write content between the tags); callbacks keep their React names as props (`onClose`, `onConfirm`, `onCancel`, `onSort`, `onPageChange`, `onChange`, ...); render props are snippets (`Modal` `header`/`footer` receive `{ onClose }`, `Table` `row`, `head`, `empty`, `toolbar` and `cells={{ key: snippet }}`, `SortableList` `item`); two-way props use `bind:` (`bind:open` on `Modal` and `Drawer`, `bind:value` on `RichTextEditor`, `bind:items` on `SortableList`). Snippets that share a prop's name are renamed: `Breadcrumb` `separatorSnippet`, `Field` `labelSnippet`/`errorSnippet`, `EmptyState` `titleSnippet`. `useToast()` returns `{ toast }`; the app renders the toasts.

  **Svelte routing:** `useArkzenRouter()` (`push`, `replace`) drives the stack's small History API router. Write tatemono paths in full (`/svelte-notes/dashboard`): the export rewrites them like React paths.


  **Angular stack (`angular`, blocks with the `angular` token).** Angular 22, zoneless, signals, standalone components. You write complete `@Component` classes; the engine fixes the selector and fills `imports`. Same import paths and names as React:

  ```ts
  import { Component, signal, computed, ChangeDetectionStrategy } from '@angular/core'
  import { useAuthStore, arkzenFetch, arkzenGet } from '@/arkzen/core/stores/authStore'   // auth.user, auth.token ... are signal backed
  import { useArkzenRouter, useArkzenPathname } from '@/arkzen/core/adapters/router'      // pathname is a Signal: useArkzenPathname()()
  import { useToast } from '@/arkzen/core/components/Toast'                               // also Modal, Drawer, Dialog, Table, Chart, Map (ArkMap), ...
  import type { TableColumn } from '@/arkzen/core/components/Table'
  import { useArkzenConfig } from '@/arkzen/core/lib/config'
  ```

  Installed in the `angular` stack: `@angular/*`, `@lucide/angular`, `motion`, `gsap`, `leaflet`, `@tiptap/core` with `@tiptap/starter-kit` and `@tiptap/extension-placeholder`, Tailwind. React and Vue packages are not available there. Use `ChangeDetectionStrategy.OnPush` and signals; the app is zoneless.

  Templates use the built in components by tag (`<ark-modal [(open)]="show" title="New note">`, `<ark-table [columns]="columns" [data]="rows()" rowKey="id" (sortChange)="onSort($event)" />`); the generator adds them to `imports`. Named content is `<ng-template arkSlot="footer">`. Outputs: `(closed)`, `(confirmed)`, `(cancelled)`, `(pageChange)`, `(sortChange)`, `(submitted)`, `(saved)`, `(reorder)`, `(changed)`. `Link` is the attribute directive: `<a arkLink href="/angular-notes/dashboard">`. Modal and Drawer content is projected, so it is created with the parent, not when the overlay opens. `useToast()` returns `{ toast }`; the app renders the toasts.

  **Angular routing:** `useArkzenRouter()` (`push`, `replace`) drives `@angular/router`. Write tatemono paths in full (`/angular-notes/dashboard`): the export rewrites them like React paths. A page class must be named `<Pascal>Page` for the page `<name>`; the 500 page declares `error` and `reset` as `input()`.

  * * *

## SECTION 26B - FRONTEND DATA FETCHING

  `arkzenFetch(url, options)` (from `@/arkzen/core/stores/authStore`) is a thin `fetch` wrapper: it adds `Authorization: Bearer <token>` (when logged in) and JSON `Content-Type`/`Accept` headers, and **returns the raw `Response`**. You must call `await res.json()` yourself, and pass `body` as a **string**:

  ```ts
  const res = await arkzenFetch('/api/task-board/tasks')
  const d   = await res.json()
  setTasks(d.data ?? [])                       // paginated responses wrap items in .data

  const created = await arkzenFetch('/api/task-board/tasks', {
    method: 'POST',
    body: JSON.stringify({ title }),           // body must be JSON.stringify'd
  })
  if (!created.ok) { /* revert optimistic update */ }
  const task = await created.json()
  ```

  `arkzenGet<T>(url)` is also exported and returns parsed JSON directly. Always wrap calls in `try/catch` and guard the result (`d?.data ?? []`).

  **Vue (`vue` stack).** `arkzenFetch` and `arkzenGet` are the same. `useQuery`, `useMutation`, `useWebSocket` and `useCRDT` take the same options as React; their results are refs, and `useQuery` accepts a getter or ref for the URL so it refetches when the URL changes:

  ```ts
  const page = ref(1)
  const { data, isLoading, refetch } = useQuery<Paginated<Note>>(() => `/api/vue-notes/notes?page=${page.value}`)
  const { mutate, isLoading: saving } = useMutation<Note, NoteInput>({
    method: 'POST',
    invalidates: ['/api/vue-notes/notes'],          // every mounted query on that prefix refetches
    onSuccess: () => toast.success('Saved'),
  })
  await mutate('/api/vue-notes/notes', { title, body, pinned })
  ```

  `useWebSocket` reads `VITE_REVERB_HOST`, `_PORT`, `_SCHEME` and `_APP_KEY` and disconnects when the component unmounts. On `vue-inertia` it reads the Reverb settings Laravel shares in the `arkzen.reverb` prop first, then falls back to the `VITE_REVERB_*` variables. The data hooks and `arkzenFetch` are the same on both Vue stacks: Inertia handles pages, the API still goes through `/api/<tat>/...`. `useCRDT` returns a readonly reactive `state`, `update`, `merge`, `mergeMany` and a `clock` ref.

  **Nuxt (`nuxt` stack).** Same as `vue`. The hooks run in the browser: `useQuery` does not fetch during server rendering, so `data` is empty in the first server rendered HTML and `isLoading` is true; design the first paint for that (skeletons, `<EmptyState>`), not for data that is already there.

  **SvelteKit (`sveltekit` stack).** Same as `svelte`. The hooks run in the browser: `useQuery` does not fetch during server rendering, so `$data` is empty in the first server rendered HTML and `$isLoading` is true; design the first paint for that (skeletons, `<EmptyState>`), not for data that is already there.

  **Svelte (`svelte` stack).** `arkzenFetch` and `arkzenGet` are the same. `useQuery`, `useMutation`, `useWebSocket` and `useCRDT` take the same options as React. Results are Svelte stores (`$data`, `$isLoading`), so destructuring keeps them live. The URL, `params` and `enabled` accept a value, a getter or a store; a getter refetches when the state it reads changes. Call the hooks in the component's `<script>` (during init), not in an event handler:

  ```ts
  let page = $state(1)
  const { data, isLoading, refetch } = useQuery<Paginated<Note>>('/api/svelte-notes/notes', { params: () => ({ page }) })
  const notes = $derived($data?.data ?? [])
  const save = useMutation<Note, NoteInput>({
    method: 'POST',
    invalidates: ['/api/svelte-notes/notes'],        // every mounted query on that prefix refetches
    onSuccess: () => toast.success('Saved'),
  })
  const { isLoading: saving } = save                 // $saving in markup
  await save.mutate('/api/svelte-notes/notes', { title, body, pinned })
  ```

  `useWebSocket` reads `VITE_REVERB_HOST`, `_PORT`, `_SCHEME` and `_APP_KEY`, returns `isConnected` and `isConnecting` stores, reconnects when the token changes and disconnects when the component is destroyed. `useCRDT` returns a `$state` `state` (read `doc.state.title`), `update`, `merge`, `mergeMany` and a `clock` store.


  **Angular (`angular` stack).** `arkzenFetch` and `arkzenGet` are the same. `useQuery`, `useMutation`, `useWebSocket` and `useCRDT` take the same options as React and return signals. They must be called in an injection context: a field initializer or the constructor, not an event handler. The URL, `params` and `enabled` accept a value, a getter or a signal; a getter that reads a signal refetches when it changes:

  ```ts
  protected readonly page = signal(1)
  protected readonly notes = useQuery<Paginated<Note>>('/api/angular-notes/notes', { params: () => ({ page: this.page() }) })
  protected readonly rows = computed(() => this.notes.data()?.data ?? [])
  protected readonly save = useMutation<Note, NoteInput>({
    method: 'POST',
    invalidates: ['/api/angular-notes/notes'],       // every mounted query on that prefix refetches
    onSuccess: () => this.toast.success('Saved'),
  })
  await this.save.mutate('/api/angular-notes/notes', { title, body, pinned })
  ```

  In templates call the signals: `notes.isLoading()`, `save.isLoading()`. `useWebSocket` returns `isConnected` and `isConnecting` signals, reconnects when the token changes and disconnects when the component is destroyed; in an export the Reverb host, port, scheme and key are written into the hook (Angular does not read `VITE_*` values). `useCRDT` returns `state` (a signal), `update`, `merge`, `mergeMany` and a `clock` signal.

  * * *

## PART E - NATIVE APPS - EXPO, REACT NATIVE, LYNX

  _Native blocks for Expo and bare React Native, plus Lynx._

## SECTION 23B - Expo / bare RN: `@arkzen:import:expo` & `@arkzen:import:rn`

  Inside a `native:components`, `native:layout`, `native:page` or `native:error` block you may write dual-target import pairs (both have `:end`):

  ```
  /* @arkzen:native:components:shared */

  /* @arkzen:import:expo */
  import React, { useState } from 'react'
  import { View, Text, TouchableOpacity } from 'react-native'
  import { useRouter } from 'expo-router'
  /* @arkzen:import:expo:end */

  /* @arkzen:import:rn */
  import React, { useState } from 'react'
  import { View, Text, TouchableOpacity } from 'react-native'
  /* @arkzen:import:rn:end */

  export const Badge = ({ label }: { label: string }) => (
    <View className="px-2 py-1 border border-black self-start">
      <Text className="text-xs font-medium text-black">{label}</Text>
    </View>
  )

  /* @arkzen:native:components:shared:end */
  ```

  **Resolution rules (done by the parser for the active stack):**

  - The pair matching the active stack is kept (markers stripped); the other pair is **deleted entirely** (markers + body).
  - Code outside any pair is kept for both targets.
  - A block may contain several pairs side by side (e.g. one pair for imports, another wrapping a stack-specific handler).
  - A block whose only import pair belongs to the other stack is dropped for this stack. This is how you write **one error block per target** (see below).
  - Expo uses `expo-router` (`useRouter`, `usePathname`). Bare RN has no expo-router, but its generator supplies its own `useRouter()` and `usePathname()` (`src/hooks/useRouter.ts`, on React Navigation) and imports them into any screen that uses them, so `router.push('/<tatemono>/<page>')` works on both. Other expo-router APIs still go in the `expo` pair, with RN-specific navigation in the `rn` pair.

  Always available in native component scope: `React` hooks, RN primitives (`View, Text, TouchableOpacity, Pressable, ScrollView, FlatList, Image, StyleSheet, RefreshControl, TextInput, ActivityIndicator`), `SafeAreaView` from `react-native-safe-area-context`, and `useRouter, usePathname` from `expo-router` (Expo). Animation (optional): `react-native-reanimated`, `moti`.

  The same sorting applies in native:components: ALL_CAPS goes to constants.tsx, use* to hooks.tsx, camelCase to utils.tsx, types to types.ts, and PascalCase to one file per component. Any package a hook or constant needs, such as zustand, must be listed in an import pair.

  > Native import pairs are not required on every native page. Markerless native pages are accepted by the current validator and remain supported for legacy/shared code; use `@arkzen:import:expo` and `@arkzen:import:rn` when imports or code differ between targets. The current `engine/frontend/nextjs/validate.js` CLI resolves tatemonos under `engine/tatemonos`, so it may report a missing tatemono when run from this repository layout; this is a path issue, not a native-import validation rule.

  * * *

## SECTION 19B - @arkzen:native:layout:name (Expo / bare RN)

  ```
  /* @arkzen:native:layout:app */

  /* @arkzen:import:expo */
  import React from 'react'
  import { View } from 'react-native'
  import { SafeAreaView } from 'react-native-safe-area-context'
  import { useRouter, usePathname } from 'expo-router'
  /* @arkzen:import:expo:end */

  export const AppLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const router = useRouter()
    return (
      <View style={{ flex: 1 }}>
        <SafeAreaView edges={['top']}>{/* header */}</SafeAreaView>
        <View style={{ flex: 1 }}>{children}</View>
      </View>
    )
  }

  /* @arkzen:native:layout:app:end */
  ```

  **Layout imports (Expo): avoid `@/arkzen/...` inside a native layout.** The generator rewrites that alias to the fixed `../../../arkzen/...` path used for page imports, but custom layouts are emitted under `arkzen/core/layouts/custom/`. Relative to that directory, the rewritten path does not point to the project-level `arkzen` directory and can fail Metro resolution. For example, an import of `@/arkzen/core/stores/authStore` should use the layout-relative path `../../stores/authStore` in a custom layout. The alias normalization is visible in the generator's `normaliseNativeImports` and `generateCustomLayouts` paths; it is not adjusted for the layout's directory depth.

  - Keep imports in the custom layout relative to its generated location; verify the generated file path when adding other `arkzen` imports.
  - Imports in a custom layout are resolved for that generated layout file, separately from page imports. The same import in a separate page file is not by itself a duplicate declaration.
  - If a shell needs shared auth, realtime or toast behavior, it can also use a `native:components` component (for example `ShellFx`) mounted from `Screen` or pages; this is an alternative, not a requirement.

  Export `<PascalName>Layout`. Nesting works like web: `parent:` in the opening comment (Shape B):

  ```
  /* @arkzen:native:layout:tab-panel
  parent: app-shell
  */
  ```

  **Page layout declarations** (line right after the page opener): `layout:default` (engine SafeAreaView wrapper, **the default**), `layout:guest`, `layout:auth`, `layout:+auth`, `layout:+guest`, `layout:app` (your own named layout), `layout:+auth:tab-panel`, `layout:+guest:app` - same chain rules as web.

## SECTION 19C - FRAMES (native and desktop)

  A **frame** is the parent that wraps every screen of one Tatemono on one target: navigator, header, tab bar and status bar on mobile; menu, tray and window code on desktop. Each target has its **own marker, in its own language**, and the body is yours; the engine writes it out verbatim. This is the same idea as the backend variants (Section 1E), applied to the frontend targets that cannot share code.

  **Opt-in.** A Tatemono with no frame block generates exactly what it did before. A block you delete reverts that target to the engine default. **Web stacks do not use frames**; a web Tatemono keeps `@arkzen:web:layout` (Section 19).

  | Marker | Language | What the engine does with the body | Required in the body |
  |---|---|---|---|
  | `@arkzen:native:frame:expo` | TSX | Written to `app/{tatemono}/_layout.tsx` | `export default` a layout component |
  | `@arkzen:native:frame:rn` | TSX | Written to `src/arkzen/generated/frames/{tatemono}.frame.tsx`, read by `App.tsx` | `export` `screenOptions` and/or `Frame` |
  | `@arkzen:native:frame:lynx` | TSX | Written to `src/arkzen/generated/frames/{tatemono}.frame.tsx`, read by `App.tsx` | `export` a `Frame` component |
  | `@arkzen:desktop:frame:electron` | JavaScript (ESM) | Runs in the Electron main process | `export` `setup` and/or `windowOptions`, or a default function |
  | `@arkzen:desktop:frame:tauri` | Rust | Compiled into the Tauri shell by `build.rs` | `pub fn frame(app: &mut tauri::App) -> Result<(), Box<dyn Error>>` |
  | `@arkzen:native:frame:flutter` | Dart | Written to `lib/frame.dart` in the generated Flutter project | a `Frame` widget class with a `child` parameter |
  | `@arkzen:desktop:frame:flutter` | Dart | Written to `lib/desktop_frame.dart`, runs before the app starts (desktop only) | `setup()`, optionally `Future<void>` |
  | `@arkzen:native:frame:android` | Kotlin | Written to `FrameImpl.kt` in the generated Android app | `@Composable fun Frame(content: @Composable () -> Unit)` |
  | `@arkzen:desktop:frame:compose` | Kotlin | Runs inside the Compose Desktop window | `fun frame(window: FrameWindowScope, app: ApplicationScope)` |
  | `@arkzen:native:frame:ios` | Swift | Written to `Sources/Arkzen/Frame.swift` in the generated iOS project | `struct Frame<Content: View>: View` with a `content` |
  | `@arkzen:desktop:frame:macos` | Swift | Written to `Sources/Arkzen/MacFrame.swift` in the generated macOS app | a SwiftUI `Scene` or `Commands` type |

  **Kotlin (`android`, `compose-desktop`).** Screens receive an `Api`; call `api.get("/api/<tat>/...")`, `post`, `put`, `patch` or `delete` (suspending functions that return `JsonElement` and add a Bearer token while signed in). `rememberQuery(api, path, params)` exposes `data`, `isLoading`, `isError`, `error` and `refetch`; it caches for five minutes by default, retries network/server failures three times, and does not retry 4xx responses. `rememberMutation(api, "POST", invalidates = listOf(path))` exposes `mutate(path, body)`. The backend address is a build setting: Android uses `arkzenBackendUrl` in `gradle.properties`, while desktop reads `ARKZEN_BACKEND_URL`. Gradle builds pass in CI; live backend requests are UNVERIFIED.

  **Dart (`flutter`).** Screens receive an `Api`; `await api.get('/api/<tat>/...')`, `post`, `put`, `patch` or `delete` return decoded JSON and add a Bearer token while signed in. `ArkzenQuery(api, path, params: {...})` exposes `data`, `isLoading`, `isError`, `error` and `refetch()`; it caches for five minutes by default, retries network and server failures three times and never retries 4xx answers. `ArkzenMutation(api, method: 'POST', invalidates: [path])` exposes `mutate(path, body)`, `isLoading` and `error`. Create these objects in `initState` or as `late final` fields and `dispose()` them. The backend address is `--dart-define=ARKZEN_BACKEND_URL=...`. `flutter test` and the Android build pass in CI; other platform builds and live backend requests are UNVERIFIED.

  **Swift (`ios`, `macos`).** Screens receive an `Api`; `try await api.get("/api/<tat>/...")`, `post`, `put`, `patch` or `delete` return `JSONValue` and add a Bearer token while signed in. `ArkzenQuery(api, path, params: [...])` is an `ObservableObject` exposing `data`, `isLoading`, `isError`, `error` and `refetch()`; it caches for five minutes by default, retries network and server failures three times and never retries 4xx answers. `ArkzenMutation(api, method: "POST", invalidates: [path])` exposes `mutate(path, body)` (async) and `send(path, body)`. Hold them in `@StateObject` or use `ArkzenQueryView` and `ArkzenMutationView`. The backend address is `ARKZEN_BACKEND_URL` (environment or build setting). `xcodegen` and Xcode build and test pass in CI; running the apps and live backend requests are UNVERIFIED.

  **Tag shape (Shape C).** `*/` on the opening line and a closing `:end */`, like the other code blocks. At most one block per target per Tatemono. An empty body, a missing `:end`, or a duplicate block is a parser error; a body that lacks its target's required export is a validator error. Every body brings its own imports.

  ```tsx
  /* @arkzen:native:frame:expo */
  import React from 'react'
  import { Tabs } from 'expo-router'
  import { StatusBar } from 'expo-status-bar'

  export default function MyLayout() {
    return (
      <>
        <StatusBar style="light" />
        <Tabs screenOptions={{ headerShown: true }}>
          <Tabs.Screen name="index" options={{ title: 'Home' }} />
          <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
        </Tabs>
      </>
    )
  }
  /* @arkzen:native:frame:expo:end */
  ```

  ### Expo

  - The body is the whole Expo Router layout for that Tatemono, so it can use anything from `expo-router`. Tab and stack screen names are the page names (`index`, `settings`, ...).
  - **With a frame, the engine's screen wrapper stops drawing the status bar and stops applying the top and bottom safe-area insets** (it keeps left and right). The frame owns them. A native header and a tab bar already inset themselves. A plain `<Stack>` without a header can pad itself, for example `const insets = useSafeAreaInsets()` in the layout and `contentStyle: { paddingBottom: insets.bottom }`.
  - The generated file starts with a marker line. Removing the block deletes `_layout.tsx` only if it still starts with that marker; a hand-written `_layout.tsx` is never touched.
  - The root `app/_layout.tsx` is unchanged. Its `headerShown: false` still applies to the Tatemono's route group; your frame's own navigator draws the header.

  ### React Native (bare)

  - `screenOptions` is a native-stack options object, or `(props) => object`. It is applied to every screen of this Tatemono and merged over `headerShown: false`.
  - `Frame` wraps every screen of this Tatemono and receives the navigation props plus `children` (the screen). Render the status bar here: with a frame the engine's wrapper stops rendering `StatusBar`.
  - Without a frame both helpers in `frames.ts` are no-ops, so `App.tsx` behaves as before.

  ### Lynx

  - Lynx has no navigator, so the frame is a component: `export const Frame = ({ module, page, children }) => ...`. It renders `children` (the page) inside its own chrome, built from `<view>` and `<text>`.
  - Status bar, safe area, orientation and transitions are **not** controlled by this DSL on Lynx. Use what your Lynx host exposes.

  ### Electron

  - Plain JavaScript in the **main process**, not the web app. Exports:
    - `windowOptions`: merged into the `BrowserWindow` options. `webPreferences` is ignored; the shell keeps `contextIsolation` on and `nodeIntegration` off.
    - `setup(ctx)` (or a default function): runs once the web app has loaded. It may return a teardown function.
  - `ctx` has `electron`, `app`, `win`, `ipcMain`, `tatemono`, `command(id, payload)` (host to web) and `onEvent(channel, handler)` (web to host; returns a stop function).
  - **Web bridge.** Only when at least one frame exists, the shell attaches a preload script that exposes `window.arkzenHost` with `platform`, `onCommand((id, payload) => ...)` (returns an unsubscribe function) and `emit(channel, payload)`. Without a frame there is no preload and no `window.arkzenHost`.

  ### Tauri

  - Rust. `build.rs` reads the active Tatemonos in the root `arkzen.json`, wraps each body in its own module, and calls its `frame` from the shell's setup hook. Inside a body these are in scope without importing: `tauri`, `Manager`, `Emitter`, `Error`, and `command(&AppHandle, "id", serde_json::Value)`, which emits the `arkzen:command` event with `{ id, payload }`.
  - A Tauri export writes the selected Tatemono's body to `src-tauri/desktop-frame.rs`, which `build.rs` then uses instead of the registry.
  - **Not enabled by default.** A tray needs the `tray-icon` Cargo feature (and `image-png` for PNG icons) added to `tauri` in `src-tauri/Cargo.toml`. Receiving `arkzen:command` in the web app needs either `@tauri-apps/api/event` or `app.withGlobalTauri: true` in `tauri.conf.json`. Neither is changed for you.
  - A mistake in a Rust body fails the Tauri build for the whole project, because every active Tatemono's frame is compiled into the one shell. Use `desktopPrimary` or remove the block while fixing it.

  ### Several Tatemonos, one desktop shell

  Electron and Tauri each have one shell for all Tatemonos. If more than one active Tatemono declares a frame for that target, all of them run in alphabetical order and a warning is printed. Set `"desktopPrimary": "<tatemono>"` in the root `arkzen.json` to run only that Tatemono's frame. (`@arkzen:desktop:config` window settings still merge alphabetically, as in Section 1D.)

  ### What frames do not do

  - No shared YAML form. A frame is code for one target; write one block per target you care about.
  - No tray or menu on mobile, and no navigator on desktop: each marker only exists for the target it names.
  - The desktop web view is the normal web stack. Its nav and header come from `@arkzen:web:layout`; the desktop frame only controls the host around it.

  **Reference fixture:** [`tatemonos/frame-lab/core.tsx`](./tatemonos/frame-lab/core.tsx) has a frame for all five targets plus two screens per mobile target.

  **Verification status.** Parsing, validation, and generation for Expo, React Native and Lynx were run over all existing tatemonos before and after the change (generated output identical apart from timestamps). The Electron loader was run against a fake `electron` object, and the Tauri glue was compiled against stub `tauri` and `serde_json` modules. The maintainer reports that the `frame-lab` fixture has since been run and checked, and that it passes. This document does not record which targets that run covered (a device, a real Electron window, a real Tauri build), so treat any frame behavior that `frame-lab` does not exercise as untested.

  * * *

## SECTION 20B - native styles

  Two forms, both Shape C:

  ```
  /* @arkzen:native:style */                       ← GLOBAL (v10.6): CSS-like rules, engine converts/wraps them
  :root {
    --color-primary: #111111;
    --radius-default: 0.75rem;
  }
  .arkzen-btn {
    background-color: var(--color-primary);
    border-radius: var(--radius-default);
    padding-horizontal: 24px;
  }
  /* @arkzen:native:style:end */

  /* @arkzen:native:style:shared */                ← NAMED: full StyleSheet export
  import { StyleSheet } from 'react-native'
  export const S = StyleSheet.create({
    card: { backgroundColor: '#fff', borderRadius: 16, padding: 20 },
  })
  /* @arkzen:native:style:shared:end */
  ```

  Named blocks export their own constant (`S`, `HeroS`, …), merged into the generated `.native-styles.ts`, and are available in native pages/components without importing. The global block is CSS-like (see `new-updates-styles`); named blocks are TypeScript `StyleSheet.create` exports (see `shan-shan`).

## SECTION 21B - @arkzen:native:page:name (Expo / bare RN)

  ```
  /* @arkzen:native:page:index */
  /* @arkzen:native:page:layout:default */

  const IndexScreen = () => {
    const router = useRouter()
    return (
      <View className="flex-1 bg-neutral-50 px-6 pt-14">
        <Text className="text-4xl font-bold">Hello, Native</Text>
        <PrimaryButton label="Go to About" onPress={() => router.push('/my-app/about' as any)} />
      </View>
    )
  }

  /* @arkzen:native:page:index:end */
  ```

  - `*/` on the opening line; layout line directly after (omit it → `default`)
  - Use `@arkzen:import:expo` / `@arkzen:import:rn` pairs for imports that differ by native target; the parser selects the matching pair. Prefer shared code in native components. The generator wraps and exports the screen. A simple standalone `export default ScreenName` is okay but stripped out; preferably omit it and let the engine generate the export.
  - Component naming is a convention; the Expo and bare-RN generators select a PascalCase component from the page body and wrap it.
  - NativeWind `className` for static styles, inline `style` for dynamic
  - Navigate with `router.push('/<tatemono>/<page>' as any)`
  - Native-only tatemonos (no web page) are valid

## SECTION 22B - @arkzen:native:error:404 / :500 (Expo / bare RN)

  Generates `+not-found` / error boundary. Use **one block per target**, distinguished by the import pair:

  ```
  /* @arkzen:native:error:404 */
  /* @arkzen:import:expo */
  import React from 'react'
  import { View, Text } from 'react-native'
  /* @arkzen:import:expo:end */

  const NotFoundExpo = () => (<View className="flex-1 items-center justify-center"><Text>404</Text></View>)
  /* @arkzen:native:error:404:end */

  /* @arkzen:native:error:404 */
  /* @arkzen:import:rn */
  import React from 'react'
  import { View, Text } from 'react-native'
  /* @arkzen:import:rn:end */

  const NotFoundRN = () => (<View className="flex-1 items-center justify-center"><Text>404</Text></View>)
  /* @arkzen:native:error:404:end */
  ```

## SECTION 24B - native animation (stack-split)

  | Tag                           | Target  | Tech |
  |-------------------------------|---------|------|
  | `@arkzen:native:animation:expo`  | Expo    | Reanimated / Moti |
  | `@arkzen:native:animation:rn`    | bare RN | Reanimated / Moti (no longer shared with Expo) |
  | `@arkzen:native:animation:lynx`  | Lynx    | `@lynx-js/motion`, CSS keyframes |

  Shape C, one block per tag. Imports inside the block; exports use `export`; no JSX (pure hooks/helpers):

  ```
  /* @arkzen:native:animation:expo */
  import { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
  export function useFadeIn() {
    const opacity = useSharedValue(0)
    const style = useAnimatedStyle(() => ({ opacity: opacity.value }))
    return { style, start: () => { opacity.value = withTiming(1, { duration: 600 }) } }
  }
  /* @arkzen:native:animation:expo:end */
  ```

## SECTION 24E - native scripts (stack-split)

  Global: `@arkzen:native:script:expo | :rn | :lynx`. Named (many): `@arkzen:native:script:expo:name | :rn:name | :lynx:name`. Shape C, `:end` closes with the full tag. Pure TypeScript helpers, imports allowed, no JSX. The old generic `@arkzen:native:script` no longer exists.

  ```
  /* @arkzen:native:script:expo */
  export const API_TIMEOUT = 8000
  /* @arkzen:native:script:expo:end */
  ```

  * * *

## SECTION 25L - LYNX BLOCKS

  Lynx is a separate renderer (not React Native). Its blocks are all under `:lynx` and do not use Expo/RN `@arkzen:import` pairs. Page-level imports are retained in the generated page. The generator also creates imports for known shared components referenced by the page, so those component imports do not need to be repeated.

  | Block                                         | Notes |
  |-----------------------------------------------|-------|
  | `@arkzen:native:components:lynx:name`         | e.g. `shared`; imports from `@lynx-js/react` (and `@lynx-js/motion`) |
  | `@arkzen:native:layout:lynx:name`             | wrapper component |
  | `@arkzen:native:page:lynx:name`               | page imports are retained; known shared components are imported by the generator; component named `<PageName>LynxPage` or `<PageName>LynxScreen` (both appear in existing tatemonos) |
  | `@arkzen:native:style:lynx` / `:style:lynx:name` | global / named Lynx styles |
  | `@arkzen:native:error:404:lynx` / `:500:lynx` | error screens |
  | `@arkzen:native:animation:lynx`               | `@lynx-js/motion` |
  | `@arkzen:native:script:lynx[:name]`           | helpers |

  ```
  /* @arkzen:native:components:lynx:shared */

  import { type ReactNode, useState } from '@lynx-js/react'

  export const Card = ({ children }: { children: ReactNode }) => (<view>{children}</view>)

  /* @arkzen:native:components:lynx:shared:end */

  /* @arkzen:native:page:lynx:index */

  import React, { useState } from '@lynx-js/react'

  const IndexLynxPage = () => (
    <view className="flex-1 bg-neutral-50 px-6 pt-14">
      <text className="text-4xl font-bold">Hello Lynx</text>
    </view>
  )

  /* @arkzen:native:page:lynx:index:end */
  ```

  **Page layout line for Lynx:** write `/* @arkzen:native:page:layout:<name> */` (the shorter form) inside Lynx pages. The tag validator currently rejects `/* @arkzen:native:page:lynx:layout:<name> */` with a "Missing closing tag" error, so do not use that form until the validator learns it.

  **Lynx has no WebSocket** - live updates use SSE (auto-generated, see Section 11).

  Lynx pages use `<view>` / `<text>` elements with Tailwind-preset `className`s (see `hello-native`). Copy conventions from a working tatemono (`hello-native`, `asset-hub`, `animation-lab`, `crud-test`) instead of inventing APIs; Lynx primitives differ from React Native.

  * * *

## PART F - REFERENCE - EXAMPLES, KNOWN QUIRKS, ACTIVE TATEMONOS

  _Worked examples, known engine quirks to verify after building, and the list of active tatemonos._

## SECTION 28 - EXAMPLES & FIXTURE REFERENCES

  The compact Examples A–D below illustrate syntax; they are not substitutes for complete, tested Tatemono files. For copyable, fixture-backed patterns, use the actual sources listed here; the excerpts that follow are copied from those files.

  | What you need | Working Tatemono source |
  |---|---|
  | Database, CRUD API, validation, policy bodies, and all seven backend variants | [`tatemonos/crud-test/core.tsx`](./tatemonos/crud-test/core.tsx) |
  | One custom endpoint and custom route handler across all seven backend variants | [`tatemonos/body-endpoint-handler/core.tsx`](./tatemonos/body-endpoint-handler/core.tsx) |
  | Shared and backend-specific mail/notification bodies across all seven variants | [`tatemonos/body-mail-notification/core.tsx`](./tatemonos/body-mail-notification/core.tsx) |
  | Native Expo, bare RN, and Lynx components/pages in one Tatemono | [`tatemonos/hello-native/core.tsx`](./tatemonos/hello-native/core.tsx) |
  | Multi-page web components and CSS blocks | [`tatemonos/new-updates-styles/core.tsx`](./tatemonos/new-updates-styles/core.tsx) |
  | Guarded layouts, parent chains, and platform-specific layout declarations | [`tatemonos/layout-test/core.tsx`](./tatemonos/layout-test/core.tsx) |
  | Realtime and custom routes | [`tatemonos/queue-flow/core.tsx`](./tatemonos/queue-flow/core.tsx) |
  | Upload endpoint types | [`tatemonos/upload-test/core.tsx`](./tatemonos/upload-test/core.tsx) |
  | Web and native animation, scripts, and error screens | [`tatemonos/animation-lab/core.tsx`](./tatemonos/animation-lab/core.tsx) |

  These are real fixture excerpts, not standalone files; use the linked `core.tsx` for each complete working sample:

  **CRUD database and API** - from `crud-test`:

  ```
  /* @arkzen:database:items
  table: items
  timestamps: true
  columns:
    name:
      type: string
      length: 255
      nullable: false
    status:
      type: string
      length: 50
      default: active
  */

  /* @arkzen:api:items
  model: Item
  controller: ItemController
  prefix: /api/crud-test
  middleware: []
  resource: true
  policy: true
  endpoints:
    store:
      method: POST
      route: /items
      description: Create item
      validation:
        name: required|string|max:255
      response:
        type: single
  */
  ```

  **Real backend variant bodies** - `body-endpoint-handler` has `echo` and `stats` endpoint bodies in all seven variants, plus handler variants. This PHP/Express pair is copied from its `echo` endpoint:

  ```
  /* @arkzen:endpoint:php:echo
  */
  $input   = $request->all();
  $count   = count($input);
  $record  = \App\Models\Arkzen\BodyEndpointHandler\ProbeResult::create([
      'source'  => 'endpoint-body',
      'probe'   => 'echo',
      'payload' => json_encode($input),
      'result'  => "Echoed {$count} field(s) - ControllerBuilder v7.0 body injection ✓",
      'ok'      => true,
  ]);
  return response()->json([
      'injected'    => true,
      'builder'     => 'ControllerBuilder v7.0',
      'method'      => 'echo',
      'field_count' => $count,
      'echo'        => $input,
      'probe_id'    => $record->id,
  ]);
  /* @arkzen:endpoint:php:echo:end */

  /* @arkzen:endpoint:ts:echo
  */
  const input = request.all()
  const record = await ProbeResult.create({
    source: 'endpoint-body',
    probe: 'echo',
    payload: JSON.stringify(input),
    result: `Echoed ${Object.keys(input).length} field(s) - ControllerBuilder v7.0 body injection ✓`,
    ok: true,
  })
  return response.json({
    injected: true,
    builder: 'ControllerBuilder v7.0',
    method: 'echo',
    field_count: Object.keys(input).length,
    echo: input,
    probe_id: record.id,
  })
  /* @arkzen:endpoint:ts:echo:end */
  ```

  **Real Expo/RN import pairs** - from `hello-native`:

  ```
  /* @arkzen:native:components:shared */

  /* @arkzen:import:expo */
  import React, { useState } from 'react'
  import {
    View,
    Text,
    TouchableOpacity,
    Pressable,
  } from 'react-native'
  import { useRouter } from 'expo-router'
  /* @arkzen:import:expo:end */

  /* @arkzen:import:rn */
  import React, { useState } from 'react'
  import {
    View,
    Text,
    TouchableOpacity,
    Pressable,
  } from 'react-native'
  /* @arkzen:import:rn:end */

  export const Badge = ({ label }: { label: string }) => (
    <View className="px-2 py-1 border border-black self-start">
      <Text className="text-xs font-medium text-black">
        {label}
      </Text>
    </View>
  )

  /* @arkzen:native:components:shared:end */
  ```

  `hello-native` also contains the separate `native:components:lynx:*` and `native:page:lynx:*` forms. Do not copy React Native elements or imports into those Lynx blocks.

  ### Example A - Minimal web + backend tatemono

  ```
  /* @arkzen:meta
  name: task-board
  version: 1.0.0
  description: Minimal task list
  auth: false
  */

  /* @arkzen:meta:web
  favicon: ✅
  title: Task Board
  description: A tiny task board.
  */

  /* @arkzen:database:tasks
  table: tasks
  timestamps: true
  columns:
    id:
      type: integer
      primary: true
      autoIncrement: true
    title:
      type: string
      length: 255
      nullable: false
    done:
      type: boolean
      default: false
  seeder:
    count: 1
    data:
      - title: "First task"
        done: false
  */

  /* @arkzen:api:tasks
  model: Task
  controller: TaskController
  prefix: /api/task-board/tasks
  middleware: []
  resource: true
  endpoints:
    index:
      method: GET
      route: /
      description: List tasks
      response:
        type: paginated
    store:
      method: POST
      route: /
      description: Create a task
      validation:
        title: required|string|max:255
      response:
        type: single
    update:
      method: PUT
      route: /{id}
      description: Update a task
      validation:
        title: sometimes|string|max:255
        done: sometimes|boolean
      response:
        type: single
    destroy:
      method: DELETE
      route: /{id}
      description: Delete a task
      response:
        type: message
        value: Task deleted
  */

  /* @arkzen:web:components:shared */

  'use client'

  import React, { useState, useEffect } from 'react'
  import { Plus, Trash2, Loader2 } from 'lucide-react'
  import { arkzenFetch } from '@/arkzen/core/stores/authStore'

  export type TaskItem = { id: number; title: string; done: boolean }

  export const useTasks = () => {
    const [tasks, setTasks] = useState<TaskItem[] | null>(null)
    const load = async () => {
      try {
        const res = await arkzenFetch('/api/task-board/tasks')
        const d = await res.json()
        setTasks(d?.data ?? [])
      } catch { setTasks([]) }
    }
    useEffect(() => { load() }, [])
    return { tasks, load }
  }

  /* @arkzen:web:components:shared:end */

  /* @arkzen:web:page:index */
  /* @arkzen:web:page:layout:guest */

  const IndexPage = () => {
    const { tasks, load } = useTasks()
    const [title, setTitle] = useState('')
    const add = async () => {
      if (!title.trim()) return
      await arkzenFetch('/api/task-board/tasks', { method: 'POST', body: JSON.stringify({ title }) })
      setTitle('')
      load()
    }
    if (!tasks) return <Loader2 size={24} />
    return (
      <main className="mx-auto max-w-md p-6">
        <h1 className="text-3xl font-bold">Task Board</h1>
        <div className="mt-4 flex gap-2">
          <input value={title} onChange={e => setTitle(e.target.value)} className="flex-1 border rounded px-3 py-2" />
          <button onClick={add} className="px-4 py-2 rounded bg-black text-white"><Plus size={16} /></button>
        </div>
        <ul className="mt-6 space-y-2">
          {tasks.map(t => <li key={t.id} className="border rounded p-3">{t.title}</li>)}
        </ul>
      </main>
    )
  }

  /* @arkzen:web:page:index:end */
  ```

  ### Example B - Native-only tatemono (Expo + bare React Native)

  The shared native DSL and UI can target both stacks, but navigation APIs differ. Keep shared components stack-neutral and use paired `@arkzen:import:expo` / `@arkzen:import:rn` blocks for imports and code that differs by stack. This follows the shipped `hello-native` fixture.

  ```
  /* @arkzen:meta
  name: hello-native
  version: 1.0.0
  description: Native-only starter.
  auth: false
  */

  /* @arkzen:meta:native
  label: Hello Native
  expo:
    bundle_id: com.arkzen.hellonative
    scheme: hellonative
    version: 1.0.0
    orientation: portrait
    status_bar_style: dark
  */

  /* @arkzen:native:config
  theme:
    primary: "#111111"
    background: "#f5f5f5"
  */

  /* @arkzen:native:components:shared */

  /* @arkzen:import:expo */
  import React from 'react'
  import { View, Text, TouchableOpacity } from 'react-native'
  /* @arkzen:import:expo:end */

  /* @arkzen:import:rn */
  import React from 'react'
  import { View, Text, TouchableOpacity } from 'react-native'
  /* @arkzen:import:rn:end */

  export const PrimaryButton = ({ label, onPress }: { label: string; onPress: () => void }) => (
    <TouchableOpacity onPress={onPress} className="py-4 px-6 items-center bg-black">
      <Text className="text-white font-semibold">{label}</Text>
    </TouchableOpacity>
  )

  /* @arkzen:native:components:shared:end */

  /* @arkzen:native:page:index */
  /* @arkzen:native:page:layout:default */

  /* @arkzen:import:expo */
  import React from 'react'
  import { View, Text } from 'react-native'
  import { useRouter } from 'expo-router'
  /* @arkzen:import:expo:end */

  /* @arkzen:import:rn */
  import React from 'react'
  import { View, Text } from 'react-native'
  import { useNavigation } from '@react-navigation/native'
  /* @arkzen:import:rn:end */

  const IndexScreen = () => {
    /* @arkzen:import:expo */
    const router = useRouter()
    /* @arkzen:import:expo:end */
    /* @arkzen:import:rn */
    const navigation = useNavigation<any>()
    /* @arkzen:import:rn:end */
    return (
      <View className="flex-1 bg-neutral-50 px-6 pt-14">
        <Text className="text-4xl font-bold">Hello, Native</Text>
        <PrimaryButton label="Go to About" onPress={() => {
          /* @arkzen:import:expo */
          router.push('/hello-native/about' as any)
          /* @arkzen:import:expo:end */
          /* @arkzen:import:rn */
          navigation.navigate('hello-native/about' as never)
          /* @arkzen:import:rn:end */
        }} />
      </View>
    )
  }

  /* @arkzen:native:page:index:end */

  /* @arkzen:native:page:about */
  /* @arkzen:native:page:layout:default */

  /* @arkzen:import:expo */
  import React from 'react'
  import { View, Text } from 'react-native'
  import { useRouter } from 'expo-router'
  /* @arkzen:import:expo:end */

  /* @arkzen:import:rn */
  import React from 'react'
  import { View, Text } from 'react-native'
  import { useNavigation } from '@react-navigation/native'
  /* @arkzen:import:rn:end */

  const AboutScreen = () => {
    /* @arkzen:import:expo */
    const router = useRouter()
    /* @arkzen:import:expo:end */
    /* @arkzen:import:rn */
    const navigation = useNavigation<any>()
    /* @arkzen:import:rn:end */
    return (
      <View className="flex-1 bg-neutral-50 px-6 pt-14">
        <Text className="text-2xl font-bold">About</Text>
        <PrimaryButton label="Back" onPress={() => {
          /* @arkzen:import:expo */
          router.back()
          /* @arkzen:import:expo:end */
          /* @arkzen:import:rn */
          navigation.goBack()
          /* @arkzen:import:rn:end */
        }} />
      </View>
    )
  }

  /* @arkzen:native:page:about:end */
  ```

  (For a Lynx build of the same app add `native:components:lynx:shared` and `native:page:lynx:index` blocks - see `hello-native` for the full triple-target file.)

  ### Example C - Auth app with roles

  ```
  /* @arkzen:meta
  name: my-admin
  version: 1.0.0
  auth: true
  auth_seed:
    users:
      - { name: Admin, email: admin@my-admin.com, password: password123, role: admin }
      - { name: User,  email: user@my-admin.com,  password: password123, role: user }
  */

  /* @arkzen:api:reports
  model: Report
  controller: ReportController
  prefix: /api/my-admin/reports
  middleware: [auth, role:admin]
  resource: true
  endpoints:
    index: { method: GET, route: /, description: List reports, response: { type: paginated } }
  */

  /* @arkzen:web:page:login */
  /* @arkzen:web:page:layout:+guest */
  const LoginPage = () => <div>login form → useAuthStore</div>
  /* @arkzen:web:page:login:end */

  /* @arkzen:web:page:dashboard */
  /* @arkzen:web:page:layout:+auth */
  const DashboardPage = () => <div>protected</div>
  /* @arkzen:web:page:dashboard:end */
  ```

  ### Example D - Backend variants (`express-test` shape)

  Shared blocks once, then one variant per backend for every code body. `auth: true` creates per-tatemono users and the `/api/<slug>/auth/*` routes on every backend.

  ```
  /* @arkzen:meta
  name: express-test
  version: 1.0.0
  description: "Exercises the Express backend end to end"
  auth: true
  */

  /* @arkzen:database:tickets
  table: tickets
  timestamps: true
  columns:
    user_id:
      type: foreignId
      nullable: true
    title:
      type: string
      length: 255
    status:
      type: string
      length: 30
      default: open
  */

  /* @arkzen:api:tickets
  model: Ticket
  controller: TicketController
  prefix: /api/express-test
  middleware: [auth:sanctum]
  policy: true
  endpoints:
    index:  { method: GET, route: /tickets, description: List tickets, response: { type: collection } }
    stats:  { method: GET, route: /stats,   description: Custom endpoint, response: { type: single } }
  */

  /* @arkzen:endpoint:ts:stats
  */
  const total = await Ticket.count()
  return response.json({ total })
  /* @arkzen:endpoint:ts:stats:end */

  /* @arkzen:endpoint:php:stats
  */
  return response()->json(['total' => \App\Models\Arkzen\ExpressTest\Ticket::count()]);
  /* @arkzen:endpoint:php:stats:end */
  ```

  With `activeBackend: express` only the `:ts` block is read; with `laravel` only the `:php` block. If you delete the `:php` block, the tatemono is reported inactive on Laravel but keeps working on Express. The same shape extends to `:py`, `:java`, `:cs`, `:go` and `:rs` (Section 1F has one endpoint written in all seven).

  * * *

## ⚠️ SECTION 28B - KNOWN ENGINE QUIRKS (verify after building)

  Source audit notes are not a substitute for running an export on the selected backend/stack. Items below are known limitations or compatibility constraints; verify them against generated output before relying on them.

  **Resolved in the current source**

  - The Laravel model builder resolves `foreign:` references by either declared table name or the prefixed physical name before generating relations. The database migration still needs the physical table name required by the active backend (Section 7D).
  - Native Expo/bare-RN page blocks are filtered by the active parser target before duplicate-page validation.
  - Lynx page parsing accepts both `@arkzen:native:page:lynx:layout:<name>` and the shorter `@arkzen:native:page:layout:<name>` spelling.
  - Model/table warnings now pluralize consonant-`y` names such as `Inventory` → `inventories`; singular or irregular custom table names can still need manual review.
  - The table-name heuristic accepts conventional singular `*_log` tables such as `event_log` and `send_log`.
  - Laravel, Express, FastAPI, and Spring Boot class generators avoid duplicating Mail, Notification, and Job suffixes already present in identifiers. The `mail-test` fixture's `welcome-mail` identifier should generate `WelcomeMail`.

  **Remaining limitations**

  1. **`type: enum` is unsupported.** The validator rejects it, and schema generators now fail explicitly for unknown column types instead of silently coercing them to strings. Use `type: string` and enforce allowed values with endpoint validation.
  2. **Special endpoint types** (`command_run`, `job_dispatch`, `event_fire`) are backend-specific. Laravel and Laravel Inertia generate command/job/event maps from each Tatemono rather than hardcoding test fixture names; Express, FastAPI, Spring Boot, and ASP.NET also resolve declared names. Go executes declared `:go` job and console bodies with their `data` payload and interprets declared listener bodies with `event.Data`. Rust executes generated `:rs` job, manual/scheduled console bodies, and declared event listeners; schedules run in UTC and missed runs are not replayed. Validation/runtime parity across all backends is not guaranteed; use a custom endpoint body only where the backend supports its language/runtime.
  3. **Legacy plural `@arkzen:listeners:` blocks** remain unsupported; use singular `@arkzen:listener:` blocks. The `events-test` fixture has been migrated to the supported syntax.
  4. **Schema migrations are intentionally non-destructive.** Missing columns are added where supported; existing column definitions are not altered and columns absent from the DSL are not dropped. Laravel, Express, FastAPI, Spring Boot, Go, Rust, and ASP.NET report undeclared existing columns. Manually migrate existing data with backups when changing or removing existing columns.
  5. **Backend selection is project-level; code variants are per block.** A Tatemono with only `:php` bodies is inactive on Express or FastAPI. Shared YAML-only declarations remain unsuffixed; check variant coverage before switching backends.
  6. **Backend fixture coverage is incomplete.** `express-test-2` and `fastapi-test` exercise backend-specific variants; unrepresented feature combinations are not guaranteed by those fixtures.
  7. **`react-inertia` forces `laravel-inertia`.** Select another web stack before choosing a different backend.
  8. **Express parity remains a compatibility requirement, not proof of complete parity.** Compare behavior for every feature used by a Pluff builder, including SSE, uploads, resources, factories, queues, commands, events, mail, notifications, and realtime.
  9. **Express realtime authorization:** private/presence `owner` channels require a matching placeholder (for example `{id}`); public channels do not perform channel authorization.
  10. **Shared engine files are copied into frontend stacks.** Changes to `backends.ts`, `parser.ts`, or `validator.ts` must be synchronized to the frontend copies; `mizumi.js` also maintains backend display metadata.
  11. **Rust handlers load through `node start.js`.** Generated Rust bodies are compiled and the backend restarts once to load them.
  12. **ASP.NET Core bodies compile lazily.** C# syntax errors can surface on the first request. Uploads use local storage; jobs/events are in-process and non-durable; cron is not implemented.
  13. **Spring Boot jobs, events, and schedules are in memory.** Work is lost on restart; scheduled commands use an in-process minute cron. PostgreSQL behavior is not verified.
  14. **Raw SQL table names differ by variant.** `:cs` uses prefixed names; `:go` and `:rs` helpers use bare names in shipped fixtures (Section 1G).
  15. **Django is not a supported backend.** Unsupported `activeBackend` values are rejected instead of silently falling back to Laravel.
  16. **Unsuffixed legacy code bodies mean `:php`.** This remains a compatibility rule; `events-test` now marks its PHP endpoint bodies explicitly.
  17. **`@arkzen:module:rs` is Rust-only and supports one block per file.** The validator reports duplicate, missing, or extra end markers for Rust; the bridge still rejects malformed blocks if validation is bypassed.
  18. **Adding or renaming a backend is cross-cutting.** Update backend variant metadata, bridge labels, `mizumi.js`, setup/export routing, and every synchronized frontend copy together.

  * * *

## SECTION 27 - ACTIVE TATEMONOS (50)

  `frame-lab` (the Frames fixture, Section 19C) is newer than this list and is not counted below: `v1.0.0 auth:false web:index native:2 lynx:2 backends: shared only`.

  Format: `name vVersion auth | web pages | native (Expo/RN) screen count | Lynx page count | backend variants carried`. "shared only" means no code bodies, so the tatemono is active on every backend. "all 7" means `:php :ts :py :java :cs :go :rs`.

  ```
  animation-lab           v1.0.0   auth:false web:index                                 native:0  lynx:1  backends: shared only
  aspnet-ledger           v2.0.0   auth:false web:index                                 native:0  lynx:0  backends: cs
  aspnet-test             v2.0.0   auth:true  web:index                                 native:0  lynx:0  backends: cs
  asset-hub               v2.1.0   auth:false web:index                                 native:1  lynx:1  backends: shared only
  atelier                 v1.0.0   auth:false web:index                                 native:1  lynx:0  backends: shared only
  auth-test               v1.0.0   auth:true  web:login,register,dashboard              native:3  lynx:3  backends: shared only
  body-endpoint-handler   v1.0.0   auth:false web:index                                 native:1  lynx:1  backends: all 7
  body-mail-notification  v1.0.0   auth:true  web:login,register,dashboard              native:3  lynx:3  backends: all 7
  broadcast-test          v2.0.0   auth:true  web:login,register,dashboard              native:3  lynx:3  backends: shared only
  cafe-teresita           v3.0.0   auth:false web:index                                 native:0  lynx:0  backends: shared only
  crud-test               v1.0.0   auth:false web:index                                 native:1  lynx:1  backends: all 7
  dtr-geofencing          v2.0.0   auth:false web:index,admin                           native:2  lynx:0  backends: all 7
  errors-test             v1.2.0   auth:false web:index                                 native:1  lynx:1  backends: shared only
  ethan-pool              v1.0.1   auth:false web:index                                 native:0  lynx:0  backends: shared only
  ethereane               v2.0.2   auth:false web:index                                 native:0  lynx:0  backends: shared only
  events-test             v1.0.0   auth:false web:index                                 native:1  lynx:1  backends: all 7
  express-test            v1.0.0   auth:true  web:index                                 native:0  lynx:0  backends: ts+rs
  express-test-2          v1.0.0   auth:true  web:index                                 native:0  lynx:0  backends: ts
  fastapi-test            v1.0.0   auth:true  web:index                                 native:0  lynx:0  backends: py
  go-backend-test         v1.0.0   auth:false web:index                                 native:0  lynx:0  backends: shared only
  go-concurrency-lab      v1.0.0   auth:false web:index                                 native:0  lynx:0  backends: shared only
  hello-native            v1.0.0   auth:false web:-                                     native:2  lynx:2  backends: shared only
  hw-coffee               v2.0.0   auth:false web:index                                 native:0  lynx:0  backends: shared only
  inventory-management    v2.0.0   auth:false web:index                                 native:1  lynx:1  backends: all 7
  jo-payroll              v2.0.0   auth:false web:index,job-database,cash-atm,sss,+3    native:5  lynx:5  backends: all 7
  job-test                v1.0.0   auth:false web:dashboard                             native:1  lynx:1  backends: all 7
  kotoba                  v1.0.0   auth:true  web:index,login,register,dashboard,+8     native:12 lynx:0  backends: all 7
  lain098                 v4.0.0   auth:false web:index                                 native:0  lynx:0  backends: shared only
  layout-test             v1.0.0   auth:false web:index,panel,deep,guard-auth,+3        native:6  lynx:7  backends: shared only
  mail-test               v2.0.0   auth:true  web:login,register,dashboard              native:3  lynx:3  backends: all 7
  middleware-test         v2.1.0   auth:false web:index                                 native:1  lynx:1  backends: all 7
  mobile-sdui             v1.0.0   auth:false web:-                                     native:2  lynx:0  backends: shared only
  new-updates-styles      v2.0.0   auth:false web:index,about,features                  native:3  lynx:3  backends: shared only
  notification-test       v2.1.0   auth:true  web:login,register,dashboard              native:3  lynx:3  backends: all 7
  ollama-studio           v1.0.0   auth:false web:index                                 native:0  lynx:0  backends: py
  portfolio-test          v1.0.0   auth:false web:index                                 native:1  lynx:1  backends: shared only
  queue-flow              v1.0.0   auth:false web:index,join,admin                      native:0  lynx:0  backends: all 7
  roles-test              v2.1.0   auth:true  web:login,register,dashboard              native:3  lynx:3  backends: all 7
  rust-backend-test       v1.0.0   auth:false web:index                                 native:0  lynx:0  backends: shared only
  scheduler-test          v2.0.0   auth:false web:dashboard                             native:1  lynx:1  backends: all 7
  shan-shan               v2.0.0   auth:false web:index                                 native:0  lynx:0  backends: shared only
  shikaku                 v1.0.0   auth:true  web:login,register,index,editor           native:0  lynx:0  backends: shared only
  spring-ledger           v1.0.0   auth:false web:index                                 native:0  lynx:0  backends: java
  spring-test             v1.0.0   auth:false web:index                                 native:0  lynx:0  backends: shared only
  upload-test             v1.0.0   auth:false web:dashboard                             native:1  lynx:1  backends: shared only
  visual-lab              v1.0.0   auth:false web:index                                 native:0  lynx:0  backends: shared only
  ```

  Good references when generating: `hello-native` (native starter), `queue-flow` (routes + handlers + realtime), `roles-test` (auth + roles), `crud-test` (api + policy), `upload-test` (upload types), `layout-test` (layout chains), `scheduler-test` (console), `job-test` (jobs), `events-test` (events), `new-updates-styles` (styles), `animation-lab` (Expo/RN/Lynx animation + scripts + errors). `express-test` (backend variants: `:ts` + `:php`). Per-backend fixtures: `fastapi-test` (`:py`), `spring-test` and `spring-ledger` (`:java`), `aspnet-test` and `aspnet-ledger` (`:cs`), `go-backend-test` and `go-concurrency-lab` (Go), `rust-backend-test` (Rust), `ollama-studio` (AI chat through FastAPI). `body-endpoint-handler`, `crud-test`, `middleware-test`, `job-test`, `scheduler-test`, `events-test`, `mail-test`, `notification-test`, `roles-test` and `queue-flow` carry all seven variants and are the best references for translating one body across backends. `mobile-sdui` is a mobile-only server-driven UI demo.

  * * *

## PART G - GAMES - GODOT 4, UNITY & UNREAL DSL

  _Game DSL appendices. Not needed for web, app or backend work._

## APPENDIX - GODOT 4 GAME DSL

  Godot support is a separate export target, not a web, mobile, desktop, or backend stack. A Godot Tatemono is still a source file under `tatemonos/<name>/core.tsx`, but it uses the Godot marker set below. Export it through:

  ```bash
  node mizumi.js export <name> godot
  # or
  node mizumi.js export
  ```

  The generator writes to `projects/godot/<name>/` and does not read or use the active web stack or backend. Open the generated `project.godot` in Godot 4.

  ### Required blocks

  Every Godot Tatemono must include these blocks:

  - `/* @arkzen:meta */` - standard Pluff metadata. `name` must exactly match the folder name and contain only lowercase letters, digits, and hyphens.
  - `@arkzen:godot:project` - Godot project settings.
  - `@arkzen:godot:scene:<name>` - one or more scene declarations. The project `main_scene` must match a declared scene `path`.
  - `@arkzen:godot:behavior:player` - player GDScript behavior. It must extend `CharacterBody3D` and target a scene different from the main scene.
  - `@arkzen:godot:behavior:camera` - generated camera-follow behavior.
  - `@arkzen:godot:export` - at least one runnable export preset.

  `@arkzen:godot:scene:<name>` and other Godot blocks use a plain comment opening and a matching `:end` comment:

  ```tsx
  /* @arkzen:godot:project
  godot_version: "4.x"
  name: My Godot Game
  main_scene: res://scenes/main.tscn
  renderer: gl_compatibility
  window:
    width: 1280
    height: 720
    resizable: true
  display:
    viewport_width: 640
    viewport_height: 360
    stretch_mode: canvas_items
    pixel_art: true
  */
  /* @arkzen:godot:project:end */
  ```

  ### Project rules

  - `godot_version` must be `4.x` or a Godot 4 minor form such as `4.7`.
  - Supported renderers are `gl_compatibility`, `mobile`, and `forward_plus`.
  - `main_scene` and every scene/instance/script path must be safe `res://...` paths. Scene paths end in `.tscn`; behavior scripts end in `.gd`; `..` and backslashes are invalid.
  - Positive integer `window.width` and `window.height` are supported.
  - `display.stretch_mode` is currently generated when documented by the engine; use `canvas_items` for pixel-style 2D overlays.

  ### Optional and repeated blocks

  - `@arkzen:godot:world` - procedural world data: name, `tile_size`, `grid_width`, `grid_depth`, `block_height`, `world_margin`, seed, `props`, `npcs`, `dialogues`, and optional `visuals`.
  - `@arkzen:godot:input` - mapping of action names to keys. Action names use lowercase letters, digits, and underscores. Use plural key arrays such as `keys: [A, LEFT]`.
  - `@arkzen:godot:assets` - texture assets grouped under `textures`, with `source`, optional `filter`, and optional `alpha`.
  - `@arkzen:godot:multiplayer` - optional ENet host/join and server-authoritative player movement. This feature is opt-in and does not provide matchmaking, accounts, relay servers, or Web export support.
  - Additional `@arkzen:godot:scene:<name>` blocks may be declared when representing separate scenes or instances.

  ```tsx
  /* @arkzen:godot:input
  actions:
    move_left:
      keys: [A, LEFT]
    move_right:
      keys: [D, RIGHT]
    move_up:
      keys: [W, UP]
    move_down:
      keys: [S, DOWN]
    interact:
      keys: [E, ENTER]
    run:
      keys: [SHIFT]
    jump:
      keys: [SPACE]
  */
  /* @arkzen:godot:input:end */
  ```

  ```tsx
  /* @arkzen:godot:assets
  textures:
    player_sheet:
      source: assets/images/character1.png
      filter: nearest
      alpha: true
    ground:
      source: assets/images/tile-grass.png
      filter: nearest
  */
  /* @arkzen:godot:assets:end */
  ```

  Relative asset sources are resolved from the Tatemono directory. Supported asset categories include images, audio, fonts, models, videos, and JSON/XML/YAML/TOML/CSV data by file extension. Copy only declared assets; missing optional assets produce generator warnings, while missing required assets can fail export.

  ### World visuals and interaction

  The optional `visuals` mapping in `@arkzen:godot:world` configures the generated shader sky and `WorldEnvironment`. Texture values refer to names declared in `@arkzen:godot:assets`.

  ```yaml
  visuals:
    sky:
      zenith_color: "#1565c0"
      horizon_color: "#e1f5fe"
      gradient_texture: sky_layer_0
      cloud_layers: [sky_layer_1, sky_layer_2, sky_layer_3]
      cloud_speed: 0.004
      sun_azimuth: -35
      sun_elevation: 35
      ray_strength: 0.14
    fog:
      color: "#e1f5fe"
      density: 0.0006
      volumetric: true
      volumetric_density: 0.0012
    lighting:
      ambient_color: "#c8e8ff"
      ambient_energy: 0.72
    post_processing:
      tonemap: aces
      glow: true
      glow_intensity: 0.55
      bloom: 0.08
      ssao: true
      ssao_radius: 1.5
      ssao_intensity: 1.15
      ssil: false
      ssil_radius: 5.0
      ssil_intensity: 0.35
      ssr: true
      ssr_max_steps: 96
      ssr_depth_tolerance: 0.2
  ```

  - `sky.zenith_color` and `sky.horizon_color` are `#RRGGBB` colors. `gradient_texture`, when present, must name a declared texture.
  - `sky.cloud_layers` is optional and accepts up to three declared texture names. `sky.cloud_speed` is optional and must be between 0 and 1. `sun_azimuth` (-360 to 360 degrees), `sun_elevation` (-90 to 90 degrees), and `ray_strength` (0 to 2) control the shader sun, halo, and rays.
  - `fog.color` is an optional `#RRGGBB` color; `fog.density` and `volumetric_density` must be non-negative. Volumetric fog requires the `forward_plus` renderer and a `DirectionalLight3D` with volumetric fog energy enabled.
  - `lighting.ambient_color` is an optional `#RRGGBB` color; `lighting.ambient_energy` must be non-negative.
  - `post_processing.tonemap` accepts `linear`, `reinhardt`, `filmic`, or `aces`. `glow`, `ssao`, `ssil`, and `ssr` are optional booleans. Their intensity/radius fields, `ssr_depth_tolerance`, and `bloom` are optional non-negative numbers; `ssr_max_steps` must be a positive integer. Volumetric fog, SSAO, SSIL, SSR, and glow require `renderer: forward_plus`; they do not run in Compatibility mode.
  - The generated Godot environment supports ACES tone mapping, multi-level bloom, screen-space ambient occlusion/indirect lighting/reflections, and volumetric light scattering. Its sky is rendered as a real Godot sky background (not a large mesh); this keeps it behind scene objects at every camera distance. Use restraint with fog and bloom to preserve contrast and avoid washing out pixel-art textures.

  NPC conversation input can be configured under `world.npcs`:

  ```yaml
  npcs:
    count: 10
    spawn_range: 14
    interact_radius: 1.2
    speed: 0.025
    wander_min: 60
    wander_max: 240
    interact_action: interact
  dialogues:
    - ["Hello, traveler.", "Welcome to this place."]
  ```

  `interact_action` is optional and must name an action declared in `@arkzen:godot:input`. `dialogues` is an optional list of lists of strings. The generated world animates wandering NPCs, shows a nearby interaction prompt and dialogue panel, pauses player movement during dialogue, and displays a live minimap.

  ### Scene declarations

  Supported root and child node types include `Node`, `Node2D`, `Node3D`, `WorldEnvironment`, `DirectionalLight3D`, `OmniLight3D` (point light), `SpotLight3D`, `MeshInstance3D`, `StaticBody3D`, `RigidBody3D`, `CharacterBody3D`, `CollisionShape3D`, `Camera3D`, `Sprite3D`, `AnimatedSprite3D`, `AudioStreamPlayer`, and `AudioStreamPlayer3D`.

  Supported mesh and shape types are limited to `PlaneMesh`, `BoxMesh`, `CapsuleMesh`, `SphereMesh`, `CylinderMesh`, `BoxShape3D`, `CapsuleShape3D`, and `SphereShape3D`.

  Point and spot lights are plain nodes whose Godot properties go under `properties`, for example `light_energy`, `light_color`, `shadow_enabled`, `omni_range` (`OmniLight3D`) and `spot_range` / `spot_angle` (`SpotLight3D`). Unknown properties are ignored with a warning at runtime, like for every other node.

  `RigidBody3D` is a dynamic physics body. Give it a `CollisionShape3D` component and, if it should be visible, a `MeshInstance3D` component; tune it with Godot properties under `properties` such as `mass`, `gravity_scale` (0 for no gravity) and `freeze`. It is the Godot counterpart of the Unity `rigidbody` and Unreal `physics` components.

  A node of type `Node3D`, `MeshInstance3D`, `StaticBody3D`, `DirectionalLight3D`, `OmniLight3D`, `SpotLight3D`, `Sprite3D` or `AnimatedSprite3D` can take a node-level `rotate` field that spins it about its local axis every frame, matching the Unity and Unreal `rotate` component:

  ```yaml
  - name: Beacon
    type: MeshInstance3D
    rotate:
      axis: [0, 1, 0]   # default, three numbers that are not all zero
      speed: 45          # degrees per second, default 45
  ```

  `rotate` is rejected on `CharacterBody3D`, `RigidBody3D`, cameras, `WorldEnvironment`, `Node` and `Node2D`.

  `AudioStreamPlayer` (non-spatial) and `AudioStreamPlayer3D` (positional) nodes can take a node-level `audio` field that plays a declared audio asset, with the same fields as the Unity `audio_source` component:

  ```yaml
  - name: Ambience
    type: AudioStreamPlayer3D
    audio:
      clip: wind_loop     # required, a name declared under `audio:` in @arkzen:godot:assets
      volume: 0.8         # 0 to 1, default 1
      loop: true          # default false
      play_on_awake: true # default true
  ```

  Declare the file in the assets block (`audio:` group, `name:` then `source: assets/audio/<file>`). `clip` must name an audio asset, not a texture. `loop` is supported for Ogg Vorbis, MP3 and 8 or 16 bit WAV files; other formats play once with a warning. Spatial settings such as `max_distance` or `unit_size` can go under `properties`.

  **Events.** Game logic talks through named events, so components never need to know about each other. Optionally declare the names in `@arkzen:godot:events` (closing with `/* @arkzen:godot:events:end */`):

  ```yaml
  enemy_died:
    description: An enemy ran out of health.
  level_up: {}
  ```

  Declared names become constants in the generated `res://scripts/pluff_game.gd` (`PluffGame.ENEMY_DIED`) and a component field of type `event` accepts only declared names. The script is always generated and also accepts undeclared names. Load it where you need it with `const PluffGame = preload("res://scripts/pluff_game.gd")`, then `PluffGame.on("enemy_died", _on_enemy_died)`, `PluffGame.off(...)`, `PluffGame.emit("enemy_died", {"enemy": self})` and `PluffGame.clear()`. Handlers receive the data dictionary. Listeners whose object was freed are skipped and removed the next time that event is sent. It works on Godot 4.0 and later, because the listeners live in the engine's own metadata and not in a static variable.

  **Custom components** let a Tatemono add its own GDScript logic. Declare one with `@arkzen:godot:component:<name>` (closing with `/* @arkzen:godot:component:<name>:end */`) and ship its script with an `@arkzen:file` block:

  ```yaml
  script: scripts/health.gd         # required, a project path ending in .gd, must be written by an @arkzen:file block
  fields:
    max:    { type: number, default: 100, min: 1 }
    team:   { type: enum, values: [player, enemy], default: enemy }
    target: { type: node }          # a node in the same scene
    sound:  { type: asset, kind: audio }
    extra:  { type: any }           # any plain value, passed through untouched
  ```

  Field types are the same as in Unity and Unreal (`number`, `integer`, `boolean`, `string`, `color`, `vector2`, `vector3`, `enum`, `list`, `node`, `asset`, `event`, `any`). `asset` fields can use the kinds `image`, `audio`, `font` and `model`, matching the `textures`, `audio`, `fonts` and `models` asset groups. Godot attaches the script file directly, so `class` is not allowed. Use the component inside a `components` list by its name, for example `- type: health` with `max: 40`; every value is checked against the declaration and a component can appear once per parent. It becomes a child node named after the component, created from the script's own base type (so the script may `extends Node`, `Node3D` and so on). Once the whole scene is built, Godot calls `pluff_configure(config: Dictionary)` on it; `node` fields arrive as the actual nodes (found by name from the scene root), `asset` fields as loaded resources, and `any` fields as plain dictionaries and arrays. `_ready` runs before the values arrive, so read them in `pluff_configure`. In the player scene custom components must be listed directly in the scene's `components`; nested uses are rejected.

  ```tsx
  /* @arkzen:godot:scene:player
  path: res://scenes/player.tscn
  root:
    name: Player
    type: CharacterBody3D
    properties:
      position: [0, 0.5, 0]
  components:
    - type: CollisionShape3D
      name: PlayerCollision
      shape:
        type: CapsuleShape3D
        radius: 0.25
        height: 0.9
    - type: AnimatedSprite3D
      name: Sprite
      texture: player_sheet
      position: [0, 0.25, 0]
      pixel_size: 0.03125
      billboard: enabled
      animation:
        columns: 6
        rows: 8
        directions: [down, left, right, up]
        idle_row_offset: 0
        walk_row_offset: 4
        frames_per_second: 8
        run_frames_per_second: 20
  */
  /* @arkzen:godot:scene:player:end */
  ```

  For `AnimatedSprite3D`, `columns` and `rows` must be positive integers. `directions` must be a non-empty list. `idle_row_offset`, `walk_row_offset`, and optional `run_row_offset` must stay within the sprite-sheet rows. `run_row_offset` defaults to `walk_row_offset`; `run_frames_per_second` defaults to 1.65 times `frames_per_second`. When `movement.run_action` is configured, the generated controller plays `run_<direction>` while that input is held, using the walk row by default or the configured run row. `pixel_size` scales each source pixel in world units; tune the sprite's local `position` to align its feet with the ground. Scene instances must reference a declared scene path.

  ### Behavior declarations

  The player behavior uses this shape:

  ```tsx
  /* @arkzen:godot:behavior:player
  script: res://scripts/player.gd
  scene: res://scenes/player.tscn
  language: gdscript
  extends: CharacterBody3D
  movement:
    input: [move_left, move_right, move_up, move_down]
    speed: 4.0
    run_action: run
    run_multiplier: 1.65
    jump_action: jump
    jump_velocity: 6.5
    acceleration: 18
    deceleration: 24
    camera_relative: true
    normalize_diagonal: true
    gravity: project_default
  animation:
    moving: walk_{direction}
    idle: idle_{direction}
    facing_priority: dominant_axis
  */
  /* @arkzen:godot:behavior:player:end */
  ```

  `language` must be `gdscript`; `extends` must be `CharacterBody3D`; movement input names should match declared `@arkzen:godot:input` actions. Optional `movement.run_action` names a declared input action and `movement.run_multiplier` scales movement speed while it is held. `movement.camera_relative` is an optional boolean, defaults to `false`, and makes player movement and sprite facing follow the active camera when enabled. Optional `movement.jump_action` must name a declared input action and requires `gravity: project_default`; `jump_velocity` requires `jump_action` and defaults to `6.5`. Optional positive `movement.acceleration` and `movement.deceleration` set horizontal speed ramp-up and slowdown rates; unspecified rates retain immediate movement for that phase. The camera behavior uses `script`, `node`, `target`, `projection`, `follow.offset`, `follow.smoothing`, and optional `look_at.target_offset`. Its optional `zoom` mapping supports positive `min_distance`, `max_distance`, `step`, and `mouse_sensitivity`, plus `min_pitch` and `max_pitch` in radians with `0 <= min_pitch < max_pitch <= PI`. Mouse wheel changes distance and right-drag orbits the camera.

  ### Optional ENet multiplayer

  Add this block to enable a generated Host/Join/Leave panel and direct-IP co-op:

  ```tsx
  /* @arkzen:godot:multiplayer
  enabled: true
  port: 24567
  max_clients: 8
  sync_rate: 20
  default_address: 127.0.0.1
  */
  /* @arkzen:godot:multiplayer:end */
  ```

  `enabled` may only be `true`. `port` is an integer from 1024 to 65535 (default 24567), `max_clients` is 1–64 (default 8), `sync_rate` is 1–60 updates per second (default 20), and `default_address` is a non-empty host/IP string used to prefill the Join field. The generated ENet host simulates player movement and broadcasts positions; clients send input rather than authoritative positions. The main scene must contain exactly one instance of the player scene. Both peers must run compatible builds. Joining across the internet may require the host to allow/forward the configured UDP port; this feature has no matchmaking, accounts, relay, or encryption layer and must not be used for trusted competitive play. ENet multiplayer is not supported by this generated Web preset; disable it with `runnable: false` or omit that export preset.

  Do not invent arbitrary GDScript methods or DSL markers. The current validator supports generated player and camera behaviors, plus the optional generated multiplayer manager; custom behavior names are rejected.

  ### Export presets

  ```tsx
  /* @arkzen:godot:export
  presets:
    windows:
      runnable: true
    linux:
      runnable: true
    macos:
      runnable: true
    web:
      runnable: true
  */
  /* @arkzen:godot:export:end */
  ```

  Supported preset keys are `windows`, `linux`, `macos`, and `web`. Each preset must set boolean `runnable: true|false`. The generator writes platform keys under `[preset.*.options]`, so include the runnable presets rather than manually creating export preset files.

  ### AI generation rules

  - Copy the exact marker opening and matching `:end` comment format.
  - Keep all YAML block bodies valid YAML mappings.
  - Do not treat Godot DSL blocks as ordinary web/frontend or backend blocks; the Godot exporter ignores backend variants and active web/backend state.
  - Do not add unsupported nodes, behavior names, renderer values, preset names, or arbitrary scene properties.
  - Declared assets must exist under the Tatemono folder before export; use paths relative to `tatemonos/<name>/`.
  - Every instance and behavior scene reference should point to a declared `res://scenes/*.tscn` path.
  - If changing the generator itself, add regression coverage under `engine/game/godot/generator.test.js` and regenerate the godot-game fixture before committing.
  - Generate in Godot 4 syntax: prefer explicit typed variables in generated GDScript, and never shadow the `_physics_process(delta: float)` parameter with another local named `delta`.
  - Use `node mizumi.js export <name> godot` for a direct isolated export. Do not use this for mobile or desktop screenshot automation; Godot is an export-only game category for now.

  Reference implementation: `tatemonos/godot-game/core.tsx` and `engine/game/godot/generator.js`.

  **GODOT CHECKLIST**
  - [ ] Standard `@arkzen:meta` name matches the Tatemono folder.
  - [ ] A required `godot:project` block is present and valid.
  - [ ] At least one `godot:scene:<name>` block declares a path equal to `main_scene`.
  - [ ] Required `godot:behavior:player` and `godot:behavior:camera` blocks use `gdscript`.
  - [ ] Player extends `CharacterBody3D` and references a scene distinct from the main scene.
  - [ ] Scene node types, mesh types, shape types, and `res://` paths pass the validator.
  - [ ] Animated sprite dimensions, rows, offsets, and directions are valid.
  - [ ] Input action names and movement animation references are consistent.
  - [ ] Asset paths exist and use supported extensions.
  - [ ] Optional world visual textures are declared; colors and numeric settings use supported values.
  - [ ] Optional NPC `interact_action` references a declared input action and dialogue values are lists of strings.
  - [ ] `movement.camera_relative`, when present, is a boolean.
  - [ ] Optional run actions are declared in `godot:input`, and run sheet rows/speeds fit the animation data.
  - [ ] Optional jump actions are declared in `godot:input`; jumping uses project-default gravity.
  - [ ] Optional acceleration and deceleration values are positive, and camera zoom limits are valid.
  - [ ] Optional multiplayer settings are in range and ENet games do not enable the Web export preset.
  - [ ] Export presets contain only supported platform keys and boolean `runnable` values.
  - [ ] Every opening marker closes with the exact matching `/* @arkzen:<marker>:end */`.

  * * *

## APPENDIX - UNITY GAME DSL

  Unity support is a standalone export target. A Unity game Tatemono still lives in `tatemonos/<name>/core.tsx`, but does not need web/native pages or a backend. Export with:

  ```sh
  node mizumi.js export dino-runner unity
  # or
  node export.js dino-runner --stack=unity
  # general Unity-native scene Tatemono
  node mizumi.js export unity-scene-starter unity
  ```

  The generator writes a complete Unity Editor project to `projects/unity/<name>/`. Unity Editor is not required to generate files, but is required to import, preview, or build the project. Generated projects include the main scene, C# gameplay script, SVG source art, Package Manager dependencies, a Windows build entry point, and a GameCI workflow template.

  Unity now has two game modes: `dino_runner` keeps the compact runner template, while `mode: scene` generates general Unity-native 2D/3D scenes. The latter is the extensible path for game projects; neither mode translates Godot GDScript or the Godot DSL.

  Do not mix up the closing rule of the two engines. Every Godot block (`godot:project`, `godot:world`, `godot:input`, `godot:assets`, `godot:scene:<name>`, `godot:behavior:*`, `godot:multiplayer`, `godot:export`) ends with a matching `:end` comment. The Unity runner blocks (`unity:project`, `unity:game`, `unity:visuals`, `unity:controls`, `unity:environment`, `unity:assets`, `unity:export`) end with only a bare `*/` and never have `:end`. The one Unity block that does close with `:end` is `unity:scene:<name>`.

  ### Runner template mode

  The runner template uses the `dino_runner` game type. The project declaration takes a Unity editor version and optional desktop resolution/SVG scale:

  ```tsx
  /* @arkzen:unity:project
  unity_version: 6000.0.38f1
  name: Pluff Dino Runner
  width: 1280
  height: 720
  pixels_per_unit: 100
  */

  /* @arkzen:unity:game
  type: dino_runner
  dinosaur: dino
  obstacle: cactus
  jump_key: Space
  gravity: -30
  jump_velocity: 12.5
  ground_y: -2
  scroll_speed: 7.5
  spawn_interval_min: 1.1
  spawn_interval_max: 2
  */

  /* @arkzen:unity:visuals
  background_color: "#b3e0f5"
  ground_color: "#338a4f"
  dinosaur_tint: "#ffffff"
  obstacle_tint: "#ffffff"
  camera_size: 5
  ground_thickness: 0.22
  ground_width: 24
  dinosaur_size: 1.75
  obstacle_width: 0.9
  obstacle_height: 1.25
  */

  /* @arkzen:unity:controls
  restart_key: R
  pointer_enabled: true
  */

  /* @arkzen:unity:assets
    dino:
      source: assets/dino.svg
    cactus:
      source: assets/cactus.svg
  */
  ```

  `unity_version` must be a full explicit editor version such as `6000.0.38f1`. The supported game type is `dino_runner`. `dinosaur` and `obstacle` must name declared SVG assets. `jump_key` is one of Unity's supported `KeyCode` names: `Space`, `UpArrow`, `W`, `Z`, or `Return`. Gravity must be negative; jump velocity, scroll speed, and spawn intervals must be positive; maximum spawn interval cannot be smaller than minimum. The display width, height, and pixels-per-unit are positive integers and default to 1280, 720, and 100. SVGs are imported through `com.unity.vectorgraphics` and must exist inside the Tatemono's `assets/` directory.

  Optional `@arkzen:unity:visuals` settings configure `background_color`, `ground_color`, `dinosaur_tint`, and `obstacle_tint` as `#RRGGBB`; `camera_size`, `ground_thickness`, `ground_width`, `dinosaur_size`, `obstacle_width`, and `obstacle_height` are positive numbers. These settings affect the generated camera, sprites, and ground. `camera_size` is capped at 20. Optional `@arkzen:unity:controls` supports `restart_key` (`R`, `Return`, `Escape`, or `Backspace`) and `pointer_enabled` (boolean, default `true`). The configured jump key always works; pointer input can be disabled. Both blocks are optional and have the defaults shown above.

  The generated runner uses the configured jump key and, by default, mouse click/tap, scrolls cactus obstacles toward the dinosaur, tracks score, detects collisions, and restarts with the configured key or pointer input.

  ### General scene mode

  Set `mode: scene` in `@arkzen:unity:project` to use the scene generator. It requires `main_scene` as a safe `Assets/Scenes/<name>.unity` path and one or more matching scene blocks. Scenes are described declaratively; the generator creates Unity scene assets, then builds the declared hierarchy and components when the scene starts.

  ```tsx
  /* @arkzen:unity:project
  mode: scene
  unity_version: 6000.0.38f1
  name: My Unity Game
  main_scene: Assets/Scenes/Main.unity
  width: 1280
  height: 720
  */

  /* @arkzen:unity:environment
  ambient_color: "#a9c7d7"
  ambient_intensity: 0.8
  fog_enabled: true
  fog_color: "#c5e0dc"
  fog_density: 0.008
  */

  /* @arkzen:unity:scene:main
  path: Assets/Scenes/Main.unity
  nodes:
    - name: Ground
      type: cube
      position: [0, -0.5, 0]
      scale: [20, 1, 20]
      color: "#456b46"
      components:
        - type: box_collider
          size: [1, 1, 1]
    - name: Player
      type: capsule
      position: [0, 1, 0]
      components:
        - type: character_controller
          speed: 5
          jump_height: 1.6
    - name: Sun
      type: light
      light_type: directional
      rotation: [45, -30, 0]
      intensity: 1.2
      shadows: true
    - name: MainCamera
      type: camera
      main: true
      position: [0, 4, -7]
      components:
        - type: camera_follow
          target: Player
          offset: [0, 4, -7]
          smooth_speed: 8
  */
  /* @arkzen:unity:scene:main:end */

  /* @arkzen:unity:export
  targets: [windows, linux, macos, webgl]
  */
  ```

  Project width/height default to 1280x720. Scene names and object names must be unique within each scene. The main scene path must match exactly one declared scene. Supported object types are `empty`, `cube`, `sphere`, `capsule`, `cylinder`, `plane`, `quad`, `sprite`, `model`, `camera`, and `light`. All objects accept optional `position`, `rotation`, `scale`, and nested `children`; renderable objects accept `color` and `emission` (`#RRGGBB`). Sprite/model references must name a declared asset. Each scene needs exactly one camera with `main: true`. Camera options include `projection: perspective|orthographic`, `field_of_view`, `orthographic_size`, and background `color`.

  `@arkzen:unity:assets` is an optional mapping of asset names to `source: assets/...` paths. Scene mode supports Unity-importable image/SVG, model, and audio formats. Assets are copied into `Assets/Resources/` under their logical names; SVG sprites require the Vector Graphics package. Files must exist within the Tatemono's assets folder and be regular files.

  `@arkzen:unity:environment` optionally accepts `ambient_color`, `ambient_intensity`, `fog_enabled`, `fog_color`, and `fog_density`. Lights are scene objects with `light_type: directional|point|spot`, `intensity`, `range`, `spot_angle`, `shadows`, and optional color.

  Supported scene components:

  - `box_collider` (`size`, `center`), `sphere_collider` (`radius`, `center`), and `capsule_collider` (`radius`, `height`, `center`) configure 3D collision shapes; `rigidbody` sets `mass`, `use_gravity`, and `is_kinematic`.
  - `character_controller` provides configurable WASD/arrow movement and jumping using Unity's `CharacterController`; `speed`, `jump_height`, `gravity`, `keys`, and `camera_relative` customize it. Optional sprint and ramping, like the Godot player behavior: `run_multiplier` (a number of at least 1) turns on running, so holding the run key multiplies `speed`; the run key is `keys.run`, else the project `run` input action, else `LeftShift`. `acceleration` and `deceleration` (m/s², positive) ramp the horizontal speed up and down. With neither rate set, movement starts and stops immediately as before. Key names may be written in the engine-neutral spelling (`Space`, `SPACE`, `Up`, `Shift`, `Enter`); the generator maps them to Unity's `KeyCode` names (`Space`, `UpArrow`, `LeftShift`, `Return`), and the Unity names keep working. Each `keys` action may also list up to four distinct keys, for example `forward: [W, Up]` or `jump: [Space, Enter]`, and any one of them triggers the action (the same idea as Godot's `keys: [A, LEFT]`). This applies to `character_controller`, `top_down_controller_2d` and `platform_controller_2d`. Letters A-Z are accepted for every controller slot. The project block also accepts an optional `input` mapping with the same shape as the Godot `godot:input` block, for example `input: { actions: { move_up: { keys: [W, UP] }, jump: { keys: [SPACE] } } }` (action names are lowercase letters, digits and underscores). Controllers that do not set their own `keys` take their keys from the conventional actions `move_up` (forward / up), `move_down` (backward / down), `move_left`, `move_right` and `jump`; a controller's own `keys` still win, and anything not set anywhere keeps the WASD and Space defaults. Keys may be letters A-Z or `Space`, the four arrows, `LeftShift` and `Return` (2D controllers accept fewer named keys), and other action names such as `interact` or `run` are validated but not used by any controller yet.
  - **NPCs, dialogue and minimap.** An `npc` component turns any scene object into a character the player can walk up to and talk to:

    ```yaml
    components:
      - type: npc
        id: elder_1                 # optional lowercase id, for your own code
        name: Maren                 # shown in the dialogue box (one name for an explicit npc)
        dialogue:                   # one conversation, or a list of conversations (the next one opens on each talk)
          - "Hello, traveler."
          - "Welcome."
        interact_radius: 1.2        # meters, default 1.2
        interact_action: interact   # a name from the project input actions, default interact (E when none is declared)
        wander:                     # leave out for a stationary npc; true uses all defaults
          radius: 4                 # meters from where it starts
          speed: 1.5                # m/s
          wait_min: 1               # seconds between moves
          wait_max: 4
          idle_chance: 0.25         # chance to stand still instead of walking
        on_interact: met_elder      # an event sent when the player starts talking
        custom: false               # true = only register it for your own code; no dialogue, wander or interact settings allowed
    ```

    The talk keys come from the project `input.actions` entry named by `interact_action`. Walking into range shows a prompt, pressing the key opens the dialogue, pressing it again advances, and the last line closes it. While a dialogue is open the player's movement is switched off and that npc stands still. Wandering is a random walk inside `radius` with a forward check, so npcs avoid what they would walk into but do not path around large structures. A scene gets the UI system when it has an npc with built-in behavior or the minimap is on.

    The look of the prompt, dialogue box and minimap is set in an optional `ui` mapping inside `@arkzen:unity:project`. Everything has a built-in default and everything can be changed:

    ```yaml
    ui:
      prompt:   { text: "[{key}] speak to {name}", style: { background: "#00000099", text_color: "#FFEEAA", font_size: 22, anchor: bottom, offset: [0, 40] } }
      dialogue: { show_name: true, style: { texture: panel, width: 640, height: 160, padding: 16, opacity: 0.9 }, name_style: { text_color: "#88CCFF" } }
      minimap:  { shape: circle, size: [140, 140], anchor: bottom-left, offset: [20, 20], range: 30, rotate_with_player: true,
                  style: { texture: ring }, markers: { player: { color: "#00FF88", size: 8, shape: triangle }, npc: { texture: icon, size: 10 } } }
    ```

    Style properties are `background`, `text_color` and `border_color` (`#RRGGBB` or `#RRGGBBAA`), `border_width`, `padding`, `font_size`, `opacity`, `width`, `height`, `anchor` (`top-left`, `top`, `top-right`, `left`, `center`, `right`, `bottom-left`, `bottom`, `bottom-right`), `offset`, `texture` and `font`; only what you set is used. `offset` is the margin in pixels from the anchored edge (on a centered axis it is a plain shift, right and down positive), and `texture` must name a declared image asset. The prompt text may use `{key}` and `{name}`. The minimap is off unless a `minimap` section is present (`enabled: false` turns it off again); `range` is the half-width in meters around the player or `auto` to fit every npc, `shape` is `rect` or `circle`, and markers can be `dot`, `square` or `triangle` or an image (a marker image is drawn as is, `color` applies only to the built-in shapes). Switch a part off with `enabled: false`, or draw everything yourself with `renderer: custom`, which keeps the npc logic and events running and cannot be combined with `prompt`, `dialogue` or `minimap`. Unity has no font assets yet, so `font` is rejected here.

    The system sends these events, which any listener can use (a component `event` field accepts them, and a Tatemono cannot declare them again): `npc_in_range`, `npc_out_of_range`, `dialogue_open`, `dialogue_line` (with `text` and `index`) and `dialogue_close`, all with `npc` (the id, or the object name) and `name`, plus each npc's own `on_interact` event.

  - **Events.** Game logic talks through named events, so components never need to know about each other. Optionally declare the names in `@arkzen:unity:events` (a plain block that closes with `*/`):

    ```yaml
    enemy_died:
      description: An enemy ran out of health.
    level_up: {}
    ```

    Declared names become constants (`PluffEvents.EnemyDied`) and a component field of type `event` accepts only declared names, so a typo is caught when the Tatemono is generated. The event bus itself is always there and also accepts names that were never declared: `PluffGame.On("enemy_died", handler)`, `PluffGame.Off(...)`, `PluffGame.Emit("enemy_died", data)` where the handler is an `Action<Dictionary<string, object>>`. A listener that throws is logged and the others still run, and the scene loader clears every listener when a scene loads.

  - **Engine properties.** Any scene object can take a `properties` mapping that sets any public property or field the engine exposes, so nothing the DSL does not know about is out of reach:

    ```yaml
    properties:
      Light: { range: 25, shadowStrength: 0.6, color: "#FFAA00" }   # a component on the object, by its class name
      GameObject: { tag: Enemy, layer: 8 }                         # the object itself
    ```

    Each key is `GameObject` or the class name of a component on the object (a built-in one, or one you declared); each value is set by reflection after every component exists. Values convert to the property's type: numbers, booleans, strings, enum names (`Off`), `#RRGGBB` colors or 3 to 4 numbers for `Color`, 2 to 4 numbers for `Vector2` to `Vector4`, 3 numbers (degrees) for `Quaternion`, and an asset name for an engine asset type such as `AudioClip`. The generator checks only the shape, because the properties belong to the engine; a target or property that cannot be found, or a value that does not fit, is logged as a warning and skipped. Godot's flat `properties` plays the same role for a node's own properties.

  - **Custom components** let a Tatemono add its own logic. Declare one with `@arkzen:unity:component:<name>` (closes with `/* @arkzen:unity:component:<name>:end */`) and ship its C# script with an `@arkzen:file` block:

    ```yaml
    script: Assets/Scripts/Health.cs      # required, under Assets/, must be written by an @arkzen:file block
    class: Health                         # optional, default is the name in PascalCase
    fields:
      max:    { type: number, default: 100, min: 1 }
      team:   { type: enum, values: [player, enemy], default: enemy }
      target: { type: node }              # an object in the same scene
      sound:  { type: asset, kind: audio }
      extra:  { type: any }               # any plain value, passed through untouched
    ```

    Field types are `number`, `integer` (both with `min` and `max`), `boolean`, `string`, `color`, `vector2`, `vector3`, `enum` (with `values`), `list` (with `of` and `max_items`), `node`, `asset` (with `kind`: `any`, `image`, `audio`, `model`), `event` (the name of a declared event) and `any`. A field can be `required` or have a `default`, not both. Use the component in a scene's `components` by its name, for example `- type: health` with `max: 40`; every value is checked against the declaration and a built-in component name cannot be reused. The class must be a `MonoBehaviour` in the global namespace. If it implements `IPluffComponent`, the loader calls `PluffConfigure(PluffConfig config)` once the whole scene is built, so node references already resolve. `PluffConfig` offers `GetNumber`, `GetInt`, `GetBool`, `GetString`, `GetColor`, `GetVector2`, `GetVector3`, `GetList`, `GetNode`, `GetNodes`, `GetAsset<T>`, `GetAssets<T>`, `GetRaw` (the parsed value of any field, which is how `any` fields are read), `Has` and `Keys`. Declared components are an open way to build combat, stats, quests or anything else without engine support.
  - `rotate` applies local-axis rotation; `camera_follow` follows a named scene object with offset and smoothing. An optional `zoom` mapping (`min_distance`, `max_distance`, `step`, all in meters, defaults 2, 16 and 1) lets the mouse wheel change the follow distance along the offset direction; `min_distance` must be smaller than `max_distance` and `offset` cannot be `[0, 0, 0]`. An optional `orbit` mapping (`mouse_sensitivity` default 0.0055 per pixel or mouse count, `min_pitch` default 0.4, `max_pitch` default 1.45) lets the camera orbit its target while the right mouse button is held, matching the Godot camera. Pitch is in radians measured from straight up (0 is overhead, about 1.57 is level with the target), `max_pitch` cannot exceed PI and must be greater than `min_pitch`, and `orbit` can be used with or without `zoom`; use `orbit: {}` for all defaults.
  - `box_collider_2d` (`size`, `offset`), `circle_collider_2d` (`radius`, `offset`), and `rigidbody_2d` (`body_type`, `gravity_scale`) expose Unity 2D physics.
  - `top_down_controller_2d` and `platform_controller_2d` provide key-configurable Rigidbody2D movement; each requires `rigidbody_2d` and a 2D collider. Top-down dynamic bodies need `gravity_scale: 0` (or use a kinematic body); platformer bodies must be dynamic.
  - `audio_source` configures a declared audio clip, volume, looping, and play-on-awake.

  `@arkzen:unity:export` accepts a non-empty `targets` list from `windows`, `linux`, `macos`, and `webgl`. The generated `PluffBuild` editor script provides a build method for each target, and all declared scenes are included in build settings. Required platform modules must be installed in Unity Editor; the generated GameCI workflow builds the first configured target. Scene graph objects are created at runtime when a scene starts; use Play mode to view the generated hierarchy/gameplay.

  Scene mode is a general, validated base, not an arbitrary Unity API/code escape hatch. The current generator targets Unity's built-in render pipeline and does not generate custom C# scripts, Animator state machines, UI canvases, shader graphs/post-processing, NPC/dialogue systems, or multiplayer. Those remain parity gaps; Unity networking is intentionally deferred.

  ### Unity scene checklist

  - [ ] `@arkzen:meta` name matches the lowercase Tatemono folder.
  - [ ] `@arkzen:unity:project` declares `mode: scene`, a full Unity version, and a main scene path.
  - [ ] Every scene marker has its matching `:end`, a unique name/path, and at least one node.
  - [ ] Each scene has exactly one camera with `main: true`; camera-follow targets exist in that scene.
  - [ ] Node and component types/keys are supported; object names are unique within each scene.
  - [ ] Sprite, model, and audio references use declared assets that exist under `assets/`.
  - [ ] 2D controllers have a Rigidbody2D and a 2D collider; top-down bodies disable gravity or use kinematic mode.
  - [ ] Export targets are from `windows`, `linux`, `macos`, and `webgl`; install matching Unity build modules.
  - [ ] Open the generated project in the configured Unity Editor version and press Play; generated scene objects instantiate at runtime.

  Reference scene project: `tatemonos/unity-scene-starter/core.tsx`; runner reference: `tatemonos/dino-runner/core.tsx`.

  ### Import, build, and CI

  Open the generated project folder in Unity Hub using the exact configured editor version. Allow Package Manager to install Vector Graphics, open `Assets/Scenes/Main.unity`, and press Play. For a Windows build, install Windows Build Support and run:

  ```sh
  Unity -batchmode -quit -projectPath . -executeMethod PluffBuild.BuildWindows -logFile -
  ```

  The generated project includes `.github/workflows/unity-build.yml` for a GameCI Windows build. Before running it, add a valid Unity license to repository Actions secrets as `UNITY_LICENSE` and review GameCI's current license activation instructions. The workflow belongs to the exported Unity project, not the Pluffy source repository. This machine cannot run Unity Editor; generated assets and C# therefore require validation with Unity Editor or CI.

  Reference implementation: `tatemonos/dino-runner/core.tsx`, `engine/game/unity/generator.js`.

  * * *

## APPENDIX - UNREAL ENGINE GAME DSL

  Unreal Engine support is a standalone, **generate-only** export target. An Unreal game Tatemono lives in `tatemonos/<name>/core.tsx` and needs no web/native pages or backend. Export with:

  ```sh
  node mizumi.js export unreal-scene-starter unreal
  # or
  node export.js unreal-scene-starter --stack=unreal
  ```

  The generator writes an Unreal Engine 5 C++ project to `projects/unreal/<name>/`. Unreal Editor and a C++ toolchain are not needed to generate files, but are required to open, compile, play and package the project. Pluff has not run Unreal on the output: if the generated C++ module fails to compile on your engine version, the compiler error points at a line under `Source/<Module>/`.

  Unreal has one game mode, **scene mode** (`mode: scene`, which is also the default). It does not translate the Godot or Unity DSL; the three engines have separate blocks.

  Closing rule: every Unreal block ends with a bare `*/`. `unreal:scene:<name>` must also be followed by `/* @arkzen:unreal:scene:<name>:end */` (required, unlike Unity where the `:end` is optional). Do not mix `godot:*`, `unity:*` and `unreal:*` blocks in one Tatemono.

  ```
  --- Unreal Engine game (separate export target; not a web/native stack) ---
  @arkzen:unreal:project            (once; required)
  @arkzen:unreal:scene:<name>       (REPEAT; one scene graph per block, closed with :end)
  @arkzen:unreal:environment        (optional ambient light and fog)
  @arkzen:unreal:export             (optional packaging targets)
  ```

  ### Example

  ```
  /* @arkzen:unreal:project
  mode: scene
  unreal_version: "5.6"
  name: My Unreal Game
  main_scene: main
  width: 1280
  height: 720
  */

  /* @arkzen:unreal:environment
  ambient_color: "#a9c7d7"
  ambient_intensity: 0.8
  fog_enabled: true
  fog_color: "#c5e0dc"
  fog_density: 0.008
  */

  /* @arkzen:unreal:scene:main
  nodes:
    - name: Ground
      type: cube
      position: [0, -0.5, 0]
      scale: [20, 1, 20]
      color: "#456b46"
    - name: Player
      type: cylinder
      position: [0, 1, 0]
      scale: [1, 2, 1]
      components:
        - type: character_controller
          speed: 5
          jump_height: 1.6
          camera_relative: true
    - name: Sun
      type: light
      light_type: directional
      rotation: [45, -30, 0]
    - name: MainCamera
      type: camera
      main: true
      position: [0, 4, -7]
      components:
        - type: camera_follow
          target: Player
          offset: [0, 4, -7]
  */
  /* @arkzen:unreal:scene:main:end */

  /* @arkzen:unreal:export
  targets: [windows, linux]
  */
  ```

  ### Rules

  - `unreal_version` must be a **quoted** string such as `"5.6"` (an unquoted `5.10` would be read as the number 5.1). Only Unreal Engine 5 versions are accepted.
  - `main_scene` names a declared scene; it defaults to the first scene. `width`/`height` default to 1280x720 (used for the window and for orthographic cameras). `default_map` (optional) is the map the project starts in; it defaults to the engine's empty `/Engine/Maps/Entry`. Set it to `/Game/Maps/<name>` only if you save your own empty map in the editor.
  - The Tatemono name becomes the C++ module name in PascalCase (`unreal-scene-starter` becomes `UnrealSceneStarter`; a leading digit gets a `Pluff` prefix). Names that clash with engine modules (for example `engine` or `core`) are rejected.
  - **Axes and units** are the same as the Unity scene DSL: `position`, `scale` and `axis` are `[x, y, z]` with x right, **y up**, z forward, in **meters**. `rotation` is `[x, y, z]` Euler degrees (x pitches down, y turns right, z rolls). The generator converts to Unreal's Z-up centimeters and to quaternions; the C++ runtime never sees DSL units.
  - Object names must be unique within a scene. Each scene needs exactly one camera with `main: true`.
  - Object types: `empty`, `cube`, `sphere`, `cylinder`, `cone`, `plane`, `camera`, `light`. Every mesh primitive is 1 m across at scale 1 (a cylinder or cone is 1 m tall). There is no `capsule`: use a `cylinder`. All objects accept `position`, `rotation`, `scale` and nested `children`; mesh objects accept `color` and `emission` (`#RRGGBB`).
  - `color` tints the engine's `BasicShapeMaterial`. `emission` adds a small point light of that color at the object (an approximation, not an emissive material).
  - Cameras: `main`, `projection: perspective|orthographic`, `field_of_view` (5 to 170, default 60), `orthographic_size` (half the visible height in meters, default 5).
  - Lights: `light_type: directional|point|spot` (default directional), `intensity` (a multiplier on Unreal's default for that light type; default 1), `range` (meters, point and spot), `spot_angle` (full cone in degrees, up to 160), `shadows`, `color`.
  - Components (`components:` list; each type at most once per object):
    - `physics` (mesh objects only, top-level only): `mass` (kg), `use_gravity`. The object simulates physics and collides.
    - `character_controller` (one per scene; mesh or empty object; top-level): the player. `speed` (m/s), `jump_height` (m), `gravity` (negative, default -20), `camera_relative`, `keys` (`forward`, `backward`, `left`, `right`, `jump`, and `run` when `run_multiplier` is set). Optional sprint and ramping, like the Godot player behavior: `run_multiplier` (a number of at least 1) turns on running, so holding the run key multiplies `speed`; the run key is `keys.run`, else the project `run` input action, else `LeftShift`. `acceleration` and `deceleration` (m/s², positive) ramp the horizontal speed up and down. In Unreal the rates map to `MaxAcceleration` and `BrakingDecelerationWalking`; a rate you leave out keeps Unreal's own default (about 20 m/s²), so it is not instant like Unity. Key names are Unreal key names: `W A S D SpaceBar Up Down Left Right LeftShift Enter`. The engine-neutral spellings `Space`, `SPACE`, `Shift`, `Return`, `UpArrow`, `DownArrow`, `LeftArrow` and `RightArrow` are accepted too and mapped to the Unreal names, so the same key names work in the Unity and Unreal DSLs. Each `keys` action may also list up to four distinct keys, for example `forward: [W, Up]`, and any one of them triggers the action. Letters A-Z are accepted for any slot. The project block also accepts an optional `input` mapping with the same shape as the Godot `godot:input` block, for example `input: { actions: { move_up: { keys: [W, UP] }, jump: { keys: [SPACE] } } }` (action names are lowercase letters, digits and underscores). Controllers that do not set their own `keys` take their keys from the conventional actions `move_up` (forward / up), `move_down` (backward / down), `move_left`, `move_right` and `jump`; a controller's own `keys` still win, and anything not set anywhere keeps the WASD and Space defaults. Keys may be letters A-Z or `SpaceBar`, `Up`, `Down`, `Left`, `Right`, `LeftShift` and `Enter`, and other action names such as `interact` or `run` are validated but not used by any controller yet. The object's mesh is the visible body and `scale` sizes the collision capsule (a `cylinder` with `scale: [1, 2, 1]` gives a 1 m wide, 2 m tall capsule).
    - `rotate`: `axis` (default `[0, 1, 0]`), `speed` (degrees per second). Cannot be combined with `physics` or `character_controller`.
    - **Assets.** Declare the files a game uses in `@arkzen:unreal:assets` (a plain block that closes with `*/`). Each entry is a name and a path under the Tatemono's `assets/` folder, either as `name: assets/file.png` or `name: { source: assets/file.png }`:

      ```yaml
      hero: assets/hero.png
      hit: assets/hit.wav
      crate: { source: assets/crate.obj }
      ```

      Names use lowercase letters, digits, `_` and `-`. The kind comes from the file extension: images are `.png`, `.jpg`, `.jpeg` and `.bmp`; audio is `.wav` (16 bit PCM, one or two channels); models are `.obj`, `.fbx`, `.gltf` and `.glb`. The files are copied to `Content/PluffAssets/` with a `manifest.json`, and that folder is staged into packaged builds like `PluffScenes`. At runtime `UPluffGameSubsystem::Get(this)` gives `AssetPath(Name)` (the absolute file path of any asset), `LoadTexture(Name)` (decodes an image into a `UTexture2D` with the engine's ImageWrapper, and keeps it) and `CreateSound(Name, bLoop)` (builds a `USoundWaveProcedural` from a `.wav`; every call makes a new sound, because it plays once, or repeats forever when `bLoop` is true). Models are copied and found by path only, because Unreal has no built-in runtime model importer: load them with your own code or a plugin. Asset names can also fill `asset` fields in your own components. Unreal asset files cannot be previewed or edited in the editor because they stay as raw files, and fonts are not supported yet.

    - **Events.** Game logic talks through named events, so components never need to know about each other. Optionally declare the names in `@arkzen:unreal:events` (a plain block that closes with `*/`):

      ```yaml
      enemy_died:
        description: An enemy ran out of health.
      level_up: {}
      ```

      Declared names become constants (`PluffEvents::EnemyDied`, an `FName`) and a component field of type `event` accepts only declared names. The event bus is a game instance subsystem that is always there and also accepts undeclared names: `UPluffGameSubsystem::Get(this)->Event(PluffEvents::EnemyDied).AddUObject(this, &UMyComponent::OnEnemyDied)` to listen and `->Emit(PluffEvents::EnemyDied, Payload)` to send, where the handler takes a `const TSharedPtr<FJsonObject>&` (never null). Prefer `AddUObject`, which stops calling a destroyed object, over `AddLambda`. Listeners are cleared when a level starts, and sending works on a copy, so a listener may add or remove listeners while it runs.

    - **Engine properties.** Any scene object can take a `properties` mapping that sets any reflected property the engine exposes:

      ```yaml
      properties:
        PointLightComponent: { AttenuationRadius: 900, bUseInverseSquaredFalloff: false }   # a component, by its class name
        Actor: { bHidden: false, InitialLifeSpan: 30 }                                      # the actor itself
      ```

      Each key is `Actor` or the class name of a component on the actor (a parent class name such as `MeshComponent` matches too, and so do components you declared). Properties are found by name with Unreal reflection and set after every component exists. Values convert to the property's type: numbers, booleans, strings (also for `FName`), enum names, 3 numbers for `FVector` and `FRotator` (pitch, yaw, roll), 2 numbers for `FVector2D`, and `#RRGGBB` or 3 to 4 numbers for `FLinearColor` (`FColor` takes a hex string). Vectors are applied exactly as written, with no axis or unit conversion, so use Unreal's own Z-up centimeters here. The generator checks only the shape; a missing target or property, or a value that does not fit, is logged as a warning and skipped.

    - **Custom components** let a Tatemono add its own C++ logic. Declare one with `@arkzen:unreal:component:<name>` (closing with `/* @arkzen:unreal:component:<name>:end */`) and ship its header and source with `@arkzen:file` blocks. In paths, `{module}` stands for the generated module name, so `Source/{module}/Health.h` works without knowing it:

      ```yaml
      script: Source/{module}/Health.h      # required, the header, must be written by an @arkzen:file block
      class: Health                         # optional, the UObject name without the U prefix; default is the name in PascalCase
      fields:
        max:    { type: number, default: 100, min: 1 }
        team:   { type: enum, values: [player, enemy], default: enemy }
        target: { type: node }              # an object in the same scene
        extra:  { type: any }               # any plain value, passed through untouched
      ```

      Field types are the same as in Unity (`number`, `integer`, `boolean`, `string`, `color`, `vector2`, `vector3`, `enum`, `list`, `node`, `asset`, `event`, `any`). `asset` fields name a declared asset with the kind `image`, `audio` or `model` (see Assets below); read them with `Config.GetAssetPath`, `Config.GetTexture` or `Config.GetSound`. Use the component in a scene's `components` by its name; every value is checked against the declaration, a built-in name cannot be reused, and a component can appear once per object. Write the C++ class as `UHealth` deriving from `UPluffComponent` (from `PluffComponents.h`) and override `PluffConfigure(const FPluffConfig& Config)`. It is called once, after the whole scene is built and before the component starts, so node references already resolve. `FPluffConfig` offers `GetNumber`, `GetInt`, `GetBool`, `GetString`, `GetColor`, `GetVector2`, `GetVector3`, `GetList`, `GetNode`, `GetNodes`, `GetRaw` (the parsed JSON value of any field, which is how `any` fields are read), `Has` and `Keys`. Vectors are passed exactly as written, with no axis or unit conversion. Because the class is compiled into the game module, adding a new custom component needs a rebuild.
    - `camera_follow` (camera objects only): `target` (another object's name in the same scene), `offset` (world-space meters, default `[0, 4, -7]`), `smooth_speed`, and an optional `zoom` mapping (`min_distance`, `max_distance`, `step`, meters, defaults 2, 16 and 1) that lets the mouse wheel change the follow distance along the offset direction. `min_distance` must be smaller than `max_distance` and `offset` cannot be `[0, 0, 0]`. An optional `orbit` mapping (`mouse_sensitivity` default 0.0055 per pixel or mouse count, `min_pitch` default 0.4, `max_pitch` default 1.45) lets the camera orbit its target while the right mouse button is held, matching the Godot camera. Pitch is in radians measured from straight up (0 is overhead, about 1.57 is level with the target), `max_pitch` cannot exceed PI and must be greater than `min_pitch`, and `orbit` can be used with or without `zoom`; use `orbit: {}` for all defaults.
  - `@arkzen:unreal:environment`: `ambient_color`, `ambient_intensity` (adds a sky light), `fog_enabled`, `fog_color`, `fog_density` (Unreal's exponential height fog density; default 0.02).
  - `@arkzen:unreal:export`: `targets` from `windows`, `linux`, `macos` (default `[windows]`) and `configuration: development|shipping`. Each target gets a script in `Scripts/` that runs Unreal Automation Tool; set `UE_ROOT` to the engine folder first. No CI workflow is generated.
  - `@arkzen:file` blocks work as in the other game targets. Paths are relative to the generated project, for example `Source/<Module>/MyActor.cpp` or `Config/DefaultInput.ini`.

  ### How the generated project works

  Unreal levels (`.umap`) and Blueprints are binary, so Pluff does not generate them. The project starts in the engine's empty map and a small C++ game mode (`PluffGameMode`) reads `Content/PluffScenes/<scene>.json` and spawns the meshes, lights, camera, player and fog at startup. Start another declared scene with `-PluffScene=<name>` on the command line.

  ### Not supported yet

  Placing imported models, sprites, an `audio_source` component, UI, animation, post-processing, multiplayer, Blueprint output and CI. Scene mode is a validated base, not an arbitrary Unreal API escape hatch.

  ### Unreal scene checklist

  - [ ] `@arkzen:unreal:project` has a quoted `unreal_version`, a `name`, and (optionally) a `main_scene` that matches a declared scene.
  - [ ] Every scene block closes with `*/` and then `/* @arkzen:unreal:scene:<name>:end */`.
  - [ ] Each scene has unique object names, exactly one `main: true` camera, and at most one `character_controller`.
  - [ ] Positions are meters with y up; sizes use primitives that are 1 m at scale 1.
  - [ ] `physics` and `character_controller` objects are top-level; `rotate` is not combined with them; `camera_follow` is on a camera and targets an existing object.
  - [ ] Key names are letters A-Z, Unreal names or an accepted neutral alias (`SpaceBar` or `Space`); anything else (for example `F13`) is rejected.
  - [ ] Export targets are from `windows`, `linux`, `macos`.

  Reference projects: `tatemonos/unreal-scene-starter/core.tsx`, `tatemonos/unreal-physics-playground/core.tsx`, `tatemonos/unreal-sky-garden/core.tsx`. Generator: `engine/game/unreal/generator.js`; shared helpers: `engine/game/common/`.

  * * *

## PART I - PACKAGES - @arkzen:pkg (npm, GitHub Packages, JSR, PyPI, crates.io, Go, Maven Central, NuGet, Packagist)

  A tatemono can also describe a reusable package: a TypeScript or Python library, a command line tool, React components, shared config, assets, a project template, a bundler plugin, or a client / types / validators / OpenAPI package generated from your own `database` and `api` blocks. Pluffy builds it, packs it, installs the packed archive into a fresh project and checks that it really works. **Pluffy never publishes and never stores credentials.** You run `npm publish`, `twine upload` or `npx jsr publish` yourself from the output folder.

  A package tatemono needs no web, native or Lynx page. A tatemono can hold several packages (every `pkg:project` then needs an id) and can hold both package blocks and an app.

## SECTION 32 - PACKAGE TATEMONOS: OVERVIEW, COMMANDS, VERIFIED STATUS

  **Build.** `node mizumi.js export <tatemono> package` builds every package of the tatemono for every registry it lists. Options: `--id=<package-id>`, `--target=<registry>`, `--no-verify`, `--stack=<frontend>`, `--backend=<name>`, `--api-url=<url>`, `--jsr-dry-run`. Output goes to `projects/package/<tatemono>/<package-id>/<registry>/` (gitignored); the packed archive (`.tgz`, or a wheel and an sdist in `dist/`) is inside, with `PLUFFY_REPORT.json` next to it.

  **Tools.** `node mizumi.js deps install package` installs the tools into `engine/package/` (tsdown, typescript, tsx, js-yaml, tinyglobby, @types) and creates `engine/package/.venv` with `build`, `hatchling` and `twine` for PyPI (needs Python 3.9+; without it only PyPI builds are affected). The derived kinds (`sdk`, `types`, `validators`, `openapi`) also need one web stack installed (`node mizumi.js deps install nextjs`) because they read the `database` and `api` blocks with the engine parser. `node engine/package/cli.js status` shows what is installed.

  **Scaffold.** `node mizumi.js new <name> --template=package` creates a starter (meta, project, npm target, source, exports, verify). `node mizumi.js block <name> pkg:<block>` adds one block (`--dry` prints it). `node mizumi.js check <name>` runs the checks.

  **Result of a build is one of three, and the tool never rounds up.**
  - `VERIFIED`: built, packed, installed from the archive and checked.
  - `FAILED`: a step failed; the step names which and why.
  - `UNVERIFIED`: a tool was missing or a check could not run (for example the JSR dry run needs Deno). Nothing is claimed as passed.

  **Not implemented yet** (the build prints "not implemented yet" instead of guessing): kind `backend` (a generated backend module imports the Pluffy runtime of its backend, which is not published as a package, so there is nothing honest to ship until the runtimes are packaged), `types_only` and `assets` `optimize`. The registries crates.io, Go, Maven, NuGet and Packagist are implemented as libraries (Section 32F), and `@arkzen:file` works in packages (Section 32E).

## SECTION 32B - THE @arkzen:pkg BLOCKS

  YAML-only blocks use Shape A (a bare `*/` closes the comment, no `:end`). `source`, `test` and `readme` are code blocks: `:end` is required, with a YAML header when they need one (Shape B) and without (Shape C). The optional `:<id>` selects a package when the tatemono holds more than one; a block can also name its package with `package: <id>`.

  | Block | Shape | Purpose |
  |---|---|---|
  | `@arkzen:pkg:project[:id]` | A | Identity: `name`, `kind`, `version` (default `meta.version`), `description`, `license` (SPDX), `author`, `repository`, `homepage`, `bugs`, `keywords`, `visibility`, `workspace_only`, `runtime`, `targets: [npm, github, jsr, pypi, ...]`. Required. |
  | `@arkzen:pkg:target:<registry>[:id]` | A | Registry fields. Every registry in `targets` needs one. |
  | `@arkzen:pkg:exports[:id]` | A | `entries` (subpath to a source name, or `{ from: web:components:Name }` / `{ from: web:style:Name }`), `formats` (`esm`, `cjs`, `dts`), `bin` (command to source name; Python: `cli:main` is source `cli`, function `main`). |
  | `@arkzen:pkg:build[:id]` | A | npm only: `tool: tsdown`, `external`, `sourcemap`, `minify`, `clean`, `target`, `platform`, `include`. |
  | `@arkzen:pkg:verify[:id]` | A | `import: [symbols]` that must be exported, `run: [{ args, contains, exit, command }]` for commands, `type_check`, `install`, `pack_contents`, `max_size`, `license_check`. |
  | `@arkzen:pkg:sdk[:id]` | A | `languages: [ts, py]`, `client_name`, `base_url_env`, `auth: bearer\|none`, `include`, `exclude`, `style: class\|functions`, `retries`. |
  | `@arkzen:pkg:types[:id]` | A | `languages`, `from: api\|database\|both`, `include`, `exclude`. |
  | `@arkzen:pkg:validators[:id]` | A | `languages`, `include`, `exclude`, `emit_vectors` (ship the shared conformance vectors as the package's own test). |
  | `@arkzen:pkg:openapi[:id]` | A | `include`, `exclude`, `server_url`, `backend`, `include_docs_html`. |
  | `@arkzen:pkg:assets[:id]` | A | `include` (globs under `tatemonos/<name>/assets/`), `dest`, `index` (generate a module mapping names to paths). |
  | `@arkzen:pkg:template[:id]` | A | `dir` (default `template`, under `tatemonos/<name>/assets/`), `bin` (command name), `variables: [{ name, prompt, default }]`, `ignore`, `post_install` (printed, never run). |
  | `@arkzen:pkg:plugin[:id]` | A | `host` (vite, eslint, tailwind, rollup, webpack, esbuild, postcss, babel, prettier), `peer_range`, `name_prefix`, `entry`. |
  | `@arkzen:pkg:backend[:id]` | A | Reserved for kind `backend` (not implemented yet). |
  | `@arkzen:pkg:source:<lang>:<name>` | B / C | One source file in its own language (`ts`, `py`, ...). Header keys: `entry: true`, `path`, `ext`. |
  | `@arkzen:pkg:test:<lang>:<name>` | B / C | One test file. TypeScript tests run with `tsx --test`; Python tests run with `unittest` (or `pytest` when a test uses it) against the INSTALLED wheel. |
  | `@arkzen:pkg:readme[:id]` | C | README markdown. A minimal one is generated when omitted. |

  Registry fields (`pkg:target`):
  - `npm`: `name` (`@scope/name`), `access`, `tag`, `provenance`, `engines`, `side_effects`, `dependencies`, `peer_dependencies`, `optional_peers`, `optional_dependencies`, `dev_dependencies`, `test_dependencies`.
  - `github` (GitHub Packages, an npm package scoped to its owner): `owner` (required), `name`; the package is published as `@owner/name` to `npm.pkg.github.com`. It also supports npm dependency fields, `optional_peers`, and `test_dependencies`. Set `repository` in `pkg:project`.
  - `jsr`: `name` must be `@scope/name`. TypeScript is shipped as written plus a `jsr.json`.
  - `pypi`: `name`, `requires_python`, `import_name` (default: the normalised name with `_`), `typed` (adds `py.typed`), `classifiers`, `dependencies` (map `name: ">=1"` or a list of requirement strings), `extras`, `entry_points`.
  - `crates` (crates.io): `name`, `edition`, `rust_version`, `dependencies`, `dev_dependencies`, `features`, `categories`. Section 32F.
  - `go`: `module_path` (required), `major_version`, `go_version`, `dependencies`. Section 32F.
  - `maven`: `group_id`, `artifact_id` (required), `java_version`, `packaging`, `name`, `url`, `dependencies`. Section 32F.
  - `nuget`: `name` (the package id), `target_framework` / `target_frameworks`, `authors`, `tags`, `dependencies`. Section 32F.
  - `packagist`: `name` (`vendor/package`), `php`, `require`, `require_dev`, `namespace`. Section 32F.

## SECTION 32C - KINDS AND REGISTRIES

  | Kind | What it makes | Registries | Language of the sources |
  |---|---|---|---|
  | `library` | Your own code | npm, github, jsr, pypi | `ts` / `py` source blocks |
  | `cli` | Commands (`exports bin`) | npm, github, pypi | `ts` / `py` |
  | `components` | React components and CSS (`exports entries` with `from: web:components:Name`) | npm, github | the tatemono's own web blocks |
  | `config` | Files shipped as written (`.js`, `.json`), no build | npm, github | `ts` blocks with `ext: js` or a `path:` |
  | `assets` | Files from `tatemonos/<name>/assets/`, byte for byte | npm, github | none (an optional generated index) |
  | `template` | An `npm create` style scaffolder | npm, github | none |
  | `plugin` | A bundler or linter plugin | npm, github | `ts` |
  | `sdk` | Typed HTTP client from `api`, `routes` and `auth` | npm, github (ts); pypi (py) | generated |
  | `types` | Types from `api` and `database` | npm, github (ts); pypi (py TypedDict) | generated |
  | `validators` | Validation rules as functions | npm, github (ts); pypi (py) | generated |
  | `openapi` | The OpenAPI 3.1 document | npm, github; pypi (package data) | generated |
  | `backend` | Installable backend module | not implemented | - |

  Which blocks a kind needs (R) or refuses (X) is checked by the validator: `library` R exports and source; `cli` R exports and source; `components` R exports; `config` R exports; `assets` R exports and assets; `template` R template, X exports; `plugin` R exports, source and plugin; `sdk` / `types` / `validators` / `openapi` R their own block. Every kind needs `project` and a `target` for each registry it lists.

  One tatemono can target several registries: `targets: [npm, pypi]` with `pkg:source:ts:*` and `pkg:source:py:*` blocks builds both from the same file. The npm build ignores the `py` sources and the PyPI build ignores the `ts` ones. For the derived kinds, `languages: [ts, py]` says which languages to generate; each build generates the one that matches its registry.

## SECTION 32D - WHAT IS CHECKED, AND GOTCHAS

  **Every build:** the package is installed from its packed archive into a throwaway project (a fresh virtual environment for Python) and imported there. The manifest is written from the files the build really produced.
  - `library` / `cli` / `plugin`: ES module and CommonJS imports, type declarations, `verify.import` symbols, `pkg:test` blocks, commands run from the installed package. Plugins also get a contract check (Vite: an object with a `name`; ESLint: `rules`, `configs` or `processors`).
  - `components`: type-checked against React's types, rendered with `react-dom/server`.
  - `assets`: every file is compared with its source by SHA-256; `template`: the scaffolder is run, placeholders must be filled, `.gitignore` must survive, a non-empty target must be refused.
  - `sdk`: every operation is called against a mock HTTP server (method, path, Authorization header, body, 422 becomes `ApiError`), plus a strict type check of typed calls.
  - `validators`: all 177 shared conformance vectors from `engine/backend/conformance/validation-vectors.json`, run against the installed package. `unique` and `exists` need a database and always pass here; the backend enforces them.
  - `types`: sample objects built from the schemas are type-checked. `openapi`: every `$ref` resolves and the operation count matches.

  **Gotchas**
  - A glob such as `**/*.svg` contains `*/` and ends the block comment early. Write `"**\/*.svg"` in double quotes (`\/` is a valid YAML escape for `/`).
  - A published package cannot import from the Pluffy stack (`@/arkzen/core`, the router adapter). The validator rejects it.
  - A Python package with one source block uses that source as `__init__.py`; with several, mark one `entry: true`, name one `__init__`, or set `exports entries "." <name>`.
  - Semver becomes PEP 440 for PyPI (`1.2.3-beta.1` is `1.2.3b1`); build metadata (`+x`) is dropped because PyPI rejects it.
  - Template folders store `.gitignore` as `_gitignore` inside the package (npm never packs `.gitignore`) and rename it on copy. Files matching `ignore` are not shipped.
  - Node APIs in an npm package need `"@types/node"` in `dev_dependencies`; `cli` packages get it automatically.
  - `test_dependencies` are installed only while `pkg:test` runs and are also listed in the published manifest's `devDependencies`; they are not shipped as installed files.
  - `optional_peers` must name entries in `peer_dependencies`; those peers are marked optional in `peerDependenciesMeta` and installed only for package verification.
  - `include: [notes, auth]`: `auth` selects the generated auth routes when `meta.auth` is true.
  - Licenses with full text bundled: MIT, ISC, BSD-2-Clause, BSD-3-Clause, 0BSD, Unlicense. Any other SPDX id gets a placeholder LICENSE and a warning.

  **Real examples** live in `engine/package/fixtures/`: `greet-kit` (library), `greet-py`, `greet-both` (npm and PyPI from one file), `demo-cli`, `demo-py-cli`, `ui-kit` (components), `eslint-config-kit` (config), `brand-assets` (assets), `create-demo-app` (template), `vite-plugin-demo` (plugin), `greet-github`, `greet-jsr`, `notes-sdk`, `notes-types`, `notes-validators`, `notes-openapi`. `tatemonos/ibento` is a full package example with an optional React peer and declared test dependencies.

## SECTION 32E - FREE FILES IN A PACKAGE (@arkzen:file)

  A package tatemono can carry hand-written files, the same freedom the game and web DSLs have: any text file, any language, for the custom things the generated parts do not cover (a CHANGELOG, a TypeScript helper your source imports, a Python data file, an extra config, docs). The block is the normal one:

  ```
  /* @arkzen:file:helper
  path: src/helper.ts
  registry: npm
  */
  export const shout = (text: string): string => text.toUpperCase() + '!'
  /* @arkzen:file:helper:end */
  ```

  - **`path`** is relative to the package folder (`projects/package/<tatemono>/<package-id>/<registry>/`). A leading `/` or a `{package}/` prefix mean the same folder. `{frontend}`, `{app}`, `{desktop}` and `{backend}` are not available in a package.
  - **`package:`** names the package when the tatemono holds more than one (required then). **`registry:`** is one registry or a list (`npm`, `github`, `jsr`, `pypi`, `crates`, `go`, `maven`, `nuget`, `packagist`); without it the file goes to every registry of the package.
  - **`ship:`** `true` or `false`: is the file inside the published archive? Default: not for paths under `src/`, `test/`, `tests/`; yes for everything else. npm gets it in the `files` list, PyPI in the sdist (files inside `src/<import_name>/` are in the wheel), JSR in `publish.include`, crates.io in `include`. A file that is not shipped still sits in the build folder.
  - **When it is written:** after the generator wrote its own files and before the build. A TypeScript helper in `src/` is therefore part of the build and type check, and a free file with the same path as a generated one (for example `README.md` or `tsconfig.json`) replaces it and is reported as a warning. Always overwrites.
  - **Nothing is written unless every block is valid.** Ids and paths are unique per registry. Paths cannot escape the package (`..`, drive letters, null bytes), cannot touch `.git`, `node_modules`, `.env*`, `dist`, `build`, `target`, `__pycache__` or `.venv`, and cannot replace the manifest the tool derives from the build (`package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, `pom.xml`, `composer.json`, `jsr.json`, `*.csproj`, `*.nuspec`, `PLUFFY_REPORT.json`; the same names are fine in a sub-folder).
  - **The web watcher leaves these blocks alone.** In a tatemono that has an `@arkzen:pkg:project` block the watcher only checks the paths and writes nothing, so they never land in `custom/`.
  - Do not put other `@arkzen:` markers inside a file body.

  Example: `engine/package/fixtures/greet-free` (an npm helper, a Python helper and data file, a changelog, a guide, a file that is not shipped).

## SECTION 32F - crates.io, GO, MAVEN CENTRAL, NUGET AND PACKAGIST

  These five registries build `library` packages from `@arkzen:pkg:source:<lang>` blocks (`rs`, `go`, `java`, `cs`, `php`) and `@arkzen:pkg:test:<lang>` blocks. One tatemono can build all of them: `engine/package/fixtures/greet-all` makes the same helper for seven registries.

  | Registry | Layout written | `pkg:target` keys |
  |---|---|---|
  | `crates` | `Cargo.toml`, `src/lib.rs` (the entry source), `src/<name>.rs`, `tests/<name>.rs` | `name`, `edition`, `rust_version`, `dependencies`, `dev_dependencies`, `features`, `categories` |
  | `go` | `go.mod`, `<name>.go` and `<name>_test.go` at the module root | `module_path` (required), `major_version`, `go_version`, `dependencies` |
  | `maven` | `pom.xml`, `src/main/java/<package>/<Class>.java`, `src/test/java/...` (JUnit 5 added) | `group_id`, `artifact_id` (required), `java_version`, `packaging`, `name`, `url`, `dependencies` (`group:artifact:version[:scope]`) |
  | `nuget` | `src/<id>.csproj`, `src/<name>.cs`, and `tests/<id>.Tests.csproj` (xUnit) when there are tests | `name` (the package id), `target_framework` or `target_frameworks`, `authors`, `tags`, `dependencies` |
  | `packagist` | `composer.json` (PSR-4 `Vendor\Package\` to `src/`), `src/<Class>.php`, `tests/`, `phpunit.xml.dist` | `name` (`vendor/package`), `php`, `require`, `require_dev`, `namespace` |

  **What is checked, and what is not.**
  - **Always:** the manifest parses (TOML, XML or JSON), the registry's name rules, every file sits where the registry expects it (Go package clauses agree, Java `package` lines match their folders, PHP files declare the PSR-4 namespace), and every `verify.import` symbol is declared in a source (a `pub` item, a capitalised Go identifier, a public Java, C# or PHP type).
  - **Only when the language's tool is installed** (`cargo`, `go`, `mvn`, `dotnet`, `php` with `composer`): build, test, pack, and a throwaway project that depends on the result. Without the tool the step is reported `UNVERIFIED`. The code for those toolchain steps was written without these tools available to the author, so treat the first run on a machine that has them as the real test, and report anything that fails.
  - Pluffy never tags, pushes, signs or uploads. Go and Packagist publish from a git tag, Maven Central needs a signed release (the generated `pom.xml` has a `release` profile for it) and your credentials, NuGet needs `dotnet nuget push` with your key, crates.io needs `cargo publish` with your token.
  - `verify.import` can name symbols per registry or language, because the names differ (Go exports `Greet`, Java has the class `Greeter`): `import: { default: [greet], go: [Greet], java: [Greeter] }`. A registry key wins over a language key, which wins over `default`.

## PART J - BROWSER EXTENSIONS - @arkzen:ext (Chrome and Firefox)

  A tatemono can describe a browser extension (Manifest V3) for Chrome and Firefox. It is built with WXT in `engine/frontend/wxt`. An extension tatemono needs no web, native or Lynx page. It can also hold `database` and `api` blocks: the extension then talks to that backend at an absolute URL (Section 33C).

## SECTION 33 - EXTENSION TATEMONOS: OVERVIEW, COMMANDS, VERIFIED STATUS

  **Build.** `node mizumi.js export <tatemono> extension` (or `node export.js <tatemono> --stack=wxt`). It writes `projects/extension/<tatemono>/` with `chrome-mv3/` and `firefox-mv3/` (the unpacked extensions), `<name>-<version>-chrome.zip`, `<name>-<version>-firefox.zip`, optionally `<name>-<version>-sources.zip`, and `INSTALL.md` (how to load and publish). The first export runs `npm install` in `engine/frontend/wxt`. `--api-url=<url>` sets the backend the extension talks to (it overrides `api.base_url`). The web or backend stack and `arkzen.json` are not used.

  **Scaffold and check.** `node mizumi.js new <name> --template=extension` creates meta, `ext:project`, `ext:popup` and `ext:export`. `node mizumi.js block <name> ext:<block>` adds one block. `node mizumi.js check <name>` lints it. Adding `ext:locale` is refused until `ext:project` has `default_locale`.

  **Tools** (run inside `engine/frontend/wxt`): `npm test` (emitter and runtime tests), `npm run typecheck` (it uses the types of the last emitted extension, so a wrong `browser.i18n.getMessage('...')` name is a compile error), `npm run check:backend -- <url>` (checks a running backend against what the runtime needs: register, login, token, create, list, delete, validation, revoked token), `npm run check:realtime -- <ws-url> <app key>` (checks a running realtime server speaks what `useWebSocket` expects).

  **What is verified, and how.** Builds for both browsers, Mozilla's add-on linter (0 errors), the unit tests, behavior tests of the built code against a mocked browser API, and the runtime against live Express and FastAPI backends. Loading an extension in a real browser was done by the owner for the reference extension behind `ext-tab-notes`. For the other examples, loading in a real browser is not yet confirmed. The Laravel backend has not been tested with the extension.

  **Not implemented. Do not generate these, the build rejects or ignores them:** social sign-in (OAuth) in extensions, the `{extension}` file prefix, `isolate: iframe` for content UI, a notifications channel, jobs turned into alarms, Edge and Safari builds, `web:components` inside extension surfaces (only the data hooks are shared), `identity` as a project key (use `oauth2`).

## SECTION 33B - THE @arkzen:ext BLOCKS

  YAML-only blocks use Shape A (a bare `*/` line closes the comment, no `:end`). Code blocks need `:end`. They use Shape B when a YAML header is needed (the header sits between the tag line and a `*/` line, the code follows) and Shape C when it is not (`*/` on the tag line). `ext:script` is always Shape C. A header line may contain `*/` inside a string such as `"https://*/*"`: the header ends at a `*/` that starts its own line.

  | Block | Shape | Header keys and rules |
  |---|---|---|
  | `@arkzen:ext:project` | A, once, required | `name` (required). `version` (default `meta.version`, 1 to 4 dot-separated integers), `description` (default `meta.description`), `short_name`, `author`, `homepage_url`, `minimum_chrome_version`, `default_locale`, `omnibox_keyword`, `permissions`, `optional_permissions`, `host_permissions`, `optional_host_permissions` (match patterns), `content_security_policy` (string, becomes `extension_pages`, or a mapping), `web_accessible_resources`, `externally_connectable`, `icons` (size to a file under `tatemonos/<name>/assets/`), `action` (`default_title`, `default_icon`), `targets` (`chrome`, `firefox`), `firefox` (`id`, `strict_min_version`, `data_collection_permissions`), `api` (`base_url`, `dev_base_url`, `realtime`), `oauth2` (`client_id`, `scopes`), `manifest_extra` (deep-merged last, can override anything). |
  | `@arkzen:ext:popup` | B or C, once | `width`, `height` (pixels), `title`. Body: a React component with `export default`. |
  | `@arkzen:ext:sidepanel` | B or C, once | `title`, `open_on_action_click` (Chrome only; ignored when there is also a popup). Body: a default-exported component. Becomes `sidebar_action` in Firefox. |
  | `@arkzen:ext:page:<name>` | B or C | `role`: `standalone` (default), `options`, `newtab`, `history`, `bookmarks`, `devtools`, `devtools-panel`, `sandbox`, `offscreen`. `title`, `open_in_tab` (options), `panel_title` and `panel_icon` (devtools-panel), `reasons` and `justification` (offscreen, both required). One page per role for options, newtab, history, bookmarks, devtools. Body: a default-exported component. |
  | `@arkzen:ext:content:<name>` | B | `matches` (required) and `mode` (required: `ui` or `script`). `exclude_matches`, `run_at` (`document_start`, `document_end`, `document_idle`), `all_frames`, `match_about_blank`, `world` (`ISOLATED`, `MAIN`). Mode `ui`: body is a default-exported component and `ui:` takes `position` (`inline` default, `overlay`, `modal`), `anchor` (CSS selector, default body), `append` (`first`, `last`, `before`, `after`, `replace`), `isolate` (`shadow` default, or `none`), `z_index` (overlay and modal only), and `style` names a `web:style:<Name>` block. Mode `script`: body is plain statements that run inside `main(ctx)`. |
  | `@arkzen:ext:background` | B or C, once | `type: module`. Body: plain statements, no `export`. `import` lines are moved to the top of the file. Register handlers at the top level. |
  | `@arkzen:ext:script:<name>` | C | A shared TypeScript module. Import it as `@ext/<name>` from any other ext block. |
  | `@arkzen:ext:commands` | A, once | A YAML list: `id`, `key`, `windows`, `mac`, `linux`, `chromeos` (per platform), `description` (required unless the id starts with `_execute_`), `global`. |
  | `@arkzen:ext:menus` | A, once | A YAML list: `id`, `title` (not for a separator), `contexts`, `parent` (an id in this block), `type` (`normal`, `checkbox`, `radio`, `separator`), `document_url_patterns`. Created when the extension is installed or updated. |
  | `@arkzen:ext:rules` | A, once | `rulesets`: a list of `id`, `enabled` (default true), `rules`. A rule has `id` (whole number from 1, unique in its rule set), optional `priority`, `action.type` (`block`, `redirect`, `allow`, `upgradeScheme`, `modifyHeaders`, `allowAllRequests`) and a `condition`. Each rule set is written to `rules/<id>.json`. Redirect and modifyHeaders rules only apply to sites with a host permission. |
  | `@arkzen:ext:locale:<code>` | A, repeat | `messages`: key to `{ message, description, placeholders }`. Keys use letters, digits, `_` and `@` (quote a key that starts with `@`). `ext:project` needs `default_locale` when any locale exists. Use `name: __MSG_extName__` in `ext:project` to localize the name. |
  | `@arkzen:ext:export` | A, once | `browsers` (`chrome`, `firefox`), `manifest_version` (a mapping of browser to 3), `zip` (default true), `sources_zip` (default false; Firefox reviewers ask for the source of a bundled extension), `name_suffix` (added to the zip names only). |

  Names (`<name>`) are lowercase kebab-case. `popup`, `sidepanel` and `background` cannot be page or content names. A page whose name is a WXT entry name (`options`, `newtab`, `history`, `bookmarks`, `devtools`, `sandbox`, `content`) is rejected unless its role already decides the folder.

## SECTION 33C - THE ext RUNTIME AND THE BACKEND

  In any ext block, `ext` is available without an import (it is added when the code uses `ext.`).

  | Part | What it does |
  |---|---|
  | `ext.commands.on(id, fn)` | Runs `fn(tab)` when a command from `ext:commands` is used. |
  | `ext.menus.on(id, fn)` | Runs `fn(info, tab)` when a menu item from `ext:menus` is clicked. |
  | `ext.alarms.on(name, fn)`, `.create(name, info)`, `.clear(name)`, `.get(name)` | Alarms. They survive the service worker being stopped. |
  | `ext.omnibox.on('started' \| 'changed' \| 'entered' \| 'cancelled', fn)` | The address bar keyword set with `omnibox_keyword`. |
  | `ext.api.get/post/put/patch/delete(path, body?)`, `ext.api.fetch`, `ext.api.url` | Calls the backend. Relative paths (`/api/<slug>/...`) go to the build's API base URL with the user's token. Returns parsed JSON, throws `ApiError` (`status`, `data`) on a non-2xx answer. |
  | `ext.auth` | The auth store (`ext.auth(s => s.user)` in a component, `ext.auth.getState().login(email, password)` anywhere). The token is kept in `chrome.storage.local` and followed by every part of the extension. |
  | `ext.storage.get/set/remove/watch`, `.sync`, `.session` | Typed extension storage. |
  | `ext.messages.send/on/define` | Messages between popup, side panel, pages, background and content scripts. `define<{ 'name': { req: A; res: B } }>()` types them. |

  **Registering.** `ext.commands.on`, `ext.menus.on`, `ext.alarms.on` and `ext.omnibox.on` go at the top level of `ext:background`, because a Manifest V3 service worker only wakes for listeners that exist when it starts.

  **Permissions are added for you:** `storage` (when the code uses `ext.auth`, `ext.storage`, `ext.api`, `useQuery`, `useMutation`, `arkzenFetch`, when `meta.auth` is true, or when there is an API base), `contextMenus` (menus), `alarms` (`ext.alarms` or `browser.alarms`), `declarativeNetRequest` (rules), `identity` (`oauth2`), `offscreen` (an offscreen page), and the host permission for the API origin. Add any other permission yourself in `ext:project`.

  **Backend.** The extension reaches the backend at an absolute URL. Order: `--api-url`, `api.base_url`, `api.dev_base_url`, then `http://localhost:8000` when the tatemono has `database` or `api` blocks but no `api` settings. A build that points at localhost warns: set `api.base_url` before publishing. Routes are `/api/<tatemono name>/...`, sign-in is `POST /api/<name>/auth/login`, `/register`, `/logout`, `GET /auth/me`, all with `Authorization: Bearer <token>`. The backend builds the database and api blocks as for any tatemono. CORS needs no change: an extension page with the host permission skips CORS in Chrome, and Express and FastAPI also accept extension origins.

  **Shared data hooks.** `import { useQuery } from '@/arkzen/core/hooks/useQuery'`, `useMutation` and `useWebSocket` work in extension surfaces, and so do `useAuthStore`, `useAuthStoreHydrated` and `arkzenFetch` from `@/arkzen/core/stores/authStore`. `useQuery` does not watch the cache: call its `refetch()` after a mutation. `useWebSocket` needs the realtime settings: `api.realtime: { host, port, scheme, key }` (defaults: the API host, port 8080, `ws` or `wss` by the API scheme, key `arkzen`; set `key` to the backend's `REVERB_APP_KEY`). Use it in a popup, side panel or page, not in the background (a service worker is stopped when idle).

## SECTION 33D - WHAT IS CHECKED, AND GOTCHAS

  - `ext:project` is required once any other ext block exists, and needs `name`. An extension needs at least one of popup, sidepanel, page, content or background.
  - A content block needs `mode`. `ui` with `world: MAIN` and the default shadow isolation is rejected (the stylesheet loads through the extension API). `z_index` with `position: inline` is rejected.
  - Firefox: set `firefox.id` and `firefox.data_collection_permissions` before publishing. `required` accepts `none` or `authenticationInfo`, `bookmarksInfo`, `browsingActivity`, `financialAndPaymentInfo`, `healthInfo`, `locationInfo`, `personalCommunications`, `personallyIdentifyingInfo`, `searchTerms`, `websiteActivity`, `websiteContent`. `optional` accepts those without `none`, plus `technicalAndInteraction`. Anything else (for example `contactInfo`) is rejected.
  - Popup and side panel titles stay `__MSG_key__` in the manifest so the browser localizes them. Page titles are resolved to the default locale text.
  - `ext:menus` and `ext:commands` without an `ext:background` to handle them give a warning.
  - Chrome builds Manifest V3 only, and Firefox builds `--mv3`. `manifest_version: 2` is rejected.
  - In `ext:background`, `export` is rejected and top-level `await` is not supported (the code runs inside `main()`).
  - The Tailwind CSS of a surface only scans that surface's own folder (and `ext-scripts/`). Do not rely on classes defined in another surface.

  **Examples.** `ext-tab-notes` (popup, background and storage, no backend), `ext-page-overlay` (content UI overlay, command, menu, side panel, shared script), `ext-side-journal` (side panel, database, api, sign-in), `ext-focus-guard` (locales, rules, alarms, omnibox). `notes-suite` (a web page and an extension in one tatemono sharing one login) is not written yet.

## PART K - TERMINAL PROGRAMS - @arkzen:term

  A terminal tatemono describes a standalone command-line program, terminal UI, hybrid program or terminal game. Its generated output does not depend on Pluffy at runtime.

## SECTION 34 - TERMINAL TATEMONOS: OVERVIEW, COMMANDS, STATUS

  **Scaffold and check.** `node mizumi.js new <name> --template=cli|tui|records|game` creates a starter. Use `node mizumi.js block <name> term:<block>` to add a block and `node mizumi.js check <name>` to validate it. Terminal screens require at least one `term:data` declaration.

  **Build and export.** `node mizumi.js deps install terminal` installs the terminal engine's own tools. `node mizumi.js export <name> terminal` builds, verifies and releases every runtime the tatemono lists, each under its own folder: `projects/terminal/<name>/ts/` (release files in `release/`: `-node.tar.gz`, `-source.tar.gz`, npm `.tgz`) and `projects/terminal/<name>/py/` (`-py.tar.gz`, `-source.tar.gz`, wheel and sdist). Build or verify one runtime with `node engine/terminal/cli.js build <name> --lang=py` and `verify <name> --lang=py`. Run the generated TypeScript program with Node from its `dist/src/cli.js` entry point, or the Python one with `.venv/bin/<binary>`; a TUI or game needs a real terminal.

  **Watch source changes.** `node mizumi.js start --only=terminal` watches terminal tatemonos and rebuilds when `core.tsx` changes. It does not launch the generated program.

## SECTION 34B - THE @arkzen:term BLOCKS

  YAML-only blocks use Shape A (the bare `*/` line closes the block). Code blocks use Shape B when they need a YAML header and Shape C otherwise; both require a matching `:end */` marker.

  | Block | Purpose |
  |---|---|
  | `@arkzen:term:project` | Program name, binary, mode (`cli`, `tui`, `hybrid`), runtimes and license. Required once. |
  | `@arkzen:term:runtime:<lang>` | Selects the runtime framework and settings for one language. |
  | `@arkzen:term:command:<name>` / `@arkzen:term:handler:<lang>:<name>` | Declares a command and, where needed, its language-specific implementation. |
  | `@arkzen:term:prompt:<name>` | Describes an interactive question flow or project scaffolder. |
  | `@arkzen:term:data:<name>` | Describes local records and their fields. |
  | `@arkzen:term:screen:<name>` | Defines a TUI screen and its data-backed panes. |
  | `@arkzen:term:keymap[:name]` | Binds keys to global or screen-scoped actions. |
  | `@arkzen:term:theme` / `@arkzen:term:config` | Configures terminal colors and program settings. |
  | `@arkzen:term:loop:<name>` / `@arkzen:term:view:<lang>:<name>` | Configures a game loop and supplies its code. |
  | `@arkzen:term:script:<lang>:<name>` / `@arkzen:term:test:<lang>:<name>` | Adds a helper module or a test file. |
  | `@arkzen:term:assets` / `@arkzen:term:export` / `@arkzen:term:readme` | Declares bundled files, release options and README content. |

## SECTION 34C - VERIFIED SUPPORT AND LIMITS

  **Generated runtime:** TypeScript. CLI programs use Commander; TUI programs use Ink. Supported modes are `cli`, `tui` and `hybrid`. The generator supports data-backed tables, lists, forms, text and status panes, keymaps, themes, config, prompts, local JSON/JSONL data, and one custom game loop. It can create source and ready-to-run archives, npm binaries, shell completions and man pages.

  **Python (command-line programs, terminal UIs and games):** `runtimes: [py]` with `mode: cli` generates a Click program into `projects/terminal/<name>/py/`: commands and subcommands, aliases, hidden and deprecated commands, `default_command`, arguments and flags of every type, `--json`, `stdin`, exit codes, command examples (checked and turned into pytest tests), completions and man pages, prompts, `term:data`, `term:config` and template scaffolders. A handler is a `@arkzen:term:handler:py:<command>` block that defines `def handler(ctx):`; `ctx` has `command`, `args`, `flags` (dashes become underscores), `out`, `err`, `stdin`, `env`, `exit(code)`, and, when declared, `data`, `config` and the prompt's `result` name. A returned number is the exit code. **Prompts** ask on a terminal (numbered lists for select and multiselect, a hidden line for a password) and otherwise take each answer from its fallback flag or environment variable; `--no-input` never asks; Ctrl+C exits 130. Answers are `ctx.<result>.<step id>`. **Data:** `ctx.data.<name>` has `all`, `get`, `add`, `update`, `remove`, `find`, `load`, `save`; `add` and `update` return a result with `ok`, `record` and `problems`. Storage is `json` or `jsonl` (not `sqlite`). **Config:** `ctx.config` is read on first use: defaults, file, `<env_prefix><KEY>` variables, then flags when `flags_override` is true; JSON needs nothing extra, YAML adds PyYAML, TOML uses `tomllib` (`tomli` before 3.11). **Scaffolders:** a prompt command with no py handler and `term:assets` templates renders `{{name}}` placeholders, refuses paths outside the current folder, and never overwrites without `--force`. The build makes a virtual environment, runs `pip install -e .[dev]`, compiles, runs the checks the TypeScript build runs (including driving prompts in a pseudo-terminal), then `pytest`. Click is used instead of the Typer named in the plan because the commands are generated from data. **Release:** `export` writes, for py, `<binary>-<version>-py.tar.gz` (extract and run `bin/<binary>`; it carries the exact packages it was built with and needs only Python 3.10+ on the PATH; `PYTHON` picks another interpreter), a `.zip` with a `.cmd` launcher when a `windows-*` platform is listed, `<binary>-<version>-source.tar.gz`, and for the `pip` format a wheel and an sdist, each in `SHA256SUMS` and repeating byte for byte. `single_binary`, `npm_bin` and `cargo_install` are skipped with a warning for py. Not generated for py yet: `sqlite`. Python 3.10 or newer with the `venv` module is required.

  **Python terminal UI** (`mode: tui` or `hybrid` with `runtimes: [py]`, framework `textual`): screens with `table`, `list`, `form`, `text` and `status` panes in `rows`, `columns`, `split` and `stack` layouts, keymaps (including `vim: true`), themes, `min_size`, `alt_screen` (false runs it inline), the same record browser as the TypeScript one (new, edit, delete with confirmation, search, sort, help), and, when there are no terminals, a printed table of the first screen. It is drawn by one Textual app from the definitions in `tui/defs.py`; the generated program imports Textual only when the UI opens, so `--help` stays quick. A hybrid program keeps its commands and opens the UI with the `tui_flag` (and with no arguments when there is no `default_command`). **Python games** (`mode: tui` with a `term:loop` and a `@arkzen:term:view:py:<name>` block, `kind: loop`): the view defines `init(api)`, `update(state, input, dt, api)` and `draw(state, frame)`. `api` has `width`, `height`, `random()` (the same seeded generator as the TypeScript runtime, so one seed gives one sequence in both), `quit(code)`, `save(value)` and `load()` (they raise without a `save_file`), `ticks`, and `.api` (itself, so code ported from ts that calls `init({ ..., api })` still works as `init(api)`); `input` has `keys`, `actions`, `has(action)` and `pressed(key)`; `frame` has `put`, `text`, `center`, `fill`, `box`, `clear`, `at`, `lines` and `copy`, with styles as dicts (`{"color": "success", "bold": True}`). `update` returns the next state, or `None` when it changed the state in place. `quit` and `pause` act at once; `input: poll` keeps only the latest key; `fixed_timestep: false` gives the real elapsed time, capped at 0.25 seconds. An error raised by the game is reported once as `error: ...` after the terminal is restored, with exit code 1; `api.quit(code)` sets the exit code. With no terminal the first picture is printed. Not generated for py: mouse input, custom screens and widgets, and the widgets and layouts the TypeScript UI does not have either.

  **Not generated yet:** Rust, Go, Java, C#, PHP and the other languages' TUI frameworks; custom `term:view` screens and widgets; SQLite storage; mouse input; and the other declared TUI widgets/layouts. Do not describe those as working merely because the DSL can scaffold their blocks. The terminal suite is `npm test` from `engine/terminal`; Windows pseudo-terminal behavior is not verified.

## PART H - ONLINE TATEMONO INDEX (GENERATED)

  _Generated by `node mizumi.js index`. Raw URLs of real tatemono files to fetch as examples._

<!-- TATEMONO-INDEX:START -->
## SECTION 31 — ONLINE TATEMONO INDEX (FETCH REAL EXAMPLES)

  _This section is generated by `node mizumi.js index` (`tatemono-index.js`). Do not edit it by hand; run the script and it updates itself from each tatemono's `@arkzen:meta` block._

  **For AIs that can fetch URLs.** Every tatemono in this repo is public as a plain text file. Do not guess syntax from memory when a real working example exists: pick the 1–3 entries below that match the feature you are generating, fetch only those raw URLs, and copy their patterns.

  - URL pattern: `https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/<name>/core.tsx`
  - Size = approximate tokens when fetched. Budget: fetch at most ~40k tokens of examples in total. Prefer S/M entries and never fetch an XL entry in full.
  - Source of truth order still applies: engine parser > real tatemonos > this document. If a fetched example disagrees with Sections 1–30, the parser wins.
  - Examples that carry `auth_seed` blocks use demo accounts only. Never copy seeded emails or passwords into a client tatemono.
  - If you cannot fetch URLs, ignore this section and use Section 28 (inline excerpts).

  Pick by feature (the 3 smallest tatemonos that use it, cheapest first):

  | Need | Fetch |
  |---|---|
  | Web pages | `mizumi-try`, `go-backend-test`, `rust-backend-test` |
  | Native screens (Expo / RN) | `hello-native`, `frame-lab`, `mobile-sdui` |
  | Lynx pages | `hello-native`, `frame-lab`, `asset-hub` |
  | Database models + migrations | `ext-side-journal`, `go-backend-test`, `rust-backend-test` |
  | CRUD API + validation | `ext-side-journal`, `go-backend-test`, `rust-backend-test` |
  | Custom endpoints | `ollama-studio`, `spring-ledger`, `fastapi-test` |
  | Custom route handlers | `fastapi-test`, `express-test`, `express-test-2` |
  | Custom routes | `fastapi-test`, `express-test`, `express-test-2` |
  | Policies / authorization | `fastapi-test`, `express-test`, `express-test-2` |
  | Middleware | `fastapi-test`, `express-test`, `express-test-2` |
  | Realtime / broadcast | `fastapi-test`, `express-test`, `express-test-2` |
  | Events | `fastapi-test`, `express-test`, `express-test-2` |
  | Listeners | `fastapi-test`, `express-test`, `express-test-2` |
  | Jobs / queues | `fastapi-test`, `express-test`, `express-test-2` |
  | Notifications | `fastapi-test`, `express-test`, `express-test-2` |
  | Mail | `fastapi-test`, `express-test`, `express-test-2` |
  | Console commands / scheduler | `fastapi-test`, `express-test`, `express-test-2` |
  | Scripts | `visual-lab` |
  | Styles | `new-updates-styles` |
  | Components | `visual-lab` |
  | Desktop window config | `frame-lab`, `oauth-test`, `kotoba` |
  | Modules | `queue-flow`, `kotoba` |
  | Free files (@arkzen:file) | `free-demo`, `text-slug`, `ibento` |
  | Godot game | `godot-game`, `godot-sky-islands`, `godot-crystal-cave` |
  | Unity game | `dino-runner`, `unity-fox-hurdles`, `unity-garden-topdown` |
  | Unreal Engine game | `unreal-scene-starter`, `unreal-sky-garden`, `unreal-physics-playground` |
  | Browser extension (Chrome and Firefox) | `ext-tab-notes`, `ext-page-overlay`, `ext-focus-guard` |
  | Terminal program (command line, terminal UI, game) | `term-create-site`, `term-tui-notes`, `term-cli-data` |

  Full index of 105 tatemonos (title · description · block families · stacks · size · raw URL):

  - **a2ui-lab** — (no description in meta)
    families: api, database, endpoint · stacks: web · M (~18k tokens, 55 KB) · has assets/
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/a2ui-lab/core.tsx
  - **angular-notes** — (no description in meta)
    families: api, database · stacks: web · S (~8k tokens, 25 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/angular-notes/core.tsx
  - **animation-lab** — (no description in meta)
    families: UI only (no backend blocks) · stacks: web, native, lynx · L (~51k tokens, 158 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/animation-lab/core.tsx
  - **aspnet-ledger** — (no description in meta)
    families: api, database, endpoint · stacks: web · S (~7k tokens, 21 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/aspnet-ledger/core.tsx
  - **aspnet-test** — (no description in meta)
    families: api, database, endpoint, handler, middleware, policy, routes · stacks: web · S (~7k tokens, 23 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/aspnet-test/core.tsx
  - **asset-hub** — (no description in meta)
    families: UI only (no backend blocks) · stacks: web, native, lynx · S (~7k tokens, 20 KB) · has assets/
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/asset-hub/core.tsx
  - **auth-test** — (no description in meta)
    families: UI only (no backend blocks) · stacks: web, native, lynx · S (~9k tokens, 27 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/auth-test/core.tsx
  - **body-endpoint-handler** — (no description in meta)
    families: api, database, endpoint, handler, routes · stacks: web, native, lynx · M (~25k tokens, 79 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/body-endpoint-handler/core.tsx
  - **body-mail-notification** — (no description in meta)
    families: api, database, endpoint, mail, notifications · stacks: web, native, lynx · L (~35k tokens, 108 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/body-mail-notification/core.tsx
  - **broadcast-test** — (no description in meta)
    families: api, database, realtime · stacks: web, native, lynx · M (~22k tokens, 68 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/broadcast-test/core.tsx
  - **cafe-teresita** — (no description in meta)
    families: UI only (no backend blocks) · stacks: web · M (~29k tokens, 90 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/cafe-teresita/core.tsx
  - **crud-test** — (no description in meta)
    families: api, database, policy · stacks: web, native, lynx · M (~13k tokens, 42 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/crud-test/core.tsx
  - **decode** — (no description in meta)
    families: api, database, endpoint, handler, realtime, routes · stacks: web · XL (never fetch in full) (~113k tokens, 352 KB) · has assets/
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/decode/core.tsx
  - **dino-runner** — (no description in meta)
    families: unity · stacks: - · S (~0k tokens, 1 KB) · has assets/
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/dino-runner/core.tsx
  - **dtr-geofencing** — (no description in meta)
    families: api, database, endpoint · stacks: web, native · L (~43k tokens, 134 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/dtr-geofencing/core.tsx
  - **errors-test** — (no description in meta)
    families: routes · stacks: web, native, lynx · M (~10k tokens, 31 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/errors-test/core.tsx
  - **ethan-pool** — (no description in meta)
    families: UI only (no backend blocks) · stacks: web · M (~21k tokens, 65 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/ethan-pool/core.tsx
  - **ethereane** — (no description in meta)
    families: UI only (no backend blocks) · stacks: web · M (~18k tokens, 57 KB) · has assets/
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/ethereane/core.tsx
  - **events-test** — (no description in meta)
    families: api, database, endpoint, events, listener · stacks: web, native, lynx · M (~17k tokens, 55 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/events-test/core.tsx
  - **express-test** — (no description in meta)
    families: api, console, database, endpoint, events, handler, jobs, listener, mail, middleware, notifications, policy, realtime, routes · stacks: web · S (~5k tokens, 17 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/express-test/core.tsx
  - **express-test-2** — (no description in meta)
    families: api, console, database, endpoint, events, handler, jobs, listener, mail, middleware, notifications, policy, realtime, routes · stacks: web · S (~7k tokens, 21 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/express-test-2/core.tsx
  - **ext-focus-guard** — (no description in meta)
    families: ext · stacks: - · S (~2k tokens, 5 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/ext-focus-guard/core.tsx
  - **ext-page-overlay** — (no description in meta)
    families: ext · stacks: - · S (~1k tokens, 3 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/ext-page-overlay/core.tsx
  - **ext-side-journal** — (no description in meta)
    families: api, database, ext · stacks: - · S (~2k tokens, 7 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/ext-side-journal/core.tsx
  - **ext-tab-notes** — (no description in meta)
    families: ext · stacks: - · S (~1k tokens, 2 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/ext-tab-notes/core.tsx
  - **fastapi-test** — (no description in meta)
    families: api, console, database, endpoint, events, handler, jobs, listener, mail, middleware, notifications, policy, realtime, routes · stacks: web · S (~4k tokens, 13 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/fastapi-test/core.tsx
  - **frame-lab** — (no description in meta)
    families: desktop · stacks: web, native, lynx · S (~4k tokens, 14 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/frame-lab/core.tsx
  - **free-demo** — (no description in meta)
    families: file · stacks: - · S (~0k tokens, 1 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/free-demo/core.tsx
  - **go-backend-test** — (no description in meta)
    families: api, database · stacks: web · S (~2k tokens, 7 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/go-backend-test/core.tsx
  - **go-concurrency-lab** — (no description in meta)
    families: api, database · stacks: web · S (~3k tokens, 10 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/go-concurrency-lab/core.tsx
  - **godot-block-arena** — (no description in meta)
    families: godot · stacks: - · S (~9k tokens, 29 KB) · has assets/
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/godot-block-arena/core.tsx
  - **godot-crystal-cave** — (no description in meta)
    families: godot · stacks: - · S (~3k tokens, 9 KB) · has assets/
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/godot-crystal-cave/core.tsx
  - **godot-game** — (no description in meta)
    families: godot · stacks: - · S (~2k tokens, 7 KB) · has assets/
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/godot-game/core.tsx
  - **godot-sky-islands** — (no description in meta)
    families: godot · stacks: - · S (~2k tokens, 8 KB) · has assets/
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/godot-sky-islands/core.tsx
  - **hello-native** — (no description in meta)
    families: UI only (no backend blocks) · stacks: native, lynx · S (~4k tokens, 12 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/hello-native/core.tsx
  - **hw-coffee** — (no description in meta)
    families: UI only (no backend blocks) · stacks: web · M (~29k tokens, 89 KB) · has assets/
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/hw-coffee/core.tsx
  - **ibento** — Mobile and desktop behaviors for the web: swipe, long press, double tap, pinch, pull to refresh, hotkeys, file drop, haptics, and React hooks
    families: file, pkg · stacks: - · M (~27k tokens, 84 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/ibento/core.tsx
  - **inventory-management** — (no description in meta)
    families: api, database, endpoint · stacks: web, native, lynx · M (~17k tokens, 53 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/inventory-management/core.tsx
  - **jo-payroll** — (no description in meta)
    families: api, database, endpoint · stacks: web, native, lynx · L (~59k tokens, 185 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/jo-payroll/core.tsx
  - **job-test** — (no description in meta)
    families: api, database, endpoint, jobs · stacks: web, native, lynx · M (~10k tokens, 32 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/job-test/core.tsx
  - **kairo** — (no description in meta)
    families: api, database · stacks: web · L (~32k tokens, 101 KB) · has assets/
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/kairo/core.tsx
  - **kotoba** — (no description in meta)
    families: api, database, desktop, handler, module, realtime, routes · stacks: web, native · XL (never fetch in full) (~225k tokens, 703 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/kotoba/core.tsx
  - **lain098** — (no description in meta)
    families: UI only (no backend blocks) · stacks: web · M (~30k tokens, 93 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/lain098/core.tsx
  - **layout-test** — (no description in meta)
    families: UI only (no backend blocks) · stacks: web, native, lynx · M (~14k tokens, 43 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/layout-test/core.tsx
  - **mail-test** — (no description in meta)
    families: api, database, mail · stacks: web, native, lynx · M (~19k tokens, 60 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/mail-test/core.tsx
  - **middleware-test** — (no description in meta)
    families: api, database, middleware · stacks: web, native, lynx · S (~9k tokens, 28 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/middleware-test/core.tsx
  - **mizumi-try** — (no description in meta)
    families: UI only (no backend blocks) · stacks: web · S (~0k tokens, 1 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/mizumi-try/core.tsx
  - **mobile-sdui** — (no description in meta)
    families: api, database · stacks: native · S (~6k tokens, 17 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/mobile-sdui/core.tsx
  - **new-updates-styles** — (no description in meta)
    families: style · stacks: web, native, lynx · M (~16k tokens, 49 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/new-updates-styles/core.tsx
  - **notification-test** — (no description in meta)
    families: api, notifications · stacks: web, native, lynx · M (~24k tokens, 75 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/notification-test/core.tsx
  - **nuxt-notes** — (no description in meta)
    families: api, database · stacks: web · S (~7k tokens, 20 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/nuxt-notes/core.tsx
  - **oauth-test** — (no description in meta)
    families: desktop, oauth · stacks: web, native, lynx · M (~20k tokens, 61 KB) · has assets/
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/oauth-test/core.tsx
  - **ollama-studio** — (no description in meta)
    families: api, endpoint · stacks: web · S (~2k tokens, 8 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/ollama-studio/core.tsx
  - **os-blinker-firmware** — (no description in meta)
    families: os · stacks: - · S (~0k tokens, 1 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/os-blinker-firmware/core.tsx
  - **os-console** — (no description in meta)
    families: os · stacks: - · S (~1k tokens, 3 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/os-console/core.tsx
  - **os-fs** — (no description in meta)
    families: os · stacks: - · S (~2k tokens, 7 KB) · has assets/
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/os-fs/core.tsx
  - **os-hello-module** — (no description in meta)
    families: os · stacks: - · S (~0k tokens, 1 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/os-hello-module/core.tsx
  - **os-interrupts** — (no description in meta)
    families: os · stacks: - · S (~1k tokens, 3 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/os-interrupts/core.tsx
  - **os-kernel-features** — (no description in meta)
    families: os · stacks: - · S (~2k tokens, 5 KB) · has assets/
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/os-kernel-features/core.tsx
  - **os-keyboard** — (no description in meta)
    families: os · stacks: - · S (~1k tokens, 3 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/os-keyboard/core.tsx
  - **os-kiosk-distro** — (no description in meta)
    families: os · stacks: - · S (~0k tokens, 0 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/os-kiosk-distro/core.tsx
  - **os-memory** — (no description in meta)
    families: os · stacks: - · S (~2k tokens, 5 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/os-memory/core.tsx
  - **os-scheduler** — (no description in meta)
    families: os · stacks: - · S (~1k tokens, 3 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/os-scheduler/core.tsx
  - **os-shell** — A kernel shell with a line editor, history, filesystem commands, user programs and commands of your own
    families: os · stacks: - · S (~2k tokens, 8 KB) · has assets/
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/os-shell/core.tsx
  - **os-shell-min** — The smallest shell, with no heap, a read-only filesystem, a polled keyboard, no editing or history, and a builtin of your own replacing echo
    families: os · stacks: - · S (~1k tokens, 2 KB) · has assets/
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/os-shell-min/core.tsx
  - **os-tiny-iso** — (no description in meta)
    families: os · stacks: - · S (~0k tokens, 1 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/os-tiny-iso/core.tsx
  - **os-tiny-kernel** — (no description in meta)
    families: os · stacks: - · S (~0k tokens, 1 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/os-tiny-kernel/core.tsx
  - **os-userland** — (no description in meta)
    families: os · stacks: - · S (~2k tokens, 5 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/os-userland/core.tsx
  - **pay-lab** — (no description in meta)
    families: api, database, endpoint · stacks: web · M (~10k tokens, 31 KB) · has assets/
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/pay-lab/core.tsx
  - **plufflow** — Private lead finder and follow-up list for one person
    families: api, database, mail · stacks: web · M (~20k tokens, 63 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/plufflow/core.tsx
  - **pluffy-showcase** — (no description in meta)
    families: UI only (no backend blocks) · stacks: web · M (~24k tokens, 75 KB) · has assets/
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/pluffy-showcase/core.tsx
  - **portfolio-test** — (no description in meta)
    families: UI only (no backend blocks) · stacks: web, native, lynx · S (~7k tokens, 20 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/portfolio-test/core.tsx
  - **queue-flow** — (no description in meta)
    families: api, database, handler, module, realtime, routes · stacks: web, native, lynx · L (~48k tokens, 151 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/queue-flow/core.tsx
  - **roles-test** — (no description in meta)
    families: api, database, endpoint · stacks: web, native, lynx · M (~20k tokens, 62 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/roles-test/core.tsx
  - **rubik-solver** — (no description in meta)
    families: UI only (no backend blocks) · stacks: web · L (~56k tokens, 175 KB) · has assets/
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/rubik-solver/core.tsx
  - **rust-backend-test** — (no description in meta)
    families: api, database · stacks: web · S (~2k tokens, 7 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/rust-backend-test/core.tsx
  - **scheduler-test** — (no description in meta)
    families: api, console, database · stacks: web, native, lynx · M (~14k tokens, 45 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/scheduler-test/core.tsx
  - **shan-shan** — (no description in meta)
    families: UI only (no backend blocks) · stacks: web, native, lynx · L (~38k tokens, 120 KB) · has assets/
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/shan-shan/core.tsx
  - **spring-ledger** — (no description in meta)
    families: api, database, endpoint · stacks: web · S (~3k tokens, 8 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/spring-ledger/core.tsx
  - **spring-test** — (no description in meta)
    families: api, database · stacks: web · S (~2k tokens, 7 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/spring-test/core.tsx
  - **svelte-notes** — (no description in meta)
    families: api, database · stacks: web · S (~6k tokens, 20 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/svelte-notes/core.tsx
  - **sveltekit-notes** — SvelteKit stack fixture (server rendered Svelte 5): auth, notes CRUD over the shared database:notes / api:notes data layer, layouts with parent,...
    families: api, database · stacks: web · S (~6k tokens, 20 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/sveltekit-notes/core.tsx
  - **term-cli-data** — (no description in meta)
    families: term · stacks: - · S (~1k tokens, 2 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/term-cli-data/core.tsx
  - **term-cli-features** — (no description in meta)
    families: term · stacks: - · S (~2k tokens, 6 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/term-cli-features/core.tsx
  - **term-cli-prompts** — (no description in meta)
    families: term · stacks: - · S (~1k tokens, 3 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/term-cli-prompts/core.tsx
  - **term-create-site** — (no description in meta)
    families: term · stacks: - · S (~0k tokens, 1 KB) · has assets/
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/term-create-site/core.tsx
  - **term-hybrid-shelf** — (no description in meta)
    families: term · stacks: - · S (~1k tokens, 2 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/term-hybrid-shelf/core.tsx
  - **term-shelf** — (no description in meta)
    families: term · stacks: - · S (~1k tokens, 2 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/term-shelf/core.tsx
  - **term-snake** — (no description in meta)
    families: term · stacks: - · S (~1k tokens, 3 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/term-snake/core.tsx
  - **term-todo-cli** — (no description in meta)
    families: term · stacks: - · S (~1k tokens, 3 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/term-todo-cli/core.tsx
  - **term-tui-notes** — (no description in meta)
    families: term · stacks: - · S (~0k tokens, 1 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/term-tui-notes/core.tsx
  - **text-slug** — (no description in meta)
    families: file, pkg · stacks: - · S (~2k tokens, 7 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/text-slug/core.tsx
  - **unity-fox-hurdles** — (no description in meta)
    families: unity · stacks: - · S (~0k tokens, 1 KB) · has assets/
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/unity-fox-hurdles/core.tsx
  - **unity-garden-topdown** — (no description in meta)
    families: unity · stacks: - · S (~0k tokens, 1 KB) · has assets/
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/unity-garden-topdown/core.tsx
  - **unity-orbit-sandbox** — (no description in meta)
    families: unity · stacks: - · S (~1k tokens, 2 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/unity-orbit-sandbox/core.tsx
  - **unity-rocket-dodge** — (no description in meta)
    families: unity · stacks: - · S (~0k tokens, 1 KB) · has assets/
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/unity-rocket-dodge/core.tsx
  - **unity-scene-starter** — (no description in meta)
    families: unity · stacks: - · S (~1k tokens, 2 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/unity-scene-starter/core.tsx
  - **unreal-physics-playground** — (no description in meta)
    families: unreal · stacks: - · S (~1k tokens, 3 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/unreal-physics-playground/core.tsx
  - **unreal-scene-starter** — (no description in meta)
    families: unreal · stacks: - · S (~1k tokens, 2 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/unreal-scene-starter/core.tsx
  - **unreal-sky-garden** — (no description in meta)
    families: unreal · stacks: - · S (~1k tokens, 2 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/unreal-sky-garden/core.tsx
  - **upload-test** — (no description in meta)
    families: api, database · stacks: web, native, lynx · S (~9k tokens, 28 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/upload-test/core.tsx
  - **visual-lab** — (no description in meta)
    families: components, script · stacks: web · L (~33k tokens, 105 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/visual-lab/core.tsx
  - **vue-inertia-notes** — (no description in meta)
    families: api, database · stacks: web · S (~7k tokens, 21 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/vue-inertia-notes/core.tsx
  - **vue-notes** — (no description in meta)
    families: api, database · stacks: web · S (~6k tokens, 20 KB)
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/vue-notes/core.tsx
  - **webmcp-lab** — (no description in meta)
    families: api, database · stacks: web · M (~11k tokens, 36 KB) · has assets/
    https://raw.githubusercontent.com/Mizumi250/Pluffy/main/tatemonos/webmcp-lab/core.tsx

  A tatemono with an `assets/` folder also has binary files (images, audio); fetch only `core.tsx`.
<!-- TATEMONO-INDEX:END -->

## SECTION 34 - OS TATEMONOS: KINDS, COMMANDS, VERIFIED STATUS

An OS tatemono has an `@arkzen:os:project` block and is built by its own engine in `engine/os/` (own dependencies, never borrowed from a stack). `engine/os/README.md` is the full reference; this section is the short version for writing tatemonos.

```bash
node mizumi.js new my-kernel --template=kernel      # kernel | os | firmware | driver | distro
node mizumi.js check my-kernel
node mizumi.js export my-kernel os --arch=x86_64    # --id= --out= --kdir= --no-build --no-test
```

| `kind` | What Pluffy writes | What it can run |
|---|---|---|
| `kernel`, `os` | a bare Rust kernel for x86_64, aarch64 or riscv64: boot, serial, panic handler, memory, interrupts, scheduler, syscalls, user mode and a filesystem as asked | builds, then boots headless in QEMU and checks the serial output |
| `bootapp`, `unikernel` | one application with the boot code around it | built and booted in QEMU |
| `bootloader` | a two stage BIOS boot sector for x86_64 | built and booted in QEMU |
| `firmware` | Cortex-M firmware (vector table, reset handler, linker script) for five boards | the three QEMU boards boot in QEMU; the two real boards are built and checked, never run |
| `distro` | Buildroot, debootstrap or NixOS configuration | never built; syntax and configuration checked |
| `driver` (`host: linux`) | an out of tree kernel module project | built when kernel headers exist; never loaded |

Every export reports one of PASS, VERIFIED, BUILT, GENERATED, UNVERIFIED, BUILD FAILED, TEST FAILED or UNSUPPORTED. A project is never reported as booted, built or verified unless that step ran.

## SECTION 34B - THE @arkzen:os BLOCKS

| Block | Used for | Main fields |
|---|---|---|
| `os:project` | identity | `name`, `kind`, `arch` (a list; not for `driver` and `distro`), `language`, `host` (drivers), `license` |
| `os:target:<arch>` | toolchain target | `triple`, `machine` |
| `os:boot`, `os:memory`, `os:interrupts`, `os:scheduler`, `os:syscall:<name>`, `os:userland`, `os:fs`, `os:shell`, `os:config` | kernel features | see `engine/os/README.md` |
| `os:driver:<name>` | a built in driver (kernel) or the module (Linux host driver) | `class`, `bus`, `ports`, `mmio`, `irq`, `module`, `params` |
| `os:board` | a firmware board | `name`, `chip`, `runtime: bare`, `flash`, `ram`, `flash_tool` |
| `os:distro` | a distro | `builder`, `base`, `init`, `packages`, `services`, `users`, `hostname`, `locale`, `overlay`, `kernel_fragments` |
| `os:image` | what to produce | `formats` (iso, raw, elf, bin, ...), `checksums` |
| `os:run`, `os:test:<name>` | QEMU and the boot test | `emulator`, `display`, `serial`; `kind: boot`, `timeout`, `expect`, `forbid`, `exit` |
| `os:source:<lang>:<name>` | your code, written verbatim | `part`, `entry`, `arch`, `path` |

## SECTION 34C - WHAT IS CHECKED, AND GOTCHAS

- Verified by running: the kernels, bootapps, unikernels, the bootloader and the three QEMU firmware boards boot in QEMU and their serial output is compared with the `expect` lines. The Linux module build is tested against a stand-in kernel directory only; the Buildroot symbol check runs in CI (`.github/workflows/engine-os.yml`).
- Not verified: real boards, a real kernel module build here, Buildroot, debootstrap and NixOS builds, any image written to a device. Pluffy never flashes, never loads a kernel module and never writes to a disk device.
- `os:test` of kind `boot` needs an `os:run` block. A real firmware board has no emulator, so give it no test block.
- A distro lists accounts by name only. They are created locked (no password), and an overlay file that looks like a key or account database is refused.
- systemd images use a glibc toolchain in Buildroot; BusyBox and OpenRC images use musl.
- `kernel` and `os` for `aarch64` and `riscv64` use the same blocks as `x86_64`; features that are not generated for an architecture are refused with a reason, not skipped.
- Also generated (configuration only, never built by Pluffy): Alpine (mkimage profile and apkovl), Yocto (a `kas.yml`), ISO images for Buildroot and NixOS (x86_64), and Windows (KMDF with an INF and a Visual Studio project) and macOS (DriverKit with Info.plist, entitlements and an XcodeGen project) driver projects. Windows and macOS drivers need their own toolchains, so the report says `GENERATED` and "not built", and only the structure (XML, INF sections, entry point) is checked.
- UEFI: `kind: bootapp` with `firmware: uefi` builds a Rust EFI application for x86_64 or aarch64 and boots it in QEMU with OVMF or AAVMF (needs `ovmf` or `qemu-efi-aarch64`; without it the boot test is skipped, never passed).
- UEFI for kernels: `os:boot firmware: uefi` with `loader: none` on an x86_64 kernel adds a generated EFI stub (`uefi/`) that loads the kernel and starts it through a Multiboot style entry; booted with OVMF in QEMU, not tried on real hardware.
- Not generated yet: bootloaders other than BIOS x86_64 (a bootloader that loads a kernel from a filesystem, aarch64 and riscv64 bootloaders), UEFI for aarch64 and riscv64 kernels and for riscv64 apps, boards beyond the five in the table.

  * * *

  _End of PLUFF GUIDELINES v14.0._

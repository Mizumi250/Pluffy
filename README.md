# Pluffy

**Where one idea becomes your universe.**

Pluffy is a private development engine where a single file called a tatemono becomes the blueprint for an entire ecosystem of software: databases, backends, websites, mobile apps, desktop applications, games, packages, and beyond. 

DOWNLOAD HERE: [Pluffy Studio](https://pluffy-engine.vercel.app/)

<img src="./Shots/PluffyStudio.png" alt="Pluffy Studio" width="700">

---

## The idea

Most projects begin with a long afternoon of wiring things together. Pluffy skips that part.

You describe what you want in one file called a **tatemono** (建物, "building" in Japanese). It holds the whole blueprint: the tables, the API, the login, the pages, the look and feel. The engine watches that file and builds everything around it, then rebuilds whenever you save.

Every tatemono is its own small world. It gets its own database, its own users, its own routes and its own pages. Nothing is shared, so you can add one, change one or delete one without disturbing the others.

---

## What lives inside

**One description, many places to run it.**

- **Web:** Next.js, React + Vite, TanStack Start, Astro, React with Inertia, Vue, Nuxt, Svelte, Vue with Inertia, Sveltekit, Angular
- **Mobile:** Expo, bare React Native, Lynx, Flutter (Dart), Android with Jetpack Compose (Kotlin), or iOS with SwiftUI; the Flutter, Android and iOS builds pass in CI, running them against a backend is not yet verified
- **Desktop:** Tauri, Electron, Flutter (Dart), Compose Desktop (Kotlin), or macOS with SwiftUI; the Compose and macOS builds pass in CI (Flutter desktop builds are not yet verified), running them against a backend is not yet verified
- **Games:** Godot 4, Unity and Unreal Engine 5 projects generated from dedicated game DSLs
- **Backend:** Laravel (PHP), Express (TypeScript), FastAPI (Python), Spring Boot (Java), ASP.NET Core (C#), Go, or Rust
- **Database:** SQLite (a file per tatemono) or PostgreSQL (a database per tatemono)
- **Free files:** A Tatemono containing only `@arkzen:meta` and `@arkzen:file` blocks is valid; default paths are written to `engine/custom/<name>/` and included under `custom/<name>/` on export.
- **Browser extensions:** WXT-powered Chrome and Firefox (Manifest V3) extensions generated from `@arkzen:ext` blocks: popup, side panel, pages, content scripts, background, commands, menus, network rules and translations, with an optional backend
- **TUI/CLI:** TypeScript CLI and Ink terminal UI generation, including data-driven screens, terminal games, hybrid mode, and standalone exports. Python command-line programs (Click) build and verify too, including interactive prompts, JSON/JSONL data, config files (JSON, YAML, TOML) and template scaffolders; Python terminal UIs (Textual: screens, forms, search, sort, themes, and hybrid command/UI programs) build and verify as well; Python games (a `term:loop` with a Python `term:view`, drawn by Textual and seeded with the same random numbers as the TypeScript ones) and release files (a ready-to-run archive, a source archive and a pip package) build and verify as well; the other languages are still in progress.
- **Packages:** JavaScript/TypeScript (npm, GitHub Packages, JSR), Python (PyPI), Rust (crates.io), Go modules, Java (Maven), C#/.NET (NuGet) and PHP (Packagist); outputs include libraries, CLIs, components, configs, assets, templates, plugins, SDKs, types, validators and OpenAPI specs
- **OS:** Rust kernels for x86_64, aarch64 and riscv64 (booted headless in QEMU), bootloaders, unikernels, ARM Cortex-M firmware, UEFI apps, Linux distro configuration (Buildroot, debootstrap, NixOS, Alpine, Yocto) and Linux, Windows and macOS driver projects, with real hardware and full distro builds left to you

Pick the stack you like, and the same tatemono runs on it.

**The things apps keep needing, already handled.**

Login, real-time updates, notifications, email, background jobs, scheduling, uploads, roles and permissions, and error pages can all be described right inside a tatemono. Some backends are further along than others, and they're all growing.

**A way out when you're done.**

When a tatemono is ready, export it as a standalone project and take it anywhere.
You can also export a dedicated Godot 4, Unity or Unreal Engine game Tatemono as an
isolated game project, or build a browser extension Tatemono into unpacked folders and
store-ready zip files for Chrome and Firefox.

---

## Meet the tatemonos

The `tatemonos/` folder is a small gallery of what Pluffy has built so far: café and portfolio sites, a payroll system, a queue manager, a geofenced time clock, a social language-learning app called Kotoba, and an AI chat studio.

They're also the best way to learn the language. Open any `core.tsx` and you'll see how a whole app reads in one place.

### Screenshots

The latest web `index.png` screenshot for each Tatemono is added here
automatically when `npm run shots -- --module=<name>` completes. To rebuild the
index from web screenshots already in `Shots/web/`, run
`npm run shots -- --update-readme`.

<!-- TATEMONO_SHOTS:START -->
<table>
<tr><td align="center"><a href="./tatemonos/decode/core.tsx"><img src="./Shots/web/nextjs/decode/invite.png" alt="decode invite screenshot" width="420"><br><strong>decode</strong></a></td><td align="center"><a href="./tatemonos/kairo/core.tsx"><img src="./Shots/web/nextjs/kairo/index.png" alt="kairo index screenshot" width="420"><br><strong>kairo</strong></a></td></tr>
<tr><td align="center"><a href="./tatemonos/kotoba/core.tsx"><img src="./Shots/web/nextjs/kotoba/index.png" alt="kotoba index screenshot" width="420"><br><strong>kotoba</strong></a></td><td align="center"><a href="./tatemonos/pluffy-showcase/core.tsx"><img src="./Shots/web/nextjs/pluffy-showcase/index.png" alt="pluffy-showcase index screenshot" width="420"><br><strong>pluffy-showcase</strong></a></td></tr>
<tr><td align="center"><a href="./tatemonos/rubik-solver/core.tsx"><img src="./Shots/web/react-vite/rubik-solver/index.png" alt="rubik-solver index screenshot" width="420"><br><strong>rubik-solver</strong></a></td><td></td></tr>
</table>
<!-- TATEMONO_SHOTS:END -->

---

## DEPLOYED PROJECTS by pluffy

V0 ARKZEN
- [hw-coffee](https://hw-coffee.vercel.app/)
- [lain098](https://lain098.vercel.app/)
- [ethereane](https://ethereane.vercel.app/)
- [ethan-pool](https://ethan-pool.vercel.app/)
- [cafe-teresita](https://cafe-teresita.vercel.app/)
- [shan-shan](https://shan-shan-eight.vercel.app/)

V1
- [Kotoba](https://kotoba-khaki.vercel.app/)
- [Rubik-Solver](https://rubik-solver-gamma.vercel.app/)
- [Kairo](https://kairo-delta-eight.vercel.app/)
- [DeCode](https://decode-flax.vercel.app/)
- [IbentoPackage](https://github.com/Mizumi250/IbentoPackage/)


As the engine and its AI improve, so does the output.

---

Explore the [tatemono examples](./tatemonos/) or browse the [language reference](./PLUFF_GUIDELINES_v14.md).

---



## AI, your way

Connect a model you choose to generate tatemonos, chat about your project, or review it.


---

## The interactive menu

Choose a tool from Pluffy's menu:

**Run it**
- Setup
- Start engine
- Screenshot

**Write it**
- New tatemono
- Add DSL block
- Check tatemono
- List modules

**Package it**
- [Export and publish a package](./PLUFFY_RUN_GUIDE.md#7b-build-a-package)

**Choose your stack**
- Web stack
- App stack
- Desktop stack
- Backend
- Database
- Dependencies
- Stack info

**Take it with you**
- Export project
- OpenAPI docs
- Publish to GitHub

**Use the AI**
- Pluffy AI
- Review project
- Pluffy chat
- Scan training data
- Update tatemono index


---


## About

Pluffy is made by **Mizumi**, an independent developer and digital artist. It's a personal project that keeps growing, so some corners are newer than others.
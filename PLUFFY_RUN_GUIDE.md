# Pluffy Run Guide

How to run every stack and standalone target in Pluffy, step by step. Everything here comes from reading `start.js`, `setup.js`, `mizumi.js`, `arkzen.json`, each stack's `package.json`, and the terminal engine in the repo.

Pluffy has the following targets, plus a backend and a database:

| Kind | Stacks |
|---|---|
| Web | nextjs, react-vite, react-inertia, astro, tanstack-start |
| App (mobile) | expo, react-native, lynx |
| Desktop | tauri, electron |
| Game | godot, unity, unreal |
| Terminal | TypeScript CLI, Ink TUI, hybrid programs and terminal games; Python command-line programs |
| Browser extension | wxt (builds for Chrome and Firefox) |
| Backend | laravel, express, fastapi, spring-boot, aspnet, go, rust |
| Database | sqlite, postgresql |

Current defaults in `arkzen.json`: web `react-vite`, app `lynx`, desktop `tauri`, backend `laravel`, database `sqlite`.

---

## 0. Things every stack needs

1. **Node.js and npm.** Install the LTS version from https://nodejs.org. Check with `node -v` and `npm -v`.
2. **Git.** Check with `git --version`.
3. **Clone the repo.**
   ```bash
   git clone https://github.com/Mizumi250/Pluffy
   cd Pluffy
   ```
4. **Install the engine.** Run this once. It checks your tools, then installs the active web stack, app stack, desktop stack and backend.
   ```bash
   node setup.js
   ```
   If a tool is missing, it prints which one and stops. Install it and run again.
5. **Start everything that is configured.**
   ```bash
   node mizumi.js start
   ```
   Or use the interactive menu:
   ```bash
   node mizumi.js
   ```

### Ports used

| Port | What |
|---|---|
| 3000 | Web dev server (all web stacks except react-inertia) |
| 5173 | Web dev server for react-inertia |
| 8000 | Backend (all backends) |
| 8080 | Reverb realtime server (Laravel only) |

### Pick what to start

```bash
node mizumi.js start --only=web          # web only
node mizumi.js start --only=web,app      # web and app
node mizumi.js start --only=app          # app only
node mizumi.js start --only=terminal     # rebuild terminal tatemonos when their source changes
node mizumi.js start --skip=desktop      # everything except desktop
```

Desktop shells wrap the web dev server, so starting desktop always starts web too.

### Switch stacks

```bash
node mizumi.js web <stack>        # nextjs, react-vite, react-inertia, astro, tanstack-start
node mizumi.js app <stack>        # expo, react-native, lynx
node mizumi.js desktop <stack>    # tauri, electron
node mizumi.js backend <name>     # laravel, express, fastapi, spring-boot, aspnet, go, rust
node mizumi.js db <sqlite|postgresql>
node mizumi.js stack              # show what is active now
node mizumi.js stacks             # list all stacks
```

### Install or remove one stack's packages

```bash
node mizumi.js deps install <stack>
node mizumi.js deps uninstall <stack>
node mizumi.js deps prune         # delete deps of unused stacks
node mizumi.js deps install package
node mizumi.js deps uninstall package
```

`wxt` is an optional browser-extension toolchain managed the same way:

```bash
node mizumi.js deps install wxt
node mizumi.js deps uninstall wxt
```

The extension exporter also installs WXT automatically when its required CLI dependencies are missing.

---

## 1. App stacks (mobile)

All three app stacks start a watcher (`npm run dev` inside the stack folder) that syncs the shared core and rebuilds when you save a tatemono. The backend runs on port 8000 beside it.

### 1.1 Expo

**Phone setup (Android)**

1. Open the **Play Store** on your phone.
2. Search for **Expo Go** and install it.
3. Open Expo Go once so it is ready.
4. Make sure your phone and your computer are on the **same Wi-Fi network**.

The Expo version in this repo is SDK 58 (`expo ~58.0.23`). The Expo Go app on your phone must support SDK 58. If Expo Go says the project is incompatible, update Expo Go from the Play Store.

**iPhone:** install **Expo Go** from the App Store instead.

**Computer setup**

```bash
node mizumi.js app expo
node setup.js
node mizumi.js start --only=app
```

**What happens**

- `start.js` runs `npx expo start --clear --lan`.
- It finds your computer's LAN IP and sets `EXPO_PUBLIC_ARKZEN_BACKEND_URL=http://<your-ip>:8000` for the app, so the phone can reach your backend. It skips this if you already set that variable yourself in `engine/frontend/expo/.env`.
- A QR code appears in the terminal.

**On the phone**

1. Open Expo Go.
2. Tap **Scan QR code**.
3. Scan the QR from the terminal.
4. The app loads and reloads when you save.

**Run on an Android emulator instead**

```bash
cd engine/frontend/expo
npm run expo:android
```

Needs Android Studio with an emulator created. See section 5.

**Run on an iOS simulator** (Mac only)

```bash
cd engine/frontend/expo
npm run expo:ios
```

**If the QR scan connects but the app never loads**

- Phone and computer are on different networks, or the router blocks device to device traffic (common on public or school Wi-Fi). Use a phone hotspot with the computer connected to it.
- Windows Firewall is blocking Node. Allow Node.js on private networks.

### 1.2 React Native (bare)

This one has no Expo Go shortcut. It builds a real native app, so it needs the full Android toolchain.

**Computer setup**

1. Install **Android Studio** (https://developer.android.com/studio).
2. In Android Studio, open **SDK Manager** and install the Android SDK and platform tools.
3. Create an emulator in **Device Manager**, or plug in a phone with USB debugging on.
4. Install **JDK 17**.
5. Set `ANDROID_HOME` to your SDK folder and add `platform-tools` to PATH.
6. Check the device is seen:
   ```bash
   adb devices
   ```

**Run it**

```bash
node mizumi.js app react-native
node setup.js
node mizumi.js start --only=app
```

`start.js` only starts Metro (`npx react-native start`) here. Open a **second terminal** and launch the app:

```bash
cd engine/frontend/react-native
npm run android
```

**iOS** (Mac only, needs Xcode and CocoaPods):

```bash
cd engine/frontend/react-native
npm run ios
```

**Backend on an Android emulator or USB phone.** The app defaults to `http://localhost:8000`, and `localhost` on a device is the device itself. Forward the port:

```bash
adb reverse tcp:8000 tcp:8000
```

Run that again each time the device reconnects.

### 1.3 Lynx

**Phone setup**

1. Install the **LynxExplorer** app on your phone. I could not confirm from the repo where it is published. Get it from the official Lynx docs at https://lynxjs.org so you install the right build.
2. Phone and computer on the same Wi-Fi.

**Computer setup**

```bash
node mizumi.js app lynx
node setup.js
node mizumi.js start --only=app
```

**What happens**

- For Lynx, `npm run dev` already starts the Rspeedy dev server (`rspeedy dev`) with the watcher. `start.js` does not start a second bundler, because that would clash on the port.
- A QR code appears in the terminal.

**On the phone**

1. Open LynxExplorer.
2. Scan the QR code from the terminal.

To build without the dev server:

```bash
cd engine/frontend/lynx
npm run build
npm run preview
```

---

### 1.4 Flutter (app and desktop)

One stack for phone and desktop. Verified in CI: `flutter test` and an Android debug build. UNVERIFIED: the other platform builds and running the app against a backend.

```bash
node mizumi.js app flutter       # or: node mizumi.js desktop flutter
node setup.js
node mizumi.js start --only=app  # generates engine/frontend/flutter/generated (use --only=desktop when Flutter is the desktop stack)
```

Needs the Flutter SDK on PATH (`flutter doctor` clean). The first start runs `dart tool/setup_platforms.dart`, which creates the platform folders. Then, inside `engine/frontend/flutter/generated`:

```bash
flutter pub get
flutter run -d <device>                                   # emulator, phone, or windows / macos / linux
flutter run --dart-define=ARKZEN_BACKEND_URL=http://10.0.2.2:8000   # Android emulator reaching the backend on your computer
```

The default backend URL is `http://localhost:8000`. Start a tatemono with `node mizumi.js new <name> flutter`.

### 1.5 Android (Jetpack Compose)

Verified in CI: `gradlew assembleDebug`. UNVERIFIED: running the app against a backend.

```bash
node mizumi.js app android
node setup.js
node mizumi.js start --only=app  # generates engine/frontend/android/generated
```

Needs a JDK and the Android SDK (Android Studio). Build and install from `engine/frontend/android/generated`: `gradlew assembleDebug`, or open the folder in Android Studio. The emulator reaches the backend at `10.0.2.2:8000`. Start a tatemono with `node mizumi.js new <name> android`.

### 1.6 iOS (SwiftUI)

Verified in CI: `xcodegen generate`, `xcodebuild build` and `xcodebuild test`. UNVERIFIED: running the app on a simulator against a backend. Needs a Mac with Xcode 15 or newer and [XcodeGen](https://github.com/yonaskolb/XcodeGen) (`brew install xcodegen`).

```bash
node mizumi.js app ios
node setup.js
node mizumi.js start --only=app  # generates engine/frontend/ios/generated
```

On a Mac the watcher runs `xcodegen generate` for you; elsewhere it prints a hint. Then open `engine/frontend/ios/generated/<Module>.xcodeproj` (the module is the PascalCase tatemono name, `ios-notes` gives `IosNotes`) and run it on a simulator, or build with `xcodebuild`. The default backend URL is `http://localhost:8000`; change it with the `ARKZEN_BACKEND_URL` build setting or scheme environment variable. Minimum iOS 16. Start a tatemono with `node mizumi.js new <name> ios`.

---

## 2. Desktop stacks

Desktop shells wrap the web dev server. Web starts automatically.

### 2.1 Tauri

**Computer setup**

1. Install **Rust** from https://rustup.rs. Check with `rustc --version` and `cargo --version`.
2. **Windows:** install the **Microsoft C++ Build Tools** (Desktop development with C++) and make sure **WebView2** is installed. WebView2 ships with Windows 11 and recent Windows 10.
3. **Linux:** install the WebKitGTK and build packages listed in the Tauri docs (https://tauri.app/start/prerequisites/).
4. **macOS:** install Xcode Command Line Tools: `xcode-select --install`.

**Run it**

```bash
node mizumi.js desktop tauri
node setup.js
node mizumi.js start --only=desktop
```

`start.js` writes a temporary `tauri.runtime.conf.json`, runs `npm run dev -- --config tauri.runtime.conf.json` in `engine/frontend/tauri`, and removes the temp file when Tauri exits. The first run compiles the Rust side and takes several minutes.

**Build an installer**

```bash
cd engine/frontend/tauri
npm run build
```

### 2.2 Electron

**Computer setup:** Node.js only.

```bash
node mizumi.js desktop electron
node setup.js
node mizumi.js start --only=desktop
```

`start.js` runs `npm run dev` (which is `electron .`) in `engine/frontend/electron`.

**Build an installer**

```bash
cd engine/frontend/electron
npm run build
```

### 2.3 Compose Desktop (Kotlin)

Verified in CI: `gradlew compileKotlin`. UNVERIFIED: running the app against a backend. Needs a JDK 17 or newer. Flutter also works as a desktop stack (section 1.4).

```bash
node mizumi.js desktop compose-desktop
node setup.js
node mizumi.js start --only=desktop
```

### 2.4 macOS (SwiftUI)

Verified in CI: `xcodegen generate`, `xcodebuild build` and `xcodebuild test`. UNVERIFIED: running the app against a backend. Needs a Mac with Xcode 15 or newer and XcodeGen.

```bash
node mizumi.js desktop macos
node setup.js
node mizumi.js start --only=desktop  # generates engine/frontend/macos/generated
```

Open `engine/frontend/macos/generated/<Module>.xcodeproj` and run. The window comes from `desktop:config`; the app is sandboxed with outgoing network access. Set the backend with `ARKZEN_BACKEND_URL`. Minimum macOS 13. Start a tatemono with `node mizumi.js new <name> macos`.

It does not start a web stack. From `engine/frontend/compose-desktop/generated/` run `gradlew.bat run` (`./gradlew run` on macOS and Linux). The backend address comes from `ARKZEN_BACKEND_URL` (default `http://localhost:8000`).

---

## 3. Web stacks

For all of them:

```bash
node mizumi.js web <stack>
node setup.js
node mizumi.js start --only=web
```

Then open the URL below.

| Stack | URL | Notes |
|---|---|---|
| nextjs | http://localhost:3000 | Runs `next dev --webpack` |
| react-vite | http://localhost:3000 | Runs `vite --port 3000 --host 0.0.0.0` |
| astro | http://localhost:3000 | Runs `astro dev --port 3000` |
| tanstack-start | http://localhost:3000 | Runs `vite dev --port 3000` |
| react-inertia | http://localhost:5173 | Uses its own Laravel (`laravel-inertia`). Starts Vite in the backend folder plus a builder watcher. Needs PHP and Composer. |
| vue | http://localhost:3000 | Reads `web:*:vue` blocks |
| nuxt | http://localhost:3000 | Reads the same `vue` blocks, with server rendering |
| vue-inertia | http://localhost:5173 | Same Laravel monolith as `react-inertia` (`laravel-inertia`), Vue entry. Starts Vite with `dev:vue`. Needs PHP and Composer. |
| svelte | http://localhost:3000 | Reads `web:*:svelte` blocks |
| sveltekit | http://localhost:3000 | Reads the same `svelte` blocks, with server rendering |
| angular | http://localhost:3000 | Reads `web:*:angular` blocks |

A tatemono only runs on a stack that reads its blocks: `vue` blocks on `vue`, `nuxt` and `vue-inertia`, `svelte` blocks on `svelte` and `sveltekit`, `angular` blocks on `angular`. The React blocks run on the React stacks. `node mizumi.js new <name> vue|svelte|angular` starts a tatemono for each.

Build for production (inside `engine/frontend/<stack>`):

```bash
npm run build
```

---

## 4. Backends

Only one backend is active at a time. Switch with `node mizumi.js backend <name>`, then install its packages and start.

```bash
node mizumi.js backend <name>
node mizumi.js deps install <name>
node mizumi.js start
```

Each backend copies its `.env.example` to `.env` on first start if no `.env` exists. All of them listen on port 8000.

| Backend | Install first | Install packages | Runs as |
|---|---|---|---|
| laravel | PHP 8.6+ (`composer.json` and `composer.lock` both say ^8.6), Composer | `node mizumi.js deps install laravel` | `php artisan serve --port=8000`, plus queue worker and Reverb |
| express | Node.js | `node mizumi.js deps install express` | `npx tsx src/server.ts` |
| fastapi | Python 3 | `node mizumi.js deps install fastapi` (creates `.venv`) | `python -m uvicorn pluff.server:app --port 8000` |
| spring-boot | JDK 27+, Maven 3.10.3+ | `node mizumi.js deps install spring-boot` | `mvn compile`, then `java -cp ... dev.pluff.Server` |
| aspnet | .NET SDK (project targets net11.0) | `node mizumi.js deps install aspnet` | `dotnet run --project Pluff.AspNet.csproj` |
| go | Go 1.27.5+ (go.mod says 1.27.5) | `node mizumi.js deps install go` | Go server built from `engine/backend/go` |
| rust | Rust and Cargo | `node mizumi.js deps install rust` | Cargo build and run from `engine/backend/rust` |

Notes from the code:

- **Spring Boot** is marked work in progress. If the entry point class is missing after compiling, `start.js` says so and exits.
- **Rust on Windows:** `start.js` looks for the MSVC linker, and falls back to the GNU toolchain if MinGW GCC is found. If Cargo is not found it stops with an error.
- **Laravel** is the only backend that also starts a queue worker and Reverb (port 8080).
- **FastAPI** also starts a worker (`python -m pluff.worker`) for queue and scheduler.

### Switch the database

```bash
node mizumi.js db sqlite
node mizumi.js db postgresql
```

SQLite gives each tatemono its own file. PostgreSQL gives each tatemono its own database, so you need a running PostgreSQL server and credentials in the backend `.env`.

---

## 5. Android Studio emulator (needed for React Native, optional for Expo)

1. Install Android Studio.
2. Open **More Actions, then Virtual Device Manager**.
3. **Create Device**, pick a Pixel model, pick a recent system image, finish.
4. Press play on the device to boot it.
5. Check from a terminal:
   ```bash
   adb devices
   ```
   You should see an `emulator-xxxx` entry.

---

## 6. Game targets

Games are isolated exports. They do not use the active web, app or backend stacks.

### 6.1 Godot 4

1. Install **Godot 4** from https://godotengine.org.
2. Generate the project:
   ```bash
   node mizumi.js export godot-game godot
   ```
3. The output goes to `projects/godot/godot-game/`.
4. Open `project.godot` in Godot 4 and press play.
5. The included game uses the Forward+ renderer, so it needs a GPU that supports it.
6. For platform builds, install Godot export templates in the editor.

### 6.2 Unity

1. Install **Unity Hub**, then a Unity Editor version through it.
2. Generate a project:
   ```bash
   node mizumi.js export dino-runner unity
   node mizumi.js export unity-scene-starter unity
   ```
3. The output goes to `projects/unity/<name>/`.
4. Add the folder in Unity Hub and open it.
5. Open the configured main scene and press **Play**.
6. Platform builds need the matching Unity platform modules installed.

### 6.3 Unreal Engine

1. Install **Unreal Engine 5** from the Epic Games Launcher, plus the C++ toolchain it asks for (Visual Studio with "Game development with C++" on Windows, Xcode on macOS).
2. Generate a project:
   ```bash
   node mizumi.js export unreal-scene-starter unreal
   node mizumi.js export unreal-physics-playground unreal
   ```
3. The output goes to `projects/unreal/<n>/`.
4. Open the `.uproject` file. Unreal offers to build the C++ module; accept, then press **Play**.
5. To package a build, set `UE_ROOT` to your engine folder and run a script from the project's `Scripts/` folder.
6. Generation does not need Unreal installed. Pluff has not compiled the generated C++ against your engine version, so report any compile error with the file and line it names.

## 6B. Browser extension target

Extensions are isolated exports like games. They use `engine/frontend/wxt` and do not use the active web, app or desktop stack. They need Node 26.15 or newer.

```bash
node mizumi.js new my-ext --template=extension
node mizumi.js check my-ext
node mizumi.js deps install wxt
node mizumi.js export my-ext extension
node mizumi.js export my-ext extension --api-url=https://api.example.com
```

WXT needs its npm dependencies in `engine/frontend/wxt`. Install them explicitly with `node mizumi.js deps install wxt`, or let the first export install them automatically. Output is `projects/extension/<name>/`: `chrome-mv3/` and `firefox-mv3/` unpacked extensions, store-ready ZIP files, an optional sources ZIP (set `sources_zip: true` in `@arkzen:ext:export`), and `INSTALL.md`.

**Load it in Chrome:** open `chrome://extensions`, turn on Developer mode, choose Load unpacked, and pick `chrome-mv3`.

**Load it in Firefox:** open `about:debugging#/runtime/this-firefox`, choose Load Temporary Add-on, and pick `manifest.json` inside `firefox-mv3`. It is removed when Firefox closes.

**With a backend.** An extension tatemono can include `database` and `api` blocks. Start the backend with `node start.js`, then export the extension. Without `api.base_url` or `--api-url`, it calls `http://localhost:8000` and warns you. Set a public URL before publishing. From `engine/frontend/wxt`, the backend and realtime checks and the extension tests are:

```bash
npm run check:backend -- http://localhost:8000
npm run check:realtime -- ws://localhost:8080 <app-key>
npm test
npm run typecheck
```

**Firefox publishing.** Set `firefox.id` and `firefox.data_collection_permissions` in `@arkzen:ext:project`. Use `required: [none]` if the extension collects no data.

Examples: `ext-tab-notes`, `ext-page-overlay`, `ext-side-journal`, and `ext-focus-guard`. The DSL is documented in `PLUFF_GUIDELINES_v14.md`, Part J.

Not available yet: social sign-in in extensions, Edge and Safari builds. `deps prune` treats WXT as optional because it is not an active web/app/desktop/backend stack.

---

## 6D. Operating systems, firmware, distros and drivers

An OS tatemono holds `@arkzen:os:*` blocks (`engine/os/README.md` lists what is generated and what is not). It has its own engine in `engine/os/` and its own dependencies.

```bash
cd engine/os && npm ci                      # tsx and js-yaml
node mizumi.js check my-kernel
node mizumi.js export my-kernel os --arch=x86_64
node mizumi.js export my-kernel os --no-build   # write the project only
```

The export goes to `projects/os/<tatemono>/<project>/<arch>/` with `images/`, a `report.json` next to it, and `run.sh` where the project can be started in QEMU. The tools depend on the kind:

| Kind | Needs | Result when the tool is missing |
|---|---|---|
| `kernel`, `os`, `bootapp`, `unikernel` | Rust (stable with `rust-src`, or nightly), QEMU | `UNVERIFIED`, the project is still written |
| `bootloader` | `nasm`, QEMU | `UNVERIFIED` |
| `firmware` | Rust, `qemu-system-arm` for the QEMU boards | real boards are built and checked, never run |
| `distro` | none to generate; Buildroot, debootstrap, Nix, Alpine's aports or kas (Yocto) to build | `GENERATED`, never built by Pluffy |
| `driver` (Linux) | gcc, make, the kernel headers (`--kdir=` or `PLUFFY_OS_KDIR`) | `UNVERIFIED` |
| `driver` (Windows, macOS) | nothing to generate; Windows with the WDK, or macOS with Xcode, to build | `GENERATED`, never built by Pluffy |
| `bootapp` with `firmware: uefi` | Rust, QEMU, OVMF or AAVMF (`apt install ovmf qemu-efi-aarch64`) | built and checked, boot test skipped without OVMF |

Nothing is reported as booted, built or verified unless it ran. Pluffy never loads a kernel module, never flashes a board and never writes to a device. `engine/os/scripts/check-buildroot.sh <buildroot> <exported buildroot folder>` checks a generated Buildroot configuration against a real Buildroot without building it, and `.github/workflows/engine-os.yml` runs the fast tests, a real module build, that check, and (weekly or on demand) the QEMU boot tests.

## 6C. Terminal CLI and TUI

Terminal programs are standalone TypeScript projects. The current generator supports Commander CLIs, Ink terminal UIs, data-driven screens, terminal games, and hybrid command/UI programs.

```bash
node mizumi.js new my-tool --template=cli
node mizumi.js check my-tool
node mizumi.js deps install terminal
node mizumi.js export my-tool terminal
```

The export is written to `projects/terminal/my-tool/ts/`. Run the generated program with Node from its `dist/src/cli.js` entry point. TUI programs need a real terminal. The optional watcher rebuilds terminal tatemonos as their `core.tsx` files change; it does not launch the generated UI:

```bash
node mizumi.js start --only=terminal
```

The terminal engine has its own dependencies in `engine/terminal/`. The TypeScript runtime is fully supported. The Python runtime (`runtimes: [py]`) builds command-line programs, Textual terminal UIs and games; other declared runtimes may be scaffolded but are not yet generated.

**Python command-line programs.** List `py` in `term:project` `runtimes`, add a `@arkzen:term:runtime:py` block if you want to set `min_version` or dependencies, and write each command's handler as `@arkzen:term:handler:py:<command>` containing `def handler(ctx):`. The handler gets the same context as the TypeScript runtime, with snake_case names: `ctx.args.numbers`, `ctx.flags.dry_run`, `ctx.out.line(...)`, `ctx.err.line(...)`, `ctx.stdin.read()`, and `ctx.exit(code)`. Returning a number sets the exit code. Handlers and scripts can import each other with relative imports (`from ..scripts.text import shout`).

Prompts, data, config and scaffolders work like the TypeScript ones:
- A command with `prompt:` asks its questions first (numbered lists for `select` and `multiselect`, a hidden line for `password`). Every step can also be given by flag or environment variable, and `--no-input` never asks. The answers are on `ctx.<result>`, for example `ctx.profile.name`. Ctrl+C exits with 130.
- `term:data` blocks give `ctx.data.<name>` with `add`, `update`, `remove`, `get`, `all` and `find`. `add` and `update` return a result: `result.ok`, `result.record`, `result.problems`. Files are written through a temporary file, so an interruption cannot leave half a file.
- `term:config` gives `ctx.config` (read the first time it is used): defaults, then the file, then `<PREFIX>_<NAME>` environment variables, then flags when `flags_override` is on. JSON works as is, YAML adds PyYAML and TOML uses `tomllib` (`tomli` before Python 3.11).
- A prompt command with no handler, plus `term:assets` templates, becomes a scaffolder: it renders `{{name}}` placeholders, refuses to write outside the current folder, and never overwrites a file without `--force`. Asset files ship inside the package (or inside the code with `embed: true`).

```bash
node engine/terminal/cli.js build term-py-features    # venv + pip install + checks (Python 3.10+ with venv)
node engine/terminal/cli.js verify term-py-features   # run the checks again on what was built
```

The program is generated with Click into `projects/terminal/<name>/py/`; run it with `.venv/bin/<binary>` or `.venv/bin/python -m <package>` (Windows: `.venv\\Scripts\\<binary>.exe` or `.venv\\Scripts\\python.exe -m <package>`). The build runs the same checks as the TypeScript runtime (help, version, every command and example, a non-interactive run, completions), then `pytest`. **Python games.** A `mode: tui` program with a `term:loop` and a `@arkzen:term:view:py:<name>` block (`kind: loop`) is a game. The view defines `init(api)`, `update(state, input, dt, api)` and `draw(state, frame)`, like the TypeScript view: `api` has `width`, `height`, `random()`, `quit(code)`, `save(value)`, `load()` and `ticks`; `input` has `keys`, `actions`, `has(action)` and `pressed(key)`; `frame` has `put`, `text`, `center`, `fill`, `box`, `clear` and `at`, with styles written as dicts (`{"color": "success", "bold": True}`). `update` returns the next state, or nothing when it changed the state in place. The random numbers are the same as the TypeScript runtime's for the same seed, so one game written in both languages plays the same. With no terminal the first picture is printed.

**Python release files.** `node engine/terminal/cli.js export <name> --format=source,archive,pip` (or `node mizumi.js export <name> terminal`) writes `projects/terminal/<name>/py/release/` with:
- `<binary>-<version>-py.tar.gz`: a ready-to-run archive. Extract it and run `bin/<binary>`; it needs only Python 3.10+ on the PATH, because it carries the exact packages the program was built and checked with (a `.zip` with a `.cmd` launcher is added when a `windows-*` platform is listed). Set `PYTHON` to use another interpreter.
- `<binary>-<version>-source.tar.gz`: the sources, without the virtual environment or anything built.
- `pip`: a wheel and a source distribution, ready for `pip install` or PyPI.
- `SHA256SUMS`: the checksum of each file.
The files repeat byte for byte. The export installs the wheel into a fresh environment and runs the archive with only the system Python, which needs the package index and a Python with the `venv` module; where they are missing those steps are reported as unverified. `single_binary` is skipped for Python, and the man page and completions are inside the archive but not the wheel.

---

## 7. Export a finished tatemono

```bash
node mizumi.js export                                  # wizard
node mizumi.js export <name> <stack>                   # direct
node mizumi.js export <name> <stack> --backend=<name>  # pick the backend
node mizumi.js export <name> <stack> --backend=none    # frontend only
node mizumi.js export <name> <stack> --docker          # add Dockerfile and compose (web stacks only)
node mizumi.js export <name> extension                 # browser extension, see Section 6B
node mizumi.js export <name> terminal                  # build, check and release the CLI/TUI/game in every language it lists (ts, py)
node mizumi.js export <name> flutter --api-url=<url>   # generated Flutter / android / compose-desktop / ios / macos project, frontend only (--api-url is baked in)
node mizumi.js publish                                 # choose an individual export folder to push to GitHub
node mizumi.js publish <path>                          # push projects/<path>, including nested package outputs
```

Exports land in `projects/`.

---

## 7B. Build a package

```bash
node mizumi.js deps install package                  # package build/manifest tools and Python packaging tools when Python is available
node mizumi.js deps uninstall package                # remove the package tools and their isolated PyPI-tools venv
node mizumi.js deps status                           # stack and package-tool status
node mizumi.js deps install nextjs                   # one web stack, only for sdk / types / validators / openapi
node mizumi.js new my-lib --template=package         # starter tatemono
node mizumi.js export my-lib package                 # build, pack and verify every package and registry
node mizumi.js export my-lib package --target=crates # one registry: npm, github, jsr, pypi, crates, go, maven, nuget or packagist
node mizumi.js export my-lib package --id=<package-id> --no-verify
node engine/package/cli.js status                    # which tools are installed
```

The interactive **Install / uninstall deps** menu also offers **Package build tools**. Uninstall removes only
`engine/package/node_modules` and its managed `.venv`; it keeps the package source and lockfile.

Output lands in `projects/package/<tatemono>/<package-id>/<registry>/` (gitignored), with the build output and
`PLUFFY_REPORT.json`. npm and PyPI packages are checked from their built archives; other registries get static manifest
and file-layout checks, plus native-toolchain checks when those tools are installed. A missing toolchain is reported as
UNVERIFIED, not passed. To publish, choose a package output in **Publish to GitHub**, then choose either its GitHub repository
or registry store. Direct store publishes require a final typed confirmation and use your registry's normal credentials;
Pluffy never stores credentials. npm, GitHub Packages, JSR, PyPI, crates.io and NuGet have direct publish commands.
Go modules, Maven Central and Packagist show the repository/tag or account setup steps they require. NuGet publishing
requires `NUGET_API_KEY` in the environment.
For npm, sign in as the publishing account before selecting the store:
`npm login --registry=https://registry.npmjs.org/`. Check the active account with
`npm whoami --registry=https://registry.npmjs.org/`; it must have publish access to the package scope.
You can also run `node mizumi.js export` with no arguments and pick Package for a package tatemono.
See PLUFF_GUIDELINES_v14.md, Part I.

---

## 8. Common errors and fixes

| Message | Fix |
|---|---|
| `Engine not set up yet. Run: node setup.js` | Run `node setup.js`. |
| `Web stack packages not installed` | `node mizumi.js deps install <stack>` |
| `App stack packages not installed` | `node setup.js` |
| `Laravel packages missing (vendor/autoload.php)` | `node mizumi.js deps install laravel` |
| `Cargo was not found` | Install Rust from rustup.rs and reopen your terminal. |
| `firefox.id is not set` or `data_collection_permissions is not set` | Add them under `firefox:` in `@arkzen:ext:project` before publishing to Firefox. |
| `This build talks to a local backend` | Set `api.base_url` in `@arkzen:ext:project`, or export with `--api-url=<public url>`. |
| `Unknown platform` | Use only `web`, `app` or `desktop` in `--only` and `--skip`. |
| `--only=app requested but no app stack is set` | `node mizumi.js app expo` (or react-native, lynx). |
| Expo QR opens but the app cannot reach the backend | Same Wi-Fi for both, allow Node through the firewall, check that the backend is on port 8000. |
| React Native app cannot reach the backend | `adb reverse tcp:8000 tcp:8000` |
| Port already in use | Close the old dev server. Lynx especially breaks if two Rspeedy servers start. |

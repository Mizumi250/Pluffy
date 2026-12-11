# compose-desktop

Pluff stack for desktop apps in Kotlin and Compose Multiplatform (JVM). It shares the emitter with `android` (`engine/shared/arkzen/native-kt/`) and writes a Gradle project to `generated/`.

**Status:** Phase 10 implementation is present. `gradlew compileKotlin` passes in CI (2026-12-11); running the app against a backend is UNVERIFIED (see `Documentation/Frontend-Stack-Contract.md`, section 10.1).

## Use

```bash
node mizumi.js desktop compose-desktop
node start.js --only=desktop
```

This runs the Compose Desktop generator watcher without starting a web stack. The backend service selected in `arkzen.json` also starts, as it does for other platforms. From `engine/frontend/compose-desktop/generated/`, run:

```bash
gradlew.bat run
```

The Gradle wrapper downloads its pinned Gradle distribution on first use and needs a JDK 17+.

The backend address is read from `ARKZEN_BACKEND_URL` at run time (default `http://localhost:8000`). The window comes from `@arkzen:desktop:config`; `@arkzen:desktop:frame:compose` defines `fun frame(window, app)` for menus and shortcuts.

## Export

```bash
node export.js compose-desktop-notes --stack=compose-desktop --api-url=http://localhost:8000
```

This writes `projects/compose-desktop/compose-desktop-notes/`. Export the backend separately.

## Layout

- `arkzen.ts`, `arkzen/sync.ts`: entry point and sync (engine-core plus `native-kt`).
- Fixture: `tatemonos/compose-desktop-notes`.

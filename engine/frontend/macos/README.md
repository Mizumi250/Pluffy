# macos

Pluff stack for macOS apps (Swift and SwiftUI). It reads the `@arkzen:native:*:swift` blocks of every tatemono in `tatemonos/` and writes an XcodeGen project plus SwiftUI sources to `generated/`. It is the `desktop` stack.

**Status:** written in Phase 13. `xcodegen generate`, `xcodebuild` build and test pass in CI (2026-12-11, `macos-latest`); running the app and live backend requests are UNVERIFIED (see `Documentation/Frontend-Stack-Contract.md`, section 10.3).

## Use

```bash
node mizumi.js desktop macos
node setup.js
node mizumi.js start --only=desktop   # runs the generator watcher
```

Needs a Mac with Xcode 15 or newer and XcodeGen (`brew install xcodegen`). On a Mac the watcher runs `xcodegen generate` in `engine/frontend/macos/generated/`; elsewhere it prints a hint. Open the generated `<Module>.xcodeproj` (the module is the PascalCase tatemono name, `macos-notes` gives `MacosNotes`) and run it. The default backend address is `http://localhost:8000`; override it with the `ARKZEN_BACKEND_URL` build setting or scheme environment variable.

## Export

```bash
node export.js macos-notes --stack=macos --api-url=http://192.168.1.20:8000
```

writes `projects/macos/macos-notes/`, a project that builds without Pluffy. Export the backend separately.

## Notes

- `meta:native` uses a `macos:` map (same keys as `ios:`, falls back to `ios:`); the window comes from `desktop:config` and the app is sandboxed with network access.
- One Swift module holds every tatemono. Use `targets: [macos]` in page and layout headers to keep blocks out of the other Swift stack; clashing type names are skipped with a warning.
- No package dependencies (SwiftUI, Foundation, CoreText, XCTest). Minimum macOS 13.
- Limits: no WebSocket, tokens in UserDefaults (not Keychain), own back stack (no iOS swipe-back), uncaught Swift errors do not reach the error screen.

## Layout

- `arkzen.ts`, `arkzen/sync.ts`: entry and sync (engine-core plus `native-swift`).
- `arkzen/core/native-swift/` (synced, gitignored): `swift-emitter.ts`, `swift-stack.ts`, templates. Source: `engine/shared/arkzen/native-swift/`.
- Fixture: `tatemonos/macos-notes`.

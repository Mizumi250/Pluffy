# ios

Pluff stack for iOS apps (Swift and SwiftUI). It reads the `@arkzen:native:*:swift` blocks of every tatemono in `tatemonos/` and writes an XcodeGen project plus SwiftUI sources to `generated/`. It is the `app` stack.

**Status:** written in Phase 13. `xcodegen generate`, `xcodebuild` build and test pass in CI (2026-12-11, `macos-latest`); running the app and live backend requests are UNVERIFIED (see `Documentation/Frontend-Stack-Contract.md`, section 10.3).

## Use

```bash
node mizumi.js app ios
node setup.js
node mizumi.js start --only=app   # runs the generator watcher
```

Needs a Mac with Xcode 15 or newer and XcodeGen (`brew install xcodegen`). On a Mac the watcher runs `xcodegen generate` in `engine/frontend/ios/generated/`; elsewhere it prints a hint. Open the generated `<Module>.xcodeproj` (the module is the PascalCase tatemono name, `ios-notes` gives `IosNotes`) and run it. The default backend address is `http://localhost:8000`; override it with the `ARKZEN_BACKEND_URL` build setting or scheme environment variable.

## Export

```bash
node export.js ios-notes --stack=ios --api-url=http://192.168.1.20:8000
```

writes `projects/ios/ios-notes/`, a project that builds without Pluffy. Export the backend separately.

## Notes

- `meta:native` uses an `ios:` map (bundle id, version, build, icon, orientation, permissions).
- One Swift module holds every tatemono. Use `targets: [ios]` in page and layout headers to keep blocks out of the other Swift stack; clashing type names are skipped with a warning.
- No package dependencies (SwiftUI, Foundation, CoreText, XCTest). Minimum iOS 16.
- Limits: no WebSocket, tokens in UserDefaults (not Keychain), own back stack (no iOS swipe-back), uncaught Swift errors do not reach the error screen.

## Layout

- `arkzen.ts`, `arkzen/sync.ts`: entry and sync (engine-core plus `native-swift`).
- `arkzen/core/native-swift/` (synced, gitignored): `swift-emitter.ts`, `swift-stack.ts`, templates. Source: `engine/shared/arkzen/native-swift/`.
- Fixture: `tatemonos/ios-notes`.

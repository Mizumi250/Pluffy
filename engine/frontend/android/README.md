# android

Pluff stack for native Android apps in Kotlin and Jetpack Compose. It reads the `@arkzen:native:*:kt` blocks of every tatemono in `tatemonos/` and writes a complete Gradle project to `generated/`.

**Status:** Phase 10 implementation is present. `gradlew assembleDebug` passes in CI (2026-12-11); running the app against a backend is UNVERIFIED (see `Documentation/Frontend-Stack-Contract.md`, section 10.1).

## Use

```bash
node mizumi.js app android
node start.js
```

`node start.js` runs the configured services and Android generator watcher; it does not launch Gradle. Open `engine/frontend/android/generated/` in Android Studio, or from that folder run:

```bash
gradlew.bat assembleDebug
```

The Gradle wrapper downloads its pinned Gradle distribution on first use. Building also needs a JDK 17+ and the Android SDK (`ANDROID_HOME`). To install on a connected device or emulator, use `gradlew.bat installDebug`.

The backend address is `arkzenBackendUrl` in `generated/gradle.properties` (default `http://10.0.2.2:8000`, the host machine as seen from the emulator). On a phone, use your computer's LAN address.

## Export

```bash
node export.js android-notes --stack=android --api-url=http://192.168.1.20:8000
```

This writes `projects/android/android-notes/`, a Gradle project intended to build without Pluff. Export the backend separately.

## Layout

- `arkzen.ts`, `arkzen/sync.ts`: entry point and sync (engine-core plus `native-kt`).
- `arkzen/core/native-kt/` (synced, gitignored): emitter, stack runner, templates and Gradle wrapper. Source: `engine/shared/arkzen/native-kt/`.
- Fixture: `tatemonos/android-notes`.

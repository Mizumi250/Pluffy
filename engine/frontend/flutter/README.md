# flutter

Pluff stack for Flutter apps (Dart). It reads the `@arkzen:native:*:dart` blocks of every tatemono in `tatemonos/` and writes a Flutter project to `generated/`. One project runs on Android, iOS, Windows, macOS and Linux, so the stack can be chosen as the `app` stack and as the `desktop` stack.

**Status:** written in Phase 11. `flutter test` and `flutter build apk --debug` pass in CI (2026-12-11); other platform builds and running against a backend are UNVERIFIED (see `Documentation/Frontend-Stack-Contract.md`, section 10.2).

## Use

```bash
node mizumi.js app flutter        # and/or: node mizumi.js desktop flutter
node start.js                     # runs the generator watcher (no Flutter launch)
```

Needs the Flutter SDK (`flutter doctor`). The watcher writes `engine/frontend/flutter/generated/`. The platform folders are created once by a generated script (the watcher runs it when `dart` is on the PATH):

```bash
cd engine/frontend/flutter/generated
dart tool/setup_platforms.dart    # flutter create + network access, label, permissions
flutter pub get
flutter run -d <device> --dart-define=ARKZEN_BACKEND_URL=http://10.0.2.2:8000
```

`10.0.2.2` is the host machine as seen from the Android emulator; the default address is `http://localhost:8000`.

## Export

```bash
node export.js flutter-notes --stack=flutter --api-url=http://192.168.1.20:8000
```

writes `projects/flutter/flutter-notes/`, a Flutter project that builds without Pluffy. Export the backend separately.

## Layout

- `arkzen.ts`, `arkzen/sync.ts`: entry and sync (engine-core plus `native-dart`).
- `arkzen/core/native-dart/` (synced, gitignored): `dart-emitter.ts`, `dart-stack.ts`, templates. Source: `engine/shared/arkzen/native-dart/`.
- Fixture: `tatemonos/flutter-notes`.

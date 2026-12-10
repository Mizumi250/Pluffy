// ============================================================
// ARKZEN ENGINE - FLUTTER ENTRY POINT
// Run: tsx watch arkzen.ts (from engine/frontend/flutter/)
// Watches tatemonos/ and generates, from @arkzen:native:*:dart blocks,
// a Flutter project in generated/ (see arkzen/core/native-dart/dart-emitter.ts):
//   generated/lib/arkzen/     runtime (Api, AuthStore, Nav, router, query and mutation classes, widgets)
//   generated/lib/tat/<n>/    the tatemono's screens, layouts, components and routes.dart
//   generated/tool/setup_platforms.dart   creates and patches the android, ios, linux, macos, windows folders
// Export: tsx arkzen.ts --export <tatemono> --out <dir> [--api-url <url>]
// ============================================================

import { runDartStack } from './arkzen/core/native-dart/dart-stack'

runDartStack('flutter').catch(error => {
  console.error('[Flutter] Fatal error starting engine:', error)
  process.exit(1)
})

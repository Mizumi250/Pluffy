// ============================================================
// ARKZEN ENGINE - MACOS ENTRY POINT
// Run: tsx watch arkzen.ts (from engine/frontend/macos/)
// Watches tatemonos/ and generates, from @arkzen:native:*:swift blocks,
// an Xcode project (XcodeGen spec plus SwiftUI sources) in generated/
// (see arkzen/core/native-swift/swift-emitter.ts):
//   generated/project.yml        the XcodeGen spec ('xcodegen generate' makes the .xcodeproj)
//   generated/Sources/Arkzen/    runtime (Api, AuthStore, Nav, router, query and mutation classes, views)
//   generated/Sources/Tat/<n>/   the tatemono's screens, layouts, components and Routes.swift
// Export: tsx arkzen.ts --export <tatemono> --out <dir> [--api-url <url>]
// ============================================================

import { runSwiftStack } from './arkzen/core/native-swift/swift-stack'

runSwiftStack('macos').catch(error => {
  console.error('[macOS] Fatal error starting engine:', error)
  process.exit(1)
})

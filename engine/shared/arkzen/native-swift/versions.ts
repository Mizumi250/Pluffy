// ============================================================
// ARKZEN NATIVE-SWIFT: PINNED VERSIONS (Phase 13)
//
// One place for every version the generated iOS and macOS projects use.
// The generated projects have no package dependencies: SwiftUI, Foundation
// and XCTest only. What is pinned here is the Swift language mode, the
// deployment targets and the XcodeGen spec version.
//
// UNVERIFIED: no Mac, no Xcode and no Swift toolchain existed in the sandbox
// that wrote this file. SwiftUI APIs that need a newer OS than the
// deployment target are avoided on purpose (defaultSize and
// windowResizability need macOS 13, which is the macOS target).
// ============================================================

export const SWIFT_VERSIONS = {
  /** Language mode. Swift 5 mode keeps the strict concurrency checks of Swift 6 as warnings. */
  swiftLanguage: '5.0',
  iosDeployment: '16.0',
  macosDeployment: '13.0',
  /** XcodeGen spec options this generator uses are available since 2.x. */
  xcodegenMinimum: '2.38.0',
} as const

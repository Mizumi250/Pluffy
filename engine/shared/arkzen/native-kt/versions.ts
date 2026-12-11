// ============================================================
// ARKZEN NATIVE-KT: PINNED VERSIONS (Phase 10)
//
// One place for every version the generated Gradle projects use.
// Looked up on 2026-12-09 (Kotlin 2.4.20, Compose Multiplatform 1.12.2,
// AGP 9.2.0 which needs Gradle 9.4.1 or newer and JDK 17, kotlinx
// libraries and activity-compose at their latest stable release).
//
// UNVERIFIED: no Gradle build could be run in the sandbox that wrote
// this file (the Maven and Gradle hosts were blocked). If a version does
// not resolve on your machine, change it here, run `npm run sync:shared`
// in engine/frontend/android and engine/frontend/compose-desktop, and
// regenerate.
//
// CI run 2026-12-11: compose-desktop compileKotlin passed. The android
// build failed in checkDebugAarMetadata because Compose 1.12.x needs
// compileSdk 37; compileSdk is now 37 and targetSdk stays 36.
// ============================================================

export const KT_VERSIONS = {
  kotlin: '2.4.20',
  compose: '1.12.2',
  agp: '9.2.0',
  gradle: '9.4.1',
  coroutines: '1.11.0',
  serialization: '1.12.0',
  activityCompose: '1.13.0',
  compileSdk: 37,
  targetSdk: 36,
  minSdkDefault: 26,
} as const

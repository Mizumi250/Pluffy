// ============================================================
// ARKZEN ENGINE — TYPE DEFINITIONS v10.4 (React vite)
// v10.4: Stack-split animation and script fields.
//        nativeAnimationExpo added (was previously merged into :rn).
//        nativeScript / nativeScripts replaced by per-stack variants.
//        nativeLynx* fields added (parser produces them; Expo builder ignores them).
// v10.3: Lynx block fields added to ParsedTatemono.
//        nativeErrorHandlers added.
// v7.0:  Native platform fields added to ParsedTatemono.
//        - ArkzenNativeMeta: expo app config (bundle_id, icon, splash, etc.)
//        - ArkzenNativeConfig: NativeWind / theme / font config
//        - ParsedTatemono: added nativeMeta, nativeConfig, nativeComponents,
//          nativeLayouts, nativeStyles, nativeAnimationRN, nativeAnimationLynx,
//          nativeScript, nativeScripts, nativePages, nativeErrorHandlers, script, scripts.
// v6.0 (kept): @arkzen:meta:web separation.
//       - ArkzenWebMeta: new interface for web-only meta (favicon, title,
//         label, og, pwa). Replaces favicon + pwa in ArkzenMeta.
//       - ArkzenMeta: removed favicon, pwa. Kept: name, version,
//         description, auth, dependencies, authSeed.
//       - ParsedTatemono: added webMeta?: ArkzenWebMeta
// v5.3 (kept): Body injection for endpoints, routes, middleware.
// v5.2 (kept): authSeed in ArkzenMeta.
// v5.1 (kept): ArkzenCustomRoute + customRoutes.
// ============================================================

export interface ArkzenAuthSeedUser {
  name: string
  email: string
  password: string
  role: string
}

export interface ArkzenPWAMeta {
  name: string
  short_name: string
  description: string
  theme_color: string
  background_color: string
  display: 'standalone' | 'fullscreen' | 'minimal-ui' | 'browser'
  orientation?: 'portrait' | 'landscape' | 'any'
  start_url: string
  offline: boolean
  icons?: { src: string; sizes: string; type: string; purpose?: string }[]
}

// v6.0: Web-only meta — declared via @arkzen:meta:web block
// Covers everything the browser/SEO layer needs that has no meaning on native/desktop.
export interface ArkzenWebMeta {
  title?:       string                    // <title> tag — defaults to label ?? name
  label?:       string                    // Human-readable app name (used in nav, PWA name fallback)
  description?: string                    // <meta name="description"> — overrides meta.description for web
  favicon?:     string                    // <link rel="icon"> — emoji, URL, or path
  og?: {
    title?:       string
    description?: string
    image?:       string
    url?:         string
    type?:        string                  // defaults to 'website'
  }
  twitter?: {
    card?:        string                  // 'summary' | 'summary_large_image'
    title?:       string
    description?: string
    image?:       string
  }
  pwa?:         ArkzenPWAMeta
}

// v7.0: Native-only meta — declared via @arkzen:meta:native block
// Covers Expo app.json / app.config.js values that only make sense on native.
export interface ArkzenNativeMeta {
  label?:       string                    // Human-readable app name
  description?: string                    // App store description
  expo?: {
    bundle_id?:       string              // iOS bundle ID / Android app ID
    icon?:            string              // Path to app icon
    scheme?:          string              // Deep link scheme
    version?:         string              // App version string
    orientation?:     'portrait' | 'landscape' | 'default'
    status_bar_style?: 'default' | 'light-content' | 'dark-content'
    permissions?:     string[]
    splash?: {
      image?:            string
      background_color?: string
      resize_mode?:      string
    }
  }
}

// v7.0: Native config — declared via @arkzen:native:config block
// NativeWind theme, custom fonts, gesture handler settings, etc.
export interface ArkzenNativeConfig {
  theme?: Record<string, unknown>
  fonts?: Record<string, string>
  [key: string]: unknown
}

export interface ArkzenDesktopConfig {
  window?: {
    width?: number
    height?: number
    min_width?: number
    min_height?: number
    resizable?: boolean
    fullscreenable?: boolean
    title?: string
  }
}

// v15.0 — frame blocks: per-target parent chrome (see parser parseFrames)
export type ArkzenFrameTarget =
  | 'expo' | 'rn' | 'lynx' | 'electron' | 'tauri'
  // v21.0: Flutter (native:frame:flutter), Compose (native:frame:android), SwiftUI (native:frame:ios),
  // and the desktop hosts desktop:frame:flutter|compose|macos
  | 'flutter' | 'android' | 'ios' | 'flutter-desktop' | 'compose' | 'macos'

export interface ArkzenFrame {
  target: ArkzenFrameTarget
  raw:    string   // the code body, verbatim
  start:  number
  end:    number
}

export type ArkzenFrames = Partial<Record<ArkzenFrameTarget, ArkzenFrame>>

// v21.0 - UI in more web frameworks and native toolkits (see parser scanFrameworkBlocks).
// The token is the syntax a stack reads: vue (vue, nuxt, vue-inertia), svelte (svelte, sveltekit),
// angular (angular), dart (flutter), kt (android, compose-desktop), swift (ios, macos).
export type ArkzenWebFramework   = 'vue' | 'svelte' | 'angular'
export type ArkzenNativeToolkit  = 'dart' | 'kt' | 'swift'

// One file of a components block that was split by an `@@file <FileName>` line
export interface ArkzenFileBody {
  name: string
  raw:  string
}

// A section of the new families. A components block split by @@file also has `preamble` and `files`.
export interface ArkzenFrameworkSection {
  name?:     string
  raw:       string
  start:     number
  end:       number
  preamble?: string
  files?:    ArkzenFileBody[]
}

// A page of the new families. `targets` (native only) lists the stack ids the page feeds.
export interface ArkzenFrameworkPage {
  name:     string
  layout:   string
  raw:      string
  start:    number
  end:      number
  targets?: string[]
}

export interface ArkzenFrameworkBlocks {
  pages:         ArkzenFrameworkPage[]
  layouts:       Array<{ name: string; raw: string; parent?: string; targets?: string[]; start: number; end: number }>
  components:    ArkzenFrameworkSection[]
  styleGlobal?:  ArkzenFrameworkSection
  styles:        ArkzenFrameworkSection[]
  animation?:    ArkzenFrameworkSection
  script?:       ArkzenFrameworkSection
  scripts:       ArkzenFrameworkSection[]
  errorHandlers: Array<{ type: '404' | '500'; raw: string }>
}

// v17.0 - browser extension blocks (@arkzen:ext:*). See parser parseExt.
// A code block keeps its YAML header and its body apart. A YAML block keeps the
// parsed value: a mapping for project, rules, locale and export, a list for
// commands and menus (the validator checks the shape).
export interface ArkzenExtCodeBlock {
  header: Record<string, unknown>   // YAML in the opening comment ({} when the opener closes with */ on the same line)
  raw:    string                    // the code body, verbatim and trimmed
  start:  number
  end:    number
}

export interface ArkzenExtNamedCodeBlock extends ArkzenExtCodeBlock {
  name: string
}

export interface ArkzenExtYamlBlock {
  data:  unknown
  start: number
  end:   number
}

export interface ArkzenExtNamedYamlBlock extends ArkzenExtYamlBlock {
  name: string
}

export interface ArkzenExt {
  project?:    ArkzenExtYamlBlock         // @arkzen:ext:project
  popup?:      ArkzenExtCodeBlock         // @arkzen:ext:popup
  sidepanel?:  ArkzenExtCodeBlock         // @arkzen:ext:sidepanel
  background?: ArkzenExtCodeBlock         // @arkzen:ext:background
  pages:       ArkzenExtNamedCodeBlock[]  // @arkzen:ext:page:<name>
  contents:    ArkzenExtNamedCodeBlock[]  // @arkzen:ext:content:<name>
  scripts:     ArkzenExtNamedCodeBlock[]  // @arkzen:ext:script:<name>
  commands?:   ArkzenExtYamlBlock         // @arkzen:ext:commands
  menus?:      ArkzenExtYamlBlock         // @arkzen:ext:menus
  rules?:      ArkzenExtYamlBlock         // @arkzen:ext:rules
  locales:     ArkzenExtNamedYamlBlock[]  // @arkzen:ext:locale:<code>
  export?:     ArkzenExtYamlBlock         // @arkzen:ext:export
}

// v19.0 - terminal (CLI and TUI) blocks (@arkzen:term:*). See parser parseTerm.
// YAML blocks keep the parsed value (a mapping for most blocks; the validator checks the
// shape). Code blocks keep their YAML header and body apart, like the ext blocks.
export interface ArkzenTermYamlBlock {
  data:  unknown
  start: number
  end:   number
}

export interface ArkzenTermNamedYamlBlock extends ArkzenTermYamlBlock {
  name: string
}

// @arkzen:term:keymap[:name]: the name is optional (an unnamed keymap is the global one)
export interface ArkzenTermKeymapBlock extends ArkzenTermYamlBlock {
  name?: string
}

// @arkzen:term:runtime:<lang>
export interface ArkzenTermRuntimeBlock extends ArkzenTermYamlBlock {
  lang: string
}

export interface ArkzenTermCodeBlock {
  header: Record<string, unknown>   // YAML in the opening comment ({} when the opener closes with */ on the same line)
  raw:    string                    // the code body, verbatim and trimmed
  start:  number
  end:    number
}

// @arkzen:term:handler|view|script|test:<lang>:<name>
export interface ArkzenTermLangCodeBlock extends ArkzenTermCodeBlock {
  lang: string
  name: string
}

export interface ArkzenTerm {
  project?:  ArkzenTermYamlBlock          // @arkzen:term:project
  config?:   ArkzenTermYamlBlock          // @arkzen:term:config
  theme?:    ArkzenTermYamlBlock          // @arkzen:term:theme
  assets?:   ArkzenTermYamlBlock          // @arkzen:term:assets
  export?:   ArkzenTermYamlBlock          // @arkzen:term:export
  runtimes:  ArkzenTermRuntimeBlock[]     // @arkzen:term:runtime:<lang>
  keymaps:   ArkzenTermKeymapBlock[]      // @arkzen:term:keymap[:name]
  commands:  ArkzenTermNamedYamlBlock[]   // @arkzen:term:command:<name> (dotted for subcommands)
  prompts:   ArkzenTermNamedYamlBlock[]   // @arkzen:term:prompt:<name>
  screens:   ArkzenTermNamedYamlBlock[]   // @arkzen:term:screen:<name>
  data:      ArkzenTermNamedYamlBlock[]   // @arkzen:term:data:<name>
  loops:     ArkzenTermNamedYamlBlock[]   // @arkzen:term:loop:<name>
  handlers:  ArkzenTermLangCodeBlock[]    // @arkzen:term:handler:<lang>:<name>
  views:     ArkzenTermLangCodeBlock[]    // @arkzen:term:view:<lang>:<name>
  scripts:   ArkzenTermLangCodeBlock[]    // @arkzen:term:script:<lang>:<name>
  tests:     ArkzenTermLangCodeBlock[]    // @arkzen:term:test:<lang>:<name>
  readme?:   ArkzenTermCodeBlock          // @arkzen:term:readme
}

// v20.0 - operating system blocks (@arkzen:os:*). See parser parseOs.
// YAML blocks keep the parsed value (a mapping for most blocks; the validator checks the
// shape). Code blocks keep their YAML header and body apart, like the ext and term blocks.
export interface ArkzenOsYamlBlock {
  data:  unknown
  start: number
  end:   number
}

export interface ArkzenOsNamedYamlBlock extends ArkzenOsYamlBlock {
  name: string
}

// @arkzen:os:project[:id]: the id is optional (an unnamed project is the default one)
export interface ArkzenOsProjectBlock extends ArkzenOsYamlBlock {
  name?: string
}

export interface ArkzenOsCodeBlock {
  header: Record<string, unknown>   // YAML in the opening comment ({} when the opener closes with */ on the same line)
  raw:    string                    // the code body, verbatim and trimmed
  start:  number
  end:    number
}

// @arkzen:os:source:<lang>:<name>
export interface ArkzenOsSourceBlock extends ArkzenOsCodeBlock {
  lang: string
  name: string
}

export interface ArkzenOs {
  projects:   ArkzenOsProjectBlock[]      // @arkzen:os:project[:id]
  targets:    ArkzenOsNamedYamlBlock[]    // @arkzen:os:target:<arch>
  config?:     ArkzenOsYamlBlock          // @arkzen:os:config
  boot?:       ArkzenOsYamlBlock          // @arkzen:os:boot
  memory?:     ArkzenOsYamlBlock          // @arkzen:os:memory
  interrupts?: ArkzenOsYamlBlock          // @arkzen:os:interrupts
  scheduler?:  ArkzenOsYamlBlock          // @arkzen:os:scheduler
  syscalls:   ArkzenOsNamedYamlBlock[]    // @arkzen:os:syscall:<name>
  drivers:    ArkzenOsNamedYamlBlock[]    // @arkzen:os:driver:<name>
  fs?:         ArkzenOsYamlBlock          // @arkzen:os:fs
  userland:   ArkzenOsNamedYamlBlock[]    // @arkzen:os:userland:<name>
  shell?:      ArkzenOsYamlBlock          // @arkzen:os:shell
  image?:      ArkzenOsYamlBlock          // @arkzen:os:image
  run?:        ArkzenOsYamlBlock          // @arkzen:os:run
  tests:      ArkzenOsNamedYamlBlock[]    // @arkzen:os:test:<name>
  assets?:     ArkzenOsYamlBlock          // @arkzen:os:assets
  distro?:     ArkzenOsYamlBlock          // @arkzen:os:distro
  board?:      ArkzenOsYamlBlock          // @arkzen:os:board
  sources:    ArkzenOsSourceBlock[]       // @arkzen:os:source:<lang>:<name>
  readme?:     ArkzenOsCodeBlock          // @arkzen:os:readme
}

// ─────────────────────────────────────────────
// PACKAGE BLOCKS - v18.0
// @arkzen:pkg:* blocks describe a reusable package (npm, PyPI, crates.io, ...).
// The parser records structure only; validator.ts checks the contracts.
// ─────────────────────────────────────────────
export interface ArkzenPkgBlock {
  kind:      string                       // project | target | exports | build | verify | sdk | types | validators | openapi | backend | assets | template | plugin | readme | source | test
  marker:    string                       // the marker without "@arkzen:", e.g. "pkg:source:ts:index"
  id?:       string                       // package id for the [:id] blocks
  registry?: string                       // pkg:target:<registry>
  lang?:     string                       // pkg:source|test:<lang>:<name>
  name?:     string                       // pkg:source|test:<lang>:<name>
  data?:     unknown                      // YAML blocks: the parsed value
  header?:   Record<string, unknown>      // code blocks: YAML in the opening comment ({} when none)
  raw?:      string                       // code blocks: the body, verbatim and trimmed
  start:     number
  end:       number
}

export interface ArkzenPkg {
  blocks: ArkzenPkgBlock[]
}

export interface ArkzenMeta {
  name:         string
  version:      string
  description:  string                    // general description — shared across platforms
  auth:         boolean
  dependencies: string[]
  authSeed?: {
    users: ArkzenAuthSeedUser[]
  }
  // v6.0: favicon + pwa moved to ArkzenWebMeta. Kept here as deprecated
  // optional fields so old tatemonos don't hard-crash before migration.
  /** @deprecated — move to @arkzen:meta:web */
  favicon?:     string
  /** @deprecated — move to @arkzen:meta:web */
  pwa?:         ArkzenPWAMeta
}

export interface ArkzenConfigOverride {
  modal?: {
    borderRadius?: string
    backdrop?: string
    animation?: string
  }
  toast?: {
    position?: string
    duration?: number
    style?: string
  }
  table?: {
    striped?: boolean
    hoverable?: boolean
    border?: string
  }
  breadcrumb?: {
    separator?: string
    style?: string
  }
  dialog?: {
    size?: string
    animation?: string
  }
  layout?: {
    guest?: {
      className?: string
      container?: string
    }
    auth?: {
      className?: string
      container?: string
    }
    [customLayout: string]: {
      className?: string
      container?: string
    } | undefined
  }
}

export interface ArkzenColumn {
  type: string
  length?: number
  nullable?: boolean
  default?: string | number | boolean
  unique?: boolean
  primary?: boolean
  autoIncrement?: boolean
  foreign?: string
  onDelete?: string
  precision?: number
  scale?: number
  unsigned?: boolean
}

export interface ArkzenIndex {
  columns: string[]
  unique: boolean
}

export interface ArkzenSeederItem {
  [key: string]: string | number | boolean | null
}

export interface ArkzenDatabase {
  table: string
  timestamps: boolean
  softDeletes: boolean
  columns: Record<string, ArkzenColumn>
  indexes?: ArkzenIndex[]
  seeder?: {
    count: number
    data?: ArkzenSeederItem[]
  }
}

export interface ArkzenEndpointValidation {
  [field: string]: string
}

export interface ArkzenEndpointQuery {
  [param: string]: string
}

export interface ArkzenEndpointResponse {
  type: 'paginated' | 'single' | 'collection' | 'message'
  resource?: string
  value?: string
}

export interface ArkzenEndpoint {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  route: string
  description: string
  validation?: ArkzenEndpointValidation
  query?: ArkzenEndpointQuery
  response: ArkzenEndpointResponse
  // v5.3: optional PHP body for custom endpoints.
  // Populated by @arkzen:endpoint:name ... :end blocks in the tatemono.
  // Base64-encoded by parser.ts, decoded by ControllerBuilder.
  body?: string
}

export interface ArkzenApi {
  model: string
  controller: string
  prefix: string
  middleware: string[]
  endpoints: Record<string, ArkzenEndpoint>
  resource?: boolean
  policy?: boolean
  factory?: boolean
}

// ─────────────────────────────────────────────
// CUSTOM ROUTES — v5.1 / v5.3
// v5.3: handler bodies declared via @arkzen:handler:name ... :end blocks.
// Base64-encoded PHP injected into the handler method by CustomRouteBuilder.
//
// Example DSL:
//   /* @arkzen:routes
//   controller: MyController
//   middleware: []
//   routes:
//     - method: GET
//       route: /api/my-module/do-thing
//       handler: doThing
//   */
//
//   /* @arkzen:handler:doThing
//   */
//   $result = MyModel::where('active', true)->count();
//   return response()->json(['count' => $result]);
//   /* @arkzen:handler:doThing:end */
// ─────────────────────────────────────────────

export interface ArkzenCustomRouteEntry {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  route: string
  handler: string
  body?: string  // v5.3: base64-encoded PHP body for this handler
}

export interface ArkzenCustomRoute {
  controller: string
  middleware: string[]
  routes: ArkzenCustomRouteEntry[]
}

// ─────────────────────────────────────────────
// MIDDLEWARE SNIPPETS — v5.3
// Map of middleware name → base64-encoded PHP handle() body.
// Declared via @arkzen:middleware:name ... :end blocks.
// MiddlewareBuilder injects the body instead of // TODO stub.
//
// Example DSL:
//   /* @arkzen:middleware:requireJson
//   */
//   if (!$request->isJson()) {
//       return response()->json(['message' => 'Content-Type: application/json required'], 415);
//   }
//   return $next($request);
//   /* @arkzen:middleware:requireJson:end */
// ─────────────────────────────────────────────

export interface ArkzenMiddlewareSnippets {
  [middlewareName: string]: string  // base64-encoded PHP body
}

// Interfaces for parsed named sections
export interface ArkzenRealtime {
  [key: string]: unknown
}

export interface ArkzenEvent {
  [key: string]: unknown
}

export interface ArkzenJob {
  [key: string]: unknown
}

export interface ArkzenNotification {
  [key: string]: unknown
}

export interface ArkzenMail {
  [key: string]: unknown
}

export interface ArkzenConsole {
  signature?: string
  description?: string
  schedule?: string
  [key: string]: unknown
}

export interface ArkzenSection {
  name?: string
  raw: string
  start: number
  end: number
  [key: string]: unknown
}

export type ArkzenPageLayout = 'guest' | 'auth' | string

export interface ArkzenPage {
  name: string
  layout: ArkzenPageLayout
  raw: string
  start: number
  end: number
}

export type ArkzenErrorHandlerType = '404' | '500'

export interface ArkzenErrorHandler {
  type: ArkzenErrorHandlerType
  raw: string
}

export interface ArkzenLayout {
  name: string
  raw: string
  parent?: string  // v11.0: optional parent layout name for chain resolution
  start: number
  end: number
}

export interface ArkzenStyle {
  name?: string  // undefined for global @arkzen:style, defined for @arkzen:style:name
  raw: string
  start: number
  end: number
}

export interface ParsedTatemono {
  filePath: string
  fileName: string
  meta:     ArkzenMeta
  webMeta?:      ArkzenWebMeta       // v6.0: from @arkzen:meta:web block
  nativeMeta?:   ArkzenNativeMeta    // v7.0: from @arkzen:meta:native block
  config?:       ArkzenConfigOverride
  nativeConfig?: ArkzenNativeConfig  // v7.0: from @arkzen:native:config block
  desktopConfig?: ArkzenDesktopConfig
  frames?:        ArkzenFrames        // v15.0: @arkzen:native:frame:* / @arkzen:desktop:frame:*
  ext?:           ArkzenExt           // v17.0: @arkzen:ext:* browser extension blocks
  term?:          ArkzenTerm          // v19.0: @arkzen:term:* terminal (CLI/TUI) blocks
  os?:            ArkzenOs            // v20.0: @arkzen:os:* operating system blocks
  webFrameworks?:  Partial<Record<ArkzenWebFramework, ArkzenFrameworkBlocks>>   // v21.0: @arkzen:web:<kind>:<vue|svelte|angular>:*
  nativeToolkits?: Partial<Record<ArkzenNativeToolkit, ArkzenFrameworkBlocks>>   // v21.0: @arkzen:native:<kind>:<dart|kt|swift>:*
  pkg?:           ArkzenPkg           // v18.0: @arkzen:pkg:* package blocks

  databases:          ArkzenDatabase[]
  apis:               ArkzenApi[]
  customRoutes:       ArkzenCustomRoute[]
  pages:              ArkzenPage[]
  layouts:            ArkzenLayout[]

  errorHandlers:       ArkzenErrorHandler[]  // web: @arkzen:web:error:404/500
  nativeErrorHandlers: ArkzenErrorHandler[]  // @arkzen:native:error:404/500 (Expo + Bare RN)

  realtimes:          ArkzenRealtime[]
  events:             ArkzenEvent[]
  jobs:               ArkzenJob[]
  notifications:      ArkzenNotification[]
  mails:              ArkzenMail[]
  consoles:           ArkzenConsole[]
  components:         ArkzenSection[]
  styles:             ArkzenStyle[]           // web: @arkzen:web:style
  middlewareSnippets: ArkzenMiddlewareSnippets
  policySnippets:     Record<string, string>  // base64-encoded PHP policy bodies

  animation?: ArkzenSection  // web: @arkzen:web:animation — GSAP + framer pageVariants
  script?:    ArkzenSection  // web: global @arkzen:web:script block
  scripts:    ArkzenSection[] // web: named @arkzen:web:script:name blocks

  // ── Expo + Bare RN shared blocks ──────────────────────────────
  // @arkzen:native:page:name, layout, components carry an embedded
  // /* @arkzen:import:expo */ line re-emitted by the parser as
  // /* @arkzen:resolved:import expo */ at the top of raw.
  nativePages:      ArkzenPage[]     // @arkzen:native:page:name
  nativeComponents:   ArkzenSection[]  // @arkzen:native:components:name
  nativeLayouts:      ArkzenSection[]  // @arkzen:native:layout:name
  nativeStyleGlobal?: ArkzenSection    // @arkzen:native:style (global, unnamed) — v10.6
  nativeStyles:       ArkzenSection[]  // @arkzen:native:style:name

  // ── Expo-specific blocks ───────────────────────────────────────
  nativeAnimationExpo?:  ArkzenSection   // @arkzen:native:animation:expo
  nativeScriptExpo?:     ArkzenSection   // @arkzen:native:script:expo (global)
  nativeScriptsExpo:     ArkzenSection[] // @arkzen:native:script:expo:name (named)

  // ── Bare RN-specific blocks (present in parsed output; Expo builder ignores) ──
  nativeAnimationRN?:  ArkzenSection   // @arkzen:native:animation:rn
  nativeScriptRN?:     ArkzenSection   // @arkzen:native:script:rn (global)
  nativeScriptsRN:     ArkzenSection[] // @arkzen:native:script:rn:name (named)

  // ── Lynx blocks (present in parsed output; Expo builder ignores) ──────────
  nativeLynxPages:         ArkzenPage[]    // @arkzen:native:page:lynx:name
  nativeLynxLayouts:       ArkzenSection[] // @arkzen:native:layout:lynx:name
  nativeLynxComponents:    ArkzenSection[] // @arkzen:native:components:lynx:name
  nativeLynxStyleGlobal?:  ArkzenSection   // @arkzen:native:style:lynx (global)
  nativeLynxStyles:        ArkzenSection[] // @arkzen:native:style:lynx:name
  nativeLynxErrorHandlers: ArkzenErrorHandler[] // @arkzen:native:error:404:lynx / :500:lynx
  nativeAnimationLynx?:    ArkzenSection   // @arkzen:native:animation:lynx
  nativeScriptLynx?:       ArkzenSection   // @arkzen:native:script:lynx (global)
  nativeScriptsLynx:       ArkzenSection[] // @arkzen:native:script:lynx:name (named)
}

export interface ArkzenRegistry {
  engine: string
  project: string
  modules: ArkzenRegistryEntry[]
}

export interface ArkzenRegistryEntry {
  name: string
  version: string
  status: 'active' | 'inactive' | 'error'
  filePath: string
  pages: string[]
  registered: string
  lastUpdated: string
  auth?: boolean
  desktopConfig?: ArkzenDesktopConfig
}

export interface BuildResult {
  success: boolean
  tatemono: string
  steps: BuildStep[]
  errors: string[]
}

export interface BuildStep {
  name: string
  status: 'success' | 'failed' | 'skipped'
  message: string
}

export interface ValidationResult {
  valid: boolean
  errors: string[]
  warnings: string[]
  summary?: {
    tables: string[]
    pages: string[]
    resources: string[]
  }
}

export interface ViteBuildResult {
  success: boolean
  tatemono: string
  errors: string[]
  steps: { name: string; status: 'success' | 'failed'; message?: string }[]
}

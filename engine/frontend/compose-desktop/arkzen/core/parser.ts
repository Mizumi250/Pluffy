// ============================================================
// ARKZEN ENGINE — PARSER v10.6
//
// v13.0: Backend DSL variants. Code blocks (endpoint, handler, policy, middleware,
//        listener, jobs, console, notifications/mail with a body) accept a variant
//        suffix between marker and name (:php :ts :py :java :cs). The active backend
//        (arkzen.json activeBackend, see backends.ts) decides which variant is read.
//        Unsuffixed code = :php. Unsuffixed YAML-only block = shared.
// v15.0: Frame blocks — per-target parent chrome (navigator/header/status bar,
//        desktop window host). @arkzen:native:frame:expo|rn|lynx and
//        @arkzen:desktop:frame:electron|tauri. New parser: parseFrames().
//        Opt-in: Tatemonos without a frame block parse exactly as before.
// v20.0: Operating system blocks. The `os` family (@arkzen:os:project[:id], target:<arch>,
//        config, boot, memory, interrupts, scheduler, syscall:<n>, driver:<n>, fs, userland:<n>,
//        shell, image, run, test:<n>, assets, distro, board, source:<lang>:<n>, readme).
//        New parser: parseOs(). ParsedTatemono.os is set only when the file has at least one
//        os block. A Tatemono with os blocks needs no web, native or Lynx page.
//        Opt-in: Tatemonos without an os block parse exactly as before.
// v19.0: Terminal blocks. The `term` family (@arkzen:term:project, runtime:<lang>, config,
//        theme, keymap, command:<n>, prompt:<n>, screen:<n>, data:<n>, loop:<n>, assets,
//        export, handler:<lang>:<n>, view:<lang>:<n>, script:<lang>:<n>, test:<lang>:<n>,
//        readme). New parser: parseTerm(). ParsedTatemono.term is set only when the file has
//        at least one term block. A Tatemono with term blocks needs no web, native or Lynx
//        page. Opt-in: Tatemonos without a term block parse exactly as before.
// v18.0: Package blocks. The `pkg` family (@arkzen:pkg:project, target, exports, build, verify,
//        sdk, types, validators, openapi, backend, assets, template, plugin, source, test, readme).
//        New parser: parsePkg(). ParsedTatemono.pkg is set only when the file has at least one
//        pkg block. A Tatemono with pkg blocks needs no web, native or Lynx page.
//        Opt-in: Tatemonos without a pkg block parse exactly as before.
// v17.0: Browser extension blocks. The `ext` family (@arkzen:ext:project, popup,
//        sidepanel, page:<name>, content:<name>, background, script:<name>,
//        commands, menus, rules, locale:<code>, export). New parser: parseExt().
//        ParsedTatemono.ext is set only when the file has at least one ext block.
//        A Tatemono with ext blocks needs no web, native or Lynx page.
//        Opt-in: Tatemonos without an ext block parse exactly as before.
// v12.0: Shared desktop window config from @arkzen:desktop:config.
// v10.6: Global (unnamed) native style block for Expo + Bare RN.
//        New parser: parseGlobalNativeStyle() — @arkzen:native:style
//        ParsedTatemono: nativeStyleGlobal? added (ArkzenSection | undefined).
//        emitNativeStyles() in expo-router now merges nativeStyleGlobal into
//        the generated .native-styles.ts file alongside named blocks.
//        featureMap: nativeStyleGlobal key added.
//        Mirrors the existing nativeLynxStyleGlobal pattern introduced in v10.3.
//
// v10.4: Stack-split animation and script parsers.
//        animation was previously split as :rn / :lynx only — Expo lacked its own tag.
//        scripts had no stack split at all (single generic native:script).
//        Both are now fully split across all three stacks.
//        New parsers:
//          parseNativeAnimationExpo()          — @arkzen:native:animation:expo
//          parseGlobalNativeScriptExpo/RN/Lynx() — @arkzen:native:script:expo/rn/lynx
//          parseAllNamedNativeScriptsExpo/RN/Lynx() — @arkzen:native:script:expo/rn/lynx:name
//        Removed: parseGlobalNativeScript(), parseAllNamedNativeScripts()
//          (old generic native:script — replaced by stack-specific parsers above)
//        ParsedTatemono: nativeAnimationExpo, nativeScriptExpo, nativeScriptRN,
//          nativeScriptLynx, nativeScriptsExpo, nativeScriptsRN, nativeScriptsLynx added.
//          nativeAnimationRN kept (now strictly Bare RN, not shared with Expo).
//        CODE_BLOCK_TAGS: native:animation:expo, native:script:expo,
//          native:script:rn, native:script:lynx added. Old native:script removed.
//        hasSections() updated: nativeAnimationExpo, nativeScriptExpo, nativeScriptRN,
//          nativeScriptLynx, nativeAnimationLynx added. Old nativeScript removed.
//
// v21.0: UI in more web frameworks (vue, svelte, angular) and native toolkits (dart, kt, swift).
//        scanFrameworkBlocks() / groupFrameworkBlocks() read @arkzen:web|native:<kind>:<token>:...
//        into webFrameworks / nativeToolkits on ParsedTatemono. Those blocks are blanked out of
//        the content the React parsers read, so existing Tatemonos parse exactly as before.
//        Six new frame blocks: native:frame:flutter|android|ios, desktop:frame:flutter|compose|macos.
//        validatePages() counts a framework page as valid. hasSections() gains two keys.
//
// v10.3: Full Lynx parser support — all Lynx-specific DSL blocks.
//        Lynx is a separate renderer (not React Native). Its blocks live under
//        the :lynx: namespace and are self-contained (no embedded import line).
//        New parsers:
//          parseAllNativeLynxPages()         — @arkzen:native:page:lynx:name
//          parseAllNativeLynxLayouts()       — @arkzen:native:layout:lynx:name
//          parseAllNativeLynxComponents()    — @arkzen:native:components:lynx:name
//          parseGlobalNativeLynxStyle()      — @arkzen:native:style:lynx (global)
//          parseAllNativeLynxStyles()        — @arkzen:native:style:lynx:name
//          parseAllNativeLynxErrorHandlers() — @arkzen:native:error:404:lynx / :500:lynx
//        Import line extraction (extractNativeImportLine) added for Expo/Bare RN blocks:
//          @arkzen:native:page:name, @arkzen:native:layout:name,
//          @arkzen:native:components:name, @arkzen:native:error:404, @arkzen:native:error:500
//        Expo/Bare RN import line re-embedded as /* @arkzen:resolved:import expo|rn */
//        so builders can detect stack without new type fields.
//        CODE_BLOCK_TAGS: native:page:lynx, native:layout:lynx, native:components:lynx,
//          native:style:lynx, native:error:lynx added.
//        ParsedTatemono: nativeLynxPages, nativeLynxLayouts, nativeLynxComponents,
//          nativeLynxStyleGlobal, nativeLynxStyles, nativeLynxErrorHandlers added.
//        validatePages() updated: nativeLynxPages counts as valid, duplicate check added.
//        hasSections() updated: all Lynx keys added.
//        Log block split: ── Native (Expo / Bare RN) ── and ── Native (Lynx) ──
//
// v6.3: Body injection support for middleware, custom route handlers,
//       and custom controller endpoints.
//       - parseAllMiddlewareSnippets(): @arkzen:middleware:name ... :end
//         Extracts PHP body per middleware name, base64-encoded.
//         MiddlewareBuilder injects into handle() instead of // TODO stub.
//       - parseAllHandlerSnippets(): @arkzen:handler:name ... :end
//         Extracts PHP body per handler name, base64-encoded.
//         CustomRouteBuilder injects into handler method.
//       - parseAllEndpointBodies(): @arkzen:endpoint:name ... :end
//         Extracts PHP body per endpoint name, base64-encoded.
//         ControllerBuilder injects into generateCustomMethod().
//       - parseAllCustomRoutes() updated to attach handler body from
//         handler snippets map into each ArkzenCustomRouteEntry.
//       - parseTatemono() wires all three + passes middlewareSnippets.
//
// v7.0: Multi-platform DSL prefix support.
//       All web-frontend blocks now use @arkzen:web: prefix.
//
// v9.0: @arkzen:meta:web separation. parseWebMeta() added.
//       pwa moved to @arkzen:meta:web. favicon + pwa deprecated in meta.
//       YAML_ONLY_TAGS: added 'meta:web'.
//       script blocks moved to web: prefix.
//
// v10.0: Native DSL support — @arkzen:native:* blocks.
//        New block: @arkzen:meta:native (YAML_ONLY, Type A).
//        parseNativeMeta() added — reads expo config, bundle_id, etc.
//        New parsers (all mirror web equivalents):
//          parseNativeConfig()           — @arkzen:native:config
//          parseAllNativeComponents()    — @arkzen:native:components:name
//          parseAllNativeLayouts()       — @arkzen:native:layout:name
//          parseAllNativeStyles()        — @arkzen:native:style:name
//          parseAllNativePages()         — @arkzen:native:page:name
//          parseNativeAnimationRN()      — @arkzen:native:animation:rn   (Expo + bare RN)
//          parseNativeAnimationLynx()    — @arkzen:native:animation:lynx (Lynx)
//          parseGlobalNativeScript()     — @arkzen:native:script
//          parseAllNamedNativeScripts()  — @arkzen:native:script:name
//        CODE_BLOCK_TAGS updated: native equivalents added.
//        YAML_ONLY_TAGS updated: 'meta:native', 'native:config' added.
//        ParsedTatemono: nativeMeta, nativeConfig, nativePages,
//          nativeLayouts, nativeComponents, nativeStyles,
//          nativeAnimationRN, nativeAnimationLynx, nativeScript, nativeScripts.
//        validatePages() updated: native-only tatemonos are valid.
//        hasSections() updated: native checks added.
//        parseTatemono() logs native blocks.
//
// v10.2: @arkzen:native:error:404/500 support.
//        parseAllNativeErrorHandlers() added.
//        native:error added to CODE_BLOCK_TAGS.
//        nativeErrorHandlers added to ParsedTatemono.
//
// v10.1: Removed hasNative boolean — builders detect platform from array lengths.
//        parsed.pages.length === 0 → skip in web builders.
//        parsed.nativePages.length === 0 → skip in expo builder.
//        No boolean flags, no cross-platform pollution.
//
// v6.1 (kept): Added parseAllNotifications() and parseAllMails().
// v5.1 (kept): Added parseAllCustomRoutes() for @arkzen:routes blocks.
// ============================================================

import * as fs   from 'fs'
import * as path from 'path'
import * as yaml from 'js-yaml'
import { activeBackendVariant, VARIANT_TOKENS } from './backends'
import type {
  ParsedTatemono,
  ArkzenMeta,
  ArkzenWebMeta,
  ArkzenNativeMeta,
  ArkzenNativeConfig,
  ArkzenDesktopConfig,
  ArkzenFrames,
  ArkzenFrameTarget,
  ArkzenWebFramework,
  ArkzenNativeToolkit,
  ArkzenFileBody,
  ArkzenFrameworkBlocks,
  ArkzenFrameworkPage,
  ArkzenFrameworkSection,
  ArkzenExt,
  ArkzenExtCodeBlock,
  ArkzenExtYamlBlock,
  ArkzenPkg,
  ArkzenPkgBlock,
  ArkzenTerm,
  ArkzenTermCodeBlock,
  ArkzenTermLangCodeBlock,
  ArkzenTermYamlBlock,
  ArkzenOs,
  ArkzenOsCodeBlock,
  ArkzenOsSourceBlock,
  ArkzenOsYamlBlock,
  ArkzenConfigOverride,
  ArkzenDatabase,
  ArkzenApi,
  ArkzenCustomRoute,
  ArkzenCustomRouteEntry,
  ArkzenMiddlewareSnippets,
  ArkzenSection,
  ArkzenPage,
  ArkzenLayout,
  ArkzenStyle,
  ArkzenErrorHandler,
  ArkzenErrorHandlerType,
} from '../types'

// ─────────────────────────────────────────────
// SINGLE SECTION EXTRACTOR
// ─────────────────────────────────────────────

function extractSection(content: string, marker: string): string | null {
  const startMarker = `/* @arkzen:${marker}`
  const endMarker   = `/* @arkzen:${marker}:end */`

  let startIndex = content.indexOf(startMarker)
  // "meta" must not match meta:web, meta:native or their :page: blocks written above it
  // and "meta:web" must not match meta:web:page:<name>
  const isPageMeta = () => (marker === 'meta' && content[startIndex + startMarker.length] === ':')
    || ((marker === 'meta:web' || marker === 'meta:native') && content.startsWith(':page:', startIndex + startMarker.length))
  while (startIndex !== -1 && isPageMeta()) {
    startIndex = content.indexOf(startMarker, startIndex + 1)
  }
  if (startIndex === -1) return null

  const openingEnd = content.indexOf('*/', startIndex)
  if (openingEnd === -1) return null

  const endIndex = content.indexOf(endMarker)

  if (endIndex === -1) {
    return content.slice(startIndex + startMarker.length, openingEnd).trim()
  }

  return content.slice(openingEnd + 2, endIndex).trim()
}

function extractSectionWithPosition(content: string, marker: string): ArkzenSection | null {
  const openMarker  = `/* @arkzen:${marker}`
  const closeMarker = `/* @arkzen:${marker}:end */`

  const start = content.indexOf(openMarker)
  if (start === -1) return null

  const openingEnd = content.indexOf('*/', start)
  if (openingEnd === -1) return null

  const end = content.indexOf(closeMarker)
  if (end === -1) return null

  const raw = content.slice(openingEnd + 2, end).trim()
  return { raw, start, end }
}

// Finds the closing */ for an opening /* @arkzen:... comment.
// Handles both one-line openers (`/* @arkzen:components:x */`) and
// multiline YAML comments, while skipping inline cron fragments like `*/5`.
function findOpeningCommentEnd(content: string, openIdx: number, searchFrom: number): number {
  const firstLineBreak = content.indexOf('\n', openIdx)
  let cursor = searchFrom

  while (true) {
    const candidate = content.indexOf('*/', cursor)
    if (candidate === -1) return -1

    // One-line opener: */ appears before the first newline after openIdx.
    const isOneLineClose = firstLineBreak !== -1 && candidate < firstLineBreak
    // Multiline opener: real closing */ is on its own line.
    const isMultilineClose = candidate > 0 && content[candidate - 1] === '\n'
    // Defensive: comment starts with /* right away.
    const isImmediateClose = candidate === openIdx + 2

    if (isOneLineClose || isMultilineClose || isImmediateClose) {
      return candidate
    }

    // Skip inline `*/` fragments (e.g. cron values like "*/5 * * * *")
    cursor = candidate + 2
  }
}

// ─────────────────────────────────────────────
// MULTI SECTION EXTRACTOR — YAML blocks (no identifiers)
// For @arkzen:database and @arkzen:api (YAML comment blocks)
// ─────────────────────────────────────────────

function extractAllSections(content: string, marker: string): string[] {
  const startMarker = `/* @arkzen:${marker}`
  const results: string[] = []
  let searchFrom = 0

  while (true) {
    const startIndex = content.indexOf(startMarker, searchFrom)
    if (startIndex === -1) break

    // FIXED: Find the REAL closing */ — the one on its own line (preceded by \n or start).
    // Naive content.indexOf('*/') breaks on cron expressions like "*/5 * * * *" which
    // contain "*/" mid-string, causing the parser to split one block into many fragments.
    // The real closing marker is always "\n*/" (newline then */), never inline.
    let openingEnd = -1
    let searchPos = startIndex + startMarker.length
    while (true) {
      const candidate = content.indexOf('*/', searchPos)
      if (candidate === -1) break
      // Accept if preceded by newline (real block close) or if it's right after the opening /*
      const charBefore = candidate > 0 ? content[candidate - 1] : '\n'
      if (charBefore === '\n' || candidate === startIndex + 2) {
        openingEnd = candidate
        break
      }
      // Skip this */ — it's inline (e.g. inside a cron string "*/5 * * * *")
      searchPos = candidate + 2
    }
    if (openingEnd === -1) break

    // Slice everything between the marker keyword and the closing */
    // This may start with :identifier (e.g. ":products\ntable: products")
    // or be plain YAML (v4 compat). Strip the identifier prefix line if present.
    let rawSlice = content
      .slice(startIndex + startMarker.length, openingEnd)
      .trim()

    // If the content starts with :identifier, strip that first token
    // e.g. ":products\ntable: products" → "table: products"
    rawSlice = rawSlice.replace(/^:[a-zA-Z0-9_-]+\s*\n?/, '').trim()

    if (rawSlice) {
      results.push(rawSlice)
    }

    searchFrom = openingEnd + 2
  }

  return results
}

// ─────────────────────────────────────────────
// TEMPLATE LITERAL STRIPPER
// Replaces backtick template literal content with whitespace so DSL marker
// searches (indexOf) don't match markers that appear inside demo strings,
// <code> blocks, or other string literals in the tatemono source.
// Positions in the stripped string correspond 1:1 with the original so
// start/end indices can be used directly on the original content.
// ─────────────────────────────────────────────

function stripTemplateLiterals(src: string): string {
  let result = ''
  let i = 0
  while (i < src.length) {
    if (src[i] === "'" || src[i] === '"') {
      const quote = src[i]
      const start = i++
      while (i < src.length) {
        if (src[i] === '\\') { i += 2; continue }
        if (src[i] === quote) { i++; break }
        i++
      }
      result += src.slice(start, i)
      continue
    }
    if (src[i] === '/' && src[i + 1] === '/') {
      const start = i
      while (i < src.length && src[i] !== '\n') i++
      result += src.slice(start, i)
      continue
    }
    if (src[i] === '/' && src[i + 1] === '*') {
      const start = i
      const close = src.indexOf('*/', i + 2)
      i = close === -1 ? src.length : close + 2
      result += src.slice(start, i)
      continue
    }
    if (src[i] === '`') {
      result += ' '     // replace opening backtick
      i++
      while (i < src.length) {
        if (src[i] === '\\') { result += '  '; i += 2; continue }  // escaped char
        if (src[i] === '`')  { result += ' '; i++; break }          // closing backtick
        // Preserve ${...} expression content verbatim so identifiers remain
        // visible to findReferencedNames (e.g. REVERB_SCHEME in `${REVERB_SCHEME}://...`).
        if (src[i] === '$' && src[i + 1] === '{') {
          result += '  ' // placeholders for the consumed '${' so indices stay aligned
          i += 2 // skip '${'
          let depth = 1
          while (i < src.length && depth > 0) {
            if (src[i] === '{') depth++
            else if (src[i] === '}') {
              depth--
              if (depth === 0) { result += '}'; i++; break } // placeholder for closing '}'
            }
            result += src[i]  // emit expression chars so identifiers stay visible
            i++
          }
          continue
        }
        result += ' '; i++  // replace static literal content with space
      }
    } else {
      result += src[i]
      i++
    }
  }
  return result
}

// ─────────────────────────────────────────────
// NAMED SECTION EXTRACTOR — v5
// For @arkzen:marker:name ... @arkzen:marker:name:end
// Returns array of { name, raw, start, end }
// ─────────────────────────────────────────────

function extractAllNamedSections(content: string, marker: string): ArkzenSection[] {
  const results: ArkzenSection[] = []
  let searchFrom = 0
  const safe = stripTemplateLiterals(content)  // use for indexOf only; raw extracted from original

  while (true) {
    // Find next opening: /* @arkzen:marker:
    const openPattern = `/* @arkzen:${marker}:`
    const openIdx = safe.indexOf(openPattern, searchFrom)
    if (openIdx === -1) break

    // Extract the identifier (everything until whitespace or */)
    const afterOpen = content.slice(openIdx + openPattern.length)
    const identMatch = afterOpen.match(/^([a-zA-Z0-9_-]+)/)
    if (!identMatch) { searchFrom = openIdx + openPattern.length; continue }

    const identifier = identMatch[1]

    // Skip :end markers
    if (identifier === 'end') { searchFrom = openIdx + openPattern.length; continue }

    // Find end of opening comment.
    // Guard against inline cron fragments like "*/5 * * * *" in YAML.
    const openCommentEnd = findOpeningCommentEnd(safe, openIdx, openIdx + openPattern.length)
    if (openCommentEnd === -1) break

    const target = marker === 'native:page'
      ? content.slice(openIdx, openCommentEnd).match(/@arkzen:import:(expo|rn)/)?.[1]
      : undefined

    // Find closing marker: /* @arkzen:marker:identifier:end */
    const closeMarker = `/* @arkzen:${marker}:${identifier}:end */`
    const closeIdx = safe.indexOf(closeMarker, openCommentEnd)
    if (closeIdx === -1) { searchFrom = openCommentEnd + 2; continue }

    // Extract raw content between opening comment close and closing marker
    // Also handle per-page layout declarations inside the block
    const body = content.slice(openCommentEnd + 2, closeIdx).trim()
    const raw = target
      ? `/* @arkzen:resolved:import ${target} */\n${body}`
      : body

    results.push({
      raw,
      name:  identifier,   // ← add this
      start: openIdx,
      end:   closeIdx + closeMarker.length,
    })

    searchFrom = closeIdx + closeMarker.length
  }

  return results
}

// ─────────────────────────────────────────────
// YAML SECTION PARSERS
// ─────────────────────────────────────────────

// ─────────────────────────────────────────────
// PARSE OAUTH — v16.0
// Extracts the optional @arkzen:oauth block. Social sign-in is an opt-in
// layer on top of `auth: true`; it never replaces email + password.
//
//   /* @arkzen:oauth
//   providers: [google, github, discord]
//   redirect: /dashboard            # frontend path after a successful sign-in
//   error_redirect: /login          # frontend path after a failed sign-in
//   link_verified_email: true       # auto-link to an existing account only when the provider verifies the email
//   */
//
// Client IDs and secrets are NEVER read from the tatemono. They come from the
// backend's .env (OAUTH_<PROVIDER>_CLIENT_ID / OAUTH_<PROVIDER>_CLIENT_SECRET).
// ─────────────────────────────────────────────

export const OAUTH_PROVIDERS = [
  'google', 'github', 'twitter', 'apple', 'microsoft', 'facebook', 'instagram', 'discord',
] as const

export interface ArkzenOAuthConfig {
  providers:         string[]
  redirect:          string
  errorRedirect:     string
  linkVerifiedEmail: boolean
}

function parseOAuth(content: string, name: string, authEnabled: boolean): ArkzenOAuthConfig | undefined {
  const raw = extractSection(content, 'oauth')
  if (raw === null) return undefined

  if (!authEnabled) {
    throw new Error(`[Arkzen Parser] "${name}": @arkzen:oauth requires auth: true in @arkzen:meta`)
  }

  const parsed = (yaml.load(raw) ?? {}) as Record<string, unknown>
  const list   = Array.isArray(parsed.providers) ? parsed.providers : []
  const seen   = new Set<string>()
  const providers: string[] = []

  for (const entry of list) {
    // Accept "google" and the alias "x" for twitter, case-insensitively.
    let id = String(entry).trim().toLowerCase()
    if (id === 'x') id = 'twitter'
    if (!(OAUTH_PROVIDERS as readonly string[]).includes(id)) {
      throw new Error(
        `[Arkzen Parser] "${name}": unknown OAuth provider "${entry}". Supported: ${OAUTH_PROVIDERS.join(', ')}`,
      )
    }
    if (!seen.has(id)) { seen.add(id); providers.push(id) }
  }

  if (providers.length === 0) {
    throw new Error(`[Arkzen Parser] "${name}": @arkzen:oauth needs a non-empty providers list`)
  }

  const asPath = (v: unknown, fallback: string): string => {
    const s = typeof v === 'string' && v.trim() ? v.trim() : fallback
    // Frontend path only. An absolute URL here would be an open redirect.
    return s.startsWith('/') && !s.startsWith('//') ? s : fallback
  }

  return {
    providers,
    redirect:          asPath(parsed.redirect, '/'),
    errorRedirect:     asPath(parsed.error_redirect, '/'),
    linkVerifiedEmail: parsed.link_verified_email === undefined ? true : Boolean(parsed.link_verified_email),
  }
}

function parseMeta(content: string): ArkzenMeta {
  const raw = extractSection(content, 'meta')
  if (!raw) throw new Error('[Arkzen Parser] Missing @arkzen:meta section')

  const parsed = yaml.load(raw) as Record<string, unknown>

  if (!parsed.name) throw new Error('[Arkzen Parser] meta.name is required')

  // v9.0: favicon and pwa have moved to @arkzen:meta:web.
  // Keep reading them here as deprecated fallbacks so old tatemonos
  // don't hard-crash before migration. Emit a warning if found.
  const pwaRaw = parsed.pwa as Record<string, any> | undefined
  if (parsed.favicon) {
    console.warn(`[Arkzen Parser] ⚠ "${parsed.name}": favicon in @arkzen:meta is deprecated — move to @arkzen:meta:web`)
  }
  if (pwaRaw) {
    console.warn(`[Arkzen Parser] ⚠ "${parsed.name}": pwa in @arkzen:meta is deprecated — move to @arkzen:meta:web`)
  }

  const authEnabled = Boolean(parsed.auth ?? false)
  const oauth = parseOAuth(content, String(parsed.name), authEnabled)

  return {
    name:         String(parsed.name),
    version:      String(parsed.version ?? '1.0.0'),
    description:  String(parsed.description ?? ''),
    auth:         authEnabled,
    dependencies: (parsed.dependencies as string[]) ?? [],
    // deprecated fallbacks
    favicon:      parsed.favicon ? String(parsed.favicon) : undefined,
    pwa:          pwaRaw ? {
      name:             String(pwaRaw.name             ?? parsed.name),
      short_name:       String(pwaRaw.short_name       ?? parsed.name),
      description:      String(pwaRaw.description      ?? parsed.description ?? ''),
      theme_color:      String(pwaRaw.theme_color      ?? '#0a0a0a'),
      background_color: String(pwaRaw.background_color ?? '#ffffff'),
      display:         (pwaRaw.display                 ?? 'standalone') as any,
      orientation:     (pwaRaw.orientation             ?? 'any') as any,
      start_url:        String(pwaRaw.start_url        ?? '/' + String(parsed.name)),
      offline:          Boolean(pwaRaw.offline         ?? true),
      icons:            pwaRaw.icons ?? undefined,
    } : undefined,
    authSeed:     parsed.auth_seed
      ? {
          users: ((parsed.auth_seed as any).users ?? []).map((u: any) => ({
            name:     String(u.name),
            email:    String(u.email),
            password: String(u.password),
            role:     String(u.role ?? 'user'),
          })),
        }
      : undefined,
    // v16.0: optional social sign-in. Cast keeps each stack's types/index.ts untouched.
    ...(oauth ? { oauth } : {}),
  } as ArkzenMeta
}

// ─────────────────────────────────────────────
// PAGE METADATA — one DSL per platform, mirroring @arkzen:meta:web / meta:native.
//
//   @arkzen:meta:web:page:<name>       over @arkzen:meta:web
//   @arkzen:meta:native:page:<name>    mobile and desktop screens, Lynx included
//   @arkzen:meta:term:screen:<name>
//   @arkzen:meta:ext:page:<name>       also popup and sidepanel
//   @arkzen:meta:godot:scene:<name>    (also unity:scene, unreal:scene)
//
//   /* @arkzen:meta:web:page:settings
//   title: Settings
//   description: Manage your account
//   image: /tatemonos/app/assets/images/settings.png   # og + twitter image
//   canonical: https://example.com/settings
//   robots: noindex
//   theme_color: "#111111"
//   */
//
// A name with no matching page on that platform is a warning while developing
// (export.js makes it an error).
// ─────────────────────────────────────────────

export type ArkzenMetaTarget = 'web' | 'native' | 'term' | 'ext' | 'godot' | 'unity' | 'unreal'

/** One native screen after the mobile: / desktop: overrides. */
export interface ArkzenScreenMeta {
  title?:     string
  header:     boolean                        // draw a top bar
  subtitle?:  string                         // description
  icon?:      string                         // favicon, when it is an emoji
  color?:     string                         // theme_color as #RRGGBB
  textColor?: '#FFFFFF' | '#000000'          // readable on color
  data:       Record<string, string>         // every field, for screen code
}

export interface ArkzenPageMeta {
  name:         string
  title?:       string
  description?: string
  image?:       string
  favicon?:     string
  canonical?:   string
  robots?:      string
  theme_color?: string
  footer_hint?: string
  og?:          Record<string, string>
  twitter?:     Record<string, string>
  header?:      boolean
  mobile?:      ArkzenPlatformMeta
  desktop?:     ArkzenPlatformMeta
  screens?:     { mobile: ArkzenScreenMeta; desktop: ArkzenScreenMeta }   // native only
}

export interface ArkzenPlatformMeta {
  title?: string; description?: string; image?: string; theme_color?: string; header?: boolean
}

export type ArkzenPageMetaSet = Partial<Record<ArkzenMetaTarget, Record<string, ArkzenPageMeta>>>

export interface ArkzenHeadTags {
  title?: string
  meta:   Array<Record<string, string>>
  link:   Array<Record<string, string>>
}

const PAGE_META_HEAD = ['title', 'description', 'image', 'favicon', 'canonical', 'robots', 'theme_color'] as const
const PAGE_META_MAPS: Record<'og' | 'twitter', readonly string[]> = {
  og:      ['title', 'description', 'image', 'url', 'type'],
  twitter: ['card', 'title', 'description', 'image'],
}
const PLATFORM_FIELDS = ['title', 'description', 'image', 'theme_color', 'header'] as const

// What each platform's DSL accepts. Native takes every web field, so both sides match.
const PAGE_META_FIELDS: Record<ArkzenMetaTarget, readonly string[]> = {
  web:    [...PAGE_META_HEAD, 'og', 'twitter'],
  native: [...PAGE_META_HEAD, 'og', 'twitter', 'header', 'mobile', 'desktop'],
  term:   ['title', 'description', 'footer_hint'],
  ext:    ['title'],
  godot:  ['title', 'description', 'thumbnail', 'loading_image', 'tags'],   // images and tags: scene-meta.js
  unity:  ['title', 'description', 'thumbnail', 'loading_image', 'tags'],
  unreal: ['title', 'description', 'thumbnail', 'loading_image', 'tags'],
}

const META_BLOCK = 'web:page|native:page|term:screen|ext:page|godot:scene|unity:scene|unreal:scene'

// Every screen-like block a page name can point at. web = per-page metadata is applied there today.
function findPageTargets(safe: string): Map<string, Set<string>> {
  const found = new Map<string, Set<string>>()
  const add = (name: string, kind: string) => {
    if (!found.has(name)) found.set(name, new Set())
    found.get(name)!.add(kind)
  }
  const re = /\/\*[ \t]*@arkzen:(web:page|native:page|term:screen|ext:page|godot:scene|unity:scene|unreal:scene):(?:(?:vue|svelte|angular|lynx|dart|kt|swift):)?([A-Za-z0-9_-]+)/g
  for (let m = re.exec(safe); m; m = re.exec(safe)) {
    if (m[2] === 'layout') continue
    add(m[2], m[1].split(':')[0])
  }
  const single = /\/\*[ \t]*@arkzen:ext:(popup|sidepanel)\b/g
  for (let m = single.exec(safe); m; m = single.exec(safe)) add(m[1], 'ext')
  return found
}

function editDistance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    row = next
  }
  return row[b.length]
}

function nativeColor(value: string | undefined): string | undefined {
  const hex = value?.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)?.[1]
  if (!hex) return undefined
  return `#${(hex.length === 3 ? [...hex].map(c => c + c).join('') : hex).toUpperCase()}`
}

function readableOn(color: string): '#FFFFFF' | '#000000' {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16))
  return r * 299 + g * 587 + b * 114 > 150000 ? '#000000' : '#FFFFFF'
}

function resolveScreen(page: ArkzenPageMeta, platform: 'mobile' | 'desktop'): ArkzenScreenMeta {
  const own = page[platform] ?? {}
  const title = own.title ?? page.title
  const subtitle = own.description ?? page.description
  const color = nativeColor(own.theme_color ?? page.theme_color)
  const header = title !== undefined && (own.header ?? page.header ?? false)

  const data: Record<string, string> = {}
  const put = (key: string, value: unknown) => { if (value !== undefined) data[key] = String(value) }
  for (const key of PAGE_META_HEAD) put(key, page[key])
  for (const key of PLATFORM_FIELDS) if (key !== 'header') put(key, own[key])
  for (const map of ['og', 'twitter'] as const) {
    for (const [k, v] of Object.entries(page[map] ?? {})) put(`${map}.${k}`, v)
  }

  // A favicon that is a path or URL has no native icon; it stays readable in data
  const icon = page.favicon && page.favicon.length <= 8 && !/[./]/.test(page.favicon) ? page.favicon : undefined
  return {
    header,
    data,
    ...(title !== undefined ? { title } : {}),
    ...(subtitle !== undefined ? { subtitle } : {}),
    ...(icon !== undefined ? { icon } : {}),
    ...(color ? { color, textColor: readableOn(color) } : {}),
  }
}

export function parsePageMeta(content: string): { pages: ArkzenPageMetaSet; warnings: string[] } {
  const pages: ArkzenPageMetaSet = {}
  const warnings: string[] = []
  if (!content.includes('@arkzen:meta:')) return { pages, warnings }

  // Same positions as content, with template literal text blanked, so demo code is ignored
  const safe = stripTemplateLiterals(content)
  const targets = findPageTargets(safe)

  for (const old of safe.matchAll(/\/\*[ \t]*@arkzen:meta:page:([A-Za-z0-9_-]+)/g)) {
    warnings.push(`@arkzen:meta:page:${old[1]} was split by platform and is ignored. Use @arkzen:meta:web:page:${old[1]}, meta:native:page, meta:term:screen, meta:ext:page or meta:<engine>:scene.`)
  }

  const opener = new RegExp(`\\/\\*[ \\t]*@arkzen:meta:(${META_BLOCK}):(?:(?:vue|svelte|angular|lynx|dart|kt|swift):)?([A-Za-z0-9_-]+)`, 'g')

  for (let m = opener.exec(safe); m; m = opener.exec(safe)) {
    const [, block, name] = m
    const target = block.split(':')[0] as ArkzenMetaTarget
    const bodyStart = m.index + m[0].length
    if (safe.startsWith(':end', bodyStart)) continue
    const tag = `@arkzen:meta:${block}:${name}`
    const end = findOpeningCommentEnd(safe, m.index, bodyStart)
    if (end === -1) throw new Error(`[Arkzen Parser] ${tag} is not closed with */`)
    if (pages[target]?.[name]) throw new Error(`[Arkzen Parser] Duplicate ${tag}`)

    let data: unknown
    try { data = yaml.load(content.slice(bodyStart, end).trim() || '{}') }
    catch (e) { throw new Error(`[Arkzen Parser] ${tag} has invalid YAML: ${e instanceof Error ? e.message : String(e)}`) }
    if (data === null || data === undefined) data = {}
    if (typeof data !== 'object' || Array.isArray(data)) throw new Error(`[Arkzen Parser] ${tag} must contain "key: value" lines`)

    const page: ArkzenPageMeta = { name }
    const unknown = (field: string) => warnings.push(`${tag}: unknown field "${field}" is ignored`)
    for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
      if (!PAGE_META_FIELDS[target].includes(key)) unknown(key)
      else if (value === null || value === undefined) continue
      else if (key === 'og' || key === 'twitter') {
        for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
          if (!PAGE_META_MAPS[key].includes(k)) unknown(`${key}.${k}`)
          else if (v !== null && v !== undefined) (page[key] ??= {})[k] = String(v)
        }
      } else if (key === 'header') {
        page.header = value === true
      } else if (key === 'mobile' || key === 'desktop') {
        for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
          if (!(PLATFORM_FIELDS as readonly string[]).includes(k)) unknown(`${key}.${k}`)
          else if (v !== null && v !== undefined) Object.assign(page[key] ??= {}, { [k]: k === 'header' ? v === true : String(v) })
        }
      } else if (key !== 'thumbnail' && key !== 'loading_image' && key !== 'tags') {
        Object.assign(page, { [key]: String(value) })
      }
    }
    if (target === 'native') {
      for (const color of [page.theme_color, page.mobile?.theme_color, page.desktop?.theme_color]) {
        if (color !== undefined && !nativeColor(color)) warnings.push(`${tag}: theme_color "${color}" is not #RGB or #RRGGBB, so the top bar keeps its default colour`)
      }
      page.screens = { mobile: resolveScreen(page, 'mobile'), desktop: resolveScreen(page, 'desktop') }
    }
    ;(pages[target] ??= {})[name] = page

    if (!targets.get(name)?.has(target)) {
      const near = [...targets.entries()]
        .filter(([, kinds]) => kinds.has(target))
        .map(([n]) => ({ n, d: editDistance(name, n) }))
        .filter(x => x.d <= 2)
        .sort((a, b) => a.d - b.d)[0]
      warnings.push(`${tag} has no matching ${block}.${near ? ` Did you mean "${near.n}"?` : ''}`)
    }
  }
  return { pages, warnings }
}

export function getPageMeta(tatemono: unknown, pageName: string, target: ArkzenMetaTarget = 'web'): ArkzenPageMeta | undefined {
  return (tatemono as { pageMeta?: ArkzenPageMetaSet }).pageMeta?.[target]?.[pageName]
}

/** What one native screen shows; all defaults when the page has no metadata. */
export function nativePageMeta(tatemono: unknown, pageName: string, platform: 'mobile' | 'desktop' = 'mobile'): ArkzenScreenMeta {
  return getPageMeta(tatemono, pageName, 'native')?.screens?.[platform] ?? { header: false, data: {} }
}

/**
 * Source of the React Navigation / Expo Router options for one titled screen. custom = the header
 * draws an icon or subtitle and needs react-native's View and Text as ArkzenView and ArkzenText.
 */
export function screenOptionsSource(screen: ArkzenScreenMeta): { code: string; custom: boolean } {
  const { title = '', header, subtitle, icon, color, textColor } = screen
  if (!header) return { code: headLiteral({ title }), custom: false }
  const custom = icon !== undefined || subtitle !== undefined
  const bar = {
    title,
    headerShown: true,
    ...(color ? { headerStyle: { backgroundColor: color }, headerTintColor: textColor } : {}),
  }
  if (!custom) return { code: headLiteral(bar), custom }
  const tint = color ? { color: textColor } : {}
  const line = (text: string, style: object) => `<ArkzenText numberOfLines={1} style={${headLiteral({ ...style, ...tint })}}>{${headLiteral(text)}}</ArkzenText>`
  const lines = [
    line(icon ? `${icon} ${title}` : title, { fontSize: 17, fontWeight: '600' }),
    ...(subtitle !== undefined ? [line(subtitle, { fontSize: 12, opacity: 0.75 })] : []),
  ]
  return {
    code: `{ ...${headLiteral(bar)}, headerTitle: () => (<ArkzenView>${lines.join('')}</ArkzenView>) }`,
    custom,
  }
}

/** `arkzenPageMeta` for screen code that reads its page's fields. Empty when the code never mentions it. */
export function screenDataSource(screen: ArkzenScreenMeta, code: string): string {
  return /\barkzenPageMeta\b/.test(code) ? `const arkzenPageMeta: Record<string, string> = ${headLiteral(screen.data)}\n\n` : ''
}

/** The tatemono as one page sees it: webMeta with that page's metadata merged over it. */
export function withPageMeta<T extends ParsedTatemono>(tatemono: T, pageName: string): T {
  const page = getPageMeta(tatemono, pageName)
  if (!page) return tatemono
  const base: any = tatemono.webMeta ?? {}
  const own = (values: Record<string, string | undefined>) =>
    Object.fromEntries(Object.entries(values).filter(([, v]) => v !== undefined))
  const shared = own({ title: page.title, description: page.description, image: page.image })

  const webMeta: any = { ...base, ...own({ title: page.title, description: page.description, favicon: page.favicon }) }
  if (base.og || page.og || Object.keys(shared).length) webMeta.og = { ...base.og, ...shared, ...page.og }
  if (base.twitter || page.twitter || page.image) webMeta.twitter = { ...base.twitter, ...shared, ...page.twitter }
  return { ...tatemono, webMeta }
}

export function faviconHref(favicon: string): string {
  return [...favicon].length <= 2
    ? `data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>${favicon}</text></svg>`
    : favicon
}

/** Only the tags this page changes. null when the page has no metadata. */
export function pageHeadTags(tatemono: ParsedTatemono, pageName: string): ArkzenHeadTags | null {
  const page = getPageMeta(tatemono, pageName)
  if (!page) return null
  const tags: ArkzenHeadTags = { meta: [], link: [] }
  const put = (key: 'name' | 'property', id: string, content: string | undefined) => {
    if (content !== undefined) tags.meta.push({ [key]: id, content })
  }
  if (page.title !== undefined) tags.title = page.title
  put('name', 'description', page.description)
  put('name', 'robots', page.robots)
  put('name', 'theme-color', page.theme_color)
  put('property', 'og:title', page.og?.title ?? page.title)
  put('property', 'og:description', page.og?.description ?? page.description)
  put('property', 'og:image', page.og?.image ?? page.image)
  put('property', 'og:url', page.og?.url)
  put('property', 'og:type', page.og?.type)
  put('name', 'twitter:card', page.twitter?.card)
  put('name', 'twitter:title', page.twitter?.title ?? page.title)
  put('name', 'twitter:description', page.twitter?.description ?? page.description)
  put('name', 'twitter:image', page.twitter?.image ?? page.image)
  if (page.canonical) tags.link.push({ rel: 'canonical', href: page.canonical })
  if (page.favicon) tags.link.push({ rel: 'icon', href: faviconHref(page.favicon) })
  return tags
}

/** A full head with one page's tags laid over it (same name, property or rel replaces). */
export function mergeHeadTags<T extends { title?: unknown; meta?: unknown; link?: unknown }>(base: T, page: ArkzenHeadTags | null): T {
  if (!page) return base
  const id = (tag: Record<string, string>) => tag.property ?? tag.name ?? tag.rel
  const merge = (from: unknown, over: Array<Record<string, string>>) => [
    ...((from ?? []) as Array<Record<string, string>>).filter(t => !over.some(o => id(o) === id(t))),
    ...over,
  ]
  return { ...base, title: page.title ?? base.title, meta: merge(base.meta, page.meta), link: merge(base.link, page.link) }
}

/** JSON that is safe to place inside generated source, including <script> blocks. */
export function headLiteral(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c')
}

/**
 * Source of a self-contained helper for client-rendered stacks: applyHead(tags) sets the tags
 * and returns a function that restores what was there. Safe when the next page mounts before
 * the previous one has left.
 */
export const CLIENT_HEAD_HELPER = `// Page metadata (@arkzen:meta:web:page)
function arkzenApplyHead(head: { title?: string; meta: Array<Record<string, string>>; link: Array<Record<string, string>> }): () => void {
  if (typeof document === 'undefined') return () => {}
  const w = window as unknown as { __arkzenHead?: { stack: unknown[]; undo: Array<() => void> } }
  const state = (w.__arkzenHead ??= { stack: [], undo: [] })
  const render = () => {
    state.undo.splice(0).reverse().forEach(undo => undo())
    const top = state.stack[state.stack.length - 1] as typeof head | undefined
    if (!top) return
    if (top.title !== undefined) {
      const before = document.title
      document.title = top.title
      state.undo.push(() => { document.title = before })
    }
    const upsert = (tag: 'meta' | 'link', key: string, attrs: Record<string, string>) => {
      const found = document.head.querySelector(tag + '[' + key + '="' + attrs[key] + '"]')
      const el = found ?? document.head.appendChild(document.createElement(tag))
      const before = Object.keys(attrs).map(name => [name, el.getAttribute(name)] as const)
      Object.entries(attrs).forEach(([name, value]) => el.setAttribute(name, value))
      state.undo.push(() => {
        if (!found) el.remove()
        else before.forEach(([name, value]) => (value === null ? el.removeAttribute(name) : el.setAttribute(name, value)))
      })
    }
    top.meta.forEach(m => upsert('meta', m.property ? 'property' : 'name', m))
    top.link.forEach(l => upsert('link', 'rel', l))
  }
  state.stack.push(head)
  render()
  return () => {
    const at = state.stack.lastIndexOf(head)
    if (at >= 0) { state.stack.splice(at, 1); render() }
  }
}
`

// ─────────────────────────────────────────────
// PARSE WEB META — v9.0
// Extracts @arkzen:meta:web block — web-only metadata.
// Contains: title, label, description, favicon, og, twitter, pwa.
// All fields optional. If block is absent returns undefined.
// ─────────────────────────────────────────────

function parseWebMeta(content: string): ArkzenWebMeta | undefined {
  // @arkzen:meta:web is a YAML_ONLY block — extractSection handles it
  // by stripping everything after `/* @arkzen:meta:web` up to the closing `*/`
  const raw = extractSection(content, 'meta:web')
  if (!raw) return undefined

  const parsed = yaml.load(raw) as Record<string, unknown>
  if (!parsed) return undefined

  const ogRaw      = parsed.og      as Record<string, any> | undefined
  const twitterRaw = parsed.twitter as Record<string, any> | undefined
  const pwaRaw     = parsed.pwa     as Record<string, any> | undefined

  const webMeta: ArkzenWebMeta = {}

  if (parsed.title)       webMeta.title       = String(parsed.title)
  if (parsed.label)       webMeta.label       = String(parsed.label)
  if (parsed.description) webMeta.description = String(parsed.description)
  if (parsed.favicon)     webMeta.favicon     = String(parsed.favicon)

  if (ogRaw) {
    webMeta.og = {}
    if (ogRaw.title)       webMeta.og.title       = String(ogRaw.title)
    if (ogRaw.description) webMeta.og.description = String(ogRaw.description)
    if (ogRaw.image)       webMeta.og.image       = String(ogRaw.image)
    if (ogRaw.url)         webMeta.og.url         = String(ogRaw.url)
    if (ogRaw.type)        webMeta.og.type        = String(ogRaw.type)
  }

  if (twitterRaw) {
    webMeta.twitter = {}
    if (twitterRaw.card)        webMeta.twitter.card        = String(twitterRaw.card)
    if (twitterRaw.title)       webMeta.twitter.title       = String(twitterRaw.title)
    if (twitterRaw.description) webMeta.twitter.description = String(twitterRaw.description)
    if (twitterRaw.image)       webMeta.twitter.image       = String(twitterRaw.image)
  }

  if (pwaRaw) {
    const tatName = String((yaml.load(extractSection(content, 'meta') ?? '') as any)?.name ?? '')
    webMeta.pwa = {
      name:             String(pwaRaw.name             ?? webMeta.label ?? tatName),
      short_name:       String(pwaRaw.short_name       ?? tatName),
      description:      String(pwaRaw.description      ?? webMeta.description ?? ''),
      theme_color:      String(pwaRaw.theme_color      ?? '#0a0a0a'),
      background_color: String(pwaRaw.background_color ?? '#ffffff'),
      display:         (pwaRaw.display                 ?? 'standalone') as any,
      orientation:     (pwaRaw.orientation             ?? 'any') as any,
      start_url:        String(pwaRaw.start_url        ?? `/${tatName}`),
      offline:          Boolean(pwaRaw.offline         ?? true),
      icons:            pwaRaw.icons ?? undefined,
    }
  }

  return webMeta
}

function parseConfig(content: string): ArkzenConfigOverride | undefined {
  // v7.0: @arkzen:web:config — strict, no fallback
  const raw = extractSection(content, 'web:config')
  if (!raw) return undefined
  return yaml.load(raw) as ArkzenConfigOverride
}

// ─────────────────────────────────────────────
// NATIVE PARSERS — v10.0
// All mirror their web equivalents exactly.
// @arkzen:meta:native  — YAML_ONLY, Type A — expo app config
// @arkzen:native:config  — YAML_ONLY, Type A — NativeWind, fonts, theme
// @arkzen:native:components:name  — CODE_BLOCK, Type B
// @arkzen:native:layout:name      — CODE_BLOCK, Type B
// @arkzen:native:style:name       — CODE_BLOCK, Type B
// @arkzen:native:page:name        — CODE_BLOCK, Type B
// @arkzen:native:animation:rn   — CODE_BLOCK, Type B (Expo + bare RN — Reanimated / Moti)
// @arkzen:native:animation:lynx — CODE_BLOCK, Type B (Lynx — CSS keyframes / lynx.createAnimation)
// @arkzen:native:script           — CODE_BLOCK, Type B (global)
// @arkzen:native:script:name      — CODE_BLOCK, Type B (named, multiple)
// ─────────────────────────────────────────────

function parseNativeMeta(content: string): ArkzenNativeMeta | undefined {
  const raw = extractSection(content, 'meta:native')
  if (!raw) return undefined

  const parsed = yaml.load(raw) as Record<string, unknown>
  if (!parsed) return undefined

  const expoRaw = parsed.expo as Record<string, any> | undefined
  const nativeMeta: ArkzenNativeMeta = {}

  if (parsed.label)       nativeMeta.label       = String(parsed.label)
  if (parsed.description) nativeMeta.description = String(parsed.description)

  if (expoRaw) {
    nativeMeta.expo = {}
    if (expoRaw.bundle_id)  nativeMeta.expo.bundle_id  = String(expoRaw.bundle_id)
    if (expoRaw.icon)       nativeMeta.expo.icon        = String(expoRaw.icon)
    if (expoRaw.scheme)     nativeMeta.expo.scheme      = String(expoRaw.scheme)
    if (expoRaw.version)    nativeMeta.expo.version     = String(expoRaw.version)
    if (expoRaw.splash) {
      const s = expoRaw.splash as Record<string, any>
      nativeMeta.expo.splash = {
        image:            s.image            ? String(s.image)            : undefined,
        background_color: s.background_color ? String(s.background_color) : '#ffffff',
        resize_mode:      s.resize_mode      ? String(s.resize_mode)      : 'contain',
      }
    }
    if (expoRaw.orientation)       nativeMeta.expo.orientation       = String(expoRaw.orientation) as any
    if (expoRaw.status_bar_style)  nativeMeta.expo.status_bar_style  = String(expoRaw.status_bar_style) as any
    if (Array.isArray(expoRaw.permissions)) {
      nativeMeta.expo.permissions = expoRaw.permissions.map(String)
    }
  }

  return nativeMeta
}

function parseNativeConfig(content: string): ArkzenNativeConfig | undefined {
  const raw = extractSection(content, 'native:config')
  if (!raw) return undefined
  return yaml.load(raw) as ArkzenNativeConfig
}

function parseDesktopConfig(content: string): ArkzenDesktopConfig | undefined {
  const matches = content.match(/^[ \t]*\/\*\s*@arkzen:desktop:config(?:\s|\*\/)/gm) ?? []
  if (matches.length > 1) {
    throw new Error('[Arkzen Parser] Only one @arkzen:desktop:config block is allowed per Tatemono')
  }
  const raw = extractSection(content, 'desktop:config')
  if (!raw) return undefined
  const parsed = yaml.load(raw)
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('[Arkzen Parser] @arkzen:desktop:config must contain a YAML mapping')
  }
  return parsed as ArkzenDesktopConfig
}


// ─────────────────────────────────────────────
// FRAME BLOCKS — v15.0
//
// A frame is the parent chrome that wraps a Tatemono's screens on one
// target: navigator + header + status bar on mobile, window host on
// desktop. Each target has its own variant tag and its own language:
//
//   @arkzen:native:frame:expo      — TSX, becomes app/{tat}/_layout.tsx
//   @arkzen:native:frame:rn        — TSX, screenOptions + optional Frame
//   @arkzen:native:frame:lynx      — TSX, Frame component (Lynx has no navigator)
//   @arkzen:desktop:frame:electron — JS (ESM), runs in the Electron main process
//   @arkzen:desktop:frame:tauri    — Rust items, compiled into the Tauri shell
//   v21.0 adds: native:frame:flutter|android|ios (Dart, Kotlin, Swift) and
//               desktop:frame:flutter|compose|macos (Dart, Kotlin, Swift)
//
// Every block is a CODE block (Type B, :end required). At most one per
// target per Tatemono. Opt-in: a Tatemono with no frame block parses
// exactly as before (the `frames` field is simply absent).
// ─────────────────────────────────────────────

const FRAME_BLOCKS: ReadonlyArray<{ target: ArkzenFrameTarget; marker: string }> = [
  { target: 'expo',     marker: 'native:frame:expo' },
  { target: 'rn',       marker: 'native:frame:rn' },
  { target: 'lynx',     marker: 'native:frame:lynx' },
  { target: 'electron', marker: 'desktop:frame:electron' },
  { target: 'tauri',    marker: 'desktop:frame:tauri' },
  // v21.0: Flutter, Compose (Android and desktop) and SwiftUI (iOS and macOS)
  { target: 'flutter',         marker: 'native:frame:flutter' },
  { target: 'android',         marker: 'native:frame:android' },
  { target: 'ios',             marker: 'native:frame:ios' },
  { target: 'flutter-desktop', marker: 'desktop:frame:flutter' },
  { target: 'compose',         marker: 'desktop:frame:compose' },
  { target: 'macos',           marker: 'desktop:frame:macos' },
]

function parseFrames(content: string): ArkzenFrames | undefined {
  const frames: ArkzenFrames = {}
  for (const { target, marker } of FRAME_BLOCKS) {
    // Opening tags only: "(?=\\s|\\*\\/)" keeps ":end" closers from counting.
    const openers = content.match(new RegExp(`^[ \\t]*\\/\\*\\s*@arkzen:${marker}(?=\\s|\\*\\/)`, 'gm')) ?? []
    if (openers.length === 0) continue
    if (openers.length > 1) {
      throw new Error(`[Arkzen Parser] Only one @arkzen:${marker} block is allowed per Tatemono`)
    }
    const section = extractSectionWithPosition(content, marker)
    if (!section) {
      throw new Error(`[Arkzen Parser] @arkzen:${marker} is missing its closing /* @arkzen:${marker}:end */`)
    }
    if (!section.raw.trim()) {
      throw new Error(`[Arkzen Parser] @arkzen:${marker} is empty — write the frame body or remove the block`)
    }
    frames[target] = { target, raw: section.raw, start: section.start, end: section.end }
  }
  return Object.keys(frames).length > 0 ? frames : undefined
}

// ─────────────────────────────────────────────
// EXTENSION BLOCKS - v17.0
//
// A tatemono can describe a browser extension with the `ext` family:
//
//   YAML-only (Shape A: bare */ closes the comment, no :end)
//     @arkzen:ext:project            once   manifest identity, permissions, targets, api
//     @arkzen:ext:commands           once   keyboard shortcuts (YAML list)
//     @arkzen:ext:menus              once   context menu items (YAML list)
//     @arkzen:ext:rules              once   declarativeNetRequest rulesets
//     @arkzen:ext:locale:<code>      many   i18n messages
//     @arkzen:ext:export             once   browser targets and zip options
//
//   Code blocks (:end required). Shape B when a YAML header is needed (the header
//   sits in the opening comment, */ on its own line), Shape C when it is not
//   (*/ on the opening line).
//     @arkzen:ext:popup              once   toolbar popup (TSX)
//     @arkzen:ext:sidepanel          once   side panel (TSX)
//     @arkzen:ext:page:<name>        many   full-tab page, `role` in the header (TSX)
//     @arkzen:ext:content:<name>     many   content script, `matches` in the header
//     @arkzen:ext:background         once   service worker (TS)
//     @arkzen:ext:script:<name>      many   shared TS module
//
// Opt-in: a Tatemono with no ext block gets no `ext` field. This parser reads the
// structure only (tags, names, YAML, bodies). The contracts live in validator.ts.
// ─────────────────────────────────────────────

interface ExtBlockSpec {
  kind:  'code' | 'yaml'
  named: boolean
}

const EXT_BLOCK_SPECS: Readonly<Record<string, ExtBlockSpec>> = {
  project:    { kind: 'yaml', named: false },
  popup:      { kind: 'code', named: false },
  sidepanel:  { kind: 'code', named: false },
  page:       { kind: 'code', named: true  },
  content:    { kind: 'code', named: true  },
  background: { kind: 'code', named: false },
  script:     { kind: 'code', named: true  },
  commands:   { kind: 'yaml', named: false },
  menus:      { kind: 'yaml', named: false },
  rules:      { kind: 'yaml', named: false },
  locale:     { kind: 'yaml', named: true  },
  export:     { kind: 'yaml', named: false },
}

const EXT_CODE_TAGS = Object.keys(EXT_BLOCK_SPECS).filter(k => EXT_BLOCK_SPECS[k].kind === 'code').map(k => `ext:${k}`)
const EXT_YAML_TAGS = Object.keys(EXT_BLOCK_SPECS).filter(k => EXT_BLOCK_SPECS[k].kind === 'yaml').map(k => `ext:${k}`)

function parseExt(content: string): ArkzenExt | undefined {
  // Marker searches run on a copy with template literal text blanked out (same length),
  // so a marker inside a demo string is not read as a block. Slices use the original.
  const safe = stripTemplateLiterals(content)

  // Opening tags only. A closer such as "ext:popup:end" matches with name "end" and is skipped;
  // a named closer such as "ext:page:home:end" does not match at all (":" follows the name).
  const openerRe = /^[ \t]*\/\*[ \t]*@arkzen:ext:([A-Za-z0-9_-]+)(?::([A-Za-z0-9_-]+))?(?=\s|\*\/)/gm

  const ext: ArkzenExt = { pages: [], contents: [], scripts: [], locales: [] }
  const seenOnce = new Set<string>()
  let found = false

  const loadYaml = (marker: string, text: string): unknown => {
    if (!text.trim()) return undefined
    try {
      return yaml.load(text)
    } catch (e) {
      const why = e instanceof Error ? e.message.split('\n')[0] : String(e)
      throw new Error(`[Arkzen Parser] @arkzen:${marker} has invalid YAML: ${why}`)
    }
  }

  for (const m of safe.matchAll(openerRe)) {
    const base = m[1]
    const name = m[2]
    if (name === 'end') continue

    if (!Object.prototype.hasOwnProperty.call(EXT_BLOCK_SPECS, base)) {
      throw new Error(
        `[Arkzen Parser] Unknown extension block @arkzen:ext:${base}. ` +
        `Known blocks: ${Object.keys(EXT_BLOCK_SPECS).map(k => `ext:${k}`).join(', ')}`
      )
    }
    const spec = EXT_BLOCK_SPECS[base]
    if (spec.named && !name) {
      throw new Error(`[Arkzen Parser] @arkzen:ext:${base} needs a name: write @arkzen:ext:${base}:<name>`)
    }
    if (!spec.named && name) {
      throw new Error(`[Arkzen Parser] @arkzen:ext:${base} takes no name (found "${name}")`)
    }
    if (!spec.named) {
      if (seenOnce.has(base)) {
        throw new Error(`[Arkzen Parser] Only one @arkzen:ext:${base} block is allowed per Tatemono`)
      }
      seenOnce.add(base)
    }
    found = true

    const marker  = name ? `ext:${base}:${name}` : `ext:${base}`
    const openIdx = (m.index ?? 0) + m[0].indexOf('/*')
    const openEnd = findOpeningCommentEnd(safe, openIdx, openIdx + 2)
    if (openEnd === -1) {
      throw new Error(`[Arkzen Parser] @arkzen:${marker} opening comment is never closed with */`)
    }

    // The YAML header is everything between the opener line and the closing */.
    const firstBreak = safe.indexOf('\n', openIdx)
    const inline     = firstBreak === -1 || openEnd < firstBreak
    const headerText = inline ? '' : content.slice(firstBreak + 1, openEnd)

    if (spec.kind === 'yaml') {
      const block: ArkzenExtYamlBlock = {
        data:  loadYaml(marker, headerText) ?? {},
        start: openIdx,
        end:   openEnd + 2,
      }
      if (base === 'project')  ext.project  = block
      if (base === 'commands') ext.commands = block
      if (base === 'menus')    ext.menus    = block
      if (base === 'rules')    ext.rules    = block
      if (base === 'export')   ext.export   = block
      if (base === 'locale')   ext.locales.push({ ...block, name: name as string })
      continue
    }

    const header = loadYaml(marker, headerText) ?? {}
    if (typeof header !== 'object' || header === null || Array.isArray(header)) {
      throw new Error(`[Arkzen Parser] @arkzen:${marker} header must be a YAML mapping`)
    }
    const closeMarker = `/* @arkzen:${marker}:end */`
    const closeIdx    = safe.indexOf(closeMarker, openEnd)
    if (closeIdx === -1) {
      throw new Error(`[Arkzen Parser] @arkzen:${marker} is missing its closing ${closeMarker}`)
    }
    const block: ArkzenExtCodeBlock = {
      header: header as Record<string, unknown>,
      raw:    content.slice(openEnd + 2, closeIdx).trim(),
      start:  openIdx,
      end:    closeIdx + closeMarker.length,
    }
    if (base === 'popup')      ext.popup      = block
    if (base === 'sidepanel')  ext.sidepanel  = block
    if (base === 'background') ext.background = block
    if (base === 'page')       ext.pages.push({ ...block, name: name as string })
    if (base === 'content')    ext.contents.push({ ...block, name: name as string })
    if (base === 'script')     ext.scripts.push({ ...block, name: name as string })
  }

  return found ? ext : undefined
}

// ─────────────────────────────────────────────
// TERMINAL BLOCKS - v19.0
//
// A tatemono can describe a command-line tool or a terminal UI with the `term` family:
//
//   YAML-only (Shape A: bare */ closes the comment, no :end)
//     @arkzen:term:project             once   identity, mode (cli|tui|hybrid), runtimes, entry
//     @arkzen:term:runtime:<lang>      many   per-language framework and dependencies
//     @arkzen:term:config              once   config file, env prefix, defaults
//     @arkzen:term:theme               once   palette, roles, border style
//     @arkzen:term:keymap[:<name>]     many   key bindings (the name is optional)
//     @arkzen:term:command:<name>      many   subcommand (a dotted name is a nested subcommand)
//     @arkzen:term:prompt:<name>       many   interactive question flow
//     @arkzen:term:screen:<name>       many   TUI screen: layout and panes
//     @arkzen:term:data:<name>         many   record schema for a TUI or CLI
//     @arkzen:term:loop:<name>         many   real-time game loop settings
//     @arkzen:term:assets              once   files and templates bundled into the tool
//     @arkzen:term:export              once   platforms, formats, completions
//
//   Code blocks (:end required). Shape B when a YAML header is needed, Shape C when it is not.
//     @arkzen:term:handler:<lang>:<name>   many   command body
//     @arkzen:term:view:<lang>:<name>      many   custom screen, widget or loop code
//     @arkzen:term:script:<lang>:<name>    many   shared module
//     @arkzen:term:test:<lang>:<name>      many   test file
//     @arkzen:term:readme                  once   README body (markdown)
//
// <lang> is one of ts, py, rs, go, java, cs, php. A command name may contain dots
// (db.migrate). Opt-in: a Tatemono with no term block gets no `term` field. This parser
// reads the structure only (tags, names, languages, YAML, bodies). The contracts live in
// validator.ts.
// ─────────────────────────────────────────────

const TERM_LANGS = ['ts', 'py', 'rs', 'go', 'java', 'cs', 'php'] as const

type TermArgs = 'none' | 'name' | 'optname' | 'lang' | 'langname'

interface TermBlockSpec {
  kind: 'code' | 'yaml'
  args: TermArgs
}

const TERM_BLOCK_SPECS: Readonly<Record<string, TermBlockSpec>> = {
  project:  { kind: 'yaml', args: 'none'     },
  runtime:  { kind: 'yaml', args: 'lang'     },
  config:   { kind: 'yaml', args: 'none'     },
  theme:    { kind: 'yaml', args: 'none'     },
  keymap:   { kind: 'yaml', args: 'optname'  },
  command:  { kind: 'yaml', args: 'name'     },
  prompt:   { kind: 'yaml', args: 'name'     },
  screen:   { kind: 'yaml', args: 'name'     },
  data:     { kind: 'yaml', args: 'name'     },
  loop:     { kind: 'yaml', args: 'name'     },
  assets:   { kind: 'yaml', args: 'none'     },
  export:   { kind: 'yaml', args: 'none'     },
  handler:  { kind: 'code', args: 'langname' },
  view:     { kind: 'code', args: 'langname' },
  script:   { kind: 'code', args: 'langname' },
  test:     { kind: 'code', args: 'langname' },
  readme:   { kind: 'code', args: 'none'     },
}

const TERM_CODE_TAGS = Object.keys(TERM_BLOCK_SPECS).filter(k => TERM_BLOCK_SPECS[k].kind === 'code').map(k => `term:${k}`)
const TERM_YAML_TAGS = Object.keys(TERM_BLOCK_SPECS).filter(k => TERM_BLOCK_SPECS[k].kind === 'yaml').map(k => `term:${k}`)

// How many ":"-separated parts follow the block name: [min, max].
const TERM_ARITY: Readonly<Record<TermArgs, readonly [number, number]>> = {
  none: [0, 0], name: [1, 1], optname: [0, 1], lang: [1, 1], langname: [2, 2],
}

const TERM_SHAPE_HINT: Readonly<Record<TermArgs, string>> = {
  none: '', name: ':<name>', optname: '[:<name>]', lang: ':<lang>', langname: ':<lang>:<name>',
}

function parseTerm(content: string): ArkzenTerm | undefined {
  // Marker searches run on a copy with template literal text blanked out (same length),
  // so a marker inside a demo string is not read as a block. Slices use the original.
  const safe = stripTemplateLiterals(content)

  // Opening tags only. Parts after the block name are captured together, so one pattern
  // reads term:command:db.migrate and term:handler:ts:db.migrate alike. A closer such as
  // "term:handler:ts:add:end" has one more part than its opener and is skipped below.
  const openerRe = /^[ \t]*\/\*[ \t]*@arkzen:term:([A-Za-z0-9_-]+)((?::[A-Za-z0-9_.-]+)*)(?=\s|\*\/)/gm

  const term: ArkzenTerm = {
    runtimes: [], keymaps: [], commands: [], prompts: [], screens: [], data: [], loops: [],
    handlers: [], views: [], scripts: [], tests: [],
  }
  const seenOnce = new Set<string>()
  let found = false

  const loadYaml = (marker: string, text: string): unknown => {
    if (!text.trim()) return undefined
    try {
      return yaml.load(text)
    } catch (e) {
      const why = e instanceof Error ? e.message.split('\n')[0] : String(e)
      throw new Error(`[Arkzen Parser] @arkzen:${marker} has invalid YAML: ${why}`)
    }
  }

  for (const m of safe.matchAll(openerRe)) {
    const base = m[1]
    const segs = m[2] ? m[2].slice(1).split(':') : []

    if (!Object.prototype.hasOwnProperty.call(TERM_BLOCK_SPECS, base)) {
      throw new Error(
        `[Arkzen Parser] Unknown terminal block @arkzen:term:${base}. ` +
        `Known blocks: ${Object.keys(TERM_BLOCK_SPECS).map(k => `term:${k}`).join(', ')}`
      )
    }
    const spec = TERM_BLOCK_SPECS[base]
    const [minArgs, maxArgs] = TERM_ARITY[spec.args]
    const hint = `@arkzen:term:${base}${TERM_SHAPE_HINT[spec.args]}`

    // Only code blocks have a closer. It is the opener's tag plus ":end".
    if (spec.kind === 'code' && segs.length === maxArgs + 1 && segs[segs.length - 1] === 'end') continue

    if (segs.length < minArgs) throw new Error(`[Arkzen Parser] ${hint} is incomplete: write ${hint}`)
    if (segs.length > maxArgs) {
      throw new Error(
        maxArgs === 0
          ? `[Arkzen Parser] @arkzen:term:${base} takes no name (found "${segs.join(':')}")`
          : `[Arkzen Parser] @arkzen:term:${base}:${segs.join(':')} has too many parts: write ${hint}`
      )
    }

    let lang: string | undefined
    let name: string | undefined
    if (spec.args === 'lang' || spec.args === 'langname') {
      lang = segs[0]
      if (!(TERM_LANGS as readonly string[]).includes(lang)) {
        throw new Error(`[Arkzen Parser] @arkzen:term:${base}:${segs.join(':')} has unknown language "${lang}". Use one of: ${TERM_LANGS.join(', ')}`)
      }
      if (spec.args === 'langname') name = segs[1]
    } else if (spec.args === 'name' || spec.args === 'optname') {
      name = segs[0]
    }

    if (spec.args === 'none' || (spec.args === 'optname' && name === undefined)) {
      const onceKey = `${base}:`
      if (seenOnce.has(onceKey)) {
        throw new Error(`[Arkzen Parser] Only one ${spec.args === 'none' ? `@arkzen:term:${base}` : `unnamed @arkzen:term:${base}`} block is allowed per Tatemono`)
      }
      seenOnce.add(onceKey)
    }
    found = true

    const marker  = segs.length ? `term:${base}:${segs.join(':')}` : `term:${base}`
    const openIdx = (m.index ?? 0) + m[0].indexOf('/*')
    const openEnd = findOpeningCommentEnd(safe, openIdx, openIdx + 2)
    if (openEnd === -1) {
      throw new Error(`[Arkzen Parser] @arkzen:${marker} opening comment is never closed with */`)
    }

    // The YAML header is everything between the opener line and the closing */.
    const firstBreak = safe.indexOf('\n', openIdx)
    const inline     = firstBreak === -1 || openEnd < firstBreak
    const headerText = inline ? '' : content.slice(firstBreak + 1, openEnd)

    if (spec.kind === 'yaml') {
      const block: ArkzenTermYamlBlock = {
        data:  loadYaml(marker, headerText) ?? {},
        start: openIdx,
        end:   openEnd + 2,
      }
      if (base === 'project') term.project = block
      if (base === 'config')  term.config  = block
      if (base === 'theme')   term.theme   = block
      if (base === 'assets')  term.assets  = block
      if (base === 'export')  term.export  = block
      if (base === 'runtime') term.runtimes.push({ ...block, lang: lang as string })
      if (base === 'keymap')  term.keymaps.push(name === undefined ? { ...block } : { ...block, name })
      if (base === 'command') term.commands.push({ ...block, name: name as string })
      if (base === 'prompt')  term.prompts.push({ ...block, name: name as string })
      if (base === 'screen')  term.screens.push({ ...block, name: name as string })
      if (base === 'data')    term.data.push({ ...block, name: name as string })
      if (base === 'loop')    term.loops.push({ ...block, name: name as string })
      continue
    }

    const header = loadYaml(marker, headerText) ?? {}
    if (typeof header !== 'object' || header === null || Array.isArray(header)) {
      throw new Error(`[Arkzen Parser] @arkzen:${marker} header must be a YAML mapping`)
    }
    const closeMarker = `/* @arkzen:${marker}:end */`
    const closeIdx    = safe.indexOf(closeMarker, openEnd)
    if (closeIdx === -1) {
      throw new Error(`[Arkzen Parser] @arkzen:${marker} is missing its closing ${closeMarker}`)
    }
    const block: ArkzenTermCodeBlock = {
      header: header as Record<string, unknown>,
      raw:    content.slice(openEnd + 2, closeIdx).trim(),
      start:  openIdx,
      end:    closeIdx + closeMarker.length,
    }
    if (base === 'readme') { term.readme = block; continue }
    const langBlock: ArkzenTermLangCodeBlock = { ...block, lang: lang as string, name: name as string }
    if (base === 'handler') term.handlers.push(langBlock)
    if (base === 'view')    term.views.push(langBlock)
    if (base === 'script')  term.scripts.push(langBlock)
    if (base === 'test')    term.tests.push(langBlock)
  }

  return found ? term : undefined
}

// ─────────────────────────────────────────────
// OPERATING SYSTEM BLOCKS - v20.0
//
// A tatemono can describe a kernel, an operating system, a bootloader, firmware, a driver
// or a distribution with the `os` family:
//
//   YAML-only (Shape A: bare */ closes the comment, no :end)
//     @arkzen:os:project[:<id>]      many   identity, kind, architectures (the id is optional)
//     @arkzen:os:target:<arch>       many   toolchain target per architecture
//     @arkzen:os:config              once   kernel feature flags and constants
//     @arkzen:os:boot                once   firmware, loader, boot requests
//     @arkzen:os:memory              once   memory managers, regions, heap
//     @arkzen:os:interrupts          once   exceptions, IRQ map, controller
//     @arkzen:os:scheduler           once   scheduling policy
//     @arkzen:os:syscall:<name>      many   syscall number, arguments, returns
//     @arkzen:os:driver:<name>       many   driver declaration (in-OS or host-OS)
//     @arkzen:os:fs                  once   filesystem and mounts
//     @arkzen:os:userland:<name>     many   userland program declaration
//     @arkzen:os:shell               once   built-in shell settings
//     @arkzen:os:image               once   output images and partition layout
//     @arkzen:os:run                 once   emulator run configuration
//     @arkzen:os:test:<name>         many   boot or unit test expectations
//     @arkzen:os:assets              once   files bundled into the image or kernel
//     @arkzen:os:distro              once   distribution build configuration
//     @arkzen:os:board               once   microcontroller board and peripherals
//
//   Code blocks (:end required). Shape B when a YAML header is needed, Shape C when it is not.
//     @arkzen:os:source:<lang>:<name>   many   one source file in that language
//     @arkzen:os:readme                 once   README body (markdown)
//
// <lang> is one of rs, c, asm, go, cpp. <arch> is validated in validator.ts. Opt-in: a
// Tatemono with no os block gets no `os` field. This parser reads the structure only
// (tags, names, languages, YAML, bodies). The contracts live in validator.ts.
// ─────────────────────────────────────────────

const OS_LANGS = ['rs', 'c', 'asm', 'go', 'cpp'] as const

type OsArgs = 'none' | 'name' | 'optname' | 'langname'

interface OsBlockSpec {
  kind: 'code' | 'yaml'
  args: OsArgs
}

const OS_BLOCK_SPECS: Readonly<Record<string, OsBlockSpec>> = {
  project:    { kind: 'yaml', args: 'optname'  },
  target:     { kind: 'yaml', args: 'name'     },
  config:     { kind: 'yaml', args: 'none'     },
  boot:       { kind: 'yaml', args: 'none'     },
  memory:     { kind: 'yaml', args: 'none'     },
  interrupts: { kind: 'yaml', args: 'none'     },
  scheduler:  { kind: 'yaml', args: 'none'     },
  syscall:    { kind: 'yaml', args: 'name'     },
  driver:     { kind: 'yaml', args: 'name'     },
  fs:         { kind: 'yaml', args: 'none'     },
  userland:   { kind: 'yaml', args: 'name'     },
  shell:      { kind: 'yaml', args: 'none'     },
  image:      { kind: 'yaml', args: 'none'     },
  run:        { kind: 'yaml', args: 'none'     },
  test:       { kind: 'yaml', args: 'name'     },
  assets:     { kind: 'yaml', args: 'none'     },
  distro:     { kind: 'yaml', args: 'none'     },
  board:      { kind: 'yaml', args: 'none'     },
  source:     { kind: 'code', args: 'langname' },
  readme:     { kind: 'code', args: 'none'     },
}

const OS_CODE_TAGS = Object.keys(OS_BLOCK_SPECS).filter(k => OS_BLOCK_SPECS[k].kind === 'code').map(k => `os:${k}`)
const OS_YAML_TAGS = Object.keys(OS_BLOCK_SPECS).filter(k => OS_BLOCK_SPECS[k].kind === 'yaml').map(k => `os:${k}`)

// How many ":"-separated parts follow the block name: [min, max].
const OS_ARITY: Readonly<Record<OsArgs, readonly [number, number]>> = {
  none: [0, 0], name: [1, 1], optname: [0, 1], langname: [2, 2],
}

const OS_SHAPE_HINT: Readonly<Record<OsArgs, string>> = {
  none: '', name: ':<name>', optname: '[:<id>]', langname: ':<lang>:<name>',
}

function parseOs(content: string): ArkzenOs | undefined {
  // Marker searches run on a copy with template literal text blanked out (same length),
  // so a marker inside a demo string is not read as a block. Slices use the original.
  const safe = stripTemplateLiterals(content)

  // Opening tags only. Parts after the block name are captured together. A closer such as
  // "os:source:rs:main:end" has one more part than its opener and is skipped below.
  const openerRe = /^[ \t]*\/\*[ \t]*@arkzen:os:([A-Za-z0-9_-]+)((?::[A-Za-z0-9_.-]+)*)(?=\s|\*\/)/gm

  const os: ArkzenOs = {
    projects: [], targets: [], syscalls: [], drivers: [], userland: [], tests: [], sources: [],
  }
  const seenOnce = new Set<string>()
  let found = false

  const loadYaml = (marker: string, text: string): unknown => {
    if (!text.trim()) return undefined
    try {
      return yaml.load(text)
    } catch (e) {
      const why = e instanceof Error ? e.message.split('\n')[0] : String(e)
      throw new Error(`[Arkzen Parser] @arkzen:${marker} has invalid YAML: ${why}`)
    }
  }

  for (const m of safe.matchAll(openerRe)) {
    const base = m[1]
    const segs = m[2] ? m[2].slice(1).split(':') : []

    if (!Object.prototype.hasOwnProperty.call(OS_BLOCK_SPECS, base)) {
      throw new Error(
        `[Arkzen Parser] Unknown operating system block @arkzen:os:${base}. ` +
        `Known blocks: ${Object.keys(OS_BLOCK_SPECS).map(k => `os:${k}`).join(', ')}`
      )
    }
    const spec = OS_BLOCK_SPECS[base]
    const [minArgs, maxArgs] = OS_ARITY[spec.args]
    const hint = `@arkzen:os:${base}${OS_SHAPE_HINT[spec.args]}`

    // Only code blocks have a closer. It is the opener's tag plus ":end".
    if (spec.kind === 'code' && segs.length === maxArgs + 1 && segs[segs.length - 1] === 'end') continue

    if (segs.length < minArgs) throw new Error(`[Arkzen Parser] ${hint} is incomplete: write ${hint}`)
    if (segs.length > maxArgs) {
      throw new Error(
        maxArgs === 0
          ? `[Arkzen Parser] @arkzen:os:${base} takes no name (found "${segs.join(':')}")`
          : `[Arkzen Parser] @arkzen:os:${base}:${segs.join(':')} has too many parts: write ${hint}`
      )
    }

    let lang: string | undefined
    let name: string | undefined
    if (spec.args === 'langname') {
      lang = segs[0]
      if (!(OS_LANGS as readonly string[]).includes(lang)) {
        throw new Error(`[Arkzen Parser] @arkzen:os:${base}:${segs.join(':')} has unknown language "${lang}". Use one of: ${OS_LANGS.join(', ')}`)
      }
      name = segs[1]
    } else if (spec.args === 'name' || spec.args === 'optname') {
      name = segs[0]
    }

    if (spec.args === 'none' || (spec.args === 'optname' && name === undefined)) {
      const onceKey = `${base}:`
      if (seenOnce.has(onceKey)) {
        throw new Error(`[Arkzen Parser] Only one ${spec.args === 'none' ? `@arkzen:os:${base}` : `unnamed @arkzen:os:${base}`} block is allowed per Tatemono`)
      }
      seenOnce.add(onceKey)
    }
    found = true

    const marker  = segs.length ? `os:${base}:${segs.join(':')}` : `os:${base}`
    const openIdx = (m.index ?? 0) + m[0].indexOf('/*')
    const openEnd = findOpeningCommentEnd(safe, openIdx, openIdx + 2)
    if (openEnd === -1) {
      throw new Error(`[Arkzen Parser] @arkzen:${marker} opening comment is never closed with */`)
    }

    // The YAML header is everything between the opener line and the closing */.
    const firstBreak = safe.indexOf('\n', openIdx)
    const inline     = firstBreak === -1 || openEnd < firstBreak
    const headerText = inline ? '' : content.slice(firstBreak + 1, openEnd)

    if (spec.kind === 'yaml') {
      const block: ArkzenOsYamlBlock = {
        data:  loadYaml(marker, headerText) ?? {},
        start: openIdx,
        end:   openEnd + 2,
      }
      if (base === 'config')     os.config     = block
      if (base === 'boot')       os.boot       = block
      if (base === 'memory')     os.memory     = block
      if (base === 'interrupts') os.interrupts = block
      if (base === 'scheduler')  os.scheduler  = block
      if (base === 'fs')         os.fs         = block
      if (base === 'shell')      os.shell      = block
      if (base === 'image')      os.image      = block
      if (base === 'run')        os.run        = block
      if (base === 'assets')     os.assets     = block
      if (base === 'distro')     os.distro     = block
      if (base === 'board')      os.board      = block
      if (base === 'project') {
        if (name !== undefined && os.projects.some(p => p.name === name)) {
          throw new Error(`[Arkzen Parser] Duplicate @arkzen:os:project:${name}`)
        }
        os.projects.push(name === undefined ? { ...block } : { ...block, name })
      }
      if (base === 'target')   os.targets.push({ ...block, name: name as string })
      if (base === 'syscall')  os.syscalls.push({ ...block, name: name as string })
      if (base === 'driver')   os.drivers.push({ ...block, name: name as string })
      if (base === 'userland') os.userland.push({ ...block, name: name as string })
      if (base === 'test')     os.tests.push({ ...block, name: name as string })
      continue
    }

    const header = loadYaml(marker, headerText) ?? {}
    if (typeof header !== 'object' || header === null || Array.isArray(header)) {
      throw new Error(`[Arkzen Parser] @arkzen:${marker} header must be a YAML mapping`)
    }
    const closeMarker = `/* @arkzen:${marker}:end */`
    const closeIdx    = safe.indexOf(closeMarker, openEnd)
    if (closeIdx === -1) {
      throw new Error(`[Arkzen Parser] @arkzen:${marker} is missing its closing ${closeMarker}`)
    }
    const block: ArkzenOsCodeBlock = {
      header: header as Record<string, unknown>,
      raw:    content.slice(openEnd + 2, closeIdx).trim(),
      start:  openIdx,
      end:    closeIdx + closeMarker.length,
    }
    if (base === 'readme') { os.readme = block; continue }
    const sourceBlock: ArkzenOsSourceBlock = { ...block, lang: lang as string, name: name as string }
    os.sources.push(sourceBlock)
  }

  return found ? os : undefined
}

// ─────────────────────────────────────────────
// PACKAGE BLOCKS - v18.0
//
// A tatemono can describe a reusable package with the `pkg` family:
//
//   YAML-only (Shape A: bare */ closes the comment, no :end)
//     @arkzen:pkg:project[:id]        identity: name, version, kind, license, targets
//     @arkzen:pkg:target:<registry>[:id]   registry-specific manifest fields
//     @arkzen:pkg:exports[:id]        public surface: entries, formats, bin
//     @arkzen:pkg:build[:id]          build tool and options
//     @arkzen:pkg:verify[:id]         verification checks
//     @arkzen:pkg:sdk[:id]            derived API client
//     @arkzen:pkg:types[:id]          derived type definitions
//     @arkzen:pkg:validators[:id]     derived validators
//     @arkzen:pkg:openapi[:id]        OpenAPI spec as a package
//     @arkzen:pkg:backend[:id]        installable backend module
//     @arkzen:pkg:assets[:id]         bundled assets
//     @arkzen:pkg:template[:id]       starter / scaffolder
//     @arkzen:pkg:plugin[:id]         host-tool plugin settings
//
//   Code blocks (:end required; Shape B with a YAML header, Shape C without)
//     @arkzen:pkg:source:<lang>:<name>   one source file, written verbatim
//     @arkzen:pkg:test:<lang>:<name>     one test file
//     @arkzen:pkg:readme[:id]            README markdown body
//
// Opt-in: a Tatemono with no pkg block gets no `pkg` field. This parser reads the
// structure only (tags, names, YAML, bodies). The contracts live in validator.ts.
// ─────────────────────────────────────────────

type PkgShape = 'id' | 'target' | 'langname'

interface PkgBlockSpec {
  kind:  'code' | 'yaml'
  shape: PkgShape          // id: 0 or 1 segment, target: registry + optional id, langname: <lang>:<name>
}

const PKG_BLOCK_SPECS: Readonly<Record<string, PkgBlockSpec>> = {
  project:    { kind: 'yaml', shape: 'id' },
  target:     { kind: 'yaml', shape: 'target' },
  exports:    { kind: 'yaml', shape: 'id' },
  build:      { kind: 'yaml', shape: 'id' },
  verify:     { kind: 'yaml', shape: 'id' },
  sdk:        { kind: 'yaml', shape: 'id' },
  types:      { kind: 'yaml', shape: 'id' },
  validators: { kind: 'yaml', shape: 'id' },
  openapi:    { kind: 'yaml', shape: 'id' },
  backend:    { kind: 'yaml', shape: 'id' },
  assets:     { kind: 'yaml', shape: 'id' },
  template:   { kind: 'yaml', shape: 'id' },
  plugin:     { kind: 'yaml', shape: 'id' },
  source:     { kind: 'code', shape: 'langname' },
  test:       { kind: 'code', shape: 'langname' },
  readme:     { kind: 'code', shape: 'id' },
}

const PKG_CODE_TAGS = Object.keys(PKG_BLOCK_SPECS).filter(k => PKG_BLOCK_SPECS[k].kind === 'code').map(k => `pkg:${k}`)
const PKG_YAML_TAGS = Object.keys(PKG_BLOCK_SPECS).filter(k => PKG_BLOCK_SPECS[k].kind === 'yaml').map(k => `pkg:${k}`)

function parsePkg(content: string): ArkzenPkg | undefined {
  // Marker searches run on a copy with template literal text blanked out (same length),
  // so a marker inside a demo string is not read as a block. Slices use the original.
  const safe = stripTemplateLiterals(content)

  // Opening tags only. Segments after the block name are captured together; a closer
  // such as "pkg:source:ts:index:end" ends in an "end" segment and is skipped.
  const openerRe = /^[ \t]*\/\*[ \t]*@arkzen:pkg:([A-Za-z0-9_-]+)((?::[A-Za-z0-9_-]+)*)(?=\s|\*\/)/gm

  const pkg: ArkzenPkg = { blocks: [] }
  const seen = new Set<string>()

  const loadYaml = (marker: string, text: string): unknown => {
    if (!text.trim()) return undefined
    try {
      return yaml.load(text)
    } catch (e) {
      const why = e instanceof Error ? e.message.split('\n')[0] : String(e)
      throw new Error(`[Arkzen Parser] @arkzen:${marker} has invalid YAML: ${why}`)
    }
  }

  for (const m of safe.matchAll(openerRe)) {
    const base = m[1]
    const segs = m[2] ? m[2].slice(1).split(':') : []
    if (segs[segs.length - 1] === 'end') continue

    if (!Object.prototype.hasOwnProperty.call(PKG_BLOCK_SPECS, base)) {
      throw new Error(
        `[Arkzen Parser] Unknown package block @arkzen:pkg:${base}. ` +
        `Known blocks: ${Object.keys(PKG_BLOCK_SPECS).map(k => `pkg:${k}`).join(', ')}`
      )
    }
    const spec = PKG_BLOCK_SPECS[base]
    const marker = ['pkg', base, ...segs].join(':')

    const entry: ArkzenPkgBlock = { kind: base, marker, start: 0, end: 0 }
    if (spec.shape === 'id') {
      if (segs.length > 1) {
        throw new Error(`[Arkzen Parser] @arkzen:${marker}: write @arkzen:pkg:${base} or @arkzen:pkg:${base}:<package-id>`)
      }
      if (segs[0] !== undefined) entry.id = segs[0]
    } else if (spec.shape === 'target') {
      if (segs.length < 1 || segs.length > 2) {
        throw new Error(`[Arkzen Parser] @arkzen:${marker}: write @arkzen:pkg:target:<registry> or @arkzen:pkg:target:<registry>:<package-id>`)
      }
      entry.registry = segs[0]
      if (segs[1] !== undefined) entry.id = segs[1]
    } else {
      if (segs.length !== 2) {
        throw new Error(`[Arkzen Parser] @arkzen:${marker}: write @arkzen:pkg:${base}:<lang>:<name>`)
      }
      entry.lang = segs[0]
      entry.name = segs[1]
    }
    if (entry.id === 'end') {
      throw new Error(`[Arkzen Parser] @arkzen:${marker}: "end" cannot be a package id`)
    }
    if (seen.has(marker)) {
      throw new Error(`[Arkzen Parser] Duplicate @arkzen:${marker} block`)
    }
    seen.add(marker)

    const openIdx = (m.index ?? 0) + m[0].indexOf('/*')
    const openEnd = findOpeningCommentEnd(safe, openIdx, openIdx + 2)
    if (openEnd === -1) {
      throw new Error(`[Arkzen Parser] @arkzen:${marker} opening comment is never closed with */`)
    }

    // The YAML header is everything between the opener line and the closing */.
    const firstBreak = safe.indexOf('\n', openIdx)
    const inline     = firstBreak === -1 || openEnd < firstBreak
    const headerText = inline ? '' : content.slice(firstBreak + 1, openEnd)

    if (spec.kind === 'yaml') {
      entry.data  = loadYaml(marker, headerText) ?? {}
      entry.start = openIdx
      entry.end   = openEnd + 2
      pkg.blocks.push(entry)
      continue
    }

    const header = loadYaml(marker, headerText) ?? {}
    if (typeof header !== 'object' || header === null || Array.isArray(header)) {
      throw new Error(`[Arkzen Parser] @arkzen:${marker} header must be a YAML mapping`)
    }
    const closeMarker = `/* @arkzen:${marker}:end */`
    const closeIdx    = safe.indexOf(closeMarker, openEnd)
    if (closeIdx === -1) {
      throw new Error(`[Arkzen Parser] @arkzen:${marker} is missing its closing ${closeMarker}`)
    }
    entry.header = header as Record<string, unknown>
    entry.raw    = content.slice(openEnd + 2, closeIdx).trim()
    entry.start  = openIdx
    entry.end    = closeIdx + closeMarker.length
    pkg.blocks.push(entry)
  }

  return pkg.blocks.length > 0 ? pkg : undefined
}

// ─────────────────────────────────────────────
// NATIVE IMPORT LINE EXTRACTOR — v10.3
//
// Strips the @arkzen:import:expo or @arkzen:import:rn line from a block's
// raw content and re-embeds it as a leading resolved-import marker so each
// stack's builder can detect it without needing a new type field yet.
//
// DSL blocks that carry an embedded import line (the + in the plan table):
//   @arkzen:native:page:name        (Expo + Bare RN only — NOT Lynx)
//   @arkzen:native:layout:name      (Expo + Bare RN only)
//   @arkzen:native:components:name  (Expo + Bare RN only)
//   @arkzen:native:error:404        (Expo + Bare RN only)
//   @arkzen:native:error:500        (Expo + Bare RN only)
//
// Lynx variants (@arkzen:native:page:lynx:name etc.) are self-contained
// and never carry an import line — they are parsed separately.
//
// The resolved marker format:
//   /* @arkzen:resolved:import expo */   ← Expo
//   /* @arkzen:resolved:import rn */     ← Bare React Native
// ─────────────────────────────────────────────

// ─────────────────────────────────────────────
// NATIVE IMPORT LINE EXTRACTOR — v10.3 / v10.5
//
// v10.5: @arkzen:import:expo and @arkzen:import:rn are now proper open+close
// blocks (with :end tags), not self-closing inline markers.
//
// DSL format (inside a page/layout/component/error block body):
//   /* @arkzen:import:expo */
//   ...expo-targeted code...
//   /* @arkzen:import:expo:end */
//
//   /* @arkzen:import:rn */
//   ...rn-targeted code...
//   /* @arkzen:import:rn:end */
//
// v10.6: a single DSL block may legitimately contain MULTIPLE expo/rn
// sub-block pairs side by side (e.g. one pair for imports, another pair
// wrapping the actual component/handler) — this is intentional dual-target
// authoring from one tatemono source, not a duplicate. Since this exact
// file is byte-for-byte synced (see shared-sync.ts) into every stack's
// arkzen/core/, it cannot hardcode which target it's resolving for — it
// must detect its own stack the same way shared-sync.ts does, via the
// folder name under engine/frontend/ it's currently running in
// (process.cwd() at build time is that stack's directory).
//
// Resolution: keep every sub-block matching THIS stack's target (strip
// just its markers), and fully delete (markers + body) every sub-block
// matching the other target. Stacks with no native target (lynx, web
// stacks) never see these markers in their own DSL content, so this is a
// no-op for them.
//
// Self-closing form (v10.3 legacy, no :end) is still accepted as fallback
// so old tatemonos don't break before migration.
// ─────────────────────────────────────────────

function detectNativeTarget(): 'expo' | 'rn' | null {
  const stackName = path.basename(process.cwd())
  if (stackName === 'expo')         return 'expo'
  if (stackName === 'react-native') return 'rn'
  return null
}

function extractNativeImportLine(raw: string): { cleanRaw: string; importStack: 'expo' | 'rn' | null } {
  const target = detectNativeTarget()

  // Legacy self-closing fallback / non-native stacks: no open+close pair detection possible,
  // leave content untouched (old behavior preserved for stacks without a native target).
  if (!target) return { cleanRaw: raw, importStack: null }

  const blockRe = /\/\*\s*@arkzen:import:(expo|rn)\s*\*\/([\s\S]*?)\/\*\s*@arkzen:import:\1:end\s*\*\//g

  let found: 'expo' | 'rn' | null = null
  const cleanRaw = raw.replace(blockRe, (_match, stack: 'expo' | 'rn', body: string) => {
    if (stack !== target) return '' // discard the other target's block entirely
    found = target
    return body.trim()
  }).trim()

  if (!found) return { cleanRaw: raw, importStack: null }
  return { cleanRaw: `/* @arkzen:resolved:import ${target} */\n${cleanRaw}`, importStack: found }
}

function parseAllNativeComponents(content: string): ArkzenSection[] {
  const sections = extractAllNamedSections(content, 'native:components')
  return sections.map(section => {
    const { cleanRaw } = extractNativeImportLine(section.raw)
    return { ...section, raw: cleanRaw }
  })
}

function parseAllNativeLayouts(content: string): ArkzenSection[] {
  const currentTarget = detectNativeTarget()
  const sections = extractAllNamedSections(content, 'native:layout')
  return sections.flatMap(section => {
    const { cleanRaw, importStack } = extractNativeImportLine(section.raw)
    return !currentTarget || !importStack || importStack === currentTarget
      ? [{ ...section, raw: cleanRaw }]
      : []
  })
}

// v10.6: Global (unnamed) native:style block — @arkzen:native:style
// Mirrors parseGlobalNativeLynxStyle() for the Expo/Bare RN target.
// Content is styles-only (no StyleSheet wrapper); the emitter wraps automatically.
function parseGlobalNativeStyle(content: string): ArkzenSection | undefined {
  return extractSectionWithPosition(content, 'native:style') ?? undefined
}

function parseAllNativeStyles(content: string): ArkzenSection[] {
  return extractAllNamedSections(content, 'native:style')
}

function parseAllNativePages(content: string): ArkzenPage[] {
  const currentTarget = detectNativeTarget()
  const sections = extractAllNamedSections(content, 'native:page').filter(section => {
    const target = section.raw.match(/@arkzen:resolved:import (expo|rn)/)?.[1]
    return !currentTarget || !target || target === currentTarget
  })
  return sections.map(section => {
    // v11.0: layout declaration allows + prefix and chained names
    // e.g. +auth:tab-shell, +guest:app, app, guest, auth
    const layoutMatch = section.raw.match(/\/\* @arkzen:native:page:layout:(\+?[a-zA-Z0-9_-]+(?::[a-zA-Z0-9_-]+)?) \*\//)
    let raw = layoutMatch
      ? section.raw.replace(/\/\* @arkzen:native:page:layout:\+?[a-zA-Z0-9_-]+(?::[a-zA-Z0-9_-]+)? \*\/\n?/, '').trim()
      : section.raw
    // v10.3: extract @arkzen:import:expo / @arkzen:import:rn from block body
    // Expo + Bare RN pages carry an import line; Lynx pages use a separate tag and never appear here
    const { cleanRaw } = extractNativeImportLine(raw)
    raw = cleanRaw
    return {
      name:   section.name!,
      raw,
      layout: layoutMatch?.[1] ?? 'default',
      start:  section.start,
      end:    section.end,
    }
  })
}

// v10.3: Lynx pages — @arkzen:native:page:lynx:name
// Lynx is a separate renderer (not React Native). Its pages, layouts, components,
// and error handlers all live under the :lynx: namespace and are self-contained
// (no embedded import line). Parsed into nativeLynxPages on ParsedTatemono.
function parseAllNativeLynxPages(content: string): ArkzenPage[] {
  const sections = extractAllNamedSections(content, 'native:page:lynx')
  return sections.map(section => {
    const layoutPattern = /\/\* @arkzen:native:page:(?:lynx:)?layout:(\+?[a-zA-Z0-9_-]+(?::[a-zA-Z0-9_-]+)?) \*\//
    const layoutMatch = section.raw.match(layoutPattern)
    const raw = layoutMatch
      ? section.raw.replace(layoutPattern, '').trim()
      : section.raw
    return {
      name:   section.name!,
      raw,
      layout: layoutMatch?.[1] ?? 'default',
      start:  section.start,
      end:    section.end,
    }
  })
}

// v10.3: Lynx layouts — @arkzen:native:layout:lynx:name
// Self-contained, no embedded import line.
function parseAllNativeLynxLayouts(content: string): ArkzenSection[] {
  return extractAllNamedSections(content, 'native:layout:lynx')
}

// v10.3: Lynx components — @arkzen:native:components:lynx:name
// Self-contained, no embedded import line.
function parseAllNativeLynxComponents(content: string): ArkzenSection[] {
  return extractAllNamedSections(content, 'native:components:lynx')
}

// v10.3: Lynx styles — global @arkzen:native:style:lynx and named @arkzen:native:style:lynx:name
// Global variant (no name suffix) is used for Lynx-wide stylesheet injection.
// Named variant scoped per component/page.
function parseGlobalNativeLynxStyle(content: string): ArkzenSection | undefined {
  return extractSectionWithPosition(content, 'native:style:lynx') ?? undefined
}

function parseAllNativeLynxStyles(content: string): ArkzenSection[] {
  return extractAllNamedSections(content, 'native:style:lynx')
}

// v10.3: Lynx error handlers — @arkzen:native:error:404:lynx and @arkzen:native:error:500:lynx
// Separate from Expo/Bare RN error handlers. No embedded import line.
function parseAllNativeLynxErrorHandlers(content: string): ArkzenErrorHandler[] {
  const results: ArkzenErrorHandler[] = []
  const validTypes: ArkzenErrorHandlerType[] = ['404', '500']

  for (const type of validTypes) {
    const openMarker  = `/* @arkzen:native:error:${type}:lynx */`
    const closeMarker = `/* @arkzen:native:error:${type}:lynx:end */`

    const openIdx = content.indexOf(openMarker)
    if (openIdx === -1) continue

    const closeIdx = content.indexOf(closeMarker, openIdx)
    if (closeIdx === -1) continue

    const raw = content.slice(openIdx + openMarker.length, closeIdx).trim()
    if (!raw) continue

    results.push({ type, raw })
  }

  return results
}

// ─────────────────────────────────────────────
// NATIVE ANIMATION — v10.4: stack-split
// @arkzen:native:animation:expo  — Expo (Reanimated / Moti, managed workflow)
// @arkzen:native:animation:rn    — Bare React Native (Reanimated / Moti, bare workflow)
// @arkzen:native:animation:lynx  — Lynx (CSS keyframes / lynx.createAnimation)
// ─────────────────────────────────────────────

function parseNativeAnimationExpo(content: string): ArkzenSection | undefined {
  return extractSectionWithPosition(content, 'native:animation:expo') ?? undefined
}

function parseNativeAnimationRN(content: string): ArkzenSection | undefined {
  return extractSectionWithPosition(content, 'native:animation:rn') ?? undefined
}

function parseNativeAnimationLynx(content: string): ArkzenSection | undefined {
  return extractSectionWithPosition(content, 'native:animation:lynx') ?? undefined
}

// ─────────────────────────────────────────────
// NATIVE SCRIPT — v10.4: stack-split
//
// Global variants (no name suffix):
//   @arkzen:native:script:expo        — Expo global utility block
//   @arkzen:native:script:rn          — Bare RN global utility block
//   @arkzen:native:script:lynx        — Lynx global utility block
//
// Named variants:
//   @arkzen:native:script:expo:name   — Expo named utility block
//   @arkzen:native:script:rn:name     — Bare RN named utility block
//   @arkzen:native:script:lynx:name   — Lynx named utility block
//
// Helper used by all three global script parsers.
// ─────────────────────────────────────────────

function parseGlobalNativeScriptByStack(content: string, stack: 'expo' | 'rn' | 'lynx'): ArkzenSection | undefined {
  const globalMarker = `/* @arkzen:native:script:${stack}`
  const safe         = stripTemplateLiterals(content)
  const globalIdx    = safe.indexOf(globalMarker)
  if (globalIdx === -1) return undefined

  const afterMarker = content.slice(globalIdx + globalMarker.length)
  if (!afterMarker[0] || !/[\s*]/.test(afterMarker[0])) return undefined

  const openCommentEnd = safe.indexOf('*/', globalIdx)
  if (openCommentEnd === -1) return undefined

  const endMarker = `/* @arkzen:native:script:${stack}:end */`
  const endIdx    = safe.indexOf(endMarker, openCommentEnd)
  if (endIdx === -1) return undefined

  const raw = content.slice(openCommentEnd + 2, endIdx).trim()
  return { raw, start: globalIdx, end: endIdx + endMarker.length }
}

function parseGlobalNativeScriptExpo(content: string): ArkzenSection | undefined {
  return parseGlobalNativeScriptByStack(content, 'expo')
}

function parseGlobalNativeScriptRN(content: string): ArkzenSection | undefined {
  return parseGlobalNativeScriptByStack(content, 'rn')
}

function parseGlobalNativeScriptLynx(content: string): ArkzenSection | undefined {
  return parseGlobalNativeScriptByStack(content, 'lynx')
}

function parseAllNamedNativeScriptsExpo(content: string): ArkzenSection[] {
  return extractAllNamedSections(content, 'native:script:expo')
}

function parseAllNamedNativeScriptsRN(content: string): ArkzenSection[] {
  return extractAllNamedSections(content, 'native:script:rn')
}

function parseAllNamedNativeScriptsLynx(content: string): ArkzenSection[] {
  return extractAllNamedSections(content, 'native:script:lynx')
}

// ─────────────────────────────────────────────
// PARSE ALL DATABASE BLOCKS
// ─────────────────────────────────────────────

function parseAllDatabases(content: string): ArkzenDatabase[] {
  const raws   = extractAllSections(content, 'database')
  const result: ArkzenDatabase[] = []

  for (const raw of raws) {
    const parsed = yaml.load(raw) as Record<string, unknown>
    if (!parsed || !parsed.table) continue

    const table = String(parsed.table)
    if (table === '_none' || table === '' || table === 'null') continue
    if (!parsed.columns) {
      throw new Error(`[Arkzen Parser] database.columns is required for table: ${table}`)
    }

    result.push({
      table,
      timestamps:  Boolean(parsed.timestamps  ?? true),
      softDeletes: Boolean(parsed.softDeletes ?? false),
      columns:     parsed.columns as ArkzenDatabase['columns'],
      indexes:     (parsed.indexes as ArkzenDatabase['indexes']) ?? [],
      seeder:      parsed.seeder as ArkzenDatabase['seeder'],
    })
  }

  // v5: Topological sort — auto-order by foreign key dependencies
  return topologicalSort(result)
}

// ─────────────────────────────────────────────
// TOPOLOGICAL SORT — v5 Decision 7
// Auto-orders migrations so parent tables run before children
// ─────────────────────────────────────────────

function topologicalSort(databases: ArkzenDatabase[]): ArkzenDatabase[] {
  const tableNames = new Set(databases.map(d => d.table))
  const dependsOn  = new Map<string, Set<string>>()

  for (const db of databases) {
    const deps = new Set<string>()
    for (const col of Object.values(db.columns)) {
      if (col.foreign) {
        const refTable = col.foreign.split('.')[0]
        if (tableNames.has(refTable) && refTable !== db.table) {
          deps.add(refTable)
        }
      }
    }
    dependsOn.set(db.table, deps)
  }

  const sorted: ArkzenDatabase[] = []
  const visited = new Set<string>()

  function visit(table: string): void {
    if (visited.has(table)) return
    visited.add(table)
    for (const dep of dependsOn.get(table) ?? []) {
      visit(dep)
    }
    const db = databases.find(d => d.table === table)
    if (db) sorted.push(db)
  }

  for (const db of databases) {
    visit(db.table)
  }

  return sorted
}

// ─────────────────────────────────────────────
// PARSE ALL API BLOCKS — FIXED
// Now includes resource, policy, factory fields
// ─────────────────────────────────────────────

function parseAllApis(content: string): ArkzenApi[] {
  const raws   = extractAllSections(content, 'api')
  const result: ArkzenApi[] = []

  for (const raw of raws) {
    const parsed = yaml.load(raw) as Record<string, unknown>
    if (!parsed || !parsed.model) continue

    const model = String(parsed.model)
    if (model === '_none' || model === '' || model === 'null') continue

    if (!parsed.controller) throw new Error(`[Arkzen Parser] api.controller is required for model: ${model}`)
    if (!parsed.prefix)     throw new Error(`[Arkzen Parser] api.prefix is required for model: ${model}`)

    result.push({
      model,
      controller: String(parsed.controller),
      prefix:     String(parsed.prefix),
      middleware: (parsed.middleware as string[]) ?? [],
      endpoints:  (parsed.endpoints  as ArkzenApi['endpoints']) ?? {},
      resource:   typeof parsed.resource === 'boolean' ? parsed.resource : false,
      policy:     typeof parsed.policy === 'boolean' ? parsed.policy : false,
      factory:    typeof parsed.factory === 'boolean' ? parsed.factory : false,
    })
  }

  return result
}

// ─────────────────────────────────────────────
// BACKEND VARIANT SCANNER — v13.0
//
// Backend code blocks (endpoint, handler, policy, middleware, listener,
// jobs, console, notifications, mail) can carry one body per backend:
//
//   /* @arkzen:middleware:ts:requireJson      ← variant between marker and name
//   */
//   ...
//   /* @arkzen:middleware:ts:requireJson:end */
//
// Rules (the active backend decides which variant is read):
//   - a block with the active variant suffix wins
//   - an unsuffixed block with a code body is the legacy :php variant
//   - an unsuffixed block with no code body is shared by every backend
//   - no usable block for the active variant → not emitted, and the
//     validator reports the tatemono as inactive on this backend
// ─────────────────────────────────────────────

let ACTIVE_VARIANT: string = 'php'

interface CodeBlock {
  name:    string
  variant: string | null
  yamlRaw: string
  body:    string
  start:   number
  end:     number
}

interface VariantPick {
  chosen:    CodeBlock | null
  available: string[]
}

const VARIANT_RE = new RegExp(`^(${VARIANT_TOKENS.join('|')}):([a-zA-Z0-9_-]+)`)

function scanCodeBlocks(content: string, marker: string): CodeBlock[] {
  const blocks: CodeBlock[] = []
  const openPattern = `/* @arkzen:${marker}:`
  let searchFrom = 0

  while (true) {
    const openIdx = content.indexOf(openPattern, searchFrom)
    if (openIdx === -1) break

    const after = content.slice(openIdx + openPattern.length)
    let variant: string | null = null
    let identifier = ''
    let consumed = 0

    const vm = after.match(VARIANT_RE)
    if (vm && content.includes(`/* @arkzen:${marker}:${vm[1]}:${vm[2]}:end */`)) {
      variant    = vm[1]
      identifier = vm[2]
      consumed   = vm[1].length + 1 + vm[2].length
    } else {
      const im = after.match(/^([a-zA-Z0-9_-]+)/)
      if (!im) { searchFrom = openIdx + openPattern.length; continue }
      identifier = im[1]
      consumed   = identifier.length
      if (identifier === 'end') { searchFrom = openIdx + openPattern.length; continue }
    }

    const afterName = openIdx + openPattern.length + consumed
    let openCommentEnd = findOpeningCommentEnd(content, openIdx, afterName)
    if (openCommentEnd === -1) openCommentEnd = content.indexOf('*/', afterName)
    if (openCommentEnd === -1) break

    const yamlRaw     = content.slice(afterName, openCommentEnd).trim()
    const closeMarker = variant
      ? `/* @arkzen:${marker}:${variant}:${identifier}:end */`
      : `/* @arkzen:${marker}:${identifier}:end */`
    const closeIdx = content.indexOf(closeMarker, openCommentEnd)
    const body     = closeIdx !== -1 ? content.slice(openCommentEnd + 2, closeIdx).trim() : ''
    const end      = closeIdx !== -1 ? closeIdx + closeMarker.length : openCommentEnd + 2

    blocks.push({ name: identifier, variant, yamlRaw, body, start: openIdx, end })
    searchFrom = end
  }

  return blocks
}

function pickVariantBlocks(content: string, marker: string, variant: string = ACTIVE_VARIANT): Map<string, VariantPick> {
  const groups = new Map<string, CodeBlock[]>()
  for (const b of scanCodeBlocks(content, marker)) {
    if (!groups.has(b.name)) groups.set(b.name, [])
    groups.get(b.name)!.push(b)
  }

  const picks = new Map<string, VariantPick>()
  for (const [name, list] of groups) {
    const exact  = list.find(b => b.variant === variant) ?? null
    const legacy = list.find(b => b.variant === null)    ?? null
    let chosen: CodeBlock | null = exact
    if (!chosen && legacy) {
      if (!legacy.body)         chosen = legacy   // YAML only: shared by every backend
      else if (variant === 'php') chosen = legacy // unsuffixed code = legacy :php
    }
    const available = list.map(b => b.variant ?? (b.body ? 'php' : 'shared'))
    picks.set(name, { chosen, available })
  }
  return picks
}

const BACKEND_BODY_MARKERS = [
  'middleware', 'policy', 'handler', 'endpoint', 'listener',
  'jobs', 'console', 'notifications', 'mail',
] as const

export interface BackendVariantIssue {
  marker:    string
  name:      string
  available: string[]
}

/** Blocks that exist in the file but have no usable variant for `variant`. */
export function findMissingBackendVariants(content: string, variant: string): BackendVariantIssue[] {
  const issues: BackendVariantIssue[] = []
  for (const marker of BACKEND_BODY_MARKERS) {
    for (const [name, pick] of pickVariantBlocks(content, marker, variant)) {
      if (!pick.chosen) issues.push({ marker, name, available: pick.available })
    }
  }
  return issues
}

function snippetMap(content: string, marker: string, label?: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [name, pick] of pickVariantBlocks(content, marker)) {
    if (pick.chosen?.body) {
      out[name] = Buffer.from(pick.chosen.body).toString('base64')
      if (label) console.log(`[Parser] ✓ ${label} snippet extracted: ${name} (:${ACTIVE_VARIANT})`)
    }
  }
  return out
}

function bodySections(content: string, marker: string, bodyKey: string): ArkzenSection[] {
  const results: ArkzenSection[] = []
  for (const [name, pick] of pickVariantBlocks(content, marker)) {
    const b = pick.chosen
    if (!b) continue
    const bodyEncoded = Buffer.from(b.body).toString('base64')
    const raw = `${name}:\n` +
      b.yamlRaw.split('\n').map(l => `  ${l}`).join('\n') +
      `\n  ${bodyKey}: '${bodyEncoded}'`
    results.push({ raw, start: b.start, end: b.end })
  }
  return results
}

// ─────────────────────────────────────────────
// PARSE ALL CUSTOM ROUTES — v5.1
//
// Handles @arkzen:routes blocks — lightweight one-off endpoints
// that don't require a model, database, or full resource controller.
//
// DSL format (self-closing YAML comment block):
//   /* @arkzen:routes
//   controller: SimulateController
//   middleware: []
//   routes:
//     - method: GET
//       route: /api/errors-test/simulate/{code}
//       handler: simulate
//   */
//
// Multiple @arkzen:routes blocks are supported — each becomes one
// ArkzenCustomRoute entry. The controller is auto-generated by
// CustomRouteBuilder with a method stub per handler entry.
//
// Handler methods receive route parameters as variadic $params:
//   public function simulate(Request $request, mixed ...$params): JsonResponse
//   { $code = (int)($params[0] ?? 200); return response()->json([...], $code); }
// ─────────────────────────────────────────────

function parseAllCustomRoutes(content: string): ArkzenCustomRoute[] {
  const raws   = extractAllSections(content, 'routes')
  const result: ArkzenCustomRoute[] = []

  // Build a handler-name → base64 body map from @arkzen:handler:name blocks
  // so each route entry can carry its injected PHP body.
  const handlerBodies = parseAllHandlerSnippets(content)

  for (const raw of raws) {
    const parsed = yaml.load(raw) as Record<string, unknown>
    if (!parsed) continue

    const controller = String(parsed.controller ?? 'CustomController')
    const middleware = (parsed.middleware as string[]) ?? []
    const rawRoutes  = (parsed.routes as Record<string, unknown>[]) ?? []

    if (rawRoutes.length === 0) continue

    const routes: ArkzenCustomRouteEntry[] = rawRoutes.map(r => {
      const handler = String(r.handler ?? 'handle')
      const entry: ArkzenCustomRouteEntry = {
        method:  (String(r.method ?? 'GET').toUpperCase()) as ArkzenCustomRouteEntry['method'],
        route:   String(r.route ?? '/'),
        handler,
      }
      // Documentation-only keys, read by the OpenAPI export
      for (const key of ['summary', 'description', 'tags', 'deprecated'] as const) {
        if (r[key] !== undefined) Object.assign(entry, { [key]: r[key] })
      }
      // Attach body if a @arkzen:handler:name block exists for this handler
      if (handlerBodies[handler]) {
        entry.body = handlerBodies[handler]
      }
      return entry
    })

    result.push({ controller, middleware, routes })
  }

  return result
}

// ─────────────────────────────────────────────
// PARSE ALL MIDDLEWARE SNIPPETS — v6.3
// Extracts @arkzen:middleware:name ... :end blocks.
// YAML config in the opening comment (currently unused — reserved for
// future options like `params`, `priority`).
// PHP body between */ and :end is base64-encoded and stored by name.
// MiddlewareBuilder reads this map to inject into handle() instead of stub.
//
// Format:
//   /* @arkzen:middleware:requireJson
//   */
//   if (!$request->isJson()) {
//       return response()->json(['message' => 'Content-Type: application/json required'], 415);
//   }
//   return $next($request);
//   /* @arkzen:middleware:requireJson:end */
// ─────────────────────────────────────────────

function parseAllMiddlewareSnippets(content: string): ArkzenMiddlewareSnippets {
  return snippetMap(content, 'middleware')
}

// ─────────────────────────────────────────────
// PARSE ALL POLICY SNIPPETS — v6.0
// Extracts @arkzen:policy:methodName ... :end blocks.
// YAML config in the opening comment (currently unused — reserved for
// future options like `ability`, `conditions`).
// PHP body between */ and :end is base64-encoded and stored by method name.
// PolicyBuilder reads this map to inject into methods like update() instead of stub.
//
// Format:
//   /* @arkzen:policy:update
//   */
//   return $user->id === $product->user_id && !$product->archived;
//   /* @arkzen:policy:update:end */
//
//   /* @arkzen:policy:delete
//   */
//   return $user->id === $product->user_id && !$product->archived;
//   /* @arkzen:policy:delete:end */
// ─────────────────────────────────────────────

function parseAllPolicySnippets(content: string): Record<string, string> {
  const snippets = snippetMap(content, 'policy', 'Policy')
  if (Object.keys(snippets).length > 0) {
    console.log(`[Parser] Policy snippets found: ${Object.keys(snippets).join(', ')}`)
  }
  return snippets
}

// ─────────────────────────────────────────────
// PARSE ALL HANDLER SNIPPETS — v6.3
// Extracts @arkzen:handler:name ... :end blocks.
// Used by parseAllCustomRoutes() to attach PHP bodies to route entries.
// Returns a map of handler name → base64-encoded PHP body.
//
// Format:
//   /* @arkzen:handler:myHandler
//   */
//   $result = MyModel::where('active', true)->get();
//   return response()->json(['data' => $result]);
//   /* @arkzen:handler:myHandler:end */
// ─────────────────────────────────────────────

function parseAllHandlerSnippets(content: string): Record<string, string> {
  return snippetMap(content, 'handler')
}

// ─────────────────────────────────────────────
// PARSE ALL ENDPOINT BODIES — v6.3
// Extracts @arkzen:endpoint:name ... :end blocks.
// Used to attach PHP bodies to custom @arkzen:api endpoints so
// ControllerBuilder injects them into generateCustomMethod().
// Returns a map of endpoint name → base64-encoded PHP body.
//
// Format:
//   /* @arkzen:endpoint:myCustomAction
//   */
//   $user = $request->user();
//   return response()->json(['role' => $user->role, 'id' => $user->id]);
//   /* @arkzen:endpoint:myCustomAction:end */
// ─────────────────────────────────────────────

function parseAllEndpointBodies(content: string): Record<string, string> {
  return snippetMap(content, 'endpoint')
}

// ─────────────────────────────────────────────
// PARSE ALL PAGES — v11.0
// Extracts @arkzen:web:page:name blocks with per-page layout.
//
// v11.0: Layout declaration now supports full chain syntax:
//   /* @arkzen:web:page:layout:app */         → custom layout only
//   /* @arkzen:web:page:layout:guest */        → built-in guard (compat)
//   /* @arkzen:web:page:layout:auth */         → built-in guard (compat)
//   /* @arkzen:web:page:layout:+auth */        → guard, no custom layout
//   /* @arkzen:web:page:layout:+auth:sidebar */→ guard + custom layout chain
//   /* @arkzen:web:page:layout:+guest:app */   → guest guard + custom layout
//
// The `layout` field stored on ArkzenPage is the raw declaration string
// (e.g. "+auth:sidebar") — routers call parsePageLayoutDecl() to resolve it.
// Backward compat: plain "guest"/"auth" still work as-is.
// ─────────────────────────────────────────────

function parseAllPages(content: string): ArkzenPage[] {
  const results: ArkzenPage[] = []
  let searchFrom = 0

  // v7.0: @arkzen:web:page: — strict, no fallback
  const openPattern   = `/* @arkzen:web:page:`
  const closePrefix   = `web:page`
  // v11.0: layout pattern now allows + prefix and chained names
  const layoutPattern = `@arkzen:web:page:layout:`

  while (true) {
    const openIdx = content.indexOf(openPattern, searchFrom)
    if (openIdx === -1) break

    const afterOpen = content.slice(openIdx + openPattern.length)
    const identMatch = afterOpen.match(/^([a-zA-Z0-9_-]+)/)
    if (!identMatch) { searchFrom = openIdx + openPattern.length; continue }

    const pageName = identMatch[1]

    if (pageName === 'end' || pageName === 'layout') {
      searchFrom = openIdx + openPattern.length
      continue
    }

    const openCommentEnd = content.indexOf('*/', openIdx)
    if (openCommentEnd === -1) break

    const closeMarker = `/* @arkzen:${closePrefix}:${pageName}:end */`
    const closeIdx = content.indexOf(closeMarker, openCommentEnd)
    if (closeIdx === -1) { searchFrom = openCommentEnd + 2; continue }

    let raw = content.slice(openCommentEnd + 2, closeIdx).trim()

    // v11.0: match layout declaration — value after layout: may include + and :
    // e.g. +auth:sidebar, +guest:app, app, guest, auth
    let layout: string = 'guest'
    const blockContent = content.slice(openCommentEnd + 2, closeIdx)
    const layoutMatch  = blockContent.match(/\/\* @arkzen:web:page:layout:(\+?[a-zA-Z0-9_-]+(?::[a-zA-Z0-9_-]+)?) \*\//)
    if (layoutMatch) {
      layout = layoutMatch[1]
      raw = raw.replace(/\/\* @arkzen:web:page:layout:\+?[a-zA-Z0-9_-]+(?::[a-zA-Z0-9_-]+)? \*\/\n?/, '').trim()
    }

    results.push({
      name:   pageName,
      layout,
      raw,
      start:  openIdx,
      end:    closeIdx + closeMarker.length,
    })

    searchFrom = closeIdx + closeMarker.length
  }

  return results
}

// ─────────────────────────────────────────────
// PARSE ALL CUSTOM LAYOUTS — v11.0
// @arkzen:web:layout:name ... :end
//
// v11.0: Added `parent` field — optional YAML key inside the opening
// comment that declares which layout wraps this one.
//
// DSL format:
//   /* @arkzen:web:layout:sidebar
//   parent: app
//   */
//   export const SidebarLayout = ({ children }) => (...)
//   /* @arkzen:web:layout:sidebar:end */
//
// Router resolves the full chain from innermost → outermost by
// walking parent links. Layouts without `parent` are outermost shells.
// Cycle detection is enforced in the router (not here).
// ─────────────────────────────────────────────

function parseAllLayouts(content: string): ArkzenLayout[] {
  // v7.0: @arkzen:web:layout: — strict, no fallback
  const openPattern = `/* @arkzen:web:layout:`
  const results: ArkzenLayout[] = []
  let searchFrom = 0

  while (true) {
    const openIdx = content.indexOf(openPattern, searchFrom)
    if (openIdx === -1) break

    const afterOpen = content.slice(openIdx + openPattern.length)
    const identMatch = afterOpen.match(/^([a-zA-Z0-9_-]+)/)
    if (!identMatch) { searchFrom = openIdx + openPattern.length; continue }

    const name = identMatch[1]
    if (name === 'end') { searchFrom = openIdx + openPattern.length; continue }

    // Find end of opening comment
    const openCommentEnd = findOpeningCommentEnd(content, openIdx, openIdx + openPattern.length)
    if (openCommentEnd === -1) break

    // v11.0: extract parent from YAML inside opening comment
    const yamlSlice = content.slice(openIdx + openPattern.length + name.length, openCommentEnd).trim()
    let parent: string | undefined
    const parentMatch = yamlSlice.match(/(?:^|\n)\s*parent\s*:\s*([a-zA-Z0-9_-]+)/)
    if (parentMatch) parent = parentMatch[1].trim()

    // Find closing :end
    const closeMarker = `/* @arkzen:web:layout:${name}:end */`
    const closeIdx = content.indexOf(closeMarker, openCommentEnd)
    if (closeIdx === -1) { searchFrom = openCommentEnd + 2; continue }

    const raw = content.slice(openCommentEnd + 2, closeIdx).trim()
    results.push({ name, raw, parent, start: openIdx, end: closeIdx + closeMarker.length })

    searchFrom = closeIdx + closeMarker.length
  }

  return results
}

// ─────────────────────────────────────────────
// RESOLVE LAYOUT CHAIN — v11.0
// Walks parent links from innermost layout outward.
// Returns array ordered outermost → innermost (wrap order).
// Detects cycles — throws if found.
// Used by all stack routers.
// ─────────────────────────────────────────────

export function resolveLayoutChain(
  layoutName: string,
  allLayouts: ArkzenLayout[]
): string[] {
  const chain: string[] = []
  const visited = new Set<string>()
  let current: string | undefined = layoutName

  while (current) {
    if (visited.has(current)) {
      throw new Error(`[Arkzen Parser] Layout chain cycle detected at: "${current}" (chain: ${chain.join(' → ')})`)
    }
    visited.add(current)
    chain.unshift(current) // prepend so outermost ends up first
    const layout = allLayouts.find(l => l.name === current)
    current = layout?.parent
  }

  return chain // e.g. ['app', 'sidebar', 'modal']
}

// ─────────────────────────────────────────────
// PARSE PAGE LAYOUT DECLARATION — v11.0
// Parses the layout string from a page block.
// Supports:
//   layout:app              → { guard: undefined, layout: 'app' }
//   layout:guest            → { guard: 'guest',   layout: undefined }
//   layout:auth             → { guard: 'auth',    layout: undefined }
//   layout:+auth            → { guard: 'auth',    layout: undefined }
//   layout:+auth:sidebar    → { guard: 'auth',    layout: 'sidebar' }
//   layout:+guest:app       → { guard: 'guest',   layout: 'app' }
// ─────────────────────────────────────────────

export function parsePageLayoutDecl(raw: string): { guard?: 'auth' | 'guest'; layout?: string } {
  const trimmed = raw.trim()

  // +guard prefix: +auth or +guest, optionally followed by :layoutName
  const guardPrefixMatch = trimmed.match(/^\+?(auth|guest)(?::([a-zA-Z0-9_-]+))?$/)
  if (guardPrefixMatch) {
    return {
      guard:  guardPrefixMatch[1] as 'auth' | 'guest',
      layout: guardPrefixMatch[2] ?? undefined,
    }
  }

  // Plain built-in names without + prefix (backward compat)
  if (trimmed === 'auth')  return { guard: 'auth' }
  if (trimmed === 'guest') return { guard: 'guest' }

  // Pure custom layout name (no guard)
  return { layout: trimmed || undefined }
}

// ─────────────────────────────────────────────
// PARSE ALL NAMED CODE SECTIONS (events, jobs, console, etc.)
// v5.2 FIX: Two valid block shapes exist for these markers:
//
//   Shape A — plain self-closing YAML block (no identifier):
//     /* @arkzen:events
//     order-placed:
//       listeners: [SendOrderConfirmation]
//     */
//
//   Shape B — named YAML-comment block (identifier in marker, :end closer):
//     /* @arkzen:console:cleanup-temp
//     signature: scheduler-test:cleanup-temp
//     description: Deletes temporary files
//     schedule: "0 * * * *"
//     */
//     /* @arkzen:console:cleanup-temp:end */
//
// Shape A: YAML is between the marker */ and the next block.
//          Handled by extractAllSections() — strips :identifier prefix.
//
// Shape B: YAML is INSIDE the opening comment (between marker line and */).
//          The :end block is empty — nothing sits between */ and :end.
//          extractAllSections() picks up both the opening content AND
//          the bare ":end */" text as separate entries, which breaks parsing.
//
// Solution: detect Shape B blocks first (those that have a matching :name:end),
// extract their YAML from inside the opening comment, then fall back to
// extractAllSections() for any remaining Shape A blocks.
// ─────────────────────────────────────────────

// ─────────────────────────────────────────────
// PARSE ALL NOTIFICATIONS — v6.1
// @arkzen:notifications:name blocks use the new named marker pattern:
// YAML config lives inside the opening comment, no PHP body.
//
// Format:
//   /* @arkzen:notifications:database-ping
//   channels: [database]
//   message: "You have a new notification"
//   subject: "Database Ping"
//   */
//   /* @arkzen:notifications:database-ping:end */
// ─────────────────────────────────────────────

// ─────────────────────────────────────────────
// PARSE ALL NOTIFICATIONS — v6.3
// v6.3: Body extraction added. PHP body between */ and :end is
// base64-encoded and embedded as `toMail_body` in the YAML so
// NotificationBuilder can inject it into toMail() instead of the stub.
// If no body is written, the stub is used as before.
// ─────────────────────────────────────────────

function parseAllNotifications(content: string): ArkzenSection[] {
  return bodySections(content, 'notifications', 'toMail_body')
}

// ─────────────────────────────────────────────
// PARSE ALL MAILS — v6.1
// Same pattern as notifications — YAML inside opening comment, no body.
// ─────────────────────────────────────────────

// ─────────────────────────────────────────────
// PARSE ALL MAILS — v6.3
// v6.3: Blade view body added. HTML/Blade between */ and :end is
// base64-encoded and embedded as `blade_body` so MailBuilder can
// inject it into the generated Blade view instead of the generic stub.
// ─────────────────────────────────────────────

function parseAllMails(content: string): ArkzenSection[] {
  return bodySections(content, 'mail', 'blade_body')
}

// ─────────────────────────────────────────────
// PARSE ALL STYLES — v6.4
// Parses both @arkzen:style (global) and @arkzen:style:name (CSS Modules).
// Global style: no name, CSS is written directly between */ and :end
// Component styles: have name, CSS Module content between */ and :end
// ─────────────────────────────────────────────

function parseAllStyles(content: string): ArkzenStyle[] {
  const results: ArkzenStyle[] = []
  // v7.0: @arkzen:web:style — strict, no fallback
  const baseTag = 'web:style'

  // ── First pass: global (no name) ─────────────────────────────────────
  const globalMarker = `/* @arkzen:${baseTag}`
  const globalIdx = content.indexOf(globalMarker)
  if (globalIdx !== -1) {
    const afterMarker = content.slice(globalIdx + globalMarker.length)
    if (afterMarker[0] && /[\s*]/.test(afterMarker[0])) {
      const openCommentEnd = content.indexOf('*/', globalIdx)
      if (openCommentEnd !== -1) {
        const endMarker = `/* @arkzen:${baseTag}:end */`
        const endIdx = content.indexOf(endMarker, openCommentEnd)
        if (endIdx !== -1) {
          const raw = content.slice(openCommentEnd + 2, endIdx).trim()
          results.push({ raw, start: globalIdx, end: endIdx + endMarker.length })
        }
      }
    }
  }

  // ── Second pass: named (CSS Modules) ─────────────────────────────────
  const namedPattern = `/* @arkzen:${baseTag}:`
  let searchFrom = 0

  while (true) {
    const openIdx = content.indexOf(namedPattern, searchFrom)
    if (openIdx === -1) break

    const afterOpen = content.slice(openIdx + namedPattern.length)
    const identMatch = afterOpen.match(/^([a-zA-Z0-9_-]+)/)
    if (!identMatch) { searchFrom = openIdx + namedPattern.length; continue }

    const identifier = identMatch[1]
    if (identifier === 'end') { searchFrom = openIdx + namedPattern.length; continue }

    const openCommentEnd = content.indexOf('*/', openIdx)
    if (openCommentEnd === -1) break

    const closeMarker = `/* @arkzen:${baseTag}:${identifier}:end */`
    const closeIdx = content.indexOf(closeMarker, openCommentEnd)
    if (closeIdx === -1) { searchFrom = openCommentEnd + 2; continue }

    const raw = content.slice(openCommentEnd + 2, closeIdx).trim()
    results.push({
      name: identifier,
      raw,
      start: openIdx,
      end: closeIdx + closeMarker.length,
    })

    searchFrom = closeIdx + closeMarker.length
  }

  return results
}

// ─────────────────────────────────────────────
// PARSE ALL SCRIPTS — v8.0
// v8.0: moved to @arkzen:web:script / @arkzen:web:script:name prefix.
// Script blocks are web-frontend utilities — Three.js scenes, canvas
// setups, GSAP factories, shared constants — that only make sense on web.
// Native and desktop will have their own @arkzen:native:script etc.
//
// Two shapes:
//   Global  — /* @arkzen:web:script */ ... /* @arkzen:web:script:end */
//             → one per tatemono, exported as {name}.scripts.ts
//   Named   — /* @arkzen:web:script:name */ ... /* @arkzen:web:script:name:end */
//             → multiple allowed, each exported as {name}.{scriptName}.script.ts
//
// Opening tags must have */ on the same line (CODE_BLOCK_TAGS rule).
// ─────────────────────────────────────────────

function parseGlobalScript(content: string): ArkzenSection | undefined {
  // v8.0: @arkzen:web:script — strict, no fallback
  // Check first char after `/* @arkzen:web:script` — if it's NOT ':' it's the global block.
  // ':' means named block (/* @arkzen:web:script:name */), space/* means global.
  const globalMarker = `/* @arkzen:web:script`
  const safe = stripTemplateLiterals(content)
  const globalIdx = safe.indexOf(globalMarker)
  if (globalIdx === -1) return undefined

  const afterMarker = content.slice(globalIdx + globalMarker.length)
  if (!afterMarker[0] || !/[\s*]/.test(afterMarker[0])) return undefined

  const openCommentEnd = safe.indexOf('*/', globalIdx)
  if (openCommentEnd === -1) return undefined

  const endMarker = `/* @arkzen:web:script:end */`
  const endIdx = safe.indexOf(endMarker, openCommentEnd)
  if (endIdx === -1) return undefined

  const raw = content.slice(openCommentEnd + 2, endIdx).trim()
  return { raw, start: globalIdx, end: endIdx + endMarker.length }
}

function parseAllNamedScripts(content: string): ArkzenSection[] {
  // v8.0: @arkzen:web:script:name — strict, no fallback
  return extractAllNamedSections(content, 'web:script')
}

// ─────────────────────────────────────────────
// PARSE ALL NAMED CODE (generic fallback for sections without :name pattern)
// ─────────────────────────────────────────────

function parseAllNamedCode(content: string, marker: string): ArkzenSection[] {
  const results: ArkzenSection[] = []
  const openPattern = `/* @arkzen:${marker}:`

  // ── Pass 1: collect all Shape B named blocks ──────────────────────────────
  // These have /* @arkzen:marker:name\n...yaml...\n*/ and a separate :end block.
  // YAML lives inside the opening comment, keyed under the block name.
  const namedMerged: Record<string, unknown> = {}
  let searchFrom = 0
  const usedRanges: Array<[number, number]> = []

  while (true) {
    const openIdx = content.indexOf(openPattern, searchFrom)
    if (openIdx === -1) break

    const afterOpen  = content.slice(openIdx + openPattern.length)
    const identMatch = afterOpen.match(/^([a-zA-Z0-9_-]+)/)
    if (!identMatch) { searchFrom = openIdx + openPattern.length; continue }

    const identifier = identMatch[1]
    if (identifier === 'end') { searchFrom = openIdx + openPattern.length; continue }

    // Only handle if a matching :end exists (Shape B)
    const endMarker = `/* @arkzen:${marker}:${identifier}:end */`
    const endIdx    = content.indexOf(endMarker, openIdx)
    if (endIdx === -1) { searchFrom = openIdx + openPattern.length; continue }

    // Extract YAML from inside the opening comment
    const openCommentEnd = content.indexOf('*/', openIdx)
    if (openCommentEnd === -1 || openCommentEnd > endIdx) { searchFrom = openIdx + openPattern.length; continue }

    // Content between ":identifier\n" and closing "*/"
    const rawSlice = content
      .slice(openIdx + openPattern.length + identifier.length, openCommentEnd)
      .trim()

    if (rawSlice) {
      // Wrap under the identifier key so it merges into the flat map correctly
      namedMerged[identifier] = rawSlice
        .split('\n')
        .reduce((acc: Record<string, string>, line) => {
          const colonIdx = line.indexOf(':')
          if (colonIdx === -1) return acc
          const key = line.slice(0, colonIdx).trim()
          const val = line.slice(colonIdx + 1).trim().replace(/^[\"']|[\"']$/g, '')
          acc[key] = val
          return acc
        }, {})
    }

    // Mark the full range (open marker → end marker) as consumed
    usedRanges.push([openIdx, endIdx + endMarker.length])
    searchFrom = endIdx + endMarker.length
  }

  // If any named blocks were found, emit one merged section
  if (Object.keys(namedMerged).length > 0) {
    // Rebuild as YAML string for the backend — but actually we push the
    // parsed object directly. ModuleReader v7 calls Yaml::parse() on each
    // raw string, so we must emit valid YAML, not a JS object.
    // Build one YAML string with all named entries.
    const yamlLines: string[] = []
    for (const [name, cfg] of Object.entries(namedMerged)) {
      yamlLines.push(`${name}:`)
      if (cfg && typeof cfg === 'object') {
        for (const [k, v] of Object.entries(cfg as Record<string, string>)) {
          // Quote values that contain special YAML characters
          const needsQuote = /[:#\[\]{},&*?|<>=!%@`]/.test(String(v)) || String(v).includes('"')
          yamlLines.push(`  ${k}: ${needsQuote ? `'${String(v).replace(/'/g, "''")}'` : v}`)
        }
      }
    }
    results.push({ raw: yamlLines.join('\n'), start: 0, end: 0 })
  }

  // ── Pass 2: Shape A — plain /* @arkzen:marker ... */ blocks ───────────────
  // Use extractAllSections but skip any content overlapping Shape B ranges.
  const plainRaws = extractAllSections(content, marker)
  for (const raw of plainRaws) {
    // Filter out ":end */" bleed-through — these are bare strings that start
    // with ":end" or are empty after stripping, produced when extractAllSections
    // matches the closing comment of a Shape B block.
    const trimmed = raw.trim()
    if (!trimmed || trimmed.startsWith(':end') || trimmed === '*/' ) continue
    // Also skip if this raw content was already captured as a Shape B block
    // (heuristic: if every top-level key matches a namedMerged key, skip it)
    results.push({ raw: trimmed, start: 0, end: 0 })
  }

  return results
}

// ─────────────────────────────────────────────
// PARSE ALL CONSOLE BLOCKS — v6.0
// @arkzen:console:name blocks work like @arkzen:page:name —
// named blocks with :end, YAML config in the opening comment,
// PHP handle() body between */ and :end.
//
// Each block emits a raw YAML string with an extra `body` key
// carrying the handle() code. ModuleReader + ConsoleBuilder
// read config keys (signature, description, schedule) AND body.
//
// Format:
//   /* @arkzen:console:cleanup-temp
//   signature: scheduler-test:cleanup-temp
//   description: Deletes temporary files
//   schedule: '0 * * * *'
//   */
//   public function handle(): int { ... }
//   /* @arkzen:console:cleanup-temp:end */
// ─────────────────────────────────────────────

function parseAllConsoles(content: string): ArkzenSection[] {
  return bodySections(content, 'console', 'body')
}



function parseAllJobs(content: string): ArkzenSection[] {
  return bodySections(content, 'jobs', 'body')
}


// ─────────────────────────────────────────────
// PARSE ALL LISTENER BODIES — v6.3
// Extracts @arkzen:listener:name ... :end blocks.
// Returns map of listener class name → base64-encoded PHP handle() body.
// ListenerBuilder uses this to inject real logic instead of log-and-record stub.
//
// Format:
//   /* @arkzen:listener:SendWelcomeEmail
//   */
//   Mail::to($event->data['email'] ?? '')->send(new WelcomeMail($event->data));
//   /* @arkzen:listener:SendWelcomeEmail:end */
// ─────────────────────────────────────────────

function parseAllListenerBodies(content: string): Record<string, string> {
  return snippetMap(content, 'listener')
}

function parseAllEvents(content: string): ArkzenSection[] {
  const results: ArkzenSection[] = []
  const openPattern = `/* @arkzen:events:`
  let searchFrom = 0

  // v6.3: gather listener bodies to embed into each event's YAML
  const listenerBodies = parseAllListenerBodies(content)

  while (true) {
    const openIdx = content.indexOf(openPattern, searchFrom)
    if (openIdx === -1) break

    const afterOpen = content.slice(openIdx + openPattern.length)
    const identMatch = afterOpen.match(/^([a-zA-Z0-9_-]+)/)
    if (!identMatch) { searchFrom = openIdx + openPattern.length; continue }

    const identifier = identMatch[1]
    if (identifier === 'end') { searchFrom = openIdx + openPattern.length; continue }

    const openCommentEnd = content.indexOf('*/', openIdx)
    if (openCommentEnd === -1) break

    const yamlRaw = content
      .slice(openIdx + openPattern.length + identifier.length, openCommentEnd)
      .trim()

    // Events don't have a PHP body — body is '' (kept for compat)
    const closeMarker = `/* @arkzen:events:${identifier}:end */`
    const closeIdx = content.indexOf(closeMarker, openCommentEnd)
    const bodyEncoded = Buffer.from('').toString('base64')

    // v6.3: embed serialized listener bodies map as YAML-safe base64
    const listenerBodiesEncoded = Buffer.from(JSON.stringify(listenerBodies)).toString('base64')

    const raw = `${identifier}:\n` +
      yamlRaw.split('\n').map(l => `  ${l}`).join('\n') +
      `\n  body: '${bodyEncoded}'` +
      `\n  listener_bodies: '${listenerBodiesEncoded}'`

    results.push({ raw, start: openIdx, end: closeIdx !== -1 ? closeIdx + closeMarker.length : openCommentEnd + 2 })

    searchFrom = closeIdx !== -1 ? closeIdx + closeMarker.length : openCommentEnd + 2
  }

  return results
}




function parseAllRealtime(content: string): ArkzenSection[] {
  const results: ArkzenSection[] = []
  const openPattern = `/* @arkzen:realtime:`
  let searchFrom = 0

  while (true) {
    const openIdx = content.indexOf(openPattern, searchFrom)
    if (openIdx === -1) break

    const afterOpen = content.slice(openIdx + openPattern.length)
    const identMatch = afterOpen.match(/^([a-zA-Z0-9_.{}-]+)/)
    if (!identMatch) { searchFrom = openIdx + openPattern.length; continue }

    const identifier = identMatch[1]
    if (identifier === 'end') { searchFrom = openIdx + openPattern.length; continue }

    const openCommentEnd = content.indexOf('*/', openIdx)
    if (openCommentEnd === -1) break

    // YAML config inside the opening comment
    const yamlRaw = content
      .slice(openIdx + openPattern.length + identifier.length, openCommentEnd)
      .trim()

    // No PHP body for realtime sections
    const closeMarker = `/* @arkzen:realtime:${identifier}:end */`
    const closeIdx = content.indexOf(closeMarker, openCommentEnd)
    const body = ''

    const bodyEncoded = Buffer.from(body).toString('base64')
    const raw = `${identifier}:\n` +
      yamlRaw.split('\n').map(l => `  ${l}`).join('\n') +
      `\n  body: '${bodyEncoded}'`

    results.push({ raw, start: openIdx, end: closeIdx !== -1 ? closeIdx + closeMarker.length : openCommentEnd + 2 })

    searchFrom = closeIdx !== -1 ? closeIdx + closeMarker.length : openCommentEnd + 2
  }

  return results
}




function parseAllComponents(content: string): ArkzenSection[] {
  // v7.0: @arkzen:web:components: — strict, no fallback
  return extractAllNamedSections(content, 'web:components')
}

// ─────────────────────────────────────────────
// PARSE ERROR HANDLERS — v6
// Extracts @arkzen:error:404 and @arkzen:error:500 blocks.
// These generate Next.js segment-scoped not-found.tsx / error.tsx
// rather than routed pages. Each has an :end closer.
//
// Format:
//   /* @arkzen:error:404 */
//   const NotFoundPage = () => <ErrorScreen code={404} />
//   /* @arkzen:error:404:end */
// ─────────────────────────────────────────────

function parseAllErrorHandlers(content: string): ArkzenErrorHandler[] {
  const results: ArkzenErrorHandler[] = []
  const validTypes: ArkzenErrorHandlerType[] = ['404', '500']
  // v7.0: @arkzen:web:error: — strict, no fallback. For native equivalent see parseAllNativeErrorHandlers()
  const prefix = 'web:error'

  for (const type of validTypes) {
    const openMarker  = `/* @arkzen:${prefix}:${type} */`
    const closeMarker = `/* @arkzen:${prefix}:${type}:end */`

    const openIdx = content.indexOf(openMarker)
    if (openIdx === -1) continue

    const closeIdx = content.indexOf(closeMarker, openIdx)
    if (closeIdx === -1) continue

    const raw = content.slice(openIdx + openMarker.length, closeIdx).trim()
    if (!raw) continue

    results.push({ type, raw })
  }

  return results
}


// ─────────────────────────────────────────────
// PARSE NATIVE ERROR HANDLERS — v10.2
// Extracts @arkzen:native:error:404 and @arkzen:native:error:500 blocks.
// These generate Expo Router +not-found.tsx and error-boundary.tsx
// rather than routed screens. Each has an :end closer.
//
// Format:
//   /* @arkzen:native:error:404 */
//   const NativeNotFoundScreen = () => <NativeErrorScreen code={404} />
//   /* @arkzen:native:error:404:end */
// ─────────────────────────────────────────────

function parseAllNativeErrorHandlers(content: string): ArkzenErrorHandler[] {
  const results: ArkzenErrorHandler[] = []
  const validTypes: ArkzenErrorHandlerType[] = ['404', '500']
  // v10.2: @arkzen:native:error: — mirrors parseAllErrorHandlers for native platform
  // v10.3: import line (@arkzen:import:expo / @arkzen:import:rn) extracted from body
  //        Expo + Bare RN error blocks carry an import line; Lynx errors use :lynx suffix (separate)
  const prefix = 'native:error'

  for (const type of validTypes) {
    const openMarker  = `/* @arkzen:${prefix}:${type} */`
    const closeMarker = `/* @arkzen:${prefix}:${type}:end */`

    const openIdx = content.indexOf(openMarker)
    if (openIdx === -1) continue

    const closeIdx = content.indexOf(closeMarker, openIdx)
    if (closeIdx === -1) continue

    const rawBody = content.slice(openIdx + openMarker.length, closeIdx).trim()
    if (!rawBody) continue

    const { cleanRaw, importStack } = extractNativeImportLine(rawBody)
    const target = detectNativeTarget()
    if (!target || !importStack || importStack === target) {
      results.push({ type, raw: cleanRaw })
    }
  }

  return results
}

// ─────────────────────────────────────────────
// FRAMEWORK AND TOOLKIT UI BLOCKS — v21.0
//
// Web UI in more frameworks and native UI in more toolkits. Each family carries
// a token inside the marker, the same way Lynx does (@arkzen:native:page:lynx:name).
// Unprefixed blocks stay React. The token is the SYNTAX a stack reads:
//
//   web tokens    vue     read by the vue, nuxt and vue-inertia stacks
//                 svelte  read by the svelte and sveltekit stacks
//                 angular read by the angular stack
//   native tokens dart    read by the flutter stack (mobile and desktop)
//                 kt      read by the android and compose-desktop stacks
//                 swift   read by the ios and macos stacks
//
// Markers (<t> is a token of the matching family):
//   @arkzen:web:page:<t>:name        @arkzen:native:page:<t>:name
//   @arkzen:web:layout:<t>:name      @arkzen:native:layout:<t>:name     (optional `parent:`)
//   @arkzen:web:components:<t>:id    @arkzen:native:components:<t>:id
//   @arkzen:web:style:<t>            @arkzen:native:style:<t>           (global)
//   @arkzen:web:style:<t>:name       @arkzen:native:style:<t>:name
//   @arkzen:web:animation:<t>        @arkzen:native:animation:<t>
//   @arkzen:web:script:<t>           @arkzen:native:script:<t>          (global)
//   @arkzen:web:script:<t>:name      @arkzen:native:script:<t>:name
//   @arkzen:web:error:404:<t>        @arkzen:native:error:404:<t>       (and 500)
//
// Pages use the same inline layout line as the React families:
//   /* @arkzen:web:page:layout:+auth:app */    /* @arkzen:native:page:layout:+auth */
// A native page may open with a YAML header (Shape B) holding `targets:`.
// A components block may hold several files, split by a line that is exactly
// `@@file <FileName>`. That line is not an @arkzen marker, so no other parser reads it.
//
// This parser reads the structure only. The contracts live in validator.ts.
// Isolation: parseTatemono() blanks every block of these families (same length, newlines
// kept) before it calls the React parsers, so a Tatemono that has none of them parses
// exactly as before and one that mixes them is not misread by the React parsers.
// ─────────────────────────────────────────────

const WEB_FRAMEWORK_TOKENS: ReadonlyArray<ArkzenWebFramework>    = ['vue', 'svelte', 'angular']
const NATIVE_TOOLKIT_TOKENS: ReadonlyArray<ArkzenNativeToolkit>  = ['dart', 'kt', 'swift']
const ALL_UI_TOKENS = [...WEB_FRAMEWORK_TOKENS, ...NATIVE_TOOLKIT_TOKENS]

interface FrameworkBlock {
  family:     'web' | 'native'
  token:      string
  kind:       'page' | 'layout' | 'components' | 'style' | 'animation' | 'script' | 'error'
  name?:      string
  errorType?: ArkzenErrorHandlerType
  raw:        string
  start:      number
  end:        number
  parent?:    string
  targets?:   string[]
  layout?:    string
  preamble?:  string
  files?:     ArkzenFileBody[]
}

const FRAMEWORK_OPENER_RE = new RegExp(
  `^[ \\t]*\\/\\*[ \\t]*@arkzen:(web|native):(?:(page|layout|components|style|animation|script):(${ALL_UI_TOKENS.join('|')})(?::([A-Za-z0-9_-]+))?|error:(404|500):(${ALL_UI_TOKENS.join('|')}))(?=[\\s*])`,
  'gm',
)

const FRAMEWORK_INLINE_LAYOUT_RE = /\/\* @arkzen:(?:web|native):page:(?:(?:vue|svelte|angular|dart|kt|swift):)?layout:(\+?[a-zA-Z0-9_-]+(?::[a-zA-Z0-9_-]+)?) \*\/\n?/

// Splits a components block on `@@file <FileName>` lines.
function splitFileBodies(raw: string): { preamble: string; files: ArkzenFileBody[] } | undefined {
  const lines = raw.split('\n')
  const files: ArkzenFileBody[] = []
  const pre: string[] = []
  let current: { name: string; body: string[] } | null = null
  for (const line of lines) {
    const m = line.match(/^@@file[ \t]+(\S+)[ \t]*$/)
    if (m) {
      if (current) files.push({ name: current.name, raw: current.body.join('\n').trim() })
      current = { name: m[1], body: [] }
      continue
    }
    if (current) current.body.push(line)
    else pre.push(line)
  }
  if (current) files.push({ name: (current as { name: string }).name, raw: (current as { body: string[] }).body.join('\n').trim() })
  if (files.length === 0) return undefined
  return { preamble: pre.join('\n').trim(), files }
}

function scanFrameworkBlocks(content: string): FrameworkBlock[] {
  const blocks: FrameworkBlock[] = []
  const re = new RegExp(FRAMEWORK_OPENER_RE.source, FRAMEWORK_OPENER_RE.flags)
  let m: RegExpExecArray | null

  while ((m = re.exec(content)) !== null) {
    const family = m[1] as 'web' | 'native'
    const kind   = (m[2] ?? 'error') as FrameworkBlock['kind']
    const token  = m[3] ?? m[6]
    const name   = m[4]
    const errorType = m[5] as ArkzenErrorHandlerType | undefined

    // The token must belong to the family. The tag validator explains a wrong one.
    const okToken = family === 'web'
      ? (WEB_FRAMEWORK_TOKENS as ReadonlyArray<string>).includes(token)
      : (NATIVE_TOOLKIT_TOKENS as ReadonlyArray<string>).includes(token)
    if (!okToken) continue
    // A closer (":end") shows up as name "end"
    if (name === 'end') continue
    // Names are required for page, layout and components, and not allowed for animation and error
    if ((kind === 'page' || kind === 'layout' || kind === 'components') && !name) continue
    if ((kind === 'animation' || kind === 'error') && name) continue

    const openIdx = m.index + m[0].search(/\S/)
    const headStart = m.index + m[0].length
    const openCommentEnd = findOpeningCommentEnd(content, openIdx, headStart)
    if (openCommentEnd === -1) continue

    const marker = frameworkMarker({ family, kind, token, name, errorType })
    const closeMarker = `/* @arkzen:${marker}:end */`
    const closeIdx = content.indexOf(closeMarker, openCommentEnd)
    if (closeIdx === -1) continue

    // Optional YAML header between the marker and the closing */ (layout parent, native page targets)
    let parent: string | undefined
    let targets: string[] | undefined
    const headText = content.slice(headStart, openCommentEnd).trim()
    if (headText) {
      let header: unknown
      try { header = yaml.load(headText) } catch (e) {
        throw new Error(`[Arkzen Parser] @arkzen:${marker} has an invalid YAML header: ${e instanceof Error ? e.message : String(e)}`)
      }
      if (header && typeof header === 'object' && !Array.isArray(header)) {
        const h = header as Record<string, unknown>
        if (typeof h.parent === 'string') parent = h.parent.trim()
        if (Array.isArray(h.targets)) targets = h.targets.map(String)
      }
    }

    let raw = content.slice(openCommentEnd + 2, closeIdx).trim()
    let layout: string | undefined
    if (kind === 'page') {
      const lm = raw.match(FRAMEWORK_INLINE_LAYOUT_RE)
      if (lm) { layout = lm[1]; raw = raw.replace(FRAMEWORK_INLINE_LAYOUT_RE, '').trim() }
      else layout = family === 'web' ? 'guest' : 'default'
    }

    const block: FrameworkBlock = {
      family, token, kind, raw,
      start: openIdx, end: closeIdx + closeMarker.length,
    }
    if (name) block.name = name
    if (errorType) block.errorType = errorType
    if (parent) block.parent = parent
    if (targets) block.targets = targets
    if (layout !== undefined) block.layout = layout
    if (kind === 'components') {
      const split = splitFileBodies(raw)
      if (split) { block.preamble = split.preamble; block.files = split.files }
    }
    blocks.push(block)

    re.lastIndex = Math.max(re.lastIndex, block.end)
  }
  return blocks
}

// Same length as the input, newlines kept, every character inside a framework block blanked.
function maskFrameworkBlocks(content: string, blocks: FrameworkBlock[]): string {
  if (blocks.length === 0) return content
  let out = ''
  let cursor = 0
  for (const b of [...blocks].sort((x, y) => x.start - y.start)) {
    if (b.start < cursor) continue
    out += content.slice(cursor, b.start) + content.slice(b.start, b.end).replace(/[^\n]/g, ' ')
    cursor = b.end
  }
  return out + content.slice(cursor)
}

function emptyFrameworkBlocks(): ArkzenFrameworkBlocks {
  return { pages: [], layouts: [], components: [], styles: [], scripts: [], errorHandlers: [] }
}

function groupFrameworkBlocks(blocks: FrameworkBlock[], family: 'web' | 'native'): Record<string, ArkzenFrameworkBlocks> | undefined {
  const out: Record<string, ArkzenFrameworkBlocks> = {}
  for (const b of blocks) {
    if (b.family !== family) continue
    const set = (out[b.token] ??= emptyFrameworkBlocks())
    const section: ArkzenFrameworkSection = { raw: b.raw, start: b.start, end: b.end, ...(b.name ? { name: b.name } : {}) }
    switch (b.kind) {
      case 'page': {
        const page: ArkzenFrameworkPage = { name: b.name!, layout: b.layout ?? (family === 'web' ? 'guest' : 'default'), raw: b.raw, start: b.start, end: b.end }
        if (b.targets) page.targets = b.targets
        set.pages.push(page)
        break
      }
      case 'layout':     set.layouts.push({ name: b.name!, raw: b.raw, ...(b.parent ? { parent: b.parent } : {}), ...(b.targets ? { targets: b.targets } : {}), start: b.start, end: b.end }); break
      case 'components': set.components.push({ ...section, ...(b.files ? { preamble: b.preamble ?? '', files: b.files } : {}) }); break
      case 'style':      if (b.name) set.styles.push(section); else set.styleGlobal = section; break
      case 'animation':  set.animation = section; break
      case 'script':     if (b.name) set.scripts.push(section); else set.script = section; break
      case 'error':      set.errorHandlers.push({ type: b.errorType!, raw: b.raw }); break
    }
  }
  return Object.keys(out).length > 0 ? out : undefined
}

function frameworkMarker(b: { family: string; kind: string; token: string; name?: string; errorType?: string }): string {
  return b.kind === 'error'
    ? `${b.family}:error:${b.errorType}:${b.token}`
    : `${b.family}:${b.kind}:${b.token}${b.name ? ':' + b.name : ''}`
}

// Structure rules the parser enforces. The contracts of each body are in validator.ts.
function validateFrameworkStructure(blocks: FrameworkBlock[]): void {
  const seen = new Set<string>()
  for (const b of blocks) {
    const marker = frameworkMarker(b)
    if (seen.has(marker)) throw new Error(`[Arkzen Parser] Duplicate @arkzen:${marker} block`)
    seen.add(marker)
    if (!b.raw.trim()) throw new Error(`[Arkzen Parser] @arkzen:${marker} is empty. Write its body or remove the block`)
  }
}

// The stack folder decides which syntax token this run reads (same detection idea as detectNativeTarget).
export function activeUiToken(): ArkzenWebFramework | ArkzenNativeToolkit | null {
  switch (path.basename(process.cwd())) {
    case 'vue': case 'nuxt': case 'vue-inertia': return 'vue'
    case 'svelte': case 'sveltekit':             return 'svelte'
    case 'angular':                              return 'angular'
    case 'flutter':                              return 'dart'
    case 'android': case 'compose-desktop':      return 'kt'
    case 'ios': case 'macos':                    return 'swift'
    default:                                     return null
  }
}

// ─────────────────────────────────────────────
// VALIDATION
// ─────────────────────────────────────────────

// ─────────────────────────────────────────────
// DSL TAG VALIDATOR v1.0
// Catches missing */ on code block opening tags and missing :end */ closing tags
// Runs BEFORE any parsing so errors are clear, not cascaded TypeScript crashes
// ─────────────────────────────────────────────

interface DslTagError {
  line:    number
  tag:     string
  problem: string
  fix:     string
}

// v7.0: updated for web: prefix. tagType now captures e.g. "web" from @arkzen:web:page:index
// so CODE_BLOCK_TAGS etc. match on the full prefix:subtype string instead.
const CODE_BLOCK_TAGS = [
  // web
  'web:components', 'web:layout', 'web:animation', 'web:script', 'web:page', 'web:style', 'web:error',
  // native — v10.0 / v10.4
  'native:components', 'native:layout', 'native:page', 'native:style', 'native:error',
  'native:animation:expo', 'native:animation:rn', 'native:animation:lynx',
  'native:script:expo', 'native:script:rn', 'native:script:lynx',
  // native Lynx — v10.3
  'native:page:lynx', 'native:layout:lynx', 'native:components:lynx', 'native:style:lynx', 'native:error:lynx',
  // frame blocks — v15.0 (new; checked for a same-line "*/" like the other code blocks)
  'native:frame', 'desktop:frame',
  // extension blocks - v17.0 (same-line */ for Shape C, a multi-line YAML opener for Shape B)
  ...EXT_CODE_TAGS,
  // package blocks - v18.0 (same line */ for Shape C, a multi-line YAML opener for Shape B)
  ...PKG_CODE_TAGS,
  // terminal blocks - v19.0 (same shapes as the extension blocks)
  ...TERM_CODE_TAGS,
  // operating system blocks - v20.0 (same shapes as the extension blocks)
  ...OS_CODE_TAGS,
]
const BODY_SEP_TAGS   = ['endpoint', 'handler', 'middleware', 'policy']
const YAML_ONLY_TAGS  = [
  'meta', 'meta:web', 'meta:native',
  'web:config', 'native:config', 'desktop:config',
  'database', 'api', 'routes', 'realtime', 'events', 'notifications', 'mail',
  'oauth',
  // extension YAML-only blocks - v17.0
  ...EXT_YAML_TAGS,
  // package YAML-only blocks - v18.0
  ...PKG_YAML_TAGS,
  // terminal YAML-only blocks - v19.0
  ...TERM_YAML_TAGS,
  // operating system YAML-only blocks - v20.0
  ...OS_YAML_TAGS,
]

function validateDslTags(content: string, filePath: string): void {
  const lines     = content.split('\n')
  const errors: DslTagError[] = []
  const tatemono  = path.basename(path.dirname(filePath))

  for (let i = 0; i < lines.length; i++) {
    const line    = lines[i]
    const lineNum = i + 1
    const trimmed = line.trim()

    if (!trimmed.startsWith('/* @arkzen:')) continue
    if (trimmed.includes(':end */'))        continue
    // v7.0: skip web:page:layout: inline declarations (no :end needed)
    if (trimmed.match(/^\/\* @arkzen:web:page:layout:/)) continue
    // v10.1: skip native:page:layout: inline declarations (same pattern as web)
    if (trimmed.match(/^\/\* @arkzen:native:page:layout:/)) continue

    // v7.0: capture full type including web: prefix e.g. "web:page", "web:style", "script"
    const tagMatch = trimmed.match(/^\/\* @arkzen:((?:web|native|desktop|ext|pkg|term|os):)?([a-zA-Z]+)/)
    if (!tagMatch) continue
    const tagType = tagMatch[1] ? `${tagMatch[1]}${tagMatch[2]}` : tagMatch[2]

    // v17.0: a typo in an ext block name gets a clear message instead of "Missing closing tag"
    if (tagType.startsWith('ext:') && ![...EXT_CODE_TAGS, ...EXT_YAML_TAGS].includes(tagType)) {
      errors.push({
        line:    lineNum,
        tag:     trimmed.replace('/* ', '').trim(),
        problem: `Unknown extension block "@arkzen:${tagType}"`,
        fix:     `Use one of: ${[...EXT_CODE_TAGS, ...EXT_YAML_TAGS].map(x => `@arkzen:${x}`).join(', ')}`,
      })
      continue
    }

    // v18.0: a typo in a pkg block name gets a clear message instead of "Missing closing tag"
    if (tagType.startsWith('pkg:') && ![...PKG_CODE_TAGS, ...PKG_YAML_TAGS].includes(tagType)) {
      errors.push({
        line:    lineNum,
        tag:     trimmed.replace('/* ', '').trim(),
        problem: `Unknown package block "@arkzen:${tagType}"`,
        fix:     `Use one of: ${[...PKG_CODE_TAGS, ...PKG_YAML_TAGS].map(x => `@arkzen:${x}`).join(', ')}`,
      })
      continue
    }

    // v19.0: same clear message for a typo in a terminal block name
    if (tagType.startsWith('term:') && ![...TERM_CODE_TAGS, ...TERM_YAML_TAGS].includes(tagType)) {
      errors.push({
        line:    lineNum,
        tag:     trimmed.replace('/* ', '').trim(),
        problem: `Unknown terminal block "@arkzen:${tagType}"`,
        fix:     `Use one of: ${[...TERM_CODE_TAGS, ...TERM_YAML_TAGS].map(x => `@arkzen:${x}`).join(', ')}`,
      })
      continue
    }

    // v20.0: same clear message for a typo in an operating system block name
    if (tagType.startsWith('os:') && ![...OS_CODE_TAGS, ...OS_YAML_TAGS].includes(tagType)) {
      errors.push({
        line:    lineNum,
        tag:     trimmed.replace('/* ', '').trim(),
        problem: `Unknown operating system block "@arkzen:${tagType}"`,
        fix:     `Use one of: ${[...OS_CODE_TAGS, ...OS_YAML_TAGS].map(x => `@arkzen:${x}`).join(', ')}`,
      })
      continue
    }

    // v21.0: a framework token in the wrong family (web:page:kt:x, native:page:vue:x) gets a clear message
    {
      const wrong = trimmed.match(/^\/\* @arkzen:(web|native):(?:page|layout|components|style|animation|script):([a-z]+)\b/)
        ?? trimmed.match(/^\/\* @arkzen:(web|native):error:(?:404|500):([a-z]+)\b/)
      if (wrong) {
        const [, fam, tok] = wrong
        const inWeb    = (WEB_FRAMEWORK_TOKENS as ReadonlyArray<string>).includes(tok)
        const inNative = (NATIVE_TOOLKIT_TOKENS as ReadonlyArray<string>).includes(tok)
        if ((fam === 'web' && inNative) || (fam === 'native' && inWeb)) {
          errors.push({
            line:    lineNum,
            tag:     trimmed.replace('/* ', '').trim(),
            problem: `"${tok}" is a ${inWeb ? 'web framework' : 'native toolkit'} token and cannot be used in a ${fam} block`,
            fix:     `Web tokens: ${WEB_FRAMEWORK_TOKENS.join(', ')}. Native tokens: ${NATIVE_TOOLKIT_TOKENS.join(', ')}`,
          })
          continue
        }
      }
    }

    const hasInlineClose = trimmed.endsWith('*/')

    // v11.0: web:layout and native:layout allow multi-line opening comments
    // for YAML metadata (e.g. parent: shell). The parser handles these via
    // findOpeningCommentEnd — skip the inline-close requirement for them.
    // v21.0: a native page of the new toolkits (dart, kt, swift) may open with a YAML header (`targets:`)
    const isFrameworkNativePage = tagType === 'native:page' && /^\/\* @arkzen:native:page:(?:dart|kt|swift):/.test(trimmed)
    const isLayoutTag = tagType === 'web:layout' || tagType === 'native:layout' || isFrameworkNativePage
    // v17.0: ext code blocks may also open with a multi-line YAML header (Shape B)
    // v19.0: terminal code blocks take the same two opening shapes
    const isTermCodeTag = TERM_CODE_TAGS.includes(tagType)
    // v20.0: operating system code blocks take the same two opening shapes
    const isOsCodeTag = OS_CODE_TAGS.includes(tagType)
    const isExtCodeTag = EXT_CODE_TAGS.includes(tagType) || PKG_CODE_TAGS.includes(tagType) || isTermCodeTag || isOsCodeTag

    // Code blocks must have */ on same line (except layout tags with YAML metadata)
    if (CODE_BLOCK_TAGS.includes(tagType) && !hasInlineClose && !isLayoutTag && !isExtCodeTag) {
      const fullTag = trimmed.replace('/* ', '').trim()
      errors.push({
        line:    lineNum,
        tag:     fullTag,
        problem: `Missing \`*/\` on opening tag`,
        fix:     `Change to: ${trimmed.trimEnd()} */`,
      })
    }

    // v11.0: layout tags with multi-line comments must still close with */
    // Scan ahead to ensure the opening comment is properly terminated
    if ((isLayoutTag || isExtCodeTag) && !hasInlineClose) {
      let closed = false
      const lookAhead = isExtCodeTag ? 120 : 10
      for (let j = i + 1; j < Math.min(i + lookAhead, lines.length); j++) {
        if (lines[j].trim() === '*/') { closed = true; break }
      }
      if (!closed) {
        const fullTag = trimmed.replace('/* ', '').trim()
        errors.push({
          line:    lineNum,
          tag:     fullTag,
          problem: `Multi-line ${isOsCodeTag ? 'operating system block' : isTermCodeTag ? 'terminal block' : isExtCodeTag ? 'extension block' : 'layout'} opening comment is missing closing \`*/\``,
          fix:     `Add \`*/\` on its own line after the YAML metadata`,
        })
      }
    }

    // Body separator blocks must have */ on the next line
    if (BODY_SEP_TAGS.includes(tagType) && !hasInlineClose) {
      const nextLine = lines[i + 1]?.trim() ?? ''
      if (nextLine !== '*/') {
        const fullTag = trimmed.replace('/* ', '').trim()
        errors.push({
          line:    lineNum,
          tag:     fullTag,
          problem: `Missing body separator \`*/\` on line ${lineNum + 1}`,
          fix:     `Add \`*/\` on the line immediately after the opening tag`,
        })
      }
    }

    // Every non-YAML block must have a matching :end */
    if (YAML_ONLY_TAGS.includes(tagType)) continue

    const identMatch = trimmed.match(/^\/\* @arkzen:([a-zA-Z][a-zA-Z0-9:_\-{}.]*)/);
    if (!identMatch) continue
    const fullIdent = identMatch[1].replace(/\s*\*\/$/, '').trim()

    const endMarker = `/* @arkzen:${fullIdent}:end */`
    if (!content.includes(endMarker)) {
      errors.push({
        line:    lineNum,
        tag:     `@arkzen:${fullIdent}`,
        problem: `Missing closing tag`,
        fix:     `Add \`/* @arkzen:${fullIdent}:end */\` after the block content`,
      })
    }
  }

  if (errors.length === 0) return

  // Terminal output
  const R = '\x1b[31m', Y = '\x1b[33m', C = '\x1b[36m', B = '\x1b[1m', X = '\x1b[0m', D = '\x1b[2m'

  console.error(`\n${R}${B}╔════════════════════════════════════════════════════╗`)
  console.error(`║         ARKZEN DSL ERROR — ${tatemono.padEnd(23)}║`)
  console.error(`╚════════════════════════════════════════════════════╝${X}`)
  console.error(`${D}  ${filePath}${X}\n`)

  for (const err of errors) {
    console.error(`  ${R}✖${X} ${B}Line ${err.line}${X} — ${C}${err.tag}${X}`)
    console.error(`    ${Y}Problem:${X} ${err.problem}`)
    console.error(`    ${Y}Fix:${X}     ${err.fix}`)
    console.error()
  }

  console.error(`${R}${B}  ${errors.length} DSL error(s). Fix these before the engine runs.${X}\n`)

  // Write error JSON for UI overlay
  try {
    const errorDir = path.resolve(__dirname, '../../public/arkzen-errors')
    fs.mkdirSync(errorDir, { recursive: true })
    fs.writeFileSync(
      path.join(errorDir, `${tatemono}.json`),
      JSON.stringify({ tatemono, filePath, errors, timestamp: Date.now() }, null, 2),
      'utf-8'
    )
  } catch { /* silently skip */ }

  throw new Error(`[Arkzen DSL Error] ${tatemono}: ${errors.length} tag error(s). See terminal for details.`)
}

function validateFileName(filePath: string, meta: ArkzenMeta): void {
  const fileName = path.basename(filePath, '.tsx')
  if (fileName === 'core') return
  if (fileName !== meta.name) {
    throw new Error(
      `[Arkzen Parser] File name "${fileName}" does not match meta.name "${meta.name}".`
    )
  }
}

function validateTableNames(databases: ArkzenDatabase[]): void {
  for (const db of databases) {
    if (!/^[a-z][a-z0-9_]*$/.test(db.table)) {
      throw new Error(
        `[Arkzen Parser] Table name "${db.table}" must be lowercase snake_case`
      )
    }
  }
}

function validateNoDuplicateTables(databases: ArkzenDatabase[]): void {
  const seen = new Set<string>()
  for (const db of databases) {
    if (seen.has(db.table)) {
      throw new Error(`[Arkzen Parser] Duplicate table declared: "${db.table}"`)
    }
    seen.add(db.table)
  }
}

function validateNoDuplicateControllers(apis: ArkzenApi[]): void {
  const seen = new Set<string>()
  for (const api of apis) {
    if (seen.has(api.controller)) {
      throw new Error(`[Arkzen Parser] Duplicate controller declared: "${api.controller}"`)
    }
    seen.add(api.controller)
  }
}

function validatePages(
  pages:           ArkzenPage[],
  errorHandlers:   ArkzenErrorHandler[],
  nativePages:     ArkzenPage[],
  nativeLynxPages: ArkzenPage[],
  hasFreeFiles:    boolean = false,
  hasExt:          boolean = false,
  hasPkg:          boolean = false,
  hasTerm:         boolean = false,
  hasOs:           boolean = false,
  hasFramework:    boolean = false
): void {
  // v14.1: a tatemono made only of @arkzen:file blocks needs no pages
  // v10.0: valid if has web pages, native pages, or error handlers
  // v10.3: nativeLynxPages also counts as valid
  // A native-only tatemono has zero web pages — that's fine
  // v20.0: a tatemono with @arkzen:os blocks needs no page either (the validator checks the os contracts)
  // v17.0: a tatemono with @arkzen:ext blocks needs no page either (the validator checks the ext contracts)
  if (!hasFreeFiles && !hasExt && !hasPkg && !hasTerm && !hasOs && !hasFramework && pages.length === 0 && errorHandlers.length === 0 && nativePages.length === 0 && nativeLynxPages.length === 0) {
    throw new Error('[Arkzen Parser] At least one @arkzen:web:page:name, @arkzen:native:page:name, or @arkzen:native:page:lynx:name section is required')
  }
  const seen = new Set<string>()
  for (const page of pages) {
    if (seen.has(page.name)) {
      throw new Error(`[Arkzen Parser] Duplicate web page declared: "${page.name}"`)
    }
    seen.add(page.name)
  }
  const nativeSeen = new Map<string, 'expo' | 'rn' | null>()
  for (const page of nativePages) {
    const target = page.raw.match(/@arkzen:(?:resolved:import|import:)\s*:?\s*(expo|rn)/)?.[1] as 'expo' | 'rn' | undefined
    const previousTarget = nativeSeen.get(page.name)
    if (nativeSeen.has(page.name) && (!target || !previousTarget || target === previousTarget)) {
      throw new Error(`[Arkzen Parser] Duplicate native page declared: "${page.name}"`)
    }
    nativeSeen.set(page.name, target ?? null)
  }
  const lynxSeen = new Set<string>()
  for (const page of nativeLynxPages) {
    if (lynxSeen.has(page.name)) {
      throw new Error(`[Arkzen Parser] Duplicate native Lynx page declared: "${page.name}"`)
    }
    lynxSeen.add(page.name)
  }
}

// ─────────────────────────────────────────────
// MAIN PARSER
// ─────────────────────────────────────────────

export function parseTatemono(filePath: string): ParsedTatemono {
  console.log(`[Arkzen Parser] Parsing: ${filePath}`)

  if (!fs.existsSync(filePath)) {
    throw new Error(`[Arkzen Parser] File not found: ${filePath}`)
  }

  if (!filePath.endsWith('.tsx')) {
    throw new Error(`[Arkzen Parser] Tatemono files must be .tsx: ${filePath}`)
  }

  const content  = fs.readFileSync(filePath, 'utf-8')
  const fileName = path.basename(filePath, '.tsx')

  // v13.0: the active backend decides which code-block variant is read
  ACTIVE_VARIANT = activeBackendVariant(filePath)

  // v21.0: framework and toolkit UI blocks are read on their own and blanked out of the
  // content the React parsers see (identical text when a Tatemono has none of them)
  const fwBlocks = scanFrameworkBlocks(content)
  const uiContent = maskFrameworkBlocks(content, fwBlocks)

  const meta         = parseMeta(content)
  const webMeta      = parseWebMeta(content)      // v9.0: @arkzen:meta:web
  const nativeMeta   = parseNativeMeta(content)   // v10.0: @arkzen:meta:native
  const config       = parseConfig(content)
  const nativeConfig = parseNativeConfig(content) // v10.0: @arkzen:native:config
  const desktopConfig = parseDesktopConfig(content)
  const databases    = parseAllDatabases(content)
  const customRoutes = parseAllCustomRoutes(content)  // internally calls parseAllHandlerSnippets
  const pages        = parseAllPages(uiContent)
  const layouts      = parseAllLayouts(uiContent)
  const components   = parseAllComponents(uiContent)
  const styles       = parseAllStyles(uiContent)  // ← v6.4: CSS + CSS Modules
  const errorHandlers = parseAllErrorHandlers(uiContent)

  // v6.3: parse endpoint bodies BEFORE apis so we can attach them
  const endpointBodies = parseAllEndpointBodies(content)
  const apisRaw        = parseAllApis(content)
  const apis = apisRaw.map(api => ({
    ...api,
    endpoints: Object.fromEntries(
      Object.entries(api.endpoints).map(([name, endpoint]) => [
        name,
        endpointBodies[name] ? { ...endpoint, body: endpointBodies[name] } : endpoint,
      ])
    ),
  }))

  // v6.3: middleware snippets (name → base64 PHP body)
  const middlewareSnippets = parseAllMiddlewareSnippets(content)

  // v6.0: policy snippets (methodName → base64 PHP body)
  const policySnippets = parseAllPolicySnippets(content)

  // Repeatable sections
  const realtimes     = parseAllRealtime(content)
  const events        = parseAllEvents(content)
  const jobs          = parseAllJobs(content)
  const notifications = parseAllNotifications(content)  // ← v6.1: dedicated parser
  const mails         = parseAllMails(content)          // ← v6.1: dedicated parser
  const consoles      = parseAllConsoles(content)

  // v7.0: @arkzen:web:animation — strict, no fallback
  const animation = extractSectionWithPosition(uiContent, 'web:animation') ?? undefined

  // v8.0: @arkzen:web:script (global) + @arkzen:web:script:name (named)
  const script  = parseGlobalScript(uiContent)
  const scripts = parseAllNamedScripts(uiContent)

  // v10.0 / v10.4: native blocks
  const nativeComponents     = parseAllNativeComponents(uiContent)
  const nativeLayouts        = parseAllNativeLayouts(uiContent)
  const nativeStyleGlobal    = parseGlobalNativeStyle(uiContent)         // v10.6: @arkzen:native:style (global)
  const nativeStyles         = parseAllNativeStyles(uiContent)
  const nativePages          = parseAllNativePages(uiContent)
  const nativeAnimationExpo  = parseNativeAnimationExpo(uiContent)   // v10.4: Expo-specific
  const nativeAnimationRN    = parseNativeAnimationRN(uiContent)     // v10.4: Bare RN-specific
  const nativeAnimationLynx  = parseNativeAnimationLynx(uiContent)
  const nativeScriptExpo     = parseGlobalNativeScriptExpo(uiContent)  // v10.4
  const nativeScriptRN       = parseGlobalNativeScriptRN(uiContent)    // v10.4
  const nativeScriptLynx     = parseGlobalNativeScriptLynx(uiContent)  // v10.4
  const nativeScriptsExpo    = parseAllNamedNativeScriptsExpo(uiContent)  // v10.4
  const nativeScriptsRN      = parseAllNamedNativeScriptsRN(uiContent)    // v10.4
  const nativeScriptsLynx    = parseAllNamedNativeScriptsLynx(uiContent)  // v10.4
  const nativeErrorHandlers  = parseAllNativeErrorHandlers(uiContent)  // v10.2
  // v10.3: Lynx-only blocks
  const nativeLynxPages        = parseAllNativeLynxPages(uiContent)
  const nativeLynxLayouts      = parseAllNativeLynxLayouts(uiContent)
  const nativeLynxComponents   = parseAllNativeLynxComponents(uiContent)
  const nativeLynxStyleGlobal  = parseGlobalNativeLynxStyle(uiContent)
  const nativeLynxStyles       = parseAllNativeLynxStyles(uiContent)
  const nativeLynxErrorHandlers = parseAllNativeLynxErrorHandlers(uiContent)



  validateDslTags(content, filePath)

  // v15.0: frame blocks (opt-in; undefined when the Tatemono declares none)
  const frames = parseFrames(content)

  // v17.0: extension blocks (opt-in; undefined when the Tatemono declares none)
  const ext = parseExt(content)

  // v18.0: package blocks (opt-in; undefined when the Tatemono declares none)
  const pkg = parsePkg(content)

  // v19.0: terminal blocks (opt-in; undefined when the Tatemono declares none)
  const term = parseTerm(content)

  // v20.0: operating system blocks (opt-in; undefined when the Tatemono declares none)
  const os = parseOs(content)

  // v21.0: framework and toolkit UI blocks (opt-in; undefined when the Tatemono declares none)
  validateFrameworkStructure(fwBlocks)
  const webFrameworks  = groupFrameworkBlocks(fwBlocks, 'web')
  const nativeToolkits = groupFrameworkBlocks(fwBlocks, 'native')

  // Clear any existing DSL error file for this tatemono on successful parse
  try {
    const tatemono  = path.basename(path.dirname(filePath))
    const errorFile = path.resolve(__dirname, '../../public/arkzen-errors', `${tatemono}.json`)
    if (fs.existsSync(errorFile)) fs.unlinkSync(errorFile)
  } catch { /* ignore */ }

  validateFileName(filePath, meta)
  validateTableNames(databases)
  validateNoDuplicateTables(databases)
  validateNoDuplicateControllers(apis)
  // Per-page metadata. Screens without their own title take the one from the page metadata.
  const { pages: pageMeta, warnings: pageMetaWarnings } = parsePageMeta(content)
  for (const warning of pageMetaWarnings) console.warn(`[Arkzen Parser] ⚠ ${warning}`)
  for (const screen of term?.screens ?? []) {
    const data = screen.data as Record<string, unknown> | null
    const { title, description, footer_hint } = pageMeta.term?.[screen.name] ?? {}
    if (data && typeof data === 'object') {
      if (title && !data.title) data.title = title
      if (description && !data.description) data.description = description
      if (footer_hint && !data.footer_hint) data.footer_hint = footer_hint
    }
  }
  for (const [name, block] of [['popup', ext?.popup], ['sidepanel', ext?.sidepanel], ...(ext?.pages ?? []).map(p => [p.name, p] as const)] as const) {
    const title = pageMeta.ext?.[name as string]?.title
    const header = (block as { header?: Record<string, unknown> } | undefined)?.header
    if (header && title && !header.title) header.title = title
  }

  validatePages(pages, errorHandlers, nativePages, nativeLynxPages, content.includes('/* @arkzen:file:'), ext !== undefined, pkg !== undefined, term !== undefined, os !== undefined, fwBlocks.some(b => b.kind === 'page'))

  const hasBackend =
    databases.length     > 0 ||
    apis.length          > 0 ||
    customRoutes.length  > 0 ||
    events.length        > 0 ||
    realtimes.length     > 0 ||
    jobs.length          > 0 ||
    notifications.length > 0 ||
    mails.length         > 0 ||
    consoles.length      > 0

  const isStatic = !hasBackend

  const parsed: ParsedTatemono = {
    filePath,
    fileName,
    meta,
    webMeta,       // v9.0
    // Cast keeps each stack's types/index.ts untouched
    ...(Object.keys(pageMeta).length ? ({ pageMeta } as object) : {}),
    nativeMeta,    // v10.0
    config,
    nativeConfig,  // v10.0
    desktopConfig,
    databases,
    apis,
    customRoutes,
    pages,
    layouts,
    components,
    styles,
    errorHandlers,
    realtimes,
    events,
    jobs,
    notifications,
    mails,
    consoles,
    middlewareSnippets,
    policySnippets,
    animation,
    script,
    scripts,
    // v10.0 / v10.4: native platform blocks
    nativePages,
    nativeLayouts,
    nativeComponents,
    nativeStyleGlobal,        // v10.6: @arkzen:native:style (global)
    nativeStyles,
    nativeAnimationExpo,      // v10.4: @arkzen:native:animation:expo
    nativeAnimationRN,        // v10.4: @arkzen:native:animation:rn
    nativeAnimationLynx,
    nativeScriptExpo,         // v10.4: global @arkzen:native:script:expo
    nativeScriptRN,           // v10.4: global @arkzen:native:script:rn
    nativeScriptLynx,         // v10.4: global @arkzen:native:script:lynx
    nativeScriptsExpo,        // v10.4: named @arkzen:native:script:expo:name
    nativeScriptsRN,          // v10.4: named @arkzen:native:script:rn:name
    nativeScriptsLynx,        // v10.4: named @arkzen:native:script:lynx:name
    nativeErrorHandlers,      // v10.2
    // v10.3: Lynx-only blocks
    nativeLynxPages,
    nativeLynxLayouts,
    nativeLynxComponents,
    nativeLynxStyleGlobal,
    nativeLynxStyles,
    nativeLynxErrorHandlers,
    ...(frames ? { frames } : {}),   // v15.0
    ...(ext ? { ext } : {}),         // v17.0
    ...(pkg ? { pkg } : {}),         // v18.0
    ...(term ? { term } : {}),       // v19.0
    ...(os ? { os } : {}),           // v20.0
    ...(webFrameworks  ? { webFrameworks: webFrameworks as ParsedTatemono['webFrameworks'] }   : {}),   // v21.0
    ...(nativeToolkits ? { nativeToolkits: nativeToolkits as ParsedTatemono['nativeToolkits'] } : {}),   // v21.0
  }

  console.log(`[Arkzen Parser] ✓ Parsed: ${meta.name} v${meta.version}`)
  console.log(`[Arkzen Parser]   Auth: ${meta.auth} | Static: ${isStatic}`)
  if (webMeta) {
    const webMetaParts = [
      webMeta.title       && `title`,
      webMeta.favicon     && `favicon`,
      webMeta.label       && `label`,
      webMeta.og          && `og`,
      webMeta.twitter     && `twitter`,
      webMeta.pwa         && `pwa`,
    ].filter(Boolean)
    console.log(`[Arkzen Parser]   Web meta: ${webMetaParts.join(', ') || 'present'}`)
  }
  console.log(`[Arkzen Parser]   Pages (${pages.length}): ${pages.map(p => `${p.name}[${p.layout}]`).join(', ')}`)
  if (errorHandlers.length)       console.log(`[Arkzen Parser]   Error handlers (${errorHandlers.length}): ${errorHandlers.map(e => e.type).join(', ')}`)
  if (nativeErrorHandlers.length) console.log(`[Arkzen Parser]   Native error handlers (${nativeErrorHandlers.length}): ${nativeErrorHandlers.map(e => e.type).join(', ')}`)
  if (databases.length)      console.log(`[Arkzen Parser]   Tables (${databases.length}): ${databases.map(d => d.table).join(', ')}`)
  if (apis.length)           console.log(`[Arkzen Parser]   Resources (${apis.length}): ${apis.map(a => a.model).join(', ')}`)
  if (customRoutes.length)   console.log(`[Arkzen Parser]   Custom routes (${customRoutes.length}): ${customRoutes.map(c => c.controller).join(', ')}`)
  if (events.length)         console.log(`[Arkzen Parser]   Events (${events.length}): ${events.length} block(s)`)
  if (realtimes.length)      console.log(`[Arkzen Parser]   Realtime (${realtimes.length}): ${realtimes.length} block(s)`)
  if (jobs.length)           console.log(`[Arkzen Parser]   Jobs (${jobs.length}): ${jobs.length} block(s)`)
  if (notifications.length)  console.log(`[Arkzen Parser]   Notifications (${notifications.length}): ${notifications.length} block(s)`)
  if (mails.length)          console.log(`[Arkzen Parser]   Mail (${mails.length}): ${mails.length} block(s)`)
  if (consoles.length)       console.log(`[Arkzen Parser]   Console (${consoles.length}): ${consoles.length} block(s)`)
  if (styles.length)         console.log(`[Arkzen Parser]   Styles (${styles.length}): ${styles.filter(s => !s.name).length} global + ${styles.filter(s => s.name).length} module(s)`)
  if (Object.keys(middlewareSnippets).length > 0)
    console.log(`[Arkzen Parser]   Middleware snippets: ${Object.keys(middlewareSnippets).join(', ')}`)
  if (Object.keys(policySnippets).length > 0)
    console.log(`[Arkzen Parser]   Policy snippets: ${Object.keys(policySnippets).join(', ')}`)
  if (script)                console.log(`[Arkzen Parser]   Script: global web`)
  if (scripts.length > 0)   console.log(`[Arkzen Parser]   Scripts (${scripts.length}): named web blocks`)
  if (nativePages.length > 0 || nativeComponents.length > 0 || nativeMeta) {
    console.log(`[Arkzen Parser]   ── Native (Expo / Bare RN) ──`)
    if (nativeMeta)                      console.log(`[Arkzen Parser]   Native meta: ${nativeMeta.expo?.bundle_id ?? 'present'}`)
    if (nativePages.length)              console.log(`[Arkzen Parser]   Native pages (${nativePages.length}): ${nativePages.map(p => `${p.name}[${p.layout}]`).join(', ')}`)
    if (nativeComponents.length)         console.log(`[Arkzen Parser]   Native components (${nativeComponents.length})`)
    if (nativeLayouts.length)            console.log(`[Arkzen Parser]   Native layouts (${nativeLayouts.length})`)
    if (nativeStyleGlobal)               console.log(`[Arkzen Parser]   Native style (global)`)
    if (nativeStyles.length)             console.log(`[Arkzen Parser]   Native styles (${nativeStyles.length})`)
    if (nativeAnimationExpo)             console.log(`[Arkzen Parser]   Native animation: :expo block`)
    if (nativeAnimationRN)               console.log(`[Arkzen Parser]   Native animation: :rn block`)
    if (nativeScriptExpo)                console.log(`[Arkzen Parser]   Native script: global :expo`)
    if (nativeScriptRN)                  console.log(`[Arkzen Parser]   Native script: global :rn`)
    if (nativeScriptsExpo.length)        console.log(`[Arkzen Parser]   Native scripts expo (${nativeScriptsExpo.length}): named blocks`)
    if (nativeScriptsRN.length)          console.log(`[Arkzen Parser]   Native scripts rn (${nativeScriptsRN.length}): named blocks`)
  }
  if (frames) console.log(`[Arkzen Parser]   Frames: ${Object.keys(frames).join(', ')}`)
  for (const [family, groups] of [['Web', webFrameworks], ['Native', nativeToolkits]] as const) {
    for (const [token, set] of Object.entries(groups ?? {})) {
      const parts = [
        set.pages.length      > 0 && `pages (${set.pages.map(p => p.name).join(', ')})`,
        set.layouts.length    > 0 && `layouts (${set.layouts.length})`,
        set.components.length > 0 && `components (${set.components.length})`,
        (set.styleGlobal || set.styles.length > 0) && `styles`,
        set.animation         && 'animation',
        (set.script || set.scripts.length > 0) && 'scripts',
        set.errorHandlers.length > 0 && `errors (${set.errorHandlers.map(e => e.type).join(', ')})`,
      ].filter(Boolean)
      console.log(`[Arkzen Parser]   ── ${family} :${token} ── ${parts.join(', ')}`)
    }
  }
  if (ext) {
    const extParts = [
      ext.project    && 'project',
      ext.popup      && 'popup',
      ext.sidepanel  && 'sidepanel',
      ext.background && 'background',
      ext.pages.length    > 0 && `pages (${ext.pages.map(x => x.name).join(', ')})`,
      ext.contents.length > 0 && `content (${ext.contents.map(x => x.name).join(', ')})`,
      ext.scripts.length  > 0 && `scripts (${ext.scripts.map(x => x.name).join(', ')})`,
      ext.commands   && 'commands',
      ext.menus      && 'menus',
      ext.rules      && 'rules',
      ext.locales.length  > 0 && `locales (${ext.locales.map(x => x.name).join(', ')})`,
      ext.export     && 'export',
    ].filter(Boolean)
    console.log(`[Arkzen Parser]   Extension: ${extParts.join(', ')}`)
  }
  if (pkg) {
    const kinds = new Set(pkg.blocks.map(b => b.kind))
    const pkgParts = [...kinds].map(k => {
      const n = pkg.blocks.filter(b => b.kind === k).length
      return n > 1 ? `${k} (${n})` : k
    })
    console.log(`[Arkzen Parser]   Package: ${pkgParts.join(', ')}`)
  }
  if (term) {
    const termParts = [
      term.project   && 'project',
      term.runtimes.length > 0 && `runtimes (${term.runtimes.map(x => x.lang).join(', ')})`,
      term.commands.length > 0 && `commands (${term.commands.map(x => x.name).join(', ')})`,
      term.prompts.length  > 0 && `prompts (${term.prompts.map(x => x.name).join(', ')})`,
      term.screens.length  > 0 && `screens (${term.screens.map(x => x.name).join(', ')})`,
      term.data.length     > 0 && `data (${term.data.map(x => x.name).join(', ')})`,
      term.loops.length    > 0 && `loops (${term.loops.map(x => x.name).join(', ')})`,
      term.keymaps.length  > 0 && `keymaps (${term.keymaps.length})`,
      term.config    && 'config',
      term.theme     && 'theme',
      term.assets    && 'assets',
      term.export    && 'export',
      term.handlers.length > 0 && `handlers (${term.handlers.length})`,
      term.views.length    > 0 && `views (${term.views.length})`,
      term.scripts.length  > 0 && `scripts (${term.scripts.length})`,
      term.tests.length    > 0 && `tests (${term.tests.length})`,
      term.readme    && 'readme',
    ].filter(Boolean)
    console.log(`[Arkzen Parser]   Terminal: ${termParts.join(', ')}`)
  }
  if (os) {
    const osParts = [
      os.projects.length > 0 && `projects (${os.projects.map(x => x.name ?? 'default').join(', ')})`,
      os.targets.length  > 0 && `targets (${os.targets.map(x => x.name).join(', ')})`,
      os.config      && 'config',
      os.boot        && 'boot',
      os.memory      && 'memory',
      os.interrupts  && 'interrupts',
      os.scheduler   && 'scheduler',
      os.syscalls.length > 0 && `syscalls (${os.syscalls.map(x => x.name).join(', ')})`,
      os.drivers.length  > 0 && `drivers (${os.drivers.map(x => x.name).join(', ')})`,
      os.fs          && 'fs',
      os.userland.length > 0 && `userland (${os.userland.map(x => x.name).join(', ')})`,
      os.shell       && 'shell',
      os.image       && 'image',
      os.run         && 'run',
      os.tests.length    > 0 && `tests (${os.tests.map(x => x.name).join(', ')})`,
      os.assets      && 'assets',
      os.distro      && 'distro',
      os.board       && 'board',
      os.sources.length  > 0 && `sources (${os.sources.length})`,
      os.readme      && 'readme',
    ].filter(Boolean)
    console.log(`[Arkzen Parser]   Operating system: ${osParts.join(', ')}`)
  }
  if (nativeLynxPages.length > 0 || nativeLynxLayouts.length > 0 || nativeLynxComponents.length > 0 || nativeLynxStyleGlobal || nativeLynxStyles.length > 0 || nativeLynxErrorHandlers.length > 0 || nativeAnimationLynx || nativeScriptLynx || nativeScriptsLynx.length > 0) {
    console.log(`[Arkzen Parser]   ── Native (Lynx) ──`)
    if (nativeLynxPages.length)         console.log(`[Arkzen Parser]   Lynx pages (${nativeLynxPages.length}): ${nativeLynxPages.map(p => p.name).join(', ')}`)
    if (nativeLynxLayouts.length)       console.log(`[Arkzen Parser]   Lynx layouts (${nativeLynxLayouts.length})`)
    if (nativeLynxComponents.length)    console.log(`[Arkzen Parser]   Lynx components (${nativeLynxComponents.length})`)
    if (nativeLynxStyleGlobal)          console.log(`[Arkzen Parser]   Lynx style: global`)
    if (nativeLynxStyles.length)        console.log(`[Arkzen Parser]   Lynx styles (${nativeLynxStyles.length}): named blocks`)
    if (nativeAnimationLynx)            console.log(`[Arkzen Parser]   Lynx animation: :lynx block`)
    if (nativeScriptLynx)               console.log(`[Arkzen Parser]   Lynx script: global`)
    if (nativeScriptsLynx.length)       console.log(`[Arkzen Parser]   Lynx scripts (${nativeScriptsLynx.length}): named blocks`)
    if (nativeLynxErrorHandlers.length) console.log(`[Arkzen Parser]   Lynx error handlers (${nativeLynxErrorHandlers.length}): ${nativeLynxErrorHandlers.map(e => e.type).join(', ')}`)
  }

  return parsed
}

export function hasSections(filePath: string) {
  const content = fs.readFileSync(filePath, 'utf-8')
  return {
    // shared
    meta:               content.includes('/* @arkzen:meta'),
    database:           content.includes('/* @arkzen:database'),
    api:                content.includes('/* @arkzen:api'),
    routes:             content.includes('/* @arkzen:routes'),
    // web
    metaWeb:            /\/\* @arkzen:meta:web(?!:page:)/.test(content),
    config:             content.includes('/* @arkzen:web:config'),
    components:         content.includes('/* @arkzen:web:components:'),
    page:               content.includes('/* @arkzen:web:page:'),
    animation:          content.includes('/* @arkzen:web:animation'),
    script:             content.includes('/* @arkzen:web:script'),
    errorHandler:       content.includes('/* @arkzen:web:error:'),
    // native — v10.0 / v10.4
    metaNative:              /\/\* @arkzen:meta:native(?!:page:)/.test(content),
    nativeConfig:            content.includes('/* @arkzen:native:config'),
    nativeComponents:        content.includes('/* @arkzen:native:components:'),
    nativePage:              content.includes('/* @arkzen:native:page:') && !content.includes('/* @arkzen:native:page:lynx:'),
    nativeLayout:            content.includes('/* @arkzen:native:layout:') && !content.includes('/* @arkzen:native:layout:lynx:'),
    nativeStyle:             content.includes('/* @arkzen:native:style:') && !content.includes('/* @arkzen:native:style:lynx'),
    nativeStyleGlobal:       content.includes('/* @arkzen:native:style */'),      // v10.6: global unnamed
    nativeAnimationExpo:     content.includes('/* @arkzen:native:animation:expo'),
    nativeAnimationRN:       content.includes('/* @arkzen:native:animation:rn'),
    nativeScriptExpo:        content.includes('/* @arkzen:native:script:expo'),
    nativeScriptRN:          content.includes('/* @arkzen:native:script:rn'),
    // native Lynx — v10.3 / v10.4
    nativeLynxPage:          content.includes('/* @arkzen:native:page:lynx:'),
    nativeLynxLayout:        content.includes('/* @arkzen:native:layout:lynx:'),
    nativeLynxComponents:    content.includes('/* @arkzen:native:components:lynx:'),
    nativeLynxStyleGlobal:   content.includes('/* @arkzen:native:style:lynx */'),
    nativeLynxStyle:         content.includes('/* @arkzen:native:style:lynx:'),
    nativeLynxErrorHandler:  content.includes('/* @arkzen:native:error:') && content.includes(':lynx */'),
    nativeAnimationLynx:     content.includes('/* @arkzen:native:animation:lynx'),
    nativeScriptLynx:        content.includes('/* @arkzen:native:script:lynx'),
    // framework and toolkit UI - v21.0
    webFrameworkPage:        /\/\* @arkzen:web:page:(?:vue|svelte|angular):/.test(content),
    nativeToolkitPage:       /\/\* @arkzen:native:page:(?:dart|kt|swift):/.test(content),
    // extension - v17.0
    ext:                     content.includes('/* @arkzen:ext:'),
    // package - v18.0
    pkg:                     content.includes('/* @arkzen:pkg:'),
    // terminal - v19.0
    term:                    content.includes('/* @arkzen:term:'),
    // operating system - v20.0
    os:                      content.includes('/* @arkzen:os:'),
  }
}

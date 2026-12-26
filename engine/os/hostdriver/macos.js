// kind: driver, host: macos. Writes a DriverKit extension project (a dext, which runs in user space): your C++ and
// .iig sources, an Info.plist, an entitlements file, an XcodeGen project and a build script. Pluffy cannot build it
// here: that needs macOS and Xcode. It never signs, never installs and never activates an extension. Apple grants the
// DriverKit entitlements to a developer account; Pluffy writes the names you list and nothing else.
import fs from 'node:fs'
import path from 'node:path'
import { collectSources, makePut, writeFiles, addLicense, xmlProblem, xmlEscape, HOST_ARCH } from './common.js'

const NAME = /^[A-Za-z][A-Za-z0-9_]*$/
const PROVIDER = { usb: 'IOUSBHostDevice', pci: 'IOPCIDevice' }
const TRANSPORT = { usb: 'com.apple.developer.driverkit.transport.usb', pci: 'com.apple.developer.driverkit.transport.pci' }
const ENTITLEMENT = /^com\.apple\.(developer|security)\.[A-Za-z0-9._-]+$/

export function planMacosDriver({ os: tat, meta, project, arch }) {
  const errors = [], notes = []
  const E = m => errors.push(m)
  const p = project.data ?? {}
  if (arch !== HOST_ARCH) E(`a host driver is built for the machine it is built on (arch: ${HOST_ARCH}), found ${arch}.`)
  if (p.language !== 'cpp') E(`a DriverKit extension is written in C++ (language: cpp, found ${p.language}).`)
  const drivers = tat.drivers ?? []
  if (drivers.length !== 1) E(`a DriverKit project declares exactly one @arkzen:os:driver block; found ${drivers.length}.`)
  const d = drivers[0], data = d?.data ?? {}
  const name = String(d?.name ?? '')
  if (name && !NAME.test(name)) E(`driver name "${name}" must be letters, digits and _ and start with a letter.`)
  const files = collectSources(tat, { exts: ['.cpp', '.h', '.iig', '.c'], defaultExt: '.cpp', parts: ['driver', 'lib'], label: 'DriverKit extension', E })
  const iig = files.filter(f => f.rel.endsWith('.iig'))
  if (files.length && !iig.length) E('a DriverKit extension declares its class in an .iig file: add a source with path: <Name>.iig.')
  if (files.length && !files.some(f => f.rel.endsWith('.cpp'))) E('a DriverKit extension needs at least one .cpp source.')
  const cls = /\bclass\s+(\w+)\s*:\s*public\s+IOService\b/.exec(iig.map(f => f.raw).join('\n'))?.[1]
  if (iig.length && !cls) E('no class derived from IOService found in the .iig file (class Name : public IOService).')
  const bus = data.bus
  if (bus !== undefined && !PROVIDER[bus]) notes.push(`bus ${bus}: no provider class is known for it, so the personality matches IOUserResources. Edit Info.plist for your device.`)
  const ent = Array.isArray(data.entitlements) ? data.entitlements.map(String) : []
  for (const e of ent) if (!ENTITLEMENT.test(e)) E(`entitlement "${e}" is not an Apple entitlement name (com.apple.developer.* or com.apple.security.*).`)
  const entitlements = [...new Set(['com.apple.developer.driverkit', ...(TRANSPORT[bus] ? [TRANSPORT[bus]] : []), ...ent])]
  notes.push('Pluffy cannot build a DriverKit extension here (it needs macOS and Xcode), so this project is generated and not built.')
  notes.push('DriverKit entitlements are granted by Apple to your developer account. Pluffy lists the names only, and does not sign, install or activate anything.')
  const plan = {
    kind: 'driver', host: 'macos', arch, name: p.name, driver: name, cls, bus, entitlements, files,
    version: p.version ?? meta?.version ?? '0.1.0', description: p.description ?? meta?.description ?? '', license: p.license, author: p.author, driverClass: data.class,
  }
  return { errors, notes, plan }
}

const bundleId = plan => `com.example.${plan.driver.toLowerCase().replace(/_/g, '-')}`

function infoPlist(plan) {
  const provider = PROVIDER[plan.bus] ?? 'IOUserResources'
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key>
  <string>en</string>
  <key>CFBundleExecutable</key>
  <string>$(EXECUTABLE_NAME)</string>
  <key>CFBundleIdentifier</key>
  <string>$(PRODUCT_BUNDLE_IDENTIFIER)</string>
  <key>CFBundleName</key>
  <string>${xmlEscape(plan.driver)}</string>
  <key>CFBundlePackageType</key>
  <string>DEXT</string>
  <key>CFBundleShortVersionString</key>
  <string>${xmlEscape(plan.version)}</string>
  <key>CFBundleVersion</key>
  <string>1</string>
  <key>OSBundleUsageDescription</key>
  <string>${xmlEscape(plan.description || plan.driver)}</string>
  <key>IOKitPersonalities</key>
  <dict>
    <key>${xmlEscape(plan.cls)}</key>
    <dict>
      <key>CFBundleIdentifier</key>
      <string>$(PRODUCT_BUNDLE_IDENTIFIER)</string>
      <key>CFBundleIdentifierKernel</key>
      <string>com.apple.kpi.iokit</string>
      <key>IOClass</key>
      <string>IOUserService</string>
      <key>IOUserClass</key>
      <string>${xmlEscape(plan.cls)}</string>
      <key>IOUserServer</key>
      <string>$(PRODUCT_BUNDLE_IDENTIFIER)</string>
      <key>IOProviderClass</key>
      <string>${provider}</string>
    </dict>
  </dict>
</dict>
</plist>
`
}

function entitlementsPlist(plan) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
${plan.entitlements.map(e => `  <key>${xmlEscape(e)}</key>\n  <true/>`).join('\n')}
</dict>
</plist>
`
}

export function generateMacosDriver({ os: tat, meta, project, arch, outDir, year = new Date().getFullYear(), plan: given }) {
  const planned = given ? { errors: [], notes: [], plan: given } : planMacosDriver({ os: tat, meta, project, arch })
  if (planned.errors.length) return { ok: false, errors: planned.errors, notes: planned.notes, files: [], plan: planned.plan }
  const { plan } = planned
  const notes = [...planned.notes]
  const files = new Map()
  const put = makePut(files)
  for (const f of plan.files) put(`Sources/${f.rel}`, f.raw.endsWith('\n') ? f.raw : `${f.raw}\n`)
  put('Info.plist', infoPlist(plan))
  put(`${plan.driver}.entitlements`, entitlementsPlist(plan))
  put('project.yml', `# Generated by Pluffy. XcodeGen (https://github.com/yonaskolb/XcodeGen) turns this into ${plan.driver}.xcodeproj.
name: ${plan.driver}
options:
  bundleIdPrefix: com.example
targets:
  ${plan.driver}:
    type: driver-extension
    platform: macOS
    deploymentTarget: "12.0"
    sources:
      - Sources
    info:
      path: Info.plist
    entitlements:
      path: ${plan.driver}.entitlements
    settings:
      base:
        PRODUCT_BUNDLE_IDENTIFIER: ${bundleId(plan)}
        CODE_SIGN_STYLE: Automatic
`)
  put('.gitignore', `*.xcodeproj/\nbuild/\nDerivedData/\n`)
  put('build.sh', `#!/bin/sh
# Builds ${plan.driver}.dext. Needs macOS, Xcode and XcodeGen (brew install xcodegen). Signing uses your Apple developer team:
#   DEVELOPMENT_TEAM=ABCDE12345 ./build.sh
set -eu
cd "$(dirname "$0")"
command -v xcodegen >/dev/null || { echo "xcodegen is not installed (brew install xcodegen)" >&2; exit 1; }
xcodegen generate
xcodebuild -project ${plan.driver}.xcodeproj -scheme ${plan.driver} -configuration Release \\
  \${DEVELOPMENT_TEAM:+DEVELOPMENT_TEAM=$DEVELOPMENT_TEAM} build
`, true)
  put('README.md', `# ${plan.name}

${plan.description || `The DriverKit extension ${plan.driver}.`}

Generated by Pluffy: a DriverKit project (a dext, which runs in user space) for class **${plan.cls}**. **Pluffy did not build it**: that needs macOS and Xcode, so only the structure was checked.

## Build (on macOS)

1. Install Xcode and XcodeGen.
2. \`DEVELOPMENT_TEAM=<your team id> ./build.sh\`

## Entitlements and signing

${plan.entitlements.map(e => `- ${e}`).join('\n')}

Apple grants DriverKit entitlements to a developer account on request. Pluffy lists the names above and does not sign, install or activate anything, and it writes no keys. Change the bundle identifier (${bundleId(plan)}) to your own.${plan.driverClass || plan.bus ? `\n\nDriver class: ${plan.driverClass ?? '-'}, bus: ${plan.bus ?? '-'}.` : ''}
`)
  addLicense(plan, put, notes, year)
  writeFiles(files, outDir)
  return { ok: true, errors: [], notes, files: [...files.keys()].sort(), contents: files, plan }
}

/** Structure checks only. Returns { errors, checks[] }. */
export function checkMacosDriver(outDir, plan) {
  const errors = [], checks = []
  const read = f => fs.readFileSync(path.join(outDir, f), 'utf-8')
  for (const f of ['Info.plist', `${plan.driver}.entitlements`]) {
    const bad = xmlProblem(read(f))
    if (bad) errors.push(`${f} is not well formed XML: ${bad}`)
    else checks.push(`${f}: well formed XML`)
  }
  if (!read('Info.plist').includes(`<key>IOUserClass</key>\n      <string>${plan.cls}</string>`)) errors.push('Info.plist does not name the IOUserClass')
  for (const f of plan.files) if (!fs.existsSync(path.join(outDir, 'Sources', f.rel))) errors.push(`Sources/${f.rel} was not written`)
  return { errors, checks }
}

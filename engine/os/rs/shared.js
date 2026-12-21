// Helpers shared by the Rust kernel generators (x86_64 in generate.js, the other architectures in bare.js).

export const tomlString = s => `"${String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
export const baseName = (project, meta) => project.data.name ?? meta?.name ?? 'kernel'
// ---- crate root: keep the user's entry source verbatim, adding only crate attributes and mod lines ----
// The generated mod lines go right after the leading inner attributes (#![...]), which Rust requires to
// come first. Crate attributes the source lacks (no_std, no_main) are added. A module the source
// already declares itself is not declared twice.
export function injectCrateRoot(source, { mods, attrs, externCrates = [] }) {
  const lines = source.replace(/\r\n/g, '\n').split('\n')
  let i = 0, lastAttr = -1
  const seen = []
  while (i < lines.length) {
    const t = lines[i].trim()
    if (t === '' || t.startsWith('//')) { i++; continue }
    if (!t.startsWith('#![')) break
    let text = t, j = i
    while (!text.includes(']') && j + 1 < lines.length) { j++; text += ' ' + lines[j].trim() }
    seen.push(text)
    lastAttr = j
    i = j + 1
  }
  const hasAttr = name => seen.some(a => new RegExp(`^#!\\[\\s*${name}\\s*[\\]\\(=]`).test(a))
  const declared = new Set([...source.matchAll(/^\s*(?:pub\s+)?mod\s+([a-z_][a-z0-9_]*)\s*;/gm)].map(m => m[1]))
  const externs = new Set([...source.matchAll(/^\s*extern\s+crate\s+([a-z_][a-z0-9_]*)\s*;/gm)].map(m => m[1]))
  const block = [
    ...attrs.filter(a => !hasAttr(a)).map(a => `#![${a}]`),
    ...externCrates.filter(c => !externs.has(c)).map(c => `extern crate ${c};`),
    ...mods.filter(m => !declared.has(m.name)).map(m => (m.macroUse ? '#[macro_use]\n' : '') + `mod ${m.name};`),
  ]
  if (!block.length) return lines.join('\n')
  const at = lastAttr + 1
  const after = lines.slice(at)
  return [...lines.slice(0, at), ...block, ...(after.length && after[0].trim() !== '' ? [''] : []), ...after].join('\n')
}
export function cargoToml(plan) {
  const lines = ['[package]', `name = ${tomlString(plan.crate)}`, `version = ${tomlString(plan.version)}`, 'edition = "2021"']
  if (plan.description) lines.push(`description = ${tomlString(plan.description)}`)
  if (plan.license) lines.push(`license = ${tomlString(plan.license)}`)
  if (plan.author) lines.push(`authors = [${tomlString(plan.author)}]`)
  lines.push('', '# An empty workspace keeps Cargo from joining a parent workspace.', '[workspace]', '',
    '[profile.dev]', 'panic = "abort"', '', '[profile.release]', 'panic = "abort"', '')
  return lines.join('\n')
}
export function toolchainToml(plan) {
  const channel = plan.toolchain.channel ?? 'nightly'
  const comps = [...new Set(['rust-src', ...(Array.isArray(plan.toolchain.components) ? plan.toolchain.components : [])])]
  return `[toolchain]\nchannel = ${tomlString(channel)}\ncomponents = [${comps.map(tomlString).join(', ')}]\n`
}
export function constValue(v) {
  if (typeof v === 'boolean') return ['bool', String(v)]
  if (typeof v === 'number') return Number.isInteger(v) ? (v < 0 ? ['i64', String(v)] : ['u64', String(v)]) : ['f64', String(v)]
  return ['&str', JSON.stringify(String(v))]
}
export function configRs(plan) {
  const c = plan.config
  const out = ['//! Kernel constants (generated from os:config).', '', '#![allow(dead_code)]', '']
  out.push(`pub const LOG_LEVEL: &str = ${JSON.stringify(c.log_level ?? 'info')};`)
  out.push(`pub const PANIC_MODE: &str = ${JSON.stringify(plan.panicMode)};`)
  out.push(`pub const DEBUG_ASSERTIONS: bool = ${c.debug_assertions === true};`)
  out.push(`pub const BANNER: &str = ${JSON.stringify(typeof c.banner === 'string' ? c.banner : '')};`)
  for (const [k, v] of Object.entries(c.constants ?? {})) {
    const [ty, lit] = constValue(v)
    out.push(`pub const ${k}: ${ty} = ${lit};`)
  }
  return out.join('\n') + '\n'
}

// ---- bootapp and unikernel: an application with no OS around it ----
// Both are built like a kernel (boot code, serial port, memory, whatever the blocks declare); the difference is the
// entry. The tatemono writes fn app_main(), and the generated kernel_main calls it and then powers the machine off,
// so a program that simply ends finishes the boot test.
export const KINDS = ['kernel', 'os', 'bootapp', 'unikernel']
export const isAppKind = kind => kind === 'bootapp' || kind === 'unikernel'

export const APP_ENTRY_WRAPPER = `

/// Generated: runs the application, then powers the machine off.
#[allow(unreachable_code)]
#[no_mangle]
pub extern "C" fn kernel_main() -> ! {
    app_main();
    crate::platform::exit_qemu(crate::platform::QemuExit::Success);
    crate::platform::halt()
}
`

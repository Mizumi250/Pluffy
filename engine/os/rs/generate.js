// Rust x86_64 kernel generator. Turns the os blocks of one project into a standalone Cargo project that
// builds with plain Rust tools and no Pluffy files.
//
// Supported (anything else is refused with a clear message, never silently ignored):
//   kind kernel, arch x86_64, language rs, target x86_64-unknown-none,
//   boot: firmware direct with loader custom or none (QEMU -kernel, Multiboot),
//         firmware bios with loader grub (BIOS CD image through GRUB),
//   a kernel identity mapped in the first GiB (no higher half yet), a polling 16550 serial driver,
//   and the optional os:shell kernel shell.
// Declared but not generated yet (reported as notes): interrupts, scheduler, syscalls, other drivers,
// heap and region handling, filesystem, userland, assets.
import fs from 'node:fs'
import path from 'node:path'
import { osNumber, hex, GIB, KIB } from '../common/units.js'
import { chooseLoadAddress, linkerScript, IDENTITY_LIMIT } from '../common/linker.js'
import { qemuArgs, commandLine, DEBUG_EXIT } from '../common/qemu.js'
import { licenseText } from '../common/license.js'
import { BOOT_RS, PLATFORM_RS, SERIAL_RS, PANIC_RS, PANIC_ACTION, BUILD_RS, fill } from './templates.js'
import { planInterrupts, interruptFiles } from './interrupts.js'
import { planMemory, memoryFiles } from './memory.js'
import { planDrivers, driverFiles } from './drivers.js'
import { planShell, shellRs } from './shell.js'
import { planScheduler, schedulerFile } from './scheduler.js'
import { planFilesystem, fsRs } from './fs.js'
import { planUserland, syscallRs, userlandRs, USER_LD, USER_BUILD_RS, userSysRs, USER_RT_RS, USER_BASE } from './userland.js'

export const TRIPLE = 'x86_64-unknown-none'
const RESERVED_CRATES = ['test', 'core', 'std', 'alloc', 'proc_macro', 'self', 'super', 'crate']
const GENERATED_MODULES = ['boot', 'serial', 'platform', 'panic_handler', 'config']   // plus shell when os:shell is declared; gdt, idt and time with os:interrupts
const KERNEL_PARTS = ['kernel', 'lib', 'driver', 'boot']

const baseName = (project, meta) => project.data.name ?? meta?.name ?? 'kernel'

// ---- planning: decide what will be built and refuse what cannot be honored ----
export function planRustKernel({ os, meta, project, arch, assetsDir }) {
  const errors = [], notes = []
  const E = m => errors.push(m)
  const N = m => notes.push(m)
  const p = project.data
  const target = os.targets.find(t => t.name === arch)?.data ?? {}
  const boot = os.boot?.data ?? {}
  const memory = os.memory?.data ?? {}
  const config = os.config?.data ?? {}
  const where = project.name ? `project "${project.name}"` : 'the project'

  if (p.kind !== 'kernel' && p.kind !== 'os') E(`kind: ${p.kind} is not generated yet. This step builds kind: kernel and kind: os (see the work order, section 12 of the plan).`)
  if (arch !== 'x86_64') E(`architecture ${arch} is not generated yet. This step builds x86_64.`)
  if (p.language !== 'rs') E(`language: ${p.language} is not generated yet. This step builds language: rs kernels.`)
  if (target.triple !== undefined && target.triple !== TRIPLE) E(`os:target:${arch} triple "${target.triple}" is not supported. Use ${TRIPLE} (or leave triple out).`)
  if (target.page_size !== undefined && osNumber(target.page_size) !== 4096n) E(`os:target:${arch} page_size ${target.page_size} is not supported yet. The boot code maps 4 KiB pages.`)
  if (target.page_levels !== undefined && target.page_levels !== 4) E(`os:target:${arch} page_levels ${target.page_levels} is not supported yet. The boot code uses 4 level paging.`)
  if (memory.paging?.levels !== undefined && memory.paging.levels !== 4) E(`os:memory paging.levels ${memory.paging.levels} is not supported yet. The boot code uses 4 level paging.`)
  if (target.red_zone === true) N('os:target red_zone: true is ignored. The x86_64-unknown-none target disables the red zone, which kernels need.')

  const firmware = boot.firmware ?? 'direct'
  const loader = boot.loader ?? 'custom'
  const direct = firmware === 'direct' && (loader === 'custom' || loader === 'none')
  const grub = firmware === 'bios' && loader === 'grub'
  if (!direct && !grub) {
    if (firmware === 'uefi') E(`os:boot firmware: uefi is not generated yet (it needs an EFI loader and OVMF firmware). Supported now: firmware: direct with loader: custom or none, and firmware: bios with loader: grub.`)
    else if (loader === 'bootloader_crate' || loader === 'limine') E(`os:boot loader: ${loader} is not generated yet. Supported now: firmware: direct with loader: custom or none, and firmware: bios with loader: grub.`)
    else E(`os:boot firmware: ${firmware} with loader: ${loader} is not a supported pair yet. Supported now: direct + custom or none, and bios + grub.`)
  }
  if (boot.higher_half === true) E('os:boot higher_half: true is not generated yet. A higher half kernel comes with the memory manager (step 3 of the work order). Use higher_half: false.')

  const load = chooseLoadAddress({ boot, memory }, osNumber)
  const stackSize = boot.stack_size !== undefined ? osNumber(boot.stack_size) : 64n * KIB
  if (load.base >= IDENTITY_LIMIT || load.base < 1024n * KIB) E(`the kernel load address ${hex(load.base)} (${load.source}) must be between 1 MiB and 1 GiB. The boot code identity maps the first GiB.`)

  // sources
  const sources = os.sources
  const rsKernel = sources.filter(s => KERNEL_PARTS.includes(s.header.part))
  for (const s of rsKernel) if (s.lang !== 'rs') E(`source ${s.lang}:${s.name} (part: ${s.header.part}) is not generated yet. This step builds Rust-only kernels.`)
  const rsSources = rsKernel.filter(s => s.lang === 'rs')
  const entries = rsSources.filter(s => s.header.entry === true && s.header.part === 'kernel')
  if (entries.length !== 1) E(`a Rust kernel needs exactly one @arkzen:os:source:rs:<name> block with part: kernel and entry: true (found ${entries.length}).`)
  const entry = entries[0]
  if (entry && !/\bfn\s+kernel_main\b/.test(entry.raw)) E(`the entry source "${entry.name}" must define fn kernel_main() -> ! (the boot code calls crate::kernel_main()).`)
  if (RESERVED_CRATES.includes(p.name)) E(`the project name "${p.name}" is reserved by Rust or Cargo. Choose another.`)

  const drv = planDrivers(os)
  errors.push(...drv.errors)
  notes.push(...drv.notes)
  const ir = planInterrupts(os, { keyboard: drv.keyboard?.model === 'interrupt' ? { irq: drv.keyboard.irq } : null })
  errors.push(...ir.errors)
  notes.push(...ir.notes)
  const sched = planScheduler(os)
  errors.push(...sched.errors)
  notes.push(...sched.notes)
  ir.schedulerTick = sched.enabled && sched.hasTimer && ir.enabled
  const user = planUserland(os, { interruptsEnabled: ir.enabled })
  errors.push(...user.errors)
  notes.push(...user.notes)
  ir.userFault = user.enabled
  ir.userGdt = user.enabled
  const mem = planMemory(os, load.base)
  mem.userland = user.enabled
  const fsPlan = planFilesystem(os, { assetsDir, heap: !!mem.heap })
  errors.push(...fsPlan.errors)
  notes.push(...fsPlan.notes)
  if (user.enabled && mem.heap?.startDeclared && mem.heap.start < BigInt(USER_BASE + 0x40_0000) && mem.heap.start + mem.heap.max > BigInt(USER_BASE)) errors.push('os:memory heap overlaps the user program region (64 MiB to 68 MiB). Move the heap start.')
  errors.push(...mem.errors)
  notes.push(...mem.notes)
  if (mem.guard && !ir.enabled) N('os:memory guard_pages is on but there is no os:interrupts block, so touching a guard page ends in a CPU reset instead of a message.')
  const reserved = [...GENERATED_MODULES, ...(drv.keyboard ? ['keyboard'] : []), ...(drv.vga ? ['vga'] : []), ...(sched.enabled ? ['scheduler'] : []), ...(user.enabled ? ['syscall', 'userland'] : []), ...(fsPlan.enabled ? ['fs'] : []), ...(os.shell ? ['shell'] : []), ...(ir.enabled ? ['gdt', 'idt', ...(ir.hz ? ['time'] : [])] : []), ...(mem.enabled ? ['memory'] : []), ...(mem.heap ? ['heap'] : []), ...(mem.guard ? ['paging'] : [])]
  const modules = []
  for (const s of rsSources) {
    if (s === entry) continue
    const stem = s.name
    let rel = `src/${stem}.rs`
    if (s.header.path !== undefined) {
      const given = String(s.header.path).replace(/\\/g, '/')
      if (!/^src\/[a-z][a-z0-9_]*\.rs$/.test(given)) E(`source rs:${s.name} path "${s.header.path}" must look like src/<name>.rs in this step.`)
      else rel = given
    }
    const mod = path.posix.basename(rel, '.rs')
    if (mod === 'main' || reserved.includes(mod)) E(`source rs:${s.name} would be the module "${mod}", which the generator already uses. Rename the source.`)
    if (modules.some(m => m.mod === mod)) E(`two sources would be the module "${mod}". Rename one.`)
    modules.push({ mod, rel, source: s })
  }

  const shell = planShell(os, { drivers: drv, interrupts: ir, scheduler: sched, memory: mem, fs: fsPlan, userland: user, entry, modules })
  errors.push(...shell.errors)
  notes.push(...shell.notes)

  // serial driver
  const serials = os.drivers.filter(d => d.data?.class === 'serial')
  const serial = serials.find(d => d.name === 'serial') ?? serials[0]
  let serialBase = 0x3F8
  if (serial) {
    const ports = serial.data.ports
    if (Array.isArray(ports) && ports.length) serialBase = ports[0]
    else N(`os:driver:${serial.name} declares no ports, so COM1 (0x3F8) is used.`)
    if (serial.data.model && serial.data.model !== 'polling') N(`os:driver:${serial.name} model: ${serial.data.model} is generated as polling. Interrupt driven serial comes with the interrupt work (step 3).`)
    if (serials.length > 1) N(`more than one serial driver is declared. Only "${serial.name}" is generated.`)
  } else {
    N('no os:driver of class serial is declared, so a COM1 (0x3F8) driver is generated. Boot tests read the serial port.')
  }
  const hasPanicHandler = rsKernel.some(s => /#\s*\[\s*panic_handler\s*\]/.test(s.raw))

  // things that are declared but not generated yet
  for (const d of os.drivers) if (d !== serial && !['keyboard', 'framebuffer'].includes(d.data?.class)) N(`os:driver:${d.name} (class ${d.data?.class}) is declared but not generated yet.`)
  if (Array.isArray(memory.regions) && memory.regions.length > 1) N('os:memory regions: only the code region sets the load address. The others are listed in linker.ld for reference.')
  if (boot.requests && Object.keys(boot.requests).length) N(`os:boot requests are not parsed for you. The Multiboot information pointer is available as boot::multiboot_info_addr().`)
  if (!os.userland.length) for (const s of sources) if (s.header.part === 'user') N(`source ${s.lang}:${s.name} (part: user) belongs to no os:userland program, so it is not built.`)
  const features = Array.isArray(config.features) ? config.features : []
  for (const f of features) if (f !== 'serial_log' && f !== 'framebuffer_console') N(`os:config feature "${f}" is declared but nothing is generated for it yet.`)

  // image formats
  const formats = os.image?.data?.formats ?? []

  const plan = {
    name: p.name, crate: p.name, version: p.version ?? meta?.version ?? '0.1.0', description: p.description ?? meta?.description ?? '',
    license: p.license, author: p.author, arch, triple: TRIPLE,
    firmware, loader, direct, grub,
    loadAddress: load.base, loadSource: load.source, stackSize,
    interrupts: ir, memoryPlan: mem, drivers: drv, shell, scheduler: sched, userland: user, fs: fsPlan, serialBase, serialDriver: serial?.name ?? 'default COM1',
    banner: features.includes('serial_log') && typeof config.banner === 'string' ? config.banner : null,
    panicMode: config.panic ?? 'halt', hasPanicHandler,
    entry, modules, formats, target, config, memory,
    toolchain: target.toolchain ?? {},
    run: os.run?.data ?? {}, imageData: os.image?.data ?? {},
  }
  return { errors, notes, plan }
}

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

const tomlString = s => `"${String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`

// Runs the programs marked autostart, in order, before kernel_main.
const autostart = programs => [...programs].filter(p => p.autostart).sort((a, b) => a.order - b.order).map(p =>
  `    match crate::userland::run(${JSON.stringify(p.name)}) {\n        Ok(code) => kprintln!("userland: {} exited with {}", ${JSON.stringify(p.name)}, code),\n        Err(error) => kprintln!("userland: {}: {}", ${JSON.stringify(p.name)}, error),\n    }\n`).join('')

// One boot step that can fail: print why and stop (a kernel that cannot get memory has nothing to run on).
const initStep = mod => `    if let Err(error) = crate::${mod}::init() {\n        kprintln!("${mod}: {}", error);\n        crate::platform::halt();\n    }\n`

function cargoToml(plan) {
  const lines = ['[package]', `name = ${tomlString(plan.crate)}`, `version = ${tomlString(plan.version)}`, 'edition = "2021"']
  if (plan.description) lines.push(`description = ${tomlString(plan.description)}`)
  if (plan.license) lines.push(`license = ${tomlString(plan.license)}`)
  if (plan.author) lines.push(`authors = [${tomlString(plan.author)}]`)
  lines.push('', '# An empty workspace keeps Cargo from joining a parent workspace.', '[workspace]', '',
    '[profile.dev]', 'panic = "abort"', '', '[profile.release]', 'panic = "abort"', '')
  return lines.join('\n')
}

function cargoConfig(plan) {
  const std = plan.memoryPlan?.heap ? '"core", "alloc", "compiler_builtins"' : '"core", "compiler_builtins"'
  const flags = ['-C', 'relocation-model=static']
  const cpu = plan.target.cpu
  if (cpu) flags.push('-C', `target-cpu=${cpu}`)
  if (Array.isArray(plan.target.features) && plan.target.features.length) flags.push('-C', `target-feature=${plan.target.features.join(',')}`)
  return `# Builds core (and alloc, when there is a heap) from source for the bare-metal target. This needs a nightly toolchain with the rust-src
# component (see rust-toolchain.toml).
[build]
target = "${plan.triple}"

[unstable]
build-std = [${std}]
build-std-features = ["compiler-builtins-mem"]

[target.${plan.triple}]
rustflags = [${flags.map(tomlString).join(', ')}]
`
}

function toolchainToml(plan) {
  const channel = plan.toolchain.channel ?? 'nightly'
  const comps = [...new Set(['rust-src', ...(Array.isArray(plan.toolchain.components) ? plan.toolchain.components : [])])]
  return `[toolchain]\nchannel = ${tomlString(channel)}\ncomponents = [${comps.map(tomlString).join(', ')}]\n`
}

function constValue(v) {
  if (typeof v === 'boolean') return ['bool', String(v)]
  if (typeof v === 'number') return Number.isInteger(v) ? (v < 0 ? ['i64', String(v)] : ['u64', String(v)]) : ['f64', String(v)]
  return ['&str', JSON.stringify(String(v))]
}

function configRs(plan) {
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

function readme(plan, os, imageNames) {
  const body = os.readme?.raw
  if (body) return body + '\n'
  const iso = plan.grub
  return `# ${plan.name}

${plan.description || 'A kernel for x86_64.'}

## Build

Needs a nightly Rust toolchain with the \`rust-src\` component, and GNU binutils (\`objcopy\`).${iso ? ' The ISO also needs `grub-mkrescue` (GRUB, xorriso and mtools).' : ''}

\`\`\`
./build.sh
\`\`\`

The images are written to \`images/\`: ${imageNames.join(', ')}.

## Run

Needs QEMU (\`qemu-system-x86_64\`).

\`\`\`
./run.sh
\`\`\`

The kernel writes to the serial port, which \`run.sh\` connects to your terminal.

## Layout

- \`src/main.rs\` is your kernel entry (\`kernel_main\`).
- \`src/boot.rs\` holds the Multiboot header and the switch to 64-bit mode.
- \`src/serial.rs\` is the serial driver (\`kprintln!\`).${plan.shell?.enabled ? '\n- \`src/shell.rs\` is the shell: call \`shell::run()\` from \`kernel_main\`, or \`shell::exec("echo hi")\` for one line.' : ''}
- \`src/platform.rs\` has port I/O, \`halt\` and \`exit_qemu\`.
- \`linker.ld\` is the linker script (load address ${hex(plan.loadAddress)}).
`
}

function buildScript(plan, formats) {
  const base = `${plan.name}-${plan.arch}`
  const lines = [
    '#!/bin/sh',
    '# Builds the kernel and its boot images. Needs a nightly Rust toolchain with rust-src, and GNU binutils objcopy.',
    'set -eu',
    'cd "$(dirname "$0")"',
    ...(plan.userland?.enabled ? ['# The user programs are built first: the kernel embeds their ELF files.', ...plan.userland.programs.flatMap(p => [`(cd userland/${p.name} && cargo build --release)`, `cp "userland/${p.name}/target/${plan.triple}/release/${p.name}" userland/${p.name}.elf`])] : []),
    'cargo build --release',
    `KERNEL="target/${plan.triple}/release/${plan.crate}"`,
    'mkdir -p images',
    `objcopy -O elf32-i386 "$KERNEL" images/${base}.elf`,
    `cp "$KERNEL" images/${base}-debug.elf`,
  ]
  if (formats.includes('bin')) lines.push(`objcopy -O binary "$KERNEL" images/${base}.bin`)
  if (plan.grub) {
    lines.push('rm -rf target/iso', 'mkdir -p target/iso/boot/grub', `cp images/${base}.elf target/iso/boot/kernel.elf`,
      `cat > target/iso/boot/grub/grub.cfg <<'EOF'`, 'set timeout=0', 'set default=0', '', `menuentry "${plan.name.replace(/"/g, '')}" {`, '    multiboot /boot/kernel.elf', '    boot', '}', 'EOF',
      `grub-mkrescue -o images/${base}.iso target/iso`)
  }
  return lines.join('\n') + '\n'
}

export function generateRustKernel({ os, meta, project, arch, outDir, year = new Date().getFullYear(), plan: given, assetsDir }) {
  const planned = given ? { errors: [], notes: [], plan: given } : planRustKernel({ os, meta, project, arch, assetsDir })
  if (planned.errors.length) return { ok: false, errors: planned.errors, notes: planned.notes, files: [], plan: planned.plan }
  const { plan } = planned
  const notes = [...planned.notes]
  const files = new Map()
  // Generated files always use LF, even if this engine's own files were checked out with CRLF (Windows).
  const putBinary = (rel, data) => files.set(rel, { text: data, exec: false, binary: true })
  const put = (rel, text, exec = false) => files.set(rel, { text: String(text).replace(/\r\n?/g, '\n'), exec })

  const base = `${plan.name}-${plan.arch}`
  const imageFormats = plan.formats.length ? plan.formats : ['elf']
  const imageNames = [`${base}.elf`, `${base}-debug.elf`]
  if (imageFormats.includes('bin')) imageNames.push(`${base}.bin`)
  if (plan.grub) imageNames.push(`${base}.iso`)

  put('Cargo.toml', cargoToml(plan))
  put('.cargo/config.toml', cargoConfig(plan))
  put('rust-toolchain.toml', toolchainToml(plan))
  put('build.rs', BUILD_RS)
  put('linker.ld', linkerScript({ base: plan.loadAddress, pageSize: 4096n, regions: Array.isArray(plan.memory.regions) ? plan.memory.regions : [] }))
  put('.gitignore', 'target/\nimages/\nuserland/*/target/\nuserland/*.elf\n')

  const lic = plan.license ? licenseText(plan.license, { year, holder: plan.author ?? plan.name }) : null
  if (lic) {
    put('LICENSE', lic.text)
    if (!lic.complete) notes.push(`LICENSE only names ${plan.license} and links its text. Add the full license text before publishing.`)
  }
  put('README.md', readme(plan, os, imageNames))

  const ir = plan.interrupts
  put('src/boot.rs', fill(BOOT_RS, {
    STACK_SIZE: plan.stackSize,
    INIT: (plan.drivers.vga ? '    crate::vga::init();\n' : '')
      + (ir.enabled ? `    crate::gdt::init();\n    crate::idt::init();\n${ir.hz ? '    crate::time::init();\n' : ''}` : '')
      + (plan.drivers.keyboard ? '    crate::keyboard::init();\n' : '')
      + (plan.memoryPlan.enabled ? initStep('memory') : '')
      + (plan.memoryPlan.heap ? initStep('heap') : '')
      + (plan.memoryPlan.guard ? initStep('paging') : '')
      + (plan.fs.enabled ? initStep('fs') : '')
      + (plan.scheduler.enabled ? '    crate::scheduler::init();\n' : '')
      + (plan.userland.enabled ? initStep('userland') : ''),
    BANNER: plan.banner ? `    kprintln!("{}", crate::config::BANNER);\n` : '',
    ENABLE: ir.enabled && ir.enableAtBoot ? '    crate::idt::enable();\n' : '',
    AUTOSTART: plan.userland.enabled ? autostart(plan.userland.programs) : '',
  }))
  if (ir.enabled) for (const [rel, text] of interruptFiles(plan, ir)) put(rel, text)
  if (plan.memoryPlan.enabled) for (const [rel, text] of memoryFiles(plan.memoryPlan)) put(rel, text)
  for (const [rel, text] of driverFiles({ ...plan.drivers, shell: plan.shell.enabled })) put(rel, text)
  if (plan.scheduler.enabled) put('src/scheduler.rs', schedulerFile(plan.scheduler))
  if (plan.fs.enabled) {
    put('src/fs.rs', fsRs(plan.fs))
    putBinary('initrd.tar', plan.fs.tar)
  }
  if (plan.userland.enabled) {
    const u = plan.userland
    put('src/syscall.rs', syscallRs(u))
    put('src/userland.rs', userlandRs(u, { fdApi: plan.fs.enabled && plan.fs.heap }))
    for (const program of u.programs) {
      const dir = `userland/${program.name}`
      const userPanic = /#\s*\[\s*panic_handler\s*\]/.test(program.source.raw)
      put(`${dir}/Cargo.toml`, ['[package]', `name = ${tomlString(program.name)}`, 'version = "0.1.0"', 'edition = "2021"', '', '# An empty workspace keeps Cargo from joining the kernel project.', '[workspace]', '', '[profile.dev]', 'panic = "abort"', '', '[profile.release]', 'panic = "abort"', ''].join('\n'))
      put(`${dir}/.cargo/config.toml`, cargoConfig({ ...plan, memoryPlan: {} }))
      put(`${dir}/rust-toolchain.toml`, toolchainToml(plan))
      put(`${dir}/build.rs`, USER_BUILD_RS)
      put(`${dir}/linker.ld`, USER_LD(USER_BASE))
      put(`${dir}/src/sys.rs`, userSysRs(u))
      put(`${dir}/src/rt.rs`, USER_RT_RS(u.exitNumber, program.entry, userPanic))
      put(`${dir}/src/main.rs`, injectCrateRoot(program.source.raw, { mods: [{ name: 'sys' }, { name: 'rt' }], attrs: ['no_std', 'no_main'] }) + '\n')
    }
  }
  put('src/platform.rs', fill(PLATFORM_RS, { EXIT_SUCCESS: `0x${DEBUG_EXIT.success.toString(16)}`, EXIT_FAILURE: `0x${DEBUG_EXIT.failure.toString(16)}` }))
  put('src/serial.rs', fill(SERIAL_RS, { ALSO_VGA: plan.drivers.vga && plan.drivers.consoleMirror ? '    crate::vga::_print(args);\n' : '', BASE: `0x${plan.serialBase.toString(16).toUpperCase()}`, DRIVER: plan.serialDriver === 'default COM1' ? 'the default COM1 port' : `the "${plan.serialDriver}" driver declaration` }))
  if (plan.shell.enabled) put('src/shell.rs', shellRs(plan.shell))
  if (os.config) put('src/config.rs', configRs(plan))
  else if (plan.banner) notes.push('a banner needs an os:config block, so none is printed.')
  if (!plan.hasPanicHandler) {
    if (!['halt', 'reboot', 'dump'].includes(plan.panicMode)) plan.panicMode = 'halt'
    put('src/panic_handler.rs', fill(PANIC_RS, { MODE: plan.panicMode, ACTION: PANIC_ACTION[plan.panicMode] }))
  }

  // serial comes first: its kprint! macros are textually scoped, so the modules after it can use them.
  const mods = [{ name: 'serial', macroUse: true }, ...(plan.drivers.vga ? [{ name: 'vga', macroUse: true }] : []), { name: 'platform' }, { name: 'boot' }, ...(plan.drivers.keyboard ? [{ name: 'keyboard' }] : []), ...(plan.scheduler.enabled ? [{ name: 'scheduler' }] : []), ...(plan.fs.enabled ? [{ name: 'fs' }] : []), ...(plan.shell.enabled ? [{ name: 'shell' }] : [])]
  if (ir.enabled) mods.push({ name: 'gdt' }, { name: 'idt' }, ...(ir.hz ? [{ name: 'time' }] : []))
  if (plan.memoryPlan.enabled) mods.push({ name: 'memory' }, ...(plan.memoryPlan.heap ? [{ name: 'heap' }] : []), ...(plan.memoryPlan.guard ? [{ name: 'paging' }] : []))
  if (plan.userland.enabled) mods.push({ name: 'syscall' }, { name: 'userland' })
  if (os.config) mods.push({ name: 'config' })
  if (!plan.hasPanicHandler) mods.push({ name: 'panic_handler' })
  for (const m of plan.modules) { mods.push({ name: m.mod }); put(m.rel, m.source.raw + '\n') }
  put('src/main.rs', injectCrateRoot(plan.entry.raw, { mods, attrs: ['no_std', 'no_main'], externCrates: plan.memoryPlan.heap ? ['alloc'] : [] }) + '\n')

  put('build.sh', buildScript(plan, imageFormats), true)
  const imageName = plan.grub ? `${base}.iso` : `${base}.elf`
  const run = qemuArgs({ arch: plan.arch, run: plan.run, targetMachine: plan.target.machine, image: { kind: plan.grub ? 'cdrom' : 'kernel', path: `images/${imageName}` }, display: plan.run.display })
  put('run.sh', `#!/bin/sh\n# Boots the image in QEMU. The kernel's serial output appears in this terminal.\nset -eu\ncd "$(dirname "$0")"\nexec ${commandLine(run)}\n`, true)

  if (outDir) {
    for (const [rel, { text, exec }] of files) {
      const dest = path.join(outDir, rel)
      fs.mkdirSync(path.dirname(dest), { recursive: true })
      fs.writeFileSync(dest, text)
      if (exec) { try { fs.chmodSync(dest, 0o755) } catch { /* not supported on this file system */ } }
    }
  }
  return { ok: true, errors: [], notes, files: [...files.keys()].sort(), contents: files, plan }
}

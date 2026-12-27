// kind: bootapp with firmware: uefi (x86_64). A UEFI application in Rust: no OS, no dependencies. The generated crate
// holds the entry point (efi_main), a console that writes to the firmware's text output, kprintln!, and the
// panic handler. The program is the user's app_main. The result is a PE file (BOOTX64.EFI) in an ESP directory tree.
// It is booted in QEMU with OVMF when OVMF is installed; Pluffy never writes it to a disk or a device.
import fs from 'node:fs'
import path from 'node:path'
import { licenseText } from '../common/license.js'
import { cargoToml, tomlString } from './shared.js'

export const UEFI_ARCHES = ['x86_64', 'aarch64']
export const UEFI_TRIPLE = { x86_64: 'x86_64-unknown-uefi', aarch64: 'aarch64-unknown-uefi' }
export const UEFI_BOOT_FILE = { x86_64: 'BOOTX64.EFI', aarch64: 'BOOTAA64.EFI' }
const PE_MACHINE = { x86_64: 0x8664, aarch64: 0xaa64 }
const CRATE = /^[a-z][a-z0-9_]*$/

export function isUefiApp(project, os) {
  return project.data?.kind === 'bootapp' && os.boot?.data?.firmware === 'uefi'
}

/** Where OVMF firmware is: PLUFFY_OS_OVMF_CODE and PLUFFY_OS_OVMF_VARS, or the usual distro paths. */
export function findOvmf(arch = 'x86_64') {
  if (arch === 'aarch64') {
    const aa = [[process.env.PLUFFY_OS_AAVMF_CODE, process.env.PLUFFY_OS_AAVMF_VARS], ['/usr/share/AAVMF/AAVMF_CODE.fd', '/usr/share/AAVMF/AAVMF_VARS.fd'], ['/usr/share/edk2/aarch64/QEMU_EFI-pflash.raw', '/usr/share/edk2/aarch64/vars-template-pflash.raw'], ['/usr/share/edk2/aarch64/QEMU_CODE.fd', '/usr/share/edk2/aarch64/QEMU_VARS.fd']]
    for (const [code, vars] of aa) if (code && vars && fs.existsSync(code) && fs.existsSync(vars)) return { ok: true, code, vars }
    return { ok: false }
  }
  const pairs = [
    [process.env.PLUFFY_OS_OVMF_CODE, process.env.PLUFFY_OS_OVMF_VARS],
    ['/usr/share/OVMF/OVMF_CODE_4M.fd', '/usr/share/OVMF/OVMF_VARS_4M.fd'],
    ['/usr/share/OVMF/OVMF_CODE.fd', '/usr/share/OVMF/OVMF_VARS.fd'],
    ['/usr/share/edk2/ovmf/OVMF_CODE.fd', '/usr/share/edk2/ovmf/OVMF_VARS.fd'],
    ['/usr/share/edk2/x64/OVMF_CODE.4m.fd', '/usr/share/edk2/x64/OVMF_VARS.4m.fd'],
    ['/usr/share/qemu/edk2-x86_64-code.fd', '/usr/share/qemu/edk2-i386-vars.fd'],
  ]
  for (const [code, vars] of pairs) if (code && vars && fs.existsSync(code) && fs.existsSync(vars)) return { ok: true, code, vars }
  return { ok: false }
}

export function planUefiApp({ os, meta, project, arch }) {
  const errors = [], notes = []
  const E = m => errors.push(m)
  const p = project.data
  const boot = os.boot?.data ?? {}
  if (!UEFI_ARCHES.includes(arch)) E(`firmware: uefi is generated for ${UEFI_ARCHES.join(' and ')} (found ${arch}). riscv64 has no Rust UEFI target (there is no riscv64-unknown-uefi), so it is not generated.`)
  if (p.language !== 'rs') E(`a UEFI application is written in Rust. Use language: rs (found ${p.language}).`)
  if (boot.loader !== undefined && !['custom', 'none'].includes(boot.loader)) E(`os:boot loader: ${boot.loader} does not apply to a UEFI application. Use loader: none.`)
  if (boot.higher_half === true) E('os:boot higher_half does not apply to a UEFI application.')
  const crate = String(p.name ?? 'app').replace(/-/g, '_')
  if (!CRATE.test(crate)) E(`project name "${p.name}" must become a Rust crate name (lowercase letters, digits, - and _).`)
  const sources = os.sources.filter(s => s.lang === 'rs')
  for (const s of os.sources) if (s.lang !== 'rs') E(`source ${s.lang}:${s.name} is not used: a UEFI application is built from Rust sources.`)
  const entries = sources.filter(s => s.header.entry === true)
  if (entries.length !== 1) E(`a UEFI application needs exactly one Rust source with entry: true, the program (found ${entries.length}).`)
  const entry = entries[0]
  if (entry && !/\bfn\s+app_main\s*\(\s*\)/.test(entry.raw)) E(`source rs:${entry.name} must define pub fn app_main(). The generated entry point calls it.`)
  const rest = sources.filter(s => s !== entry)
  for (const s of rest) if (!/^[a-z][a-z0-9_]*$/.test(s.name) || ['main', 'rt', 'app'].includes(s.name)) E(`source rs:${s.name} must be a module name (lowercase letters, digits, _) other than main, rt and app.`)
  for (const s of sources) if (/\bextern\s+crate\b|#!\[(no_std|no_main)\]/.test(s.raw)) E(`source rs:${s.name} sets a crate attribute or uses extern crate. The generated crate root owns those.`)
  for (const [block, data] of [['os:memory', os.memory], ['os:interrupts', os.interrupts], ['os:scheduler', os.scheduler], ['os:fs', os.fs]]) if (data) notes.push(`${block} is declared but a UEFI application does not use it: the firmware provides memory and the console.`)
  for (const d of os.drivers) notes.push(`os:driver:${d.name} is declared but not used. The console is the firmware's.`)
  if (os.userland?.length) E('os:userland does not apply to a UEFI application.')
  const formats = os.image?.data?.formats ?? ['efi_app']
  for (const f of formats) if (f !== 'efi_app') notes.push(`os:image format "${f}" is not built for a UEFI application (built: efi_app, the .efi file, and an ESP directory tree that QEMU boots).`)
  notes.push('The application is booted in QEMU with OVMF when OVMF is installed. Pluffy never writes it to a disk: copy it to a FAT partition yourself, at your own risk.')
  const plan = {
    kind: 'bootapp', firmware: 'uefi', name: p.name, crate, version: p.version ?? meta?.version ?? '0.1.0', description: p.description ?? meta?.description ?? '',
    license: p.license, author: p.author, arch, entry, modules: rest, banner: typeof os.config?.data?.banner === 'string' ? os.config.data.banner : '',
    run: os.run?.data ?? {}, target: os.targets.find(t => t.name === arch)?.data ?? {}, imageData: os.image?.data ?? {}, formats,
    toolchain: os.config?.data?.toolchain ?? {},
  }
  return { errors, notes, plan }
}

const MAIN_RS = plan => `// Generated by Pluffy. A UEFI application: the firmware calls efi_main, which calls your app_main.
#![no_std]
#![no_main]
#![allow(dead_code)]

#[macro_use]
mod rt;
mod app;
${plan.modules.map(m => `mod ${m.name};`).join('\n')}

#[no_mangle]
pub extern "efiapi" fn efi_main(image: rt::Handle, table: *mut rt::SystemTable) -> usize {
    rt::init(image, table);
${plan.banner ? `    kprintln!(${JSON.stringify(plan.banner)});\n` : ''}    app::app_main();
    0
}
`

export const RT_RS = arch => `// Generated by Pluffy: the console of a UEFI application. Output goes to the firmware's text console (OVMF also
// mirrors it to the serial port, which is how QEMU shows it). Nothing else is initialised: the firmware owns the machine.
use core::fmt::{self, Write};

pub type Handle = *mut core::ffi::c_void;

#[repr(C)]
pub struct SimpleTextOutput {
    reset: usize,
    output_string: extern "efiapi" fn(*mut SimpleTextOutput, *const u16) -> usize,
}

#[repr(C)]
pub struct SystemTable {
    header: [u8; 24],
    firmware_vendor: *const u16,
    firmware_revision: u32,
    _pad: u32,
    console_in_handle: Handle,
    console_in: *mut core::ffi::c_void,
    console_out_handle: Handle,
    console_out: *mut SimpleTextOutput,
    stderr_handle: Handle,
    stderr: *mut core::ffi::c_void,
    runtime_services: *mut RuntimeServices,
    pub boot_services: *mut core::ffi::c_void,
    pub table_count: usize,
    pub tables: *const u8,
}

#[repr(C)]
pub struct RuntimeServices {
    header: [u8; 24],
    _time_and_variables: [usize; 10],
    reset_system: extern "efiapi" fn(u32, usize, usize, *const core::ffi::c_void) -> !,
}

static mut TABLE: *mut SystemTable = core::ptr::null_mut();

pub fn init(_image: Handle, table: *mut SystemTable) {
    unsafe { TABLE = table; }
}

pub fn table() -> *mut SystemTable {
    unsafe { TABLE }
}

fn console(text: &str) {
    unsafe {
        let table = TABLE;
        if table.is_null() { return; }
        let out = (*table).console_out;
        if out.is_null() { return; }
        let mut buf = [0u16; 64];
        let mut n = 0;
        for ch in text.chars() {
            let mut units = [0u16; 2];
            for u in ch.encode_utf16(&mut units) {
                if n >= 60 { buf[n] = 0; ((*out).output_string)(out, buf.as_ptr()); n = 0; }
                buf[n] = *u; n += 1;
            }
        }
        buf[n] = 0;
        ((*out).output_string)(out, buf.as_ptr());
    }
}

pub struct Console;
impl Write for Console {
    fn write_str(&mut self, s: &str) -> fmt::Result {
        // the firmware console wants \\r\\n
        let mut start = 0;
        for (i, b) in s.bytes().enumerate() {
            if b == b'\\n' { console(&s[start..i]); console("\\r\\n"); start = i + 1; }
        }
        console(&s[start..]);
        Ok(())
    }
}

pub fn _print(args: fmt::Arguments) { let _ = Console.write_fmt(args); }

#[macro_export]
macro_rules! kprint { ($($arg:tt)*) => { $crate::rt::_print(format_args!($($arg)*)) }; }
#[macro_export]
macro_rules! kprintln { () => { $crate::kprint!("\\n") }; ($($arg:tt)*) => { $crate::kprint!("{}\\n", format_args!($($arg)*)) }; }

${arch === 'x86_64' ? `/// Tells QEMU's isa-debug-exit device to stop the machine. It writes to port 0xF4, which means nothing on most
/// real computers: use it in QEMU tests only.
pub fn qemu_exit(success: bool) -> ! {
    unsafe { core::arch::asm!("out dx, al", in("dx") 0xF4u16, in("al") if success { 0x10u8 } else { 0x11u8 }, options(nomem, nostack)); }
    halt()
}

pub fn halt() -> ! {
    loop { unsafe { core::arch::asm!("hlt", options(nomem, nostack)); } }
}` : `/// Shuts the machine down through the firmware (ResetSystem). In QEMU that ends the emulator; on real hardware it
/// powers the machine off, so it is the normal way for a program to finish. The success flag is the EFI status.
pub fn qemu_exit(success: bool) -> ! {
    unsafe {
        let table = TABLE;
        if !table.is_null() && !(*table).runtime_services.is_null() {
            ((*(*table).runtime_services).reset_system)(2, if success { 0 } else { 1 }, 0, core::ptr::null());
        }
    }
    halt()
}

pub fn halt() -> ! {
    loop { unsafe { core::arch::asm!("wfe", options(nomem, nostack)); } }
}`}

#[panic_handler]
fn panic(info: &core::panic::PanicInfo) -> ! {
    kprintln!("panic: {}", info);
    halt()
}
`

export function cargoConfig(arch) {
  return `# Builds core from source for the UEFI target. This needs a nightly toolchain with the rust-src component.
[build]
target = "${UEFI_TRIPLE[arch]}"

[unstable]
build-std = ["core", "compiler_builtins"]
build-std-features = ["compiler-builtins-mem"]
`
}

export function generateUefiApp({ os, meta, project, arch, outDir, year = new Date().getFullYear(), plan: given }) {
  const planned = given ? { errors: [], notes: [], plan: given } : planUefiApp({ os, meta, project, arch })
  if (planned.errors.length) return { ok: false, errors: planned.errors, notes: planned.notes, files: [], plan: planned.plan }
  const { plan } = planned
  const notes = [...planned.notes]
  const files = new Map()
  const put = (rel, text, exec = false) => files.set(rel, { text: String(text).replace(/\r\n?/g, '\n'), exec })
  const efi = `${plan.name}-${arch}.efi`
  put('Cargo.toml', cargoToml({ ...plan }))
  put('.cargo/config.toml', cargoConfig(arch))
  const comps = [...new Set(['rust-src', ...(Array.isArray(plan.toolchain.components) ? plan.toolchain.components : [])])]
  put('rust-toolchain.toml', `[toolchain]\nchannel = ${tomlString(plan.toolchain.channel ?? 'nightly')}\ncomponents = [${comps.map(tomlString).join(', ')}]\n`)
  put('src/main.rs', MAIN_RS(plan))
  put('src/rt.rs', RT_RS(arch))
  put('src/app.rs', plan.entry.raw.replace(/\s+$/, '') + '\n')
  for (const m of plan.modules) put(`src/${m.name}.rs`, m.raw.replace(/\s+$/, '') + '\n')
  put('.gitignore', 'target/\nimages/\n')
  put('build.sh', `#!/bin/sh
# Builds ${efi} (needs a nightly Rust toolchain with rust-src) and lays out an ESP directory tree in images/esp.
set -eu
cd "$(dirname "$0")"
cargo build --release
mkdir -p images/esp/EFI/BOOT
cp target/${UEFI_TRIPLE[arch]}/release/${plan.crate}.efi images/${efi}
cp images/${efi} images/esp/EFI/BOOT/${UEFI_BOOT_FILE[arch]}
echo "built images/${efi}"
`, true)
  put('run.sh', arch === 'x86_64' ? `#!/bin/sh
# Boots the application in QEMU with OVMF (UEFI firmware for QEMU). The serial output appears in this terminal.
#   Debian or Ubuntu: apt install ovmf qemu-system-x86
#   OVMF_CODE=/path/OVMF_CODE.fd OVMF_VARS=/path/OVMF_VARS.fd ./run.sh   to name the firmware yourself
set -eu
cd "$(dirname "$0")"
CODE="\${OVMF_CODE:-/usr/share/OVMF/OVMF_CODE_4M.fd}"
VARS_SRC="\${OVMF_VARS:-/usr/share/OVMF/OVMF_VARS_4M.fd}"
mkdir -p images
cp "$VARS_SRC" images/OVMF_VARS.fd
exec qemu-system-x86_64 -machine q35 -m 256 -display none -serial stdio -monitor none -no-reboot \\
  -device isa-debug-exit,iobase=0xf4,iosize=0x04 \\
  -drive if=pflash,format=raw,readonly=on,file="$CODE" -drive if=pflash,format=raw,file=images/OVMF_VARS.fd \\
  -drive format=raw,file=fat:rw:images/esp
` : `#!/bin/sh
# Boots the application in QEMU with AAVMF (UEFI firmware for QEMU on aarch64). The serial output appears in this terminal.
#   Debian or Ubuntu: apt install qemu-efi-aarch64 qemu-system-arm
#   AAVMF_CODE=/path/AAVMF_CODE.fd AAVMF_VARS=/path/AAVMF_VARS.fd ./run.sh   to name the firmware yourself
set -eu
cd "$(dirname "$0")"
CODE="\${AAVMF_CODE:-/usr/share/AAVMF/AAVMF_CODE.fd}"
VARS_SRC="\${AAVMF_VARS:-/usr/share/AAVMF/AAVMF_VARS.fd}"
mkdir -p images
cp "$VARS_SRC" images/AAVMF_VARS.fd
exec qemu-system-aarch64 -machine virt -cpu cortex-a72 -m 256 -display none -serial stdio -monitor none -no-reboot \\
  -drive if=pflash,format=raw,readonly=on,file="$CODE" -drive if=pflash,format=raw,file=images/AAVMF_VARS.fd \\
  -drive format=raw,file=fat:rw:images/esp
`, true)
  const lic = plan.license ? licenseText(plan.license, { year, holder: plan.author ?? plan.name }) : null
  if (lic) {
    put('LICENSE', lic.text)
    if (!lic.complete) notes.push(`LICENSE only names ${plan.license} and links its text. Add the full license text before publishing.`)
  }
  put('README.md', `# ${plan.name}

${plan.description || 'A UEFI application for ${arch}.'}

Generated by Pluffy: a Rust UEFI application with no dependencies.

- \`src/app.rs\` is your program: \`pub fn app_main()\`. \`kprintln!\` prints to the firmware console (QEMU shows it on the serial port).
- \`src/main.rs\` (the entry point \`efi_main\`) and \`src/rt.rs\` (console, panic handler, \`qemu_exit\`) are generated.
- \`./build.sh\` builds \`images/${efi}\` and an ESP tree in \`images/esp\` (needs nightly Rust with rust-src).
- \`./run.sh\` boots it in QEMU with OVMF.

The .efi file is never written to a disk by Pluffy. To try it on real hardware, copy it to \`EFI/BOOT/${UEFI_BOOT_FILE[arch]}\` on a FAT partition yourself, at your own risk.
`)
  if (outDir) {
    for (const [rel, { text, exec }] of files) {
      const dest = path.join(outDir, rel)
      fs.mkdirSync(path.dirname(dest), { recursive: true })
      fs.writeFileSync(dest, text)
      if (exec) { try { fs.chmodSync(dest, 0o755) } catch { /* not supported on this file system */ } }
    }
  }
  return { ok: true, errors: [], notes, files: [...files.keys()].sort(), contents: files, plan, efi }
}

/** The PE header must say: a PE32+ file for the architecture with the EFI application subsystem (10). */
export function checkEfiImage(bytes, arch = 'x86_64') {
  const errors = []
  if (bytes.length < 0x100 || bytes.readUInt16LE(0) !== 0x5a4d) return ['the file does not start with the MZ header of a PE file']
  const pe = bytes.readUInt32LE(0x3c)
  if (pe + 0x5c > bytes.length || bytes.readUInt32LE(pe) !== 0x4550) return ['the PE signature is missing']
  if (bytes.readUInt16LE(pe + 4) !== PE_MACHINE[arch]) errors.push(`the machine is not ${arch} (0x${PE_MACHINE[arch].toString(16)})`)
  const opt = pe + 24
  if (bytes.readUInt16LE(opt) !== 0x20b) errors.push('the optional header is not PE32+')
  const subsystem = bytes.readUInt16LE(opt + 68)
  if (subsystem !== 10) errors.push(`the subsystem is ${subsystem}, an EFI application is 10`)
  return errors
}

/** The run.sh that boots an ESP tree (images/esp) in QEMU with OVMF or AAVMF. */
export function uefiRunScript(arch, what = 'application') {
  return arch === 'x86_64' ? `#!/bin/sh
# Boots the ${what} in QEMU with OVMF (UEFI firmware for QEMU). The serial output appears in this terminal.
#   OVMF_CODE=/path/OVMF_CODE.fd OVMF_VARS=/path/OVMF_VARS.fd ./run.sh   to name the firmware yourself
set -eu
cd "$(dirname "$0")"
CODE="\${OVMF_CODE:-/usr/share/OVMF/OVMF_CODE_4M.fd}"
VARS_SRC="\${OVMF_VARS:-/usr/share/OVMF/OVMF_VARS_4M.fd}"
mkdir -p images
cp "$VARS_SRC" images/OVMF_VARS.fd
exec qemu-system-x86_64 -machine q35 -m 256 -display none -serial stdio -monitor none -no-reboot \\
  -device isa-debug-exit,iobase=0xf4,iosize=0x04 \\
  -drive if=pflash,format=raw,readonly=on,file="$CODE" -drive if=pflash,format=raw,file=images/OVMF_VARS.fd \\
  -drive format=raw,file=fat:rw:images/esp
` : `#!/bin/sh
# Boots the ${what} in QEMU with AAVMF (UEFI firmware for QEMU on aarch64). The serial output appears in this terminal.
#   AAVMF_CODE=/path/AAVMF_CODE.fd AAVMF_VARS=/path/AAVMF_VARS.fd ./run.sh   to name the firmware yourself
set -eu
cd "$(dirname "$0")"
CODE="\${AAVMF_CODE:-/usr/share/AAVMF/AAVMF_CODE.fd}"
VARS_SRC="\${AAVMF_VARS:-/usr/share/AAVMF/AAVMF_VARS.fd}"
mkdir -p images
cp "$VARS_SRC" images/AAVMF_VARS.fd
exec qemu-system-aarch64 -machine virt -cpu cortex-a72 -m 256 -display none -serial stdio -monitor none -no-reboot \\
  -drive if=pflash,format=raw,readonly=on,file="$CODE" -drive if=pflash,format=raw,file=images/AAVMF_VARS.fd \\
  -drive format=raw,file=fat:rw:images/esp
`
}

// kind: firmware. Firmware for an ARM Cortex-M board, written in Rust with no dependencies (no cortex-m or HAL crates).
//
// What is generated: the vector table, the reset handler (copies .data, zeroes .bss, calls your `main`), the linker
// script for the board's flash and RAM, a panic handler (unless you write one), and for the boards QEMU can run, a UART
// console (`kprintln!`) and a semihosting exit. What is yours: `main`, and every peripheral of a real board.
//
// A board is one of the entries of BOARDS. The QEMU boards are built, started and checked in the emulator. A real
// board is built and its image is checked statically (vector table, sizes); it is never run here, and the result says so.
import fs from 'node:fs'
import path from 'node:path'
import { qemuArgs, commandLine } from '../common/qemu.js'
import { licenseText } from '../common/license.js'
import { osNumber } from '../common/units.js'
import { injectCrateRoot, tomlString, cargoToml, toolchainToml, baseName } from './shared.js'

const K = 1024
const M = 1024 * 1024

export const FIRMWARE_ARCH = 'arm-cortex-m'

// uart: how the generated console writes a byte. `qemu` boards have an emulator and a console; the others do not.
export const BOARDS = {
  'qemu-lm3s6965evb': {
    title: 'Stellaris LM3S6965EVB (QEMU machine lm3s6965evb)', chip: 'lm3s6965', cpu: 'Cortex-M3', triple: 'thumbv7m-none-eabi',
    flash: { origin: 0x0, size: 256 * K }, ram: { origin: 0x2000_0000, size: 64 * K },
    qemu: { machine: 'lm3s6965evb' }, uart: 'pl011', uartBase: 0x4000_C000, flashTools: ['openocd'],
  },
  'qemu-mps2-an385': {
    title: 'ARM MPS2 AN385 (QEMU machine mps2-an385)', chip: 'an385', cpu: 'Cortex-M3', triple: 'thumbv7m-none-eabi',
    flash: { origin: 0x0, size: 4 * M }, ram: { origin: 0x2000_0000, size: 4 * M },
    qemu: { machine: 'mps2-an385' }, uart: 'cmsdk', uartBase: 0x4000_4000, flashTools: [],
  },
  'qemu-lm3s811evb': {
    title: 'Stellaris LM3S811EVB (QEMU machine lm3s811evb)', chip: 'lm3s811', cpu: 'Cortex-M3', triple: 'thumbv7m-none-eabi',
    flash: { origin: 0x0, size: 64 * K }, ram: { origin: 0x2000_0000, size: 8 * K },
    qemu: { machine: 'lm3s811evb' }, uart: 'pl011', uartBase: 0x4000_C000, flashTools: ['openocd'],
  },
  'qemu-mps2-an386': {
    title: 'ARM MPS2 AN386 (QEMU machine mps2-an386)', chip: 'an386', cpu: 'Cortex-M4', triple: 'thumbv7em-none-eabi',
    flash: { origin: 0x0, size: 4 * M }, ram: { origin: 0x2000_0000, size: 4 * M },
    qemu: { machine: 'mps2-an386' }, uart: 'cmsdk', uartBase: 0x4000_4000, flashTools: [],
  },
  'qemu-netduino2': {
    title: 'Netduino 2, STM32F205 (QEMU machine netduino2)', chip: 'stm32f205', cpu: 'Cortex-M3', triple: 'thumbv7m-none-eabi',
    flash: { origin: 0x0800_0000, size: 1 * M }, ram: { origin: 0x2000_0000, size: 128 * K },
    qemu: { machine: 'netduino2' }, uart: 'stm32', uartBase: 0x4001_1000, flashTools: [],
  },
  'qemu-microbit': {
    title: 'BBC micro:bit v1, nRF51822 (QEMU machine microbit)', chip: 'nrf51822', cpu: 'Cortex-M0', triple: 'thumbv6m-none-eabi',
    flash: { origin: 0x0, size: 256 * K }, ram: { origin: 0x2000_0000, size: 16 * K },
    qemu: { machine: 'microbit' }, uart: 'nrf51', uartBase: 0x4000_2000, flashTools: [],
  },
  stm32f103c8: {
    title: 'STM32F103C8 ("blue pill")', chip: 'stm32f103c8', cpu: 'Cortex-M3', triple: 'thumbv7m-none-eabi',
    flash: { origin: 0x0800_0000, size: 64 * K }, ram: { origin: 0x2000_0000, size: 20 * K },
    qemu: null, flashTools: ['openocd', 'probe_rs'],
    openocd: '-f interface/stlink.cfg -f target/stm32f1x.cfg', probeRs: 'STM32F103C8',
  },
  nrf52840: {
    title: 'Nordic nRF52840', chip: 'nrf52840', cpu: 'Cortex-M4', triple: 'thumbv7em-none-eabi',
    flash: { origin: 0x0, size: 1 * M }, ram: { origin: 0x2000_0000, size: 256 * K },
    qemu: null, flashTools: ['openocd', 'probe_rs'],
    openocd: '-f interface/cmsis-dap.cfg -f target/nrf52.cfg', probeRs: 'nRF52840_xxAA',
  },
}

const slug = s => String(s ?? '').trim().toLowerCase().replace(/[\s_]+/g, '-')
const ALIASES = { 'lm3s6965evb': 'qemu-lm3s6965evb', lm3s811evb: 'qemu-lm3s811evb', 'mps2-an386': 'qemu-mps2-an386', netduino2: 'qemu-netduino2', 'mps2-an385': 'qemu-mps2-an385', microbit: 'qemu-microbit', 'micro:bit': 'qemu-microbit', 'bluepill': 'stm32f103c8', 'blue-pill': 'stm32f103c8', 'nrf52840-dk': 'nrf52840' }
export function findBoard(name, chip) {
  for (const raw of [name, chip]) {
    const s = slug(raw)
    if (!s) continue
    const id = BOARDS[s] ? s : ALIASES[s]
    if (id) return { id, board: BOARDS[id] }
  }
  return null
}

const ld32 = n => '0x' + n.toString(16).toUpperCase().padStart(8, '0')
const hex32 = n => '0x' + n.toString(16).toUpperCase().padStart(8, '0').replace(/(.{4})(?=.)/, '$1_')

// ---- planning ----
export function planFirmware({ os, meta, project, arch }) {
  const errors = [], notes = []
  const E = m => errors.push(m)
  const p = project.data
  if (arch !== FIRMWARE_ARCH) E(`kind: firmware is built for ${FIRMWARE_ARCH} (found ${arch}).`)
  if (p.language !== 'rs') E(`kind: firmware is generated in Rust only for now (language: rs, found ${p.language}). C and Go firmware are not generated yet.`)
  const b = os.board?.data ?? {}
  const found = findBoard(b.name, b.chip)
  if (!found) E(`os:board ${b.name ? `"${b.name}"` : 'needs a name:'} is not a board Pluffy knows. Known boards: ${Object.keys(BOARDS).join(', ')}. (Board support is a table of memory maps and console drivers, so a board that is not in it cannot be generated yet.)`)
  if (b.runtime !== undefined && b.runtime !== 'bare') E(`os:board runtime: ${b.runtime} is not generated. Firmware is bare metal Rust with no dependencies (runtime: bare), because embassy, freertos and zephyr are external code that Pluffy does not fetch.`)
  const board = found?.board
  if (board) {
    for (const key of ['flash', 'ram']) {
      if (b[key] === undefined) continue
      let n = NaN
      try { n = Number(osNumber(b[key])) } catch { /* not a size, the validator reports it */ }
      if (Number.isFinite(n) && n > board[key].size) E(`os:board ${key}: ${b[key]} is more than the ${board.title} has (${board[key].size / K} KiB).`)
    }
    const tool = b.flash_tool
    if (tool === 'uf2') E('os:board flash_tool: uf2 is not generated: no board in the table starts from a UF2 bootloader.')
    else if (tool !== undefined && !board.flashTools.includes(tool)) E(`os:board flash_tool: ${tool} is not known for ${board.title} (${board.flashTools.length ? board.flashTools.join(', ') : 'none, it is an emulated board: use run.sh'}).`)
    for (const per of b.peripherals ?? []) {
      if (per?.gpio && !board.qemu) notes.push(`os:board gpio ${JSON.stringify(per.gpio.pins ?? [])}: pins are not generated for ${board.title}. Your code drives the registers of the chip.`)
      if (per?.gpio && board.qemu) notes.push(`os:board gpio is not emulated by QEMU on ${board.title}, so no pin is generated.`)
      for (const k of ['i2c', 'spi', 'adc']) if (per?.[k]) notes.push(`os:board ${k} is not generated. Your code drives it.`)
    }
    if (os.target) {
      const t = os.targets?.find(x => x.name === arch)?.data ?? {}
      if (t.triple && t.triple !== board.triple) E(`os:target ${arch} triple: ${t.triple} does not match ${board.title}, which is ${board.triple} (${board.cpu}).`)
    }
  }
  for (const [block, data] of [['os:memory', os.memory], ['os:interrupts', os.interrupts], ['os:scheduler', os.scheduler], ['os:fs', os.fs]]) if (data) notes.push(`${block} is declared but firmware does not use it.`)

  const rs = os.sources.filter(s => s.lang === 'rs')
  for (const s of os.sources) if (s.lang !== 'rs') E(`source ${s.lang}:${s.name} is not used: firmware is written in Rust (rs sources).`)
  const entries = rs.filter(s => s.header.entry === true)
  if (entries.length !== 1) E(`firmware needs exactly one @arkzen:os:source:rs:<name> block with entry: true, the crate root (found ${entries.length}).`)
  const entry = entries[0]
  if (entry && !/\bfn\s+main\b/.test(entry.raw)) E(`the entry source "${entry.name}" must define #[no_mangle] pub extern "C" fn main() -> ! (the generated reset handler calls it).`)
  const modules = rs.filter(s => s !== entry)
  for (const s of modules) if (!['kernel', 'lib', 'driver'].includes(s.header.part)) E(`source rs:${s.name} has part: ${s.header.part}; firmware modules use part: kernel, lib or driver.`)

  const formats = os.image?.data?.formats ?? ['elf']
  const built = formats.filter(f => ['elf', 'bin'].includes(f))
  for (const f of formats) if (!['elf', 'bin'].includes(f)) {
    if (f === 'uf2') E('os:image formats: uf2 is not generated (no supported board starts from a UF2 bootloader). Use elf or bin.')
    else notes.push(`os:image format "${f}" is not built for firmware (built: elf, bin).`)
  }

  const plan = {
    kind: 'firmware', arch, name: p.name, crate: String(p.name ?? 'firmware').replace(/[^A-Za-z0-9_-]/g, '-').toLowerCase(),
    version: p.version ?? meta?.version ?? '0.1.0', description: p.description ?? meta?.description ?? '', license: p.license, author: p.author,
    boardId: found?.id, board, boardData: b, entry, modules, formats: built.length ? built : ['elf'],
    triple: board?.triple, toolchain: os.target ? (os.targets?.find(t => t.name === arch)?.data?.toolchain ?? {}) : {},
    run: os.run?.data ?? {}, target: os.targets?.find(t => t.name === arch)?.data ?? {}, imageData: os.image?.data ?? {},
    ownPanic: !!entry && /#\[\s*panic_handler\s*\]/.test(entry.raw),
  }
  return { errors, notes, plan }
}

// ---- generated source ----
const VECTORS = `// Generated: the Cortex-M vector table. The CPU reads the stack pointer and the reset handler from here.
core::arch::global_asm!(
    r#"
    .section .vector_table, "a"
    .align 2
    .global __vector_table
__vector_table:
    .word __stack_top        @ initial stack pointer
    .word reset              @ reset
    .word nmi                @ NMI
    .word hard_fault         @ hard fault
    .word default_handler    @ memory management fault
    .word default_handler    @ bus fault
    .word default_handler    @ usage fault
    .word 0
    .word 0
    .word 0
    .word 0
    .word default_handler    @ SVCall
    .word default_handler    @ debug monitor
    .word 0
    .word default_handler    @ PendSV
    .word default_handler    @ SysTick
"#
);

extern "C" {
    static mut __data_start: u32;
    static __data_end: u32;
    static __data_load: u32;
    static mut __bss_start: u32;
    static __bss_end: u32;
    fn main() -> !;
}

/// The reset handler: .data is copied from flash to RAM, .bss is zeroed, then your \`main\` runs.
#[no_mangle]
pub unsafe extern "C" fn reset() -> ! {
    let mut src = core::ptr::addr_of!(__data_load);
    let mut dst = core::ptr::addr_of_mut!(__data_start);
    let end = core::ptr::addr_of!(__data_end);
    while (dst as *const u32) < end {
        dst.write_volatile(src.read_volatile());
        dst = dst.add(1);
        src = src.add(1);
    }
    let mut bss = core::ptr::addr_of_mut!(__bss_start);
    let bss_end = core::ptr::addr_of!(__bss_end);
    while (bss as *const u32) < bss_end {
        bss.write_volatile(0);
        bss = bss.add(1);
    }
@@INIT@@    main()
}

#[no_mangle]
pub extern "C" fn nmi() {
    crate::platform::fault("NMI")
}

#[no_mangle]
pub extern "C" fn hard_fault() {
    crate::platform::fault("hard fault")
}

#[no_mangle]
pub extern "C" fn default_handler() {
    crate::platform::fault("unexpected exception")
}
`

const UART = {
  pl011: `//! The console: UART0 of the LM3S6965 (a PL011).
const BASE: usize = @@BASE@@;
const DR: usize = 0x00;
const FR: usize = 0x18;

pub fn init() {}

pub fn write_byte(byte: u8) {
    unsafe {
        while (core::ptr::read_volatile((BASE + FR) as *const u32) & (1 << 5)) != 0 {} // TXFF: the FIFO is full
        core::ptr::write_volatile((BASE + DR) as *mut u32, byte as u32);
    }
}
`,
  cmsdk: `//! The console: UART0 of the MPS2 (a CMSDK APB UART).
const BASE: usize = @@BASE@@;
const DATA: usize = 0x00;
const STATE: usize = 0x04;
const CTRL: usize = 0x08;
const BAUDDIV: usize = 0x10;

pub fn init() {
    unsafe {
        core::ptr::write_volatile((BASE + BAUDDIV) as *mut u32, 16);
        core::ptr::write_volatile((BASE + CTRL) as *mut u32, 1); // TX enable
    }
}

pub fn write_byte(byte: u8) {
    unsafe {
        while (core::ptr::read_volatile((BASE + STATE) as *const u32) & 1) != 0 {} // TXFULL
        core::ptr::write_volatile((BASE + DATA) as *mut u32, byte as u32);
    }
}
`,
  stm32: `//! The console: USART1 of an STM32F2/F4.
const BASE: usize = @@BASE@@;
const SR: usize = 0x00;
const DR: usize = 0x04;
const CR1: usize = 0x0C;

pub fn init() {
    unsafe {
        core::ptr::write_volatile((BASE + CR1) as *mut u32, (1 << 13) | (1 << 3)); // UE | TE
    }
}

pub fn write_byte(byte: u8) {
    unsafe {
        while (core::ptr::read_volatile((BASE + SR) as *const u32) & (1 << 7)) == 0 {} // TXE
        core::ptr::write_volatile((BASE + DR) as *mut u32, byte as u32);
    }
}
`,
  nrf51: `//! The console: UART0 of the nRF51822.
const BASE: usize = @@BASE@@;
const STARTTX: usize = 0x008;
const TXDRDY: usize = 0x11C;
const ENABLE: usize = 0x500;
const TXD: usize = 0x51C;

pub fn init() {
    unsafe {
        core::ptr::write_volatile((BASE + ENABLE) as *mut u32, 4);
        core::ptr::write_volatile((BASE + STARTTX) as *mut u32, 1);
    }
}

pub fn write_byte(byte: u8) {
    unsafe {
        core::ptr::write_volatile((BASE + TXDRDY) as *mut u32, 0);
        core::ptr::write_volatile((BASE + TXD) as *mut u32, byte as u32);
        while core::ptr::read_volatile((BASE + TXDRDY) as *const u32) == 0 {}
    }
}
`,
}

const CONSOLE = `//! \`kprint!\` and \`kprintln!\`: formatted text to the board's UART.
use core::fmt::{self, Write};

pub struct Console;

impl Write for Console {
    fn write_str(&mut self, s: &str) -> fmt::Result {
        for byte in s.bytes() {
            if byte == b'\\n' {
                crate::uart::write_byte(b'\\r');
            }
            crate::uart::write_byte(byte);
        }
        Ok(())
    }
}

pub fn print(args: fmt::Arguments) {
    let _ = Console.write_fmt(args);
}

#[macro_export]
macro_rules! kprint {
    ($($arg:tt)*) => { $crate::console::print(format_args!($($arg)*)) };
}

#[macro_export]
macro_rules! kprintln {
    () => { $crate::kprint!("\\n") };
    ($($arg:tt)*) => { $crate::kprint!("{}\\n", format_args!($($arg)*)) };
}
`

const PLATFORM_EMU = `//! Halting, leaving QEMU, and fault reporting.

/// Stops the CPU until the next interrupt, forever.
pub fn halt() -> ! {
    loop {
        unsafe { core::arch::asm!("wfi") };
    }
}

/// Leaves QEMU through semihosting (SYS_EXIT): the exit status is 0 for success and 1 otherwise. Without
/// \`-semihosting\` the breakpoint is a fault and the machine stops, so run.sh passes it.
pub fn exit(success: bool) -> ! {
    let reason: u32 = if success { 0x20026 } else { 0x20023 }; // ADP_Stopped_ApplicationExit, ADP_Stopped_InternalError
    unsafe { core::arch::asm!("bkpt 0xab", in("r0") 0x18u32, in("r1") reason) };
    halt()
}

pub fn fault(what: &str) -> ! {
    crate::kprintln!("fault: {}", what);
    exit(false)
}
`

const PLATFORM_REAL = `//! Halting and fault handling.

/// Stops the CPU until the next interrupt, forever.
pub fn halt() -> ! {
    loop {
        unsafe { core::arch::asm!("wfi") };
    }
}

/// A fault with nothing to report to: the CPU halts here, so a debugger shows where.
pub fn fault(_what: &str) -> ! {
    halt()
}
`

const PANIC_EMU = `
#[panic_handler]
fn panic(info: &core::panic::PanicInfo) -> ! {
    crate::kprintln!("panic: {}", info);
    crate::platform::exit(false)
}
`
const PANIC_REAL = `
#[panic_handler]
fn panic(_info: &core::panic::PanicInfo) -> ! {
    crate::platform::halt()
}
`

const BUILD_RS = `// Passes the linker script to the linker and rebuilds when it changes.
fn main() {
    let dir = std::env::var("CARGO_MANIFEST_DIR").unwrap();
    println!("cargo:rustc-link-arg=-T{dir}/linker.ld");
    println!("cargo:rerun-if-changed=linker.ld");
    println!("cargo:rerun-if-changed=build.rs");
}
`

const linkerScript = plan => {
  const f = plan.board.flash, r = plan.board.ram
  return `/* Generated for ${plan.board.title}. */
MEMORY
{
    FLASH (rx)  : ORIGIN = ${ld32(f.origin)}, LENGTH = ${f.size / K}K
    RAM   (rwx) : ORIGIN = ${ld32(r.origin)}, LENGTH = ${r.size / K}K
}

ENTRY(reset)

SECTIONS
{
    .vector_table ORIGIN(FLASH) : { KEEP(*(.vector_table)) } > FLASH
    .text : ALIGN(4) { *(.text .text.*) } > FLASH
    .rodata : ALIGN(4) { *(.rodata .rodata.*) . = ALIGN(4); } > FLASH

    .data : ALIGN(4) { __data_start = .; *(.data .data.*) . = ALIGN(4); __data_end = .; } > RAM AT > FLASH
    __data_load = LOADADDR(.data);

    .bss (NOLOAD) : ALIGN(4) { __bss_start = .; *(.bss .bss.*) *(COMMON) . = ALIGN(4); __bss_end = .; } > RAM

    /* The stack grows down from the end of RAM. */
    __stack_top = ORIGIN(RAM) + LENGTH(RAM);

    /DISCARD/ : { *(.ARM.exidx*) *(.ARM.extab*) *(.eh_frame*) *(.comment) }
}
`
}

const cargoConfig = plan => `# Builds core from source for the bare-metal target. This needs a nightly toolchain with the rust-src
# component (see rust-toolchain.toml).
[build]
target = "${plan.triple}"

[unstable]
build-std = ["core", "compiler_builtins"]
build-std-features = ["compiler-builtins-mem"]
`

const flashText = (plan, image) => {
  const b = plan.board
  if (b.qemu) return `This is an emulated board: there is nothing to flash. Run it with \`./run.sh\`.`
  const tool = plan.boardData.flash_tool ?? b.flashTools[0]
  const lines = [`Flashing is manual: Pluffy never runs a flash tool. These commands are written from knowledge of the tools and have not been run against this board by Pluffy.`, '']
  if (tool === 'openocd') lines.push('```', `openocd ${b.openocd} -c "program images/${image}.elf verify reset exit"`, '```')
  else lines.push('```', `probe-rs run --chip ${b.probeRs} images/${image}.elf`, '```')
  return lines.join('\n')
}

// ---- generation ----
export function generateFirmware({ os, meta, project, arch, outDir, year = new Date().getFullYear(), plan: given }) {
  const planned = given ? { errors: [], notes: [], plan: given } : planFirmware({ os, meta, project, arch })
  if (planned.errors.length) return { ok: false, errors: planned.errors, notes: planned.notes, files: [], plan: planned.plan }
  const { plan } = planned
  const notes = [...planned.notes]
  const files = new Map()
  const put = (rel, text, exec = false) => files.set(rel, { text: String(text).replace(/\r\n?/g, '\n'), exec })
  const emu = !!plan.board.qemu
  const image = `${plan.name}-${arch}`

  const mods = [
    { name: 'startup' }, { name: 'platform' },
    ...(emu ? [{ name: 'console', macroUse: true }, { name: 'uart' }] : []),
    ...plan.modules.map(m => ({ name: m.name })),
  ]
  put('src/main.rs', injectCrateRoot(plan.entry.raw + (plan.ownPanic ? '' : (emu ? PANIC_EMU : PANIC_REAL)), { mods, attrs: ['no_std', 'no_main'] }).replace(/\s*$/, '\n'))
  for (const m of plan.modules) put(`src/${m.name}.rs`, m.raw.replace(/\s*$/, '\n'))
  put('src/startup.rs', VECTORS.replace('@@INIT@@', emu ? '    crate::uart::init();\n' : ''))
  put('src/platform.rs', emu ? PLATFORM_EMU : PLATFORM_REAL)
  if (emu) {
    put('src/console.rs', CONSOLE)
    put('src/uart.rs', UART[plan.board.uart].replace('@@BASE@@', hex32(plan.board.uartBase)))
  }
  put('linker.ld', linkerScript(plan))
  put('build.rs', BUILD_RS)
  put('Cargo.toml', cargoToml(plan))
  put('.cargo/config.toml', cargoConfig(plan))
  put('rust-toolchain.toml', toolchainToml({ toolchain: plan.toolchain }))
  put('.gitignore', 'target/\nimages/\n')
  const sizes = `flash ${plan.board.flash.size / K} KiB at ${hex32(plan.board.flash.origin)}, RAM ${plan.board.ram.size / K} KiB at ${hex32(plan.board.ram.origin)}`
  put('build.sh', `#!/bin/sh\n# Builds the firmware (nightly Rust with rust-src; core is built from source).\nset -eu\ncd "$(dirname "$0")"\ncargo build --release\nmkdir -p images\ncp "target/${plan.triple}/release/${plan.crate}" "images/${image}.elf"\necho "built images/${image}.elf"\n`, true)
  if (emu) {
    const run = qemuArgs({ arch, run: plan.run, targetMachine: plan.board.qemu.machine, image: { kind: 'kernel', path: `images/${image}.elf` }, display: plan.run.display })
    put('run.sh', `#!/bin/sh\n# Runs the firmware in QEMU (${plan.board.qemu.machine}). The serial output appears in this terminal.\nset -eu\ncd "$(dirname "$0")"\nexec ${commandLine(run)}\n`, true)
  }
  put('README.md', plan.readme ?? `# ${plan.name}

${plan.description ? plan.description + '\n\n' : ''}Firmware for the ${plan.board.title} (${plan.board.cpu}, \`${plan.triple}\`), bare metal Rust with no dependencies. Generated by Pluffy, builds without it.

- ${sizes}.
- \`src/main.rs\` is your code: \`main\` is called by the reset handler in \`src/startup.rs\` after \`.data\` and \`.bss\` are set up.
- \`src/startup.rs\` is the vector table and the reset handler; \`linker.ld\` places the sections in the board's flash and RAM.
${emu ? '- `src/uart.rs` and `src/console.rs` give `kprintln!`; `platform::exit(true)` leaves QEMU (semihosting).\n' : '- There is no console: this board has no emulator in Pluffy, and its pins and peripherals are yours to drive.\n'}
## Build

\`\`\`
./build.sh
\`\`\`

## ${emu ? 'Run' : 'Flash'}

${flashText(plan, image)}
`)
  const lic = plan.license ? licenseText(plan.license, { year, holder: plan.author ?? plan.name }) : null
  if (lic) {
    put('LICENSE', lic.text)
    if (!lic.complete) notes.push(`LICENSE only names ${plan.license} and links its text. Add the full license text before publishing.`)
  }
  if (outDir) {
    for (const [rel, { text, exec }] of files) {
      const dest = path.join(outDir, rel)
      fs.mkdirSync(path.dirname(dest), { recursive: true })
      fs.writeFileSync(dest, text)
      if (exec) { try { fs.chmodSync(dest, 0o755) } catch { /* not supported on this file system */ } }
    }
  }
  return { ok: true, errors: [], notes, files: [...files.keys()].sort(), contents: files, plan, image }
}

// ---- reading the built ELF (ELF32, little endian) ----
export function readElf32(buf) {
  if (buf.length < 52 || buf.readUInt32BE(0) !== 0x7F454C46 || buf[4] !== 1 || buf[5] !== 1) throw new Error('not a 32 bit little endian ELF file')
  const phoff = buf.readUInt32LE(28), phentsize = buf.readUInt16LE(42), phnum = buf.readUInt16LE(44)
  const segments = []
  for (let i = 0; i < phnum; i++) {
    const o = phoff + i * phentsize
    if (buf.readUInt32LE(o) !== 1) continue                       // PT_LOAD only
    segments.push({ offset: buf.readUInt32LE(o + 4), vaddr: buf.readUInt32LE(o + 8), paddr: buf.readUInt32LE(o + 12), filesz: buf.readUInt32LE(o + 16), memsz: buf.readUInt32LE(o + 20) })
  }
  // section headers: .bss has no file content, so it is only found here
  const shoff = buf.readUInt32LE(32), shentsize = buf.readUInt16LE(46), shnum = buf.readUInt16LE(48)
  const sections = []
  for (let i = 0; i < shnum && shoff > 0; i++) {
    const o = shoff + i * shentsize
    const flags = buf.readUInt32LE(o + 8)
    if (flags & 2) sections.push({ addr: buf.readUInt32LE(o + 12), size: buf.readUInt32LE(o + 20) })   // SHF_ALLOC
  }
  return { entry: buf.readUInt32LE(24), segments, sections }
}

/** The flash content: every segment placed at its load address, gaps filled with 0xFF. */
export function flashImage(buf, board) {
  const elf = readElf32(buf)
  const inFlash = elf.segments.filter(s => s.filesz > 0 && s.paddr >= board.flash.origin && s.paddr < board.flash.origin + board.flash.size)
  if (!inFlash.length) throw new Error('the ELF file has nothing at the flash addresses')
  const end = Math.max(...inFlash.map(s => s.paddr + s.filesz))
  const bytes = Buffer.alloc(end - board.flash.origin, 0xFF)
  for (const s of inFlash) buf.copy(bytes, s.paddr - board.flash.origin, s.offset, s.offset + s.filesz)
  return { base: board.flash.origin, bytes }
}

/** Static checks of a firmware image: the vector table points into the board's memory, and the sections fit. */
export function checkFirmware(buf, board) {
  const errors = []
  const { base, bytes } = flashImage(buf, board)
  const elf = readElf32(buf)
  const sp = bytes.readUInt32LE(0), reset = bytes.readUInt32LE(4)
  const ramEnd = board.ram.origin + board.ram.size
  if (sp !== ramEnd) errors.push(`the initial stack pointer is ${hex32(sp)}, expected the end of RAM ${hex32(ramEnd)}`)
  if ((reset & 1) === 0) errors.push(`the reset vector ${hex32(reset)} has no Thumb bit`)
  if ((reset & ~1) < board.flash.origin || (reset & ~1) >= board.flash.origin + bytes.length) errors.push(`the reset vector ${hex32(reset)} is outside the image`)
  const ram = elf.sections.reduce((n, s) => (s.addr >= board.ram.origin && s.addr < ramEnd ? n + s.size : n), 0)
  return { errors, flashUsed: bytes.length, ramStatic: ram, base, reset, sp }
}

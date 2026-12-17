// Syscalls and ring 3 userland for the x86_64 Rust kernel generator, from os:syscall and os:userland.
//
// Each os:userland program is its own Cargo crate (userland/<name>/), built before the kernel and embedded in it
// with include_bytes!. The kernel loads it with a small ELF loader into a fixed user region, switches to ring 3
// and serves its syscalls. One user program runs at a time.
//
// Syscall ABI (like Linux on x86_64): number in rax, arguments in rdi rsi rdx r10 r8 r9, result in rax, rcx and r11
// are clobbered. Handlers are written by you, as <source>::<function> in a kernel source.
//
// User region (identity mapped, inside the first GiB): USER_BASE = 64 MiB.
//   [USER_BASE, +2 MiB)   the program image (ELF segments), bss and any static data
//   [+2 MiB, +4 MiB)      the program stack
import { fill } from './templates.js'

export const USER_BASE = 0x400_0000
export const USER_REGION = 0x40_0000           // 4 MiB
export const USER_MIN_RAM = USER_BASE + USER_REGION

export const ERRNO = {
  EPERM: 1, ENOENT: 2, ESRCH: 3, EINTR: 4, EIO: 5, ENXIO: 6, E2BIG: 7, ENOEXEC: 8, EBADF: 9, ECHILD: 10, EAGAIN: 11,
  ENOMEM: 12, EACCES: 13, EFAULT: 14, EBUSY: 16, EEXIST: 17, ENODEV: 19, ENOTDIR: 20, EISDIR: 21, EINVAL: 22,
  EMFILE: 24, ENOSPC: 28, ESPIPE: 29, EPIPE: 32, ERANGE: 34, ENOSYS: 38, ENOTEMPTY: 39,
}
export const INT_TYPES = ['u8', 'u16', 'u32', 'u64', 'i8', 'i16', 'i32', 'i64', 'usize', 'isize']

export function planUserland(os, { interruptsEnabled }) {
  const errors = [], notes = []
  const out = { enabled: false, errors, notes, programs: [], syscalls: [], exitNumber: null }
  const hasSyscalls = os.syscalls.length > 0
  if (!os.userland.length) {
    if (hasSyscalls) notes.push('os:syscall blocks are declared but there is no os:userland program to call them, so the syscall code is not generated.')
    return out
  }
  if (!hasSyscalls) errors.push('os:userland programs need syscalls. Declare at least an os:syscall named exit: the generated start code calls it when main returns.')
  if (!interruptsEnabled) errors.push('os:userland needs an os:interrupts block: the CPU tables for ring 3 (a TSS and the IDT) come with it.')

  const sys = []
  const seenErr = new Set()
  for (const s of os.syscalls) {
    const d = s.data ?? {}
    const args = (d.args ?? []).map(a => ({ name: a.name, type: a.type }))
    for (const e of d.errors ?? []) {
      if (!(e in ERRNO)) errors.push(`os:syscall:${s.name} errors: "${e}" is not a known error name. Known: ${Object.keys(ERRNO).join(', ')}.`)
      seenErr.add(e)
    }
    if (d.privilege !== undefined) notes.push(`os:syscall:${s.name} privilege is not used yet. Every syscall can be called from user programs.`)
    sys.push({ name: s.name, number: d.number, args, returns: d.returns ?? 'void', handler: d.handler })
  }
  out.errnos = [...seenErr]
  const exit = sys.find(s => s.name === 'exit')
  if (hasSyscalls && !exit) errors.push('os:userland needs an os:syscall named exit. Its handler ends the program (userland::finish(code)); the generated start code calls it when main returns.')
  else if (exit) {
    if (exit.returns !== 'never') errors.push('os:syscall:exit must have returns: never.')
    if (exit.args.length !== 1 || exit.args[0].type !== 'i64') errors.push('os:syscall:exit needs exactly one argument of type i64, the exit code.')
    out.exitNumber = exit.number
  }
  out.syscalls = sys

  const sources = os.sources
  for (const u of os.userland) {
    const d = u.data ?? {}
    const where = `os:userland:${u.name}`
    if (d.language !== 'rs') errors.push(`${where} language: ${d.language} is not generated yet. This step builds Rust programs.`)
    if (d.libc !== undefined && d.libc !== 'none') errors.push(`${where} libc: ${d.libc} is not generated yet. Use libc: none.`)
    if (d.args !== undefined) notes.push(`${where} args: are not passed to the program yet.`)
    if (d.heap_size !== undefined) notes.push(`${where} heap_size is not used yet: programs have no heap, only their static data and stack.`)
    if (d.stack_size !== undefined) notes.push(`${where} stack_size is not applied. Every program gets the 2 MiB stack page.`)
    const module = u.name.replace(/-/g, '_')
    const src = sources.filter(s => s.lang === 'rs' && s.header.part === 'user' && s.name === module)
    if (src.length !== 1) errors.push(`${where} needs exactly one @arkzen:os:source:rs:${module} block with part: user (found ${src.length}). That is the program's code.`)
    const entry = d.entry ?? 'main'
    if (src[0] && !new RegExp(`\\bfn\\s+${entry}\\b`).test(src[0].raw)) errors.push(`the source rs:${module} must define fn ${entry}() -> i64 (os:userland:${u.name} entry).`)
    if (src[0] && !/#\s*\[\s*no_mangle\s*\]/.test(src[0].raw)) errors.push(`the source rs:${module} must mark ${entry} with #[no_mangle] and write it as pub extern "C" fn ${entry}() -> i64, so the generated start code can call it.`)
    if (src[0] && src[0].header.entry === true) errors.push(`source rs:${module} is a user program, so entry: true does not apply to it.`)
    out.programs.push({ name: u.name, module, entry, source: src[0] ?? null, autostart: d.autostart === true, order: d.order ?? 0, ...(d.description ? { description: String(d.description) } : {}) })
  }
  const names = new Set()
  for (const p of out.programs) { if (names.has(p.module)) errors.push(`two userland programs are named "${p.module}".`); names.add(p.module) }
  const kernelNames = new Set(os.sources.filter(s => ['kernel', 'lib', 'driver', 'boot'].includes(s.header.part)).map(s => s.name))
  for (const p of out.programs) if (kernelNames.has(p.module) && !p.source) errors.push(`${p.module}: a kernel source already uses that name.`)

  out.enabled = errors.length === 0
  return out
}

export const rustType = (t, side) => (t === 'ptr' ? (side === 'user' ? '*const u8' : 'usize') : t === 'void' ? '()' : t === 'never' ? '!' : t)

// ---------- kernel side: syscall.rs ----------
export function syscallRs(u, abi = 'number in rax, arguments in rdi rsi rdx r10 r8 r9, result in rax') {
  const arms = u.syscalls.map(s => {
    const call = `crate::${s.handler.replace('::', '::')}(${s.args.map((a, i) => {
      const reg = `f[${i + 1}]`
      return a.type === 'bool' ? `${reg} != 0` : a.type === 'ptr' ? `${reg} as usize` : `${reg} as ${a.type}`
    }).join(', ')})`
    const value = s.returns === 'never' ? call : s.returns === 'void' ? `{ ${call}; 0 }` : `${call} as i64`
    return `        ${s.number} => ${value},\n`
  }).join('')
  const names = [...new Set([...u.errnos, 'ENOSYS'])]
  const errs = names.map(e => `    pub const ${e}: i64 = -${ERRNO[e]};\n`).join('')
  return `//! System call dispatch (generated from os:syscall). The kernel side of the ABI: ${abi}.
//! Your handlers are called with the arguments converted to their types
//! (a ptr argument arrives as usize: check it with userland::user_slice before using it).

#![allow(unused, dead_code)]

/// Error numbers. A handler returns one of these negated (they are already negative here).
pub mod errno {
${errs}}

/// Called by the syscall entry code with [number, a0, a1, a2, a3, a4, a5].
#[no_mangle]
extern "C" fn syscall_dispatch(frame: *const [u64; 7]) -> i64 {
    let f = unsafe { &*frame };
    match f[0] {
${arms}        _ => errno::ENOSYS,
    }
}
`
}

// ---------- kernel side: userland.rs ----------
export const USERLAND_RS = String.raw`//! Ring 3 userland (generated from os:userland): an ELF loader, the syscall entry and the switch to user mode.
//!
//! Programs are embedded in the kernel. userland::run("name") loads one into the user region, runs it in ring 3
//! and returns its exit code. The program ends by calling the exit syscall, whose handler calls finish(code).
//! A program that faults (a bad address, an illegal instruction) is stopped and run returns a negative code.

#![allow(dead_code)]

use core::arch::{asm, global_asm};
use core::ptr::{addr_of, addr_of_mut, read_unaligned};

/// Where the program image goes (identity mapped, 2 MiB), and the stack page after it.
pub const USER_BASE: u64 = @@USER_BASE@@;
pub const IMAGE_END: u64 = USER_BASE + 0x20_0000;
pub const USER_END: u64 = USER_BASE + 0x40_0000;
const STACK_TOP: u64 = USER_END - 16;

struct Program {
    name: &'static str,
    image: &'static [u8],
}

static PROGRAMS: [Program; @@COUNT@@] = [
@@PROGRAMS@@];

extern "C" {
    static mut p4_table: [u64; 512];
    static mut p3_table: [u64; 512];
    static mut p2_table: [u64; 512];
    fn syscall_entry();
    fn enter_user(entry: u64, user_rsp: u64, context: *mut usize, tss_rsp0: *mut u64) -> i64;
    fn leave_user(context: *const usize, code: i64) -> !;
}

global_asm!(r#"
.bss
.align 16
.global syscall_kernel_rsp
syscall_kernel_rsp: .skip 8
.global syscall_user_rsp
syscall_user_rsp: .skip 8

.text
// enter_user(entry rdi, user_rsp rsi, context rdx, tss_rsp0 rcx) -> exit code in rax
.global enter_user
enter_user:
    push rbp
    push rbx
    push r12
    push r13
    push r14
    push r15
    mov [rdx], rsp
    mov rax, rsp
    and rax, -16
    sub rax, 128
    mov qword ptr [rip + syscall_kernel_rsp], rax
    mov [rcx], rax
    push 0x1B
    push rsi
    push 0x202
    push 0x23
    push rdi
    xor eax, eax
    xor ebx, ebx
    xor ecx, ecx
    xor edx, edx
    xor esi, esi
    xor edi, edi
    xor ebp, ebp
    xor r8d, r8d
    xor r9d, r9d
    xor r10d, r10d
    xor r11d, r11d
    xor r12d, r12d
    xor r13d, r13d
    xor r14d, r14d
    xor r15d, r15d
    iretq

// leave_user(context rdi, code rsi): back to the caller of enter_user with the exit code
.global leave_user
leave_user:
    mov rsp, [rdi]
    mov rax, rsi
    pop r15
    pop r14
    pop r13
    pop r12
    pop rbx
    pop rbp
    ret

// The syscall instruction lands here in ring 0 with the user stack still in rsp.
.global syscall_entry
syscall_entry:
    mov qword ptr [rip + syscall_user_rsp], rsp
    mov rsp, qword ptr [rip + syscall_kernel_rsp]
    push rcx
    push r11
    sub rsp, 8
    push r9
    push r8
    push r10
    push rdx
    push rsi
    push rdi
    push rax
    mov rdi, rsp
    cld
    call syscall_dispatch
    // The ABI promises that only rax, rcx and r11 change: put the argument registers back.
    add rsp, 8
    pop rdi
    pop rsi
    pop rdx
    pop r10
    pop r8
    pop r9
    add rsp, 8
    pop r11
    pop rcx
    mov rsp, qword ptr [rip + syscall_user_rsp]
    sysretq
"#);

static mut CONTEXT: usize = 0;
static mut BUSY: bool = false;

unsafe fn wrmsr(msr: u32, value: u64) {
    asm!("wrmsr", in("ecx") msr, in("eax") value as u32, in("edx") (value >> 32) as u32, options(nostack, preserves_flags));
}

unsafe fn rdmsr(msr: u32) -> u64 {
    let (low, high): (u32, u32);
    asm!("rdmsr", in("ecx") msr, out("eax") low, out("edx") high, options(nostack, preserves_flags));
    (high as u64) << 32 | low as u64
}

/// Turns on the syscall instruction and makes the user region reachable from ring 3.
pub fn init() -> Result<(), &'static str> {
    let ram = crate::memory::regions().iter().any(|r| r.kind == crate::memory::Kind::Usable && USER_BASE >= r.base && USER_END <= r.base + r.length);
    if !ram {
        return Err("the user region (64 MiB to 68 MiB) is not inside usable RAM: give the emulator at least 72 MiB");
    }
    unsafe {
        // Ring 3 may only use pages whose every table entry allows it. The leaf entries (2 MiB pages) of
        // the user region get the user bit, every other page stays kernel only.
        addr_of_mut!(p4_table).cast::<u64>().write(addr_of_mut!(p4_table).cast::<u64>().read() | 4);
        addr_of_mut!(p3_table).cast::<u64>().write(addr_of_mut!(p3_table).cast::<u64>().read() | 4);
        for page in 0..2u64 {
            let entry = addr_of_mut!(p2_table).cast::<u64>().add((USER_BASE / 0x20_0000 + page) as usize);
            entry.write(entry.read() | 4);
        }
        asm!("mov {t}, cr3", "mov cr3, {t}", t = out(reg) _, options(nostack));
        wrmsr(0xC000_0080, rdmsr(0xC000_0080) | 1);
        wrmsr(0xC000_0081, (0x10u64 << 48) | (0x08u64 << 32));
        wrmsr(0xC000_0082, syscall_entry as usize as u64);
        wrmsr(0xC000_0084, 0x700);
    }
    Ok(())
}

/// The bytes at addr..addr+length if they lie inside the user region, so a syscall cannot be made to read kernel memory.
pub fn user_slice(addr: usize, length: usize) -> Result<&'static [u8], ()> {
    let (start, end) = (addr as u64, (addr as u64).checked_add(length as u64).ok_or(())?);
    if start < USER_BASE || end > USER_END {
        return Err(());
    }
    Ok(unsafe { core::slice::from_raw_parts(addr as *const u8, length) })
}

/// The same as user_slice, to write to.
pub fn user_slice_mut(addr: usize, length: usize) -> Result<&'static mut [u8], ()> {
    user_slice(addr, length)?;
    Ok(unsafe { core::slice::from_raw_parts_mut(addr as *mut u8, length) })
}

#[repr(C)]
struct Header {
    ident: [u8; 16],
    kind: u16,
    machine: u16,
    version: u32,
    entry: u64,
    program_headers: u64,
    section_headers: u64,
    flags: u32,
    header_size: u16,
    program_header_size: u16,
    program_header_count: u16,
    section_header_size: u16,
    section_header_count: u16,
    section_names: u16,
}

#[repr(C)]
struct ProgramHeader {
    kind: u32,
    flags: u32,
    offset: u64,
    vaddr: u64,
    paddr: u64,
    file_size: u64,
    memory_size: u64,
    align: u64,
}

/// Copies the loadable segments of a 64 bit x86_64 ELF executable into the user region. Returns the entry address.
pub fn load(image: &[u8]) -> Result<u64, &'static str> {
    if image.len() < core::mem::size_of::<Header>() {
        return Err("the program is too small to be an ELF file");
    }
    let header = unsafe { read_unaligned(image.as_ptr() as *const Header) };
    if header.ident[..4] != [0x7F, b'E', b'L', b'F'] || header.ident[4] != 2 || header.ident[5] != 1 {
        return Err("the program is not a 64 bit little endian ELF file");
    }
    if header.kind != 2 || header.machine != 0x3E {
        return Err("the program is not an x86_64 executable");
    }
    unsafe { core::ptr::write_bytes(USER_BASE as *mut u8, 0, (IMAGE_END - USER_BASE) as usize) };
    for index in 0..header.program_header_count as u64 {
        let at = header.program_headers + index * header.program_header_size as u64;
        if at as usize + core::mem::size_of::<ProgramHeader>() > image.len() {
            return Err("the program header table is outside the file");
        }
        let segment = unsafe { read_unaligned(image.as_ptr().add(at as usize) as *const ProgramHeader) };
        if segment.kind != 1 {
            continue;
        }
        let end = segment.vaddr.checked_add(segment.memory_size).ok_or("a segment wraps around the address space")?;
        if segment.vaddr < USER_BASE || end > IMAGE_END {
            return Err("a segment is outside the program image area");
        }
        let file_end = segment.offset.checked_add(segment.file_size).ok_or("a segment wraps around the file")?;
        if segment.file_size > segment.memory_size || file_end as usize > image.len() {
            return Err("a segment is bigger than the file");
        }
        unsafe {
            core::ptr::copy_nonoverlapping(image.as_ptr().add(segment.offset as usize), segment.vaddr as *mut u8, segment.file_size as usize);
        }
    }
    if header.entry < USER_BASE || header.entry >= IMAGE_END {
        return Err("the entry point is outside the program image area");
    }
    Ok(header.entry)
}

/// The names of the programs embedded in the kernel.
pub fn programs() -> impl Iterator<Item = &'static str> {
    PROGRAMS.iter().map(|p| p.name)
}

/// Loads a program, runs it in ring 3 and returns its exit code. Only one program runs at a time.
pub fn run(name: &str) -> Result<i64, &'static str> {
    let program = PROGRAMS.iter().find(|p| p.name == name).ok_or("no program with that name")?;
    unsafe {
        if core::ptr::read(addr_of!(BUSY)) {
            return Err("a user program is already running");
        }
        let entry = load(program.image)?;
@@RESET_FDS@@
        core::ptr::write_bytes(IMAGE_END as *mut u8, 0, (USER_END - IMAGE_END) as usize);
        core::ptr::write(addr_of_mut!(BUSY), true);
        let code = enter_user(entry, STACK_TOP, addr_of_mut!(CONTEXT), crate::gdt::rsp0_ptr());
        core::ptr::write(addr_of_mut!(BUSY), false);
        Ok(code)
    }
}

/// Ends the running program: run returns code. Call it from the exit syscall's handler.
pub fn finish(code: i64) -> ! {
    unsafe { leave_user(addr_of!(CONTEXT), code) }
}

/// A user program caused a CPU exception: stop it and make run return a negative code.
pub fn fault(frame: &crate::idt::ExceptionFrame) -> ! {
    kprintln!("user program faulted: vector {} error {:#x} at {:#x}", frame.vector, frame.error_code, frame.rip);
    finish(-1000 - frame.vector as i64)
}
`

export function userlandRs(u, { fdApi = false } = {}) {
  const progs = u.programs.map(p => `    Program { name: ${JSON.stringify(p.name)}, image: include_bytes!("../userland/${p.name}.elf") },\n`).join('')
  return fill(USERLAND_RS, { RESET_FDS: fdApi ? '        crate::fs::reset_fds();\n' : '', USER_BASE: `0x${USER_BASE.toString(16).toUpperCase()}`, COUNT: u.programs.length, PROGRAMS: progs })
}

// ---------- user side: one Cargo crate per program ----------
export const USER_LD = base => `/* Linker script for a user program (generated). The kernel loads the segments at ${'0x' + base.toString(16)}. */
ENTRY(_start)

SECTIONS
{
    . = ${'0x' + base.toString(16)} + SIZEOF_HEADERS;

    .text : ALIGN(16) { *(.text._start) *(.text .text.*) }
    .rodata : ALIGN(16) { *(.rodata .rodata.*) }
    .data : ALIGN(16) { *(.data .data.*) }
    .bss : ALIGN(16) { *(.bss .bss.*) *(COMMON) }

    /DISCARD/ : { *(.eh_frame) *(.eh_frame_hdr) *(.comment) *(.note*) }
}
`

export const USER_BUILD_RS = String.raw`// Passes the linker script to the linker and rebuilds when it changes.
fn main() {
    let dir = std::env::var("CARGO_MANIFEST_DIR").unwrap();
    println!("cargo:rustc-link-arg=-T{dir}/linker.ld");
    println!("cargo:rustc-link-arg=-zmax-page-size=0x1000");
    println!("cargo:rustc-link-arg=-znoseparate-code");
    println!("cargo:rerun-if-changed=linker.ld");
    println!("cargo:rerun-if-changed=build.rs");
}
`

export function userSysRs(u) {
  const wrappers = u.syscalls.map(s => {
    const params = s.args.map(a => `${a.name}: ${rustType(a.type, 'user')}`).join(', ')
    const ret = s.returns === 'void' ? '' : ` -> ${rustType(s.returns, 'user')}`
    const regs = ['rdi', 'rsi', 'rdx', 'r10', 'r8', 'r9']
    const inputs = s.args.map((a, i) => `        in("${regs[i]}") ${a.type === 'bool' ? `${a.name} as u64` : a.type === 'ptr' ? `${a.name} as u64` : INT_TYPES.includes(a.type) ? `${a.name} as u64` : a.name},\n`).join('')
    const never = s.returns === 'never'
    const body = never
      ? `    unsafe {\n        core::arch::asm!(\n            "syscall",\n            in("rax") ${s.number}u64,\n${inputs}            options(noreturn, nostack),\n        )\n    }\n`
      : `    let result: i64;\n    unsafe {\n        core::arch::asm!(\n            "syscall",\n            inlateout("rax") ${s.number}i64 => result,\n${inputs}            lateout("rcx") _,\n            lateout("r11") _,\n            options(nostack),\n        );\n    }\n    ${s.returns === 'void' ? 'let _ = result;' : s.returns === 'bool' ? 'result != 0' : `result as ${rustType(s.returns, 'user')}`}\n`
    return `/// System call ${s.number}: ${s.name}.\npub fn ${s.name}(${params})${ret} {\n${body}}\n`
  }).join('\n')
  const errs = u.errnos.map(e => `    pub const ${e}: i64 = -${ERRNO[e]};\n`).join('')
  return `//! System calls (generated from os:syscall). Each function makes the syscall instruction with the number in rax
//! and the arguments in rdi rsi rdx r10 r8 r9.

#![allow(dead_code, unused_variables)]

pub mod errno {
${errs}}

${wrappers}`
}

export const USER_RT_RS = (exitNumber, entry, userPanic) => `//! Start code (generated): _start calls ${entry}() and passes its result to the exit syscall.

#![allow(dead_code)]

core::arch::global_asm!(r#"
.section .text._start, "ax"
.global _start
_start:
    xor ebp, ebp
    call ${entry}
    mov rdi, rax
    mov eax, ${exitNumber}
    syscall
    ud2
"#);
${userPanic ? '' : `
#[panic_handler]
fn panic(_info: &core::panic::PanicInfo) -> ! {
    crate::sys::exit(-1)
}
`}`

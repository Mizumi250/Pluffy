// User mode for the bare-metal targets (aarch64 and riscv64): os:syscall and os:userland.
//
// The design follows x86_64 (userland.js): programs are separate crates, built first and embedded in the kernel as
// ELF files; userland::run("name") loads one into a 4 MiB user region, runs it in user mode and returns its exit
// code. What differs is the CPU side. aarch64 runs the program at EL0 and takes its svc instruction as a lower EL
// synchronous exception; riscv64 runs it in U-mode and takes its ecall as a trap whose scause is 8. Both need the
// page tables (bare-paging.js): the 2 MiB pages of the user region get the user permission, every other page stays
// kernel only, so a user program that touches kernel memory faults instead of reading it.
import { fill } from './templates.js'
import { planUserland, USER_LD, rustType, INT_TYPES, ERRNO } from './userland.js'

export const BARE_USER = {
  aarch64: {
    base: 0x4400_0000, ramBase: 0x4000_0000, machine: 0xB7, name: 'aarch64',
    abi: 'number in x8, arguments in x0 to x5, result in x0 (the svc instruction, as on Linux)',
    userRegs: ['x0', 'x1', 'x2', 'x3', 'x4', 'x5'],
    exceptions: 'the exception class of the ESR (a data abort from EL0 is 0x24, so -1036; an instruction abort 0x20, so -1032; an undefined instruction 0, so -1000)',
  },
  riscv64: {
    base: 0x8400_0000, ramBase: 0x8000_0000, machine: 0xF3, name: 'riscv64',
    abi: 'number in a7, arguments in a0 to a5, result in a0 (the ecall instruction, as on Linux)',
    userRegs: ['a0', 'a1', 'a2', 'a3', 'a4', 'a5'],
    exceptions: 'scause (a load page fault is 13, so -1013; a store page fault 15, so -1015; an instruction page fault 12, so -1012; an illegal instruction 2, so -1002)',
  },
}

export const USER_MIN_RAM_MIB = 72

/// Plans the userland of a bare kernel. Returns { enabled, programs, syscalls, ... } like planUserland, with errors added.
export function planBareUserland(os, arch, { paging }) {
  const u = planUserland(os, { interruptsEnabled: true })
  if (os.userland.length && !paging) u.errors.push('os:userland needs page tables: declare paging (or guard_pages: true) in os:memory. The user region is made reachable from user mode in the page tables, and every other page stays kernel only.')
  return u
}

// ---------- aarch64 ----------
const AARCH64_USERLAND_RS = String.raw`//! EL0 userland (generated from os:userland): an ELF loader, the syscall entry and the switch to user mode.
//!
//! Programs are embedded in the kernel. userland::run("name") loads one into the user region, runs it at EL0 and
//! returns its exit code. The program ends by calling the exit syscall, whose handler calls finish(code). A program
//! that faults (a bad address, an undefined instruction) is stopped and run returns a negative code:
//! -1000 minus the exception class of the ESR (a data abort from EL0 is 0x24, so -1036).
//!
//! The ABI is the Linux one: the syscall number in x8, the arguments in x0 to x5, the result in x0 (the svc
//! instruction). Every other register keeps its value. A syscall runs with interrupts masked.

#![allow(dead_code)]

use core::arch::{asm, global_asm};
use core::ptr::{addr_of, addr_of_mut, read_unaligned};

/// Where the program image goes (identity mapped, 2 MiB), and the stack after it. The region is 64 MiB above the
/// start of RAM, so the machine needs at least 72 MiB.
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
    fn enter_user(entry: u64, user_sp: u64, context: *mut usize) -> i64;
    fn leave_user(context: *const usize, code: i64) -> !;
    fn syscall_dispatch(frame: *const [u64; 7]) -> i64;
}

global_asm!(r#"
.text
// enter_user(entry x0, user_sp x1, context x2) -> exit code in x0
.balign 4
.global enter_user
enter_user:
    sub     sp, sp, #112
    stp     x19, x20, [sp, #0]
    stp     x21, x22, [sp, #16]
    stp     x23, x24, [sp, #32]
    stp     x25, x26, [sp, #48]
    stp     x27, x28, [sp, #64]
    stp     x29, x30, [sp, #80]
    mrs     x3, daif
    str     x3, [sp, #96]
    mov     x3, sp
    str     x3, [x2]
    msr     sp_el0, x1
    msr     elr_el1, x0
    msr     spsr_el1, xzr
    mov     x0, xzr
    mov     x1, xzr
    mov     x2, xzr
    mov     x3, xzr
    mov     x4, xzr
    mov     x5, xzr
    mov     x6, xzr
    mov     x7, xzr
    mov     x8, xzr
    mov     x9, xzr
    mov     x10, xzr
    mov     x11, xzr
    mov     x12, xzr
    mov     x13, xzr
    mov     x14, xzr
    mov     x15, xzr
    mov     x16, xzr
    mov     x17, xzr
    mov     x18, xzr
    mov     x19, xzr
    mov     x20, xzr
    mov     x21, xzr
    mov     x22, xzr
    mov     x23, xzr
    mov     x24, xzr
    mov     x25, xzr
    mov     x26, xzr
    mov     x27, xzr
    mov     x28, xzr
    mov     x29, xzr
    mov     x30, xzr
    eret

// leave_user(context x0, code x1): back to the caller of enter_user with the exit code
.balign 4
.global leave_user
leave_user:
    ldr     x2, [x0]
    mov     sp, x2
    ldr     x3, [sp, #96]
    msr     daif, x3
    mov     x0, x1
    ldp     x19, x20, [sp, #0]
    ldp     x21, x22, [sp, #16]
    ldp     x23, x24, [sp, #32]
    ldp     x25, x26, [sp, #48]
    ldp     x27, x28, [sp, #64]
    ldp     x29, x30, [sp, #80]
    add     sp, sp, #112
    ret

// A synchronous exception from EL0 (the vector table branches here): svc, or a fault of the program.
.balign 4
.global sync_lower_entry
sync_lower_entry:
    sub     sp, sp, #272
    stp     x0, x1, [sp, #0]
    stp     x2, x3, [sp, #16]
    stp     x4, x5, [sp, #32]
    stp     x6, x7, [sp, #48]
    stp     x8, x9, [sp, #64]
    stp     x10, x11, [sp, #80]
    stp     x12, x13, [sp, #96]
    stp     x14, x15, [sp, #112]
    stp     x16, x17, [sp, #128]
    stp     x18, x19, [sp, #144]
    stp     x20, x21, [sp, #160]
    stp     x22, x23, [sp, #176]
    stp     x24, x25, [sp, #192]
    stp     x26, x27, [sp, #208]
    stp     x28, x29, [sp, #224]
    str     x30, [sp, #240]
    mrs     x0, sp_el0
    mrs     x1, elr_el1
    mrs     x2, spsr_el1
    str     x0, [sp, #248]
    str     x1, [sp, #256]
    str     x2, [sp, #264]
    mrs     x0, esr_el1
    mov     x1, sp
    bl      user_exception
    ldr     x0, [sp, #248]
    ldr     x1, [sp, #256]
    ldr     x2, [sp, #264]
    msr     sp_el0, x0
    msr     elr_el1, x1
    msr     spsr_el1, x2
    ldp     x0, x1, [sp, #0]
    ldp     x2, x3, [sp, #16]
    ldp     x4, x5, [sp, #32]
    ldp     x6, x7, [sp, #48]
    ldp     x8, x9, [sp, #64]
    ldp     x10, x11, [sp, #80]
    ldp     x12, x13, [sp, #96]
    ldp     x14, x15, [sp, #112]
    ldp     x16, x17, [sp, #128]
    ldp     x18, x19, [sp, #144]
    ldp     x20, x21, [sp, #160]
    ldp     x22, x23, [sp, #176]
    ldp     x24, x25, [sp, #192]
    ldp     x26, x27, [sp, #208]
    ldp     x28, x29, [sp, #224]
    ldr     x30, [sp, #240]
    add     sp, sp, #272
    eret
"#);

/// The registers a synchronous exception from EL0 saved, in the order sync_lower_entry stores them.
#[repr(C)]
struct Frame {
    x: [u64; 31],
    sp: u64,
    elr: u64,
    spsr: u64,
}

#[no_mangle]
extern "C" fn user_exception(esr: u64, frame: *mut Frame) {
    let frame = unsafe { &mut *frame };
    let class = esr >> 26;
    if class == 0x15 {
        // svc from AArch64: the return address already points after the instruction.
        let args = [frame.x[8], frame.x[0], frame.x[1], frame.x[2], frame.x[3], frame.x[4], frame.x[5]];
        frame.x[0] = unsafe { syscall_dispatch(&args) } as u64;
        return;
    }
    // FAR_EL1 only holds the faulting address for instruction and data aborts.
    let far: u64;
    unsafe { asm!("mrs {}, far_el1", out(reg) far, options(nomem, nostack)) };
    let aborted = matches!(class, 0x20 | 0x21 | 0x24 | 0x25);
    fault(class, esr, frame.elr, if aborted { Some(far) } else { None })
}

static mut CONTEXT: usize = 0;
static mut BUSY: bool = false;

/// Makes the user region reachable from EL0 (every other page stays kernel only).
pub fn init() -> Result<(), &'static str> {
    let ram = crate::memory::regions().iter().any(|r| r.kind == crate::memory::Kind::Usable && USER_BASE >= r.base && USER_END <= r.base + r.length);
    if !ram {
        return Err("the user region (64 MiB to 68 MiB above the start of RAM) is not inside usable RAM: give the emulator at least 72 MiB");
    }
    crate::paging::allow_user(USER_BASE, USER_END)
}

/// Makes the instructions just written to memory visible to instruction fetch.
fn sync_code(start: u64, end: u64) {
    unsafe {
        let ctr: u64;
        asm!("mrs {}, ctr_el0", out(reg) ctr, options(nomem, nostack));
        let line = 4u64 << ((ctr >> 16) & 0xF);
        let mut at = start & !(line - 1);
        while at < end {
            asm!("dc cvau, {}", in(reg) at, options(nostack));
            at += line;
        }
        asm!("dsb ish", "ic ialluis", "dsb ish", "isb", options(nostack));
    }
}

@@USER_SLICES@@
@@ELF@@
/// The names of the programs embedded in the kernel.
pub fn programs() -> impl Iterator<Item = &'static str> {
    PROGRAMS.iter().map(|p| p.name)
}

/// Loads a program, runs it at EL0 and returns its exit code. Only one program runs at a time.
pub fn run(name: &str) -> Result<i64, &'static str> {
    let program = PROGRAMS.iter().find(|p| p.name == name).ok_or("no program with that name")?;
    unsafe {
        if core::ptr::read(addr_of!(BUSY)) {
            return Err("a user program is already running");
        }
        let entry = load(program.image)?;
@@RESET_FDS@@
        core::ptr::write_bytes(IMAGE_END as *mut u8, 0, (USER_END - IMAGE_END) as usize);
        sync_code(USER_BASE, IMAGE_END);
        core::ptr::write(addr_of_mut!(BUSY), true);
        let code = enter_user(entry, STACK_TOP, addr_of_mut!(CONTEXT));
        core::ptr::write(addr_of_mut!(BUSY), false);
        Ok(code)
    }
}

/// Ends the running program: run returns code. Call it from the exit syscall's handler.
pub fn finish(code: i64) -> ! {
    unsafe { leave_user(addr_of!(CONTEXT), code) }
}

/// A user program caused an exception: stop it and make run return a negative code.
fn fault(class: u64, esr: u64, elr: u64, far: Option<u64>) -> ! {
    match far {
        Some(far) => kprintln!("user program faulted: exception class {:#x} (esr {:#x}) at {:#x}, address {:#x}", class, esr, elr, far),
        None => kprintln!("user program faulted: exception class {:#x} (esr {:#x}) at {:#x}", class, esr, elr),
    }
    finish(-1000 - class as i64)
}
`

// ---------- riscv64 ----------
const RISCV64_USERLAND_RS = String.raw`//! U-mode userland (generated from os:userland): an ELF loader, the syscall entry and the switch to user mode.
//!
//! Programs are embedded in the kernel. userland::run("name") loads one into the user region, runs it in U-mode and
//! returns its exit code. The program ends by calling the exit syscall, whose handler calls finish(code). A program
//! that faults (a bad address, an illegal instruction) is stopped and run returns a negative code:
//! -1000 minus the scause (a load page fault is 13, so -1013).
//!
//! The ABI is the Linux one: the syscall number in a7, the arguments in a0 to a5, the result in a0 (the ecall
//! instruction). Every other register keeps its value. A syscall runs with interrupts disabled.

#![allow(dead_code)]

use core::arch::{asm, global_asm};
use core::ptr::{addr_of, addr_of_mut, read_unaligned};

/// Where the program image goes (identity mapped, 2 MiB), and the stack after it. The region is 64 MiB above the
/// start of RAM, so the machine needs at least 72 MiB.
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
    fn enter_user(entry: u64, user_sp: u64, context: *mut usize) -> i64;
    fn leave_user(context: *const usize, code: i64) -> !;
    fn syscall_dispatch(frame: *const [u64; 7]) -> i64;
}

global_asm!(r#"
.text
// enter_user(entry a0, user_sp a1, context a2) -> exit code in a0
.balign 4
.global enter_user
enter_user:
    addi    sp, sp, -128
    sd      ra, 0(sp)
    sd      s0, 8(sp)
    sd      s1, 16(sp)
    sd      s2, 24(sp)
    sd      s3, 32(sp)
    sd      s4, 40(sp)
    sd      s5, 48(sp)
    sd      s6, 56(sp)
    sd      s7, 64(sp)
    sd      s8, 72(sp)
    sd      s9, 80(sp)
    sd      s10, 88(sp)
    sd      s11, 96(sp)
    csrr    t0, sstatus
    sd      t0, 104(sp)
    sd      sp, 0(a2)
    // A trap taken in user mode starts on this stack, below the registers saved above.
    csrw    sscratch, sp
    csrw    sepc, a0
    li      t0, (1 << 8)
    csrc    sstatus, t0
    li      t0, (1 << 5)
    csrs    sstatus, t0
    mv      sp, a1
    li      ra, 0
    li      gp, 0
    li      tp, 0
    li      t0, 0
    li      t1, 0
    li      t2, 0
    li      s0, 0
    li      s1, 0
    li      a0, 0
    li      a1, 0
    li      a2, 0
    li      a3, 0
    li      a4, 0
    li      a5, 0
    li      a6, 0
    li      a7, 0
    li      s2, 0
    li      s3, 0
    li      s4, 0
    li      s5, 0
    li      s6, 0
    li      s7, 0
    li      s8, 0
    li      s9, 0
    li      s10, 0
    li      s11, 0
    li      t3, 0
    li      t4, 0
    li      t5, 0
    li      t6, 0
    sret

// leave_user(context a0, code a1): back to the caller of enter_user with the exit code
.balign 4
.global leave_user
leave_user:
    ld      sp, 0(a0)
    ld      t0, 104(sp)
    csrw    sstatus, t0
    csrw    sscratch, zero
    mv      a0, a1
    ld      ra, 0(sp)
    ld      s0, 8(sp)
    ld      s1, 16(sp)
    ld      s2, 24(sp)
    ld      s3, 32(sp)
    ld      s4, 40(sp)
    ld      s5, 48(sp)
    ld      s6, 56(sp)
    ld      s7, 64(sp)
    ld      s8, 72(sp)
    ld      s9, 80(sp)
    ld      s10, 88(sp)
    ld      s11, 96(sp)
    addi    sp, sp, 128
    ret
"#);

static mut CONTEXT: usize = 0;
static mut BUSY: bool = false;

/// Makes the user region reachable from U-mode (every other page stays kernel only).
pub fn init() -> Result<(), &'static str> {
    let ram = crate::memory::regions().iter().any(|r| r.kind == crate::memory::Kind::Usable && USER_BASE >= r.base && USER_END <= r.base + r.length);
    if !ram {
        return Err("the user region (64 MiB to 68 MiB above the start of RAM) is not inside usable RAM: give the emulator at least 72 MiB");
    }
    crate::paging::allow_user(USER_BASE, USER_END)
}

/// Called by the trap handler for an exception taken in user mode: a syscall returns, a fault ends the program.
/// frame is the register frame trap_entry saved (ra at slot 0, a0 at slot 8, a7 at slot 15, sepc at slot 30).
pub fn user_trap(frame: *mut usize, cause: usize, epc: usize, tval: usize) {
    let f = unsafe { core::slice::from_raw_parts_mut(frame, 34) };
    if cause == 8 {
        let args = [f[15] as u64, f[8] as u64, f[9] as u64, f[10] as u64, f[11] as u64, f[12] as u64, f[13] as u64];
        f[8] = unsafe { syscall_dispatch(&args) } as usize;
        // ecall leaves sepc on the instruction itself.
        f[30] += 4;
        return;
    }
    fault(cause, epc, tval)
}

/// Makes the instructions just written to memory visible to instruction fetch.
fn sync_code() {
    unsafe { asm!("fence rw, rw", "fence.i", options(nostack)) }
}

@@USER_SLICES@@
@@ELF@@
/// The names of the programs embedded in the kernel.
pub fn programs() -> impl Iterator<Item = &'static str> {
    PROGRAMS.iter().map(|p| p.name)
}

/// Loads a program, runs it in U-mode and returns its exit code. Only one program runs at a time.
pub fn run(name: &str) -> Result<i64, &'static str> {
    let program = PROGRAMS.iter().find(|p| p.name == name).ok_or("no program with that name")?;
    unsafe {
        if core::ptr::read(addr_of!(BUSY)) {
            return Err("a user program is already running");
        }
        let entry = load(program.image)?;
@@RESET_FDS@@
        core::ptr::write_bytes(IMAGE_END as *mut u8, 0, (USER_END - IMAGE_END) as usize);
        sync_code();
        core::ptr::write(addr_of_mut!(BUSY), true);
        let code = enter_user(entry, STACK_TOP, addr_of_mut!(CONTEXT));
        core::ptr::write(addr_of_mut!(BUSY), false);
        Ok(code)
    }
}

/// Ends the running program: run returns code. Call it from the exit syscall's handler.
pub fn finish(code: i64) -> ! {
    unsafe { leave_user(addr_of!(CONTEXT), code) }
}

/// A user program caused an exception: stop it and make run return a negative code.
fn fault(cause: usize, epc: usize, tval: usize) -> ! {
    kprintln!("user program faulted: scause {:#x} at {:#x}, address {:#x}", cause, epc, tval);
    finish(-1000 - cause as i64)
}
`

// The parts both architectures share (user_slice, the ELF loader).
const USER_SLICES = String.raw`/// The bytes at addr..addr+length if they lie inside the user region, so a syscall cannot be made to read kernel memory.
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
`

const ELF = String.raw`#[repr(C)]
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

/// Copies the loadable segments of a 64 bit @@ARCH@@ ELF executable into the user region. Returns the entry address.
pub fn load(image: &[u8]) -> Result<u64, &'static str> {
    if image.len() < core::mem::size_of::<Header>() {
        return Err("the program is too small to be an ELF file");
    }
    let header = unsafe { read_unaligned(image.as_ptr() as *const Header) };
    if header.ident[..4] != [0x7F, b'E', b'L', b'F'] || header.ident[4] != 2 || header.ident[5] != 1 {
        return Err("the program is not a 64 bit little endian ELF file");
    }
    if header.kind != 2 || header.machine != @@MACHINE@@ {
        return Err("the program is not an @@ARCH@@ executable");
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
`

/// src/userland.rs
export function bareUserlandRs(arch, u, { fdApi = false } = {}) {
  const spec = BARE_USER[arch]
  const progs = u.programs.map(p => `    Program { name: ${JSON.stringify(p.name)}, image: include_bytes!("../userland/${p.name}.elf") },\n`).join('')
  const elf = fill(ELF, { ARCH: spec.name, MACHINE: `0x${spec.machine.toString(16).toUpperCase()}` })
  return fill(arch === 'aarch64' ? AARCH64_USERLAND_RS : RISCV64_USERLAND_RS, {
    USER_BASE: `0x${spec.base.toString(16).toUpperCase().replace(/(?<=.)(?=(.{4})+$)/g, '_')}`,
    COUNT: u.programs.length, PROGRAMS: progs,
    RESET_FDS: fdApi ? '        crate::fs::reset_fds();\n' : '',
    USER_SLICES, ELF: elf,
  })
}

/// The pieces of the generated boot.rs that route user mode traps (the rest of the file is the plain bare kernel).
export function bareBootParts(arch, enabled) {
  if (arch === 'aarch64') {
    return enabled
      ? { VECTOR_SYNC_LOWER: '    .balign 128\n    b       sync_lower_entry\n', VECTOR_IRQ_LOWER: '    .balign 128\n    b       irq_entry\n' }
      : { VECTOR_SYNC_LOWER: '    vector 8\n', VECTOR_IRQ_LOWER: '    vector 9\n' }
  }
  if (!enabled) return { SSCRATCH: '', TRAP_ENTER: '', TRAP_SAVED: '', TRAP_RESTORE: '', TRAP_TAIL: '    ld      t6, 232(sp)\n    addi    sp, sp, 272\n    sret\n', TRAP_PARAM: '', TRAP_USER: '' }
  return {
    SSCRATCH: '    csrw    sscratch, zero\n',
    // sscratch is zero while the kernel runs and holds the kernel stack while a user program runs. A trap swaps it
    // with sp: a zero sp means the trap came from the kernel, so the kernel sp is taken back from sscratch.
    TRAP_ENTER: '    csrrw   sp, sscratch, sp\n    bnez    sp, .Ltrap_have_stack\n    csrr    sp, sscratch\n    csrw    sscratch, zero\n.Ltrap_have_stack:\n',
    TRAP_SAVED: '    csrr    t0, sscratch\n    sd      t0, 256(sp)\n    csrw    sscratch, zero\n    .option push\n    .option norelax\n    la      gp, __global_pointer$\n    .option pop\n    mv      a0, sp\n',
    TRAP_RESTORE: '    andi    t0, t0, 256\n    bnez    t0, .Ltrap_to_kernel\n    addi    t0, sp, 272\n    csrw    sscratch, t0\n.Ltrap_to_kernel:\n',
    TRAP_TAIL: '    ld      t6, 248(sp)\n    andi    t6, t6, 256\n    bnez    t6, .Ltrap_ret_kernel\n    ld      t6, 232(sp)\n    ld      sp, 256(sp)\n    sret\n.Ltrap_ret_kernel:\n    ld      t6, 232(sp)\n    addi    sp, sp, 272\n    sret\n',
    TRAP_PARAM: 'frame: *mut usize',
    TRAP_USER: '    // sstatus bit 8 (SPP) is clear when the trap came from user mode; the frame holds the saved sstatus at slot 31.\n    if cause >> 63 == 0 && unsafe { frame.add(31).read() } & (1 << 8) == 0 {\n        crate::userland::user_trap(frame, cause, epc, tval);\n        return;\n    }\n',
  }
}

// ---------- the user side ----------

/// userland/<name>/src/sys.rs: one function per os:syscall.
export function bareUserSysRs(arch, u) {
  const spec = BARE_USER[arch]
  const numberReg = arch === 'aarch64' ? 'x8' : 'a7'
  const instruction = arch === 'aarch64' ? 'svc #0' : 'ecall'
  const wrappers = u.syscalls.map(s => {
    const params = s.args.map(a => `${a.name}: ${rustType(a.type, 'user')}`).join(', ')
    const ret = s.returns === 'void' ? '' : ` -> ${rustType(s.returns, 'user')}`
    const cast = a => (a.type === 'bool' || a.type === 'ptr' || INT_TYPES.includes(a.type) ? `${a.name} as u64` : a.name)
    const never = s.returns === 'never'
    let body
    if (never) {
      const inputs = s.args.map((a, i) => `            in("${spec.userRegs[i]}") ${cast(a)},\n`).join('')
      body = `    unsafe {\n        core::arch::asm!(\n            "${instruction}",\n            in("${numberReg}") ${s.number}u64,\n${inputs}            options(noreturn, nostack),\n        )\n    }\n`
    } else {
      const first = s.args.length ? `            inlateout("${spec.userRegs[0]}") ${cast(s.args[0])} => result,\n` : `            lateout("${spec.userRegs[0]}") result,\n`
      const rest = s.args.slice(1).map((a, i) => `            in("${spec.userRegs[i + 1]}") ${cast(a)},\n`).join('')
      const conv = s.returns === 'void' ? 'let _ = result;' : s.returns === 'bool' ? 'result != 0' : `result as ${rustType(s.returns, 'user')}`
      body = `    let result: u64;\n    unsafe {\n        core::arch::asm!(\n            "${instruction}",\n            in("${numberReg}") ${s.number}u64,\n${first}${rest}            options(nostack),\n        );\n    }\n    ${conv}\n`
    }
    return `/// System call ${s.number}: ${s.name}.\npub fn ${s.name}(${params})${ret} {\n${body}}\n`
  }).join('\n')
  const errs = u.errnos.map(e => `    pub const ${e}: i64 = -${ERRNO[e]};\n`).join('')
  return `//! System calls (generated from os:syscall). Each function makes the ${instruction.split(' ')[0]} instruction: ${spec.abi}.

#![allow(dead_code, unused_variables)]

pub mod errno {
${errs}}

${wrappers}`
}

/// userland/<name>/src/rt.rs: _start calls the entry and passes its result to the exit syscall.
export function bareUserRtRs(arch, exitNumber, entry, userPanic) {
  const code = arch === 'aarch64'
    ? `_start:\n    mov x29, xzr\n    bl ${entry}\n    mov x8, ${exitNumber}\n    svc #0\n    brk #0`
    : `_start:\n    call ${entry}\n    li a7, ${exitNumber}\n    ecall\n    unimp`
  return `//! Start code (generated): _start calls ${entry}() and passes its result to the exit syscall.

#![allow(dead_code)]

core::arch::global_asm!(r#"
.section .text._start, "ax"
.global _start
${code}
"#);
${userPanic ? '' : `
#[panic_handler]
fn panic(_info: &core::panic::PanicInfo) -> ! {
    crate::sys::exit(-1)
}
`}`
}

export const bareUserLd = arch => USER_LD(BARE_USER[arch].base)

export const bareUserBuildRs = arch => String.raw`// Passes the linker script to the linker and rebuilds when it changes.
fn main() {
    let dir = std::env::var("CARGO_MANIFEST_DIR").unwrap();
    println!("cargo:rustc-link-arg=-T{dir}/linker.ld");
    println!("cargo:rustc-link-arg=-zmax-page-size=0x1000");
    println!("cargo:rustc-link-arg=-znoseparate-code");
${arch === 'riscv64' ? '    println!("cargo:rustc-link-arg=--no-relax");\n' : ''}    println!("cargo:rerun-if-changed=linker.ld");
    println!("cargo:rerun-if-changed=build.rs");
}
`

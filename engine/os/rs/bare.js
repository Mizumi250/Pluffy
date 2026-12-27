// Rust kernel generator for the architectures other than x86_64 (aarch64 and riscv64). One table describes each
// architecture (target triple, QEMU machine, load address, boot code, UART, power off), and the same planner
// and project writer serve all of them. It builds the smallest real kernel: boot code, a polling UART,
// the default panic handler, your kernel_main, and images that boot in QEMU.
//
// Declared but not generated yet for these architectures (each is refused with a clear message, never
// silently ignored): memory management (heap, paging, guard pages), interrupts, the scheduler, syscalls,
// userland, the filesystem, the shell, and drivers other than the serial port.
import fs from 'node:fs'
import path from 'node:path'
import { osNumber, hex, KIB, MIB } from '../common/units.js'
import { qemuArgs, commandLine } from '../common/qemu.js'
import { licenseText } from '../common/license.js'
import { uefiKernelStubFiles, uefiStubBuildLines } from './uefi-kernel.js'
import { uefiRunScript } from './uefi.js'
import { PANIC_RS, BUILD_RS, fill } from './templates.js'
import { KINDS, isAppKind, APP_ENTRY_WRAPPER, injectCrateRoot, tomlString, cargoToml, toolchainToml, configRs } from './shared.js'
import { planBareMemory, planBareInterrupts, systemFiles } from './bare-system.js'
import { PAGING } from './bare-paging.js'
import { planScheduler, schedulerFile } from './scheduler.js'
import { planFilesystem, fsRs } from './fs.js'
import { planShell, shellRs } from './shell.js'
import { planBareUserland, bareUserlandRs, bareBootParts, bareUserSysRs, bareUserRtRs, bareUserLd, bareUserBuildRs, BARE_USER, USER_MIN_RAM_MIB } from './bare-userland.js'
import { syscallRs } from './userland.js'
import { HIGHER_OFFSET, earlyBootParts } from './bare-higher.js'

const RESERVED_CRATES = ['test', 'core', 'std', 'alloc', 'proc_macro', 'self', 'super', 'crate']
const GENERATED_MODULES = ['boot', 'serial', 'platform', 'panic_handler', 'config']
const KERNEL_PARTS = ['kernel', 'lib', 'driver', 'boot']

// ---- aarch64 (QEMU virt) ----
const AARCH64_BOOT = String.raw`//! Boot code (generated from os:boot and os:target) for aarch64 on the QEMU virt machine.
//!
//! QEMU starts the kernel on core 0 in EL1 (or in EL2 when the machine has virtualization=on, in which case
//! the code below drops to EL1), with x0 holding the address of the device tree. Other cores are parked.
//! The code sets the stack, turns on floating point, installs the exception vectors, clears .bss and calls
//! boot_main. An exception prints what it was and stops. (With virtualization=on the machine reaches PSCI
//! through smc instead of hvc, which platform.rs takes from the exception level the kernel was entered in.)

use core::arch::{asm, global_asm};

global_asm!(r#"
    .section .text.boot, "ax"
    .global _start
_start:
    mov     x19, x0
    mrs     x20, CurrentEL
    lsr     x20, x20, #2
    mrs     x1, mpidr_el1
    and     x1, x1, #0xff
    cbnz    x1, .Lpark0
    cmp     x20, #2
    b.ne    .Lel1
    // EL2: let EL1 be AArch64, use the counters, and continue there with interrupts masked
    mov     x1, #(1 << 31)
    msr     hcr_el2, x1
    mov     x1, #3
    msr     cnthctl_el2, x1
    msr     cntvoff_el2, xzr
    mov     x1, #0x3c5
    msr     spsr_el2, x1
    adr     x1, .Lel1
    msr     elr_el2, x1
    eret
.Lpark0:
    wfe
    b       .Lpark0
.Lel1:
@@EARLY@@    adrp    x1, __stack_top
    add     x1, x1, :lo12:__stack_top
    mov     sp, x1
    mrs     x1, cpacr_el1
    orr     x1, x1, #(3 << 20)
    msr     cpacr_el1, x1
    isb
    adrp    x1, vectors
    add     x1, x1, :lo12:vectors
    msr     vbar_el1, x1
    isb
    adrp    x1, __bss_start
    add     x1, x1, :lo12:__bss_start
    adrp    x2, __bss_end
    add     x2, x2, :lo12:__bss_end
.Lclear:
    cmp     x1, x2
    b.hs    .Ldone
    str     xzr, [x1], #8
    b       .Lclear
.Ldone:
    mov     x0, x19
    mov     x1, x20
    bl      boot_main
.Lpark:
    wfe
    b       .Lpark
@@EARLY_DATA@@
    .section .text.vectors, "ax"
    .balign 2048
    .global vectors
vectors:
    .macro  vector n
    .balign 128
    mov     x0, #\n
    b       exception_common
    .endm
    vector 0
    vector 1
    vector 2
    vector 3
    vector 4
    .balign 128
    b       irq_entry
    vector 6
    vector 7
@@VECTOR_SYNC_LOWER@@@@VECTOR_IRQ_LOWER@@    vector 10
    vector 11
    vector 12
    vector 13
    vector 14
    vector 15
    .balign 128
exception_common:
    bl      exception_entry
    b       exception_common

    // An interrupt taken while the kernel runs: keep every register, call irq_handler, return to the code
    // that was interrupted.
irq_entry:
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
    mrs     x0, elr_el1
    mrs     x1, spsr_el1
    stp     x0, x1, [sp, #248]
    bl      irq_handler
    ldp     x0, x1, [sp, #248]
    msr     elr_el1, x0
    msr     spsr_el1, x1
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

static mut DTB: usize = 0;
static mut ENTRY_EL: u8 = 1;

/// The value x0 held at entry. QEMU leaves it 0 for an ELF kernel (it only passes the device tree address to
/// a Linux style Image). The virt machine keeps its device tree at the start of RAM, 0x40000000.
pub fn dtb_addr() -> usize {
    unsafe { core::ptr::addr_of!(DTB).read() }
}

/// The exception level the kernel was entered in (2 when the machine has virtualization=on, else 1).
pub fn entry_el() -> u8 {
    unsafe { core::ptr::addr_of!(ENTRY_EL).read() }
}

/// The first and last address of the kernel image.
pub fn kernel_range() -> (usize, usize) {
    extern "C" {
        static __kernel_start: u8;
        static __kernel_end: u8;
    }
    // (physical addresses: a higher half kernel is linked at the physical address plus an offset)
    ((core::ptr::addr_of!(__kernel_start) as usize).wrapping_sub(@@KERNEL_OFFSET@@), (core::ptr::addr_of!(__kernel_end) as usize).wrapping_sub(@@KERNEL_OFFSET@@))
}

#[no_mangle]
extern "C" fn boot_main(dtb: usize, el: u64) -> ! {
    unsafe {
        core::ptr::addr_of_mut!(DTB).write(dtb);
        core::ptr::addr_of_mut!(ENTRY_EL).write(el as u8);
    }
    crate::serial::init();
@@BANNER@@@@INIT@@@@ENABLE@@    crate::kernel_main()
}

const KINDS: [&str; 16] = [
    "synchronous, current EL with SP0",
    "IRQ, current EL with SP0",
    "FIQ, current EL with SP0",
    "SError, current EL with SP0",
    "synchronous, current EL",
    "IRQ, current EL",
    "FIQ, current EL",
    "SError, current EL",
    "synchronous, lower EL (AArch64)",
    "IRQ, lower EL (AArch64)",
    "FIQ, lower EL (AArch64)",
    "SError, lower EL (AArch64)",
    "synchronous, lower EL (AArch32)",
    "IRQ, lower EL (AArch32)",
    "FIQ, lower EL (AArch32)",
    "SError, lower EL (AArch32)",
];

#[no_mangle]
extern "C" fn irq_handler() {
@@IRQ_BODY@@}

#[no_mangle]
extern "C" fn exception_entry(kind: u64) -> ! {
    let (esr, elr, far): (u64, u64, u64);
    unsafe {
        asm!("mrs {}, esr_el1", out(reg) esr, options(nomem, nostack));
        asm!("mrs {}, elr_el1", out(reg) elr, options(nomem, nostack));
        asm!("mrs {}, far_el1", out(reg) far, options(nomem, nostack));
    }
    kprintln!("exception: {} (esr {:#x}, elr {:#x}, far {:#x})", KINDS[(kind & 15) as usize], esr, elr, far);
    crate::platform::halt()
}
`

const AARCH64_PLATFORM = String.raw`//! Platform helpers for aarch64 (generated): halt, power off, exit_qemu and memory mapped register access.

#![allow(dead_code)]

use core::arch::asm;

pub enum QemuExit {
    Success,
    Failure,
}

/// Stops this core for good.
pub fn halt() -> ! {
    loop {
        unsafe { asm!("wfe", options(nomem, nostack)) }
    }
}

const PSCI_SYSTEM_OFF: u64 = 0x8400_0008;
const PSCI_SYSTEM_RESET: u64 = 0x8400_0009;

// QEMU's virt machine answers PSCI calls through hvc. When the machine has virtualization=on, the kernel
// itself runs where hvc would land (EL2 before it drops to EL1), and PSCI is reached through smc instead.
fn psci(function: u64) {
    unsafe {
        if crate::boot::entry_el() == 2 {
            asm!("smc #0", inout("x0") function => _, lateout("x1") _, lateout("x2") _, lateout("x3") _, options(nostack));
        } else {
            asm!("hvc #0", inout("x0") function => _, lateout("x1") _, lateout("x2") _, lateout("x3") _, options(nostack));
        }
    }
}

/// Powers the machine off. QEMU then exits with status 0.
pub fn poweroff() -> ! {
    psci(PSCI_SYSTEM_OFF);
    halt()
}

/// Resets the machine (QEMU exits instead when it runs with -no-reboot, as run.sh does).
pub fn reboot() -> ! {
    psci(PSCI_SYSTEM_RESET);
    halt()
}

/// Ends the QEMU run. Success powers the machine off (QEMU exits with status 0). There is no device on this
/// machine to report a failure, so Failure returns and the caller halts: a test sees it as a timeout.
pub fn exit_qemu(code: QemuExit) {
    if let QemuExit::Success = code {
        poweroff()
    }
}

/// The exception level the kernel runs in (1 after boot).
pub fn current_el() -> u8 {
    let el: u64;
    unsafe { asm!("mrs {}, CurrentEL", out(reg) el, options(nomem, nostack)) };
    ((el >> 2) & 3) as u8
}

pub unsafe fn read32(address: usize) -> u32 {
    core::ptr::read_volatile(address as *const u32)
}

pub unsafe fn write32(address: usize, value: u32) {
    core::ptr::write_volatile(address as *mut u32, value)
}

pub unsafe fn write8(address: usize, value: u8) {
    core::ptr::write_volatile(address as *mut u8, value)
}

/// True when IRQs are unmasked on this core.
pub fn interrupts_enabled() -> bool {
    let daif: u64;
    unsafe { asm!("mrs {}, daif", out(reg) daif, options(nomem, nostack)) };
    daif & (1 << 7) == 0
}

/// Unmasks IRQs.
pub fn enable_interrupts() {
    unsafe { asm!("msr daifclr, #2", options(nomem, nostack)) }
}

/// Masks IRQs.
pub fn disable_interrupts() {
    unsafe { asm!("msr daifset, #2", options(nomem, nostack)) }
}

/// Sleeps the core until an interrupt arrives.
pub fn wait_for_interrupt() {
    unsafe { asm!("wfi", options(nomem, nostack)) }
}

/// Runs f with IRQs masked, and unmasks them afterwards if they were unmasked before.
pub fn without_interrupts<T>(f: impl FnOnce() -> T) -> T {
    let was_enabled = interrupts_enabled();
    disable_interrupts();
    let result = f();
    if was_enabled {
        enable_interrupts();
    }
    result
}
`

const AARCH64_SERIAL = String.raw`//! Serial driver (generated from @@DRIVER@@): the PL011 UART of the QEMU virt machine at @@BASE@@, polled.
//! kprint! and kprintln! write here. try_read_byte() returns a received byte, if any.

#![allow(dead_code)]

use core::fmt;

const BASE: usize = @@BASE@@;
const DR: usize = 0x00;
const FR: usize = 0x18;
const LCRH: usize = 0x2C;
const CR: usize = 0x30;
const ICR: usize = 0x44;

const FR_RXFE: u32 = 1 << 4;
const FR_TXFF: u32 = 1 << 5;

pub fn init() {
    unsafe {
        crate::platform::write32(BASE + CR, 0);
        crate::platform::write32(BASE + ICR, 0x7FF);
        crate::platform::write32(BASE + LCRH, 0x70);   // 8 data bits, FIFOs on
        crate::platform::write32(BASE + CR, 0x301);    // UART, transmit and receive on
    }
}

pub fn write_byte(byte: u8) {
    unsafe {
        while crate::platform::read32(BASE + FR) & FR_TXFF != 0 {}
        crate::platform::write32(BASE + DR, byte as u32);
    }
}

/// The interrupt id of this UART on the QEMU virt machine (for os:interrupts irqs).
pub const IRQ: u32 = 33;

/// Makes the UART raise an interrupt when bytes arrive (at once for a few bytes, and after a short pause for
/// a single byte). Add IRQ to os:interrupts irqs to handle it, and read until try_read_byte gives None.
pub fn enable_rx_interrupt() {
    unsafe {
        crate::platform::write32(BASE + 0x34, 0);                  // receive FIFO level: 1/8
        crate::platform::write32(BASE + 0x38, (1 << 4) | (1 << 6)); // receive and receive timeout interrupts
    }
}

/// The next byte the UART has received, or None when nothing is waiting (polling, never blocks).
pub fn try_read_byte() -> Option<u8> {
    unsafe {
        if crate::platform::read32(BASE + FR) & FR_RXFE != 0 {
            None
        } else {
            Some(crate::platform::read32(BASE + DR) as u8)
        }
    }
}

pub fn write_str(text: &str) {
    for byte in text.bytes() {
        write_byte(byte);
    }
}

struct Writer;

impl fmt::Write for Writer {
    fn write_str(&mut self, text: &str) -> fmt::Result {
        write_str(text);
        Ok(())
    }
}

#[doc(hidden)]
pub fn _print(args: fmt::Arguments) {
    let _ = fmt::Write::write_fmt(&mut Writer, args);
}

#[macro_export]
macro_rules! kprint {
    ($($arg:tt)*) => { $crate::serial::_print(format_args!($($arg)*)) };
}

#[macro_export]
macro_rules! kprintln {
    () => { $crate::kprint!("\n") };
    ($($arg:tt)*) => { $crate::kprint!("{}\n", format_args!($($arg)*)) };
}
`

const AARCH64_PANIC = {
  halt: '    crate::platform::halt()\n',
  reboot: '    kprintln!("rebooting");\n    crate::platform::reboot()\n',
  dump: '    let (start, end) = crate::boot::kernel_range();\n    kprintln!("kernel image: {:#x}..{:#x}", start, end);\n    kprintln!("device tree at {:#x}", crate::boot::dtb_addr());\n    crate::platform::halt()\n',
}

// ---- riscv64 (QEMU virt) ----
const RISCV64_BOOT = String.raw`//! Boot code (generated from os:boot and os:target) for riscv64 on the QEMU virt machine.
//!
//! QEMU runs OpenSBI first, which starts the kernel in supervisor mode on one hart with a0 holding the hart
//! id and a1 the address of the device tree. The code below sets the global and stack pointers, turns on
//! floating point, installs a trap handler, clears .bss and calls boot_main. A trap prints what it was and stops.

use core::arch::{asm, global_asm};

global_asm!(r#"
    .section .text.boot, "ax"
    .global _start
_start:
    mv      s0, a0
    mv      s1, a1
@@EARLY@@    .option push
    .option norelax
    la      gp, __global_pointer$
    .option pop
    la      sp, __stack_top
    li      t0, (1 << 13)
    csrs    sstatus, t0
@@SSCRATCH@@    la      t0, __bss_start
    la      t1, __bss_end
1:
    bgeu    t0, t1, 2f
    sd      zero, 0(t0)
    addi    t0, t0, 8
    j       1b
2:
    la      t0, trap_entry
    csrw    stvec, t0
    mv      a0, s0
    mv      a1, s1
    call    boot_main
3:
    wfi
    j       3b

    // A trap taken while the kernel runs: keep every register, call trap_handler, return to the code that
    // was interrupted (only interrupts return; a fault prints and stops).
    .balign 4
    .global trap_entry
trap_entry:
@@TRAP_ENTER@@    addi    sp, sp, -272
    sd      ra, 0(sp)
    sd      gp, 8(sp)
    sd      tp, 16(sp)
    sd      t0, 24(sp)
    sd      t1, 32(sp)
    sd      t2, 40(sp)
    sd      s0, 48(sp)
    sd      s1, 56(sp)
    sd      a0, 64(sp)
    sd      a1, 72(sp)
    sd      a2, 80(sp)
    sd      a3, 88(sp)
    sd      a4, 96(sp)
    sd      a5, 104(sp)
    sd      a6, 112(sp)
    sd      a7, 120(sp)
    sd      s2, 128(sp)
    sd      s3, 136(sp)
    sd      s4, 144(sp)
    sd      s5, 152(sp)
    sd      s6, 160(sp)
    sd      s7, 168(sp)
    sd      s8, 176(sp)
    sd      s9, 184(sp)
    sd      s10, 192(sp)
    sd      s11, 200(sp)
    sd      t3, 208(sp)
    sd      t4, 216(sp)
    sd      t5, 224(sp)
    sd      t6, 232(sp)
    csrr    t0, sepc
    sd      t0, 240(sp)
    csrr    t0, sstatus
    sd      t0, 248(sp)
@@TRAP_SAVED@@    call    trap_handler
    ld      t0, 240(sp)
    csrw    sepc, t0
    ld      t0, 248(sp)
    csrw    sstatus, t0
@@TRAP_RESTORE@@    ld      ra, 0(sp)
    ld      gp, 8(sp)
    ld      tp, 16(sp)
    ld      t0, 24(sp)
    ld      t1, 32(sp)
    ld      t2, 40(sp)
    ld      s0, 48(sp)
    ld      s1, 56(sp)
    ld      a0, 64(sp)
    ld      a1, 72(sp)
    ld      a2, 80(sp)
    ld      a3, 88(sp)
    ld      a4, 96(sp)
    ld      a5, 104(sp)
    ld      a6, 112(sp)
    ld      a7, 120(sp)
    ld      s2, 128(sp)
    ld      s3, 136(sp)
    ld      s4, 144(sp)
    ld      s5, 152(sp)
    ld      s6, 160(sp)
    ld      s7, 168(sp)
    ld      s8, 176(sp)
    ld      s9, 184(sp)
    ld      s10, 192(sp)
    ld      s11, 200(sp)
    ld      t3, 208(sp)
    ld      t4, 216(sp)
    ld      t5, 224(sp)
@@TRAP_TAIL@@@@EARLY_DATA@@"#);

static mut HART: usize = 0;
static mut DTB: usize = 0;

/// The id of the hart that runs the kernel.
pub fn hart_id() -> usize {
    unsafe { core::ptr::addr_of!(HART).read() }
}

/// The address of the device tree OpenSBI passed in a1.
pub fn dtb_addr() -> usize {
    unsafe { core::ptr::addr_of!(DTB).read() }
}

/// The first and last address of the kernel image.
pub fn kernel_range() -> (usize, usize) {
    extern "C" {
        static __kernel_start: u8;
        static __kernel_end: u8;
    }
    // (physical addresses: a higher half kernel is linked at the physical address plus an offset)
    ((core::ptr::addr_of!(__kernel_start) as usize).wrapping_sub(@@KERNEL_OFFSET@@), (core::ptr::addr_of!(__kernel_end) as usize).wrapping_sub(@@KERNEL_OFFSET@@))
}

#[no_mangle]
extern "C" fn boot_main(hart: usize, dtb: usize) -> ! {
    unsafe {
        core::ptr::addr_of_mut!(HART).write(hart);
        core::ptr::addr_of_mut!(DTB).write(dtb);
    }
    crate::serial::init();
@@BANNER@@@@INIT@@@@ENABLE@@    crate::kernel_main()
}

fn cause_name(cause: usize) -> &'static str {
    if cause >> 63 == 1 {
        return match cause & 0xFFF {
            1 => "supervisor software interrupt",
            5 => "supervisor timer interrupt",
            9 => "supervisor external interrupt",
            _ => "interrupt",
        };
    }
    match cause {
        0 => "instruction address misaligned",
        1 => "instruction access fault",
        2 => "illegal instruction",
        3 => "breakpoint",
        4 => "load address misaligned",
        5 => "load access fault",
        6 => "store address misaligned",
        7 => "store access fault",
        8 => "environment call from user mode",
        9 => "environment call from supervisor mode",
        12 => "instruction page fault",
        13 => "load page fault",
        15 => "store page fault",
        _ => "exception",
    }
}

#[no_mangle]
extern "C" fn trap_handler(@@TRAP_PARAM@@) {
    let (cause, epc, tval): (usize, usize, usize);
    unsafe {
        asm!("csrr {}, scause", out(reg) cause, options(nomem, nostack));
        asm!("csrr {}, sepc", out(reg) epc, options(nomem, nostack));
        asm!("csrr {}, stval", out(reg) tval, options(nomem, nostack));
    }
@@TRAP_USER@@@@TRAP_INTERRUPT@@    kprintln!("exception: {} (scause {:#x}, sepc {:#x}, stval {:#x})", cause_name(cause), cause, epc, tval);
    crate::platform::halt()
}
`

const RISCV64_PLATFORM = String.raw`//! Platform helpers for riscv64 (generated): halt, power off, exit_qemu and memory mapped register access.

#![allow(dead_code)]

use core::arch::asm;

pub enum QemuExit {
    Success,
    Failure,
}

/// Stops this hart for good.
pub fn halt() -> ! {
    loop {
        unsafe { asm!("wfi", options(nomem, nostack)) }
    }
}

// The QEMU virt machine has a test finisher device: a 32 bit write ends the run. 0x5555 is success (QEMU
// exits with status 0), 0x3333 with a code above bit 16 is failure (QEMU exits with that code), 0x7777 resets.
const FINISHER: usize = 0x10_0000;
const FINISHER_PASS: u32 = 0x5555;
const FINISHER_FAIL: u32 = 0x3333;
const FINISHER_RESET: u32 = 0x7777;

/// Powers the machine off. QEMU then exits with status 0.
pub fn poweroff() -> ! {
    unsafe { write32(FINISHER, FINISHER_PASS) };
    halt()
}

/// Resets the machine (QEMU exits instead when it runs with -no-reboot, as run.sh does).
pub fn reboot() -> ! {
    unsafe { write32(FINISHER, FINISHER_RESET) };
    halt()
}

/// Ends the QEMU run: Success exits with status 0, Failure with status 1.
pub fn exit_qemu(code: QemuExit) {
    unsafe {
        match code {
            QemuExit::Success => write32(FINISHER, FINISHER_PASS),
            QemuExit::Failure => write32(FINISHER, (1 << 16) | FINISHER_FAIL),
        }
    }
}

pub unsafe fn read8(address: usize) -> u8 {
    core::ptr::read_volatile(address as *const u8)
}

pub unsafe fn write8(address: usize, value: u8) {
    core::ptr::write_volatile(address as *mut u8, value)
}

pub unsafe fn read32(address: usize) -> u32 {
    core::ptr::read_volatile(address as *const u32)
}

pub unsafe fn write32(address: usize, value: u32) {
    core::ptr::write_volatile(address as *mut u32, value)
}

/// True when supervisor interrupts are enabled on this hart.
pub fn interrupts_enabled() -> bool {
    let status: usize;
    unsafe { asm!("csrr {}, sstatus", out(reg) status, options(nomem, nostack)) };
    status & (1 << 1) != 0
}

/// Enables supervisor interrupts.
pub fn enable_interrupts() {
    unsafe { asm!("csrsi sstatus, 2", options(nomem, nostack)) }
}

/// Disables supervisor interrupts.
pub fn disable_interrupts() {
    unsafe { asm!("csrci sstatus, 2", options(nomem, nostack)) }
}

/// Sleeps the hart until an interrupt arrives.
pub fn wait_for_interrupt() {
    unsafe { asm!("wfi", options(nomem, nostack)) }
}

/// Runs f with interrupts disabled, and enables them afterwards if they were enabled before.
pub fn without_interrupts<T>(f: impl FnOnce() -> T) -> T {
    let was_enabled = interrupts_enabled();
    disable_interrupts();
    let result = f();
    if was_enabled {
        enable_interrupts();
    }
    result
}
`

const RISCV64_SERIAL = String.raw`//! Serial driver (generated from @@DRIVER@@): the NS16550A UART of the QEMU virt machine at @@BASE@@, polled.
//! kprint! and kprintln! write here. try_read_byte() returns a received byte, if any.

#![allow(dead_code)]

use core::fmt;

const BASE: usize = @@BASE@@;
const THR: usize = 0;   // transmit and receive data
const IER: usize = 1;
const FCR: usize = 2;
const LCR: usize = 3;
const LSR: usize = 5;

pub fn init() {
    unsafe {
        crate::platform::write8(BASE + IER, 0);
        crate::platform::write8(BASE + LCR, 0x03);   // 8 data bits, no parity, one stop bit
        crate::platform::write8(BASE + FCR, 0x07);   // FIFOs on and cleared
    }
}

pub fn write_byte(byte: u8) {
    unsafe {
        while crate::platform::read8(BASE + LSR) & 0x20 == 0 {}
        crate::platform::write8(BASE + THR, byte);
    }
}

/// The interrupt source of this UART on the QEMU virt machine (for os:interrupts irqs).
pub const IRQ: u32 = 10;

/// Makes the UART raise an interrupt when a byte arrives. Add IRQ to os:interrupts irqs to handle it.
pub fn enable_rx_interrupt() {
    unsafe { crate::platform::write8(BASE + IER, 1) };
}

/// The next byte the UART has received, or None when nothing is waiting (polling, never blocks).
pub fn try_read_byte() -> Option<u8> {
    unsafe {
        if crate::platform::read8(BASE + LSR) & 0x01 != 0 {
            Some(crate::platform::read8(BASE + THR))
        } else {
            None
        }
    }
}

pub fn write_str(text: &str) {
    for byte in text.bytes() {
        write_byte(byte);
    }
}

struct Writer;

impl fmt::Write for Writer {
    fn write_str(&mut self, text: &str) -> fmt::Result {
        write_str(text);
        Ok(())
    }
}

#[doc(hidden)]
pub fn _print(args: fmt::Arguments) {
    let _ = fmt::Write::write_fmt(&mut Writer, args);
}

#[macro_export]
macro_rules! kprint {
    ($($arg:tt)*) => { $crate::serial::_print(format_args!($($arg)*)) };
}

#[macro_export]
macro_rules! kprintln {
    () => { $crate::kprint!("\n") };
    ($($arg:tt)*) => { $crate::kprint!("{}\n", format_args!($($arg)*)) };
}
`

const RISCV64_PANIC = {
  halt: '    crate::platform::halt()\n',
  reboot: '    kprintln!("rebooting");\n    crate::platform::reboot()\n',
  dump: '    let (start, end) = crate::boot::kernel_range();\n    kprintln!("kernel image: {:#x}..{:#x}", start, end);\n    kprintln!("hart {}, device tree at {:#x}", crate::boot::hart_id(), crate::boot::dtb_addr());\n    crate::platform::halt()\n',
}

// ---- scheduler: the pieces that depend on the processor ----
const AARCH64_SCHEDULER = {
  ASM: String.raw`global_asm!(r#"
.text
.global switch_context
switch_context:
    sub     sp, sp, #96
    stp     x19, x20, [sp, #0]
    stp     x21, x22, [sp, #16]
    stp     x23, x24, [sp, #32]
    stp     x25, x26, [sp, #48]
    stp     x27, x28, [sp, #64]
    stp     x29, x30, [sp, #80]
    mov     x2, sp
    str     x2, [x0]
    mov     sp, x1
    ldp     x19, x20, [sp, #0]
    ldp     x21, x22, [sp, #16]
    ldp     x23, x24, [sp, #32]
    ldp     x25, x26, [sp, #48]
    ldp     x27, x28, [sp, #64]
    ldp     x29, x30, [sp, #80]
    add     sp, sp, #96
    ret

.global task_trampoline
task_trampoline:
    msr     daifclr, #2
    mov     x0, x19
    bl      task_main
    brk     #0
"#);

extern "C" {
    fn switch_context(save: *mut usize, next: usize);
    fn task_trampoline();
}
`,
  IRQ: String.raw`fn irq_save() -> u64 {
    let daif: u64;
    unsafe { asm!("mrs {}, daif", "msr daifset, #2", out(reg) daif, options(nomem, nostack)) }
    daif
}

fn irq_restore(flags: u64) {
    if flags & (1 << 7) == 0 {
        unsafe { asm!("msr daifclr, #2", options(nomem, nostack)) }
    }
}
`,
  IDLE_FN: String.raw`fn idle() {
    loop {
        unsafe { asm!("wfi", options(nomem, nostack)) }
    }
}
`,
  STACK_INIT: String.raw`    // Twelve words are restored by switch_context (x19 to x30), which then returns through x30. The entry goes
    // in x19, where the trampoline reads it. Once the frame is dropped the stack pointer is 16 byte aligned.
    let sp = top - 16 - 12 * 8;
    let words = sp as *mut usize;
    for i in 0..12 {
        words.add(i).write(0);
    }
    words.add(0).write(entry as usize);
    words.add(11).write(task_trampoline as usize);
`,
  WAIT: '        asm!("msr daifclr, #2", "wfi", "msr daifset, #2", options(nomem, nostack));\n',
  HALT_LOOP: '    loop {\n        unsafe { asm!("wfi") }\n    }\n',
}

const RISCV64_SCHEDULER = {
  ASM: String.raw`global_asm!(r#"
.text
.global switch_context
switch_context:
    addi    sp, sp, -112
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
    sd      sp, 0(a0)
    mv      sp, a1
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
    addi    sp, sp, 112
    ret

.global task_trampoline
task_trampoline:
    csrsi   sstatus, 2
    mv      a0, s0
    call    task_main
1:
    wfi
    j       1b
"#);

extern "C" {
    fn switch_context(save: *mut usize, next: usize);
    fn task_trampoline();
}
`,
  IRQ: String.raw`fn irq_save() -> u64 {
    let flags: u64;
    unsafe { asm!("csrrci {}, sstatus, 2", out(reg) flags, options(nomem, nostack)) }
    flags
}

fn irq_restore(flags: u64) {
    if flags & 2 != 0 {
        unsafe { asm!("csrsi sstatus, 2", options(nomem, nostack)) }
    }
}
`,
  IDLE_FN: String.raw`fn idle() {
    loop {
        unsafe { asm!("wfi", options(nomem, nostack)) }
    }
}
`,
  STACK_INIT: String.raw`    // switch_context restores ra and s0 to s11 from a 112 byte frame, then returns through ra. The entry goes in
    // s0, where the trampoline reads it. Once the frame is dropped the stack pointer is 16 byte aligned.
    let sp = top - 16 - 112;
    let words = sp as *mut usize;
    for i in 0..14 {
        words.add(i).write(0);
    }
    words.add(0).write(task_trampoline as usize);
    words.add(1).write(entry as usize);
`,
  WAIT: '        asm!("csrsi sstatus, 2", "wfi", "csrci sstatus, 2", options(nomem, nostack));\n',
  HALT_LOOP: '    loop {\n        unsafe { asm!("wfi") }\n    }\n',
}

const linkerScriptFor = (spec, plan) => `/* Linker script for ${plan.arch} (generated). Edit os:memory or os:boot to change the layout.
   The kernel is loaded at ${hex(plan.loadAddress)} (${plan.loadSource}).
   Declared regions, for reference:
${plan.memory.regions?.length ? plan.memory.regions.map(r => `     ${String(r.name ?? '?').padEnd(14)} ${hex(r.base ?? 0)}  size ${r.size}  ${(r.flags ?? []).join('+')}  ${r.kind ?? ''}`.trimEnd()).join('\n') : '     (no regions declared)'}
*/
ENTRY(_start)

SECTIONS
{
${plan.higherHalf ? higherSections(plan) : identitySections(plan)}
    /DISCARD/ : { *(.eh_frame) *(.eh_frame_hdr) *(.comment) }
}
`

const identitySections = plan => `    . = ${hex(plan.loadAddress)};
    __kernel_start = .;
    PROVIDE(__global_pointer$ = __kernel_start + 0x800);

    .text : ALIGN(4096) { __text_start = .; KEEP(*(.text.boot)) *(.text .text.*) KEEP(*(.text.vectors)) __text_end = .; }
    .rodata : ALIGN(4096) { __rodata_start = .; *(.rodata .rodata.*) *(.srodata .srodata.*) __rodata_end = .; }
    .data : ALIGN(4096) { *(.data .data.*) *(.sdata .sdata.*) }
    .bss : ALIGN(4096) {
        __bss_start = .;
        *(.bss .bss.*) *(.sbss .sbss.*)
        *(COMMON)
        . = ALIGN(16);
        __bss_end = .;
    }
${stackSections(plan, '')}
    __kernel_end = .;
`

// A higher half kernel: .boot is linked and loaded at the physical address (it runs with the MMU off), everything
// after it is linked at the physical address plus the offset, and loaded right behind .boot.
const higherSections = plan => {
  const off = HIGHER_OFFSET[plan.arch]
  const at = name => ` AT(ADDR(${name}) - ${hex(off)})`
  return `    . = ${hex(plan.loadAddress)};
    .boot : ALIGN(4096) { KEEP(*(.text.boot)) . = ALIGN(4096); KEEP(*(.boot.tables)) . = ALIGN(4096); }
    __boot_end = .;
    __kernel_start = ${hex(plan.loadAddress + off)};
    . = __boot_end + ${hex(off)};
    PROVIDE(__global_pointer$ = . + 0x800);

    .text : AT(ADDR(.text) - ${hex(off)}) ALIGN(4096) { __text_start = .; *(.text.boot_high) *(.text .text.*) KEEP(*(.text.vectors)) __text_end = .; }
    .rodata :${at('.rodata')} ALIGN(4096) { __rodata_start = .; *(.rodata .rodata.*) *(.srodata .srodata.*) __rodata_end = .; }
    .data :${at('.data')} ALIGN(4096) { *(.data .data.*) *(.sdata .sdata.*) }
    .bss :${at('.bss')} ALIGN(4096) {
        __bss_start = .;
        *(.bss .bss.*) *(.sbss .sbss.*)
        *(COMMON)
        . = ALIGN(16);
        __bss_end = .;
    }
${stackSections(plan, at)}
    __kernel_end = .;
`
}

const stackSections = (plan, at) => {
  const a = name => (typeof at === 'function' ? at(name) : '')
  return `${plan.memoryPlan.guard ? `    .stack_guard (NOLOAD) :${a('.stack_guard')} ALIGN(4096) {
        boot_stack_guard = .;
        . += 4096;
    }
    .stack (NOLOAD) :${a('.stack')} ALIGN(4096) {` : `    .stack (NOLOAD) :${a('.stack')} ALIGN(16) {`}
        . += ${Number(plan.stackSize)};
        __stack_top = .;
    }
`
}

export const BARE = {
  aarch64: {
    defaultTriple: 'aarch64-unknown-none-softfloat',
    triples: ['aarch64-unknown-none-softfloat', 'aarch64-unknown-none'],
    machine: 'virt', cpu: 'cortex-a72',
    base: 0x4008_0000n, minLoad: 0x4008_0000n, minLoadWhy: 'RAM on the virt machine starts at 0x40000000, and the first 512 KiB is kept free for the device tree',
    uart: { base: 0x0900_0000n, name: 'PL011' }, ramBase: 0x4000_0000n,
    schedulerParts: AARCH64_SCHEDULER,
    boot: AARCH64_BOOT, platform: AARCH64_PLATFORM, serial: AARCH64_SERIAL, panic: AARCH64_PANIC, linker: linkerScriptFor,
    describe: 'the 64-bit Arm architecture on the QEMU virt machine',
    emulator: 'qemu-system-aarch64', gnuPrefix: 'aarch64-linux-gnu',
    rustflags: ['-C', 'relocation-model=static'],
  },
  riscv64: {
    defaultTriple: 'riscv64gc-unknown-none-elf',
    triples: ['riscv64gc-unknown-none-elf', 'riscv64imac-unknown-none-elf'],
    machine: 'virt', cpu: null,
    base: 0x8020_0000n, minLoad: 0x8020_0000n, minLoadWhy: 'RAM on the virt machine starts at 0x80000000, and OpenSBI uses the first 2 MiB',
    uart: { base: 0x1000_0000n, name: 'NS16550A' }, ramBase: 0x8000_0000n,
    schedulerParts: RISCV64_SCHEDULER,
    boot: RISCV64_BOOT, platform: RISCV64_PLATFORM, serial: RISCV64_SERIAL, panic: RISCV64_PANIC, linker: linkerScriptFor,
    describe: 'the 64-bit RISC-V architecture on the QEMU virt machine',
    emulator: 'qemu-system-riscv64', gnuPrefix: 'riscv64-linux-gnu',
    rustflags: ['-C', 'relocation-model=static', '-C', 'code-model=medium'],
  },
}
export const BARE_ARCHES = Object.keys(BARE)

// ---- planning: decide what will be built and refuse what cannot be honored ----
export function planBare({ os, meta, project, arch, assetsDir }) {
  const errors = [], notes = []
  const E = m => errors.push(m)
  const N = m => notes.push(m)
  const spec = BARE[arch]
  const p = project.data
  const target = os.targets.find(t => t.name === arch)?.data ?? {}
  const boot = os.boot?.data ?? {}
  const memory = os.memory?.data ?? {}
  const config = os.config?.data ?? {}

  if (!KINDS.includes(p.kind)) E(`kind: ${p.kind} is not generated for ${arch} yet. For ${arch} this builds kind: kernel, os, bootapp and unikernel (kind: os adds os:userland, which needs os:syscall, os:scheduler and os:interrupts).`)
  if (p.language !== 'rs') E(`language: ${p.language} is not generated yet. This step builds language: rs kernels.`)
  if (target.triple !== undefined && !spec.triples.includes(target.triple)) E(`os:target:${arch} triple "${target.triple}" is not supported. Use ${spec.triples.join(' or ')} (or leave triple out).`)

  const firmware = boot.firmware ?? 'direct'
  const loader = boot.loader ?? 'custom'
  const uefi = firmware === 'uefi' && arch === 'aarch64' && (loader === 'custom' || loader === 'none')
  if (!(firmware === 'direct' && (loader === 'custom' || loader === 'none')) && !uefi) {
    if (firmware === 'uefi' && arch === 'aarch64') E(`os:boot firmware: uefi needs loader: none (the generated EFI stub loads the kernel), found loader: ${loader}.`)
    else if (firmware === 'uefi') E(`os:boot firmware: uefi is not generated for ${arch} (Rust has no riscv64 UEFI target). Supported now: firmware: direct with loader: custom or none (QEMU -kernel).`)
    else E(`os:boot firmware: ${firmware} with loader: ${loader} is not supported for ${arch} yet. Supported now: direct + custom or none (QEMU -kernel).`)
  }
  const stackSize = boot.stack_size !== undefined ? osNumber(boot.stack_size) : 64n * KIB

  // the load address: a code region, else the default. The first 1 MiB of RAM (device tree) stays free.
  let loadAddress = spec.base, loadSource = `default (${hex(spec.base)})`
  const code = (Array.isArray(memory.regions) ? memory.regions : []).find(r => r && r.kind === 'code')
  if (code && osNumber(code.base) !== undefined) { loadAddress = osNumber(code.base); loadSource = `region "${code.name ?? 'code'}"` }
  else if (boot.kernel_base !== undefined && osNumber(boot.kernel_base) !== undefined) { loadAddress = osNumber(boot.kernel_base); loadSource = 'os:boot kernel_base' }
  if (loadAddress < spec.minLoad) E(`the kernel load address ${hex(loadAddress)} (${loadSource}) is too low. ${spec.minLoadWhy}. Use ${hex(spec.base)} or higher.`)
  if (loadAddress % 4096n !== 0n) E(`the kernel load address ${hex(loadAddress)} (${loadSource}) must be 4 KiB aligned.`)

  // what is not generated for this architecture yet
  const later = (what, why = '') => E(`${what} is not generated for ${arch} yet${why}. For ${arch} this step builds boot, the serial port, memory, interrupts and the timer, the panic handler and your kernel_main.`)
  const memoryPlan = planBareMemory(os, arch, errors, notes)
  // a higher half kernel: asked for by os:boot higher_half or by os:memory paging kernel_mapping
  const higherHalf = boot.higher_half === true || memoryPlan.higherHalf === true
  if (higherHalf) {
    if (boot.higher_half === false) E('os:memory paging kernel_mapping: higher_half contradicts os:boot higher_half: false. Make them agree.')
    if (memoryPlan.kernelMapping === 'identity') E('os:boot higher_half: true contradicts os:memory paging kernel_mapping: identity. Make them agree.')
    if (!memoryPlan.paging) E('os:boot higher_half: true needs page tables. Declare os:memory with paging (kernel_mapping: higher_half) or guard_pages.')
  }
  memoryPlan.higherHalf = higherHalf && !!memoryPlan.paging
  if (memoryPlan.paging) {
    if (target.page_size !== undefined && osNumber(target.page_size) !== 4096n) E(`os:target:${arch} page_size ${target.page_size} is not supported. The page tables use 4 KiB pages.`)
    if (target.page_levels !== undefined && target.page_levels !== 3) E(`os:target:${arch} page_levels ${target.page_levels} is not supported for ${arch}. It uses 3 level paging.`)
  } else if (target.page_size !== undefined || target.page_levels !== undefined) N(`os:target:${arch} page_size and page_levels are not used: no page tables are generated unless os:memory declares paging or guard_pages.`)
  const interrupts = planBareInterrupts(os, arch, errors, notes, spec)
  const scheduler = planScheduler(os)
  errors.push(...scheduler.errors)
  notes.push(...scheduler.notes)
  const user = planBareUserland(os, arch, { paging: !!memoryPlan.paging })
  errors.push(...user.errors)
  notes.push(...user.notes)
  memoryPlan.userland = user.enabled
  const ramBytes = os.run?.data?.ram !== undefined ? osNumber(os.run.data.ram) : 128n * MIB
  if (user.enabled && ramBytes !== undefined && ramBytes < BigInt(USER_MIN_RAM_MIB) * MIB) E(`os:run ram is ${Number(ramBytes / MIB)} MiB. os:userland needs at least ${USER_MIN_RAM_MIB} MiB: the user region is 4 MiB at 64 MiB above the start of RAM.`)
  const fsPlan = planFilesystem(os, { assetsDir, heap: !!memoryPlan.heap })
  errors.push(...fsPlan.errors)
  notes.push(...fsPlan.notes)

  const serials = os.drivers.filter(d => d.data?.class === 'serial')
  const serial = serials.find(d => d.name === 'serial') ?? serials[0]
  let serialBase = spec.uart.base
  if (serial) {
    const base = serial.data.mmio?.base
    if (base !== undefined && osNumber(base) !== undefined) serialBase = osNumber(base)
    else N(`os:driver:${serial.name} declares no mmio base, so the ${spec.uart.name} at ${hex(spec.uart.base)} is used.`)
    if (serial.data.model && serial.data.model !== 'polling') N(`os:driver:${serial.name} model: ${serial.data.model} is generated as polling.`)
    if (serials.length > 1) N(`more than one serial driver is declared. Only "${serial.name}" is generated.`)
  } else {
    N(`no os:driver of class serial is declared, so the ${spec.uart.name} at ${hex(spec.uart.base)} is used. Boot tests read the serial port.`)
  }
  if (memoryPlan.paging && serialBase >= PAGING[arch].devices) E(`os:driver:${serial?.name ?? 'serial'} mmio base ${hex(serialBase)} is outside the device window (below ${hex(PAGING[arch].devices)}) that the ${arch} page tables map as device memory.`)
  for (const d of os.drivers) if (d !== serial) later(`os:driver:${d.name} (class ${d.data?.class})`)

  const sources = os.sources
  const rsKernel = sources.filter(s => KERNEL_PARTS.includes(s.header.part))
  for (const s of rsKernel) if (s.lang !== 'rs') E(`source ${s.lang}:${s.name} (part: ${s.header.part}) is not generated yet. This step builds Rust-only kernels.`)
  const rsSources = rsKernel.filter(s => s.lang === 'rs')
  const entries = rsSources.filter(s => s.header.entry === true && s.header.part === 'kernel')
  const app = isAppKind(p.kind)
  const entryFn = app ? 'app_main' : 'kernel_main'
  if (entries.length !== 1) E(`a Rust ${app ? p.kind : 'kernel'} needs exactly one @arkzen:os:source:rs:<name> block with part: kernel and entry: true (found ${entries.length}).`)
  const entry = entries[0]
  if (entry && !new RegExp(`\\bfn\\s+${entryFn}\\b`).test(entry.raw)) E(app ? `the entry source "${entry.name}" must define fn app_main() (the generated kernel_main calls it, then powers the machine off).` : `the entry source "${entry.name}" must define fn kernel_main() -> ! (the boot code calls crate::kernel_main()).`)
  if (RESERVED_CRATES.includes(p.name)) E(`the project name "${p.name}" is reserved by Rust or Cargo. Choose another.`)

  const generated = [...GENERATED_MODULES, ...(memoryPlan.enabled ? ['memory'] : []), ...(memoryPlan.heap ? ['heap'] : []), ...(memoryPlan.paging ? ['paging'] : []), ...(user.enabled ? ['syscall', 'userland'] : []), ...(interrupts.enabled ? ['interrupts'] : []), ...(interrupts.hz ? ['time'] : []), ...(scheduler.enabled ? ['scheduler'] : []), ...(fsPlan.enabled ? ['fs'] : []), ...(os.shell ? ['shell'] : []), 'dtb']
  const needsDtb = memoryPlan.enabled || (arch === 'riscv64' && !!interrupts.hz)
  if (needsDtb === false) generated.splice(generated.indexOf('dtb'), 1)
  const modules = []
  for (const s of rsSources) {
    if (s === entry) continue
    let rel = `src/${s.name}.rs`
    if (s.header.path !== undefined) {
      const given = String(s.header.path).replace(/\\/g, '/')
      if (!/^src\/[a-z][a-z0-9_]*\.rs$/.test(given)) E(`source rs:${s.name} path "${s.header.path}" must look like src/<name>.rs in this step.`)
      else rel = given
    }
    const mod = path.posix.basename(rel, '.rs')
    if (mod === 'main' || generated.includes(mod)) E(`source rs:${s.name} would be the module "${mod}", which the generator already uses. Rename the source.`)
    if (modules.some(m => m.mod === mod)) E(`two sources would be the module "${mod}". Rename one.`)
    modules.push({ mod, rel, source: s })
  }

  const shell = planShell(os, { arch, drivers: {}, interrupts, scheduler, memory: memoryPlan, fs: fsPlan, userland: user, entry, modules })
  errors.push(...shell.errors)
  notes.push(...shell.notes)

  const hasPanicHandler = rsKernel.some(s => /#\s*\[\s*panic_handler\s*\]/.test(s.raw))
  if (Array.isArray(memory.regions) && memory.regions.length > 1) N('os:memory regions: only the code region sets the load address. The others are listed in linker.ld for reference.')
  const features = Array.isArray(config.features) ? config.features : []
  for (const f of features) if (!['serial_log', 'heap'].includes(f)) N(`os:config feature "${f}" is declared but nothing is generated for it for ${arch} yet.`)
  const formats = os.image?.data?.formats ?? []
  for (const f of formats) if (!['elf', 'bin'].includes(f) && !(uefi && f === 'efi_app')) N(`os:image format "${f}" is not built for ${arch} yet (built: elf, bin).`)

  const triple = target.triple ?? spec.defaultTriple
  const plan = {
    name: p.name, crate: p.name, version: p.version ?? meta?.version ?? '0.1.0', description: p.description ?? meta?.description ?? '',
    license: p.license, author: p.author, arch, triple, spec,
    firmware, loader, direct: !uefi, grub: false, uefi,
    loadAddress, loadSource, stackSize, higherHalf: memoryPlan.higherHalf,
    interrupts, memoryPlan, needsDtb, scheduler: { ...scheduler, tickFromTimer: scheduler.enabled && scheduler.hasTimer }, ramSize: os.run?.data?.ram !== undefined ? osNumber(os.run.data.ram) : 128n * MIB, drivers: {}, shell, userland: user, fs: fsPlan,
    serialBase, serialDriver: serial?.name ?? 'default',
    banner: features.includes('serial_log') && typeof config.banner === 'string' ? config.banner : null,
    panicMode: config.panic ?? 'halt', hasPanicHandler,
    entry, app: isAppKind(p.kind), kind: p.kind, modules, formats: formats.filter(f => ['elf', 'bin'].includes(f)), target, config, memory,
    toolchain: target.toolchain ?? {},
    run: os.run?.data ?? {}, imageData: os.image?.data ?? {},
  }
  return { errors, notes, plan }
}

// ---- writing the project ----
function cargoConfig(plan) {
  const flags = [...plan.spec.rustflags]
  if (plan.target.cpu) flags.push('-C', `target-cpu=${plan.target.cpu}`)
  if (Array.isArray(plan.target.features) && plan.target.features.length) flags.push('-C', `target-feature=${plan.target.features.join(',')}`)
  return `# Builds core (and alloc, when there is a heap) from source for the bare-metal target. This needs a nightly toolchain with the rust-src
# component (see rust-toolchain.toml).
[build]
target = "${plan.triple}"

[unstable]
build-std = [${plan.memoryPlan.heap ? '"core", "alloc", "compiler_builtins"' : '"core", "compiler_builtins"'}]
build-std-features = ["compiler-builtins-mem"]

[target.${plan.triple}]
rustflags = [${flags.map(tomlString).join(', ')}]
`
}

function readme(plan, os, imageNames) {
  const body = os.readme?.raw
  if (body) return body + '\n'
  const s = plan.spec
  return `# ${plan.name}

${plan.description || `A kernel for ${plan.arch}.`}

## Build

Needs a nightly Rust toolchain with the \`rust-src\` component${plan.formats.includes('bin') ? ', and an objcopy that reads ' + plan.arch + ' ELF files (GNU binutils for ' + plan.arch + ' or llvm-objcopy)' : ''}.

\`\`\`
./build.sh
\`\`\`

The images are written to \`images/\`: ${imageNames.join(', ')}.

## Run

Needs QEMU (\`${s.emulator}\`). The machine is \`${plan.run.machine ?? plan.target.machine ?? s.machine}\`.

\`\`\`
./run.sh
\`\`\`

The kernel writes to the serial port (${s.uart.name}), which \`run.sh\` connects to your terminal.

## Layout

- \`src/main.rs\` is your ${plan.app ? "application (\`app_main\`, called by a generated \`kernel_main\` that powers the machine off when it returns)" : "kernel entry (\`kernel_main\`)"}.
- \`src/boot.rs\` holds the boot code, the exception vectors and \`boot_main\`.
- \`src/serial.rs\` is the serial driver (\`kprintln!\`).
- \`src/platform.rs\` has \`halt\`, \`poweroff\`, \`exit_qemu\` and register access.
- \`linker.ld\` is the linker script (load address ${hex(plan.loadAddress)}).
`
}

function buildScript(plan, formats) {
  const base = `${plan.name}-${plan.arch}`
  const lines = [
    '#!/bin/sh',
    `# Builds the kernel and its images. Needs a nightly Rust toolchain with rust-src${formats.includes('bin') ? `, and an objcopy that reads ${plan.arch} ELF files` : ''}.`,
    'set -eu',
    'cd "$(dirname "$0")"',
    ...(plan.userland.enabled ? ['# The user programs are built first: the kernel embeds their ELF files.', ...plan.userland.programs.flatMap(p => [`(cd userland/${p.name} && cargo build --release)`, `cp "userland/${p.name}/target/${plan.triple}/release/${p.name}" "userland/${p.name}.elf"`])] : []),
    'cargo build --release',
    `KERNEL="target/${plan.triple}/release/${plan.crate}"`,
    'mkdir -p images',
    `cp "$KERNEL" images/${base}.elf`,
  ]
  if (formats.includes('bin')) lines.push(`OBJCOPY=""`, `for tool in llvm-objcopy ${plan.spec.gnuPrefix}-objcopy objcopy; do`, `  if command -v "$tool" >/dev/null 2>&1 && "$tool" -O binary "$KERNEL" images/${base}.bin 2>/dev/null; then OBJCOPY="$tool"; break; fi`, `done`, `[ -n "$OBJCOPY" ] || { echo "no objcopy that reads ${plan.arch} ELF files was found (GNU binutils for ${plan.arch}, or llvm-objcopy)" >&2; exit 1; }`)
  if (plan.uefi) lines.push(...uefiStubBuildLines(plan, base))
  return lines.join('\n') + '\n'
}

export function generateBare({ os, meta, project, arch, outDir, year = new Date().getFullYear(), plan: given }) {
  const planned = given ? { errors: [], notes: [], plan: given } : planBare({ os, meta, project, arch })
  if (planned.errors.length) return { ok: false, errors: planned.errors, notes: planned.notes, files: [], plan: planned.plan }
  const { plan } = planned
  const spec = plan.spec
  const notes = [...planned.notes]
  const files = new Map()
  const put = (rel, text, exec = false) => files.set(rel, { text: String(text).replace(/\r\n?/g, '\n'), exec })
  const putBinary = (rel, data) => files.set(rel, { text: data, exec: false, binary: true })

  const base = `${plan.name}-${plan.arch}`
  const imageFormats = plan.formats.length ? plan.formats : ['elf']
  const imageNames = [`${base}.elf`, ...(imageFormats.includes('bin') ? [`${base}.bin`] : [])]

  put('Cargo.toml', cargoToml(plan))
  put('.cargo/config.toml', cargoConfig(plan))
  put('rust-toolchain.toml', toolchainToml(plan))
  put('build.rs', BUILD_RS)
  put('linker.ld', spec.linker(spec, plan))
  if (plan.uefi) { imageNames.push(`${base}.efi`); uefiKernelStubFiles(plan, put) }
  put('.gitignore', plan.userland.enabled ? 'target/\nimages/\nuserland/*/target/\nuserland/*.elf\n' : 'target/\nimages/\n')
  put('README.md', readme(plan, os, imageNames))

  const lic = plan.license ? licenseText(plan.license, { year, holder: plan.author ?? plan.name }) : null
  if (lic) {
    put('LICENSE', lic.text)
    if (!lic.complete) notes.push(`LICENSE only names ${plan.license} and links its text. Add the full license text before publishing.`)
  }

  const mem = plan.memoryPlan, ir = plan.interrupts
  const failing = (call, label) => `    if let Err(message) = ${call} {\n        kprintln!("${label}: {}", message);\n        crate::platform::halt()\n    }\n`
  const init = (mem.enabled ? failing('crate::memory::init()', 'memory') : '')
    + (mem.heap ? failing('crate::heap::init()', 'heap') : '')
    + (mem.paging ? failing('crate::paging::init()', 'paging') : '')
    + (plan.userland.enabled ? failing('crate::userland::init()', 'userland') : '')
    + (plan.fs.enabled ? failing('crate::fs::init()', 'fs') : '')
    + (ir.enabled ? '    crate::interrupts::init();\n' : '')
    + (ir.hz ? '    crate::time::init();\n' : '')
    + (plan.scheduler.enabled ? '    crate::scheduler::init();\n' : '')
  put('src/boot.rs', fill(spec.boot, {
    ...bareBootParts(plan.arch, plan.userland.enabled),
    ...earlyBootParts(plan.arch, plan.higherHalf),
    BANNER: plan.banner ? '    kprintln!("{}", crate::config::BANNER);\n' : '',
    INIT: init,
    ENABLE: ir.enabled && ir.enableAtBoot ? '    crate::platform::enable_interrupts();\n' : '',
    ...(plan.arch === 'aarch64' ? { IRQ_BODY: ir.enabled ? '    crate::interrupts::irq();\n' : '    kprintln!("exception: IRQ, current EL (this kernel declares no os:interrupts)");\n    crate::platform::halt()\n' } : { TRAP_INTERRUPT: ir.enabled ? '    if cause >> 63 == 1 && crate::interrupts::dispatch(cause & 0xFFF) {\n        return;\n    }\n' : '' }),
  }))
  put('src/platform.rs', spec.platform)
  put('src/serial.rs', fill(spec.serial, { BASE: `0x${plan.serialBase.toString(16).toUpperCase().padStart(8, '0')}`, DRIVER: plan.serialDriver === 'default' ? `the default ${spec.uart.name}` : `the "${plan.serialDriver}" driver` }))
  if (os.config) put('src/config.rs', configRs(plan))
  else if (plan.banner) notes.push('a banner needs an os:config block, so none is printed.')
  if (!plan.hasPanicHandler) {
    if (!['halt', 'reboot', 'dump'].includes(plan.panicMode)) plan.panicMode = 'halt'
    put('src/panic_handler.rs', fill(PANIC_RS, { MODE: plan.panicMode, ACTION: spec.panic[plan.panicMode] }))
  }

  for (const [rel, text] of systemFiles(plan)) put(rel, text)
  if (plan.scheduler.enabled) put('src/scheduler.rs', schedulerFile(plan.scheduler, spec.schedulerParts))
  if (plan.fs.enabled) {
    put('src/fs.rs', fsRs(plan.fs))
    putBinary('initrd.tar', plan.fs.tar)
  }
  if (plan.shell.enabled) put('src/shell.rs', shellRs(plan.shell))
  if (plan.userland.enabled) {
    const u = plan.userland
    put('src/syscall.rs', syscallRs(u, BARE_USER[plan.arch].abi))
    put('src/userland.rs', bareUserlandRs(plan.arch, u, { fdApi: plan.fs.enabled && plan.fs.heap }))
    for (const program of u.programs) {
      const dir = `userland/${program.name}`
      const userPanic = /#\s*\[\s*panic_handler\s*\]/.test(program.source.raw)
      put(`${dir}/Cargo.toml`, ['[package]', `name = ${tomlString(program.name)}`, 'version = "0.1.0"', 'edition = "2021"', '', '# An empty workspace keeps Cargo from joining the kernel project.', '[workspace]', '', '[profile.dev]', 'panic = "abort"', '', '[profile.release]', 'panic = "abort"', ''].join('\n'))
      put(`${dir}/.cargo/config.toml`, cargoConfig({ ...plan, memoryPlan: {} }))
      put(`${dir}/rust-toolchain.toml`, toolchainToml(plan))
      put(`${dir}/build.rs`, bareUserBuildRs(plan.arch))
      put(`${dir}/linker.ld`, bareUserLd(plan.arch))
      put(`${dir}/src/sys.rs`, bareUserSysRs(plan.arch, u))
      put(`${dir}/src/rt.rs`, bareUserRtRs(plan.arch, u.exitNumber, program.entry, userPanic))
      put(`${dir}/src/main.rs`, injectCrateRoot(program.source.raw, { mods: [{ name: 'sys' }, { name: 'rt' }], attrs: ['no_std', 'no_main'] }) + '\n')
    }
  }
  const mods = [{ name: 'serial', macroUse: true }, { name: 'platform' }, { name: 'boot' }]
  if (os.config) mods.push({ name: 'config' })
  if (plan.needsDtb) mods.push({ name: 'dtb' })
  if (mem.enabled) mods.push({ name: 'memory' })
  if (mem.heap) mods.push({ name: 'heap' })
  if (mem.paging) mods.push({ name: 'paging' })
  if (plan.userland.enabled) mods.push({ name: 'syscall' }, { name: 'userland' })
  if (ir.enabled) mods.push({ name: 'interrupts' })
  if (ir.hz) mods.push({ name: 'time' })
  if (plan.scheduler.enabled) mods.push({ name: 'scheduler' })
  if (plan.fs.enabled) mods.push({ name: 'fs' })
  if (plan.shell.enabled) mods.push({ name: 'shell' })
  if (!plan.hasPanicHandler) mods.push({ name: 'panic_handler' })
  for (const m of plan.modules) { mods.push({ name: m.mod }); put(m.rel, m.source.raw + '\n') }
  put('src/main.rs', injectCrateRoot(plan.entry.raw + (plan.app ? APP_ENTRY_WRAPPER : ''), { mods, attrs: ['no_std', 'no_main'], externCrates: mem.heap ? ['alloc'] : [] }) + '\n')

  put('build.sh', buildScript(plan, imageFormats), true)
  const run = qemuArgs({ arch: plan.arch, run: plan.run, targetMachine: plan.target.machine, image: { kind: 'kernel', path: `images/${base}.elf` }, display: plan.run.display })
  if (plan.uefi) put('run.sh', uefiRunScript(plan.arch, 'kernel'), true)
  else put('run.sh', `#!/bin/sh\n# Boots the image in QEMU. The kernel's serial output appears in this terminal.\nset -eu\ncd "$(dirname "$0")"\nexec ${commandLine(run)}\n`, true)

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

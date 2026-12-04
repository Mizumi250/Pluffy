// x86_64 interrupt support for the Rust kernel generator: GDT with a TSS (so a double fault gets its own
// stack), the IDT, exception stubs, the 8259 PIC, the PIT timer and a tick counter.
//
// Generated only when the tatemono declares os:interrupts. Supported: controller pic (the default), timer
// source pit. controller apic, gic, plic and the apic timer are refused until a later step.
//
// What a kernel author writes: handlers in their own source blocks, referenced as <source>::<function>.
//   irqs[].handler        pub fn name()                                   (called after the tick, before the EOI)
//   exceptions[].handler  pub fn name(frame: &mut crate::idt::ExceptionFrame)
// An exception with no handler gets a generated one that prints the exception and halts (breakpoint and
// debug just return).
import { fill } from './templates.js'

export const EXCEPTION_VECTORS = {
  divide_error: 0, debug: 1, nmi: 2, breakpoint: 3, overflow: 4, bound_range: 5, invalid_opcode: 6,
  device_not_available: 7, double_fault: 8, invalid_tss: 10, segment_not_present: 11, stack_segment_fault: 12,
  general_protection: 13, page_fault: 14, x87_fpu: 16, alignment_check: 17, machine_check: 18, simd_fp: 19,
  virtualization: 20, security: 30,
}
const NAMES = Array.from({ length: 32 }, (_, v) => Object.entries(EXCEPTION_VECTORS).find(([, n]) => n === v)?.[0] ?? `reserved_${v}`)
const ERROR_CODE_VECTORS = new Set([8, 10, 11, 12, 13, 14, 17, 21, 29, 30])
const RETURNING = new Set([1, 3])           // debug and breakpoint continue after the generated handler prints
export const PIT_HZ = 1193182
export const IDT_VECTORS = 48               // 32 exceptions then 16 PIC lines

const handlerPath = ref => `crate::${ref.replace('::', '::')}`

// Reads os:interrupts and returns what to generate, or errors for what cannot be honored.
export function planInterrupts(os, extra = {}) {
  const errors = [], notes = []
  if (!os.interrupts) return { enabled: false, errors, notes }
  const d = os.interrupts.data ?? {}
  const controller = d.controller ?? 'pic'
  if (controller !== 'pic') errors.push(`os:interrupts controller: ${controller} is not generated yet. Supported now: pic (with a PIT timer).`)

  const timer = d.timer
  let hz = null
  if (timer !== undefined) {
    const source = timer.source ?? 'pit'
    if (source !== 'pit') errors.push(`os:interrupts timer source: ${source} is not generated yet. Supported now: pit.`)
    hz = timer.hz
    if (hz === undefined) errors.push('os:interrupts timer needs hz: (ticks per second).')
    else if (!Number.isInteger(hz) || hz < 19 || hz > 100000) errors.push(`os:interrupts timer hz ${hz} must be a whole number from 19 to 100000 (the PIT divisor has to fit 16 bits).`)
  }

  const exceptions = []
  for (const x of d.exceptions ?? []) {
    const name = typeof x === 'string' ? x : x.name
    const handler = typeof x === 'string' ? null : (x.handler ?? null)
    if (!(name in EXCEPTION_VECTORS)) { errors.push(`os:interrupts exception "${name}" is not known. Use one of: ${Object.keys(EXCEPTION_VECTORS).join(', ')}.`); continue }
    exceptions.push({ name, vector: EXCEPTION_VECTORS[name], handler })
  }

  const irqs = []
  for (const x of d.irqs ?? []) {
    if (x.line === 0 && timer !== undefined) notes.push(`os:interrupts irq "${x.name}" is on line 0, which is also the timer. Its handler runs after each tick.`)
    irqs.push({ name: x.name, line: x.line, handler: x.handler })
  }
  const lines = new Set(irqs.map(i => i.line))
  if (timer !== undefined) lines.add(0)
  // The keyboard driver (model: interrupt) owns its line: the generated handler runs first.
  const keyboardLine = extra.keyboard ? extra.keyboard.irq : null
  if (keyboardLine !== null) {
    lines.add(keyboardLine)
    if (keyboardLine === 0 && timer !== undefined) errors.push('the keyboard irq cannot be line 0, which the timer uses.')
  }
  return { enabled: true, errors, notes, controller, hz, exceptions, irqs, keyboardLine, lines: [...lines].sort((a, b) => a - b), enableAtBoot: timer !== undefined || irqs.length > 0 || keyboardLine !== null }
}

function stubs() {
  const out = []
  for (let v = 0; v < IDT_VECTORS; v++) {
    out.push(`isr_stub_${v}:`)
    if (!ERROR_CODE_VECTORS.has(v)) out.push('    push 0')
    out.push(`    push ${v}`, '    jmp isr_common')
  }
  out.push('', '.section .rodata', '.align 8', '.global isr_table', 'isr_table:')
  for (let v = 0; v < IDT_VECTORS; v++) out.push(`    .quad isr_stub_${v}`)
  return out.join('\n')
}

export const GDT_RS = String.raw`//! GDT and TSS (generated). Replaces the boot GDT so a double fault runs on its own stack.

#![allow(dead_code)]

use core::arch::asm;
use core::mem::size_of;
use core::ptr::{addr_of, addr_of_mut};

const DOUBLE_FAULT_STACK: usize = 16 * 1024;

#[repr(C, packed)]
struct Tss {
    reserved0: u32,
    rsp: [u64; 3],
    reserved1: u64,
    ist: [u64; 7],
    reserved2: u64,
    reserved3: u16,
    iomap_base: u16,
}

#[repr(align(16))]
struct Stack([u8; DOUBLE_FAULT_STACK]);

static mut TSS: Tss = Tss { reserved0: 0, rsp: [0; 3], reserved1: 0, ist: [0; 7], reserved2: 0, reserved3: 0, iomap_base: size_of::<Tss>() as u16 };
static mut DOUBLE_FAULT_STACK_MEM: Stack = Stack([0; DOUBLE_FAULT_STACK]);
static mut GDT: [u64; @@GDT_LEN@@] = [@@GDT_INIT@@];

#[repr(C, packed)]
struct Pointer {
    limit: u16,
    base: u64,
}

/// Selector of the kernel code segment.
pub const KERNEL_CODE: u16 = 0x08;
/// Selector of the kernel data segment.
pub const KERNEL_DATA: u16 = 0x10;
/// IST slot (1 based) used by the double fault handler.
pub const DOUBLE_FAULT_IST: u8 = 1;
@@USER_SELECTORS@@
/// Where the CPU finds the kernel stack to use when an interrupt arrives from ring 3 (TSS.rsp0).
pub fn rsp0_ptr() -> *mut u64 {
    unsafe { addr_of_mut!(TSS.rsp).cast::<u64>() }
}

pub fn init() {
    unsafe {
        let stack_top = addr_of!(DOUBLE_FAULT_STACK_MEM) as u64 + DOUBLE_FAULT_STACK as u64;
        addr_of_mut!(TSS.ist).cast::<u64>().write_unaligned(stack_top);

        let base = addr_of!(TSS) as u64;
        let limit = size_of::<Tss>() as u64 - 1;
        let low = (limit & 0xFFFF) | ((base & 0xFF_FFFF) << 16) | (0x89u64 << 40) | (((limit >> 16) & 0xF) << 48) | (((base >> 24) & 0xFF) << 56);
        let gdt = addr_of_mut!(GDT).cast::<u64>();
        gdt.add(@@TSS_INDEX@@).write(low);
        gdt.add(@@TSS_INDEX@@ + 1).write(base >> 32);

        let pointer = Pointer { limit: (size_of::<[u64; @@GDT_LEN@@]>() - 1) as u16, base: addr_of!(GDT) as u64 };
        asm!("lgdt [{}]", in(reg) &pointer, options(readonly, nostack, preserves_flags));
        // Reload CS with a far return, then the data segment registers, then the task register.
        asm!(
            "push {code}",
            "lea {tmp}, [rip + 2f]",
            "push {tmp}",
            "retfq",
            "2:",
            "mov ax, {data}",
            "mov ds, ax",
            "mov es, ax",
            "mov ss, ax",
            "xor ax, ax",
            "mov fs, ax",
            "mov gs, ax",
            code = const KERNEL_CODE as u64,
            data = const KERNEL_DATA,
            tmp = lateout(reg) _,
            out("ax") _,
        );
        asm!("ltr ax", in("ax") @@TSS_SELECTOR@@u16, options(nostack, preserves_flags));
    }
}
`

export const TIME_RS = String.raw`//! Timer (generated): the PIT drives a tick counter at @@HZ@@ ticks per second.

#![allow(dead_code)]

use crate::platform::outb;
use core::arch::asm;
use core::sync::atomic::{AtomicU64, Ordering};

/// Ticks per second.
pub const HZ: u32 = @@HZ@@;

static TICKS: AtomicU64 = AtomicU64::new(0);

/// Programs PIT channel 0 for HZ ticks per second.
pub fn init() {
    let divisor = (@@PIT_HZ@@u32 / HZ) as u16;
    unsafe {
        outb(0x43, 0x36);
        outb(0x40, (divisor & 0xFF) as u8);
        outb(0x40, (divisor >> 8) as u8);
    }
}

/// Called from the timer interrupt.
pub fn tick() {
    TICKS.fetch_add(1, Ordering::Relaxed);
}

/// Ticks since the timer started.
pub fn ticks() -> u64 {
    TICKS.load(Ordering::Relaxed)
}

/// Milliseconds since the timer started (rounded down).
pub fn millis() -> u64 {
    ticks() * 1000 / HZ as u64
}

/// Sleeps the CPU until n more ticks have passed. Interrupts must be enabled.
pub fn wait_ticks(n: u64) {
    let end = ticks() + n;
    while ticks() < end {
        unsafe { asm!("hlt", options(nomem, nostack)) }
    }
}
`

export const IDT_RS = String.raw`//! IDT, exception and IRQ dispatch, and the 8259 PIC (generated from os:interrupts).
//!
//! Vectors 0 to 31 are CPU exceptions and vectors 32 to 47 are the 16 PIC lines (remapped). Handlers you
//! reference from os:interrupts are called from here. An exception without a handler prints a message and
//! halts (breakpoint and debug just return).

#![allow(dead_code)]

use crate::gdt::{DOUBLE_FAULT_IST, KERNEL_CODE};
use crate::platform::{halt, inb, outb};
use core::arch::{asm, global_asm};
use core::mem::size_of;
use core::ptr::{addr_of, addr_of_mut};

/// What the CPU and the stubs pushed. The fields are in memory order, lowest address first.
#[repr(C)]
pub struct ExceptionFrame {
    pub r15: u64, pub r14: u64, pub r13: u64, pub r12: u64, pub r11: u64, pub r10: u64, pub r9: u64, pub r8: u64,
    pub rdi: u64, pub rsi: u64, pub rbp: u64, pub rbx: u64, pub rdx: u64, pub rcx: u64, pub rax: u64,
    pub vector: u64,
    pub error_code: u64,
    pub rip: u64, pub cs: u64, pub rflags: u64, pub rsp: u64, pub ss: u64,
}

global_asm!(r#"
.text
isr_common:
    push rax
    push rcx
    push rdx
    push rbx
    push rbp
    push rsi
    push rdi
    push r8
    push r9
    push r10
    push r11
    push r12
    push r13
    push r14
    push r15
    mov rdi, rsp
    cld
    call interrupt_dispatch
    pop r15
    pop r14
    pop r13
    pop r12
    pop r11
    pop r10
    pop r9
    pop r8
    pop rdi
    pop rsi
    pop rbp
    pop rbx
    pop rdx
    pop rcx
    pop rax
    add rsp, 16
    iretq

@@STUBS@@
"#);

extern "C" {
    static isr_table: [usize; @@VECTORS@@];
}

#[repr(C)]
#[derive(Clone, Copy)]
struct Gate {
    offset_low: u16,
    selector: u16,
    ist: u8,
    type_attr: u8,
    offset_mid: u16,
    offset_high: u32,
    zero: u32,
}

const MISSING: Gate = Gate { offset_low: 0, selector: 0, ist: 0, type_attr: 0, offset_mid: 0, offset_high: 0, zero: 0 };
static mut IDT: [Gate; 256] = [MISSING; 256];

#[repr(C, packed)]
struct Pointer {
    limit: u16,
    base: u64,
}

const EXCEPTION_NAMES: [&str; 32] = [@@NAMES@@];

/// Interrupt vector of PIC line 0.
pub const PIC_OFFSET: u8 = 32;
const PIC1_MASK: u8 = @@PIC1_MASK@@;
const PIC2_MASK: u8 = @@PIC2_MASK@@;

fn set_gate(vector: usize, handler: usize, ist: u8) {
    let gate = Gate {
        offset_low: handler as u16,
        selector: KERNEL_CODE,
        ist,
        type_attr: 0x8E,
        offset_mid: (handler >> 16) as u16,
        offset_high: (handler >> 32) as u32,
        zero: 0,
    };
    unsafe { addr_of_mut!(IDT).cast::<Gate>().add(vector).write(gate) }
}

fn io_wait() {
    unsafe { outb(0x80, 0) }
}

fn pic_init() {
    unsafe {
        outb(0x20, 0x11); io_wait();
        outb(0xA0, 0x11); io_wait();
        outb(0x21, PIC_OFFSET); io_wait();
        outb(0xA1, PIC_OFFSET + 8); io_wait();
        outb(0x21, 4); io_wait();
        outb(0xA1, 2); io_wait();
        outb(0x21, 1); io_wait();
        outb(0xA1, 1); io_wait();
        outb(0x21, PIC1_MASK);
        outb(0xA1, PIC2_MASK);
    }
}

fn eoi(line: u8) {
    unsafe {
        if line >= 8 {
            outb(0xA0, 0x20);
        }
        outb(0x20, 0x20);
    }
}

/// Builds the IDT, loads it, and remaps and masks the PIC. Interrupts stay disabled until enable().
pub fn init() {
    for vector in 0..@@VECTORS@@ {
        let ist = if vector == 8 { DOUBLE_FAULT_IST } else { 0 };
        set_gate(vector, unsafe { isr_table[vector] }, ist);
    }
    let pointer = Pointer { limit: (size_of::<[Gate; 256]>() - 1) as u16, base: addr_of!(IDT) as u64 };
    unsafe { asm!("lidt [{}]", in(reg) &pointer, options(readonly, nostack, preserves_flags)) }
    pic_init();
}

/// Turns interrupts on.
pub fn enable() {
    unsafe { asm!("sti", options(nomem, nostack)) }
}

/// Turns interrupts off.
pub fn disable() {
    unsafe { asm!("cli", options(nomem, nostack)) }
}

fn irq_in_service(line: u8) -> bool {
    unsafe {
        if line >= 8 {
            outb(0xA0, 0x0B);
            inb(0xA0) & (1 << (line - 8)) != 0
        } else {
            outb(0x20, 0x0B);
            inb(0x20) & (1 << line) != 0
        }
    }
}

fn irq(line: u8) {
    // A spurious IRQ 7 or 15 is not in service and must not be acknowledged (15 still needs the master EOI).
    if (line == 7 || line == 15) && !irq_in_service(line) {
        if line == 15 {
            unsafe { outb(0x20, 0x20) }
        }
        return;
    }
@@TICK@@    match line {
@@IRQ_ARMS@@        _ => {}
    }
    eoi(line);
@@SCHED@@}

fn default_exception(frame: &mut ExceptionFrame) {
    let vector = frame.vector as usize;
    let name = EXCEPTION_NAMES.get(vector).copied().unwrap_or("unknown");
    kprintln!("exception: {} (vector {}) error {:#x} at {:#x}", name, vector, frame.error_code, frame.rip);
    if vector == 14 {
        let cr2: u64;
        unsafe { asm!("mov {}, cr2", out(reg) cr2, options(nomem, nostack, preserves_flags)) }
        kprintln!("page fault address {:#x}", cr2);
    }
    if vector != 1 && vector != 3 {
        halt();
    }
}

#[no_mangle]
extern "C" fn interrupt_dispatch(frame: &mut ExceptionFrame) {
    let vector = frame.vector as usize;
    if vector < 32 {
@@USER_FAULT@@        match vector {
@@EXCEPTION_ARMS@@            _ => default_exception(frame),
        }
    } else {
        irq((vector - PIC_OFFSET as usize) as u8);
    }
}
`

export function interruptFiles(plan, ir) {
  const mask = lines => lines.reduce((m, l) => m | (1 << l), 0)
  const hasHigh = ir.lines.some(l => l >= 8)
  const master = mask(ir.lines.filter(l => l < 8)) | (hasHigh ? 1 << 2 : 0)
  const slave = mask(ir.lines.filter(l => l >= 8).map(l => l - 8))
  // One match arm per line: the keyboard driver first (if it owns the line), then your handlers in order.
  const calls = new Map()
  if (ir.keyboardLine !== null) calls.set(ir.keyboardLine, ['crate::keyboard::irq()'])
  for (const i of ir.irqs.filter(x => x.handler)) calls.set(i.line, [...(calls.get(i.line) ?? []), `${handlerPath(i.handler)}()`])
  const irqArms = [...calls.entries()].sort((a, b) => a[0] - b[0]).map(([line, list]) => list.length === 1 ? `        ${line} => ${list[0]},\n` : `        ${line} => {\n${list.map(c => `            ${c};\n`).join('')}        }\n`).join('')
  const excArms = ir.exceptions.filter(x => x.handler).map(x => `            ${x.vector} => ${handlerPath(x.handler)}(frame),\n`).join('')
  const files = new Map()
  const user = !!ir.userGdt
  files.set('src/gdt.rs', fill(GDT_RS, {
    GDT_LEN: user ? 7 : 5,
    GDT_INIT: user ? '0, 0x00209A0000000000, 0x0000920000000000, 0x0000F20000000000, 0x0020FA0000000000, 0, 0' : '0, 0x00209A0000000000, 0x0000920000000000, 0, 0',
    TSS_INDEX: user ? 5 : 3, TSS_SELECTOR: user ? '0x28' : '0x18',
    USER_SELECTORS: user ? '/// Selectors of the ring 3 segments (the low bits are the privilege level 3).\npub const USER_DATA: u16 = 0x1B;\npub const USER_CODE: u16 = 0x23;\n' : '',
  }))
  files.set('src/idt.rs', fill(IDT_RS, {
    STUBS: stubs(), VECTORS: IDT_VECTORS,
    NAMES: NAMES.map(n => JSON.stringify(n)).join(', '),
    PIC1_MASK: `0x${(~master & 0xFF).toString(16).toUpperCase().padStart(2, '0')}`,
    PIC2_MASK: `0x${(~slave & 0xFF).toString(16).toUpperCase().padStart(2, '0')}`,
    TICK: ir.hz ? '    if line == 0 {\n        crate::time::tick();\n    }\n' : '',
    SCHED: ir.schedulerTick ? '    // The scheduler runs after the acknowledgement, so a task switch cannot block the controller.\n    if line == 0 {\n        crate::scheduler::tick();\n    }\n' : '',
    IRQ_ARMS: irqArms, EXCEPTION_ARMS: excArms,
    USER_FAULT: ir.userFault ? '        // A fault in a user program stops that program, not the kernel.\n        if frame.cs & 3 == 3 {\n            crate::userland::fault(frame);\n        }\n' : '',
  }))
  if (ir.hz) files.set('src/time.rs', fill(TIME_RS, { HZ: ir.hz, PIT_HZ }))
  return files
}

// Memory and interrupts for the architectures built by bare.js (aarch64 and riscv64).
//   dtb.rs         a small flattened device tree reader (RAM and a few numbers)
//   memory.rs      the RAM from the device tree and a 4 KiB frame allocator (physical: bitmap | freelist)
//   heap.rs        a global allocator (heap.allocator: linked_list | bump), the same allocators as x86_64
//   interrupts.rs  the interrupt controller (GICv2 on aarch64, the PLIC on riscv64) and the dispatch of your irqs
//   time.rs        the timer: a tick counter at timer.hz (the ARM generic timer, or the SBI timer on riscv64)
//
// Page tables are generated only when os:memory declares paging or guard_pages (bare-paging.js). Without them
// aarch64 runs with the MMU off and riscv64 in bare mode, so every address is a physical address. Not generated
// yet (refused): physical: buddy, heap.allocator: slab, exception handlers declared in os:interrupts.
import { osNumber, MIB } from '../common/units.js'
import { fill } from './templates.js'
import { planBarePaging, pagingFile } from './bare-paging.js'
import { FRAMES_FREELIST, HEAP_COMMON_RS, HEAP_LINKED_LIST, HEAP_BUMP } from './memory.js'

const DEFAULT_SOURCE = { aarch64: 'generic', riscv64: 'sbi' }
const SOURCES = { aarch64: ['generic'], riscv64: ['sbi', 'clint'] }
const CONTROLLER = { aarch64: 'gic', riscv64: 'plic' }
const IRQ_RANGE = { aarch64: [16, 1019], riscv64: [1, 1023] }
export const TIMER_LINE = { aarch64: 30 }   // the EL1 physical timer, a private interrupt of the GIC

// ---- planning ----
export function planBareMemory(os, arch, errors, notes) {
  if (!os.memory) return { enabled: false }
  const d = os.memory.data ?? {}
  const physical = d.physical ?? 'bitmap'
  if (physical === 'buddy') errors.push('os:memory physical: buddy is not generated yet. Supported now: bitmap, freelist.')
  let heap = null
  if (d.heap !== undefined) {
    const h = d.heap
    const allocator = h.allocator ?? 'linked_list'
    if (allocator === 'slab') errors.push('os:memory heap allocator: slab is not generated yet. Supported now: linked_list, bump.')
    const start = h.start !== undefined ? osNumber(h.start) : 0n
    const initial = h.initial_size !== undefined ? osNumber(h.initial_size) : 1n * MIB
    const max = h.max_size !== undefined ? osNumber(h.max_size) : initial
    if (h.start !== undefined && start % 4096n !== 0n) errors.push('os:memory heap start must be page aligned.')
    if (max > 1024n * MIB) errors.push('os:memory heap max_size above 1 GiB is not supported.')
    heap = { allocator, start, initial, max, startDeclared: h.start !== undefined }
  }
  const paging = planBarePaging(d, arch, errors, notes)
  if (Array.isArray(d.regions) && d.regions.some(r => Array.isArray(r.flags))) notes.push('os:memory region flags (read, write, exec) are validated but not enforced: all of RAM is one read, write and execute mapping' + (paging.enabled ? '.' : ' (and there are no page tables unless os:memory declares paging or guard_pages).'))
  return { enabled: true, physical, heap, paging: paging.enabled, guard: paging.guard, higherHalf: paging.higherHalf, kernelMapping: paging.kernelMapping }
}

export function planBareInterrupts(os, arch, errors, notes, spec) {
  if (!os.interrupts) return { enabled: false }
  const d = os.interrupts.data ?? {}
  const controller = d.controller ?? CONTROLLER[arch]
  if (controller !== CONTROLLER[arch]) errors.push(`os:interrupts controller: ${controller} is not for ${arch}. Use ${CONTROLLER[arch]}.`)
  if (Array.isArray(d.exceptions) && d.exceptions.length) errors.push(`os:interrupts exceptions is not generated for ${arch} yet: a fault prints what it was and stops.`)
  let hz = null
  if (d.timer !== undefined) {
    const source = d.timer.source ?? DEFAULT_SOURCE[arch]
    if (!SOURCES[arch].includes(source)) errors.push(`os:interrupts timer source: ${source} is not generated for ${arch}. Supported now: ${SOURCES[arch].join(', ')}.`)
    hz = d.timer.hz
    if (hz === undefined) errors.push('os:interrupts timer needs hz: (ticks per second).')
    else if (!Number.isInteger(hz) || hz < 1 || hz > 100000) errors.push(`os:interrupts timer hz ${hz} must be a whole number from 1 to 100000.`)
  }
  const [lo, hi] = IRQ_RANGE[arch]
  const irqs = []
  for (const x of d.irqs ?? []) {
    if (typeof x.line === 'number' && (x.line < lo || x.line > hi)) errors.push(`os:interrupts irq "${x.name}" line ${x.line} must be from ${lo} to ${hi} on ${arch}${arch === 'aarch64' ? ' (16 to 31 are private interrupts, 32 and up are shared peripheral interrupts)' : ''}.`)
    if (hz !== null && TIMER_LINE[arch] === x.line) errors.push(`os:interrupts irq "${x.name}" uses line ${x.line}, which is the timer.`)
    irqs.push({ name: x.name, line: x.line, handler: x.handler })
  }
  return { enabled: true, controller, hz, irqs, enableAtBoot: hz !== null || irqs.length > 0 }
}

// ---- dtb.rs ----
export const DTB_RS = String.raw`//! A small flattened device tree reader (generated). The QEMU virt machine describes its RAM and clocks in
//! a device tree; this finds them. Addresses are physical (read before any page tables exist).

#![allow(dead_code)]

use core::ptr::read_unaligned;

const MAGIC: u32 = 0xD00D_FEED;

#[derive(Clone, Copy)]
pub struct Fdt {
    base: usize,
    total: usize,
    structs: usize,
    structs_size: usize,
    strings: usize,
}

unsafe fn be32(address: usize) -> u32 {
    u32::from_be(read_unaligned(address as *const u32))
}

const fn align4(value: usize) -> usize {
    (value + 3) & !3
}

unsafe fn c_str<'a>(address: usize) -> &'a str {
    let mut len = 0;
    while *((address + len) as *const u8) != 0 && len < 256 {
        len += 1;
    }
    core::str::from_utf8(core::slice::from_raw_parts(address as *const u8, len)).unwrap_or("")
}

/// Checks for a device tree at the address and returns a reader for it.
pub fn parse(address: usize) -> Option<Fdt> {
    if address == 0 || address % 4 != 0 {
        return None;
    }
    unsafe {
        if be32(address) != MAGIC {
            return None;
        }
        let total = be32(address + 4) as usize;
        if total < 40 || total > 16 * 1024 * 1024 {
            return None;
        }
        Some(Fdt {
            base: address,
            total,
            structs: address + be32(address + 8) as usize,
            strings: address + be32(address + 12) as usize,
            structs_size: be32(address + 36) as usize,
        })
    }
}

impl Fdt {
    /// The address and length of the device tree itself.
    pub fn range(&self) -> (usize, usize) {
        (self.base, self.total)
    }

    // Calls visit(depth, node name, property name, data address, data length) for every property.
    fn walk(&self, mut visit: impl FnMut(usize, &str, &str, usize, usize) -> bool) {
        let end = self.structs + self.structs_size;
        let mut at = self.structs;
        let mut depth = 0usize;
        let mut names = [""; 8];
        unsafe {
            while at + 4 <= end {
                let token = be32(at);
                at += 4;
                match token {
                    1 => {
                        let name = c_str(at);
                        at = align4(at + name.len() + 1);
                        depth += 1;
                        if depth <= names.len() {
                            names[depth - 1] = name;
                        }
                    }
                    2 => depth = depth.saturating_sub(1),
                    3 => {
                        let length = be32(at) as usize;
                        let name = c_str(self.strings + be32(at + 4) as usize);
                        let data = at + 8;
                        at = align4(data + length);
                        let node = if depth >= 1 && depth <= names.len() { names[depth - 1] } else { "" };
                        if visit(depth, node, name, data, length) {
                            return;
                        }
                    }
                    4 => {}
                    _ => return,
                }
            }
        }
    }

    /// The base and size of the first memory node (device_type "memory").
    pub fn memory(&self) -> Option<(u64, u64)> {
        let (mut address_cells, mut size_cells) = (2usize, 1usize);
        let mut found = None;
        self.walk(|depth, node, name, data, length| {
            if depth == 1 {
                unsafe {
                    if name == "#address-cells" {
                        address_cells = be32(data) as usize;
                    } else if name == "#size-cells" {
                        size_cells = be32(data) as usize;
                    }
                }
            }
            if depth == 2 && node.starts_with("memory") && name == "reg" && length >= (address_cells + size_cells) * 4 {
                let cells = |from: usize, count: usize| -> u64 {
                    let mut value = 0u64;
                    for i in 0..count {
                        value = (value << 32) | unsafe { be32(data + (from + i) * 4) } as u64;
                    }
                    value
                };
                found = Some((cells(0, address_cells), cells(address_cells, size_cells)));
                return true;
            }
            false
        });
        found
    }

    /// The first property with this name anywhere in the tree, read as one 32 bit number.
    pub fn property_u32(&self, wanted: &str) -> Option<u32> {
        let mut found = None;
        self.walk(|_, _, name, data, length| {
            if name == wanted && length >= 4 {
                found = Some(unsafe { be32(data) });
                return true;
            }
            false
        });
        found
    }
}
`

// ---- memory.rs ----
const MEMORY_RS = String.raw`//! Physical memory (generated from os:memory): the RAM the device tree describes and a 4 KiB frame allocator
//! (@@KIND@@). Nothing below the end of the kernel image is handed out (firmware, the device tree and the
//! kernel live there), and neither is the heap region.
//!
//! The RAM comes from the device tree when the machine passes one (riscv64 does; QEMU gives an aarch64 ELF
//! kernel none), else from the size os:run declares for the emulator (@@FALLBACK_NOTE@@).

#![allow(dead_code)]

use crate::boot;
use core::ptr::addr_of;

pub const FRAME_SIZE: u64 = 4096;
/// Every physical address can be used: the page tables, when there are any, map RAM one to one.
pub const MAPPED_LIMIT: u64 = u64::MAX;
/// The most frames the allocator tracks: 1 Mi frames, 4 GiB of RAM. More RAM than that is left unused.
const MAX_FRAMES: usize = 1 << 20;
const MAX_REGIONS: usize = 4;
/// Where RAM starts on this machine, and its size according to os:run ram (the default is 128 MiB).
const RAM_FALLBACK_BASE: u64 = @@RAM_BASE@@;
const RAM_FALLBACK_SIZE: u64 = @@RAM_SIZE@@;

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Kind {
    Usable,
    Reserved,
}

#[derive(Clone, Copy)]
pub struct Region {
    pub base: u64,
    pub length: u64,
    pub kind: Kind,
}

static mut REGIONS: [Region; MAX_REGIONS] = [Region { base: 0, length: 0, kind: Kind::Reserved }; MAX_REGIONS];
static mut REGION_COUNT: usize = 0;
static mut FREE_FRAMES: usize = 0;
static mut TOTAL_FRAMES: usize = 0;
static mut RAM_BASE: u64 = 0;

/// The memory map: here the RAM the device tree describes.
pub fn regions() -> &'static [Region] {
    unsafe { core::slice::from_raw_parts(addr_of!(REGIONS).cast::<Region>(), core::ptr::read(addr_of!(REGION_COUNT))) }
}

/// Usable RAM in bytes.
pub fn usable_bytes() -> u64 {
    regions().iter().filter(|r| r.kind == Kind::Usable).map(|r| r.length).sum()
}

pub fn free_frames() -> usize {
    unsafe { core::ptr::read(addr_of!(FREE_FRAMES)) }
}

/// Frames the allocator manages (RAM above the kernel image and the heap).
pub fn total_frames() -> usize {
    unsafe { core::ptr::read(addr_of!(TOTAL_FRAMES)) }
}

pub const fn align_up(value: u64, align: u64) -> u64 {
    (value + align - 1) & !(align - 1)
}

fn push_region(base: u64, length: u64, kind: Kind) {
    unsafe {
        let count = core::ptr::read(addr_of!(REGION_COUNT));
        if count < MAX_REGIONS {
            core::ptr::addr_of_mut!(REGIONS).cast::<Region>().add(count).write(Region { base, length, kind });
            core::ptr::write(core::ptr::addr_of_mut!(REGION_COUNT), count + 1);
        }
    }
}

/// Ranges the frame allocator must never hand out.
struct Reserved {
    list: [(u64, u64); 8],
    count: usize,
}

impl Reserved {
    fn add(&mut self, start: u64, end: u64) {
        if self.count < self.list.len() && end > start {
            self.list[self.count] = (start & !(FRAME_SIZE - 1), align_up(end, FRAME_SIZE));
            self.count += 1;
        }
    }
    fn contains(&self, frame: u64) -> bool {
        self.list[..self.count].iter().any(|&(s, e)| frame >= s && frame < e)
    }
}

/// Finds the device tree (the boot code's pointer, else where this machine keeps it), reads the RAM from it
/// and builds the frame allocator.
pub fn init() -> Result<(), &'static str> {
    let fdt = crate::dtb::parse(boot::dtb_addr());
    let (base, size) = match fdt {
        Some(fdt) => fdt.memory().ok_or("the device tree describes no memory")?,
        None => (RAM_FALLBACK_BASE, RAM_FALLBACK_SIZE),
    };
    unsafe { core::ptr::write(core::ptr::addr_of_mut!(RAM_BASE), base) };
    push_region(base, size, Kind::Usable);
    let (kernel_start, kernel_end) = boot::kernel_range();
    if (kernel_start as u64) < base || kernel_end as u64 > base + size {
        return Err("the kernel image is not inside RAM (does os:run ram match the machine?)");
    }
    let mut reserved = Reserved { list: [(0, 0); 8], count: 0 };
    reserved.add(base, kernel_end as u64);
    if let Some(fdt) = fdt {
        let (dtb, dtb_size) = fdt.range();
        reserved.add(dtb as u64, (dtb + dtb_size) as u64);
    }
@@RESERVE_EXTRA@@    frames_init(&reserved)
}

@@FRAMES@@
`

const FRAMES_BITMAP_BARE = String.raw`// One bit per frame counted from the start of RAM: 1 means free. Zero initialised, so it lives in .bss.
static mut BITMAP: [u64; MAX_FRAMES / 64] = [0; MAX_FRAMES / 64];
static mut HINT: usize = 0;

fn bitmap() -> *mut u64 {
    core::ptr::addr_of_mut!(BITMAP).cast::<u64>()
}

fn ram_base() -> u64 {
    unsafe { core::ptr::read(addr_of!(RAM_BASE)) }
}

fn frames_init(reserved: &Reserved) -> Result<(), &'static str> {
    let (mut free, mut total) = (0usize, 0usize);
    let base = ram_base();
    for region in regions().iter().filter(|r| r.kind == Kind::Usable) {
        let mut frame = align_up(region.base, FRAME_SIZE);
        let end = (region.base + region.length) & !(FRAME_SIZE - 1);
        while frame + FRAME_SIZE <= end {
            let index = ((frame - base) / FRAME_SIZE) as usize;
            if index >= MAX_FRAMES {
                break;
            }
            if !reserved.contains(frame) {
                unsafe { *bitmap().add(index / 64) |= 1u64 << (index % 64) };
                free += 1;
                total += 1;
            }
            frame += FRAME_SIZE;
        }
    }
    unsafe {
        core::ptr::write(core::ptr::addr_of_mut!(FREE_FRAMES), free);
        core::ptr::write(core::ptr::addr_of_mut!(TOTAL_FRAMES), total);
    }
    if total == 0 {
        return Err("no usable memory above the kernel image");
    }
    Ok(())
}

/// Takes one free 4 KiB frame (its physical address), or None when memory is used up.
pub fn alloc_frame() -> Option<u64> {
    crate::platform::without_interrupts(|| unsafe {
        let words = MAX_FRAMES / 64;
        let start = core::ptr::read(addr_of!(HINT));
        for step in 0..words {
            let word = (start + step) % words;
            let bits = *bitmap().add(word);
            if bits != 0 {
                let bit = bits.trailing_zeros() as usize;
                *bitmap().add(word) &= !(1u64 << bit);
                core::ptr::write(core::ptr::addr_of_mut!(HINT), word);
                *core::ptr::addr_of_mut!(FREE_FRAMES) -= 1;
                return Some(ram_base() + ((word * 64 + bit) as u64) * FRAME_SIZE);
            }
        }
        None
    })
}

/// Gives a frame back. Freeing a frame twice is ignored. Only free frames you got from alloc_frame: a frame
/// the allocator never managed (the kernel image, say) cannot be told apart and would join the free pool.
pub fn free_frame(address: u64) {
    let base = ram_base();
    if address < base || address % FRAME_SIZE != 0 {
        return;
    }
    let index = ((address - base) / FRAME_SIZE) as usize;
    if index >= MAX_FRAMES {
        return;
    }
    crate::platform::without_interrupts(|| unsafe {
        let mask = 1u64 << (index % 64);
        let word = bitmap().add(index / 64);
        if *word & mask == 0 {
            *word |= mask;
            *core::ptr::addr_of_mut!(FREE_FRAMES) += 1;
        }
    })
}
`

// ---- interrupts.rs and time.rs ----
const AARCH64_INTERRUPTS = String.raw`//! Interrupts (generated from os:interrupts): the GICv2 of the QEMU virt machine. The CPU takes an interrupt
//! through the exception vectors (boot.rs saves the registers and calls irq()).
//! Interrupt numbers are GIC ids: 16 to 31 are private to the core (the timer is 30), 32 and up are shared
//! peripherals (the PL011 serial port is 33).

#![allow(dead_code, unused_imports)]

use crate::platform::{read32, write32, write8};

const GICD: usize = 0x0800_0000;
const GICC: usize = 0x0801_0000;

pub fn init() {
    unsafe {
        write32(GICD, 0);
        write32(GICC + 0x04, 0xFF);   // priority mask: let everything through
        write32(GICC, 1);
        write32(GICD, 1);
    }
@@ENABLE@@}

/// Turns one interrupt on (priority, target core 0, enable bit).
pub fn enable_irq(id: u32) {
    let id = id as usize;
    unsafe {
        write8(GICD + 0x400 + id, 0x80);
        if id >= 32 {
            write8(GICD + 0x800 + id, 0x01);
        }
        write32(GICD + 0x100 + 4 * (id / 32), 1 << (id % 32));
    }
}

/// Turns one interrupt off.
pub fn disable_irq(id: u32) {
    let id = id as usize;
    unsafe { write32(GICD + 0x180 + 4 * (id / 32), 1 << (id % 32)) };
}

/// Called from the IRQ exception vector: takes the interrupt, runs its handler, and ends it.
pub fn irq() {
    let iar = unsafe { read32(GICC + 0x0C) };
    let id = iar & 0x3FF;
    if id >= 1020 {
        return;   // spurious
    }
    // End the interrupt before running the handler: IRQs stay masked while it runs, and a handler that
    // switches tasks (the scheduler does, on the timer tick) does not return to this point for a while.
    unsafe { write32(GICC + 0x10, iar) };
    match id {
@@ARMS@@        _ => {}
    }
}
`

const RISCV64_INTERRUPTS = String.raw`//! Interrupts (generated from os:interrupts): the PLIC of the QEMU virt machine for devices, and the supervisor
//! timer interrupt for the tick. boot.rs saves the registers and calls dispatch() for every interrupt.
//! Interrupt numbers of irqs are PLIC sources (the NS16550 serial port is 10).

#![allow(dead_code, unused_imports)]

use crate::platform::{read32, write32};
use core::arch::asm;

const PLIC: usize = 0x0C00_0000;

// The PLIC has a context per hart and privilege level: supervisor mode of hart h is context 2h + 1.
fn context() -> usize {
    2 * crate::boot::hart_id() + 1
}

pub fn init() {
    unsafe {
        write32(PLIC + 0x20_0000 + 0x1000 * context(), 0);   // threshold: let everything through
@@ENABLE_EXTERNAL@@    }
}

/// Turns one device interrupt on (priority 1 and the enable bit for this hart).
pub fn enable_irq(source: u32) {
    let source = source as usize;
    unsafe {
        write32(PLIC + 4 * source, 1);
        let enable = PLIC + 0x2000 + 0x80 * context() + 4 * (source / 32);
        write32(enable, read32(enable) | (1 << (source % 32)));
    }
}

/// Turns one device interrupt off.
pub fn disable_irq(source: u32) {
    let source = source as usize;
    unsafe {
        let enable = PLIC + 0x2000 + 0x80 * context() + 4 * (source / 32);
        write32(enable, read32(enable) & !(1 << (source % 32)));
    }
}

fn external() {
    let claim_address = PLIC + 0x20_0004 + 0x1000 * context();
    let source = unsafe { read32(claim_address) };
    if source == 0 {
        return;
    }
    match source {
@@ARMS@@        _ => {}
    }
    unsafe { write32(claim_address, source) };
}

/// Runs the handler for a supervisor interrupt (the cause without its top bit). Returns false when nothing
/// here handles it.
pub fn dispatch(cause: usize) -> bool {
    match cause {
@@TIMER_ARM@@        9 => {
            external();
            true
        }
        _ => false,
    }
}
`

const AARCH64_TIME = String.raw`//! Timer (generated): the ARM generic timer (the EL1 physical timer, interrupt 30) drives a tick counter at
//! @@HZ@@ ticks per second.

#![allow(dead_code)]

use core::arch::asm;
use core::sync::atomic::{AtomicU64, Ordering};

/// Ticks per second.
pub const HZ: u32 = @@HZ@@;

static TICKS: AtomicU64 = AtomicU64::new(0);
static INTERVAL: AtomicU64 = AtomicU64::new(0);

fn arm(interval: u64) {
    unsafe {
        asm!("msr cntp_tval_el0, {}", in(reg) interval, options(nomem, nostack));
        asm!("msr cntp_ctl_el0, {}", in(reg) 1u64, options(nomem, nostack));
    }
}

/// Programs the timer for HZ ticks per second and enables its interrupt.
pub fn init() {
    let frequency: u64;
    unsafe { asm!("mrs {}, cntfrq_el0", out(reg) frequency, options(nomem, nostack)) };
    let interval = frequency / HZ as u64;
    INTERVAL.store(interval, Ordering::Relaxed);
    arm(interval);
    crate::interrupts::enable_irq(30);
}

/// Called from the timer interrupt.
pub fn tick() {
    TICKS.fetch_add(1, Ordering::Relaxed);
    arm(INTERVAL.load(Ordering::Relaxed));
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
        unsafe { asm!("wfi", options(nomem, nostack)) }
    }
}
`

const RISCV64_TIME = String.raw`//! Timer (generated): the supervisor timer, set through the SBI that OpenSBI provides, drives a tick counter at
//! @@HZ@@ ticks per second. The clock frequency comes from the device tree (timebase-frequency).

#![allow(dead_code)]

use core::arch::asm;
use core::sync::atomic::{AtomicU64, Ordering};

/// Ticks per second.
pub const HZ: u32 = @@HZ@@;

static TICKS: AtomicU64 = AtomicU64::new(0);
static INTERVAL: AtomicU64 = AtomicU64::new(0);
static NEXT: AtomicU64 = AtomicU64::new(0);

fn now() -> u64 {
    let time: u64;
    unsafe { asm!("csrr {}, time", out(reg) time, options(nomem, nostack)) };
    time
}

// SBI TIME extension, set_timer: the timer interrupt fires when the clock reaches the value.
fn set_timer(at: u64) {
    unsafe {
        asm!("ecall", inlateout("a0") at => _, lateout("a1") _, in("a6") 0usize, in("a7") 0x5449_4D45usize, options(nostack));
    }
}

/// Programs the timer for HZ ticks per second and enables the timer interrupt.
pub fn init() {
    let frequency = crate::dtb::parse(crate::boot::dtb_addr()).and_then(|f| f.property_u32("timebase-frequency")).unwrap_or(10_000_000) as u64;
    let interval = frequency / HZ as u64;
    INTERVAL.store(interval, Ordering::Relaxed);
    let next = now() + interval;
    NEXT.store(next, Ordering::Relaxed);
    set_timer(next);
    unsafe { asm!("csrs sie, {}", in(reg) 1usize << 5, options(nomem, nostack)) };
}

/// Called from the timer interrupt.
pub fn tick() {
    TICKS.fetch_add(1, Ordering::Relaxed);
    let interval = INTERVAL.load(Ordering::Relaxed);
    let mut next = NEXT.load(Ordering::Relaxed) + interval;
    let current = now();
    if next <= current {
        next = current + interval;
    }
    NEXT.store(next, Ordering::Relaxed);
    set_timer(next);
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
        unsafe { asm!("wfi", options(nomem, nostack)) }
    }
}
`

const handlerPath = ref => `crate::${ref}`

// ---- the files ----
export function systemFiles(plan) {
  const files = new Map()
  const arch = plan.arch
  const mem = plan.memoryPlan
  const ir = plan.interrupts
  if (plan.needsDtb) files.set('src/dtb.rs', DTB_RS)
  if (mem.enabled) {
    const reserveExtra = mem.heap ? `    let (heap_start, heap_end) = crate::heap::planned_range();\n    reserved.add(heap_start, heap_end${mem.guard ? ' + FRAME_SIZE' : ''});\n` : ''
    const userReserve = mem.userland ? '    reserved.add(crate::userland::USER_BASE, crate::userland::USER_END);\n' : ''
    files.set('src/memory.rs', fill(MEMORY_RS, {
      KIND: mem.physical === 'freelist' ? 'free list' : 'bitmap',
      RAM_BASE: `0x${plan.spec.ramBase.toString(16)}`,
      RAM_SIZE: String(plan.ramSize),
      FALLBACK_NOTE: `${Number(plan.ramSize / MIB)} MiB here`,
      RESERVE_EXTRA: reserveExtra + userReserve,
      FRAMES: mem.physical === 'freelist' ? FRAMES_FREELIST : FRAMES_BITMAP_BARE,
    }))
    if (mem.heap) {
      const h = mem.heap
      const size = n => (n % MIB === 0n ? `${n / MIB} MiB` : `${n / 1024n} KiB`)
      files.set('src/heap.rs', fill(HEAP_COMMON_RS, {
        KIND: h.allocator, INITIAL: Number(h.initial), MAX: Number(h.max), START: h.startDeclared ? `0x${h.start.toString(16)}` : '0',
        USER_CHECK: mem.userland ? '    if start < crate::userland::USER_END && end > crate::userland::USER_BASE {\n        return Err("the heap region overlaps the user program region (64 MiB to 68 MiB above the start of RAM)");\n    }\n' : '',
        SIZES: `${size(h.initial)} at boot, growing to at most ${size(h.max)}.`,
        ALLOCATOR: h.allocator === 'bump' ? HEAP_BUMP : HEAP_LINKED_LIST,
      }))
    }
  }
  if (mem.paging) files.set('src/paging.rs', pagingFile(arch, mem))
  if (ir.enabled) {
    const arms = ir.irqs.map(i => `        ${i.line} => ${handlerPath(i.handler)}(),\n`).join('')
    if (arch === 'aarch64') {
      const lines = ir.irqs.map(i => `    enable_irq(${i.line});\n`).join('')
      files.set('src/interrupts.rs', fill(AARCH64_INTERRUPTS, {
        ENABLE: lines,
        ARMS: (ir.hz ? `        30 => {\n            crate::time::tick();\n${plan.scheduler.tickFromTimer ? '            crate::scheduler::tick();\n' : ''}        }\n` : '') + arms,
      }))
    } else {
      const lines = ir.irqs.map(i => `        enable_irq(${i.line});\n`).join('')
      files.set('src/interrupts.rs', fill(RISCV64_INTERRUPTS, {
        ENABLE_EXTERNAL: lines + (ir.irqs.length ? '        asm!("csrs sie, {}", in(reg) 1usize << 9, options(nomem, nostack));\n' : ''),
        ARMS: arms,
        TIMER_ARM: ir.hz ? `        5 => {\n            crate::time::tick();\n${plan.scheduler.tickFromTimer ? '            crate::scheduler::tick();\n' : ''}            true\n        }\n` : '',
      }))
    }
    if (ir.hz) files.set('src/time.rs', fill(arch === 'aarch64' ? AARCH64_TIME : RISCV64_TIME, { HZ: ir.hz }))
  }
  return files
}

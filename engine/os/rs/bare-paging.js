// Page tables for the architectures built by bare.js (aarch64 and riscv64).
//
//   paging.rs   one module per architecture with the same API as the x86_64 paging.rs
//               init()          builds identity page tables, turns the MMU on, then unmaps the guard pages
//               translate()     virtual address -> physical address, or None
//               map_page()      maps one 4 KiB page          unmap_page()   removes one
//               protect()       changes the permissions of one mapped page
//               stack_guard()   the page below the boot stack (guard_pages: true)
//               enabled()       true once init() has run
//
// What is mapped (identity, virtual address = physical address):
//   aarch64   4 KiB granule, 39 bit addresses, three levels. The first GiB is device memory (the GIC, the
//             UART and the other virt machine devices). RAM is normal cacheable memory in 2 MiB blocks.
//   riscv64   Sv39. The first two GiB are device memory (1 GiB pages). RAM is readable and writable in
//             2 MiB pages.
// The kernel image is mapped page by page with W^X: .text is read and execute, .rodata is read only, and every
// other page of RAM (data, bss, the stack, the heap, the frames) is read and write and never executed.
// protect() changes the permissions of one page.
// A 2 MiB page is split into 512 pages of 4 KiB the first time a single page in it is changed.
//
// guard_pages: the page below the boot stack, and the page after the heap, are unmapped. Touching either one
// ends in the architecture's page fault, which the exception handler prints with the faulting address.
import { fill } from './templates.js'
import { HIGHER_OFFSET } from './bare-higher.js'

// What each architecture can address with the tables generated here.
export const PAGING = {
  aarch64: { devices: 0x4000_0000n, windowStart: 0x4000_0000n, windowEnd: 0x1_4000_0000n, levels: 3, name: 'a 39 bit address space with a 4 KiB granule' },
  riscv64: { devices: 0x8000_0000n, windowStart: 0x8000_0000n, windowEnd: 0x1_8000_0000n, levels: 3, name: 'Sv39' },
}

/** What os:memory asks for: the MMU is turned on when paging or guard_pages is declared. */
export function planBarePaging(d, arch, errors, notes) {
  const spec = PAGING[arch]
  const guard = d.guard_pages === true
  const declared = d.paging !== undefined && d.paging !== null && d.paging !== false
  if (!guard && !declared) return { enabled: false, guard: false, higherHalf: false }
  const p = typeof d.paging === 'object' && d.paging ? d.paging : {}
  if (p.kernel_mapping !== undefined && p.kernel_mapping !== 'identity' && p.kernel_mapping !== 'higher_half') errors.push(`os:memory paging kernel_mapping: ${p.kernel_mapping} is not generated. Use identity or higher_half.`)
  if (p.levels !== undefined && p.levels !== spec.levels) errors.push(`os:memory paging.levels ${p.levels} is not supported for ${arch}. It uses ${spec.levels} level paging (${spec.name}).`)
  if (p.huge_pages === false) notes.push('os:memory paging huge_pages: false is not applied. The boot mapping uses 2 MiB pages, and a page is split to 4 KiB only when a single page is changed (for example a guard page).')
  return { enabled: true, guard, higherHalf: p.kernel_mapping === 'higher_half', kernelMapping: p.kernel_mapping }
}

const COMMON_HEAD = String.raw`#![allow(dead_code)]

use crate::memory::{alloc_frame, Kind, FRAME_SIZE};
use core::arch::asm;
use core::ptr::{addr_of, addr_of_mut};
@@GUARD_DECL@@
/// map_page flags (the same on every architecture; a mapped page is always readable).
pub const WRITABLE: u64 = 1;
pub const EXECUTABLE: u64 = 2;
pub const DEVICE: u64 = 4;
/// Reachable from user mode (EL0 or U-mode). The kernel never executes a user page. The other flags still say what
/// a user program may do: WRITABLE and EXECUTABLE.
pub const USER: u64 = 8;

const BLOCK: u64 = 2 * 1024 * 1024;
/// The addresses map_page can map: four GiB starting at the first GiB of RAM addresses.
pub const WINDOW_START: u64 = @@WINDOW_START@@;
pub const WINDOW_END: u64 = @@WINDOW_END@@;
/// The kernel runs at its physical address plus this (zero when the kernel is identity mapped). Every address
/// below that is mapped to itself, so devices, RAM and the heap keep their addresses.
pub const HIGH_OFFSET: u64 = @@HIGH_OFFSET@@;

/// The address a high address is an alias of (an address below the offset is returned as it is).
fn low(address: u64) -> u64 {
    if HIGH_OFFSET != 0 && address >= HIGH_OFFSET {
        address - HIGH_OFFSET
    } else {
        address
    }
}

/// The physical address of something the kernel image holds (a page table, a section).
fn phys<T>(pointer: *const T) -> u64 {
    low(pointer as u64)
}

#[repr(C, align(4096))]
struct Table([u64; 512]);
const EMPTY: Table = Table([0; 512]);

static mut ENABLED: bool = false;

/// True once init() has turned the MMU on.
pub fn enabled() -> bool {
    unsafe { core::ptr::read(addr_of!(ENABLED)) }
}
`

// ---------------------------------------------------------------- aarch64
const AARCH64_PAGING_RS = String.raw`//! Page tables for aarch64 (generated from os:memory). Identity mapped, 4 KiB granule, 39 bit addresses, three
//! levels (the first level has 512 entries of 1 GiB). The first GiB is device memory. RAM is normal cacheable
//! memory in 2 MiB blocks, and a block is split into 4 KiB pages when a single page is changed. The kernel image
//! is protected page by page (W^X): .text is read only and executable, .rodata is read only, and the rest of RAM
//! is writable and never executed by the kernel.
//! init() turns the MMU and the caches on@@GUARD_NOTE@@.

${COMMON_HEAD}
static mut L1: Table = EMPTY;
static mut L2: [Table; 4] = [EMPTY; 4];
/// The pages of a last, partly used 2 MiB block of RAM.
static mut TAIL: Table = EMPTY;

const BLOCK_DESC: u64 = 0b01;
const TABLE_DESC: u64 = 0b11;
const ATTR_DEVICE: u64 = 0 << 2;
const ATTR_NORMAL: u64 = 1 << 2;
const SH_OUTER: u64 = 2 << 8;
const SH_INNER: u64 = 3 << 8;
const ACCESS: u64 = 1 << 10;
const READ_ONLY: u64 = 1 << 7;
const USER_ACCESS: u64 = 1 << 6;
const NO_EXEC_KERNEL: u64 = 1 << 53;
const NO_EXEC_USER: u64 = 1 << 54;
const ADDRESS: u64 = 0x0000_FFFF_FFFF_F000;
const BLOCK_ADDRESS: u64 = 0x0000_FFFF_FFE0_0000;
const GIB_ADDRESS: u64 = 0x0000_FFFF_C000_0000;

/// Normal memory, readable, writable and executable by the kernel.
const NORMAL: u64 = ATTR_NORMAL | SH_INNER | ACCESS | NO_EXEC_USER;
/// Normal memory as RAM is mapped: writable, never executed by the kernel (the kernel text is made executable page by page).
const RAM: u64 = NORMAL | NO_EXEC_KERNEL;
const DEVICE_MEMORY: u64 = ATTR_DEVICE | SH_OUTER | ACCESS | NO_EXEC_KERNEL | NO_EXEC_USER;

fn attributes(flags: u64) -> u64 {
    let mut a = if flags & DEVICE != 0 { DEVICE_MEMORY } else { NORMAL };
    if flags & WRITABLE == 0 {
        a |= READ_ONLY;
    }
    if flags & USER != 0 {
        a |= USER_ACCESS | NO_EXEC_KERNEL;
        if flags & EXECUTABLE != 0 {
            a &= !NO_EXEC_USER;
        }
    } else if flags & EXECUTABLE == 0 {
        a |= NO_EXEC_KERNEL;
    }
    a
}

unsafe fn level1() -> *mut u64 {
    addr_of_mut!(L1).cast()
}

unsafe fn level2(gib: usize) -> *mut u64 {
    addr_of_mut!(L2).cast::<Table>().add(gib).cast()
}

fn flush() {
    unsafe { asm!("dsb ishst", "tlbi vmalle1", "dsb ish", "isb", options(nostack)) }
}

/// The physical address a virtual address maps to, or None if it is not mapped.
pub fn translate(virt: u64) -> Option<u64> {
    let virt = low(virt);
    if virt >= 1 << 39 {
        return None;
    }
    unsafe {
        let e1 = level1().add(((virt >> 30) & 0x1FF) as usize).read();
        if e1 & 1 == 0 {
            return None;
        }
        if e1 & 2 == 0 {
            return Some((e1 & GIB_ADDRESS) + (virt & 0x3FFF_FFFF));
        }
        let e2 = ((e1 & ADDRESS) as *const u64).add(((virt >> 21) & 0x1FF) as usize).read();
        if e2 & 1 == 0 {
            return None;
        }
        if e2 & 2 == 0 {
            return Some((e2 & BLOCK_ADDRESS) + (virt & 0x1F_FFFF));
        }
        let e3 = ((e2 & ADDRESS) as *const u64).add(((virt >> 12) & 0x1FF) as usize).read();
        if e3 & 3 != 3 {
            return None;
        }
        Some((e3 & ADDRESS) + (virt & 0xFFF))
    }
}

/// The table of 4 KiB pages that covers virt: splits a 2 MiB block, or (with create) makes an empty table.
unsafe fn pages(virt: u64, create: bool) -> Result<*mut u64, &'static str> {
    let virt = low(virt);
    if virt < WINDOW_START || virt >= WINDOW_END {
        return Err("that address is outside the four GiB of RAM addresses this module edits");
    }
    let slot = level2(((virt >> 30) - 1) as usize).add(((virt >> 21) & 0x1FF) as usize);
    let entry = slot.read();
    if entry & 3 == 3 {
        return Ok((entry & ADDRESS) as *mut u64);
    }
    if entry & 1 == 0 && !create {
        return Err("that address is not mapped");
    }
    let frame = alloc_frame().ok_or("out of frames for a page table")?;
    let table = frame as *mut u64;
    if entry & 1 != 0 {
        // the same memory, in pages
        let base = entry & BLOCK_ADDRESS;
        let attributes = entry & !ADDRESS & !3;
        for i in 0..512u64 {
            table.add(i as usize).write((base + i * FRAME_SIZE) | attributes | 3);
        }
    } else {
        for i in 0..512usize {
            table.add(i).write(0);
        }
    }
    slot.write(frame | TABLE_DESC);
    flush();
    Ok(table)
}

/// Removes the mapping of one 4 KiB page. Touching it afterwards is a data abort.
pub fn unmap_page(virt: u64) -> Result<(), &'static str> {
    unsafe {
        let table = pages(virt, false)?;
        let slot = table.add(((virt >> 12) & 0x1FF) as usize);
        if slot.read() & 3 != 3 {
            return Err("that page is not mapped");
        }
        slot.write(0);
    }
    flush();
    Ok(())
}

/// Maps one 4 KiB page to a physical frame. flags: WRITABLE, EXECUTABLE, DEVICE (a page is always readable).
pub fn map_page(virt: u64, phys: u64, flags: u64) -> Result<(), &'static str> {
    if virt % FRAME_SIZE != 0 || phys % FRAME_SIZE != 0 {
        return Err("addresses must be page aligned");
    }
    unsafe {
        let table = pages(virt, true)?;
        table.add(((virt >> 12) & 0x1FF) as usize).write((phys & ADDRESS) | 3 | attributes(flags));
    }
    flush();
    Ok(())
}

extern "C" {
    static __text_start: u8;
    static __text_end: u8;
    static __rodata_start: u8;
    static __rodata_end: u8;
}

/// Gives the kernel image its permissions page by page: .text read and execute, .rodata read only. The linker
/// script starts every section on a page, so no page is shared. Runs while the MMU is still off.
unsafe fn protect_kernel() -> Result<(), &'static str> {
    set_range(addr_of!(__text_start) as u64, addr_of!(__text_end) as u64, EXECUTABLE)?;
    set_range(addr_of!(__rodata_start) as u64, addr_of!(__rodata_end) as u64, 0)
}

unsafe fn set_range(start: u64, end: u64, flags: u64) -> Result<(), &'static str> {
    let mut page = start & !(FRAME_SIZE - 1);
    let end = (end + FRAME_SIZE - 1) & !(FRAME_SIZE - 1);
    while page < end {
        let table = pages(page, true)?;
        let slot = table.add(((page >> 12) & 0x1FF) as usize);
        slot.write((slot.read() & ADDRESS) | 3 | attributes(flags));
        page += FRAME_SIZE;
    }
    flush();
    Ok(())
}

/// Changes the permissions of one mapped 4 KiB page, keeping its frame. flags: WRITABLE, EXECUTABLE, USER. A 2 MiB
/// page is split first. Use it for what the kernel image does not give a page by default, for example to make a page
/// that holds freshly written code executable (and no longer writable).
pub fn protect(virt: u64, flags: u64) -> Result<(), &'static str> {
    if virt % FRAME_SIZE != 0 {
        return Err("addresses must be page aligned");
    }
    unsafe {
        let table = pages(virt, false)?;
        let slot = table.add(((virt >> 12) & 0x1FF) as usize);
        let current = slot.read();
        if current & 3 != 3 {
            return Err("that page is not mapped");
        }
        slot.write((current & ADDRESS) | 3 | attributes(flags));
    }
    flush();
    Ok(())
}

/// Makes the 2 MiB aligned range [start, end) of RAM reachable from user mode: readable, writable and executable
/// by user programs, never executable by the kernel. Every other page stays kernel only.
pub fn allow_user(start: u64, end: u64) -> Result<(), &'static str> {
    if start % BLOCK != 0 || end % BLOCK != 0 || end <= start {
        return Err("the user region must be 2 MiB aligned");
    }
    if start < WINDOW_START || end > WINDOW_END {
        return Err("the user region is outside the RAM the page tables map");
    }
    unsafe {
        let mut at = start;
        while at < end {
            let slot = level2(((at >> 30) - 1) as usize).add(((at >> 21) & 0x1FF) as usize);
            let e = slot.read();
            if e & 3 != BLOCK_DESC {
                return Err("the user region is not mapped as 2 MiB blocks of RAM");
            }
            slot.write((e | USER_ACCESS | NO_EXEC_KERNEL) & !NO_EXEC_USER);
            at += BLOCK;
        }
    }
    flush();
    Ok(())
}
@@STACK_GUARD_FN@@
/// Builds the tables, turns the MMU and the caches on@@GUARD_NOTE@@.
pub fn init() -> Result<(), &'static str> {
    if enabled() {
        return Ok(());
    }
    let ram = crate::memory::regions().iter().find(|r| r.kind == Kind::Usable).ok_or("there is no RAM to map")?;
    let (start, end) = (ram.base, (ram.base + ram.length).min(WINDOW_END));
    if start % BLOCK != 0 {
        return Err("RAM does not start on a 2 MiB boundary");
    }
    if start < WINDOW_START || start >= WINDOW_END {
        return Err("RAM is outside the four GiB of RAM addresses this module maps");
    }
    unsafe {
        level1().write(DEVICE_MEMORY | BLOCK_DESC);
        for gib in 0..4usize {
            level1().add(1 + gib).write(phys(level2(gib)) | TABLE_DESC);
        }
        let mut address = start;
        while address + BLOCK <= end {
            level2(((address >> 30) - 1) as usize).add(((address >> 21) & 0x1FF) as usize).write(address | BLOCK_DESC | RAM);
            address += BLOCK;
        }
        if address < end {
            let tail = addr_of_mut!(TAIL).cast::<u64>();
            let mut page = address;
            let mut i = 0usize;
            while page + FRAME_SIZE <= end {
                tail.add(i).write(page | 3 | RAM);
                page += FRAME_SIZE;
                i += 1;
            }
            level2(((address >> 30) - 1) as usize).add(((address >> 21) & 0x1FF) as usize).write(phys(tail) | TABLE_DESC);
        }
        protect_kernel()?;
        // 0xFF in the second byte: attribute 1 is normal memory (write back), attribute 0 (zero) is device memory.
        let mair: u64 = 0xFF << 8;
        let mmfr0: u64;
        asm!("mrs {}, id_aa64mmfr0_el1", out(reg) mmfr0, options(nomem, nostack));
        // 39 bit addresses (T0SZ 25), 4 KiB granule, write back caches, inner shareable@@TCR_NOTE@@
        let tcr: u64 = 25 | 1 << 8 | 1 << 10 | 3 << 12 | @@TCR_HIGH@@ | (mmfr0 & 0xF) << 32;
        asm!("msr mair_el1, {}", in(reg) mair, options(nomem, nostack));
        asm!("msr tcr_el1, {}", in(reg) tcr, options(nomem, nostack));
        asm!("msr ttbr0_el1, {}", in(reg) phys(addr_of!(L1)), options(nomem, nostack));
@@TTBR1@@        asm!("dsb sy", "isb", "tlbi vmalle1", "ic iallu", "dsb nsh", "isb", options(nostack));
        let mut sctlr: u64;
        asm!("mrs {}, sctlr_el1", out(reg) sctlr, options(nomem, nostack));
        sctlr |= 1 | 1 << 2 | 1 << 12; // the MMU, the data cache, the instruction cache
        asm!("msr sctlr_el1, {}", "isb", in(reg) sctlr, options(nomem, nostack));
        core::ptr::write(addr_of_mut!(ENABLED), true);
    }
@@GUARDS@@    Ok(())
}
`

// ---------------------------------------------------------------- riscv64
const RISCV64_PAGING_RS = String.raw`//! Page tables for riscv64 (generated from os:memory). Sv39, identity mapped. The first two GiB are device
//! memory in 1 GiB pages. RAM is readable and writable in 2 MiB pages, and a page is split into 4 KiB pages when
//! a single page is changed. The kernel image is protected page by page (W^X): .text is read only and executable,
//! .rodata is read only, and the rest of RAM is writable and never executed.
//! init() turns paging on@@GUARD_NOTE@@.

${COMMON_HEAD}
static mut ROOT: Table = EMPTY;
static mut L2: [Table; 4] = [EMPTY; 4];
/// The pages of a last, partly used 2 MiB page of RAM.
static mut TAIL: Table = EMPTY;

const V: u64 = 1;
const R: u64 = 1 << 1;
const W: u64 = 1 << 2;
const X: u64 = 1 << 3;
const U: u64 = 1 << 4;
const A: u64 = 1 << 6;
const D: u64 = 1 << 7;
/// RAM as it is mapped: readable and writable, never executed (the kernel text is made executable page by page).
const RAM_LEAF: u64 = V | R | W | A | D;
const DEVICE_LEAF: u64 = V | R | W | A | D;

fn entry(phys: u64, flags: u64) -> u64 {
    ((phys >> 12) << 10) | flags
}

fn address(pte: u64) -> u64 {
    ((pte >> 10) & ((1 << 44) - 1)) << 12
}

unsafe fn root() -> *mut u64 {
    addr_of_mut!(ROOT).cast()
}

unsafe fn level1(gib: usize) -> *mut u64 {
    addr_of_mut!(L2).cast::<Table>().add(gib).cast()
}

fn flush() {
    unsafe { asm!("sfence.vma zero, zero", options(nostack)) }
}

/// The physical address a virtual address maps to, or None if it is not mapped.
pub fn translate(virt: u64) -> Option<u64> {
    let virt = low(virt);
    if virt >= 1 << 38 {
        return None;
    }
    unsafe {
        let e2 = root().add(((virt >> 30) & 0x1FF) as usize).read();
        if e2 & V == 0 {
            return None;
        }
        if e2 & (R | W | X) != 0 {
            return Some(address(e2) + (virt & 0x3FFF_FFFF));
        }
        let e1 = (address(e2) as *const u64).add(((virt >> 21) & 0x1FF) as usize).read();
        if e1 & V == 0 {
            return None;
        }
        if e1 & (R | W | X) != 0 {
            return Some(address(e1) + (virt & 0x1F_FFFF));
        }
        let e0 = (address(e1) as *const u64).add(((virt >> 12) & 0x1FF) as usize).read();
        if e0 & V == 0 {
            return None;
        }
        Some(address(e0) + (virt & 0xFFF))
    }
}

/// The table of 4 KiB pages that covers virt: splits a 2 MiB page, or (with create) makes an empty table.
unsafe fn pages(virt: u64, create: bool) -> Result<*mut u64, &'static str> {
    let virt = low(virt);
    if virt < WINDOW_START || virt >= WINDOW_END {
        return Err("that address is outside the four GiB of RAM addresses this module edits");
    }
    let slot = level1(((virt >> 30) - 2) as usize).add(((virt >> 21) & 0x1FF) as usize);
    let current = slot.read();
    if current & V != 0 && current & (R | W | X) == 0 {
        return Ok(address(current) as *mut u64);
    }
    if current & V == 0 && !create {
        return Err("that address is not mapped");
    }
    let frame = alloc_frame().ok_or("out of frames for a page table")?;
    let table = frame as *mut u64;
    if current & V != 0 {
        // the same memory, in pages
        let base = address(current);
        let flags = current & 0x3FF;
        for i in 0..512u64 {
            table.add(i as usize).write(entry(base + i * FRAME_SIZE, flags));
        }
    } else {
        for i in 0..512usize {
            table.add(i).write(0);
        }
    }
    slot.write(entry(frame, V));
    flush();
    Ok(table)
}

/// Removes the mapping of one 4 KiB page. Touching it afterwards is a page fault.
pub fn unmap_page(virt: u64) -> Result<(), &'static str> {
    unsafe {
        let table = pages(virt, false)?;
        let slot = table.add(((virt >> 12) & 0x1FF) as usize);
        if slot.read() & V == 0 {
            return Err("that page is not mapped");
        }
        slot.write(0);
    }
    flush();
    Ok(())
}

/// The leaf bits of a page with these flags.
fn leaf(flags: u64) -> u64 {
    let mut bits = V | R | A | D;
    if flags & WRITABLE != 0 {
        bits |= W;
    }
    if flags & EXECUTABLE != 0 {
        bits |= X;
    }
    if flags & USER != 0 {
        bits |= U;
    }
    bits
}

/// Maps one 4 KiB page to a physical frame. flags: WRITABLE, EXECUTABLE (a page is always readable; DEVICE has
/// no effect here, the machine decides how a device address behaves).
pub fn map_page(virt: u64, phys: u64, flags: u64) -> Result<(), &'static str> {
    if virt % FRAME_SIZE != 0 || phys % FRAME_SIZE != 0 {
        return Err("addresses must be page aligned");
    }
    unsafe {
        let table = pages(virt, true)?;
        table.add(((virt >> 12) & 0x1FF) as usize).write(entry(phys, leaf(flags)));
    }
    flush();
    Ok(())
}

extern "C" {
    static __text_start: u8;
    static __text_end: u8;
    static __rodata_start: u8;
    static __rodata_end: u8;
}

/// Gives the kernel image its permissions page by page: .text read and execute, .rodata read only. The linker
/// script starts every section on a page, so no page is shared. Runs while the MMU is still off.
unsafe fn protect_kernel() -> Result<(), &'static str> {
    set_range(addr_of!(__text_start) as u64, addr_of!(__text_end) as u64, EXECUTABLE)?;
    set_range(addr_of!(__rodata_start) as u64, addr_of!(__rodata_end) as u64, 0)
}

unsafe fn set_range(start: u64, end: u64, flags: u64) -> Result<(), &'static str> {
    let mut page = start & !(FRAME_SIZE - 1);
    let end = (end + FRAME_SIZE - 1) & !(FRAME_SIZE - 1);
    while page < end {
        let table = pages(page, true)?;
        let slot = table.add(((page >> 12) & 0x1FF) as usize);
        slot.write(entry(address(slot.read()), leaf(flags)));
        page += FRAME_SIZE;
    }
    flush();
    Ok(())
}

/// Changes the permissions of one mapped 4 KiB page, keeping its frame. flags: WRITABLE, EXECUTABLE, USER. A 2 MiB
/// page is split first. Use it for what the kernel image does not give a page by default, for example to make a page
/// that holds freshly written code executable (and no longer writable).
pub fn protect(virt: u64, flags: u64) -> Result<(), &'static str> {
    if virt % FRAME_SIZE != 0 {
        return Err("addresses must be page aligned");
    }
    unsafe {
        let table = pages(virt, false)?;
        let slot = table.add(((virt >> 12) & 0x1FF) as usize);
        let current = slot.read();
        if current & V == 0 {
            return Err("that page is not mapped");
        }
        slot.write(entry(address(current), leaf(flags)));
    }
    flush();
    Ok(())
}

/// Makes the 2 MiB aligned range [start, end) of RAM reachable from user mode: readable, writable and executable
/// by user programs (the kernel can read and write it too, but never executes it). Every other page stays kernel
/// only. This also sets sstatus.SUM, so the kernel may touch user pages.
pub fn allow_user(start: u64, end: u64) -> Result<(), &'static str> {
    if start % BLOCK != 0 || end % BLOCK != 0 || end <= start {
        return Err("the user region must be 2 MiB aligned");
    }
    if start < WINDOW_START || end > WINDOW_END {
        return Err("the user region is outside the RAM the page tables map");
    }
    unsafe {
        let mut at = start;
        while at < end {
            let slot = level1(((at >> 30) - 2) as usize).add(((at >> 21) & 0x1FF) as usize);
            let e = slot.read();
            if e & V == 0 || e & (R | W | X) == 0 {
                return Err("the user region is not mapped as 2 MiB pages of RAM");
            }
            slot.write(e | U | X);
            at += BLOCK;
        }
        asm!("csrs sstatus, {}", in(reg) 1usize << 18, options(nomem, nostack));
    }
    flush();
    Ok(())
}
@@STACK_GUARD_FN@@
/// Builds the tables and turns paging on@@GUARD_NOTE@@.
pub fn init() -> Result<(), &'static str> {
    if enabled() {
        return Ok(());
    }
    let ram = crate::memory::regions().iter().find(|r| r.kind == Kind::Usable).ok_or("there is no RAM to map")?;
    let (start, end) = (ram.base, (ram.base + ram.length).min(WINDOW_END));
    if start % BLOCK != 0 {
        return Err("RAM does not start on a 2 MiB boundary");
    }
    if start < WINDOW_START || start >= WINDOW_END {
        return Err("RAM is outside the four GiB of RAM addresses this module maps");
    }
    unsafe {
        root().write(entry(0, DEVICE_LEAF));
        root().add(1).write(entry(0x4000_0000, DEVICE_LEAF));
        for gib in 0..4usize {
            root().add(2 + gib).write(entry(phys(level1(gib)), V));
        }
@@ALIAS@@        let mut at = start;
        while at + BLOCK <= end {
            level1(((at >> 30) - 2) as usize).add(((at >> 21) & 0x1FF) as usize).write(entry(at, RAM_LEAF));
            at += BLOCK;
        }
        if at < end {
            let tail = addr_of_mut!(TAIL).cast::<u64>();
            let mut page = at;
            let mut i = 0usize;
            while page + FRAME_SIZE <= end {
                tail.add(i).write(entry(page, RAM_LEAF));
                page += FRAME_SIZE;
                i += 1;
            }
            level1(((at >> 30) - 2) as usize).add(((at >> 21) & 0x1FF) as usize).write(entry(phys(tail), V));
        }
        protect_kernel()?;
        // mode 8 is Sv39
        let satp: u64 = (8u64 << 60) | (phys(addr_of!(ROOT)) >> 12);
        asm!("fence rw, rw", "sfence.vma zero, zero", "csrw satp, {}", "sfence.vma zero, zero", in(reg) satp, options(nostack));
        core::ptr::write(addr_of_mut!(ENABLED), true);
    }
@@GUARDS@@    Ok(())
}
`

const WINDOWS = {
  aarch64: { start: '0x4000_0000', end: '0x1_4000_0000' },
  riscv64: { start: '0x8000_0000', end: '0x1_8000_0000' },
}

/** The text of src/paging.rs. mem is the memory plan: { heap, guard }. */
const hexUnderscored = v => '0x' + v.toString(16).toUpperCase().replace(/\B(?=(.{4})+$)/g, '_')

export function pagingFile(arch, mem) {
  const w = WINDOWS[arch]
  const guardNote = mem.guard ? (mem.heap ? ', then unmaps the guard pages below the boot stack and after the heap' : ', then unmaps the guard page below the boot stack') : ''
  const tmpl = arch === 'aarch64' ? AARCH64_PAGING_RS : RISCV64_PAGING_RS
  const hh = !!mem.higherHalf
  const off = HIGHER_OFFSET[arch]
  return fill(tmpl.replace('@@WINDOW_START@@', w.start).replace('@@WINDOW_END@@', w.end), {
    HIGH_OFFSET: hh ? hexUnderscored(off) : '0',
    TCR_NOTE: hh ? ', and the same 39 bit space again for the high addresses (TTBR1, T1SZ 25)' : ', no second table (EPD1)',
    TCR_HIGH: hh ? '(25 << 16 | 1 << 24 | 1 << 26 | 3 << 28 | 2 << 30)' : '1 << 23',
    TTBR1: hh ? '        asm!("msr ttbr1_el1, {}", in(reg) phys(addr_of!(L1)), options(nomem, nostack));\n' : '',
    ALIAS: hh ? '        // the same tables again at the high addresses: root entries 256 and up repeat entries 0 and up\n        for i in 0..6usize {\n            root().add(256 + i).write(root().add(i).read());\n        }\n' : '',
    GUARD_DECL: mem.guard ? '\nextern "C" {\n    static boot_stack_guard: u8;\n}\n' : '',
    GUARD_NOTE: guardNote,
    STACK_GUARD_FN: mem.guard ? '\n/// The address of the guard page below the boot stack.\npub fn stack_guard() -> u64 {\n    addr_of!(boot_stack_guard) as u64\n}\n' : '',
    GUARDS: mem.guard
      ? '    unmap_page(addr_of!(boot_stack_guard) as u64)?;\n' + (mem.heap ? '    unmap_page(crate::heap::end_guard())?;\n' : '')
      : '',
  })
}


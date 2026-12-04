// x86_64 memory support for the Rust kernel generator, from os:memory:
//   memory.rs   the Multiboot memory map and a physical frame allocator (physical: bitmap | freelist)
//   heap.rs     a global allocator (heap.allocator: linked_list | bump) over a fixed region
//   paging.rs   page table walking, mapping and guard pages (guard_pages: true)
//
// The boot code identity maps the first GiB with 2 MiB pages, so everything here works inside that GiB.
// Not generated yet (refused): physical: buddy, heap.allocator: slab, a higher half kernel.
import { osNumber, GIB, MIB, KIB } from '../common/units.js'
import { fill } from './templates.js'

export const MAPPED_LIMIT = 1n * GIB

export function planMemory(os, loadAddress) {
  const errors = [], notes = []
  const d = os.memory?.data ?? {}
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
    if (h.start !== undefined && start < 1n * MIB) errors.push(`os:memory heap start ${h.start} must be at least 1 MiB (the low megabyte belongs to firmware).`)
    if (h.start !== undefined && start + max > MAPPED_LIMIT) errors.push(`os:memory heap start + max_size must end below 1 GiB, the memory the boot code maps (got ${h.start} + ${h.max_size ?? h.initial_size ?? '1M'}).`)
    if (h.start !== undefined && h.start !== undefined && start % 4096n !== 0n) errors.push('os:memory heap start must be page aligned.')
    if (max > 512n * MIB) errors.push('os:memory heap max_size above 512 MiB is not supported (the heap lives in the identity mapped first GiB).')
    if (h.start !== undefined && start < loadAddress + 64n * KIB && start + max > loadAddress) notes.push(`os:memory heap start ${h.start} is close to the kernel load address. The kernel checks at boot that the heap does not overlap its image.`)
    heap = { allocator, start, initial, max, startDeclared: h.start !== undefined }
  }
  const guard = d.guard_pages === true
  if (d.paging?.kernel_mapping !== undefined && d.paging.kernel_mapping !== 'identity') errors.push(`os:memory paging kernel_mapping: ${d.paging.kernel_mapping} is not generated yet. The kernel is identity mapped (use identity or leave it out).`)
  if (d.paging?.huge_pages === false) notes.push('os:memory paging huge_pages: false is not applied. The boot mapping uses 2 MiB pages and pages are split to 4 KiB only for guard pages.')
  if (Array.isArray(d.regions) && d.regions.some(r => Array.isArray(r.flags))) notes.push('os:memory region flags (read, write, exec) are validated but not enforced in the page tables yet.')
  return { enabled: !!os.memory, errors, notes, physical, heap, guard }
}

export const MEMORY_COMMON_RS = String.raw`//! Physical memory (generated from os:memory): the Multiboot memory map and a 4 KiB frame allocator
//! (@@KIND@@). Only memory inside the identity mapped first GiB is handed out.

#![allow(dead_code)]

use crate::boot;
use core::ptr::{addr_of, read_unaligned};

pub const FRAME_SIZE: u64 = 4096;
/// The boot code identity maps the first GiB, so only that much memory can be used.
pub const MAPPED_LIMIT: u64 = 1 << 30;
const MAX_FRAMES: usize = (MAPPED_LIMIT / FRAME_SIZE) as usize;
const MAX_REGIONS: usize = 32;

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Kind {
    Usable,
    Reserved,
    AcpiReclaimable,
    AcpiNvs,
    Bad,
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

/// The memory map the loader gave us.
pub fn regions() -> &'static [Region] {
    unsafe { core::slice::from_raw_parts(addr_of!(REGIONS).cast::<Region>(), core::ptr::read(addr_of!(REGION_COUNT))) }
}

/// Usable RAM in bytes, as reported by the memory map (all of it, not only the mapped first GiB).
pub fn usable_bytes() -> u64 {
    regions().iter().filter(|r| r.kind == Kind::Usable).map(|r| r.length).sum()
}

pub fn free_frames() -> usize {
    unsafe { core::ptr::read(addr_of!(FREE_FRAMES)) }
}

/// Frames the allocator manages (usable, inside the mapped GiB, not reserved).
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

unsafe fn read_u32(addr: u64) -> u32 {
    read_unaligned(addr as *const u32)
}

unsafe fn read_u64(addr: u64) -> u64 {
    read_unaligned(addr as *const u64)
}

/// Reads the Multiboot information structure. Returns the (address, length) of the memory map itself so
/// the allocator can keep it, or None when the loader gave no map.
fn read_memory_map() -> Result<(u64, u64), &'static str> {
    if boot::multiboot_magic() != 0x2BADB002 {
        return Err("not started by a Multiboot loader, so there is no memory map");
    }
    let info = boot::multiboot_info_addr() as u64;
    unsafe {
        let flags = read_u32(info);
        if flags & (1 << 6) != 0 {
            let length = read_u32(info + 44) as u64;
            let start = read_u32(info + 48) as u64;
            let mut addr = start;
            while addr < start + length {
                let size = read_u32(addr) as u64;
                let kind = match read_u32(addr + 20) {
                    1 => Kind::Usable,
                    3 => Kind::AcpiReclaimable,
                    4 => Kind::AcpiNvs,
                    5 => Kind::Bad,
                    _ => Kind::Reserved,
                };
                push_region(read_u64(addr + 4), read_u64(addr + 12), kind);
                addr += size + 4;
            }
            return Ok((start, length));
        }
        if flags & 1 != 0 {
            push_region(0, read_u32(info + 4) as u64 * 1024, Kind::Usable);
            push_region(1 << 20, read_u32(info + 8) as u64 * 1024, Kind::Usable);
            return Ok((0, 0));
        }
    }
    Err("the loader gave no memory map")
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

/// Reads the memory map and builds the frame allocator.
pub fn init() -> Result<(), &'static str> {
    let (map_start, map_length) = read_memory_map()?;
    let (kernel_start, kernel_end) = boot::kernel_range();
    let mut reserved = Reserved { list: [(0, 0); 8], count: 0 };
    reserved.add(0, 1 << 20);
    reserved.add(kernel_start as u64, kernel_end as u64);
    let info = boot::multiboot_info_addr() as u64;
    reserved.add(info, info + 128);
    reserved.add(map_start, map_start + map_length);
@@RESERVE_EXTRA@@
    frames_init(&reserved)
}

@@FRAMES@@
`

export const FRAMES_BITMAP = String.raw`// One bit per frame: 1 means free. Zero initialised, so it lives in .bss and nothing is free until init.
static mut BITMAP: [u64; MAX_FRAMES / 64] = [0; MAX_FRAMES / 64];
static mut HINT: usize = 0;

fn bitmap() -> *mut u64 {
    core::ptr::addr_of_mut!(BITMAP).cast::<u64>()
}

fn frames_init(reserved: &Reserved) -> Result<(), &'static str> {
    let (mut free, mut total) = (0usize, 0usize);
    for region in regions().iter().filter(|r| r.kind == Kind::Usable) {
        let mut frame = align_up(region.base, FRAME_SIZE);
        let end = (region.base + region.length) & !(FRAME_SIZE - 1);
        while frame + FRAME_SIZE <= end && frame + FRAME_SIZE <= MAPPED_LIMIT {
            if !reserved.contains(frame) {
                let index = (frame / FRAME_SIZE) as usize;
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
        return Err("no usable memory below 1 GiB");
    }
    Ok(())
}

/// Takes one free 4 KiB frame (its physical address), or None when memory is used up.
pub fn alloc_frame() -> Option<u64> {
    crate::platform::without_interrupts(|| unsafe {
        let words = MAX_FRAMES / 64;
        let start = core::ptr::read(core::ptr::addr_of!(HINT));
        for step in 0..words {
            let word = (start + step) % words;
            let bits = *bitmap().add(word);
            if bits != 0 {
                let bit = bits.trailing_zeros() as usize;
                *bitmap().add(word) &= !(1u64 << bit);
                core::ptr::write(core::ptr::addr_of_mut!(HINT), word);
                *core::ptr::addr_of_mut!(FREE_FRAMES) -= 1;
                return Some(((word * 64 + bit) as u64) * FRAME_SIZE);
            }
        }
        None
    })
}

/// Gives a frame back. Freeing a frame twice is ignored. Only free frames you got from alloc_frame: a frame
/// the allocator never managed (the kernel image, say) cannot be told apart and would join the free pool.
pub fn free_frame(address: u64) {
    let index = (address / FRAME_SIZE) as usize;
    if address % FRAME_SIZE != 0 || index >= MAX_FRAMES {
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

export const FRAMES_FREELIST = String.raw`static mut HEAD: u64 = 0;

fn frames_init(reserved: &Reserved) -> Result<(), &'static str> {
    let (mut free, mut total) = (0usize, 0usize);
    for region in regions().iter().filter(|r| r.kind == Kind::Usable) {
        let mut frame = align_up(region.base, FRAME_SIZE);
        let end = (region.base + region.length) & !(FRAME_SIZE - 1);
        while frame + FRAME_SIZE <= end && frame + FRAME_SIZE <= MAPPED_LIMIT {
            if !reserved.contains(frame) {
                // Each free frame holds the address of the next one (the first GiB is identity mapped).
                unsafe {
                    (frame as *mut u64).write(core::ptr::read(core::ptr::addr_of!(HEAD)));
                    core::ptr::write(core::ptr::addr_of_mut!(HEAD), frame);
                }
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
        return Err("no usable memory below 1 GiB");
    }
    Ok(())
}

/// Takes one free 4 KiB frame (its physical address), or None when memory is used up.
pub fn alloc_frame() -> Option<u64> {
    crate::platform::without_interrupts(|| unsafe {
        let head = core::ptr::read(core::ptr::addr_of!(HEAD));
        if head == 0 {
            return None;
        }
        core::ptr::write(core::ptr::addr_of_mut!(HEAD), (head as *const u64).read());
        *core::ptr::addr_of_mut!(FREE_FRAMES) -= 1;
        Some(head)
    })
}

/// Gives a frame back. The caller must only free frames it got from alloc_frame (this list cannot tell).
pub fn free_frame(address: u64) {
    if address % FRAME_SIZE != 0 || address >= MAPPED_LIMIT || address == 0 {
        return;
    }
    crate::platform::without_interrupts(|| unsafe {
        (address as *mut u64).write(core::ptr::read(core::ptr::addr_of!(HEAD)));
        core::ptr::write(core::ptr::addr_of_mut!(HEAD), address);
        *core::ptr::addr_of_mut!(FREE_FRAMES) += 1;
    })
}
`

export const HEAP_COMMON_RS = String.raw`//! Kernel heap (generated from os:memory heap, allocator: @@KIND@@). Use alloc::{boxed::Box, vec::Vec, string::String}.
//!
//! The heap is a fixed region of the identity mapped memory: @@SIZES@@

#![allow(dead_code)]

use crate::boot;
use crate::platform::without_interrupts;
use core::alloc::{GlobalAlloc, Layout};
use core::ptr::{addr_of_mut, null_mut};

/// Bytes available at boot.
pub const INITIAL_SIZE: usize = @@INITIAL@@;
/// The most the heap may grow to.
pub const MAX_SIZE: usize = @@MAX@@;
/// 0 means "right after the kernel image".
const CONFIGURED_START: u64 = @@START@@;

const fn align_up(value: usize, align: usize) -> usize {
    (value + align - 1) & !(align - 1)
}

/// The region the heap owns: (start, end of the largest size it may grow to).
pub fn planned_range() -> (u64, u64) {
    let (_, kernel_end) = boot::kernel_range();
    let start = if CONFIGURED_START != 0 { CONFIGURED_START } else { align_up(kernel_end, 4096) as u64 };
    (start, start + MAX_SIZE as u64)
}

/// The page just past the largest size the heap may grow to (a guard page when guard_pages is on).
pub fn end_guard() -> u64 {
    planned_range().1
}

@@ALLOCATOR@@

#[global_allocator]
static ALLOCATOR: Allocator = Allocator;

pub struct Allocator;

/// Checks the region against the kernel image and starts the allocator. Run after memory::init.
pub fn init() -> Result<(), &'static str> {
    let (start, end) = planned_range();
    let (kernel_start, kernel_end) = boot::kernel_range();
    if start < kernel_end as u64 && end > kernel_start as u64 {
        return Err("the heap region overlaps the kernel image");
    }
    if end + 4096 > crate::memory::MAPPED_LIMIT {
        return Err("the heap region runs past the mapped first GiB");
    }
@@USER_CHECK@@
    let inside_ram = crate::memory::regions().iter().any(|r| r.kind == crate::memory::Kind::Usable && start >= r.base && end <= r.base + r.length);
    if !inside_ram {
        return Err("the heap region is not inside usable RAM (is the emulator given enough memory?)");
    }
    unsafe { heap_init(start as usize) };
    Ok(())
}
`

export const HEAP_LINKED_LIST = String.raw`struct Node {
    size: usize,
    next: *mut Node,
}

const MIN_BLOCK: usize = 16;

struct Heap {
    head: *mut Node,
    end: usize,
    limit: usize,
    used: usize,
}

static mut HEAP: Heap = Heap { head: null_mut(), end: 0, limit: 0, used: 0 };

impl Heap {
    /// Puts a free block back in address order and merges it with its neighbours.
    unsafe fn insert(&mut self, addr: usize, size: usize) {
        let mut prev: *mut Node = null_mut();
        let mut cur = self.head;
        while !cur.is_null() && (cur as usize) < addr {
            prev = cur;
            cur = (*cur).next;
        }
        let mut size = size;
        let mut next = cur;
        if !cur.is_null() && addr + size == cur as usize {
            size += (*cur).size;
            next = (*cur).next;
        }
        if !prev.is_null() && prev as usize + (*prev).size == addr {
            (*prev).size += size;
            (*prev).next = next;
            return;
        }
        let node = addr as *mut Node;
        node.write(Node { size, next });
        if prev.is_null() {
            self.head = node;
        } else {
            (*prev).next = node;
        }
    }

    /// Adds more of the reserved region to the free list. Returns false at the size limit.
    unsafe fn grow(&mut self, need: usize) -> bool {
        if self.end >= self.limit {
            return false;
        }
        let chunk = align_up(need.max(64 * 1024), 4096).min(self.limit - self.end);
        let at = self.end;
        self.end += chunk;
        self.insert(at, chunk);
        true
    }

    unsafe fn alloc(&mut self, size: usize, align: usize) -> *mut u8 {
        let size = align_up(size.max(MIN_BLOCK), 16);
        let align = align.max(16);
        loop {
            let mut prev: *mut Node = null_mut();
            let mut cur = self.head;
            while !cur.is_null() {
                let start = cur as usize;
                let end = start + (*cur).size;
                let at = align_up(start, align);
                if at + size <= end {
                    let next = (*cur).next;
                    if prev.is_null() {
                        self.head = next;
                    } else {
                        (*prev).next = next;
                    }
                    // Block starts, sizes and alignment are multiples of 16, so a leftover piece is 0 or at least 16.
                    if at > start {
                        self.insert(start, at - start);
                    }
                    if at + size < end {
                        self.insert(at + size, end - (at + size));
                    }
                    self.used += size;
                    return at as *mut u8;
                }
                prev = cur;
                cur = (*cur).next;
            }
            if !self.grow(size + align) {
                return null_mut();
            }
        }
    }

    unsafe fn dealloc(&mut self, ptr: *mut u8, size: usize) {
        let size = align_up(size.max(MIN_BLOCK), 16);
        self.used -= size;
        self.insert(ptr as usize, size);
    }
}

unsafe fn heap_init(start: usize) {
    let heap = addr_of_mut!(HEAP);
    (*heap).limit = start + MAX_SIZE;
    (*heap).end = start;
    (*heap).head = null_mut();
    (*heap).used = 0;
    let first = INITIAL_SIZE.min(MAX_SIZE);
    (*heap).end = start + first;
    (*heap).insert(start, first);
}

unsafe impl GlobalAlloc for Allocator {
    unsafe fn alloc(&self, layout: Layout) -> *mut u8 {
        without_interrupts(|| (*addr_of_mut!(HEAP)).alloc(layout.size(), layout.align()))
    }
    unsafe fn dealloc(&self, ptr: *mut u8, layout: Layout) {
        without_interrupts(|| (*addr_of_mut!(HEAP)).dealloc(ptr, layout.size()))
    }
}

/// Bytes handed out right now.
pub fn used() -> usize {
    unsafe { (*addr_of_mut!(HEAP)).used }
}

/// Bytes the heap currently owns (it grows up to MAX_SIZE).
pub fn size() -> usize {
    unsafe { (*addr_of_mut!(HEAP)).end - planned_range().0 as usize }
}
`

export const HEAP_BUMP = String.raw`struct Heap {
    next: usize,
    start: usize,
    limit: usize,
    live: usize,
    used: usize,
}

static mut HEAP: Heap = Heap { next: 0, start: 0, limit: 0, live: 0, used: 0 };

unsafe fn heap_init(start: usize) {
    let heap = addr_of_mut!(HEAP);
    (*heap).start = start;
    (*heap).next = start;
    (*heap).limit = start + MAX_SIZE;
    (*heap).live = 0;
    (*heap).used = 0;
}

// A bump allocator never frees one allocation on its own: the whole heap is reset once every allocation
// has been freed. It can use the whole region (INITIAL_SIZE and MAX_SIZE both only bound it).
unsafe impl GlobalAlloc for Allocator {
    unsafe fn alloc(&self, layout: Layout) -> *mut u8 {
        without_interrupts(|| {
            let heap = addr_of_mut!(HEAP);
            let at = align_up((*heap).next, layout.align().max(1));
            let end = at + layout.size();
            if end > (*heap).limit {
                return null_mut();
            }
            (*heap).next = end;
            (*heap).live += 1;
            (*heap).used += layout.size();
            at as *mut u8
        })
    }
    unsafe fn dealloc(&self, _ptr: *mut u8, layout: Layout) {
        without_interrupts(|| {
            let heap = addr_of_mut!(HEAP);
            (*heap).live -= 1;
            (*heap).used -= layout.size();
            if (*heap).live == 0 {
                (*heap).next = (*heap).start;
            }
        })
    }
}

/// Bytes handed out right now.
pub fn used() -> usize {
    unsafe { (*addr_of_mut!(HEAP)).used }
}

/// Bytes the heap can hand out.
pub fn size() -> usize {
    MAX_SIZE
}
`

export const PAGING_RS = String.raw`//! Page tables (generated). The boot code identity maps the first GiB with 2 MiB pages; this module walks
//! those tables, splits a 2 MiB page into 4 KiB pages when needed, and maps or unmaps single pages.
//! guard_pages: the page below the boot stack@@GUARD_HEAP@@ is unmapped, so touching it faults.

#![allow(dead_code)]

use crate::memory::{alloc_frame, FRAME_SIZE};
use core::arch::asm;

extern "C" {
    static p4_table: [u64; 512];
    static boot_stack_guard: u8;
}

pub const PRESENT: u64 = 1;
pub const WRITABLE: u64 = 1 << 1;
const HUGE: u64 = 1 << 7;
const ADDRESS_MASK: u64 = 0x000F_FFFF_FFFF_F000;
const HUGE_ADDRESS_MASK: u64 = 0x000F_FFFF_FFE0_0000;

fn index(virt: u64, level: u32) -> usize {
    ((virt >> (12 + 9 * level)) & 0x1FF) as usize
}

unsafe fn table(entry: u64) -> *mut u64 {
    (entry & ADDRESS_MASK) as *mut u64
}

fn flush(virt: u64) {
    unsafe { asm!("invlpg [{}]", in(reg) virt, options(nostack, preserves_flags)) }
}

/// The physical address a virtual address maps to, or None if it is not mapped.
pub fn translate(virt: u64) -> Option<u64> {
    unsafe {
        let p4 = core::ptr::addr_of!(p4_table).cast::<u64>();
        let e4 = *p4.add(index(virt, 3));
        if e4 & PRESENT == 0 {
            return None;
        }
        let e3 = *table(e4).add(index(virt, 2));
        if e3 & PRESENT == 0 {
            return None;
        }
        if e3 & HUGE != 0 {
            return Some((e3 & 0x000F_FFFF_C000_0000) + (virt & 0x3FFF_FFFF));
        }
        let e2 = *table(e3).add(index(virt, 1));
        if e2 & PRESENT == 0 {
            return None;
        }
        if e2 & HUGE != 0 {
            return Some((e2 & HUGE_ADDRESS_MASK) + (virt & 0x1F_FFFF));
        }
        let e1 = *table(e2).add(index(virt, 0));
        if e1 & PRESENT == 0 {
            return None;
        }
        Some((e1 & ADDRESS_MASK) + (virt & 0xFFF))
    }
}

/// Returns the page table (level 1) that covers virt inside the first GiB, splitting a 2 MiB page if needed.
unsafe fn level1(virt: u64) -> Result<*mut u64, &'static str> {
    let p4 = core::ptr::addr_of!(p4_table).cast::<u64>();
    let e4 = *p4.add(index(virt, 3));
    if e4 & PRESENT == 0 {
        return Err("no page table for that address");
    }
    let e3 = *table(e4).add(index(virt, 2));
    if e3 & PRESENT == 0 || e3 & HUGE != 0 {
        return Err("that address is not in a table this module can edit");
    }
    let p2 = table(e3);
    let slot = p2.add(index(virt, 1));
    let e2 = *slot;
    if e2 & PRESENT == 0 {
        return Err("that address is not mapped");
    }
    if e2 & HUGE == 0 {
        return Ok(table(e2));
    }
    // Split the 2 MiB page into 512 pages of 4 KiB that map exactly the same memory.
    let frame = alloc_frame().ok_or("out of frames to split a page")?;
    let p1 = frame as *mut u64;
    let base = e2 & HUGE_ADDRESS_MASK;
    let flags = e2 & 0xFFF & !HUGE;
    for i in 0..512u64 {
        p1.add(i as usize).write(base + i * FRAME_SIZE | flags);
    }
    slot.write(frame | PRESENT | WRITABLE);
    flush(virt & !0x1F_FFFF);
    Ok(p1)
}

/// Removes the mapping of one 4 KiB page. Touching it afterwards is a page fault.
pub fn unmap_page(virt: u64) -> Result<(), &'static str> {
    unsafe {
        let p1 = level1(virt)?;
        p1.add(index(virt, 0)).write(0);
    }
    flush(virt);
    Ok(())
}

/// Maps one 4 KiB page of the first GiB to a physical frame.
pub fn map_page(virt: u64, phys: u64, flags: u64) -> Result<(), &'static str> {
    unsafe {
        let p1 = level1(virt)?;
        p1.add(index(virt, 0)).write((phys & ADDRESS_MASK) | flags | PRESENT);
    }
    flush(virt);
    Ok(())
}

/// The address of the guard page below the boot stack.
pub fn stack_guard() -> u64 {
    core::ptr::addr_of!(boot_stack_guard) as u64
}

/// Unmaps the guard pages.
pub fn init() -> Result<(), &'static str> {
    unmap_page(core::ptr::addr_of!(boot_stack_guard) as u64)?;
@@GUARD_HEAP_INIT@@    Ok(())
}
`
export function memoryFiles(mem) {
  const files = new Map()
  const kind = mem.physical === 'freelist' ? 'free list' : 'bitmap'
  const reserveExtra = (mem.heap ? '    let (heap_start, heap_end) = crate::heap::planned_range();\n    reserved.add(heap_start, heap_end + if @@GUARD@@ { FRAME_SIZE } else { 0 });\n'.replace('@@GUARD@@', String(mem.guard)) : '')
    + (mem.userland ? '    reserved.add(crate::userland::USER_BASE, crate::userland::USER_END);\n' : '')
  files.set('src/memory.rs', fill(MEMORY_COMMON_RS, { KIND: kind, RESERVE_EXTRA: reserveExtra, FRAMES: mem.physical === 'freelist' ? FRAMES_FREELIST : FRAMES_BITMAP }))
  if (mem.heap) {
    const h = mem.heap
    const mib = n => (n % MIB === 0n ? `${n / MIB} MiB` : `${n / KIB} KiB`)
    files.set('src/heap.rs', fill(HEAP_COMMON_RS, {
      KIND: h.allocator, INITIAL: Number(h.initial), MAX: Number(h.max), START: h.startDeclared ? `0x${h.start.toString(16)}` : '0',
      USER_CHECK: mem.userland ? '    if start < crate::userland::USER_END && end > crate::userland::USER_BASE {\n        return Err("the heap region overlaps the user program region (64 MiB to 68 MiB)");\n    }\n' : '',
      SIZES: `${mib(h.initial)} at boot, growing to at most ${mib(h.max)}.`,
      ALLOCATOR: h.allocator === 'bump' ? HEAP_BUMP : HEAP_LINKED_LIST,
    }))
  }
  if (mem.guard) files.set('src/paging.rs', fill(PAGING_RS, {
    GUARD_HEAP: mem.heap ? ' and the page after the heap' : '',
    GUARD_HEAP_INIT: mem.heap ? '    unmap_page(crate::heap::end_guard())?;\n' : '',
  }))
  return files
}

/* @arkzen:meta
name: os-x86-uefi-kernel
version: 0.1.0
description: The memory demo kernel started through UEFI by a generated EFI stub, booted with OVMF
auth: false
*/

/* @arkzen:os:project
name: memory-uefi
kind: kernel
arch: [x86_64]
language: rs
license: MIT
*/

/* @arkzen:os:target:x86_64
triple: x86_64-unknown-none
machine: q35
*/

/* @arkzen:os:boot
firmware: uefi
loader: none
*/

/* @arkzen:os:memory
physical: bitmap
heap:
  allocator: linked_list
  start: "0x1000000"
  initial_size: 1M
  max_size: 8M
guard_pages: true
*/

/* @arkzen:os:interrupts
controller: pic
exceptions:
  - name: page_fault
    handler: handlers::page_fault
*/

/* @arkzen:os:source:rs:main
part: kernel
entry: true
*/
use crate::platform::halt;
use alloc::{boxed::Box, string::String, vec::Vec};

#[repr(align(4096))]
struct Page([u8; 4096]);

#[no_mangle]
pub extern "C" fn kernel_main() -> ! {
    // The memory map the loader gave us.
    kprintln!("memory map: {} regions, {} MiB usable", memory::regions().len(), memory::usable_bytes() / (1024 * 1024));
    kprintln!("frames: {} managed, {} free", memory::total_frames(), memory::free_frames());

    // The frame allocator: two different aligned frames, usable memory, and giving them back.
    let before = memory::free_frames();
    let a = memory::alloc_frame().expect("a frame");
    let b = memory::alloc_frame().expect("a second frame");
    unsafe { (a as *mut u64).write(0xDEAD_BEEF) };
    let readback = unsafe { (a as *const u64).read() };
    if a != b && a % 4096 == 0 && b % 4096 == 0 && memory::free_frames() == before - 2 && readback == 0xDEAD_BEEF {
        kprintln!("frames ok");
    }
    memory::free_frame(a);
    memory::free_frame(b);
    memory::free_frame(b); // freeing twice must not hand the frame out twice
    if memory::free_frames() == before {
        kprintln!("frames freed");
    }

    // The heap: Box, Vec, String.
    let used_before = heap::used();
    {
        let boxed = Box::new(42u64);
        let mut numbers: Vec<u64> = Vec::new();
        for i in 0..10_000u64 {
            numbers.push(i);
        }
        let sum: u64 = numbers.iter().sum();
        let text: String = alloc::format!("heap {} {}", boxed, sum);
        kprintln!("{}", text);

        // An allocation that needs 4096 byte alignment.
        let page = Box::new(Page([0; 4096]));
        if (&*page as *const Page as usize) % 4096 == 0 {
            kprintln!("alignment ok");
        }

        // The heap starts at 1 MiB and may grow to 8 MiB: 3 MiB needs it to grow.
        let size_before = heap::size();
        let big: Vec<u8> = alloc::vec![7u8; 3 * 1024 * 1024];
        if heap::size() > size_before && big[3 * 1024 * 1024 - 1] == 7 {
            kprintln!("heap grew {} -> {}", size_before, heap::size());
        }

        // Past the limit an allocation fails cleanly instead of crashing.
        let mut huge: Vec<u8> = Vec::new();
        if huge.try_reserve(64 * 1024 * 1024).is_err() {
            kprintln!("heap limit ok");
        }
    }
    // Everything above was freed, so the heap is back where it started (and merged blocks can be reused).
    if heap::used() == used_before {
        kprintln!("heap balanced");
    }
    let again: Vec<u8> = alloc::vec![1u8; 6 * 1024 * 1024];
    if again.len() == 6 * 1024 * 1024 {
        kprintln!("heap reused");
    }
    drop(again);

    // Paging: the kernel is identity mapped, and the guard pages are not mapped at all.
    if paging::translate(0x10_0000) == Some(0x10_0000) {
        kprintln!("paging ok");
    }
    if paging::translate(paging::stack_guard()).is_none() && paging::translate(heap::end_guard()).is_none() {
        kprintln!("guard pages unmapped");
    }
    // Pages next to a guard page stay mapped (the 2 MiB page was split, not dropped).
    if paging::translate(heap::end_guard() - 4096).is_some() && paging::translate(heap::end_guard() + 4096).is_some() {
        kprintln!("split ok");
    }

    // Touching the guard page after the heap must fault.
    unsafe { core::ptr::read_volatile(heap::end_guard() as *const u8) };
    kprintln!("guard page was not protected");
    halt()
}
/* @arkzen:os:source:rs:main:end */

/* @arkzen:os:source:rs:handlers
part: kernel
*/
use crate::idt::ExceptionFrame;
use crate::platform::{exit_qemu, halt, QemuExit};

pub fn page_fault(frame: &mut ExceptionFrame) {
    let address: u64;
    unsafe { core::arch::asm!("mov {}, cr2", out(reg) address) }
    kprintln!("guard page fault at {:#x} error {:#x}", address, frame.error_code);
    if address == crate::heap::end_guard() {
        exit_qemu(QemuExit::Success);
    }
    halt()
}
/* @arkzen:os:source:rs:handlers:end */

/* @arkzen:os:image
formats: [elf, efi_app]
*/

/* @arkzen:os:run
emulator: qemu
machine: q35
ram: 128M
display: none
serial: stdio
*/

/* @arkzen:os:test:memory
kind: boot
timeout: 30
expect: ["memory map: \\d+ regions, \\d+ MiB usable", "frames ok", "frames freed", "heap 42 49995000", "alignment ok", "heap grew \\d+ -> \\d+", "heap limit ok", "heap balanced", "heap reused", "paging ok", "guard pages unmapped", "split ok", "guard page fault at 0x1800000"]
forbid: ["exception:", "panic", "was not protected"]
exit: isa-debug-exit
*/

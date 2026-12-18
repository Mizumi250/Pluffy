/* @arkzen:meta
name: os-aarch64-higher-half
version: 0.1.0
description: An aarch64 kernel running in the higher half (TTBR1) with the MMU on, aliases, split pages, guard pages and W^X on the QEMU virt machine
auth: false
*/

/* @arkzen:os:project
name: a64high
kind: kernel
arch: [aarch64]
language: rs
kernel_type: monolithic
license: MIT
*/

/* @arkzen:os:target:aarch64
triple: aarch64-unknown-none-softfloat
machine: virt
*/

/* @arkzen:os:config
features: [serial_log, heap]
log_level: info
panic: halt
banner: a64high kernel 0.1.0
*/

/* @arkzen:os:boot
firmware: direct
loader: custom
stack_size: 64K
*/

/* @arkzen:os:memory
physical: bitmap
guard_pages: true
paging:
  kernel_mapping: higher_half
heap:
  allocator: linked_list
  initial_size: 1M
  max_size: 4M
*/

/* @arkzen:os:interrupts
controller: gic
timer:
  source: generic
  hz: 100
irqs:
  - name: uart
    line: 33
    handler: handlers::on_uart
*/

/* @arkzen:os:driver:serial
class: serial
bus: platform
mmio:
  base: 0x09000000
  size: 0x1000
model: polling
exposes: serial
*/

/* @arkzen:os:source:rs:main
part: kernel
entry: true
*/
use alloc::{format, string::String, vec::Vec};
use crate::platform::{exit_qemu, halt, QemuExit};
use core::ptr::{read_volatile, write_volatile};

/// An address with no table behind it, and an address the module can map (four GiB window, after the RAM).
const HOLE: u64 = 0x20_0000_0000;
const ALIAS: u64 = 0x1_0000_0000;
const UART: u64 = 0x0900_0000;

#[no_mangle]
pub extern "C" fn kernel_main() -> ! {
    kprintln!("boot ok");
    kprintln!("paging on {}", paging::enabled());

    // identity mapping: code, stack, a device and an address nobody mapped
    let here = kernel_main as usize as u64;
    let local = 5u32;
    let on_stack = &local as *const u32 as u64;
    kprintln!("code high {}", here >= paging::HIGH_OFFSET);
    kprintln!("stack high {}", on_stack >= paging::HIGH_OFFSET);
    kprintln!("code translates {}", paging::translate(here) == Some(here - paging::HIGH_OFFSET));
    kprintln!("code low alias {}", paging::translate(here - paging::HIGH_OFFSET) == Some(here - paging::HIGH_OFFSET));
    let (kernel_start, kernel_end) = boot::kernel_range();
    kprintln!("kernel range physical {}", (kernel_start as u64) < 0x4400_0000 && (kernel_end as u64) < 0x4400_0000 && kernel_start as u64 >= 0x4000_0000);
    kprintln!("high pc {}", paging::HIGH_OFFSET == 0xFFFF_FF80_0000_0000);
    static MARK: u64 = 0x5555;
    let mark = &MARK as *const u64 as u64;
    kprintln!("data high {}", mark >= paging::HIGH_OFFSET && paging::translate(mark).is_some());
    kprintln!("device identity {}", paging::translate(UART) == Some(UART));
    kprintln!("hole unmapped {}", paging::translate(HOLE).is_none());

    // the heap and the frame allocator still work with the MMU on
    let mut numbers: Vec<u64> = Vec::new();
    for i in 0..1000 {
        numbers.push(i * 2);
    }
    let text: String = format!("heap {}", numbers.iter().sum::<u64>());
    kprintln!("{}", text);

    // one frame, seen through two addresses: the translation really happens
    let frame = memory::alloc_frame().unwrap();
    unsafe { write_volatile(frame as *mut u64, 0x1122_3344_5566_7788) };
    paging::map_page(ALIAS, frame, paging::WRITABLE).unwrap();
    kprintln!("alias translates {}", paging::translate(ALIAS) == Some(frame));
    kprintln!("alias reads {}", unsafe { read_volatile(ALIAS as *const u64) } == 0x1122_3344_5566_7788);
    unsafe { write_volatile((ALIAS + 8) as *mut u64, 42) };
    kprintln!("alias writes {}", unsafe { read_volatile((frame + 8) as *const u64) } == 42);
    paging::unmap_page(ALIAS).unwrap();
    kprintln!("alias gone {}", paging::translate(ALIAS).is_none());
    memory::free_frame(frame);

    // a 2 MiB page is split when one page in it changes, and the others stay mapped
    let page = memory::alloc_frame().unwrap();
    let next = page + 4096;
    kprintln!("next mapped {}", paging::translate(next) == Some(next));
    paging::unmap_page(page).unwrap();
    kprintln!("page unmapped {}", paging::translate(page).is_none());
    kprintln!("neighbours kept {}", paging::translate(page - 4096) == Some(page - 4096) && paging::translate(next) == Some(next));
    paging::map_page(page, page, paging::WRITABLE).unwrap();
    unsafe { write_volatile(page as *mut u64, 7) };
    kprintln!("page back {}", paging::translate(page) == Some(page) && unsafe { read_volatile(page as *const u64) } == 7);
    memory::free_frame(page);

    // guard pages
    let guard = paging::stack_guard();
    kprintln!("stack guard unmapped {}", paging::translate(guard).is_none());
    kprintln!("stack below the top mapped {}", paging::translate(guard + 4096).is_some());
    let end = heap::end_guard();
    kprintln!("heap guard unmapped {}", paging::translate(end).is_none());
    kprintln!("heap last page mapped {}", paging::translate(end - 4096).is_some());

    // W^X: RAM is never executed except the kernel text. Code written to a page runs only after protect() makes
    // the page executable (and read only).
    let code = memory::alloc_frame().unwrap();
    let program: [u8; 8] = [0x40, 0x05, 0x80, 0x52, 0xC0, 0x03, 0x5F, 0xD6];
    unsafe {
        core::ptr::copy_nonoverlapping(program.as_ptr(), code as *mut u8, program.len());
        core::arch::asm!("dc cvau, {0}", "dsb ish", "ic ivau, {0}", "dsb ish", "isb", in(reg) code, options(nostack));
    }
    paging::protect(code, paging::EXECUTABLE).unwrap();
    let run: extern "C" fn() -> u64 = unsafe { core::mem::transmute(code as usize) };
    kprintln!("protected page ran {}", run());
    memory::free_frame(code);

    // interrupts and the timer, with the MMU on
    let start = time::ticks();
    time::wait_ticks(10);
    kprintln!("timer after paging {}", time::ticks() - start >= 10);

    exit_qemu(QemuExit::Success);
    halt()
}
/* @arkzen:os:source:rs:main:end */

/* @arkzen:os:source:rs:handlers
part: kernel
*/
use core::sync::atomic::{AtomicU32, Ordering};

pub static RECEIVED: AtomicU32 = AtomicU32::new(0);

/// Runs for every serial interrupt: takes what arrived.
pub fn on_uart() {
    while let Some(_byte) = crate::serial::try_read_byte() {
        RECEIVED.fetch_add(1, Ordering::Relaxed);
    }
}
/* @arkzen:os:source:rs:handlers:end */

/* @arkzen:os:image
formats: [elf]
*/

/* @arkzen:os:run
emulator: qemu
machine: virt
ram: 128M
display: none
serial: stdio
*/

/* @arkzen:os:test:boot
kind: boot
timeout: 40
expect: ["^a64high kernel 0\\.1\\.0$", "^boot ok$", "^paging on true$", "^code high true$", "^stack high true$", "^code translates true$", "^code low alias true$", "^kernel range physical true$", "^high pc true$", "^data high true$", "^device identity true$", "^hole unmapped true$", "^heap 999000$", "^alias translates true$", "^alias reads true$", "^alias writes true$", "^alias gone true$", "^next mapped true$", "^page unmapped true$", "^neighbours kept true$", "^page back true$", "^stack guard unmapped true$", "^stack below the top mapped true$", "^heap guard unmapped true$", "^heap last page mapped true$", "^protected page ran 42$", "^timer after paging true$"]
forbid: ["exception:", "panic", "memory:", "heap:", "paging:"]
exit: poweroff
*/

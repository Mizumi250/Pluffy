/* @arkzen:meta
name: os-interrupts
version: 0.1.0
description: A kernel with an IDT, exception handlers, the PIC and a timer
auth: false
*/

/* @arkzen:os:project
name: interrupts-demo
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
firmware: direct
loader: custom
*/

/* @arkzen:os:memory
physical: bitmap
*/

/* @arkzen:os:interrupts
controller: pic
exceptions:
  - name: breakpoint
    handler: handlers::breakpoint
  - name: page_fault
    handler: handlers::page_fault
irqs:
  - name: timer
    line: 0
    handler: handlers::timer
timer:
  source: pit
  hz: 100
*/

/* @arkzen:os:source:rs:main
part: kernel
entry: true
*/
use crate::platform::halt;

#[no_mangle]
pub extern "C" fn kernel_main() -> ! {
    kprintln!("interrupts ready");

    // A breakpoint exception: the handler prints and execution continues.
    unsafe { core::arch::asm!("int3") }
    kprintln!("returned from breakpoint");

    // The timer: wait for 20 ticks (0.2 s at 100 Hz) and check the handler saw them.
    let start = crate::time::ticks();
    crate::time::wait_ticks(20);
    let elapsed = crate::time::ticks() - start;
    if elapsed >= 20 && handlers::timer_calls() >= 20 {
        kprintln!("timer ok: {} ticks", elapsed);
    } else {
        kprintln!("timer wrong: {} ticks, handler {}", elapsed, handlers::timer_calls());
    }

    // A page fault: read an address that is not mapped (the boot code maps the first GiB).
    unsafe { core::ptr::read_volatile(0x8000_0000usize as *const u8) };
    kprintln!("page fault was not raised");
    halt()
}
/* @arkzen:os:source:rs:main:end */

/* @arkzen:os:source:rs:handlers
part: kernel
*/
use crate::idt::ExceptionFrame;
use crate::platform::{exit_qemu, halt, QemuExit};
use core::sync::atomic::{AtomicU64, Ordering};

static TIMER_CALLS: AtomicU64 = AtomicU64::new(0);

/// Called for every timer tick (IRQ 0).
pub fn timer() {
    TIMER_CALLS.fetch_add(1, Ordering::Relaxed);
}

pub fn timer_calls() -> u64 {
    TIMER_CALLS.load(Ordering::Relaxed)
}

pub fn breakpoint(frame: &mut ExceptionFrame) {
    kprintln!("breakpoint handled, vector {}", frame.vector);
}

pub fn page_fault(frame: &mut ExceptionFrame) {
    let address: u64;
    unsafe { core::arch::asm!("mov {}, cr2", out(reg) address) }
    kprintln!("page fault handled: address {:#x} error {:#x}", address, frame.error_code);
    exit_qemu(QemuExit::Success);
    halt()
}
/* @arkzen:os:source:rs:handlers:end */

/* @arkzen:os:image
formats: [elf]
*/

/* @arkzen:os:run
emulator: qemu
machine: q35
ram: 128M
display: none
serial: stdio
*/

/* @arkzen:os:test:interrupts
kind: boot
timeout: 20
expect: ["interrupts ready", "breakpoint handled, vector 3", "returned from breakpoint", "timer ok: ", "page fault handled: address 0x80000000"]
forbid: ["exception:", "timer wrong"]
exit: isa-debug-exit
*/

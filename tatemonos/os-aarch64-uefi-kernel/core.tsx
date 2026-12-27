/* @arkzen:meta
name: os-aarch64-uefi-kernel
version: 0.1.0
description: The aarch64 system demo kernel started through UEFI by a generated EFI stub, booted with AAVMF
auth: false
*/

/* @arkzen:os:project
name: a64uefi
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
banner: a64uefi kernel 0.1.0
*/

/* @arkzen:os:boot
firmware: uefi
loader: none
stack_size: 64K
*/

/* @arkzen:os:memory
physical: bitmap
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
use alloc::{boxed::Box, format, string::String, vec::Vec};
use crate::platform::{exit_qemu, halt, QemuExit};

#[no_mangle]
pub extern "C" fn kernel_main() -> ! {
    kprintln!("boot ok");

    // frames
    let total = memory::total_frames();
    let before = memory::free_frames();
    kprintln!("frames {} free of {}", before, total);
    let a = memory::alloc_frame().unwrap();
    let b = memory::alloc_frame().unwrap();
    kprintln!("frames distinct {} aligned {}", a != b, a % 4096 == 0 && b % 4096 == 0);
    memory::free_frame(a);
    memory::free_frame(b);
    kprintln!("frames restored {}", memory::free_frames() == before);

    // heap
    let mut numbers: Vec<u64> = Vec::new();
    for i in 0..1000 {
        numbers.push(i * 2);
    }
    let boxed = Box::new(41u32);
    let text: String = format!("heap {} {}", numbers.iter().sum::<u64>(), *boxed + 1);
    kprintln!("{}", text);
    drop(numbers);

    // interrupts and the timer
    kprintln!("interrupts on {}", platform::interrupts_enabled());
    let start = time::ticks();
    time::wait_ticks(20);
    let ticks = time::ticks() - start;
    kprintln!("waited {} ticks, at least 20: {}", ticks, ticks >= 20);
    let ms = time::millis();
    kprintln!("clock ok {}", ms >= 190 && ms < 5000);
    let masked = platform::without_interrupts(|| platform::interrupts_enabled());
    kprintln!("masked inside {} restored {}", !masked, platform::interrupts_enabled());
    kprintln!("uart irq {}", 33);
    kprintln!("exception level {}", crate::platform::current_el());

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
formats: [elf, efi_app]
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
expect: ["^a64uefi kernel 0\\.1\\.0$", "^boot ok$", "^frames [0-9]+ free of [0-9]+$", "^frames distinct true aligned true$", "^frames restored true$", "^heap 999000 42$", "^interrupts on true$", "^waited [0-9]+ ticks, at least 20: true$", "^clock ok true$", "^masked inside true restored true$", "^uart irq 33$"]
forbid: ["exception:", "panic", "memory:", "heap:"]
exit: poweroff
*/

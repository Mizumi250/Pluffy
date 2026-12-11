/* @arkzen:meta
name: os-riscv64-system
version: 0.1.0
description: A riscv64 kernel with a frame allocator, a heap, a timer and an interrupt handler on the QEMU virt machine
auth: false
*/

/* @arkzen:os:project
name: rv64sys
kind: kernel
arch: [riscv64]
language: rs
kernel_type: monolithic
license: MIT
*/

/* @arkzen:os:target:riscv64
triple: riscv64gc-unknown-none-elf
machine: virt
*/

/* @arkzen:os:config
features: [serial_log, heap]
log_level: info
panic: halt
banner: rv64sys kernel 0.1.0
*/

/* @arkzen:os:boot
firmware: direct
loader: custom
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
controller: plic
timer:
  source: sbi
  hz: 100
irqs:
  - name: uart
    line: 10
    handler: handlers::on_uart
*/

/* @arkzen:os:driver:serial
class: serial
bus: platform
mmio:
  base: 0x10000000
  size: 0x100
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
    kprintln!("uart irq {}", 10);
    kprintln!("hart {}", crate::boot::hart_id());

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
expect: ["^rv64sys kernel 0\\.1\\.0$", "^boot ok$", "^frames [0-9]+ free of [0-9]+$", "^frames distinct true aligned true$", "^frames restored true$", "^heap 999000 42$", "^interrupts on true$", "^waited [0-9]+ ticks, at least 20: true$", "^clock ok true$", "^masked inside true restored true$", "^uart irq 10$"]
forbid: ["exception:", "panic", "memory:", "heap:"]
exit: poweroff
*/

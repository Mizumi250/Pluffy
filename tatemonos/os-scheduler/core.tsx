/* @arkzen:meta
name: os-scheduler
version: 0.1.0
description: A preemptive round robin scheduler where three tasks that never yield share the CPU
auth: false
*/

/* @arkzen:os:project
name: scheduler-demo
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
timer:
  source: pit
  hz: 100
*/

/* @arkzen:os:scheduler
policy: round_robin
preemptive: true
tick_hz: 100
max_tasks: 8
stack_size: 16K
idle_task: true
*/

/* @arkzen:os:source:rs:main
part: kernel
entry: true
*/
use crate::platform::{exit_qemu, halt, QemuExit};
use core::sync::atomic::{AtomicU64, Ordering};

static A: AtomicU64 = AtomicU64::new(0);
static B: AtomicU64 = AtomicU64::new(0);
static C: AtomicU64 = AtomicU64::new(0);

// These tasks never yield and never sleep. They can only share the CPU because the timer preempts them.
fn spin_a() {
    loop {
        A.fetch_add(1, Ordering::Relaxed);
    }
}
fn spin_b() {
    loop {
        B.fetch_add(1, Ordering::Relaxed);
    }
}
fn spin_c() {
    loop {
        C.fetch_add(1, Ordering::Relaxed);
    }
}

#[no_mangle]
pub extern "C" fn kernel_main() -> ! {
    kprintln!("scheduler ready: {} slots, task {} is {}", scheduler::MAX_TASKS, scheduler::current_id(), scheduler::current_name());
    scheduler::spawn("a", spin_a).unwrap();
    scheduler::spawn("b", spin_b).unwrap();
    scheduler::spawn("c", spin_c).unwrap();
    kprintln!("spawned, {} tasks", scheduler::task_count());

    // main sleeps for half a second while the three spinners run.
    let start = time::ticks();
    scheduler::sleep_ticks(50);
    let elapsed = time::ticks() - start;

    let (a, b, c) = (A.load(Ordering::Relaxed), B.load(Ordering::Relaxed), C.load(Ordering::Relaxed));
    kprintln!("all three ran: {}", a > 0 && b > 0 && c > 0);
    let (min, max) = (a.min(b).min(c), a.max(b).max(c));
    kprintln!("fair: {}", max <= min * 3);
    kprintln!("preempted: {}", scheduler::switches() > 10);
    kprintln!("slept {} ticks", elapsed);
    kprintln!("still {} tasks", scheduler::task_count());
    exit_qemu(QemuExit::Success);
    halt()
}
/* @arkzen:os:source:rs:main:end */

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

/* @arkzen:os:test:preemption
kind: boot
timeout: 20
expect: ["scheduler ready: 8 slots, task 0 is main", "spawned, 4 tasks", "all three ran: true", "fair: true", "preempted: true", "slept (5\\d|6\\d) ticks", "still 4 tasks"]
forbid: ["exception:", "panic"]
exit: isa-debug-exit
*/

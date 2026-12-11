/* @arkzen:meta
name: os-aarch64-scheduler
version: 0.1.0
description: A preemptive round robin scheduler on aarch64 where three tasks that never yield share the CPU
auth: false
*/

/* @arkzen:os:project
name: a64sched
kind: kernel
arch: [aarch64]
language: rs
license: MIT
*/

/* @arkzen:os:target:aarch64
triple: aarch64-unknown-none-softfloat
machine: virt
*/

/* @arkzen:os:boot
firmware: direct
loader: custom
*/

/* @arkzen:os:memory
physical: bitmap
*/

/* @arkzen:os:interrupts
controller: gic
timer:
  source: generic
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
static SHORT: AtomicU64 = AtomicU64::new(0);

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

// A task that returns: its slot is free again afterwards.
fn short_lived() {
    SHORT.fetch_add(1, Ordering::Relaxed);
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

    // slots are reused: more short tasks than there are slots
    for _ in 0..20 {
        scheduler::spawn("short", short_lived).unwrap();
        scheduler::sleep_ticks(2);
    }
    kprintln!("short tasks ran {}", SHORT.load(Ordering::Relaxed));
    kprintln!("after reuse {} tasks", scheduler::task_count());

    // a task that is running keeps the registers it had when it was preempted (the spinners count on)
    let before = A.load(Ordering::Relaxed);
    scheduler::sleep_ticks(10);
    kprintln!("spinner still counts {}", A.load(Ordering::Relaxed) > before);
    exit_qemu(QemuExit::Success);
    halt()
}
/* @arkzen:os:source:rs:main:end */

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

/* @arkzen:os:test:preemption
kind: boot
timeout: 40
expect: ["^scheduler ready: 8 slots, task 0 is main$", "^spawned, 4 tasks$", "^all three ran: true$", "^fair: true$", "^preempted: true$", "^slept (5\\d|6\\d) ticks$", "^still 4 tasks$", "^short tasks ran 20$", "^after reuse 4 tasks$", "^spinner still counts true$"]
forbid: ["exception:", "panic"]
exit: poweroff
*/

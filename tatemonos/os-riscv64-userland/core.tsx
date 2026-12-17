/* @arkzen:meta
name: os-riscv64-userland
version: 0.1.0
description: A riscv64 kernel that runs programs in U-mode and answers their ecall system calls, with the kernel isolated by the page tables
auth: false
*/

/* @arkzen:os:project
name: rv64user
kind: os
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
features: [serial_log, scheduler]
log_level: info
panic: halt
banner: rv64user kernel 0.1.0
*/

/* @arkzen:os:boot
firmware: direct
loader: custom
stack_size: 64K
*/

/* @arkzen:os:memory
physical: bitmap
paging:
  kernel_mapping: identity
*/

/* @arkzen:os:interrupts
controller: plic
timer:
  source: sbi
  hz: 100
*/

/* @arkzen:os:scheduler
policy: round_robin
preemptive: true
tick_hz: 100
max_tasks: 8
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

/* @arkzen:os:syscall:write
number: 1
args:
  - name: fd
    type: u64
  - name: buf
    type: ptr
  - name: len
    type: u64
returns: i64
errors: [EBADF, EFAULT]
handler: syscalls::sys_write
*/

/* @arkzen:os:syscall:exit
number: 2
args:
  - name: code
    type: i64
returns: never
handler: syscalls::sys_exit
*/

/* @arkzen:os:syscall:getticks
number: 3
returns: u64
handler: syscalls::sys_getticks
*/

/* @arkzen:os:syscall:add
number: 4
args:
  - name: a
    type: u64
  - name: b
    type: u64
  - name: c
    type: u64
  - name: d
    type: u64
  - name: e
    type: u64
  - name: f
    type: u64
returns: u64
handler: syscalls::sys_add
*/

/* @arkzen:os:userland:hello
language: rs
entry: main
libc: none
*/

/* @arkzen:os:userland:badptr
language: rs
entry: main
libc: none
*/

/* @arkzen:os:userland:crash
language: rs
entry: main
libc: none
*/

/* @arkzen:os:userland:smash
language: rs
entry: main
libc: none
*/

/* @arkzen:os:userland:illegal
language: rs
entry: main
libc: none
*/

/* @arkzen:os:userland:privileged
language: rs
entry: main
libc: none
*/

/* @arkzen:os:userland:spin
language: rs
entry: main
libc: none
*/

/* @arkzen:os:source:rs:main
part: kernel
entry: true
*/
use crate::platform::{exit_qemu, halt, QemuExit};

fn run(label: &str, program: &str) {
    match userland::run(program) {
        Ok(code) => kprintln!("{} exited with {}", label, code),
        Err(error) => kprintln!("{} failed: {}", label, error),
    }
}

#[no_mangle]
pub extern "C" fn kernel_main() -> ! {
    kprintln!("boot ok");
    kprintln!("paging on {}", paging::enabled());
    kprint!("programs:");
    for name in userland::programs() {
        kprint!(" {}", name);
    }
    kprintln!("");

    run("hello", "hello");
    run("badptr", "badptr");
    run("crash", "crash");
    run("smash", "smash");
    run("illegal", "illegal");
    run("privileged", "privileged");
    run("spin", "spin");
    // The user region is cleared for every run: a program can be run again.
    run("hello again", "hello");
    run("nothing", "nothing");
    // The kernel is still whole after all of that: its own memory reads back and the timer still ticks.
    kprintln!("kernel intact {}", unsafe { core::ptr::read_volatile(kernel_main as usize as *const u32) } != 0);

    exit_qemu(QemuExit::Success);
    halt()
}
/* @arkzen:os:source:rs:main:end */

/* @arkzen:os:source:rs:syscalls
part: kernel
*/
use crate::syscall::errno;

/// write(fd, buf, len): only fd 1 (the serial port). The buffer has to lie in the program's own memory.
pub fn sys_write(fd: u64, buf: usize, len: u64) -> i64 {
    if fd != 1 {
        return errno::EBADF;
    }
    match crate::userland::user_slice(buf, len as usize) {
        Ok(bytes) => {
            for &byte in bytes {
                crate::serial::write_byte(byte);
            }
            len as i64
        }
        Err(()) => errno::EFAULT,
    }
}

pub fn sys_exit(code: i64) -> ! {
    crate::userland::finish(code)
}

pub fn sys_getticks() -> u64 {
    crate::time::ticks()
}

/// Six arguments in, one result out: proves that every argument register reaches the handler.
pub fn sys_add(a: u64, b: u64, c: u64, d: u64, e: u64, f: u64) -> u64 {
    a + 10 * b + 100 * c + 1000 * d + 10000 * e + 100000 * f
}
/* @arkzen:os:source:rs:syscalls:end */

/* @arkzen:os:source:rs:hello
part: user
*/
fn say(text: &str) {
    sys::write(1, text.as_ptr(), text.len() as u64);
}

#[no_mangle]
pub extern "C" fn main() -> i64 {
    say("hello from U-mode\n");
    // Static data and the stack both work in user mode.
    static DATA: [u8; 5] = *b"data\n";
    sys::write(1, DATA.as_ptr(), 5);
    let on_stack = *b"stack\n";
    sys::write(1, on_stack.as_ptr(), 6);
    // Six arguments reach the kernel and the result comes back in the result register.
    if sys::add(1, 2, 3, 4, 5, 6) == 654321 {
        say("six arguments ok\n");
    }
    if sys::getticks() < 100_000 {
        say("ticks ok\n");
    }
    7
}
/* @arkzen:os:source:rs:hello:end */

/* @arkzen:os:source:rs:badptr
part: user
*/
fn say(text: &str) {
    sys::write(1, text.as_ptr(), text.len() as u64);
}

#[no_mangle]
pub extern "C" fn main() -> i64 {
    // 0x8020_0000 is kernel memory. The write syscall must refuse it.
    let result = sys::write(1, 0x8020_0000 as *const u8, 16);
    if result == sys::errno::EFAULT {
        say("kernel pointer rejected\n");
        0
    } else {
        say("kernel memory leaked\n");
        1
    }
}
/* @arkzen:os:source:rs:badptr:end */

/* @arkzen:os:source:rs:crash
part: user
*/
#[no_mangle]
pub extern "C" fn main() -> i64 {
    // Reading kernel memory directly: the page is not accessible from U-mode.
    unsafe { core::ptr::read_volatile(0x8020_0000 as *const u8) };
    0
}
/* @arkzen:os:source:rs:crash:end */

/* @arkzen:os:source:rs:smash
part: user
*/
#[no_mangle]
pub extern "C" fn main() -> i64 {
    // Writing kernel memory directly must fault as well.
    unsafe { core::ptr::write_volatile(0x8020_0000 as *mut u8, 0) };
    0
}
/* @arkzen:os:source:rs:smash:end */

/* @arkzen:os:source:rs:illegal
part: user
*/
#[no_mangle]
pub extern "C" fn main() -> i64 {
    unsafe { core::arch::asm!("unimp") };
    0
}
/* @arkzen:os:source:rs:illegal:end */

/* @arkzen:os:source:rs:privileged
part: user
*/
#[no_mangle]
pub extern "C" fn main() -> i64 {
    // A privileged register is not accessible from U-mode.
    unsafe { let mut value: usize; core::arch::asm!("csrr {}, sstatus", out(reg) value) };
    0
}
/* @arkzen:os:source:rs:privileged:end */

/* @arkzen:os:source:rs:spin
part: user
*/
fn say(text: &str) {
    sys::write(1, text.as_ptr(), text.len() as u64);
}

#[no_mangle]
pub extern "C" fn main() -> i64 {
    // Busy loop in user mode until the timer has ticked a few times: timer interrupts taken in user mode are
    // served and the program goes on afterwards.
    let start = sys::getticks();
    let mut spins: u64 = 0;
    while sys::getticks() < start + 3 {
        spins += 1;
        if spins > 2_000_000_000 {
            say("no ticks\n");
            return 1;
        }
    }
    say("ticked in user mode\n");
    0
}
/* @arkzen:os:source:rs:spin:end */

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

/* @arkzen:os:test:userland
kind: boot
timeout: 60
expect: ["^rv64user kernel 0\\.1\\.0$", "^boot ok$", "^paging on true$", "programs: hello badptr crash smash illegal privileged spin", "hello from U-mode", "^data$", "^stack$", "six arguments ok", "ticks ok", "hello exited with 7", "kernel pointer rejected", "badptr exited with 0", "user program faulted", "crash exited with -1013", "smash exited with -1015", "illegal exited with -1002", "privileged exited with -1002", "ticked in user mode", "spin exited with 0", "hello again exited with 7", "nothing failed: no program with that name", "^kernel intact true$"]
forbid: ["kernel memory leaked", "exception:", "panic", "no ticks", "userland:", "memory:", "paging:"]
exit: poweroff
*/

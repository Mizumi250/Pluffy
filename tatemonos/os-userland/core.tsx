/* @arkzen:meta
name: os-userland
version: 0.1.0
description: Ring 3 programs that make syscalls, with isolation from the kernel
auth: false
*/

/* @arkzen:os:project
name: userland-demo
kind: os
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
    kprint!("programs:");
    for name in userland::programs() {
        kprint!(" {}", name);
    }
    kprintln!("");

    run("hello", "hello");
    run("badptr", "badptr");
    run("crash", "crash");
    run("illegal", "illegal");
    run("privileged", "privileged");
    // The user region is reset for every run: a program can be run again.
    run("hello again", "hello");
    run("nothing", "nothing");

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
/* @arkzen:os:source:rs:syscalls:end */

/* @arkzen:os:source:rs:hello
part: user
*/
fn say(text: &str) {
    sys::write(1, text.as_ptr(), text.len() as u64);
}

#[no_mangle]
pub extern "C" fn main() -> i64 {
    say("hello from ring 3\n");
    // Static data and the stack both work in ring 3.
    static DATA: [u8; 5] = *b"data\n";
    sys::write(1, DATA.as_ptr(), 5);
    let on_stack = *b"stack\n";
    sys::write(1, on_stack.as_ptr(), 6);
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
    // 0x100000 is kernel memory. The write syscall must refuse it.
    let result = sys::write(1, 0x10_0000 as *const u8, 16);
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
    // Reading kernel memory directly: the page is not accessible from ring 3.
    unsafe { core::ptr::read_volatile(0x10_0000 as *const u8) };
    0
}
/* @arkzen:os:source:rs:crash:end */

/* @arkzen:os:source:rs:illegal
part: user
*/
#[no_mangle]
pub extern "C" fn main() -> i64 {
    unsafe { core::arch::asm!("ud2") };
    0
}
/* @arkzen:os:source:rs:illegal:end */

/* @arkzen:os:source:rs:privileged
part: user
*/
#[no_mangle]
pub extern "C" fn main() -> i64 {
    // hlt is a privileged instruction.
    unsafe { core::arch::asm!("hlt") };
    0
}
/* @arkzen:os:source:rs:privileged:end */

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

/* @arkzen:os:test:userland
kind: boot
timeout: 30
expect: ["programs: hello badptr crash illegal privileged", "hello from ring 3", "^data$", "^stack$", "ticks ok", "hello exited with 7", "kernel pointer rejected", "badptr exited with 0", "user program faulted: vector 14", "crash exited with -1014", "user program faulted: vector 6", "illegal exited with -1006", "user program faulted: vector 13", "privileged exited with -1013", "hello again exited with 7", "nothing failed: no program with that name"]
forbid: ["kernel memory leaked", "exception:", "panic"]
exit: isa-debug-exit
*/

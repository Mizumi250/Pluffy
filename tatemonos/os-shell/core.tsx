/* @arkzen:meta
name: os-shell
version: 0.1.0
description: A kernel shell with a line editor, history, filesystem commands, user programs and commands of your own
auth: false
*/

/* @arkzen:os:project
name: shell-demo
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

/* @arkzen:os:config
features: [serial_log, framebuffer_console]
*/

/* @arkzen:os:memory
physical: bitmap
heap:
  allocator: linked_list
  initial_size: 4M
  max_size: 16M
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
max_tasks: 4
*/

/* @arkzen:os:driver:keyboard
class: keyboard
bus: platform
ports: [0x60, 0x64]
irq: 1
model: interrupt
exposes: keyboard
*/

/* @arkzen:os:driver:framebuffer
class: framebuffer
bus: platform
mmio:
  base: 0xB8000
  size: 0x1000
exposes: console
*/

/* @arkzen:os:fs
type: ramfs
root: rootfs
vfs: true
mounts:
  - path: /
    device: initramfs
    type: ramfs
  - path: /ro
    device: initramfs
    type: tarfs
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

/* @arkzen:os:userland:hello
language: rs
entry: main
libc: none
*/

/* @arkzen:os:shell
prompt: "> "
history: true
line_edit: true
builtins: [help, echo, clear, halt, shutdown, history, uptime, mem, pwd, cd, ls, cat, mkdir, rm, touch, write, append, run, ping, pong, rows]
*/

/* @arkzen:os:source:rs:main
part: kernel
entry: true
*/
fn check(line: &str) {
    let status = shell::exec(line);
    kprintln!("[{}] -> {}", line, status);
}

#[no_mangle]
pub extern "C" fn kernel_main() -> ! {
    kprintln!("shell fixture ready");

    // Running lines directly: quoting, errors, directories, files, memory, time and user programs.
    check("help");
    check("echo \"two words\"   'single quoted' plain");
    check("echo \"open");
    check("echo 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17");
    check("cd docs");
    check("pwd");
    check("ls");
    check("cd /docs/notes");
    check("pwd");
    check("cd ../../etc");
    check("pwd");
    check("cd /nope");
    check("cd /etc/motd");
    check("cd");
    check("cat /etc/motd docs/readme.txt");
    check("cat /nope");
    check("ls /docs/readme.txt");
    check("mkdir /tmp");
    check("write /tmp/a.txt hello world");
    check("append /tmp/a.txt \"more   spaced\"");
    check("cat /tmp/a.txt");
    check("touch /tmp/b");
    check("ls /tmp");
    check("rm /tmp");
    check("rm /tmp/a.txt /tmp/b");
    check("rm /tmp");
    check("ls /tmp");
    check("write /ro/x text");
    check("write /tmp");
    check("mem");
    check("uptime");
    check("run");
    check("run hello");
    check("run nothing");
    check("nosuch");
    check("history");

    // clear blanks the screen and sends the clear sequence to the serial port.
    shell::exec("clear");
    let mut row = [0u8; 80];
    kprintln!("clear row0 len {}", vga::read_row(0, &mut row));

    // From here on the keyboard drives the shell. The last typed command is shutdown.
    shell::run()
}
/* @arkzen:os:source:rs:main:end */

/* @arkzen:os:source:rs:custom
part: kernel
*/
use core::sync::atomic::{AtomicU32, Ordering};

static PINGS: AtomicU32 = AtomicU32::new(0);
static PONGS: AtomicU32 = AtomicU32::new(0);

pub fn shell_ping(_args: &[&str]) -> i32 {
    kprintln!("ping {}", PINGS.fetch_add(1, Ordering::Relaxed) + 1);
    0
}

pub fn shell_pong(_args: &[&str]) -> i32 {
    kprintln!("pong {}", PONGS.fetch_add(1, Ordering::Relaxed) + 1);
    0
}

/// Prints every screen row that holds text, so a test can see what the editor drew.
pub fn shell_rows(_args: &[&str]) -> i32 {
    let mut rows = [[0u8; 80]; 25];
    let mut lens = [0usize; 25];
    for r in 0..25 {
        lens[r] = crate::vga::read_row(r, &mut rows[r]);
    }
    for r in 0..25 {
        if lens[r] > 0 {
            kprintln!("row {}: {}", r, core::str::from_utf8(&rows[r][..lens[r]]).unwrap_or("?"));
        }
    }
    0
}
/* @arkzen:os:source:rs:custom:end */

/* @arkzen:os:source:rs:syscalls
part: kernel
*/
use crate::syscall::errno;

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
    7
}
/* @arkzen:os:source:rs:hello:end */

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

/* @arkzen:os:test:shell
kind: boot
timeout: 120
input: ["e", "c", "h", "o", "spc", "a", "l", "p", "h", "a", "ret", "e", "c", "h", "o", "spc", "b", "t", "a", "left", "left", "e", "ret", "x", "e", "c", "h", "o", "spc", "g", "a", "m", "m", "home", "delete", "end", "a", "ret", "e", "c", "h", "o", "spc", "d", "e", "e", "l", "t", "a", "left", "left", "left", "backspace", "ret", "e", "c", "h", "o", "spc", "w", "r", "o", "n", "g", "ctrl-u", "e", "c", "h", "o", "spc", "e", "p", "s", "i", "l", "o", "n", "ret", "e", "c", "h", "o", "spc", "z", "e", "t", "a", "ctrl-c", "e", "c", "h", "o", "spc", "e", "t", "a", "ret", "r", "o", "w", "s", "ret", "p", "i", "n", "g", "ret", "p", "o", "n", "g", "ret", "e", "c", "h", "o", "spc", "x", "ret", "h", "i", "s", "t", "o", "r", "y", "ret", "up", "up", "up", "ret", "up", "up", "down", "ret", "e", "c", "h", "o", "spc", "d", "r", "up", "down", "a", "f", "ret", "c", "a", "t", "spc", "slash", "e", "t", "c", "slash", "m", "o", "t", "d", "ret", "n", "o", "s", "u", "c", "h", "ret", "s", "h", "u", "t", "d", "o", "w", "n", "ret"]
expect: ["shell fixture ready", "^help +list the commands$", "^history +list the lines typed so far$", "^ping +defined in your code$", "^two words single quoted plain$", "^shell: unterminated quote$", "^shell: too many arguments$", "^/docs$", "^notes/$", "^readme\\.txt  35$", "^/docs/notes$", "^/etc$", "^cd: /nope: no such file or directory$", "^cd: /etc/motd: not a directory$", "^welcome to the ram disk$", "^Pluffy filesystem demo$", "^second line$", "^cat: /nope: no such file or directory$", "^/docs/readme\\.txt  35$", "^hello world$", "^more   spaced$", "^a\\.txt  26$", "^b  0$", "^rm: /tmp: directory not empty$", "^write: /ro/x: read-only file system$", "^usage: write <file> <text\\.\\.\\.>$", "^frames: \\d+ free of \\d+ \\(4 KiB each\\)$", "^heap: \\d+ used of \\d+ bytes$", "^up \\d+\\.\\d{3} s \\(\\d+ ticks at 100 Hz\\)$", "^programs: hello$", "hello from ring 3", "^hello exited with 7$", "^run: nothing: ", "^\\[run hello\\] -> 7$", "^\\[nosuch\\] -> 127$", "^\\[history\\] -> 0$", "clear row0 len 0$", "\\x1b\\[2J", "^row \\d+: > echo alpha$", "^row \\d+: > echo beta$", "^row \\d+: > echo gamma$", "^row \\d+: > echo delta$", "^row \\d+: > echo epsilon$", "^row \\d+: > echo zeta\\^C$", "^row \\d+: > echo eta$", "^alpha$", "^beta$", "^gamma$", "^delta$", "^epsilon$", "> echo zeta\\^C$", "^eta$", "^ping 1$", "^pong 1$", "^x$", "^  1  echo alpha$", "^  6  echo eta$", "^ 11  history$", "^pong 2$", "^pong 3$", "^draf$", "^shell: nosuch: command not found$", "^Shutting down\\.$"]
forbid: ["^wrong$", "^zeta$", "^ *\\d+  echo (wrong|zeta)$", "exception:", "panic"]
exit: isa-debug-exit
*/

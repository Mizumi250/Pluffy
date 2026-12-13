/* @arkzen:meta
name: os-aarch64-shell
version: 0.1.0
description: A kernel shell on aarch64 with quoting, directories, files in a ramfs and a read only tarfs, memory, time and a command of your own
auth: false
*/

/* @arkzen:os:project
name: a64shell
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

/* @arkzen:os:shell
prompt: "> "
history: true
line_edit: true
builtins: [help, echo, clear, halt, shutdown, history, uptime, mem, pwd, cd, ls, cat, mkdir, rm, touch, write, append, ping, pong]
*/

/* @arkzen:os:source:rs:main
part: kernel
entry: true
*/
use crate::platform::{exit_qemu, halt, QemuExit};

fn check(line: &str) {
    let status = shell::exec(line);
    kprintln!("[{}] -> {}", line, status);
}

#[no_mangle]
pub extern "C" fn kernel_main() -> ! {
    kprintln!("shell fixture ready");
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
    check("nosuch");
    check("history");
    check("clear");
    check("nosuch");

    // The test ends here. A test that types into the terminal replaces this tail with shell::run().
    exit_qemu(QemuExit::Success);
    halt()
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
/* @arkzen:os:source:rs:custom:end */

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

/* @arkzen:os:test:shell
kind: boot
timeout: 60
expect: ["shell fixture ready", "^help +list the commands$", "^history +list the lines typed so far$", "^ping +defined in your code$", "^two words single quoted plain$", "^shell: unterminated quote$", "^shell: too many arguments$", "^/docs$", "^notes/$", "^readme\\.txt  35$", "^/docs/notes$", "^/etc$", "^cd: /nope: no such file or directory$", "^cd: /etc/motd: not a directory$", "^welcome to the ram disk$", "^Pluffy filesystem demo$", "^second line$", "^cat: /nope: no such file or directory$", "^/docs/readme\\.txt  35$", "^more   spaced$", "^a\\.txt  26$", "^b  0$", "^rm: /tmp: directory not empty$", "^write: /ro/x: read-only file system$", "^usage: write <file> <text\\.\\.\\.>$", "^frames: \\d+ free of \\d+ \\(4 KiB each\\)$", "^heap: \\d+ used of \\d+ bytes$", "^up \\d+\\.\\d{3} s \\(\\d+ ticks at 100 Hz\\)$", "^\\[nosuch\\] -> 127$", "^\\[history\\] -> 0$", "\\x1b\\[2J", "\\[clear\\] -> 0$"]
forbid: ["exception:", "panic", "^memory: ", "^heap: [^0-9]"]
exit: poweroff
*/

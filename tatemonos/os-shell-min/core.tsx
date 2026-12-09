/* @arkzen:meta
name: os-shell-min
version: 0.1.0
description: The smallest shell, with no heap, a read-only filesystem, a polled keyboard, no editing or history, and a builtin of your own replacing echo
auth: false
*/

/* @arkzen:os:project
name: shell-min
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

/* @arkzen:os:scheduler
policy: round_robin
preemptive: false
max_tasks: 4
*/

/* @arkzen:os:driver:keyboard
class: keyboard
bus: platform
ports: [0x60, 0x64]
model: polling
exposes: keyboard
*/

/* @arkzen:os:fs
type: tarfs
root: rootfs
*/

/* @arkzen:os:shell
prompt: "$ "
builtins: [help, echo, pwd, cd, ls, cat, shutdown]
*/

/* @arkzen:os:source:rs:main
part: kernel
entry: true
*/
#[no_mangle]
pub extern "C" fn kernel_main() -> ! {
    kprintln!("min shell ready");
    kprintln!("direct {}", shell::exec("pwd"));
    shell::exec("echo a b");
    shell::run()
}
/* @arkzen:os:source:rs:main:end */

/* @arkzen:os:source:rs:mine
part: kernel
*/
/// Replaces the generated echo.
pub fn shell_echo(args: &[&str]) -> i32 {
    kprint!("echo says:");
    for word in &args[1..] {
        kprint!(" {}", word);
    }
    kprintln!();
    0
}
/* @arkzen:os:source:rs:mine:end */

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

/* @arkzen:os:test:typing
kind: boot
timeout: 60
input: ["e", "c", "h", "o", "spc", "h", "i", "ret", "e", "c", "h", "o", "spc", "a", "b", "left", "x", "ret", "e", "c", "h", "o", "spc", "q", "up", "ret", "e", "c", "h", "o", "spc", "c", "c", "backspace", "d", "ret", "l", "s", "ret", "c", "a", "t", "spc", "slash", "e", "t", "c", "slash", "m", "o", "t", "d", "ret", "c", "d", "spc", "d", "o", "c", "s", "ret", "p", "w", "d", "ret", "t", "o", "u", "c", "h", "spc", "x", "ret", "s", "h", "u", "t", "d", "o", "w", "n", "ret"]
expect: ["min shell ready", "^echo says: hi$", "^echo says: abx$", "^echo says: q$", "^echo says: cd$", "^docs/$", "^etc/$", "^welcome to the ram disk$", "^/docs$", "^shell: touch: command not found$", "^/$", "^direct 0$", "^echo says: a b$", "^Shutting down\\.$"]
forbid: ["exception:", "panic", "^history"]
exit: isa-debug-exit
*/

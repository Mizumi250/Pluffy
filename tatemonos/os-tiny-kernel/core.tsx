/* @arkzen:meta
name: os-tiny-kernel
version: 0.1.0
description: A kernel that prints a line, checks the boot hand-off and exits QEMU
auth: false
*/

/* @arkzen:os:project
name: tiny
kind: kernel
arch: [x86_64]
language: rs
kernel_type: monolithic
license: MIT
*/

/* @arkzen:os:target:x86_64
triple: x86_64-unknown-none
machine: q35
red_zone: false
*/

/* @arkzen:os:config
features: [serial_log]
log_level: info
panic: halt
banner: tiny kernel 0.1.0
*/

/* @arkzen:os:boot
firmware: direct
loader: custom
stack_size: 64K
*/

/* @arkzen:os:memory
physical: bitmap
*/

/* @arkzen:os:driver:serial
class: serial
bus: platform
ports: [0x3F8]
model: polling
exposes: serial
*/

/* @arkzen:os:source:rs:main
part: kernel
entry: true
*/
// The boot code, the serial driver and the panic handler are generated. This file is the kernel entry.
use crate::platform::{exit_qemu, halt, QemuExit};

#[no_mangle]
pub extern "C" fn kernel_main() -> ! {
    kprintln!("boot ok");
    kprintln!("multiboot magic {:#x}", crate::boot::multiboot_magic());
    exit_qemu(QemuExit::Success);
    halt()
}
/* @arkzen:os:source:rs:main:end */

/* @arkzen:os:image
formats: [elf]
checksums: sha256
*/

/* @arkzen:os:run
emulator: qemu
machine: q35
ram: 128M
display: none
serial: stdio
*/

/* @arkzen:os:test:boots
kind: boot
timeout: 20
expect: ["tiny kernel 0\\.1\\.0", "boot ok", "multiboot magic 0x2badb002"]
forbid: ["panic"]
exit: isa-debug-exit
*/

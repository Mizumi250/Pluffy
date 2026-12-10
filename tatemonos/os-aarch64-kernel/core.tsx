/* @arkzen:meta
name: os-aarch64-kernel
version: 0.1.0
description: An aarch64 kernel for the QEMU virt machine that prints lines, reads its boot state and powers the machine off
auth: false
*/

/* @arkzen:os:project
name: a64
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
features: [serial_log]
log_level: info
panic: halt
banner: a64 kernel 0.1.0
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
// The boot code, the serial driver and the panic handler are generated. This file is the kernel entry.
use crate::platform::{exit_qemu, halt, QemuExit};

#[no_mangle]
pub extern "C" fn kernel_main() -> ! {
    kprintln!("boot ok");
    kprintln!("exception level {}", crate::platform::current_el());
    let (start, end) = crate::boot::kernel_range();
    kprintln!("kernel image {:#x}..{:#x}", start, end);
    kprintln!("device tree at {:#x}", crate::boot::dtb_addr());
    // math and slices need no runtime support beyond core
    let mut sum = 0u64;
    for i in 1..=100u64 {
        sum += i;
    }
    kprintln!("sum {}", sum);
    exit_qemu(QemuExit::Success);
    halt()
}
/* @arkzen:os:source:rs:main:end */

/* @arkzen:os:image
formats: [elf, bin]
checksums: sha256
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
timeout: 30
expect: ["^a64 kernel 0\\.1\\.0$", "^boot ok$", "^exception level 1$", "^kernel image 0x40080000\\.\\.0x[0-9a-f]+$", "^device tree at 0x[0-9a-f]+$", "^sum 5050$"]
forbid: ["exception:", "panic"]
exit: poweroff
*/

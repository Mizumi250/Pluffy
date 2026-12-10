/* @arkzen:meta
name: os-riscv64-kernel
version: 0.1.0
description: A riscv64 kernel for the QEMU virt machine that prints lines, reads its boot state and powers the machine off
auth: false
*/

/* @arkzen:os:project
name: rv64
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
features: [serial_log]
log_level: info
panic: halt
banner: rv64 kernel 0.1.0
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
  base: 0x10000000
  size: 0x100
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
    kprintln!("hart {}", crate::boot::hart_id());
    let (start, end) = crate::boot::kernel_range();
    kprintln!("kernel image {:#x}..{:#x}", start, end);
    kprintln!("device tree at {:#x}", crate::boot::dtb_addr());
    if crate::boot::dtb_addr() == 0 {
        kprintln!("no device tree");
    }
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
expect: ["^rv64 kernel 0\\.1\\.0$", "^boot ok$", "^hart [0-9]+$", "^kernel image 0x80200000\\.\\.0x[0-9a-f]+$", "^device tree at 0x[1-9a-f][0-9a-f]*$", "^sum 5050$"]
forbid: ["exception:", "panic"]
exit: poweroff
*/

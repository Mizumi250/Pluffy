/* @arkzen:meta
name: os-aarch64-bootapp
version: 0.1.0
description: A boot app with no OS that prints primes and powers the machine off
auth: false
*/

/* @arkzen:os:project
name: a64
kind: bootapp
arch: [aarch64]
language: rs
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
banner: a64 bootapp 0.1.0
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
// A boot app: no OS, no tasks. The boot code, the serial port and the panic handler are generated.
// This file is the whole program. When app_main returns, the machine powers off.

fn is_prime(n: u32) -> bool {
    if n < 2 {
        return false;
    }
    let mut d = 2;
    while d * d <= n {
        if n % d == 0 {
            return false;
        }
        d += 1;
    }
    true
}

pub fn app_main() {
    kprintln!("boot ok");
    let mut count = 0;
    let mut last = 0;
    for n in 0..100u32 {
        if is_prime(n) {
            count += 1;
            last = n;
        }
    }
    kprintln!("primes below 100: {}", count);
    kprintln!("largest prime: {}", last);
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

/* @arkzen:os:test:boots
kind: boot
timeout: 40
expect: ["^a64 bootapp 0\\.1\\.0$", "^boot ok$", "^primes below 100: 25$", "^largest prime: 97$"]
forbid: ["panic", "exception:"]
exit: poweroff
*/

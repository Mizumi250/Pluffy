/* @arkzen:meta
name: os-aarch64-uefi
version: 0.1.0
description: A UEFI application in Rust for aarch64 that prints primes, booted in QEMU with AAVMF
auth: false
*/

/* @arkzen:os:project
name: tiny-uefi-a64
kind: bootapp
arch: [aarch64]
language: rs
license: MIT
*/

/* @arkzen:os:target:aarch64
machine: virt
*/

/* @arkzen:os:config
banner: tiny uefi a64 0.1.0
*/

/* @arkzen:os:boot
firmware: uefi
loader: none
*/

/* @arkzen:os:source:rs:main
part: kernel
entry: true
*/
// A UEFI application: the firmware loads it and calls efi_main (generated), which prints the banner and calls app_main.
// kprintln! writes to the firmware console. qemu_exit stops QEMU, and means nothing on real hardware.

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
    kprintln!("uefi ok");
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
    crate::rt::qemu_exit(true);
}
/* @arkzen:os:source:rs:main:end */

/* @arkzen:os:image
formats: [efi_app]
checksums: sha256
*/

/* @arkzen:os:run
emulator: qemu
machine: virt
ram: 256M
display: none
serial: stdio
*/

/* @arkzen:os:test:boots
kind: boot
timeout: 90
expect: ["tiny uefi a64 0\\.1\\.0", "uefi ok", "primes below 100: 25", "largest prime: 97"]
forbid: ["panic"]
exit: poweroff
*/

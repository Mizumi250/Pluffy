/* @arkzen:meta
name: os-firmware-lm3s6965
version: 0.1.0
description: Cortex-M3 firmware that runs in QEMU on the Stellaris LM3S6965EVB
auth: false
*/

/* @arkzen:os:project
name: counter
kind: firmware
arch: [arm-cortex-m]
language: rs
license: MIT
*/

/* @arkzen:os:target:arm-cortex-m
triple: thumbv7m-none-eabi
*/

/* @arkzen:os:board
name: qemu-lm3s6965evb
chip: lm3s6965
runtime: bare
*/

/* @arkzen:os:image
formats: [elf, bin]
checksums: sha256
*/

/* @arkzen:os:source:rs:main
part: kernel
entry: true
*/
// Firmware with no OS: the generated reset handler sets up .data and .bss and calls main.
static GREETING: &str = "firmware up";
static mut COUNTER: u32 = 5; // lives in .data, so the reset handler must copy it from flash
static mut ZEROED: [u32; 64] = [0; 64]; // lives in .bss, so it must be zeroed

#[no_mangle]
pub extern "C" fn main() -> ! {
    kprintln!("{}", GREETING);
    unsafe {
        let counter = core::ptr::addr_of_mut!(COUNTER);
        let zeroed = core::ptr::addr_of!(ZEROED);
        kprintln!("data copied {}", counter.read_volatile() == 5);
        kprintln!("bss zeroed {}", (0..64).all(|i| (zeroed as *const u32).add(i).read_volatile() == 0));
        for i in 0..10 {
            counter.write_volatile(counter.read_volatile() + i);
        }
        kprintln!("counter {}", counter.read_volatile());
    }
    let sum: u32 = (1..=100u32).sum();
    kprintln!("sum {}", sum);
    crate::platform::exit(true)
}
/* @arkzen:os:source:rs:main:end */

/* @arkzen:os:run
emulator: qemu
display: none
serial: stdio
*/

/* @arkzen:os:test:boots
kind: boot
timeout: 40
expect: ["^firmware up$", "^data copied true$", "^bss zeroed true$", "^counter 50$", "^sum 5050$"]
forbid: ["panic", "fault:"]
exit: poweroff
*/

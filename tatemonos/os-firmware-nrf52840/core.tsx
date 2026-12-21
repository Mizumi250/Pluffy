/* @arkzen:meta
name: os-firmware-nrf52840
version: 0.1.0
description: Cortex-M4 firmware for an nRF52840, built and checked but never run
auth: false
*/

/* @arkzen:os:project
name: blinky
kind: firmware
arch: [arm-cortex-m]
language: rs
license: MIT
*/

/* @arkzen:os:target:arm-cortex-m
triple: thumbv7em-none-eabi
*/

/* @arkzen:os:board
name: nrf52840
chip: nrf52840
runtime: bare
flash: 1M
peripherals:
  - gpio:
      pins: [13]
flash_tool: probe_rs
*/

/* @arkzen:os:image
formats: [elf, bin]
checksums: sha256
*/

/* @arkzen:os:source:rs:main
part: kernel
entry: true
*/
// Firmware for a real board: Pluffy generates the vector table, the reset handler and the linker script.
// The pins and peripherals are yours: this loop only keeps a counter, a real program writes the chip's registers here.
static mut TICKS: u32 = 0;

#[no_mangle]
pub extern "C" fn main() -> ! {
    loop {
        unsafe {
            let ticks = core::ptr::addr_of_mut!(TICKS);
            ticks.write_volatile(ticks.read_volatile().wrapping_add(1));
        }
        for _ in 0..100_000 {
            core::hint::spin_loop();
        }
    }
}
/* @arkzen:os:source:rs:main:end */

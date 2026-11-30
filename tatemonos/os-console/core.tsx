/* @arkzen:meta
name: os-console
version: 0.1.0
description: A kernel that writes to the VGA text console and checks what is on the screen
auth: false
*/

/* @arkzen:os:project
name: console-demo
kind: kernel
arch: [x86_64]
language: rs
license: MIT
*/

/* @arkzen:os:target:x86_64
triple: x86_64-unknown-none
machine: q35
*/

/* @arkzen:os:config
features: [serial_log, framebuffer_console]
banner: console demo
*/

/* @arkzen:os:boot
firmware: direct
loader: custom
*/

/* @arkzen:os:memory
physical: bitmap
*/

/* @arkzen:os:driver:screen
class: framebuffer
bus: platform
mmio:
  base: 0xB8000
  size: 0x1000
exposes: console
*/

/* @arkzen:os:source:rs:main
part: kernel
entry: true
*/
use crate::platform::{exit_qemu, halt, QemuExit};

/// Prints one screen row to the serial port only, so reading the screen never changes it.
fn show_row(row: usize) {
    let mut cells = [0u8; vga::WIDTH];
    let length = vga::read_row(row, &mut cells);
    // serial::write_str is serial only. (serial::_print, behind kprint!, is mirrored to the screen.)
    serial::write_str("screen row ");
    if row >= 10 {
        serial::write_byte(b'0' + (row / 10) as u8);
    }
    serial::write_byte(b'0' + (row % 10) as u8);
    serial::write_str(": ");
    serial::write_str(core::str::from_utf8(&cells[..length]).unwrap_or("?"));
    serial::write_str("\n");
}

#[no_mangle]
pub extern "C" fn kernel_main() -> ! {
    // kprintln! goes to the serial port and, with framebuffer_console, to the screen too.
    kprintln!("hello screen");
    show_row(0); // the banner
    show_row(1);

    // Colours: yellow on blue is attribute 0x1E.
    vga::set_color(vga::Color::Yellow, vga::Color::Blue);
    vprintln!("colored line");
    vga::set_color(vga::Color::LightGray, vga::Color::Black);
    show_row(2);
    kprintln!("attribute {:#x} then {:#x}", vga::attribute_at(2, 0), vga::attribute_at(1, 0));

    // Scrolling: 30 lines do not fit in 25 rows, so the top ones scroll off.
    for i in 0..30 {
        vprintln!("line {}", i);
    }
    show_row(0);
    show_row(23);
    kprintln!("cursor row {}", 24);

    // Clearing: every row is empty afterwards.
    vga::clear();
    let mut empty = true;
    let mut cells = [0u8; vga::WIDTH];
    for row in 0..vga::HEIGHT {
        if vga::read_row(row, &mut cells) != 0 {
            empty = false;
        }
    }
    kprintln!("cleared: {}", empty);
    // The mirrored kprintln! above landed on the cleared screen (row 0), then this goes to row 1.
    vprintln!("after clear");
    show_row(0);
    show_row(1);

    exit_qemu(QemuExit::Success);
    halt()
}
/* @arkzen:os:source:rs:main:end */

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

/* @arkzen:os:test:screen
kind: boot
timeout: 20
expect: ["hello screen", "screen row 0: console demo", "screen row 1: hello screen", "screen row 2: colored line", "attribute 0x1e then 0x7", "screen row 0: line 6", "screen row 23: line 29", "cleared: true", "screen row 0: cleared: true", "screen row 1: after clear"]
forbid: ["exception:", "panic"]
exit: isa-debug-exit
*/

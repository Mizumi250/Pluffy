/* @arkzen:meta
name: os-keyboard
version: 0.1.0
description: A kernel that reads typed characters from the PS/2 keyboard
auth: false
*/

/* @arkzen:os:project
name: keyboard-demo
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

/* @arkzen:os:interrupts
controller: pic
*/

/* @arkzen:os:driver:keyboard
class: keyboard
bus: platform
ports: [0x60, 0x64]
irq: 1
model: interrupt
exposes: keyboard
handler: handlers::on_key
*/

/* @arkzen:os:source:rs:main
part: kernel
entry: true
*/
use crate::platform::{exit_qemu, halt, QemuExit};

#[no_mangle]
pub extern "C" fn kernel_main() -> ! {
    kprintln!("ready for keys");

    // Collect characters until Enter. The keyboard interrupt fills the queue.
    let mut typed = [0u8; 16];
    let mut length = 0;
    loop {
        match keyboard::read_char() {
            Some('\n') => break,
            Some(c) => {
                if length < typed.len() {
                    typed[length] = c as u8;
                    length += 1;
                }
            }
            None => unsafe { core::arch::asm!("hlt") },
        }
    }
    // Enter is typed last, and its release arrives a moment later: wait for all 14 events (5 keys, with
    // shift pressed and released twice) before reporting.
    while keyboard::event_count() < 14 {
        unsafe { core::arch::asm!("hlt") }
    }
    kprintln!("typed: {}", core::str::from_utf8(&typed[..length]).unwrap_or("?"));
    kprintln!("key events: {} handler: {}", keyboard::event_count(), handlers::events());
    exit_qemu(QemuExit::Success);
    halt()
}
/* @arkzen:os:source:rs:main:end */

/* @arkzen:os:source:rs:handlers
part: kernel
*/
use crate::keyboard::KeyEvent;
use core::sync::atomic::{AtomicU64, Ordering};

static EVENTS: AtomicU64 = AtomicU64::new(0);

/// Called for every key press and release.
pub fn on_key(_event: &KeyEvent) {
    EVENTS.fetch_add(1, Ordering::Relaxed);
}

pub fn events() -> u64 {
    EVENTS.load(Ordering::Relaxed)
}
/* @arkzen:os:source:rs:handlers:end */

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
timeout: 20
input: ["h", "i", "shift-1", "shift-a", "ret"]
expect: ["ready for keys", "typed: hi!A", "key events: 14 handler: 14"]
forbid: ["exception:", "panic"]
exit: isa-debug-exit
*/

// Rust source templates for the x86_64 kernel generator. Placeholders look like @@NAME@@.
// The generated project has no dependency on Pluffy: plain no_std Rust and a build script.

export const fill = (text, values) => {
  const out = text.replace(/@@([A-Z0-9_]+)@@/g, (_, k) => {
    if (!(k in values)) throw new Error(`template placeholder @@${k}@@ has no value`)
    return String(values[k])
  })
  const left = out.match(/@@[^@\s]*@@/)
  if (left) throw new Error(`template placeholder ${left[0]} was not filled in`)
  return out
}

// ---- boot.rs: Multiboot header, 32-bit to 64-bit switch, call into Rust ----
export const BOOT_RS = String.raw`//! Boot code (generated from os:boot, os:memory and os:target).
//!
//! A Multiboot loader (QEMU -kernel, GRUB) starts the kernel in 32-bit protected mode. The code below
//! builds identity page tables for the first GiB with 2 MiB pages, turns on long mode, loads a 64-bit
//! GDT and jumps to 64-bit code, which calls boot_main. Intel syntax, assembled by the Rust compiler.

#![allow(dead_code)]

use core::arch::global_asm;
use core::ptr::addr_of;

global_asm!(r#"
.section .multiboot, "a"
.align 4
.long 0x1BADB002
.long 0x00000003
.long 0xE4524FFB

.section .bss.boot, "aw", @nobits
.align 4096
.global p4_table
p4_table: .skip 4096
.global p3_table
p3_table: .skip 4096
.global p2_table
p2_table: .skip 4096
.align 4096
.global boot_stack_guard
boot_stack_guard: .skip 4096
boot_stack_bottom: .skip @@STACK_SIZE@@
boot_stack_top:
.align 4
.global boot_mb_magic
boot_mb_magic: .skip 4
.global boot_mb_info
boot_mb_info: .skip 4

.section .boot_text, "ax"
.code32
.global _start
_start:
    cli
    mov dword ptr [boot_mb_magic], eax
    mov dword ptr [boot_mb_info], ebx
    mov esp, offset boot_stack_top

    mov eax, offset p3_table
    or eax, 3
    mov dword ptr [p4_table], eax
    mov eax, offset p2_table
    or eax, 3
    mov dword ptr [p3_table], eax

    xor ecx, ecx
1:
    mov eax, 0x200000
    mul ecx
    or eax, 0x83
    mov dword ptr [p2_table + ecx*8], eax
    inc ecx
    cmp ecx, 512
    jne 1b

    mov eax, offset p4_table
    mov cr3, eax
    mov eax, cr4
    or eax, 0x20
    mov cr4, eax
    mov ecx, 0xC0000080
    rdmsr
    or eax, 0x100
    wrmsr
    mov eax, cr0
    or eax, 0x80000000
    mov cr0, eax
    lgdt [gdt64_ptr]
    .byte 0xEA
    .long long_mode_start
    .word 0x08

.align 8
gdt64:
    .quad 0
    .quad 0x00209A0000000000
    .quad 0x0000920000000000
gdt64_end:
gdt64_ptr:
    .word gdt64_end - gdt64 - 1
    .long gdt64

.code64
long_mode_start:
    mov ax, 0x10
    mov ds, ax
    mov es, ax
    mov ss, ax
    xor ax, ax
    mov fs, ax
    mov gs, ax
    mov rsp, offset boot_stack_top
    xor rbp, rbp
    call boot_main
2:
    hlt
    jmp 2b
"#);

extern "C" {
    static boot_mb_magic: u32;
    static boot_mb_info: u32;
    static __kernel_start: u8;
    static __kernel_end: u8;
}

/// The value the loader left in EAX. A Multiboot loader sets it to 0x2BADB002.
pub fn multiboot_magic() -> u32 {
    unsafe { core::ptr::read_volatile(addr_of!(boot_mb_magic)) }
}

/// The physical address of the Multiboot information structure the loader left in EBX.
pub fn multiboot_info_addr() -> u32 {
    unsafe { core::ptr::read_volatile(addr_of!(boot_mb_info)) }
}

/// The address range the kernel image occupies (from the linker script).
#[allow(unused_unsafe)]
pub fn kernel_range() -> (usize, usize) {
    unsafe { (addr_of!(__kernel_start) as usize, addr_of!(__kernel_end) as usize) }
}

/// Called by the boot code in 64-bit mode. Starts the serial port and the CPU tables, prints the banner,
/// turns interrupts on when timer or irqs are declared, and calls kernel_main.
#[no_mangle]
pub extern "C" fn boot_main() -> ! {
    crate::serial::init();
@@INIT@@@@BANNER@@@@ENABLE@@@@AUTOSTART@@    crate::kernel_main()
}
`

// ---- platform.rs: port I/O, halt, emulator exit ----
export const PLATFORM_RS = String.raw`//! Small x86_64 helpers (generated).

#![allow(dead_code)]

use core::arch::asm;

/// Writes a byte to an I/O port.
///
/// # Safety
/// Writing to the wrong port can change hardware state.
#[inline]
pub unsafe fn outb(port: u16, value: u8) {
    asm!("out dx, al", in("dx") port, in("al") value, options(nomem, nostack, preserves_flags));
}

/// Reads a byte from an I/O port.
///
/// # Safety
/// Reading some ports has side effects.
#[inline]
pub unsafe fn inb(port: u16) -> u8 {
    let value: u8;
    asm!("in al, dx", out("al") value, in("dx") port, options(nomem, nostack, preserves_flags));
    value
}

/// Runs f with interrupts off, then puts the interrupt flag back as it was. Use it around data an interrupt
/// handler also touches.
pub fn without_interrupts<R>(f: impl FnOnce() -> R) -> R {
    let flags: u64;
    unsafe { asm!("pushfq", "pop {}", "cli", out(reg) flags) }
    let result = f();
    if flags & (1 << 9) != 0 {
        unsafe { asm!("sti", options(nomem, nostack)) }
    }
    result
}

/// Stops the CPU until the next interrupt, forever.
pub fn halt() -> ! {
    loop {
        unsafe { asm!("cli", "hlt", options(nomem, nostack)) }
    }
}

/// What a guest reports to QEMU's isa-debug-exit device (port 0xF4). QEMU exits with (value << 1) | 1,
/// so Success ends with status 33 and Failed with status 35.
#[derive(Clone, Copy)]
#[repr(u8)]
pub enum QemuExit {
    Success = @@EXIT_SUCCESS@@,
    Failed = @@EXIT_FAILURE@@,
}

/// Ends the QEMU run when started with -device isa-debug-exit,iobase=0xf4,iosize=0x04.
/// On real hardware or without the device this does nothing and the kernel keeps running.
pub fn exit_qemu(code: QemuExit) {
    unsafe { outb(0xF4, code as u8) }
}
`

// ---- serial.rs: 16550 UART driver, polling ----
export const SERIAL_RS = String.raw`//! 16550 UART serial driver, polling (generated from @@DRIVER@@).
//!
//! kprint! and kprintln! write to the serial port. Use them anywhere after boot_main has run.

#![allow(dead_code)]

use crate::platform::{inb, outb};
use core::fmt;

/// I/O port base of the UART.
pub const BASE: u16 = @@BASE@@;

/// Programs the UART for 115200 baud, 8 data bits, no parity, 1 stop bit, FIFO on, interrupts off.
pub fn init() {
    unsafe {
        outb(BASE + 1, 0x00);
        outb(BASE + 3, 0x80);
        outb(BASE, 0x01);
        outb(BASE + 1, 0x00);
        outb(BASE + 3, 0x03);
        outb(BASE + 2, 0xC7);
        outb(BASE + 4, 0x0B);
    }
}

fn transmit_ready() -> bool {
    unsafe { inb(BASE + 5) & 0x20 != 0 }
}

pub fn write_byte(byte: u8) {
    while !transmit_ready() {}
    unsafe { outb(BASE, byte) }
}

/// The next byte the UART has received, or None when nothing is waiting (polling, never blocks).
pub fn try_read_byte() -> Option<u8> {
    unsafe {
        if inb(BASE + 5) & 0x01 != 0 {
            Some(inb(BASE))
        } else {
            None
        }
    }
}

pub fn write_str(text: &str) {
    for byte in text.bytes() {
        write_byte(byte);
    }
}

struct Writer;

impl fmt::Write for Writer {
    fn write_str(&mut self, text: &str) -> fmt::Result {
        write_str(text);
        Ok(())
    }
}

#[doc(hidden)]
pub fn _print(args: fmt::Arguments) {
    let _ = fmt::Write::write_fmt(&mut Writer, args);
@@ALSO_VGA@@}

#[macro_export]
macro_rules! kprint {
    ($($arg:tt)*) => { $crate::serial::_print(format_args!($($arg)*)) };
}

#[macro_export]
macro_rules! kprintln {
    () => { $crate::kprint!("\n") };
    ($($arg:tt)*) => { $crate::kprint!("{}\n", format_args!($($arg)*)) };
}
`

// ---- panic_handler.rs: default panic handler (only when no source defines one) ----
export const PANIC_RS = String.raw`//! Default panic handler (generated from os:config panic: @@MODE@@).
//! Remove this file's "mod panic_handler;" line and define your own #[panic_handler] to replace it.

use core::panic::PanicInfo;

#[panic_handler]
fn panic(info: &PanicInfo) -> ! {
    kprintln!("kernel panic: {}", info);
@@ACTION@@}
`

export const PANIC_ACTION = {
  halt: String.raw`    crate::platform::halt()
`,
  reboot: String.raw`    kprintln!("rebooting");
    unsafe { crate::platform::outb(0x64, 0xFE) }
    crate::platform::halt()
`,
  dump: String.raw`    let (start, end) = crate::boot::kernel_range();
    kprintln!("kernel image: {:#x}..{:#x}", start, end);
    kprintln!("multiboot info at {:#x}", crate::boot::multiboot_info_addr());
    crate::platform::halt()
`,
}

export const BUILD_RS = String.raw`// Passes the linker script to the linker and rebuilds when it changes.
fn main() {
    let dir = std::env::var("CARGO_MANIFEST_DIR").unwrap();
    println!("cargo:rustc-link-arg=-T{dir}/linker.ld");
    println!("cargo:rustc-link-arg=-zmax-page-size=0x1000");
    println!("cargo:rerun-if-changed=linker.ld");
    println!("cargo:rerun-if-changed=build.rs");
}
`

/* @arkzen:meta
name: os-x86-bootloader
version: 0.1.0
description: A two stage BIOS bootloader that reads its second stage from disk and enters 32 bit protected mode
auth: false
*/

/* @arkzen:os:project
name: stage
kind: bootloader
arch: [x86_64]
language: asm
license: MIT
*/

/* @arkzen:os:target:x86_64
machine: q35
*/

/* @arkzen:os:boot
firmware: bios
loader: custom
*/

/* @arkzen:os:source:asm:stage1
part: boot
arch: x86_64
entry: true
*/
; Stage 1: the boot sector. The generated preamble has set up the segments, the stack and the serial port.
    mov     si, hello
    call    serial_puts
    call    load_stage2          ; reads the sectors behind this one to `stage2`
    mov     si, loaded
    call    serial_puts
    jmp     stage2

hello:  db "stage 1: boot sector running", 10, 0
loaded: db "stage 1: stage 2 loaded", 10, 0
/* @arkzen:os:source:asm:stage1:end */

/* @arkzen:os:source:asm:stage2
part: boot
arch: x86_64
*/
; Stage 2: runs at 0x7E00 in real mode, then switches to 32 bit protected mode.
bits 16
    mov     si, in_stage2
    call    serial_puts

    cli
    lgdt    [gdt_descriptor]
    mov     eax, cr0
    or      eax, 1               ; PE: protected mode
    mov     cr0, eax
    jmp     0x08:protected       ; a far jump loads the 32 bit code segment

align 8
gdt:
    dq      0                    ; null descriptor
    dq      0x00CF9A000000FFFF   ; 0x08: 32 bit code, base 0, limit 4 GiB
    dq      0x00CF92000000FFFF   ; 0x10: 32 bit data, base 0, limit 4 GiB
gdt_end:
gdt_descriptor:
    dw      gdt_end - gdt - 1
    dd      gdt

bits 32
protected:
    mov     ax, 0x10
    mov     ds, ax
    mov     es, ax
    mov     ss, ax
    mov     esp, 0x7C00
    mov     esi, in_protected
.print:
    mov     dx, 0x3F8
    lodsb
    test    al, al
    jz      .done
    out     dx, al
    jmp     .print
.done:
    mov     dx, 0xF4             ; QEMU's isa-debug-exit device: report success and stop
    mov     al, 0x10
    out     dx, al
.halt:
    hlt
    jmp     .halt

in_stage2:     db "stage 2: real mode", 10, 0
in_protected:  db "stage 2: protected mode", 10, 0
/* @arkzen:os:source:asm:stage2:end */

/* @arkzen:os:image
formats: [raw]
checksums: sha256
*/

/* @arkzen:os:run
emulator: qemu
machine: q35
ram: 64M
display: none
serial: stdio
*/

/* @arkzen:os:test:boots
kind: boot
timeout: 30
expect: ["^stage 1: boot sector running$", "^stage 1: stage 2 loaded$", "^stage 2: real mode$", "^stage 2: protected mode$"]
forbid: ["disk read failed"]
exit: isa-debug-exit
*/

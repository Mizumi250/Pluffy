// Higher half kernel mapping for aarch64 and riscv64 (os:boot higher_half: true, or os:memory paging kernel_mapping: higher_half).
//
// The kernel is linked at a virtual address in the top half of the address space (physical address + OFFSET) and
// loaded at its physical address. A small `.boot` section is linked and runs at its physical address with the MMU off:
// it builds nothing at run time, it only points the MMU at a page table that is written out as data, turns the MMU on
// and jumps to the high address of the rest of the kernel. That early table maps the first four GiB twice: where it is
// (identity, so the boot code, devices and the heap keep their addresses) and at OFFSET (where the kernel runs).
// paging.rs later replaces it with the real tables, which keep both views, so a page changed through one is changed in the other.

export const HIGHER_OFFSET = {
  aarch64: 0xFFFF_FF80_0000_0000n, // TTBR1 with a 39 bit address space (T1SZ 25)
  riscv64: 0xFFFF_FFC0_0000_0000n, // the upper half of Sv39
}

const hexU = v => '0x' + v.toString(16).toUpperCase().replace(/\B(?=(.{4})+$)/g, '_')
const hex64 = v => '0x' + BigInt.asUintN(64, v).toString(16).toUpperCase().padStart(16, '0')

// Attributes of an early aarch64 block: AttrIdx 0 is device memory and 1 is normal memory (MAIR below).
const A64_DEVICE = 0x0060_0000_0000_0601n // block | device | outer shareable | access | PXN | UXN
const A64_NORMAL = 0x0040_0000_0000_0705n // block | normal | inner shareable | access | UXN (the kernel may execute it)
// TCR_EL1: 39 bit addresses in both halves, 4 KiB granule, write back caches, inner shareable.
const A64_TCR = (25n | 1n << 8n | 1n << 10n | 3n << 12n) | (25n << 16n | 1n << 24n | 1n << 26n | 3n << 28n | 2n << 30n)

const AARCH64_EARLY = `    // Higher half: still at the physical address with the MMU off. Point both halves of the address space at the early
    // table (the first four GiB, mapped at its own address and at the high address), turn the MMU on and jump.
    adr     x1, boot_l1
    mov     x2, #0xFF00
    msr     mair_el1, x2
    ldr     x2, .Learly_tcr
    mrs     x3, id_aa64mmfr0_el1
    and     x3, x3, #0xf
    orr     x2, x2, x3, lsl #32
    msr     tcr_el1, x2
    msr     ttbr0_el1, x1
    msr     ttbr1_el1, x1
    isb
    tlbi    vmalle1
    dsb     nsh
    isb
    mrs     x2, sctlr_el1
    mov     x3, #0x1005
    orr     x2, x2, x3
    msr     sctlr_el1, x2
    isb
    ldr     x1, .Lhigh_ptr
    br      x1
    .balign 8
.Lhigh_ptr:
    .dword  _start_high
.Learly_tcr:
    .dword  ${hex64(A64_TCR)}

    .section .text.boot_high, "ax"
    .global _start_high
_start_high:
`

const aarch64Data = () => {
  const rows = [`    .quad   ${hex64(A64_DEVICE)}`]
  for (let i = 1n; i <= 4n; i++) rows.push(`    .quad   ${hex64((i << 30n) | A64_NORMAL)}`)
  return `
    .section .boot.tables, "aw"
    .balign 4096
boot_l1:
${rows.join('\n')}
    .fill   507, 8, 0
`
}

const RISCV64_EARLY = `    // Higher half: still at the physical address with paging off. Switch to the early table (gigapages: devices below
    // 2 GiB, RAM above, each also at the high address), then jump to the high address of the kernel.
    la      t0, boot_root
    srli    t0, t0, 12
    li      t1, 8
    slli    t1, t1, 60
    or      t0, t0, t1
    csrw    satp, t0
    sfence.vma
    ld      t0, .Lhigh_ptr
    jr      t0
    .balign 8
.Lhigh_ptr:
    .dword  _start_high

    .section .text.boot_high, "ax"
    .global _start_high
_start_high:
`

const riscv64Data = () => {
  const dev = 0xC7n // V R W A D
  const ram = 0xCFn // V R W X A D
  const e = []
  e.push((0n >> 2n) | dev)
  e.push((0x4000_0000n >> 2n) | dev)
  for (let i = 0n; i < 4n; i++) e.push(((0x8000_0000n + (i << 30n)) >> 2n) | ram)
  const q = v => `    .quad   ${hex64(v)}`
  return `
    .section .boot.tables, "aw"
    .balign 4096
boot_root:
${e.map(q).join('\n')}
    .fill   250, 8, 0
${e.map(q).join('\n')}
    .fill   250, 8, 0
`
}

/** The tokens of the boot templates: nothing for an identity mapped kernel. */
export function earlyBootParts(arch, higherHalf) {
  if (!higherHalf) return { EARLY: '', EARLY_DATA: '', KERNEL_OFFSET: '0' }
  return arch === 'aarch64'
    ? { EARLY: AARCH64_EARLY, EARLY_DATA: aarch64Data(), KERNEL_OFFSET: hexU(HIGHER_OFFSET.aarch64) }
    : { EARLY: RISCV64_EARLY, EARLY_DATA: riscv64Data(), KERNEL_OFFSET: hexU(HIGHER_OFFSET.riscv64) }
}

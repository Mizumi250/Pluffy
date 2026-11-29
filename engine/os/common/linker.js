// Linker script for the x86_64 kernel, generated from os:boot, os:memory and os:target.
import { GIB, MIB, hex } from './units.js'

// The boot stub identity-maps the first GiB with 2 MiB pages, so the kernel has to fit below it.
export const IDENTITY_LIMIT = 1n * GIB

export function chooseLoadAddress({ boot = {}, memory = {} } = {}, osNumber) {
  const regions = Array.isArray(memory.regions) ? memory.regions : []
  const code = regions.find(r => r && r.kind === 'code')
  if (code) {
    const base = osNumber(code.base)
    if (base !== undefined) return { base, source: `region "${code.name ?? 'code'}"` }
  }
  if (boot.higher_half !== true && boot.kernel_base !== undefined) {
    const base = osNumber(boot.kernel_base)
    if (base !== undefined) return { base, source: 'os:boot kernel_base' }
  }
  return { base: 1n * MIB, source: 'default (1 MiB)' }
}

export function linkerScript({ base = 1n * MIB, pageSize = 4096n, regions = [] } = {}) {
  const page = Number(pageSize)
  // Linker script comments do not nest, so the notes are plain text inside the one header comment.
  const notes = regions.length
    ? regions.map(r => `     ${String(r.name ?? '?').padEnd(14)} ${hex(r.base ?? 0)}  size ${r.size}  ${(r.flags ?? []).join('+')}  ${r.kind ?? ''}`.trimEnd()).join('\n')
    : '     (no regions declared)'
  return `/* Linker script for x86_64 (generated). Edit os:memory to change the layout.
   The kernel is loaded at ${hex(base)} and runs with the first GiB identity mapped.
   Declared regions, for reference:
${notes}
*/
ENTRY(_start)

SECTIONS
{
    . = ${hex(base)};
    __kernel_start = .;

    /* The Multiboot header has to be within the first 8 KiB of the image. */
    .multiboot : ALIGN(4) { KEEP(*(.multiboot)) }

    .text : ALIGN(${page}) { *(.boot_text) *(.text .text.*) }
    .rodata : ALIGN(${page}) { *(.rodata .rodata.*) }
    .data : ALIGN(${page}) { *(.data .data.*) }
    .bss : ALIGN(${page}) {
        __bss_start = .;
        *(.bss .bss.*)
        *(COMMON)
        __bss_end = .;
    }

    __kernel_end = .;

    /DISCARD/ : { *(.eh_frame) *(.eh_frame_hdr) *(.comment) }
}
`
}

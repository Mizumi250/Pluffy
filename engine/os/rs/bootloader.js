// kind: bootloader. A BIOS boot sector (and an optional second stage) written in NASM assembly for x86_64.
//
// The tatemono writes two assembly sources (os:source:asm:<name>, part: boot, arch: x86_64):
//   - the one with entry: true is stage 1. It is the code of the boot sector (512 bytes with the 0x55AA signature, so
//     the code, the generated routines and the data must fit in 510 bytes);
//   - an optional second source with part: boot is stage 2. It is written behind the boot sector, and the generated
//     routine load_stage2 reads it into memory at `stage2` (0x7E00), which is where it was assembled to run.
// Generated around them: the real mode preamble (segments zero, stack below the boot sector, the BIOS boot drive
// saved, the serial port set up), routines (serial_puts, serial_putc, load_stage2, exit_success, halt), the padding
// and the signature. Build: nasm -f bin, the result is a raw disk image that QEMU boots from the first sector.
import fs from 'node:fs'
import path from 'node:path'
import { qemuArgs, commandLine } from '../common/qemu.js'
import { licenseText } from '../common/license.js'
import { baseName } from './shared.js'

export const BOOTLOADER_ARCHES = ['x86_64']
export const MAX_STAGE2_SECTORS = 16

const PREAMBLE = `; Generated. Real mode entry: the BIOS loaded this sector at 0x7C00 and left the boot drive in dl.
bits 16
org 0x7C00

start:
    jmp     0x0000:.go           ; make sure cs is 0
.go:
    cli
    xor     ax, ax
    mov     ds, ax
    mov     es, ax
    mov     ss, ax
    mov     sp, 0x7C00           ; the stack grows down from the start of this sector
    sti
    cld
    mov     [boot_drive], dl
    call    serial_init
    ; your stage 1 follows. ds, es and ss are 0, sp is 0x7C00, [boot_drive] holds the BIOS drive number.
`

const LIB = (hasStage2) => `; Generated routines. Real mode, 16 bit.

boot_drive: db 0

; Sets up COM1 (115200 8N1).
serial_init:
    mov     dx, 0x3F9
    xor     al, al
    out     dx, al
    mov     dx, 0x3FB
    mov     al, 0x80
    out     dx, al
    mov     dx, 0x3F8
    mov     al, 1
    out     dx, al
    mov     dx, 0x3F9
    xor     al, al
    out     dx, al
    mov     dx, 0x3FB
    mov     al, 3
    out     dx, al
    ret

; al: the byte to send.
serial_putc:
    push    dx
    push    ax
.wait:
    mov     dx, 0x3FD
    in      al, dx
    test    al, 0x20
    jz      .wait
    pop     ax
    mov     dx, 0x3F8
    out     dx, al
    pop     dx
    ret

; ds:si: a zero terminated string.
serial_puts:
    push    ax
    push    si
.next:
    lodsb
    test    al, al
    jz      .done
    call    serial_putc
    jmp     .next
.done:
    pop     si
    pop     ax
    ret
${hasStage2 ? `
; Reads stage 2 (the sectors behind this one) to \`stage2\` with BIOS int 13h and keeps going. Stops with a message when the read fails.
load_stage2:
    mov     ah, 2
    mov     al, stage2_sectors
    xor     ch, ch
    mov     cl, 2
    xor     dh, dh
    mov     dl, [boot_drive]
    mov     bx, stage2
    int     0x13
    jc      .failed
    ret
.failed:
    mov     si, .message
    call    serial_puts
    jmp     halt
.message: db "disk read failed", 10, 0
` : ''}
; Tells QEMU's isa-debug-exit device that the boot succeeded (the machine stops), then halts.
exit_success:
    mov     dx, 0xF4
    mov     al, 0x10
    out     dx, al
halt:
    cli
.stop:
    hlt
    jmp     .stop
`

// ---- planning ----
export function planBootloader({ os, meta, project, arch }) {
  const errors = [], notes = []
  const E = m => errors.push(m)
  const p = project.data
  const boot = os.boot?.data ?? {}
  if (!BOOTLOADER_ARCHES.includes(arch)) E(`kind: bootloader is not generated for ${arch} yet. A bootloader is built for x86_64 (a BIOS boot sector written in NASM assembly).`)
  if (p.language !== 'asm') E(`kind: bootloader is written in assembly. Use language: asm (found ${p.language}).`)
  const firmware = boot.firmware ?? 'bios'
  const loader = boot.loader ?? 'custom'
  if (firmware !== 'bios') E(`os:boot firmware: ${firmware} is not generated for a bootloader yet. A bootloader is a BIOS boot sector now (UEFI applications need the uefi crate and OVMF firmware, which are not part of this step). Use firmware: bios.`)
  if (loader !== 'custom' && loader !== 'none') E(`os:boot loader: ${loader} does not apply to a bootloader, which is the loader. Use loader: custom.`)
  if (boot.higher_half === true) E('os:boot higher_half does not apply to a bootloader.')

  const asm = os.sources.filter(s => s.lang === 'asm' && s.header.part === 'boot')
  for (const s of os.sources) if (!(s.lang === 'asm' && s.header.part === 'boot')) E(`source ${s.lang}:${s.name} (part: ${s.header.part}) is not used by a bootloader. A bootloader is built from asm sources with part: boot.`)
  const stage1 = asm.filter(s => s.header.entry === true)
  const others = asm.filter(s => s.header.entry !== true)
  if (stage1.length !== 1) E(`a bootloader needs exactly one @arkzen:os:source:asm:<name> block with part: boot, arch: x86_64 and entry: true, the boot sector (found ${stage1.length}).`)
  if (others.length > 1) E(`a bootloader has at most one second stage, a part: boot source without entry: true (found ${others.length}: ${others.map(s => s.name).join(', ')}).`)
  for (const s of asm) if (s.header.arch !== undefined && s.header.arch !== arch) E(`source asm:${s.name} has arch: ${s.header.arch}, but the bootloader is built for ${arch}.`)
  for (const s of asm) if (/^[ \t]*org\b/im.test(s.raw)) E(`source asm:${s.name} sets org. The generated code sets it (the boot sector is at 0x7C00, stage 2 follows it).`)
  for (const s of asm) if (/^[ \t]*(?:%include|incbin)\b/im.test(s.raw)) E(`source asm:${s.name} uses %include or incbin. A bootloader is the sources you wrote plus the generated routines.`)
  const stage2 = others[0]

  for (const [block, data] of [['os:memory', os.memory], ['os:interrupts', os.interrupts], ['os:scheduler', os.scheduler], ['os:fs', os.fs]]) if (data) notes.push(`${block} is declared but a bootloader does not use it.`)
  for (const d of os.drivers) notes.push(`os:driver:${d.name} is declared but a bootloader does not use it. COM1 is set up by the generated preamble.`)
  if (os.config?.data?.banner) notes.push('os:config banner is not printed by a bootloader. Print what you want from stage 1.')
  const formats = os.image?.data?.formats ?? []
  for (const f of formats) if (f !== 'raw') notes.push(`os:image format "${f}" is not built for a bootloader (built: raw, a disk image QEMU boots).`)
  if (os.userland?.length) E('os:userland does not apply to a bootloader.')

  const plan = {
    kind: 'bootloader', name: p.name, version: p.version ?? meta?.version ?? '0.1.0', description: p.description ?? meta?.description ?? '',
    license: p.license, author: p.author, arch, stage1: stage1[0], stage2,
    run: os.run?.data ?? {}, target: os.targets.find(t => t.name === arch)?.data ?? {}, imageData: os.image?.data ?? {},
    firmware, loader,
  }
  return { errors, notes, plan }
}

// ---- generation ----
const bootAsm = plan => `${PREAMBLE}%include "stage1.asm"
%include "lib.asm"

    times   510 - ($ - $$) db 0  ; an error here means stage 1 and the generated routines do not fit in 510 bytes
    dw      0xAA55
${plan.stage2 ? `
; Stage 2 starts at the second sector, which is 0x7E00 in memory once load_stage2 has read it.
stage2:
%include "stage2.asm"
stage2_end:
    align   512, db 0
stage2_sectors equ (stage2_end - stage2 + 511) / 512
` : ''}
; SeaBIOS refuses a disk smaller than a cylinder, so the image is padded to 1 MiB.
    times   0x100000 - ($ - $$) db 0
`

export function generateBootloader({ os, meta, project, arch, outDir, year = new Date().getFullYear(), plan: given }) {
  const planned = given ? { errors: [], notes: [], plan: given } : planBootloader({ os, meta, project, arch })
  if (planned.errors.length) return { ok: false, errors: planned.errors, notes: planned.notes, files: [], plan: planned.plan }
  const { plan } = planned
  const notes = [...planned.notes]
  const files = new Map()
  const put = (rel, text, exec = false) => files.set(rel, { text: String(text).replace(/\r\n?/g, '\n'), exec })
  const image = `${plan.name}-${arch}.img`

  put('src/boot.asm', bootAsm(plan))
  put('src/lib.asm', LIB(!!plan.stage2))
  put('src/stage1.asm', plan.stage1.raw.replace(/\s+$/, '') + '\n')
  if (plan.stage2) put('src/stage2.asm', plan.stage2.raw.replace(/\s+$/, '') + '\n')
  put('.gitignore', 'images/\n')
  put('build.sh', `#!/bin/sh\n# Assembles the boot sector${plan.stage2 ? ' and stage 2' : ''} into a raw disk image. Needs nasm.\nset -eu\ncd "$(dirname "$0")"\nmkdir -p images\nnasm -f bin -I src/ src/boot.asm -o images/${image}\necho "built images/${image}"\n`, true)
  const run = qemuArgs({ arch, run: plan.run, targetMachine: plan.target.machine, image: { kind: 'disk', path: `images/${image}` }, display: plan.run.display })
  put('run.sh', `#!/bin/sh\n# Boots the disk image in QEMU. The serial output appears in this terminal.\nset -eu\ncd "$(dirname "$0")"\nexec ${commandLine(run)}\n`, true)
  const lic = plan.license ? licenseText(plan.license, { year, holder: plan.author ?? plan.name }) : null
  if (lic) {
    put('LICENSE', lic.text)
    if (!lic.complete) notes.push(`LICENSE only names ${plan.license} and links its text. Add the full license text before publishing.`)
  }
  put('README.md', `# ${plan.name}\n\n${plan.description ? plan.description + '\n\n' : ''}A BIOS bootloader for x86_64 written in NASM assembly (generated by Pluffy, builds without it).\n\n- \`src/stage1.asm\` is the boot sector code (with the generated preamble before it and the routines after it, 510 bytes in all).\n${plan.stage2 ? '- `src/stage2.asm` is the second stage. Call `load_stage2` from stage 1 and jump to `stage2`.\n' : ''}- \`src/boot.asm\` and \`src/lib.asm\` are generated: the real mode preamble, \`serial_puts\`, \`serial_putc\`, ${plan.stage2 ? '`load_stage2`, ' : ''}\`exit_success\` (QEMU only) and \`halt\`.\n- \`build.sh\` assembles \`images/${image}\` (needs nasm). \`run.sh\` boots it in QEMU.\n\nThe image is a file, never a disk: write it to a real device yourself, at your own risk.\n`)

  if (outDir) {
    for (const [rel, { text, exec }] of files) {
      const dest = path.join(outDir, rel)
      fs.mkdirSync(path.dirname(dest), { recursive: true })
      fs.writeFileSync(dest, text)
      if (exec) { try { fs.chmodSync(dest, 0o755) } catch { /* not supported on this file system */ } }
    }
  }
  return { ok: true, errors: [], notes, files: [...files.keys()].sort(), contents: files, plan, image }
}

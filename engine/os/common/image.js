// Image builder. Writes images only into the folder it is given (under projects/os/...), never to a
// device (rule 4 of the plan). Formats built in this step: elf, bin, iso. Every other format is
// reported as skipped with the reason, never faked.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { hasTool } from './toolchain.js'
import { isDevicePath } from './units.js'

export const IMAGE_FORMATS_BUILT = ['elf', 'bin', 'iso']

export function sha256File(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
}

// Joins a path under `root` and refuses anything that leaves it or names a device.
export function safeOutPath(root, ...parts) {
  const resolved = path.resolve(root, ...parts)
  const base = path.resolve(root)
  if (isDevicePath(resolved) || isDevicePath(base)) throw new Error(`refusing to write to a device path: ${resolved}`)
  if (resolved !== base && !resolved.startsWith(base + path.sep)) throw new Error(`refusing to write outside ${base}: ${resolved}`)
  return resolved
}

function run(cmd, args) {
  const r = spawnSync(cmd, args, { encoding: 'utf-8', windowsHide: true, timeout: 120000 })
  if (r.error) return { ok: false, output: r.error.message }
  return { ok: r.status === 0, output: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() }
}

export const findObjcopy = () => (hasTool('objcopy') ? 'objcopy' : hasTool('llvm-objcopy') ? 'llvm-objcopy' : null)

export function grubConfig(name) {
  return `set timeout=0
set default=0

menuentry "${name.replace(/"/g, '')}" {
    multiboot /boot/kernel.elf
    boot
}
`
}

// Converts the 64-bit kernel ELF to the 32-bit ELF that Multiboot loaders (QEMU -kernel, GRUB) accept.
export function toElf32(objcopy, elf64, out) {
  fs.mkdirSync(path.dirname(out), { recursive: true })
  return run(objcopy, ['-O', 'elf32-i386', elf64, out])
}

// aarch64 and riscv64: QEMU -kernel loads the 64-bit ELF itself (no Multiboot, no 32-bit conversion), so the
// elf image is the kernel as built. bin is the flat binary of the loaded sections.
const OBJCOPY_CANDIDATES = {
  aarch64: ['llvm-objcopy', 'aarch64-linux-gnu-objcopy', 'aarch64-none-elf-objcopy', 'aarch64-elf-objcopy', 'objcopy'],
  riscv64: ['llvm-objcopy', 'riscv64-linux-gnu-objcopy', 'riscv64-unknown-elf-objcopy', 'riscv64-elf-objcopy', 'objcopy'],
}

function buildBareImages({ name, arch, elf64, imagesDir, formats, checksums }) {
  const built = [], skipped = [], errors = []
  const base = `${name}-${arch}`
  const elf = safeOutPath(imagesDir, `${base}.elf`)
  fs.mkdirSync(imagesDir, { recursive: true })
  fs.copyFileSync(elf64, elf)
  built.push({ format: 'elf', file: elf, note: `the ${arch} kernel ELF, boots with QEMU -kernel` })
  for (const format of formats) {
    if (format === 'elf') continue
    if (format === 'bin') {
      const tool = OBJCOPY_CANDIDATES[arch].find(t => hasTool(t) && run(t, ['-O', 'binary', elf64, safeOutPath(imagesDir, `${base}.bin`)]).ok)
      if (tool) built.push({ format: 'bin', file: safeOutPath(imagesDir, `${base}.bin`), note: 'flat binary of the loaded sections, starting at the load address' })
      else skipped.push({ format, reason: `no objcopy that reads ${arch} ELF files was found (GNU binutils for ${arch}, or llvm-objcopy)` })
    } else skipped.push({ format, reason: `${format} images are not built for ${arch} yet (built: elf, bin)` })
  }
  if (checksums === 'sha256' && built.length) {
    const lines = built.filter(b => fs.existsSync(b.file)).map(b => `${sha256File(b.file)}  ${path.basename(b.file)}`)
    fs.writeFileSync(safeOutPath(imagesDir, 'SHA256SUMS'), lines.join('\n') + '\n')
  }
  return { built, skipped, errors, testImage: { kind: 'kernel', path: elf } }
}

// opts: { name, arch, elf64, imagesDir, cacheDir, formats[], boot, checksums }
// returns { built[], skipped[], errors[], testImage }
export function buildImages({ name, arch, elf64, imagesDir, cacheDir, formats = [], boot = {}, checksums }) {
  const built = [], skipped = [], errors = []
  const base = `${name}-${arch}`
  if (arch === 'aarch64' || arch === 'riscv64') return buildBareImages({ name, arch, elf64, imagesDir, formats, checksums })
  const wantIso = boot.firmware === 'bios' && boot.loader === 'grub'
  const objcopy = findObjcopy()
  const out = (dir, file) => safeOutPath(dir, file)

  if (!objcopy) {
    errors.push('objcopy (GNU binutils) or llvm-objcopy is not installed, so no image could be made from the kernel')
    for (const f of formats) skipped.push({ format: f, reason: 'no objcopy available' })
    return { built, skipped, errors, testImage: null }
  }

  // The bootable 32-bit ELF is needed by the direct boot path and by the ISO, so it always exists.
  const wantElf = formats.includes('elf')
  const elf32 = out(wantElf ? imagesDir : cacheDir, `${base}.elf`)
  const conv = toElf32(objcopy, elf64, elf32)
  if (!conv.ok) {
    errors.push(`converting the kernel to a bootable ELF failed: ${conv.output}`)
    return { built, skipped, errors, testImage: null }
  }
  if (wantElf) {
    const dbg = out(imagesDir, `${base}-debug.elf`)
    fs.copyFileSync(elf64, dbg)
    built.push({ format: 'elf', file: elf32, note: 'Multiboot ELF32, boots with QEMU -kernel or GRUB' })
    built.push({ format: 'elf', file: dbg, note: 'the 64-bit ELF with symbols, for gdb (not bootable by itself)' })
  }

  let isoPath = null
  const makeIso = destDir => {
    if (!hasTool('grub-mkrescue')) return { ok: false, output: 'grub-mkrescue is not installed (packages: grub-pc-bin, grub-common, xorriso, mtools)' }
    const root = out(cacheDir, `iso-root-${arch}`)
    fs.rmSync(root, { recursive: true, force: true })
    fs.mkdirSync(path.join(root, 'boot', 'grub'), { recursive: true })
    fs.copyFileSync(elf32, path.join(root, 'boot', 'kernel.elf'))
    fs.writeFileSync(path.join(root, 'boot', 'grub', 'grub.cfg'), grubConfig(name))
    const dest = out(destDir, `${base}.iso`)
    fs.mkdirSync(path.dirname(dest), { recursive: true })
    const r = run('grub-mkrescue', ['-o', dest, root])
    return r.ok ? { ok: true, file: dest } : { ok: false, output: r.output }
  }

  for (const format of formats) {
    if (format === 'elf') continue
    if (format === 'bin') {
      const dest = out(imagesDir, `${base}.bin`)
      const r = run(objcopy, ['-O', 'binary', elf64, dest])
      if (r.ok) built.push({ format: 'bin', file: dest, note: 'flat binary of the loaded sections, starting at the load address' })
      else errors.push(`bin image failed: ${r.output}`)
    } else if (format === 'iso') {
      if (!wantIso) { skipped.push({ format, reason: 'an iso needs os:boot firmware: bios and loader: grub' }); continue }
      const r = makeIso(imagesDir)
      if (r.ok) { isoPath = r.file; built.push({ format: 'iso', file: r.file, note: 'BIOS bootable CD image (GRUB, Multiboot)' }) }
      else skipped.push({ format, reason: r.output })
    } else {
      skipped.push({ format, reason: `${format} images are not built yet (this step builds ${IMAGE_FORMATS_BUILT.join(', ')})` })
    }
  }

  // The image the boot test and the run command use.
  let testImage = null
  if (wantIso) {
    if (!isoPath) {
      const r = makeIso(cacheDir)
      if (r.ok) isoPath = r.file
      else errors.push(`the boot image (iso) could not be made: ${r.output}`)
    }
    if (isoPath) testImage = { kind: 'cdrom', path: isoPath }
  } else {
    testImage = { kind: 'kernel', path: elf32 }
  }

  if (checksums === 'sha256' && built.length) {
    const lines = built.filter(b => fs.existsSync(b.file)).map(b => `${sha256File(b.file)}  ${path.basename(b.file)}`)
    fs.writeFileSync(out(imagesDir, 'SHA256SUMS'), lines.join('\n') + '\n')
  }
  return { built, skipped, errors, testImage }
}

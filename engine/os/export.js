// Exports an os tatemono: reads and validates it, generates the project for each architecture, builds it,
// makes the images and boots them in the emulator. Nothing is ever reported as passed unless it ran.
//
// exportOs(target, opts) -> report. See bin.js for the command line.
// Output goes to projects/os/<tatemono>/<id>/<arch>/ (the exported project), with the cargo target
// folder and test images in projects/os/<tatemono>/<id>/.cache/<arch>/ and a report next to them.
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { readTatemono, ROOT_DIR } from './common/read.js'
import { findRust, hasTool } from './common/toolchain.js'
import { buildImages, safeOutPath, sha256File, findObjcopy, toElf32 } from './common/image.js'
import { qemuArgs, QEMU_BINARY } from './common/qemu.js'
import { runBootTest, freePort } from './common/boot-test.js'
import { planRustKernel, generateRustKernel, TRIPLE } from './rs/generate.js'
import { uefiStubName } from './rs/uefi-kernel.js'
import { planUefiApp, generateUefiApp, isUefiApp, findOvmf, checkEfiImage, UEFI_TRIPLE, UEFI_BOOT_FILE } from './rs/uefi.js'
import { planBootloader, generateBootloader } from './rs/bootloader.js'
import { planFirmware, generateFirmware, flashImage, checkFirmware } from './rs/firmware.js'
import { spawnSync } from 'node:child_process'
import crypto from 'node:crypto'
import { cargoBuild } from './rs/build.js'
import { planDistro, generateDistro, checkDistro } from './distro/distro.js'
import { planWindowsDriver, generateWindowsDriver, checkWindowsDriver } from './hostdriver/windows.js'
import { planMacosDriver, generateMacosDriver, checkMacosDriver } from './hostdriver/macos.js'
import { planLinuxDriver, generateLinuxDriver, findKernelBuild, buildModule, HOST_ARCH } from './hostdriver/linux.js'

export const DEFAULT_OUT = path.join(ROOT_DIR, 'projects', 'os')
const EXIT_MODES = ['serial', 'isa-debug-exit', 'poweroff']
const X86 = ['x86_64', 'x86']

// Writes the project into a staging folder, then swaps it in, so a failed generate leaves the old one.
function stagedWrite(outDir, write) {
  const staging = `${outDir}.staging-${process.pid}`
  fs.rmSync(staging, { recursive: true, force: true })
  fs.mkdirSync(staging, { recursive: true })
  try {
    write(staging)
    const old = `${outDir}.old-${process.pid}`
    if (fs.existsSync(outDir)) fs.renameSync(outDir, old)
    fs.renameSync(staging, outDir)
    fs.rmSync(old, { recursive: true, force: true })
  } catch (e) {
    fs.rmSync(staging, { recursive: true, force: true })
    throw e
  }
}

// Runs the boot tests of the tatemono against the image and sets the status of the result.
async function bootTests({ res, os, arch, run, machine, img, cacheDir, opts }) {
  // boot and unit tests
  const emulator = QEMU_BINARY[arch]
  const boots = os.tests.filter(t => t.data?.kind === 'boot')
  const units = os.tests.filter(t => t.data?.kind === 'unit')
  for (const t of units) res.tests.push({ name: t.name, kind: 'unit', status: 'SKIPPED', reason: 'unit tests are not run in this step' })
  for (const t of boots) {
    const d = t.data
    const exitMode = d.exit ?? 'serial'
    if (exitMode === 'isa-debug-exit' && !X86.includes(arch)) { res.tests.push({ name: t.name, kind: 'boot', status: 'FAIL', reason: `exit: isa-debug-exit is an x86 device. Use exit: poweroff (QEMU exits with status 0 when the guest powers off) or exit: serial for ${arch}.` }); continue }
    if (exitMode === 'poweroff' && X86.includes(arch)) { res.tests.push({ name: t.name, kind: 'boot', status: 'FAIL', reason: 'exit: poweroff is for aarch64 and riscv64. Use exit: isa-debug-exit or exit: serial on x86.' }); continue }
    if (!EXIT_MODES.includes(exitMode)) { res.tests.push({ name: t.name, kind: 'boot', status: 'FAIL', reason: `exit: ${exitMode} is not supported. Use ${EXIT_MODES.join(' or ')}.` }); continue }
    if (!img.testImage) { res.tests.push({ name: t.name, kind: 'boot', status: 'UNVERIFIED', reason: 'no boot image was built' }); continue }
    if (!(opts.hasTool ?? hasTool)(emulator)) { res.tests.push({ name: t.name, kind: 'boot', status: 'UNVERIFIED', reason: `${emulator} is not installed, so the image was not booted` }); continue }
    const serialFile = run.serial === 'file' ? path.join(cacheDir, `serial-${t.name}.log`) : null
    if (serialFile) fs.rmSync(serialFile, { force: true })
    const input = Array.isArray(d.input) ? d.input : []
    const monitorPort = input.length ? await freePort() : null
    const q = qemuArgs({ arch, run, targetMachine: machine, image: img.testImage, serialFile: serialFile ?? undefined, display: 'none', debugExit: true, monitorPort })
    let r
    try { r = await runBootTest({ cmd: q.cmd, args: q.args, timeoutSec: d.timeout ?? 20, expect: d.expect ?? [], forbid: d.forbid ?? [], exitMode, serialFile, input, monitorPort }) }
    catch (e) { res.tests.push({ name: t.name, kind: 'boot', status: 'FAIL', reason: e.message }); continue }
    const ignored = ''
    res.tests.push({ name: t.name, kind: 'boot', status: r.status, reason: r.reason + ignored, matched: r.matched, missing: r.missing, forbidden: r.forbidden, exitCode: r.exitCode, seconds: Math.round(r.durationMs / 100) / 10, output: r.output })
  }
  const bad = res.tests.filter(t => t.status === 'FAIL')
  const unverified = res.tests.filter(t => t.status === 'UNVERIFIED')
  if (bad.length) res.status = 'TEST FAILED'
  else if (unverified.length) res.status = 'UNVERIFIED'
  else if (res.tests.some(t => t.status === 'PASS')) res.status = 'VERIFIED'
}

// kind: bootloader: assemble the boot sector (and stage 2) with nasm into a raw disk image and boot it.
async function exportBootloader({ tatemono, os, meta, project, arch, root, opts }) {
  const id = project.name ?? 'default'
  const res = { id, arch, status: 'UNSUPPORTED', dir: null, notes: [], errors: [], build: null, images: [], skipped: [], tests: [] }
  const plan = planBootloader({ os, meta, project, arch })
  res.notes.push(...plan.notes)
  if (plan.errors.length) { res.errors.push(...plan.errors); return res }

  const projectRoot = safeOutPath(root, tatemono, id)
  const outDir = safeOutPath(projectRoot, arch)
  const cacheDir = safeOutPath(projectRoot, '.cache', arch)
  fs.mkdirSync(projectRoot, { recursive: true })
  fs.mkdirSync(cacheDir, { recursive: true })
  let generated
  stagedWrite(outDir, dir => { generated = generateBootloader({ os, meta, project, arch, outDir: dir, plan: plan.plan, year: opts.year }) })
  res.dir = outDir
  res.files = generated.files
  res.notes.push(...generated.notes.filter(n => !res.notes.includes(n)))
  res.status = 'GENERATED'
  if (opts.build === false) return res

  if (!(opts.hasTool ?? hasTool)('nasm', ['-v'])) {
    res.status = 'UNVERIFIED'
    res.errors.push('not built: nasm not found. The project was written, but nothing was assembled.')
    return res
  }
  const imagesDir = path.join(outDir, 'images')
  fs.mkdirSync(imagesDir, { recursive: true })
  const file = path.join(imagesDir, generated.image)
  const started = Date.now()
  const r = spawnSync('nasm', ['-f', 'bin', '-I', 'src/', 'src/boot.asm', '-o', file], { cwd: outDir, encoding: 'utf-8', timeout: 60000 })
  res.build = { ok: r.status === 0, command: `nasm -f bin -I src/ src/boot.asm -o images/${generated.image}`, toolchain: 'nasm', seconds: Math.round((Date.now() - started) / 100) / 10 }
  if (r.status !== 0) {
    const text = `${r.stdout ?? ''}${r.stderr ?? ''}`.trim()
    res.status = 'BUILD FAILED'
    res.errors.push(`nasm failed${r.error ? `: ${r.error.message}` : ''}\n${text}${/TIMES value .* is negative/i.test(text) ? '\nStage 1, the generated preamble and the generated routines must fit in 510 bytes. Move code to stage 2 (a second part: boot source) or shorten it.' : ''}`)
    return res
  }
  const bytes = fs.readFileSync(file)
  if (bytes.length < 512 || bytes.length % 512 !== 0 || bytes.length > 0x100000 || bytes[510] !== 0x55 || bytes[511] !== 0xAA) {
    res.status = 'IMAGE FAILED'
    res.errors.push(`the image is not a bootable disk image (${bytes.length} bytes, signature ${bytes.length >= 512 ? bytes.subarray(510, 512).toString('hex') : 'missing'}).`)
    return res
  }
  const note = `raw disk image, ${bytes.length / 1024} KiB (the boot sector${plan.plan.stage2 ? ', stage 2' : ''} and padding), boots with QEMU -drive`
  res.images.push({ format: 'raw', file: path.relative(outDir, file), note })
  if (plan.plan.imageData.checksums === 'sha256') {
    const sum = crypto.createHash('sha256').update(bytes).digest('hex')
    fs.writeFileSync(`${file}.sha256`, `${sum}  ${generated.image}\n`)
    res.images.push({ format: 'raw', file: path.relative(outDir, `${file}.sha256`), note: 'sha256 checksum' })
  }
  res.status = 'BUILT'
  if (opts.test === false) return res
  await bootTests({ res, os, arch, run: plan.plan.run, machine: plan.plan.target.machine, img: { testImage: { kind: 'disk', path: file } }, cacheDir, opts })
  return res
}

// kind: firmware (arm-cortex-m): build with cargo, check the image, and boot it in QEMU when the board is emulated.
// A kernel with os:boot firmware: uefi: the kernel is built as usual, then the generated EFI stub (uefi/) that embeds it.
function buildUefiKernelImage({ res, rust, outDir, cacheDir, targetDir, built, plan, arch }) {
  const base = `${plan.name}-${arch}`
  const objcopy = arch === 'x86_64' ? findObjcopy() : 'not needed'
  const stubDir = path.join(outDir, 'uefi')
  if (!objcopy) { res.errors.push('objcopy is not installed, so the kernel could not be embedded in the EFI stub'); res.status = 'IMAGE FAILED'; return { ok: false } }
  fs.mkdirSync(stubDir, { recursive: true })
  const conv = arch === 'x86_64' ? toElf32(objcopy, built.artifact, path.join(stubDir, 'kernel.elf')) : (() => { fs.copyFileSync(built.artifact, path.join(stubDir, 'kernel.elf')); return { ok: true } })()
  if (!conv.ok) { res.errors.push(`the kernel could not be converted for the EFI stub: ${conv.output}`); res.status = 'IMAGE FAILED'; return { ok: false } }
  const stub = uefiStubName(plan)
  const sb = cargoBuild({ rust, projectDir: stubDir, targetDir, triple: UEFI_TRIPLE[arch], crate: `${stub}.efi` })
  if (!sb.ok) {
    res.status = 'BUILD FAILED'
    res.errors.push(`building the EFI stub failed${sb.error ? `: ${sb.error}` : ''}\n${sb.output}`)
    return { ok: false }
  }
  const imagesDir = path.join(outDir, 'images')
  const espBoot = path.join(imagesDir, 'esp', 'EFI', 'BOOT')
  fs.mkdirSync(espBoot, { recursive: true })
  const efiFile = path.join(imagesDir, `${base}.efi`)
  fs.copyFileSync(sb.artifact, efiFile)
  fs.copyFileSync(efiFile, path.join(espBoot, UEFI_BOOT_FILE[arch]))
  const bad = checkEfiImage(fs.readFileSync(efiFile), arch)
  if (bad.length) { res.status = 'IMAGE FAILED'; res.errors.push(...bad.map(e => `the EFI image is not valid: ${e}`)); return { ok: false } }
  res.images.push({ format: 'efi_app', file: path.relative(outDir, efiFile), note: `PE32+ ${arch} EFI stub with the kernel inside, ${fs.statSync(efiFile).size} bytes; also at images/esp/EFI/BOOT/${UEFI_BOOT_FILE[arch]}` })
  const ovmf = findOvmf(arch)
  if (!ovmf.ok) {
    res.skipped.push({ format: 'boot test', reason: arch === 'aarch64' ? 'not run: AAVMF (UEFI firmware for QEMU on aarch64) was not found. Install it (apt install qemu-efi-aarch64) or set PLUFFY_OS_AAVMF_CODE and PLUFFY_OS_AAVMF_VARS. The EFI image was built and checked, but never started.' : 'not run: OVMF (UEFI firmware for QEMU) was not found. Install it (apt install ovmf) or set PLUFFY_OS_OVMF_CODE and PLUFFY_OS_OVMF_VARS. The EFI image was built and checked, but never started.' })
    return { ok: true, testImage: null }
  }
  const vars = path.join(cacheDir, 'OVMF_VARS.fd')
  fs.copyFileSync(ovmf.vars, vars)
  return { ok: true, testImage: { kind: 'esp', path: path.join(imagesDir, 'esp'), code: ovmf.code, vars } }
}

// kind: bootapp with firmware: uefi: a Rust UEFI application built for x86_64-unknown-uefi and booted with OVMF.
async function exportUefiApp({ tatemono, os, meta, project, arch, root, opts }) {
  const id = project.name ?? 'default'
  const res = { id, arch, status: 'UNSUPPORTED', dir: null, notes: [], errors: [], build: null, images: [], skipped: [], tests: [] }
  const plan = planUefiApp({ os, meta, project, arch })
  res.notes.push(...plan.notes)
  if (plan.errors.length) { res.errors.push(...plan.errors); return res }
  const projectRoot = safeOutPath(root, tatemono, id)
  const outDir = safeOutPath(projectRoot, arch)
  const cacheDir = safeOutPath(projectRoot, '.cache', arch)
  fs.mkdirSync(projectRoot, { recursive: true })
  fs.mkdirSync(cacheDir, { recursive: true })
  let generated
  stagedWrite(outDir, dir => { generated = generateUefiApp({ os, meta, project, arch, outDir: dir, plan: plan.plan, year: opts.year }) })
  res.dir = outDir
  res.files = generated.files
  res.notes.push(...generated.notes.filter(n => !res.notes.includes(n)))
  res.status = 'GENERATED'
  if (opts.build === false) return res

  const rust = opts.rust ?? findRust()
  if (!rust.ok) {
    res.status = 'UNVERIFIED'
    res.errors.push(`not built: ${rust.missing.join(', ')} not found. The project was written, but nothing was compiled.`)
    return res
  }
  const targetDir = opts.targetDir ?? process.env.PLUFFY_OS_TARGET_DIR ?? path.join(cacheDir, 'target')
  const up = plan.plan
  const built = cargoBuild({ rust, projectDir: outDir, targetDir, triple: UEFI_TRIPLE[arch], crate: `${up.crate}.efi` })
  res.build = { ok: built.ok, command: built.command, toolchain: rust.note, seconds: Math.round(built.durationMs / 100) / 10 }
  if (!built.ok) {
    res.status = 'BUILD FAILED'
    res.errors.push(`cargo build failed${built.error ? `: ${built.error}` : ''}\n${built.output}`)
    return res
  }
  const imagesDir = path.join(outDir, 'images')
  const espBoot = path.join(imagesDir, 'esp', 'EFI', 'BOOT')
  fs.mkdirSync(espBoot, { recursive: true })
  const efiFile = path.join(imagesDir, generated.efi)
  fs.copyFileSync(built.artifact, efiFile)
  fs.copyFileSync(efiFile, path.join(espBoot, UEFI_BOOT_FILE[arch]))
  const bad = checkEfiImage(fs.readFileSync(efiFile), arch)
  if (bad.length) {
    res.status = 'IMAGE FAILED'
    res.errors.push(...bad.map(e => `the EFI image is not valid: ${e}`))
    return res
  }
  res.images.push({ format: 'efi_app', file: path.relative(outDir, efiFile), note: `PE32+ ${arch} EFI application, ${fs.statSync(efiFile).size} bytes; also at images/esp/EFI/BOOT/${UEFI_BOOT_FILE[arch]}` })
  if (up.imageData.checksums === 'sha256') {
    fs.writeFileSync(`${efiFile}.sha256`, `${sha256File(efiFile)}  ${generated.efi}\n`)
    res.images.push({ format: 'sha256', file: path.relative(outDir, `${efiFile}.sha256`), note: 'sha256 checksum' })
  }
  res.status = 'BUILT'
  if (opts.test === false) return res
  const ovmf = findOvmf(arch)
  if (!ovmf.ok) {
    res.skipped.push({ format: 'boot test', reason: arch === 'aarch64' ? 'not run: AAVMF (UEFI firmware for QEMU on aarch64) was not found. Install it (apt install qemu-efi-aarch64) or set PLUFFY_OS_AAVMF_CODE and PLUFFY_OS_AAVMF_VARS. The EFI image was built and checked, but never started.' : 'not run: OVMF (UEFI firmware for QEMU) was not found. Install it (apt install ovmf) or set PLUFFY_OS_OVMF_CODE and PLUFFY_OS_OVMF_VARS. The EFI image was built and checked, but never started.' })
    return res
  }
  const vars = path.join(cacheDir, 'OVMF_VARS.fd')
  fs.copyFileSync(ovmf.vars, vars)
  await bootTests({ res, os, arch, run: up.run, machine: up.target.machine, img: { testImage: { kind: 'esp', path: path.join(imagesDir, 'esp'), code: ovmf.code, vars } }, cacheDir, opts })
  return res
}

async function exportFirmware({ tatemono, tatemonoFile, os, meta, project, arch, root, opts }) {
  const id = project.name ?? 'default'
  const res = { id, arch, status: 'UNSUPPORTED', dir: null, notes: [], errors: [], build: null, images: [], skipped: [], tests: [] }
  const plan = planFirmware({ os, meta, project, arch })
  res.notes.push(...plan.notes)
  if (plan.errors.length) { res.errors.push(...plan.errors); return res }

  const projectRoot = safeOutPath(root, tatemono, id)
  const outDir = safeOutPath(projectRoot, arch)
  const cacheDir = safeOutPath(projectRoot, '.cache', arch)
  fs.mkdirSync(projectRoot, { recursive: true })
  fs.mkdirSync(cacheDir, { recursive: true })
  let generated
  stagedWrite(outDir, dir => { generated = generateFirmware({ os, meta, project, arch, outDir: dir, plan: plan.plan, year: opts.year }) })
  res.dir = outDir
  res.files = generated.files
  res.notes.push(...generated.notes.filter(n => !res.notes.includes(n)))
  res.status = 'GENERATED'
  if (opts.build === false) return res

  const rust = opts.rust ?? findRust()
  if (!rust.ok) {
    res.status = 'UNVERIFIED'
    res.errors.push(`not built: ${rust.missing.join(', ')} not found. The project was written, but nothing was compiled.`)
    return res
  }
  const targetDir = opts.targetDir ?? process.env.PLUFFY_OS_TARGET_DIR ?? path.join(cacheDir, 'target')
  const fp = plan.plan
  const built = cargoBuild({ rust, projectDir: outDir, targetDir, triple: fp.triple, crate: fp.crate })
  res.build = { ok: built.ok, command: built.command, toolchain: rust.note, seconds: Math.round(built.durationMs / 100) / 10 }
  if (!built.ok) {
    res.status = 'BUILD FAILED'
    res.errors.push(`cargo build failed${built.error ? `: ${built.error}` : ''}\n${built.output}`)
    return res
  }

  const imagesDir = path.join(outDir, 'images')
  fs.mkdirSync(imagesDir, { recursive: true })
  const elfFile = path.join(imagesDir, `${fp.name}-${arch}.elf`)
  fs.copyFileSync(built.artifact, elfFile)
  const elf = fs.readFileSync(elfFile)
  let check
  try { check = checkFirmware(elf, fp.board) } catch (e) {
    res.status = 'IMAGE FAILED'
    res.errors.push(`the firmware image is not valid: ${e.message}`)
    return res
  }
  if (check.errors.length) {
    res.status = 'IMAGE FAILED'
    res.errors.push(...check.errors.map(e => `the firmware image is not valid: ${e}`))
    return res
  }
  const kib = n => `${(n / 1024).toFixed(2)} KiB`
  res.notes.push(`size: flash ${kib(check.flashUsed)} of ${fp.board.flash.size / 1024} KiB, static RAM ${kib(check.ramStatic)} of ${fp.board.ram.size / 1024} KiB; the vector table is valid (stack ${'0x' + check.sp.toString(16)}, reset ${'0x' + check.reset.toString(16)})`)
  res.images.push({ format: 'elf', file: path.relative(outDir, elfFile), note: `ELF32, ${fp.board.cpu} (${fp.triple})` })
  const flash = flashImage(elf, fp.board)
  const extra = []
  if (fp.formats.includes('bin')) { const f = path.join(imagesDir, `${fp.name}-${arch}.bin`); fs.writeFileSync(f, flash.bytes); extra.push({ format: 'bin', file: f, note: `raw flash content, ${flash.bytes.length} bytes, load at 0x${flash.base.toString(16)}` }) }
  for (const e of extra) res.images.push({ format: e.format, file: path.relative(outDir, e.file), note: e.note })
  if (fp.imageData.checksums === 'sha256') {
    for (const f of [elfFile, ...extra.map(e => e.file)]) {
      fs.writeFileSync(`${f}.sha256`, `${sha256File(f)}  ${path.basename(f)}\n`)
      res.images.push({ format: 'sha256', file: path.relative(outDir, `${f}.sha256`), note: 'sha256 checksum' })
    }
  }
  res.status = 'BUILT'
  if (opts.test === false) return res
  if (!fp.board.qemu) {
    res.skipped.push({ format: 'boot test', reason: `not run: ${fp.board.title} has no emulator in Pluffy, so the firmware was built and its image checked, but it was never started` })
    return res
  }
  await bootTests({ res, os, arch, run: fp.run, machine: fp.board.qemu.machine, img: { testImage: { kind: 'kernel', path: elfFile } }, cacheDir, opts })
  return res
}

// A distro is configuration for an image builder. It is written and checked, never built: GENERATED means the
// configuration passed the checks listed in the notes, not that an image exists.
async function exportDistro({ tatemono, tatemonoFile, os, meta, project, arch, root, opts }) {
  const id = project.name ?? 'default'
  const res = { id, arch, status: 'UNSUPPORTED', dir: null, notes: [], errors: [], build: null, images: [], skipped: [], tests: [] }
  const assetsDir = path.join(path.dirname(tatemonoFile), 'assets')
  const plan = planDistro({ os, meta, project, arch, assetsDir })
  res.notes.push(...plan.notes)
  if (plan.errors.length) { res.errors.push(...plan.errors); return res }
  const outDir = safeOutPath(root, tatemono, id, arch)
  fs.mkdirSync(path.dirname(outDir), { recursive: true })
  let generated
  stagedWrite(outDir, dir => { generated = generateDistro({ os, meta, project, arch, outDir: dir, plan: plan.plan, year: opts.year, assetsDir }) })
  res.dir = outDir
  res.files = generated.files
  res.notes.push(...generated.notes.filter(n => !res.notes.includes(n)))
  res.status = 'GENERATED'
  const checked = checkDistro(outDir, plan.plan)
  res.notes.push(...checked.checks.map(c => `checked: ${c}`))
  if (checked.errors.length) { res.errors.push(...checked.errors); res.status = 'CONFIG INVALID' }
  res.skipped.push({ format: 'image', reason: `not built: the ${plan.plan.builder} build needs ${plan.plan.builder} on a Linux host (see README.md in ${plan.plan.builder}/). Pluffy wrote and checked the configuration only.` })
  return res
}

// A host driver is built only when the kernel's build directory is found, and never loaded.
// Windows and macOS drivers need toolchains that do not exist on Linux: the project is written and its structure
// checked, and the result is never BUILT.
const OTHER_HOSTS = {
  windows: { plan: planWindowsDriver, generate: generateWindowsDriver, check: checkWindowsDriver, needs: 'Windows, Visual Studio and the Windows Driver Kit' },
  macos: { plan: planMacosDriver, generate: generateMacosDriver, check: checkMacosDriver, needs: 'macOS and Xcode' },
}

async function exportOtherHostDriver({ tatemono, os, meta, project, arch, root, opts }, host) {
  const id = project.name ?? 'default'
  const res = { id, arch, status: 'UNSUPPORTED', dir: null, notes: [], errors: [], build: null, images: [], skipped: [], tests: [] }
  const h = OTHER_HOSTS[host]
  const plan = h.plan({ os, meta, project, arch })
  res.notes.push(...plan.notes)
  if (plan.errors.length) { res.errors.push(...plan.errors); return res }
  const outDir = safeOutPath(root, tatemono, id, arch)
  fs.mkdirSync(path.dirname(outDir), { recursive: true })
  let generated
  stagedWrite(outDir, dir => { generated = h.generate({ os, meta, project, arch, outDir: dir, plan: plan.plan, year: opts.year }) })
  res.dir = outDir
  res.files = generated.files
  res.notes.push(...generated.notes.filter(n => !res.notes.includes(n)))
  res.status = 'GENERATED'
  const checked = h.check(outDir, plan.plan)
  if (checked.checks.length) res.notes.push(`checked: ${checked.checks.join('; ')}`)
  if (checked.errors.length) { res.errors.push(...checked.errors); res.status = 'CONFIG INVALID' }
  res.skipped.push({ format: 'driver', reason: `not built: building a ${host} driver needs ${h.needs}. Pluffy wrote the project and checked its structure only.` })
  return res
}

async function exportHostDriver({ tatemono, tatemonoFile, os, meta, project, arch, root, opts }) {
  const host = project.data?.host
  if (OTHER_HOSTS[host]) return exportOtherHostDriver({ tatemono, os, meta, project, arch, root, opts }, host)
  const id = project.name ?? 'default'
  const res = { id, arch, status: 'UNSUPPORTED', dir: null, notes: [], errors: [], build: null, images: [], skipped: [], tests: [] }
  const plan = planLinuxDriver({ os, meta, project, arch })
  res.notes.push(...plan.notes)
  if (plan.errors.length) { res.errors.push(...plan.errors); return res }
  const outDir = safeOutPath(root, tatemono, id, arch)
  fs.mkdirSync(path.dirname(outDir), { recursive: true })
  let generated
  stagedWrite(outDir, dir => { generated = generateLinuxDriver({ os, meta, project, arch, outDir: dir, plan: plan.plan, year: opts.year }) })
  res.dir = outDir
  res.files = generated.files
  res.notes.push(...generated.notes.filter(n => !res.notes.includes(n)))
  res.status = 'GENERATED'
  if (opts.build === false) return res
  const kernel = findKernelBuild(opts.kdir)
  if (!kernel.ok) {
    res.status = 'UNVERIFIED'
    res.errors.push(`not built: no kernel build directory (headers and Kbuild) found (tried ${kernel.tried.join(', ')}). The module project was written, but nothing was compiled. Install the kernel headers or set KDIR.`)
    return res
  }
  const built = buildModule({ projectDir: outDir, kdir: kernel.dir, module: plan.plan.module })
  res.build = { ok: built.ok, command: built.command, toolchain: `kernel build directory ${kernel.dir}`, seconds: Math.round(built.durationMs / 100) / 10 }
  if (!built.ok) {
    res.status = 'BUILD FAILED'
    res.errors.push(`building the module failed${built.error ? `: ${built.error}` : ''}\n${built.output}`)
    return res
  }
  const ko = path.join(outDir, 'images')
  fs.mkdirSync(ko, { recursive: true })
  const dest = path.join(ko, `${plan.plan.module}.ko`)
  fs.copyFileSync(built.artifact, dest)
  fs.writeFileSync(`${dest}.sha256`, `${sha256File(dest)}  ${plan.plan.module}.ko\n`)
  res.images.push({ format: 'ko', file: path.relative(outDir, dest), note: 'built, never loaded' })
  res.skipped.push({ format: 'load', reason: 'not loaded: a kernel module runs in ring 0, so Pluffy builds it and leaves loading to you, in a virtual machine' })
  res.status = 'BUILT'
  return res
}

async function exportOne({ tatemono, tatemonoFile, os, meta, project, arch, root, opts }) {
  if (isUefiApp(project, os)) return exportUefiApp({ tatemono, os, meta, project, arch, root, opts })
  if (project.data?.kind === 'bootloader') return exportBootloader({ tatemono, os, meta, project, arch, root, opts })
  if (project.data?.kind === 'driver') return exportHostDriver({ tatemono, tatemonoFile, os, meta, project, arch, root, opts })
  if (project.data?.kind === 'distro') return exportDistro({ tatemono, tatemonoFile, os, meta, project, arch, root, opts })
  if (project.data?.kind === 'firmware') return exportFirmware({ tatemono, tatemonoFile, os, meta, project, arch, root, opts })
  const id = project.name ?? 'default'
  const res = { id, arch, status: 'UNSUPPORTED', dir: null, notes: [], errors: [], build: null, images: [], skipped: [], tests: [] }

  const assetsDir = path.join(path.dirname(tatemonoFile), 'assets')
  const plan = planRustKernel({ os, meta, project, arch, assetsDir })
  res.notes.push(...plan.notes)
  if (plan.errors.length) { res.errors.push(...plan.errors); return res }

  const projectRoot = safeOutPath(root, tatemono, id)
  const outDir = safeOutPath(projectRoot, arch)
  const cacheDir = safeOutPath(projectRoot, '.cache', arch)
  fs.mkdirSync(projectRoot, { recursive: true })
  fs.mkdirSync(cacheDir, { recursive: true })

  let generated
  stagedWrite(outDir, dir => { generated = generateRustKernel({ os, meta, project, arch, outDir: dir, plan: plan.plan, year: opts.year, assetsDir }) })
  res.dir = outDir
  res.files = generated.files
  res.notes.push(...generated.notes.filter(n => !res.notes.includes(n)))
  res.status = 'GENERATED'
  if (opts.build === false) return res

  const rust = opts.rust ?? findRust()
  if (!rust.ok) {
    res.status = 'UNVERIFIED'
    res.errors.push(`not built: ${rust.missing.join(', ')} not found. The project was written, but nothing was compiled.`)
    return res
  }
  const targetDir = opts.targetDir ?? process.env.PLUFFY_OS_TARGET_DIR ?? path.join(cacheDir, 'target')

  // User programs are separate crates. Build them first: the kernel embeds their ELF files.
  for (const program of plan.plan.userland?.enabled ? plan.plan.userland.programs : []) {
    const user = cargoBuild({ rust, projectDir: path.join(outDir, 'userland', program.name), targetDir, triple: plan.plan.triple ?? TRIPLE, crate: program.name })
    if (!user.ok) {
      res.build = { ok: false, command: user.command, toolchain: rust.note, seconds: Math.round(user.durationMs / 100) / 10 }
      res.status = 'BUILD FAILED'
      res.errors.push(`building the user program "${program.name}" failed${user.error ? `: ${user.error}` : ''}\n${user.output}`)
      return res
    }
    fs.copyFileSync(user.artifact, path.join(outDir, 'userland', `${program.name}.elf`))
  }
  const built = cargoBuild({ rust, projectDir: outDir, targetDir, triple: plan.plan.triple ?? TRIPLE, crate: plan.plan.crate })
  res.build = { ok: built.ok, command: built.command, toolchain: rust.note, seconds: Math.round(built.durationMs / 100) / 10 }
  if (!built.ok) {
    res.status = 'BUILD FAILED'
    res.errors.push(`cargo build failed${built.error ? `: ${built.error}` : ''}\n${built.output}`)
    return res
  }

  const img = buildImages({
    name: plan.plan.name, arch, elf64: built.artifact, imagesDir: path.join(outDir, 'images'), cacheDir,
    formats: plan.plan.formats.length ? plan.plan.formats : ['elf'], boot: { firmware: plan.plan.firmware, loader: plan.plan.loader }, checksums: plan.plan.imageData.checksums,
  })
  res.images = img.built.map(b => ({ format: b.format, file: path.relative(outDir, b.file), note: b.note }))
  res.skipped = plan.plan.uefi ? img.skipped.filter(s => s.format !== 'efi_app') : img.skipped
  res.errors.push(...img.errors)
  res.status = img.errors.length && !img.testImage ? 'IMAGE FAILED' : 'BUILT'
  if (plan.plan.uefi && !img.errors.length) {
    const stub = buildUefiKernelImage({ res, rust, outDir, cacheDir, targetDir, built, plan: plan.plan, arch })
    if (!stub.ok) return res
    img.testImage = stub.testImage
  }
  if (opts.test === false) return res

  await bootTests({ res, os, arch, run: plan.plan.run, machine: plan.plan.target.machine, img, cacheDir, opts })
  return res
}

export async function exportOs(target, opts = {}) {
  const read = await readTatemono(target)
  const tatemono = path.basename(path.dirname(read.file))
  const report = { tatemono, ok: false, errors: [], warnings: read.warnings ?? [], projects: [] }
  if (!read.valid) { report.errors = read.errors; return report }

  const os = read.parsed.os, meta = read.parsed.meta
  const root = opts.outRoot ?? DEFAULT_OUT
  let projects = os.projects
  if (opts.id) projects = projects.filter(p => (p.name ?? 'default') === opts.id)
  if (projects.length === 0) { report.errors = [`no project "${opts.id}" in ${tatemono}`]; return report }

  for (const project of projects) {
    const data = project.data ?? {}
    const archs = opts.arch ? [opts.arch] : (Array.isArray(data.arch) ? data.arch : data.kind === 'distro' ? ['x86_64'] : data.kind === 'driver' ? [HOST_ARCH] : [])
    if (archs.length === 0) { report.projects.push({ id: project.name ?? 'default', arch: '-', status: 'UNSUPPORTED', notes: [], errors: [`kind: ${data.kind} has no arch and is not generated yet.`] }); continue }
    for (const arch of archs) {
      if (opts.arch && Array.isArray(data.arch) && !data.arch.includes(arch)) { report.errors.push(`${tatemono} project ${project.name ?? 'default'} does not list arch ${arch}`); continue }
      report.projects.push(await exportOne({ tatemono, tatemonoFile: read.file, os, meta, project, arch, root, opts }))
    }
  }
  report.ok = report.errors.length === 0 && report.projects.length > 0 && report.projects.every(p => ['VERIFIED', 'BUILT', 'GENERATED'].includes(p.status))
  try {
    const dir = safeOutPath(root, tatemono)
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, 'report.json'), JSON.stringify(report, null, 2))
  } catch { /* the report is a convenience */ }
  return report
}

// Boots the built image interactively (the serial port is connected to this terminal).
export async function runOs(target, opts = {}) {
  const read = await readTatemono(target)
  if (!read.valid) return { ok: false, errors: read.errors }
  const tatemono = path.basename(path.dirname(read.file))
  const os = read.parsed.os, meta = read.parsed.meta
  const project = opts.id ? os.projects.find(p => (p.name ?? 'default') === opts.id) : os.projects[0]
  if (!project) return { ok: false, errors: [`no project "${opts.id}" in ${tatemono}`] }
  const arch = opts.arch ?? project.data?.arch?.[0]
  const boots = project.data?.kind === 'bootloader'
  const plan = boots ? planBootloader({ os, meta, project, arch }) : planRustKernel({ os, meta, project, arch, assetsDir: path.join(path.dirname(read.file), 'assets') })
  if (plan.errors.length) return { ok: false, errors: plan.errors }
  const root = opts.outRoot ?? DEFAULT_OUT
  const outDir = safeOutPath(root, tatemono, project.name ?? 'default', arch)
  const file = path.join(outDir, 'images', `${plan.plan.name}-${arch}.${boots ? 'img' : plan.plan.grub ? 'iso' : 'elf'}`)
  if (!fs.existsSync(file)) return { ok: false, errors: [`${path.relative(ROOT_DIR, file)} does not exist. Run: node engine/os/bin.js export ${tatemono}`] }
  if (!hasTool(QEMU_BINARY[arch])) return { ok: false, errors: [`${QEMU_BINARY[arch]} is not installed`] }
  const q = qemuArgs({ arch, run: plan.plan.run, targetMachine: plan.plan.target.machine, image: { kind: boots ? 'disk' : plan.plan.grub ? 'cdrom' : 'kernel', path: file }, display: opts.display, pause: opts.pause })
  const code = await new Promise(resolve => { const c = spawn(q.cmd, q.args, { stdio: 'inherit' }); c.on('close', resolve); c.on('error', () => resolve(1)) })
  return { ok: true, exitCode: code, errors: [] }
}

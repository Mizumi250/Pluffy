// Step 2 of the OS plan, end to end: generate a kernel, compile it with Cargo, make the images, boot them
// headless in QEMU and check the serial output. These tests need a Rust toolchain that can build core
// (see common/toolchain.js), objcopy and qemu-system-x86_64, and they skip (never pass) without them.
// The first run compiles core from source and downloads the standard library's crates (about 30 seconds).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as fs from 'node:fs'
import * as path from 'node:path'
import { spawnSync } from 'node:child_process'
// @ts-ignore: plain JavaScript modules
import { exportOs } from '../export.js'
// @ts-ignore
import { findRust, hasTool } from '../common/toolchain.js'
import { tmpRoot, writeTatemono, kernel, sourceBlock, META, quiet } from './helpers'

const rust = findRust()
const missing: string[] = []
if (!rust.ok) missing.push(`a Rust toolchain that can build core (${rust.missing.join(', ')})`)
if (!hasTool('qemu-system-x86_64')) missing.push('qemu-system-x86_64')
if (!hasTool('objcopy')) missing.push('objcopy')
const skip = process.env.PLUFFY_OS_SKIP_BOOT ? 'PLUFFY_OS_SKIP_BOOT is set' : missing.length ? `not installed: ${missing.join(', ')}` : false
const skipIso = skip || (hasTool('grub-mkrescue') ? false : 'grub-mkrescue is not installed')

const targetDir = path.join(tmpRoot, 'cargo-target')
const ROOT = path.resolve(import.meta.dirname ?? __dirname, '..', '..', '..')
const fixture = (name: string) => path.join(ROOT, 'tatemonos', name)
const out = (name: string) => path.join(tmpRoot, `out-${name}`)
const opts = (name: string, extra: object = {}) => ({ outRoot: out(name), targetDir, ...extra })
const only = (report: any) => { assert.equal(report.projects.length, 1, JSON.stringify(report.errors)); return report.projects[0] }

const body = (rust: string) => `use crate::platform::{exit_qemu, halt, QemuExit};\n\n#[no_mangle]\npub extern "C" fn kernel_main() -> ! {\n${rust}\n}`
const withKernel = (code: string, test = '') => kernel({
  source: sourceBlock('rs', 'main', 'part: kernel\nentry: true\n', body(code)),
  ...(test ? { test } : {}),
})
const bootTest = (header: string) => `/* @arkzen:os:test:boots\nkind: boot\n${header}*/\n`

test('os-tiny-kernel: generate, build, boot and verify', { skip, timeout: 600000 }, async () => {
  const report = await exportOs(fixture('os-tiny-kernel'), opts('tiny'))
  const p = only(report)
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  assert.equal(report.ok, true)
  assert.equal(p.build.ok, true)
  assert.equal(p.tests.length, 1)
  const t = p.tests[0]
  assert.equal(t.status, 'PASS')
  assert.equal(t.exitCode, 33)
  assert.deepEqual(t.missing, [])
  assert.match(t.output, /tiny kernel 0\.1\.0\nboot ok\nmultiboot magic 0x2badb002/)
  for (const f of ['Cargo.toml', 'linker.ld', 'src/main.rs', 'build.sh', 'run.sh', 'LICENSE']) assert.ok(fs.existsSync(path.join(p.dir, f)), f)
  const images = path.join(p.dir, 'images')
  assert.deepEqual(fs.readdirSync(images).sort(), ['SHA256SUMS', 'tiny-x86_64-debug.elf', 'tiny-x86_64.elf'])
  assert.match(fs.readFileSync(path.join(images, 'SHA256SUMS'), 'utf-8'), /^[0-9a-f]{64}  tiny-x86_64\.elf$/m)
  assert.ok(fs.existsSync(path.join(out('tiny'), 'os-tiny-kernel', 'report.json')))
})

test('os-tiny-iso: the same kernel boots from a GRUB CD image', { skip: skipIso, timeout: 600000 }, async () => {
  const p = only(await exportOs(fixture('os-tiny-iso'), opts('iso')))
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  assert.equal(p.tests[0].status, 'PASS')
  assert.match(p.tests[0].output, /tiny iso 0\.1\.0\nboot ok/)
  assert.ok(fs.existsSync(path.join(p.dir, 'images', 'tiny-iso-x86_64.iso')))
})

test('a kernel that panics fails the boot test', { skip, timeout: 600000 }, async () => {
  const src = withKernel('    kprintln!("starting");\n    panic!("boom")')
  const p = only(await exportOs(writeTatemono(src).dir, opts('panic')))
  assert.equal(p.status, 'TEST FAILED')
  assert.equal(p.tests[0].status, 'FAIL')
  assert.match(p.tests[0].reason, /forbidden output appeared: panic/)
  assert.match(p.tests[0].output, /kernel panic: .*boom/s)
})

test('a kernel that hangs times out', { skip, timeout: 600000 }, async () => {
  const src = withKernel('    kprintln!("booting");\n    loop {}', bootTest('timeout: 3\nexpect: ["boot ok"]\nexit: isa-debug-exit\n'))
  const p = only(await exportOs(writeTatemono(src).dir, opts('hang')))
  assert.equal(p.status, 'TEST FAILED')
  assert.match(p.tests[0].reason, /timeout after 3s; missing: boot ok/)
  assert.ok(p.tests[0].seconds >= 3)
})

test('a kernel that reports failure to the emulator fails', { skip, timeout: 600000 }, async () => {
  const src = withKernel('    kprintln!("boot ok");\n    exit_qemu(QemuExit::Failed);\n    halt()')
  const p = only(await exportOs(writeTatemono(src).dir, opts('failexit')))
  assert.equal(p.status, 'TEST FAILED')
  assert.match(p.tests[0].reason, /guest reported failure/)
  assert.equal(p.tests[0].exitCode, 35)
})

test('a kernel that never prints the expected line fails even if it exits cleanly', { skip, timeout: 600000 }, async () => {
  const src = withKernel('    kprintln!("something else");\n    exit_qemu(QemuExit::Success);\n    halt()')
  const p = only(await exportOs(writeTatemono(src).dir, opts('missingline')))
  assert.equal(p.status, 'TEST FAILED')
  assert.deepEqual(p.tests[0].missing, ['boot ok'])
})

test('serial mode needs no exit device: the test passes once the lines appeared', { skip, timeout: 600000 }, async () => {
  const src = withKernel('    kprintln!("boot ok");\n    halt()', bootTest('timeout: 20\nexpect: ["boot ok"]\nexit: serial\n'))
  const p = only(await exportOs(writeTatemono(src).dir, opts('serialmode')))
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.tests))
})

test('a compile error is reported as a build failure with the compiler output', { skip, timeout: 600000 }, async () => {
  const src = withKernel('    let x: u32 = "not a number";\n    halt()')
  const p = only(await exportOs(writeTatemono(src).dir, opts('compilefail')))
  assert.equal(p.status, 'BUILD FAILED')
  assert.match(p.errors.join('\n'), /mismatched types/)
  assert.equal(p.tests.length, 0)
})

test('exporting again replaces the project and leaves no stale files', { skip, timeout: 600000 }, async () => {
  const o = opts('again')
  const first = only(await exportOs(fixture('os-tiny-kernel'), { ...o, test: false }))
  assert.equal(first.status, 'BUILT')
  const stray = path.join(first.dir, 'stray.txt')
  fs.writeFileSync(stray, 'old')
  const second = only(await exportOs(fixture('os-tiny-kernel'), { ...o, test: false }))
  assert.ok(!fs.existsSync(stray), 'the old project folder must be replaced, not merged')
  assert.ok(fs.existsSync(path.join(second.dir, 'Cargo.toml')))
  assert.deepEqual(fs.readdirSync(path.dirname(second.dir)).filter(n => /staging|\.old-/.test(n)), [])
})

test('--no-build only writes the project', { timeout: 120000 }, async () => {
  const p = only(await exportOs(fixture('os-tiny-kernel'), { outRoot: out('nobuild'), build: false }))
  assert.equal(p.status, 'GENERATED')
  assert.ok(fs.existsSync(path.join(p.dir, 'Cargo.toml')))
  assert.ok(!fs.existsSync(path.join(p.dir, 'images')))
})

test('without a Rust toolchain the project is written and marked UNVERIFIED', { timeout: 120000 }, async () => {
  const p = only(await exportOs(fixture('os-tiny-kernel'), { outRoot: out('norust'), rust: { ok: false, missing: ['Rust (rustc and cargo)'] } }))
  assert.equal(p.status, 'UNVERIFIED')
  assert.ok(fs.existsSync(path.join(p.dir, 'Cargo.toml')))
  assert.match(p.errors[0], /not built: Rust/)
  assert.equal(p.build, null)
})

test('without QEMU the boot test is UNVERIFIED, never a pass', { skip: skip || false, timeout: 600000 }, async () => {
  const p = only(await exportOs(fixture('os-tiny-kernel'), { ...opts('noqemu'), hasTool: (t: string) => (t === 'qemu-system-x86_64' ? false : hasTool(t)) }))
  assert.equal(p.status, 'UNVERIFIED')
  assert.equal(p.tests[0].status, 'UNVERIFIED')
  assert.match(p.tests[0].reason, /not installed/)
})

test('an unsupported kernel is refused and writes no project', { timeout: 120000 }, async () => {
  const src = kernel({ boot: '/* @arkzen:os:boot\nfirmware: uefi\nloader: bootloader_crate\n*/\n' })
  const p = only(await exportOs(writeTatemono(src).dir, { outRoot: out('refused'), build: false }))
  assert.equal(p.status, 'UNSUPPORTED')
  assert.match(p.errors[0], /firmware: uefi is not generated yet/)
  assert.equal(p.dir, null)
})

test('an invalid tatemono is reported with the validator errors', { timeout: 120000 }, async () => {
  const report = await exportOs(writeTatemono(META + '/* @arkzen:os:project\nname: k\nkind: kernel\n*/\n').dir, { outRoot: out('invalid') })
  assert.equal(report.ok, false)
  assert.ok(report.errors.length > 0)
  assert.equal(report.projects.length, 0)
})

test('the exported project builds and boots with its own scripts and no Pluffy files', { skip: skipIso, timeout: 900000 }, async (t) => {
  if (process.platform === 'win32') return t.skip('the exported scripts are POSIX shell')
  const p = only(await exportOs(fixture('os-tiny-iso'), { outRoot: out('standalone'), build: false }))
  // Copy it away from the repository and the engine, and build it with nothing but its own files.
  const alone = path.join(tmpRoot, 'standalone-copy')
  fs.cpSync(p.dir, alone, { recursive: true })
  const shim = path.join(tmpRoot, 'standalone-bin')
  fs.mkdirSync(shim, { recursive: true })
  const env: NodeJS.ProcessEnv = { ...process.env }
  if (rust.bootstrap) {
    // The sandbox's cargo is versioned (cargo-1.97) and a stable compiler needs RUSTC_BOOTSTRAP for build-std.
    const which = (c: string) => spawnSync('sh', ['-c', `command -v ${c}`], { encoding: 'utf-8' }).stdout.trim()
    fs.symlinkSync(which(rust.cargo.cmd), path.join(shim, 'cargo'))
    fs.symlinkSync(which(rust.rustc), path.join(shim, 'rustc'))
    env.PATH = `${shim}${path.delimiter}${process.env.PATH}`
    env.RUSTC_BOOTSTRAP = '1'
  }
  delete env.CARGO_TARGET_DIR
  const build = spawnSync('sh', ['./build.sh'], { cwd: alone, env, encoding: 'utf-8', timeout: 600000 })
  assert.equal(build.status, 0, `${build.stdout}\n${build.stderr}`.slice(-2000))
  assert.ok(fs.existsSync(path.join(alone, 'images', 'tiny-iso-x86_64.iso')))
  const run = spawnSync('sh', ['./run.sh'], { cwd: alone, env, encoding: 'utf-8', timeout: 60000 })
  assert.equal(run.status, 33, `${run.stdout}\n${run.stderr}`)
  assert.match(run.stdout, /tiny iso 0\.1\.0\nboot ok\nmultiboot magic 0x2badb002/)
})

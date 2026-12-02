// Step 2 of the OS plan, the parts that need no compiler or emulator: units, linker script, QEMU command
// line, boot test harness, crate root injection, the generator's plan (what it refuses) and its output.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as fs from 'node:fs'
import * as path from 'node:path'
// @ts-ignore: plain JavaScript modules
import { osNumber, hex, isDevicePath } from '../common/units.js'
// @ts-ignore
import { linkerScript, chooseLoadAddress } from '../common/linker.js'
// @ts-ignore
import { qemuArgs, commandLine, EXIT_STATUS } from '../common/qemu.js'
// @ts-ignore
import { runBootTest, evaluateOutput } from '../common/boot-test.js'
// @ts-ignore
import { safeOutPath, sha256File } from '../common/image.js'
// @ts-ignore
import { licenseText } from '../common/license.js'
// @ts-ignore
import { planRustKernel, generateRustKernel, injectCrateRoot } from '../rs/generate.js'
import { kernel, parseOs, sourceBlock, tmpRoot } from './helpers'

const plan = (src: string, arch = 'x86_64') => { const { os, meta } = parseOs(src); return planRustKernel({ os, meta, project: os.projects[0], arch }) }
const generate = (src: string) => { const { os, meta } = parseOs(src); return generateRustKernel({ os, meta, project: os.projects[0], arch: 'x86_64', year: 2026 }) }
const text = (g: any, rel: string): string => g.contents.get(rel).text

// ── units ────────────────────────────────────────────────
test('sizes and addresses parse as exact numbers', () => {
  assert.equal(osNumber(4096), 4096n)
  assert.equal(osNumber('0x1000'), 4096n)
  assert.equal(osNumber('64K'), 65536n)
  assert.equal(osNumber('16M'), 16777216n)
  assert.equal(osNumber('1G'), 1073741824n)
  assert.equal(osNumber('0xFFFF800000000000'), 0xFFFF800000000000n)
  assert.equal(osNumber('lots'), undefined)
  assert.equal(osNumber(-1), undefined)
  assert.equal(osNumber(1.5), undefined)
  assert.equal(hex(255), '0xFF')
})

test('device paths are recognised', () => {
  for (const p of ['/dev/sda', '/dev/nvme0n1', '\\\\.\\PhysicalDrive0', '/proc/kcore', '/sys/x']) assert.ok(isDevicePath(p), p)
  for (const p of ['images/k.iso', '/tmp/x', 'dev/sda']) assert.ok(!isDevicePath(p), p)
})

// ── linker script ────────────────────────────────────────
test('the linker script sets the load address and keeps the Multiboot header first', () => {
  const s = linkerScript({ base: 0x100000n })
  assert.match(s, /\. = 0x100000;/)
  assert.match(s, /ENTRY\(_start\)/)
  assert.ok(s.indexOf('.multiboot') < s.indexOf('.text'))
  assert.match(s, /KEEP\(\*\(\.multiboot\)\)/)
  for (const sym of ['__kernel_start', '__kernel_end', '__bss_start', '__bss_end']) assert.ok(s.includes(sym), sym)
})

test('linker script comments never nest (a nested comment broke a real link)', () => {
  const s = linkerScript({ base: 0x200000n, regions: [{ name: 'code', base: '0x200000', size: '2M', flags: ['read', 'exec'], kind: 'code' }] })
  let depth = 0
  for (const m of s.matchAll(/\/\*|\*\//g)) {
    depth += m[0] === '/*' ? 1 : -1
    assert.ok(depth >= 0 && depth <= 1, `comment markers out of balance near index ${m.index}`)
  }
  assert.equal(depth, 0)
})

test('the load address comes from the code region, then kernel_base, then 1 MiB', () => {
  assert.equal(chooseLoadAddress({ memory: { regions: [{ name: 'k', kind: 'code', base: '0x400000' }] } }, osNumber).base, 0x400000n)
  assert.equal(chooseLoadAddress({ boot: { kernel_base: '0x200000' } }, osNumber).base, 0x200000n)
  assert.equal(chooseLoadAddress({ boot: { higher_half: true, kernel_base: '0xFFFFFFFF80000000' } }, osNumber).base, 0x100000n)
  assert.equal(chooseLoadAddress({}, osNumber).base, 0x100000n)
})

// ── QEMU command line ────────────────────────────────────
test('QEMU arguments follow os:run', () => {
  const q = qemuArgs({ arch: 'x86_64', run: { machine: 'q35', cpu: 'qemu64', ram: '256M', cores: 2, serial: 'stdio', accel: 'tcg', devices: ['serial', 'vga', 'virtio-rng'] }, image: { kind: 'kernel', path: 'k.elf' } })
  assert.equal(q.cmd, 'qemu-system-x86_64')
  const a = q.args.join(' ')
  assert.match(a, /-machine q35/)
  assert.match(a, /-cpu qemu64/)
  assert.match(a, /-m 256(\s|$)/)
  assert.match(a, /-smp 2/)
  assert.match(a, /-display none/)
  assert.match(a, /-serial stdio -monitor none/)
  assert.match(a, /-accel tcg/)
  assert.match(a, /-vga std/)
  assert.match(a, /-device virtio-rng/)
  assert.match(a, /-device isa-debug-exit,iobase=0xf4,iosize=0x04/)
  assert.match(a, /-no-reboot/)
  assert.match(a, /-kernel k\.elf$/)
  assert.ok(!q.args.includes('serial'), 'the serial device is wired by -serial, not -device')
})

test('an ISO is attached as a CD and booted from it', () => {
  const a = qemuArgs({ image: { kind: 'cdrom', path: 'k.iso' } }).args.join(' ')
  assert.match(a, /-cdrom k\.iso -boot d/)
  assert.ok(!/-kernel/.test(a))
})

test('QEMU defaults: machine from the target, 128 MiB, no pause', () => {
  const a = qemuArgs({ targetMachine: 'pc', image: { kind: 'kernel', path: 'k' } }).args.join(' ')
  assert.match(a, /-machine pc/)
  assert.match(a, /-m 128/)
  assert.ok(!/ -S/.test(a))
})

test('gdb pauses the guest only when asked to', () => {
  const run = { debug: { gdb: true, port: 4321 } }
  assert.ok(!qemuArgs({ run, image: { kind: 'kernel', path: 'k' } }).args.includes('-S'))
  const paused = qemuArgs({ run, image: { kind: 'kernel', path: 'k' }, pause: true }).args
  assert.ok(paused.includes('-S'))
  assert.ok(paused.join(' ').includes('tcp::4321'))
})

test('QEMU never gets a device path, however it is passed', () => {
  const img = { kind: 'kernel', path: 'k' }
  assert.throws(() => qemuArgs({ run: { extra_args: ['-drive file=/dev/sda,format=raw'] }, image: img }), /never gives an emulator access/)
  assert.throws(() => qemuArgs({ run: { extra_args: ['-hda /dev/nvme0n1'] }, image: img }), /never gives an emulator access/)
  assert.throws(() => qemuArgs({ image: { kind: 'kernel', path: '/dev/sda' } }), /never gives an emulator access/)
  assert.throws(() => qemuArgs({ run: { extra_args: ['-drive file=\\\\.\\PhysicalDrive0'] }, image: img }), /never gives an emulator access/)
})

test('the printed command line is shell safe', () => {
  const line = commandLine({ cmd: 'qemu-system-x86_64', args: ['-append', 'a b', '-kernel', "it's.elf"] })
  assert.match(line, /'a b'/)
  assert.match(line, /'it'\\''s\.elf'/)
  assert.equal(EXIT_STATUS.success, 33)
  assert.equal(EXIT_STATUS.failure, 35)
})

// ── boot test harness (fake guests: a node process stands in for QEMU) ──
const guest = (script: string) => ({ cmd: process.execPath, args: ['-e', script] })

test('harness: PASS when the guest reports success and every line appeared', async () => {
  const r = await runBootTest({ ...guest(`console.log('hello'); console.log('boot ok'); process.exit(${EXIT_STATUS.success})`), timeoutSec: 10, expect: ['^hello$', 'boot ok'], exitMode: 'isa-debug-exit' })
  assert.equal(r.status, 'PASS')
  assert.deepEqual(r.missing, [])
  assert.equal(r.exitCode, 33)
})

test('harness: FAIL when the guest reports failure (status 35)', async () => {
  const r = await runBootTest({ ...guest(`console.log('boot ok'); process.exit(${EXIT_STATUS.failure})`), timeoutSec: 10, expect: ['boot ok'], exitMode: 'isa-debug-exit' })
  assert.equal(r.status, 'FAIL')
  assert.match(r.reason, /guest reported failure/)
})

test('harness: FAIL when the guest stops with an unknown status', async () => {
  const r = await runBootTest({ ...guest('process.exit(7)'), timeoutSec: 10, expect: [], exitMode: 'isa-debug-exit' })
  assert.equal(r.status, 'FAIL')
  assert.match(r.reason, /status 7/)
})

test('harness: FAIL when success is reported but an expected line never appeared', async () => {
  const r = await runBootTest({ ...guest(`console.log('boot ok'); process.exit(${EXIT_STATUS.success})`), timeoutSec: 10, expect: ['boot ok', 'never printed'], exitMode: 'isa-debug-exit' })
  assert.equal(r.status, 'FAIL')
  assert.deepEqual(r.missing, ['never printed'])
})

test('harness: a forbidden line fails the test at once', async () => {
  const r = await runBootTest({ ...guest(`console.log('kernel panic: oops'); setInterval(() => {}, 1000)`), timeoutSec: 30, expect: ['boot ok'], forbid: ['panic'], exitMode: 'serial' })
  assert.equal(r.status, 'FAIL')
  assert.deepEqual(r.forbidden, ['panic'])
  assert.ok(r.durationMs < 10000, 'it should not wait for the timeout')
})

test('harness: serial mode passes as soon as every expected line appeared', async () => {
  const r = await runBootTest({ ...guest(`console.log('boot ok'); setInterval(() => {}, 1000)`), timeoutSec: 30, expect: ['boot ok'], exitMode: 'serial' })
  assert.equal(r.status, 'PASS')
  assert.ok(r.durationMs < 10000)
})

test('harness: a silent guest times out and reports what is missing', async () => {
  const r = await runBootTest({ ...guest('setInterval(() => {}, 1000)'), timeoutSec: 1, expect: ['boot ok'], exitMode: 'serial' })
  assert.equal(r.status, 'FAIL')
  assert.match(r.reason, /timeout after 1s; missing: boot ok/)
})

test('harness: the guest stopping early is a failure, not a pass', async () => {
  const r = await runBootTest({ ...guest(`console.log('partial')`), timeoutSec: 10, expect: ['boot ok'], exitMode: 'serial' })
  assert.equal(r.status, 'FAIL')
  assert.match(r.reason, /before every expected line appeared/)
})

test('harness: a missing emulator is UNVERIFIED, never a pass', async () => {
  const r = await runBootTest({ cmd: 'qemu-system-does-not-exist', args: [], timeoutSec: 5, expect: ['boot ok'] })
  assert.equal(r.status, 'UNVERIFIED')
  assert.match(r.reason, /not installed/)
})

test('harness: reads the serial output from a file when serial is a file', async () => {
  const file = path.join(tmpRoot, 'serial-test.log')
  fs.rmSync(file, { force: true })
  const script = `require('fs').writeFileSync(${JSON.stringify(file)}, 'line one\\nboot ok\\n'); setTimeout(() => process.exit(${EXIT_STATUS.success}), 300)`
  const r = await runBootTest({ ...guest(script), timeoutSec: 10, expect: ['boot ok'], exitMode: 'isa-debug-exit', serialFile: file })
  assert.equal(r.status, 'PASS')
})

test('harness: an invalid regular expression is reported, not swallowed', () => {
  assert.throws(() => runBootTest({ ...guest(''), timeoutSec: 1, expect: ['('] }), /expect\[0\] is not a valid regular expression/)
})

test('evaluateOutput matches line by line and ignores carriage returns', () => {
  const ev = evaluateOutput('a\r\nboot ok\r\n', [{ src: '^boot ok$', re: /^boot ok$/ }, { src: 'x', re: /x/ }], [{ src: 'a', re: /^a$/ }])
  assert.deepEqual(ev.matched, ['^boot ok$'])
  assert.deepEqual(ev.missing, ['x'])
  assert.deepEqual(ev.forbidden, ['a'])
})

// ── image helpers ────────────────────────────────────────
test('image output stays inside its folder and never names a device', () => {
  const root = path.join(tmpRoot, 'images-root')
  assert.equal(safeOutPath(root, 'a.iso'), path.join(root, 'a.iso'))
  assert.throws(() => safeOutPath(root, '..', 'escape'), /outside/)
  assert.throws(() => safeOutPath('/dev', 'sda'), /device path/)
  assert.throws(() => safeOutPath(root, '/dev/sda'), /device path|outside/)
})

test('sha256 of a file', () => {
  const f = path.join(tmpRoot, 'hash.txt')
  fs.writeFileSync(f, 'abc')
  assert.equal(sha256File(f), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
})

test('license text: MIT is complete, others point at the canonical text', () => {
  const mit = licenseText('MIT', { year: 2026, holder: 'Me' })
  assert.ok(mit.complete)
  assert.match(mit.text, /Copyright \(c\) 2026 Me/)
  const gpl = licenseText('GPL-2.0-only', { year: 2026, holder: 'Me' })
  assert.equal(gpl.complete, false)
  assert.match(gpl.text, /spdx\.org/)
})

// ── crate root injection ─────────────────────────────────
test('mod lines go after the leading inner attributes and the source is otherwise untouched', () => {
  const src = '// my kernel\n#![no_std]\n#![no_main]\n\nuse core::fmt;\nfn kernel_main() {}\n'
  const out = injectCrateRoot(src, { mods: [{ name: 'serial', macroUse: true }, { name: 'boot' }], attrs: ['no_std', 'no_main'] })
  assert.match(out, /^\/\/ my kernel\n#!\[no_std\]\n#!\[no_main\]\n#\[macro_use\]\nmod serial;\nmod boot;\n\nuse core::fmt;/)
  assert.ok(out.endsWith('fn kernel_main() {}\n'))
})

test('missing crate attributes are added, present ones are not duplicated', () => {
  const none = injectCrateRoot('fn kernel_main() {}', { mods: [{ name: 'boot' }], attrs: ['no_std', 'no_main'] })
  assert.match(none, /^#!\[no_std\]\n#!\[no_main\]\nmod boot;/)
  const some = injectCrateRoot('#![no_std]\nfn kernel_main() {}', { mods: [], attrs: ['no_std', 'no_main'] })
  assert.equal((some.match(/no_std/g) ?? []).length, 1)
  assert.ok(some.includes('#![no_main]'))
})

test('a module the source declares itself is not declared twice', () => {
  const out = injectCrateRoot('#![no_std]\n#![no_main]\nmod boot;\nfn kernel_main() {}', { mods: [{ name: 'boot' }, { name: 'platform' }], attrs: ['no_std', 'no_main'] })
  assert.equal((out.match(/mod boot;/g) ?? []).length, 1)
  assert.ok(out.includes('mod platform;'))
})

test('a multi-line inner attribute stays whole', () => {
  const out = injectCrateRoot('#![feature(\n    abi_x86_interrupt,\n)]\n#![no_std]\n#![no_main]\nfn kernel_main() {}', { mods: [{ name: 'boot' }], attrs: ['no_std', 'no_main'] })
  assert.ok(out.indexOf('mod boot;') > out.indexOf(')]'))
})

// ── the plan: what is built, what is refused, what is only noted ──
test('the base kernel can be generated', () => {
  const p = plan(kernel())
  assert.deepEqual(p.errors, [])
  assert.equal(p.plan.crate, 'k')
  assert.equal(p.plan.direct, true)
  assert.equal(p.plan.loadAddress, 0x100000n)
})

test('bios with grub is supported', () => {
  const p = plan(kernel({ boot: '/* @arkzen:os:boot\nfirmware: bios\nloader: grub\n*/\n', image: '/* @arkzen:os:image\nformats: [iso]\n*/\n' }))
  assert.deepEqual(p.errors, [])
  assert.equal(p.plan.grub, true)
})

test('everything not generated yet is refused with a reason, not ignored', () => {
  const cases: [string, string][] = [
    [kernel({ boot: '/* @arkzen:os:boot\nfirmware: uefi\nloader: bootloader_crate\n*/\n' }), 'firmware: uefi is not generated yet'],
    [kernel({ boot: '/* @arkzen:os:boot\nfirmware: bios\nloader: limine\n*/\n' }), 'limine is not generated yet'],
    [kernel({ boot: '/* @arkzen:os:boot\nfirmware: bios\nloader: custom\n*/\n' }), 'not a supported pair'],
    [kernel({ boot: '/* @arkzen:os:boot\nfirmware: direct\nloader: custom\nhigher_half: true\n*/\n' }), 'higher_half: true is not generated yet'],
    [kernel({ project: '/* @arkzen:os:project\nname: k\nkind: kernel\narch: [x86_64]\nlanguage: c\nlicense: MIT\n*/\n' }), 'language: c is not generated yet'],
    [kernel({ target: '/* @arkzen:os:target:x86_64\ntriple: i686-unknown-none\n*/\n' }), 'triple "i686-unknown-none" is not supported'],
    [kernel({ target: '/* @arkzen:os:target:x86_64\npage_size: 16K\n*/\n' }), 'page_size 16K is not supported yet'],
    [kernel({ boot: '/* @arkzen:os:boot\nfirmware: direct\nloader: custom\nkernel_base: "0x40000000"\n*/\n' }), 'must be between 1 MiB and 1 GiB'],
    [kernel({ project: '/* @arkzen:os:project\nname: core\nkind: kernel\narch: [x86_64]\nlanguage: rs\nlicense: MIT\n*/\n' }), 'reserved by Rust or Cargo'],
    [kernel({ source: sourceBlock('rs', 'main', 'part: kernel\nentry: true\n', '#![no_std]\npub fn start() {}') }), 'must define fn kernel_main'],
    [kernel({ source: sourceBlock('rs', 'main', 'part: kernel\n', 'fn kernel_main() {}') }), 'exactly one'],
    [kernel({ extra: sourceBlock('c', 'boot', 'part: boot\n', 'int x;') }), 'source c:boot (part: boot) is not generated yet'],
  ]
  for (const [src, needle] of cases) {
    const p = plan(src)
    assert.ok(p.errors.some((e: string) => e.includes(needle)), `expected "${needle}", got:\n${p.errors.join('\n') || '(none)'}`)
  }
})

test('a kernel of another kind or architecture is refused', () => {
  // Validated tatemonos only: the plan is asked about an arch the project lists.
  const os = parseOs(kernel({ project: '/* @arkzen:os:project\nname: k\nkind: kernel\narch: [x86_64, aarch64]\nlanguage: rs\nlicense: MIT\n*/\n', target: BASE_TARGETS })).os
  const meta = { name: 't', version: '1.0.0' }
  const p = planRustKernel({ os, meta, project: os.projects[0], arch: 'aarch64' })
  assert.ok(p.errors.some((e: string) => e.includes('architecture aarch64 is not generated yet')))
})
const BASE_TARGETS = '/* @arkzen:os:target:x86_64\ntriple: x86_64-unknown-none\n*/\n/* @arkzen:os:target:aarch64\ntriple: aarch64-unknown-none\n*/\n'

test('declared but not generated features are listed as notes', () => {
  const src = kernel({
    fs: '/* @arkzen:os:fs\ntype: ramfs\n*/\n',
    assets: '/* @arkzen:os:assets\ninclude: ["x"]\n*/\n',
    drivers: '/* @arkzen:os:driver:kbd\nclass: disk\nbus: platform\n*/\n',
  })
  const notes = plan(src).notes.join('\n')
  for (const word of ['os:fs', 'os:assets', 'os:driver:kbd']) assert.ok(notes.includes(word), word)
})

// ── generated files ──────────────────────────────────────
test('the project files are generated', () => {
  const g = generate(kernel())
  assert.equal(g.ok, true)
  for (const f of ['Cargo.toml', '.cargo/config.toml', 'rust-toolchain.toml', 'build.rs', 'linker.ld', '.gitignore', 'LICENSE', 'README.md', 'build.sh', 'run.sh', 'src/main.rs', 'src/boot.rs', 'src/serial.rs', 'src/platform.rs', 'src/panic_handler.rs']) {
    assert.ok(g.files.includes(f), `missing ${f}`)
  }
})

test('Cargo.toml, the cargo config and the toolchain file', () => {
  const g = generate(kernel({ project: '/* @arkzen:os:project\nname: my-kernel\nkind: kernel\narch: [x86_64]\nlanguage: rs\nlicense: Apache-2.0\nauthor: Ada\nversion: 2.3.4\ndescription: Desc\n*/\n', target: '/* @arkzen:os:target:x86_64\ncpu: x86-64\nfeatures: ["-sse"]\ntoolchain:\n  channel: nightly-2026-01-01\n  components: [llvm-tools]\n*/\n' }))
  const cargo = text(g, 'Cargo.toml')
  assert.match(cargo, /name = "my-kernel"/)
  assert.match(cargo, /version = "2\.3\.4"/)
  assert.match(cargo, /license = "Apache-2\.0"/)
  assert.match(cargo, /authors = \["Ada"\]/)
  assert.match(cargo, /\[workspace\]/)
  assert.equal((cargo.match(/panic = "abort"/g) ?? []).length, 2)
  const cfg = text(g, '.cargo/config.toml')
  assert.match(cfg, /target = "x86_64-unknown-none"/)
  assert.match(cfg, /build-std = \["core", "compiler_builtins"\]/)
  assert.match(cfg, /"target-cpu=x86-64"/)
  assert.match(cfg, /"target-feature=-sse"/)
  const tc = text(g, 'rust-toolchain.toml')
  assert.match(tc, /channel = "nightly-2026-01-01"/)
  assert.match(tc, /"rust-src"/)
  assert.match(tc, /"llvm-tools"/)
})

test('a license that is not bundled is flagged in the notes', () => {
  const g = generate(kernel({ project: '/* @arkzen:os:project\nname: k\nkind: kernel\narch: [x86_64]\nlanguage: rs\nlicense: Apache-2.0\n*/\n' }))
  assert.ok(g.notes.some((n: string) => /LICENSE only names Apache-2\.0/.test(n)))
  assert.ok(!generate(kernel()).notes.some((n: string) => /LICENSE only names/.test(n)))
})

test('the boot code uses the stack size, and the linker script the load address', () => {
  const g = generate(kernel({ boot: '/* @arkzen:os:boot\nfirmware: direct\nloader: custom\nstack_size: 32K\n*/\n', memory: '/* @arkzen:os:memory\nphysical: bitmap\nregions:\n  - name: kernel_code\n    base: "0x200000"\n    size: 2M\n    flags: [read, exec]\n    kind: code\n*/\n' }))
  assert.match(text(g, 'src/boot.rs'), /boot_stack_bottom: \.skip 32768/)
  assert.match(text(g, 'linker.ld'), /\. = 0x200000;/)
  assert.match(text(g, 'linker.ld'), /kernel_code/)
})

test('the serial driver uses the declared port', () => {
  const g = generate(kernel({ drivers: '/* @arkzen:os:driver:serial\nclass: serial\nbus: platform\nports: [0x2F8]\nmodel: polling\n*/\n' }))
  assert.match(text(g, 'src/serial.rs'), /pub const BASE: u16 = 0x2F8;/)
  assert.ok(!g.notes.some((n: string) => /COM1/.test(n)))
})

test('without a serial driver COM1 is used and a note says so', () => {
  const g = generate(kernel())
  assert.match(text(g, 'src/serial.rs'), /pub const BASE: u16 = 0x3F8;/)
  assert.ok(g.notes.some((n: string) => /no os:driver of class serial/.test(n)))
})

test('os:config becomes constants, and the banner is printed at boot', () => {
  const g = generate(kernel({ config: '/* @arkzen:os:config\nfeatures: [serial_log]\nlog_level: debug\npanic: dump\ndebug_assertions: true\nbanner: hello kernel\nconstants:\n  MAX_TASKS: 64\n  NEG: -3\n  NAME: kernel\n  FAST: true\n*/\n' }))
  const cfg = text(g, 'src/config.rs')
  assert.match(cfg, /pub const LOG_LEVEL: &str = "debug";/)
  assert.match(cfg, /pub const PANIC_MODE: &str = "dump";/)
  assert.match(cfg, /pub const DEBUG_ASSERTIONS: bool = true;/)
  assert.match(cfg, /pub const MAX_TASKS: u64 = 64;/)
  assert.match(cfg, /pub const NEG: i64 = -3;/)
  assert.match(cfg, /pub const NAME: &str = "kernel";/)
  assert.match(cfg, /pub const FAST: bool = true;/)
  assert.match(text(g, 'src/boot.rs'), /kprintln!\("\{\}", crate::config::BANNER\);/)
  assert.match(text(g, 'src/main.rs'), /mod config;/)
  assert.match(text(g, 'src/panic_handler.rs'), /kernel image: \{:#x\}/)
})

test('no banner is printed unless serial_log is on', () => {
  const g = generate(kernel({ config: '/* @arkzen:os:config\nbanner: hidden\n*/\n' }))
  assert.ok(!/BANNER\)/.test(text(g, 'src/boot.rs')))
})

test('the panic handler follows os:config panic, and a user handler replaces it', () => {
  assert.match(text(generate(kernel({ config: '/* @arkzen:os:config\npanic: reboot\n*/\n' })), 'src/panic_handler.rs'), /outb\(0x64, 0xFE\)/)
  assert.match(text(generate(kernel()), 'src/panic_handler.rs'), /kernel panic: \{\}/)
  const own = generate(kernel({ extra: sourceBlock('rs', 'trap', 'part: kernel\n', '#[panic_handler]\nfn p(_: &core::panic::PanicInfo) -> ! { loop {} }') }))
  assert.ok(!own.files.includes('src/panic_handler.rs'))
  assert.ok(!/mod panic_handler;/.test(text(own, 'src/main.rs')))
})

test('other kernel sources become modules declared in main.rs', () => {
  const g = generate(kernel({ extra: sourceBlock('rs', 'util', 'part: lib\n', 'pub fn add(a: u32, b: u32) -> u32 { a + b }') }))
  assert.ok(g.files.includes('src/util.rs'))
  assert.match(text(g, 'src/main.rs'), /mod util;/)
  assert.match(text(g, 'src/util.rs'), /pub fn add/)
  assert.ok(g.plan.modules.some((m: any) => m.mod === 'util'))
})

test('serial is declared before the modules that use its macros', () => {
  const main = text(generate(kernel()), 'src/main.rs')
  assert.ok(main.indexOf('mod serial;') < main.indexOf('mod boot;'))
  assert.match(main, /#\[macro_use\]\nmod serial;/)
  assert.match(main, /^#!\[no_std\]\n#!\[no_main\]/)
})

test('a source named like a generated module is refused', () => {
  for (const name of ['boot', 'serial', 'platform', 'config', 'panic_handler']) {
    const p = plan(kernel({ extra: sourceBlock('rs', name, 'part: lib\n', 'pub fn x() {}') }))
    assert.ok(p.errors.some((e: string) => e.includes(`the module "${name}"`)), name)
  }
})

test('the scripts: build.sh builds the images, run.sh boots them', () => {
  const g = generate(kernel({ image: '/* @arkzen:os:image\nformats: [elf, bin]\n*/\n' }))
  const build = text(g, 'build.sh')
  assert.match(build, /^#!\/bin\/sh\n/)
  assert.match(build, /cargo build --release/)
  assert.match(build, /objcopy -O elf32-i386 "\$KERNEL" images\/k-x86_64\.elf/)
  assert.match(build, /objcopy -O binary/)
  assert.ok(!/grub-mkrescue/.test(build))
  const run = text(g, 'run.sh')
  assert.match(run, /exec qemu-system-x86_64 .*-kernel images\/k-x86_64\.elf/)
  assert.ok(g.contents.get('build.sh').exec && g.contents.get('run.sh').exec)
  const iso = generate(kernel({ boot: '/* @arkzen:os:boot\nfirmware: bios\nloader: grub\n*/\n', image: '/* @arkzen:os:image\nformats: [iso]\n*/\n' }))
  assert.match(text(iso, 'build.sh'), /grub-mkrescue -o images\/k-x86_64\.iso target\/iso/)
  assert.match(text(iso, 'run.sh'), /-cdrom images\/k-x86_64\.iso -boot d/)
})

test('os:readme replaces the generated README', () => {
  const g = generate(kernel({ readme: '/* @arkzen:os:readme */\n# My own readme\n/* @arkzen:os:readme:end */\n' }))
  assert.equal(text(g, 'README.md').trim(), '# My own readme')
  assert.match(text(generate(kernel()), 'README.md'), /\.\/build\.sh/)
})

test('the exported project carries nothing Pluffy specific (it must build without Pluffy)', () => {
  const g = generate(kernel({ config: '/* @arkzen:os:config\nfeatures: [serial_log]\nbanner: hi\n*/\n', drivers: '/* @arkzen:os:driver:serial\nclass: serial\nports: [0x3F8]\n*/\n' }))
  for (const [rel, { text }] of g.contents as Map<string, { text: string }>) {
    assert.ok(!/pluffy|arkzen|mizumi/i.test(text), `${rel} mentions Pluffy`)
  }
})

test('generation is deterministic', () => {
  const a = generate(kernel()), b = generate(kernel())
  for (const [rel, { text }] of a.contents as Map<string, { text: string }>) assert.equal(text, b.contents.get(rel).text, rel)
})

test('generating into a folder writes every file, with the scripts executable', () => {
  const { os, meta } = parseOs(kernel())
  const dir = path.join(tmpRoot, 'written')
  const g = generateRustKernel({ os, meta, project: os.projects[0], arch: 'x86_64', outDir: dir, year: 2026 })
  for (const f of g.files) assert.ok(fs.existsSync(path.join(dir, f)), f)
  if (process.platform !== 'win32') assert.ok((fs.statSync(path.join(dir, 'build.sh')).mode & 0o111) !== 0)
})

test('an unsupported kernel generates nothing', () => {
  const { os, meta } = parseOs(kernel({ boot: '/* @arkzen:os:boot\nfirmware: uefi\nloader: limine\n*/\n' }))
  const g = generateRustKernel({ os, meta, project: os.projects[0], arch: 'x86_64', outDir: path.join(tmpRoot, 'nothing') })
  assert.equal(g.ok, false)
  assert.deepEqual(g.files, [])
  assert.ok(!fs.existsSync(path.join(tmpRoot, 'nothing')))
})

// ── interrupts (step 3) ──────────────────────────────────
const interrupts = (body: string, extra: Record<string, string | null> = {}) => kernel({ interrupts: `/* @arkzen:os:interrupts\n${body}*/\n`, ...extra })
const HANDLERS = sourceBlock('rs', 'handlers', 'part: kernel\n', 'pub fn timer() {}\npub fn bp(_f: &mut crate::idt::ExceptionFrame) {}')

test('interrupts: gdt, idt and time are generated and declared, with the boot sequence', () => {
  const g = generate(interrupts('controller: pic\ntimer:\n  source: pit\n  hz: 250\n', { handlers: HANDLERS }))
  for (const f of ['src/gdt.rs', 'src/idt.rs', 'src/time.rs']) assert.ok(g.files.includes(f), f)
  assert.match(text(g, 'src/time.rs'), /pub const HZ: u32 = 250;/)
  const main = text(g, 'src/main.rs')
  for (const m of ['mod gdt;', 'mod idt;', 'mod time;']) assert.ok(main.includes(m), m)
  const boot = text(g, 'src/boot.rs')
  assert.match(boot, /crate::gdt::init\(\);\n\s+crate::idt::init\(\);\n\s+crate::time::init\(\);/)
  assert.match(boot, /crate::idt::enable\(\);\n\s+crate::kernel_main\(\)/)
})

test('interrupts: without a timer there is no time module and interrupts stay off', () => {
  const g = generate(interrupts('controller: pic\n'))
  assert.ok(!g.files.includes('src/time.rs'))
  assert.ok(!/crate::time::init/.test(text(g, 'src/boot.rs')))
  assert.ok(!/crate::idt::enable/.test(text(g, 'src/boot.rs')))
  assert.ok(!/mod time;/.test(text(g, 'src/main.rs')))
})

test('interrupts: no os:interrupts block means none of the interrupt files', () => {
  const g = generate(kernel())
  for (const f of ['src/gdt.rs', 'src/idt.rs', 'src/time.rs']) assert.ok(!g.files.includes(f), f)
  assert.ok(!/crate::gdt/.test(text(g, 'src/boot.rs')))
})

test('interrupts: handlers are wired into the dispatch by line and by vector', () => {
  const g = generate(interrupts('exceptions:\n  - name: breakpoint\n    handler: handlers::bp\n  - page_fault\nirqs:\n  - name: timer\n    line: 0\n    handler: handlers::timer\ntimer:\n  hz: 100\n', { handlers: HANDLERS }))
  const idt = text(g, 'src/idt.rs')
  assert.match(idt, /3 => crate::handlers::bp\(frame\),/)
  assert.match(idt, /0 => crate::handlers::timer\(\),/)
  assert.ok(!/14 => /.test(idt), 'an exception without a handler uses the generated one')
  assert.match(idt, /if line == 0 \{\n\s+crate::time::tick\(\);/)
})

test('interrupts: the PIC mask unmasks the timer, the irq lines and the cascade line', () => {
  const mask = (body: string) => { const m = /PIC1_MASK: u8 = (0x[0-9A-F]{2});[\s\S]*PIC2_MASK: u8 = (0x[0-9A-F]{2});/.exec(text(generate(interrupts(body, { handlers: HANDLERS })), 'src/idt.rs')); return [m![1], m![2]] }
  assert.deepEqual(mask('timer:\n  hz: 100\n'), ['0xFE', '0xFF'])
  assert.deepEqual(mask('timer:\n  hz: 100\nirqs:\n  - {name: kbd, line: 1, handler: "handlers::timer"}\n'), ['0xFC', '0xFF'])
  assert.deepEqual(mask('irqs:\n  - {name: rtc, line: 8, handler: "handlers::timer"}\n'), ['0xFB', '0xFE'])
  assert.deepEqual(mask('controller: pic\n'), ['0xFF', '0xFF'])
})

test('interrupts: stubs push a dummy error code only where the CPU does not', () => {
  const idt = text(generate(interrupts('controller: pic\n')), 'src/idt.rs')
  const stub = (v: number) => new RegExp(`isr_stub_${v}:\\n((?:    .*\\n)+)`).exec(idt)![1]
  for (const v of [0, 3, 6, 32, 47]) assert.match(stub(v), /^    push 0\n    push \d+/, `vector ${v}`)
  for (const v of [8, 10, 11, 12, 13, 14, 17]) assert.match(stub(v), /^    push \d+\n/, `vector ${v}`)
  for (const v of [8, 13, 14]) assert.ok(!/push 0\n/.test(stub(v)), `vector ${v} must not push a dummy code`)
  assert.equal((idt.match(/\.quad isr_stub_/g) ?? []).length, 48)
})

test('interrupts: what is not supported is refused', () => {
  const cases: [string, string][] = [
    ['controller: apic\n', 'controller: apic is not generated yet'],
    ['controller: gic\n', 'controller: gic is not generated yet'],
    ['timer:\n  source: apic\n  hz: 100\n', 'timer source: apic is not generated yet'],
    ['timer:\n  source: pit\n', 'timer needs hz'],
    ['timer:\n  hz: 10\n', 'hz 10 must be a whole number from 19 to 100000'],
    ['timer:\n  hz: 200000\n', 'must be a whole number from 19 to 100000'],
    ['exceptions: [not_an_exception]\n', 'exception "not_an_exception" is not known'],
  ]
  for (const [body, needle] of cases) {
    const p = plan(interrupts(body))
    assert.ok(p.errors.some((e: string) => e.includes(needle)), `expected "${needle}", got ${JSON.stringify(p.errors)}`)
  }
})

test('interrupts: a source named like a generated interrupt module is refused only when that module exists', () => {
  const named = (n: string) => sourceBlock('rs', n, 'part: lib\n', 'pub fn x() {}')
  assert.ok(plan(interrupts('timer:\n  hz: 100\n', { clash: named('time') })).errors.some((e: string) => e.includes('the module "time"')))
  assert.ok(plan(interrupts('controller: pic\n', { clash: named('idt') })).errors.some((e: string) => e.includes('the module "idt"')))
  assert.ok(plan(interrupts('controller: pic\n', { clash: named('gdt') })).errors.some((e: string) => e.includes('the module "gdt"')))
  assert.deepEqual(plan(interrupts('controller: pic\n', { clash: named('time') })).errors, [], 'time is free when there is no timer')
  assert.deepEqual(plan(kernel({ clash: named('idt') })).errors, [], 'idt is free without os:interrupts')
  assert.deepEqual(plan(interrupts('controller: pic\n', { clash: named('interrupts') })).errors, [], 'a source called interrupts is fine')
})

test('interrupts: the PIT divisor is computed from the tick rate at build time of the kernel', () => {
  const t = text(generate(interrupts('timer:\n  hz: 1000\n')), 'src/time.rs')
  assert.match(t, /let divisor = \(1193182u32 \/ HZ\) as u16;/)
})

test('templates: a placeholder that is left unfilled is an error, not broken Rust', () => {
  // @ts-ignore
  return import('../rs/templates.js').then(({ fill }: any) => {
    assert.throws(() => fill('x @@MISSING@@', {}), /no value/)
    assert.equal(fill('a @@PIC1_MASK@@ b', { PIC1_MASK: '0xFE' }), 'a 0xFE b')
  })
})

// ── memory (step 3) ──────────────────────────────────────
const memory = (body: string, extra: Record<string, string | null> = {}) => kernel({ memory: `/* @arkzen:os:memory\n${body}*/\n`, ...extra })

test('memory: os:memory always gives the memory map and frame allocator, and nothing else by default', () => {
  const g = generate(kernel())
  assert.ok(g.files.includes('src/memory.rs'))
  assert.ok(!g.files.includes('src/heap.rs') && !g.files.includes('src/paging.rs'))
  assert.match(text(g, 'src/boot.rs'), /crate::memory::init\(\)/)
  assert.ok(!/extern crate alloc/.test(text(g, 'src/main.rs')))
  assert.match(text(g, '.cargo/config.toml'), /build-std = \["core", "compiler_builtins"\]/)
})

test('memory: the frame allocator is a bitmap or a free list as declared', () => {
  const bitmap = text(generate(memory('physical: bitmap\n')), 'src/memory.rs')
  const list = text(generate(memory('physical: freelist\n')), 'src/memory.rs')
  assert.match(bitmap, /static mut BITMAP/)
  assert.ok(!/static mut HEAD/.test(bitmap))
  assert.match(list, /static mut HEAD/)
  assert.ok(!/BITMAP/.test(list))
  for (const src of [bitmap, list]) for (const fn of ['pub fn alloc_frame', 'pub fn free_frame', 'pub fn free_frames', 'pub fn total_frames']) assert.ok(src.includes(fn), fn)
})

test('memory: the bitmap stays out of the kernel image (zero initialised, 1 means free)', () => {
  const src = text(generate(memory('physical: bitmap\n')), 'src/memory.rs')
  assert.match(src, /static mut BITMAP: \[u64; MAX_FRAMES \/ 64\] = \[0; MAX_FRAMES \/ 64\];/)
  assert.ok(!/u64::MAX; MAX_FRAMES/.test(src))
})

test('memory: a heap generates heap.rs, extern crate alloc, build-std alloc and its boot step', () => {
  const g = generate(memory('physical: bitmap\nheap:\n  allocator: linked_list\n  start: "0x1000000"\n  initial_size: 1M\n  max_size: 8M\n'))
  const heap = text(g, 'src/heap.rs')
  assert.match(heap, /pub const INITIAL_SIZE: usize = 1048576;/)
  assert.match(heap, /pub const MAX_SIZE: usize = 8388608;/)
  assert.match(heap, /const CONFIGURED_START: u64 = 0x1000000;/)
  assert.match(heap, /#\[global_allocator\]/)
  assert.match(heap, /struct Node/)
  assert.match(text(g, 'src/main.rs'), /extern crate alloc;/)
  assert.match(text(g, '.cargo/config.toml'), /build-std = \["core", "alloc", "compiler_builtins"\]/)
  const boot = text(g, 'src/boot.rs')
  assert.ok(boot.indexOf('crate::memory::init') < boot.indexOf('crate::heap::init'))
  assert.match(text(g, 'src/memory.rs'), /crate::heap::planned_range\(\)/)
})

test('memory: the heap defaults to 1 MiB right after the kernel, and the bump allocator is its own template', () => {
  const g = generate(memory('heap:\n  allocator: bump\n'))
  const heap = text(g, 'src/heap.rs')
  assert.match(heap, /pub const INITIAL_SIZE: usize = 1048576;/)
  assert.match(heap, /pub const MAX_SIZE: usize = 1048576;/)
  assert.match(heap, /const CONFIGURED_START: u64 = 0;/)
  assert.match(heap, /bump allocator never frees/)
  assert.ok(!/struct Node/.test(heap))
})

test('memory: guard pages generate paging.rs and the stack guard page in the boot code', () => {
  const g = generate(memory('guard_pages: true\n', { interrupts: '/* @arkzen:os:interrupts\ncontroller: pic\n*/\n' }))
  assert.ok(g.files.includes('src/paging.rs'))
  assert.match(text(g, 'src/boot.rs'), /boot_stack_guard: \.skip 4096/)
  assert.match(text(g, 'src/boot.rs'), /\.global p4_table/)
  assert.match(text(g, 'src/boot.rs'), /crate::paging::init\(\)/)
  assert.ok(!/heap::end_guard/.test(text(g, 'src/paging.rs')), 'no heap guard without a heap')
  const withHeap = generate(memory('guard_pages: true\nheap:\n  initial_size: 64K\n', { interrupts: '/* @arkzen:os:interrupts\ncontroller: pic\n*/\n' }))
  assert.match(text(withHeap, 'src/paging.rs'), /unmap_page\(crate::heap::end_guard\(\)\)/)
  assert.match(text(withHeap, 'src/memory.rs'), /reserved\.add\(heap_start, heap_end \+ if true \{ FRAME_SIZE \} else \{ 0 \}\)/)
})

test('memory: guard pages without interrupts are allowed but noted', () => {
  assert.ok(plan(memory('guard_pages: true\n')).notes.some((n: string) => /no os:interrupts block/.test(n)))
  assert.ok(!plan(memory('guard_pages: true\n', { interrupts: '/* @arkzen:os:interrupts\ncontroller: pic\n*/\n' })).notes.some((n: string) => /no os:interrupts block/.test(n)))
})

test('memory: what is not supported is refused', () => {
  const cases: [string, string][] = [
    ['physical: buddy\n', 'physical: buddy is not generated yet'],
    ['heap:\n  allocator: slab\n', 'allocator: slab is not generated yet'],
    ['heap:\n  start: "0x80000"\n', 'must be at least 1 MiB'],
    ['heap:\n  start: "0x3F000000"\n  max_size: 32M\n', 'must end below 1 GiB'],
    ['heap:\n  start: "0x1000800"\n', 'must be page aligned'],
    ['heap:\n  max_size: 1G\n', 'above 512 MiB is not supported'],
    ['paging:\n  kernel_mapping: higher_half\n', 'kernel_mapping: higher_half is not generated yet'],
  ]
  for (const [body, needle] of cases) {
    const p = plan(memory(body))
    assert.ok(p.errors.some((e: string) => e.includes(needle)), `expected "${needle}", got ${JSON.stringify(p.errors)}`)
  }
})

test('memory: things that are accepted but not applied are listed as notes', () => {
  const p = plan(memory('paging:\n  huge_pages: false\nregions:\n  - {name: k, base: "0x200000", size: 2M, flags: [read, exec], kind: code}\n'))
  const notes = p.notes.join('\n')
  assert.match(notes, /huge_pages: false is not applied/)
  assert.match(notes, /region flags .* not enforced/)
})

test('memory: a source named like a generated memory module is refused only when that module exists', () => {
  const named = (n: string) => sourceBlock('rs', n, 'part: lib\n', 'pub fn x() {}')
  assert.ok(plan(kernel({ clash: named('memory') })).errors.some((e: string) => e.includes('the module "memory"')))
  assert.ok(plan(memory('heap:\n  initial_size: 64K\n', { clash: named('heap') })).errors.some((e: string) => e.includes('the module "heap"')))
  assert.ok(plan(memory('guard_pages: true\n', { clash: named('paging') })).errors.some((e: string) => e.includes('the module "paging"')))
  assert.deepEqual(plan(kernel({ clash: named('heap') })).errors, [], 'heap is free without a heap')
  assert.deepEqual(plan(kernel({ clash: named('paging') })).errors, [], 'paging is free without guard pages')
})

test('memory: the boot code keeps page tables global and puts a guard page below the stack', () => {
  const boot = text(generate(kernel()), 'src/boot.rs')
  assert.match(boot, /boot_stack_guard: \.skip 4096\nboot_stack_bottom: \.skip 65536/)
  for (const sym of ['p4_table', 'p3_table', 'p2_table']) assert.match(boot, new RegExp(`\\.global ${sym}`))
})

test('memory: the exported project stays free of Pluffy with every module on', () => {
  const g = generate(memory('physical: freelist\nheap:\n  allocator: linked_list\n  initial_size: 256K\nguard_pages: true\n', { interrupts: '/* @arkzen:os:interrupts\ncontroller: pic\ntimer:\n  hz: 100\n*/\n' }))
  for (const [rel, { text }] of g.contents as Map<string, { text: string }>) assert.ok(!/pluffy|arkzen|mizumi/i.test(text), rel)
})

// ── drivers (step 3): keyboard and VGA console ───────────
const keyboardBlock = (body = 'class: keyboard\nbus: platform\nports: [0x60, 0x64]\nirq: 1\nmodel: interrupt\n') => `/* @arkzen:os:driver:keyboard\n${body}*/\n`
const withKeyboard = (body?: string, extra: Record<string, string | null> = {}) => kernel({ interrupts: '/* @arkzen:os:interrupts\ncontroller: pic\n*/\n', drivers: keyboardBlock(body), ...extra })
const screenBlock = (body = 'class: framebuffer\nbus: platform\n') => `/* @arkzen:os:driver:screen\n${body}*/\n`

test('keyboard: keyboard.rs is generated, declared, initialised and its IRQ is wired and unmasked', () => {
  const g = generate(withKeyboard())
  assert.ok(g.files.includes('src/keyboard.rs'))
  assert.match(text(g, 'src/main.rs'), /mod keyboard;/)
  assert.match(text(g, 'src/boot.rs'), /crate::keyboard::init\(\);/)
  assert.match(text(g, 'src/boot.rs'), /crate::idt::enable\(\);/, 'a keyboard interrupt turns interrupts on at boot')
  assert.match(text(g, 'src/idt.rs'), /1 => crate::keyboard::irq\(\),/)
  assert.match(text(g, 'src/idt.rs'), /PIC1_MASK: u8 = 0xFD;/)
  assert.match(text(g, 'src/keyboard.rs'), /pub const DATA_PORT: u16 = 0x60;/)
  assert.match(text(g, 'src/keyboard.rs'), /pub const STATUS_PORT: u16 = 0x64;/)
})

test('keyboard: the scancode tables are right at the positions that matter', () => {
  const k = text(generate(withKeyboard()), 'src/keyboard.rs')
  const table = (name: string): number[] => [...new RegExp(`const ${name}: \\[u8; 58\\] = \\[([^\\]]*)\\];`).exec(k)![1].matchAll(/0x([0-9a-f]{2})/g)].map(m => parseInt(m[1], 16))
  const base = table('BASE'), shifted = table('SHIFTED')
  assert.equal(base.length, 58)
  assert.equal(shifted.length, 58)
  const at = (t: number[], sc: number) => String.fromCharCode(t[sc])
  assert.equal(at(base, 0x10), 'q'); assert.equal(at(shifted, 0x10), 'Q')
  assert.equal(at(base, 0x1e), 'a'); assert.equal(at(shifted, 0x1e), 'A')
  assert.equal(at(base, 0x2c), 'z'); assert.equal(at(shifted, 0x2c), 'Z')
  assert.equal(at(base, 0x02), '1'); assert.equal(at(shifted, 0x02), '!')
  assert.equal(at(base, 0x0b), '0'); assert.equal(at(shifted, 0x0b), ')')
  assert.equal(at(base, 0x0c), '-'); assert.equal(at(shifted, 0x0c), '_')
  assert.equal(at(base, 0x29), '`'); assert.equal(at(shifted, 0x29), '~')
  assert.equal(at(base, 0x2b), '\\'); assert.equal(at(shifted, 0x2b), '|')
  assert.equal(at(base, 0x35), '/'); assert.equal(at(shifted, 0x35), '?')
  assert.equal(at(base, 0x39), ' ')
  for (const sc of [0x00, 0x01, 0x0e, 0x0f, 0x1c, 0x1d, 0x2a, 0x36, 0x38]) assert.equal(base[sc], 0, `scancode ${sc.toString(16)} is not a printable key`)
})

test('keyboard: the user handler is called for every event, and a line shared with your irq calls both', () => {
  const handlers = sourceBlock('rs', 'handlers', 'part: kernel\n', 'pub fn on_key(_e: &crate::keyboard::KeyEvent) {}\npub fn also() {}')
  const g = generate(withKeyboard('class: keyboard\nirq: 1\nmodel: interrupt\nhandler: handlers::on_key\n', { handlers, interrupts: '/* @arkzen:os:interrupts\ncontroller: pic\nirqs:\n  - {name: extra, line: 1, handler: "handlers::also"}\n*/\n' }))
  assert.match(text(g, 'src/keyboard.rs'), /crate::handlers::on_key\(&event\);/)
  assert.match(text(g, 'src/idt.rs'), /1 => \{\n\s+crate::keyboard::irq\(\);\n\s+crate::handlers::also\(\);\n\s+\}/)
})

test('keyboard: a polling keyboard needs no interrupts and defines no handler call', () => {
  const g = generate(kernel({ drivers: keyboardBlock('class: keyboard\nmodel: polling\n') }))
  assert.ok(g.files.includes('src/keyboard.rs'))
  assert.ok(!g.files.includes('src/idt.rs'))
  assert.match(text(g, 'src/keyboard.rs'), /pub fn poll\(\) -> bool/)
  assert.match(text(g, 'src/keyboard.rs'), /let _ = event;/)
})

test('keyboard: model defaults to interrupt when there is an interrupt controller, polling otherwise', () => {
  assert.equal(plan(withKeyboard('class: keyboard\n')).plan.drivers.keyboard.model, 'interrupt')
  assert.equal(plan(kernel({ drivers: keyboardBlock('class: keyboard\n') })).plan.drivers.keyboard.model, 'polling')
})

test('keyboard and console: what cannot be generated is refused', () => {
  const cases: [string, string][] = [
    [kernel({ drivers: keyboardBlock('class: keyboard\nmodel: interrupt\n') }), 'model: interrupt needs an os:interrupts block'],
    [withKeyboard('class: keyboard\nmodel: dma\n'), 'model: dma is not supported for a keyboard'],
    [kernel({ interrupts: '/* @arkzen:os:interrupts\ncontroller: pic\ntimer:\n  hz: 100\n*/\n', drivers: keyboardBlock('class: keyboard\nirq: 0\nmodel: interrupt\n') }), 'cannot be line 0'],
    [kernel({ config: '/* @arkzen:os:config\nfeatures: [framebuffer_console]\n*/\n' }), 'framebuffer_console but there is no os:driver of class framebuffer'],
    [kernel({ drivers: screenBlock('class: framebuffer\nmmio:\n  base: "0x40000000"\n  size: 0x1000\n') }), 'mmio base must be inside the first GiB'],
  ]
  for (const [src, needle] of cases) {
    const p = plan(src)
    assert.ok(p.errors.some((e: string) => e.includes(needle)), `expected "${needle}", got ${JSON.stringify(p.errors)}`)
  }
})

test('console: vga.rs is generated, declared right after serial, and cleared before anything prints', () => {
  const g = generate(kernel({ drivers: screenBlock() }))
  assert.ok(g.files.includes('src/vga.rs'))
  const main = text(g, 'src/main.rs')
  assert.ok(main.indexOf('mod serial;') < main.indexOf('mod vga;') && main.indexOf('mod vga;') < main.indexOf('mod boot;'))
  assert.match(main, /#\[macro_use\]\nmod vga;/)
  assert.match(text(g, 'src/boot.rs'), /crate::serial::init\(\);\n\s+crate::vga::init\(\);/)
  assert.match(text(g, 'src/vga.rs'), /const BUFFER: usize = 0xB8000;/)
  assert.ok(g.notes.some((n: string) => /80x25 VGA text console/.test(n)))
})

test('console: kprint! is mirrored to the screen only with framebuffer_console', () => {
  const on = generate(kernel({ drivers: screenBlock(), config: '/* @arkzen:os:config\nfeatures: [framebuffer_console]\n*/\n' }))
  const off = generate(kernel({ drivers: screenBlock() }))
  assert.match(text(on, 'src/serial.rs'), /crate::vga::_print\(args\);/)
  assert.ok(!/crate::vga/.test(text(off, 'src/serial.rs')))
  assert.ok(!on.notes.some((n: string) => /framebuffer_console.*nothing is generated/.test(n)))
  assert.ok(!/crate::vga/.test(text(generate(kernel()), 'src/serial.rs')))
})

test('console: the VGA base comes from the driver mmio', () => {
  assert.match(text(generate(kernel({ drivers: screenBlock('class: framebuffer\nmmio:\n  base: 0xB0000\n  size: 0x1000\n') })), 'src/vga.rs'), /const BUFFER: usize = 0xB0000;/)
})

test('drivers: a source named keyboard or vga clashes only when that driver is generated', () => {
  const named = (n: string) => sourceBlock('rs', n, 'part: lib\n', 'pub fn x() {}')
  assert.ok(plan(withKeyboard(undefined, { clash: named('keyboard') })).errors.some((e: string) => e.includes('the module "keyboard"')))
  assert.ok(plan(kernel({ drivers: screenBlock(), clash: named('vga') })).errors.some((e: string) => e.includes('the module "vga"')))
  assert.deepEqual(plan(kernel({ clash: named('keyboard') })).errors, [])
  assert.deepEqual(plan(kernel({ clash: named('vga') })).errors, [])
})

test('drivers: other classes are still reported as not generated, keyboard and framebuffer are not', () => {
  const p = plan(kernel({ drivers: keyboardBlock('class: keyboard\nmodel: polling\n') + screenBlock() + '/* @arkzen:os:driver:disk\nclass: disk\nbus: platform\n*/\n' }))
  const notes = p.notes.join('\n')
  assert.match(notes, /os:driver:disk \(class disk\) is declared but not generated yet/)
  assert.ok(!/os:driver:keyboard .*not generated yet/.test(notes))
  assert.ok(!/os:driver:screen \(class framebuffer\) is declared but not generated yet/.test(notes))
})

// ── line endings ─────────────────────────────────────────
test('generated files always use LF, even when a source was written with CRLF', () => {
  const crlf = kernel({ source: sourceBlock('rs', 'main', 'part: kernel\nentry: true\n', '// a comment\r\nuse crate::platform::halt;\r\n#[no_mangle]\r\npub extern "C" fn kernel_main() -> ! { halt() }') })
  const g = generate(crlf)
  for (const [rel, { text }] of g.contents as Map<string, { text: string }>) assert.ok(!text.includes('\r'), `${rel} contains a carriage return`)
})

// ── harness: keys through the monitor ────────────────────
test('qemu: the monitor is off unless a port is given, and then it listens on loopback only', () => {
  const none = qemuArgs({ image: { kind: 'kernel', path: 'k' } }).args.join(' ')
  assert.match(none, /-monitor none/)
  const some = qemuArgs({ image: { kind: 'kernel', path: 'k' }, monitorPort: 4455 }).args.join(' ')
  assert.match(some, /-monitor tcp:127\.0\.0\.1:4455,server,nowait/)
  assert.ok(!/-monitor none/.test(some))
})

test('harness: only plain key names are accepted as input', () => {
  const bad = ['quit', 'a b', 'shift-a; quit', 'x\nquit', '', '../etc', 'a'.repeat(40)].filter(k => k !== 'quit')
  for (const key of bad) assert.throws(() => runBootTest({ cmd: process.execPath, args: ['-e', ''], timeoutSec: 1, input: [key], monitorPort: 1 }), /not a valid key name/, JSON.stringify(key))
  for (const key of ['h', 'shift-a', 'ret', 'caps_lock', 'kp_enter', 'f1']) assert.doesNotThrow(() => runBootTest({ cmd: process.execPath, args: ['-e', ''], timeoutSec: 1, input: [key], monitorPort: 1 }).catch(() => {}), key)
})

test('harness: keys are sent through the monitor only after the first expected line appeared', async () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const net = await import('node:net')
  const received: { line: string; at: number }[] = []
  const server = net.createServer(socket => { socket.on('data', d => { for (const line of d.toString().split('\n').filter(Boolean)) received.push({ line, at: Date.now() }) }) })
  await new Promise<void>(r => server.listen(0, '127.0.0.1', () => r()))
  const port = (server.address() as any).port
  const started = Date.now()
  const script = `setTimeout(() => console.log('ready'), 700); setTimeout(() => process.exit(${EXIT_STATUS.success}), 2500)`
  const r = await runBootTest({ cmd: process.execPath, args: ['-e', script], timeoutSec: 10, expect: ['ready'], exitMode: 'isa-debug-exit', input: ['h', 'shift-a', 'ret'], monitorPort: port })
  server.close()
  assert.equal(r.status, 'PASS')
  assert.deepEqual(received.map(x => x.line), ['sendkey h', 'sendkey shift-a', 'sendkey ret'])
  assert.ok(received[0].at - started >= 650, 'no key may be sent before the guest printed its first expected line')
})

// ── scheduler (step 4) ───────────────────────────────────
const TIMER = '/* @arkzen:os:interrupts\ncontroller: pic\ntimer:\n  hz: 100\n*/\n'
const scheduler = (body: string, extra: Record<string, string | null> = {}) => kernel({ interrupts: TIMER, scheduler: `/* @arkzen:os:scheduler\n${body}*/\n`, ...extra })

test('scheduler: scheduler.rs is generated with the declared sizes, declared, and started after memory', () => {
  const g = generate(scheduler('policy: round_robin\npreemptive: true\ntick_hz: 50\nmax_tasks: 12\nstack_size: 32K\nidle_task: true\n'))
  const sch = text(g, 'src/scheduler.rs')
  assert.match(sch, /pub const MAX_TASKS: usize = 12;/)
  assert.match(sch, /pub const STACK_SIZE: usize = 32768;/)
  assert.match(sch, /pub const PREEMPTIVE: bool = true;/)
  assert.match(sch, /pub const SLICE_TICKS: u64 = 2;/, 'hz 100 / tick_hz 50 is 2 timer ticks per slice')
  assert.match(sch, /const HAS_IDLE: bool = true;/)
  assert.match(text(g, 'src/main.rs'), /mod scheduler;/)
  const boot = text(g, 'src/boot.rs')
  assert.ok(boot.indexOf('crate::memory::init') < boot.indexOf('crate::scheduler::init'))
})

test('scheduler: the timer interrupt calls the scheduler only when there is one', () => {
  assert.match(text(generate(scheduler('policy: round_robin\npreemptive: true\ntick_hz: 100\n')), 'src/idt.rs'), /eoi\(line\);\n\s+\/\/ The scheduler runs after the acknowledgement[^\n]*\n\s+if line == 0 \{\n\s+crate::scheduler::tick\(\);/)
  assert.ok(!/scheduler::tick/.test(text(generate(kernel({ interrupts: TIMER })), 'src/idt.rs')))
})

test('scheduler: cooperative needs no timer, and has no sleep without one', () => {
  const g = generate(kernel({ scheduler: '/* @arkzen:os:scheduler\npolicy: cooperative\n*/\n' }))
  const sch = text(g, 'src/scheduler.rs')
  assert.match(sch, /pub const PREEMPTIVE: bool = false;/)
  assert.ok(!/pub fn sleep_ticks/.test(sch))
  assert.ok(!/pub fn tick/.test(sch) || !/scheduler::tick/.test(g.files.includes('src/idt.rs') ? text(g, 'src/idt.rs') : ''))
  assert.ok(/pub fn sleep_ticks/.test(text(generate(scheduler('policy: cooperative\n')), 'src/scheduler.rs')), 'sleep exists when there is a timer')
})

test('scheduler: a cooperative scheduler with a timer wakes sleepers but never preempts', () => {
  const sch = text(generate(scheduler('policy: cooperative\n')), 'src/scheduler.rs')
  assert.match(sch, /pub fn tick\(\) \{\n\s+unsafe \{\n\s+wake_sleepers\(\);\n\s+\}/)
  assert.ok(!/SLICE_LEFT\);\n\s+if left/.test(sch))
})

test('scheduler: the idle task is optional', () => {
  assert.match(text(generate(scheduler('policy: cooperative\nidle_task: false\nmax_tasks: 4\n')), 'src/scheduler.rs'), /const HAS_IDLE: bool = false;/)
  assert.match(text(generate(scheduler('policy: cooperative\nidle_task: false\nmax_tasks: 4\n')), 'src/scheduler.rs'), /With no idle task, the CPU waits inside the scheduler/)
})

test('scheduler: policy none generates nothing', () => {
  const g = generate(scheduler('policy: none\n'))
  assert.ok(!g.files.includes('src/scheduler.rs'))
  assert.ok(!/mod scheduler;/.test(text(g, 'src/main.rs')))
  assert.ok(g.notes.some((n: string) => /policy: none generates no scheduler/.test(n)))
})

test('scheduler: what cannot be generated is refused', () => {
  const cases: [string, string][] = [
    [kernel({ interrupts: TIMER, scheduler: '/* @arkzen:os:scheduler\npolicy: priority\n*/\n' }), 'policy: priority is not generated yet'],
    [kernel({ interrupts: TIMER, scheduler: '/* @arkzen:os:scheduler\npolicy: mlfq\n*/\n' }), 'policy: mlfq is not generated yet'],
    [scheduler('policy: round_robin\nsmp: true\n'), 'smp: true is not generated yet'],
    [kernel({ scheduler: '/* @arkzen:os:scheduler\npolicy: round_robin\ntick_hz: 100\npreemptive: true\n*/\n' }), 'a preemptive scheduler needs an os:interrupts timer'],
    [kernel({ interrupts: '/* @arkzen:os:interrupts\ncontroller: pic\n*/\n', scheduler: '/* @arkzen:os:scheduler\npolicy: round_robin\ntick_hz: 100\n*/\n' }), 'a preemptive scheduler needs an os:interrupts timer'],
    [scheduler('policy: round_robin\ntick_hz: 30\n'), 'tick_hz 30 must divide the os:interrupts timer hz 100'],
    [scheduler('policy: round_robin\ntick_hz: 200\n'), 'must divide'],
    [scheduler('policy: cooperative\nmax_tasks: 2\n'), 'max_tasks 2 must be a whole number from 3'],
    [scheduler('policy: cooperative\nidle_task: false\nmax_tasks: 1\n'), 'must be a whole number from 2'],
    [scheduler('policy: cooperative\nmax_tasks: 5000\n'), 'to 1024'],
    [scheduler('policy: cooperative\nstack_size: 2K\n'), 'stack_size must be between 4K and 1M'],
  ]
  for (const [src, needle] of cases) {
    const p = plan(src)
    assert.ok(p.errors.some((e: string) => e.includes(needle)), `expected "${needle}", got ${JSON.stringify(p.errors)}`)
  }
})

test('scheduler: a source named scheduler clashes only when it is generated', () => {
  const named = sourceBlock('rs', 'scheduler', 'part: lib\n', 'pub fn x() {}')
  assert.ok(plan(scheduler('policy: cooperative\n', { clash: named })).errors.some((e: string) => e.includes('the module "scheduler"')))
  assert.deepEqual(plan(kernel({ clash: named })).errors, [])
})

test('scheduler: the context switch saves exactly the registers the C ABI says a function must keep', () => {
  const sch = text(generate(scheduler('policy: cooperative\n')), 'src/scheduler.rs')
  const save = /switch_context:\n((?:    .*\n)+)/.exec(sch)![1]
  const pushes = [...save.matchAll(/push (\w+)/g)].map(m => m[1]), pops = [...save.matchAll(/pop (\w+)/g)].map(m => m[1])
  assert.deepEqual(pushes, ['rbp', 'rbx', 'r12', 'r13', 'r14', 'r15'])
  assert.deepEqual(pops, [...pushes].reverse())
  assert.match(sch, /task_trampoline:\n\s+sti\n\s+mov rdi, r12/)
})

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
    interrupts: '/* @arkzen:os:interrupts\ncontroller: apic\n*/\n',
    scheduler: '/* @arkzen:os:scheduler\npolicy: round_robin\n*/\n',
    fs: '/* @arkzen:os:fs\ntype: ramfs\n*/\n',
    assets: '/* @arkzen:os:assets\ninclude: ["x"]\n*/\n',
    drivers: '/* @arkzen:os:driver:kbd\nclass: keyboard\nbus: platform\n*/\n',
  })
  const notes = plan(src).notes.join('\n')
  for (const word of ['os:interrupts', 'os:scheduler', 'os:fs', 'os:assets', 'os:driver:kbd']) assert.ok(notes.includes(word), word)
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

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
import { planBootloader, generateBootloader } from '../rs/bootloader.js'
import { kernel, parseOs, sourceBlock, tmpRoot, META, writeTatemono } from './helpers'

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
    [kernel({ boot: '/* @arkzen:os:boot\nfirmware: uefi\nloader: bootloader_crate\n*/\n' }), 'firmware: uefi needs loader: none'],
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
  const os = parseOs(kernel({ project: '/* @arkzen:os:project\nname: k\nkind: kernel\narch: [x86_64, x86]\nlanguage: rs\nlicense: MIT\n*/\n', target: BASE_TARGETS })).os
  const meta = { name: 't', version: '1.0.0' }
  const p = planRustKernel({ os, meta, project: os.projects[0], arch: 'x86' })
  assert.ok(p.errors.some((e: string) => e.includes('architecture x86 is not generated yet')))
})
const BASE_TARGETS = '/* @arkzen:os:target:x86_64\ntriple: x86_64-unknown-none\n*/\n/* @arkzen:os:target:aarch64\ntriple: aarch64-unknown-none\n*/\n'

test('declared but not generated features are listed as notes', () => {
  const src = kernel({
    drivers: '/* @arkzen:os:driver:kbd\nclass: disk\nbus: platform\n*/\n',
  })
  const notes = plan(src).notes.join('\n')
  for (const word of ['os:driver:kbd']) assert.ok(notes.includes(word), word)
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

// ── syscalls and userland (step 4) ───────────────────────
const SYS_BLOCKS = `/* @arkzen:os:syscall:write
number: 1
args:
  - {name: fd, type: u64}
  - {name: buf, type: ptr}
  - {name: len, type: u64}
returns: i64
errors: [EBADF, EFAULT]
handler: syscalls::sys_write
*/
/* @arkzen:os:syscall:exit
number: 2
args:
  - {name: code, type: i64}
returns: never
handler: syscalls::sys_exit
*/
/* @arkzen:os:syscall:getticks
number: 3
returns: u64
handler: syscalls::sys_getticks
*/
/* @arkzen:os:syscall:flag
number: 4
args:
  - {name: on, type: bool}
  - {name: small, type: u8}
returns: bool
handler: syscalls::sys_flag
*/
/* @arkzen:os:syscall:poke
number: 5
args:
  - {name: value, type: i32}
handler: syscalls::sys_poke
*/
`
const KSYS = sourceBlock('rs', 'syscalls', 'part: kernel\n', 'pub fn sys_write(_fd: u64, _buf: usize, _len: u64) -> i64 { 0 }\npub fn sys_exit(code: i64) -> ! { crate::userland::finish(code) }\npub fn sys_getticks() -> u64 { 0 }\npub fn sys_flag(_on: bool, _small: u8) -> bool { true }\npub fn sys_poke(_value: i32) {}')
const USRC = (name: string, body = '#[no_mangle]\npub extern "C" fn main() -> i64 { 0 }') => sourceBlock('rs', name, 'part: user\n', body)
const ULAND = (name: string, extra = '') => `/* @arkzen:os:userland:${name}\nlanguage: rs\nlibc: none\n${extra}*/\n`
const OS_BASE: Record<string, string | null> = {
  project: '/* @arkzen:os:project\nname: k\nkind: os\narch: [x86_64]\nlanguage: rs\nlicense: MIT\n*/\n',
  interrupts: '/* @arkzen:os:interrupts\ncontroller: pic\ntimer:\n  hz: 100\n*/\n',
  scheduler: '/* @arkzen:os:scheduler\npolicy: round_robin\ntick_hz: 100\n*/\n',
  syscalls: SYS_BLOCKS, ksys: KSYS,
}
const osKernel = (programs: Record<string, string>, extra: Record<string, string | null> = {}) =>
  kernel({ ...OS_BASE, userland: Object.keys(programs).map(n => ULAND(n)).join(''), ...Object.fromEntries(Object.entries(programs).map(([n, body]) => ['u_' + n, USRC(n.replace(/-/g, '_'), body)])), ...extra })
const hello = { hello: '#[no_mangle]\npub extern "C" fn main() -> i64 { sys::getticks() as i64 }' }

test('userland: a kind os kernel with programs can be generated; other kinds are still refused', () => {
  assert.deepEqual(plan(osKernel(hello)).errors, [])
  assert.ok(plan(kernel({ project: '/* @arkzen:os:project\nname: k\nkind: distro\nlicense: MIT\n*/\n' })).errors.some((e: string) => e.includes('kind: distro is not generated yet')))
})

test('userland: kernel and user files are all generated', () => {
  const g = generate(osKernel(hello))
  for (const f of ['src/syscall.rs', 'src/userland.rs', 'userland/hello/Cargo.toml', 'userland/hello/.cargo/config.toml', 'userland/hello/rust-toolchain.toml', 'userland/hello/build.rs', 'userland/hello/linker.ld', 'userland/hello/src/main.rs', 'userland/hello/src/sys.rs', 'userland/hello/src/rt.rs']) assert.ok(g.files.includes(f), f)
  assert.match(text(g, 'src/main.rs'), /mod syscall;\nmod userland;/)
  assert.match(text(g, 'src/userland.rs'), /include_bytes!\("\.\.\/userland\/hello\.elf"\)/)
  assert.match(text(g, 'src/userland.rs'), /pub const USER_BASE: u64 = 0x4000000;/)
  assert.match(text(g, '.gitignore'), /userland\/\*\/target\/\nuserland\/\*\.elf/)
})

test('userland: the GDT gets ring 3 segments and the TSS moves, only when there is userland', () => {
  const gdt = text(generate(osKernel(hello)), 'src/gdt.rs')
  assert.match(gdt, /static mut GDT: \[u64; 7\] = \[0, 0x00209A0000000000, 0x0000920000000000, 0x0000F20000000000, 0x0020FA0000000000, 0, 0\];/)
  assert.match(gdt, /gdt\.add\(5\)\.write\(low\);\n\s+gdt\.add\(5 \+ 1\)\.write\(base >> 32\);/)
  assert.match(gdt, /in\("ax"\) 0x28u16/)
  assert.match(gdt, /pub const USER_DATA: u16 = 0x1B;\npub const USER_CODE: u16 = 0x23;/)
  assert.match(gdt, /pub fn rsp0_ptr\(\)/)
  const plain = text(generate(kernel({ interrupts: '/* @arkzen:os:interrupts\ncontroller: pic\n*/\n' })), 'src/gdt.rs')
  assert.match(plain, /static mut GDT: \[u64; 5\]/)
  assert.match(plain, /in\("ax"\) 0x18u16/)
  assert.ok(!/USER_CODE/.test(plain))
})

test('userland: a fault in ring 3 stops the program, not the kernel', () => {
  assert.match(text(generate(osKernel(hello)), 'src/idt.rs'), /if frame\.cs & 3 == 3 \{\n\s+crate::userland::fault\(frame\);/)
  assert.ok(!/userland::fault/.test(text(generate(kernel({ interrupts: '/* @arkzen:os:interrupts\ncontroller: pic\n*/\n' })), 'src/idt.rs')))
})

test('userland: the user region is kept out of the frame allocator, and the heap may not overlap it', () => {
  const g = generate(osKernel(hello, { memory: '/* @arkzen:os:memory\nphysical: bitmap\nheap:\n  initial_size: 64K\n*/\n' }))
  assert.match(text(g, 'src/memory.rs'), /reserved\.add\(crate::userland::USER_BASE, crate::userland::USER_END\);/)
  assert.match(text(g, 'src/heap.rs'), /if start < crate::userland::USER_END && end > crate::userland::USER_BASE/)
  assert.ok(!/userland/.test(text(generate(kernel()), 'src/memory.rs')))
  const clash = plan(osKernel(hello, { memory: '/* @arkzen:os:memory\nphysical: bitmap\nheap:\n  start: "0x4000000"\n  initial_size: 64K\n*/\n' }))
  assert.ok(clash.errors.some((e: string) => e.includes('heap overlaps the user program region')))
})

test('userland: boot order is memory, scheduler, userland, then autostart programs in order, then kernel_main', () => {
  const two = { zed: '#[no_mangle]\npub extern "C" fn main() -> i64 { 1 }', alpha: '#[no_mangle]\npub extern "C" fn main() -> i64 { 2 }' }
  const src = osKernel(two).replace('/* @arkzen:os:userland:zed\nlanguage: rs\nlibc: none\n*/', '/* @arkzen:os:userland:zed\nlanguage: rs\nlibc: none\nautostart: true\norder: 2\n*/').replace('/* @arkzen:os:userland:alpha\nlanguage: rs\nlibc: none\n*/', '/* @arkzen:os:userland:alpha\nlanguage: rs\nlibc: none\nautostart: true\norder: 1\n*/')
  const boot = text(generate(src), 'src/boot.rs')
  assert.ok(boot.indexOf('crate::scheduler::init') < boot.indexOf('crate::userland::init'))
  assert.ok(boot.indexOf('crate::idt::enable') < boot.indexOf('userland::run("alpha")'))
  assert.ok(boot.indexOf('userland::run("alpha")') < boot.indexOf('userland::run("zed")'))
  assert.ok(boot.indexOf('userland::run("zed")') < boot.indexOf('crate::kernel_main()'))
  assert.ok(!/userland::run/.test(text(generate(osKernel(hello)), 'src/boot.rs')), 'programs that are not autostart are not run at boot')
})

test('syscalls: the dispatch table converts each argument and result by its declared type', () => {
  const d = text(generate(osKernel(hello)), 'src/syscall.rs')
  assert.match(d, /1 => crate::syscalls::sys_write\(f\[1\] as u64, f\[2\] as usize, f\[3\] as u64\) as i64,/)
  assert.match(d, /2 => crate::syscalls::sys_exit\(f\[1\] as i64\),/)
  assert.match(d, /3 => crate::syscalls::sys_getticks\(\) as i64,/)
  assert.match(d, /4 => crate::syscalls::sys_flag\(f\[1\] != 0, f\[2\] as u8\) as i64,/)
  assert.match(d, /5 => \{ crate::syscalls::sys_poke\(f\[1\] as i32\); 0 \},/)
  assert.match(d, /_ => errno::ENOSYS,/)
  assert.match(d, /pub const EBADF: i64 = -9;/)
  assert.match(d, /pub const EFAULT: i64 = -14;/)
  assert.match(d, /pub const ENOSYS: i64 = -38;/)
})

test('syscalls: the user wrappers follow the ABI (rax number, rdi rsi rdx r10 r8 r9 arguments)', () => {
  const sys = text(generate(osKernel(hello)), 'userland/hello/src/sys.rs')
  assert.match(sys, /pub fn write\(fd: u64, buf: \*const u8, len: u64\) -> i64/)
  assert.match(sys, /inlateout\("rax"\) 1i64 => result,\n\s+in\("rdi"\) fd as u64,\n\s+in\("rsi"\) buf as u64,\n\s+in\("rdx"\) len as u64,/)
  assert.match(sys, /lateout\("rcx"\) _,\n\s+lateout\("r11"\) _,/)
  assert.match(sys, /pub fn exit\(code: i64\) -> !/)
  assert.match(sys, /in\("rax"\) 2u64,\n\s+in\("rdi"\) code as u64,\n\s+options\(noreturn, nostack\)/)
  assert.match(sys, /pub fn flag\(on: bool, small: u8\) -> bool/)
  assert.match(sys, /result != 0/)
  assert.match(sys, /pub fn poke\(value: i32\) \{/)
  assert.match(sys, /pub const EFAULT: i64 = -14;/)
})

test('syscalls: the kernel entry puts the argument registers back (a bug found by booting)', () => {
  const asm = text(generate(osKernel(hello)), 'src/userland.rs')
  const entry = /syscall_entry:\n((?:    .*\n|\s*\/\/.*\n)+)/.exec(asm)![1]
  const after = entry.slice(entry.indexOf('call syscall_dispatch'))
  for (const reg of ['rdi', 'rsi', 'rdx', 'r10', 'r8', 'r9']) assert.match(after, new RegExp(`pop ${reg}\\n`), `${reg} is restored`)
  assert.ok(after.indexOf('pop r9') < after.indexOf('pop r11') && after.indexOf('pop r11') < after.indexOf('pop rcx'))
  assert.match(after, /sysretq/)
  assert.ok(entry.indexOf('push rcx') < entry.indexOf('call syscall_dispatch'))
})

test('syscalls: the CPU is set up for syscall and sysret with matching selectors', () => {
  const u = text(generate(osKernel(hello)), 'src/userland.rs')
  assert.match(u, /wrmsr\(0xC000_0081, \(0x10u64 << 48\) \| \(0x08u64 << 32\)\);/)
  assert.match(u, /wrmsr\(0xC000_0084, 0x700\);/)
  assert.match(u, /push 0x1B\n\s+push rsi\n\s+push 0x202\n\s+push 0x23\n\s+push rdi/)
})

test('userland: each program gets its own crate with start code, a panic handler and a linker script', () => {
  const g = generate(osKernel(hello))
  assert.match(text(g, 'userland/hello/Cargo.toml'), /name = "hello"[\s\S]*\[workspace\][\s\S]*panic = "abort"/)
  assert.match(text(g, 'userland/hello/linker.ld'), /\. = 0x4000000 \+ SIZEOF_HEADERS;/)
  const rt = text(g, 'userland/hello/src/rt.rs')
  assert.match(rt, /call main\n\s+mov rdi, rax\n\s+mov eax, 2\n\s+syscall/)
  assert.match(rt, /#\[panic_handler\]/)
  assert.match(text(g, 'userland/hello/src/main.rs'), /^#!\[no_std\]\n#!\[no_main\]\nmod sys;\nmod rt;/)
  assert.match(text(g, 'userland/hello/.cargo/config.toml'), /build-std = \["core", "compiler_builtins"\]/)
  const own = generate(osKernel({ hello: '#[panic_handler]\nfn p(_: &core::panic::PanicInfo) -> ! { loop {} }\n#[no_mangle]\npub extern "C" fn main() -> i64 { 0 }' }))
  assert.ok(!/#\[panic_handler\]/.test(text(own, 'userland/hello/src/rt.rs')), 'a program that defines its own panic handler gets none')
})

test('userland: build.sh builds the programs before the kernel', () => {
  const b = text(generate(osKernel(hello)), 'build.sh')
  assert.ok(b.indexOf('(cd userland/hello && cargo build --release)') < b.indexOf('\ncargo build --release'))
  assert.match(b, /cp "userland\/hello\/target\/x86_64-unknown-none\/release\/hello" userland\/hello\.elf/)
  assert.ok(!/userland/.test(text(generate(kernel()), 'build.sh')))
})

test('userland: the exported project stays free of Pluffy, kernel and user files alike', () => {
  for (const [rel, { text }] of generate(osKernel(hello)).contents as Map<string, { text: string }>) assert.ok(!/pluffy|arkzen|mizumi/i.test(text), rel)
})

test('userland: what cannot be built is refused', () => {
  const noExit = SYS_BLOCKS.replace(/\/\* @arkzen:os:syscall:exit[\s\S]*?\*\/\n/, '')
  const cases: [string, string][] = [
    [osKernel(hello, { syscalls: null }), 'need syscalls'],
    [osKernel(hello, { interrupts: null, scheduler: null }), 'needs an os:interrupts block'],
    [osKernel(hello, { syscalls: noExit }), 'needs an os:syscall named exit'],
    [osKernel(hello, { syscalls: SYS_BLOCKS.replace('returns: never', 'returns: void') }), 'exit must have returns: never'],
    [osKernel(hello, { syscalls: SYS_BLOCKS.replace('- {name: code, type: i64}', '- {name: code, type: u32}') }), 'exactly one argument of type i64'],
    [osKernel(hello, { syscalls: SYS_BLOCKS.replace('errors: [EBADF, EFAULT]', 'errors: [EWHATEVER]') }), '"EWHATEVER" is not a known error name'],
    [osKernel(hello).replace(/language: rs\n(libc: none\n\*\/)/, 'language: c\n$1'), 'language: c is not generated yet'],
    [osKernel(hello).replace('libc: none', 'libc: minimal'), 'libc: minimal is not generated yet'],
    [osKernel(hello, { u_hello: null }), 'needs exactly one @arkzen:os:source:rs:hello block with part: user'],
    [osKernel({ hello: '#[no_mangle]\npub extern "C" fn other() -> i64 { 0 }' }), 'must define fn main() -> i64'],
    [osKernel({ hello: 'pub extern "C" fn main() -> i64 { 0 }' }), 'with #[no_mangle]'],
  ]
  for (const [src, needle] of cases) {
    const p = plan(src)
    assert.ok(p.errors.some((e: string) => e.includes(needle)), `expected "${needle}", got ${JSON.stringify(p.errors)}`)
  }
})

test('userland: notes for what is accepted but not applied, and for syscalls with nobody to call them', () => {
  const n = plan(osKernel({ hello: hello.hello }).replace('libc: none\n*/', 'libc: none\nargs: [a]\nheap_size: 1M\nstack_size: 64K\n*/')).notes.join('\n')
  assert.match(n, /args: are not passed/)
  assert.match(n, /heap_size is not used/)
  assert.match(n, /stack_size is not applied/)
  assert.ok(plan(kernel({ syscalls: SYS_BLOCKS, ksys: KSYS })).notes.some((x: string) => /no os:userland program to call them/.test(x)))
  assert.ok(!generate(kernel({ syscalls: SYS_BLOCKS, ksys: KSYS })).files.includes('src/syscall.rs'))
})

test('userland: a source named syscall or userland clashes only when generated', () => {
  const named = (n: string) => sourceBlock('rs', n, 'part: lib\n', 'pub fn x() {}')
  assert.ok(plan(osKernel(hello, { clash: named('syscall') })).errors.some((e: string) => e.includes('the module "syscall"')))
  assert.ok(plan(osKernel(hello, { clash: named('userland') })).errors.some((e: string) => e.includes('the module "userland"')))
  assert.deepEqual(plan(kernel({ clash: named('syscall') })).errors, [])
  assert.deepEqual(plan(osKernel(hello, { clash: named('syscall_helpers') })).errors, [], 'similar names are fine')
})

// ── filesystem (step 4) ──────────────────────────────────
// @ts-ignore: plain JavaScript module
import { buildTar, collectAssets, planFilesystem } from '../rs/fs.js'
import { spawnSync } from 'node:child_process'

const HEAP = '/* @arkzen:os:memory\nphysical: bitmap\nheap:\n  initial_size: 1M\n*/\n'
const fsBlock = (body: string) => `/* @arkzen:os:fs\n${body}*/\n`
const fsKernel = (body: string, extra: Record<string, string | null> = {}) => kernel({ memory: HEAP, fs: fsBlock(body), ...extra })
// Writes the tatemono and an assets folder next to it, then plans or generates with that folder.
function withAssets(source: string, files: Record<string, string | Buffer> = {}) {
  const { os, meta, file } = parseOs(source)
  const dir = path.join(path.dirname(file), 'assets')
  for (const [rel, data] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), data) }
  return { os, meta, dir, plan: () => planRustKernel({ os, meta, project: os.projects[0], arch: 'x86_64', assetsDir: dir }), gen: () => generateRustKernel({ os, meta, project: os.projects[0], arch: 'x86_64', assetsDir: dir, year: 2026 }) }
}

test('tar: the archive is a valid USTAR file that the real tar program reads back exactly', () => {
  const files = [{ path: 'etc/motd', data: Buffer.from('hello\n'), mode: 0o644 }, { path: 'bin/run', data: Buffer.from('#!/bin/sh\n'), mode: 0o755 }, { path: 'big.bin', data: Buffer.alloc(1300, 7), mode: 0o644 }, { path: 'empty', data: Buffer.alloc(0), mode: 0o644 }]
  const tar = buildTar(files)
  assert.equal(tar.length % 512, 0)
  assert.ok(tar.subarray(tar.length - 1024).every((b: number) => b === 0), 'two empty blocks end the archive')
  const dir = path.join(tmpRoot, 'tar-check')
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, 'a.tar'), tar)
  const list = spawnSync('tar', ['tvf', path.join(dir, 'a.tar')], { encoding: 'utf-8' })
  if (list.error) return // tar is not installed: the header checks below still run
  assert.equal(list.status, 0, list.stderr)
  assert.match(list.stdout, /etc\/\n|etc\/$/m)
  assert.match(list.stdout, /etc\/motd/)
  assert.match(list.stdout, /-rwxr-xr-x[^\n]*bin\/run/)
  const out = path.join(dir, 'out')
  fs.mkdirSync(out, { recursive: true })
  assert.equal(spawnSync('tar', ['xf', path.join(dir, 'a.tar'), '-C', out]).status, 0)
  assert.equal(fs.readFileSync(path.join(out, 'etc/motd'), 'utf-8'), 'hello\n')
  assert.equal(fs.readFileSync(path.join(out, 'big.bin')).length, 1300)
  assert.ok(fs.readFileSync(path.join(out, 'big.bin')).every((b: number) => b === 7))
  assert.equal(fs.readFileSync(path.join(out, 'empty')).length, 0)
})

test('tar: header fields, checksums, directories and order', () => {
  const tar = buildTar([{ path: 'b/two', data: Buffer.from('2'), mode: 0o644 }, { path: 'a/one', data: Buffer.from('1'), mode: 0o755 }])
  const blocks = (n: number) => tar.subarray(n * 512, n * 512 + 512)
  const field = (b: Buffer, from: number, to: number) => b.subarray(from, to).toString('latin1').replace(/\0.*$/, '')
  // A directory is one header block; a file is a header block and its data padded to 512 bytes.
  const at = [0, 1, 2, 4]
  assert.deepEqual(at.map(i => field(blocks(i), 0, 100)), ['a/', 'b/', 'a/one', 'b/two'])
  for (const i of at) {
    const h = Buffer.from(blocks(i))
    const stored = parseInt(field(h, 148, 156).trim(), 8)
    h.fill(0x20, 148, 156)
    assert.equal(h.reduce((n: number, b: number) => n + b, 0), stored, `checksum of block ${i}`)
    assert.equal(field(h, 257, 262), 'ustar')
  }
  assert.equal(field(blocks(0), 156, 157), '5')
  assert.equal(field(blocks(2), 156, 157), '0')
  assert.equal(parseInt(field(blocks(2), 100, 108), 8), 0o755)
  assert.equal(parseInt(field(blocks(2), 124, 136), 8), 1)
  assert.equal(parseInt(field(blocks(2), 136, 148), 8), 0, 'the time is zero so the archive is reproducible')
  assert.equal(blocks(3).toString('latin1').replace(/\0+$/, ''), '1', 'the data follows its header')
})

test('tar: the same files always give the same bytes', () => {
  const files = [{ path: 'x', data: Buffer.from('1'), mode: 0o644 }, { path: 'y/z', data: Buffer.from('2'), mode: 0o644 }]
  assert.ok(buildTar(files).equals(buildTar([...files].reverse().sort((a, b) => (a.path < b.path ? -1 : 1)))))
  assert.equal(buildTar([]).length, 1024)
})

test('assets: the root folder, include globs with dest, and every refusal', () => {
  const dir = path.join(tmpRoot, 'assets-collect')
  const put = (rel: string, data = 'x') => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), data) }
  put('rootfs/etc/motd', 'hi'); put('rootfs/bin/tool'); put('extra/a.txt'); put('extra/deep/b.txt'); put('other/skip.txt')
  assert.deepEqual(collectAssets(dir, { root: 'rootfs' }).files.map((f: any) => f.path), ['bin/tool', 'etc/motd'])
  assert.deepEqual(collectAssets(dir, { include: ['extra/**'], dest: 'data' }).files.map((f: any) => f.path), ['data/extra/a.txt', 'data/extra/deep/b.txt'])
  assert.deepEqual(collectAssets(dir, { include: ['assets/extra/*.txt'] }).files.map((f: any) => f.path), ['extra/a.txt'])
  assert.deepEqual(collectAssets(dir, { root: 'rootfs', include: ['extra/**'] }).files.map((f: any) => f.path), ['bin/tool', 'etc/motd', 'extra/a.txt', 'extra/deep/b.txt'])
  assert.ok(collectAssets(dir, { root: 'nowhere' }).errors.some((e: string) => /os:fs root "nowhere" does not exist/.test(e)))
  assert.ok(collectAssets(dir, { include: ['nothing/**'] }).notes.some((n: string) => /matches no file/.test(n)))
  assert.ok(collectAssets(undefined, { root: 'rootfs' }).notes.some((n: string) => /no assets folder/.test(n)))
  put('rootfs/' + 'a'.repeat(120)); put('rootfs/caf\u00e9.txt')
  const bad = collectAssets(dir, { root: 'rootfs' }).errors.join('\n')
  assert.match(bad, /longer than 99 characters/)
  assert.match(bad, /other than printable ASCII/)
  assert.equal(collectAssets(dir, { root: 'rootfs' }).files.find((f: any) => f.path === 'bin/tool')!.mode, 0o644)
})

test('filesystem: what cannot be generated is refused', () => {
  const cases: [string, string][] = [
    [fsKernel('type: fat32\n'), 'type: fat32 is not generated yet'],
    [fsKernel('type: ext2\n'), 'type: ext2 is not generated yet'],
    [fsKernel('type: custom\n'), 'type: custom is not generated yet'],
    [kernel({ fs: fsBlock('type: ramfs\n') }), 'ramfs lives in the kernel heap, so it needs an os:memory heap'],
    [fsKernel('type: ramfs\nvfs: true\nmounts:\n  - {path: /, type: ramfs}\n  - {path: /d, type: fat32}\n'), 'mount "/d" type: fat32 is not generated yet'],
    [fsKernel('type: tarfs\nvfs: true\nmounts:\n  - {path: /, type: tarfs, device: sda}\n'), 'device must be initramfs'],
    [fsKernel('type: ramfs\nmounts:\n  - {path: /, type: ramfs}\n  - {path: /d, type: ramfs}\n'), 'several mounts, which needs vfs: true'],
    [fsKernel('type: ramfs\nvfs: true\nmounts:\n  - {path: /a, type: ramfs}\n'), 'needs a mount at /'],
    [fsKernel('type: ramfs\nvfs: true\nmounts:\n  - {path: /, type: ramfs}\n  - {path: /, type: ramfs}\n'), 'two mounts at "/"'],
    [fsKernel('type: ramfs\nroot: nowhere\n'), 'os:fs root "nowhere" does not exist'],
  ]
  for (const [src, needle] of cases) {
    const p = withAssets(src, { 'placeholder.txt': 'x' }).plan()
    assert.ok(p.errors.some((e: string) => e.includes(needle)), `expected "${needle}", got ${JSON.stringify(p.errors)}`)
  }
})

test('filesystem: notes for what is accepted but not applied', () => {
  const n = withAssets(fsKernel('type: ramfs\n', { assets: '/* @arkzen:os:assets\nembed: false\ninclude: ["nothing/**"]\n*/\n', config: '/* @arkzen:os:config\nfeatures: [serial_log]\n*/\n' }), { 'a.txt': 'x' }).plan().notes.join('\n')
  assert.match(n, /embed: false is ignored/)
  assert.match(n, /matches no file/)
  assert.match(n, /does not list filesystem/)
  assert.ok(plan(kernel({ assets: '/* @arkzen:os:assets\ninclude: ["a"]\n*/\n' })).notes.some((x: string) => /no os:fs block/.test(x)))
})

test('filesystem: a ramfs root filled from assets generates fs.rs, the archive, and its boot step after the heap', () => {
  const g = withAssets(fsKernel('type: ramfs\nroot: rootfs\n'), { 'rootfs/etc/motd': 'hello\n' }).gen()
  assert.equal(g.ok, true, JSON.stringify(g.errors))
  assert.ok(g.files.includes('src/fs.rs') && g.files.includes('initrd.tar'))
  assert.ok(Buffer.isBuffer(g.contents.get('initrd.tar').text), 'the archive is binary')
  assert.match(text(g, 'src/main.rs'), /mod fs;/)
  const boot = text(g, 'src/boot.rs')
  assert.ok(boot.indexOf('crate::heap::init') < boot.indexOf('crate::fs::init'))
  const rs = text(g, 'src/fs.rs')
  assert.match(rs, /include_bytes!\("\.\.\/initrd\.tar"\)/)
  assert.match(rs, /static MOUNTS: \[Mount; 1\] = \[\n\s+Mount \{ path: "\/", kind: MountKind::Ram, slot: 0 \},/)
  assert.match(rs, /pub fn write_file/)
  assert.match(rs, /pub fn open\(path: &str, flags: u32\) -> i64/)
  assert.match(rs, /ram_fill\(0, ""\);/)
})

test('filesystem: a tarfs needs no heap, no alloc and offers no writing', () => {
  const g = withAssets(kernel({ fs: fsBlock('type: tarfs\nroot: rootfs\n') }), { 'rootfs/a': 'x' }).gen()
  assert.equal(g.ok, true, JSON.stringify(g.errors))
  const rs = text(g, 'src/fs.rs')
  assert.ok(!/extern crate alloc/.test(rs))
  assert.ok(!/pub fn write_file|pub fn mkdir|pub fn open\(/.test(rs))
  assert.match(rs, /kind: MountKind::Tar/)
  assert.match(rs, /Everything is read only/)
  assert.ok(!/alloc/.test(text(g, 'src/main.rs')) && !/extern crate/.test(text(g, 'src/main.rs')))
})

test('filesystem: mounts become a table, ram slots count only the ram mounts, and the archive fills the right ones', () => {
  const g = withAssets(fsKernel('type: ramfs\nroot: rootfs\nvfs: true\nmounts:\n  - {path: /, device: initramfs, type: ramfs}\n  - {path: /ro, device: initramfs, type: tarfs}\n  - {path: /tmp, device: memory, type: ramfs}\n  - {path: /data, device: initramfs, type: ramfs}\n'), { 'rootfs/a': 'x' }).gen()
  const rs = text(g, 'src/fs.rs')
  assert.match(rs, /Mount \{ path: "\/", kind: MountKind::Ram, slot: 0 \},\n\s+Mount \{ path: "\/ro", kind: MountKind::Tar, slot: 0 \},\n\s+Mount \{ path: "\/tmp", kind: MountKind::Ram, slot: 1 \},\n\s+Mount \{ path: "\/data", kind: MountKind::Ram, slot: 2 \},/)
  assert.match(rs, /\[Option<Node>; 3\] = \[NO_TREE; 3\]/)
  assert.match(rs, /ram_fill\(0, ""\);\n\s+tree\(1\);\n\s+ram_fill\(2, "data"\);/)
})

test('filesystem: descriptors are cleared when a user program starts, only when there are descriptors', () => {
  const withFd = withAssets(kernel({ ...OS_BASE, memory: HEAP, fs: fsBlock('type: ramfs\n'), userland: ULAND('hello'), u_hello: USRC('hello') })).gen()
  assert.match(text(withFd, 'src/userland.rs'), /crate::fs::reset_fds\(\);\n\s+core::ptr::write_bytes\(IMAGE_END/)
  const without = withAssets(kernel({ ...OS_BASE, userland: ULAND('hello'), u_hello: USRC('hello') })).gen()
  assert.ok(!/reset_fds/.test(text(without, 'src/userland.rs')))
  const tarOnly = withAssets(kernel({ ...OS_BASE, fs: fsBlock('type: tarfs\n'), userland: ULAND('hello'), u_hello: USRC('hello') })).gen()
  assert.ok(!/reset_fds/.test(text(tarOnly, 'src/userland.rs')), 'a tarfs has no descriptors')
})

test('filesystem: error numbers are the standard ones', () => {
  const rs = text(withAssets(fsKernel('type: ramfs\n')).gen(), 'src/fs.rs')
  for (const [name, n] of [['NotFound', -2], ['BadDescriptor', -9], ['NoSpace', -28], ['Exists', -17], ['NotADirectory', -20], ['IsADirectory', -21], ['Invalid', -22], ['ReadOnly', -30], ['NotEmpty', -39]] as [string, number][]) {
    assert.match(rs, new RegExp(`FsError::${name} => ${n},`), name)
  }
  assert.match(rs, /pub const O_CREAT: u32 = 0x40;/)
  assert.match(rs, /pub const O_TRUNC: u32 = 0x200;/)
  assert.match(rs, /pub const O_APPEND: u32 = 0x400;/)
})

test('filesystem: a source named fs clashes only when the filesystem is generated, and nothing mentions Pluffy', () => {
  const named = sourceBlock('rs', 'fs', 'part: lib\n', 'pub fn x() {}')
  assert.ok(withAssets(fsKernel('type: ramfs\n', { clash: named })).plan().errors.some((e: string) => e.includes('the module "fs"')))
  assert.deepEqual(plan(kernel({ clash: named })).errors, [])
  for (const [rel, { text }] of withAssets(fsKernel('type: ramfs\n')).gen().contents as Map<string, { text: any }>) if (typeof text === 'string') assert.ok(!/pluffy|arkzen|mizumi/i.test(text), rel)
})

// ── Step 4, part 4: the shell ────────────────────────────
const SHELL = (body = '') => `/* @arkzen:os:shell\n${body}*/\n`
const IRQ = '/* @arkzen:os:interrupts\ncontroller: pic\ntimer:\n  source: pit\n  hz: 100\n*/\n'
const KBD_INT = '/* @arkzen:os:driver:keyboard\nclass: keyboard\nbus: platform\nports: [0x60, 0x64]\nirq: 1\nmodel: interrupt\nexposes: keyboard\n*/\n'
const KBD_POLL = '/* @arkzen:os:driver:keyboard\nclass: keyboard\nbus: platform\nports: [0x60, 0x64]\nmodel: polling\nexposes: keyboard\n*/\n'
const SCHED = '/* @arkzen:os:scheduler\npolicy: round_robin\npreemptive: false\nmax_tasks: 4\n*/\n'
const shellKernel = (body = '', extra: Record<string, string | null> = {}) => kernel({ shell: SHELL(body), ...extra })

test('shell: a declared shell generates src/shell.rs, declared after the serial driver, with the defaults', () => {
  const g = generate(shellKernel())
  assert.equal(g.ok, true, JSON.stringify(g.errors))
  assert.ok(g.files.includes('src/shell.rs'))
  const main = text(g, 'src/main.rs')
  assert.match(main, /mod shell;/)
  assert.ok(main.indexOf('mod serial;') < main.indexOf('mod shell;'), 'the serial macros come first')
  const rs = text(g, 'src/shell.rs')
  assert.match(rs, /pub const PROMPT: &str = "> ";/)
  assert.match(rs, /const LINE_MAX: usize = 77;/)
  assert.match(rs, /const LINE_EDIT: bool = false;/)
  assert.match(rs, /const HISTORY: bool = false;/)
  assert.match(rs, /\("help", "list the commands"\),\n\s+\("echo", "print the arguments"\),\n\s+\("halt", "stop the CPU"\),/)
  assert.match(rs, /"help" => cmd_help\(args\),\n\s+"echo" => cmd_echo\(args\),\n\s+"halt" => cmd_halt\(args\),/)
  assert.ok(!/fn cmd_ls|fn cmd_cat|fn cmd_run|fn cmd_history/.test(rs), 'only the declared builtins are generated')
  assert.ok(!/pub fn on_key/.test(rs), 'no keyboard driver, no key hook')
  assert.match(g.notes.join('\n'), /no keyboard driver is declared, so the shell reads the serial port only/)
  assert.match(g.notes.join('\n'), /Call shell::run\(\) from kernel_main/)
})

test('shell: history, line editing and the prompt change the generated constants', () => {
  const rs = text(generate(shellKernel('prompt: "kernel$ "\nhistory: true\nline_edit: true\n')), 'src/shell.rs')
  assert.match(rs, /pub const PROMPT: &str = "kernel\$ ";/)
  assert.match(rs, /const LINE_MAX: usize = 71;/)
  assert.match(rs, /const LINE_EDIT: bool = true;/)
  assert.match(rs, /const HISTORY: bool = true;/)
  assert.match(rs, /"history" => cmd_history\(args\),/, 'history joins the default builtins when it is on')
})

test('shell: the keyboard driver hands every key to the shell, before your own handler', () => {
  const withShell = generate(shellKernel('', { driver: KBD_INT, interrupts: IRQ }))
  assert.equal(withShell.ok, true, JSON.stringify(withShell.errors))
  assert.match(text(withShell, 'src/keyboard.rs'), /crate::shell::on_key\(&event\);/)
  assert.match(text(withShell, 'src/shell.rs'), /pub fn on_key\(event: &crate::keyboard::KeyEvent\)/)
  const handler = KBD_INT.replace('exposes: keyboard\n', 'exposes: keyboard\nhandler: mine::on_key\n')
  const both = generate(shellKernel('', { driver: handler, interrupts: IRQ, mine: sourceBlock('rs', 'mine', 'part: kernel\n', 'pub fn on_key(_e: &crate::keyboard::KeyEvent) {}') }))
  assert.equal(both.ok, true, JSON.stringify(both.errors))
  const k = text(both, 'src/keyboard.rs')
  assert.ok(k.indexOf('crate::shell::on_key(&event);') < k.indexOf('crate::mine::on_key(&event);'))
  const without = generate(kernel({ driver: KBD_INT, interrupts: IRQ }))
  assert.ok(!/shell/.test(text(without, 'src/keyboard.rs')), 'no shell, no hook')
})

test('shell: the serial driver can always read a byte, and the shell reads the polled keyboard itself', () => {
  assert.match(text(generate(kernel()), 'src/serial.rs'), /pub fn try_read_byte\(\) -> Option<u8>/)
  const polled = text(generate(shellKernel('', { driver: KBD_POLL })), 'src/shell.rs')
  assert.match(polled, /while crate::keyboard::poll\(\) \{\}/)
  assert.ok(!/while crate::keyboard::poll/.test(text(generate(shellKernel('', { driver: KBD_INT, interrupts: IRQ })), 'src/shell.rs')))
})

test('shell: waiting for input yields, halts or spins, depending on what the kernel has', () => {
  const wait = (extra: Record<string, string | null>) => text(generate(shellKernel('', extra)), 'src/shell.rs').match(/fn wait\(\) \{\n([\s\S]*?)\n\}\n/)![1]
  assert.match(wait({}), /spin_loop/)
  assert.ok(!/hlt|yield_now/.test(wait({})))
  assert.match(wait({ interrupts: IRQ }), /"sti", "hlt"/)
  assert.ok(!/yield_now/.test(wait({ interrupts: IRQ })))
  const sched = wait({ interrupts: IRQ, scheduler: SCHED })
  assert.ok(sched.indexOf('yield_now') < sched.indexOf('"hlt"'), 'a yield alone never lets an interrupt in, so a halt follows it')
  assert.match(wait({ driver: KBD_INT, interrupts: '/* @arkzen:os:interrupts\ncontroller: pic\n*/\n' }), /for _ in 0\.\.2000/)
})

test('shell: builtins need what they use, and the plan says what is missing', () => {
  const heapFs = (t: string) => withAssets(shellKernel('builtins: [' + t + ']\n', { memory: HEAP, fs: fsBlock('type: ramfs\nroot: rootfs\n') }), { 'rootfs/a': 'x' }).plan()
  const cases: [string, string, string][] = [
    ['builtins: [history]\n', 'needs history: true in os:shell', ''],
    ['builtins: [uptime]\n', 'needs an os:interrupts timer', ''],
    ['builtins: [mem]\n', 'needs an os:memory block', 'noMemory'],
    ['builtins: [ls]\n', 'needs an os:fs block', ''],
    ['builtins: [cd, cat, pwd]\n', 'needs an os:fs block', ''],
    ['builtins: [run]\n', 'needs os:userland programs', ''],
    ['builtins: [mkdir]\n', 'needs an os:fs ramfs mount', 'tar'],
    ['builtins: [write, append, rm, touch]\n', 'needs an os:fs ramfs mount', 'tar'],
    ['builtins: [nothing]\n', 'is not a built-in command and no kernel source defines pub fn shell_nothing(args: &[&str]) -> i32', ''],
    ['prompt: "naïve> "\n', 'prompt must be printable ASCII text', ''],
    ['prompt: "' + 'x'.repeat(41) + '"\n', 'The most this shell allows is 40', ''],
    ['builtins: [a-b, a_b]\n', 'would both be the function shell_a_b', ''],
  ]
  for (const [body, needle, mode] of cases) {
    const src = mode === 'tar' ? shellKernel(body, { fs: fsBlock('type: tarfs\nroot: rootfs\n') }) : mode === 'noMemory' ? shellKernel(body, { memory: null }) : shellKernel(body)
    const p = mode === 'tar' ? withAssets(src, { 'rootfs/a': 'x' }).plan() : plan(src)
    assert.ok(p.errors.some((e: string) => e.includes(needle)), `expected "${needle}", got ${JSON.stringify(p.errors)}`)
  }
  // with what they need, the same builtins are accepted
  assert.deepEqual(heapFs('ls, cat, cd, pwd, mkdir, rm, touch, write, append, mem').errors, [])
})

test('shell: your own builtins are functions named shell_<name>, found in any kernel source, and win over generated ones', () => {
  const mine = sourceBlock('rs', 'mine', 'part: kernel\n', 'pub fn shell_my_tool(_args: &[&str]) -> i32 { 0 }\npub fn shell_echo(_args: &[&str]) -> i32 { 0 }')
  const entry = `/* @arkzen:os:source:rs:main\npart: kernel\nentry: true\n*/\n${'pub fn shell_root_cmd(_a: &[&str]) -> i32 { 0 }\n'}${'#[no_mangle]\npub extern "C" fn kernel_main() -> ! { shell::run() }'}\n/* @arkzen:os:source:rs:main:end */\n`
  const g = generate(shellKernel('builtins: [help, echo, my-tool, root-cmd]\n', { mine, source: entry }))
  assert.equal(g.ok, true, JSON.stringify(g.errors))
  const rs = text(g, 'src/shell.rs')
  assert.match(rs, /"echo" => crate::mine::shell_echo\(args\),/)
  assert.match(rs, /"my-tool" => crate::mine::shell_my_tool\(args\),/)
  assert.match(rs, /"root-cmd" => crate::shell_root_cmd\(args\),/)
  assert.ok(!/fn cmd_echo/.test(rs), 'the generated echo is not built when yours replaces it')
  assert.match(rs, /\("my-tool", "defined in your code"\)/)
  assert.match(g.notes.join('\n'), /builtin "echo" is replaced by your shell_echo/)
  assert.ok(!/Call shell::run/.test(g.notes.join('\n')), 'the entry source already uses the shell')
  // a private function cannot be called from shell.rs, so it does not count
  const priv = sourceBlock('rs', 'mine', 'part: kernel\n', 'fn shell_hidden(_args: &[&str]) -> i32 { 0 }')
  assert.ok(plan(shellKernel('builtins: [hidden]\n', { mine: priv })).errors.some((e: string) => e.includes('no kernel source defines pub fn shell_hidden')))
})

test('shell: the file builtins use fixed buffers, not the heap, and write ones exist only for a ramfs', () => {
  const ro = withAssets(shellKernel('builtins: [ls, cat, cd, pwd]\n', { fs: fsBlock('type: tarfs\nroot: rootfs\n') }), { 'rootfs/a': 'x' }).gen()
  assert.equal(ro.ok, true, JSON.stringify(ro.errors))
  const rs = text(ro, 'src/shell.rs')
  assert.match(rs, /struct PathBuf/)
  assert.ok(!/alloc|String|Vec/.test(rs), 'nothing from alloc')
  assert.ok(!/fs::write_file|fs::mkdir|fs::remove|fs::append_file/.test(rs))
  const rw = withAssets(shellKernel('builtins: [write, append, touch, mkdir, rm]\n', { memory: HEAP, fs: fsBlock('type: ramfs\nroot: rootfs\n') }), { 'rootfs/a': 'x' }).gen()
  assert.equal(rw.ok, true, JSON.stringify(rw.errors))
  const w = text(rw, 'src/shell.rs')
  assert.equal(w.split('fn text_of').length - 1, 1, 'the shared helpers appear once')
  assert.match(w, /fn cmd_write/)
  assert.match(w, /fn cmd_append/)
  const appendOnly = withAssets(shellKernel('builtins: [append]\n', { memory: HEAP, fs: fsBlock('type: ramfs\nroot: rootfs\n') }), { 'rootfs/a': 'x' }).gen()
  assert.equal(appendOnly.ok, true, JSON.stringify(appendOnly.errors))
  assert.ok(/fn write_text/.test(text(appendOnly, 'src/shell.rs')) && !/fn cmd_write/.test(text(appendOnly, 'src/shell.rs')))
})

test('shell: halt, shutdown, uptime and mem use what the kernel generated', () => {
  const rs = text(generate(shellKernel('builtins: [halt, shutdown, uptime, mem, clear]\n', { memory: HEAP, interrupts: IRQ, config: '/* @arkzen:os:config\nfeatures: [serial_log]\n*/\n' })), 'src/shell.rs')
  assert.match(rs, /crate::platform::halt\(\)/)
  assert.match(rs, /exit_qemu\(crate::platform::QemuExit::Success\)/)
  assert.match(rs, /ticks at 100 Hz/)
  assert.match(rs, /crate::memory::free_frames\(\)/)
  assert.match(rs, /crate::heap::used\(\)/)
  assert.ok(!/crate::vga::clear/.test(rs), 'no screen, no screen clear')
  const noHeap = text(generate(shellKernel('builtins: [mem]\n')), 'src/shell.rs')
  assert.ok(!/crate::heap::/.test(noHeap))
})

test('shell: a source named shell clashes only when the shell is generated, and nothing mentions Pluffy', () => {
  const named = sourceBlock('rs', 'shell', 'part: lib\n', 'pub fn x() {}')
  assert.ok(plan(shellKernel('', { clash: named })).errors.some((e: string) => e.includes('the module "shell"')))
  assert.deepEqual(plan(kernel({ clash: named })).errors, [])
  const g = generate(shellKernel('history: true\nline_edit: true\nbuiltins: [help, echo, clear, halt, shutdown, history]\n'))
  for (const [rel, { text: t }] of g.contents as Map<string, { text: any }>) if (typeof t === 'string') assert.ok(!/pluffy|arkzen|mizumi/i.test(t), rel)
})

test('shell: the editor is the same for any prompt, and its line always fits one 80 column row', () => {
  for (const prompt of ['', '$ ', 'a-much-longer-prompt# ', 'x'.repeat(40)]) {
    const rs = text(generate(shellKernel(`prompt: "${prompt}"\n`)), 'src/shell.rs')
    const max = Number(rs.match(/const LINE_MAX: usize = (\d+);/)![1])
    assert.ok(prompt.length + max <= 79, `${prompt.length} + ${max}`)
    assert.ok(max >= 39)
  }
})

// ── Step 5, part 1: aarch64 and riscv64 ──────────────────
const bare = (arch: string, extra = '', changes: { project?: string; boot?: string; source?: string } = {}) => META +
  (changes.project ?? `/* @arkzen:os:project\nname: k\nkind: kernel\narch: [${arch}]\nlanguage: rs\nlicense: MIT\n*/\n`) +
  `/* @arkzen:os:target:${arch}\nmachine: virt\n*/\n` +
  (changes.boot ?? '/* @arkzen:os:boot\nfirmware: direct\nloader: custom\n*/\n') +
  '/* @arkzen:os:memory\nphysical: bitmap\n*/\n' +
  (changes.source ?? sourceBlock('rs', 'main', 'part: kernel\nentry: true\n', '#[no_mangle]\npub extern "C" fn kernel_main() -> ! { crate::platform::halt() }')) + extra
const bplan = (arch: string, extra = '', changes = {}) => { const { os, meta } = parseOs(bare(arch, extra, changes)); return planRustKernel({ os, meta, project: os.projects[0], arch }) }
const bgen = (arch: string, extra = '', changes = {}) => { const { os, meta } = parseOs(bare(arch, extra, changes)); return generateRustKernel({ os, meta, project: os.projects[0], arch, year: 2026 }) }

for (const arch of ['aarch64', 'riscv64']) {
  test(`${arch}: a bare kernel generates boot code, a UART, a linker script and QEMU scripts, none of them x86`, () => {
    const g = bgen(arch)
    assert.equal(g.ok, true, JSON.stringify(g.errors))
    assert.deepEqual(g.files.filter((f: string) => f.startsWith('src/')), ['src/boot.rs', 'src/dtb.rs', 'src/main.rs', 'src/memory.rs', 'src/panic_handler.rs', 'src/platform.rs', 'src/serial.rs'])
    const triple = arch === 'aarch64' ? 'aarch64-unknown-none-softfloat' : 'riscv64gc-unknown-none-elf'
    assert.match(text(g, '.cargo/config.toml'), new RegExp(`target = "${triple}"`))
    assert.match(text(g, 'src/main.rs'), /mod serial;\nmod platform;\nmod boot;\nmod dtb;\nmod memory;/)
    assert.ok(text(g, 'src/main.rs').includes('#[macro_use]'), 'the serial macros come first')
    const all = g.files.map((f: string) => text(g, f)).join('\n')
    assert.ok(!/multiboot|gdt|idt|0x3F8|outb|isa-debug-exit/i.test(all.replace(/the first .*? is kept free/g, '')), 'nothing from x86')
    const run = text(g, 'run.sh')
    assert.match(run, new RegExp(`qemu-system-${arch} -machine virt`))
    assert.ok(!/isa-debug-exit/.test(run))
    assert.ok(arch === 'aarch64' ? /-cpu cortex-a72/.test(run) : !/-cpu/.test(run))
    assert.match(run, /-kernel images\/k-\w+\.elf/)
    assert.match(text(g, 'build.sh'), /cp "\$KERNEL" images\/k-\w+\.elf/)
    assert.ok(!/objcopy/.test(text(g, 'build.sh')), 'no bin image unless asked for')
    assert.equal(g.plan.loadAddress, arch === 'aarch64' ? 0x40080000n : 0x80200000n)
  })

  test(`${arch}: the load address comes from a code region, and a bad one is refused`, () => {
    const mem = (base: string) => `/* @arkzen:os:memory\nphysical: bitmap\nregions:\n  - name: kernel\n    base: ${base}\n    size: 4M\n    flags: [r, w, x]\n    kind: code\n*/\n`
    const withBase = (base: string) => {
      const src = bare(arch).replace(/\/\* @arkzen:os:memory[\s\S]*?\*\/\n/, mem(base))
      const { os, meta } = parseOs(src)
      return { os, meta, plan: planRustKernel({ os, meta, project: os.projects[0], arch }) }
    }
    const ok = arch === 'aarch64' ? '0x40200000' : '0x80400000'
    const good = withBase(ok)
    assert.deepEqual(good.plan.errors, [])
    assert.equal(good.plan.plan.loadAddress, BigInt(ok))
    const g = generateRustKernel({ os: good.os, meta: good.meta, project: good.os.projects[0], arch, year: 2026 })
    assert.match(text(g, 'linker.ld'), new RegExp(`\\. = ${ok};`))
    const low = withBase(arch === 'aarch64' ? '0x40000000' : '0x80000000')
    assert.ok(low.plan.errors.some((e: string) => e.includes('is too low')), JSON.stringify(low.plan.errors))
    assert.ok(withBase('0x40200123').plan.errors.some((e: string) => e.includes('4 KiB aligned')))
  })

  test(`${arch}: what is not generated yet is refused with a message, never ignored`, () => {
    const cases: [string, string, Record<string, string>][] = [
      ['kind: desktop', 'kind: desktop is not generated for', { project: `/* @arkzen:os:project\nname: k\nkind: desktop\narch: [${arch}]\nlanguage: rs\nlicense: MIT\n*/\n` }],
      ['uefi', arch === 'aarch64' ? 'firmware: uefi needs loader: none' : 'firmware: uefi is not generated for', { boot: `/* @arkzen:os:boot\nfirmware: uefi\nloader: ${arch === 'aarch64' ? 'grub' : 'custom'}\n*/\n` }],
      ['higher half without paging', 'higher_half: true needs page tables', { boot: '/* @arkzen:os:boot\nfirmware: direct\nloader: custom\nhigher_half: true\n*/\n' }],
    ]
    for (const [, needle, changes] of cases) assert.ok(bplan(arch, '', changes).errors.some((e: string) => e.includes(needle)), needle)
    const guard = parseOs(bare(arch).replace('physical: bitmap\n', 'physical: bitmap\nguard_pages: true\n'))
    assert.deepEqual(planRustKernel({ os: guard.os, meta: guard.meta, project: guard.os.projects[0], arch }).errors, [], 'guard pages are generated now')
    const blocks: [string, string][] = [
      ['os:driver:keyboard', '/* @arkzen:os:driver:keyboard\nclass: keyboard\nbus: platform\nmodel: polling\nexposes: keyboard\n*/\n'],
    ]
    for (const [name, block] of blocks) {
      const p = bplan(arch, block)
      assert.ok(p.errors.some((e: string) => e.includes(`${name}`) && e.includes(`is not generated for ${arch} yet`)), `${name}: ${JSON.stringify(p.errors)}`)
    }
    assert.ok(bplan(arch, '/* @arkzen:os:target:x\n*/\n').errors.length >= 0)
  })

  test(`${arch}: the triple, the serial driver, the banner, the panic mode and the bin image follow the blocks`, () => {
    const spec = arch === 'aarch64' ? { good: 'aarch64-unknown-none', other: 'x86_64-unknown-none', base: '0x09000000' } : { good: 'riscv64imac-unknown-none-elf', other: 'x86_64-unknown-none', base: '0x10000000' }
    const withTriple = (t: string) => bare(arch).replace(`machine: virt\n`, `machine: virt\ntriple: ${t}\n`)
    const a = parseOs(withTriple(spec.good))
    assert.equal(planRustKernel({ os: a.os, meta: a.meta, project: a.os.projects[0], arch }).plan.triple, spec.good)
    const b = parseOs(withTriple(spec.other))
    assert.ok(planRustKernel({ os: b.os, meta: b.meta, project: b.os.projects[0], arch }).errors.some((e: string) => e.includes('is not supported')))
    const extra = `/* @arkzen:os:config\nfeatures: [serial_log]\npanic: dump\nbanner: hello\n*/\n/* @arkzen:os:driver:serial\nclass: serial\nbus: platform\nmmio:\n  base: ${spec.base}\n  size: 0x1000\nmodel: polling\nexposes: serial\n*/\n/* @arkzen:os:image\nformats: [elf, bin]\n*/\n`
    const g = bgen(arch, extra)
    assert.equal(g.ok, true, JSON.stringify(g.errors))
    assert.match(text(g, 'src/serial.rs'), new RegExp(`const BASE: usize = ${spec.base.replace('0x', '0x')};`, 'i'))
    assert.match(text(g, 'src/boot.rs'), /kprintln!\("\{\}", crate::config::BANNER\);/)
    assert.match(text(g, 'src/panic_handler.rs'), /kernel image: \{:#x\}\.\.\{:#x\}/)
    assert.match(text(g, 'build.sh'), /"\$tool" -O binary "\$KERNEL"/)
    assert.match(text(g, 'src/serial.rs'), /pub fn try_read_byte\(\) -> Option<u8>/)
  })
}

test('aarch64: the boot code drops from EL2, parks other cores and installs 16 vectors; riscv64 sets gp, sp and stvec', () => {
  const a = text(bgen('aarch64'), 'src/boot.rs')
  assert.match(a, /cbnz\s+x1, \.Lpark/)
  assert.match(a, /msr\s+hcr_el2/)
  assert.equal((a.match(/^\s+vector \d+$/gm) ?? []).length + (a.match(/^\s+b\s+irq_entry$/gm) ?? []).length, 16)
  assert.match(a, /\.balign 2048/)
  assert.match(a, /msr\s+vbar_el1/)
  const r = text(bgen('riscv64'), 'src/boot.rs')
  assert.match(r, /la\s+gp, __global_pointer\$/)
  assert.match(r, /csrw\s+stvec/)
  assert.match(r, /csrs\s+sstatus/)
  assert.match(text(bgen('riscv64'), 'linker.ld'), /PROVIDE\(__global_pointer\$ = __kernel_start \+ 0x800\);/)
  assert.match(text(bgen('riscv64'), 'src/platform.rs'), /FINISHER_FAIL/)
  assert.match(text(bgen('aarch64'), 'src/platform.rs'), /PSCI_SYSTEM_OFF/)
})

test('aarch64: PSCI goes through smc when the kernel was entered at EL2, through hvc otherwise', () => {
  const p = text(bgen('aarch64'), 'src/platform.rs')
  assert.ok(p.indexOf('entry_el() == 2') > 0 && p.indexOf('smc #0') < p.indexOf('hvc #0'))
})

test('qemu: aarch64 gets a CPU, riscv64 does not, and neither gets the x86 debug exit device', () => {
  const a = qemuArgs({ arch: 'aarch64', run: {}, image: { kind: 'kernel', path: 'k.elf' }, debugExit: true }).args.join(' ')
  assert.match(a, /-machine virt -cpu cortex-a72/)
  assert.ok(!a.includes('isa-debug-exit'), 'the debug exit device is an x86 ISA device, even when a test asks for one')
  assert.ok(qemuArgs({ arch: 'x86_64', run: {}, image: { kind: 'kernel', path: 'k.elf' }, debugExit: true }).args.includes('isa-debug-exit,iobase=0xf4,iosize=0x04'))
  const c = qemuArgs({ arch: 'aarch64', run: { cpu: 'cortex-a57' }, image: { kind: 'kernel', path: 'k.elf' } }).args.join(' ')
  assert.match(c, /-cpu cortex-a57/)
  assert.ok(!/cortex-a72/.test(c))
  const r = qemuArgs({ arch: 'riscv64', run: {}, image: { kind: 'kernel', path: 'k.elf' } })
  assert.equal(r.cmd, 'qemu-system-riscv64')
  assert.ok(!r.args.includes('-cpu'))
})

test('harness: poweroff mode passes on status 0 with every line, and fails on any other status or a missing line', async () => {
  const guestExit = (code: number, line = 'boot ok') => ({ cmd: process.execPath, args: ['-e', `console.log(${JSON.stringify(line)}); process.exit(${code})`], timeoutSec: 20 })
  const pass = await runBootTest({ ...guestExit(0), expect: ['boot ok'], exitMode: 'poweroff' })
  assert.equal(pass.status, 'PASS', pass.reason)
  const failed = await runBootTest({ ...guestExit(1), expect: ['boot ok'], exitMode: 'poweroff' })
  assert.equal(failed.status, 'FAIL')
  assert.match(failed.reason, /status 1 and the guest did not power the machine off/)
  const missing = await runBootTest({ ...guestExit(0, 'other'), expect: ['boot ok'], exitMode: 'poweroff' })
  assert.equal(missing.status, 'FAIL')
  assert.match(missing.reason, /powered off but these lines never appeared: boot ok/)
  const forbidden = await runBootTest({ ...guestExit(0, 'exception: x'), expect: ['exception'], forbid: ['exception:'], exitMode: 'poweroff' })
  assert.equal(forbidden.status, 'FAIL')
})

// ── Step 5, part 2: memory and interrupts ────────────────
const sysBlocks = (arch: string, memory = 'physical: bitmap\nheap:\n  allocator: linked_list\n  initial_size: 1M\n  max_size: 2M\n', interrupts = '') => {
  const line = arch === 'aarch64' ? 33 : 10
  const ctrl = arch === 'aarch64' ? 'gic' : 'plic'
  const source = arch === 'aarch64' ? 'generic' : 'sbi'
  return { memory, interrupts: interrupts || `controller: ${ctrl}\ntimer:\n  source: ${source}\n  hz: 250\nirqs:\n  - name: uart\n    line: ${line}\n    handler: handlers::on_uart\n`, line }
}
const sysKernel = (arch: string, memory?: string, interrupts?: string, extraBlocks = '') => {
  const b = sysBlocks(arch, memory, interrupts)
  const base = bare(arch, extraBlocks + sourceBlock('rs', 'handlers', 'part: kernel\n', 'pub fn on_uart() {}'))
  return { src: base.replace(/\/\* @arkzen:os:memory[\s\S]*?\*\/\n/, `/* @arkzen:os:memory\n${b.memory}*/\n`) + `/* @arkzen:os:interrupts\n${b.interrupts}*/\n`, line: b.line }
}
const sysPlan = (arch: string, memory?: string, interrupts?: string, extra = '') => { const { src } = sysKernel(arch, memory, interrupts ?? undefined, extra); const { os, meta } = parseOs(src); return planRustKernel({ os, meta, project: os.projects[0], arch }) }
const sysGen = (arch: string, memory?: string, interrupts?: string, extra = '') => { const { src } = sysKernel(arch, memory, interrupts ?? undefined, extra); const { os, meta } = parseOs(src); return generateRustKernel({ os, meta, project: os.projects[0], arch, year: 2026 }) }

for (const arch of ['aarch64', 'riscv64']) {
  test(`${arch}: memory, a heap, interrupts and a timer generate the modules, the boot order and the irq table`, () => {
    const g = sysGen(arch, undefined, '')
    assert.equal(g.ok, true, JSON.stringify(g.errors))
    const names = ['dtb', 'heap', 'interrupts', 'memory', 'time']
    for (const n of names) assert.ok(g.files.includes(`src/${n}.rs`), n)
    const main = text(g, 'src/main.rs')
    assert.match(main, /extern crate alloc;/)
    assert.match(main, /mod boot;\nmod dtb;\nmod memory;\nmod heap;\nmod interrupts;\nmod time;/)
    assert.match(text(g, '.cargo/config.toml'), /build-std = \["core", "alloc", "compiler_builtins"\]/)
    const boot = text(g, 'src/boot.rs')
    const order = ['crate::memory::init()', 'crate::heap::init()', 'crate::interrupts::init();', 'crate::time::init();', 'crate::platform::enable_interrupts();', 'crate::kernel_main()'].map(x => boot.indexOf(x))
    assert.ok(order.every((x: number) => x > 0) && order.every((x: number, i: number) => i === 0 || x > order[i - 1]), JSON.stringify(order))
    assert.match(boot, /kprintln!\("memory: \{\}", message\);/)
    const irq = text(g, 'src/interrupts.rs')
    const line = arch === 'aarch64' ? 33 : 10
    assert.match(irq, new RegExp(`${line} => crate::handlers::on_uart\\(\\),`))
    assert.match(irq, new RegExp(`enable_irq\\(${line}\\);`))
    if (arch === 'aarch64') {
      assert.match(irq, /30 => \{\n\s+crate::time::tick\(\);/)
      assert.match(text(g, 'src/time.rs'), /pub const HZ: u32 = 250;/)
      assert.match(text(g, 'src/time.rs'), /cntp_tval_el0/)
      assert.match(text(g, 'src/boot.rs'), /irq_entry:[\s\S]*bl\s+irq_handler[\s\S]*eret/)
      assert.match(text(g, 'src/boot.rs'), /crate::interrupts::irq\(\);/)
    } else {
      assert.match(irq, /5 => \{\n\s+crate::time::tick\(\);/)
      assert.match(irq, /csrs sie/)
      assert.match(text(g, 'src/time.rs'), /0x5449_4D45/)
      assert.match(text(g, 'src/boot.rs'), /interrupts::dispatch\(cause & 0xFFF\)/)
      assert.match(text(g, 'src/boot.rs'), /trap_entry:[\s\S]*call\s+trap_handler[\s\S]*sret/)
    }
  })

  test(`${arch}: without os:interrupts nothing of the interrupt code is generated and an IRQ stops with a message`, () => {
    const g = bgen(arch)
    assert.ok(!g.files.some((f: string) => /interrupts|time|heap/.test(f)))
    assert.ok(!/extern crate alloc/.test(text(g, 'src/main.rs')))
    assert.ok(!/enable_interrupts\(\);\n    crate::kernel_main/.test(text(g, 'src/boot.rs')))
    if (arch === 'aarch64') assert.match(text(g, 'src/boot.rs'), /this kernel declares no os:interrupts/)
  })

  test(`${arch}: the frame allocator is a bitmap or a free list, the RAM falls back to os:run ram, and bump and linked list heaps both generate`, () => {
    const bitmap = text(sysGen(arch, undefined, ''), 'src/memory.rs')
    assert.match(bitmap, /static mut BITMAP/)
    assert.match(bitmap, /const RAM_FALLBACK_SIZE: u64 = 134217728;/)
    assert.match(bitmap, arch === 'aarch64' ? /RAM_FALLBACK_BASE: u64 = 0x40000000;/ : /RAM_FALLBACK_BASE: u64 = 0x80000000;/)
    const free = text(sysGen(arch, 'physical: freelist\nheap:\n  allocator: bump\n  initial_size: 1M\n', ''), 'src/memory.rs')
    assert.match(free, /static mut HEAD/)
    assert.ok(!/static mut BITMAP/.test(free))
    const bump = text(sysGen(arch, 'physical: bitmap\nheap:\n  allocator: bump\n  initial_size: 1M\n', ''), 'src/heap.rs')
    assert.match(bump, /allocator: bump/)
    assert.match(bump, /const MAX_SIZE: usize = 1048576;/)
    const big = `/* @arkzen:os:run\nemulator: qemu\nmachine: virt\nram: 256M\n*/\n`
    assert.match(text(sysGen(arch, undefined, '', big), 'src/memory.rs'), /RAM_FALLBACK_SIZE: u64 = 268435456;/)
  })

  test(`${arch}: bad memory and interrupt declarations are refused with the reason`, () => {
    const cases: [string | undefined, string | undefined, string][] = [
      ['physical: buddy\n', '', 'physical: buddy is not generated yet'],
      ['physical: bitmap\nheap:\n  allocator: slab\n', '', 'allocator: slab is not generated yet'],
      ['physical: bitmap\nheap:\n  start: 0x40200123\n', '', 'heap start must be page aligned'],
      ['physical: bitmap\npaging:\n  kernel_mapping: sideways\n', '', 'kernel_mapping: sideways is not generated'],
      ['physical: bitmap\npaging:\n  levels: 4\n', '', 'paging.levels 4 is not supported'],
      [undefined, 'controller: pic\n', 'controller: pic is not for'],
      [undefined, `controller: ${arch === 'aarch64' ? 'gic' : 'plic'}\nexceptions: [page_fault]\n`, 'exceptions is not generated'],
      [undefined, `controller: ${arch === 'aarch64' ? 'gic' : 'plic'}\ntimer:\n  source: pit\n  hz: 100\n`, 'timer source: pit is not generated'],
      [undefined, `controller: ${arch === 'aarch64' ? 'gic' : 'plic'}\ntimer:\n  source: ${arch === 'aarch64' ? 'generic' : 'sbi'}\n`, 'timer needs hz'],
      [undefined, `controller: ${arch === 'aarch64' ? 'gic' : 'plic'}\nirqs:\n  - name: bad\n    line: ${arch === 'aarch64' ? 5 : 2000}\n    handler: handlers::on_uart\n`, 'must be from'],
    ]
    for (const [memory, interrupts, needle] of cases) {
      const p = sysPlan(arch, memory, interrupts)
      assert.ok(p.errors.some((e: string) => e.includes(needle)), `${needle}: ${JSON.stringify(p.errors)}`)
    }
    if (arch === 'aarch64') {
      const t = sysPlan(arch, undefined, 'controller: gic\ntimer:\n  source: generic\n  hz: 100\nirqs:\n  - name: t\n    line: 30\n    handler: handlers::on_uart\n')
      assert.ok(t.errors.some((e: string) => e.includes('which is the timer')))
    }
  })

  test(`${arch}: a source named like a generated module clashes only when that module is generated`, () => {
    const clash = (name: string) => sourceBlock('rs', name, 'part: lib\n', 'pub fn x() {}')
    assert.ok(sysPlan(arch, undefined, '', clash('time')).errors.some((e: string) => e.includes('the module "time"')))
    assert.deepEqual(bplan(arch, clash('time')).errors, [])
    assert.ok(bplan(arch, clash('memory')).errors.some((e: string) => e.includes('the module "memory"')))
    assert.deepEqual(bplan(arch, clash('interrupts')).errors, [])
  })
}

test('aarch64: the serial driver arms both the receive and the receive timeout interrupt; riscv64 turns on its data interrupt', () => {
  const a = text(bgen('aarch64'), 'src/serial.rs')
  assert.match(a, /pub const IRQ: u32 = 33;/)
  assert.match(a, /\(1 << 4\) \| \(1 << 6\)/)
  const r = text(bgen('riscv64'), 'src/serial.rs')
  assert.match(r, /pub const IRQ: u32 = 10;/)
  assert.match(r, /write8\(BASE \+ IER, 1\)/)
})

test('platform: interrupt masking is the same four functions on both architectures', () => {
  for (const arch of ['aarch64', 'riscv64']) {
    const p = text(bgen(arch), 'src/platform.rs')
    for (const fn of ['interrupts_enabled', 'enable_interrupts', 'disable_interrupts', 'without_interrupts', 'wait_for_interrupt']) assert.match(p, new RegExp(`pub fn ${fn}`))
  }
})

// ── Step 5, part 3: the scheduler ────────────────────────
const SCHED_PRE = '/* @arkzen:os:scheduler\npolicy: round_robin\npreemptive: true\ntick_hz: 125\nmax_tasks: 6\nstack_size: 16K\n*/\n'
const SCHED_COOP = '/* @arkzen:os:scheduler\npolicy: cooperative\nmax_tasks: 4\n*/\n'

for (const arch of ['aarch64', 'riscv64']) {
  test(`${arch}: a scheduler generates scheduler.rs with this processor's context switch, boot order and timer tick`, () => {
    const g = sysGen(arch, undefined, '', SCHED_PRE)
    assert.equal(g.ok, true, JSON.stringify(g.errors))
    const rs = text(g, 'src/scheduler.rs')
    assert.match(rs, /pub const MAX_TASKS: usize = 6;/)
    assert.match(rs, /pub const PREEMPTIVE: bool = true;/)
    assert.match(rs, /pub fn spawn\(name: &'static str, entry: fn\(\)\)/)
    if (arch === 'aarch64') {
      assert.match(rs, /stp\s+x19, x20, \[sp, #0\][\s\S]*str\s+x2, \[x0\][\s\S]*mov\s+sp, x1[\s\S]*ret/)
      assert.match(rs, /task_trampoline:\n\s+msr\s+daifclr, #2\n\s+mov\s+x0, x19/)
      assert.match(rs, /words\.add\(11\)\.write\(task_trampoline as usize\)/)
      assert.match(rs, /asm!\("mrs \{\}, daif", "msr daifset, #2"/)
    } else {
      assert.match(rs, /sd\s+ra, 0\(sp\)[\s\S]*sd\s+sp, 0\(a0\)[\s\S]*mv\s+sp, a1[\s\S]*ret/)
      assert.match(rs, /task_trampoline:\n\s+csrsi\s+sstatus, 2\n\s+mv\s+a0, s0/)
      assert.match(rs, /words\.add\(0\)\.write\(task_trampoline as usize\);\n\s+words\.add\(1\)\.write\(entry as usize\)/)
      assert.match(rs, /csrrci \{\}, sstatus, 2/)
    }
    assert.ok(!/hlt|sti\b|x86/.test(rs), 'nothing from x86')
    const main = text(g, 'src/main.rs')
    assert.match(main, /mod time;\nmod scheduler;/)
    const boot = text(g, 'src/boot.rs')
    const order = ['crate::time::init();', 'crate::scheduler::init();', 'crate::platform::enable_interrupts();'].map(x => boot.indexOf(x))
    assert.ok(order.every((x: number, i: number) => x > 0 && (i === 0 || x > order[i - 1])), JSON.stringify(order))
    const irq = text(g, 'src/interrupts.rs')
    assert.match(irq, /crate::time::tick\(\);\n\s+crate::scheduler::tick\(\);/)
    if (arch === 'aarch64') assert.ok(irq.indexOf('GICC + 0x10') < irq.indexOf('match id {', irq.indexOf('pub fn irq')), 'the GIC interrupt ends before the handler runs')
  })

  test(`${arch}: a cooperative scheduler still runs the tick (it wakes sleepers), and without a scheduler nothing of it is generated`, () => {
    const coop = sysGen(arch, undefined, '', SCHED_COOP)
    assert.equal(coop.ok, true, JSON.stringify(coop.errors))
    assert.match(text(coop, 'src/scheduler.rs'), /pub const PREEMPTIVE: bool = false;/)
    assert.match(text(coop, 'src/interrupts.rs'), /crate::scheduler::tick\(\);/)
    const none = sysGen(arch)
    assert.ok(!none.files.includes('src/scheduler.rs'))
    assert.ok(!/scheduler/.test(text(none, 'src/boot.rs')) && !/scheduler/.test(text(none, 'src/main.rs')))
  })

  test(`${arch}: scheduler declarations that cannot be honored are refused`, () => {
    const noTimer = sysPlan(arch, undefined, `controller: ${arch === 'aarch64' ? 'gic' : 'plic'}\n`, SCHED_PRE)
    assert.ok(noTimer.errors.some((e: string) => /timer/.test(e)), JSON.stringify(noTimer.errors))
    const slow = sysPlan(arch, undefined, '', '/* @arkzen:os:scheduler\npolicy: round_robin\npreemptive: true\ntick_hz: 100\nmax_tasks: 4\n*/\n')
    assert.ok(slow.errors.some((e: string) => e.includes('must divide')), JSON.stringify(slow.errors))
    const none = bplan(arch, SCHED_PRE)
    assert.ok(none.errors.some((e: string) => e.includes('needs an os:interrupts timer')), JSON.stringify(none.errors))
    const clash = sysPlan(arch, undefined, '', SCHED_COOP + sourceBlock('rs', 'scheduler', 'part: lib\n', 'pub fn x() {}'))
    assert.ok(clash.errors.some((e: string) => e.includes('the module "scheduler"')))
    assert.deepEqual(bplan(arch, sourceBlock('rs', 'scheduler', 'part: lib\n', 'pub fn x() {}')).errors, [])
  })
}

test('x86_64: the scheduler template with the x86 pieces filled in is what it was before it took pieces', () => {
  const rs = text(generate(scheduler('policy: round_robin\npreemptive: true\ntick_hz: 100\nmax_tasks: 4\n')), 'src/scheduler.rs')
  assert.match(rs, /\.global switch_context\nswitch_context:\n\s+push rbp/)
  assert.match(rs, /asm!\("sti", "hlt", "cli"/)
  assert.match(rs, /words\.add\(6\)\.write\(task_trampoline as usize\)/)
})

// ── Step 5, part 4: the filesystem and the shell ─────────
const FS_RAM = '/* @arkzen:os:fs\ntype: ramfs\nroot: rootfs\n*/\n'
const FS_TAR = '/* @arkzen:os:fs\ntype: tarfs\nroot: rootfs\n*/\n'
const bareAssets = (arch: string, extra: string, files: Record<string, string> = { 'rootfs/etc/motd': 'hello\n' }, memory?: string) => {
  const { src } = sysKernel(arch, memory, '', extra)
  const parsed = parseOs(src)
  const dir = path.join(path.dirname(parsed.file), 'assets')
  for (const [rel, data] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), data) }
  const args = { os: parsed.os, meta: parsed.meta, project: parsed.os.projects[0], arch, assetsDir: dir }
  return { plan: () => planRustKernel(args), gen: () => generateRustKernel({ ...args, year: 2026 }) }
}

for (const arch of ['aarch64', 'riscv64']) {
  test(`${arch}: a filesystem generates fs.rs and the archive, started after the heap`, () => {
    const g = bareAssets(arch, FS_RAM).gen()
    assert.equal(g.ok, true, JSON.stringify(g.errors))
    assert.ok(g.files.includes('src/fs.rs') && g.files.includes('initrd.tar'))
    assert.match(text(g, 'src/main.rs'), /mod heap;[\s\S]*mod fs;/)
    const boot = text(g, 'src/boot.rs')
    assert.ok(boot.indexOf('crate::heap::init()') < boot.indexOf('crate::fs::init()') && boot.indexOf('crate::fs::init()') < boot.indexOf('crate::kernel_main()'))
    assert.match(boot, /kprintln!\("fs: \{\}", message\);/)
    assert.match(text(g, 'src/fs.rs'), /include_bytes!\("\.\.\/initrd\.tar"\)/)
    assert.ok(!/asm!|0x3F8|multiboot/i.test(text(g, 'src/fs.rs')), 'the filesystem code has no processor in it')
    const tar = (g.contents as Map<string, any>).get('initrd.tar')
    assert.ok(tar.binary && Buffer.isBuffer(tar.text) && tar.text.length % 512 === 0)
  })

  test(`${arch}: a filesystem needs what it uses and refuses what it cannot do`, () => {
    const noHeap = bareAssets(arch, FS_RAM, undefined, 'physical: bitmap\n').plan()
    assert.ok(noHeap.errors.some((e: string) => /heap/.test(e)), JSON.stringify(noHeap.errors))
    const tarOnly = bareAssets(arch, FS_TAR, undefined, 'physical: bitmap\n').plan()
    assert.deepEqual(tarOnly.errors, [])
    const clash = bareAssets(arch, FS_TAR + sourceBlock('rs', 'fs', 'part: lib\n', 'pub fn x() {}'), undefined, 'physical: bitmap\n').plan()
    assert.ok(clash.errors.some((e: string) => e.includes('the module "fs"')))
  })

  test(`${arch}: the shell is generated with this processor's wait and no keyboard`, () => {
    const withTimer = bareAssets(arch, FS_RAM + '/* @arkzen:os:shell\nhistory: true\nline_edit: true\nbuiltins: [help, echo, history, uptime, mem, pwd, cd, ls, cat, write, shutdown]\n*/\n').gen()
    assert.equal(withTimer.ok, true, JSON.stringify(withTimer.errors))
    const rs = text(withTimer, 'src/shell.rs')
    const wait = rs.match(/fn wait\(\) \{\n([\s\S]*?)\n\}\n/)![1]
    assert.match(wait, arch === 'aarch64' ? /"msr daifclr, #2", "wfi"/ : /"csrsi sstatus, 2", "wfi"/)
    assert.ok(!/"sti"|"hlt"/.test(rs), 'nothing from x86')
    assert.ok(!/pub fn on_key|crate::keyboard|crate::vga/.test(rs))
    assert.match(rs, /crate::serial::try_read_byte\(\)/)
    assert.match(rs, /crate::time::millis\(\)/)
    assert.match(rs, /ticks at 250 Hz/)
    assert.match(rs, /crate::platform::exit_qemu\(crate::platform::QemuExit::Success\)/)
    assert.ok(!/crate::vga::clear/.test(rs))
    assert.match(withTimer.notes.join('\n'), /no keyboard driver is declared, so the shell reads the serial port only/)
    assert.match(text(withTimer, 'src/main.rs'), /mod fs;\nmod shell;/)
    const sched = bareAssets(arch, FS_TAR + SCHED_PRE + '/* @arkzen:os:shell\nbuiltins: [help, echo]\n*/\n', undefined, 'physical: bitmap\n').gen()
    assert.equal(sched.ok, true, JSON.stringify(sched.errors))
    const w = text(sched, 'src/shell.rs').match(/fn wait\(\) \{\n([\s\S]*?)\n\}\n/)![1]
    assert.ok(w.indexOf('yield_now') < w.indexOf('wfi'), 'a yield, then sleep until the next interrupt')
  })

  test(`${arch}: shell builtins need what they use, here as on x86_64`, () => {
    const cases: [string, string][] = [['builtins: [ls]\n', 'needs an os:fs block'], ['builtins: [mkdir]\n', 'needs an os:fs ramfs mount'], ['builtins: [history]\n', 'needs history: true'], ['builtins: [run]\n', 'needs os:userland programs'], ['builtins: [nothing]\n', 'is not a built-in command']]
    for (const [body, needle] of cases) {
      const p = bareAssets(arch, `/* @arkzen:os:shell\n${body}*/\n`).plan()
      assert.ok(p.errors.some((e: string) => e.includes(needle)), `${needle}: ${JSON.stringify(p.errors)}`)
    }
    const clash = bareAssets(arch, '/* @arkzen:os:shell\nbuiltins: [help]\n*/\n' + sourceBlock('rs', 'shell', 'part: lib\n', 'pub fn x() {}')).plan()
    assert.ok(clash.errors.some((e: string) => e.includes('the module "shell"')))
    const uptime = bareAssets(arch, '/* @arkzen:os:shell\nbuiltins: [uptime]\n*/\n').plan()
    assert.deepEqual(uptime.errors, [], 'the timer of the default test kernel is enough')
    const custom = bareAssets(arch, '/* @arkzen:os:shell\nbuiltins: [help, mine]\n*/\n' + sourceBlock('rs', 'mine', 'part: kernel\n', 'pub fn shell_mine(_args: &[&str]) -> i32 { 0 }')).gen()
    assert.equal(custom.ok, true, JSON.stringify(custom.errors))
    assert.match(text(custom, 'src/shell.rs'), /"mine" => crate::mine::shell_mine\(args\),/)
  })
}

test('x86_64: the shell wait is still sti and hlt', () => {
  const rs = text(generate(shellKernel('', { interrupts: IRQ })), 'src/shell.rs')
  assert.match(rs, /"sti", "hlt"/)
})

// ── Step 5, part 5: page tables on aarch64 and riscv64 ─────────────────────────────

for (const arch of ['aarch64', 'riscv64']) {
  const PAGED = 'physical: bitmap\nguard_pages: true\nheap:\n  initial_size: 64K\n'
  test(`${arch}: guard_pages generates paging.rs, the guard page in the linker script and the boot step`, () => {
    const g = sysGen(arch, PAGED, '')
    assert.equal(g.ok, true, JSON.stringify(g.errors))
    assert.ok(g.files.includes('src/paging.rs'))
    const paging = text(g, 'src/paging.rs')
    for (const fn of ['pub fn init', 'pub fn translate', 'pub fn map_page', 'pub fn unmap_page', 'pub fn stack_guard', 'pub fn enabled']) assert.ok(paging.includes(fn), fn)
    assert.match(paging, /unmap_page\(addr_of!\(boot_stack_guard\) as u64\)\?;/)
    assert.match(paging, /unmap_page\(crate::heap::end_guard\(\)\)\?;/)
    assert.match(text(g, 'linker.ld'), /\.stack_guard \(NOLOAD\) : ALIGN\(4096\) \{\n {8}boot_stack_guard = \.;\n {8}\. \+= 4096;/)
    assert.match(text(g, 'linker.ld'), /\.stack \(NOLOAD\) : ALIGN\(4096\)/)
    assert.match(text(g, 'src/main.rs'), /mod heap;\nmod paging;/)
    const boot = text(g, 'src/boot.rs')
    assert.ok(boot.indexOf('crate::heap::init()') < boot.indexOf('crate::paging::init()'), 'paging starts after the heap')
    assert.match(boot, /paging: \{\}/)
    // the heap guard frame is kept away from the frame allocator
    assert.match(text(g, 'src/memory.rs'), /reserved\.add\(heap_start, heap_end \+ FRAME_SIZE\);/)
    assert.ok(!/pluffy|arkzen|mizumi/i.test(paging))
  })

  test(`${arch}: paging without guard pages turns the MMU on and generates no guard code`, () => {
    const g = sysGen(arch, 'physical: bitmap\npaging:\n  kernel_mapping: identity\nheap:\n  initial_size: 64K\n', '')
    assert.equal(g.ok, true, JSON.stringify(g.errors))
    const paging = text(g, 'src/paging.rs')
    assert.ok(!/boot_stack_guard|stack_guard|end_guard/.test(paging))
    assert.ok(!/stack_guard/.test(text(g, 'linker.ld')))
    assert.match(text(g, 'linker.ld'), /\.stack \(NOLOAD\) : ALIGN\(16\)/)
    assert.match(text(g, 'src/memory.rs'), /reserved\.add\(heap_start, heap_end\);/)
  })

  test(`${arch}: without paging or guard pages nothing about page tables is generated`, () => {
    const g = sysGen(arch, undefined, '')
    assert.ok(!g.files.includes('src/paging.rs'))
    assert.ok(!/paging/.test(text(g, 'src/main.rs')) && !/paging/.test(text(g, 'src/boot.rs')) && !/stack_guard/.test(text(g, 'linker.ld')))
  })

  test(`${arch}: a kernel without a heap still gets a stack guard, and no heap guard`, () => {
    const g = sysGen(arch, 'physical: bitmap\nguard_pages: true\n', '')
    assert.equal(g.ok, true, JSON.stringify(g.errors))
    assert.ok(!/end_guard/.test(text(g, 'src/paging.rs')))
    assert.match(text(g, 'src/paging.rs'), /unmap_page\(addr_of!\(boot_stack_guard\) as u64\)/)
  })

  test(`${arch}: the paging module is a reserved name, and what paging cannot do yet is refused with the reason`, () => {
    const named = (n: string) => `/* @arkzen:os:source:rs:${n}\npart: kernel\nmodule: ${n}\n*/\npub fn x() {}\n/* @arkzen:os:source:rs:${n}:end */\n`
    assert.ok(sysPlan(arch, PAGED, '', named('paging')).errors.some((e: string) => e.includes('the module "paging"')), JSON.stringify(sysPlan(arch, PAGED, '', named('paging')).errors))
    assert.deepEqual(sysPlan(arch, 'physical: bitmap\n', '', named('paging')).errors, [], 'the name is free without paging')
    const bad: [string, string][] = [
      ['physical: bitmap\npaging:\n  kernel_mapping: sideways\n', 'kernel_mapping: sideways is not generated'],
      ['physical: bitmap\npaging:\n  levels: 5\n', 'paging.levels 5 is not supported'],
      ['physical: bitmap\npaging:\n  levels: 4\n', arch === 'aarch64' ? '39 bit' : 'Sv39'],
    ]
    for (const [memory, needle] of bad) assert.ok(sysPlan(arch, memory, '').errors.some((e: string) => e.includes(needle)), needle)
    const note = sysPlan(arch, 'physical: bitmap\npaging:\n  huge_pages: false\n', '').notes
    assert.ok(note.some((n: string) => n.includes('huge_pages: false is not applied')), JSON.stringify(note))
  })

  test(`${arch}: the serial port must sit in the device window the page tables map`, () => {
    const serial = (base: string) => `/* @arkzen:os:driver:serial\nclass: serial\nbus: platform\nmmio:\n  base: ${base}\n  size: 0x100\nmodel: polling\nexposes: serial\n*/\n`
    const inside = arch === 'aarch64' ? '0x09000000' : '0x10000000'
    const outside = arch === 'aarch64' ? '0x40001000' : '0x90000000'
    assert.deepEqual(sysPlan(arch, PAGED, '', serial(inside)).errors, [])
    const errors = sysPlan(arch, PAGED, '', serial(outside)).errors
    assert.ok(errors.some((e: string) => e.includes('is outside the device window')), JSON.stringify(errors))
    // without page tables the same address is not this module's business
    assert.ok(!sysPlan(arch, 'physical: bitmap\n', '', serial(outside)).errors.some((e: string) => e.includes('device window')))
  })

  test(`${arch}: the generated page tables name only what they need (the architecture's own registers)`, () => {
    const paging = text(sysGen(arch, PAGED, ''), 'src/paging.rs')
    const regs = arch === 'aarch64' ? ['ttbr0_el1', 'tcr_el1', 'mair_el1', 'sctlr_el1'] : ['satp', 'sfence.vma']
    for (const r of regs) assert.ok(paging.includes(r), r)
    if (arch === 'aarch64') assert.match(paging, /25 \| 1 << 8/)
    else assert.match(paging, /8u64 << 60/)
  })
}


// ── Step 5, part 6: os:syscall and os:userland on aarch64 and riscv64 ────────────────────────────────
const USER_BLOCKS = (extra = '') => `/* @arkzen:os:scheduler\npolicy: round_robin\npreemptive: true\ntick_hz: 250\nmax_tasks: 8\n*/\n`
  + `/* @arkzen:os:syscall:exit\nnumber: 2\nargs:\n  - name: code\n    type: i64\nreturns: never\nhandler: syscalls::sys_exit\n*/\n`
  + `/* @arkzen:os:syscall:write\nnumber: 1\nargs:\n  - name: fd\n    type: u64\n  - name: buf\n    type: ptr\n  - name: len\n    type: u64\nreturns: i64\nerrors: [EFAULT]\nhandler: syscalls::sys_write\n*/\n`
  + `/* @arkzen:os:userland:hello\nlanguage: rs\nentry: main\nlibc: none\n*/\n`
  + sourceBlock('rs', 'syscalls', 'part: kernel\n', 'pub fn sys_exit(code: i64) -> ! { crate::userland::finish(code) }\npub fn sys_write(fd: u64, buf: usize, len: u64) -> i64 { 0 }')
  + sourceBlock('rs', 'hello', 'part: user\n', '#[no_mangle]\npub extern "C" fn main() -> i64 { sys::write(1, core::ptr::null(), 0); 0 }')
  + extra
const userSrc = (arch: string, memory = 'physical: bitmap\npaging:\n  kernel_mapping: identity\n', extra = '') =>
  sysKernel(arch, memory, undefined, USER_BLOCKS(extra)).src.replace('kind: kernel\n', 'kind: os\n')
const userPlan = (arch: string, memory?: string, extra = '', edit: (src: string) => string = x => x) => { const { os, meta } = parseOs(edit(userSrc(arch, memory, extra))); return planRustKernel({ os, meta, project: os.projects[0], arch }) }
const userGen = (arch: string, memory?: string, extra = '', edit: (src: string) => string = x => x) => { const { os, meta } = parseOs(edit(userSrc(arch, memory, extra))); return generateRustKernel({ os, meta, project: os.projects[0], arch, year: 2026 }) }

for (const arch of ['aarch64', 'riscv64']) {
  const base = arch === 'aarch64' ? '0x4400_0000' : '0x8400_0000'
  test(`${arch}: os:userland generates the syscall entry, the loader, one crate per program and the build order`, () => {
    const g = userGen(arch)
    assert.equal(g.ok, true, JSON.stringify(g.errors))
    for (const f of ['src/syscall.rs', 'src/userland.rs', 'userland/hello/Cargo.toml', 'userland/hello/linker.ld', 'userland/hello/build.rs', 'userland/hello/src/main.rs', 'userland/hello/src/sys.rs', 'userland/hello/src/rt.rs', 'userland/hello/.cargo/config.toml', 'userland/hello/rust-toolchain.toml']) assert.ok(g.files.includes(f), f)
    const main = text(g, 'src/main.rs')
    assert.match(main, /mod paging;\nmod syscall;\nmod userland;/)
    assert.match(text(g, 'src/boot.rs'), /crate::paging::init\(\)[\s\S]*crate::userland::init\(\)/)
    assert.match(text(g, 'src/userland.rs'), new RegExp(`pub const USER_BASE: u64 = ${base};`))
    assert.match(text(g, 'src/userland.rs'), /include_bytes!\("\.\.\/userland\/hello\.elf"\)/)
    assert.match(text(g, 'userland/hello/linker.ld'), new RegExp(`\\. = 0x${base.replace('0x', '').replace('_', '')} \\+ SIZEOF_HEADERS`))
    const build = text(g, 'build.sh')
    assert.ok(build.indexOf('cd userland/hello') < build.indexOf('cargo build --release\nKERNEL'), 'the programs are built before the kernel')
    assert.match(text(g, '.gitignore'), /userland\/\*\/target\//)
    // the heap-free kernel still reserves the user region from the frame allocator
    assert.match(text(g, 'src/memory.rs'), /reserved\.add\(crate::userland::USER_BASE, crate::userland::USER_END\);/)
    assert.match(text(g, 'src/paging.rs'), /pub fn allow_user\(start: u64, end: u64\)/)
    assert.match(text(g, 'src/paging.rs'), /pub const USER: u64 = 8;/)
  })

  test(`${arch}: the trap code routes user mode (${arch === 'aarch64' ? 'vector 8 and 9' : 'sscratch, the stack switch and the user trap hook'}) only when there is userland`, () => {
    const boot = text(userGen(arch), 'src/boot.rs')
    const plain = text(sysGen(arch, 'physical: bitmap\npaging:\n  kernel_mapping: identity\n', ''), 'src/boot.rs')
    if (arch === 'aarch64') {
      assert.match(boot, /b {7}sync_lower_entry/)
      assert.ok(!plain.includes('sync_lower_entry'))
    } else {
      for (const needle of ['csrrw   sp, sscratch, sp', 'csrw    sscratch, zero', 'user_trap(frame', 'ld      sp, 256(sp)']) assert.ok(boot.includes(needle), needle)
      for (const needle of ['sscratch', 'user_trap']) assert.ok(!plain.includes(needle), `${needle} is not in a kernel without userland`)
    }
  })

  test(`${arch}: the ABI of the syscall entry and the user side follow the architecture`, () => {
    const g = userGen(arch)
    const sys = text(g, 'userland/hello/src/sys.rs')
    const rt = text(g, 'userland/hello/src/rt.rs')
    if (arch === 'aarch64') {
      assert.ok(text(g, 'src/syscall.rs').includes('number in x8, arguments in x0 to x5, result in x0'))
      assert.ok(sys.includes('"svc #0"') && sys.includes('in("x8")') && sys.includes('inlateout("x0")'))
      assert.ok(rt.includes('svc #0') && rt.includes('mov x8, 2'))
      assert.ok(text(g, 'src/userland.rs').includes('0xB7'))
    } else {
      assert.ok(text(g, 'src/syscall.rs').includes('number in a7, arguments in a0 to a5, result in a0'))
      assert.ok(sys.includes('"ecall"') && sys.includes('in("a7")') && sys.includes('inlateout("a0")'))
      assert.ok(rt.includes('ecall') && rt.includes('li a7, 2'))
      assert.ok(text(g, 'src/userland.rs').includes('0xF3'))
      assert.ok(text(g, 'userland/hello/build.rs').includes('--no-relax'))
    }
    assert.ok(!/syscall\b.*rax|rdi|iretq|sysret/.test(text(g, 'src/userland.rs') + sys + rt), 'nothing from x86')
  })

  test(`${arch}: os:userland is refused with a message when the page tables, the RAM or the blocks are missing`, () => {
    const noPaging = userPlan(arch, 'physical: bitmap\n').errors
    assert.ok(noPaging.some((e: string) => e.includes('os:userland needs page tables')), JSON.stringify(noPaging))
    const small = userPlan(arch, undefined, '', src => src + '/* @arkzen:os:run\nemulator: qemu\nmachine: virt\nram: 64M\n*/\n').errors
    assert.ok(small.some((e: string) => e.includes('needs at least 72 MiB')), JSON.stringify(small))
    const noExit = userPlan(arch, undefined, '', src => src.replace(/\/\* @arkzen:os:syscall:exit[\s\S]*?\*\/\n/, '')).errors
    assert.ok(noExit.some((e: string) => e.includes('exit')), JSON.stringify(noExit))
    assert.deepEqual(userPlan(arch).errors, [])
  })

  test(`${arch}: the names syscall and userland are reserved, and the heap may not overlap the user region`, () => {
    const named = (name: string) => (src: string) => src.replace("sourceBlock", 'x').replace('/* @arkzen:os:source:rs:syscalls\n', `/* @arkzen:os:source:rs:${name}\n`).replace('/* @arkzen:os:source:rs:syscalls:end */', `/* @arkzen:os:source:rs:${name}:end */`)
    const e = userPlan(arch, undefined, '', named('userland')).errors
    assert.ok(e.some((x: string) => x.includes('"userland"')), JSON.stringify(e))
    const g = userGen(arch, 'physical: bitmap\npaging:\n  kernel_mapping: identity\nheap:\n  initial_size: 64K\n')
    assert.equal(g.ok, true, JSON.stringify(g.errors))
    assert.match(text(g, 'src/heap.rs'), /start < crate::userland::USER_END && end > crate::userland::USER_BASE/)
    assert.match(text(g, 'src/memory.rs'), /reserved\.add\(crate::userland::USER_BASE, crate::userland::USER_END\);/)
  })

  test(`${arch}: a kernel without os:userland is generated exactly as before (no user mode code, no syscall module)`, () => {
    const g = sysGen(arch, 'physical: bitmap\npaging:\n  kernel_mapping: identity\n', '')
    assert.ok(!g.files.some((f: string) => f.startsWith('userland/') || f === 'src/userland.rs' || f === 'src/syscall.rs'))
    assert.ok(!text(g, 'build.sh').includes('userland'))
    assert.ok(!text(g, '.gitignore').includes('userland'))
  })
}

// ── Step 5, part 7: W^X for the kernel image on aarch64 and riscv64 ─────────────────────────────────
for (const arch of ['aarch64', 'riscv64']) {
  const paged = 'physical: bitmap\npaging:\n  kernel_mapping: identity\n'
  test(`${arch}: with paging the linker script marks .text and .rodata and paging.rs protects them page by page`, () => {
    const g = sysGen(arch, paged, '')
    assert.equal(g.ok, true, JSON.stringify(g.errors))
    const ld = text(g, 'linker.ld')
    for (const sym of ['__text_start', '__text_end', '__rodata_start', '__rodata_end']) assert.ok(ld.includes(sym), sym)
    const paging = text(g, 'src/paging.rs')
    assert.match(paging, /unsafe fn protect_kernel\(\)/)
    assert.match(paging, /set_range\(addr_of!\(__text_start\) as u64, addr_of!\(__text_end\) as u64, EXECUTABLE\)/)
    assert.match(paging, /set_range\(addr_of!\(__rodata_start\) as u64, addr_of!\(__rodata_end\) as u64, 0\)/)
    assert.match(paging, /pub fn protect\(virt: u64, flags: u64\)/)
    assert.ok(paging.indexOf('protect_kernel()?;') < paging.indexOf(arch === 'aarch64' ? 'msr ttbr0_el1' : 'csrw satp'), 'the permissions are set before the MMU is turned on')
    if (arch === 'aarch64') assert.match(paging, /const RAM: u64 = NORMAL \| NO_EXEC_KERNEL;/)
    else {
      assert.match(paging, /const RAM_LEAF: u64 = V \| R \| W \| A \| D;/)
      assert.match(paging, /slot\.write\(e \| U \| X\);/)
    }
  })

  test(`${arch}: protect() is generated for every paging kernel and the docs no longer say RAM is executable`, () => {
    for (const memory of [paged, paged + 'heap:\n  initial_size: 64K\n', 'physical: freelist\nguard_pages: true\n']) {
      const g = sysGen(arch, memory, '')
      assert.equal(g.ok, true, JSON.stringify(g.errors))
      const paging = text(g, 'src/paging.rs')
      assert.ok(paging.includes('pub fn protect('))
      assert.ok(!/RAM is readable, writable and executable/.test(paging))
    }
  })
}

// ── step 5 part 8: the higher half kernel ────────────────────────────────────────────
for (const arch of ['aarch64', 'riscv64']) {
  const off = arch === 'aarch64' ? '0xFFFF_FF80_0000_0000' : '0xFFFF_FFC0_0000_0000'
  const high = 'physical: bitmap\npaging:\n  kernel_mapping: higher_half\n'
  test(`${arch}: a higher half kernel gets a low .boot section, a high linker layout, early tables and offset aware paging`, () => {
    const g = sysGen(arch, high, '')
    assert.equal(g.ok, true, JSON.stringify(g.errors))
    const ld = text(g, 'linker.ld')
    assert.match(ld, /\.boot : ALIGN\(4096\)/)
    assert.match(ld, /\. = __boot_end \+ 0x/i)
    assert.match(ld, /\.text : AT\(ADDR\(\.text\) - 0x/i)
    const boot = text(g, 'src/boot.rs')
    assert.match(boot, /_start_high:/)
    assert.match(boot, arch === 'aarch64' ? /boot_l1:/ : /boot_root:/)
    assert.match(boot, /wrapping_sub\(0xFFFF_FF/)
    const paging = text(g, 'src/paging.rs')
    assert.ok(paging.includes(`pub const HIGH_OFFSET: u64 = ${off};`), 'the offset is in paging.rs')
    assert.match(paging, /let virt = low\(virt\);/)
    if (arch === 'aarch64') assert.match(paging, /ttbr1_el1/)
    else assert.match(paging, /root\(\)\.add\(256 \+ i\)/)
  })

  test(`${arch}: an identity mapped kernel is unchanged by the higher half support`, () => {
    const g = sysGen(arch, 'physical: bitmap\npaging:\n  kernel_mapping: identity\n', '')
    assert.equal(g.ok, true, JSON.stringify(g.errors))
    assert.ok(!text(g, 'linker.ld').includes('.boot :'))
    assert.ok(!text(g, 'src/boot.rs').includes('_start_high'))
    assert.ok(text(g, 'src/paging.rs').includes('pub const HIGH_OFFSET: u64 = 0;'))
  })

  test(`${arch}: os:boot higher_half agrees with kernel_mapping, and needs page tables`, () => {
    const boot = (v: string) => v
    const g = (memory: string, v: string) => {
      const { src } = sysKernel(arch, memory, '')
      assert.ok(src.includes('loader: custom\n'), 'the helper has an os:boot block')
      const { os, meta } = parseOs(src.replace('loader: custom\n', `loader: custom\nhigher_half: ${v}\n`))
      return planRustKernel({ os, meta, project: os.projects[0], arch })
    }
    assert.deepEqual(g(high, boot('true')).errors, [], 'both ask for it')
    assert.ok(g('physical: bitmap\npaging:\n  kernel_mapping: identity\n', boot('true')).errors.some((e: string) => e.includes('contradicts')))
    assert.ok(g(high, boot('false')).errors.some((e: string) => e.includes('contradicts')))
    assert.ok(g('physical: bitmap\n', boot('true')).errors.some((e: string) => e.includes('needs page tables')))
    assert.deepEqual(g('physical: bitmap\nguard_pages: true\n', boot('true')).errors, [], 'guard pages turn paging on, so higher_half: true is enough')
  })
}

// ── step 6 part 1: bootapp, unikernel and bootloader ─────────────────────────────────
for (const arch of ['x86_64', 'aarch64', 'riscv64']) {
  for (const kind of ['bootapp', 'unikernel']) {
    const src = (entry: string) => bare(arch).replace('kind: kernel', `kind: ${kind}`).replace(/#\[no_mangle\]\s*pub extern "C" fn kernel_main\(\) -> ! \{[^\n]*\}/, () => entry)
    const plan = (text: string) => { const { os, meta } = parseOs(text); return planRustKernel({ os, meta, project: os.projects[0], arch }) }
    test(`${arch}: kind: ${kind} is built like a kernel whose entry is app_main`, () => {
      const base = bare(arch)
      assert.ok(base.includes('kind: kernel'))
      const doc = src('pub fn app_main() { kprintln!("hi"); }')
      assert.ok(doc.includes(`kind: ${kind}`) && doc.includes('fn app_main'), 'the helper replaced the entry')
      const p = plan(doc)
      assert.deepEqual(p.errors, [], JSON.stringify(p.errors))
      assert.equal(p.plan.app, true)
      const { os, meta } = parseOs(doc)
      const g = generateRustKernel({ os, meta, project: os.projects[0], arch, year: 2026 })
      assert.equal(g.ok, true, JSON.stringify(g.errors))
      const main = text(g, 'src/main.rs')
      assert.match(main, /pub extern "C" fn kernel_main\(\) -> !/)
      assert.match(main, /app_main\(\);/)
      assert.match(text(g, 'README.md'), /app_main/)
    })

    test(`${arch}: kind: ${kind} needs fn app_main, and kernel_main alone is refused`, () => {
      const p = plan(src('#[no_mangle]\npub extern "C" fn kernel_main() -> ! { loop {} }'))
      assert.ok(p.errors.some((e: string) => e.includes('must define fn app_main()')), JSON.stringify(p.errors))
    })
  }
}

test('a kernel still needs kernel_main (and says so), and an unknown kind is refused with the kinds that are built', () => {
  for (const arch of ['x86_64', 'aarch64']) {
    const { os, meta } = parseOs(bare(arch).replace('pub extern "C" fn kernel_main', 'pub extern "C" fn something_else'))
    const p = planRustKernel({ os, meta, project: os.projects[0], arch })
    assert.ok(p.errors.some((e: string) => e.includes('must define fn kernel_main()')), arch)
    const { os: o2, meta: m2 } = parseOs(bare(arch).replace('kind: kernel', 'kind: desktop'))
    assert.ok(planRustKernel({ os: o2, meta: m2, project: o2.projects[0], arch }).errors.some((e: string) => e.includes('bootapp and unikernel')), arch)
  }
})

const bootloaderSrc = (changes: Record<string, string> = {}) => {
  let s = fs.readFileSync(path.join(path.resolve(import.meta.dirname, '../../../tatemonos/os-x86-bootloader'), 'core.tsx'), 'utf-8')
  for (const [from, to] of Object.entries(changes)) { assert.ok(s.includes(from), from); s = s.replace(from, to) }
  return s
}
const blPlan = (s: string, arch = 'x86_64') => { const { os, meta } = parseOs(s); return planBootloader({ os, meta, project: os.projects[0], arch }) }

test('bootloader: the planner accepts the fixture and generates the boot sector files', () => {
  const p = blPlan(bootloaderSrc())
  assert.deepEqual(p.errors, [], JSON.stringify(p.errors))
  const { os, meta } = parseOs(bootloaderSrc())
  const g = generateBootloader({ os, meta, project: os.projects[0], arch: 'x86_64', year: 2026 })
  assert.equal(g.ok, true, JSON.stringify(g.errors))
  assert.deepEqual(g.files, ['.gitignore', 'LICENSE', 'README.md', 'build.sh', 'run.sh', 'src/boot.asm', 'src/lib.asm', 'src/stage1.asm', 'src/stage2.asm'].sort())
  const boot = text(g, 'src/boot.asm')
  assert.match(boot, /org 0x7C00/)
  assert.match(boot, /dw\s+0xAA55/)
  assert.match(boot, /stage2_sectors equ/)
  assert.match(text(g, 'src/lib.asm'), /load_stage2:/)
  assert.match(text(g, 'build.sh'), /nasm -f bin/)
  assert.match(text(g, 'run.sh'), /-drive format=raw,file=images\/stage-x86_64\.img/)
})

test('bootloader: what is not generated, and what is wrong, is refused with the reason', () => {
  const cases: [string, Record<string, string>, string, string?][] = [
    ['arch', {}, 'kind: bootloader is not generated for aarch64', 'aarch64'],
    ['uefi', { 'firmware: bios': 'firmware: uefi' }, 'firmware: uefi is not generated for a bootloader'],
    ['loader', { 'loader: custom': 'loader: grub' }, 'does not apply to a bootloader'],
    ['language', { 'language: asm': 'language: rs' }, 'written in assembly'],
    ['no entry', { 'entry: true\n*/\n; Stage 1': '*/\n; Stage 1' }, 'exactly one @arkzen:os:source:asm'],
    ['org', { '; Stage 1: the boot sector.': 'org 0x7C00\n; Stage 1: the boot sector.' }, 'sets org'],
    ['include', { '; Stage 1: the boot sector.': '%include "x.asm"\n; Stage 1: the boot sector.' }, 'uses %include or incbin'],
  ]
  for (const [name, changes, needle, arch] of cases) {
    const p = blPlan(bootloaderSrc(changes), arch ?? 'x86_64')
    assert.ok(p.errors.some((e: string) => e.includes(needle)), `${name}: ${needle} in ${JSON.stringify(p.errors)}`)
  }
})

// ── firmware (step 7, part 1) ──
import { planFirmware, BOARDS, findBoard, readElf32 } from '../rs/firmware.js'
const fwSrc = (changes: Record<string, string> = {}, board = 'lm3s6965') => {
  let s = fs.readFileSync(path.join(path.resolve(import.meta.dirname, '../../../tatemonos'), `os-firmware-${board}`, 'core.tsx'), 'utf-8')
  for (const [a, b] of Object.entries(changes)) { assert.ok(s.includes(a), a); s = s.replace(a, b) }
  return s
}
const fwPlan = (s: string, arch = 'arm-cortex-m') => { const { os, meta } = parseOs(s); return planFirmware({ os, meta, project: os.projects[0], arch }) }

test('firmware: the board table has a memory map, a triple and a vector table size for every board', () => {
  assert.ok(Object.keys(BOARDS).length >= 5)
  for (const [name, b] of Object.entries(BOARDS) as [string, any][]) {
    assert.ok(b.flash.size > 0 && b.ram.size > 0, name)
    assert.match(b.triple, /^thumbv(6|7)/, name)
    assert.equal(findBoard(name, undefined)?.board, b, name)
  }
})

test('firmware: the fixtures plan without errors', () => {
  for (const f of ['lm3s6965', 'mps2', 'microbit', 'stm32f103', 'nrf52840']) assert.deepEqual(fwPlan(fwSrc({}, f)).errors, [], f)
})

test('firmware: what is not generated, and what is wrong, is refused with the reason', () => {
  const cases: [string, Record<string, string>, string, string?][] = [
    ['arch', {}, 'kind: firmware is built for arm-cortex-m', 'x86_64'],
    ['unknown board', { 'name: qemu-lm3s6965evb': 'name: made-up-board' }, 'is not a board Pluffy knows'],
    ['runtime', { 'runtime: bare': 'runtime: embassy' }, 'runtime: embassy is not generated'],
    ['no main', { 'fn main': 'fn start_here' }, 'fn main'],
  ]
  for (const [name, changes, needle, arch] of cases) {
    let p
    try { p = fwPlan(fwSrc(changes), arch ?? 'arm-cortex-m') } catch (e: any) { assert.fail(`${name}: ${e.message}`) }
    assert.ok(p.errors.some((e: string) => e.includes(needle)), `${name}: ${needle} in ${JSON.stringify(p.errors)}`)
  }
})

// ── distro (step 8, part 1): configuration for Buildroot, debootstrap and NixOS ──
import { exportOs } from '../export.js'
import { planDistro, checkDistro } from '../distro/distro.js'
const TAT = path.resolve(import.meta.dirname, '../../../tatemonos')
let distroN = 0
const distroOut = () => path.join(tmpRoot, `distro-out-${distroN++}`)
const distroSrc = (name: string, changes: Record<string, string> = {}) => {
  let s = fs.readFileSync(path.join(TAT, name, 'core.tsx'), 'utf-8')
  for (const [a, b] of Object.entries(changes)) { assert.ok(s.includes(a), a); s = s.replace(a, b) }
  return s
}
const distroExport = async (src: string, arch?: string, assets?: string) => {
  const { dir } = writeTatemono(src)
  if (assets) fs.cpSync(path.join(TAT, assets, 'assets'), path.join(dir, 'assets'), { recursive: true })
  const report = await exportOs(dir, { outRoot: distroOut(), build: false, arch })
  return report.projects[0] ?? { status: 'NONE', errors: report.errors, notes: [], files: [] }
}

test('distro: the three fixtures are written and their configuration passes the checks', async () => {
  for (const [name, builder] of [['os-kiosk-distro', 'buildroot'], ['os-distro-debian', 'debootstrap'], ['os-distro-nixos', 'nixos']] as const) {
    const p: any = await distroExport(distroSrc(name))
    assert.equal(p.status, 'GENERATED', `${name}: ${JSON.stringify(p.errors)}`)
    assert.ok(p.files.some((f: string) => f.startsWith(`${builder}/`)), name)
    assert.ok(p.notes.some((n: string) => n.startsWith('checked:')), name)
    assert.ok(p.skipped.some((s: any) => /not built/.test(s.reason)), 'the image is never claimed')
    if (name === 'os-kiosk-distro') assert.match(fs.readFileSync(path.join(p.dir, 'buildroot', 'configs', 'kiosk_x86_64_defconfig'), 'utf-8'), /BR2_TOOLCHAIN_BUILDROOT_MUSL=y/)
  }
})

test('distro: the Buildroot external tree has the defconfig, locked accounts, the overlay and the kernel fragment', async () => {
  const p: any = await distroExport(distroSrc('os-distro-appliance'), undefined, 'os-distro-appliance')
  assert.equal(p.status, 'GENERATED', JSON.stringify(p.errors))
  const read = (rel: string) => fs.readFileSync(path.join(p.dir, 'buildroot', rel), 'utf-8')
  const cfg = read('configs/appliance_aarch64_defconfig')
  for (const line of ['BR2_aarch64=y', 'BR2_INIT_SYSTEMD=y', 'BR2_PACKAGE_DROPBEAR=y', 'BR2_PACKAGE_HTOP=y', 'BR2_TARGET_ROOTFS_CPIO=y', 'BR2_TARGET_ROOTFS_EXT2_4=y']) assert.ok(cfg.split('\n').includes(line), line)
  assert.ok(cfg.split('\n').includes('BR2_TOOLCHAIN_BUILDROOT_GLIBC=y') && !cfg.includes('MUSL'), 'systemd needs glibc')
  assert.match(read('board/appliance/linux-fragments/pluffy-qemu.config'), /CONFIG_CGROUPS=y/)
  assert.match(cfg, /FRAGMENT_FILES=".*pluffy-qemu\.config .*extra\.config"/)
  assert.equal(read('board/appliance/users.txt').trim(), 'operator -1 operator -1 * /home/operator /bin/sh - operator')
  assert.equal(read('board/appliance/overlay/etc/motd'), 'Appliance image. Authorised use only.\n')
  assert.match(read('board/appliance/post-build.sh'), /multi-user\.target\.wants\/dropbear\.service/)
  assert.match(read('build.sh'), /BR2_PACKAGE_DROPBEAR BR2_PACKAGE_HTOP/)
  assert.match(read('run.sh'), /qemu-system-aarch64 -M virt -cpu cortex-a57/)
  assert.equal(read('external.desc').split('\n')[0], 'name: PLUFFY')
  assert.ok((fs.statSync(path.join(p.dir, 'buildroot', 'build.sh')).mode & 0o111) !== 0)
})

test('distro: debootstrap writes a script with the suite, kernel, users and services; NixOS a parseable configuration', async () => {
  const d: any = await distroExport(distroSrc('os-distro-debian'))
  const build = fs.readFileSync(path.join(d.dir, 'debootstrap', 'build.sh'), 'utf-8')
  assert.match(build, /debootstrap --arch=amd64 --variant=minbase --include=linux-image-amd64,.*openssh-server,curl bookworm/)
  assert.match(build, /useradd --create-home --shell \/bin\/bash --password '\*' 'operator'/)
  assert.match(build, /systemctl enable 'ssh'/)
  assert.ok(!/password\s*=\s*[^*]/.test(build))
  const n: any = await distroExport(distroSrc('os-distro-nixos'))
  const nix = fs.readFileSync(path.join(n.dir, 'nixos', 'configuration.nix'), 'utf-8')
  assert.match(nix, /networking\.hostName = "nix-box";/)
  assert.match(nix, /users\.users\."operator" = \{ isNormalUser = true; \};/)
  assert.match(nix, /services\."openssh"\.enable = true;/)
  assert.match(nix, /with pkgs; \[ htop git \]/)
})

test('distro: what is not generated, and what is wrong, is refused with the reason', async () => {
  const cases: [string, string, Record<string, string>, string, string?][] = [
    ['alpine init', 'os-distro-alpine', { 'hostname: alpine-box': 'hostname: alpine-box\ninit: systemd' }, 'uses OpenRC'],
    ['alpine release', 'os-distro-alpine', { 'base: v3.21': 'base: stable' }, 'must be an Alpine release'],
    ['yocto overlay', 'os-distro-yocto', { 'hostname: yocto-box': 'hostname: yocto-box\noverlay: [etc/x]' }, 'overlay is not generated for yocto'],
    ['yocto init', 'os-distro-yocto', { 'init: systemd': 'init: openrc' }, 'is not generated for Yocto'],
    ['iso on aarch64', 'os-distro-iso', {}, 'iso is generated for x86_64 only', 'aarch64'],
    ['init custom', 'os-kiosk-distro', { 'init: busybox': 'init: custom' }, 'init: custom is not generated for Buildroot'],
    ['openrc on debootstrap', 'os-distro-debian', { 'init: systemd': 'init: openrc' }, 'uses systemd'],
    ['format iso on yocto', 'os-distro-yocto', { 'formats: [raw]': 'formats: [iso]' }, 'format iso is not generated for yocto'],
    ['initramfs on nixos', 'os-distro-nixos', { 'formats: [raw]': 'formats: [initramfs]' }, 'format initramfs is not generated for nixos'],
    ['bad package', 'os-kiosk-distro', { 'packages: [busybox, dropbear]': 'packages: [busybox, Drop_Bear]' }, 'is not a Buildroot package name'],
    ['bad suite', 'os-distro-debian', { 'base: bookworm': 'base: "bad suite"' }, 'must be a Debian suite name'],
    ['x86 32 bit', 'os-kiosk-distro', {}, 'kind: distro is generated for x86_64, aarch64, riscv64', 'arm-cortex-m'],
    ['missing overlay', 'os-kiosk-distro', { 'hostname: kiosk': 'hostname: kiosk\noverlay: [etc/missing]' }, 'was not found under assets/'],
    ['fragments on nixos', 'os-distro-nixos', { 'hostname: nix-box': 'hostname: nix-box\nkernel_fragments: [k.config]' }, 'kernel_fragments apply to Buildroot'],
  ]
  for (const [name, fixtureName, changes, needle, arch] of cases) {
    const p: any = await distroExport(distroSrc(fixtureName, changes), arch)
    const all = JSON.stringify(p.errors)
    assert.ok(all.includes(needle), `${name}: ${needle} in ${all}`)
    assert.notEqual(p.status, 'GENERATED', name)
  }
})

test('distro: Alpine writes a profile and apkovl, Yocto a kas file; both are checked, neither claimed built', async () => {
  const a: any = await distroExport(distroSrc('os-distro-alpine'))
  assert.equal(a.status, 'GENERATED', JSON.stringify(a.errors))
  for (const f of ['alpine/mkimg.alpine_box.sh', 'alpine/genapkovl-alpine_box.sh', 'alpine/build.sh', 'alpine/run.sh']) assert.ok(a.files.includes(f), f)
  const prof = fs.readFileSync(path.join(a.dir, 'alpine', 'mkimg.alpine_box.sh'), 'utf-8')
  assert.match(prof, /profile_alpine_box\(\)/); assert.match(prof, /htop curl openssh/)
  const ovl = fs.readFileSync(path.join(a.dir, 'alpine', 'genapkovl-alpine_box.sh'), 'utf-8')
  assert.match(ovl, /rc_add 'sshd' default/); assert.match(ovl, /adduser -D/); assert.doesNotMatch(ovl, /passwd/)
  const y: any = await distroExport(distroSrc('os-distro-yocto'))
  assert.equal(y.status, 'GENERATED', JSON.stringify(y.errors))
  const kas = fs.readFileSync(path.join(y.dir, 'yocto', 'kas.yml'), 'utf-8')
  assert.match(kas, /machine: qemux86-64/); assert.match(kas, /INIT_MANAGER = "systemd"/); assert.match(kas, /useradd -p '\*' operator;/)
  for (const r of [a, y]) { assert.ok(r.notes.some((n: string) => n.startsWith('checked:'))); assert.ok(r.skipped.some((s: any) => /not built/.test(s.reason))) }
  const ya: any = await distroExport(distroSrc('os-distro-yocto'), 'aarch64')
  assert.match(fs.readFileSync(path.join(ya.dir, 'yocto', 'kas.yml'), 'utf-8'), /machine: qemuarm64/)
})

test('distro: ISO images for Buildroot and NixOS', async () => {
  const b: any = await distroExport(distroSrc('os-distro-iso'))
  assert.equal(b.status, 'GENERATED', JSON.stringify(b.errors))
  const cfg = fs.readFileSync(path.join(b.dir, 'buildroot', 'configs', 'iso-box_x86_64_defconfig'), 'utf-8')
  for (const sym of ['BR2_TARGET_GRUB2=y', 'BR2_TARGET_GRUB2_I386_PC=y', 'BR2_TARGET_ROOTFS_ISO9660=y', 'BR2_TARGET_ROOTFS_ISO9660_INITRD=y', 'BR2_TARGET_ROOTFS_CPIO=y']) assert.ok(cfg.includes(sym), sym)
  assert.doesNotMatch(cfg, /ROOTFS_EXT2/)
  assert.match(fs.readFileSync(path.join(b.dir, 'buildroot', 'run.sh'), 'utf-8'), /-initrd output\/images\/rootfs.cpio.gz/)
  const n: any = await distroExport(distroSrc('os-distro-nixos', { 'formats: [raw]': 'formats: [raw, iso]' }))
  assert.equal(n.status, 'GENERATED', JSON.stringify(n.errors))
  assert.match(fs.readFileSync(path.join(n.dir, 'nixos', 'iso.nix'), 'utf-8'), /installation-cd-minimal/)
  assert.match(fs.readFileSync(path.join(n.dir, 'nixos', 'build.sh'), 'utf-8'), /config.system.build.isoImage/)
})

test('distro: an overlay file that looks like a secret is refused', async () => {
  const { dir } = writeTatemono(distroSrc('os-kiosk-distro', { 'hostname: kiosk': 'hostname: kiosk\noverlay: [etc/ssh/id_ed25519]' }))
  fs.mkdirSync(path.join(dir, 'assets', 'etc', 'ssh'), { recursive: true })
  fs.writeFileSync(path.join(dir, 'assets', 'etc', 'ssh', 'id_ed25519'), 'x')
  const r = await exportOs(dir, { outRoot: distroOut(), build: false })
  assert.ok(JSON.stringify(r.projects[0]?.errors ?? r.errors).includes('looks like a secret'), JSON.stringify(r.errors))
})

test('distro: checkDistro reports a broken defconfig and a shell syntax error', async () => {
  const p: any = await distroExport(distroSrc('os-kiosk-distro'))
  const cfgFile = path.join(p.dir, 'buildroot', 'configs', 'kiosk_x86_64_defconfig')
  fs.appendFileSync(cfgFile, 'BR2_INIT_BUSYBOX=y\nnot a symbol line\n')
  fs.appendFileSync(path.join(p.dir, 'buildroot', 'run.sh'), 'if then\n')
  const plan = planDistro({ os: parseOs(distroSrc('os-kiosk-distro')).os, meta: undefined, project: parseOs(distroSrc('os-kiosk-distro')).os.projects[0], arch: 'x86_64', assetsDir: undefined }).plan
  const c = checkDistro(p.dir, plan)
  assert.ok(c.errors.some((e: string) => e.includes('sets BR2_INIT_BUSYBOX twice')), JSON.stringify(c.errors))
  assert.ok(c.errors.some((e: string) => e.includes('not SYMBOL=value')), JSON.stringify(c.errors))
  assert.ok(c.errors.some((e: string) => e.includes('run.sh has a shell syntax error')), JSON.stringify(c.errors))
})

// ── host drivers (step 9, part 1): Linux kernel modules ──
import { planLinuxDriver, findKernelBuild } from '../hostdriver/linux.js'
const modSrc = (changes: Record<string, string> = {}) => distroSrc('os-hello-module', changes)
const modExport = async (src: string, extra: object = {}) => {
  const { dir } = writeTatemono(src)
  const report = await exportOs(dir, { outRoot: distroOut(), ...extra })
  return report.projects[0] ?? { status: 'NONE', errors: report.errors, notes: [], files: [] }
}
// A stand-in for a kernel build directory: its Makefile does what Kbuild does at the end, it writes <module>.ko. It tests how
// Pluffy calls make and picks up the file. It is not a kernel and does not compile anything.
const fakeKdir = () => {
  const dir = path.join(tmpRoot, `kdir-${distroN++}`)
  fs.mkdirSync(path.join(dir, 'include'), { recursive: true })
  fs.writeFileSync(path.join(dir, 'Makefile'), 'modules:\n\tgrep -q "^obj-m := " $(M)/Makefile\n\tgrep -q "MODULE_LICENSE" $(M)/*.c\n\tm=$$(sed -n "s/^obj-m := \\(.*\\)\\.o/\\1/p" $(M)/Makefile); echo fake > $(M)/$$m.ko\nclean:\n\ttrue\n')
  return dir
}

test('linux driver: the module project has the sources, a Kbuild Makefile, the parameter header and a build script', async () => {
  const p: any = await modExport(modSrc(), { build: false })
  assert.equal(p.status, 'GENERATED', JSON.stringify(p.errors))
  const read = (rel: string) => fs.readFileSync(path.join(p.dir, rel), 'utf-8')
  const mk = read('Makefile')
  assert.match(mk, /^ifneq \(\$\(KERNELRELEASE\),\)\nobj-m := hello_serial\.o\nhello_serial-objs := hello\.o\nelse/m)
  assert.match(mk, /\t\$\(MAKE\) -C \$\(KDIR\) M=\$\(CURDIR\) modules/)
  assert.match(read('hello.c'), /module_init\(hello_init\)/)
  assert.match(read('pluffy_params.h'), /static int loglevel = 0;\nmodule_param\(loglevel, int, 0444\);/)
  assert.match(read('README.md'), /Pluffy never loads it/)
  assert.ok((fs.statSync(path.join(p.dir, 'build.sh')).mode & 0o111) !== 0)
  assert.ok(!/insmod|rmmod/.test(read('build.sh')), 'the build script never loads the module')
})

test('linux driver: without kernel headers the export is UNVERIFIED and says nothing was compiled', async () => {
  const p: any = await modExport(modSrc(), { kdir: path.join(tmpRoot, 'no-such-kdir') })
  if (findKernelBuild().ok) return // a machine with headers builds for real
  assert.equal(p.status, 'UNVERIFIED')
  assert.ok(p.errors.some((e: string) => /nothing was compiled/.test(e)), JSON.stringify(p.errors))
})

test('linux driver: make is called with KDIR and the .ko is picked up, hashed and never loaded', async () => {
  const p: any = await modExport(modSrc(), { kdir: fakeKdir() })
  assert.equal(p.status, 'BUILT', JSON.stringify(p.errors))
  assert.ok(fs.existsSync(path.join(p.dir, 'images', 'hello_serial.ko')))
  assert.match(fs.readFileSync(path.join(p.dir, 'images', 'hello_serial.ko.sha256'), 'utf-8'), /^[0-9a-f]{64}  hello_serial\.ko\n$/)
  assert.ok(p.skipped.some((x: any) => /not loaded/.test(x.reason)))
  assert.match(p.build.command, /^make KDIR=/)
})

test('linux driver: several C files are linked into one module', async () => {
  const extra = `\n/* @arkzen:os:source:c:util\npart: lib\n*/\nint util_double(int x) { return 2 * x; }\n/* @arkzen:os:source:c:util:end */\n`
  const p: any = await modExport(modSrc() + extra, { build: false })
  assert.equal(p.status, 'GENERATED', JSON.stringify(p.errors))
  assert.match(fs.readFileSync(path.join(p.dir, 'Makefile'), 'utf-8'), /hello_serial-objs := hello\.o util\.o/)
})

test('linux driver: what is not generated, and what is wrong, is refused with the reason', async () => {
  const cases: [string, Record<string, string>, string][] = [
    ['windows needs C', { 'host: linux': 'host: windows', 'module: hello_serial\n': '', 'params: [loglevel]\n': '' }, 'no DriverEntry found'],
    ['macos needs C++', { 'host: linux': 'host: macos', 'module: hello_serial\n': '', 'params: [loglevel]\n': '' }, 'written in C++'],
    ['no init', { 'module_init(hello_init);': '' }, 'no module entry point'],
    ['no license', { 'MODULE_LICENSE("GPL");': '' }, 'no MODULE_LICENSE'],
    ['bad param type', { 'params: [loglevel]': 'params:\n  loglevel: float' }, 'type float is not one of'],
    ['two drivers', { '/* @arkzen:os:source:c:hello\n': '/* @arkzen:os:driver:second\nclass: serial\n*/\n\n/* @arkzen:os:source:c:hello\n' }, 'exactly one @arkzen:os:driver block'],
    ['unsafe path', { 'part: driver\n*/': 'part: driver\npath: ../evil.c\n*/' }, 'must be a relative path inside the project'],
  ]
  for (const [name, changes, needle] of cases) {
    const p: any = await modExport(modSrc(changes), { build: false })
    const all = JSON.stringify(p.errors)
    assert.ok(all.includes(needle), `${name}: ${needle} in ${all}`)
    assert.notEqual(p.status, 'GENERATED', name)
  }
})

test('linux driver: a module that is not GPL compatible, or has a mismatched license, is noted', async () => {
  const p: any = await modExport(modSrc({ 'MODULE_LICENSE("GPL")': 'MODULE_LICENSE("Proprietary")' }), { build: false })
  assert.ok(p.notes.some((n: string) => /not GPL compatible/.test(n)), JSON.stringify(p.notes))
  const q: any = await modExport(modSrc({ 'license: GPL-2.0-only': 'license: MIT' }), { build: false })
  assert.ok(q.notes.some((n: string) => /MODULE_LICENSE\("GPL"\)/.test(n)), JSON.stringify(q.notes))
})

// ── Windows and macOS driver projects: generated and structure checked, never built ──
const hostSrc = (name: string, changes: Record<string, string> = {}) => distroSrc(name, changes)
test('windows driver: INF, project and sources are written and checked, and the result is never BUILT', async () => {
  const p: any = await distroExport(hostSrc('os-driver-windows'), 'host')
  assert.equal(p.status, 'GENERATED', JSON.stringify(p.errors))
  for (const f of ['driver.c', 'hello_win.inf', 'hello_win.vcxproj', 'build.ps1', 'README.md']) assert.ok(p.files.includes(f), f)
  assert.ok(p.notes.some((n: string) => n.startsWith('checked:') && /KMDF/.test(n)))
  assert.ok(p.skipped.some((s: any) => /needs Windows/.test(s.reason)))
  assert.match(fs.readFileSync(path.join(p.dir, 'hello_win.inf'), 'utf-8'), /KmdfService = hello_win, hello_win_wdfsect/)
  assert.match(fs.readFileSync(path.join(p.dir, 'hello_win.vcxproj'), 'utf-8'), /<DriverType>KMDF<\/DriverType>/)
  assert.equal(fs.readFileSync(path.join(p.dir, 'driver.c'), 'utf-8').includes('WdfDriverCreate'), true)
  for (const [name, changes, needle] of [
    ['no entry', { 'NTSTATUS DriverEntry(': 'NTSTATUS Entry(' }, 'no DriverEntry found'],
    ['no headers', { '#include <ntddk.h>\n#include <wdf.h>\n': '' }, 'no #include of ntddk.h'],
    ['bad inf', { 'inf: hello_win': 'inf: "bad name"' }, 'must be a file name without extension'],
  ] as const) {
    const q: any = await distroExport(hostSrc('os-driver-windows', changes), 'host')
    assert.ok(JSON.stringify(q.errors).includes(needle), `${name}: ${JSON.stringify(q.errors)}`)
    assert.notEqual(q.status, 'GENERATED')
  }
})

test('macos driver: Info.plist, entitlements and XcodeGen project are written and checked, and the result is never BUILT', async () => {
  const p: any = await distroExport(hostSrc('os-driver-macos'), 'host')
  assert.equal(p.status, 'GENERATED', JSON.stringify(p.errors))
  for (const f of ['Info.plist', 'hello_dext.entitlements', 'project.yml', 'build.sh', 'Sources/HelloDriver.iig', 'Sources/HelloDriver.cpp']) assert.ok(p.files.includes(f), f)
  assert.ok(p.skipped.some((s: any) => /needs macOS and Xcode/.test(s.reason)))
  const ent = fs.readFileSync(path.join(p.dir, 'hello_dext.entitlements'), 'utf-8')
  assert.match(ent, /com\.apple\.developer\.driverkit\.transport\.usb/); assert.match(ent, /allow-any-userclient-access/)
  assert.match(fs.readFileSync(path.join(p.dir, 'Info.plist'), 'utf-8'), /<key>IOProviderClass<\/key>\n\s+<string>IOUSBHostDevice<\/string>/)
  assert.match(fs.readFileSync(path.join(p.dir, 'project.yml'), 'utf-8'), /type: driver-extension/)
  for (const [name, changes, needle] of [
    ['bad entitlement', { 'com.apple.developer.driverkit.allow-any-userclient-access': 'not-an-entitlement' }, 'is not an Apple entitlement name'],
    ['no class', { 'class HelloDriver : public IOService': 'class HelloDriver' }, 'no class derived from IOService'],
  ] as const) {
    const q: any = await distroExport(hostSrc('os-driver-macos', changes), 'host')
    assert.ok(JSON.stringify(q.errors).includes(needle), `${name}: ${JSON.stringify(q.errors)}`)
    assert.notEqual(q.status, 'GENERATED')
  }
})

// ── UEFI application (firmware: uefi): generation and refusals; the boot test is in os-boot.integration.test.ts ──
test('uefi app: the crate, the entry point, the console and the scripts are written', async () => {
  const p: any = await distroExport(distroSrc('os-x86-uefi'), 'x86_64')
  assert.equal(p.status, 'GENERATED', JSON.stringify(p.errors))
  for (const f of ['Cargo.toml', '.cargo/config.toml', 'rust-toolchain.toml', 'src/main.rs', 'src/rt.rs', 'src/app.rs', 'build.sh', 'run.sh', 'README.md']) assert.ok(p.files.includes(f), f)
  assert.match(fs.readFileSync(path.join(p.dir, '.cargo', 'config.toml'), 'utf-8'), /target = "x86_64-unknown-uefi"/)
  assert.match(fs.readFileSync(path.join(p.dir, 'src', 'main.rs'), 'utf-8'), /extern "efiapi" fn efi_main/)
  assert.match(fs.readFileSync(path.join(p.dir, 'src', 'main.rs'), 'utf-8'), /kprintln!\("tiny uefi 0\.1\.0"\)/)
  assert.match(fs.readFileSync(path.join(p.dir, 'run.sh'), 'utf-8'), /if=pflash/)
  assert.ok(!p.images.length, 'nothing is claimed built when build is off')
})

test('uefi app: what is wrong is refused with the reason', async () => {
  const cases: [string, Record<string, string>, string, string?][] = [
    ['no app_main', { 'pub fn app_main()': 'pub fn other()' }, 'must define pub fn app_main()'],
    ['not rust', { 'language: rs': 'language: c' }, 'written in Rust'],
    ['loader grub', { 'loader: none': 'loader: grub' }, 'does not apply to a UEFI application'],
    ['crate attribute', { 'fn is_prime': '#![no_std]\nfn is_prime' }, 'crate attribute'],
  ]
  for (const [name, changes, needle, arch] of cases) {
    const p: any = await distroExport(distroSrc('os-x86-uefi', changes), arch)
    assert.ok(JSON.stringify(p.errors).includes(needle), `${name}: ${needle} in ${JSON.stringify(p.errors)}`)
    assert.notEqual(p.status, 'GENERATED', name)
  }
})

test('uefi app: aarch64 uses the aarch64 target, the BOOTAA64 file name and a firmware shutdown', async () => {
  const p: any = await distroExport(distroSrc('os-aarch64-uefi'), 'aarch64')
  assert.equal(p.status, 'GENERATED', JSON.stringify(p.errors))
  assert.match(fs.readFileSync(path.join(p.dir, '.cargo', 'config.toml'), 'utf-8'), /target = "aarch64-unknown-uefi"/)
  assert.match(fs.readFileSync(path.join(p.dir, 'build.sh'), 'utf-8'), /BOOTAA64\.EFI/)
  assert.match(fs.readFileSync(path.join(p.dir, 'src', 'rt.rs'), 'utf-8'), /reset_system/)
  assert.match(fs.readFileSync(path.join(p.dir, 'run.sh'), 'utf-8'), /qemu-system-aarch64/)
})

test('uefi kernel: the kernel project gets an EFI stub crate, a build step and a UEFI run script', async () => {
  const p: any = await distroExport(distroSrc('os-x86-uefi-kernel'), 'x86_64')
  assert.equal(p.status, 'GENERATED', JSON.stringify(p.errors))
  for (const f of ['uefi/Cargo.toml', 'uefi/.cargo/config.toml', 'uefi/src/main.rs', 'uefi/src/rt.rs', 'src/boot.rs']) assert.ok(p.files.includes(f), f)
  const main = fs.readFileSync(path.join(p.dir, 'uefi', 'src', 'main.rs'), 'utf-8')
  assert.match(main, /include_bytes!\("\.\.\/kernel\.elf"\)/); assert.match(main, /exit_boot_services/); assert.match(main, /0x2BADB002/)
  assert.match(fs.readFileSync(path.join(p.dir, 'build.sh'), 'utf-8'), /cp images\/memory-uefi-x86_64\.elf uefi\/kernel\.elf/)
  assert.match(fs.readFileSync(path.join(p.dir, 'run.sh'), 'utf-8'), /if=pflash/)
  assert.match(fs.readFileSync(path.join(p.dir, 'uefi', 'Cargo.toml'), 'utf-8'), /\[workspace\]/)
  assert.ok(!p.images.length, 'nothing is claimed built when build is off')
  const bad: any = await distroExport(distroSrc('os-x86-uefi-kernel', { 'loader: none': 'loader: grub' }), 'x86_64')
  assert.ok(JSON.stringify(bad.errors).includes('needs loader: none'), JSON.stringify(bad.errors))
})

test('uefi kernel: aarch64 gets a stub that hands over the device tree and turns the MMU off', async () => {
  const p: any = await distroExport(distroSrc('os-aarch64-uefi-kernel'), 'aarch64')
  assert.equal(p.status, 'GENERATED', JSON.stringify(p.errors))
  const main = fs.readFileSync(path.join(p.dir, 'uefi', 'src', 'main.rs'), 'utf-8')
  assert.match(main, /sctlr_el1/); assert.match(main, /EFI_DTB_TABLE_GUID/); assert.match(main, /dc civac/)
  assert.match(fs.readFileSync(path.join(p.dir, 'uefi', '.cargo', 'config.toml'), 'utf-8'), /aarch64-unknown-uefi/)
  assert.match(fs.readFileSync(path.join(p.dir, 'build.sh'), 'utf-8'), /BOOTAA64\.EFI/)
  assert.match(fs.readFileSync(path.join(p.dir, 'run.sh'), 'utf-8'), /qemu-system-aarch64/)
  const bad: any = await distroExport(distroSrc('os-aarch64-uefi-kernel', { 'loader: none': 'loader: grub' }), 'aarch64')
  assert.ok(JSON.stringify(bad.errors).includes('needs loader: none'), JSON.stringify(bad.errors))
})

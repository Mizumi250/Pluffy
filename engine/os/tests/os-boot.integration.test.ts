// Step 2 of the OS plan, end to end: generate a kernel, compile it with Cargo, make the images, boot them
// headless in QEMU and check the serial output. These tests need a Rust toolchain that can build core
// (see common/toolchain.js), objcopy and qemu-system-x86_64, and they skip (never pass) without them.
// The first run compiles core from source and downloads the standard library's crates (about 30 seconds).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as fs from 'node:fs'
import * as path from 'node:path'
import { spawn, spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
// @ts-ignore: plain JavaScript modules
import { exportOs } from '../export.js'
// @ts-ignore
import { findRust, hasTool } from '../common/toolchain.js'
import { tmpRoot, writeTatemono, kernel, sourceBlock, META, quiet } from './helpers'
import { screenshot, count } from './screenshot'

const rust = findRust()
const missing: string[] = []
if (!rust.ok) missing.push(`a Rust toolchain that can build core (${rust.missing.join(', ')})`)
if (!hasTool('qemu-system-x86_64')) missing.push('qemu-system-x86_64')
const archTools = Object.fromEntries(['aarch64', 'riscv64'].map(a => [a, hasTool(`qemu-system-${a}`)]))
if (!hasTool('objcopy')) missing.push('objcopy')
if (!hasTool('sh', ['-c', 'true'])) missing.push('sh (to run generated build.sh and run.sh)')
const skip = process.env.PLUFFY_OS_SKIP_BOOT ? 'PLUFFY_OS_SKIP_BOOT is set' : missing.length ? `not installed: ${missing.join(', ')}` : false
const skipA64 = skip || (archTools.aarch64 ? false : 'qemu-system-aarch64 is not installed')
const skipRV64 = skip || (archTools.riscv64 ? false : 'qemu-system-riscv64 is not installed')
const skipArch = (arch: string) => (arch === 'aarch64' ? skipA64 : skipRV64)
const skipIso = skip || (hasTool('grub-mkrescue') ? false : 'grub-mkrescue is not installed')

// PLUFFY_OS_TARGET_DIR reuses one compiled core between runs (it is not removed). Without it, core is compiled
// into the temp folder, which is removed when the run ends.
const targetDir = process.env.PLUFFY_OS_TARGET_DIR ?? path.join(tmpRoot, 'cargo-target')
const ROOT = path.resolve(import.meta.dirname ?? __dirname, '..', '..', '..')
const fixture = (name: string) => path.join(ROOT, 'tatemonos', name)
const out = (name: string) => path.join(tmpRoot, `out-${name}`)
const opts = (name: string, extra: object = {}) => ({ outRoot: out(name), targetDir, ...extra })
const only = (report: any) => { assert.equal(report.projects.length, 1, JSON.stringify(report.errors)); return report.projects[0] }

const HEAP_BLOCK = '/* @arkzen:os:memory\nphysical: bitmap\nheap:\n  initial_size: 1M\n*/\n'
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
  assert.match(p.errors[0], /firmware: uefi needs loader: none/)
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

// ── interrupts (step 3), end to end ──────────────────────
test('os-interrupts: breakpoint handler, timer ticks and a page fault all work', { skip, timeout: 600000 }, async () => {
  const p = only(await exportOs(fixture('os-interrupts'), opts('interrupts')))
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  const out = p.tests[0].output as string
  assert.match(out, /breakpoint handled, vector 3\nreturned from breakpoint/)
  assert.match(out, /timer ok: 2\d ticks/)
  assert.match(out, /page fault handled: address 0x80000000 error 0x0/)
})

const idtKernel = (code: string, expect: string) => withKernel(code,
  bootTest(`timeout: 20\nexpect: [${expect}]\nexit: serial\n`)).replace('/* @arkzen:os:run', '/* @arkzen:os:interrupts\ncontroller: pic\n*/\n/* @arkzen:os:run')

test('an exception without a handler prints a message and halts (invalid opcode)', { skip, timeout: 600000 }, async () => {
  const src = idtKernel('    kprintln!("before");\n    unsafe { core::arch::asm!("ud2") }\n    halt()', '"before", "exception: invalid_opcode \\\\(vector 6\\\\)"')
  const p = only(await exportOs(writeTatemono(src).dir, opts('ud2')))
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
})

test('a divide error is reported by the generated handler', { skip, timeout: 600000 }, async () => {
  const code = '    kprintln!("dividing");\n    unsafe { core::arch::asm!("xor edx, edx", "mov eax, 1", "xor ecx, ecx", "div ecx", out("eax") _, out("edx") _, out("ecx") _) }\n    halt()'
  const p = only(await exportOs(writeTatemono(idtKernel(code, '"dividing", "exception: divide_error \\\\(vector 0\\\\)"')).dir, opts('div0')))
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
})

test('a double fault runs on its own stack (a bad stack pointer must not triple fault)', { skip, timeout: 600000 }, async () => {
  // rsp points at unmapped memory, so delivering int3 faults while pushing the frame: that is a double fault.
  // Without the TSS stack the CPU would triple fault and QEMU would reset instead of printing.
  const code = '    kprintln!("breaking the stack");\n    unsafe { core::arch::asm!("mov rsp, 0x80000000", "int3") }\n    halt()'
  const p = only(await exportOs(writeTatemono(idtKernel(code, '"breaking the stack", "exception: double_fault \\\\(vector 8\\\\)"')).dir, opts('df')))
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
})

// ── memory (step 3), end to end ──────────────────────────
test('os-memory: memory map, frames, heap growth and limit, alignment and guard pages', { skip, timeout: 600000 }, async () => {
  const p = only(await exportOs(fixture('os-memory'), opts('memory')))
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  const out = p.tests[0].output as string
  assert.match(out, /memory map: \d+ regions, 1[12]\d MiB usable/)
  assert.match(out, /heap grew 1048576 -> \d+/)
  assert.match(out, /guard page fault at 0x1800000 error 0x0/)
})

const memKernel = (memoryBody: string, code: string, expect: string, extraTest = 'exit: serial\n', run = '') => kernel({
  memory: `/* @arkzen:os:memory\n${memoryBody}*/\n`,
  interrupts: '/* @arkzen:os:interrupts\ncontroller: pic\n*/\n',
  source: sourceBlock('rs', 'main', 'part: kernel\nentry: true\n', `use crate::platform::{exit_qemu, halt, QemuExit};\n\n#[no_mangle]\npub extern "C" fn kernel_main() -> ! {\n${code}\n}`),
  test: bootTest(`timeout: 25\nexpect: [${expect}]\n${extraTest}`),
  ...(run ? { run } : {}),
})

const ALLOC_CODE = `    use alloc::{boxed::Box, vec::Vec};
    let used = heap::used();
    {
        let b = Box::new(7u32);
        let mut v: Vec<u32> = Vec::new();
        for i in 0..2000u32 { v.push(i * 2); }
        let sum: u64 = v.iter().map(|&x| x as u64).sum();
        kprintln!("sum {} box {}", sum, b);
    }
    if heap::used() == used { kprintln!("balanced"); }
    let frame = memory::alloc_frame().unwrap();
    memory::free_frame(frame);
    kprintln!("frame {}", if memory::alloc_frame() == Some(frame) { "reused" } else { "other" });
    exit_qemu(QemuExit::Success);
    halt()`

test('the bump allocator allocates, and resets once everything is freed', { skip, timeout: 600000 }, async () => {
  const src = memKernel('physical: bitmap\nheap:\n  allocator: bump\n  initial_size: 1M\n', ALLOC_CODE, '"sum 3998000 box 7", "balanced"', 'exit: isa-debug-exit\n')
  const p = only(await exportOs(writeTatemono(src).dir, opts('bump')))
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
})

test('the free list frame allocator hands the last freed frame out again', { skip, timeout: 600000 }, async () => {
  const src = memKernel('physical: freelist\nheap:\n  allocator: linked_list\n  initial_size: 1M\n', ALLOC_CODE, '"sum 3998000 box 7", "balanced", "frame reused"', 'exit: isa-debug-exit\n')
  const p = only(await exportOs(writeTatemono(src).dir, opts('freelist')))
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
})

test('a stack overflow runs into the guard page and ends in a double fault message', { skip, timeout: 600000 }, async () => {
  const code = `    kprintln!("recursing");
    fn recurse(n: u64) -> u64 {
        let pad = [n; 32];
        core::hint::black_box(&pad);
        let r = recurse(n + 1);
        core::hint::black_box(r) + pad[(n % 32) as usize]
    }
    let r = recurse(0);
    kprintln!("returned {}", r);
    halt()`
  const src = memKernel('physical: bitmap\nguard_pages: true\n', code, '"recursing", "exception: double_fault \\\\(vector 8\\\\)"')
  const p = only(await exportOs(writeTatemono(src).dir, opts('overflow')))
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
})

test('a heap that overlaps the kernel image is refused at boot with a message', { skip, timeout: 600000 }, async () => {
  const src = memKernel('physical: bitmap\nheap:\n  start: "0x100000"\n  initial_size: 64K\n', '    kprintln!("should not get here");\n    halt()', '"heap: the heap region overlaps the kernel image"')
  const p = only(await exportOs(writeTatemono(src).dir, opts('heapoverlap')))
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  assert.ok(!/should not get here/.test(p.tests[0].output))
})

test('a heap outside the RAM the emulator was given is refused at boot with a message', { skip, timeout: 600000 }, async () => {
  const run = '/* @arkzen:os:run\nemulator: qemu\nram: 16M\ndisplay: none\nserial: stdio\n*/\n'
  const src = memKernel('physical: bitmap\nheap:\n  start: "0x2000000"\n  initial_size: 64K\n', '    halt()', '"heap: the heap region is not inside usable RAM"', 'exit: serial\n', run)
  const p = only(await exportOs(writeTatemono(src).dir, opts('heapram')))
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
})

// ── drivers (step 3): keyboard and console, end to end ───
test('os-keyboard: typed keys arrive through the PS/2 interrupt, with shift handled', { skip, timeout: 600000 }, async () => {
  const p = only(await exportOs(fixture('os-keyboard'), opts('keyboard')))
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  assert.match(p.tests[0].output, /typed: hi!A\nkey events: 14 handler: 14/)
})

const typingKernel = (driver: string, loop: string, inputs: string, expect: string, interrupts = true) => kernel({
  drivers: driver,
  ...(interrupts ? { interrupts: '/* @arkzen:os:interrupts\ncontroller: pic\n*/\n' } : {}),
  source: sourceBlock('rs', 'main', 'part: kernel\nentry: true\n', `use crate::platform::{exit_qemu, halt, QemuExit};

#[no_mangle]
pub extern "C" fn kernel_main() -> ! {
    kprintln!("ready for keys");
    let mut typed = [0u8; 16];
    let mut length = 0;
    loop {
${loop}
        match keyboard::read_char() {
            Some('\\n') => break,
            Some(c) => { if length < typed.len() { typed[length] = c as u8; length += 1; } }
            None => {}
        }
    }
    kprintln!("typed: {}", core::str::from_utf8(&typed[..length]).unwrap_or("?"));
    exit_qemu(QemuExit::Success);
    halt()
}`),
  test: bootTest(`timeout: 20\ninput: [${inputs}]\nexpect: ["ready for keys", ${expect}]\nforbid: ["exception:"]\nexit: isa-debug-exit\n`),
})

test('caps lock toggles letters, and shift reverses it', { skip, timeout: 600000 }, async () => {
  const driver = '/* @arkzen:os:driver:keyboard\nclass: keyboard\nmodel: interrupt\n*/\n'
  const src = typingKernel(driver, '        unsafe { core::arch::asm!("hlt") }', '"caps_lock", "a", "shift-b", "caps_lock", "c", "shift-d", "ret"', '"typed: AbcD"')
  const p = only(await exportOs(writeTatemono(src).dir, opts('caps')))
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
})

test('a polling keyboard works with no interrupts at all', { skip, timeout: 600000 }, async () => {
  const driver = '/* @arkzen:os:driver:keyboard\nclass: keyboard\nmodel: polling\n*/\n'
  const src = typingKernel(driver, '        keyboard::poll();', '"o", "k", "1", "ret"', '"typed: ok1"', false)
  const p = only(await exportOs(writeTatemono(src).dir, opts('polling')))
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
})

test('an invalid key name fails the test instead of reaching the emulator', { skip, timeout: 600000 }, async () => {
  const driver = '/* @arkzen:os:driver:keyboard\nclass: keyboard\nmodel: polling\n*/\n'
  const src = typingKernel(driver, '        keyboard::poll();', '"h; quit"', '"typed: h"', false)
  const p = only(await exportOs(writeTatemono(src).dir, opts('badkey')))
  assert.equal(p.status, 'TEST FAILED')
  assert.match(p.tests[0].reason, /not a valid key name/)
})

test('os-console: video memory holds the text, colours, scrolling and clearing the kernel wrote', { skip, timeout: 600000 }, async () => {
  const p = only(await exportOs(fixture('os-console'), opts('console')))
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  assert.match(p.tests[0].output, /screen row 2: colored line\nattribute 0x1e then 0x7/)
})

test('the screen really shows it: a screenshot has the right colours in the right rows', { skip, timeout: 600000 }, async () => {
  const code = `use crate::platform::halt;
#[no_mangle]
pub extern "C" fn kernel_main() -> ! {
    vga::set_color(vga::Color::Yellow, vga::Color::Blue);
    vprintln!("YELLOW ON BLUE");
    vga::set_color(vga::Color::White, vga::Color::Black);
    vprintln!("white on black");
    kprintln!("screen ready");
    halt()
}`
  const src = kernel({ drivers: '/* @arkzen:os:driver:screen\nclass: framebuffer\nbus: platform\n*/\n', source: sourceBlock('rs', 'main', 'part: kernel\nentry: true\n', code) })
  const p = only(await exportOs(writeTatemono(src).dir, { ...opts('shot'), test: false }))
  assert.equal(p.status, 'BUILT', JSON.stringify(p.errors))
  const shot = await screenshot(path.join(p.dir, 'images', 'k-x86_64.elf'), 'screen ready')
  assert.deepEqual([shot.width, shot.height], [720, 400], 'an 80x25 text screen is 720x400 pixels')
  const blue = (c: number[]) => c[0] < 20 && c[1] < 20 && c[2] > 150
  const yellow = (c: number[]) => c[0] > 240 && c[1] > 240 && c[2] > 60 && c[2] < 120
  const white = (c: number[]) => c[0] > 240 && c[1] > 240 && c[2] > 240
  const grey = (c: number[]) => c[0] > 150 && c[0] < 190 && c[0] === c[1] && c[1] === c[2]
  const rows = (r: number, f: (c: [number, number, number]) => boolean) => count(shot, 0, r * 16, shot.width, r * 16 + 16, f)
  // Row 0: yellow letters on a blue background (14 characters). Row 1: white letters, no blue.
  assert.ok(rows(0, blue) > 1000, 'row 0 has a blue background')
  assert.ok(rows(0, yellow) > 200, 'row 0 has yellow text')
  assert.equal(rows(1, blue), 0)
  assert.ok(rows(1, white) > 200, 'row 1 has white text')
  assert.equal(rows(1, yellow), 0)
  // Nothing else is drawn, apart from the text cursor (a short grey bar) on row 2.
  assert.equal(rows(3, (c) => c[0] + c[1] + c[2] > 0), 0)
  assert.ok(rows(2, grey) > 0 && rows(2, grey) < 40, 'the cursor sits on row 2')
})

// ── scheduler (step 4), end to end ───────────────────────
test('os-scheduler: three tasks that never yield share the CPU through preemption', { skip, timeout: 600000 }, async () => {
  const p = only(await exportOs(fixture('os-scheduler'), opts('scheduler')))
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  assert.match(p.tests[0].output, /all three ran: true\nfair: true\npreempted: true\nslept \d+ ticks/)
})

const schedKernel = (schedulerBody: string, code: string, expect: string, timer = true) => kernel({
  interrupts: timer ? '/* @arkzen:os:interrupts\ncontroller: pic\ntimer:\n  hz: 100\n*/\n' : '/* @arkzen:os:interrupts\ncontroller: pic\n*/\n',
  scheduler: `/* @arkzen:os:scheduler\n${schedulerBody}*/\n`,
  source: sourceBlock('rs', 'main', 'part: kernel\nentry: true\n', `use crate::platform::{exit_qemu, halt, QemuExit};
use core::sync::atomic::{AtomicU64, AtomicU8, AtomicUsize, Ordering};
${code}`),
  test: bootTest(`timeout: 25\nexpect: [${expect}]\nforbid: ["exception:", "panic"]\nexit: isa-debug-exit\n`),
})

const COOP = `const ZERO: AtomicU8 = AtomicU8::new(0);
static LOG: [AtomicU8; 32] = [ZERO; 32];
static LOGGED: AtomicUsize = AtomicUsize::new(0);
static DONE: AtomicUsize = AtomicUsize::new(0);
static SUM1: AtomicU64 = AtomicU64::new(0);
static SUM2: AtomicU64 = AtomicU64::new(0);

fn log(byte: u8) {
    let index = LOGGED.fetch_add(1, Ordering::Relaxed);
    LOG[index].store(byte, Ordering::Relaxed);
}

fn worker(tag: u8) {
    for i in 0..3u8 {
        log(tag);
        log(b'0' + i);
        scheduler::yield_now();
    }
    DONE.fetch_add(1, Ordering::Relaxed);
}
fn task_a() { worker(b'A') }
fn task_b() { worker(b'B') }

// Keeps values in callee saved registers across yields. A context switch that loses one gives a wrong sum.
fn compute(yielding: bool) -> u64 {
    let mut total: u64 = 0;
    let mut x: u64 = 1;
    for i in 0..300u64 {
        x = x.wrapping_mul(6364136223846793005).wrapping_add(i);
        total = total.wrapping_add(x ^ (i * 3));
        if yielding && i % 7 == 0 {
            scheduler::yield_now();
        }
    }
    total
}
fn summer_one() { SUM1.store(compute(true), Ordering::Relaxed); DONE.fetch_add(1, Ordering::Relaxed); }
fn summer_two() { SUM2.store(compute(true), Ordering::Relaxed); DONE.fetch_add(1, Ordering::Relaxed); }

#[no_mangle]
pub extern "C" fn kernel_main() -> ! {
    scheduler::spawn("a", task_a).unwrap();
    scheduler::spawn("b", task_b).unwrap();
    while DONE.load(Ordering::Relaxed) < 2 {
        scheduler::yield_now();
    }
    let n = LOGGED.load(Ordering::Relaxed);
    let mut text = [0u8; 32];
    for i in 0..n { text[i] = LOG[i].load(Ordering::Relaxed); }
    kprintln!("order: {}", core::str::from_utf8(&text[..n]).unwrap());

    DONE.store(0, Ordering::Relaxed);
    scheduler::spawn("s1", summer_one).unwrap();
    scheduler::spawn("s2", summer_two).unwrap();
    while DONE.load(Ordering::Relaxed) < 2 {
        scheduler::yield_now();
    }
    let expected = compute(false);
    kprintln!("registers preserved: {}", SUM1.load(Ordering::Relaxed) == expected && SUM2.load(Ordering::Relaxed) == expected);
    kprintln!("tasks left: {}", scheduler::task_count());
    exit_qemu(QemuExit::Success);
    halt()
}`

test('a cooperative scheduler switches only on yield, in order, and keeps every register', { skip, timeout: 600000 }, async () => {
  const src = schedKernel('policy: cooperative\nmax_tasks: 6\n', COOP, '"order: A0B0A1B1A2B2", "registers preserved: true", "tasks left: 1"')
  const p = only(await exportOs(writeTatemono(src).dir, opts('coop')))
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
})

test('task slots are reused, and spawning past the limit fails cleanly', { skip, timeout: 600000 }, async () => {
  const code = `static DONE: AtomicUsize = AtomicUsize::new(0);
fn sleeper() { scheduler::sleep_ticks(10); DONE.fetch_add(1, Ordering::Relaxed); }
fn quick() { DONE.fetch_add(1, Ordering::Relaxed); }

#[no_mangle]
pub extern "C" fn kernel_main() -> ! {
    // 6 slots: main, idle, and four more.
    for _ in 0..4 { scheduler::spawn("sleeper", sleeper).unwrap(); }
    match scheduler::spawn("one too many", sleeper) {
        Err(reason) => kprintln!("spawn limit: {}", reason),
        Ok(_) => kprintln!("spawn limit: not enforced"),
    }
    scheduler::sleep_ticks(30);
    kprintln!("first batch done: {} left {}", DONE.load(Ordering::Relaxed), scheduler::task_count());
    // Twelve more tasks through only four free slots: slots must be reused.
    for _ in 0..12 {
        loop {
            if scheduler::spawn("quick", quick).is_ok() { break; }
            scheduler::sleep_ticks(1);
        }
    }
    scheduler::sleep_ticks(10);
    kprintln!("slots reused: {} left {}", DONE.load(Ordering::Relaxed), scheduler::task_count());
    exit_qemu(QemuExit::Success);
    halt()
}`
  const src = schedKernel('policy: round_robin\npreemptive: true\ntick_hz: 100\nmax_tasks: 6\n', code, '"spawn limit: no free task slot", "first batch done: 4 left 1", "slots reused: 16 left 1"')
  const p = only(await exportOs(writeTatemono(src).dir, opts('slots')))
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
})

test('without an idle task the CPU waits inside the scheduler and still wakes the sleeper', { skip, timeout: 600000 }, async () => {
  const code = `#[no_mangle]
pub extern "C" fn kernel_main() -> ! {
    let start = time::ticks();
    scheduler::sleep_ticks(20);
    let elapsed = time::ticks() - start;
    kprintln!("woke: {}", elapsed >= 20 && elapsed < 40);
    exit_qemu(QemuExit::Success);
    halt()
}`
  const src = schedKernel('policy: cooperative\nidle_task: false\nmax_tasks: 4\n', code, '"woke: true"')
  const p = only(await exportOs(writeTatemono(src).dir, opts('noidle')))
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
})

test('a longer time slice means fewer switches', { skip, timeout: 600000 }, async () => {
  const code = (hz: number) => `static A: AtomicU64 = AtomicU64::new(0);
static B: AtomicU64 = AtomicU64::new(0);
fn spin_a() { loop { A.fetch_add(1, Ordering::Relaxed); } }
fn spin_b() { loop { B.fetch_add(1, Ordering::Relaxed); } }
#[no_mangle]
pub extern "C" fn kernel_main() -> ! {
    // Two competing tasks: with only one there is nothing to switch to, however short the slice.
    scheduler::spawn("a", spin_a).unwrap();
    scheduler::spawn("b", spin_b).unwrap();
    scheduler::sleep_ticks(100);
    kprintln!("slice {} switches {}", scheduler::SLICE_TICKS, scheduler::switches());
    exit_qemu(QemuExit::Success);
    halt()
}`
  const run = async (tick: number, name: string) => {
    const src = schedKernel(`policy: round_robin\npreemptive: true\ntick_hz: ${tick}\nmax_tasks: 5\n`, code(tick), '"slice \\\\d+ switches \\\\d+"')
    const p = only(await exportOs(writeTatemono(src).dir, opts(name)))
    assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
    return Number(/switches (\d+)/.exec(p.tests[0].output)![1])
  }
  const fast = await run(100, 'slice1'), slow = await run(20, 'slice5')
  assert.ok(fast > slow * 2, `a 1 tick slice (${fast} switches) must switch much more than a 5 tick slice (${slow})`)
})

// ── syscalls and userland (step 4), end to end ───────────
test('os-userland: ring 3 programs make syscalls, faults are contained, pointers are checked', { skip, timeout: 600000 }, async () => {
  const p = only(await exportOs(fixture('os-userland'), opts('userland')))
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  const out = p.tests[0].output as string
  assert.match(out, /hello from ring 3\ndata\nstack\nticks ok\nhello exited with 7/)
  assert.match(out, /kernel pointer rejected\nbadptr exited with 0/)
  assert.match(out, /user program faulted: vector 14 error 0x5 at 0x4000[0-9a-f]+\ncrash exited with -1014/)
  assert.match(out, /vector 6 [^\n]*\nillegal exited with -1006/)
  assert.match(out, /vector 13 [^\n]*\nprivileged exited with -1013/)
  assert.ok(p.images.length > 0)
  assert.ok(fs.existsSync(path.join(p.dir, 'userland', 'hello.elf')), 'the user programs are built into the project')
})

const SYS = `/* @arkzen:os:syscall:write
number: 1
args:
  - {name: fd, type: u64}
  - {name: buf, type: ptr}
  - {name: len, type: u64}
returns: i64
errors: [EFAULT]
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
`
const KSYS = (extra = '') => sourceBlock('rs', 'syscalls', 'part: kernel\n', `use crate::syscall::errno;
${extra}
pub fn sys_write(_fd: u64, buf: usize, len: u64) -> i64 {
    match crate::userland::user_slice(buf, len as usize) {
        Ok(bytes) => { for &b in bytes { record(b); crate::serial::write_byte(b); } len as i64 }
        Err(()) => errno::EFAULT,
    }
}
pub fn sys_exit(code: i64) -> ! { crate::userland::finish(code) }
pub fn sys_getticks() -> u64 { crate::time::ticks() }`)
const SAY = 'fn say(text: &str) { sys::write(1, text.as_ptr(), text.len() as u64); }\n'
const RECORD = `use core::sync::atomic::{AtomicU8, AtomicUsize, Ordering};
const Z: AtomicU8 = AtomicU8::new(0);
static LOG: [AtomicU8; 16] = [Z; 16];
static N: AtomicUsize = AtomicUsize::new(0);
fn record(b: u8) { let i = N.fetch_add(1, Ordering::Relaxed); if i < 16 { LOG[i].store(b, Ordering::Relaxed); } }
pub fn log_text(out: &mut [u8; 16]) -> usize { let n = N.load(Ordering::Relaxed).min(16); for i in 0..n { out[i] = LOG[i].load(Ordering::Relaxed); } n }`
const osBoot = (programs: Record<string, { code: string; extra?: string }>, kernelMain: string, expect: string, extraKernel = '', ram = '128M') => {
  const names = Object.keys(programs)
  return kernel({
    project: '/* @arkzen:os:project\nname: k\nkind: os\narch: [x86_64]\nlanguage: rs\nlicense: MIT\n*/\n',
    interrupts: '/* @arkzen:os:interrupts\ncontroller: pic\ntimer:\n  hz: 100\n*/\n',
    scheduler: '/* @arkzen:os:scheduler\npolicy: round_robin\ntick_hz: 100\n*/\n',
    syscalls: SYS, ksys: KSYS(RECORD),
    userland: names.map(n => `/* @arkzen:os:userland:${n}\nlanguage: rs\nlibc: none\n${programs[n].extra ?? ''}*/\n`).join(''),
    ...Object.fromEntries(names.map(n => ['u_' + n, sourceBlock('rs', n, 'part: user\n', SAY + programs[n].code)])),
    source: sourceBlock('rs', 'main', 'part: kernel\nentry: true\n', `use crate::platform::{exit_qemu, halt, QemuExit};\n${extraKernel}\n#[no_mangle]\npub extern "C" fn kernel_main() -> ! {\n${kernelMain}\n    exit_qemu(QemuExit::Success);\n    halt()\n}`),
    run: `/* @arkzen:os:run\nemulator: qemu\nram: ${ram}\ndisplay: none\nserial: stdio\n*/\n`,
    test: bootTest(`timeout: 30\nexpect: [${expect}]\nforbid: ["exception:", "panic", "leaked"]\nexit: isa-debug-exit\n`),
  })
}
const ret = (n: number) => `#[no_mangle]\npub extern "C" fn main() -> i64 { ${n} }`

test('programs marked autostart run before kernel_main, in order', { skip, timeout: 600000 }, async () => {
  const src = osBoot({
    second: { code: `#[no_mangle]\npub extern "C" fn main() -> i64 { say("S"); 2 }`, extra: 'autostart: true\norder: 2\n' },
    first: { code: `#[no_mangle]\npub extern "C" fn main() -> i64 { say("F"); 1 }`, extra: 'autostart: true\norder: 1\n' },
    manual: { code: `#[no_mangle]\npub extern "C" fn main() -> i64 { say("M"); 3 }` },
  }, `    let mut text = [0u8; 16];\n    let n = syscalls::log_text(&mut text);\n    kprintln!("log: {}", core::str::from_utf8(&text[..n]).unwrap());`,
  '"userland: first exited with 1", "userland: second exited with 2", "log: FS"')
  const p = only(await exportOs(writeTatemono(src).dir, opts('autostart')))
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  const out = p.tests[0].output as string
  assert.ok(out.indexOf('userland: first') < out.indexOf('userland: second'), 'order: 1 runs before order: 2')
  assert.ok(!/manual/.test(out), 'a program that is not autostart does not run at boot')
})

test('the syscall instruction keeps every register except rax, rcx and r11', { skip, timeout: 600000 }, async () => {
  const code = `#[no_mangle]
pub extern "C" fn main() -> i64 {
    let (a, b, c, d, e, f): (u64, u64, u64, u64, u64, u64);
    unsafe {
        core::arch::asm!(
            "syscall",
            inlateout("rax") 3u64 => _,
            inout("rdi") 0x1111_1111_1111_1111u64 => a,
            inout("rsi") 0x2222_2222_2222_2222u64 => b,
            inout("rdx") 0x3333_3333_3333_3333u64 => c,
            inout("r10") 0x4444_4444_4444_4444u64 => d,
            inout("r8") 0x5555_5555_5555_5555u64 => e,
            inout("r9") 0x6666_6666_6666_6666u64 => f,
            lateout("rcx") _,
            lateout("r11") _,
        );
    }
    if (a, b, c, d, e, f) == (0x1111_1111_1111_1111, 0x2222_2222_2222_2222, 0x3333_3333_3333_3333, 0x4444_4444_4444_4444, 0x5555_5555_5555_5555, 0x6666_6666_6666_6666) {
        say("registers preserved\\n");
    } else {
        say("leaked: registers changed\\n");
    }
    // Many calls in a row, with values kept in registers between them.
    let mut total = 0u64;
    for i in 0..50u64 { total += sys::getticks() * 0 + i; }
    if total == 1225 { say("loop ok\\n"); }
    0
}`
  const src = osBoot({ abi: { code } }, '    match userland::run("abi") { Ok(c) => kprintln!("abi exited with {}", c), Err(e) => kprintln!("abi failed: {}", e) }', '"registers preserved", "loop ok", "abi exited with 0"')
  const p = only(await exportOs(writeTatemono(src).dir, opts('abi')))
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
})

test('a user program has working static data, zeroed bss and a deep stack', { skip, timeout: 600000 }, async () => {
  const code = `static mut ZEROS: [u8; 4096] = [0; 4096];
static TABLE: [u32; 4] = [1, 2, 3, 4];
fn depth(n: u64) -> u64 {
    let pad = [n as u8; 256];
    core::hint::black_box(&pad);
    if n == 0 { 0 } else { 1 + depth(n - 1) }
}
#[no_mangle]
pub extern "C" fn main() -> i64 {
    let zero = unsafe { (*core::ptr::addr_of!(ZEROS)).iter().all(|&b| b == 0) };
    if zero { say("bss zero\\n"); }
    if TABLE.iter().sum::<u32>() == 10 { say("data ok\\n"); }
    if depth(2000) == 2000 { say("deep stack ok\\n"); }
    unsafe { (*core::ptr::addr_of_mut!(ZEROS))[0] = 9; }
    0
}`
  // Run it twice: the second run must see a zeroed bss again (the region is reset), not the 9 left behind.
  const src = osBoot({ mem: { code } }, '    for _ in 0..2 { match userland::run("mem") { Ok(c) => kprintln!("mem exited with {}", c), Err(e) => kprintln!("mem failed: {}", e) } }',
    '"bss zero", "data ok", "deep stack ok", "mem exited with 0"')
  const p = only(await exportOs(writeTatemono(src).dir, opts('memprog')))
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  assert.equal((p.tests[0].output.match(/bss zero/g) ?? []).length, 2, 'bss is zero on the second run too')
})

test('the ELF loader accepts a valid image and rejects every malformed one', { skip, timeout: 600000 }, async () => {
  const helpers = `fn put(image: &mut [u8], at: usize, bytes: &[u8]) { image[at..at + bytes.len()].copy_from_slice(bytes); }
fn elf(class: u8, kind: u16, machine: u16, entry: u64, phoff: u64, vaddr: u64, offset: u64, filesz: u64, memsz: u64) -> [u8; 120] {
    let mut i = [0u8; 120];
    put(&mut i, 0, &[0x7F, b'E', b'L', b'F', class, 1, 1]);
    put(&mut i, 16, &kind.to_le_bytes());
    put(&mut i, 18, &machine.to_le_bytes());
    put(&mut i, 24, &entry.to_le_bytes());
    put(&mut i, 32, &phoff.to_le_bytes());
    put(&mut i, 52, &64u16.to_le_bytes());
    put(&mut i, 54, &56u16.to_le_bytes());
    put(&mut i, 56, &1u16.to_le_bytes());
    put(&mut i, 64, &1u32.to_le_bytes());
    put(&mut i, 72, &offset.to_le_bytes());
    put(&mut i, 80, &vaddr.to_le_bytes());
    put(&mut i, 88, &vaddr.to_le_bytes());
    put(&mut i, 96, &filesz.to_le_bytes());
    put(&mut i, 104, &memsz.to_le_bytes());
    i
}
fn show(label: &str, result: Result<u64, &'static str>) { kprintln!("{}: {:?}", label, result); }`
  const main = `    const B: u64 = 0x400_0000;
    show("valid", userland::load(&elf(2, 2, 0x3E, B + 0x100, 64, B, 0, 16, 4096)));
    show("empty", userland::load(&[]));
    let mut bad = elf(2, 2, 0x3E, B + 0x100, 64, B, 0, 16, 4096);
    bad[0] = 0x7E;
    show("magic", userland::load(&bad));
    show("32bit", userland::load(&elf(1, 2, 0x3E, B + 0x100, 64, B, 0, 16, 4096)));
    show("machine", userland::load(&elf(2, 2, 0x28, B + 0x100, 64, B, 0, 16, 4096)));
    show("shared", userland::load(&elf(2, 3, 0x3E, B + 0x100, 64, B, 0, 16, 4096)));
    show("below", userland::load(&elf(2, 2, 0x3E, B + 0x100, 64, B - 0x1000, 0, 16, 4096)));
    show("above", userland::load(&elf(2, 2, 0x3E, B + 0x100, 64, B + 0x1F_F000, 0, 16, 0x2000)));
    show("wrap", userland::load(&elf(2, 2, 0x3E, B + 0x100, 64, B, 0, 16, u64::MAX)));
    show("filesize", userland::load(&elf(2, 2, 0x3E, B + 0x100, 64, B, 0, 4096, 16)));
    show("offset", userland::load(&elf(2, 2, 0x3E, B + 0x100, 64, B, 100, 64, 4096)));
    show("table", userland::load(&elf(2, 2, 0x3E, B + 0x100, 0x1000, B, 0, 16, 4096)));
    show("entry", userland::load(&elf(2, 2, 0x3E, 0x1000, 64, B, 0, 16, 4096)));`
  const src = osBoot({ hello: { code: ret(0) } }, main,
    ['"valid: Ok\\\\(67109120\\\\)"', '"empty: Err\\\\(\\"the program is too small to be an ELF file\\"\\\\)"',
      '"magic: Err\\\\(\\"the program is not a 64 bit little endian ELF file\\"\\\\)"', '"32bit: Err\\\\(\\"the program is not a 64 bit little endian ELF file\\"\\\\)"',
      '"machine: Err\\\\(\\"the program is not an x86_64 executable\\"\\\\)"', '"shared: Err\\\\(\\"the program is not an x86_64 executable\\"\\\\)"',
      '"below: Err\\\\(\\"a segment is outside the program image area\\"\\\\)"', '"above: Err\\\\(\\"a segment is outside the program image area\\"\\\\)"',
      '"wrap: Err\\\\(\\"a segment wraps around the address space\\"\\\\)"', '"filesize: Err\\\\(\\"a segment is bigger than the file\\"\\\\)"',
      '"offset: Err\\\\(\\"a segment is bigger than the file\\"\\\\)"', '"table: Err\\\\(\\"the program header table is outside the file\\"\\\\)"',
      '"entry: Err\\\\(\\"the entry point is outside the program image area\\"\\\\)"'].join(', '), helpers)
  const p = only(await exportOs(writeTatemono(src).dir, opts('elfload')))
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
})

test('a machine with too little RAM for the user region says so at boot', { skip, timeout: 600000 }, async () => {
  const src = osBoot({ hello: { code: ret(0) } }, '    kprintln!("should not get here");', '"userland: the user region \\\\(64 MiB to 68 MiB\\\\) is not inside usable RAM"', '', '32M')
    .replace('exit: isa-debug-exit', 'exit: serial')
  const p = only(await exportOs(writeTatemono(src).dir, opts('smallram')))
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  assert.ok(!/should not get here/.test(p.tests[0].output))
})

test('a broken user program is a build failure that names the program', { skip, timeout: 600000 }, async () => {
  const src = osBoot({ broken: { code: '#[no_mangle]\npub extern "C" fn main() -> i64 { let x: u8 = "no"; 0 }' } }, '    kprintln!("never");', '"never"')
  const p = only(await exportOs(writeTatemono(src).dir, opts('brokenuser')))
  assert.equal(p.status, 'BUILD FAILED')
  assert.match(p.errors.join('\n'), /building the user program "broken" failed[\s\S]*mismatched types/)
})

// ── the scaffold templates are a promise: they build and boot ──
async function scaffoldTemplates(): Promise<any> {
  const source = fs.readFileSync(path.resolve(ROOT, 'scaffold.js'), 'utf-8') + '\nexport { TEMPLATES }\n'
  const file = path.join(tmpRoot, 'scaffold-with-exports.mjs')
  fs.writeFileSync(file, source)
  return import(pathToFileURL(file).href)
}

for (const name of ['kernel', 'os']) {
  test(`new --template=${name}: the scaffolded tatemono lints clean, then builds and boots with no edits`, { skip, timeout: 600000 }, async () => {
    const sc = await scaffoldTemplates()
    const src = sc.TEMPLATES[name].make({ slug: `scaffolded-${name}` }).join('\n')
    assert.deepEqual((sc.lintSource(src, {}).errors ?? []).map((f: any) => sc.formatFinding(f)), [])
    const p = only(await exportOs(writeTatemono(src).dir, opts(`scaffold-${name}`)))
    assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
    assert.match(p.tests[0].output, /boot ok/)
    if (name === 'os') assert.match(p.tests[0].output, /hello from ring 3\nhello exited with 0/)
  })
}

// ── filesystem (step 4), end to end ──────────────────────
test('os-fs: assets become a filesystem with several mounts, errors and descriptors', { skip, timeout: 600000 }, async () => {
  const p = only(await exportOs(fixture('os-fs'), opts('fs')))
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  const tar = path.join(p.dir, 'initrd.tar')
  assert.ok(fs.existsSync(tar), 'the archive is part of the exported project')
  if (!spawnSync('tar', ['--version']).error) {
    const list = spawnSync('tar', ['tf', tar], { encoding: 'utf-8' }).stdout
    for (const name of ['etc/motd', 'docs/readme.txt', 'docs/notes/todo.txt', 'bin/tool']) assert.ok(list.includes(name), name)
  }
})

test('a tarfs reads the embedded archive with no heap at all', { skip, timeout: 600000 }, async () => {
  const src = kernel({
    fs: '/* @arkzen:os:fs\ntype: tarfs\nroot: rootfs\n*/\n',
    source: sourceBlock('rs', 'main', 'part: kernel\nentry: true\n', `use crate::platform::{exit_qemu, halt, QemuExit};
use crate::fs::Kind;

#[no_mangle]
pub extern "C" fn kernel_main() -> ! {
    let mut buf = [0u8; 64];
    let n = fs::read("/hello.txt", 0, &mut buf).unwrap();
    kprintln!("hello: {}", core::str::from_utf8(&buf[..n]).unwrap().trim_end());
    let n = fs::read("/deep/er/file.txt", 0, &mut buf).unwrap();
    kprintln!("deep: {}", core::str::from_utf8(&buf[..n]).unwrap().trim_end());
    fs::list("/", &mut |name, kind, size| kprintln!("entry {} {} {}", name, if kind == Kind::Dir { "dir" } else { "file" }, size)).unwrap();
    kprintln!("implied dir: {:?}", fs::stat("/deep/er").map(|s| s.kind == Kind::Dir));
    kprintln!("write: {:?}", fs::stat("/nope"));
    kprintln!("past the end: {:?}", fs::read("/hello.txt", 1000, &mut buf));
    exit_qemu(QemuExit::Success);
    halt()
}`),
    test: bootTest('timeout: 20\nexpect: ["^hello: hello from the archive$", "^deep: nested$", "^entry deep dir 0$", "^entry hello.txt file 24$", "^implied dir: Ok\\\\(true\\\\)$", "^write: Err\\\\(NotFound\\\\)$", "^past the end: Ok\\\\(0\\\\)$"]\nforbid: ["exception:", "panic"]\nexit: isa-debug-exit\n'),
  })
  const t = writeTatemono(src)
  fs.mkdirSync(path.join(t.dir, 'assets', 'rootfs', 'deep', 'er'), { recursive: true })
  fs.writeFileSync(path.join(t.dir, 'assets', 'rootfs', 'hello.txt'), 'hello from the archive\n\n')
  fs.writeFileSync(path.join(t.dir, 'assets', 'rootfs', 'deep', 'er', 'file.txt'), 'nested\n')
  const p = only(await exportOs(t.dir, opts('tarfs')))
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  assert.ok(!/alloc/.test(fs.readFileSync(path.join(p.dir, 'src', 'main.rs'), 'utf-8')), 'no heap, so no alloc')
})

test('a user program reads and writes files through descriptors, and starts each run with none open', { skip, timeout: 600000 }, async () => {
  const sys = `/* @arkzen:os:syscall:open
number: 10
args:
  - {name: path, type: ptr}
  - {name: len, type: u64}
  - {name: flags, type: u64}
returns: i64
handler: syscalls::sys_open
*/
/* @arkzen:os:syscall:read
number: 11
args:
  - {name: fd, type: i64}
  - {name: buf, type: ptr}
  - {name: len, type: u64}
returns: i64
handler: syscalls::sys_read
*/
/* @arkzen:os:syscall:write
number: 1
args:
  - {name: fd, type: i64}
  - {name: buf, type: ptr}
  - {name: len, type: u64}
returns: i64
handler: syscalls::sys_write
*/
/* @arkzen:os:syscall:close
number: 12
args:
  - {name: fd, type: i64}
returns: i64
handler: syscalls::sys_close
*/
/* @arkzen:os:syscall:exit
number: 2
args:
  - {name: code, type: i64}
returns: never
handler: syscalls::sys_exit
*/
`
  const handlers = sourceBlock('rs', 'syscalls', 'part: kernel\n', `pub fn sys_open(path: usize, len: u64, flags: u64) -> i64 {
    match crate::userland::user_slice(path, len as usize).ok().and_then(|b| core::str::from_utf8(b).ok()) {
        Some(p) => crate::fs::open(p, flags as u32),
        None => -14,
    }
}
pub fn sys_read(fd: i64, buf: usize, len: u64) -> i64 {
    match crate::userland::user_slice_mut(buf, len as usize) { Ok(b) => crate::fs::read_fd(fd, b), Err(()) => -14 }
}
pub fn sys_write(fd: i64, buf: usize, len: u64) -> i64 {
    match crate::userland::user_slice(buf, len as usize) {
        Ok(b) => {
            if fd == 1 { for &c in b { crate::serial::write_byte(c); } len as i64 } else { crate::fs::write_fd(fd, b) }
        }
        Err(()) => -14,
    }
}
pub fn sys_close(fd: i64) -> i64 { crate::fs::close_fd(fd) }
pub fn sys_exit(code: i64) -> ! { crate::userland::finish(code) }`)
  const user = `fn open(path: &str, flags: u64) -> i64 { sys::open(path.as_ptr(), path.len() as u64, flags) }
fn say(text: &str) { sys::write(1, text.as_ptr(), text.len() as u64); }
fn number(mut n: i64, out: &mut [u8; 20]) -> usize { let mut tmp = [0u8; 20]; let mut i = 0; if n == 0 { tmp[0] = b'0'; i = 1; } while n > 0 { tmp[i] = b'0' + (n % 10) as u8; n /= 10; i += 1; } for j in 0..i { out[j] = tmp[i - 1 - j]; } i }
#[no_mangle]
pub extern "C" fn main() -> i64 {
    // The first descriptor handed out is 3, on every run: the kernel closes all of them when a program starts.
    let input = open("/etc/motd", 0);
    let mut digits = [0u8; 20];
    let n = number(input, &mut digits);
    say("input fd ");
    sys::write(1, digits.as_ptr(), n as u64);
    say("\\n");
    let mut buf = [0u8; 64];
    let got = sys::read(input, buf.as_ptr(), 64);
    sys::write(1, buf.as_ptr(), got as u64);
    // Leave this descriptor open on purpose.
    let out = open("/result.txt", 0x40 | 1);
    sys::write(out, b"written by ring 3".as_ptr(), 17);
    sys::close(out);
    // A kernel address is refused, a bad descriptor is refused.
    if sys::read(input, 0x10_0000 as *const u8, 8) == -14 { say("kernel buffer refused\\n"); }
    if sys::read(99, buf.as_ptr(), 8) == -9 { say("bad descriptor refused\\n"); }
    if open("/ro/etc/motd", 1) == -30 { say("read only file refused\\n"); }
    0
}`
  const src = kernel({
    project: '/* @arkzen:os:project\nname: k\nkind: os\narch: [x86_64]\nlanguage: rs\nlicense: MIT\n*/\n',
    memory: HEAP_BLOCK,
    interrupts: '/* @arkzen:os:interrupts\ncontroller: pic\ntimer:\n  hz: 100\n*/\n',
    scheduler: '/* @arkzen:os:scheduler\npolicy: round_robin\ntick_hz: 100\n*/\n',
    fs: '/* @arkzen:os:fs\ntype: ramfs\nroot: rootfs\nvfs: true\nmounts:\n  - {path: /, device: initramfs, type: ramfs}\n  - {path: /ro, device: initramfs, type: tarfs}\n*/\n',
    syscalls: sys, ksys: handlers,
    userland: '/* @arkzen:os:userland:files\nlanguage: rs\nlibc: none\n*/\n',
    u_files: sourceBlock('rs', 'files', 'part: user\n', user),
    source: sourceBlock('rs', 'main', 'part: kernel\nentry: true\n', `use crate::platform::{exit_qemu, halt, QemuExit};
#[no_mangle]
pub extern "C" fn kernel_main() -> ! {
    for run in 0..2 {
        kprintln!("run {}: {:?}", run, userland::run("files"));
    }
    let mut buf = [0u8; 32];
    let n = fs::read("/result.txt", 0, &mut buf).unwrap();
    kprintln!("kernel reads: {}", core::str::from_utf8(&buf[..n]).unwrap());
    exit_qemu(QemuExit::Success);
    halt()
}`),
    test: bootTest('timeout: 30\nexpect: ["^input fd 3$", "^welcome to the ram disk$", "^kernel buffer refused$", "^bad descriptor refused$", "^read only file refused$", "^run 1: Ok\\\\(0\\\\)$", "^kernel reads: written by ring 3$"]\nforbid: ["exception:", "panic"]\nexit: isa-debug-exit\n'),
  })
  const t = writeTatemono(src)
  fs.mkdirSync(path.join(t.dir, 'assets', 'rootfs', 'etc'), { recursive: true })
  fs.writeFileSync(path.join(t.dir, 'assets', 'rootfs', 'etc', 'motd'), 'welcome to the ram disk\n')
  const p = only(await exportOs(t.dir, opts('userfiles')))
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  assert.equal((p.tests[0].output.match(/^input fd 3$/gm) ?? []).length, 2, 'the second run also gets descriptor 3 (the first run leaked one)')
})

test('a missing assets folder is refused before anything is built', { timeout: 120000 }, async () => {
  const src = kernel({ memory: HEAP_BLOCK, fs: '/* @arkzen:os:fs\ntype: ramfs\nroot: rootfs\n*/\n' })
  const p = only(await exportOs(writeTatemono(src).dir, { outRoot: out('noassets'), build: false }))
  assert.equal(p.status, 'UNSUPPORTED')
  assert.match(p.errors.join('\n'), /os:fs root "rootfs" does not exist/)
})

// ── Step 4, part 4: the shell ────────────────────────────

test('os-shell: line editing, history, every builtin and your own, driven by direct calls and the keyboard', { skip, timeout: 900000 }, async () => {
  const p = only(await exportOs(fixture('os-shell'), opts('shell')))
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  const rs = fs.readFileSync(path.join(p.dir, 'src', 'shell.rs'), 'utf-8')
  assert.match(rs, /pub fn on_key/)
  assert.ok(!/pluffy|arkzen|mizumi/i.test(rs), 'the exported project stays free of Pluffy')
})

test('os-shell-min: no heap, a read-only filesystem, a polled keyboard, no editing, and a replaced echo', { skip, timeout: 900000 }, async () => {
  const p = only(await exportOs(fixture('os-shell-min'), opts('shellmin')))
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  const rs = fs.readFileSync(path.join(p.dir, 'src', 'shell.rs'), 'utf-8')
  assert.ok(!/alloc/.test(rs) && !/fn cmd_echo/.test(rs))
})

// The shell also reads the serial port, which is how it is used when run.sh shows no window: bytes written to
// the terminal, with escape sequences for the arrow keys. Boot tests cannot send serial input, so this one
// starts QEMU itself, the way run.sh does, and types into its standard input.
test('os-shell: typing in the terminal works (serial input, arrow escape sequences, history, shutdown)', { skip, timeout: 900000 }, async () => {
  const p = only(await exportOs(fixture('os-shell'), opts('shellserial', { test: false })))
  assert.equal(p.status, 'BUILT', JSON.stringify(p.errors))
  const child = spawn('sh', [path.join(p.dir, 'run.sh')], { stdio: ['pipe', 'pipe', 'pipe'] })
  let output = ''
  child.stdout.on('data', d => { output += d.toString('latin1') })
  const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
  const waitFor = async (re: RegExp, ms = 60000) => {
    const end = Date.now() + ms
    while (Date.now() < end) { if (re.test(output)) return; await sleep(100) }
    throw new Error(`never saw ${re}; output ended with ${JSON.stringify(output.slice(-300))}`)
  }
  const exited = new Promise<number | null>(r => child.on('exit', code => r(code)))
  try {
    await waitFor(/clear row0 len 0\n> /)
    child.stdin.write('echo serial-one\r')
    await waitFor(/^serial-one$/m)
    // CR LF counts as one Enter, so no empty line is run between these two
    child.stdin.write('echo serial-two\r\n')
    await waitFor(/^serial-two$/m)
    // echo ac, Left, b: the line becomes echo abc
    child.stdin.write('echo ac\x1b[Db\r')
    await waitFor(/^abc$/m)
    // Up recalls the last line, Backspace edits it: echo ab
    child.stdin.write('\x1b[A\x7f\r')
    await waitFor(/^ab$/m)
    // a typed line is cancelled by Ctrl-C and cleared by Ctrl-U
    child.stdin.write('echo dropped\x03echo cleared\x15echo kept\r')
    await waitFor(/^kept$/m)
    child.stdin.write('history\r')
    await waitFor(/^ {2}1 {2}echo serial-one$/m)
    child.stdin.write('shutdown\r')
    const code = await Promise.race([exited, sleep(20000).then(() => 'timeout' as const)])
    assert.equal(code, 33, 'isa-debug-exit success is status 33')
    assert.ok(!/^dropped$/m.test(output) && !/^cleared$/m.test(output), 'cancelled and cleared lines never run')
    assert.ok(!/command not found\n.*command not found/s.test(output.slice(output.indexOf('serial-one'))), 'no stray empty or broken lines')
    assert.match(output, /^ {2}2 {2}echo serial-two$/m)
    assert.match(output, /^ {2}3 {2}echo abc$/m)
  } finally {
    child.kill('SIGKILL')
  }
})

// ── Step 5, part 1: aarch64 and riscv64 ──────────────────

test('os-aarch64-kernel: boots at EL1 on the virt machine, prints, and powers the machine off', { skip: skipA64, timeout: 900000 }, async () => {
  const p = only(await exportOs(fixture('os-aarch64-kernel'), opts('a64')))
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  assert.deepEqual(fs.readdirSync(path.join(p.dir, 'images')).sort(), ['SHA256SUMS', 'a64-aarch64.bin', 'a64-aarch64.elf'])
  const bin = fs.readFileSync(path.join(p.dir, 'images', 'a64-aarch64.bin'))
  assert.ok(bin.length > 100 && bin.length < 200000, 'a flat binary of the loaded sections')
})

test('os-riscv64-kernel: boots through OpenSBI in supervisor mode, prints, and powers the machine off', { skip: skipRV64, timeout: 900000 }, async () => {
  const p = only(await exportOs(fixture('os-riscv64-kernel'), opts('rv64')))
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  assert.deepEqual(fs.readdirSync(path.join(p.dir, 'images')).sort(), ['SHA256SUMS', 'rv64-riscv64.bin', 'rv64-riscv64.elf'])
})

// A kernel for each architecture that fails on purpose or stops on a fault, to show the harness sees it.
const bareKernelSource = (arch: string, body: string, test: string) => {
  const src = fs.readFileSync(path.join(fixture('os-' + arch + '-kernel'), 'core.tsx'), 'utf-8')
  const head = src.slice(0, src.indexOf('/* @arkzen:os:source:rs:main'))
  const tail = src.slice(src.indexOf('/* @arkzen:os:image'), src.indexOf('/* @arkzen:os:test:boot'))
  return head + `/* @arkzen:os:source:rs:main\npart: kernel\nentry: true\n*/\nuse crate::platform::{exit_qemu, halt, QemuExit};\n\n#[no_mangle]\npub extern "C" fn kernel_main() -> ! {\n${body}\n}\n/* @arkzen:os:source:rs:main:end */\n\n` + tail + test
}

test('riscv64: a guest that reports failure through the test finisher fails the test with its status', { skip: skipRV64, timeout: 900000 }, async () => {
  const src = bareKernelSource('riscv64', '    kprintln!("about to fail");\n    exit_qemu(QemuExit::Failure);\n    halt()', '/* @arkzen:os:test:boot\nkind: boot\ntimeout: 30\nexpect: ["^about to fail$"]\nexit: poweroff\n*/\n')
  const p = only(await exportOs(writeTatemono(src).dir, opts('rvfail')))
  assert.equal(p.status, 'TEST FAILED')
  assert.match(JSON.stringify(p.tests), /status 1 and the guest did not power the machine off/)
})

for (const arch of ['aarch64', 'riscv64']) {
  test(`${arch}: a fault prints what it was and stops, and the test sees the "exception:" line`, { skip: skipArch(arch), timeout: 900000 }, async () => {
    // reading an address no device owns is an access fault on both machines
    const src = bareKernelSource(arch, '    kprintln!("before");\n    let value = unsafe { crate::platform::read32(0x1000_0000_0000) };\n    kprintln!("after {}", value);\n    halt()', '/* @arkzen:os:test:boot\nkind: boot\ntimeout: 30\nexpect: ["^before$", "^exception: "]\nforbid: ["^after"]\nexit: serial\n*/\n')
    const p = only(await exportOs(writeTatemono(src).dir, opts(arch + 'fault')))
    assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  })
}

test('aarch64: a machine with virtualization=on enters at EL2, drops to EL1, and still powers off', { skip: skipA64, timeout: 900000 }, async () => {
  const src = fs.readFileSync(path.join(fixture('os-aarch64-kernel'), 'core.tsx'), 'utf-8')
    .replace('machine: virt\nram: 128M', 'machine: virt,virtualization=on\nram: 128M')
    .replace('    kprintln!("exception level {}", crate::platform::current_el());', '    kprintln!("exception level {}", crate::platform::current_el());\n    kprintln!("entered at EL{}", crate::boot::entry_el());')
    .replace('"^exception level 1$"', '"^exception level 1$", "^entered at EL2$"')
  assert.ok(src.includes('virtualization=on') && src.includes('entered at EL2'))
  const p = only(await exportOs(writeTatemono(src).dir, opts('a64el2')))
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
})

// Typing: the UART receive path of each architecture. The test starts QEMU the way run.sh does and writes to
// its standard input.
for (const arch of ['aarch64', 'riscv64']) {
  test(`${arch}: bytes typed into the terminal reach the kernel through the UART`, { skip: skipArch(arch), timeout: 900000 }, async () => {
    const body = `    kprintln!("ready");
    let mut line = [0u8; 64];
    let mut n = 0;
    loop {
        if let Some(b) = crate::serial::try_read_byte() {
            if b == b'\\r' || b == b'\\n' { break; }
            if n < line.len() { line[n] = b; n += 1; }
        }
    }
    kprintln!("got {}", core::str::from_utf8(&line[..n]).unwrap_or("?"));
    exit_qemu(QemuExit::Success);
    halt()`
    const src = bareKernelSource(arch, body, '/* @arkzen:os:test:boot\nkind: boot\ntimeout: 30\nexpect: ["^ready$"]\nexit: serial\n*/\n')
    const p = only(await exportOs(writeTatemono(src).dir, opts(arch + 'rx', { test: false })))
    assert.equal(p.status, 'BUILT', JSON.stringify(p.errors))
    const child = spawn('sh', [path.join(p.dir, 'run.sh')], { stdio: ['pipe', 'pipe', 'pipe'] })
    let output = ''
    child.stdout.on('data', d => { output += d.toString('latin1') })
    const exited = new Promise<number | null>(r => child.on('exit', code => r(code)))
    const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
    try {
      for (let i = 0; i < 300 && !/^ready$/m.test(output); i++) await sleep(100)
      assert.match(output, /^ready$/m, output.slice(-300))
      child.stdin.write('typed over the uart\r')
      const code = await Promise.race([exited, sleep(30000).then(() => 'timeout' as const)])
      assert.equal(code, 0, output.slice(-300))
      assert.match(output, /^got typed over the uart$/m)
    } finally {
      child.kill('SIGKILL')
    }
  })
}

// ── Step 5, part 2: memory and interrupts on aarch64 and riscv64 ──────────────────

for (const arch of ['aarch64', 'riscv64']) {
  test(`os-${arch}-system: frames, heap, timer ticks and interrupt masking`, { skip: skipArch(arch), timeout: 900000 }, async () => {
    const p = only(await exportOs(fixture(`os-${arch}-system`), opts(arch + 'sys')))
    assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  })

  // A device interrupt end to end: bytes typed into the terminal raise the UART interrupt, the controller
  // (GIC or PLIC) delivers it, and the handler declared in os:interrupts counts them.
  test(`${arch}: typed bytes raise the UART interrupt and reach the handler declared in os:interrupts`, { skip: skipArch(arch), timeout: 900000 }, async () => {
    const src = fs.readFileSync(path.join(fixture(`os-${arch}-system`), 'core.tsx'), 'utf-8')
    const start = src.indexOf('    kprintln!("boot ok");')
    const end = src.indexOf('/* @arkzen:os:source:rs:main:end */')
    const body = `    kprintln!("ready");
    crate::serial::enable_rx_interrupt();
    let mut idle = 0u64;
    while crate::handlers::RECEIVED.load(core::sync::atomic::Ordering::Relaxed) < 6 {
        crate::platform::wait_for_interrupt();
        idle += 1;
    }
    kprintln!("received {} bytes, woke {}", crate::handlers::RECEIVED.load(core::sync::atomic::Ordering::Relaxed), idle > 0);
    exit_qemu(QemuExit::Success);
    halt()
}
`
    const variant = src.slice(0, start) + body + src.slice(end)
    const p = only(await exportOs(writeTatemono(variant.replace(/\/\* @arkzen:os:test:boot[\s\S]*$/, '/* @arkzen:os:test:boot\nkind: boot\ntimeout: 30\nexpect: ["^ready$"]\nexit: serial\n*/\n')).dir, opts(arch + 'irq', { test: false })))
    assert.equal(p.status, 'BUILT', JSON.stringify(p.errors))
    const child = spawn('sh', [path.join(p.dir, 'run.sh')], { stdio: ['pipe', 'pipe', 'pipe'] })
    let output = ''
    child.stdout.on('data', d => { output += d.toString('latin1') })
    const exited = new Promise<number | null>(r => child.on('exit', code => r(code)))
    const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
    try {
      for (let i = 0; i < 300 && !/^ready$/m.test(output); i++) await sleep(100)
      assert.match(output, /^ready$/m, output.slice(-300))
      child.stdin.write('hello\r')
      const code = await Promise.race([exited, sleep(30000).then(() => 'timeout' as const)])
      assert.equal(code, 0, output.slice(-300))
      assert.match(output, /^received 6 bytes, woke true$/m)
    } finally {
      child.kill('SIGKILL')
    }
  })
}

for (const arch of ['aarch64', 'riscv64']) {
  const system = () => fs.readFileSync(path.join(fixture(`os-${arch}-system`), 'core.tsx'), 'utf-8')

  test(`${arch}: a free list frame allocator with a bump heap runs the same program`, { skip: skipArch(arch), timeout: 900000 }, async () => {
    const src = system().replace('physical: bitmap', 'physical: freelist').replace('allocator: linked_list', 'allocator: bump')
    assert.ok(src.includes('freelist') && src.includes('allocator: bump'))
    const p = only(await exportOs(writeTatemono(src).dir, opts(arch + 'freelist')))
    assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  })

  test(`${arch}: os:run ram sets how much memory the kernel manages`, { skip: skipArch(arch), timeout: 900000 }, async () => {
    const src = system().replace('ram: 128M', 'ram: 256M').replace('"^frames [0-9]+ free of [0-9]+$"', '"^frames 6[0-9]{4} free of 6[0-9]{4}$"')
    assert.ok(src.includes('ram: 256M') && src.includes('6[0-9]{4}'))
    const p = only(await exportOs(writeTatemono(src).dir, opts(arch + 'ram256')))
    assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  })

  test(`${arch}: a heap placed outside RAM stops at boot with the reason, before kernel_main`, { skip: skipArch(arch), timeout: 900000 }, async () => {
    const src = system().replace('allocator: linked_list', 'allocator: linked_list\n  start: 0x20000000')
      .replace(/\/\* @arkzen:os:test:boot[\s\S]*$/, '/* @arkzen:os:test:boot\nkind: boot\ntimeout: 30\nexpect: ["^heap: "]\nforbid: ["^boot ok$"]\nexit: serial\n*/\n')
    assert.ok(src.includes('start: 0x20000000'))
    const p = only(await exportOs(writeTatemono(src).dir, opts(arch + 'bigheap')))
    assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  })
}

// ── Step 5, part 3: the scheduler on aarch64 and riscv64 ──────────────────

const schedulerVariant = (arch: string, scheduler: string, body: string, expect: string[]) => {
  const src = fs.readFileSync(path.join(fixture(`os-${arch}-scheduler`), 'core.tsx'), 'utf-8')
  const head = src.slice(0, src.indexOf('/* @arkzen:os:scheduler'))
  const tail = src.slice(src.indexOf('/* @arkzen:os:image'), src.indexOf('/* @arkzen:os:test:preemption'))
  return head + `/* @arkzen:os:scheduler\n${scheduler}*/\n\n/* @arkzen:os:source:rs:main\npart: kernel\nentry: true\n*/\nuse crate::platform::{exit_qemu, halt, QemuExit};\nuse core::sync::atomic::{AtomicU64, Ordering};\n${body}\n/* @arkzen:os:source:rs:main:end */\n\n` + tail +
    `/* @arkzen:os:test:variant\nkind: boot\ntimeout: 40\nexpect: ${JSON.stringify(expect)}\nforbid: ["exception:", "panic"]\nexit: poweroff\n*/\n`
}

for (const arch of ['aarch64', 'riscv64']) {
  test(`os-${arch}-scheduler: three tasks that never yield share the CPU, tasks end and their slots are reused`, { skip: skipArch(arch), timeout: 900000 }, async () => {
    const p = only(await exportOs(fixture(`os-${arch}-scheduler`), opts(arch + 'sched')))
    assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  })

  test(`${arch}: a cooperative scheduler runs tasks in turn, each only when another yields`, { skip: skipArch(arch), timeout: 900000 }, async () => {
    const body = `static SEQ: AtomicU64 = AtomicU64::new(0);
fn ping() { for i in 0..3 { kprintln!("ping {} seq {}", i, SEQ.fetch_add(1, Ordering::Relaxed)); scheduler::yield_now(); } }
fn pong() { for i in 0..3 { kprintln!("pong {} seq {}", i, SEQ.fetch_add(1, Ordering::Relaxed)); scheduler::yield_now(); } }
#[no_mangle]
pub extern "C" fn kernel_main() -> ! {
    scheduler::spawn("ping", ping).unwrap();
    scheduler::spawn("pong", pong).unwrap();
    for _ in 0..8 { scheduler::yield_now(); }
    kprintln!("preemptive {} tasks left {}", scheduler::PREEMPTIVE, scheduler::task_count());
    exit_qemu(QemuExit::Success);
    halt()
}`
    const expect = ['^ping 0 seq 0$', '^pong 0 seq 1$', '^ping 1 seq 2$', '^pong 1 seq 3$', '^ping 2 seq 4$', '^pong 2 seq 5$', '^preemptive false tasks left 1$']
    const src = schedulerVariant(arch, 'policy: cooperative\nmax_tasks: 6\n', body, expect)
    const p = only(await exportOs(writeTatemono(src).dir, opts(arch + 'coop')))
    assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  })

  test(`${arch}: with no idle task the CPU waits inside the scheduler until a sleeper is due`, { skip: skipArch(arch), timeout: 900000 }, async () => {
    const body = `fn sleeper() { scheduler::sleep_ticks(5); kprintln!("sleeper woke"); }
#[no_mangle]
pub extern "C" fn kernel_main() -> ! {
    scheduler::spawn("sleeper", sleeper).unwrap();
    let start = time::ticks();
    scheduler::sleep_ticks(20);
    let ticks = time::ticks() - start;
    kprintln!("main woke after {} ticks, in range {}", ticks, ticks >= 20 && ticks < 60);
    exit_qemu(QemuExit::Success);
    halt()
}`
    const src = schedulerVariant(arch, 'policy: round_robin\npreemptive: false\nmax_tasks: 4\nidle_task: false\n', body, ['^sleeper woke$', '^main woke after [0-9]+ ticks, in range true$'])
    const p = only(await exportOs(writeTatemono(src).dir, opts(arch + 'noidle')))
    assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  })

  test(`${arch}: a task keeps working while a device interrupt is handled in between`, { skip: skipArch(arch), timeout: 900000 }, async () => {
    // a spinner and the UART interrupt handler share the CPU with main, which waits for typed bytes
    const base = fs.readFileSync(path.join(fixture(`os-${arch}-system`), 'core.tsx'), 'utf-8')
    const line = arch === 'aarch64' ? 33 : 10
    const src = base.replace('/* @arkzen:os:driver:serial', '/* @arkzen:os:scheduler\npolicy: round_robin\npreemptive: true\ntick_hz: 100\nmax_tasks: 4\n*/\n\n/* @arkzen:os:driver:serial')
      .replace(/\/\* @arkzen:os:source:rs:main\n[\s\S]*?\/\* @arkzen:os:source:rs:main:end \*\//, `/* @arkzen:os:source:rs:main
part: kernel
entry: true
*/
use crate::platform::{exit_qemu, halt, QemuExit};
use core::sync::atomic::{AtomicU64, Ordering};
static SPIN: AtomicU64 = AtomicU64::new(0);
fn spinner() { loop { SPIN.fetch_add(1, Ordering::Relaxed); } }
#[no_mangle]
pub extern "C" fn kernel_main() -> ! {
    scheduler::spawn("spin", spinner).unwrap();
    kprintln!("ready");
    crate::serial::enable_rx_interrupt();
    while crate::handlers::RECEIVED.load(Ordering::Relaxed) < 6 { scheduler::yield_now(); }
    let seen = SPIN.load(Ordering::Relaxed);
    scheduler::sleep_ticks(5);
    kprintln!("received {} spinner counts {}", crate::handlers::RECEIVED.load(Ordering::Relaxed), SPIN.load(Ordering::Relaxed) > seen);
    exit_qemu(QemuExit::Success);
    halt()
}
/* @arkzen:os:source:rs:main:end */`).replace(/\/\* @arkzen:os:test:boot[\s\S]*$/, '/* @arkzen:os:test:boot\nkind: boot\ntimeout: 30\nexpect: ["^ready$"]\nexit: serial\n*/\n')
    assert.ok(src.includes('scheduler::spawn') && src.includes(`line: ${line}`))
    const p = only(await exportOs(writeTatemono(src).dir, opts(arch + 'schedirq', { test: false })))
    assert.equal(p.status, 'BUILT', JSON.stringify(p.errors))
    const child = spawn('sh', [path.join(p.dir, 'run.sh')], { stdio: ['pipe', 'pipe', 'pipe'] })
    let output = ''
    child.stdout.on('data', d => { output += d.toString('latin1') })
    const exited = new Promise<number | null>(r => child.on('exit', code => r(code)))
    const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
    try {
      for (let i = 0; i < 300 && !/^ready$/m.test(output); i++) await sleep(100)
      assert.match(output, /^ready$/m, output.slice(-300))
      child.stdin.write('hello\r')
      const code = await Promise.race([exited, sleep(30000).then(() => 'timeout' as const)])
      assert.equal(code, 0, output.slice(-300))
      assert.match(output, /^received 6 spinner counts true$/m)
    } finally {
      child.kill('SIGKILL')
    }
  })
}

// ── Step 5, part 4: the filesystem and the shell on aarch64 and riscv64 ──────────────────

for (const arch of ['aarch64', 'riscv64']) {
  test(`os-${arch}-shell: quoting, directories, ramfs and tarfs files, memory, time and a command of your own`, { skip: skipArch(arch), timeout: 900000 }, async () => {
    const p = only(await exportOs(fixture(`os-${arch}-shell`), opts(arch + 'shell')))
    assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
    const rs = fs.readFileSync(path.join(p.dir, 'src', 'shell.rs'), 'utf-8')
    assert.ok(!/pluffy|arkzen|mizumi/i.test(rs), 'the exported project stays free of Pluffy')
    assert.ok(fs.existsSync(path.join(p.dir, 'initrd.tar')))
  })

  // The shell reads the serial port: this types into the terminal the way a person would, with escape
  // sequences for the arrow keys, and ends with the shutdown command.
  for (const paging of [false, true]) test(`${arch}: typing in the terminal works${paging ? ' with the MMU on and guard pages' : ''} (line editing, history, Ctrl-C, Ctrl-U, files, shutdown)`, { skip: skipArch(arch), timeout: 900000 }, async () => {
    const src = fs.readFileSync(path.join(fixture(`os-${arch}-shell`), 'core.tsx'), 'utf-8')
      .replace('/* @arkzen:os:memory\nphysical: bitmap\n', paging ? '/* @arkzen:os:memory\nphysical: bitmap\nguard_pages: true\npaging:\n  kernel_mapping: identity\n' : '/* @arkzen:os:memory\nphysical: bitmap\n')
      .replace('    exit_qemu(QemuExit::Success);\n    halt()\n}', '    shell::run()\n}')
      .replace(/\/\* @arkzen:os:test:shell[\s\S]*$/, '/* @arkzen:os:test:shell\nkind: boot\ntimeout: 60\nexpect: ["^shell fixture ready$"]\nexit: serial\n*/\n')
    assert.ok(src.includes('shell::run()') && src.includes('guard_pages') === paging)
    const w = writeTatemono(src)
    fs.cpSync(path.join(fixture(`os-${arch}-shell`), 'assets'), path.join(w.dir, 'assets'), { recursive: true })
    const p = only(await exportOs(w.dir, opts(arch + 'shellrx' + (paging ? 'mmu' : ''), { test: false })))
    assert.equal(p.status, 'BUILT', JSON.stringify(p.errors))
    const child = spawn('sh', [path.join(p.dir, 'run.sh')], { stdio: ['pipe', 'pipe', 'pipe'] })
    let output = ''
    child.stdout.on('data', d => { output += d.toString('latin1') })
    const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
    const waitFor = async (re: RegExp, ms = 60000) => {
      const end = Date.now() + ms
      while (Date.now() < end) { if (re.test(output)) return; await sleep(100) }
      throw new Error(`never saw ${re}; output ended with ${JSON.stringify(output.slice(-300))}`)
    }
    const exited = new Promise<number | null>(r => child.on('exit', code => r(code)))
    try {
      await waitFor(/\[nosuch\] -> 127\n[\s\S]*> $/)
      child.stdin.write('echo serial-one\r')
      await waitFor(/^serial-one$/m)
      child.stdin.write('echo serial-two\r\n')               // CR LF is one Enter
      await waitFor(/^serial-two$/m)
      child.stdin.write('echo ac\x1b[Db\r')                  // Left, then b: echo abc
      await waitFor(/^abc$/m)
      child.stdin.write('\x1b[A\x7f\r')                      // Up recalls it, Backspace edits: echo ab
      await waitFor(/^ab$/m)
      child.stdin.write('echo dropped\x03echo cleared\x15echo kept\r')
      await waitFor(/^kept$/m)
      child.stdin.write('cat /etc/motd\r')
      await waitFor(/^welcome to the ram disk$/m)
      child.stdin.write('mkdir /tmp\rwrite /tmp/typed.txt typed over the uart\rcat /tmp/typed.txt\r')
      await waitFor(/^typed over the uart$/m)
      child.stdin.write('history\r')
      await waitFor(/^ {2}1 {2}echo serial-one$/m)
      child.stdin.write('shutdown\r')
      const code = await Promise.race([exited, sleep(20000).then(() => 'timeout' as const)])
      assert.equal(code, 0, 'the machine powered off')
      assert.ok(!/^dropped$/m.test(output) && !/^cleared$/m.test(output), 'cancelled and cleared lines never run')
      assert.match(output, /^ {2}2 {2}echo serial-two$/m)
      assert.match(output, /^ {2}3 {2}echo abc$/m)
    } finally {
      child.kill('SIGKILL')
    }
  })
}

// ── Step 5, part 5: page tables on aarch64 and riscv64 ─────────────────────────────

for (const arch of ['aarch64', 'riscv64']) {
  test(`os-${arch}-paging: MMU on, identity map, a page seen at two addresses, a split page, guard pages`, { skip: skipArch(arch), timeout: 900000 }, async () => {
    const p = only(await exportOs(fixture(`os-${arch}-paging`), opts(arch + 'paging')))
    assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  })

  // Touching a guard page is a page fault: the handler prints what it was and the address, and the kernel stops.
  // aarch64: a data abort from the current level, translation fault at level 3, caused by a write (esr 0x96000047).
  // riscv64: a store page fault (scause 0xf).
  const fault = arch === 'aarch64'
    ? '"^exception: .*esr 0x96000047, elr 0x[0-9a-f]+, far 0x[0-9a-f]+000\\\\)$"'
    : '"^exception: .*scause 0xf, sepc 0x[0-9a-f]+, stval 0x[0-9a-f]+000\\\\)$"'
  for (const which of ['stack', 'heap']) {
    test(`${arch}: writing to the ${which} guard page is a page fault and the kernel stops`, { skip: skipArch(arch), timeout: 900000 }, async () => {
      const src = fs.readFileSync(path.join(fixture(`os-${arch}-paging`), 'core.tsx'), 'utf-8')
      const a = src.indexOf('    kprintln!("boot ok");')
      const b = src.indexOf('/* @arkzen:os:source:rs:main:end */')
      const guard = which === 'stack' ? 'paging::stack_guard()' : 'heap::end_guard()'
      const body = `    kprintln!("boot ok");\n    let guard = ${guard};\n    kprintln!("guard {}", guard & 0xFFF);\n    unsafe { core::ptr::write_volatile(guard as *mut u8, 1) };\n    kprintln!("after the guard");\n    halt()\n}\n`
      const t = src.indexOf('/* @arkzen:os:test:boot')
      const test = `/* @arkzen:os:test:boot\nkind: boot\ntimeout: 30\nexpect: ["^boot ok$", "^guard 0$", ${fault}]\nforbid: ["^after the guard"]\nexit: serial\n*/\n`
      const out = src.slice(0, a) + body + src.slice(b, t) + test
      const p = only(await exportOs(writeTatemono(out).dir, opts(`${arch}${which}guard`)))
      assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
    })
  }
}

// The same kernels with the MMU on: the scheduler, the filesystem and the shell (typed input is tested with the
// shell tests above) do not care, and neither does a free list, a RAM size that is not a multiple of 2 MiB (the last block is mapped by pages)
// or paging without guard pages.
for (const arch of ['aarch64', 'riscv64']) {
  const withPaging = (name: string, memory = 'guard_pages: true\npaging:\n  kernel_mapping: identity\n') =>
    fs.readFileSync(path.join(fixture(name), 'core.tsx'), 'utf-8').replace('/* @arkzen:os:memory\nphysical: bitmap\n', `/* @arkzen:os:memory\nphysical: bitmap\n${memory}`)
  for (const kind of ['scheduler', 'shell']) {
    test(`os-${arch}-${kind} with the MMU on and guard pages`, { skip: skipArch(arch), timeout: 900000 }, async () => {
      const src = withPaging(`os-${arch}-${kind}`)
      assert.ok(src.includes('guard_pages: true'))
      const w = writeTatemono(src)
      if (fs.existsSync(path.join(fixture(`os-${arch}-${kind}`), 'assets'))) fs.cpSync(path.join(fixture(`os-${arch}-${kind}`), 'assets'), path.join(w.dir, 'assets'), { recursive: true })
      const p = only(await exportOs(w.dir, opts(`${arch}${kind}paging`)))
      assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
    })
  }
  test(`${arch}: paging without guard pages, with a free list, a bump heap and a RAM size that is not a multiple of 2 MiB`, { skip: skipArch(arch), timeout: 900000 }, async () => {
    let src = fs.readFileSync(path.join(fixture(`os-${arch}-paging`), 'core.tsx'), 'utf-8')
    src = src.replace('guard_pages: true\n', '').replace('physical: bitmap', 'physical: freelist').replace('allocator: linked_list', 'allocator: bump').replace('ram: 128M', 'ram: 129M')
    const a = src.indexOf('    kprintln!("boot ok");')
    const b = src.indexOf('/* @arkzen:os:source:rs:main:end */')
    const body = `    kprintln!("boot ok");\n    kprintln!("paging on {}", paging::enabled());\n    let ram = memory::regions()[0];\n    let end = ram.base + ram.length;\n    kprintln!("ram is {} MiB", ram.length >> 20);\n    kprintln!("last page mapped {}", paging::translate(end - 4096) == Some(end - 4096));\n    kprintln!("past the end unmapped {}", paging::translate(end).is_none());\n    let v: alloc::vec::Vec<u32> = (0..1000).collect();\n    kprintln!("heap {}", v.iter().map(|x| *x as u64).sum::<u64>());\n    exit_qemu(QemuExit::Success);\n    halt()\n}\n`
    const t = src.indexOf('/* @arkzen:os:test:boot')
    const test = '/* @arkzen:os:test:boot\nkind: boot\ntimeout: 30\nexpect: ["^boot ok$", "^paging on true$", "^ram is 129 MiB$", "^last page mapped true$", "^past the end unmapped true$", "^heap 499500$"]\nforbid: ["exception:", "panic", "paging:", "memory:", "heap:"]\nexit: poweroff\n*/\n'
    const out = src.slice(0, a) + body + src.slice(b, t) + test
    const p = only(await exportOs(writeTatemono(out).dir, opts(`${arch}paging2`)))
    assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  })
}

// ── Step 5, part 6: user mode and syscalls on aarch64 and riscv64 ─────────────────
// Programs run at EL0 (aarch64, svc) or in U-mode (riscv64, ecall). The fixture checks the ELF loader, six syscall
// arguments, the isolation of the kernel (a read and a write of kernel memory fault, a kernel pointer is refused by
// a syscall), an illegal and a privileged instruction, timer interrupts taken in user mode, and running again.

for (const arch of ['aarch64', 'riscv64']) {
  const userland = () => fs.readFileSync(path.join(fixture(`os-${arch}-userland`), 'core.tsx'), 'utf-8')
  test(`os-${arch}-userland: programs run in user mode, make syscalls and cannot touch the kernel`, { skip: skipArch(arch), timeout: 900000 }, async () => {
    const p = only(await exportOs(fixture(`os-${arch}-userland`), opts(arch + 'userland')))
    assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  })

  test(`${arch}: user mode with a heap and guard pages (the heap stays out of the user region)`, { skip: skipArch(arch), timeout: 900000 }, async () => {
    const src = userland().replace('physical: bitmap\n', 'physical: bitmap\nguard_pages: true\nheap:\n  allocator: linked_list\n  initial_size: 1M\n  max_size: 4M\n').replace('features: [serial_log, scheduler]', 'features: [serial_log, scheduler, heap]')
    assert.ok(src.includes('guard_pages: true'))
    const p = only(await exportOs(writeTatemono(src).dir, opts(`${arch}userheap`)))
    assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  })

  test(`${arch}: user mode on the smallest RAM it accepts (72 MiB)`, { skip: skipArch(arch), timeout: 900000 }, async () => {
    const p = only(await exportOs(writeTatemono(userland().replace('ram: 128M', 'ram: 72M')).dir, opts(`${arch}user72`)))
    assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  })
}

// The shell's run command, with the filesystem, the shell, the MMU and user mode in one kernel.
for (const [arch, mapping] of [['aarch64', 'identity'], ['riscv64', 'identity'], ['aarch64', 'higher_half'], ['riscv64', 'higher_half']]) {
  test(`${arch}: the shell's run command starts a user program (shell, filesystem, MMU and user mode together, ${mapping} kernel)`, { skip: skipArch(arch), timeout: 900000 }, async () => {
    const mode = arch === 'aarch64' ? 'EL0' : 'U-mode'
    const u = fs.readFileSync(path.join(fixture(`os-${arch}-userland`), 'core.tsx'), 'utf-8')
    const block = (name: string) => { const a = u.indexOf(`/* @arkzen:os:${name}`); return u.slice(a, u.indexOf('*/', a) + 3) }
    const between = (from: string, to: string) => { const a = u.indexOf(from); return u.slice(a, u.indexOf(to, a) + to.length) }
    const syscalls = ['syscall:write', 'syscall:exit', 'syscall:getticks', 'syscall:add'].map(block).join('\n')
    const hello = between('/* @arkzen:os:source:rs:hello\n', '/* @arkzen:os:source:rs:hello:end */')
    const kernelSys = between('/* @arkzen:os:source:rs:syscalls\n', '/* @arkzen:os:source:rs:syscalls:end */')
    const src = fs.readFileSync(path.join(fixture(`os-${arch}-shell`), 'core.tsx'), 'utf-8')
      .replace('kind: kernel\n', 'kind: os\n')
      .replace('features: [serial_log, heap]', 'features: [serial_log, heap, scheduler]')
      .replace('/* @arkzen:os:memory\nphysical: bitmap\n', `/* @arkzen:os:memory\nphysical: bitmap\nguard_pages: true\npaging:\n  kernel_mapping: ${mapping}\n`)
      .replace('/* @arkzen:os:fs\n', `/* @arkzen:os:scheduler\npolicy: round_robin\npreemptive: true\ntick_hz: 100\nmax_tasks: 8\n*/\n\n${syscalls}\n/* @arkzen:os:userland:hello\nlanguage: rs\nentry: main\nlibc: none\n*/\n\n/* @arkzen:os:fs\n`)
      .replace('builtins: [help,', 'builtins: [run, help,')
      .replace('    check("nosuch");\n\n    // The test ends here.', '    check("run");\n    check("run hello");\n    check("run nosuch");\n    check("nosuch");\n\n    // The test ends here.')
      .replace('/* @arkzen:os:image', `${kernelSys}\n\n${hello}\n\n/* @arkzen:os:image`)
      .replace(/\/\* @arkzen:os:test:shell[\s\S]*$/, `/* @arkzen:os:test:shell\nkind: boot\ntimeout: 60\nexpect: ["^shell fixture ready$", "^programs: hello$", "^hello from ${mode}$", "^six arguments ok$", "^hello exited with 7$", "^\\\\[run hello\\\\] -> 7$", "^run: nosuch: no program with that name$", "^\\\\[run nosuch\\\\] -> 1$"]\nforbid: ["exception:", "panic", "^memory: ", "^heap: [^0-9]", "^userland:"]\nexit: poweroff\n*/\n`)
    assert.ok(src.includes('kind: os') && src.includes('check("run hello")') && src.includes('os:userland:hello'))
    const w = writeTatemono(src)
    fs.cpSync(path.join(fixture(`os-${arch}-shell`), 'assets'), path.join(w.dir, 'assets'), { recursive: true })
    const p = only(await exportOs(w.dir, opts(`${arch}shellrun${mapping}`)))
    assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  })
}

// ── Step 5, part 7: W^X for the kernel image on aarch64 and riscv64 ──────────────────
// With paging on, .text is read and execute only, .rodata is read only, and every other page of RAM is read and
// write and never executed. Each of these must stop the kernel with a page fault (the fixture itself proves that
// a page runs after protect() makes it executable).
for (const arch of ['aarch64', 'riscv64']) {
  const write = arch === 'aarch64' ? '"^exception: .*esr 0x9600004f, elr 0x[0-9a-f]+, far 0x[0-9a-f]+\\\\)$"' : '"^exception: .*scause 0xf, sepc 0x[0-9a-f]+, stval 0x[0-9a-f]+\\\\)$"'
  const exec = arch === 'aarch64' ? '"^exception: .*esr 0x8600000f, elr 0x[0-9a-f]+, far 0x[0-9a-f]+\\\\)$"' : '"^exception: .*scause 0xc, sepc 0x[0-9a-f]+, stval 0x[0-9a-f]+\\\\)$"'
  const cases: [string, string, string][] = [
    ['writing to the kernel code', 'unsafe { core::ptr::write_volatile(kernel_main as usize as *mut u8, 0) };', write],
    ['writing to read only data', 'static MESSAGE: [u8; 16] = *b"read only data!\0";\n    unsafe { core::ptr::write_volatile(core::hint::black_box(MESSAGE.as_ptr()) as *mut u8, 0) };', write],
    ['running code from a data page', 'let page = memory::alloc_frame().unwrap();\n    let run: extern "C" fn() = unsafe { core::mem::transmute(page as usize) };\n    run();', exec],
    ['writing to a page that protect() made executable', 'let page = memory::alloc_frame().unwrap();\n    paging::protect(page, paging::EXECUTABLE).unwrap();\n    unsafe { core::ptr::write_volatile(page as *mut u8, 1) };', write],
  ]
  for (const [what, code, expect] of cases) {
    test(`${arch}: W^X: ${what} is a page fault`, { skip: skipArch(arch), timeout: 900000 }, async () => {
      const src = fs.readFileSync(path.join(fixture(`os-${arch}-paging`), 'core.tsx'), 'utf-8')
      const a = src.indexOf('    kprintln!("boot ok");')
      const b = src.indexOf('/* @arkzen:os:source:rs:main:end */')
      const body = `    kprintln!("boot ok");\n    ${code}\n    kprintln!("after the fault");\n    halt()\n}\n`
      const t = src.indexOf('/* @arkzen:os:test:boot')
      const test = `/* @arkzen:os:test:boot\nkind: boot\ntimeout: 30\nexpect: ["^boot ok$", ${expect}]\nforbid: ["^after the fault"]\nexit: serial\n*/\n`
      const out = src.slice(0, a) + body + src.slice(b, t) + test
      const p = only(await exportOs(writeTatemono(out).dir, opts(`${arch}wx${what.length}`)))
      assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
    })
  }
}

// ── Step 5, part 8: the higher half kernel on aarch64 and riscv64 ─────────────────────
// The kernel is linked at the physical address plus an offset (upper half of the address space), a small .boot
// section runs at the physical address with the MMU off, turns it on with an early table and jumps to the high
// address. Devices, the heap and the user region keep their low addresses.
for (const arch of ['aarch64', 'riscv64']) {
  const higher = (src: string) => src.includes('kernel_mapping: identity') ? src.replace('kernel_mapping: identity', 'kernel_mapping: higher_half') : src.replace('physical: bitmap\n', 'physical: bitmap\nguard_pages: true\npaging:\n  kernel_mapping: higher_half\n')

  test(`os-${arch}-higher-half: the kernel runs at a high address, low aliases, devices and the heap still work`, { skip: skipArch(arch), timeout: 900000 }, async () => {
    const p = only(await exportOs(fixture(`os-${arch}-higher-half`), opts(arch + 'highhalf')))
    assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
    const ld = fs.readFileSync(path.join(p.dir, 'linker.ld'), 'utf-8')
    assert.ok(ld.includes('.boot :') && ld.includes('AT(ADDR(.text)'), 'the linker script splits .boot from the high kernel')
  })

  test(`${arch}: the higher half kernel also does user mode, the scheduler and timer interrupts`, { skip: skipArch(arch), timeout: 900000 }, async () => {
    const src = higher(fs.readFileSync(path.join(fixture(`os-${arch}-userland`), 'core.tsx'), 'utf-8'))
    assert.ok(src.includes('higher_half'))
    const p = only(await exportOs(writeTatemono(src).dir, opts(`${arch}highuser`)))
    assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  })

  test(`${arch}: os:boot higher_half: true turns it on too, and a write to the kernel code through the high address is a page fault`, { skip: skipArch(arch), timeout: 900000 }, async () => {
    const write = arch === 'aarch64' ? '"^exception: .*esr 0x9600004f, elr 0x[0-9a-f]+, far 0xffffff80[0-9a-f]+\\\\)$"' : '"^exception: .*scause 0xf, sepc 0x[0-9a-f]+, stval 0xffffffc0[0-9a-f]+\\\\)$"'
    const src = fs.readFileSync(path.join(fixture(`os-${arch}-paging`), 'core.tsx'), 'utf-8')
    const a = src.indexOf('    kprintln!("boot ok");')
    const b = src.indexOf('/* @arkzen:os:source:rs:main:end */')
    const body = '    kprintln!("boot ok");\n    unsafe { core::ptr::write_volatile(kernel_main as usize as *mut u8, 0) };\n    kprintln!("after the fault");\n    halt()\n}\n'
    const t = src.indexOf('/* @arkzen:os:test:boot')
    const test = `/* @arkzen:os:test:boot\nkind: boot\ntimeout: 30\nexpect: ["^boot ok$", ${write}]\nforbid: ["^after the fault"]\nexit: serial\n*/\n`
    const out = (src.slice(0, a) + body + src.slice(b, t) + test).replace('stack_size: 64K\n', 'stack_size: 64K\nhigher_half: true\n').replace('paging:\n  kernel_mapping: identity\n', '')
    assert.ok(out.includes('higher_half: true') && !out.includes('kernel_mapping'))
    const p = only(await exportOs(writeTatemono(out).dir, opts(`${arch}highboot`)))
    assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  })
}

// ── Step 6, part 1: bootapp, unikernel and bootloader ────────────────────────────────
// A boot app and a unikernel write fn app_main(); the generated kernel_main calls it and powers the machine off.
// A bootloader is a BIOS boot sector (and a second stage) written in NASM assembly, built into a raw disk image.
for (const [name, arch] of [['x86', 'x86_64'], ['aarch64', 'aarch64'], ['riscv64', 'riscv64']]) {
  for (const kind of ['bootapp', 'unikernel']) {
    test(`os-${name}-${kind}: a ${kind} runs its app_main and powers the machine off (${arch})`, { skip: arch === 'x86_64' ? false : skipArch(arch), timeout: 900000 }, async () => {
      const p = only(await exportOs(fixture(`os-${name}-${kind}`), opts(`${name}${kind}`)))
      assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
      const main = fs.readFileSync(path.join(p.dir, 'src', 'main.rs'), 'utf-8')
      assert.match(main, /pub extern "C" fn kernel_main\(\) -> !/)
      assert.match(main, /app_main\(\);/)
    })
  }
}

test('os-x86-bootloader: a two stage BIOS bootloader reads stage 2 from disk and enters protected mode', { timeout: 300000 }, async () => {
  const p = only(await exportOs(fixture('os-x86-bootloader'), opts('x86bootloader')))
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  const img = fs.readFileSync(path.join(p.dir, 'images', 'stage-x86_64.img'))
  assert.equal(img.length, 0x100000)
  assert.equal(img[510], 0x55)
  assert.equal(img[511], 0xAA)
  assert.ok(fs.existsSync(path.join(p.dir, 'images', 'stage-x86_64.img.sha256')))
  for (const f of ['src/boot.asm', 'src/lib.asm', 'src/stage1.asm', 'src/stage2.asm', 'build.sh', 'run.sh', 'README.md']) assert.ok(fs.existsSync(path.join(p.dir, f)), f)
})

const bootloaderSource = (stage1: string, extra = '') => fs.readFileSync(path.join(fixture('os-x86-bootloader'), 'core.tsx'), 'utf-8')
  .replace(/\/\* @arkzen:os:source:asm:stage1\n[\s\S]*?\/\* @arkzen:os:source:asm:stage1:end \*\/\n/, `/* @arkzen:os:source:asm:stage1\npart: boot\narch: x86_64\nentry: true\n*/\n${stage1}\n/* @arkzen:os:source:asm:stage1:end */\n`)
  .replace(/\/\* @arkzen:os:source:asm:stage2\n[\s\S]*?\/\* @arkzen:os:source:asm:stage2:end \*\/\n/, extra)
  .replace(/expect: \[[^\n]*\]/, 'expect: ["^only stage 1$"]')

test('a bootloader with only a boot sector works, and a boot sector that does not fit in 510 bytes is reported', { timeout: 300000 }, async () => {
  const ok = only(await exportOs(writeTatemono(bootloaderSource('    mov     si, msg\n    call    serial_puts\n    jmp     exit_success\nmsg: db "only stage 1", 10, 0')).dir, opts('x86bootloader1')))
  assert.equal(ok.status, 'VERIFIED', JSON.stringify(ok.errors) + JSON.stringify(ok.tests))
  assert.equal(fs.readFileSync(path.join(ok.dir, 'images', 'stage-x86_64.img')).length, 0x100000)
  const big = only(await exportOs(writeTatemono(bootloaderSource('    jmp exit_success\n    times 600 db 0x90')).dir, opts('x86bootloaderbig')))
  assert.equal(big.status, 'BUILD FAILED')
  assert.ok(big.errors.some((e: string) => e.includes('510 bytes')), JSON.stringify(big.errors))
})

// ── Step 7, part 1: firmware for ARM Cortex-M boards ─────────────────────────────────
// kind: firmware is bare metal Rust with no dependencies. The generated vector table, reset handler (which copies
// .data and zeroes .bss), linker script for the board's flash and RAM, and, on the boards QEMU can run, a UART console
// and a semihosting exit. A real board is built and its image is checked; it is never run.
const firmwareSource = (board = 'lm3s6965', changes: Record<string, string> = {}) => {
  let s = fs.readFileSync(path.join(fixture(`os-firmware-${board}`), 'core.tsx'), 'utf-8')
  for (const [from, to] of Object.entries(changes)) { assert.ok(s.includes(from), from); s = s.replace(from, to) }
  return s
}
const hasQemuArm = spawnSync('qemu-system-arm', ['--version']).status === 0

for (const board of ['lm3s6965', 'mps2', 'microbit', 'lm3s811evb', 'mps2-an386', 'netduino2']) {
  test(`os-firmware-${board}: Cortex-M firmware runs in QEMU, .data is copied and .bss is zeroed`, { skip: !hasQemuArm, timeout: 900000 }, async () => {
    const p = only(await exportOs(fixture(`os-firmware-${board}`), opts(`fw${board}`)))
    assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
    const elf = fs.readFileSync(path.join(p.dir, 'images', 'counter-arm-cortex-m.elf'))
    assert.equal(elf.readUInt16LE(18), 40, 'EM_ARM')
    const bin = fs.readFileSync(path.join(p.dir, 'images', 'counter-arm-cortex-m.bin'))
    assert.ok(bin.readUInt32LE(4) & 1, 'the reset vector has the Thumb bit')
    assert.ok(fs.existsSync(path.join(p.dir, 'images', 'counter-arm-cortex-m.bin.sha256')))
    assert.match(fs.readFileSync(path.join(p.dir, 'run.sh'), 'utf-8'), /exec .*qemu-system-arm.* -semihosting-config enable=on,target=native/)
    assert.ok(p.notes.some((n: string) => n.startsWith('size: flash')), JSON.stringify(p.notes))
  })
}

for (const [board, base, sp] of [['stm32f103', 0x0800_0000, 0x2000_5000], ['nrf52840', 0, 0x2004_0000]] as const) {
  test(`os-firmware-${board}: a real board is built and its image checked, never run`, { timeout: 900000 }, async () => {
    const p = only(await exportOs(fixture(`os-firmware-${board}`), opts(`fw${board}`)))
    assert.equal(p.status, 'BUILT', JSON.stringify(p.errors))
    assert.ok(p.skipped.some((s: any) => /never started/.test(s.reason)), JSON.stringify(p.skipped))
    const bin = fs.readFileSync(path.join(p.dir, 'images', 'blinky-arm-cortex-m.bin'))
    assert.equal(bin.readUInt32LE(0), sp, 'the vector table starts with the end of RAM')
    assert.ok(p.images.some((i: any) => i.format === 'bin' && i.note.includes(`0x${base.toString(16)}`)), JSON.stringify(p.images))
    assert.ok(!fs.existsSync(path.join(p.dir, 'src', 'uart.rs')), 'no console is generated for a board that cannot be run')
    assert.ok(!fs.existsSync(path.join(p.dir, 'run.sh')))
    assert.match(fs.readFileSync(path.join(p.dir, 'README.md'), 'utf-8'), /never runs a flash tool/)
  })
}

test('firmware: a panic and a hard fault are reported on the console and stop QEMU with a failure', { skip: !hasQemuArm, timeout: 900000 }, async () => {
  const mainOf = (body: string) => (firmwareSource('lm3s6965').replace(/#\[no_mangle\]\s*pub extern "C" fn main\(\) -> ! \{[\s\S]*?\n\}\n\/\* @arkzen:os:source:rs:main:end/, `#[no_mangle]\npub extern "C" fn main() -> ! {\n${body}\n}\n/* @arkzen:os:source:rs:main:end`)
    .replace(/expect: \[[^\n]*\]/, 'expect: ["^up$"]').replace(/forbid: \[[^\n]*\]\n/, '').replace('exit: poweroff', 'exit: serial'))
  const panic = only(await exportOs(writeTatemono(mainOf('    kprintln!("up");\n    panic!("on purpose")')).dir, opts('fwpanic')))
  assert.equal(panic.status, 'VERIFIED', JSON.stringify(panic.errors) + JSON.stringify(panic.tests))
  const fault = only(await exportOs(writeTatemono(mainOf('    kprintln!("up");\n    unsafe { core::arch::asm!("udf #0") };\n    loop {}')).dir, opts('fwfault')))
  assert.equal(fault.status, 'VERIFIED', JSON.stringify(fault.errors) + JSON.stringify(fault.tests))
  const log = fs.readFileSync(path.join(panic.dir, 'src', 'main.rs'), 'utf-8')
  assert.match(log, /fn panic\(info/)
})

test('firmware: a program that does not fit in the board\'s flash fails the build with the linker error', { skip: !hasQemuArm, timeout: 900000 }, async () => {
  const big = firmwareSource('lm3s6965', { 'static GREETING: &str = "firmware up";': 'static GREETING: &str = "firmware up";\nstatic BIG: [u8; 300_000] = [7; 300_000];' }).replace('kprintln!("{}", GREETING);', 'kprintln!("{}", GREETING);\n    kprintln!("{}", unsafe { core::ptr::read_volatile(&BIG[1234]) });')
  const p = only(await exportOs(writeTatemono(big).dir, opts('fwbig')))
  assert.equal(p.status, 'BUILD FAILED')
  assert.ok(p.errors.some((e: string) => /FLASH|overflow/i.test(e)), JSON.stringify(p.errors).slice(0, 400))
})

// ── UEFI application: built for x86_64-unknown-uefi and booted with OVMF ──
// @ts-ignore: plain JavaScript module
import { findOvmf } from '../rs/uefi.js'
const skipUefi = skip || (findOvmf().ok ? false : 'OVMF is not installed')
test('os-x86-uefi: build the EFI application, check its PE header and boot it with OVMF', { skip: skipUefi, timeout: 900000 }, async () => {
  const report = await exportOs(fixture('os-x86-uefi'), opts('uefi'))
  const p = only(report)
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  assert.equal(p.tests[0].status, 'PASS')
  assert.match(p.tests[0].output, /primes below 100: 25/)
  const efi = path.join(p.dir, 'images', 'tiny-uefi-x86_64.efi')
  const bytes = fs.readFileSync(efi)
  assert.equal(bytes.readUInt16LE(0), 0x5a4d)
  assert.ok(fs.existsSync(path.join(p.dir, 'images', 'esp', 'EFI', 'BOOT', 'BOOTX64.EFI')))
})

const skipUefiA64 = skipA64 || (findOvmf('aarch64').ok ? false : 'AAVMF is not installed')
test('os-aarch64-uefi: build the aarch64 EFI application and boot it with AAVMF', { skip: skipUefiA64, timeout: 900000 }, async () => {
  const report = await exportOs(fixture('os-aarch64-uefi'), opts('uefi-a64'))
  const p = only(report)
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  assert.match(p.tests[0].output, /primes below 100: 25/)
  assert.ok(fs.existsSync(path.join(p.dir, 'images', 'esp', 'EFI', 'BOOT', 'BOOTAA64.EFI')))
})

test('os-x86-uefi-kernel: a kernel started through UEFI by the generated EFI stub, booted with OVMF', { skip: skipUefi, timeout: 900000 }, async () => {
  const report = await exportOs(fixture('os-x86-uefi-kernel'), opts('uefi-kernel'))
  const p = only(report)
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  assert.equal(p.tests[0].status, 'PASS')
  assert.match(p.tests[0].output, /pluffy uefi stub: kernel loaded at 0x100000/)
  assert.ok(fs.existsSync(path.join(p.dir, 'images', 'esp', 'EFI', 'BOOT', 'BOOTX64.EFI')))
})

test('os-aarch64-uefi-kernel: an aarch64 kernel started through UEFI by the generated EFI stub, booted with AAVMF', { skip: skipUefiA64, timeout: 900000 }, async () => {
  const report = await exportOs(fixture('os-aarch64-uefi-kernel'), opts('uefi-kernel-a64'))
  const p = only(report)
  assert.equal(p.status, 'VERIFIED', JSON.stringify(p.errors) + JSON.stringify(p.tests))
  assert.match(p.tests[0].output, /pluffy uefi stub: kernel loaded at 0x40080000/)
  assert.ok(fs.existsSync(path.join(p.dir, 'images', 'esp', 'EFI', 'BOOT', 'BOOTAA64.EFI')))
})

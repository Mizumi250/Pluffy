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
import { screenshot, count } from './screenshot'

const rust = findRust()
const missing: string[] = []
if (!rust.ok) missing.push(`a Rust toolchain that can build core (${rust.missing.join(', ')})`)
if (!hasTool('qemu-system-x86_64')) missing.push('qemu-system-x86_64')
if (!hasTool('objcopy')) missing.push('objcopy')
const skip = process.env.PLUFFY_OS_SKIP_BOOT ? 'PLUFFY_OS_SKIP_BOOT is set' : missing.length ? `not installed: ${missing.join(', ')}` : false
const skipIso = skip || (hasTool('grub-mkrescue') ? false : 'grub-mkrescue is not installed')

// PLUFFY_OS_TARGET_DIR reuses one compiled core between runs (it is not removed). Without it, core is compiled
// into the temp folder, which is removed when the run ends.
const targetDir = process.env.PLUFFY_OS_TARGET_DIR ?? path.join(tmpRoot, 'cargo-target')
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

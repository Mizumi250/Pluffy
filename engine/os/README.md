# engine/os

Pluffy's operating system engine: kernels, operating systems, bootloaders, firmware, host drivers and distribution configuration from `@arkzen:os:*` blocks.
Plan: `PLUFFY_OS_PLAN.md` (section 17 is the progress log).

## Status

| Step | State |
|---|---|
| 1. Register the `os` family (parser, validator, types, scaffold, VS Code) | done |
| 2. `engine/os/common/` and the Rust `x86_64` bare kernel: boot, serial driver, image, headless QEMU boot test | done |
| 3. Memory, interrupts, core drivers | done: interrupts, timer, memory, keyboard, VGA text console |
| 4. Scheduler, syscalls, userland, filesystem, shell | in progress: the scheduler is done; syscalls, ring 3 userland with an ELF loader, the filesystem and the shell are not |
| 5 to 10. Other architectures, bootloader kinds, firmware, distro, host drivers, tooling | not started |

## What builds today

`kind: kernel`, `arch: x86_64`, `language: rs`, with these boot paths:

| `os:boot` | Image | How it boots |
|---|---|---|
| `firmware: direct`, `loader: custom` or `none` | `elf` (Multiboot ELF32), `bin` | QEMU `-kernel` |
| `firmware: bios`, `loader: grub` | `iso` (GRUB) | QEMU `-cdrom` |

On top of that, these blocks generate real code (all verified by booting, see the tests):

| Block | Generates | Supported |
|---|---|---|
| `os:interrupts` | `gdt.rs` (GDT and TSS, a separate stack for double faults), `idt.rs` (IDT, exception and IRQ dispatch, 8259 PIC), `time.rs` (PIT tick counter, `time::ticks()`, `wait_ticks()`) | `controller: pic`, timer `source: pit`, `hz` 19 to 100000 |
| `os:memory` | `memory.rs` (Multiboot memory map, 4 KiB frame allocator), `heap.rs` (global allocator, so `Box`, `Vec`, `String` work), `paging.rs` (map, unmap, translate, guard pages) | `physical: bitmap` or `freelist`, heap `linked_list` or `bump` (grows up to `max_size`), `guard_pages`; the kernel stays identity mapped in the first GiB |

| `os:driver` class `keyboard` | `keyboard.rs`: PS/2 keyboard, scancode set 1, US layout. `keyboard::read_char()`, `poll()`, shift, caps lock, ctrl, alt, arrows and function keys decoded into `KeyEvent`s | `model: interrupt` (needs `os:interrupts` with `controller: pic`; the IRQ is wired and unmasked for you) or `model: polling`; `handler: <source>::<fn>` is called with each `&KeyEvent` |
| `os:driver` class `framebuffer` | `vga.rs`: an 80x25 VGA text console at `0xB8000`: `vprint!`, `vprintln!`, colours, scrolling, `clear()`, a cursor. With `os:config` `features: [framebuffer_console]`, `kprint!` is mirrored to the screen | text mode only. A linear framebuffer needs loader support and is not generated yet |

| `os:scheduler` | `scheduler.rs`: kernel tasks with their own stacks and a context switch. `scheduler::spawn(name, fn)`, `yield_now()`, `exit()`, `sleep_ticks(n)`, `current_id()`, `task_count()`, `switches()`. The boot context is task 0 (`main`). An idle task runs when nothing else can | `policy: round_robin` (preemptive by the timer, `tick_hz` sets the slice) or `cooperative`, `max_tasks`, `stack_size`, `idle_task`; one CPU. Preemption needs an `os:interrupts` timer. `priority`, `mlfq` and `smp: true` are refused |

Handlers you reference from `os:interrupts` are plain functions in your own sources: an IRQ handler is `pub fn name()`, an exception handler is `pub fn name(frame: &mut crate::idt::ExceptionFrame)`. An exception without a handler prints `exception: <name> (vector N) ...` and halts. With a timer or irqs declared, interrupts are switched on just before `kernel_main`.

Anything else is refused with the reason (for example `uefi`, `limine`, `bootloader_crate`, `higher_half: true`, `controller: apic`, `physical: buddy`, heap `slab`, other kinds, other architectures, other languages). Blocks that are declared but not generated yet (syscalls, drivers other than the serial, keyboard and framebuffer ones, filesystem, userland, shell, assets) are listed as notes in the report so nothing is silently ignored.

## Use

```
npm install                                        this folder's own dependencies
npm test                                           sync the shared files, then run every test (it builds and boots real kernels)

node engine/os/bin.js check  os-tiny-kernel        read, validate, show what can be generated
node engine/os/bin.js export os-tiny-kernel        generate, build, make images, boot test
node engine/os/bin.js run    os-tiny-kernel        boot the image, serial output in your terminal
```

A boot test can type: `input: ["h", "shift-a", "ret"]` lists QEMU key names. They are sent through the emulator's monitor (on a loopback port, only for tests that have `input`) once the guest has printed its first `expect` line. Key names are letters, digits, `-` and `_` only, so test input can never become a monitor command.

Options: `--arch=x86_64`, `--id=<project>`, `--out=<dir>`, `--no-build`, `--no-test`, `--display=none|gtk|sdl|vnc` (run).
Output goes to `projects/os/<tatemono>/<id>/<arch>/` (gitignored). The cargo target folder and test images live in `projects/os/<tatemono>/<id>/.cache/<arch>/`, and `projects/os/<tatemono>/report.json` has the result.

Fixtures: `os-tiny-kernel` (direct boot), `os-tiny-iso` (GRUB CD image), `os-interrupts` (exceptions, IRQs, timer), `os-memory` (memory map, frames, heap, guard pages), `os-keyboard` (typed input), `os-console` (VGA text console), `os-scheduler` (preemption). The other `os-*` fixtures parse and validate but are not generated yet. `node mizumi.js new <name> --template=kernel` scaffolds a kernel that builds and boots.

## Tools needed

| Tool | For | Missing means |
|---|---|---|
| Rust that can build `core` (nightly with `rust-src`, or a stable compiler with `RUSTC_BOOTSTRAP=1` and `rust-src`) | building the kernel | the project is written, result `UNVERIFIED` |
| `objcopy` (GNU binutils) or `llvm-objcopy` | the bootable ELF and `bin` image | no image |
| `qemu-system-x86_64` | boot tests | the test is `UNVERIFIED` |
| `grub-mkrescue` (grub-pc-bin, grub-common, xorriso, mtools) | `iso` images | iso skipped |

`common/toolchain.js` picks the Rust toolchain in this order: `PLUFFY_OS_CARGO` plus `PLUFFY_OS_RUSTC`, rustup nightly, the newest `rustc-1.N` with `cargo-1.N` on `PATH` (Debian and Ubuntu packages, with `rust-1.N-src`), then plain `rustc` and `cargo`. `PLUFFY_OS_TARGET_DIR` sets a shared cargo target folder.
The first build compiles `core` from source and downloads the standard library's crates, which takes about 30 seconds. Set `PLUFFY_OS_SKIP_BOOT=1` to skip the tests that build and boot. The tests delete their temp folder (about 270 MB with a compiled `core`) when the run ends. `PLUFFY_OS_KEEP_TMP=1` keeps it for inspection, and `PLUFFY_OS_TARGET_DIR=<dir>` reuses one compiled `core` between runs (that folder is not removed).

## Results

A project ends as one of: `VERIFIED` (built, and every boot test passed), `BUILT` (built, no boot test), `GENERATED` (written only), `TEST FAILED`, `BUILD FAILED`, `UNVERIFIED` (a tool is missing, nothing was claimed), `UNSUPPORTED` (nothing written). A boot test passes only when the guest reported success through `isa-debug-exit` (`exit: isa-debug-exit`, status 33) or, with `exit: serial`, once every `expect` line appeared, and no `forbid` line ever appeared.

## What is in here

```
common/   read.js (tatemono reader), toolchain.js, linker.js, qemu.js, boot-test.js, image.js, units.js, license.js
rs/       generate.js (the x86_64 Rust kernel generator), templates.js, interrupts.js, memory.js, drivers.js, build.js
export.js bin.js     orchestration and the command line
tests/    registration, scaffold, generator and real boot tests
```

`npm test` copies `parser.ts`, `validator.ts`, `backends.ts` and `file-writer.ts` from `engine/shared/arkzen/engine-core/` into `common/core/` (generated, gitignored) so this folder resolves `js-yaml` from its own `node_modules`.

## The exported project

A plain Cargo project: `Cargo.toml`, `.cargo/config.toml` (build-std), `rust-toolchain.toml`, `build.rs`, `linker.ld`, `src/`, `build.sh`, `run.sh`, `LICENSE`, `README.md`. It has no Pluffy files, no Pluffy imports and no runtime: `./build.sh` then `./run.sh` work on their own (a test copies one out of the repository and does exactly that).
Your entry source becomes `src/main.rs` unchanged. The generated modules (`serial`, `platform`, `boot`, and `gdt`, `idt`, `time`, `memory`, `heap`, `paging`, `keyboard`, `vga`, `scheduler` when declared) are declared in it, so inside the entry source they are already in scope (write `memory::alloc_frame()`, not `use crate::memory`). Other sources reach them as `crate::memory::...`. Generated `mod` lines are added after its `#![...]` attributes, and `#![no_std]` and `#![no_main]` are added if missing. It must define `fn kernel_main() -> !`. Generated helpers: `kprint!`, `kprintln!`, `crate::platform::{outb, inb, halt, exit_qemu, QemuExit}`, `crate::boot::{multiboot_magic, multiboot_info_addr, kernel_range}` and `crate::config::*` (from `os:config`). A default panic handler is added unless a source defines `#[panic_handler]`.

# engine/os

Pluffy's operating system engine: kernels, operating systems, bootloaders, firmware, host drivers and distribution configuration from `@arkzen:os:*` blocks.
Plan: `PLUFFY_OS_PLAN.md` (section 17 is the progress log).

## Status

| Step | State |
|---|---|
| 1. Register the `os` family (parser, validator, types, scaffold, VS Code) | done |
| 2. `engine/os/common/` and the Rust `x86_64` bare kernel: boot, serial driver, image, headless QEMU boot test | done |
| 3. Memory, interrupts, core drivers | not started |
| 4. Scheduler, syscalls, userland, filesystem, shell | not started |
| 5 to 10. Other architectures, bootloader kinds, firmware, distro, host drivers, tooling | not started |

## What builds today

`kind: kernel`, `arch: x86_64`, `language: rs`, with these boot paths:

| `os:boot` | Image | How it boots |
|---|---|---|
| `firmware: direct`, `loader: custom` or `none` | `elf` (Multiboot ELF32), `bin` | QEMU `-kernel` |
| `firmware: bios`, `loader: grub` | `iso` (GRUB) | QEMU `-cdrom` |

Anything else is refused with the reason (for example `uefi`, `limine`, `bootloader_crate`, `higher_half: true`, other kinds, other architectures, other languages). Blocks that are declared but not generated yet (interrupts, scheduler, syscalls, other drivers, filesystem, userland, shell, assets, heap) are listed as notes in the report so nothing is silently ignored.

## Use

```
npm install                                        this folder's own dependencies
npm test                                           sync the shared files, then 149 tests (boots real kernels)

node engine/os/bin.js check  os-tiny-kernel        read, validate, show what can be generated
node engine/os/bin.js export os-tiny-kernel        generate, build, make images, boot test
node engine/os/bin.js run    os-tiny-kernel        boot the image, serial output in your terminal
```

Options: `--arch=x86_64`, `--id=<project>`, `--out=<dir>`, `--no-build`, `--no-test`, `--display=none|gtk|sdl|vnc` (run).
Output goes to `projects/os/<tatemono>/<id>/<arch>/` (gitignored). The cargo target folder and test images live in `projects/os/<tatemono>/<id>/.cache/<arch>/`, and `projects/os/<tatemono>/report.json` has the result.

Fixtures: `os-tiny-kernel` (direct boot), `os-tiny-iso` (GRUB CD image). The other `os-*` fixtures parse and validate but are not generated yet. `node mizumi.js new <name> --template=kernel` scaffolds a kernel that builds and boots.

## Tools needed

| Tool | For | Missing means |
|---|---|---|
| Rust that can build `core` (nightly with `rust-src`, or a stable compiler with `RUSTC_BOOTSTRAP=1` and `rust-src`) | building the kernel | the project is written, result `UNVERIFIED` |
| `objcopy` (GNU binutils) or `llvm-objcopy` | the bootable ELF and `bin` image | no image |
| `qemu-system-x86_64` | boot tests | the test is `UNVERIFIED` |
| `grub-mkrescue` (grub-pc-bin, grub-common, xorriso, mtools) | `iso` images | iso skipped |

`common/toolchain.js` picks the Rust toolchain in this order: `PLUFFY_OS_CARGO` plus `PLUFFY_OS_RUSTC`, rustup nightly, the newest `rustc-1.N` with `cargo-1.N` on `PATH` (Debian and Ubuntu packages, with `rust-1.N-src`), then plain `rustc` and `cargo`. `PLUFFY_OS_TARGET_DIR` sets a shared cargo target folder.
The first build compiles `core` from source and downloads the standard library's crates, which takes about 30 seconds. Set `PLUFFY_OS_SKIP_BOOT=1` to skip the tests that build and boot.

## Results

A project ends as one of: `VERIFIED` (built, and every boot test passed), `BUILT` (built, no boot test), `GENERATED` (written only), `TEST FAILED`, `BUILD FAILED`, `UNVERIFIED` (a tool is missing, nothing was claimed), `UNSUPPORTED` (nothing written). A boot test passes only when the guest reported success through `isa-debug-exit` (`exit: isa-debug-exit`, status 33) or, with `exit: serial`, once every `expect` line appeared, and no `forbid` line ever appeared.

## What is in here

```
common/   read.js (tatemono reader), toolchain.js, linker.js, qemu.js, boot-test.js, image.js, units.js, license.js
rs/       generate.js (the x86_64 Rust kernel generator), templates.js, build.js
export.js bin.js     orchestration and the command line
tests/    registration, scaffold, generator and real boot tests
```

`npm test` copies `parser.ts`, `validator.ts`, `backends.ts` and `file-writer.ts` from `engine/shared/arkzen/engine-core/` into `common/core/` (generated, gitignored) so this folder resolves `js-yaml` from its own `node_modules`.

## The exported project

A plain Cargo project: `Cargo.toml`, `.cargo/config.toml` (build-std), `rust-toolchain.toml`, `build.rs`, `linker.ld`, `src/`, `build.sh`, `run.sh`, `LICENSE`, `README.md`. It has no Pluffy files, no Pluffy imports and no runtime: `./build.sh` then `./run.sh` work on their own (a test copies one out of the repository and does exactly that).
Your entry source becomes `src/main.rs` unchanged. Generated `mod` lines are added after its `#![...]` attributes, and `#![no_std]` and `#![no_main]` are added if missing. It must define `fn kernel_main() -> !`. Generated helpers: `kprint!`, `kprintln!`, `crate::platform::{outb, inb, halt, exit_qemu, QemuExit}`, `crate::boot::{multiboot_magic, multiboot_info_addr, kernel_range}` and `crate::config::*` (from `os:config`). A default panic handler is added unless a source defines `#[panic_handler]`.

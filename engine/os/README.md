# engine/os

Pluffy's operating system engine: kernels, operating systems, bootloaders, firmware, host drivers and distribution configuration from `@arkzen:os:*` blocks.
Plan: `PLUFFY_OS_PLAN.md` (section 17 is the progress log).

## Status

| Step | State |
|---|---|
| 1. Register the `os` family (parser, validator, types, scaffold, VS Code) | done |
| 2. `engine/os/common/` and the Rust `x86_64` bare kernel: boot, serial driver, image, headless QEMU boot test | done |
| 3. Memory, interrupts, core drivers | done: interrupts, timer, memory, keyboard, VGA text console |
| 4. Scheduler, syscalls, userland, filesystem, shell | implemented: scheduler, syscalls, ring 3 userland with an ELF loader, filesystem and kernel shell |
| 5 to 10. Other architectures, bootloader kinds, firmware, distro, host drivers, tooling | not started |

## What builds today

`kind: kernel` and `kind: os`, `arch: x86_64`, `language: rs`, with these boot paths:

| `os:boot` | Image | How it boots |
|---|---|---|
| `firmware: direct`, `loader: custom` or `none` | `elf` (Multiboot ELF32), `bin` | QEMU `-kernel` |
| `firmware: bios`, `loader: grub` | `iso` (GRUB) | QEMU `-cdrom` |

On top of that, these blocks generate real code. The test suite includes boot coverage when the required Rust, QEMU and shell tools are installed:

| Block | Generates | Supported |
|---|---|---|
| `os:interrupts` | `gdt.rs` (GDT and TSS, a separate stack for double faults), `idt.rs` (IDT, exception and IRQ dispatch, 8259 PIC), `time.rs` (PIT tick counter, `time::ticks()`, `wait_ticks()`) | `controller: pic`, timer `source: pit`, `hz` 19 to 100000 |
| `os:memory` | `memory.rs` (Multiboot memory map, 4 KiB frame allocator), `heap.rs` (global allocator, so `Box`, `Vec`, `String` work), `paging.rs` (map, unmap, translate, guard pages) | `physical: bitmap` or `freelist`, heap `linked_list` or `bump` (grows up to `max_size`), `guard_pages`; the kernel stays identity mapped in the first GiB |

| `os:driver` class `keyboard` | `keyboard.rs`: PS/2 keyboard, scancode set 1, US layout. `keyboard::read_char()`, `poll()`, shift, caps lock, ctrl, alt, arrows and function keys decoded into `KeyEvent`s | `model: interrupt` (needs `os:interrupts` with `controller: pic`; the IRQ is wired and unmasked for you) or `model: polling`; `handler: <source>::<fn>` is called with each `&KeyEvent` |
| `os:driver` class `framebuffer` | `vga.rs`: an 80x25 VGA text console at `0xB8000`: `vprint!`, `vprintln!`, colours, scrolling, `clear()`, a cursor. With `os:config` `features: [framebuffer_console]`, `kprint!` is mirrored to the screen | text mode only. A linear framebuffer needs loader support and is not generated yet |

| `os:scheduler` | `scheduler.rs`: kernel tasks with their own stacks and a context switch. `scheduler::spawn(name, fn)`, `yield_now()`, `exit()`, `sleep_ticks(n)`, `current_id()`, `task_count()`, `switches()`. The boot context is task 0 (`main`). An idle task runs when nothing else can | `policy: round_robin` (preemptive by the timer, `tick_hz` sets the slice) or `cooperative`, `max_tasks`, `stack_size`, `idle_task`; one CPU. Preemption needs an `os:interrupts` timer. `priority`, `mlfq` and `smp: true` are refused |

| `os:syscall` and `os:userland` (kind `os`) | `syscall.rs` (the dispatch table and error numbers), `userland.rs` (an ELF loader, the `syscall` entry, the switch to ring 3), a GDT with ring 3 segments, and one Cargo crate per program in `userland/<name>/` (start code, `sys.rs` wrappers for your syscalls, a linker script). The programs are built first and embedded in the kernel. `userland::run("name")` runs one and returns its exit code; `autostart: true` runs it at boot, `order` sets the sequence | Rust programs, `libc: none`. Syscall ABI like Linux x86_64: number in `rax`, arguments in `rdi rsi rdx r10 r8 r9`, result in `rax`, only `rax rcx r11` change. You write the handlers (`<source>::<fn>`), and you need a syscall named `exit` with `returns: never` and one `i64` argument |

A user program lives in a 4 MiB region at 64 MiB (needs at least 72 MiB of RAM): 2 MiB for the image, 2 MiB for the stack. One program runs at a time. Check every pointer a syscall receives with `userland::user_slice(addr, len)`: it only accepts addresses inside that region, so a program cannot make a syscall read kernel memory. A CPU exception in ring 3 (a bad address, an illegal or privileged instruction) stops that program and makes `run` return `-1000 - vector`. In a user program the entry is `#[no_mangle] pub extern "C" fn main() -> i64`, and your syscalls are `sys::write(...)`, `sys::exit(...)`.

| `os:fs` and `os:assets` | `fs.rs` and `initrd.tar`: a mount table over a read-only `tarfs` (a view of the archive, no heap needed) and a writable `ramfs` (a tree in the kernel heap, optionally filled from the archive at boot). `mounts` with `vfs: true` route paths by longest prefix. The archive is a USTAR file built from `assets/<root>/` and from `os:assets` `include` globs placed under `dest`, and is compiled into the kernel | `type: ramfs` or `tarfs`; mount `device` is `initramfs` (the archive) or `memory` (an empty ramfs). `fat32`, `ext2` and `custom` are refused |

The API (paths are absolute, `/etc/motd`): `fs::stat`, `fs::read(path, offset, buf)`, `fs::list(path, &mut |name, kind, size| ...)`, and on ram mounts `write_file`, `append_file`, `write_at`, `mkdir`, `remove`. Errors are an `FsError` with `.errno()` (the usual negative numbers) and `.message()`. For syscall handlers, with a heap: `fs::open(path, flags)` returns a descriptor (3 and up) or a negative error, then `read_fd`, `write_fd`, `close_fd`, with the Linux flag values (`O_CREAT = 0x40`, `O_TRUNC = 0x200`, `O_APPEND = 0x400`). There are 16 descriptors, shared by the whole kernel, and `userland::run` closes them all before each program. The contents of a ramfs are lost at reboot.

| `os:shell` | `shell.rs`: a line editor, history and a command interpreter that runs in the kernel. Input comes from the serial port (a terminal, with arrow key escape sequences) and from the PS/2 keyboard driver when there is one. Output goes through `kprint!` | `prompt` (printable ASCII, 40 characters at most), `history` (16 lines), `line_edit` (cursor keys, Home, End, Delete, insert in the middle), `builtins` |

Start the shell with `shell::run()` from `kernel_main` (it never returns), or run one line with `shell::exec("echo hi")` (it returns the status; 127 is command not found). A line is words separated by spaces, with `"double"` or `'single'` quotes to group a word. There is no escaping, no pipe, no redirection, and no `;`. A line holds at most `79 - prompt length` characters, so it always fits one 80 column row (that is what lets the editor redraw with a carriage return alone, right on the screen and on a terminal). Ctrl-C cancels the line, Ctrl-U clears it. With no heap needed: the editor, history and the file commands use fixed buffers.

Generated builtins: `help`, `echo`, `clear`, `halt`, `shutdown` (ends QEMU through isa-debug-exit, then halts), `history` (needs `history: true`), `uptime` (needs an `os:interrupts` timer), `mem` (needs `os:memory`), `pwd`, `cd`, `ls`, `cat` (need `os:fs`), `mkdir`, `rm`, `touch`, `write <file> <text...>`, `append <file> <text...>` (need an `os:fs` ramfs mount) and `run [program]` (needs `os:userland`). Without `builtins` the shell has `help`, `echo` and `halt` (and `history` when it is on). A builtin that needs something the kernel lacks is refused, with what it needs.

Your own builtin is a function in any kernel source: `pub fn shell_<name>(args: &[&str]) -> i32` (a `-` in the name is `_` in the function; `args[0]` is the name; the return value is the status). List its name in `builtins`. A function of yours replaces a generated builtin of the same name.

Handlers you reference from `os:interrupts` are plain functions in your own sources: an IRQ handler is `pub fn name()`, an exception handler is `pub fn name(frame: &mut crate::idt::ExceptionFrame)`. An exception without a handler prints `exception: <name> (vector N) ...` and halts. With a timer or irqs declared, interrupts are switched on just before `kernel_main`.

Anything else is refused with the reason (for example `uefi`, `limine`, `bootloader_crate`, `higher_half: true`, `controller: apic`, `physical: buddy`, heap `slab`, other kinds, other architectures, other languages). Blocks that are declared but not generated yet (drivers other than the serial, keyboard and framebuffer ones) are listed as notes in the report so nothing is silently ignored.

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

Fixtures: `os-tiny-kernel` (direct boot), `os-tiny-iso` (GRUB CD image), `os-interrupts` (exceptions, IRQs, timer), `os-memory` (memory map, frames, heap, guard pages), `os-keyboard` (typed input), `os-console` (VGA text console), `os-scheduler` (preemption), `os-userland` (ring 3 programs and isolation), `os-fs` (assets, mounts, descriptors), `os-shell` (full shell), and `os-shell-min` (heap-free shell). The other `os-*` fixtures parse and validate but are not generated yet. `node mizumi.js new <name> --template=kernel` scaffolds a kernel that builds and boots, and `--template=os` a small operating system with a ring 3 program (both are tested end to end).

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
rs/       generate.js (the x86_64 Rust kernel generator), templates.js, interrupts.js, memory.js, drivers.js, shell.js, build.js
export.js bin.js     orchestration and the command line
tests/    registration, scaffold, generator and real boot tests
```

`npm test` copies `parser.ts`, `validator.ts`, `backends.ts` and `file-writer.ts` from `engine/shared/arkzen/engine-core/` into `common/core/` (generated, gitignored) so this folder resolves `js-yaml` from its own `node_modules`.

## The exported project

A plain Cargo project: `Cargo.toml`, `.cargo/config.toml` (build-std), `rust-toolchain.toml`, `build.rs`, `linker.ld`, `src/`, `build.sh`, `run.sh`, `LICENSE`, `README.md`. It has no Pluffy files, no Pluffy imports and no runtime: `./build.sh` then `./run.sh` work on their own (a test copies one out of the repository and does exactly that).
Your entry source becomes `src/main.rs` unchanged. The generated modules (`serial`, `platform`, `boot`, and `gdt`, `idt`, `time`, `memory`, `heap`, `paging`, `keyboard`, `vga`, `scheduler`, `syscall`, `userland`, `fs`, `shell` when declared) are declared in it, so inside the entry source they are already in scope (write `memory::alloc_frame()`, not `use crate::memory`). Other sources reach them as `crate::memory::...`. Generated `mod` lines are added after its `#![...]` attributes, and `#![no_std]` and `#![no_main]` are added if missing. It must define `fn kernel_main() -> !`. Generated helpers: `kprint!`, `kprintln!`, `crate::platform::{outb, inb, halt, exit_qemu, QemuExit}`, `crate::boot::{multiboot_magic, multiboot_info_addr, kernel_range}` and `crate::config::*` (from `os:config`). A default panic handler is added unless a source defines `#[panic_handler]`.

# Pluffy Operating System Development Plan

Status: design and implementation log. The x86_64 Rust `kind: kernel` and `kind: os` path is implemented through Phase 6 Step 4; later OS steps remain planned. Written 2026-11-26 from a session that read the Pluffy repo (github.com/Mizumi250/Pluffy), the full DSL catalog and `FUTURE_PLANS.md`, checked the tools available in the author's sandbox, and checked current Rust OS crates on crates.io.

This is Phase 6 of `FUTURE_PLANS.md`. The roadmap text is: "The final and most ambitious stage of Pluffy's evolution. Introduce operating system development capabilities. Expand into system-level software creation. Explore kernel, driver, and operating system development. Establish OS development as the final major expansion of Pluffy." The wording is "explore", so this document defines what the phase means.

Some DSL names, header keys and CLI commands were proposals when this plan was written. Section 17 records the implementation and verification status. "Verified" means read in the repo, run in the sandbox, or checked against a registry; unverified design assumptions are listed in section 13.

Scope: the FULL scope Mizumi asked for, not filtered into versions. Section 12 gives a work order, which is order only.

Pluffy's role here is the same as in the earlier phases: scaffold, generate what can be declared, build, run and verify. Pluffy does not write kernel logic for you.

---

## 1. What "OS development" can mean

These are different projects. All of them fit the roadmap wording or are close enough to be in scope.

| # | Kind (`kind:` value) | What it is |
|---|---|---|
| 1 | `kernel` | Bare-metal kernel: boots and does something (prints text, runs tasks) |
| 2 | `os` | Kernel plus userland: init, shell, programs, filesystem |
| 3 | `bootloader` | A bootloader or UEFI application on its own |
| 4 | `bootapp` | A bootable app or game with no OS |
| 5 | `firmware` | RTOS or microcontroller firmware for a board |
| 6 | `unikernel` | One application plus a minimal kernel, run under a hypervisor |
| 7 | `driver` | A driver for an existing OS (Linux kernel module, Windows driver, macOS DriverKit extension) |
| 8 | `distro` | A Linux distribution or custom image: configuration plus packages |
| 9 | `desktop` | A custom shell or desktop environment on top of an existing kernel |

The roadmap's "kernel, driver, and operating system" covers kinds 1 to 7. Kind 8 (`distro`) is the most realistic for Pluffy, because it is mostly configuration, and arguably counts as OS development too. Kind 9 is listed for completeness.

---

## 2. What a kernel is made of

- Boot and early init.
- CPU setup (descriptor tables, exceptions, interrupts).
- Memory: physical frame allocator, paging, kernel heap.
- Scheduler, threads and processes.
- Syscalls and inter-process communication.
- Filesystem and a virtual filesystem layer.
- Drivers: serial, framebuffer, keyboard, timer, disk, network, USB.
- Networking stack.
- Userland: init, shell, an executable loader (ELF), a C library.

Kernel designs: monolithic, microkernel, hybrid, exokernel, unikernel, and real-time (RTOS).

Architectures: `x86_64`, `aarch64`, `riscv64`, legacy 32-bit `x86`, and `arm-cortex-m` for microcontrollers. QEMU can emulate the first three (from knowledge).

Host operating systems for driver projects: `linux`, `windows`, `macos`.

---

## 3. How much Pluffy generates

| Level | Projects | What the DSL does |
|---|---|---|
| Fully declared | `distro` configuration, a bootable image plus emulator run configuration, syscall tables, driver registries, memory layouts, boot configuration, boot tests | Pluffy generates the files and tables. |
| Scaffold plus your code | `kernel`, `os`, `bootloader`, `bootapp`, `firmware`, `unikernel`, `driver`, userland programs, `desktop` | Pluffy generates boot code, linker script, project layout, build, image and run. You write kernel logic, drivers and userland in the language. |
| Not promised | Real-hardware drivers for GPUs and Wi-Fi, SMP stability, a complete USB stack, security hardening, POSIX compatibility or running Linux applications, power management, Windows driver signing, macOS notarization, verification on real hardware | They take years of work or need hardware and accounts that one export cannot provide. |

---

## 4. Languages

Pluffy's existing language codes (verified in the catalog) are `php`, `ts`, `py`, `java`, `cs`, `go`, `rs`.

- `rs` is the primary language: Pluffy already has a Rust backend and the Rust OS ecosystem is active.
- `asm` (assembly) cannot be avoided at boot time. Needed as a new code.
- `c` is needed for Linux kernel modules and many existing kernels. Needed as a new code.
- Windows and macOS host drivers need C or C++ (from knowledge). A `cpp` code may be needed. Open item.
- `go` can target microcontrollers through TinyGo (from knowledge, unverified), so it is listed for `firmware` only.
- The new codes `c` and `asm` (and possibly `cpp`) apply to the `os` family only. This is a recommendation for Mizumi to confirm (section 13).

Rust OS crates checked on crates.io (all updated in 2026):

| Crate | Version | Published | Role (from knowledge) |
|---|---|---|---|
| `bootloader` | 0.11.17 | 2026-07-27 | Builds BIOS and UEFI bootable images for a Rust kernel |
| `bootloader_api` | 0.11.17 | 2026-07-27 | The kernel-side entry and boot info API |
| `x86_64` | 0.15.5 | 2026-09-24 | CPU structures: paging, descriptor tables, ports |
| `uefi` | 0.41.0 | 2026-09-21 | UEFI applications and bootloaders |
| `limine` | 0.6.5 | 2026-06-07 | Protocol crate for the Limine bootloader (the loader itself is separate) |
| `multiboot2` | 0.28.0 | 2026-09-04 | Multiboot2 boot information parsing |
| `riscv` | 0.16.1 | 2026-05-28 | RISC-V CPU access |

Pin these. They are mostly pre-1.0.

---

## 5. Verified findings (repo and sandbox)

| # | Finding | How verified |
|---|---|---|
| 1 | The roadmap Phase 6 text is as quoted above. There is no existing OS code or design in the repo. | Read `FUTURE_PLANS.md` |
| 2 | Unknown DSL families fail in the web parser. Game tatemonos fail `parseTatemono` today and `validateDslTags` writes an error JSON for the UI overlay. The watcher builds every folder with `@arkzen:meta`, logs the failure and moves on. A new `os` family hits the same problem unless the parser knows it. | Ran the real `parser.ts` under tsx (earlier session) |
| 3 | `validatePages` has a precedent exemption for tatemonos with no pages (`content.includes('/* @arkzen:file:')`). | Read and ran |
| 4 | The tag regex only recognises prefixes `web`, `native`, `desktop`. Other families need `:end` unless listed in `YAML_ONLY_TAGS`. | Read `parser.ts` |
| 5 | Catalog patterns reused here: `godot:project`, `unity:project`, `unreal:project` (identity), `godot:export`, `unreal:export` (export), `godot:assets`, `unity:assets` (assets), `endpoint:<backend>:name` and `handler:<backend>:name` (code per language), identifiers with `[:identifier]`. | Read `PLUFF_DSL_CATALOG.md` |
| 6 | `export.js` has per-target early branches (Unreal precedent). `mizumi.js export <tat> <stack>` is the entry point. `mizumi publish` only pushes an exported `projects/` folder to GitHub. | Read |
| 7 | `engine/game/common/` helpers borrow `js-yaml` from `engine/frontend/nextjs/package.json` through `createRequire`. This breaks when `mizumi deps prune` removes Next's `node_modules`. | Read `common/index.js`, `mizumi.js` |
| 8 | `shared-sync.ts` copies `engine-core` files plus `hooks`, `lib`, `stores` into every stack's `arkzen/core/`. Parser, validator and type changes must be synced to every stack. | Read `shared-sync.ts`, guideline 28B |
| 9 | Sandbox tools present: `gcc` 13.3.0 (Ubuntu 13.3.0-6ubuntu2~24.04.1), `ld`, node v22.23.5, python3. Not present: `qemu-system-x86_64`, `qemu-system-aarch64`, `qemu-system-riscv64`, `nasm`, `clang`, `grub-mkrescue`, `xorriso`, `rustc`, `cargo`, `zig`. The Ubuntu package mirror is on the network allowlist, but installing QEMU was not tried. | `which`, network config |
| 10 | Reachable registries from the sandbox: npm, PyPI, crates.io. | Network config |

Nothing for this phase has been built or run. No emulator was available, so no kernel has been booted.

---

## 6. Architecture

### 6.1 Where things live

```
engine/os/
  common/            linker script generator, image builder, QEMU runner, boot test harness,
                     syscall table generator, driver registry, license texts
  rs/                Rust kernel generator (bootloader / limine / uefi crates)
  c/                 C kernel and Linux module generator
  asm/               architecture-specific boot stubs
  distro/            config writers for Buildroot, Yocto, debootstrap, Alpine, NixOS style builders
  firmware/          board support and flashing instructions per board
  hostdriver/
    linux/  windows/  macos/
  package.json       OWN tool dependencies (js-yaml, archive helpers)
engine/shared/arkzen/engine-core/    parser.ts, validator.ts: os parsing and validation
projects/os/<tat>/<id>/<arch>/       output (gitignored)
tatemonos/<tat>/core.tsx             source of truth
tatemonos/<tat>/assets/              fonts, files for the image and initramfs
```

Why `engine/os/` at the root of `engine/`: switchable stacks sit inside a category folder (`frontend/`, `backend/`). Standalone target families get their own top-level folder, next to `engine/game/`, `engine/package/` and `engine/terminal/`.

### 6.2 Rules

1. Exported projects have no Pluffy imports and no Pluffy runtime. They build with the language's own toolchain.
2. Tools use their own `engine/os/package.json`. Never borrow from a stack (finding 7).
3. A tatemono may declare several architectures. Declarative blocks feed all of them. Code blocks carry their architecture where it matters (`asm` always does).
4. The generator never writes to a physical disk or device. It emits images and prints flashing instructions. The user runs their own flashing tool.
5. The generator never loads a kernel module or driver on the host machine. Driver projects are built only.
6. No secrets in any `os:*` block. Distribution user accounts are declared by name only, with no passwords.
7. Every project is verified in an emulator where one exists. If the emulator or toolchain is missing, the result is marked UNVERIFIED, never "passed".

### 6.3 Data flow

1. Watcher or export reads `core.tsx`.
2. `parseTatemono` parses `os:*` blocks into `parsed.os` (new field, same idea as `errorHandlers`).
3. For each architecture, the matching generator writes the project folder: boot stubs, linker script, kernel crate or sources, syscall table, driver modules.
4. It builds with the language toolchain.
5. The image builder produces the output image or firmware binary.
6. The test runner boots the image headless in the emulator and checks the serial output.

### 6.4 Commands (proposed)

- `node mizumi.js export <tat> os [--id=<id>] [--arch=<arch>]` writes `projects/os/<tat>/...`, builds, makes the image and verifies.
- `node mizumi.js run <tat> os [--arch=<arch>]` boots the image in the emulator with the `os:run` settings.
- `node mizumi.js deps install os` installs `engine/os/package.json`.
- `node mizumi.js new <name> --template=kernel|os|firmware|driver|distro` scaffolds an OS tatemono.
- `node start.js --only=os` runs a rebuild watcher (kernels are booted by the user or by `run`).

---

## 7. DSL reference

### 7.1 Patterns taken from the existing catalog

| Existing pattern | Reused as |
|---|---|
| `godot:project`, `unity:project`, `unreal:project` | `os:project` |
| `godot:export`, `unreal:export`, per-target settings | `os:target:<arch>`, `os:image` |
| `godot:assets`, `unity:assets` | `os:assets` |
| `handler:<backend>:name`, `endpoint:<backend>:name` (code per language) | `os:source:<lang>:<name>` |
| `database[:identifier]`, `jobs[:backend]:identifier` (optional identifier) | `os:*[:id]`, named items |
| YAML-only declaration shared across targets, code body per variant | tables (syscalls, drivers, memory) are YAML, bodies are code |
| `@arkzen:file:id` | reused unchanged for any extra file |

Naming: one new family prefix, `os`.

### 7.2 Shapes (existing, guideline Section 3D)

- Shape A: YAML only. Opening line has no `*/`, closed by a bare `*/`. No `:end`.
- Shape B: YAML header in the opening comment, `*/`, body, then `:end */`.
- Shape C: code block with `*/` on the same opening line, body, `:end */`.

`os:source` and `os:readme` use Shape B when they need a header and Shape C when they do not. `:end */` is always required. Parser work: the same multi-line opener exemption that layout tags have.

### 7.3 Twenty new markers

**YAML only (Shape A), 18**

| # | Marker | Repeat | Purpose |
|---|---|---|---|
| 1 | `@arkzen:os:project[:id]` | per project | Identity, kind, architectures, boot method |
| 2 | `@arkzen:os:target:<arch>` | per architecture | Toolchain target, CPU features, machine |
| 3 | `@arkzen:os:config` | once | Kernel feature flags and constants |
| 4 | `@arkzen:os:boot` | once | Firmware, loader, boot requests |
| 5 | `@arkzen:os:memory` | once | Memory managers, layout, heap |
| 6 | `@arkzen:os:interrupts` | once | Exceptions, IRQ map, controller |
| 7 | `@arkzen:os:scheduler` | once | Scheduling policy |
| 8 | `@arkzen:os:syscall:<name>` | per syscall | Syscall number, arguments, returns |
| 9 | `@arkzen:os:driver:<name>` | per driver | Driver declaration (in-OS or host-OS) |
| 10 | `@arkzen:os:fs` | once | Filesystem and mounts |
| 11 | `@arkzen:os:userland:<name>` | per program | Userland program declaration |
| 12 | `@arkzen:os:shell` | once | Built-in shell settings |
| 13 | `@arkzen:os:image` | once | Output images and partition layout |
| 14 | `@arkzen:os:run` | once | Emulator run configuration |
| 15 | `@arkzen:os:test:<name>` | per test | Boot test expectations |
| 16 | `@arkzen:os:assets` | once | Files bundled into the image or kernel |
| 17 | `@arkzen:os:distro` | once | Distribution build configuration |
| 18 | `@arkzen:os:board` | once | Microcontroller board and peripherals |

**Code (Shape B or C), 2**

| # | Marker | Repeat | Purpose |
|---|---|---|---|
| 19 | `@arkzen:os:source:<lang>:<name>` | per file | One source file in that language |
| 20 | `@arkzen:os:readme` | once | README markdown body |

`<lang>` is one of `rs`, `c`, `asm`, `go` (firmware only), plus `cpp` if confirmed (section 13).
`<arch>` is one of `x86_64`, `aarch64`, `riscv64`, `x86`, `arm-cortex-m`.
`[:id]` names a project when a tatemono makes more than one.

### 7.4 Header keys per block (proposed)

**`os:project[:id]`**
- `name`, `version` (default `meta.version`), `description` (default `meta.description`), `license` (SPDX id), `author`
- `kind`: `kernel` | `os` | `bootloader` | `bootapp` | `firmware` | `unikernel` | `driver` | `distro` | `desktop`
- `arch[]`: architectures to build
- `language`: `rs` | `c` | `asm` | `go` (primary kernel language)
- `kernel_type`: `monolithic` | `microkernel` | `hybrid` | `unikernel` | `exokernel` | `rtos`
- `host` (driver kind only): `linux` | `windows` | `macos`

**`os:target:<arch>`**
- `triple` (Rust target triple or toolchain triple), `cpu`, `features[]`, `page_size`, `page_levels`, `machine` (emulator machine type)
- `toolchain`: `channel` and `components[]` for Rust, or compiler and flags for C
- `abi`, `red_zone` (bool), `soft_float` (bool)

**`os:config`**
- `features[]`: `serial_log`, `framebuffer_console`, `heap`, `scheduler`, `syscalls`, `userland`, `filesystem`, `network`
- `log_level`, `panic`: `halt` | `reboot` | `dump`, `debug_assertions` (bool), `banner` (string), `constants` (object)

**`os:boot`**
- `firmware`: `bios` | `uefi` | `direct` (arch dependent; BIOS is x86 only)
- `loader`: `bootloader_crate` | `limine` | `grub` | `custom` | `none`
- `requests`: `memory_map`, `framebuffer` (`width`, `height`, `bpp`), `rsdp`, `modules[]`, `cmdline`
- `higher_half` (bool), `kernel_base`, `stack_size`

**`os:memory`**
- `physical`: `bitmap` | `buddy` | `freelist`
- `paging`: `levels`, `huge_pages` (bool), `kernel_mapping`
- `heap`: `allocator` (`bump` | `linked_list` | `slab`), `start`, `initial_size`, `max_size`
- `regions[]`: `name`, `base`, `size`, `flags` (read, write, exec), `kind` (code, data, stack, heap, mmio)
- `guard_pages` (bool)
- The linker script is generated from `regions[]` and the target.

**`os:interrupts`**
- `controller`: `pic` | `apic` | `gic` | `plic`
- `exceptions[]`: names handled and handler reference
- `irqs[]`: `name`, `line`, `handler` (reference of the form `<source name>::<function>`)
- `timer`: source and `hz`

**`os:scheduler`**
- `policy`: `round_robin` | `priority` | `mlfq` | `cooperative` | `none`
- `tick_hz`, `preemptive` (bool), `max_tasks`, `stack_size`, `idle_task` (bool), `smp` (bool, not promised to be stable)

**`os:syscall:<name>`**
- `number`, `args[]` (`name`, `type`), `returns` (type), `errors[]`, `privilege`
- `handler`: `<source name>::<function>`
- Generates the kernel dispatch table, userland stubs for each userland language, and a syscall reference page. Numbers must stay stable once published.

**`os:driver:<name>`**
- `class`: `serial` | `framebuffer` | `keyboard` | `mouse` | `timer` | `rtc` | `disk` | `nic` | `usb` | `gpio` | `i2c` | `spi` | `uart` | `pci` | `virtio`
- `bus`: `platform` | `pci` | `usb` | `virtio` | `i2c` | `spi`
- `ports[]` or `mmio` (`base`, `size`), `irq`, `model`: `polling` | `interrupt` | `dma`
- `exposes`: device node or API name
- `handler`: `<source name>::<function>`
- For `host` drivers: `module` (Linux module name), `params[]`, `inf` and `signing` notes (Windows), `entitlements` notes (macOS DriverKit). These are build inputs only.

**`os:fs`**
- `type`: `ramfs` | `tarfs` | `fat32` | `ext2` | `custom`
- `root`: source folder or archive for the initial filesystem, `mounts[]` (`path`, `device`, `type`), `vfs` (bool)

**`os:userland:<name>`**
- `language`: `rs` | `c` | `asm`, `entry`, `args[]`, `autostart` (bool), `order`
- `libc`: `none` | `minimal` | `external`, `stack_size`, `heap_size`

**`os:shell`**
- `prompt`, `builtins[]` (names), `history` (bool), `line_edit` (bool)
- Builtin bodies are `os:source` blocks.

**`os:image`**
- `formats[]`: `iso` | `raw` | `uefi_disk` | `efi_app` | `elf` | `bin` | `uf2` | `sd_image` | `initramfs`
- `partitions[]`: `name`, `size`, `fs`, `contents[]`
- `size`, `bootloader_install` (bool), `checksums` (`sha256`)
- Images are written only into `projects/os/...`. Writing to a device is refused (rule 4).

**`os:run`**
- `emulator`: `qemu`, `machine`, `cpu`, `ram`, `cores`
- `devices[]` (for example `virtio-blk`, `serial`, `vga`, `nic`), `display`: `none` | `gtk` | `sdl` | `vnc`
- `serial`: `stdio` | `file` | `none`, `accel`: `auto` | `kvm` | `tcg`
- `debug`: `gdb` (bool), `port`; `extra_args[]`

**`os:test:<name>`**
- `kind`: `boot` | `unit`
- `boot`: `timeout`, `expect[]` (regex lines on serial), `forbid[]` (for example `panic`), `input[]` (scripted keys), `exit`: how the guest reports pass or fail (an exit device, semihosting or a magic serial line, per architecture)
- `unit`: runs pure kernel logic as normal host tests (`cargo test` style)

**`os:assets`**
- `include[]` (globs under `tatemonos/<name>/assets/`), `dest`, `embed` (bool: compile into the kernel, or place in initramfs)
- `fonts[]`: bitmap console fonts

**`os:distro`**
- `builder`: `buildroot` | `yocto` | `debootstrap` | `alpine` | `nixos` and others
- `base`, `packages[]`, `kernel_fragments[]`, `init`: `systemd` | `openrc` | `busybox` | `custom`
- `users[]` (names only), `services[]`, `overlay[]` (files), `hostname`, `locale`
- Pluffy generates the builder's configuration. The heavy build runs the builder itself on a Linux host.

**`os:board`**
- `name`, `chip`, `clock`, `flash`, `ram`
- `runtime`: `bare` | `embassy` | `freertos` | `zephyr` | `other`
- `peripherals[]`: `gpio` (pins), `uart`, `i2c`, `spi`, `adc`
- `flash_tool`: `uf2` | `openocd` | `probe_rs` (instructions printed, never executed)

**`os:source:<lang>:<name>`**
- Header: `part`: `kernel` | `user` | `boot` | `driver` | `lib` | `test`, `arch` (required for `asm`), `path` (default by language), `entry` (bool)
- Body is code in that language, written verbatim. `no_std` is the default for `rs` kernel parts.

**`os:readme`** body is markdown. If omitted, a README is generated from the project fields, build steps and run command.

### 7.5 Existing DSL reused unchanged

- `@arkzen:meta` (name, version, description). An OS tatemono is detected by `os:*` blocks.
- `@arkzen:file:id` for extra files. Optional `{os}` path prefix starting inside the exported project.
- The `assets/` folder convention.

### 7.6 Which blocks each kind uses

R = required, O = optional, X = not used.

| Kind | project | target | boot | memory | interrupts | scheduler | syscall | driver | fs | userland | image | run | test | board | distro | source |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| kernel | R | R | R | R | O | O | O | O | O | X | R | R | R | X | X | R |
| os | R | R | R | R | R | R | R | O | O | R | R | R | R | X | X | R |
| bootloader | R | R | R | O | O | X | X | X | X | X | R | R | R | X | X | R |
| bootapp | R | R | R | O | O | X | X | O | X | X | R | R | R | X | X | R |
| firmware | R | R | X | O | O | O | X | O | X | X | R | O | O | R | X | R |
| unikernel | R | R | R | R | O | O | O | O | O | X | R | R | R | X | X | R |
| driver | R | O | X | X | X | X | X | R | X | X | X | O | O | X | X | R |
| distro | R | O | X | X | X | X | X | X | X | X | R | O | O | X | R | X |
| desktop | R | O | X | X | X | X | X | X | X | R | O | O | O | X | O | R |

### 7.7 Validator rules (proposed)

- Names and ids are unique; kinds and blocks agree with the table in 7.6.
- `arch` values are valid; BIOS firmware is allowed only for `x86` and `x86_64`; the loader is compatible with the firmware and architecture.
- Memory regions do not overlap, are page aligned, and the heap start lies inside a region; stack sizes are aligned.
- Syscall numbers are unique and not reused; argument and return types are valid; every `handler` reference names an existing `os:source` block.
- IRQ lines are valid for the declared controller; driver class and bus are consistent; MMIO ranges do not collide.
- Image partitions fit within the declared size; image `contents` exist; no output path points at a device (for example under `/dev/`).
- `os:run` references only declared devices; every test references an existing run configuration.
- `asm` source blocks declare `arch`.
- `host` drivers use only keys valid for that host.
- No secret-like keys (token, password, secret, key) in any `os:*` block; distro `users` carry names only.
- `license` is a valid SPDX id; `version` is valid semver.
- Warn when a required toolchain or emulator is not installed: the target builds only where possible and verifies as UNVERIFIED.
- Reject any generated-code path that would import from Pluffy (rule 1).

---

## 8. Examples (illustrative, not compiled)

### 8.1 Minimal x86_64 kernel with a boot test

```tsx
/* @arkzen:meta
name: tiny-kernel
version: 0.1.0
description: A kernel that prints a line and exits
auth: false
*/

/* @arkzen:os:project
name: tiny
kind: kernel
arch: [x86_64]
language: rs
kernel_type: monolithic
license: MIT
*/

/* @arkzen:os:target:x86_64
triple: x86_64-unknown-none
machine: q35
*/

/* @arkzen:os:boot
firmware: uefi
loader: bootloader_crate
requests:
  memory_map: true
*/

/* @arkzen:os:driver:serial
class: serial
bus: platform
ports: [0x3F8]
model: polling
exposes: serial
*/

/* @arkzen:os:source:rs:main
part: kernel
entry: true
*/
#![no_std]
#![no_main]

use bootloader_api::{entry_point, BootInfo};

entry_point!(kernel_main);

fn kernel_main(_boot_info: &'static mut BootInfo) -> ! {
    crate::serial::write_str("boot ok\n");
    loop {}
}

#[panic_handler]
fn panic(_info: &core::panic::PanicInfo) -> ! {
    loop {}
}
/* @arkzen:os:source:rs:main:end */

/* @arkzen:os:image
formats: [uefi_disk]
checksums: sha256
*/

/* @arkzen:os:run
emulator: qemu
machine: q35
ram: 256M
display: none
serial: stdio
*/

/* @arkzen:os:test:boots
kind: boot
timeout: 10
expect: ["boot ok"]
forbid: ["panic"]
*/
```

`crate::serial` is a module the generator would emit from `os:driver:serial`. Proposed, not built.

### 8.2 Syscall table

```tsx
/* @arkzen:os:syscall:write
number: 1
args:
  - name: fd
    type: u64
  - name: buf
    type: ptr
  - name: len
    type: u64
returns: i64
handler: syscalls::sys_write
*/

/* @arkzen:os:syscall:exit
number: 2
args:
  - name: code
    type: i64
returns: never
handler: syscalls::sys_exit
*/
```

The generator emits the dispatch table in the kernel and matching stubs for each userland language.

### 8.3 Distribution configuration

```tsx
/* @arkzen:os:project
name: kiosk
kind: distro
license: MIT
*/

/* @arkzen:os:distro
builder: buildroot
packages: [busybox, dropbear]
init: busybox
hostname: kiosk
users:
  - name: operator
*/

/* @arkzen:os:image
formats: [raw]
*/
```

### 8.4 Microcontroller firmware

```tsx
/* @arkzen:os:project
name: blinker
kind: firmware
arch: [arm-cortex-m]
language: rs
license: MIT
*/

/* @arkzen:os:board
name: example-board
chip: example-chip
runtime: embassy
peripherals:
  - gpio:
      pins: [25]
flash_tool: uf2
*/

/* @arkzen:os:image
formats: [uf2]
*/
```

Board and chip names above are placeholders, not real hardware definitions.

---

## 9. Engine work list

**Parser and validation (engine-core, then sync to every stack)**
- `parser.ts`: add `os` to the tag-prefix regex; register YAML-only tags (`project`, `target`, `config`, `boot`, `memory`, `interrupts`, `scheduler`, `syscall`, `driver`, `fs`, `userland`, `shell`, `image`, `run`, `test`, `assets`, `distro`, `board`) and code tags (`source`, `readme`); multi-line opener exemption for Shape B; `parsed.os`; `validatePages` exemption when `os:*` blocks exist.
- `validator.ts`: the rules in 7.7.
- Each stack's `arkzen/types/index.ts`: `ArkzenOs*` types (the parser imports `../types`).
- Check that the web watcher no longer logs errors for OS tatemonos (finding 2).
- Do this in the same pass as the `ext`, `pkg` and `term` families. It is the same change.

**New engine folder**
- `engine/os/common/`: linker script generator, image builder, QEMU runner, boot test harness (headless run, serial capture, timeout, expectations), syscall table generator, driver registry, license texts.
- `engine/os/rs/`, `c/`, `asm/`, `distro/`, `firmware/`, `hostdriver/{linux,windows,macos}/`, each with a generator and `node --test` tests in the style of `engine/game/unreal/generator.test.js`.
- `engine/os/package.json` for tool dependencies, installed by `deps install os`.
- Reuse the helper ideas from `engine/game/common/` (YAML reading, validators, asset lookup, staged replace) without importing from a stack's `node_modules`.

**Generators**
- Boot stubs and linker script from `os:boot`, `os:memory` and `os:target`.
- Kernel project layout (crate, cargo config, target spec) from `os:project`.
- Syscall dispatch and userland stubs from `os:syscall`.
- Driver skeleton modules from `os:driver`.
- Interrupt tables from `os:interrupts`.
- Images from `os:image`; run scripts from `os:run`.
- Builder configuration from `os:distro`.
- Board and flash instructions from `os:board`.

**CLI and export**
- `export.js`: `os` branch. `mizumi.js`: export wiring, `run`, menu, `deps install os`, `new --template`. Check how `cmdPublish` and `publishProject` treat the nested `projects/os/` folder (games share `projects/<engine>/`).
- `start.js`: `--only=os` rebuild watcher.
- `scaffold.js`: `BLOCKS` entries, `SHAPE_A_TAGS`, family parsing for `os`, templates `kernel`, `os`, `firmware`, `driver`, `distro`, cross-checks.
- `file-writer.ts`: optional `{os}` prefix.
- `gui/renderer/menu.js`: entries (game entries exist there).

**Editor tooling and docs**
- `vscode-extension/extension.js` (tag regex around line 342), `lib/snippets.js`, `lib/scaffold.mjs`, `syntaxes/tatemono.tmLanguage.json`.
- `PLUFF_GUIDELINES_v14.md` new Part, quick lookup table and Section 3 order list; `PLUFF_DSL_CATALOG.md`, `README.md`, `PLUFFY_RUN_GUIDE.md`, `FUTURE_PLANS.md` status.
- `scan.js`, `tatemono-index.js`, `descriptions.json`: AI training data and index need OS examples once the DSL is stable.

---

## 10. Verification policy

- Kernels, bootloaders, boot apps and unikernels: build, make the image, boot it headless in the emulator, capture the serial output, check `expect` and `forbid`, and fail on timeout. The mechanism for reporting pass or fail differs per architecture (an exit device on x86 QEMU, semihosting or a magic serial line elsewhere). All from knowledge, untested.
- Unit tests: pure kernel logic runs as normal host tests.
- Firmware: build and check the binary and size. Flashing is manual. Simulators are optional and unverified.
- Host drivers: build only. Linux modules need kernel headers and are loaded only in a VM by the user. Windows drivers need the Windows Driver Kit on Windows and signing. macOS DriverKit extensions need Xcode on macOS. None of these can be verified on a Linux machine.
- `distro`: validate the generated builder configuration. The full build needs the builder and a Linux host and may take hours (from knowledge).
- If a toolchain or emulator is missing, the export still writes the project where it can, marks it UNVERIFIED in the report, and never claims it passed.
- Verify the exported project builds with no Pluffy files present.

---

## 11. Safety rules (from section 6.2, stated once more)

- No writes to physical disks or devices. Images only. Flashing instructions are printed, never executed.
- Kernel modules and drivers are never loaded on the host by Pluffy.
- Kernel modules run in ring 0 and can crash or corrupt the machine. Test only in a VM.
- No passwords, tokens or keys in any block.
- Windows driver signing and macOS entitlements are the user's responsibility. Pluffy documents what is needed.

---

## 12. Work order (order only, everything above is in scope)

1. Register the `os` family in the parser, validator, types, scaffold and VS Code, together with `ext`, `pkg` and `term`. Done when an OS tatemono parses with zero web-watcher errors and existing tatemonos parse exactly as before.
2. `engine/os/common/` plus the Rust `x86_64` bare kernel (boot, serial driver, image, headless QEMU boot test). Needs `rustc`, `cargo` and QEMU, none of which are in the author's sandbox. Whether the chosen boot crates need a nightly Rust toolchain was not checked.
3. Memory, interrupts and core drivers (serial, framebuffer, keyboard, timer).
4. Scheduler, syscalls, userland, executable loader, filesystem, shell.
5. `aarch64` and `riscv64`.
6. `bootloader`, `bootapp` and `unikernel` kinds.
7. `firmware` boards.
8. `distro` configuration writers.
9. Host drivers: Linux, then Windows and macOS.
10. Tooling and docs: scaffold templates, menus, VS Code, guideline Part, catalog, README, run guide, `FUTURE_PLANS.md`, AI training data.

---

## 13. Risks and unverified items

- Nothing has been built or run. No emulator was available in the sandbox.
- The sandbox has `gcc` and `ld` only. `rustc`, `cargo`, QEMU, `nasm` and other OS-dev tools were not present. The mirror is allowlisted but installing them was not tried.
- Everything about OS design, QEMU behavior, boot protocols, exit mechanisms, TinyGo, Buildroot and Yocto, driver signing and DriverKit is from knowledge and untested.
- Crate roles in section 4 are from knowledge. Only the version and publish date were checked.
- The new language codes `c`, `asm` and possibly `cpp` for the `os` family are a recommendation. Mizumi has not decided.
- Whether Rust OS projects need a nightly toolchain with these crates: not checked for the `bootloader`, `limine` and `uefi` crates. The dependency-free kernel of step 2 builds with `rust-src` and a nightly or `RUSTC_BOOTSTRAP=1` compiler (see section 17).
- `os:distro` depends on external builders running on a Linux host.
- Real-hardware behavior cannot be verified by Pluffy.
- `mizumi publish` and `projects/os/` nesting is unchecked.
- The generated `serial` module, handler reference syntax (`<source name>::<function>`) and all header keys are proposals.
- The scale of this phase is far larger than the earlier ones. The roadmap itself calls it the most ambitious and says "explore".

---

## 14. What the planning session did and did not read

Read fully: `FUTURE_PLANS.md`, `PLUFF_DSL_CATALOG.md`. Read in earlier sessions: `README.md`, `PLUFF_GUIDELINES_v14.md` Sections 1, 1B, 1C, 1D, 1G, 3, 3D, 4, 19C, 26B, 28B, 30, `parser.ts` tag validation, `validatePages` and `parseTatemono`, `shared-sync.ts`, `start.js` (header and spawn sections), the `mizumi.js` command list and `cmdPublish`, `engine/game/common/index.js`.
Checked this session: the available tools in the sandbox, and crates.io for `bootloader`, `bootloader_api`, `x86_64`, `uefi`, `limine`, `multiboot2` and `riscv`.
NOT read: any OS-specific code (the repo has none), the backend generators, the Tauri Rust code, `export.js` beyond the earlier game and desktop sections.
NOT checked: every tool other than `gcc` and `ld` in the sandbox, TinyGo, the Linux, Windows and macOS driver toolchains, Buildroot, Yocto, debootstrap, Alpine and NixOS tooling.

---

## 15. Future addition: Java / Kotlin / Swift layer

Mizumi's instruction: "the Java/Kotlin/Swift layer of the OS will be added when the frontend extension plan will happen in the future. They are connected."

Recorded as follows:
- This plan covers the low-level parts: boot, kernel, drivers, distribution and firmware, in Rust, C and assembly.
- The Java, Kotlin and Swift layer (the application and framework layer above a kernel, in the way mobile platforms put one on top of their kernels, from knowledge) is NOT part of this plan. It will be added later, together with a future plan that extends Pluffy's frontend side with those languages.
- That future plan does not exist yet. No design, DSL or folder is reserved for it here.
- Verified fact relevant to it: Pluffy's current language codes are `php`, `ts`, `py`, `java`, `cs`, `go`, `rs` (catalog). `java` exists. `kt` (Kotlin) and `swift` do not, so they would need adding as new codes when that plan is written.
- Interpretation note: the phrase "frontend extension plan" was read as a future plan that extends the frontend side with Java, Kotlin and Swift. It was NOT read as `PLUFFY_EXTENSION_PLAN.md` (the browser extension plan). If it means that file, this section needs correcting.
- When that plan is written, this OS plan should get a new section describing the connection (which `os:*` blocks gain a framework layer, and how it builds and is tested).

---

## 16. Start here in the next session

Paste this into the new Claude session along with the repo URL:

> Read `PLUFFY_OS_PLAN.md`, `PLUFFY_TERMINAL_PLAN.md`, `PLUFFY_PACKAGE_PLAN.md` and `PLUFFY_EXTENSION_PLAN.md`, then read `engine/shared/arkzen/engine-core/parser.ts` (`validateDslTags`, `validatePages`, `parseTatemono`) and `shared-sync.ts`. Do step 1 only: register the `ext`, `pkg`, `term` and `os` families so tatemonos containing them parse with zero errors in the web watcher and existing tatemonos are unchanged. Show complete files, not diffs.

Constraints Mizumi has stated for this work: direct and decisive answers instead of option lists, complete file outputs instead of snippets or diffs, no unsolicited feature suggestions, read the actual source files before suggesting fixes, no em dashes. Mizumi wants the full scope listed, not split into versions.

---

## 17. Progress log

### Step 1 (done): register the `os` family

Built on commit `673d87060`, after the extension, package and terminal sessions registered `ext`, `pkg` and `term` (parser `v19.0`). The parser header note for `os` is `v20.0`.

Changed:
- `engine/shared/arkzen/engine-core/parser.ts`: new `parseOs()`, `os` added to the tag lists and the tag-prefix pattern, `ParsedTatemono.os`, page requirement waived for os tatemonos, a clear "unknown operating system block" message for a typo.
- `engine/shared/arkzen/engine-core/validator.ts`: new `validateOs()` with the rules in section 7.7, wired into `validateTatemono`.
- `arkzen/types/index.ts` in the 8 frontend stacks: `ArkzenOs` and friends, `os?` on `ParsedTatemono`.
- The per-stack `parser.ts` and `validator.ts` copies (8 frontend stacks plus `laravel-inertia`) were refreshed from the shared files, as `shared-sync` does at run time. Several stack parsers were already stale (no `term`), so these copies now carry `term` and `os` together.
- `scaffold.js`: 20 `os:*` blocks, templates `kernel`, `os`, `firmware`, `driver`, `distro`, a `snake` name style (syscall and source names), tag parsing and lint for os. `vscode-extension/lib/scaffold.mjs` regenerated, `extension.js` has a two line change.
- New: `engine/os/` (own `package.json`, `scripts/sync-shared.mjs`, 80 tests), five fixtures `tatemonos/os-tiny-kernel`, `os-kernel-features`, `os-kiosk-distro`, `os-blinker-firmware`, `os-hello-module`.

Decisions made while building (header keys and rules the plan left open):
- Languages are `rs`, `c`, `asm`, `go`, `cpp`. `cpp` is included only so host drivers can use it. It is one entry in `OS_LANGS` and easy to remove if Mizumi decides against it.
- `os:project[:<id>]` is the only block that can repeat as a family. With several projects every project needs an id. Blocks are not scoped to a project, so a block is required when any project's kind requires it and rejected only when every project's kind rejects it.
- `language` is required for every kind except `distro`. `arch` is required for every kind except `driver` and `distro`. `host` is required for `driver` and rejected for other kinds. `go` is only valid for `firmware`.
- A source block name must be lowercase letters, digits and `_`, so a handler can refer to it as `<source name>::<function>`. Handler references in `syscall`, `driver` and `interrupts` must name a source block that exists. The function name is not checked (it is inside the body).
- Every kernel-like kind needs one source with `entry: true` and `part: kernel` or `boot` (or `user`). Two entries for the same `part` and `arch` is an error.
- Sizes and addresses accept an integer, hex, or a `K`, `M`, `G` suffix. Big addresses should be quoted strings, because YAML numbers lose precision above 2^53.
- Region, heap, stack and userland sizes must be multiples of the page size (the first target's `page_size`, default 4096). Regions may not overlap. The heap must start inside a region and fit in it.
- IRQ ranges: `pic` 0 to 15, `apic` 0 to 239, `gic` 0 to 1019, `plic` 1 to 1023. A controller must suit a declared architecture.
- A boot test needs `timeout`, `expect` and an `os:run` block. `serial: none` with a boot test is an error.
- Any string in any os block that points at `/dev/`, `/proc/`, `/sys/` or `\\.\` is an error (rule: never write to a device). Keys named `key` or containing `token`, `password`, `secret`, `credential` or `api_key` are errors in every os block. `distro` accounts may only have `name:`.
- Partition `contents` that is not `kernel`, `bootloader`, `initramfs`, a userland name or a file under `assets/` is a warning, not an error. Unknown QEMU device names, unknown SPDX ids and unknown header keys are warnings.
- A missing toolchain (`rustc`, `cargo`, `gcc`, `ld`, `nasm`, `tinygo`, `qemu-system-*`) is a warning that the target verifies as UNVERIFIED. The probe retries once with a longer timeout, because a cold first start of `rustc` once exceeded 4 seconds and wrongly reported it missing.
- The section 8 examples were illustrative. The matrix in 7.6 says `firmware` needs `target` and `source`, so the fixtures add them.

Verified against the latest repo: all 74 tatemonos that existed in `tatemonos/` parse to byte-identical results and get identical validator output (the 13 that failed before still fail the same way). `parser.ts` and `validator.ts` type-check clean in nextjs, react-vite, expo and react-native. `astro`, `tanstack-start`, `react-inertia` (38 errors each) and `lynx` (14) report the same errors at `HEAD`, so those are not from this change. The 80 os tests pass, and the other sessions' suites still pass (terminal 177, package 58, extension 47). Every scaffolded template lints clean and validates with no errors.

Not verified: nothing has been built or booted. No web watcher or builder was run against an os tatemono (they treat it as a page-less tatemono, the same path `ext` and `term` take). Not run on Windows.

Sandbox finding for step 2: after `apt-get update`, `apt-get install qemu-system-x86 nasm rustc cargo` worked as root (QEMU 8.2.2, nasm, rustc 1.75.0, cargo 1.75.0). `static.rust-lang.org` returned no response, so `rustup` and a nightly toolchain were not obtained. Whether the boot crates in section 4 build on rustc 1.75 is still unchecked, and a C or assembly kernel with a Multiboot path is the fallback if they do not. The sandbox may reset between sessions, so repeat the install.

Next: step 2, `engine/os/common/` and the Rust `x86_64` bare kernel with a headless QEMU boot test.

### Step 2 (done): `engine/os/common/` and the Rust `x86_64` bare kernel

Built on the latest GitHub `main` (`f067452d3`) with step 1 already in it.

What exists:
- `engine/os/common/`: `read.js` (reads and validates a tatemono through the real engine), `toolchain.js`, `linker.js` (linker script from `os:boot`, `os:memory`, `os:target`), `qemu.js` (command line from `os:run`, refuses any device path), `boot-test.js` (headless run, serial capture, timeout, `expect` and `forbid`, `isa-debug-exit`), `image.js` (`elf`, `bin`, `iso`, SHA256 sums, output only inside its folder), `units.js`, `license.js`.
- `engine/os/rs/`: `generate.js` (planning, project files, crate root), `templates.js` (boot, serial, platform, panic), `build.js` (Cargo).
- `engine/os/export.js` and `bin.js`: `check`, `export`, `run`. Not wired into `mizumi.js`, `export.js` or `start.js` yet (that is step 10), so no shared command file changed.
- Fixtures: `os-tiny-kernel` (rewritten to a kernel that builds, boots and exits QEMU) and the new `os-tiny-iso`. `scaffold.js` `kernel` template defaults changed to the same buildable shape.
- 69 new tests (149 in `engine/os`): unit tests plus 15 tests that really build and boot kernels.

Verified by running it (sandbox: Ubuntu 24.04, `rustc 1.97.1` and `rust-1.97-src` from apt, QEMU 8.2.2, GNU binutils, GRUB 2.12):
- `os-tiny-kernel` generates, compiles, boots headless and passes its boot test. The captured serial output is `tiny kernel 0.1.0`, `boot ok`, `multiboot magic 0x2badb002`, and QEMU exits with status 33 (the `isa-debug-exit` success value).
- `os-tiny-iso` does the same from a GRUB CD image.
- A kernel scaffolded with the `kernel` template (no edits) builds and boots to PASS.
- Failure paths fail: a panic, a hang (timeout), a guest reporting failure (status 35), a missing expected line, a compile error, a missing Rust toolchain (`UNVERIFIED`), a missing QEMU (`UNVERIFIED`).
- The exported project was copied outside the repository and built and booted with only its own `build.sh` and `run.sh`. Its files contain no mention of Pluffy.
- No file in `engine/shared` was changed in this step, so existing tatemonos parse and validate exactly as before. The terminal (177), package (58) and extension (47) suites still pass.

Findings from running it (all fixed):
- A linker script comment that contained other comments broke the link (they do not nest).
- Macro order: the module that defines `kprintln!` has to be declared before the modules that use it.
- A panic message arrives in pieces, so the boot test now waits 400 ms after a forbidden line to capture the rest. Before this the report could show half a message.
- A cold first start of `rustc` once exceeded the 4 second probe timeout (fixed in step 1, the probe retries once).

Decisions and limits:
- Boot method: a Multiboot header, a 32-bit start that enables long mode with identity mapped 2 MiB pages for the first GiB, then 64-bit Rust. QEMU `-kernel` cannot load a 64-bit ELF, so the image is converted with `objcopy -O elf32-i386`. The boot stub is `global_asm!` (stable, no `nasm`).
- Rust toolchain: `rustup` could not be reached (`static.rust-lang.org`), so the sandbox builds with `rustc 1.97.1` plus `RUSTC_BOOTSTRAP=1` and the `rust-src` package. The generated `rust-toolchain.toml` asks for `nightly` with `rust-src`. A real nightly was NOT tried, so builds on nightly are unverified.
- The kernel crate has no external dependencies. The boot crates in section 4 (`bootloader`, `limine`, `uefi`) were not used, so `firmware: uefi`, `loader: bootloader_crate` and `limine` are refused until a later step.
- `higher_half: true`, kinds other than `kernel`, architectures other than `x86_64`, languages other than `rs`, image formats other than `elf`, `bin`, `iso`, and `os:test` kind `unit` and `input:` are not handled yet. Each is refused or reported as skipped, never reported as passed.
- `os:test` `exit:` accepts `isa-debug-exit` and `serial`. Pass or fail through semihosting or a magic serial line is not built.
- The `kernel_main` convention: the entry source must define `fn kernel_main() -> !`. The generated boot code calls it. The plan's section 8.1 example uses `bootloader_api` and does not fit this boot path.
- Needs network on the first build (the standard library's crates). Offline builds fail with the Cargo message.

Next: step 3, memory, interrupts and core drivers (serial exists; framebuffer, keyboard and timer, the heap and paging, and the IDT).

### Step 3, part 1 (done): interrupts, timer and memory

Built on GitHub `main` after step 2 was pushed (`68330e88f`). Step 3 is split so each part is verified before the next starts. This part covers `os:interrupts` and `os:memory`. The keyboard and console are part 2, below.

What exists (all in `engine/os/rs/`, no shared engine file changed):
- `interrupts.js`: planner and templates for `gdt.rs`, `idt.rs`, `time.rs`. GDT with a TSS so a double fault runs on its own stack, a 48 vector IDT (32 exceptions and 16 PIC lines), assembly stubs that save registers and call one Rust dispatcher, the 8259 PIC remapped to vectors 32 to 47 with only the declared lines unmasked, spurious IRQ 7 and 15 handling, the PIT as timer and a tick counter. Handlers are referenced as `<source>::<function>` (IRQ: `pub fn f()`, exception: `pub fn f(frame: &mut ExceptionFrame)`). A generated default handler prints the exception and halts for anything without a handler.
- `memory.js`: `memory.rs` (Multiboot memory map with a fallback to `mem_lower` and `mem_upper`, and a frame allocator that is a bitmap or a free list), `heap.rs` (own global allocator, linked list with coalescing and growth up to `max_size`, or a bump allocator; no external crates), `paging.rs` (translate, map, unmap, splitting a 2 MiB page into 4 KiB pages, guard pages below the boot stack and after the heap). `alloc` is added to `build-std` and `extern crate alloc;` to `main.rs` only when a heap is declared.
- Boot sequence: serial, GDT, IDT, timer, memory, heap, guard pages, then interrupts on (only when a timer or irqs are declared), then `kernel_main`. A step that fails prints why (`memory: ...`, `heap: ...`) and halts.
- Fixtures `os-interrupts` and `os-memory`. 38 new unit tests and 10 new boot tests.

Verified by booting (same sandbox as step 2):
- `os-interrupts`: a user breakpoint handler prints and execution continues (so `iretq` works), 20 timer ticks arrive and the user IRQ handler counts them, a page fault at an unmapped address reports the right `cr2`.
- Generated default handlers print for an invalid opcode and a divide error and halt.
- A double fault is forced by pointing `rsp` at unmapped memory and executing `int3`. It prints on the separate stack. Without the TSS stack the CPU would triple fault.
- `os-memory`: the memory map is read (QEMU q35 gives 9 regions, 127 MiB usable of 128 MiB), frames are allocated, aligned, written, freed, and a double free is ignored. `Box`, `Vec`, `String` and `format!` work. The heap grows from 1 MiB to more when 3 MiB is allocated, refuses 64 MiB cleanly, serves a 4096 byte aligned allocation, returns to balance after everything is freed, and merged blocks are reused for a 6 MiB allocation. Both the page below the boot stack and the page after the heap are unmapped while their neighbours stay mapped, and touching the heap guard page faults at exactly the heap end.
- A stack overflow runs into the guard page and ends in a double fault message. A heap overlapping the kernel image, and a heap outside the RAM the emulator was given, are refused at boot with a message.
- Both frame allocator kinds and both heap kinds were booted. The three step 2 kernels still pass with the memory code running at boot.

Decisions and limits:
- Not generated, refused with a reason: `controller: apic`, `gic`, `plic`; timer `source: apic`; `physical: buddy`; heap `slab`; `kernel_mapping` other than identity; `higher_half`. Higher half and the APIC need a different boot path and are left for a later step.
- Accepted but not applied, listed as notes: `paging.huge_pages: false`, region `flags` (read, write, exec are validated but the page tables do not enforce them yet, there is no NX), `regions` other than the code region (they only set the load address and are listed in `linker.ld`).
- The heap lives in the identity mapped first GiB. `start` must be at least 1 MiB, page aligned, and `start + max_size` below 1 GiB. `max_size` above 512 MiB is refused. A heap with no `start` goes right after the kernel image.
- `free_frame` ignores a double free but cannot tell a frame it never managed (the kernel image, for example) from one it handed out. The free list cannot detect a double free at all. This is written in the generated doc comments.
- `kprintln!` has no lock, so output printed from an interrupt handler can interleave with output from the main code.
- Exceptions use one stack, except the double fault, which has its own. A stack overflow therefore shows as a double fault, not a page fault.
- An `os:interrupts` irq or exception handler that is declared but whose source does not define the function is a Rust compile error, reported as a build failure with the compiler output.

### Step 3, part 2 (done): keyboard and VGA text console. Step 3 is complete.

Built on GitHub `97d9057dc` (your push of part 1).

What exists (`engine/os/rs/drivers.js`, plus changes in `interrupts.js`, `generate.js`, `templates.js` and the harness):
- `keyboard.rs` from an `os:driver` of class `keyboard`: PS/2 scancode set 1, US layout, tables built programmatically. Make and break codes, the 0xE0 prefix, shift (left and right), caps lock (xor with shift for letters only), ctrl, alt, arrows, home/end/page keys, insert/delete, F1 to F12. A 64 entry character queue (`read_char()`), `KeyEvent` per press or release, counters, and your own `handler` called for every event. `model: interrupt` wires and unmasks the IRQ in the PIC and runs the driver first, then any handlers you declared on the same line. `model: polling` needs no interrupts (`poll()`).
- `vga.rs` from an `os:driver` of class `framebuffer`: 80x25 text at `0xB8000` (or the declared `mmio.base`), 16 colours, scrolling, tab, backspace, hardware cursor, `read_row` and `attribute_at` for tests. `features: [framebuffer_console]` makes `kprint!` also write to the screen. The screen is cleared right after the serial port starts, so the banner shows.
- Test harness: a boot test can have `input: [...]`. Keys go through QEMU's monitor on a free loopback port (only when `input` is used) with `sendkey`, after the first `expect` line appears. Key names are checked against `^[A-Za-z0-9_-]{1,32}$`, so a test cannot inject a monitor command.
- Generated files now always use LF (a CRLF checkout on Windows used to leak into the Rust and shell files).
- Fixtures `os-keyboard` and `os-console`. The scaffold `os:driver` block gives keyboard or framebuffer defaults when it is named `keyboard` or `screen`.

The Phase 4 archive reports these boot-verification scenarios:
- Real keystrokes injected through the monitor: `h`, `i`, `shift-1`, `shift-a`, `ret` arrive as `hi!A`, and the driver and the user handler both count the same 14 events (5 keys, shift pressed and released twice, so shift tracking works). Caps lock gives `AbcD` for `caps_lock a shift-b caps_lock c shift-d`. A polling keyboard with no interrupts types `ok1`. An invalid key name fails the test with a clear reason and never reaches the emulator.
- The console's video memory holds the banner, the mirrored `kprintln!`, colour attributes (yellow on blue is `0x1e`), 30 lines scrolled so the first visible row is `line 6`, and a cleared screen.
- A real screenshot (`screendump` through the monitor, 720x400 pixels) confirms what is drawn: row 0 yellow text on a blue background, row 1 white text on black, a grey cursor bar on row 2 and nothing below.

Findings from running it (all fixed): a real race in my own fixture (the kernel reported the event count before the last key release had arrived, so it now waits for all 14 events), `serial::_print` being mirrored to the screen (documented, and `serial::write_str` is serial only), and a stale "not generated yet" note for `framebuffer_console`.

Limits:
- Text mode only. A linear framebuffer (`os:boot requests.framebuffer`, a graphics mode) needs a loader that switches modes and is not generated. The screenshot check was done on QEMU's VGA only.
- The keyboard is the PS/2 controller (QEMU's default, which translates to scancode set 1). USB keyboards, other layouts and the Pause key are not decoded. Keypad numbers are reported as `Key::Other`.
- `input` needs QEMU's monitor, so it cannot be combined with a test that uses `serial: none`. The key timing (150 ms between keys) is not configurable.
- The monitor listens on `127.0.0.1` for the length of the test.

Test hygiene, found the hard way: every test run used to leave a 270 MB temp folder (a freshly compiled `core`), and enough runs filled the build sandbox's disk, which made `npm install` fail with `nospc` and looked like failures in the package and extension suites. The tests now remove their temp folder when the run ends (checked: disk usage is identical before and after a full boot run). When a suite fails with `nospc`, free disk space before looking at the code.

Next: step 4 (scheduler, syscalls, userland, filesystem, shell).

### Step 4, part 1 (done): the scheduler

Built on GitHub `ac79c462d` (your push of step 3b). Step 4 is split again. This part is `os:scheduler`. Syscalls and userland are part 2, below.

What exists (`engine/os/rs/scheduler.js`, small hooks in `interrupts.js` and `generate.js`):
- `scheduler.rs`: a task table and one stack per task in `.bss`, a context switch that saves exactly the callee saved registers (`rbp rbx r12 to r15`), a trampoline that turns interrupts on and runs the task's `fn()` then calls `exit()`, round robin selection, an idle task, sleeping tasks woken by the timer, task slots that are reused after a task ends.
- Preemption: the timer interrupt calls `scheduler::tick()` after it has acknowledged the interrupt, so a task switch can never block the PIC. A task that was switched out inside an interrupt resumes by returning through that interrupt.
- `policy: cooperative` switches only on `yield_now()`, `sleep_ticks()` and `exit()`; with a timer it still wakes sleepers.
- Fixture `os-scheduler`.

Verified by booting:
- Three tasks that never yield and never sleep each get CPU time within 3x of each other while `main` sleeps 50 ticks, which only preemption can do. `main` sleeps 51 ticks. More than 10 switches happened.
- A cooperative scheduler switches in exactly the expected order (`A0B0A1B1A2B2`).
- Two tasks computing a value that lives in callee saved registers across yields both get the correct result, so no register is lost in a switch.
- With 6 slots, four sleepers fit and the fifth spawn fails with `no free task slot`. Twelve more short tasks then run through only four free slots, so slots are reused and `task_count()` goes back to 1.
- With `idle_task: false` the CPU waits inside the scheduler and the only sleeper still wakes.
- A 5 tick slice switches much less than a 1 tick slice with two competing tasks.

Finding from running it: my first version of the slice test used one spinner, got 2 switches for both slices and failed. That was the test, not the scheduler: with nothing else to run, switching to the same task is correctly not counted.

Decisions and limits:
- One CPU. `smp: true` is refused. `policy: priority` and `mlfq` are refused (round robin and cooperative are the two policies built).
- Task stacks are fixed arrays in the kernel image (`max_tasks` times `stack_size`, 16 tasks of 16 KiB by default), with no guard page. A task that overflows its stack corrupts the next one.
- Tasks are plain `fn()` with no arguments. Pass data through statics for now.
- `sleep_ticks` needs interrupts on, or the task never wakes. It only exists when there is an `os:interrupts` timer.
- A preemptive scheduler requires a timer and a `tick_hz` that divides the timer rate. There are no task priorities, no blocking primitives (mutexes, semaphores, channels) and no task kill.
- The scheduler and the heap lock by turning interrupts off, which is enough on one CPU.

### Step 4, part 2 (done): syscalls and ring 3 userland

Built on GitHub `c75cc7819` (your push of step 4 part 1). `kind: os` is now generated like `kind: kernel`, plus the blocks below.

What exists (`engine/os/rs/userland.js`, plus changes in `interrupts.js`, `memory.js`, `generate.js`, `templates.js`, `export.js`):
- **Syscalls.** The `syscall` instruction path: EFER.SCE, STAR (kernel CS 0x08, user base 0x10, so sysret gives CS 0x20 and SS 0x18), LSTAR, FMASK. The entry stub saves the user stack pointer, switches to a kernel stack, calls a Rust `syscall_dispatch`, restores every register except `rax rcx r11`, and `sysretq`s. `syscall.rs` is generated from the `os:syscall` blocks: a `match` on the number that converts each argument by its declared type (`ptr` arrives as `usize`, `bool` as `!= 0`) and the result back to `i64`, `-ENOSYS` for an unknown number, and an `errno` module from each syscall's `errors:` list (28 standard names).
- **Ring 3.** The GDT gets ring 3 code and data segments and the TSS moves to selector `0x28`. `userland::init` sets the user bit on the page table path to the user region only (the first GiB stays kernel only everywhere else), checks that the region is real RAM, and enables syscall. `enter_user` builds an `iretq` frame and clears every general register so no kernel value leaks. `finish(code)` returns to the caller of `run` like a `longjmp`.
- **Programs.** Each `os:userland` program becomes its own Cargo crate (`userland/<name>/`): a linker script at 64 MiB, start code that calls your `main` and passes the result to `exit`, a default panic handler (`exit(-1)`), and `sys.rs` with one wrapper per syscall. `export.js` and the generated `build.sh` build the programs first, and the kernel embeds the ELF files with `include_bytes!`.
- **Loader.** `userland::load` parses a 64 bit x86_64 ELF executable, checks every field it uses, zeroes the image page, copies each `PT_LOAD` segment, and refuses a segment outside the 2 MiB image area, a segment that wraps or is bigger than the file, a bad table or an entry point outside the image.
- **Isolation.** `user_slice` and `user_slice_mut` accept only addresses inside the user region, with overflow checked. A CPU exception with `cs & 3 == 3` stops the program (`userland::fault`) and `run` returns `-1000 - vector`. The user region is kept out of the frame allocator and the heap refuses to overlap it.
- Fixtures: `os-userland`. The `os` scaffold template is now a small operating system that builds and boots (it was a placeholder), with working defaults for `os:syscall` (`write`, `exit`, `getticks`), `os:interrupts` (pic and pit) and `os:scheduler`.

Verified by booting:
- A program prints through `write`, reads static data and its stack, reads `getticks`, and exits with code 7. A second run of the same program works.
- A kernel address passed to `write` returns `-EFAULT`, and the program sees it.
- A program that reads kernel memory ends with a page fault, error `0x5` (protection violation from user mode), reported as `-1014`. An illegal instruction gives `-1006` (vector 6) and a privileged one (`hlt`) `-1013` (vector 13). The kernel keeps running after all three.
- Registers: `rdi rsi rdx r10 r8 r9` survive a syscall, in a test that loads each with a distinct 64 bit value and compares afterwards, and over 50 calls in a loop.
- Static data, a zeroed bss on the second run of the same program (the region is reset), and a 2000 deep recursion on the user stack.
- `autostart` programs run in `order`, before `kernel_main`, and a program without `autostart` does not run at boot.
- The loader accepts a valid image and refuses 12 crafted bad ones with the exact message for each.
- A machine with 32 MiB of RAM gets `userland: the user region (64 MiB to 68 MiB) is not inside usable RAM` instead of a crash. A user program that does not compile is a build failure that names the program.
- `new --template=kernel` and `new --template=os` build and boot with no edits (tested).

Findings from running it:
- **A real bug in my syscall entry stub.** It let the kernel's Rust code clobber `rdi rsi rdx r8 r9 r10`, although the ABI I documented says only `rax rcx r11` change. The first syscall of every program worked and later ones got garbage arguments, so `write` quietly returned an error. It is fixed (the stub restores them), and there are a unit test on the assembly and a boot test that checks all six registers.
- My test helper `kernel()` joins blocks with a blank line, which made a string replacement silently match nothing. The test now uses a regular expression.

Limits (all deliberate and listed so nobody trusts more than is built):
- **One user program at a time**, in one fixed 4 MiB region. There are no processes, no address spaces, no `fork`, `exec` or `wait`, and no memory for a program beyond its image and a 2 MiB stack. `userland::run` blocks the calling task.
- **Isolation is only what is listed above.** There is no NX bit, so user data is executable and the kernel image is not write protected from ring 3 beyond the supervisor bit. SMEP and SMAP are not enabled. A user program can loop forever (the timer interrupts it, but nothing kills it), and its syscalls run with interrupts off.
- A user program that makes a syscall from inside an interrupt handler's stack or that the scheduler switches away from while it is in ring 3 has not been tested with several competing tasks (the scheduler and userland were each tested, together only in `os-userland`, with a single user task).
- `libc: none` only. Programs have no heap, no `argc` or `argv` (`args:` is accepted and ignored), `stack_size` and `heap_size` are not applied, and languages other than Rust are refused.
- `privilege` on a syscall is accepted and ignored. Syscall numbers are not checked for gaps.
- The ELF loader handles static executables only: no relocations, no dynamic linking, no `PT_TLS`.

### Step 4, part 3 (done): the filesystem. The shell is NOT done yet.

Built on GitHub `91d8af7de` with step 4 part 2 applied from the zip (GitHub did not have part 2 when this part was built, so the next zip contains both).

What exists (`engine/os/rs/fs.js`, plus changes in `generate.js`, `userland.js`, `export.js`, `bin.js`):
- **Archive.** `collectAssets` reads `assets/<root>/` and the `os:assets` `include` globs (placed under `dest`) from the folder next to `core.tsx`. `buildTar` writes a USTAR archive: directory entries for every parent, files sorted, modes 0644 or 0755, owners and times zero so the same files always give the same bytes. It is written to `initrd.tar` in the exported project and compiled into the kernel with `include_bytes!`. Refused: names over 99 characters or not printable ASCII, more than 1000 files, more than 16 MiB, a `root` folder that does not exist.
- **tarfs.** A read-only view over the archive: an iterator over the headers (name, size, type, bounds checked), directories that exist only because a file is below them, and `list` that reports each child once. No heap and no `alloc`.
- **ramfs.** A tree of `BTreeMap` and `Vec` nodes in the heap, filled from the archive at boot (all of it, or only the part under a mount's path), with `write_file`, `append_file`, `write_at` (growing with zeros), `mkdir`, `remove` (a non empty directory is refused). Writes run with interrupts off.
- **VFS.** `mounts` with `vfs: true`: longest prefix routing, mount points listed in their parent, a mount shadows what is under it, `..`, `.`, empty parts and relative paths are `Invalid`.
- **Descriptors** (needs a heap): `open`, `read_fd`, `write_fd`, `close_fd`, `reset_fds`, 16 of them, first one 3, Linux flag values, a write open on a read only mount refused.
- Fixture `os-fs` and the scaffold `os:fs` default (`type: tarfs`, `root: rootfs`).

Verified by booting:
- `os-fs`: ~40 whole line checks. The assets appear as files and directories, a nested path reads, writing into a missing directory is `NotFound`, `mkdir` twice is `Exists`, a non empty directory cannot be removed, an empty one can, `/ro` shows the same archive read only (write and remove give `ReadOnly`, reading a directory gives `IsADirectory`), `/srv` is a separate empty ramfs that does not appear in `/`'s files, bad paths give `Invalid`, `NotFound` or `NotADirectory`, a descriptor reads in 7 byte pieces and moves, a closed one gives `-9`, create, append and truncate work, 16 descriptors fill up and the 17th gives `-28`, `reset_fds` empties the table, 100000 bytes round trip, and a directory with 203 entries lists them all.
- A tarfs with no heap at all (no `alloc` in the kernel) reads and lists the archive, including a directory that has no entry of its own.
- A **user program** opens, reads, creates, writes and closes files through syscalls and descriptors, a kernel address as a buffer gives `-14`, a bad descriptor `-9`, a write open of a file on the read only mount `-30`, and the kernel then reads what the program wrote. The program leaves a descriptor open, and the second run of the same program still gets descriptor 3.
- The archive is checked against the real `tar` program: it lists and extracts the files correctly (names, modes, a 1300 byte file, an empty file), and the checksum of every header is recomputed in a test.

Findings from running it:
- `buildTar` relied on its caller to sort files. It now sorts itself, so the promise that the same files give the same bytes does not depend on the caller.
- Several of my own test expectations were wrong (a wrong size, mount points listed in mount order and not sorted, 203 entries and not 202). The fixture now uses whole line anchored matches, which is a stricter check than the substring matches I used before.

Limits:
- No block devices and no persistence: `fat32`, `ext2` and `custom` are refused, and a ramfs is lost at reboot.
- The archive holds files only. An empty directory in `assets/` is not in it. There are no symlinks (they are skipped), no owners, permissions or times, and USTAR only (no long names, no pax or GNU extensions).
- The archive is part of the kernel image, so its size counts against the first GiB that is mapped. 16 MiB is the limit set here.
- Descriptors are one table for the whole kernel (there is one user program at a time), with no `dup`, no `seek` and no `fstat`. Reads are not locked, and only the ramfs writes disable interrupts.
- A mount hides the files under its path. Mounts do not nest into each other's contents. A malformed entry while filling a ramfs is skipped silently.
- `os:assets` `embed: false` is ignored: the files always go into the archive. Files from `include` appear under `dest` plus their path relative to `assets/`.

### Step 4, part 4 (done): the shell. Step 4 is finished.

Built on GitHub `de02d2269` (your push of step 4 part 3).

What exists (`engine/os/rs/shell.js`, plus small changes in `generate.js`, `drivers.js` and `templates.js`):
- **`shell.rs`**, generated from `os:shell` (`prompt`, `history`, `line_edit`, `builtins`). `shell::run()` reads lines forever, `shell::exec(line)` runs one and returns its status, `shell::last_status()`. It runs in the kernel. Nothing in `engine/shared` was changed.
- **Input** comes from two places at once. The serial port (new `serial::try_read_byte()`, polled) with a small decoder for CR, CR LF (one Enter), DEL and BS, Ctrl-C, Ctrl-U and the arrow, Home, End and Delete escape sequences. The PS/2 keyboard: when `os:shell` and a keyboard driver are both declared, the keyboard driver calls `crate::shell::on_key(&event)` before your own `handler`, and the keys wait in a 32 entry ring.
- **Waiting.** `yield_now()` keeps interrupts off except for a couple of instructions, so a loop of yields starved the keyboard interrupt (found by booting). Waiting is now a yield (with a scheduler) followed by `sti; hlt` (with a timer), or a short spin with interrupts on (interrupts but no timer), or a plain spin.
- **Editor.** A line is at most `79 - prompt length` characters so it always fits one row, which lets every edit redraw with `\r` alone (backspace erases on the VGA console and only moves on a terminal, so `\b` tricks would be wrong on one of them). `line_edit` adds Left, Right, Home, End, Delete and insertion in the middle. `history` keeps 16 lines (no empty ones, no repeat of the newest), Up and Down walk them, and the line being typed comes back when you press Down past the newest.
- **Command language.** Words, with `"` and `'` quotes. At most 16 words and 256 bytes. No escapes, pipes, redirection or `;`.
- **Builtins.** Generated: `help echo clear halt shutdown history uptime mem pwd cd ls cat mkdir rm touch write append run`. Each is refused when the kernel lacks what it needs (a history flag, a timer, memory, a filesystem, a ramfs mount, userland). Your own: `pub fn shell_<name>(args: &[&str]) -> i32` in any kernel source, found by the planner, and it replaces a generated builtin of that name. The file commands resolve `.` and `..` and relative paths themselves with fixed buffers, so they work on a tarfs with no heap.
- Fixtures `os-shell` and `os-shell-min`.

Verified by booting:
- `os-shell` (interrupt keyboard, VGA mirror, scheduler, timer, heap, ramfs plus a read only tarfs, a user program): 36 direct `shell::exec` checks (quoting, unterminated quote, too many words, `cd` with `..` and relative paths, every error message, `cat` of two files, `write` and `append` and `touch` and `rm`, a read only mount, `mem`, `uptime`, `run` with its exit code 7, command not found is 127). Then about 180 keys typed through the QEMU monitor: inserting in the middle, Home, Delete, End, Backspace in the middle, Ctrl-U, Ctrl-C, history, Up and Down, a recalled draft, `cat` of a path with slashes, and `shutdown`, which ends the run with status 33.
- **The screen is checked, not only the serial output.** A builtin of the fixture prints the 25 VGA rows, and the test requires each edited line to read exactly as typed (`> echo beta` after a middle insert, `> echo epsilon` after Ctrl-U, `> echo zeta^C` after Ctrl-C). Wrong redraws would leave stale characters there.
- `os-shell-min` (polled keyboard, no interrupts, no heap, tarfs only, no editing and no history): Left and Up are ignored, Backspace works, `touch` is not a command, and `echo` is replaced by the fixture's own `shell_echo`.
- Typing in the terminal: the test starts QEMU the way `run.sh` does and writes to its standard input: `echo`, CR LF as one Enter, an arrow escape for Left, Up and DEL, Ctrl-C and Ctrl-U in one line, `history`, and `shutdown` (status 33).
- 11 generator tests: constants, the keyboard hook order, the three waiting variants, every refusal, your own and replaced builtins, no heap in the file commands, a source named `shell`.

Findings from running it:
- The waiting loop starved interrupts, as written above. The serial path worked and the keyboard path did not, which is how it showed.
- My expectations again: the `clear` escape sequence shares a line with the next print, and `^C` is echoed on the line being cancelled.
- `kind: os` requires `os:interrupts`, `os:syscall` and `os:userland` (and a scheduler), so the smallest shell fixture is `kind: kernel`, where `os:shell` is accepted.

Limits:
- The shell is in the kernel. A shell as a ring 3 program (with its own libc) belongs to the `os` distribution work in a later step.
- A line cannot be longer than one row, and there is no tab completion, no pipes, no redirection, no variables, no scripts, no `;` and no job control.
- Serial input is polled. A kernel with neither a timer nor a scheduler spins while it waits. A kernel that sits in a long builtin does not read keys until it returns (they wait in the 32 key ring, serial bytes wait in the UART FIFO, 16 bytes).
- History is 16 lines of the line length, and is lost at reboot.
- `cat` shows bytes outside printable ASCII as `.` and drops CR. `write` and `append` take at most 255 characters.
- `os:shell` is not mentioned in `PLUFF_GUIDELINES_v14.md` or `PLUFF_DSL_CATALOG.md` yet (step 10).

Next: step 5 (`aarch64` and `riscv64`). It began with part 1 below.

### Step 5, part 1 (done): aarch64 and riscv64 bare kernels

Built on GitHub `9c6f34678` (your merge of step 4 part 4). Step 5 is split: this part makes both architectures boot a real kernel. Memory, interrupts, the scheduler, userland, the filesystem and the shell stay x86_64 only and come in later parts.

What exists (`engine/os/rs/bare.js`, new; `rs/shared.js`, new; small changes in `generate.js`, `common/image.js`, `common/qemu.js`, `common/boot-test.js` and `export.js`):
- **One generator for both.** `bare.js` has a table per architecture (Rust target, QEMU machine and CPU, load address, boot code, UART, power off, panic actions) and one planner and project writer. `generateRustKernel` and `planRustKernel` hand `aarch64` and `riscv64` to it, so every caller (`bin.js`, `export.js`, the tests) works unchanged. The helpers both generators need (`injectCrateRoot`, `cargoToml`, `toolchainToml`, `configRs` and others) moved from `generate.js` to `shared.js` with no change in output (the 218 existing generator and registration tests still pass).
- **aarch64** (`virt`, `cortex-a72`): `_start` parks cores other than 0, reads the exception level, drops EL2 to EL1 when the machine has `virtualization=on`, sets the stack, turns on FP, installs 16 vectors, clears `.bss`, calls `boot_main`. PL011 UART (polled, with `try_read_byte`). Power off by PSCI `SYSTEM_OFF`. An exception prints `exception: <kind> (esr, elr, far)` and stops.
- **riscv64** (`virt`, OpenSBI): `_start` sets `gp` and `sp`, turns on FP, installs a trap handler, clears `.bss`, calls `boot_main(hart, dtb)`. NS16550A UART (polled). Power off and failure through the SiFive test finisher.
- **Same API on both:** `kprint!`, `kprintln!`, `serial::try_read_byte()`, `platform::{halt, poweroff, reboot, exit_qemu}`, `boot::{dtb_addr, kernel_range}`, panic modes `halt`, `reboot`, `dump`, os:config `banner` and `serial_log`, images `elf` and `bin`, os:run, os:test.
- **Test exit mode `poweroff`.** `isa-debug-exit` is an x86 device. The new mode passes when QEMU exits with status 0 and every expected line appeared, and fails on any other status (riscv64 reports a guest failure as status 1; aarch64 has no such device, so its `exit_qemu(Failure)` returns and a test sees a timeout). `exit: isa-debug-exit` on these architectures and `exit: poweroff` on x86 are refused with a message.
- **Refusals.** Everything declared and not generated for these architectures is an error that names the block: `kind: os`, heap, paging, guard pages, `os:interrupts`, `os:scheduler`, `os:syscall`, `os:userland`, `os:fs`, `os:assets`, `os:shell`, other drivers, UEFI, higher half, a triple that is not the architecture's, a load address that is too low or not 4 KiB aligned.
- Fixtures `os-aarch64-kernel` and `os-riscv64-kernel`.

Verified by booting (QEMU 8.2, `qemu-system-aarch64` and `qemu-system-riscv64` from Ubuntu):
- Both fixtures: banner, `kernel_main`, kernel range, a sum, power off, both images built (`elf`, `bin`, `SHA256SUMS`).
- riscv64: a guest that calls `exit_qemu(Failure)` makes the test fail with "status 1".
- Both: reading an address no device owns prints `exception: ...` and stops (a load access fault on riscv64, a data abort on aarch64).
- aarch64 on `virtualization=on`: entered at EL2, running at EL1, powers off.
- Both: bytes typed into the terminal reach the kernel through the UART (the test runs QEMU like `run.sh` and writes to its standard input).
- Unit tests: planning and refusals for both, the load address, triples, serial base, banner, panic modes, `bin` image script, the boot code shape, `qemuArgs` (CPU for aarch64, no debug exit device), and the harness `poweroff` mode (pass, wrong status, missing line, forbidden line).

Findings from running it:
- QEMU passes no device tree pointer for an ELF kernel on aarch64: x0 is 0. `dtb_addr()` says so; the virt machine keeps its device tree at the start of RAM. riscv64 gets it from OpenSBI in a1.
- With `virtualization=on`, PSCI is reached through `smc`, not `hvc`. The first version tried `hvc` and the machine hung (the call trapped to the kernel's own EL2). The kernel now remembers its entry level.
- riscv64: lld places `__global_pointer$` at `.sdata + 0x800`, which was out of range for the `la gp` in `_start`. The linker script now defines it (`PROVIDE`) next to the kernel start.
- `os-boot.integration.test.ts` decided `sh` was missing in a sandbox where `/bin/sh` is dash, because the probe ran `sh --version`. It runs `sh -c true` now.
- This sandbox now has `qemu-system-aarch64` and `qemu-system-riscv64` (the sandbox note in section 3 predates it).

Limits:
- `kind: os` and everything above bare boot is x86_64 only. Part 2 and later of step 5 bring memory and interrupts (GICv2 or GICv3 and the generic timer on aarch64, PLIC and the CLINT timer on riscv64), then the rest in the order of step 4.
- No MMU is configured on either architecture: the kernel runs with address translation off (aarch64) or in bare mode (riscv64), on physical addresses.
- One core runs the kernel. Other cores are parked (aarch64) or left to OpenSBI (riscv64).
- Only the QEMU `virt` machine, polled serial, `-kernel` loading. No UEFI, no real boards.
- The `bin` image needs an objcopy that reads the architecture (`llvm-objcopy`, `<arch>-linux-gnu-objcopy` or a multi-target `objcopy`).
- aarch64 cannot report a guest failure to the host.

Next: step 5 part 2 (memory and interrupts for `aarch64` and `riscv64`). Done below.

### Step 5, part 2 (done): memory, heap, interrupts and the timer on aarch64 and riscv64

Built on GitHub `9c6f34678` with part 1 merged. New: `engine/os/rs/bare-system.js`; changes in `bare.js`.

What exists:
- **`dtb.rs`**, a small flattened device tree reader (RAM, and any 32 bit property such as `timebase-frequency`).
- **`memory.rs`** from `os:memory`: the RAM and a 4 KiB frame allocator, `bitmap` or `freelist`, same API as x86_64. The RAM is the device tree's when there is one, else `os:run ram`. Frames below the end of the kernel image are never handed out (firmware, device tree and kernel are there). The bitmap tracks up to 4 GiB.
- **`heap.rs`** from `os:memory heap`: the `linked_list` and `bump` allocators of x86_64, reused unchanged through the same template. `extern crate alloc` and `alloc` in `build-std` are added when there is a heap.
- **`interrupts.rs` and `time.rs`** from `os:interrupts`. aarch64: GICv2 (distributor `0x08000000`, CPU interface `0x08010000`), the EL1 physical timer on interrupt 30, any shared device interrupt, an IRQ vector that saves all 31 registers and `elr` and `spsr` and returns with `eret`. riscv64: the PLIC (supervisor context of the boot hart), the supervisor timer through the SBI TIME extension, `sie.STIE` and `sie.SEIE`, a trap entry that saves all registers and returns with `sret`. A fault still prints `exception: ...` and stops (it never returns).
- `platform::{interrupts_enabled, enable_interrupts, disable_interrupts, without_interrupts, wait_for_interrupt}`, `serial::{IRQ, enable_rx_interrupt}`.
- Boot order: serial, banner, memory, heap, interrupt controller, timer, enable interrupts, `kernel_main`. A failure in memory or heap prints `memory: ...` or `heap: ...` and stops.
- Fixtures `os-aarch64-system` and `os-riscv64-system`.

Verified by booting:
- Both fixtures: frames allocate, are distinct, aligned, and come back; a `Vec`, `Box` and `format!` work on the heap; interrupts are on at `kernel_main`; `wait_ticks(20)` returns after 20 ticks and the clock is in range; `without_interrupts` masks and restores.
- **A device interrupt end to end, on both:** the test types into QEMU's standard input, the UART raises its interrupt, the GIC or PLIC delivers it, the handler declared in `os:interrupts` counts six bytes, and the kernel (asleep in `wfi`) wakes, prints and powers off.
- The free list frame allocator with the bump heap, on both. `os:run ram: 256M` gives a kernel that manages about 256 MiB. A heap placed outside RAM stops at boot with `heap: ...` before `kernel_main`.
- Unit tests: generated files, module order, boot order, irq tables, the vector and trap code shape, every refusal (buddy, slab, unaligned heap start, guard pages, paging, wrong controller, exception handlers, wrong timer source, no `hz`, irq line out of range, irq on the timer line), module name clashes only for generated modules.

Findings from running it:
- QEMU gives an aarch64 ELF kernel no device tree at all (x0 is 0 and no copy is in RAM; it is only prepared for a Linux style `Image`). The first version looked in RAM, found nothing and stopped at boot. The RAM size now falls back to `os:run ram`.
- The PL011 receive interrupt does not fire for a few bytes with the FIFO enabled (it waits for half full) unless the receive timeout interrupt is also on. `enable_rx_interrupt()` sets both and a 1/8 FIFO level.

Limits:
- GICv2 only (the virt machine default). `-machine virt,gic-version=3` is not supported.
- One core. The RAM is read as one range. No page tables: aarch64 runs with the MMU off, riscv64 in bare mode, so there is no memory protection and no guard pages.
- Interrupt priorities are fixed. No nesting, no per-irq enable at runtime beyond `enable_irq` and `disable_irq`.
- aarch64 ELF kernels have no device tree, so only `os:run ram` and the virt machine's fixed addresses are used.

Next: step 5 part 3 (the scheduler, then syscalls and userland for `aarch64` and `riscv64`). The scheduler is done below.

### Step 5, part 3 (done): the scheduler on aarch64 and riscv64

Built on GitHub `d8702053a`. Step 5 part 2 was not on GitHub yet when this part was built, so the zip for this part contains both.

What exists:
- **The scheduler template takes the processor's pieces.** `scheduler.js` now has `X86_PARTS` (the context switch and trampoline assembly, interrupt save and restore, the idle loop, the first stack frame of a new task, the wait and the halt loop) and `schedulerFile(s, parts)`. x86_64 output is byte for byte what it was (checked for all eight combinations of preemptive, timer and idle task, and by the existing tests). `bare.js` supplies the aarch64 and riscv64 parts.
- **aarch64:** `switch_context` saves `x19` to `x30` and `sp`; a new task starts at `task_trampoline`, which unmasks IRQs and calls the task through `x19`. Interrupt masking through `daif`; idle and wait through `wfi`.
- **riscv64:** `switch_context` saves `ra`, `s0` to `s11` and `sp`; the trampoline sets `sstatus.SIE` and calls the task through `s0`. Masking through `sstatus`; idle and wait through `wfi`.
- Same API, options, planning and refusals as x86_64 (`planScheduler` is shared). The timer interrupt calls `scheduler::tick()` (it also wakes sleepers when the scheduler is cooperative). `scheduler::init()` runs after the timer is set up and before interrupts are switched on.
- **The GIC interrupt is ended before its handler runs.** A task switch inside the timer handler does not come back to the same place for a while, and an interrupt that is not ended blocks the controller. IRQs stay masked while the handler runs, so nothing nests.
- Fixtures `os-aarch64-scheduler` and `os-riscv64-scheduler`.

Verified by booting, on both:
- Three tasks that never yield and never sleep share the CPU through preemption (all three run, within a factor of 3 of each other, many switches), main sleeps 50 ticks and wakes after 50 to 69, tasks that return free their slot (20 short tasks through 8 slots), and a task keeps counting after being preempted many times.
- A cooperative scheduler runs two tasks in exact turn (`ping 0`, `pong 0`, `ping 1` and so on) only when they yield.
- With no idle task the CPU waits inside the scheduler for a sleeper, and main wakes after the right number of ticks.
- A task keeps working while a device interrupt is handled: a spinner task, the UART interrupt handler and main (waiting for typed bytes) share the CPU, and all of it completes.
- Unit tests for the generated assembly, boot order, tick wiring, the cooperative case, the refusals (no timer, `tick_hz` not dividing the timer rate, a source named `scheduler`) and that x86_64 still has its own pieces.

Limits:
- One core. No priorities, no blocking primitives beyond `sleep_ticks`.
- The floating point registers are not saved (the targets are soft float and the generated code uses none).

Next: step 5 part 4 (below).

### Step 5, part 4 (done): the filesystem and the shell on aarch64 and riscv64

Built on GitHub `d8702053a` with parts 2 and 3 merged.

What exists (changes in `bare.js`, `shell.js` and `generate.js`; no new generator file):
- **`os:fs` and `os:assets`**: `fs.js` is used as it is. Nothing in it depends on the processor (it only calls `platform::without_interrupts`, which both architectures have). `fs.rs` and `initrd.tar` are written, `fs::init()` runs at boot after the heap, `fs` is a reserved module name when generated. `generate.js` now passes `assetsDir` to the bare planner.
- **`os:shell`**: `shell.js` is used as it is, plus the one processor dependent piece: waiting for input. `waitBody` takes the processor: `sti; hlt` on x86_64, `msr daifclr, #2; wfi` on aarch64, `csrsi sstatus, 2; wfi` on riscv64. These machines have no keyboard driver, so the shell reads the serial port (the UART polling and the escape sequence decoder were already there).
- Fixtures `os-aarch64-shell` and `os-riscv64-shell` (the 36 direct checks of `os-shell`, a ramfs with a read only tarfs mount, a custom command).

Verified by booting, on both:
- The 36 direct `shell::exec` checks: quoting, errors, `cd` with `..` and relative paths, every filesystem error message, `cat` of two files, `write`, `append`, `touch`, `rm`, a read only mount, `mem` (frames and heap), `uptime` (ticks at 100 Hz), `clear`, command not found (127).
- **Typing in the terminal** (QEMU's standard input into the UART): `echo`, CR LF as one Enter, Left as an escape sequence, Up and Backspace to edit a recalled line, Ctrl-C and Ctrl-U in one line (neither of the cancelled texts runs), `cat` of a file from the archive, `mkdir` plus `write` plus `cat` of a new file, `history`, and `shutdown` (QEMU exits with status 0).
- x86_64 is unchanged: the x86 shell boot tests (keyboard and serial) pass, and a unit test pins its wait to `sti` and `hlt`.
- 8 new unit tests (files, boot order, refusals, the processor specific wait with and without a scheduler, no keyboard, custom builtins).

Findings from running it:
- The first boot printed `ls` of `/` with only the read only mount: the ram mounts are filled by `fs::init()`, which the bare boot did not call yet.
- Once again my expectation was wrong, not the code: `clear` writes its escape sequence on the same line as the next print, so an anchored `^[clear] -> 0` never matched.

Limits:
- The line editor, history and quoting are the x86_64 ones (a line is at most `79 - prompt` characters, no pipes, no redirection).
- No keyboard input on these machines except the serial port.
- `run` (user programs) stays refused: syscalls and userland need a user mode and page tables, which are next.

Next: step 5 part 5 (below) (below).

### Step 5, part 5 (done): page tables on aarch64 and riscv64

`os:memory` with `paging` or `guard_pages: true` now generates `src/paging.rs` (new generator file `engine/os/rs/bare-paging.js`) and turns the MMU on after the heap is set up.

- aarch64: 4 KiB granule, 39 bit addresses, three levels. The first GiB is a device block, RAM is normal cacheable memory in 2 MiB blocks (four static tables cover `0x4000_0000` to `0x1_4000_0000`). MAIR, TCR, TTBR0 and SCTLR (M, C, I) are set.
- riscv64: Sv39. Two device gigapages cover the first two GiB, RAM is 2 MiB megapages (four static tables cover `0x8000_0000` to `0x1_8000_0000`). `satp` mode 8 plus `sfence.vma`; the accessed and dirty bits are preset.
- Same API as x86_64: `init`, `translate`, `map_page`, `unmap_page`, `stack_guard`, `enabled`; flags `WRITABLE`, `EXECUTABLE`, `DEVICE`. A 2 MiB page is split into 4 KiB pages on demand, with frames from the frame allocator.
- `guard_pages: true`: a `.stack_guard` page below the 4 KiB aligned boot stack, and the page after the heap, are unmapped. Touching them faults with the address shown (aarch64 `esr 0x96000047`, riscv64 `scause 0xf`).
- Refused with a message: `kernel_mapping` other than identity (`higher_half` is not generated yet), `paging.levels` other than 3, a target page size other than 4096, a serial port outside the device window.

Verification (real QEMU): new fixtures `os-aarch64-paging` and `os-riscv64-paging` boot and check identity mapping, an alias mapping with read, write and unmap, split-page neighbours, remap, both guards and timer ticks. Guard-touch tests expect the exact fault registers. The scheduler and shell fixtures also boot with the MMU and guards on, and a test covers paging without guards with the freelist and bump heaps and 129M of RAM. Generator tests: 192 passed.

Known limits:
- Tables are written with the MMU off; real hardware would need cache maintenance (QEMU does not model caches).
- No W^X: all RAM is one read, write and execute mapping; region flags are still not enforced.
- RAM is mapped only inside the four GiB windows above.
- Userland and syscalls were still refused on these architectures at this point (part 6 adds them).

Next: step 5 part 6 (below).

### Step 5, part 6 (done): user mode, syscalls and userland on aarch64 and riscv64

`kind: os` (with `os:scheduler`, `os:interrupts`, `os:syscall` and `os:userland`, as the block matrix requires) is now generated on aarch64 and riscv64. New generator file `engine/os/rs/bare-userland.js`; the x86_64 planning code (`planUserland`, the syscall dispatch, the user linker script) is reused.

- aarch64 (EL0): vector slot 8 (synchronous, lower EL) branches to `sync_lower_entry`, slot 9 (IRQ, lower EL) to the existing `irq_entry`. `svc` is exception class 0x15: number in x8, arguments x0 to x5, result x0. `enter_user` saves the callee saved registers and DAIF, sets SP_EL0, ELR_EL1, SPSR_EL1 = 0 and does `eret` with every register cleared; `leave_user` restores them from the saved stack pointer. After loading, `dc cvau` and `ic ialluis` make the new code visible to instruction fetch. User pages: AP[1] set, PXN set (the kernel never executes a user page), UXN clear.
- riscv64 (U-mode): sscratch is 0 while the kernel runs and the kernel stack while a program runs; `trap_entry` swaps it with sp on entry, reloads gp, and a trap from user mode ends in `user_trap` (ecall = scause 8, a syscall; anything else is a fault). The return path puts the kernel stack back into sscratch and `sret`s on the user sp. User pages: U bit on the 2 MiB leaves, `sstatus.SUM` set so the kernel can read them, `fence.i` after loading.
- Both: `paging::allow_user(start, end)` and the `paging::USER` flag of `map_page`; the user region is 4 MiB at RAM base + 64 MiB (`0x4400_0000` aarch64, `0x8400_0000` riscv64), reserved from the frame allocator and refused for the heap; a program that faults gets a negative exit code (-1000 minus the exception class or scause); the exit syscall ends the program with `userland::finish`; a RAM size under 72 MiB, or userland without paging, is refused with a message.
- The shell's `run` command works with it (`run`, `run hello`).

Verification (real QEMU, both architectures): new fixtures `os-aarch64-userland` and `os-riscv64-userland` run seven programs: output and a six argument syscall, a kernel pointer refused by `write`, a direct read and a direct write of kernel memory (faults), an illegal instruction, a privileged instruction, a loop that waits for timer ticks taken in user mode, then run `hello` again (the region is cleared for every run) and a missing program, and the kernel is still intact afterwards. Variants: the same with a heap and guard pages, on the smallest RAM (72 MiB), and the shell's `run` with the filesystem and the MMU. Generator tests: 204 passed; registration, scaffold: 102 passed.

Known limits:
- One user program at a time, one kernel stack: a program cannot be preempted in favour of another user program (the timer tick still runs and the scheduler hook is called).
- Floating point registers are not saved across a trap, so the kernel must not use them while a user program runs.
- No W^X in the user region (one read, write and execute mapping). The kernel image gets W^X in part 7.
- The user region is fixed (4 MiB, 64 MiB above the RAM base): no per-program address space, no `mmap`-like syscall.
- The faulting address is printed for aborts only on aarch64 (FAR is stale for other classes).

Next: step 5 part 7 (below).

### Step 5, part 7 (done): W^X for the kernel image on aarch64 and riscv64

With `paging` or `guard_pages` the kernel is now mapped with the permissions its sections need, not as one read, write and execute block.

- The linker script marks `__text_start`, `__text_end`, `__rodata_start` and `__rodata_end` (every section already starts on a 4 KiB boundary).
- RAM is mapped read and write and never executed by the kernel (aarch64 PXN set on the 2 MiB blocks, riscv64 leaves without X). Before the MMU is turned on, `protect_kernel()` splits the blocks that hold the kernel image and gives `.text` read and execute and `.rodata` read only, page by page, with frames from the frame allocator.
- New `paging::protect(virt, flags)` (WRITABLE, EXECUTABLE, USER) changes one mapped page and keeps its frame. The user region keeps its own permissions (aarch64 UXN clear and PXN set, riscv64 U and X on the leaves), so userland is unchanged.
- Region `flags` that a tatemono declares are still validated but not applied; the W^X rules above are fixed, not configurable.

Verification (real QEMU, both architectures): the paging fixtures now also write code to a fresh page, call `protect(page, EXECUTABLE)`, and run it (`protected page ran 42`). Four fault tests, per architecture, expect the exact fault: writing to the kernel code (aarch64 `esr 0x9600004f`, riscv64 `scause 0xf`), writing to read only data (same), running code from a data page (aarch64 `esr 0x8600000f`, riscv64 `scause 0xc`), and writing to a page that `protect()` made executable (`esr 0x9600004f`, `scause 0xf`). The scheduler, shell, userland and shell-with-`run` kernels all boot with W^X. Generator tests: 208 passed; registration and scaffold: 102 passed.

Known limits:
- The tables are written with the MMU off, so real hardware would need cache maintenance (QEMU does not model caches).
- Kernel pages are not told apart from each other beyond text, rodata and the rest: the stack, the heap and the frames share one read and write, no execute mapping.
- A section the linker adds on its own (an orphan section) lands in the read and write, no execute part.
- The user region is still one read, write and execute mapping.

Next: step 5 part 8 (higher half kernel mapping on aarch64 and riscv64), then step 6 (`bootloader`, `bootapp` and `unikernel` kinds).

#### Step 5, part 8: the higher half kernel on aarch64 and riscv64 (done)

`os:memory paging kernel_mapping: higher_half` and `os:boot higher_half: true` now work on `aarch64` and `riscv64` (both must agree, and the kernel needs page tables: `paging` or `guard_pages`).

- **Layout.** The kernel is linked at physical address + offset (aarch64 `0xFFFF_FF80_0000_0000`, riscv64 `0xFFFF_FFC0_0000_0000`) and loaded at its physical address (`AT(ADDR(x) - offset)`). A `.boot` output section (the `_start` code and the early table) is linked at the physical address. `__kernel_start` and `__kernel_end` are high addresses; `boot::kernel_range()` subtracts the offset, so the memory map still sees physical addresses.
- **Boot.** `_start` (physical, MMU off) drops to EL1 as before on aarch64, then loads MAIR, TCR (both halves: T0SZ and T1SZ 25, 4 KiB granules), TTBR0 and TTBR1 with the early table and turns the MMU and caches on; on riscv64 it writes satp (Sv39). The early table is data in the image, nothing is built at run time: aarch64 L1 with the device GiB and four RAM GiB as 1 GiB blocks, riscv64 a root with the same gigapages, repeated at root entries 256 to 261 for the high view. Then an absolute jump (a literal, since a high symbol is out of reach of a low pc) to `_start_high`, which sets sp, gp (riscv64), clears bss, installs the vectors or stvec and calls `boot_main`.
- **Paging.** `paging.rs` gets `HIGH_OFFSET` and two helpers, `low()` and `phys()`. Page tables are addressed by their physical address in descriptors, TTBR and satp; `translate`, `pages` and the rest accept either view of an address. `init()` builds the real tables with the low and the high view sharing the same level 2 tables (aarch64 the same L1 for TTBR0 and TTBR1, riscv64 root entries 256 and up copy entries 0 and up), so splitting a page, `protect`, `unmap_page` and the guard pages act on both views, then switches to them with the MMU on.
- **Unchanged.** Devices, the heap, the frame allocator and the user region keep their low addresses. User mode, the scheduler, timer interrupts, the shell and W^X work as before (tests below).
- **Identity builds** are unchanged (`HIGH_OFFSET` is 0, no `.boot` section).

Verification (real QEMU, both architectures): the `os-aarch64-higher-half` and `os-riscv64-higher-half` fixtures (code, stack and data at high addresses, `translate` of both views, a physical `kernel_range`, devices, heap, aliases, split pages, guard pages, `protect` and a timer); the userland fixture and the shell `run` kernel as higher half kernels; `os:boot higher_half: true` alone, with a write to the kernel code through the high address stopping with the expected page fault (aarch64 `esr 0x9600004f` with a `far` at `0xffffff80...`, riscv64 `scause 0xf` with `stval` at `0xffffffc0...`). Generator tests cover the linker layout, the boot parts, the paging offset, the identity build staying the same, and the refusals (contradicting settings, no page tables).

Known limits:
- The `.boot` segment (code and the early table) is read, write and execute, and the early table maps all four GiB as read, write, execute blocks; both only live until `paging::init` replaces the table.
- Only one kernel image offset per architecture (no randomization), and no separate user half: user programs still run in the low half.
- The early table is data in the image, so on real hardware the caches would still need cache maintenance before the first use, as with the other tables.

#### Step 6, part 1: `bootapp`, `unikernel` and `bootloader` (done)

- **bootapp and unikernel** (x86_64, aarch64, riscv64): the planners accept the kinds, and the entry is `fn app_main()` instead of `kernel_main`. The generator appends a `kernel_main` that calls `app_main()` and then `platform::exit_qemu(Success)` (so a returning app ends the boot test) and `halt()`. The matrix in the validator already forbids user mode, syscalls and so on where they do not belong. A unikernel is the same plus the kernel services it declares (heap, timer, scheduler, filesystem), run by QEMU as the hypervisor; user mode is not used.
- **bootloader** (x86_64, BIOS): `rs/bootloader.js`. Stage 1 (the `entry: true` asm source) goes behind a generated real mode preamble and in front of generated routines (`serial_puts`, `serial_putc`, `load_stage2`, `exit_success`, `halt`), padded to 510 bytes and the 0x55AA signature; stage 2 (a second `part: boot` source) is written behind the boot sector and read with int 13h. Built with `nasm -f bin` into a raw disk image padded to 1 MiB (SeaBIOS fails to boot a 2 sector disk: "could not read the boot disk"), tested with QEMU `-drive format=raw`. Validation refuses a non-x86_64 arch, `firmware: uefi`, `loader` other than custom or none, a language other than asm, a missing or second entry, more than one stage 2, `org` and `%include` in the sources, and sources that are not asm `part: boot`. A boot sector that does not fit in 510 bytes is a BUILD FAILED with that explanation. `export.js` gained an `exportBootloader` path (and `runOs` boots the `.img`), `common/qemu.js` the image kind `disk`.

Verification (real QEMU): the three bootapp fixtures and three unikernel fixtures (a program that sieves primes; a key value store on the heap) each boot and power off; `os-x86-bootloader` (stage 1 prints, loads stage 2, stage 2 prints in real mode, enters protected mode, prints, exits) passes; a stage 1 only bootloader passes; an oversized boot sector fails with the 510 byte message. Generator tests cover the entry rule, the generated `kernel_main`, the bootloader files and every refusal above.

Known limits: no UEFI application and no loader that reads a kernel from a filesystem yet; bootloaders only for x86_64; the unikernel has no network or block device yet (that comes with the host and distro steps).

Next: step 6 part 2 if more bootloader targets are wanted, otherwise step 7 (firmware boards).

#### Step 7, part 1: `firmware` for ARM Cortex-M (done)

- `rs/firmware.js`: a `BOARDS` table (memory map, Rust triple, console UART, flash tools) for `qemu-lm3s6965evb`, `qemu-mps2-an385`, `qemu-microbit`, `stm32f103c8`, `nrf52840`. The planner refuses an unknown board, a runtime other than bare, flash or RAM bigger than the board, a flash tool or format Pluffy does not support (uf2), a triple that does not match, non Rust sources, a missing or duplicate entry, and an entry without `fn main`.
- The generated crate: `startup.rs` (vector table in `global_asm!`, reset handler copying `.data` from flash and zeroing `.bss`), `linker.ld` (`.data > RAM AT > FLASH`, stack at the end of RAM), panic handler, and for the QEMU boards `uart.rs`, `console.rs` (`kprintln!`) and a semihosting exit. `build.sh`, `run.sh` (QEMU boards), README with the flashing command printed only.
- `export.js` `exportFirmware`: build with build-std, ELF to `images/`, `checkFirmware` (stack equals end of RAM, Thumb bit, reset inside the image, flash and RAM used from section headers), `bin` image and sha256. QEMU boards run the boot test; real boards are reported BUILT with a skipped note that they were never started.

Verification (real QEMU): the three QEMU boards boot, print their lines (including `.data` copied and `.bss` zeroed) and exit through semihosting; a panic and a hard fault are reported on the console; a program too big for flash fails the build at link time. The two real boards build and their vector tables check out; they were not run on hardware.

Known limits: bare runtime only; no peripheral (GPIO, I2C, SPI, ADC) code is generated, only a note; no UF2, Intel HEX or RP2040; no C or Go firmware; no custom boards; `runOs` does not run firmware yet.

Next: step 10 part 2 (VS Code, guideline Part, catalog, AI training data), step 9 part 2 (Windows and macOS drivers) or step 8 part 2.

#### Step 10, part 1: command line, CI and run guide (done)

- `mizumi.js`: `export <tatemono> os [--arch= --id= --out= --kdir= --no-build --no-test]` runs `engine/os/bin.js`; the export wizard offers "Operating system" for a tatemono with an `os:project` block, and OS tatemonos appear in its list. Help text and header comment updated.
- `engine/os/scripts/check-buildroot.sh`: loads a generated defconfig into a real Buildroot, runs `olddefconfig` and fails if any symbol was dropped.
- `.github/workflows/engine-os.yml`: `fast` (generator, registration and scaffold tests), `linux-module` (a real module build with the runner's kernel headers, `modinfo`, never loaded), `buildroot` (the check above on the Buildroot fixtures against Buildroot 2025.02.7), `boot` (QEMU boot tests, weekly and on demand).
- `PLUFFY_RUN_GUIDE.md` section 6D.

Verification: `mizumi export <fixture> os` was run for a distro and the module project and generates as the engine CLI does; the workflow file parses as YAML and the scripts pass `bash -n`. NOT run: the workflow itself (it runs on GitHub, not in the author's sandbox), `check-buildroot.sh` against a real Buildroot, and the module build job. The first run on GitHub will show whether the package list, the Buildroot tag and the runner's kernel headers work as written.

First CI run (GitHub Actions, Buildroot 2025.02.7): the BusyBox/musl defconfig passed the symbol check; the systemd one lost `BR2_INIT_SYSTEMD` because Buildroot needs a glibc toolchain for systemd. Fixed: systemd images now use `BR2_TOOLCHAIN_BUILDROOT_GLIBC=y` and the kernel fragment gains the options systemd needs (cgroups, inotify, signalfd, timerfd, epoll, fhandle, tmpfs ACL and xattr, seccomp, autofs). The fixed appliance config has not been re-run against Buildroot yet.

Part 2 (done): the `firmware` and `driver` templates of `mizumi new` wrote projects the engine refused (unknown board, no module entry point, a thumbv6m triple for a thumbv7m board); fixed in `scaffold.js` and synced to `vscode-extension/lib/scaffold.mjs` (the sync script now also exports `TEMPLATES`). A test generates every OS template and plans it with the engine. `PLUFF_GUIDELINES_v14.md` Section 34 and `PLUFF_DSL_CATALOG.md` describe the OS blocks. The folded in glibc fix above ships in the same zip.

Part 3 (done): VS Code completion snippets for the os blocks (`vscode-extension/lib/snippets.js`, changelog entry; the packaged `.vsix` was not rebuilt and the snippets were only syntax checked with a stubbed `vscode` module, not tried in an editor), and `descriptions.json` entries for the 29 `os-*` tatemonos that had none (description and meta description only: run `node scan.js` after `npm install` in `engine/frontend/nextjs` to fill in the block lists and token counts and rebuild the dataset files).

Step 10 part 4 (done): the Studio menu (`PluffyStudio/gui/renderer/menu.js`) has an "Export operating system project" card (`mizumi export <name> os` with architecture, write only and skip test options) and the `kernel`, `firmware`, `driver` and `distro` templates in the new project card; the terminal UI and the bridge read the same list. Checked by loading the menu and building the arguments through the bridge (valid, unknown tatemono and bad architecture); not tried in the Electron window. `FUTURE_PLANS.md` does not exist in the repo, so there is nothing to update.

Originally left for part 2: VS Code snippets and syntax, `PLUFF_GUIDELINES_v14.md` Part, `PLUFF_DSL_CATALOG.md`, `descriptions.json` and the AI training data, `FUTURE_PLANS.md`, the desktop menu (`gui/renderer/menu.js`).

#### Step 9, part 1: Linux kernel modules (done)

- `hostdriver/linux.js`: `planLinuxDriver`, `generateLinuxDriver`, `findKernelBuild`, `buildModule`. `kind: driver`, `host: linux`, `language: c`, arch `host`. One `os:driver` block names the module (`module:`), its `params` become `pluffy_params.h`. Sources (`os:source:c:<name>`, `part: driver` or `lib`, optional `path:`) are written verbatim; the Makefile is the standard out of tree Kbuild pattern.
- Refused with a reason: `host: windows` and `host: macos` (not generated yet), any language but C, more or fewer than one driver block, a bad module or parameter name or type, an unsafe source path, a source without a module entry point or without `MODULE_LICENSE`, a source named like the module when there are several.
- Built only when the kernel build directory is found; otherwise `UNVERIFIED` ("nothing was compiled"). Never loaded.

Verification: generation, Makefile forms, parameter header, refusals and the license notes are tested. The build step is tested only against a stand-in kernel directory whose Makefile writes a `.ko`: it proves how make is called and how the file is picked up, not that any code compiles. No kernel headers exist in this sandbox, so a real module was not compiled here.

Windows and macOS drivers were added in Phase 11 (below). Not generated: Rust for Linux, several modules in one project, DKMS packaging.

#### Step 8, part 1: `distro` configuration writers (done)

- `distro/distro.js`: `planDistro`, `generateDistro`, `checkDistro`. Builders generated: `buildroot` (external tree with a defconfig, overlay, locked users table, post build script, kernel fragment, `build.sh` that stops if a package was dropped by `olddefconfig`, QEMU `run.sh`), `debootstrap` (build script, ext4 image, QEMU run script) and `nixos` (`configuration.nix` and a `nix-build` script). Architectures x86_64, aarch64, riscv64; `arch` is optional and defaults to x86_64.
- Refused with a reason: `yocto`, `alpine`, an init the builder does not use (custom on Buildroot, anything but systemd on debootstrap and nixos), image formats other than `raw` (and `initramfs` on Buildroot), `kernel_fragments` outside Buildroot, `overlay` on nixos, missing assets, overlay files that look like secrets, invalid package, suite and service names.
- Status is `GENERATED` and an "image: not built" entry is always reported. `checkDistro` parses the defconfig, runs `bash -n` on every script and `nix-instantiate --parse` on `configuration.nix`.

Verification: the three builders are generated for the fixtures `os-kiosk-distro`, `os-distro-debian`, `os-distro-nixos`, `os-distro-appliance` (aarch64, systemd, overlay, kernel fragment); `bash -n` and the Nix parser pass; tests cover content, refusals and the checker.

Not verified: no builder was run. In particular Buildroot's own `make defconfig` was not run on the generated defconfig (an automatic safety check blocked that attempt), so symbol names such as `BR2_x86_corei7`, `BR2_TOOLCHAIN_BUILDROOT_MUSL` and the kernel fragment are written from knowledge of Buildroot. The debootstrap and NixOS scripts and the QEMU command lines were not run.

Part 2, if wanted: run Buildroot's `make defconfig`/`olddefconfig` against the generated tree (when a Buildroot checkout is given) as a stronger check. Alpine, Yocto and ISO images were added in Phase 11 (below).

Local verification of this selective merge:
- All 11 shell generator tests passed. Both new shell fixtures also passed registration and validation checks.
- The full OS suite reported 231 passed, 2 failed and 47 skipped. Boot tests were skipped because this Windows environment lacks a Rust toolchain and `qemu-system-x86_64`.
- The two failures were in unrelated image-path and QEMU monitor-input harness tests; the shell generator tests passed.

#### Phase 11: Alpine, Yocto, ISO images, Windows and macOS drivers, UEFI (done)

- `distro/alpine.js` and `distro/yocto.js` (wired into `distro.js`): Alpine mkimage profile plus apkovl generator, Yocto kas project. Buildroot and NixOS gain `formats: [iso]` (x86_64). Overlays are refused for Yocto and NixOS. `checkDistro` adds the kas YAML parse and the Alpine profile check.
- `hostdriver/windows.js`, `hostdriver/macos.js`, `hostdriver/common.js`: KMDF project (INF, vcxproj, build.ps1) and DriverKit project (Info.plist, entitlements, XcodeGen, build.sh), dispatched from `export.js` (`exportOtherHostDriver`). Structure checks only (XML well formedness, INF sections, entry points); status `GENERATED`, never BUILT.
- `rs/uefi.js` and `exportUefiApp`: `kind: bootapp` with `firmware: uefi` on x86_64, built for `x86_64-unknown-uefi`, PE header checked, booted in QEMU with OVMF (`image.kind: 'esp'` in `common/qemu.js`).

Verification: the UEFI fixture was built and booted in QEMU with OVMF and passed its boot test, and `run.sh` of the exported project boots it too. The generated XML (vcxproj, Info.plist, entitlements) and `project.yml` also parse in Python's XML and YAML readers. Tests cover the generated content and the refusals.

Not verified: Alpine, Yocto, Buildroot ISO and NixOS ISO builds (no builder was run), the Windows and macOS projects (no Windows, WDK, macOS or Xcode here; the INF and project are written from knowledge of the WDK and DriverKit and may need adjustments), UEFI on real hardware or with Secure Boot, and the Buildroot ISO symbols until the CI job has run them.

UEFI on aarch64 was added afterwards (`aarch64-unknown-uefi`, AAVMF, `rt::qemu_exit` through ResetSystem; fixture `os-aarch64-uefi`, built and booted in QEMU, PASS). UEFI for x86_64 kernels was added after that (`rs/uefi-kernel.js`: an EFI stub crate in `uefi/` that embeds the kernel, builds a Multiboot memory map from the UEFI map, leaves UEFI and enters the 32-bit entry; fixture `os-x86-uefi-kernel`, the memory demo, built and booted with OVMF, PASS). UEFI for aarch64 kernels followed (the stub passes the device tree and turns the MMU off; fixture `os-aarch64-uefi-kernel`, the aarch64 system demo, built and booted with AAVMF, PASS). Still not generated: UEFI for riscv64 kernels, UEFI on riscv64 (Rust has no `riscv64-unknown-uefi` target, so it needs a custom PE toolchain), a bootloader that loads a kernel from a filesystem, bootloaders for aarch64 and riscv64, more boards.

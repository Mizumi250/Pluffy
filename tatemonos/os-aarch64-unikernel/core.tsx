/* @arkzen:meta
name: os-aarch64-unikernel
version: 0.1.0
description: A unikernel with one application, a heap and no OS around it, run in QEMU
auth: false
*/

/* @arkzen:os:project
name: a64
kind: unikernel
kernel_type: unikernel
arch: [aarch64]
language: rs
license: MIT
*/

/* @arkzen:os:target:aarch64
triple: aarch64-unknown-none-softfloat
machine: virt
*/

/* @arkzen:os:config
features: [serial_log, heap]
log_level: info
panic: halt
banner: a64 unikernel 0.1.0
*/

/* @arkzen:os:boot
firmware: direct
loader: custom
stack_size: 64K
*/

/* @arkzen:os:memory
physical: bitmap
heap:
  allocator: linked_list
  initial_size: 1M
  max_size: 4M
*/

/* @arkzen:os:driver:serial
class: serial
bus: platform
mmio:
  base: 0x09000000
  size: 0x1000
model: polling
exposes: serial
*/

/* @arkzen:os:source:rs:main
part: kernel
entry: true
*/
// A unikernel: one application and the smallest kernel that can run it (boot code, serial port, memory and a heap).
// There is no scheduler, no user mode and no system calls. The application is linked into the kernel and starts
// right after boot. When app_main returns, the machine powers off.
use alloc::{collections::BTreeMap, format, string::String, vec::Vec};

pub fn app_main() {
    kprintln!("boot ok");
    kprintln!("heap ready {}", heap::size() >= 1024 * 1024);

    // a small key value store, as a service a unikernel might be built to run
    let mut store: BTreeMap<String, u64> = BTreeMap::new();
    for (i, word) in "one two three four five six seven".split(' ').enumerate() {
        store.insert(String::from(word), (i as u64 + 1) * 11);
    }
    let total: u64 = store.values().sum();
    kprintln!("store holds {} keys, total {}", store.len(), total);
    let keys: Vec<String> = store.keys().cloned().collect();
    kprintln!("{}", format!("sorted keys: {}", keys.join(",")));
    kprintln!("lookup three {:?}", store.get("three"));
}
/* @arkzen:os:source:rs:main:end */

/* @arkzen:os:image
formats: [elf, bin]
checksums: sha256
*/

/* @arkzen:os:run
emulator: qemu
machine: virt
ram: 128M
display: none
serial: stdio
*/

/* @arkzen:os:test:boots
kind: boot
timeout: 40
expect: ["^a64 unikernel 0\\.1\\.0$", "^boot ok$", "^heap ready true$", "^store holds 7 keys, total 308$", "^sorted keys: five,four,one,seven,six,three,two$", "^lookup three Some\\(33\\)$"]
forbid: ["panic", "exception:", "memory:", "heap:"]
exit: poweroff
*/

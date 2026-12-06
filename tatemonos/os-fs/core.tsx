/* @arkzen:meta
name: os-fs
version: 0.1.0
description: A kernel with a ram filesystem filled from assets, several mounts and file descriptors
auth: false
*/

/* @arkzen:os:project
name: fs-demo
kind: kernel
arch: [x86_64]
language: rs
license: MIT
*/

/* @arkzen:os:target:x86_64
triple: x86_64-unknown-none
machine: q35
*/

/* @arkzen:os:boot
firmware: direct
loader: custom
*/

/* @arkzen:os:memory
physical: bitmap
heap:
  allocator: linked_list
  initial_size: 4M
  max_size: 16M
*/

/* @arkzen:os:fs
type: ramfs
root: rootfs
vfs: true
mounts:
  - path: /
    device: initramfs
    type: ramfs
  - path: /srv
    device: memory
    type: ramfs
  - path: /ro
    device: initramfs
    type: tarfs
*/

/* @arkzen:os:source:rs:main
part: kernel
entry: true
*/
use crate::fs::Kind;
use crate::platform::{exit_qemu, halt, QemuExit};
use alloc::{string::String, vec::Vec};

fn text(path: &str) -> String {
    let mut buf = [0u8; 256];
    match fs::read(path, 0, &mut buf) {
        Ok(n) => String::from(core::str::from_utf8(&buf[..n]).unwrap_or("?")),
        Err(e) => alloc::format!("<{:?}>", e),
    }
}

fn names(path: &str) -> String {
    let mut out = Vec::new();
    let result = fs::list(path, &mut |name, kind, _| out.push(alloc::format!("{}{}", name, if kind == Kind::Dir { "/" } else { "" })));
    match result {
        Ok(()) => out.join(" "),
        Err(e) => alloc::format!("<{:?}>", e),
    }
}

#[no_mangle]
pub extern "C" fn kernel_main() -> ! {
    // The archive built from assets/rootfs is the starting content of the root.
    kprintln!("motd: {:?}", text("/etc/motd"));
    kprintln!("stat: {:?}", fs::stat("/docs/readme.txt").map(|s| (s.kind == Kind::File, s.size)));
    kprintln!("root: {}", names("/"));
    kprintln!("docs: {}", names("/docs"));
    kprintln!("nested: {:?}", text("/docs/notes/todo.txt"));

    // Writing: the parent must exist.
    kprintln!("missing parent: {:?}", fs::write_file("/tmp/note.txt", b"hello"));
    kprintln!("mkdir: {:?}", fs::mkdir("/tmp"));
    kprintln!("mkdir again: {:?}", fs::mkdir("/tmp"));
    fs::write_file("/tmp/note.txt", b"hello").unwrap();
    fs::append_file("/tmp/note.txt", b" world").unwrap();
    kprintln!("note: {:?} {:?}", text("/tmp/note.txt"), fs::stat("/tmp/note.txt").map(|s| s.size));
    fs::write_at("/tmp/note.txt", 0, b"J").unwrap();
    kprintln!("patched: {:?}", text("/tmp/note.txt"));
    kprintln!("remove dir: {:?}", fs::remove("/tmp"));
    kprintln!("remove file: {:?}", fs::remove("/tmp/note.txt"));
    kprintln!("remove empty dir: {:?}", fs::remove("/tmp"));
    kprintln!("remove missing: {:?}", fs::remove("/tmp"));

    // The /ro mount is the same archive, read only.
    kprintln!("ro motd: {:?}", text("/ro/etc/motd"));
    kprintln!("ro list: {}", names("/ro"));
    kprintln!("ro etc: {}", names("/ro/etc"));
    kprintln!("ro dir: {:?}", fs::stat("/ro/docs").map(|s| s.kind == Kind::Dir));
    kprintln!("ro write: {:?}", fs::write_file("/ro/new", b"x"));
    kprintln!("ro remove: {:?}", fs::remove("/ro/etc/motd"));
    kprintln!("ro read dir: {:?}", fs::read("/ro/etc", 0, &mut [0u8; 4]));

    // /srv is its own empty ramfs.
    kprintln!("srv empty: {:?}", names("/srv"));
    fs::write_file("/srv/a.txt", b"in srv").unwrap();
    kprintln!("srv: {} {:?}", names("/srv"), text("/srv/a.txt"));
    kprintln!("root unchanged: {}", names("/"));

    // Bad paths.
    kprintln!("relative: {:?}", fs::stat("etc/motd"));
    kprintln!("dotdot: {:?}", fs::stat("/etc/../etc/motd"));
    kprintln!("missing: {:?}", fs::stat("/nope"));
    kprintln!("file as dir: {:?}", fs::stat("/etc/motd/x"));

    // Descriptors.
    let fd = fs::open("/etc/motd", fs::O_RDONLY);
    let mut buf = [0u8; 7];
    let a = fs::read_fd(fd, &mut buf);
    kprintln!("fd {} read {} {:?}", fd, a, core::str::from_utf8(&buf).unwrap());
    let b = fs::read_fd(fd, &mut buf);
    kprintln!("fd read {} {:?}", b, core::str::from_utf8(&buf).unwrap());
    kprintln!("fd close {} then read {}", fs::close_fd(fd), fs::read_fd(fd, &mut buf));
    kprintln!("open missing {}", fs::open("/nope", fs::O_RDONLY));
    kprintln!("open dir {}", fs::open("/etc", fs::O_RDONLY));
    kprintln!("open ro for write {}", fs::open("/ro/etc/motd", fs::O_WRONLY));
    let out = fs::open("/srv/log", fs::O_CREAT | fs::O_WRONLY);
    fs::write_fd(out, b"abc");
    fs::write_fd(out, b"def");
    fs::close_fd(out);
    kprintln!("created: {:?}", text("/srv/log"));
    let more = fs::open("/srv/log", fs::O_WRONLY | fs::O_APPEND);
    fs::write_fd(more, b"!");
    fs::close_fd(more);
    kprintln!("appended: {:?}", text("/srv/log"));
    let cut = fs::open("/srv/log", fs::O_WRONLY | fs::O_TRUNC);
    fs::close_fd(cut);
    kprintln!("truncated: {:?}", text("/srv/log"));
    kprintln!("read only fd write {}", { let r = fs::open("/etc/motd", fs::O_RDONLY); fs::write_fd(r, b"x") });
    fs::reset_fds();
    let mut last = 0;
    for _ in 0..16 {
        last = fs::open("/etc/motd", fs::O_RDONLY);
    }
    kprintln!("sixteen open, last fd {}, one more {}", last, fs::open("/etc/motd", fs::O_RDONLY));
    fs::reset_fds();
    kprintln!("after reset {}", fs::open("/etc/motd", fs::O_RDONLY));

    // Bigger data.
    let big: Vec<u8> = (0..100_000u32).map(|i| (i % 251) as u8).collect();
    fs::write_file("/srv/big", &big).unwrap();
    let mut back = alloc::vec![0u8; 100_000];
    let n = fs::read("/srv/big", 0, &mut back).unwrap();
    kprintln!("big: {} bytes, same: {}", n, back == big);
    for i in 0..200 {
        fs::write_file(&alloc::format!("/srv/f{}", i), b"x").unwrap();
    }
    let mut count = 0;
    fs::list("/srv", &mut |_, _, _| count += 1).unwrap();
    kprintln!("entries: {}", count);

    exit_qemu(QemuExit::Success);
    halt()
}
/* @arkzen:os:source:rs:main:end */

/* @arkzen:os:image
formats: [elf]
*/

/* @arkzen:os:run
emulator: qemu
machine: q35
ram: 128M
display: none
serial: stdio
*/

/* @arkzen:os:test:filesystem
kind: boot
timeout: 30
expect: ["^motd: \"welcome to the ram disk\\\\n\"$", "^stat: Ok\\(\\(true, 35\\)\\)$", "^root: bin/ docs/ etc/ srv/ ro/$", "^docs: notes/ readme\\.txt$", "^nested: \"buy milk\\\\n\"$", "^missing parent: Err\\(NotFound\\)$", "^mkdir: Ok\\(\\(\\)\\)$", "^mkdir again: Err\\(Exists\\)$", "^note: \"hello world\" Ok\\(11\\)$", "^patched: \"Jello world\"$", "^remove dir: Err\\(NotEmpty\\)$", "^remove file: Ok\\(\\(\\)\\)$", "^remove empty dir: Ok\\(\\(\\)\\)$", "^remove missing: Err\\(NotFound\\)$", "^ro motd: \"welcome to the ram disk\\\\n\"$", "^ro list: bin/ docs/ etc/$", "^ro etc: motd$", "^ro dir: Ok\\(true\\)$", "^ro write: Err\\(ReadOnly\\)$", "^ro remove: Err\\(ReadOnly\\)$", "^ro read dir: Err\\(IsADirectory\\)$", "^srv empty: \"\"$", "^srv: a\\.txt \"in srv\"$", "^root unchanged: bin/ docs/ etc/ srv/ ro/$", "^relative: Err\\(Invalid\\)$", "^dotdot: Err\\(Invalid\\)$", "^missing: Err\\(NotFound\\)$", "^file as dir: Err\\(NotADirectory\\)$", "^fd 3 read 7 \"welcome\"$", "^fd read 7 \" to the\"$", "^fd close 0 then read -9$", "^open missing -2$", "^open dir -21$", "^open ro for write -30$", "^created: \"abcdef\"$", "^appended: \"abcdef!\"$", "^truncated: \"\"$", "^read only fd write -9$", "^sixteen open, last fd 18, one more -28$", "^after reset 3$", "^big: 100000 bytes, same: true$", "^entries: 203$"]
forbid: ["exception:", "panic"]
exit: isa-debug-exit
*/

// Filesystem for the x86_64 Rust kernel generator, from os:fs and os:assets.
//
//   tarfs   read only, a view over a USTAR archive embedded in the kernel (initrd.tar). No heap needed.
//   ramfs   a writable tree in the kernel heap, optionally filled from that archive at boot.
//   vfs     os:fs mounts[]: several mounts routed by longest path prefix.
//
// The archive is built here from tatemonos/<name>/assets/ (the folder named by os:fs root, and the files matched
// by os:assets include, placed under dest). Not generated yet (refused): fat32, ext2, custom, real block devices.
import fs from 'node:fs'
import path from 'node:path'
import { fill } from './templates.js'

const MAX_FILES = 1000
const MAX_BYTES = 16 * 1024 * 1024
const MOUNT_TYPES = ['ramfs', 'tarfs']

// ---------- archive ----------
function globToRe(glob) {
  let re = ''
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i]
    if (c === '*') { if (glob[i + 1] === '*') { re += '.*'; i++; if (glob[i + 1] === '/') i++ } else re += '[^/]*' }
    else if (c === '?') re += '[^/]'
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&')
  }
  return new RegExp(`^${re}$`)
}

function walk(dir, rel = '') {
  const out = []
  let entries = []
  try { entries = fs.readdirSync(dir, { withFileTypes: true }) } catch { return out }
  for (const e of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const r = rel ? `${rel}/${e.name}` : e.name
    if (e.isDirectory()) out.push(...walk(path.join(dir, e.name), r))
    else if (e.isFile()) out.push(r)
  }
  return out
}

// Files that go into the archive: [{ path, data, mode }] with paths relative to the archive root.
export function collectAssets(assetsDir, { root, include = [], dest } = {}) {
  const files = new Map(), notes = [], errors = []
  const add = (archivePath, abs) => {
    const clean = archivePath.replace(/\\/g, '/').replace(/^\/+/, '')
    if (!/^[\x20-\x7e]+$/.test(clean)) { errors.push(`the asset path "${clean}" has characters other than printable ASCII, which the archive does not support.`); return }
    if (Buffer.byteLength(clean) > 99) { errors.push(`the asset path "${clean}" is longer than 99 characters.`); return }
    const stat = fs.statSync(abs)
    files.set(clean, { path: clean, data: fs.readFileSync(abs), mode: stat.mode & 0o111 ? 0o755 : 0o644 })
  }
  if (assetsDir) {
    if (root) {
      const base = path.join(assetsDir, root)
      if (!fs.existsSync(base)) errors.push(`os:fs root "${root}" does not exist: there is no folder ${path.join('assets', root)} next to core.tsx.`)
      else for (const rel of walk(base)) add(rel, path.join(base, rel))
    }
    if (include.length) {
      const all = walk(assetsDir)
      for (const glob of include) {
        const re = globToRe(glob.replace(/\\/g, '/').replace(/^\.?\//, '').replace(/^assets\//, ''))
        const hits = all.filter(r => re.test(r))
        if (!hits.length) notes.push(`os:assets include "${glob}" matches no file under assets/.`)
        for (const rel of hits) add(path.posix.join(dest ?? '', rel), path.join(assetsDir, rel))
      }
    }
  } else if (root || include.length) notes.push('there is no assets folder to read, so the archive is empty.')
  const list = [...files.values()].sort((a, b) => (a.path < b.path ? -1 : 1))
  const bytes = list.reduce((n, f) => n + f.data.length, 0)
  if (list.length > MAX_FILES) errors.push(`the archive would hold ${list.length} files. The limit is ${MAX_FILES}.`)
  if (bytes > MAX_BYTES) errors.push(`the archive would hold ${(bytes / 1048576).toFixed(1)} MiB. The limit is 16 MiB.`)
  return { files: list, notes, errors }
}

const octal = (n, width) => `${n.toString(8).padStart(width - 1, '0')}\0`

// A USTAR archive: one header block and the data padded to 512 bytes per entry, then two empty blocks.
// Times and owners are zero, so the same files always give the same bytes.
export function buildTar(unsorted) {
  const files = [...unsorted].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
  const dirs = new Set()
  for (const f of files) { const parts = f.path.split('/'); for (let i = 1; i < parts.length; i++) dirs.add(parts.slice(0, i).join('/')) }
  const entries = [...[...dirs].sort().map(d => ({ path: `${d}/`, dir: true, data: Buffer.alloc(0), mode: 0o755 })), ...files.map(f => ({ ...f, dir: false }))]
  const blocks = []
  for (const e of entries) {
    const h = Buffer.alloc(512)
    h.write(e.path, 0, 'latin1')
    h.write(octal(e.mode, 8), 100, 'latin1')
    h.write(octal(0, 8), 108, 'latin1'); h.write(octal(0, 8), 116, 'latin1')
    h.write(octal(e.data.length, 12), 124, 'latin1'); h.write(octal(0, 12), 136, 'latin1')
    h.write('        ', 148, 'latin1')
    h.write(e.dir ? '5' : '0', 156, 'latin1')
    h.write('ustar\0', 257, 'latin1'); h.write('00', 263, 'latin1')
    let sum = 0
    for (const b of h) sum += b
    h.write(`${sum.toString(8).padStart(6, '0')}\0 `, 148, 'latin1')
    blocks.push(h, e.data, Buffer.alloc((512 - (e.data.length % 512)) % 512))
  }
  blocks.push(Buffer.alloc(1024))
  return Buffer.concat(blocks)
}

// ---------- planning ----------
export function planFilesystem(os, { assetsDir, heap } = {}) {
  const errors = [], notes = []
  if (!os.fs) {
    if (os.assets) notes.push('os:assets is declared but there is no os:fs block, so the files are not placed anywhere.')
    return { enabled: false, errors, notes }
  }
  const d = os.fs.data ?? {}
  const type = d.type
  if (!MOUNT_TYPES.includes(type)) errors.push(`os:fs type: ${type} is not generated yet. Supported now: ramfs, tarfs.`)
  const vfs = d.vfs === true
  const raw = Array.isArray(d.mounts) && d.mounts.length ? d.mounts : [{ path: '/', device: 'initramfs', type }]
  const mounts = []
  for (const m of raw) {
    const mtype = m.type ?? type
    if (!MOUNT_TYPES.includes(mtype)) { errors.push(`os:fs mount "${m.path}" type: ${mtype} is not generated yet. Supported now: ramfs, tarfs.`); continue }
    const device = m.device ?? (mtype === 'tarfs' ? 'initramfs' : 'memory')
    if (mtype === 'tarfs' && device !== 'initramfs') errors.push(`os:fs mount "${m.path}": a tarfs mount reads the embedded archive, so its device must be initramfs (got ${device}).`)
    if (mtype === 'ramfs' && !heap) errors.push(`os:fs mount "${m.path}": ramfs lives in the kernel heap, so it needs an os:memory heap.`)
    const fromArchive = device === 'initramfs'
    mounts.push({ path: m.path, kind: mtype === 'tarfs' ? 'tar' : 'ram', fromArchive })
  }
  const seen = new Set()
  for (const m of mounts) { if (seen.has(m.path)) errors.push(`os:fs: two mounts at "${m.path}".`); seen.add(m.path) }
  if (!seen.has('/')) errors.push('os:fs needs a mount at / (the root).')
  if (!vfs && mounts.length > 1) errors.push('os:fs has several mounts, which needs vfs: true.')
  const assets = collectAssets(assetsDir, { root: d.root, include: os.assets?.data?.include ?? [], dest: os.assets?.data?.dest })
  errors.push(...assets.errors)
  notes.push(...assets.notes)
  if (os.assets?.data?.embed === false) notes.push('os:assets embed: false is ignored. The files are always compiled into the kernel as the initramfs archive.')
  const features = Array.isArray(os.config?.data?.features) ? os.config.data.features : []
  if (features.length && !features.includes('filesystem')) notes.push('os:fs is declared but os:config features does not list filesystem.')
  const ram = mounts.some(m => m.kind === 'ram')
  return { enabled: errors.length === 0, errors, notes, type, vfs, mounts, assets: assets.files, tar: errors.length ? null : buildTar(assets.files), ram, heap: !!heap }
}

// ---------- Rust ----------
export const FS_RS = String.raw`//! Filesystem (generated from os:fs): a mount table over @@KINDS@@.
//!
//! Paths are absolute and use /, for example "/etc/motd". Reading: stat, read, list. @@WRITE_DOC@@
//! The initial files come from the archive embedded in the kernel (initrd.tar, built from assets/).

#![allow(dead_code, unused_imports)]

@@IMPORTS@@
static INITRD: &[u8] = include_bytes!("../initrd.tar");

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum FsError {
    NotFound,
    NotADirectory,
    IsADirectory,
    Exists,
    ReadOnly,
    Invalid,
    NotEmpty,
    BadDescriptor,
    NoSpace,
}

impl FsError {
    /// The matching negative error number, for a syscall handler to return.
    pub fn errno(self) -> i64 {
        match self {
            FsError::NotFound => -2,
            FsError::BadDescriptor => -9,
            FsError::NoSpace => -28,
            FsError::Exists => -17,
            FsError::NotADirectory => -20,
            FsError::IsADirectory => -21,
            FsError::Invalid => -22,
            FsError::ReadOnly => -30,
            FsError::NotEmpty => -39,
        }
    }

    pub fn message(self) -> &'static str {
        match self {
            FsError::NotFound => "no such file or directory",
            FsError::NotADirectory => "not a directory",
            FsError::IsADirectory => "is a directory",
            FsError::Exists => "already exists",
            FsError::ReadOnly => "read-only file system",
            FsError::Invalid => "invalid path",
            FsError::NotEmpty => "directory not empty",
            FsError::BadDescriptor => "bad file descriptor",
            FsError::NoSpace => "no space left",
        }
    }
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Kind {
    File,
    Dir,
}

#[derive(Clone, Copy, Debug)]
pub struct Stat {
    pub kind: Kind,
    pub size: usize,
}

// ---- tar archive (read only) ----

struct TarEntry {
    name: &'static str,
    kind: Kind,
    data: &'static [u8],
}

struct TarIter {
    data: &'static [u8],
    position: usize,
}

fn octal(field: &[u8]) -> usize {
    let mut value = 0usize;
    for &byte in field {
        if !(b'0'..=b'7').contains(&byte) {
            break;
        }
        value = value * 8 + (byte - b'0') as usize;
    }
    value
}

fn clean_name(name: &str) -> &str {
    name.trim_start_matches("./").trim_start_matches('/').trim_end_matches('/')
}

impl Iterator for TarIter {
    type Item = TarEntry;

    fn next(&mut self) -> Option<TarEntry> {
        loop {
            if self.position + 512 > self.data.len() {
                return None;
            }
            let header = &self.data[self.position..self.position + 512];
            if header.iter().all(|&b| b == 0) {
                return None;
            }
            let size = octal(&header[124..136]);
            let end = self.position + 512 + size;
            if end > self.data.len() {
                return None;
            }
            let name_bytes = &header[0..100];
            let length = name_bytes.iter().position(|&b| b == 0).unwrap_or(100);
            let name = core::str::from_utf8(&name_bytes[..length]).unwrap_or("");
            let flag = header[156];
            let data = &self.data[self.position + 512..end];
            self.position += 512 + (size + 511) / 512 * 512;
            let kind = match flag {
                b'0' | 0 => Kind::File,
                b'5' => Kind::Dir,
                _ => continue,
            };
            return Some(TarEntry { name: clean_name(name), kind, data });
        }
    }
}

fn tar_entries() -> TarIter {
    TarIter { data: INITRD, position: 0 }
}

fn tar_stat(path: &str) -> Result<(Stat, Option<&'static [u8]>), FsError> {
    if path.is_empty() {
        return Ok((Stat { kind: Kind::Dir, size: 0 }, None));
    }
    let mut implied_dir = false;
    for entry in tar_entries() {
        if entry.name == path {
            return Ok((Stat { kind: entry.kind, size: entry.data.len() }, if entry.kind == Kind::File { Some(entry.data) } else { None }));
        }
        if entry.name.len() > path.len() && entry.name.starts_with(path) && entry.name.as_bytes()[path.len()] == b'/' {
            implied_dir = true;
        }
    }
    if implied_dir {
        Ok((Stat { kind: Kind::Dir, size: 0 }, None))
    } else {
        Err(FsError::NotFound)
    }
}

fn tar_list(path: &str, each: &mut dyn FnMut(&str, Kind, usize)) -> Result<(), FsError> {
    if tar_stat(path)?.0.kind != Kind::Dir {
        return Err(FsError::NotADirectory);
    }
    let prefix_length = if path.is_empty() { 0 } else { path.len() + 1 };
    for (index, entry) in tar_entries().enumerate() {
        if entry.name.len() <= prefix_length || (prefix_length > 0 && !(entry.name.starts_with(path) && entry.name.as_bytes()[path.len()] == b'/')) {
            continue;
        }
        let rest = &entry.name[prefix_length..];
        let (child, deeper) = match rest.find('/') {
            Some(at) => (&rest[..at], true),
            None => (rest, false),
        };
        // Report each child once: skip it if an earlier entry already showed the same child.
        let already = tar_entries().take(index).any(|e| e.name.len() > prefix_length && (prefix_length == 0 || (e.name.starts_with(path) && e.name.as_bytes()[path.len()] == b'/')) && {
            let r = &e.name[prefix_length..];
            r.split('/').next() == Some(child)
        });
        if already {
            continue;
        }
        let kind = if deeper || entry.kind == Kind::Dir { Kind::Dir } else { Kind::File };
        each(child, kind, if kind == Kind::File { entry.data.len() } else { 0 });
    }
    Ok(())
}

@@RAM@@
// ---- mounts ----

#[derive(Clone, Copy, PartialEq, Eq)]
enum MountKind {
    Tar,
    Ram,
}

struct Mount {
    path: &'static str,
    kind: MountKind,
    slot: usize,
}

static MOUNTS: [Mount; @@MOUNT_COUNT@@] = [
@@MOUNTS@@];

/// Splits a path into the mount that serves it and the path inside that mount ("" is the mount's root).
fn route(path: &str) -> Result<(&'static Mount, &str), FsError> {
    if !path.starts_with('/') {
        return Err(FsError::Invalid);
    }
    let mut best: Option<&'static Mount> = None;
    for mount in MOUNTS.iter() {
        let matches = mount.path == "/" || path == mount.path || (path.starts_with(mount.path) && path.as_bytes()[mount.path.len()] == b'/');
        if matches && best.map_or(true, |b| mount.path.len() > b.path.len()) {
            best = Some(mount);
        }
    }
    let mount = best.ok_or(FsError::NotFound)?;
    let rest = if mount.path == "/" { &path[1..] } else { &path[mount.path.len()..] };
    let rest = rest.trim_start_matches('/').trim_end_matches('/');
    if rest.split('/').any(|part| part == "." || part == "..") || rest.contains("//") {
        return Err(FsError::Invalid);
    }
    Ok((mount, rest))
}

/// What a path is, and how big.
pub fn stat(path: &str) -> Result<Stat, FsError> {
    let (mount, rest) = route(path)?;
    match mount.kind {
        MountKind::Tar => tar_stat(rest).map(|(stat, _)| stat),
@@STAT_RAM@@    }
}

/// Reads up to buf.len() bytes of a file from offset. Returns how many were read (0 at the end).
pub fn read(path: &str, offset: usize, buf: &mut [u8]) -> Result<usize, FsError> {
    let (mount, rest) = route(path)?;
    let data: &[u8] = match mount.kind {
        MountKind::Tar => match tar_stat(rest)? {
            (_, Some(data)) => data,
            _ => return Err(FsError::IsADirectory),
        },
@@READ_RAM@@    };
    if offset >= data.len() {
        return Ok(0);
    }
    let count = buf.len().min(data.len() - offset);
    buf[..count].copy_from_slice(&data[offset..offset + count]);
    Ok(count)
}

/// Calls each(name, kind, size) for every entry of a directory.
pub fn list(path: &str, each: &mut dyn FnMut(&str, Kind, usize)) -> Result<(), FsError> {
    let (mount, rest) = route(path)?;
    match mount.kind {
        MountKind::Tar => tar_list(rest, &mut *each),
@@LIST_RAM@@    }?;
    // Mount points inside this directory show up as directories too.
    for other in MOUNTS.iter() {
        if other.path != "/" && other.path.len() > path.len() {
            let inside = if path == "/" { Some(&other.path[1..]) } else if other.path.starts_with(path) && other.path.as_bytes()[path.len()] == b'/' { Some(&other.path[path.len() + 1..]) } else { None };
            if let Some(name) = inside {
                if !name.contains('/') {
                    each(name, Kind::Dir, 0);
                }
            }
        }
    }
    Ok(())
}
@@WRITING@@
@@FDS@@
/// Gets the filesystem ready: fills the ram mounts from the archive.
pub fn init() -> Result<(), &'static str> {
@@INIT@@    Ok(())
}
`

const RAM_TREE = String.raw`// ---- ramfs (kernel heap) ----

enum Node {
    File(Vec<u8>),
    Dir(BTreeMap<String, Node>),
}

const NO_TREE: Option<Node> = None;
static mut TREES: [Option<Node>; @@RAM_COUNT@@] = [NO_TREE; @@RAM_COUNT@@];

fn tree(slot: usize) -> &'static mut Node {
    unsafe {
        let trees = &mut *addr_of_mut!(TREES);
        trees[slot].get_or_insert_with(|| Node::Dir(BTreeMap::new()))
    }
}

fn parts(path: &str) -> impl Iterator<Item = &str> {
    path.split('/').filter(|p| !p.is_empty())
}

fn ram_node<'a>(root: &'a Node, path: &str) -> Result<&'a Node, FsError> {
    let mut node = root;
    for part in parts(path) {
        match node {
            Node::Dir(children) => node = children.get(part).ok_or(FsError::NotFound)?,
            Node::File(_) => return Err(FsError::NotADirectory),
        }
    }
    Ok(node)
}

/// The directory that holds path's last component, and that component.
fn ram_parent<'a>(root: &'a mut Node, path: &str) -> Result<(&'a mut BTreeMap<String, Node>, String), FsError> {
    let mut all: Vec<&str> = parts(path).collect();
    let name = all.pop().ok_or(FsError::Invalid)?;
    let mut node = root;
    for part in all {
        match node {
            Node::Dir(children) => node = children.get_mut(part).ok_or(FsError::NotFound)?,
            Node::File(_) => return Err(FsError::NotADirectory),
        }
    }
    match node {
        Node::Dir(children) => Ok((children, String::from(name))),
        Node::File(_) => Err(FsError::NotADirectory),
    }
}

fn ram_make_dirs(root: &mut Node, path: &str) -> Result<(), FsError> {
    let mut node = root;
    for part in parts(path) {
        match node {
            Node::Dir(children) => node = children.entry(String::from(part)).or_insert_with(|| Node::Dir(BTreeMap::new())),
            Node::File(_) => return Err(FsError::NotADirectory),
        }
    }
    Ok(())
}

fn ram_write(root: &mut Node, path: &str, offset: usize, data: &[u8], truncate: bool) -> Result<(), FsError> {
    let (children, name) = ram_parent(root, path)?;
    let node = children.entry(name).or_insert_with(|| Node::File(Vec::new()));
    match node {
        Node::File(bytes) => {
            if truncate {
                bytes.clear();
            }
            if bytes.len() < offset + data.len() {
                bytes.resize(offset + data.len(), 0);
            }
            bytes[offset..offset + data.len()].copy_from_slice(data);
            Ok(())
        }
        Node::Dir(_) => Err(FsError::IsADirectory),
    }
}

fn ram_fill(slot: usize, base: &str) {
    for entry in tar_entries() {
        let Some(rest) = (if base.is_empty() { Some(entry.name) } else { entry.name.strip_prefix(base).and_then(|r| r.strip_prefix('/')) }) else { continue };
        if rest.is_empty() {
            continue;
        }
        match entry.kind {
            Kind::Dir => {
                let _ = ram_make_dirs(tree(slot), rest);
            }
            Kind::File => {
                if let Some(at) = rest.rfind('/') {
                    let _ = ram_make_dirs(tree(slot), &rest[..at]);
                }
                let _ = ram_write(tree(slot), rest, 0, entry.data, true);
            }
        }
    }
}
`

const WRITING = String.raw`
// ---- writing (ram mounts only) ----

fn ram_root(path: &str) -> Result<(&'static mut Node, &str), FsError> {
    let (mount, rest) = route(path)?;
    match mount.kind {
        MountKind::Ram => Ok((tree(mount.slot), rest)),
        MountKind::Tar => Err(FsError::ReadOnly),
    }
}

/// Creates a file or replaces its contents.
pub fn write_file(path: &str, data: &[u8]) -> Result<(), FsError> {
    let (root, rest) = ram_root(path)?;
    crate::platform::without_interrupts(|| ram_write(root, rest, 0, data, true))
}

/// Adds to the end of a file, creating it if needed.
pub fn append_file(path: &str, data: &[u8]) -> Result<(), FsError> {
    let (root, rest) = ram_root(path)?;
    crate::platform::without_interrupts(|| {
        let at = match ram_node(root, rest) {
            Ok(Node::File(bytes)) => bytes.len(),
            Ok(Node::Dir(_)) => return Err(FsError::IsADirectory),
            Err(_) => 0,
        };
        ram_write(root, rest, at, data, false)
    })
}

/// Writes data at an offset (the file grows with zeros if the offset is past its end).
pub fn write_at(path: &str, offset: usize, data: &[u8]) -> Result<(), FsError> {
    let (root, rest) = ram_root(path)?;
    crate::platform::without_interrupts(|| ram_write(root, rest, offset, data, false))
}

pub fn mkdir(path: &str) -> Result<(), FsError> {
    let (root, rest) = ram_root(path)?;
    crate::platform::without_interrupts(|| {
        let (children, name) = ram_parent(root, rest)?;
        if children.contains_key(&name) {
            return Err(FsError::Exists);
        }
        children.insert(name, Node::Dir(BTreeMap::new()));
        Ok(())
    })
}

/// Removes a file or an empty directory.
pub fn remove(path: &str) -> Result<(), FsError> {
    let (root, rest) = ram_root(path)?;
    crate::platform::without_interrupts(|| {
        let (children, name) = ram_parent(root, rest)?;
        match children.get(&name) {
            None => Err(FsError::NotFound),
            Some(Node::Dir(inside)) if !inside.is_empty() => Err(FsError::NotEmpty),
            Some(_) => {
                children.remove(&name);
                Ok(())
            }
        }
    })
}
`

const FDS = String.raw`
// ---- file descriptors (for syscall handlers) ----

pub const O_RDONLY: u32 = 0;
pub const O_WRONLY: u32 = 1;
pub const O_RDWR: u32 = 2;
pub const O_CREAT: u32 = 0x40;
pub const O_TRUNC: u32 = 0x200;
pub const O_APPEND: u32 = 0x400;
/// Descriptors 0, 1 and 2 are left for standard input, output and error. The first one handed out is 3.
const FIRST_FD: usize = 3;
const MAX_FDS: usize = 16;

struct OpenFile {
    path: String,
    offset: usize,
    flags: u32,
}

const NO_FILE: Option<OpenFile> = None;
static mut FDS: [Option<OpenFile>; MAX_FDS] = [NO_FILE; MAX_FDS];

fn fd_slot(fd: i64) -> Result<&'static mut OpenFile, FsError> {
    let index = (fd as usize).checked_sub(FIRST_FD).filter(|&i| i < MAX_FDS).ok_or(FsError::BadDescriptor)?;
    unsafe { (&mut *addr_of_mut!(FDS))[index].as_mut().ok_or(FsError::BadDescriptor) }
}

fn writable(path: &str) -> bool {
    matches!(route(path), Ok((mount, _)) if mount.kind == MountKind::Ram)
}

/// Closes every open descriptor (done at the start of each user program).
pub fn reset_fds() {
    unsafe {
        for slot in (&mut *addr_of_mut!(FDS)).iter_mut() {
            *slot = None;
        }
    }
}

/// Opens a file and returns its descriptor, or a negative error number.
pub fn open(path: &str, flags: u32) -> i64 {
    let result = (|| -> Result<i64, FsError> {
        let writing = flags & 3 != O_RDONLY;
        if writing && !writable(path) {
            return Err(FsError::ReadOnly);
        }
        let existing = stat(path);
        match existing {
            Ok(Stat { kind: Kind::Dir, .. }) => return Err(FsError::IsADirectory),
            Ok(_) => {
                if writing && flags & O_TRUNC != 0 {
@@TRUNCATE@@                }
            }
            Err(FsError::NotFound) if flags & O_CREAT != 0 => {
@@CREATE@@            }
            Err(error) => return Err(error),
        }
        let slots = unsafe { &mut *addr_of_mut!(FDS) };
        for (index, slot) in slots.iter_mut().enumerate() {
            if slot.is_none() {
                *slot = Some(OpenFile { path: String::from(path), offset: 0, flags });
                return Ok((index + FIRST_FD) as i64);
            }
        }
        Err(FsError::NoSpace)
    })();
    match result {
        Ok(fd) => fd,
        Err(error) => error.errno(),
    }
}

/// Reads from the current position of a descriptor and moves it. Returns the byte count or a negative error.
pub fn read_fd(fd: i64, buf: &mut [u8]) -> i64 {
    match fd_slot(fd) {
        Ok(file) => {
            if file.flags & 3 == O_WRONLY {
                return FsError::BadDescriptor.errno();
            }
            match read(&file.path, file.offset, buf) {
                Ok(count) => {
                    file.offset += count;
                    count as i64
                }
                Err(error) => error.errno(),
            }
        }
        Err(error) => error.errno(),
    }
}

/// Writes at the current position of a descriptor (or at the end with O_APPEND).
pub fn write_fd(fd: i64, data: &[u8]) -> i64 {
@@WRITE_FD@@}

pub fn close_fd(fd: i64) -> i64 {
    match fd_slot(fd) {
        Ok(_) => {
            unsafe { (&mut *addr_of_mut!(FDS))[fd as usize - FIRST_FD] = None };
            0
        }
        Err(error) => error.errno(),
    }
}
`

export function fsRs(p) {
  const ram = p.ram
  const heap = p.heap
  const writeFd = ram
    ? `    match fd_slot(fd) {
        Ok(file) => {
            if file.flags & 3 == O_RDONLY {
                return FsError::BadDescriptor.errno();
            }
            let at = if file.flags & O_APPEND != 0 { stat(&file.path).map(|s| s.size).unwrap_or(0) } else { file.offset };
            match write_at(&file.path, at, data) {
                Ok(()) => {
                    file.offset = at + data.len();
                    data.len() as i64
                }
                Err(error) => error.errno(),
            }
        }
        Err(error) => error.errno(),
    }
`
    : '    let _ = (fd, data);\n    FsError::ReadOnly.errno()\n'
  let ramSlot = 0
  const mountRows = p.mounts.map(m => `    Mount { path: ${JSON.stringify(m.path)}, kind: MountKind::${m.kind === 'tar' ? 'Tar' : 'Ram'}, slot: ${m.kind === 'ram' ? ramSlot++ : 0} },\n`).join('')
  const ramMounts = p.mounts.filter(m => m.kind === 'ram')
  const initRows = (() => { let s = 0; return ramMounts.map(m => (m.fromArchive ? `    ram_fill(${s++}, ${JSON.stringify(m.path === '/' ? '' : m.path.replace(/^\//, ''))});\n` : `    tree(${s++});\n`)).join('') })()
  return fill(FS_RS, {
    KINDS: [...new Set(p.mounts.map(m => (m.kind === 'tar' ? 'a read-only tar archive' : 'a heap ramfs')))].join(' and '),
    WRITE_DOC: ram ? 'Writing (ram mounts): write_file, append_file, write_at, mkdir, remove. Tar mounts are read only.' : 'Everything is read only (tarfs).',
    IMPORTS: (heap ? 'extern crate alloc;\nuse alloc::{collections::BTreeMap, string::String, vec::Vec};\n' : '') + 'use core::ptr::addr_of_mut;\n',
    RAM: ram ? fill(RAM_TREE, { RAM_COUNT: ramMounts.length }) : '',
    MOUNT_COUNT: p.mounts.length, MOUNTS: mountRows,
    STAT_RAM: ram ? '        MountKind::Ram => match ram_node(tree(mount.slot), rest)? {\n            Node::File(bytes) => Ok(Stat { kind: Kind::File, size: bytes.len() }),\n            Node::Dir(_) => Ok(Stat { kind: Kind::Dir, size: 0 }),\n        },\n' : '        MountKind::Ram => Err(FsError::NotFound),\n',
    READ_RAM: ram ? '        MountKind::Ram => match ram_node(tree(mount.slot), rest)? {\n            Node::File(bytes) => bytes.as_slice(),\n            Node::Dir(_) => return Err(FsError::IsADirectory),\n        },\n' : '        MountKind::Ram => return Err(FsError::NotFound),\n',
    LIST_RAM: ram ? '        MountKind::Ram => match ram_node(tree(mount.slot), rest)? {\n            Node::Dir(children) => {\n                for (name, node) in children.iter() {\n                    match node {\n                        Node::File(bytes) => each(name, Kind::File, bytes.len()),\n                        Node::Dir(_) => each(name, Kind::Dir, 0),\n                    }\n                }\n                Ok(())\n            }\n            Node::File(_) => Err(FsError::NotADirectory),\n        },\n' : '        MountKind::Ram => Err(FsError::NotFound),\n',
    WRITING: ram ? WRITING : '',
    FDS: heap ? fill(FDS, {
      TRUNCATE: ram ? '                    write_file(path, &[])?;\n' : '                    return Err(FsError::ReadOnly);\n',
      CREATE: ram ? '                write_file(path, &[])?;\n' : '                return Err(FsError::ReadOnly);\n',
      WRITE_FD: writeFd,
    }) : '',
    INIT: initRows,
  })
}

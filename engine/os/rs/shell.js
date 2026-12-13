// The built-in shell for the Rust kernel generator, from the os:shell block.
//   shell.rs   a line editor (serial port and PS/2 keyboard), history, and a command interpreter
//
// The shell runs in the kernel. Start it with shell::run() from kernel_main, or run one command line with
// shell::exec("echo hi"). Builtins are listed in os:shell builtins. A builtin is either generated here (the
// names in BUILTINS) or written by you: any kernel source that defines
//     pub fn shell_<name>(args: &[&str]) -> i32
// provides the builtin <name> (a - in the name becomes _ in the function). Your function wins over a
// generated builtin of the same name.
import { fill } from './templates.js'

export const HISTORY_MAX = 16
export const PROMPT_MAX = 40

// Generated builtins: what each needs, and the line shown by help.
export const BUILTINS = {
  help:     { text: 'list the commands' },
  echo:     { text: 'print the arguments' },
  clear:    { text: 'clear the screen' },
  halt:     { text: 'stop the CPU' },
  shutdown: { text: 'end the QEMU run (isa-debug-exit), then halt' },
  history:  { text: 'list the lines typed so far', needs: 'history', why: 'history: true in os:shell' },
  uptime:   { text: 'time since the timer started', needs: 'timer', why: 'an os:interrupts timer' },
  mem:      { text: 'free frames and heap use', needs: 'memory', why: 'an os:memory block' },
  pwd:      { text: 'print the current directory', needs: 'fs', why: 'an os:fs block' },
  cd:       { text: 'change the current directory', needs: 'fs', why: 'an os:fs block' },
  ls:       { text: 'list a directory', needs: 'fs', why: 'an os:fs block' },
  cat:      { text: 'print files', needs: 'fs', why: 'an os:fs block' },
  mkdir:    { text: 'make directories', needs: 'ram', why: 'an os:fs ramfs mount' },
  rm:       { text: 'remove files and empty directories', needs: 'ram', why: 'an os:fs ramfs mount' },
  touch:    { text: 'create empty files', needs: 'ram', why: 'an os:fs ramfs mount' },
  write:    { text: 'write <file> <text...> replaces a file', needs: 'ram', why: 'an os:fs ramfs mount' },
  append:   { text: 'append <file> <text...> adds a line to a file', needs: 'ram', why: 'an os:fs ramfs mount' },
  run:      { text: 'run <program> runs a user program, alone it lists them', needs: 'userland', why: 'os:userland programs' },
}

const fnName = name => `shell_${name.replace(/-/g, '_')}`
const cmdFn = name => `cmd_${name}`

// ---- planning: decide what will be built and refuse what cannot be honored ----
// ctx: { drivers, interrupts, scheduler, memory, fs, userland, entry, modules }
export function planShell(os, ctx) {
  const errors = [], notes = []
  const E = m => errors.push(m)
  const N = m => notes.push(m)
  if (!os.shell) return { enabled: false, errors, notes }
  const d = os.shell.data ?? {}
  const label = 'os:shell'

  const prompt = d.prompt === undefined ? '> ' : d.prompt
  if (typeof prompt !== 'string' || !/^[\x20-\x7e]*$/.test(prompt)) E(`${label} prompt must be printable ASCII text (the console has no other characters).`)
  else if (prompt.length > PROMPT_MAX) E(`${label} prompt is ${prompt.length} characters long. The most this shell allows is ${PROMPT_MAX}, so a line still fits on one 80 column row.`)
  const promptText = typeof prompt === 'string' ? prompt : '> '
  const lineMax = Math.max(16, 79 - promptText.length)
  const history = d.history === true
  const lineEdit = d.line_edit === true

  const names = Array.isArray(d.builtins) ? d.builtins.map(String) : ['help', 'echo', 'halt', ...(history ? ['history'] : [])]

  // custom builtins: pub fn shell_<name>(args: &[&str]) -> i32 in the entry source or in another kernel source
  const found = new Map()
  const scan = (raw, modPath) => {
    for (const m of raw.matchAll(/^[ \t]*pub[ \t]+fn[ \t]+(shell_[a-z0-9_]+)[ \t]*\(/gm)) if (!found.has(m[1])) found.set(m[1], modPath)
  }
  if (ctx.entry) scan(ctx.entry.raw, 'crate')
  for (const m of ctx.modules ?? []) scan(m.source.raw, `crate::${m.mod}`)

  const has = {
    history, timer: !!ctx.interrupts?.hz, memory: !!ctx.memory?.enabled,
    fs: !!ctx.fs?.enabled, ram: !!(ctx.fs?.enabled && ctx.fs.ram), userland: !!ctx.userland?.enabled,
  }
  const builtins = []
  const seen = new Map()
  for (const name of names) {
    const fn = fnName(name)
    if (seen.has(fn)) { E(`${label} builtins: "${name}" and "${seen.get(fn)}" would both be the function ${fn}.`); continue }
    seen.set(fn, name)
    if (found.has(fn)) {
      builtins.push({ name, custom: true, call: `${found.get(fn)}::${fn}` })
      if (BUILTINS[name]) N(`${label} builtin "${name}" is replaced by your ${fn}.`)
      continue
    }
    const g = BUILTINS[name]
    if (!g) { E(`${label} builtins: "${name}" is not a built-in command and no kernel source defines pub fn ${fn}(args: &[&str]) -> i32. Generated builtins: ${Object.keys(BUILTINS).join(', ')}.`); continue }
    if (g.needs && !has[g.needs]) { E(`${label} builtins: "${name}" needs ${g.why}.`); continue }
    builtins.push({ name, custom: false, call: cmdFn(name), text: g.text })
  }

  const kbd = ctx.drivers?.keyboard ?? null
  const ir = ctx.interrupts ?? {}
  const interruptsOn = !!(ir.enabled && ir.enableAtBoot)
  if (!kbd) N(`${label}: no keyboard driver is declared, so the shell reads the serial port only.`)
  if (kbd && !ctx.entry?.raw.includes('shell::')) N('os:shell generates src/shell.rs. Call shell::run() from kernel_main to start it.')
  else if (!kbd && ctx.entry && !ctx.entry.raw.includes('shell::')) N('os:shell generates src/shell.rs. Call shell::run() from kernel_main to start it.')

  return {
    enabled: errors.length === 0, errors, notes,
    arch: ctx.arch ?? 'x86_64',
    prompt: promptText, lineMax, history, lineEdit, builtins, has,
    keyboard: kbd ? { model: kbd.model } : null,
    programDocs: (ctx.userland?.programs ?? []).map(x => ({ module: x.module, description: x.description })),
    vga: !!ctx.drivers?.vga, scheduler: !!ctx.scheduler?.enabled, interruptsOn,
    hz: ir.hz ?? 0, heap: !!ctx.memory?.heap,
  }
}

// ---- the Rust source ----
const SHELL_RS = String.raw`//! Shell (generated from os:shell): a line editor and a command interpreter.
//!
//! shell::run() reads lines and runs them, forever. shell::exec("echo hi") runs one line and returns its status.
//! Input comes from the serial port@@INPUT_DOC@@. Output goes through kprint! (serial, and the screen when
//! framebuffer_console is on). A line holds at most @@LINE_MAX@@ characters, so it always fits one 80 column row.
//!
//! Quotes group words ("two words" or 'two words'). There is no escaping, no pipe and no redirection.
//! A command you write yourself is pub fn shell_<name>(args: &[&str]) -> i32 in a kernel source: args[0] is the name.

#![allow(dead_code, unused_imports, unused_variables, unused_mut)]

use core::ptr::{addr_of, addr_of_mut};
use core::sync::atomic::{AtomicI32, AtomicUsize, Ordering};

pub const PROMPT: &str = @@PROMPT@@;
const LINE_MAX: usize = @@LINE_MAX@@;
const LINE_EDIT: bool = @@LINE_EDIT@@;
const HISTORY: bool = @@HISTORY@@;
const HISTORY_MAX: usize = @@HISTORY_MAX@@;
const MAX_ARGS: usize = 16;
const SCRATCH: usize = 256;

// ---- input ----

#[derive(Clone, Copy, PartialEq, Eq)]
enum Input {
    Char(u8),
    Enter,
    Backspace,
    Delete,
    Left,
    Right,
    Up,
    Down,
    Home,
    End,
    Ctrl(u8),
}

fn encode(input: Input) -> u16 {
    match input {
        Input::Char(b) => b as u16,
        Input::Enter => 0x100,
        Input::Backspace => 0x101,
        Input::Delete => 0x102,
        Input::Left => 0x103,
        Input::Right => 0x104,
        Input::Up => 0x105,
        Input::Down => 0x106,
        Input::Home => 0x107,
        Input::End => 0x108,
        Input::Ctrl(b) => 0x200 | b as u16,
    }
}

fn decode(code: u16) -> Option<Input> {
    Some(match code {
        0x20..=0x7E => Input::Char(code as u8),
        0x100 => Input::Enter,
        0x101 => Input::Backspace,
        0x102 => Input::Delete,
        0x103 => Input::Left,
        0x104 => Input::Right,
        0x105 => Input::Up,
        0x106 => Input::Down,
        0x107 => Input::Home,
        0x108 => Input::End,
        c if c & 0xFF00 == 0x200 => Input::Ctrl(c as u8),
        _ => return None,
    })
}

// Keys from the keyboard driver wait in a small ring: the driver fills it (from its interrupt or from poll()),
// the shell empties it.
const RING: usize = 32;
static mut KEYS: [u16; RING] = [0; RING];
static KEY_HEAD: AtomicUsize = AtomicUsize::new(0);
static KEY_TAIL: AtomicUsize = AtomicUsize::new(0);

fn push_key(code: u16) {
    let head = KEY_HEAD.load(Ordering::Relaxed);
    let next = (head + 1) % RING;
    if next == KEY_TAIL.load(Ordering::Acquire) {
        return; // full: the newest key is dropped
    }
    unsafe { addr_of_mut!(KEYS).cast::<u16>().add(head).write(code) };
    KEY_HEAD.store(next, Ordering::Release);
}

fn pop_key() -> Option<Input> {
    loop {
        let tail = KEY_TAIL.load(Ordering::Relaxed);
        if tail == KEY_HEAD.load(Ordering::Acquire) {
            return None;
        }
        let code = unsafe { addr_of!(KEYS).cast::<u16>().add(tail).read() };
        KEY_TAIL.store((tail + 1) % RING, Ordering::Release);
        if let Some(input) = decode(code) {
            return Some(input);
        }
    }
}
@@ON_KEY@@
// The serial port sends bytes. Arrow keys arrive as escape sequences (ESC [ A and so on).
struct Decoder {
    state: u8,
    number: u16,
    last_cr: bool,
}
static mut DECODER: Decoder = Decoder { state: 0, number: 0, last_cr: false };

fn decoder() -> &'static mut Decoder {
    unsafe { &mut *addr_of_mut!(DECODER) }
}

fn decode_serial(byte: u8) -> Option<Input> {
    let d = decoder();
    match d.state {
        1 => {
            d.state = 0;
            if byte == b'[' || byte == b'O' {
                d.state = 2;
                d.number = 0;
            }
            return None;
        }
        2 => {
            match byte {
                b'0'..=b'9' => {
                    d.number = d.number.saturating_mul(10).saturating_add((byte - b'0') as u16);
                    return None;
                }
                b';' => {
                    d.number = 0;
                    return None;
                }
                _ => {}
            }
            d.state = 0;
            return match byte {
                b'A' => Some(Input::Up),
                b'B' => Some(Input::Down),
                b'C' => Some(Input::Right),
                b'D' => Some(Input::Left),
                b'H' => Some(Input::Home),
                b'F' => Some(Input::End),
                b'~' => match d.number {
                    1 | 7 => Some(Input::Home),
                    3 => Some(Input::Delete),
                    4 | 8 => Some(Input::End),
                    _ => None,
                },
                _ => None,
            };
        }
        _ => {}
    }
    let was_cr = core::mem::replace(&mut d.last_cr, byte == b'\r');
    match byte {
        0x1B => {
            d.state = 1;
            None
        }
        b'\r' => Some(Input::Enter),
        b'\n' => {
            if was_cr {
                None
            } else {
                Some(Input::Enter)
            }
        }
        0x7F | 0x08 => Some(Input::Backspace),
        0x03 => Some(Input::Ctrl(b'c')),
        0x15 => Some(Input::Ctrl(b'u')),
        0x20..=0x7E => Some(Input::Char(byte)),
        _ => None,
    }
}

fn wait() {
@@WAIT@@}

fn next_input() -> Input {
    loop {
@@POLL@@        if let Some(input) = pop_key() {
            return input;
        }
        if let Some(byte) = crate::serial::try_read_byte() {
            if let Some(input) = decode_serial(byte) {
                return input;
            }
            continue;
        }
        wait();
    }
}

// ---- output ----

fn out(text: &str) {
    kprint!("{}", text);
}

fn out_bytes(bytes: &[u8]) {
    if let Ok(text) = core::str::from_utf8(bytes) {
        out(text);
    }
}

// ---- the line editor ----

struct Editor {
    line: [u8; LINE_MAX],
    len: usize,
    cursor: usize,
    draft: [u8; LINE_MAX],
    draft_len: usize,
    nav: usize,
}

struct History {
    entries: [[u8; LINE_MAX]; HISTORY_MAX],
    lens: [u8; HISTORY_MAX],
    count: usize,
}

static mut EDITOR: Editor = Editor { line: [0; LINE_MAX], len: 0, cursor: 0, draft: [0; LINE_MAX], draft_len: 0, nav: 0 };
static mut HISTORY_LOG: History = History { entries: [[0; LINE_MAX]; HISTORY_MAX], lens: [0; HISTORY_MAX], count: 0 };

fn editor() -> &'static mut Editor {
    unsafe { &mut *addr_of_mut!(EDITOR) }
}

fn history() -> &'static mut History {
    unsafe { &mut *addr_of_mut!(HISTORY_LOG) }
}

enum Step {
    Continue,
    Submit,
    Cancel,
}

// Draws the whole line again and puts the cursor back. It uses only carriage return, so it is right on the
// screen (where backspace erases) and on a terminal alike. old_len blanks what a shorter line leaves behind.
fn redraw(e: &Editor, old_len: usize) {
    out("\r");
    out(PROMPT);
    out_bytes(&e.line[..e.len]);
    for _ in e.len..old_len {
        out(" ");
    }
    out("\r");
    out(PROMPT);
    out_bytes(&e.line[..e.cursor]);
}

fn load(e: &mut Editor, text: &[u8]) {
    let old = e.len;
    e.line[..text.len()].copy_from_slice(text);
    e.len = text.len();
    e.cursor = e.len;
    redraw(e, old);
}

fn recall(e: &mut Editor, older: bool) {
    let h = history();
    if older {
        if e.nav >= h.count {
            return;
        }
        if e.nav == 0 {
            e.draft[..e.len].copy_from_slice(&e.line[..e.len]);
            e.draft_len = e.len;
        }
        e.nav += 1;
    } else {
        if e.nav == 0 {
            return;
        }
        e.nav -= 1;
    }
    let mut text = [0u8; LINE_MAX];
    let n = if e.nav == 0 {
        text[..e.draft_len].copy_from_slice(&e.draft[..e.draft_len]);
        e.draft_len
    } else {
        let index = h.count - e.nav;
        let n = h.lens[index] as usize;
        text[..n].copy_from_slice(&h.entries[index][..n]);
        n
    };
    load(e, &text[..n]);
}

fn edit(e: &mut Editor, input: Input) -> Step {
    match input {
        Input::Enter => {
            out("\n");
            return Step::Submit;
        }
        Input::Char(b) => {
            if e.len >= LINE_MAX {
                return Step::Continue;
            }
            e.nav = 0;
            if e.cursor == e.len {
                e.line[e.len] = b;
                e.len += 1;
                e.cursor += 1;
                out_bytes(&[b]);
            } else {
                let at = e.cursor;
                e.line.copy_within(at..e.len, at + 1);
                e.line[at] = b;
                e.len += 1;
                e.cursor += 1;
                redraw(e, e.len - 1);
            }
        }
        Input::Backspace => {
            if e.cursor == 0 {
                return Step::Continue;
            }
            e.nav = 0;
            if e.cursor == e.len {
                e.len -= 1;
                e.cursor -= 1;
                out("\x08 \x08");
            } else {
                let at = e.cursor;
                e.line.copy_within(at..e.len, at - 1);
                e.len -= 1;
                e.cursor -= 1;
                redraw(e, e.len + 1);
            }
        }
        Input::Delete => {
            if LINE_EDIT && e.cursor < e.len {
                e.nav = 0;
                let at = e.cursor;
                e.line.copy_within(at + 1..e.len, at);
                e.len -= 1;
                redraw(e, e.len + 1);
            }
        }
        Input::Left => {
            if LINE_EDIT && e.cursor > 0 {
                e.cursor -= 1;
                redraw(e, e.len);
            }
        }
        Input::Right => {
            if LINE_EDIT && e.cursor < e.len {
                e.cursor += 1;
                redraw(e, e.len);
            }
        }
        Input::Home => {
            if LINE_EDIT && e.cursor != 0 {
                e.cursor = 0;
                redraw(e, e.len);
            }
        }
        Input::End => {
            if LINE_EDIT && e.cursor != e.len {
                e.cursor = e.len;
                redraw(e, e.len);
            }
        }
        Input::Up => {
            if HISTORY {
                recall(e, true);
            }
        }
        Input::Down => {
            if HISTORY {
                recall(e, false);
            }
        }
        Input::Ctrl(b'c') => {
            out("^C\n");
            return Step::Cancel;
        }
        Input::Ctrl(b'u') => {
            let old = e.len;
            e.len = 0;
            e.cursor = 0;
            e.nav = 0;
            redraw(e, old);
        }
        Input::Ctrl(_) => {}
    }
    Step::Continue
}

fn remember(line: &[u8]) {
    if !HISTORY || line.is_empty() {
        return;
    }
    let h = history();
    if h.count > 0 {
        let last = h.count - 1;
        if &h.entries[last][..h.lens[last] as usize] == line {
            return;
        }
    }
    if h.count == HISTORY_MAX {
        h.entries.copy_within(1.., 0);
        h.lens.copy_within(1.., 0);
        h.count -= 1;
    }
    let at = h.count;
    h.entries[at][..line.len()].copy_from_slice(line);
    h.lens[at] = line.len() as u8;
    h.count += 1;
}

/// Reads lines and runs them, forever.
pub fn run() -> ! {
    loop {
        {
            let e = editor();
            e.len = 0;
            e.cursor = 0;
            e.nav = 0;
        }
        out(PROMPT);
        let mut line = [0u8; LINE_MAX];
        let mut length = 0;
        let mut submitted = false;
        loop {
            let e = editor();
            match edit(e, next_input()) {
                Step::Continue => {}
                Step::Submit => {
                    length = e.len;
                    line[..length].copy_from_slice(&e.line[..length]);
                    submitted = true;
                    break;
                }
                Step::Cancel => break,
            }
        }
        if submitted {
            remember(&line[..length]);
            if let Ok(text) = core::str::from_utf8(&line[..length]) {
                exec(text);
            }
        }
    }
}

// ---- running a line ----

static STATUS: AtomicI32 = AtomicI32::new(0);

/// The status of the last command (0 is success, 127 is command not found).
pub fn last_status() -> i32 {
    STATUS.load(Ordering::Relaxed)
}

fn set_status(status: i32) -> i32 {
    STATUS.store(status, Ordering::Relaxed);
    status
}

fn tokenize(line: &str, scratch: &mut [u8; SCRATCH], ranges: &mut [(usize, usize); MAX_ARGS]) -> Result<usize, &'static str> {
    let bytes = line.as_bytes();
    let mut used = 0;
    let mut count = 0;
    let mut i = 0;
    while i < bytes.len() {
        while i < bytes.len() && (bytes[i] == b' ' || bytes[i] == b'\t') {
            i += 1;
        }
        if i >= bytes.len() {
            break;
        }
        if count == MAX_ARGS {
            return Err("too many arguments");
        }
        let start = used;
        let mut quote = 0u8;
        while i < bytes.len() {
            let b = bytes[i];
            if quote != 0 {
                if b == quote {
                    quote = 0;
                    i += 1;
                    continue;
                }
            } else if b == b'"' || b == b'\'' {
                quote = b;
                i += 1;
                continue;
            } else if b == b' ' || b == b'\t' {
                break;
            }
            if used == SCRATCH {
                return Err("line too long");
            }
            scratch[used] = b;
            used += 1;
            i += 1;
        }
        if quote != 0 {
            return Err("unterminated quote");
        }
        ranges[count] = (start, used);
        count += 1;
    }
    Ok(count)
}

/// Runs one command line and returns its status. An empty line does nothing and keeps the last status.
pub fn exec(line: &str) -> i32 {
    let mut scratch = [0u8; SCRATCH];
    let mut ranges = [(0usize, 0usize); MAX_ARGS];
    let count = match tokenize(line, &mut scratch, &mut ranges) {
        Ok(n) => n,
        Err(message) => {
            kprintln!("shell: {}", message);
            return set_status(1);
        }
    };
    if count == 0 {
        return last_status();
    }
    let mut args: [&str; MAX_ARGS] = [""; MAX_ARGS];
    for i in 0..count {
        let (a, b) = ranges[i];
        args[i] = core::str::from_utf8(&scratch[a..b]).unwrap_or("");
    }
    set_status(dispatch(&args[..count]))
}

const COMMANDS: &[(&str, &str)] = &[
@@COMMANDS@@];

fn dispatch(args: &[&str]) -> i32 {
    match args[0] {
@@ARMS@@        other => {
            kprintln!("shell: {}: command not found", other);
            127
        }
    }
}
@@BUILTINS@@`

const ON_KEY = String.raw`
/// Called by the keyboard driver for every key press and release.
pub fn on_key(event: &crate::keyboard::KeyEvent) {
    use crate::keyboard::Key;
    if !event.pressed {
        return;
    }
    let input = match event.key {
        Key::Enter => Input::Enter,
        Key::Backspace => Input::Backspace,
        Key::Delete => Input::Delete,
        Key::Left => Input::Left,
        Key::Right => Input::Right,
        Key::Up => Input::Up,
        Key::Down => Input::Down,
        Key::Home => Input::Home,
        Key::End => Input::End,
        Key::Char => match event.ch {
            Some(c) if crate::keyboard::ctrl_down() && c.is_ascii_alphabetic() => Input::Ctrl(c.to_ascii_lowercase() as u8),
            Some(c) if c.is_ascii() && !c.is_ascii_control() => Input::Char(c as u8),
            _ => return,
        },
        _ => return,
    };
    push_key(encode(input));
}
`

// Waiting for input. yield_now() masks interrupts for all but a couple of instructions, so a loop of nothing
// but yields would never let the keyboard interrupt in: after a yield the shell halts until the next
// interrupt (with a timer), or spins with interrupts on for a moment (without one).
// Unmask interrupts and sleep the processor until one arrives (the unmask and the sleep must not be separated).
const HALT_UNTIL_INTERRUPT = {
  x86_64: '"sti", "hlt"',
  aarch64: '"msr daifclr, #2", "wfi"',
  riscv64: '"csrsi sstatus, 2", "wfi"',
}

const waitBody = p => {
  let body = ''
  if (p.scheduler) body += '    crate::scheduler::yield_now();\n'
  if (p.interruptsOn && p.hz) body += `    unsafe { core::arch::asm!(${HALT_UNTIL_INTERRUPT[p.arch] ?? HALT_UNTIL_INTERRUPT.x86_64}, options(nomem, nostack)) }\n`
  else if (p.interruptsOn) body += '    for _ in 0..2000 {\n        core::hint::spin_loop();\n    }\n'
  else body += '    core::hint::spin_loop();\n'
  return body
}

// ---- generated builtins ----
const FS_HELPERS = String.raw`
// ---- paths (no heap: fixed buffers) ----

const PATH_MAX: usize = 256;

#[derive(Clone, Copy)]
struct PathBuf {
    buf: [u8; PATH_MAX],
    len: usize,
}

impl PathBuf {
    const fn new() -> Self {
        PathBuf { buf: [0; PATH_MAX], len: 0 }
    }

    fn as_str(&self) -> &str {
        if self.len == 0 {
            "/"
        } else {
            core::str::from_utf8(&self.buf[..self.len]).unwrap_or("/")
        }
    }

    fn push(&mut self, segment: &str) -> bool {
        let n = segment.len();
        if self.len + 1 + n > PATH_MAX {
            return false;
        }
        self.buf[self.len] = b'/';
        self.buf[self.len + 1..self.len + 1 + n].copy_from_slice(segment.as_bytes());
        self.len += 1 + n;
        true
    }

    fn pop(&mut self) {
        while self.len > 0 {
            self.len -= 1;
            if self.buf[self.len] == b'/' {
                break;
            }
        }
    }
}

static mut CWD: PathBuf = PathBuf::new();

fn cwd() -> &'static mut PathBuf {
    unsafe { &mut *addr_of_mut!(CWD) }
}

// An absolute path from an argument: relative to the current directory, with . and .. and doubled / resolved.
fn resolve(arg: &str) -> Result<PathBuf, &'static str> {
    let mut path = PathBuf::new();
    if !arg.starts_with('/') {
        path = *cwd();
    }
    for segment in arg.split('/') {
        match segment {
            "" | "." => {}
            ".." => path.pop(),
            s => {
                if !path.push(s) {
                    return Err("path too long");
                }
            }
        }
    }
    Ok(path)
}

fn put_byte(b: u8) {
    out_bytes(core::slice::from_ref(&b));
}
`

const RS = {
  help: String.raw`
fn cmd_help(_args: &[&str]) -> i32 {
    let mut width = 0;
    for (name, _) in COMMANDS.iter() {
        if name.len() > width {
            width = name.len();
        }
    }
    for (name, text) in COMMANDS.iter() {
        kprint!("{}", name);
        for _ in name.len()..width + 2 {
            kprint!(" ");
        }
        kprintln!("{}", text);
    }
    0
}
`,
  echo: String.raw`
fn cmd_echo(args: &[&str]) -> i32 {
    for (i, word) in args[1..].iter().enumerate() {
        if i > 0 {
            kprint!(" ");
        }
        kprint!("{}", word);
    }
    kprintln!();
    0
}
`,
  clear: (p) => String.raw`
fn cmd_clear(_args: &[&str]) -> i32 {
${p.vga ? '    crate::vga::clear();\n' : ''}    crate::serial::write_str("\x1b[2J\x1b[H");
    0
}
`,
  halt: String.raw`
fn cmd_halt(_args: &[&str]) -> i32 {
    kprintln!("System halted.");
    crate::platform::halt()
}
`,
  shutdown: String.raw`
fn cmd_shutdown(_args: &[&str]) -> i32 {
    kprintln!("Shutting down.");
    crate::platform::exit_qemu(crate::platform::QemuExit::Success);
    crate::platform::halt()
}
`,
  history: String.raw`
fn cmd_history(_args: &[&str]) -> i32 {
    let h = history();
    for i in 0..h.count {
        kprint!("{:>3}  ", i + 1);
        out_bytes(&h.entries[i][..h.lens[i] as usize]);
        kprintln!();
    }
    0
}
`,
  uptime: p => String.raw`
fn cmd_uptime(_args: &[&str]) -> i32 {
    let ms = crate::time::millis();
    kprintln!("up {}.{:03} s ({} ticks at ${p.hz} Hz)", ms / 1000, ms % 1000, crate::time::ticks());
    0
}
`,
  mem: p => String.raw`
fn cmd_mem(_args: &[&str]) -> i32 {
    kprintln!("frames: {} free of {} (4 KiB each)", crate::memory::free_frames(), crate::memory::total_frames());
${p.heap ? '    kprintln!("heap: {} used of {} bytes", crate::heap::used(), crate::heap::size());\n' : ''}    0
}
`,
  pwd: String.raw`
fn cmd_pwd(_args: &[&str]) -> i32 {
    kprintln!("{}", cwd().as_str());
    0
}
`,
  cd: String.raw`
fn cmd_cd(args: &[&str]) -> i32 {
    let target = if args.len() > 1 { args[1] } else { "/" };
    let path = match resolve(target) {
        Ok(p) => p,
        Err(message) => {
            kprintln!("cd: {}: {}", target, message);
            return 1;
        }
    };
    match crate::fs::stat(path.as_str()) {
        Ok(s) if s.kind == crate::fs::Kind::Dir => {
            *cwd() = path;
            0
        }
        Ok(_) => {
            kprintln!("cd: {}: not a directory", target);
            1
        }
        Err(error) => {
            kprintln!("cd: {}: {}", target, error.message());
            1
        }
    }
}
`,
  ls: String.raw`
fn cmd_ls(args: &[&str]) -> i32 {
    let target = if args.len() > 1 { args[1] } else { "." };
    let path = match resolve(target) {
        Ok(p) => p,
        Err(message) => {
            kprintln!("ls: {}: {}", target, message);
            return 1;
        }
    };
    match crate::fs::stat(path.as_str()) {
        Ok(s) if s.kind == crate::fs::Kind::File => {
            kprintln!("{}  {}", target, s.size);
            0
        }
        Ok(_) => {
            let result = crate::fs::list(path.as_str(), &mut |name, kind, size| {
                if kind == crate::fs::Kind::Dir {
                    kprintln!("{}/", name);
                } else {
                    kprintln!("{}  {}", name, size);
                }
            });
            match result {
                Ok(()) => 0,
                Err(error) => {
                    kprintln!("ls: {}: {}", target, error.message());
                    1
                }
            }
        }
        Err(error) => {
            kprintln!("ls: {}: {}", target, error.message());
            1
        }
    }
}
`,
  cat: String.raw`
fn cmd_cat(args: &[&str]) -> i32 {
    if args.len() < 2 {
        kprintln!("usage: cat <file>...");
        return 1;
    }
    let mut status = 0;
    for target in &args[1..] {
        let path = match resolve(target) {
            Ok(p) => p,
            Err(message) => {
                kprintln!("cat: {}: {}", target, message);
                status = 1;
                continue;
            }
        };
        let mut offset = 0;
        let mut buf = [0u8; 128];
        let mut last = b'\n';
        loop {
            match crate::fs::read(path.as_str(), offset, &mut buf) {
                Ok(0) => break,
                Ok(n) => {
                    for &b in &buf[..n] {
                        match b {
                            b'\r' => {}
                            b'\n' | b'\t' | 0x20..=0x7E => {
                                put_byte(b);
                                last = b;
                            }
                            _ => {
                                put_byte(b'.');
                                last = b'.';
                            }
                        }
                    }
                    offset += n;
                }
                Err(error) => {
                    if last != b'\n' {
                        kprintln!();
                    }
                    kprintln!("cat: {}: {}", target, error.message());
                    status = 1;
                    last = b'\n';
                    break;
                }
            }
        }
        if last != b'\n' {
            kprintln!();
        }
    }
    status
}
`,
  mkdir: String.raw`
fn cmd_mkdir(args: &[&str]) -> i32 {
    if args.len() < 2 {
        kprintln!("usage: mkdir <directory>...");
        return 1;
    }
    let mut status = 0;
    for target in &args[1..] {
        let result = match resolve(target) {
            Ok(path) => crate::fs::mkdir(path.as_str()).map_err(|e| e.message()),
            Err(message) => Err(message),
        };
        if let Err(message) = result {
            kprintln!("mkdir: {}: {}", target, message);
            status = 1;
        }
    }
    status
}
`,
  rm: String.raw`
fn cmd_rm(args: &[&str]) -> i32 {
    if args.len() < 2 {
        kprintln!("usage: rm <path>...");
        return 1;
    }
    let mut status = 0;
    for target in &args[1..] {
        let result = match resolve(target) {
            Ok(path) => crate::fs::remove(path.as_str()).map_err(|e| e.message()),
            Err(message) => Err(message),
        };
        if let Err(message) = result {
            kprintln!("rm: {}: {}", target, message);
            status = 1;
        }
    }
    status
}
`,
  touch: String.raw`
fn cmd_touch(args: &[&str]) -> i32 {
    if args.len() < 2 {
        kprintln!("usage: touch <file>...");
        return 1;
    }
    let mut status = 0;
    for target in &args[1..] {
        let result = match resolve(target) {
            Ok(path) => {
                if crate::fs::stat(path.as_str()).is_ok() {
                    Ok(())
                } else {
                    crate::fs::write_file(path.as_str(), b"").map_err(|e| e.message())
                }
            }
            Err(message) => Err(message),
        };
        if let Err(message) = result {
            kprintln!("touch: {}: {}", target, message);
            status = 1;
        }
    }
    status
}
`,
  write_helpers: String.raw`
// The words after the file name, joined with spaces and ended by a newline.
fn text_of(words: &[&str], out: &mut [u8; 256]) -> Option<usize> {
    let mut n = 0;
    for (i, word) in words.iter().enumerate() {
        if i > 0 {
            if n == out.len() {
                return None;
            }
            out[n] = b' ';
            n += 1;
        }
        if n + word.len() > out.len() {
            return None;
        }
        out[n..n + word.len()].copy_from_slice(word.as_bytes());
        n += word.len();
    }
    if n == out.len() {
        return None;
    }
    out[n] = b'\n';
    Some(n + 1)
}

fn write_text(name: &str, args: &[&str], append: bool) -> i32 {
    if args.len() < 3 {
        kprintln!("usage: {} <file> <text...>", name);
        return 1;
    }
    let mut text = [0u8; 256];
    let n = match text_of(&args[2..], &mut text) {
        Some(n) => n,
        None => {
            kprintln!("{}: the text is longer than 255 characters", name);
            return 1;
        }
    };
    let result = match resolve(args[1]) {
        Ok(path) => {
            if append {
                crate::fs::append_file(path.as_str(), &text[..n]).map_err(|e| e.message())
            } else {
                crate::fs::write_file(path.as_str(), &text[..n]).map_err(|e| e.message())
            }
        }
        Err(message) => Err(message),
    };
    match result {
        Ok(()) => 0,
        Err(message) => {
            kprintln!("{}: {}: {}", name, args[1], message);
            1
        }
    }
}

`,
  write: String.raw`
fn cmd_write(args: &[&str]) -> i32 {
    write_text("write", args, false)
}
`,
  append: String.raw`
fn cmd_append(args: &[&str]) -> i32 {
    write_text("append", args, true)
}
`,
  run: p => String.raw`
fn cmd_run(args: &[&str]) -> i32 {
    if args.len() < 2 {
${programList(p.programDocs ?? [])}
        return 0;
    }
    match crate::userland::run(args[1]) {
        Ok(code) => {
            kprintln!("{} exited with {}", args[1], code);
            code as i32
        }
        Err(error) => {
            kprintln!("run: {}: {}", args[1], error);
            1
        }
    }
}
`,
}

const rustString = s => JSON.stringify(s)

// `run` alone lists the programs: one line each once any has a description.
function programList(programs) {
  if (!programs.some(x => x.description)) {
    return `        kprint!("programs:");
        for name in crate::userland::programs() {
            kprint!(" {}", name);
        }
        kprintln!();`
  }
  // control characters are not valid in the list; JSON.stringify escapes only quotes and backslashes after this
  const clean = s => s.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim()
  const lines = programs.map(x => `        kprintln!("  {}", ${rustString(clean(x.description ? `${x.module} - ${x.description}` : x.module))});`)
  return ['        kprintln!("programs:");', ...lines].join('\n')
}

export function shellRs(p) {
  const generated = p.builtins.filter(b => !b.custom).map(b => b.name)
  const uses = n => generated.includes(n)
  let builtins = ''
  if (uses('cd') || uses('ls') || uses('cat') || uses('mkdir') || uses('rm') || uses('touch') || uses('write') || uses('append') || uses('pwd')) builtins += FS_HELPERS
  if (uses('write') || uses('append')) builtins += RS.write_helpers
  for (const b of p.builtins) {
    if (b.custom) continue
    const body = RS[b.name]
    builtins += typeof body === 'function' ? body(p) : body
  }
  const commands = p.builtins.map(b => `    (${rustString(b.name)}, ${rustString(b.custom ? 'defined in your code' : b.text)}),\n`).join('')
  const arms = p.builtins.map(b => `        ${rustString(b.name)} => ${b.call}(args),\n`).join('')
  return fill(SHELL_RS, {
    INPUT_DOC: p.keyboard ? ' and from the PS/2 keyboard driver' : '',
    PROMPT: rustString(p.prompt),
    LINE_MAX: p.lineMax,
    LINE_EDIT: p.lineEdit,
    HISTORY: p.history,
    HISTORY_MAX,
    ON_KEY: p.keyboard ? ON_KEY : '',
    WAIT: waitBody(p),
    POLL: p.keyboard?.model === 'polling' ? '        while crate::keyboard::poll() {}\n' : '',
    COMMANDS: commands,
    ARMS: arms,
    BUILTINS: builtins,
  })
}

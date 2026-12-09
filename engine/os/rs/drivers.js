// x86_64 core drivers for the Rust kernel generator, from os:driver blocks:
//   class keyboard     keyboard.rs  PS/2 keyboard, scancode set 1, US layout, interrupt or polling model
//   class framebuffer  vga.rs       80x25 VGA text console (the plan's framebuffer_console feature)
// The serial driver is in templates.js. Other classes are not generated yet.
import { osNumber } from '../common/units.js'
import { fill } from './templates.js'

export function planDrivers(os) {
  const errors = [], notes = []
  const features = Array.isArray(os.config?.data?.features) ? os.config.data.features : []
  const out = { keyboard: null, vga: null, consoleMirror: false, errors, notes }

  const kbd = os.drivers.filter(d => d.data?.class === 'keyboard')
  if (kbd.length) {
    const d = kbd[0], data = d.data
    if (kbd.length > 1) notes.push(`more than one keyboard driver is declared. Only "${d.name}" is generated.`)
    const interruptsOn = !!os.interrupts
    const model = data.model ?? (interruptsOn ? 'interrupt' : 'polling')
    if (model === 'dma') errors.push(`os:driver:${d.name} model: dma is not supported for a keyboard. Use interrupt or polling.`)
    if (model === 'interrupt' && !interruptsOn) errors.push(`os:driver:${d.name} model: interrupt needs an os:interrupts block (controller: pic). Use model: polling or add one.`)
    const ports = Array.isArray(data.ports) ? data.ports : []
    out.keyboard = {
      name: d.name, model, dataPort: ports[0] ?? 0x60, statusPort: ports[1] ?? 0x64,
      irq: data.irq ?? 1, handler: data.handler ?? null,
    }
    if (data.bus !== undefined && data.bus !== 'platform') notes.push(`os:driver:${d.name} bus: ${data.bus} is ignored. The keyboard is the PS/2 controller.`)
    if (model === 'polling' && data.irq !== undefined) notes.push(`os:driver:${d.name} irq: is ignored with model: polling.`)
  }

  const fb = os.drivers.filter(d => d.data?.class === 'framebuffer')
  if (fb.length) {
    const d = fb[0], data = d.data
    if (fb.length > 1) notes.push(`more than one framebuffer driver is declared. Only "${d.name}" is generated.`)
    let base = 0xB8000
    if (data.mmio?.base !== undefined) {
      const b = osNumber(data.mmio.base)
      if (b === undefined || b >= 1n << 30n) errors.push(`os:driver:${d.name} mmio base must be inside the first GiB.`)
      else base = Number(b)
    }
    out.vga = { name: d.name, base }
    notes.push(`os:driver:${d.name} is generated as an 80x25 VGA text console. A linear framebuffer needs loader support and is not generated yet.`)
    out.consoleMirror = features.includes('framebuffer_console')
  } else if (features.includes('framebuffer_console')) {
    errors.push('os:config features lists framebuffer_console but there is no os:driver of class framebuffer.')
  }
  if (os.boot?.data?.requests?.framebuffer && !fb.length) notes.push('os:boot requests.framebuffer is ignored: no loader mode switch is generated and there is no framebuffer driver.')
  return out
}

// ---- scancode tables (set 1, US layout), built here so no entry can be miscounted ----
function tables() {
  const base = new Array(58).fill(0), shifted = new Array(58).fill(0)
  const set = (from, text, shiftedText) => [...text].forEach((c, i) => {
    base[from + i] = c.charCodeAt(0)
    shifted[from + i] = (shiftedText ?? text.toUpperCase())[i].charCodeAt(0)
  })
  set(0x02, '1234567890', '!@#$%^&*()')
  set(0x0C, '-=', '_+')
  set(0x10, 'qwertyuiop')
  set(0x1A, '[]', '{}')
  set(0x1E, 'asdfghjkl')
  set(0x27, ";'`", ':"~')
  set(0x2B, '\\', '|')
  set(0x2C, 'zxcvbnm')
  set(0x33, ',./', '<>?')
  set(0x37, '*', '*')
  set(0x39, ' ', ' ')
  return { base, shifted }
}
const rustTable = t => t.map(n => `0x${n.toString(16).padStart(2, '0')}`).reduce((rows, v, i) => { (i % 12 === 0 ? rows.push([v]) : rows[rows.length - 1].push(v)); return rows }, []).map(r => `    ${r.join(', ')},`).join('\n')

export const KEYBOARD_RS = String.raw`//! PS/2 keyboard driver (generated from @@DRIVER@@): scancode set 1, US layout, model @@MODEL@@.
//!
//! Characters go into a small queue: read_char() takes the next one. @@HOW@@
//! For every key press and release a KeyEvent is decoded@@HANDLER_DOC@@.

#![allow(dead_code)]

use crate::platform::inb;
use core::ptr::{addr_of, addr_of_mut};
use core::sync::atomic::{AtomicBool, AtomicU64, AtomicUsize, Ordering};

pub const DATA_PORT: u16 = @@DATA@@;
pub const STATUS_PORT: u16 = @@STATUS@@;

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Key {
    Char,
    Escape,
    Backspace,
    Tab,
    Enter,
    Shift,
    Ctrl,
    Alt,
    CapsLock,
    Up,
    Down,
    Left,
    Right,
    Home,
    End,
    PageUp,
    PageDown,
    Insert,
    Delete,
    Function(u8),
    Other,
}

/// One key press or release.
#[derive(Clone, Copy, Debug)]
pub struct KeyEvent {
    pub scancode: u8,
    /// The key came with the 0xE0 prefix (arrows, right ctrl and alt, keypad enter, ...).
    pub extended: bool,
    pub pressed: bool,
    pub key: Key,
    /// The character a press produces with shift and caps lock applied (Enter is '\n', Backspace '\x08').
    pub ch: Option<char>,
}

const BASE: [u8; 58] = [
@@BASE@@
];
const SHIFTED: [u8; 58] = [
@@SHIFTED@@
];

static SHIFT_LEFT: AtomicBool = AtomicBool::new(false);
static SHIFT_RIGHT: AtomicBool = AtomicBool::new(false);
static CTRL: AtomicBool = AtomicBool::new(false);
static ALT: AtomicBool = AtomicBool::new(false);
static CAPS: AtomicBool = AtomicBool::new(false);
static EXTENDED: AtomicBool = AtomicBool::new(false);
static EVENTS: AtomicU64 = AtomicU64::new(0);

const RING: usize = 64;
static mut QUEUE: [u8; RING] = [0; RING];
static HEAD: AtomicUsize = AtomicUsize::new(0);
static TAIL: AtomicUsize = AtomicUsize::new(0);

pub fn shift_down() -> bool {
    SHIFT_LEFT.load(Ordering::Relaxed) || SHIFT_RIGHT.load(Ordering::Relaxed)
}
pub fn ctrl_down() -> bool {
    CTRL.load(Ordering::Relaxed)
}
pub fn alt_down() -> bool {
    ALT.load(Ordering::Relaxed)
}
pub fn caps_lock() -> bool {
    CAPS.load(Ordering::Relaxed)
}
/// Key presses and releases seen so far.
pub fn event_count() -> u64 {
    EVENTS.load(Ordering::Relaxed)
}

/// Empties the controller's output buffer so no stale byte is read as a key.
pub fn init() {
    for _ in 0..16 {
        if unsafe { inb(STATUS_PORT) } & 1 == 0 {
            break;
        }
        unsafe { inb(DATA_PORT) };
    }
}

fn push_char(byte: u8) {
    let head = HEAD.load(Ordering::Relaxed);
    let next = (head + 1) % RING;
    if next == TAIL.load(Ordering::Acquire) {
        return; // full: the newest character is dropped
    }
    unsafe { addr_of_mut!(QUEUE).cast::<u8>().add(head).write(byte) };
    HEAD.store(next, Ordering::Release);
}

/// The next typed character, or None if there is none.
pub fn read_char() -> Option<char> {
    let tail = TAIL.load(Ordering::Relaxed);
    if tail == HEAD.load(Ordering::Acquire) {
        return None;
    }
    let byte = unsafe { addr_of!(QUEUE).cast::<u8>().add(tail).read() };
    TAIL.store((tail + 1) % RING, Ordering::Release);
    Some(byte as char)
}

fn key_for(scancode: u8, extended: bool) -> Key {
    if extended {
        return match scancode {
            0x48 => Key::Up,
            0x50 => Key::Down,
            0x4B => Key::Left,
            0x4D => Key::Right,
            0x47 => Key::Home,
            0x4F => Key::End,
            0x49 => Key::PageUp,
            0x51 => Key::PageDown,
            0x52 => Key::Insert,
            0x53 => Key::Delete,
            0x1D => Key::Ctrl,
            0x38 => Key::Alt,
            0x1C => Key::Enter,
            _ => Key::Other,
        };
    }
    match scancode {
        0x01 => Key::Escape,
        0x0E => Key::Backspace,
        0x0F => Key::Tab,
        0x1C => Key::Enter,
        0x1D => Key::Ctrl,
        0x2A | 0x36 => Key::Shift,
        0x38 => Key::Alt,
        0x3A => Key::CapsLock,
        0x3B..=0x44 => Key::Function(scancode - 0x3A),
        0x57 => Key::Function(11),
        0x58 => Key::Function(12),
        sc if (sc as usize) < BASE.len() && BASE[sc as usize] != 0 => Key::Char,
        _ => Key::Other,
    }
}

fn char_for(key: Key, scancode: u8) -> Option<char> {
    match key {
        Key::Enter => Some('\n'),
        Key::Backspace => Some('\x08'),
        Key::Tab => Some('\t'),
        Key::Escape => Some('\x1b'),
        Key::Char => {
            let plain = BASE[scancode as usize];
            let letter = plain.is_ascii_lowercase();
            let upper = shift_down() ^ (caps_lock() && letter);
            // Letters follow shift xor caps lock. Everything else follows shift only.
            let use_shifted = if letter { upper } else { shift_down() };
            Some((if use_shifted { SHIFTED[scancode as usize] } else { plain }) as char)
        }
        _ => None,
    }
}

/// Decodes one byte from the keyboard controller.
pub fn handle_scancode(code: u8) {
    if code == 0xE0 {
        EXTENDED.store(true, Ordering::Relaxed);
        return;
    }
    if code == 0xE1 {
        return; // the Pause key sends a long sequence that is not decoded
    }
    let extended = EXTENDED.swap(false, Ordering::Relaxed);
    let pressed = code & 0x80 == 0;
    let scancode = code & 0x7F;
    let key = key_for(scancode, extended);
    match key {
        Key::Shift => {
            if scancode == 0x2A {
                SHIFT_LEFT.store(pressed, Ordering::Relaxed);
            } else {
                SHIFT_RIGHT.store(pressed, Ordering::Relaxed);
            }
        }
        Key::Ctrl => CTRL.store(pressed, Ordering::Relaxed),
        Key::Alt => ALT.store(pressed, Ordering::Relaxed),
        Key::CapsLock if pressed => {
            CAPS.fetch_xor(true, Ordering::Relaxed);
        }
        _ => {}
    }
    let ch = if pressed { char_for(key, scancode) } else { None };
    if let Some(c) = ch {
        push_char(c as u8);
    }
    EVENTS.fetch_add(1, Ordering::Relaxed);
    let event = KeyEvent { scancode, extended, pressed, key, ch };
@@CALL@@}

/// Called from the keyboard interrupt (IRQ @@IRQ@@).
pub fn irq() {
    handle_scancode(unsafe { inb(DATA_PORT) });
}

/// Reads and decodes one byte if the controller has one. Returns true if it did. Use this without interrupts.
pub fn poll() -> bool {
    let status = unsafe { inb(STATUS_PORT) };
    if status & 1 == 0 {
        return false;
    }
    let byte = unsafe { inb(DATA_PORT) };
    if status & 0x20 == 0 {
        handle_scancode(byte); // bit 5 marks mouse data, which is read and dropped
    }
    true
}
`

export const VGA_RS = String.raw`//! VGA text console (generated from @@DRIVER@@): 80x25 colour text at @@BASE_HEX@@.
//!
//! vprint! and vprintln! write to the screen. @@MIRROR@@

#![allow(dead_code)]

use crate::platform::{outb, without_interrupts};
use core::fmt;
use core::ptr::{addr_of_mut, read_volatile, write_volatile};

pub const WIDTH: usize = 80;
pub const HEIGHT: usize = 25;
const BUFFER: usize = @@BASE@@;

#[derive(Clone, Copy)]
#[repr(u8)]
pub enum Color {
    Black = 0,
    Blue = 1,
    Green = 2,
    Cyan = 3,
    Red = 4,
    Magenta = 5,
    Brown = 6,
    LightGray = 7,
    DarkGray = 8,
    LightBlue = 9,
    LightGreen = 10,
    LightCyan = 11,
    LightRed = 12,
    Pink = 13,
    Yellow = 14,
    White = 15,
}

struct Console {
    row: usize,
    col: usize,
    attribute: u8,
}

static mut CONSOLE: Console = Console { row: 0, col: 0, attribute: 0x07 };

fn console() -> &'static mut Console {
    unsafe { &mut *addr_of_mut!(CONSOLE) }
}

fn cell(row: usize, col: usize) -> *mut u16 {
    (BUFFER as *mut u16).wrapping_add(row * WIDTH + col)
}

fn blank(attribute: u8) -> u16 {
    (attribute as u16) << 8 | b' ' as u16
}

fn update_cursor(c: &Console) {
    let position = (c.row * WIDTH + c.col) as u16;
    unsafe {
        outb(0x3D4, 0x0F);
        outb(0x3D5, (position & 0xFF) as u8);
        outb(0x3D4, 0x0E);
        outb(0x3D5, (position >> 8) as u8);
    }
}

fn scroll(c: &mut Console) {
    for row in 1..HEIGHT {
        for col in 0..WIDTH {
            unsafe { write_volatile(cell(row - 1, col), read_volatile(cell(row, col))) };
        }
    }
    for col in 0..WIDTH {
        unsafe { write_volatile(cell(HEIGHT - 1, col), blank(c.attribute)) };
    }
}

fn newline(c: &mut Console) {
    c.col = 0;
    if c.row + 1 == HEIGHT {
        scroll(c);
    } else {
        c.row += 1;
    }
}

fn put(c: &mut Console, byte: u8) {
    match byte {
        b'\n' => newline(c),
        b'\r' => c.col = 0,
        0x08 => {
            if c.col > 0 {
                c.col -= 1;
                unsafe { write_volatile(cell(c.row, c.col), blank(c.attribute)) };
            }
        }
        b'\t' => {
            let next = (c.col / 4 + 1) * 4;
            while c.col < next && c.col < WIDTH {
                unsafe { write_volatile(cell(c.row, c.col), blank(c.attribute)) };
                c.col += 1;
            }
            if c.col >= WIDTH {
                newline(c);
            }
        }
        _ => {
            if c.col >= WIDTH {
                newline(c);
            }
            let shown = if (0x20..=0x7E).contains(&byte) { byte } else { 0xFE };
            unsafe { write_volatile(cell(c.row, c.col), (c.attribute as u16) << 8 | shown as u16) };
            c.col += 1;
        }
    }
}

/// Clears the screen and puts the cursor at the top left.
pub fn clear() {
    without_interrupts(|| {
        let c = console();
        for row in 0..HEIGHT {
            for col in 0..WIDTH {
                unsafe { write_volatile(cell(row, col), blank(c.attribute)) };
            }
        }
        c.row = 0;
        c.col = 0;
        update_cursor(c);
    })
}

pub fn init() {
    clear();
}

pub fn set_color(foreground: Color, background: Color) {
    console().attribute = (background as u8) << 4 | foreground as u8;
}

pub fn write_str(text: &str) {
    without_interrupts(|| {
        let c = console();
        for byte in text.bytes() {
            put(c, byte);
        }
        update_cursor(c);
    })
}

/// The attribute byte (background and foreground colour) of one cell.
pub fn attribute_at(row: usize, col: usize) -> u8 {
    (unsafe { read_volatile(cell(row, col)) } >> 8) as u8
}

/// The text of one screen row with trailing spaces removed, copied into out. Returns how many bytes.
pub fn read_row(row: usize, out: &mut [u8; WIDTH]) -> usize {
    let mut length = 0;
    for col in 0..WIDTH {
        let byte = (unsafe { read_volatile(cell(row, col)) } & 0xFF) as u8;
        out[col] = byte;
        if byte != b' ' {
            length = col + 1;
        }
    }
    length
}

struct Writer;

impl fmt::Write for Writer {
    fn write_str(&mut self, text: &str) -> fmt::Result {
        write_str(text);
        Ok(())
    }
}

#[doc(hidden)]
pub fn _print(args: fmt::Arguments) {
    let _ = fmt::Write::write_fmt(&mut Writer, args);
}

#[macro_export]
macro_rules! vprint {
    ($($arg:tt)*) => { $crate::vga::_print(format_args!($($arg)*)) };
}

#[macro_export]
macro_rules! vprintln {
    () => { $crate::vprint!("\n") };
    ($($arg:tt)*) => { $crate::vprint!("{}\n", format_args!($($arg)*)) };
}
`

export function driverFiles(drv) {
  const files = new Map()
  if (drv.keyboard) {
    const k = drv.keyboard
    const { base, shifted } = tables()
    const handler = k.handler ? `crate::${k.handler}` : null
    files.set('src/keyboard.rs', fill(KEYBOARD_RS, {
      DRIVER: `the "${k.name}" driver declaration`, MODEL: k.model,
      HOW: k.model === 'interrupt' ? 'The interrupt handler fills it for you.' : 'Call poll() in a loop to fill it (this driver is declared with model: polling).',
      HANDLER_DOC: handler ? ` and passed to ${k.handler}` : '',
      DATA: `0x${k.dataPort.toString(16).toUpperCase()}`, STATUS: `0x${k.statusPort.toString(16).toUpperCase()}`,
      BASE: rustTable(base), SHIFTED: rustTable(shifted),
      CALL: (drv.shell ? '    crate::shell::on_key(&event);\n' : '') + (handler ? `    ${handler}(&event);\n` : (drv.shell ? '' : '    let _ = event;\n')),
      IRQ: k.irq,
    }))
  }
  if (drv.vga) {
    files.set('src/vga.rs', fill(VGA_RS, {
      DRIVER: `the "${drv.vga.name}" driver declaration`, BASE: `0x${drv.vga.base.toString(16).toUpperCase()}`, BASE_HEX: `0x${drv.vga.base.toString(16).toUpperCase()}`,
      MIRROR: drv.consoleMirror ? 'kprint! and kprintln! are mirrored here too (os:config features: framebuffer_console).' : 'Add framebuffer_console to os:config features to mirror kprint! here as well.',
    }))
  }
  return files
}

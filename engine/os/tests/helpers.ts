// Shared helpers for the step 2 tests: write a tatemono to a temp folder, parse it with the real engine,
// and assemble a small kernel from named blocks.
import * as fs from 'node:fs'
import * as osmod from 'node:os'
import * as path from 'node:path'
import { parseTatemono } from '../common/core/parser'

export const tmpRoot = fs.mkdtempSync(path.join(osmod.tmpdir(), 'pluffy-os-gen-'))

// A test run builds kernels and a compiled copy of core (about 270 MB). Remove it all when the run ends, so
// repeated runs never fill the disk. Set PLUFFY_OS_KEEP_TMP=1 to keep it for inspection.
process.on('exit', () => {
  if (!process.env.PLUFFY_OS_KEEP_TMP) { try { fs.rmSync(tmpRoot, { recursive: true, force: true }) } catch { /* best effort */ } }
})
let counter = 0

export function quiet<T>(fn: () => T): T {
  const log = console.log, err = console.error
  console.log = () => {}
  console.error = () => {}
  try { return fn() } finally { console.log = log; console.error = err }
}

export function writeTatemono(source: string): { dir: string; file: string } {
  const dir = path.join(tmpRoot, `tat${counter++}`)
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, 'core.tsx')
  fs.writeFileSync(file, source)
  return { dir, file }
}

export const META = '/* @arkzen:meta\nname: t\nversion: 1.0.0\ndescription: A test kernel\nauth: false\n*/\n'

export const KERNEL_SOURCE = `use crate::platform::{exit_qemu, halt, QemuExit};

#[no_mangle]
pub extern "C" fn kernel_main() -> ! {
    kprintln!("boot ok");
    exit_qemu(QemuExit::Success);
    halt()
}`

// A kernel the generator can build. A string replaces a block, null removes it, a new key adds one.
export const BASE: Record<string, string> = {
  project: '/* @arkzen:os:project\nname: k\nkind: kernel\narch: [x86_64]\nlanguage: rs\nlicense: MIT\n*/\n',
  target:  '/* @arkzen:os:target:x86_64\ntriple: x86_64-unknown-none\nmachine: q35\n*/\n',
  boot:    '/* @arkzen:os:boot\nfirmware: direct\nloader: custom\n*/\n',
  memory:  '/* @arkzen:os:memory\nphysical: bitmap\n*/\n',
  image:   '/* @arkzen:os:image\nformats: [elf]\n*/\n',
  run:     '/* @arkzen:os:run\nemulator: qemu\nserial: stdio\ndisplay: none\n*/\n',
  test:    '/* @arkzen:os:test:boots\nkind: boot\ntimeout: 20\nexpect: ["boot ok"]\nforbid: ["panic"]\nexit: isa-debug-exit\n*/\n',
  source:  `/* @arkzen:os:source:rs:main\npart: kernel\nentry: true\n*/\n${KERNEL_SOURCE}\n/* @arkzen:os:source:rs:main:end */\n`,
}

export function kernel(changes: Record<string, string | null> = {}): string {
  const blocks = { ...BASE }
  for (const [k, v] of Object.entries(changes)) { if (v === null) delete blocks[k]; else blocks[k] = v }
  return META + Object.values(blocks).join('\n')
}

export const sourceBlock = (lang: string, name: string, header: string, body: string) =>
  `/* @arkzen:os:source:${lang}:${name}\n${header}*/\n${body}\n/* @arkzen:os:source:${lang}:${name}:end */\n`

export function parseOs(source: string) {
  const { file } = writeTatemono(source)
  const parsed = quiet(() => parseTatemono(file))
  return { parsed, os: parsed.os!, meta: parsed.meta, file }
}

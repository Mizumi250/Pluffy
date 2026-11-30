// Boots an image headless, waits for a line on the serial port, takes a real screenshot through QEMU's
// monitor (screendump) and returns the pixels, so a test can check what is drawn and not only what memory holds.
import * as fs from 'node:fs'
import * as net from 'node:net'
import * as path from 'node:path'
import { spawn } from 'node:child_process'
// @ts-ignore: plain JavaScript modules
import { qemuArgs } from '../common/qemu.js'
// @ts-ignore
import { freePort } from '../common/boot-test.js'
import { tmpRoot } from './helpers'

export interface Shot { width: number; height: number; at(x: number, y: number): [number, number, number] }

export async function screenshot(image: string, readyLine: string): Promise<Shot> {
  const port = await freePort()
  const q = qemuArgs({ arch: 'x86_64', run: { serial: 'stdio', machine: 'q35' }, image: { kind: 'kernel', path: image }, monitorPort: port })
  const child = spawn(q.cmd, q.args, { stdio: ['ignore', 'pipe', 'pipe'] })
  try {
    let out = ''
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`the guest never printed "${readyLine}"`)), 20000)
      child.stdout.on('data', d => { out += d; if (out.includes(readyLine)) { clearTimeout(timer); resolve() } })
      child.on('error', reject)
    })
    const file = path.join(tmpRoot, `shot-${port}.ppm`)
    await new Promise<void>((resolve, reject) => {
      const s = net.createConnection({ host: '127.0.0.1', port })
      s.on('error', reject)
      s.on('connect', () => { s.write(`screendump ${file}\n`); setTimeout(() => { s.end(); resolve() }, 800) })
    })
    const buf = fs.readFileSync(file)
    const m = /^P6\s+(\d+)\s+(\d+)\s+255\s/.exec(buf.subarray(0, 40).toString('latin1'))
    if (!m) throw new Error('the screenshot is not a PPM file')
    const width = Number(m[1]), height = Number(m[2]), data = buf.subarray(m[0].length)
    return { width, height, at: (x, y) => { const i = (y * width + x) * 3; return [data[i], data[i + 1], data[i + 2]] } }
  } finally {
    child.kill('SIGKILL')
  }
}

// Counts pixels in a rectangle that satisfy a colour test.
export function count(shot: Shot, x0: number, y0: number, x1: number, y1: number, test: (c: [number, number, number]) => boolean): number {
  let n = 0
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (test(shot.at(x, y))) n++
  return n
}

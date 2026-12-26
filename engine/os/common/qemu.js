// Builds the QEMU command line from os:run (and the target machine), and keeps it safe.
import { isDevicePath, osNumber, MIB } from './units.js'

export const QEMU_BINARY = { x86_64: 'qemu-system-x86_64', aarch64: 'qemu-system-aarch64', riscv64: 'qemu-system-riscv64', x86: 'qemu-system-i386', 'arm-cortex-m': 'qemu-system-arm' }
export const DEFAULT_CPU = { aarch64: 'cortex-a72' }   // the virt machine of aarch64 needs a CPU named
export const DEFAULT_MACHINE = { x86_64: 'q35', aarch64: 'virt', riscv64: 'virt', x86: 'pc' }

// isa-debug-exit: the guest writes a value to port 0xF4 and QEMU exits with (value << 1) | 1.
export const DEBUG_EXIT = { iobase: 0xf4, success: 0x10, failure: 0x11 }
export const EXIT_STATUS = { success: (DEBUG_EXIT.success << 1) | 1, failure: (DEBUG_EXIT.failure << 1) | 1 }  // 33 and 35

const DEVICE_ARG_RE = /(^|[=,:])(\/dev\/|\/proc\/|\/sys\/|\\\\\.\\)/i

// Splits one extra_args entry into arguments (plain whitespace split: no shell is ever involved).
const splitArgs = text => String(text).trim().split(/\s+/).filter(Boolean)

export function qemuArgs({ arch = 'x86_64', run = {}, targetMachine, image, serialFile, display, debugExit = true, pause = false, monitorPort } = {}) {
  const cmd = QEMU_BINARY[arch]
  if (!cmd) throw new Error(`no QEMU system emulator is known for architecture "${arch}"`)
  const args = []

  args.push('-machine', run.machine ?? targetMachine ?? DEFAULT_MACHINE[arch])
  // A microcontroller board has its memory built in: no -cpu and no -m. Semihosting is how the firmware leaves QEMU.
  const mcu = arch === 'arm-cortex-m'
  if (mcu) args.push('-semihosting-config', 'enable=on,target=native')
  else {
    if (run.cpu) args.push('-cpu', String(run.cpu))
    else if (DEFAULT_CPU[arch]) args.push('-cpu', DEFAULT_CPU[arch])
    const ram = run.ram !== undefined ? osNumber(run.ram) : undefined
    args.push('-m', String(ram !== undefined ? (ram + MIB - 1n) / MIB : 128n))
  }
  if (run.cores) args.push('-smp', String(run.cores))

  const shown = display ?? run.display ?? 'none'
  args.push('-display', shown === 'vnc' ? 'vnc=:0' : shown)

  // The monitor is off unless a test has keys to send. It only listens on the loopback interface.
  const monitor = monitorPort ? ['-monitor', `tcp:127.0.0.1:${Number(monitorPort)},server,nowait`] : ['-monitor', 'none']
  const serial = run.serial ?? 'stdio'
  if (serial === 'stdio') args.push('-serial', 'stdio', ...monitor)
  else if (serial === 'file') args.push('-serial', `file:${serialFile ?? 'serial.log'}`, ...monitor)
  else args.push('-serial', 'none')

  if (run.accel === 'tcg') args.push('-accel', 'tcg')
  else if (run.accel === 'kvm') args.push('-accel', 'kvm')

  for (const dev of run.devices ?? []) {
    if (dev === 'serial') continue                     // the serial port is already wired by -serial
    if (dev === 'vga') args.push('-vga', 'std')
    else if (dev === 'nic') args.push('-nic', 'user,model=e1000')
    else args.push('-device', dev)
  }
  if (debugExit && (arch === 'x86_64' || arch === 'x86')) args.push('-device', `isa-debug-exit,iobase=0x${DEBUG_EXIT.iobase.toString(16)},iosize=0x04`)

  args.push('-no-reboot')
  if (run.debug?.gdb) { args.push('-gdb', `tcp::${run.debug.port ?? 1234}`); if (pause) args.push('-S') }

  if (!image) throw new Error('qemuArgs needs an image ({ kind: "kernel" | "cdrom" | "disk", path })')
  if (image.kind === 'cdrom') args.push('-cdrom', image.path, '-boot', 'd')
  else if (image.kind === 'disk') args.push('-drive', `format=raw,file=${image.path}`)
  else if (image.kind === 'esp') args.push('-drive', `if=pflash,format=raw,readonly=on,file=${image.code}`, '-drive', `if=pflash,format=raw,file=${image.vars}`, '-drive', `format=raw,file=fat:rw:${image.path}`)   // UEFI: OVMF firmware and a directory shown as a FAT disk
  else args.push('-kernel', image.path)

  for (const extra of run.extra_args ?? []) args.push(...splitArgs(extra))

  for (const a of args) {
    if (isDevicePath(a) || DEVICE_ARG_RE.test(a)) throw new Error(`refusing QEMU argument "${a}": Pluffy never gives an emulator access to a disk or device path`)
  }
  return { cmd, args }
}

// A copy-pasteable command line for run scripts and the README (not used to spawn anything).
export const shellQuote = a => (/^[A-Za-z0-9_@%+=:,./-]+$/.test(a) ? a : `'${a.replace(/'/g, `'\\''`)}'`)
export const commandLine = ({ cmd, args }) => [cmd, ...args].map(shellQuote).join(' ')

// Key names QEMU's sendkey understands are letters, digits, - and _ (shift-a, ret, caps_lock). Anything else
// is refused so a test's input can never become an arbitrary monitor command.
export const KEY_NAME_RE = /^[A-Za-z0-9_-]{1,32}$/

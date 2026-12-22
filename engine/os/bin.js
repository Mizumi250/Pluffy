#!/usr/bin/env node
// Command line for the OS engine:
//   node engine/os/bin.js check  <tatemono>                          read, validate, plan (no files written)
//   node engine/os/bin.js export <tatemono> [--arch=x86_64] [--id=<project>] [--out=<dir>] [--no-build] [--no-test] [--kdir=<kernel build dir>]
//   node engine/os/bin.js run    <tatemono> [--arch=x86_64] [--id=<project>] [--display=none|gtk|sdl|vnc]
// Output goes to projects/os/<tatemono>/<id>/<arch>/ (gitignored).
import path from 'node:path'
import { readTatemono } from './common/read.js'
import { planRustKernel } from './rs/generate.js'
import { exportOs, runOs } from './export.js'

const [, , command, target, ...rest] = process.argv
const flags = {}
for (const a of rest) {
  const m = /^--([a-z-]+)(?:=(.*))?$/.exec(a)
  if (m) flags[m[1]] = m[2] ?? true
}

const usage = () => {
  console.log('usage: node engine/os/bin.js <check|export|run> <tatemono> [--arch=] [--id=] [--out=] [--no-build] [--no-test] [--display=]')
  process.exit(2)
}
if (!command || !target || !['check', 'export', 'run'].includes(command)) usage()

const icon = s => ({ VERIFIED: 'PASS', PASS: 'PASS', BUILT: 'BUILT', GENERATED: 'GENERATED', UNVERIFIED: 'UNVERIFIED', SKIPPED: 'SKIPPED' }[s] ?? s)

if (command === 'check') {
  const read = await readTatemono(target)
  if (!read.valid) { console.error(`not valid:\n  ${read.errors.join('\n  ')}`); process.exit(1) }
  let bad = 0
  for (const project of read.parsed.os.projects) {
    for (const arch of project.data?.arch ?? ['-']) {
      const plan = planRustKernel({ os: read.parsed.os, meta: read.parsed.meta, project, arch, assetsDir: path.join(path.dirname(read.file), 'assets') })
      console.log(`${project.name ?? 'default'} / ${arch}: ${plan.errors.length ? 'cannot be generated yet' : 'can be generated'}`)
      plan.errors.forEach(e => console.log(`  ERROR ${e}`))
      plan.notes.forEach(n => console.log(`  note  ${n}`))
      if (plan.errors.length) bad++
    }
  }
  process.exit(bad ? 1 : 0)
}

if (command === 'run') {
  const r = await runOs(target, { arch: flags.arch, id: flags.id, display: flags.display, outRoot: flags.out ? path.resolve(flags.out) : undefined })
  if (!r.ok) { console.error(r.errors.join('\n')); process.exit(1) }
  process.exit(r.exitCode ?? 0)
}

const report = await exportOs(target, {
  arch: flags.arch, id: flags.id, outRoot: flags.out ? path.resolve(flags.out) : undefined,
  build: flags['no-build'] ? false : true, test: flags['no-test'] ? false : true, kdir: flags.kdir ? path.resolve(flags.kdir) : undefined,
})
if (report.errors.length && report.projects.length === 0) { console.error(report.errors.join('\n')); process.exit(1) }
for (const p of report.projects) {
  console.log(`\n${report.tatemono} / ${p.id} / ${p.arch}: ${icon(p.status)}`)
  if (p.dir) console.log(`  project: ${path.relative(process.cwd(), p.dir)}`)
  if (p.build) console.log(`  build:   ${p.build.ok ? 'ok' : 'failed'} in ${p.build.seconds}s (${p.build.toolchain})`)
  for (const i of p.images) console.log(`  image:   ${i.file}  (${i.note})`)
  for (const s of p.skipped) console.log(`  skipped: ${s.format} - ${s.reason}`)
  for (const t of p.tests) console.log(`  test:    ${t.name} ${icon(t.status)} - ${t.reason}`)
  for (const n of p.notes) console.log(`  note:    ${n}`)
  for (const e of p.errors) console.log(`  ERROR:   ${e}`)
}
for (const e of report.errors) console.error(e)
process.exit(report.ok ? 0 : 1)

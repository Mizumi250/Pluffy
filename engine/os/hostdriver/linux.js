// kind: driver, host: linux. Writes an out of tree Linux kernel module project: your C sources, a Makefile that
// calls Kbuild, a generated parameter header, a build script and a README. Pluffy builds it only when the kernel's
// build directory (headers and Kbuild) is found, and never loads it: a kernel module runs in ring 0, so loading is
// left to you, in a virtual machine.
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { spawnSync } from 'node:child_process'
import { licenseText } from '../common/license.js'

export const HOST_ARCH = 'host'
const PARAM_TYPES = { int: 'int', uint: 'uint', long: 'long', ulong: 'ulong', short: 'short', ushort: 'ushort', bool: 'bool', charp: 'charp' }
const C_TYPES = { int: 'int', uint: 'unsigned int', long: 'long', ulong: 'unsigned long', short: 'short', ushort: 'unsigned short', bool: 'bool', charp: 'char *' }
const INIT = /\b(module_init|module_platform_driver|module_pci_driver|module_usb_driver|module_i2c_driver|module_spi_driver|module_virtio_driver|builtin_platform_driver|module_driver)\s*\(/
const LICENSE = /MODULE_LICENSE\s*\(\s*"([^"]+)"\s*\)/
const GPL_COMPATIBLE = ['GPL', 'GPL v2', 'GPL and additional rights', 'Dual BSD/GPL', 'Dual MIT/GPL', 'Dual MPL/GPL']
const NOT_YET = { windows: 'a Windows driver needs the Windows Driver Kit, an INF and signing, which are not generated yet', macos: 'a DriverKit extension needs Xcode, entitlements and a Mach-O bundle, which are not generated yet' }

/** Where the kernel's build directory is: an explicit path, PLUFFY_OS_KDIR, or the running kernel's. */
export function findKernelBuild(explicit) {
  const candidates = [explicit, process.env.PLUFFY_OS_KDIR, `/lib/modules/${os.release()}/build`].filter(Boolean)
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'Makefile')) && (fs.existsSync(path.join(dir, 'include')) || fs.existsSync(path.join(dir, 'scripts')) || dir === explicit || dir === process.env.PLUFFY_OS_KDIR)) return { ok: true, dir }
  }
  return { ok: false, tried: candidates }
}

export function planLinuxDriver({ os: tat, meta, project, arch }) {
  const errors = [], notes = []
  const E = m => errors.push(m)
  const p = project.data ?? {}
  if (arch !== HOST_ARCH) E(`a host driver is built for the machine it is built on (arch: ${HOST_ARCH}), found ${arch}.`)
  if (p.host !== 'linux') E(NOT_YET[p.host] ? `host: ${p.host} is not generated yet: ${NOT_YET[p.host]}.` : `host: ${p.host} is not a host Pluffy generates (linux).`)
  if (p.language !== 'c') E(`a Linux kernel module is written in C (language: c, found ${p.language}).`)
  const drivers = tat.drivers ?? []
  if (drivers.length !== 1) E(`a Linux driver project declares exactly one @arkzen:os:driver block (the module); found ${drivers.length}.`)
  const d = drivers[0]
  const data = d?.data ?? {}
  const module = data.module ?? d?.name
  if (module !== undefined && !/^[a-z_][a-z0-9_]*$/.test(String(module))) E(`module name "${module}" must be lowercase letters, digits and _.`)
  const params = []
  if (Array.isArray(data.params)) for (const n of data.params) params.push({ name: String(n), type: 'int' })
  else if (data.params && typeof data.params === 'object') for (const [n, t] of Object.entries(data.params)) params.push({ name: n, type: String(t) })
  for (const pr of params) {
    if (!/^[a-z_][a-z0-9_]*$/.test(pr.name)) E(`module parameter "${pr.name}" must be lowercase letters, digits and _.`)
    if (!PARAM_TYPES[pr.type]) E(`module parameter ${pr.name}: type ${pr.type} is not one of ${Object.keys(PARAM_TYPES).join(', ')}.`)
  }

  const sources = tat.sources.filter(s => s.lang === 'c')
  for (const s of tat.sources) if (s.lang !== 'c') E(`source ${s.lang}:${s.name} is not used: a Linux module is written in C.`)
  if (!sources.length) E('a Linux module needs at least one @arkzen:os:source:c:<name> block.')
  const files = []
  for (const s of sources) {
    const rel = String(s.header?.path ?? `${s.name}.c`).replace(/\\/g, '/')
    if (rel.startsWith('/') || rel.split('/').includes('..') || /^[A-Za-z]:/.test(rel)) { E(`source c:${s.name} path "${rel}" must be a relative path inside the project.`); continue }
    if (!/\.[ch]$/.test(rel)) { E(`source c:${s.name} path "${rel}" must end in .c or .h.`); continue }
    if (!['driver', 'lib'].includes(s.header?.part ?? 'driver')) E(`source c:${s.name} has part: ${s.header?.part}; a module uses part: driver or lib.`)
    files.push({ name: s.name, rel, raw: s.raw, object: rel.endsWith('.c') })
  }
  if (new Set(files.map(f => f.rel)).size !== files.length) E('two sources write the same file.')
  const objects = files.filter(f => f.object)
  if (module && objects.length > 1 && objects.some(f => f.rel === `${module}.c`)) E(`with several C files none may be called ${module}.c, the module's own name. Rename it with path:.`)
  if (module && files.some(f => f.rel === 'Makefile' || f.rel === 'pluffy_params.h' || f.rel.startsWith('.'))) E('a source may not be named Makefile, pluffy_params.h or start with a dot.')
  const all = files.map(f => f.raw).join('\n')
  if (files.length && !INIT.test(all)) E('no module entry point found. Use module_init(...) or a module_*_driver(...) macro in a source.')
  const lic = LICENSE.exec(all)
  if (files.length && !lic) E('no MODULE_LICENSE("...") found. Without it the kernel marks itself tainted and refuses GPL-only symbols.')
  if (lic && !GPL_COMPATIBLE.includes(lic[1])) notes.push(`MODULE_LICENSE("${lic[1]}") is not GPL compatible: the module cannot use GPL-only kernel symbols and taints the kernel when loaded.`)
  if (lic && lic[1] === 'GPL' && p.license && !/^(GPL|LGPL|AGPL)/i.test(p.license)) notes.push(`project license ${p.license} but MODULE_LICENSE("GPL"): the kernel will treat the module as GPL. Use MODULE_LICENSE("Dual MIT/GPL") or similar if the source is also under ${p.license}.`)
  if (params.length) notes.push(`module parameters ${params.map(x => x.name).join(', ')}: include "pluffy_params.h" in your source to declare them.`)
  if (data.class || data.bus) notes.push(`driver class ${data.class ?? '-'} and bus ${data.bus ?? '-'} are recorded in the README only: the module's behaviour is your code.`)
  notes.push('A kernel module runs in ring 0. Pluffy builds it and never loads it: load it only in a virtual machine.')

  const plan = {
    kind: 'driver', host: 'linux', arch, name: p.name, module, params, files, objects,
    version: p.version ?? meta?.version ?? '0.1.0', description: p.description ?? meta?.description ?? '', license: p.license, author: p.author,
    driverClass: data.class, bus: data.bus, moduleLicense: lic?.[1],
  }
  return { errors, notes, plan }
}

function makefile(plan) {
  const m = plan.module
  const single = plan.objects.length === 1 && plan.objects[0].rel === `${m}.c`
  const kbuild = single ? `obj-m := ${m}.o` : `obj-m := ${m}.o\n${m}-objs := ${plan.objects.map(o => o.rel.replace(/\.c$/, '.o')).join(' ')}`
  return `# Generated by Pluffy: an out of tree kernel module (${m}.ko).
ifneq ($(KERNELRELEASE),)
${kbuild}
else
KDIR ?= /lib/modules/$(shell uname -r)/build
all:
\t$(MAKE) -C $(KDIR) M=$(CURDIR) modules
clean:
\t$(MAKE) -C $(KDIR) M=$(CURDIR) clean
.PHONY: all clean
endif
`
}

function paramsHeader(plan) {
  const lines = ['/* Generated by Pluffy from the params of @arkzen:os:driver. Include this in the source that uses them. */', '#ifndef PLUFFY_PARAMS_H', '#define PLUFFY_PARAMS_H', '#include <linux/moduleparam.h>', '']
  for (const p of plan.params) {
    const init = p.type === 'charp' ? 'NULL' : p.type === 'bool' ? 'false' : '0'
    lines.push(`static ${C_TYPES[p.type]} ${p.name} = ${init};`, `module_param(${p.name}, ${PARAM_TYPES[p.type]}, 0444);`, `MODULE_PARM_DESC(${p.name}, "${p.name} (set at load time: insmod ${plan.module}.ko ${p.name}=...)");`, '')
  }
  lines.push('#endif')
  return lines.join('\n') + '\n'
}

export function generateLinuxDriver({ os: tat, meta, project, arch, outDir, year = new Date().getFullYear(), plan: given }) {
  const planned = given ? { errors: [], notes: [], plan: given } : planLinuxDriver({ os: tat, meta, project, arch })
  if (planned.errors.length) return { ok: false, errors: planned.errors, notes: planned.notes, files: [], plan: planned.plan }
  const { plan } = planned
  const notes = [...planned.notes]
  const files = new Map()
  const put = (rel, text, exec = false) => files.set(rel, { text: String(text).replace(/\r\n?/g, '\n'), exec })
  for (const f of plan.files) put(f.rel, f.raw.endsWith('\n') ? f.raw : `${f.raw}\n`)
  put('Makefile', makefile(plan))
  if (plan.params.length) put('pluffy_params.h', paramsHeader(plan))
  put('.gitignore', '*.ko\n*.o\n*.mod\n*.mod.c\n.*.cmd\nModule.symvers\nmodules.order\n.tmp_versions/\n')
  put('build.sh', `#!/bin/sh
# Builds ${plan.module}.ko against a kernel build directory (headers and Kbuild). Needs gcc, make and the kernel headers:
#   Debian or Ubuntu: apt install build-essential linux-headers-$(uname -r)
#   KDIR=/path/to/kernel/build ./build.sh   (default: /lib/modules/$(uname -r)/build)
set -eu
cd "$(dirname "$0")"
make KDIR="\${KDIR:-/lib/modules/$(uname -r)/build}"
ls -l ${plan.module}.ko
`, true)
  put('README.md', `# ${plan.name}

${plan.description || `The Linux kernel module ${plan.module}.`}

Generated by Pluffy. Module: **${plan.module}.ko**${plan.driverClass ? `, class ${plan.driverClass}` : ''}${plan.bus ? `, bus ${plan.bus}` : ''}. MODULE_LICENSE: ${plan.moduleLicense}.

## Build

\`\`\`
./build.sh
\`\`\`

This needs gcc, make and the headers of the kernel you will load it into (\`KDIR\`).

## Try it (in a virtual machine only)

A kernel module runs with full kernel privileges: a bug can crash or corrupt the machine. Pluffy never loads it. Load it inside a virtual machine, not on your own computer:

\`\`\`
sudo insmod ${plan.module}.ko${plan.params.length ? ` ${plan.params[0].name}=1` : ''}
sudo dmesg | tail
sudo rmmod ${plan.module}
\`\`\`
${plan.params.length ? `\nParameters: ${plan.params.map(p => `\`${p.name}\` (${p.type})`).join(', ')}. They are declared in \`pluffy_params.h\`.\n` : ''}`)
  const lic = plan.license ? licenseText(plan.license, { year, holder: plan.author ?? plan.name }) : null
  if (lic) {
    put('LICENSE', lic.text)
    if (!lic.complete) notes.push(`LICENSE only names ${plan.license} and links its text. Add the full license text before publishing.`)
  }
  if (outDir) {
    for (const [rel, { text, exec }] of files) {
      const dest = path.join(outDir, rel)
      fs.mkdirSync(path.dirname(dest), { recursive: true })
      fs.writeFileSync(dest, text)
      if (exec) { try { fs.chmodSync(dest, 0o755) } catch { /* not supported on this file system */ } }
    }
  }
  return { ok: true, errors: [], notes, files: [...files.keys()].sort(), contents: files, plan }
}

/** make against the kernel build directory. Returns { ok, command, output, artifact, durationMs }. */
export function buildModule({ projectDir, kdir, module }) {
  const started = Date.now()
  const r = spawnSync('make', [`KDIR=${kdir}`], { cwd: projectDir, encoding: 'utf-8', timeout: 600000 })
  const artifact = path.join(projectDir, `${module}.ko`)
  const ok = r.status === 0 && fs.existsSync(artifact)
  return { ok, command: `make KDIR=${kdir}`, output: `${r.stdout ?? ''}${r.stderr ?? ''}`.slice(-4000), error: r.error?.message, artifact, durationMs: Date.now() - started }
}


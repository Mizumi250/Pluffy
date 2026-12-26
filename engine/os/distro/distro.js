// kind: distro. Writes the configuration of an image builder from the os:distro block: Buildroot (an external
// tree with a defconfig), debootstrap (a build script) and NixOS (a configuration.nix). Pluffy never runs the
// builder. The full build needs the builder on a Linux host and can take hours, so what is checked here is the
// generated configuration only: the defconfig and scripts are parsed, shell scripts are syntax checked with
// `bash -n`, and configuration.nix is parsed with `nix-instantiate --parse` when Nix is installed.
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import * as yaml from 'js-yaml'
import { licenseText } from '../common/license.js'
import { alpineFiles, alpineProfile } from './alpine.js'
import { yoctoFiles } from './yocto.js'

export const DISTRO_ARCHES = ['x86_64', 'aarch64', 'riscv64']
export const GENERATED_BUILDERS = ['buildroot', 'debootstrap', 'nixos', 'alpine', 'yocto']
const NOT_YET = {}
const ALPINE_RELEASE = /^(edge|v\d+\.\d+)$/
const YOCTO_BRANCH = /^[a-z][a-z0-9._-]*$/
const NAME = /^[a-z0-9][a-z0-9_-]*$/
const SUITE = /^[a-z][a-z0-9-]*$/
const SERVICE = /^[a-z0-9][a-z0-9_.@-]*$/

/** What each architecture needs in Buildroot and in QEMU. */
const BR_ARCH = {
  x86_64: { sym: ['BR2_x86_64=y', 'BR2_x86_corei7=y'], kernelImage: ['BR2_LINUX_KERNEL_BZIMAGE=y'], image: 'bzImage', qemu: 'qemu-system-x86_64', machine: ['-M', 'pc'], console: 'ttyS0', disk: 'virtio-blk-pci',
    fragment: ['CONFIG_VIRTIO_PCI=y', 'CONFIG_VIRTIO_BLK=y', 'CONFIG_SERIAL_8250=y', 'CONFIG_SERIAL_8250_CONSOLE=y'] },
  aarch64: { sym: ['BR2_aarch64=y', 'BR2_cortex_a57=y'], kernelImage: ['BR2_LINUX_KERNEL_IMAGE=y'], image: 'Image', qemu: 'qemu-system-aarch64', machine: ['-M', 'virt', '-cpu', 'cortex-a57'], console: 'ttyAMA0', disk: 'virtio-blk-device',
    fragment: ['CONFIG_VIRTIO_MMIO=y', 'CONFIG_VIRTIO_BLK=y', 'CONFIG_SERIAL_AMBA_PL011=y', 'CONFIG_SERIAL_AMBA_PL011_CONSOLE=y'] },
  riscv64: { sym: ['BR2_riscv=y', 'BR2_RISCV_64=y'], kernelImage: ['BR2_LINUX_KERNEL_IMAGE=y'], image: 'Image', qemu: 'qemu-system-riscv64', machine: ['-M', 'virt'], console: 'ttyS0', disk: 'virtio-blk-device',
    fragment: ['CONFIG_VIRTIO_MMIO=y', 'CONFIG_VIRTIO_BLK=y', 'CONFIG_SERIAL_8250=y', 'CONFIG_SERIAL_8250_CONSOLE=y', 'CONFIG_SERIAL_OF_PLATFORM=y'] },
}
const DEB_ARCH = { x86_64: { deb: 'amd64', kernel: 'linux-image-amd64' }, aarch64: { deb: 'arm64', kernel: 'linux-image-arm64' }, riscv64: { deb: 'riscv64', kernel: 'linux-image-riscv64' } }
const NIX_SYSTEM = { x86_64: 'x86_64-linux', aarch64: 'aarch64-linux', riscv64: 'riscv64-linux' }
// what systemd needs from the kernel (Buildroot's documentation lists these)
const SYSTEMD_KERNEL = ['CONFIG_CGROUPS=y', 'CONFIG_INOTIFY_USER=y', 'CONFIG_SIGNALFD=y', 'CONFIG_TIMERFD=y', 'CONFIG_EPOLL=y', 'CONFIG_FHANDLE=y', 'CONFIG_TMPFS=y', 'CONFIG_TMPFS_POSIX_ACL=y', 'CONFIG_TMPFS_XATTR=y', 'CONFIG_SECCOMP=y', 'CONFIG_AUTOFS_FS=y']
const BUILDROOT_INIT = { busybox: 'BR2_INIT_BUSYBOX=y', systemd: 'BR2_INIT_SYSTEMD=y', openrc: 'BR2_INIT_OPENRC=y' }

const sh = s => `'${String(s).replace(/'/g, `'\\''`)}'`
const upper = n => n.toUpperCase().replace(/-/g, '_')

function listFiles(root, rel) {
  const base = path.join(root, rel)
  if (!fs.existsSync(base)) return null
  const st = fs.statSync(base)
  if (st.isFile()) return [rel]
  const out = []
  for (const e of fs.readdirSync(base, { withFileTypes: true })) {
    if (e.isSymbolicLink()) continue
    const r = path.posix.join(rel.split(path.sep).join('/'), e.name)
    if (e.isDirectory()) out.push(...(listFiles(root, r) ?? []))
    else if (e.isFile()) out.push(r)
  }
  return out
}

export function planDistro({ os, meta, project, arch, assetsDir }) {
  const errors = [], notes = []
  const E = m => errors.push(m)
  const p = project.data ?? {}
  const d = os.distro?.data ?? {}
  if (!os.distro) E('kind: distro needs an @arkzen:os:distro block.')
  const builder = d.builder
  if (builder !== undefined && !GENERATED_BUILDERS.includes(builder)) {
    E(NOT_YET[builder] ? `os:distro builder: ${builder} is not generated yet: ${NOT_YET[builder]}. Generated: ${GENERATED_BUILDERS.join(', ')}.` : `os:distro builder: ${builder} is not one Pluffy writes configuration for (${GENERATED_BUILDERS.join(', ')}).`)
  }
  if (!DISTRO_ARCHES.includes(arch)) E(`kind: distro is generated for ${DISTRO_ARCHES.join(', ')} (found ${arch}).`)
  const name = String(p.name ?? 'distro')
  if (!NAME.test(name)) E(`project name "${name}" must be lowercase letters, digits, - and _ to name a configuration.`)

  const init = d.init ?? (builder === 'buildroot' || builder === 'yocto' ? 'busybox' : builder === 'alpine' ? 'openrc' : 'systemd')
  if (builder === 'buildroot' && !BUILDROOT_INIT[init]) E(`os:distro init: ${init} is not generated for Buildroot (busybox, systemd and openrc are).`)
  if (builder === 'yocto' && !['busybox', 'systemd'].includes(init)) E(`os:distro init: ${init} is not generated for Yocto (busybox, which is Poky's sysvinit with BusyBox, and systemd are).`)
  if (builder === 'alpine' && init !== 'openrc') E(`os:distro init: ${init} is not generated for Alpine, which uses OpenRC.`)
  if ((builder === 'debootstrap' || builder === 'nixos') && init !== 'systemd') E(`os:distro init: ${init} is not generated for ${builder}, which uses systemd.`)

  const packages = Array.isArray(d.packages) ? d.packages.map(String) : []
  for (const pkg of packages) {
    if (builder === 'buildroot' && !/^[a-z0-9][a-z0-9_-]*$/.test(pkg)) E(`os:distro package "${pkg}" is not a Buildroot package name (lowercase letters, digits, - and _).`)
    if (builder === 'debootstrap' && !/^[a-z0-9][a-z0-9+.-]+$/.test(pkg)) E(`os:distro package "${pkg}" is not a Debian package name.`)
    if (builder === 'nixos' && !/^[A-Za-z_][A-Za-z0-9_'.-]*$/.test(pkg)) E(`os:distro package "${pkg}" is not a nixpkgs attribute name.`)
    if (builder === 'alpine' && !/^[a-z0-9][a-z0-9+._-]*$/.test(pkg)) E(`os:distro package "${pkg}" is not an Alpine package name.`)
    if (builder === 'yocto' && !/^[a-z0-9][a-z0-9+._-]*$/.test(pkg)) E(`os:distro package "${pkg}" is not a Yocto recipe or package name.`)
  }
  const services = Array.isArray(d.services) ? d.services.map(String) : []
  for (const s of services) if (!SERVICE.test(s)) E(`os:distro service "${s}" is not a valid service name.`)
  const users = (Array.isArray(d.users) ? d.users : []).map(u => (typeof u === 'string' ? u : u?.name)).filter(Boolean)
  const hostname = d.hostname ?? name
  const locale = d.locale

  // files from assets/ : the overlay is copied into the image, kernel fragments go to the kernel build
  const overlay = [], fragments = []
  const assetFiles = (list, kind, into) => {
    for (const item of list ?? []) {
      const rel = String(item).replace(/^assets[\\/]/, '').replace(/\\/g, '/')
      const files = assetsDir ? listFiles(assetsDir, rel) : null
      if (!files || !files.length) { E(`os:distro ${kind}: "${item}" was not found under assets/.`); continue }
      for (const f of files) into.push({ from: path.join(assetsDir, f), rel: f })
    }
  }
  assetFiles(d.overlay, 'overlay', overlay)
  if ((d.kernel_fragments ?? []).length && builder !== 'buildroot') E(`os:distro kernel_fragments apply to Buildroot, which builds its own kernel. ${builder} uses a ready made kernel.`)
  assetFiles(d.kernel_fragments, 'kernel_fragments', fragments)
  for (const o of overlay) if (/\.(pem|key|p12|pfx)$|(^|\/)(id_rsa|id_ed25519|shadow|passwd)$/.test(o.rel)) E(`overlay file ${o.rel} looks like a secret or an account database. Accounts are declared by name only and carry no passwords or keys.`)
  if (builder === 'yocto' && (d.overlay ?? []).length) E('os:distro overlay is not generated for yocto: files belong in a layer recipe, which Pluffy does not write.')
  if (builder === 'nixos' && (d.overlay ?? []).length) E('os:distro overlay is not generated for nixos: a NixOS system is described by its configuration, not by files copied over it.')

  const formats = os.image?.data?.formats ?? [builder === 'alpine' ? 'iso' : 'raw']
  const supported = builder === 'buildroot' ? ['raw', 'initramfs', 'iso'] : builder === 'nixos' ? ['raw', 'iso'] : builder === 'alpine' ? ['iso'] : ['raw']
  for (const f of formats) if (!supported.includes(f)) E(`os:image format ${f} is not generated for ${builder} (${supported.join(', ')}).`)
  if (formats.includes('iso') && (builder === 'buildroot' || builder === 'nixos') && arch !== 'x86_64') E(`os:image format iso is generated for x86_64 only with ${builder} (found ${arch}).`)
  if (builder === 'alpine' && d.base !== undefined && !ALPINE_RELEASE.test(String(d.base))) E(`os:distro base: "${d.base}" must be an Alpine release such as v3.21, or edge.`)
  if (builder === 'yocto' && d.base !== undefined && !YOCTO_BRANCH.test(String(d.base))) E(`os:distro base: "${d.base}" must be a poky branch name such as scarthgap.`)
  if (formats.includes('iso') && builder === 'buildroot') notes.push('The ISO needs GRUB2 built by Buildroot; Pluffy did not build it, so whether the ISO boots is not known.')
  if (builder === 'yocto' && services.length) notes.push(`services ${services.join(', ')}: Yocto enables a service in its recipe, so the list is recorded in docs/services.txt only.`)
  if (formats.includes('initramfs') && builder === 'buildroot' && users.length) notes.push('The initramfs image holds the same accounts, still locked.')

  if (builder === 'buildroot' && locale) notes.push('os:distro locale is not applied to Buildroot images (they use the C locale); it is ignored.')
  if (builder === 'buildroot' && services.length && init === 'busybox') notes.push(`services ${services.join(', ')}: BusyBox init starts what a package installs as /etc/init.d/S* on its own, so the list is recorded in docs/services.txt only.`)
  if (!users.length) notes.push('No accounts are declared, so only root exists, and its password is empty or locked as the builder decides. Declare an account in os:distro users.')
  if (users.length) notes.push(`Accounts ${users.join(', ')} are created locked (no password). Set one after the first boot.`)
  if (builder === 'buildroot') notes.push('Package names are not checked against Buildroot here: build.sh stops if a requested package did not survive olddefconfig (unknown name, or its dependencies are not met).')
  notes.push('Configuration only: Pluffy did not run the builder. The full build needs it on a Linux host and can take hours.')

  const plan = {
    name, arch, builder, init, hostname, locale, packages, services, users, base: d.base, formats, overlay, fragments,
    version: p.version ?? meta?.version ?? '0.1.0', description: p.description ?? meta?.description ?? '', license: p.license, author: p.author,
  }
  if (builder === 'debootstrap' && d.base !== undefined && !SUITE.test(String(d.base))) E(`os:distro base: "${d.base}" must be a Debian suite name such as bookworm or stable.`)
  return { errors, notes, plan }
}

// ---------- Buildroot ----------
function buildrootDefconfig(plan) {
  const a = BR_ARCH[plan.arch]
  const L = ['# Generated by Pluffy. Run build.sh; this file is read by Buildroot as a defconfig.', ...a.sym, ...a.kernelImage]
  // systemd needs glibc in Buildroot (it is dropped with musl); BusyBox and OpenRC images stay small with musl
  L.push(plan.init === 'systemd' ? 'BR2_TOOLCHAIN_BUILDROOT_GLIBC=y' : 'BR2_TOOLCHAIN_BUILDROOT_MUSL=y')
  L.push(BUILDROOT_INIT[plan.init])
  L.push(`BR2_TARGET_GENERIC_HOSTNAME="${plan.hostname}"`, `BR2_TARGET_GENERIC_ISSUE="${plan.hostname}"`)
  L.push('BR2_SYSTEM_DHCP="eth0"')
  L.push('BR2_LINUX_KERNEL=y', 'BR2_LINUX_KERNEL_USE_ARCH_DEFAULT_CONFIG=y')
  L.push(`BR2_LINUX_KERNEL_CONFIG_FRAGMENT_FILES="$(BR2_EXTERNAL_PLUFFY_PATH)/board/${plan.name}/linux-fragments/pluffy-qemu.config${plan.fragments.map(f => ` $(BR2_EXTERNAL_PLUFFY_PATH)/board/${plan.name}/linux-fragments/${path.posix.basename(f.rel)}`).join('')}"`)
  if (plan.formats.includes('raw')) L.push('BR2_TARGET_ROOTFS_EXT2=y', 'BR2_TARGET_ROOTFS_EXT2_4=y', 'BR2_TARGET_ROOTFS_EXT2_SIZE="256M"')
  if (plan.formats.includes('initramfs') || plan.formats.includes('iso')) L.push('BR2_TARGET_ROOTFS_CPIO=y', 'BR2_TARGET_ROOTFS_CPIO_GZIP=y')
  if (plan.formats.includes('iso')) L.push('BR2_TARGET_GRUB2=y', 'BR2_TARGET_GRUB2_I386_PC=y', 'BR2_TARGET_ROOTFS_ISO9660=y', 'BR2_TARGET_ROOTFS_ISO9660_INITRD=y')
  L.push(`BR2_ROOTFS_OVERLAY="$(BR2_EXTERNAL_PLUFFY_PATH)/board/${plan.name}/overlay"`)
  L.push(`BR2_ROOTFS_USERS_TABLES="$(BR2_EXTERNAL_PLUFFY_PATH)/board/${plan.name}/users.txt"`)
  L.push(`BR2_ROOTFS_POST_BUILD_SCRIPT="$(BR2_EXTERNAL_PLUFFY_PATH)/board/${plan.name}/post-build.sh"`)
  for (const pkg of plan.packages) L.push(`BR2_PACKAGE_${upper(pkg)}=y`)
  return L.filter(Boolean).join('\n') + '\n'
}

function buildrootFiles(plan, put, put_asset) {
  const a = BR_ARCH[plan.arch]
  const cfg = `${plan.name}_${plan.arch}_defconfig`
  put('buildroot/external.desc', `name: PLUFFY\ndesc: ${plan.name}, generated by Pluffy\n`)
  put('buildroot/external.mk', '# Packages of this external tree would be listed here. There are none.\n')
  put('buildroot/Config.in', '# Menus of this external tree would be listed here. There are none.\n')
  put(`buildroot/configs/${cfg}`, buildrootDefconfig(plan))
  put(`buildroot/board/${plan.name}/linux-fragments/pluffy-qemu.config`, `# Generated: what the kernel needs to boot on QEMU (${plan.arch}) from a virtio disk with a serial console.\n${[...a.fragment, 'CONFIG_DEVTMPFS=y', 'CONFIG_DEVTMPFS_MOUNT=y', 'CONFIG_EXT4_FS=y', ...(plan.init === 'systemd' ? SYSTEMD_KERNEL : [])].join('\n')}\n`)
  for (const f of plan.fragments) put_asset(`buildroot/board/${plan.name}/linux-fragments/${path.posix.basename(f.rel)}`, f.from)
  for (const o of plan.overlay) put_asset(`buildroot/board/${plan.name}/overlay/${o.rel}`, o.from)
  if (!plan.overlay.length) put(`buildroot/board/${plan.name}/overlay/.gitkeep`, '')
  // names only, a locked password (*): <username> <uid> <group> <gid> <password> <home> <shell> <groups> <comment>
  put(`buildroot/board/${plan.name}/users.txt`, `${plan.users.length ? plan.users.map(u => `${u} -1 ${u} -1 * /home/${u} /bin/sh - ${u}`).join('\n') : '# no accounts declared'}\n`)
  const enable = plan.init === 'systemd'
    ? plan.services.map(s => `mkdir -p "$TARGET_DIR/etc/systemd/system/multi-user.target.wants"\nln -sf /usr/lib/systemd/system/${s.replace(/\.service$/, '')}.service "$TARGET_DIR/etc/systemd/system/multi-user.target.wants/${s.replace(/\.service$/, '')}.service"`).join('\n')
    : plan.init === 'openrc'
      ? plan.services.map(s => `mkdir -p "$TARGET_DIR/etc/runlevels/default"\nln -sf /etc/init.d/${s} "$TARGET_DIR/etc/runlevels/default/${s}"`).join('\n')
      : ''
  put(`buildroot/board/${plan.name}/post-build.sh`, `#!/bin/sh\n# Generated: runs after the root file system is assembled. $TARGET_DIR is the image root.\nset -eu\nTARGET_DIR="$1"\n${enable || ':'}\n`, true)
  put('buildroot/docs/services.txt', `${plan.services.length ? plan.services.join('\n') : '(none)'}\n`)
  const want = plan.packages.map(p => `BR2_PACKAGE_${upper(p)}`)
  put('buildroot/build.sh', `#!/bin/sh
# Builds the image with Buildroot. Buildroot is not part of this project: give the path of a checkout (https://buildroot.org).
#   BUILDROOT_DIR=~/buildroot ./build.sh
set -eu
cd "$(dirname "$0")"
: "\${BUILDROOT_DIR:?set BUILDROOT_DIR to a Buildroot checkout}"
HERE="$(pwd)"
make -C "$BUILDROOT_DIR" O="$HERE/output" BR2_EXTERNAL="$HERE" ${cfg}
make -C "$BUILDROOT_DIR" O="$HERE/output" BR2_EXTERNAL="$HERE" olddefconfig
# a package that is not in this Buildroot, or whose dependencies are not met, is dropped by olddefconfig: stop if so
for sym in ${want.join(' ') || ':'}; do
  [ "$sym" = ":" ] && continue
  grep -q "^$sym=y" "$HERE/output/.config" || { echo "$sym was dropped: no such package in this Buildroot, or its dependencies are not met" >&2; exit 1; }
done
make -C "$BUILDROOT_DIR" O="$HERE/output" BR2_EXTERNAL="$HERE"
echo "Images are in $HERE/output/images"
`, true)
  const viaDisk = plan.formats.includes('raw')
  const boot = viaDisk
    ? `-append "root=/dev/vda rw console=${a.console}" -drive file=output/images/rootfs.ext2,if=none,format=raw,id=hd0 -device ${a.disk},drive=hd0`
    : `-initrd output/images/rootfs.cpio.gz -append "console=${a.console}"`
  put('buildroot/run.sh', `#!/bin/sh
# Runs the built image in QEMU (${viaDisk ? 'from the ext4 disk image' : 'kernel and initramfs, no disk'}). The serial console is this terminal; stop with Ctrl-A then X.${plan.formats.includes('iso') ? '\n# The ISO itself: qemu-system-x86_64 -M pc -m 512 -cdrom output/images/rootfs.iso9660' : ''}
set -eu
cd "$(dirname "$0")"
exec ${a.qemu} ${a.machine.join(' ')} -m 512 -nographic -kernel output/images/${a.image} ${boot} -nic user,model=virtio-net-pci
`, true)
  put('buildroot/README.md', readme(plan, 'Buildroot', `1. Get Buildroot (a checkout of https://buildroot.org).\n2. \`BUILDROOT_DIR=<checkout> ./build.sh\` (the first build downloads and compiles a toolchain, the kernel and the packages, and can take a long time).\n3. \`./run.sh\` boots the result in QEMU.`))
}

// ---------- debootstrap ----------
function debootstrapFiles(plan, put, put_asset) {
  const d = DEB_ARCH[plan.arch]
  const suite = plan.base ?? 'stable'
  const include = [...new Set([d.kernel, 'systemd', 'systemd-sysv', 'udev', 'ifupdown', 'isc-dhcp-client', ...plan.packages])]
  for (const o of plan.overlay) put_asset(`debootstrap/overlay/${o.rel}`, o.from)
  const inRoot = [
    `echo ${sh(plan.hostname)} > "$ROOT/etc/hostname"`,
    ...plan.users.map(u => `chroot "$ROOT" useradd --create-home --shell /bin/bash --password '*' ${sh(u)} 2>/dev/null || true`),
    ...plan.services.map(s => `chroot "$ROOT" systemctl enable ${sh(s)}`),
    ...(plan.locale ? [`echo ${sh(`${plan.locale} UTF-8`)} > "$ROOT/etc/locale.gen"`, `chroot "$ROOT" sh -c 'command -v locale-gen >/dev/null && locale-gen || true'`, `echo ${sh(`LANG=${plan.locale}`)} > "$ROOT/etc/default/locale"`] : []),
  ]
  put('debootstrap/build.sh', `#!/bin/sh
# Builds a ${suite} root file system with debootstrap and writes an ext4 image. Needs root (or fakeroot), debootstrap and e2fsprogs.
#   sudo ./build.sh
set -eu
cd "$(dirname "$0")"
MIRROR="\${MIRROR:-http://deb.debian.org/debian}"
ROOT="$(pwd)/rootfs"
command -v debootstrap >/dev/null || { echo "debootstrap is not installed" >&2; exit 1; }
rm -rf "$ROOT" output
mkdir -p output
debootstrap --arch=${d.deb} --variant=minbase --include=${include.join(',')} ${suite} "$ROOT" "$MIRROR"
${inRoot.join('\n')}
[ -d overlay ] && cp -a overlay/. "$ROOT/"
cp "$ROOT"/boot/vmlinuz-* output/vmlinuz
cp "$ROOT"/boot/initrd.img-* output/initrd.img
mkfs.ext4 -q -d "$ROOT" output/rootfs.ext4 1G
echo "Image: output/rootfs.ext4 (kernel output/vmlinuz, initrd output/initrd.img)"
`, true)
  const a = BR_ARCH[plan.arch]
  put('debootstrap/run.sh', `#!/bin/sh
# Boots the image in QEMU with the kernel and initrd that debootstrap installed. Stop with Ctrl-A then X.
set -eu
cd "$(dirname "$0")"
exec ${a.qemu} ${a.machine.join(' ')} -m 1024 -nographic -kernel output/vmlinuz -initrd output/initrd.img -append "root=/dev/vda rw console=${a.console}" -drive file=output/rootfs.ext4,if=none,format=raw,id=hd0 -device ${a.disk},drive=hd0 -nic user,model=virtio-net-pci
`, true)
  put('debootstrap/README.md', readme(plan, 'debootstrap', '1. `sudo ./build.sh` (downloads Debian packages).\n2. `./run.sh` boots the result in QEMU.'))
}

// ---------- NixOS ----------
const nixStr = s => `"${String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\$\{/g, '\\${')}"`
function nixosFiles(plan, put) {
  const L = ['# Generated by Pluffy.', '{ config, pkgs, ... }:', '{', `  networking.hostName = ${nixStr(plan.hostname)};`, '  system.stateVersion = "24.11";']
  if (plan.locale) L.push(`  i18n.defaultLocale = ${nixStr(plan.locale)};`)
  for (const u of plan.users) L.push(`  users.users.${nixStr(u)} = { isNormalUser = true; };`)
  if (plan.packages.length) L.push(`  environment.systemPackages = with pkgs; [ ${plan.packages.join(' ')} ];`)
  for (const s of plan.services) L.push(`  services.${s.split('.').map(nixStr).join('.')}.enable = true;`)
  L.push('}')
  put('nixos/configuration.nix', L.join('\n') + '\n')
  const wantVm = plan.formats.includes('raw'), wantIso = plan.formats.includes('iso')
  if (wantIso) put('nixos/iso.nix', `# Generated by Pluffy: this system as a bootable installer style ISO (x86_64).
{ config, pkgs, lib, ... }:
{
  imports = [
    <nixpkgs/nixos/modules/installer/cd-dvd/installation-cd-minimal.nix>
    ./configuration.nix
  ];
  isoImage.isoName = ${nixStr(`${plan.name}.iso`)};
}
`)
  put('nixos/build.sh', `#!/bin/sh
# Builds this system with Nix (https://nixos.org): ${[wantVm && 'a QEMU virtual machine', wantIso && 'an ISO'].filter(Boolean).join(' and ')}. The system is ${NIX_SYSTEM[plan.arch]}.
set -eu
cd "$(dirname "$0")"
command -v nix-build >/dev/null || { echo "Nix is not installed" >&2; exit 1; }
${wantVm ? `nix-build '<nixpkgs/nixos>' -A vm -I nixos-config=./configuration.nix -o result\necho "Run it with ./result/bin/run-*-vm"` : ''}
${wantIso ? `nix-build '<nixpkgs/nixos>' -A config.system.build.isoImage -I nixos-config=./iso.nix -o result-iso\necho "ISO: $(ls result-iso/iso/*.iso)"` : ''}
`, true)
  put('nixos/README.md', readme(plan, 'NixOS', [wantVm && '1. `./build.sh` (needs Nix with the nixpkgs channel; it builds a QEMU VM).\n2. `./result/bin/run-' + plan.hostname + '-vm` starts it.', wantIso && `${wantVm ? '3' : '1'}. The ISO is built by the same \`./build.sh\` into result-iso/ (it is based on the minimal installer image, so it also holds the installer tools).`].filter(Boolean).join('\n')))
}

function readme(plan, title, steps) {
  return `# ${plan.name}

${plan.description || `A ${plan.arch} image configured for ${title}.`}

Generated by Pluffy from an \`os:distro\` block. Builder: **${title}**, architecture: **${plan.arch}**, init: ${plan.init}, hostname: ${plan.hostname}.

## Build

${steps}

Pluffy writes this configuration and does not run the builder, so nothing here has been built by Pluffy.

## What is in it

- Packages: ${plan.packages.length ? plan.packages.join(', ') : 'none'}
- Services: ${plan.services.length ? plan.services.join(', ') : 'none'}
- Accounts: ${plan.users.length ? `${plan.users.join(', ')} (locked, no password)` : 'root only'}
`
}

export function generateDistro({ os, meta, project, arch, outDir, year = new Date().getFullYear(), plan: given, assetsDir }) {
  const planned = given ? { errors: [], notes: [], plan: given } : planDistro({ os, meta, project, arch, assetsDir })
  if (planned.errors.length) return { ok: false, errors: planned.errors, notes: planned.notes, files: [], plan: planned.plan }
  const { plan } = planned
  const notes = [...planned.notes]
  const files = new Map()
  const put = (rel, text, exec = false) => files.set(rel, { text: String(text).replace(/\r\n?/g, '\n'), exec })
  const put_asset = (rel, from) => files.set(rel, { bytes: fs.readFileSync(from), exec: false })
  if (plan.builder === 'buildroot') buildrootFiles(plan, put, put_asset)
  else if (plan.builder === 'debootstrap') debootstrapFiles(plan, put, put_asset)
  else if (plan.builder === 'alpine') alpineFiles(plan, put, put_asset)
  else if (plan.builder === 'yocto') yoctoFiles(plan, put)
  else nixosFiles(plan, put)
  const lic = plan.license ? licenseText(plan.license, { year, holder: plan.author ?? plan.name }) : null
  if (lic) {
    put('LICENSE', lic.text)
    if (!lic.complete) notes.push(`LICENSE only names ${plan.license} and links its text. Add the full license text before publishing.`)
  }
  if (outDir) {
    for (const [rel, f] of files) {
      const dest = path.join(outDir, rel)
      fs.mkdirSync(path.dirname(dest), { recursive: true })
      fs.writeFileSync(dest, f.bytes ?? f.text)
      if (f.exec) { try { fs.chmodSync(dest, 0o755) } catch { /* not supported on this file system */ } }
    }
  }
  return { ok: true, errors: [], notes, files: [...files.keys()].sort(), contents: files, plan }
}

/** Checks the generated configuration. Returns { errors, checks[] }: what was checked, so nothing is claimed that was not. */
export function checkDistro(outDir, plan) {
  const errors = [], checks = []
  for (const f of listFiles(outDir, '') ?? []) {
    if (!f.endsWith('.sh')) continue
    const r = spawnSync('bash', ['-n', path.join(outDir, f)], { encoding: 'utf-8' })
    if (r.error) { checks.push(`${f}: not syntax checked (bash not found)`); continue }
    if (r.status !== 0) errors.push(`${f} has a shell syntax error: ${(r.stderr || '').trim()}`)
    else checks.push(`${f}: shell syntax ok`)
  }
  if (plan.builder === 'buildroot') {
    const cfg = path.join(outDir, 'buildroot', 'configs', `${plan.name}_${plan.arch}_defconfig`)
    const lines = fs.readFileSync(cfg, 'utf-8').split('\n').filter(l => l && !l.startsWith('#'))
    const seen = new Map()
    for (const l of lines) {
      const m = /^(BR2_[A-Za-z0-9_]+)=(.*)$/.exec(l)
      if (!m) { errors.push(`defconfig line is not SYMBOL=value: ${l}`); continue }
      if (seen.has(m[1])) errors.push(`defconfig sets ${m[1]} twice`)
      seen.set(m[1], m[2])
    }
    const need = [BR_ARCH[plan.arch].sym[0], 'BR2_LINUX_KERNEL=y', BUILDROOT_INIT[plan.init]]
    for (const n of need) { const [k, v] = n.split('='); if (seen.get(k) !== v) errors.push(`defconfig lacks ${n}`) }
    for (const p of plan.packages) if (seen.get(`BR2_PACKAGE_${upper(p)}`) !== 'y') errors.push(`defconfig lacks package ${p}`)
    for (const k of ['BR2_ROOTFS_OVERLAY', 'BR2_ROOTFS_USERS_TABLES', 'BR2_ROOTFS_POST_BUILD_SCRIPT']) {
      const rel = /board\/[^"]+/.exec(seen.get(k) ?? '')
      if (!rel || !fs.existsSync(path.join(outDir, 'buildroot', rel[0]))) errors.push(`${k} points at ${rel?.[0] ?? 'nothing'}, which was not written`)
    }
    const users = fs.readFileSync(path.join(outDir, 'buildroot', 'board', plan.name, 'users.txt'), 'utf-8')
    for (const l of users.split('\n').filter(l => l && !l.startsWith('#'))) if (l.split(' ')[4] !== '*') errors.push(`account line has a password: ${l.split(' ')[0]}`)
    checks.push(`${path.basename(cfg)}: ${seen.size} symbols, no duplicates, arch, kernel, init, ${plan.packages.length} packages, overlay, users and post build script present; accounts locked`)
  }
  if (plan.builder === 'alpine') {
    const id = alpineProfile(plan)
    const prof = fs.readFileSync(path.join(outDir, 'alpine', `mkimg.${id}.sh`), 'utf-8')
    if (!prof.includes(`profile_${id}()`)) errors.push(`mkimg.${id}.sh does not define profile_${id}`)
    if (!fs.existsSync(path.join(outDir, 'alpine', `genapkovl-${id}.sh`))) errors.push(`the apkovl script genapkovl-${id}.sh was not written`)
    checks.push(`alpine profile: profile_${id} defined, apkovl script present`)
  }
  if (plan.builder === 'yocto') {
    const doc = yaml.load(fs.readFileSync(path.join(outDir, 'yocto', 'kas.yml'), 'utf-8'))
    if (!doc?.machine || !doc?.repos?.poky?.url) errors.push('kas.yml lacks a machine or the poky repository')
    else if (typeof doc.local_conf_header?.pluffy !== 'string') errors.push('kas.yml lacks local_conf_header.pluffy')
    else checks.push(`kas.yml: parsed as YAML, machine ${doc.machine}, poky ${doc.repos.poky.branch}, ${doc.local_conf_header.pluffy.trim().split('\n').length} configuration lines`)
  }
  if (plan.builder === 'nixos') {
    const file = path.join(outDir, 'nixos', 'configuration.nix')
    const r = spawnSync('nix-instantiate', ['--parse', file], { encoding: 'utf-8' })
    if (r.error) checks.push('configuration.nix: not parsed (nix-instantiate not found)')
    else if (r.status !== 0) errors.push(`configuration.nix does not parse: ${(r.stderr || '').trim().slice(0, 400)}`)
    else checks.push('configuration.nix: parsed by nix-instantiate')
  }
  return { errors, checks }
}

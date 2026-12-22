/* @arkzen:meta
name: os-distro-appliance
version: 0.1.0
description: An aarch64 appliance image with Buildroot, systemd, an overlay and a kernel fragment
auth: false
*/

/* @arkzen:os:project
name: appliance
kind: distro
arch: [aarch64]
license: MIT
*/

/* @arkzen:os:distro
builder: buildroot
packages: [dropbear, htop]
init: systemd
hostname: appliance
users:
  - name: operator
services: [dropbear]
overlay: [etc/motd]
kernel_fragments: [kernel/extra.config]
*/

/* @arkzen:os:image
formats: [raw, initramfs]
*/

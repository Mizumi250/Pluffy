/* @arkzen:meta
name: os-distro-yocto
version: 0.1.0
description: A small Yocto image for QEMU, described for kas
auth: false
*/

/* @arkzen:os:project
name: yocto-box
kind: distro
license: MIT
*/

/* @arkzen:os:distro
builder: yocto
base: scarthgap
init: systemd
packages: [htop, dropbear]
hostname: yocto-box
users:
  - name: operator
*/

/* @arkzen:os:image
formats: [raw]
*/

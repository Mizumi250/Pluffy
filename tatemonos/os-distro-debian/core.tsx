/* @arkzen:meta
name: os-distro-debian
version: 0.1.0
description: A small Debian image built with debootstrap
auth: false
*/

/* @arkzen:os:project
name: debian-box
kind: distro
license: MIT
*/

/* @arkzen:os:distro
builder: debootstrap
base: bookworm
packages: [openssh-server, curl]
init: systemd
hostname: debian-box
locale: en_US.UTF-8
users:
  - name: operator
services: [ssh]
*/

/* @arkzen:os:image
formats: [raw]
*/

/* @arkzen:meta
name: os-distro-nixos
version: 0.1.0
description: A small NixOS virtual machine
auth: false
*/

/* @arkzen:os:project
name: nix-box
kind: distro
license: MIT
*/

/* @arkzen:os:distro
builder: nixos
packages: [htop, git]
hostname: nix-box
locale: en_US.UTF-8
users:
  - name: operator
services: [openssh]
*/

/* @arkzen:os:image
formats: [raw]
*/

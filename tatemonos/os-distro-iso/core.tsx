/* @arkzen:meta
name: os-distro-iso
version: 0.1.0
description: A minimal Buildroot Linux as an ISO image
auth: false
*/

/* @arkzen:os:project
name: iso-box
kind: distro
license: MIT
*/

/* @arkzen:os:distro
builder: buildroot
packages: [busybox, dropbear]
init: busybox
hostname: iso-box
users:
  - name: operator
*/

/* @arkzen:os:image
formats: [iso]
*/

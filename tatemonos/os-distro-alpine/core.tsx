/* @arkzen:meta
name: os-distro-alpine
version: 0.1.0
description: A small Alpine Linux ISO built with mkimage
auth: false
*/

/* @arkzen:os:project
name: alpine-box
kind: distro
license: MIT
*/

/* @arkzen:os:distro
builder: alpine
base: v3.21
packages: [htop, curl, openssh]
hostname: alpine-box
users:
  - name: operator
services: [sshd]
*/

/* @arkzen:os:image
formats: [iso]
*/

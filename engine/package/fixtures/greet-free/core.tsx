/* @arkzen:meta
name: greet-free
version: 1.0.0
description: Greeting helpers with hand-written extra files
auth: false
*/

/* @arkzen:pkg:project
name: greet-free
kind: library
license: MIT
author: Ana
targets: [npm, pypi]
*/

/* @arkzen:pkg:target:npm
name: "@demo/greet-free"
*/

/* @arkzen:pkg:target:pypi
name: demo-greet-free
requires_python: ">=3.9"
*/

/* @arkzen:pkg:source:ts:index
entry: true
*/
import { shout } from './helper'

export { shout }

export function greet(name: string): string {
  return shout(`Hello, ${name}`)
}
/* @arkzen:pkg:source:ts:index:end */

/* @arkzen:pkg:source:py:index
entry: true
*/
from .helper import shout


def greet(name: str) -> str:
    return shout("Hello, " + name)
/* @arkzen:pkg:source:py:index:end */

/* @arkzen:pkg:exports
entries:
  ".": index
*/

/* @arkzen:pkg:verify
import: [greet, shout]
*/

/* @arkzen:file:helper-ts
path: src/helper.ts
registry: npm
*/
export const shout = (text: string): string => text.toUpperCase() + '!'
/* @arkzen:file:helper-ts:end */

/* @arkzen:file:helper-py
path: src/demo_greet_free/helper.py
registry: pypi
*/
def shout(text: str) -> str:
    return text.upper() + "!"
/* @arkzen:file:helper-py:end */

/* @arkzen:file:data-py
path: "{package}/src/demo_greet_free/data.json"
registry: pypi
*/
{ "greeting": "Hello" }
/* @arkzen:file:data-py:end */

/* @arkzen:file:changelog
path: CHANGELOG.md
*/
# Changelog

## 1.0.0

First release.
/* @arkzen:file:changelog:end */

/* @arkzen:file:guide
path: docs/guide.md
registry: [npm, pypi]
*/
# Guide

Call `greet("Ana")`.
/* @arkzen:file:guide:end */

/* @arkzen:file:dev-notes
path: notes/dev.txt
ship: false
*/
Not shipped: this stays in the build folder only.
/* @arkzen:file:dev-notes:end */

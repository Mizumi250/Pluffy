/* @arkzen:meta
name: text-slug
version: 0.1.0
description: Turn any text into a clean URL slug
auth: false
*/

/* ============================================================
   text-slug: a real, tiny package tatemono.
   One file builds an npm package (TypeScript) and a PyPI package (Python).

     node mizumi.js export text-slug package               build, pack and verify both
     node mizumi.js export text-slug package --target=npm  only one registry

   Output: projects/package/text-slug/text-slug/<registry>/ (the packed archive is inside).
   Publishing stays yours: npm publish, twine upload dist/*.
   Rename the packages in the two pkg:target blocks first: the names below may be taken on the registries.
   ============================================================ */

/* @arkzen:pkg:project
name: text-slug
kind: library
license: MIT
description: Turn any text into a clean URL slug
keywords: [slug, slugify, url, text]
targets: [npm, pypi]
*/

/* @arkzen:pkg:target:npm
name: "@mizumi250/text-slug"
access: public
*/

/* @arkzen:pkg:target:pypi
name: mizumi250-text-slug
import_name: text_slug
requires_python: ">=3.9"
typed: true
*/

/* @arkzen:pkg:exports
entries:
  ".": index
*/

/* @arkzen:pkg:verify
import:
  default: [slugify, isSlug]
  py: [slugify, is_slug]
*/

/* ---------- TypeScript (npm) ---------- */

/* @arkzen:pkg:source:ts:index
entry: true
*/
export interface SlugOptions {
  /** Joins the words. Default "-". */
  separator?: string
  /** Cut the slug to at most this many characters (never ends with a separator). */
  maxLength?: number
  /** Lowercase the result. Default true. */
  lowercase?: boolean
}

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** "Crème Brûlée, 2 for 1!" becomes "creme-brulee-2-for-1". */
export function slugify(input: string, options: SlugOptions = {}): string {
  const separator = options.separator ?? '-'
  const lowercase = options.lowercase ?? true
  const edge = new RegExp(`^(?:${escapeRegExp(separator)})+|(?:${escapeRegExp(separator)})+$`, 'g')

  let text = input.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  if (lowercase) text = text.toLowerCase()
  text = text.replace(/[^A-Za-z0-9]+/g, separator).replace(edge, '')
  if (options.maxLength !== undefined && options.maxLength >= 0 && text.length > options.maxLength) {
    text = text.slice(0, options.maxLength).replace(edge, '')
  }
  return text
}

/** True when the value is already a slug: lowercase letters and digits joined by single separators. */
export function isSlug(value: string, separator = '-'): boolean {
  const sep = escapeRegExp(separator)
  return new RegExp(`^[a-z0-9]+(?:${sep}[a-z0-9]+)*$`).test(value)
}
/* @arkzen:pkg:source:ts:index:end */

/* @arkzen:pkg:test:ts:index
path: src/index.test.ts
*/
import test from 'node:test'
import assert from 'node:assert/strict'
import { isSlug, slugify } from './index.ts'

test('strips accents, punctuation and case', () => {
  assert.equal(slugify('Crème Brûlée, 2 for 1!'), 'creme-brulee-2-for-1')
})

test('trims separators at both ends and collapses runs', () => {
  assert.equal(slugify('  --Hello___World--  '), 'hello-world')
})

test('custom separator, case kept', () => {
  assert.equal(slugify('Hello World', { separator: '_', lowercase: false }), 'Hello_World')
})

test('maxLength never leaves a trailing separator', () => {
  assert.equal(slugify('hello big world', { maxLength: 9 }), 'hello-big')
})

test('isSlug', () => {
  assert.equal(isSlug('hello-world-2'), true)
  assert.equal(isSlug('Hello World'), false)
  assert.equal(isSlug('double--dash'), false)
})
/* @arkzen:pkg:test:ts:index:end */

/* ---------- Python (PyPI) ---------- */

/* @arkzen:pkg:source:py:index
entry: true
*/
"""Turn any text into a clean URL slug."""
import re
import unicodedata
from typing import Optional

__all__ = ["slugify", "is_slug"]


def slugify(text: str, separator: str = "-", max_length: Optional[int] = None, lowercase: bool = True) -> str:
    """'Crème Brûlée, 2 for 1!' becomes 'creme-brulee-2-for-1'."""
    decomposed = unicodedata.normalize("NFKD", text)
    result = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    if lowercase:
        result = result.lower()
    result = _strip(re.sub(r"[^A-Za-z0-9]+", separator, result), separator)
    if max_length is not None and max_length >= 0 and len(result) > max_length:
        result = _strip(result[:max_length], separator)
    return result


def _strip(text: str, separator: str) -> str:
    while separator and text.startswith(separator):
        text = text[len(separator):]
    while separator and text.endswith(separator):
        text = text[: -len(separator)]
    return text


def is_slug(value: str, separator: str = "-") -> bool:
    """True when the value is lowercase letters and digits joined by single separators."""
    sep = re.escape(separator)
    return re.fullmatch(r"[a-z0-9]+(?:%s[a-z0-9]+)*" % sep, value) is not None
/* @arkzen:pkg:source:py:index:end */

/* @arkzen:pkg:test:py:index
*/
import unittest

from text_slug import is_slug, slugify


class SlugTests(unittest.TestCase):
    def test_strips_accents_punctuation_and_case(self):
        self.assertEqual(slugify("Crème Brûlée, 2 for 1!"), "creme-brulee-2-for-1")

    def test_trims_and_collapses(self):
        self.assertEqual(slugify("  --Hello___World--  "), "hello-world")

    def test_custom_separator_and_case(self):
        self.assertEqual(slugify("Hello World", separator="_", lowercase=False), "Hello_World")

    def test_max_length_never_ends_with_separator(self):
        self.assertEqual(slugify("hello big world", max_length=9), "hello-big")

    def test_is_slug(self):
        self.assertTrue(is_slug("hello-world-2"))
        self.assertFalse(is_slug("Hello World"))
        self.assertFalse(is_slug("double--dash"))


if __name__ == "__main__":
    unittest.main()
/* @arkzen:pkg:test:py:index:end */

/* ---------- Files both packages ship ---------- */

/* @arkzen:file:changelog
path: CHANGELOG.md
*/
# Changelog

## 0.1.0

First release: `slugify` and `isSlug`.
/* @arkzen:file:changelog:end */

/* @arkzen:pkg:readme
*/
# text-slug

Turn any text into a clean URL slug.

```ts
import { slugify } from '@mizumi250/text-slug'
slugify('Crème Brûlée, 2 for 1!')   // "creme-brulee-2-for-1"
```

```python
from text_slug import slugify
slugify("Crème Brûlée, 2 for 1!")   # "creme-brulee-2-for-1"
```
/* @arkzen:pkg:readme:end */

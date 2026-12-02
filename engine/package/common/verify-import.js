// verify.import is a list of symbols the installed package must export:  import: [greet, shout]
// A package built for several languages names its symbols per registry or language, because the names differ
// (Go exports Greet, Java has the class Greeter):
//   import:
//     default: [greet]       npm, PyPI, crates.io: the same name
//     go: [Greet]            a language key (ts, py, rs, go, java, cs, php) or a registry key (npm, pypi, crates, ...)
//     java: [Greeter]
// A registry key wins over a language key, which wins over default.
export function importSymbols(value, registry, lang) {
  if (Array.isArray(value)) return value.map(String)
  if (value && typeof value === 'object') {
    const pick = value[registry] ?? value[lang] ?? value.default
    return Array.isArray(pick) ? pick.map(String) : []
  }
  return []
}

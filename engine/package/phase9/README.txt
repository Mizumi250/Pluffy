Pluffy Package plan, Phase 9: free files in packages, crates.io / Go / Maven / NuGet / Packagist, docs

1. Paste this zip at the repo root. (Phases 1 to 8 must already be applied, including their apply.mjs scripts.)
2. node engine/package/phase9/apply.mjs         edits the engine (file-writer.ts, validator.ts + their stack copies) and the docs
                                                (guideline Sections 32E and 32F, catalog, plan status, VS Code snippets); --dry to preview
3. node mizumi.js deps install package          two new tools: smol-toml and fast-xml-parser (manifest checks)
4. Try it (copy a folder from engine/package/fixtures/ into tatemonos/, same folder name, delete the copy afterwards):
     node mizumi.js export greet-free package   @arkzen:file blocks in a package: helpers, changelog, docs, data files (npm + PyPI)
     node mizumi.js export greet-all package    ONE tatemono, SEVEN registries (npm, PyPI, crates, go, maven, nuget, packagist)
     node mizumi.js export greet-rs package     (also greet-go, greet-java, greet-cs, greet-php)
5. Tests:  cd engine/package && npm test            (all suites)
           npx tsx --test tests/phase1.test.ts tests/phase9.test.ts

What is verified where: npm and PyPI packages are built, packed, installed and imported. crates.io, Go, Maven, NuGet and
Packagist packages always get static checks (the manifest parses, files sit where the registry expects them, verify.import
symbols are declared). Their toolchain steps (cargo, go, mvn, dotnet, php + composer) run only when that tool is installed
and are reported UNVERIFIED otherwise. They were written without those tools available to the author: the first run on a
machine that has them is the real test, please report anything that fails.

Not implemented: kind backend. A generated backend module imports its backend's Pluffy runtime (pluff.runtime for FastAPI and
so on), which is not published as a package, so a backend package would ship code that cannot run on its own.

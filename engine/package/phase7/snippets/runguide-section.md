## 7B. Build a package

```bash
node mizumi.js deps install package                  # tools: tsdown, typescript, tsx, and a Python venv (build, hatchling, twine)
node mizumi.js deps install nextjs                   # one web stack, only for sdk / types / validators / openapi
node mizumi.js new my-lib --template=package         # starter tatemono
node mizumi.js export my-lib package                 # build, pack and verify every package and registry
node mizumi.js export my-lib package --target=pypi   # one registry
node mizumi.js export my-lib package --id=<package-id> --no-verify
node engine/package/cli.js status                    # which tools are installed
```

Output lands in `projects/package/<tatemono>/<package-id>/<registry>/` (gitignored), with the packed archive and
`PLUFFY_REPORT.json`. A build ends VERIFIED, FAILED or UNVERIFIED (a tool was missing); it never claims more than it
checked. Publishing stays manual: `npm publish`, `twine upload dist/*`, `npx jsr publish`.
See PLUFF_GUIDELINES_v14.md, Part I.

---


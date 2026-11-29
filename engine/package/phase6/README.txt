Pluffy Package plan, Phase 6: Python versions of sdk, types, validators and openapi (PyPI)

Nothing here edits files outside engine/package, so there is no apply script: paste the zip at the repo root.
(Phases 1 to 5 must already be applied, including the apply.mjs scripts.)

1. The derived kinds need one web stack installed (they read your api and database blocks with the engine parser):
     node mizumi.js deps install nextjs        (or any stack)
   and the package tools with Python (node mizumi.js deps install package). mypy is installed on demand, into the
   throwaway verify environment only.
2. The four fixtures now target npm AND PyPI. Copy them into tatemonos/ (same folder names) and run:
     node mizumi.js export notes-sdk package          typed clients in TypeScript and Python
     node mizumi.js export notes-types package        TypeScript types and Python TypedDicts
     node mizumi.js export notes-validators package   validators in both languages, 177 conformance vectors each
     node mizumi.js export notes-openapi package      the spec as an npm package and as Python package data
   Use --target=pypi to build only the Python side. Output: projects/package/<tatemono>/<package-id>/pypi/
3. Tests:  cd engine/package && npm test             (87 tests)
           npx tsx --test tests/phase1.test.ts        (33 tests, needs one installed web stack)

What is verified from the installed wheel:
  sdk         every operation against a mock HTTP server (method, path, Authorization header, body, 422 -> ApiError)
              plus mypy --strict on typed calls
  types       mypy --strict on sample objects built from the schemas
  validators  all 177 shared conformance vectors, and the package's own unittest
  openapi     the document loads from package data, every $ref resolves, operation count matches

The Python client uses only the standard library (urllib), so the sdk package has no dependencies.
The Python rule engine is a port of engine/backend/fastapi/pluff/runtime/validation.py without the database rules
(unique, exists): those keep passing in the package and stay enforced by the backend.

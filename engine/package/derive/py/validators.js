// ============================================================
// PLUFF PACKAGE DERIVER (Python): validators v1.0
//
// `kind: validators` on PyPI: the validation rules of every @arkzen:api endpoint as plain Python functions.
// The rule engine is a synchronous, standard-library-only port of the FastAPI runtime
// (engine/backend/fastapi/pluff/runtime/validation.py), checked against the shared conformance vectors
// (engine/backend/conformance/validation-vectors.json) from the INSTALLED wheel.
//
//   RULES = {"NoteStore": {"title": "required|string|max:255"}, ...}
//   validate_note_store(data) -> ValidationResult(ok, value, errors)
// ============================================================

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { HEADER } from '../model.js'
import { collectValidationEndpoints, VECTORS_FILE } from '../validators.js'
import { pyLiteral, snake } from './pytypes.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ENGINE_FILE = path.join(HERE, '..', 'templates', 'validation_engine.py')

export function derivePyValidators({ doc, parsed, spec }) {
  const endpoints = collectValidationEndpoints({ doc, parsed, spec })
  const engine = fs.readFileSync(ENGINE_FILE, 'utf8')

  const rulesPy = [
    `# ${HEADER}`,
    'from __future__ import annotations',
    '',
    'from typing import Any, Dict, Mapping, Optional',
    '',
    'from .engine import ValidationResult, validate',
    '',
    '__all__ = ["RULES", ' + endpoints.map(e => JSON.stringify(`validate_${snake(e.id)}`)).join(', ') + ']',
    '',
    `RULES: Dict[str, Dict[str, Any]] = {\n${endpoints.map(e => `    ${JSON.stringify(e.id)}: ${pyLiteral(e.rules)},`).join('\n')}\n}`,
    '',
    ...endpoints.flatMap(e => [
      '',
      `def validate_${snake(e.id)}(data: Mapping[str, Any], messages: Optional[Dict[str, str]] = None) -> ValidationResult:`,
      `    """Validates the request body of ${e.model}.${e.endpoint}."""`,
      `    return validate(dict(data), RULES[${JSON.stringify(e.id)}], messages)`,
      '',
    ]),
  ].join('\n')

  const init = [`# ${HEADER}`, 'from .engine import ValidationError, ValidationResult, validate, validate_or_raise', 'from .rules import *  # noqa: F401,F403', '', '__all__ = ["ValidationError", "ValidationResult", "validate", "validate_or_raise", "RULES"]', ''].join('\n')

  const warnings = []
  const consumerChecks = []
  const tests = []
  const testFiles = []
  const hasVectors = fs.existsSync(VECTORS_FILE)
  if (hasVectors) {
    const vectors = fs.readFileSync(VECTORS_FILE, 'utf8')
    consumerChecks.push({
      name: 'conformance vectors (installed package)', file: 'check_vectors.py', data: { 'vectors.json': vectors }, run: true,
      source: [
        'import json, os',
        'from __PACKAGE__ import validate',
        'vectors = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "vectors.json")))',
        'failures = []',
        'for v in vectors:',
        '    data = dict(v.get("data") or {})',
        '    if "value" in v: data["field"] = v["value"]',
        '    if validate(data, {"field": v["rule"]}).ok != v["pass"]:',
        '        failures.append("%s value=%r expected pass=%r" % (v["rule"], v.get("value"), v["pass"]))',
        'if failures: raise SystemExit("%d of %d vectors failed:\\n%s" % (len(failures), len(vectors), "\\n".join(failures[:5])))',
        'print(json.dumps({"vectors": len(vectors)}))',
      ].join('\n'),
    })
    if (spec.emit_vectors === true) {
      tests.push({ name: 'conformance', file: 'tests/test_conformance.py', raw: [
        'import json',
        'import os',
        'import unittest',
        '',
        'import __PACKAGE__',
        '',
        '',
        'class ConformanceTests(unittest.TestCase):',
        '    def test_shared_vectors(self):',
        '        path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "vectors.json")',
        '        for v in json.load(open(path)):',
        '            data = dict(v.get("data") or {})',
        '            if "value" in v:',
        '                data["field"] = v["value"]',
        '            with self.subTest(rule=v["rule"], value=v.get("value")):',
        '                self.assertEqual(__PACKAGE__.validate(data, {"field": v["rule"]}).ok, v["pass"])',
        '',
        '',
        'if __name__ == "__main__":',
        '    unittest.main()',
      ].join('\n') })
      testFiles.push({ path: 'tests/vectors.json', content: vectors })
    }
  } else warnings.push('engine/backend/conformance/validation-vectors.json was not found, so the validators could not be checked against the shared vectors (UNVERIFIED).')

  return {
    files: [{ rel: '__init__.py', raw: init }, { rel: 'engine.py', raw: engine }, { rel: 'rules.py', raw: rulesPy }],
    dataFiles: [], tests, testFiles, typed: true,
    symbols: ['validate', 'validate_or_raise', 'ValidationError', 'ValidationResult', 'RULES', ...endpoints.map(e => `validate_${snake(e.id)}`)],
    consumerInstall: [], consumerChecks, warnings, stats: { endpoints: endpoints.length },
    description: `Validators for ${endpoints.length} endpoint(s), ported from the FastAPI runtime and checked against the shared conformance vectors`,
  }
}

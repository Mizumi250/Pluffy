// ============================================================
// PLUFF PACKAGE DERIVER (Python): openapi v1.0
//
// `kind: openapi` on PyPI: the OpenAPI 3.1 document as package data.
//   from <import> import spec, load_spec        the document as a dict
//   <import>/openapi.json, <import>/api-docs.html (when include_docs_html: true) ship inside the package
// ============================================================

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { writeOpenApiFiles } from '../../../../export-openapi.js'
import { filterDoc, HEADER } from '../model.js'

const fail = message => { throw new Error(`[pkg:openapi:py] ${message}`) }

export function derivePyOpenApi({ doc, spec, project, version }) {
  let document = filterDoc(doc, spec.include, spec.exclude)
  if (spec.server_url !== undefined) {
    if (typeof spec.server_url !== 'string' || !/^https?:\/\//.test(spec.server_url)) fail('server_url must be an http(s) URL')
    document = { ...document, servers: [{ url: spec.server_url }] }
  }
  const operationCount = Object.values(document.paths ?? {}).reduce((n, p) => n + Object.keys(p).length, 0)
  if (operationCount === 0) fail('This tatemono declares no @arkzen:api / @arkzen:routes / auth blocks, so there is nothing to document')
  if (project.version !== undefined || version) document = { ...document, info: { ...document.info, version: String(project.version ?? version) } }

  const json = JSON.stringify(document, null, 2)
  const dataFiles = [{ rel: 'openapi.json', content: json }]
  if (spec.include_docs_html === true) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-openapi-'))
    try {
      const [, htmlFile] = writeOpenApiFiles(document, tmp)
      dataFiles.push({ rel: 'api-docs.html', content: fs.readFileSync(htmlFile, 'utf8') })
    } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
  }

  const init = [
    `# ${HEADER}`,
    '"""The OpenAPI 3.1 document of the API, shipped as package data."""',
    'import json',
    'from importlib import resources',
    'from typing import Any, Dict',
    '',
    '__all__ = ["spec", "load_spec"]',
    '',
    '',
    'def load_spec() -> Dict[str, Any]:',
    '    """Read openapi.json from the installed package."""',
    '    text = resources.files(__package__).joinpath("openapi.json").read_text(encoding="utf-8")',
    '    loaded: Dict[str, Any] = json.loads(text)',
    '    return loaded',
    '',
    '',
    'spec: Dict[str, Any] = load_spec()',
    '',
  ].join('\n')

  const check = [
    'import json',
    'from importlib import resources',
    'import __PACKAGE__ as pkg',
    'file = json.loads(resources.files("__PACKAGE__").joinpath("openapi.json").read_text(encoding="utf-8"))',
    'if file["openapi"] != "3.1.0": raise SystemExit("openapi version is " + file["openapi"])',
    'if pkg.spec != file: raise SystemExit("spec differs from openapi.json")',
    'ids = set(); operations = 0',
    'for item in file["paths"].values():',
    '    for op in item.values():',
    '        operations += 1',
    '        if op["operationId"] in ids: raise SystemExit("duplicate operationId " + op["operationId"])',
    '        ids.add(op["operationId"])',
    'missing = []',
    'def walk(v):',
    '    if isinstance(v, list):',
    '        for x in v: walk(x)',
    '    elif isinstance(v, dict):',
    '        for k, x in v.items():',
    '            if k == "$ref":',
    '                n = str(x).split("/")[-1]',
    '                if n not in file["components"]["schemas"] and n not in file["components"].get("securitySchemes", {}): missing.append(x)',
    '            else: walk(x)',
    'walk(file["paths"])',
    'if missing: raise SystemExit("unresolved $ref: " + ", ".join(missing[:3]))',
    `if operations != ${operationCount}: raise SystemExit("expected ${operationCount} operations, found " + str(operations))`,
    ...(spec.include_docs_html === true ? ['if not resources.files("__PACKAGE__").joinpath("api-docs.html").is_file(): raise SystemExit("api-docs.html is missing")'] : []),
    'print(json.dumps({"operations": operations}))',
  ].join('\n')

  return {
    files: [{ rel: '__init__.py', raw: init }], dataFiles, tests: [], testFiles: [], typed: true,
    symbols: ['spec', 'load_spec'], consumerInstall: [],
    consumerChecks: [{ name: 'openapi document (installed package)', file: 'check_openapi.py', data: {}, source: check, run: true }],
    warnings: [], stats: { operations: operationCount }, description: `OpenAPI 3.1 specification (${operationCount} operations)`,
  }
}

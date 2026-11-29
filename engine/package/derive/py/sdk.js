// ============================================================
// PLUFF PACKAGE DERIVER (Python): sdk v1.0
//
// `kind: sdk` on PyPI: a typed HTTP client generated from the tatemono's api, routes and auth blocks, using only
// the standard library (urllib), so the package has no dependencies.
//
//   style: class      client.note.index(query), client.note.show(7), client.note.store({...})   (default)
//   style: functions  note_index(client, query), note_show(client, 7), ...
//   auth: bearer      token="..." or token=callable, sent as "Authorization: Bearer ..."
//   retries: N        GET requests, network errors and 502/503/504 are retried
//
// Verified from the installed wheel: every operation is called against a mock HTTP server (method, path, auth
// header, body), and mypy --strict checks the typed calls.
// ============================================================

import { filterDoc, HEADER, operations, pascal, sampleValue, tsType } from '../model.js'
import { requestDeclarations } from '../typegen.js'
import { buildPyTypeDeclarations } from './types.js'
import { PY_TYPING_IMPORT, pyLiteral, safePyName, snake } from './pytypes.js'

const fail = message => { throw new Error(`[pkg:sdk:py] ${message}`) }
const upperSnake = text => String(text).replace(/[^A-Za-z0-9]+/g, '_').replace(/([a-z0-9])([A-Z])/g, '$1_$2').toUpperCase()

const RUNTIME = `import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from typing import Any, Callable, Dict, List, Mapping, Optional, Tuple, Union, cast

DEFAULT_BASE_URL = __DEFAULT_URL__
BASE_URL_ENV = __ENV__
DEFAULT_RETRIES = __RETRIES__

TokenSource = Union[str, Callable[[], Optional[str]], None]


class ApiError(Exception):
    """Raised for every non-2xx response. \`errors\` is filled for 422 validation errors."""

    def __init__(self, status: int, body: Any) -> None:
        message = body.get("message") if isinstance(body, dict) else None
        super().__init__(message if isinstance(message, str) else "Request failed with status %d" % status)
        self.status = status
        self.body = body
        errors = body.get("errors") if isinstance(body, dict) else None
        self.errors: Optional[Dict[str, List[str]]] = cast(Dict[str, List[str]], errors) if isinstance(errors, dict) else None


def _append_query(pairs: List[Tuple[str, str]], key: str, value: Any) -> None:
    if value is None:
        return
    if isinstance(value, (list, tuple)):
        for item in value:
            _append_query(pairs, key + "[]", item)
        return
    if isinstance(value, bool):
        pairs.append((key, "true" if value else "false"))
    elif isinstance(value, (dict,)):
        pairs.append((key, json.dumps(value)))
    else:
        pairs.append((key, str(value)))


def _encode_multipart(body: Mapping[str, Any]) -> Tuple[bytes, str]:
    boundary = "----pluffy" + uuid.uuid4().hex
    chunks: List[bytes] = []

    def add(key: str, value: Any) -> None:
        if value is None:
            return
        if isinstance(value, (list, tuple)) and not (len(value) == 2 and isinstance(value[1], bytes)):
            for item in value:
                add(key + "[]", item)
            return
        head = "--%s\\r\\nContent-Disposition: form-data; name=\\"%s\\"" % (boundary, key)
        if isinstance(value, tuple):
            filename, content = value
            chunks.append((head + "; filename=\\"%s\\"\\r\\nContent-Type: application/octet-stream\\r\\n\\r\\n" % filename).encode() + bytes(content) + b"\\r\\n")
        elif isinstance(value, (bytes, bytearray)):
            chunks.append((head + "; filename=\\"%s\\"\\r\\nContent-Type: application/octet-stream\\r\\n\\r\\n" % key).encode() + bytes(value) + b"\\r\\n")
        else:
            text = json.dumps(value) if isinstance(value, (dict, bool)) else str(value)
            chunks.append((head + "\\r\\n\\r\\n").encode() + text.encode("utf-8") + b"\\r\\n")

    for key, value in body.items():
        add(key, value)
    chunks.append(("--%s--\\r\\n" % boundary).encode())
    return b"".join(chunks), "multipart/form-data; boundary=" + boundary


def _parse(raw: bytes) -> Any:
    text = raw.decode("utf-8", "replace")
    try:
        return json.loads(text)
    except ValueError:
        return text


def _p(value: Any) -> str:
    return urllib.parse.quote(str(value), safe="")


class ApiClient:
    """The HTTP layer every generated method goes through."""

    def __init__(
        self,
        base_url: Optional[str] = None,
        token: TokenSource = None,
        headers: Optional[Mapping[str, str]] = None,
        retries: int = DEFAULT_RETRIES,
        timeout: float = 30.0,
        opener: Optional[Callable[..., Any]] = None,
    ) -> None:
        self._base_url = base_url
        self._token = token
        self._headers: Dict[str, str] = dict(headers or {})
        self._retries = retries
        self._timeout = timeout
        self._open: Callable[..., Any] = opener or urllib.request.urlopen

    @property
    def base_url(self) -> str:
        return (self._base_url or os.environ.get(BASE_URL_ENV) or DEFAULT_BASE_URL).rstrip("/")

    def request(
        self,
        method: str,
        path: str,
        *,
        query: Optional[Mapping[str, Any]] = None,
        body: Any = None,
        multipart: bool = False,
        headers: Optional[Mapping[str, str]] = None,
        timeout: Optional[float] = None,
    ) -> Any:
        url = self.base_url + path
        pairs: List[Tuple[str, str]] = []
        for key, value in (query or {}).items():
            _append_query(pairs, key, value)
        if pairs:
            url += "?" + urllib.parse.urlencode(pairs)

        merged: Dict[str, str] = {"Accept": "application/json", **self._headers, **(headers or {})}
__AUTH__
        data: Optional[bytes] = None
        if body is not None:
            if multipart:
                data, content_type = _encode_multipart(body)
                merged["Content-Type"] = content_type
            else:
                data = json.dumps(body).encode("utf-8")
                merged["Content-Type"] = "application/json"

        retries = self._retries if method == "GET" else 0
        attempt = 0
        while True:
            request = urllib.request.Request(url, data=data, method=method, headers=merged)
            try:
                with self._open(request, timeout=timeout or self._timeout) as response:
                    raw = response.read()
                    status = response.status
            except urllib.error.HTTPError as error:
                status = error.code
                if attempt < retries and status in (502, 503, 504):
                    attempt += 1
                    time.sleep(0.2 * attempt)
                    continue
                raise ApiError(status, _parse(error.read())) from None
            except urllib.error.URLError:
                if attempt < retries:
                    attempt += 1
                    time.sleep(0.2 * attempt)
                    continue
                raise
            return None if status == 204 or not raw else _parse(raw)
`

export function deriveSdkPy({ doc, parsed, spec, project, packageId }) {
  const filtered = filterDoc(doc, spec.include, spec.exclude)
  const ops = operations(filtered)
  if (ops.length === 0) fail('No api, routes or auth operations are left after include / exclude. Add an @arkzen:api block or check the filters')

  const style = spec.style ?? 'class'
  const auth = spec.auth ?? 'bearer'
  if (!['class', 'functions'].includes(style)) fail(`style must be class or functions (got ${JSON.stringify(style)})`)
  if (!['bearer', 'none'].includes(auth)) fail(`auth must be bearer or none (got ${JSON.stringify(auth)})`)
  const retries = spec.retries ?? 0
  if (!Number.isInteger(retries) || retries < 0 || retries > 10) fail('retries must be a whole number from 0 to 10')

  const base = pascal(String(packageId).replace(/^@[^/]+\//, '').replace(/[-_.]?sdk$/i, '')) || 'Api'
  const clientName = spec.client_name ?? `${base}Client`
  if (!/^[A-Z][A-Za-z0-9]*$/.test(clientName)) fail(`client_name must be a PascalCase identifier (got ${JSON.stringify(clientName)})`)
  const envName = spec.base_url_env ?? `${upperSnake(base)}_BASE_URL`
  if (!/^[A-Z][A-Z0-9_]*$/.test(envName)) fail('base_url_env must be an UPPER_SNAKE_CASE name')
  const defaultUrl = filtered.servers?.[0]?.url ?? 'http://localhost:8000'

  const CLASH = new Set(['request', 'base_url'])
  for (const op of ops) { op.group = snake(op.group); op.name = safePyName(snake(op.name)); if (CLASH.has(op.group)) op.group = `${op.group}_api` }

  // types (models, request bodies, queries, responses) shipped in the same package
  const built = buildPyTypeDeclarations({ doc, parsed, spec, from: 'api' })
  const { names } = requestDeclarations(filtered, operations(filtered))
  const typeNames = built.exported.filter(n => !n.startsWith('_'))

  const authBlock = auth === 'bearer'
    ? '        token = self._token() if callable(self._token) else self._token\n        if token:\n            merged["Authorization"] = "Bearer " + token\n'
    : '        # auth: none, no Authorization header is sent\n'
  const runtime = RUNTIME.replace('__AUTH__', () => authBlock).replace('__DEFAULT_URL__', () => JSON.stringify(defaultUrl)).replace('__ENV__', () => JSON.stringify(envName)).replace('__RETRIES__', () => String(retries))

  // ── operations ──
  const originalOps = operations(filtered)
  const describe = (op, index) => {
    const original = originalOps[index]
    const entry = names.get(original.operationId) ?? {}
    const params = []
    let path = JSON.stringify(op.path)
    let pathExpr = null
    if (op.pathParams.length) pathExpr = 'f' + JSON.stringify(op.path.replace(/\{(\w+)\}/g, (_, n) => `{_p(${safePyName(n)})}`))
    for (const p of op.pathParams) params.push(`${safePyName(p.name)}: ${tsType(p.schema) === 'number' ? 'int' : 'str'}`)
    if (op.body && op.body.required) params.push(`body: ${entry.body}`)
    const optional = []
    if (op.body && !op.body.required) optional.push(`body: Optional[${entry.body}] = None`)
    if (entry.query) optional.push(`query: Optional[${entry.query}] = None`)
    const ret = entry.response ?? (op.response && Object.keys(op.response).length ? built.emitter.typeOf(op.response, `${pascal(op.group)}${pascal(op.name)}Response`) : 'None')
    const kw = 'headers: Optional[Mapping[str, str]] = None, timeout: Optional[float] = None'
    const args = [...params, ...optional]
    const callArgs = [`${JSON.stringify(op.method)}`, pathExpr ?? path]
    if (entry.query) callArgs.push('query=query')
    if (op.body) callArgs.push('body=body', ...(op.body.multipart ? ['multipart=True'] : []))
    callArgs.push('headers=headers', 'timeout=timeout')
    return { args, kw, ret, callArgs, entry }
  }
  const groups = new Map()
  ops.forEach((op, i) => { if (!groups.has(op.group)) groups.set(op.group, []); groups.get(op.group).push({ op, i }) })

  const lines = []
  const sig = (selfName, d) => [selfName, ...d.args].filter(Boolean).join(', ') + `, *, ${d.kw}`
  if (style === 'class') {
    for (const [group, list] of groups) {
      lines.push(`class _${pascal(group)}Api:`, '    def __init__(self, client: ApiClient) -> None:', '        self._client = client', '')
      for (const { op, i } of list) {
        const d = describe(op, i)
        const call = `self._client.request(${d.callArgs.join(', ')})`
        lines.push(`    def ${op.name}(${sig('self', d)}) -> ${d.ret}:`, `        """${op.method} ${op.path}${op.summary ? ` : ${op.summary}` : ''}"""`, d.ret === 'None' ? `        ${call}\n        return None` : `        return cast(${d.ret}, ${call})`, '')
      }
      lines.push('')
    }
    lines.push(`class ${clientName}(ApiClient):`, `    """Typed client: ${[...groups.keys()].map(g => `client.${g}`).join(', ')}."""`, '',
      '    def __init__(',
      '        self,',
      '        base_url: Optional[str] = None,',
      '        token: TokenSource = None,',
      '        headers: Optional[Mapping[str, str]] = None,',
      '        retries: int = DEFAULT_RETRIES,',
      '        timeout: float = 30.0,',
      '        opener: Optional[Callable[..., Any]] = None,',
      '    ) -> None:',
      '        super().__init__(base_url, token, headers, retries, timeout, opener)',
      ...[...groups.keys()].map(g => `        self.${g} = _${pascal(g)}Api(self)`), '')
  } else {
    ops.forEach((op, i) => {
      const d = describe(op, i)
      const fn = snake(`${op.group}_${op.name}`)
      const call = `client.request(${d.callArgs.join(', ')})`
      lines.push(`def ${fn}(${sig('client: ApiClient', d)}) -> ${d.ret}:`, `    """${op.method} ${op.path}${op.summary ? ` : ${op.summary}` : ''}"""`, d.ret === 'None' ? `    ${call}\n    return None` : `    return cast(${d.ret}, ${call})`, '', '')
    })
  }
  if (auth === 'none') { /* TokenSource kept for API symmetry */ }

  const publicNames = ['ApiClient', 'ApiError', 'TokenSource', ...(style === 'class' ? [clientName] : ops.map(o => snake(`${o.group}_${o.name}`)))]
  const client = [
    `# ${HEADER}`,
    'from __future__ import annotations',
    '',
    `__all__ = [${publicNames.map(n => JSON.stringify(n)).join(', ')}]`,
    '',
    runtime,
    '',
    `from .types import (\n${typeNames.map(n => `    ${n},`).join('\n')}\n)`,
    '',
    '',
    ...lines,
  ].join('\n').replace(/\n{4,}/g, '\n\n\n')
  // imports must come first: move the runtime imports above the types import (they already are) and keep typing helpers
  const typesPy = [`# ${HEADER}`, 'from __future__ import annotations', '', PY_TYPING_IMPORT, '', '', built.emitter.source(), ''].join('\n')

  const exportNames = ['ApiClient', 'ApiError', ...(style === 'class' ? [clientName] : [])]
  const init = [
    `# ${HEADER}`,
    `from .client import (\n${publicNames.map(n => `    ${n},`).join('\n')}\n)`,
    `from .types import (\n${typeNames.map(n => `    ${n},`).join('\n')}\n)`,
    '',
    `__all__ = [\n${[...publicNames, ...typeNames].map(n => `    ${JSON.stringify(n)},`).join('\n')}\n]`,
    '',
  ].join('\n')

  // ── verification ──
  const plan = ops.map((op, i) => {
    const values = op.pathParams.map(p => (tsType(p.schema) === 'number' ? 7 : 'abc'))
    let n = 0
    const resolved = op.path.replace(/\{(\w+)\}/g, () => encodeURIComponent(String(values[n++])))
    const o = originalOps[i]
    return { group: op.group, name: op.name, fn: snake(`${op.group}_${op.name}`), method: op.method, path: resolved, pathArgs: values, body: op.body ? sampleValue(op.body.schema, filtered) : null, hasBody: !!op.body, multipart: !!op.body?.multipart, status: o.status }
  })
  const mock = [
    'import json, threading, urllib.error',
    'from http.server import BaseHTTPRequestHandler, HTTPServer',
    'import __PACKAGE__ as sdk',
    `PLAN = json.loads(${JSON.stringify(JSON.stringify(plan))})`,
    `STYLE = ${JSON.stringify(style)}`,
    `AUTH = ${JSON.stringify(auth)}`,
    'seen = []',
    'state = {"status": 200}',
    'class Handler(BaseHTTPRequestHandler):',
    '    def _handle(self):',
    '        length = int(self.headers.get("Content-Length") or 0)',
    '        body = self.rfile.read(length).decode("utf-8", "replace") if length else ""',
    '        seen.append({"method": self.command, "url": self.path, "auth": self.headers.get("Authorization"), "type": self.headers.get("Content-Type") or "", "body": body})',
    '        if state["status"] == 422:',
    '            payload = json.dumps({"message": "Invalid", "errors": {"name": ["is required"]}}).encode()',
    '            self.send_response(422)',
    '        else:',
    '            payload = b"{}"',
    '            self.send_response(200)',
    '        self.send_header("Content-Type", "application/json")',
    '        self.send_header("Content-Length", str(len(payload)))',
    '        self.end_headers()',
    '        self.wfile.write(payload)',
    '    do_GET = do_POST = do_PUT = do_PATCH = do_DELETE = _handle',
    '    def log_message(self, *args):',
    '        pass',
    'server = HTTPServer(("127.0.0.1", 0), Handler)',
    'threading.Thread(target=server.serve_forever, daemon=True).start()',
    'base_url = "http://127.0.0.1:%d" % server.server_address[1]',
    'try:',
    '    kwargs = {"token": (lambda: "tok-1")} if AUTH == "bearer" else {}',
    `    client = sdk.${style === 'class' ? clientName : 'ApiClient'}(base_url, **kwargs)`,
    '    def call(p):',
    '        args = list(p["pathArgs"])',
    '        if p["hasBody"]: args.append(p["body"])',
    '        if STYLE == "class": return getattr(getattr(client, p["group"]), p["name"])(*args)',
    '        return getattr(sdk, p["fn"])(client, *args)',
    '    for p in PLAN:',
    '        del seen[:]',
    '        call(p)',
    '        got = seen[0] if seen else None',
    '        label = p["method"] + " " + p["path"]',
    '        if got is None: raise SystemExit(label + ": no request reached the server")',
    '        if got["method"] != p["method"]: raise SystemExit(label + ": sent method " + got["method"])',
    '        if got["url"].split("?")[0] != p["path"]: raise SystemExit(label + ": sent path " + got["url"])',
    '        if AUTH == "bearer" and got["auth"] != "Bearer tok-1": raise SystemExit(label + ": Authorization header was " + str(got["auth"]))',
    '        if AUTH == "none" and got["auth"]: raise SystemExit(label + ": sent an Authorization header although auth is none")',
    '        if p["hasBody"] and not p["multipart"] and json.loads(got["body"]) != p["body"]: raise SystemExit(label + ": body was " + got["body"])',
    '        if p["multipart"] and not got["type"].startswith("multipart/form-data"): raise SystemExit(label + ": multipart body expected, content-type was " + got["type"])',
    '    state["status"] = 422',
    '    first = PLAN[0]',
    '    caught = None',
    '    try: call(first)',
    '    except sdk.ApiError as error: caught = error',
    '    if caught is None or caught.status != 422 or not caught.errors or "name" not in caught.errors: raise SystemExit("a 422 response did not become an ApiError with errors: " + repr(caught))',
    '    print(json.dumps({"operations": len(PLAN)}))',
    'finally:',
    '    server.shutdown()',
  ].join('\n')

  // mypy --strict on typed calls (never executed)
  const typed = []
  ops.forEach((op, i) => {
    const d = describe(op, i)
    const values = op.pathParams.map(p => (tsType(p.schema) === 'number' ? '7' : '"abc"'))
    const body = op.body && !op.body.multipart ? pyLiteral(sampleValue(op.body.schema, filtered)) : null
    const args = [...values, ...(body !== null ? [body] : [])]
    if (op.body && op.body.multipart) return
    const fn = snake(`${op.group}_${op.name}`)
    typed.push(style === 'class' ? `    client.${op.group}.${op.name}(${args.join(', ')})` : `    ${fn}(client, ${args.join(', ')})`)
  })
  const mypyScript = [
    'from __future__ import annotations',
    `from __PACKAGE__ import ${style === 'class' ? clientName : `ApiClient, ${ops.filter(o => !(o.body && o.body.multipart)).map(o => snake(`${o.group}_${o.name}`)).join(', ')}`}`,
    '',
    '',
    `def typed_calls(client: ${style === 'class' ? clientName : 'ApiClient'}) -> None:`,
    ...(typed.length ? typed : ['    pass']),
    '',
    'print("typed")',
  ].join('\n')

  return {
    files: [{ rel: '__init__.py', raw: init }, { rel: 'types.py', raw: typesPy }, { rel: 'client.py', raw: client }],
    dataFiles: [], tests: [], testFiles: [], typed: true,
    symbols: exportNames, consumerInstall: ['mypy'],
    consumerChecks: [
      { name: 'client talks HTTP (mock server)', file: 'check_sdk.py', data: {}, source: mock, run: true },
      { name: 'typed calls with mypy --strict (installed package)', file: 'check_typed_calls.py', data: {}, source: mypyScript, mypy: true, run: false },
    ],
    warnings: [], stats: { operations: ops.length, clientName }, description: `Typed HTTP client for ${ops.length} operation(s), no dependencies`,
  }
}

// ============================================================
// PLUFF PACKAGE GENERATOR: Packagist / Composer (PHP) v1.0
//
//   pkg:source:php:<name>  src/<Class>.php (class name from the source, or <name>)   pkg:test:php:<name>  tests/<Class>Test.php (phpunit added)
//   pkg:target:packagist   name (vendor/package), php, require, require_dev, namespace
//
// Packagist reads your git repository, so there is no archive: the output folder is the repository content. Tag a
// version in git and submit the repository on packagist.org; Pluffy does neither.
// The PSR-4 namespace defaults to Vendor\Package (from the name) and maps to src/. Sources must declare it.
// Static checks (everywhere): composer.json is valid JSON with the required fields, every PHP file starts with <?php and
// declares the PSR-4 namespace, verify.import symbols are declared. With php and composer installed: php -l, composer
// validate --strict, phpunit, and a throwaway project that requires the package from a path repository.
// Supported kind: library.
// ============================================================

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { run } from '../common/run.js'
import { basics, buildRegistry, pascal, safeRel, step, symbolCheck, tail, toolVersion, unverifiedTool } from './common.js'

const NAME_RE = /^[a-z0-9](?:[_.-]?[a-z0-9]+)*\/[a-z0-9](?:(?:[_.]|-{1,2})?[a-z0-9]+)*$/
const nsOf = text => (text.match(/^\s*namespace\s+([A-Za-z_\\][\w\\]*)\s*;/m) ?? [])[1]
const classOf = text => (text.match(/^\s*(?:final\s+|abstract\s+|readonly\s+)*(?:class|interface|trait|enum)\s+([A-Za-z_]\w*)/m) ?? [])[1]

function planner({ tatemono, pkg }) {
  const b = basics({ registry: 'packagist', tatemono, pkg, lang: 'php', kinds: ['library'] })
  const { fail, project, target } = b
  const name = target.name
  if (typeof name !== 'string' || !NAME_RE.test(name)) fail('@arkzen:pkg:target:packagist needs name: vendor/package in lowercase (for example acme/greeter)')
  const [vendor, pack] = name.split('/')
  const namespace = String(target.namespace ?? `${pascal(vendor)}\\${pascal(pack)}`).replace(/\\+$/, '')
  if (!/^[A-Za-z_]\w*(\\[A-Za-z_]\w*)*$/.test(namespace)) fail(`namespace must look like Vendor\\Package (got ${JSON.stringify(namespace)})`)

  const files = b.sources.map(s => ({ rel: safeRel(fail, `@arkzen:pkg:source:php:${s.name}`, `src/${s.header.path ?? `${classOf(s.raw) ?? pascal(s.name)}.php`}`), content: s.raw }))
  for (const t of b.tests) files.push({ rel: safeRel(fail, `@arkzen:pkg:test:php:${t.name}`, `tests/${t.header.path ?? `${classOf(t.raw) ?? `${pascal(t.name)}Test`}.php`}`), content: t.raw })
  if (new Set(files.map(f => f.rel)).size !== files.length) fail('Two blocks write to the same file')

  const composer = {
    name,
    ...(b.description ? { description: b.description } : {}),
    type: 'library',
    ...(project.license ? { license: project.license } : {}),
    ...(project.author ? { authors: [{ name: project.author }] } : {}),
    ...(Array.isArray(project.keywords) ? { keywords: project.keywords } : {}),
    ...(project.homepage ? { homepage: project.homepage } : {}),
    ...(project.bugs ? { support: { issues: project.bugs } } : {}),
    require: { php: String(target.php ?? '^8.1'), ...(target.require ?? {}) },
    'require-dev': { ...(b.tests.length ? { 'phpunit/phpunit': '^10.5' } : {}), ...(target.require_dev ?? {}) },
    autoload: { 'psr-4': { [`${namespace}\\`]: 'src/' } },
    ...(b.tests.length ? { 'autoload-dev': { 'psr-4': { [`${namespace}\\Tests\\`]: 'tests/' } } } : {}),
    'minimum-stability': 'stable',
  }
  if (Object.keys(composer['require-dev']).length === 0) delete composer['require-dev']
  files.push({ rel: 'composer.json', content: JSON.stringify(composer, null, 4) })
  if (b.tests.length) files.push({ rel: 'phpunit.xml.dist', content: '<?xml version="1.0" encoding="UTF-8"?>\n<phpunit bootstrap="vendor/autoload.php" colors="false">\n    <testsuites>\n        <testsuite name="tests">\n            <directory>tests</directory>\n        </testsuite>\n    </testsuites>\n</phpunit>' })

  const declares = (text, sym) => new RegExp(`\\b(?:class|interface|trait|enum|function)\\s+${sym.split('\\').pop()}\\b`).test(text)
  return {
    name, version: b.version, license: project.license, author: project.author, files, symbols: b.symbols, tools: {},
    warnings: ['Packagist takes the version from your git tag; Pluffy writes no "version" into composer.json on purpose.'],
    readme: `# ${name}\n\n${b.description}\n\n## Install\n\n\`\`\`sh\ncomposer require ${name}\n\`\`\`\n`,
    sourceTexts: b.sources.map(s => s.raw),
    staticChecks: [
      ({ staging, steps }) => {
        try {
          const c = JSON.parse(fs.readFileSync(path.join(staging, 'composer.json'), 'utf8'))
          const ok = c.name === name && c.autoload?.['psr-4']
          step(steps, 'composer.json is valid', ok ? 'passed' : 'failed', ok ? `${c.name}, PSR-4 ${Object.keys(c.autoload['psr-4'])[0]}` : 'name or autoload missing')
        } catch (error) { step(steps, 'composer.json is valid', 'failed', error.message) }
      },
      ({ steps }) => {
        const problems = []
        for (const f of files.filter(x => x.rel.startsWith('src/') && x.rel.endsWith('.php'))) {
          if (!f.content.trimStart().startsWith('<?php')) problems.push(`${f.rel} does not start with <?php`)
          const ns = nsOf(f.content)
          if (!ns || !(ns === namespace || ns.startsWith(`${namespace}\\`))) problems.push(`${f.rel} must declare namespace ${namespace} (found ${ns ?? 'none'})`)
        }
        step(steps, 'PHP files and PSR-4 namespace', problems.length ? 'failed' : 'passed', problems.length ? problems.join('; ') : `${files.filter(f => f.rel.endsWith('.php')).length} file(s), namespace ${namespace}`)
      },
      symbolCheck('classes and functions', declares),
    ],
    toolchain: ({ staging, plan, steps, log }) => {
      const php = toolVersion('php', ['--version'])
      const composerV = toolVersion('composer', ['--version'])
      plan.tools.php = php
      plan.tools.composer = composerV
      if (!php) return unverifiedTool(steps, 'php -l, composer validate, phpunit', 'php', 'Install PHP and Composer and build again.')
      log(`checking ${name} with ${php}`)
      const lint = files.filter(f => f.rel.endsWith('.php')).map(f => ({ f, r: run('php', ['-l', f.rel], { cwd: staging, timeout: 60000 }) })).filter(x => !x.r.ok)
      step(steps, 'php -l (syntax)', lint.length ? 'failed' : 'passed', lint.length ? lint.map(x => tail(x.r.stdout + x.r.stderr, 2)).join('; ') : 'every file parses')
      if (!composerV) return unverifiedTool(steps, 'composer validate, phpunit and the consumer project', 'composer', 'Install Composer and build again.')
      const valid = run('composer', ['validate', '--strict', '--no-check-publish'], { cwd: staging, timeout: 120000 })
      step(steps, 'composer validate --strict', valid.ok ? 'passed' : 'failed', valid.ok ? 'composer.json is valid' : tail(valid.stdout + valid.stderr))
      if (b.tests.length) {
        const install = run('composer', ['install', '--no-interaction', '--quiet'], { cwd: staging, timeout: 900000 })
        const test = install.ok ? run(path.join('vendor', 'bin', 'phpunit'), [], { cwd: staging, timeout: 600000 }) : install
        step(steps, 'phpunit', test.ok ? 'passed' : 'failed', test.ok ? 'tests pass' : tail(test.stdout + test.stderr))
      }
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-php-consumer-'))
      try {
        const repo = staging.replace(/\\/g, '/')
        fs.writeFileSync(path.join(tmp, 'composer.json'), JSON.stringify({ repositories: [{ type: 'path', url: repo, options: { symlink: false } }], require: { [name]: '*@dev' } }, null, 2))
        const checks = plan.symbols.map(s => `if (!(class_exists('${namespace}\\\\${s}') || interface_exists('${namespace}\\\\${s}') || function_exists('${namespace}\\\\${s}') || enum_exists('${namespace}\\\\${s}') || trait_exists('${namespace}\\\\${s}'))) { fwrite(STDERR, "${s} is not autoloadable\\n"); exit(1); }`)
        fs.writeFileSync(path.join(tmp, 'check.php'), `<?php\nrequire __DIR__ . '/vendor/autoload.php';\n${checks.join('\n')}\necho "ok";\n`)
        const install = run('composer', ['install', '--no-interaction', '--quiet'], { cwd: tmp, timeout: 900000 })
        const r = install.ok ? run('php', ['check.php'], { cwd: tmp, timeout: 60000 }) : install
        step(steps, 'consumer project requires the package and autoloads it', r.ok ? 'passed' : 'failed', r.ok ? 'installed from a path repository, symbols autoload' : tail(r.stdout + r.stderr))
      } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
    },
  }
}

export const buildPackagistPackage = opts => buildRegistry({ ...opts, registry: 'packagist', planner })

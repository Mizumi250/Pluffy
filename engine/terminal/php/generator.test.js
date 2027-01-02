import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { readTatemono } from '../common/read.js'
import { buildModel } from '../common/model.js'
import { generatePhp, checkSupportedPhp, namespaceFor, classNames, splitImports, phpstr } from './generator.js'
import { GenerateError } from '../ts/generator.js'
import { checkPhpImports, importsOf } from './checks.js'
import { launcherScript, launcherCmd } from './build.js'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-term-php-'))
let n = 0
const dir = () => path.join(tmp, `p${n++}`)
const read = (out, rel) => fs.readFileSync(path.join(out, rel), 'utf8')

async function modelOf(name) {
  const r = await readTatemono(name)
  assert.equal(r.valid, true, r.errors.join('\n'))
  return buildModel(r.parsed, { sourceDir: path.dirname(r.file) })
}

test('the php fixture generates the layout, the runtime and nothing refers to Pluffy', async () => {
  const out = dir()
  const result = generatePhp(await modelOf('term-php-features'), out)
  for (const f of ['README.md', '.gitignore', 'composer.json', 'main.php', 'autoload.php', 'src/Term/Parse.php', 'src/Term/App.php', 'src/Cli/Program.php', 'src/Cli/Completions.php', 'src/Commands/StatusHandler.php', 'src/Commands/DbSeedRunHandler.php', 'src/Scripts/Text.php', 'tests/TextTest.php', 'tests/ExamplesTest.php', 'tests/AllTests.php', 'tests/run.php']) {
    assert.ok(fs.existsSync(path.join(out, f)), `${f} is missing`)
  }
  assert.equal(result.namespace, 'Example\\PhpFeatures')
  assert.deepEqual(checkPhpImports(out, { namespace: result.namespace }), [])
  for (const f of result.files) assert.doesNotMatch(read(out, f), /arkzen|pluffy|__NS__/i, f)
})

test('Program.php carries aliases, hidden, deprecated, a switch that is on by default, env, choices and the default command', async () => {
  const out = dir()
  generatePhp(await modelOf('term-php-features'), out)
  const app = read(out, 'src/Cli/Program.php')
  assert.match(app, /\/\/ Generated/)
  assert.match(app, /->aliases\("m"\)/)
  assert.match(app, /->hidden\(\)/)
  assert.match(app, /->deprecated\("use status instead"\)/)
  assert.match(app, /->negate\(\)/)
  assert.match(app, /->env\("GREET_STYLE"\)/)
  assert.match(app, /->choices\("plain", "fancy"\)/)
  assert.match(app, /"status", \$commands\)/)
  assert.match(app, /\[\\Example\\PhpFeatures\\Commands\\StatusHandler::class, 'execute'\]/)
})

test('a handler file hoists the use lines, wraps the block in a class and exposes execute', async () => {
  const out = dir()
  generatePhp(await modelOf('term-php-features'), out)
  const text = read(out, 'src/Commands/GreetHandler.php')
  assert.match(text, /^<\?php\n\ndeclare\(strict_types=1\);\n\nnamespace Example\\PhpFeatures\\Commands;\n/)
  assert.match(text, /use Example\\PhpFeatures\\Term\\Ctx;\n[\s\S]*use Example\\PhpFeatures\\Scripts\\Text;\n\nfinal class GreetHandler\n\{/)
  assert.match(text, /public static function execute\(Ctx \$ctx\): int\n    \{\n        return self::run\(\$ctx\);/)
})

test('without package_name the namespace comes from the binary name', async () => {
  const model = await modelOf('term-php-features')
  model.runtimes.php.packageName = null
  assert.equal(namespaceFor(model), 'Phpfeatures')
  model.project.binary = 'my-tool'
  assert.equal(namespaceFor(model), 'MyTool')
  model.project.binary = '2go'
  assert.equal(namespaceFor(model), 'App2go')
  model.runtimes.php.packageName = 'Acme.Tools'
  assert.equal(namespaceFor(model), 'Acme\\Tools')
})

test('what the php runtime cannot do yet is refused with the reason', async () => {
  for (const name of ['term-rs-prompts', 'term-rs-data', 'term-rs-snake', 'term-rs-assets']) {
    const model = await modelOf(name)
    model.runtimes.php = { lang: 'php', framework: null, dependencies: {}, devDependencies: {}, minVersion: null, packageName: null, modulePath: null }
    model.project.runtimes = ['php']
    const { errors } = checkSupportedPhp(model)
    assert.ok(errors.length > 0, `${name} should be refused`)
    assert.match(errors.join('\n'), /not generated for php yet/)
    assert.throws(() => generatePhp(model, dir()), GenerateError)
  }
})

test('a handler without run, with a namespace line, <?php or its own class is refused', async () => {
  const model = await modelOf('term-php-features')
  model.handlers.php.status.raw = 'static function other(): void {}'
  assert.match(checkSupportedPhp(model).errors.join('\n'), /must define "static function run\(Ctx \$ctx\): int"/)
  model.handlers.php.status.raw = 'namespace x;\nstatic function run(Ctx $ctx): int { return 0; }'
  assert.match(checkSupportedPhp(model).errors.join('\n'), /must not start with a namespace line/)
  model.handlers.php.status.raw = '<?php\nstatic function run(Ctx $ctx): int { return 0; }'
  assert.match(checkSupportedPhp(model).errors.join('\n'), /must not contain <\?php/)
  model.handlers.php.status.raw = 'final class Handler { static function run(Ctx $ctx): int { return 0; } }'
  assert.match(checkSupportedPhp(model).errors.join('\n'), /must not declare a class/)
})

test('dependencies, a bad namespace and a too old min_version are refused', async () => {
  const model = await modelOf('term-php-features')
  model.runtimes.php.dependencies = { 'symfony/console': '^7.0' }
  assert.match(checkSupportedPhp(model).errors.join('\n'), /dependencies are not supported yet/)
  model.runtimes.php.dependencies = {}
  model.runtimes.php.packageName = 'Com\\9bad'
  assert.match(checkSupportedPhp(model).errors.join('\n'), /package_name/)
  model.runtimes.php.packageName = 'Com\\Class'
  assert.match(checkSupportedPhp(model).errors.join('\n'), /package_name/)
  model.runtimes.php.packageName = 'Com\\Ok'
  model.runtimes.php.minVersion = '7.4'
  assert.match(checkSupportedPhp(model).errors.join('\n'), /min_version/)
})

test('a folder that is not ours is left alone, and the tatemono folder is never the output', async () => {
  const model = await modelOf('term-php-features')
  const foreign = dir()
  fs.mkdirSync(foreign, { recursive: true })
  fs.writeFileSync(path.join(foreign, 'notes.txt'), 'mine')
  assert.throws(() => generatePhp(model, foreign), /not empty and was not made by this generator/)
  assert.equal(read(foreign, 'notes.txt'), 'mine')
  assert.throws(() => generatePhp(model, model.sourceDir), /overlaps the tatemono folder/)
})

test('a rebuild into our own folder keeps bin and removes stale files', async () => {
  const model = await modelOf('term-php-features')
  const out = dir()
  generatePhp(model, out)
  fs.mkdirSync(path.join(out, 'bin'), { recursive: true })
  fs.writeFileSync(path.join(out, 'bin', 'keep'), 'x')
  fs.writeFileSync(path.join(out, 'stale.php'), 'x')
  generatePhp(model, out)
  assert.ok(fs.existsSync(path.join(out, 'bin', 'keep')))
  assert.ok(!fs.existsSync(path.join(out, 'stale.php')))
})

test('class names avoid keywords and clashes and repeat with a number', () => {
  const c = classNames(['my-script', 'my_script', 'string', 'value', 'db.seed'])
  assert.equal(c.get('my-script'), 'MyScript')
  assert.equal(c.get('my_script'), 'MyScript2')
  assert.equal(c.get('string'), 'StringScript')
  assert.equal(c.get('value'), 'ValueScript')
  assert.equal(c.get('db.seed'), 'DbSeed')
  assert.equal(classNames(['text'], 'Test').get('text'), 'TextTest')
  assert.equal(classNames(['2fa'], 'Handler').get('2fa'), 'T2faHandler')
})

test('use lines at the top of a block are separated from the body', () => {
  const r = splitImports('\n// a note\nuse Foo\\Bar;\nuse function strlen;\nuse A\\{B, C};\n\nstatic function run(Ctx $ctx): int { return 0; }')
  assert.deepEqual(r.imports, ['use Foo\\Bar;', 'use function strlen;', 'use A\\{B, C};'])
  assert.match(r.body, /^\/\/ a note\nstatic function run/)
  assert.equal(splitImports('static function run(Ctx $c): int { return 0; }').imports.length, 0)
})

test('phpstr writes a double quoted PHP string that never interpolates', () => {
  assert.equal(phpstr('a"b\\c\nd'), '"a\\"b\\\\c\\nd"')
  assert.equal(phpstr('$x {$y}'), '"\\$x {\\$y}"')
  assert.equal(phpstr('\u001b[0m'), '"\\x1b[0m"')
  assert.equal(phpstr('日本'), '"日本"')
})

test('import checks: Pluffy and other libraries are found, PHP and the project are fine', () => {
  const out = dir()
  fs.mkdirSync(out, { recursive: true })
  fs.writeFileSync(path.join(out, 'A.php'), '<?php\n\nnamespace Mine;\n\nuse DateTimeImmutable;\nuse Mine\\Term\\Ctx;\nuse Symfony\\Component\\Console\\Command;\nuse X\\Arkzen\\Engine;\nuse Random\\Randomizer;\n')
  fs.writeFileSync(path.join(out, 'B.php'), '<?php\nrequire __DIR__ . "/vendor/autoload.php";\n')
  const problems = checkPhpImports(out, { namespace: 'Mine' })
  assert.equal(problems.length, 3)
  assert.match(problems.join('\n'), /Symfony/)
  assert.match(problems.join('\n'), /points at Pluffy/)
  assert.match(problems.join('\n'), /vendor\//)
  assert.deepEqual(importsOf('use A\\B;\nuse function c\\d;\n// use No\\Way;\nuse E\\{F, G as H};\n').map(i => i.name), ['A\\B', 'c\\d', 'E\\F', 'E\\G'])
})

test('the launchers follow symbolic links and honour PHP_BIN', () => {
  const text = launcherScript('tool')
  assert.match(text, /^#!\/bin\/sh/)
  assert.match(text, /readlink/)
  assert.match(text, /exec "\$\{PHP_BIN:-php\}" "\$dir\/\.\.\/main\.php" "\$@"/)
  assert.match(launcherCmd(), /PHP_BIN/)
  assert.match(launcherCmd(), /\r\n/)
})

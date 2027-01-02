// Generates a standalone PHP command line program from a terminal model.
//
// The output uses PHP and its standard library only: a small argument parser and help printer written for this generator
// stand where symfony/console would be, so it runs with `php` and needs no Composer install. Nothing in the output refers
// to Pluffy (rule 1). Behavior and messages match the TypeScript, Python, Rust, Go and Java programs.
// Layout of the generated project (NS is the namespace, from package_name):
//   README.md  .gitignore  composer.json (no dependencies, only the autoload map)
//   main.php                       starts the program
//   autoload.php                   the class loader: NS\ is src/, NS\Tests\ is tests/ (no Composer needed)
//   src/Term/                      the runtime: values, JSON, output, the parser and the help printer (generated)
//   src/Cli/Program.php            the command table (generated), Cli/Completions.php
//   src/Commands/<Name>Handler.php one class per term:handler:php block
//   src/Scripts/<Name>.php         one class per term:script:php block
//   tests/                         term:test:php blocks, ExamplesTest (from the command examples), AllTests and run.php
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { splitArgs } from '../common/shell.js'
import { COMPLETION_EXTENSION, commandArgs, shellsFor } from '../ts/options.js'
import { completionScript } from '../common/completions.js'
import { buildManPage } from '../common/man.js'
import { GenerateError } from '../ts/generator.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const TEMPLATES = path.join(HERE, 'templates')
export const MIN_PHP = '8.1'
export const MIN_PHP_ID = 80100

// Names PHP keeps for itself: none of them can be a class name, so none is used for a generated class or namespace.
const PHP_RESERVED = new Set(['abstract', 'and', 'array', 'as', 'bool', 'break', 'callable', 'case', 'catch', 'class', 'clone', 'const', 'continue', 'declare', 'default', 'die', 'do', 'echo', 'else', 'elseif', 'empty', 'enddeclare', 'endfor', 'endforeach', 'endif', 'endswitch', 'endwhile', 'enum', 'eval', 'exit', 'extends', 'false', 'final', 'finally', 'float', 'fn', 'for', 'foreach', 'function', 'global', 'goto', 'if', 'implements', 'include', 'include_once', 'instanceof', 'insteadof', 'int', 'interface', 'isset', 'iterable', 'list', 'match', 'mixed', 'namespace', 'never', 'new', 'null', 'numeric', 'object', 'or', 'parent', 'print', 'private', 'protected', 'public', 'readonly', 'require', 'require_once', 'resource', 'return', 'self', 'static', 'string', 'switch', 'throw', 'trait', 'true', 'try', 'unset', 'use', 'var', 'void', 'while', 'xor', 'yield'])
// Class names a script or handler could take that clash with the runtime or the language.
const CLASS_CLASH = new Set(['Closure', 'Exception', 'Error', 'Throwable', 'Stringable', 'Generator', 'ArrayObject', 'Value', 'Obj', 'Ctx', 'Check'])
// Namespaces the PHP distribution itself brings, which a `use` line may name.
const PHP_OWN_NAMESPACES = new Set(['Random', 'Dom', 'Uri'])

const hasTui = model => model.project.mode === 'tui' || model.project.mode === 'hybrid'
const hasCompletionCommand = model => model.commands.some(c => c.builtin === 'completion')

// A PHP string literal in double quotes: \ " and $ are escaped, so nothing inside is ever interpolated.
export function phpstr(value) {
  let out = '"'
  for (const ch of String(value)) {
    const code = ch.codePointAt(0)
    if (ch === '\\') out += '\\\\'
    else if (ch === '"') out += '\\"'
    else if (ch === '$') out += '\\$'
    else if (ch === '\n') out += '\\n'
    else if (ch === '\r') out += '\\r'
    else if (ch === '\t') out += '\\t'
    else if (code < 0x20 || code === 0x7f) out += `\\x${code.toString(16).padStart(2, '0')}`
    else out += ch
  }
  return out + '"'
}

// "my-tool" -> "MyTool": a namespace (or class) word.
const studly = text => text.split(/[^A-Za-z0-9]+/).filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join('')

// The namespace the program lives in. package_name may be written with dots or backslashes.
export function namespaceFor(model) {
  const given = model.runtimes.php?.packageName
  if (given) return String(given).replace(/\./g, '\\').replace(/^\\+|\\+$/g, '')
  let name = studly(String(model.project.binary)) || 'App'
  if (/^\d/.test(name)) name = `App${name}`
  if (PHP_RESERVED.has(name.toLowerCase())) name = `${name}App`
  return name
}

const validNamespace = ns => ns.split('\\').every(p => /^[A-Za-z_][A-Za-z0-9_]*$/.test(p) && !PHP_RESERVED.has(p.toLowerCase()))

// "db.seed-run" -> "DbSeedRun" plus a suffix: a class name. Two names that map to one get a number.
export function classNames(names, suffix = '') {
  const used = new Set()
  const out = new Map()
  for (const name of names) {
    let base = studly(name) || 'X'
    if (/^\d/.test(base)) base = `T${base}`
    base += suffix
    if (CLASS_CLASH.has(base) || PHP_RESERVED.has(base.toLowerCase())) base += 'Script'
    let candidate = base
    for (let i = 2; used.has(candidate.toLowerCase()); i++) candidate = `${base}${i}`
    used.add(candidate.toLowerCase())
    out.set(name, candidate)
  }
  return out
}

const USE_LINE = /^use\s+(?:function\s+|const\s+)?[\w\\]+(?:\s+as\s+\w+)?\s*;$|^use\s+[\w\\]+\\\{[^}]*\}\s*;$/

// The `use` lines at the top of a block, and the rest. Comment lines among them stay with the rest.
export function splitImports(raw) {
  const lines = raw.split('\n')
  const imports = []
  const notes = []
  let k = 0
  for (; k < lines.length; k++) {
    const line = lines[k].trim()
    if (USE_LINE.test(line)) imports.push(line)
    else if (line === '') continue
    else if (/^(\/\/|\/\*|\*|#(?!\[))/.test(line)) notes.push(lines[k])
    else break
  }
  return { imports, body: [...notes, ...lines.slice(k)].join('\n') }
}

const hasRun = raw => /\bstatic\s+function\s+run\s*\(\s*\\?(?:[\w\\]*\\)?Ctx\b/.test(raw)
const wrapProblem = (raw, label) => {
  if (/<\?php|\?>/.test(raw)) return `${label} must not contain <?php or ?>: it is a piece of PHP code, and the generator writes the file around it.`
  if (/^\s*namespace\s/m.test(raw)) return `${label} must not start with a namespace line: the generator adds it, and the class around the block.`
  if (/^\s*declare\s*\(/m.test(raw)) return `${label} must not contain declare(): the generator adds declare(strict_types=1).`
  if (/^\s*(?:final\s+|abstract\s+|readonly\s+)*(?:class|interface|trait|enum)\s/m.test(raw)) return `${label} must not declare a class: the generator wraps the block in one. Write the functions only (use lines may come first).`
  return null
}

// Returns { errors, warnings }. An error means the program would be missing something it declares, so nothing is generated.
export function checkSupportedPhp(model) {
  const errors = [], warnings = []
  const later = what => errors.push(`${what} is not generated for php yet. The php runtime makes command line programs (mode: cli) with commands, arguments, flags, subcommands, built-ins and examples, using PHP and its standard library only.`)
  const runtime = model.runtimes.php
  if (hasTui(model)) later('A terminal UI or game (mode: tui or hybrid)')
  if (model.prompts.length || model.commands.some(c => c.prompt && !c.builtin)) later('Prompts')
  if (model.data.length) later('term:data')
  if (model.config) later('term:config')
  if (model.assets) later('term:assets')
  if (runtime && Object.keys(runtime.dependencies).length) errors.push(`php dependencies are not supported yet (${Object.keys(runtime.dependencies).join(', ')}): the program uses PHP and its standard library only, so it runs with php and needs no Composer install.`)
  if (runtime && Object.keys(runtime.devDependencies).length) errors.push(`php dev_dependencies are not supported yet (${Object.keys(runtime.devDependencies).join(', ')}).`)
  if (runtime && runtime.minVersion) {
    const m = /^(\d+)\.(\d+)$/.exec(String(runtime.minVersion))
    if (!m || Number(m[1]) * 10000 + Number(m[2]) * 100 < MIN_PHP_ID) errors.push(`php min_version "${runtime.minVersion}" must be a PHP version such as ${MIN_PHP}, ${MIN_PHP} or newer.`)
  }
  const ns = namespaceFor(model)
  if (!validNamespace(ns)) errors.push(`php package_name "${ns}" must be words joined with dots or backslashes (letters, digits and _, not starting with a digit), none of them a PHP keyword.`)
  const unused = []
  if (model.declared.theme) unused.push('theme')
  if (model.declared.keymaps) unused.push('keymaps')
  if (model.declared.screens) unused.push('screens')
  if (model.declared.loops) unused.push('loops')
  if (unused.length && !hasTui(model)) warnings.push(`not used by a command line program: ${unused.join(', ')}.`)
  for (const c of model.commands) {
    if (c.builtin) continue
    const handler = model.handlers.php?.[c.name]
    if (!handler) { errors.push(`command "${c.name}" has no @arkzen:term:handler:php block`); continue }
    const label = `@arkzen:term:handler:php:${handler.file}`
    if (!hasRun(handler.raw)) errors.push(`${label} must define "static function run(Ctx $ctx): int".`)
    else {
      const problem = wrapProblem(handler.raw, label)
      if (problem) errors.push(problem)
    }
  }
  for (const s of model.scripts.php ?? []) { const p = wrapProblem(s.raw, `@arkzen:term:script:php:${s.name}`); if (p) errors.push(p) }
  for (const t of model.tests.php ?? []) { const p = wrapProblem(t.raw, `@arkzen:term:test:php:${t.name}`); if (p) errors.push(p) }
  return { errors, warnings }
}

const TYPE_OF = { string: 'STR', path: 'STR', text: 'STR', date: 'STR', choice: 'STR', int: 'INT', float: 'FLOAT', bool: 'BOOL', tags: 'TAGS' }
const tyOf = type => `Ty::${TYPE_OF[type] ?? 'STR'}`
const defaultText = value => (value === true ? 'true' : value === false ? 'false' : Array.isArray(value) ? value.join(',') : String(value))
const hasDefault = v => v !== undefined && v !== null

function helpAfter(model, cmd) {
  const parts = []
  if (cmd.stdin) parts.push('Reads standard input.')
  const codes = Object.entries(cmd.exitCodes)
  if (codes.length) parts.push('Exit codes:\n' + codes.map(([code, meaning]) => `  ${code}  ${meaning}`).join('\n'))
  if (cmd.examples.length) parts.push('Examples:\n' + cmd.examples.map(e => `  $ ${model.project.binary} ${e.cmd}`).join('\n'))
  return parts.join('\n\n')
}

const strList = items => items.map(phpstr).join(', ')

function argExpr(arg) {
  let e = `(new ArgSpec(${phpstr(arg.name)}, ${tyOf(arg.type)}))`
  if (arg.required) e += '->required()'
  if (arg.variadic) e += '->variadic()'
  if (arg.choices?.length) e += `->choices(${strList(arg.choices)})`
  if (hasDefault(arg.default)) e += `->defaultValue(${phpstr(defaultText(arg.default))})`
  if (arg.description) e += `->help(${phpstr(arg.description)})`
  return e
}

function flagExpr(flag) {
  let e = `(new FlagSpec(${phpstr(flag.name)}, ${tyOf(flag.type)}))`
  if (flag.short) e += `->shortName(${phpstr(flag.short)})`
  if (flag.required) e += '->required()'
  if (flag.repeatable) e += '->repeatable()'
  if (flag.type === 'bool' && flag.default === true) e += '->negate()'
  if (flag.choices?.length) e += `->choices(${strList(flag.choices)})`
  if (hasDefault(flag.default) && flag.type !== 'bool') e += `->defaultValue(${phpstr(defaultText(flag.default))})`
  if (flag.env) e += `->env(${phpstr(flag.env)})`
  if (flag.description) e += `->help(${phpstr(flag.description)})`
  return e
}

function buildProgram(model, handlerClasses, ns) {
  const commandExpr = (cmd, depth) => {
    const pad = '    '.repeat(depth)
    const lines = [`(new Command(${phpstr(cmd.leaf)}, ${phpstr(cmd.name)}, ${phpstr(cmd.description)}))`]
    const add = text => lines.push(`${pad}    ${text}`)
    if (cmd.aliases.length) add(`->aliases(${strList(cmd.aliases)})`)
    if (cmd.hidden) add('->hidden()')
    if (cmd.deprecated !== null) add(`->deprecated(${phpstr(cmd.deprecated === true ? '' : cmd.deprecated)})`)
    const after = helpAfter(model, cmd)
    if (after) add(`->after(${phpstr(after)})`)
    const args = commandArgs(model, cmd)
    if (args.length) add(`->args(${args.map(argExpr).join(', ')})`)
    if (cmd.flags.length) add(`->flags(${cmd.flags.map(flagExpr).join(', ')})`)
    if (cmd.output) add(`->output(${phpstr(cmd.output)})`)
    if (cmd.builtin === 'version') add(`->handler(static function (Ctx $ctx): int {\n${pad}        $ctx->out->line(self::VERSION);\n${pad}        return 0;\n${pad}    })`)
    else if (cmd.builtin === 'completion') add(`->handler(static function (Ctx $ctx): int {\n${pad}        $script = Completions::script($ctx->arg('shell')->str());\n${pad}        if ($script === null) {\n${pad}            throw new \\InvalidArgumentException('unknown shell');\n${pad}        }\n${pad}        $ctx->out->write($script);\n${pad}        return 0;\n${pad}    })`)
    else if (!cmd.builtin && handlerClasses.has(cmd.name)) add(`->handler([\\${ns}\\Commands\\${handlerClasses.get(cmd.name)}::class, 'execute'])`)
    if (cmd.children.length) {
      add('->children(')
      lines.push(cmd.children.map(child => `${pad}        ${commandExpr(child, depth + 2)}`).join(',\n'))
      lines.push(`${pad}    )`)
    }
    return lines.join('\n')
  }
  const tops = model.commandTree
  const methods = tops.map((c, i) => `    private static function command${i}(): Command\n    {\n        return ${commandExpr(c, 2)};\n    }\n`)
  return [
    '<?php',
    '',
    '// Generated from the terminal blocks of your tatemono. Edit the handlers in Commands/.',
    'declare(strict_types=1);',
    '',
    `namespace ${ns}\\Cli;`,
    '',
    `use ${ns}\\Term\\App;`,
    `use ${ns}\\Term\\ArgSpec;`,
    `use ${ns}\\Term\\Command;`,
    `use ${ns}\\Term\\Ctx;`,
    `use ${ns}\\Term\\FlagSpec;`,
    `use ${ns}\\Term\\Ty;`,
    '',
    'final class Program',
    '{',
    `    public const BINARY = ${phpstr(model.project.binary)};`,
    `    public const VERSION = ${phpstr(model.project.version)};`,
    '',
    '    /** The whole program: its commands, and what runs when none is given. */',
    '    public static function app(): App',
    '    {',
    '        $commands = [];',
    ...tops.map((_, i) => `        $commands[] = self::command${i}();`),
    `        return new App(self::BINARY, self::VERSION, ${phpstr(model.project.description)}, ${phpstr(model.project.defaultCommand ?? '')}, $commands);`,
    '    }',
    '',
    ...methods,
    '}',
    '',
  ].join('\n')
}

function completionsClass(model, ns) {
  const arms = shellsFor(model).map(s => `            ${phpstr(s)} => ${phpstr(completionScript(model, s))},`)
  return ['<?php', '', '// Generated: the shell completion scripts, printed by the completion command.', 'declare(strict_types=1);', '', `namespace ${ns}\\Cli;`, '', 'final class Completions', '{', '    public static function script(string $shell): ?string', '    {', '        return match ($shell) {', ...arms, '            default => null,', '        };', '    }', '}', ''].join('\n')
}

function cleanDir(outDir) {
  if (!fs.existsSync(outDir)) return
  for (const entry of fs.readdirSync(outDir)) {
    if (entry === 'bin') continue
    fs.rmSync(path.join(outDir, entry), { recursive: true, force: true })
  }
}

function assertSafeOutDir(outDir, sourceDir) {
  const out = path.resolve(outDir)
  if (sourceDir) {
    const src = path.resolve(sourceDir)
    const rel = path.relative(src, out)
    const inside = rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))
    const contains = !path.relative(out, src).startsWith('..') && !path.isAbsolute(path.relative(out, src))
    if (inside || contains) throw new GenerateError(`the output folder ${out} overlaps the tatemono folder ${src}. Choose another --out.`)
  }
  if (!fs.existsSync(out) || fs.readdirSync(out).length === 0) return
  const program = path.join(out, 'src', 'Cli', 'Program.php')
  const ours = fs.existsSync(program) && /^\/\/ Generated/m.test(fs.readFileSync(program, 'utf8'))
  if (!ours) throw new GenerateError(`the output folder ${out} is not empty and was not made by this generator, so it was left alone. Choose an empty folder.`)
}

function write(outDir, rel, text, files) {
  const target = path.join(outDir, rel)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, text)
  files.push(rel)
}

function readmeFor(model) {
  if (model.readme) return model.readme.replace(/^\/\*\s*@arkzen:term:readme\s*\n?/, '').replace(/\n?\/\*\s*@arkzen:term:readme:end\s*\*\/\s*$/, '').trim() + '\n'
  const b = model.project.binary
  return [
    `# ${model.project.name}`,
    '',
    model.project.description,
    '',
    `Needs PHP ${model.runtimes.php?.minVersion ?? MIN_PHP} or newer. There is nothing to install or download.`,
    '',
    '```',
    '# run it',
    'php main.php --help',
    '# or make the launcher bin/' + b + ' and run that',
    '```',
    '',
    'Handlers are in `src/Commands/`, one class each. A script is a class in `src/Scripts/`. Tests are in `tests/`: run them with `php tests/run.php`.',
    '',
    'The program uses PHP and its standard library only. It has no dependencies to download.',
    '',
  ].join('\n')
}

const MAIN_PHP = `<?php

// Starts the program. Generated.
declare(strict_types=1);

if (PHP_VERSION_ID < __ID__) {
    fwrite(STDERR, "error: this program needs PHP __VERSION__ or newer, this is PHP " . PHP_VERSION . "\\n");
    exit(1);
}

require __DIR__ . '/autoload.php';

exit(\\__NS__\\Cli\\Program::app()->main(array_slice($argv, 1)));
`

function autoloadPhp(ns) {
  return `<?php

// A small class loader: ${ns}\\Tests\\ is in tests/, everything else of ${ns}\\ is in src/. Generated.
declare(strict_types=1);

spl_autoload_register(static function (string $class): void {
    $map = [
        ${phpstr(`${ns}\\Tests\\`)} => __DIR__ . '/tests/',
        ${phpstr(`${ns}\\`)} => __DIR__ . '/src/',
    ];
    foreach ($map as $prefix => $dir) {
        if (strncmp($class, $prefix, strlen($prefix)) === 0) {
            $file = $dir . str_replace('\\\\', '/', substr($class, strlen($prefix))) . '.php';
            if (is_file($file)) {
                require $file;
            }
            return;
        }
    }
});
`
}

function composerJson(model, ns) {
  const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'app'
  const data = {
    name: `app/${slug(model.project.binary)}`,
    description: model.project.description,
    type: 'project',
    require: { php: `>=${model.runtimes.php?.minVersion ?? MIN_PHP}` },
    autoload: { 'psr-4': { [`${ns}\\`]: 'src/' } },
    'autoload-dev': { 'psr-4': { [`${ns}\\Tests\\`]: 'tests/' } },
    bin: [`bin/${model.project.binary}`],
  }
  if (model.project.license) data.license = String(model.project.license)
  return JSON.stringify(data, null, 4) + '\n'
}

function examplesTest(model, ns) {
  const rows = []
  for (const c of model.commands) {
    for (const e of c.examples) {
      rows.push(`        [${phpstr(`${model.project.binary} ${e.cmd}`)}, [${splitArgs(e.cmd).map(phpstr).join(', ')}], ${e.expectExit}, ${e.expectStdout === null ? 'null' : phpstr(e.expectStdout)}, ${e.expectStderr === null ? 'null' : phpstr(e.expectStderr)}],`)
    }
  }
  return fs.readFileSync(path.join(TEMPLATES, 'ExamplesTest.php'), 'utf8')
    .replaceAll('__NS__', ns)
    .replace('__BINARY__', phpstr(model.project.binary))
    .replace('__VERSION__', phpstr(model.project.version))
    .replace('__EXAMPLES__', rows.join('\n'))
}

export const launcherName = binary => (process.platform === 'win32' ? `${binary}.cmd` : binary)

// What running and checking a built project needs, without generating it again (used by `verify`).
export function verifyContextPhp(model, outDir) {
  return {
    outDir, files: [], warnings: [], namespace: namespaceFor(model), declared: [],
    launch: { cmd: path.join(outDir, 'bin', launcherName(model.project.binary)), prefix: [] },
  }
}

// Returns { outDir, files, warnings, launch, namespace, declared } or throws GenerateError.
export function generatePhp(model, outDir) {
  const runtime = model.runtimes.php
  if (!runtime) throw new GenerateError('this tatemono does not list php in @arkzen:term:project runtimes')
  const { errors, warnings } = checkSupportedPhp(model)
  if (errors.length) throw new GenerateError(errors.join('\n'))
  const ns = namespaceFor(model)

  const commandNames = model.commands.filter(c => !c.builtin).map(c => c.name)
  const handlerClasses = classNames(commandNames, 'Handler')
  const scriptClasses = classNames((model.scripts.php ?? []).map(s => s.name))
  const testClasses = classNames((model.tests.php ?? []).map(t => t.name), 'Test')

  assertSafeOutDir(outDir, model.sourceDir)
  cleanDir(outDir)
  fs.mkdirSync(outDir, { recursive: true })
  const files = []
  const termUses = `use ${ns}\\Term\\Check;\nuse ${ns}\\Term\\Ctx;\nuse ${ns}\\Term\\Obj;\nuse ${ns}\\Term\\Value;`
  const head = namespace => `<?php\n\ndeclare(strict_types=1);\n\nnamespace ${ns}\\${namespace};\n`

  write(outDir, '.gitignore', 'bin/\nbuild/\nrelease/\nvendor/\ncomposer.lock\n', files)
  write(outDir, 'README.md', readmeFor(model), files)
  write(outDir, 'composer.json', composerJson(model, ns), files)
  write(outDir, 'autoload.php', autoloadPhp(ns), files)
  write(outDir, 'main.php', MAIN_PHP.replace('__ID__', String(MIN_PHP_ID)).replace('__VERSION__', MIN_PHP).replace('__NS__', ns), files)
  for (const f of fs.readdirSync(path.join(TEMPLATES, 'term')).sort()) write(outDir, `src/Term/${f}`, fs.readFileSync(path.join(TEMPLATES, 'term', f), 'utf8').replaceAll('__NS__', ns), files)
  write(outDir, 'src/Cli/Program.php', buildProgram(model, handlerClasses, ns), files)
  if (hasCompletionCommand(model)) write(outDir, 'src/Cli/Completions.php', completionsClass(model, ns), files)
  else write(outDir, 'src/Cli/Completions.php', `${head('Cli')}\nfinal class Completions\n{\n    public static function script(string $shell): ?string\n    {\n        return null;\n    }\n}\n`, files)
  for (const shell of shellsFor(model)) {
    if (model.export?.completions?.length || hasCompletionCommand(model)) write(outDir, `completions/${model.project.binary}.${COMPLETION_EXTENSION[shell]}`, completionScript(model, shell), files)
  }
  if (model.export?.manPage && model.commands.length) write(outDir, `man/${model.project.binary}.1`, buildManPage(model), files)
  for (const name of commandNames) {
    const cls = handlerClasses.get(name)
    const { imports, body } = splitImports(model.handlers.php[name].raw)
    write(outDir, `src/Commands/${cls}.php`, [head('Commands'), termUses, ...imports, '', `final class ${cls}`, '{', '    /** What the program calls. The block below can leave run private. */', '    public static function execute(Ctx $ctx): int', '    {', '        return self::run($ctx);', '    }', '', body, '}', ''].join('\n'), files)
  }
  for (const s of model.scripts.php ?? []) {
    const { imports, body } = splitImports(s.raw)
    const cls = scriptClasses.get(s.name)
    write(outDir, `src/Scripts/${cls}.php`, [head('Scripts'), termUses, ...imports, '', `final class ${cls}`, '{', body, '}', ''].join('\n'), files)
  }
  for (const t of model.tests.php ?? []) {
    const { imports, body } = splitImports(t.raw)
    const cls = testClasses.get(t.name)
    write(outDir, `tests/${cls}.php`, [head('Tests'), termUses, ...imports, '', `final class ${cls}`, '{', body, '}', ''].join('\n'), files)
  }
  write(outDir, 'tests/ExamplesTest.php', examplesTest(model, ns), files)
  const classes = [...testClasses.values(), 'ExamplesTest'].sort()
  write(outDir, 'tests/AllTests.php', fs.readFileSync(path.join(TEMPLATES, 'AllTests.php'), 'utf8').replaceAll('__NS__', ns).replace('__CLASSES__', classes.map(c => `        ${c}::class,`).join('\n')), files)
  write(outDir, 'tests/run.php', fs.readFileSync(path.join(TEMPLATES, 'run.php'), 'utf8').replaceAll('__NS__', ns), files)

  return { ...verifyContextPhp(model, outDir), files, warnings }
}

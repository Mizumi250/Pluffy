// Generates a standalone Java command line program from a terminal model.
//
// The output uses the JDK only: a small argument parser and help printer written for this generator stand where picocli
// would be, so it builds with javac and jar and needs no download. Nothing in the output refers to Pluffy (rule 1).
// Behavior and messages match the TypeScript, Python, Rust and Go programs.
// Layout of the generated project (P is the package path, from package_name):
//   README.md  .gitignore
//   src/main/java/P/Main.java            starts the program
//   src/main/java/P/term/                the runtime: values, JSON, output, the parser and the help printer (generated)
//   src/main/java/P/cli/Program.java     the command table (generated), cli/Completions.java
//   src/main/java/P/commands/<name>/     one package per term:handler:java block, class Handler
//   src/main/java/P/scripts/             one class per term:script:java block
//   src/test/java/P/tests/               term:test:java blocks, ExamplesTest (from the command examples) and AllTests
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
export const MIN_JAVA = 17

const JAVA_RESERVED = new Set(['abstract', 'assert', 'boolean', 'break', 'byte', 'case', 'catch', 'char', 'class', 'const', 'continue', 'default', 'do', 'double', 'else', 'enum', 'extends', 'final', 'finally', 'float', 'for', 'goto', 'if', 'implements', 'import', 'instanceof', 'int', 'interface', 'long', 'native', 'new', 'package', 'private', 'protected', 'public', 'return', 'short', 'static', 'strictfp', 'super', 'switch', 'synchronized', 'this', 'throw', 'throws', 'transient', 'try', 'void', 'volatile', 'while', 'true', 'false', 'null', 'var', 'yield', 'record', 'sealed', 'permits', '_'])
const CLASS_CLASH = new Set(['String', 'Object', 'Math', 'System', 'Process', 'Thread', 'Record', 'Class', 'Integer', 'Long', 'Double', 'Boolean', 'Character', 'Void', 'Number', 'Runtime', 'Enum', 'Iterable', 'Override', 'Deprecated', 'Exception', 'Error', 'Throwable', 'Main', 'Program', 'Handler'])

const hasTui = model => model.project.mode === 'tui' || model.project.mode === 'hybrid'
const hasCompletionCommand = model => model.commands.some(c => c.builtin === 'completion')

// A Java string literal. JSON strings are valid Java strings.
export const jstr = value => JSON.stringify(String(value))

export function packageNameFor(model) {
  const given = model.runtimes.java?.packageName
  if (given) return String(given)
  let name = String(model.project.binary).toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '')
  if (!name || /^\d/.test(name)) name = `app_${name}`
  if (JAVA_RESERVED.has(name)) name = `${name}_`
  return name
}

const validPackage = name => name.split('.').every(p => /^[a-z_][a-z0-9_]*$/.test(p) && !JAVA_RESERVED.has(p))

// "db.migrate" -> "db_migrate": a package name Java can use. Two names that map to one get a number.
export function moduleNames(names) {
  const used = new Set()
  const out = new Map()
  for (const name of names) {
    let base = name.replace(/[^A-Za-z0-9_]+/g, '_').replace(/^(\d)/, 'cmd_$1').toLowerCase()
    if (JAVA_RESERVED.has(base)) base = `${base}_`
    let candidate = base
    for (let i = 2; used.has(candidate); i++) candidate = `${base}_${i}`
    used.add(candidate)
    out.set(name, candidate)
  }
  return out
}

// "my-script" -> "MyScript": a class name. Two names that map to one get a number.
export function classNames(names, suffix = '') {
  const used = new Set()
  const out = new Map()
  for (const name of names) {
    let base = name.split(/[^A-Za-z0-9]+/).filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join('') || 'X'
    if (/^\d/.test(base)) base = `T${base}`
    base += suffix
    if (CLASS_CLASH.has(base)) base += 'Script'
    let candidate = base
    for (let i = 2; used.has(candidate); i++) candidate = `${base}${i}`
    used.add(candidate)
    out.set(name, candidate)
  }
  return out
}

// The import lines at the top of a block, and the rest. Comment lines among them stay with the rest.
export function splitImports(raw) {
  const lines = raw.split('\n')
  const imports = []
  const notes = []
  let k = 0
  for (; k < lines.length; k++) {
    const line = lines[k].trim()
    if (/^import\s+(static\s+)?[\w.*]+\s*;$/.test(line)) imports.push(line)
    else if (line === '') continue
    else if (/^(\/\/|\/\*|\*)/.test(line)) notes.push(lines[k])
    else break
  }
  return { imports, body: [...notes, ...lines.slice(k)].join('\n') }
}

const hasRun = raw => /\bstatic\s+int\s+run\s*\(\s*Ctx\b/.test(raw)

// Returns { errors, warnings }. An error means the program would be missing something it declares, so nothing is generated.
export function checkSupportedJava(model) {
  const errors = [], warnings = []
  const later = what => errors.push(`${what} is not generated for java yet. The java runtime makes command line programs (mode: cli) with commands, arguments, flags, subcommands, built-ins and examples, using the JDK only.`)
  const runtime = model.runtimes.java
  if (hasTui(model)) later('A terminal UI or game (mode: tui or hybrid)')
  if (model.prompts.length || model.commands.some(c => c.prompt && !c.builtin)) later('Prompts')
  if (model.data.length) later('term:data')
  if (model.config) later('term:config')
  if (model.assets) later('term:assets')
  if (runtime && Object.keys(runtime.dependencies).length) errors.push(`java dependencies are not supported yet (${Object.keys(runtime.dependencies).join(', ')}): the program uses the JDK only, so it builds with javac and jar and needs no download.`)
  if (runtime && Object.keys(runtime.devDependencies).length) errors.push(`java dev_dependencies are not supported yet (${Object.keys(runtime.devDependencies).join(', ')}).`)
  if (runtime && runtime.minVersion && !(Number(runtime.minVersion) >= MIN_JAVA && Number.isInteger(Number(runtime.minVersion)))) errors.push(`java min_version "${runtime.minVersion}" must be a whole Java version of ${MIN_JAVA} or newer.`)
  const pkg = packageNameFor(model)
  if (!validPackage(pkg)) errors.push(`java package_name "${pkg}" must be lower case words joined with dots (letters, digits and _), none of them a Java keyword.`)
  const unused = []
  if (model.declared.theme) unused.push('theme')
  if (model.declared.keymaps) unused.push('keymaps')
  if (model.declared.screens) unused.push('screens')
  if (model.declared.loops) unused.push('loops')
  if (unused.length && !hasTui(model)) warnings.push(`not used by a command line program: ${unused.join(', ')}.`)
  for (const c of model.commands) {
    if (c.builtin) continue
    const handler = model.handlers.java?.[c.name]
    if (!handler) errors.push(`command "${c.name}" has no @arkzen:term:handler:java block`)
    else if (!hasRun(handler.raw)) errors.push(`@arkzen:term:handler:java:${handler.file} must define "static int run(Ctx ctx) throws Exception".`)
    else if (/^\s*package\s/m.test(handler.raw)) errors.push(`@arkzen:term:handler:java:${handler.file} must not start with a package line: the generator adds it, and the class around the block.`)
    else if (/\bclass\s+Handler\b/.test(handler.raw)) errors.push(`@arkzen:term:handler:java:${handler.file} must not declare class Handler: the generator wraps the block in it. Write the methods only (imports may come first).`)
  }
  for (const s of model.scripts.java ?? []) if (/^\s*package\s/m.test(s.raw)) errors.push(`@arkzen:term:script:java:${s.name} must not start with a package line: the generator adds it, and the class around the block.`)
  for (const t of model.tests.java ?? []) if (/^\s*package\s/m.test(t.raw)) errors.push(`@arkzen:term:test:java:${t.name} must not start with a package line: the generator adds it, and the class around the block.`)
  return { errors, warnings }
}

const TYPE_OF = { string: 'STR', path: 'STR', text: 'STR', date: 'STR', choice: 'STR', int: 'INT', float: 'FLOAT', bool: 'BOOL', tags: 'TAGS' }
const tyOf = type => `Ty.${TYPE_OF[type] ?? 'STR'}`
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

const strList = items => items.map(jstr).join(', ')

function argExpr(arg) {
  let e = `new ArgSpec(${jstr(arg.name)}, ${tyOf(arg.type)})`
  if (arg.required) e += '.required()'
  if (arg.variadic) e += '.variadic()'
  if (arg.choices?.length) e += `.choices(${strList(arg.choices)})`
  if (hasDefault(arg.default)) e += `.defaultValue(${jstr(defaultText(arg.default))})`
  if (arg.description) e += `.help(${jstr(arg.description)})`
  return e
}

function flagExpr(flag) {
  let e = `new FlagSpec(${jstr(flag.name)}, ${tyOf(flag.type)})`
  if (flag.short) e += `.shortName(${jstr(flag.short)})`
  if (flag.required) e += '.required()'
  if (flag.repeatable) e += '.repeatable()'
  if (flag.type === 'bool' && flag.default === true) e += '.negate()'
  if (flag.choices?.length) e += `.choices(${strList(flag.choices)})`
  if (hasDefault(flag.default) && flag.type !== 'bool') e += `.defaultValue(${jstr(defaultText(flag.default))})`
  if (flag.env) e += `.env(${jstr(flag.env)})`
  if (flag.description) e += `.help(${jstr(flag.description)})`
  return e
}

function buildProgram(model, handlerModules, pkg) {
  const commandExpr = (cmd, depth) => {
    const pad = '    '.repeat(depth)
    const lines = [`new Command(${jstr(cmd.leaf)}, ${jstr(cmd.name)}, ${jstr(cmd.description)})`]
    const add = text => lines.push(`${pad}    ${text}`)
    if (cmd.aliases.length) add(`.aliases(${strList(cmd.aliases)})`)
    if (cmd.hidden) add('.hidden()')
    if (cmd.deprecated !== null) add(`.deprecated(${jstr(cmd.deprecated === true ? '' : cmd.deprecated)})`)
    const after = helpAfter(model, cmd)
    if (after) add(`.after(${jstr(after)})`)
    const args = commandArgs(model, cmd)
    if (args.length) add(`.args(${args.map(argExpr).join(', ')})`)
    if (cmd.flags.length) add(`.flags(${cmd.flags.map(flagExpr).join(', ')})`)
    if (cmd.output) add(`.output(${jstr(cmd.output)})`)
    if (cmd.builtin === 'version') add('.handler(ctx -> {\n' + `${pad}        ctx.out.line(VERSION);\n${pad}        return 0;\n${pad}    })`)
    else if (cmd.builtin === 'completion') add('.handler(ctx -> {\n' + `${pad}        String script = Completions.script(ctx.arg("shell").str());\n${pad}        if (script == null) throw new IllegalArgumentException("unknown shell");\n${pad}        ctx.out.write(script);\n${pad}        return 0;\n${pad}    })`)
    else if (!cmd.builtin && handlerModules.has(cmd.name)) add(`.handler(${pkg}.commands.${handlerModules.get(cmd.name)}.Handler::execute)`)
    if (cmd.children.length) {
      add('.children(')
      lines.push(cmd.children.map(child => `${pad}        ${commandExpr(child, depth + 2)}`).join(',\n'))
      lines.push(`${pad}    )`)
    }
    return lines.join('\n')
  }
  const tops = model.commandTree
  const methods = tops.map((c, i) => `    private static Command command${i}() {\n        return ${commandExpr(c, 2)};\n    }\n`)
  return [
    '// Generated from the terminal blocks of your tatemono. Edit the handlers in commands/.',
    `package ${pkg}.cli;`,
    '',
    'import java.util.ArrayList;',
    'import java.util.List;',
    '',
    `import ${pkg}.term.App;`,
    `import ${pkg}.term.ArgSpec;`,
    `import ${pkg}.term.Command;`,
    `import ${pkg}.term.FlagSpec;`,
    `import ${pkg}.term.Ty;`,
    '',
    'public final class Program {',
    '    private Program() {}',
    '',
    `    public static final String BINARY = ${jstr(model.project.binary)};`,
    `    public static final String VERSION = ${jstr(model.project.version)};`,
    '',
    '    /** The whole program: its commands, and what runs when none is given. */',
    '    public static App app() {',
    '        List<Command> commands = new ArrayList<>();',
    ...tops.map((_, i) => `        commands.add(command${i}());`),
    `        return new App(BINARY, VERSION, ${jstr(model.project.description)}, ${jstr(model.project.defaultCommand ?? '')}, commands);`,
    '    }',
    '',
    ...methods,
    '}',
    '',
  ].join('\n')
}

function completionsClass(model, pkg) {
  const arms = shellsFor(model).map(s => `            case ${jstr(s)}:\n                return ${jstr(completionScript(model, s))};`)
  return ['// Generated: the shell completion scripts, printed by the completion command.', `package ${pkg}.cli;`, '', 'final class Completions {', '    private Completions() {}', '', '    static String script(String shell) {', '        switch (shell) {', ...arms, '            default:', '                return null;', '        }', '    }', '}', ''].join('\n')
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
  const ours = fs.existsSync(path.join(out, 'src', 'main', 'java')) && walkFor(path.join(out, 'src', 'main', 'java'), 'Program.java', /^\/\/ Generated/)
  if (!ours) throw new GenerateError(`the output folder ${out} is not empty and was not made by this generator, so it was left alone. Choose an empty folder.`)
}

function walkFor(dir, name, pattern) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name)
    if (entry.isDirectory()) { if (walkFor(p, name, pattern)) return true }
    else if (entry.name === name && pattern.test(fs.readFileSync(p, 'utf8'))) return true
  }
  return false
}

function write(outDir, rel, text, files) {
  const target = path.join(outDir, rel)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, text)
  files.push(rel)
}

function readmeFor(model, pkg) {
  if (model.readme) return model.readme.replace(/^\/\*\s*@arkzen:term:readme\s*\n?/, '').replace(/\n?\/\*\s*@arkzen:term:readme:end\s*\*\/\s*$/, '').trim() + '\n'
  const b = model.project.binary
  return [
    `# ${model.project.name}`,
    '',
    model.project.description,
    '',
    'Needs a JDK (17 or newer) to build and a JRE to run.',
    '',
    '```',
    '# build: compile, then make bin/' + b + '.jar and the launcher bin/' + b,
    'mkdir -p build/classes bin',
    'javac --release 17 -d build/classes $(find src/main/java -name "*.java")',
    `jar --create --file bin/${b}.jar --main-class ${pkg}.Main -C build/classes .`,
    '```',
    '',
    `Handlers are in \`src/main/java/${pkg.replace(/\./g, '/')}/commands/\`, one package each. A script is a class in \`${pkg}.scripts\`.`,
    '',
    'The program uses the JDK only. It has no dependencies to download.',
    '',
  ].join('\n')
}

function examplesTest(model, pkg) {
  const rows = []
  for (const c of model.commands) {
    for (const e of c.examples) {
      rows.push(`            new Example(${jstr(`${model.project.binary} ${e.cmd}`)}, new String[] {${splitArgs(e.cmd).map(jstr).join(', ')}}, ${e.expectExit}, ${e.expectStdout === null ? 'null' : jstr(e.expectStdout)}, ${e.expectStderr === null ? 'null' : jstr(e.expectStderr)}),`)
    }
  }
  return fs.readFileSync(path.join(TEMPLATES, 'ExamplesTest.java'), 'utf8')
    .replaceAll('__PKG__', pkg)
    .replace('__BINARY__', jstr(model.project.binary))
    .replace('__VERSION__', jstr(model.project.version))
    .replace('__EXAMPLES__', rows.join('\n'))
}

export const launcherName = binary => (process.platform === 'win32' ? `${binary}.cmd` : binary)

// What running and checking a built project needs, without generating it again (used by `verify`).
export function verifyContextJava(model, outDir) {
  return {
    outDir, files: [], warnings: [], package: packageNameFor(model), declared: [],
    launch: { cmd: path.join(outDir, 'bin', launcherName(model.project.binary)), prefix: [] },
  }
}

// Returns { outDir, files, warnings, launch, package, declared } or throws GenerateError.
export function generateJava(model, outDir) {
  const runtime = model.runtimes.java
  if (!runtime) throw new GenerateError('this tatemono does not list java in @arkzen:term:project runtimes')
  const { errors, warnings } = checkSupportedJava(model)
  if (errors.length) throw new GenerateError(errors.join('\n'))
  const pkg = packageNameFor(model)
  const dir = pkg.replace(/\./g, '/')
  const main = `src/main/java/${dir}`
  const test = `src/test/java/${dir}/tests`

  const handlerModules = new Map()
  const names = moduleNames(model.commands.filter(c => !c.builtin).map(c => c.name))
  for (const c of model.commands) if (!c.builtin) handlerModules.set(c.name, names.get(c.name))
  const scriptClasses = classNames((model.scripts.java ?? []).map(s => s.name))
  const testClasses = classNames((model.tests.java ?? []).map(t => t.name), 'Test')

  assertSafeOutDir(outDir, model.sourceDir)
  cleanDir(outDir)
  fs.mkdirSync(outDir, { recursive: true })
  const files = []

  write(outDir, '.gitignore', 'bin/\nbuild/\nrelease/\n', files)
  write(outDir, 'README.md', readmeFor(model, pkg), files)
  write(outDir, `${main}/Main.java`, `package ${pkg};\n\nimport ${pkg}.cli.Program;\n\npublic final class Main {\n    private Main() {}\n\n    public static void main(String[] args) {\n        System.exit(Program.app().main(args));\n    }\n}\n`, files)
  for (const f of fs.readdirSync(path.join(TEMPLATES, 'term')).sort()) write(outDir, `${main}/term/${f}`, fs.readFileSync(path.join(TEMPLATES, 'term', f), 'utf8').replaceAll('__PKG__', pkg), files)
  write(outDir, `${main}/cli/Program.java`, buildProgram(model, handlerModules, pkg), files)
  if (hasCompletionCommand(model)) write(outDir, `${main}/cli/Completions.java`, completionsClass(model, pkg), files)
  else write(outDir, `${main}/cli/Completions.java`, `package ${pkg}.cli;\n\nfinal class Completions {\n    private Completions() {}\n\n    static String script(String shell) {\n        return null;\n    }\n}\n`, files)
  for (const shell of shellsFor(model)) {
    if (model.export?.completions?.length || hasCompletionCommand(model)) write(outDir, `completions/${model.project.binary}.${COMPLETION_EXTENSION[shell]}`, completionScript(model, shell), files)
  }
  if (model.export?.manPage && model.commands.length) write(outDir, `man/${model.project.binary}.1`, buildManPage(model), files)
  for (const [name, module] of handlerModules) {
    const { imports, body } = splitImports(model.handlers.java[name].raw)
    write(outDir, `${main}/commands/${module}/Handler.java`, [`package ${pkg}.commands.${module};`, '', `import ${pkg}.term.*;`, ...imports, '', 'public final class Handler {', '    private Handler() {}', '', '    /** What the program calls. The block below can leave run package private. */', '    public static int execute(Ctx ctx) throws Exception {', '        return run(ctx);', '    }', '', body, '}', ''].join('\n'), files)
  }
  for (const s of model.scripts.java ?? []) {
    const { imports, body } = splitImports(s.raw)
    const cls = scriptClasses.get(s.name)
    write(outDir, `${main}/scripts/${cls}.java`, [`package ${pkg}.scripts;`, '', `import ${pkg}.term.*;`, ...imports, '', `public final class ${cls} {`, `    private ${cls}() {}`, '', body, '}', ''].join('\n'), files)
  }
  for (const t of model.tests.java ?? []) {
    const { imports, body } = splitImports(t.raw)
    const cls = testClasses.get(t.name)
    write(outDir, `${test}/${cls}.java`, [`package ${pkg}.tests;`, '', `import ${pkg}.term.*;`, ...imports, '', `public final class ${cls} {`, body, '}', ''].join('\n'), files)
  }
  write(outDir, `${test}/ExamplesTest.java`, examplesTest(model, pkg), files)
  const classes = [...testClasses.values(), 'ExamplesTest'].sort()
  write(outDir, `${test}/AllTests.java`, fs.readFileSync(path.join(TEMPLATES, 'AllTests.java'), 'utf8').replaceAll('__PKG__', pkg).replace('__CLASSES__', classes.map(c => `        ${pkg}.tests.${c}.class,`).join('\n')), files)

  return { ...verifyContextJava(model, outDir), files, warnings }
}

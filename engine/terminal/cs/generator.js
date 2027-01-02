// Generates a standalone C# command line program from a terminal model.
//
// The output uses the .NET base class library only: a small argument parser and help printer written for this generator
// stand where System.CommandLine would be, so it builds with the dotnet SDK and needs no NuGet package. Nothing in the
// output refers to Pluffy (rule 1). Behavior and messages match the TypeScript, Python, Rust, Go and Java programs.
// Layout of the generated project (NS is the namespace, from package_name):
//   README.md  .gitignore  <binary>.csproj
//   src/Main.cs                       starts the program (class EntryPoint)
//   src/Term/                         the runtime: values, JSON, output, the parser and the help printer (generated)
//   src/Cli/Program.cs                the command table (generated), Cli/Completions.cs
//   src/Commands/<name>/Handler.cs    one namespace per term:handler:cs block, class Handler
//   src/Scripts/<Name>.cs             one class per term:script:cs block
//   tests/<binary>.Tests.csproj       the test program, which references the project
//   tests/                            term:test:cs blocks, ExamplesTest (from the command examples) and AllTests
//
// The dotnet SDK is not installed where this generator was written, so the generated C# has not been compiled by the
// generator's own tests. The CI workflow builds it.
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
export const MIN_DOTNET = 8

const CS_RESERVED = new Set(['abstract', 'as', 'base', 'bool', 'break', 'byte', 'case', 'catch', 'char', 'checked', 'class', 'const', 'continue', 'decimal', 'default', 'delegate', 'do', 'double', 'else', 'enum', 'event', 'explicit', 'extern', 'false', 'finally', 'fixed', 'float', 'for', 'foreach', 'goto', 'if', 'implicit', 'in', 'int', 'interface', 'internal', 'is', 'lock', 'long', 'namespace', 'new', 'null', 'object', 'operator', 'out', 'override', 'params', 'private', 'protected', 'public', 'readonly', 'ref', 'return', 'sbyte', 'sealed', 'short', 'sizeof', 'stackalloc', 'static', 'string', 'struct', 'switch', 'this', 'throw', 'true', 'try', 'typeof', 'uint', 'ulong', 'unchecked', 'unsafe', 'ushort', 'using', 'virtual', 'void', 'volatile', 'while'])
const CLASS_CLASH = new Set(['String', 'Object', 'Math', 'System', 'Console', 'Environment', 'Exception', 'Action', 'Func', 'Task', 'Type', 'Enum', 'Array', 'Convert', 'Handler', 'Program', 'EntryPoint', 'Main', 'Cli', 'Commands', 'Scripts', 'Term', 'Tests'])

const hasTui = model => model.project.mode === 'tui' || model.project.mode === 'hybrid'
const hasCompletionCommand = model => model.commands.some(c => c.builtin === 'completion')

// A C# string literal. JSON strings are valid C# strings, except that C# also treats NEL, LS and PS as line ends.
export const cs = value => JSON.stringify(String(value)).replace(/[\u0085\u2028\u2029]/g, c => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`)

export function namespaceFor(model) {
  const given = model.runtimes.cs?.packageName
  if (given) return String(given)
  let name = String(model.project.binary).split(/[^A-Za-z0-9]+/).filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join('')
  if (!name || /^\d/.test(name)) name = `App${name}`
  return name
}

const validNamespace = name => name.split('.').every(p => /^[A-Za-z_][A-Za-z0-9_]*$/.test(p) && !CS_RESERVED.has(p))

// "db.migrate" -> "db_migrate": a namespace name C# can use. Two names that map to one get a number.
export function moduleNames(names) {
  const used = new Set()
  const out = new Map()
  for (const name of names) {
    let base = name.replace(/[^A-Za-z0-9_]+/g, '_').replace(/^(\d)/, 'cmd_$1').toLowerCase()
    if (CS_RESERVED.has(base)) base = `${base}_`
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

const USING = /^using\s+(static\s+)?(\w+\s*=\s*)?[\w.]+\s*;$/

// The using lines at the top of a block, and the rest. Comment lines among them stay with the rest.
export function splitUsings(raw) {
  const lines = raw.split('\n')
  const usings = []
  const notes = []
  let k = 0
  for (; k < lines.length; k++) {
    const line = lines[k].trim()
    if (USING.test(line)) usings.push(line.replace(/\s+/g, ' '))
    else if (line === '') continue
    else if (/^(\/\/|\/\*|\*)/.test(line)) notes.push(lines[k])
    else break
  }
  return { usings, body: [...notes, ...lines.slice(k)].join('\n') }
}

const DEFAULT_USINGS = ['using System;', 'using System.Collections.Generic;']

// The usings of a generated file: the defaults, the runtime, then the block's own, without repeats.
const usingBlock = (ns, own) => {
  const all = [...DEFAULT_USINGS, `using ${ns}.Term;`]
  for (const u of own) if (!all.includes(u)) all.push(u)
  return all
}

const hasRun = raw => /\bstatic\s+int\s+Run\s*\(\s*Ctx\b/.test(raw)

// Returns { errors, warnings }. An error means the program would be missing something it declares, so nothing is generated.
export function checkSupportedCs(model) {
  const errors = [], warnings = []
  const later = what => errors.push(`${what} is not generated for cs yet. The cs runtime makes command line programs (mode: cli) with commands, arguments, flags, subcommands, built-ins and examples, using the .NET base class library only.`)
  const runtime = model.runtimes.cs
  if (hasTui(model)) later('A terminal UI or game (mode: tui or hybrid)')
  if (model.prompts.length || model.commands.some(c => c.prompt && !c.builtin)) later('Prompts')
  if (model.data.length) later('term:data')
  if (model.config) later('term:config')
  if (model.assets) later('term:assets')
  if (runtime && Object.keys(runtime.dependencies).length) errors.push(`cs dependencies are not supported yet (${Object.keys(runtime.dependencies).join(', ')}): the program uses the .NET base class library only, so it builds with the dotnet SDK and needs no NuGet package.`)
  if (runtime && Object.keys(runtime.devDependencies).length) errors.push(`cs dev_dependencies are not supported yet (${Object.keys(runtime.devDependencies).join(', ')}).`)
  if (runtime && runtime.minVersion && !(Number(runtime.minVersion) >= MIN_DOTNET && Number.isInteger(Number(runtime.minVersion)))) errors.push(`cs min_version "${runtime.minVersion}" must be a whole .NET version of ${MIN_DOTNET} or newer.`)
  const ns = namespaceFor(model)
  if (!validNamespace(ns)) errors.push(`cs package_name "${ns}" must be words joined with dots (letters, digits and _, not starting with a digit), none of them a C# keyword.`)
  const unused = []
  if (model.declared.theme) unused.push('theme')
  if (model.declared.keymaps) unused.push('keymaps')
  if (model.declared.screens) unused.push('screens')
  if (model.declared.loops) unused.push('loops')
  if (unused.length && !hasTui(model)) warnings.push(`not used by a command line program: ${unused.join(', ')}.`)
  for (const c of model.commands) {
    if (c.builtin) continue
    const handler = model.handlers.cs?.[c.name]
    if (!handler) errors.push(`command "${c.name}" has no @arkzen:term:handler:cs block`)
    else if (!hasRun(handler.raw)) errors.push(`@arkzen:term:handler:cs:${handler.file} must define "static int Run(Ctx ctx)".`)
    else if (/^\s*namespace\s/m.test(handler.raw)) errors.push(`@arkzen:term:handler:cs:${handler.file} must not declare a namespace: the generator adds it, and the class around the block.`)
    else if (/\bclass\s+Handler\b/.test(handler.raw)) errors.push(`@arkzen:term:handler:cs:${handler.file} must not declare class Handler: the generator wraps the block in it. Write the members only (usings may come first).`)
  }
  for (const s of model.scripts.cs ?? []) if (/^\s*namespace\s/m.test(s.raw)) errors.push(`@arkzen:term:script:cs:${s.name} must not declare a namespace: the generator adds it, and the class around the block.`)
  for (const t of model.tests.cs ?? []) if (/^\s*namespace\s/m.test(t.raw)) errors.push(`@arkzen:term:test:cs:${t.name} must not declare a namespace: the generator adds it, and the class around the block.`)
  return { errors, warnings }
}

const TYPE_OF = { string: 'Str', path: 'Str', text: 'Str', date: 'Str', choice: 'Str', int: 'Int', float: 'Float', bool: 'Bool', tags: 'Tags' }
const tyOf = type => `Ty.${TYPE_OF[type] ?? 'Str'}`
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

const strList = items => items.map(cs).join(', ')

function argExpr(arg) {
  let e = `new ArgSpec(${cs(arg.name)}, ${tyOf(arg.type)})`
  if (arg.required) e += '.Required()'
  if (arg.variadic) e += '.Variadic()'
  if (arg.choices?.length) e += `.Choices(${strList(arg.choices)})`
  if (hasDefault(arg.default)) e += `.DefaultValue(${cs(defaultText(arg.default))})`
  if (arg.description) e += `.Help(${cs(arg.description)})`
  return e
}

function flagExpr(flag) {
  let e = `new FlagSpec(${cs(flag.name)}, ${tyOf(flag.type)})`
  if (flag.short) e += `.Short(${cs(flag.short)})`
  if (flag.required) e += '.Required()'
  if (flag.repeatable) e += '.Repeatable()'
  if (flag.type === 'bool' && flag.default === true) e += '.Negate()'
  if (flag.choices?.length) e += `.Choices(${strList(flag.choices)})`
  if (hasDefault(flag.default) && flag.type !== 'bool') e += `.DefaultValue(${cs(defaultText(flag.default))})`
  if (flag.env) e += `.Env(${cs(flag.env)})`
  if (flag.description) e += `.Help(${cs(flag.description)})`
  return e
}

function buildProgram(model, handlerModules, ns) {
  const commandExpr = (cmd, depth) => {
    const pad = '    '.repeat(depth)
    const lines = [`new Command(${cs(cmd.leaf)}, ${cs(cmd.name)}, ${cs(cmd.description)})`]
    const add = text => lines.push(`${pad}    ${text}`)
    if (cmd.aliases.length) add(`.Aliases(${strList(cmd.aliases)})`)
    if (cmd.hidden) add('.Hidden()')
    if (cmd.deprecated !== null) add(`.Deprecated(${cs(cmd.deprecated === true ? '' : cmd.deprecated)})`)
    const after = helpAfter(model, cmd)
    if (after) add(`.After(${cs(after)})`)
    const args = commandArgs(model, cmd)
    if (args.length) add(`.Args(${args.map(argExpr).join(', ')})`)
    if (cmd.flags.length) add(`.Flags(${cmd.flags.map(flagExpr).join(', ')})`)
    if (cmd.output) add(`.Output(${cs(cmd.output)})`)
    if (cmd.builtin === 'version') add('.Handler(ctx =>\n' + `${pad}        {\n${pad}            ctx.Out.Line(Version);\n${pad}            return 0;\n${pad}        })`)
    else if (cmd.builtin === 'completion') add('.Handler(ctx =>\n' + `${pad}        {\n${pad}            string? script = Completions.Script(ctx.Arg("shell").Str());\n${pad}            if (script == null) throw new InvalidOperationException("unknown shell");\n${pad}            ctx.Out.Write(script);\n${pad}            return 0;\n${pad}        })`)
    else if (!cmd.builtin && handlerModules.has(cmd.name)) add(`.Handler(global::${ns}.Commands.${handlerModules.get(cmd.name)}.Handler.Execute)`)
    if (cmd.children.length) {
      add('.Children(')
      lines.push(cmd.children.map(child => `${pad}        ${commandExpr(child, depth + 2)}`).join(',\n'))
      lines.push(`${pad}    )`)
    }
    return lines.join('\n')
  }
  const tops = model.commandTree
  const methods = tops.map((c, i) => `    private static Command Command${i}()\n    {\n        return ${commandExpr(c, 2)};\n    }\n`)
  return [
    '// Generated from the terminal blocks of your tatemono. Edit the handlers in Commands/.',
    'using System;',
    'using System.Collections.Generic;',
    `using ${ns}.Term;`,
    '',
    `namespace ${ns}.Cli;`,
    '',
    'public static class Program',
    '{',
    `    public const string Binary = ${cs(model.project.binary)};`,
    `    public const string Version = ${cs(model.project.version)};`,
    '',
    '    /// <summary>The whole program: its commands, and what runs when none is given.</summary>',
    '    public static App Build()',
    '    {',
    '        List<Command> commands = new List<Command>();',
    ...tops.map((_, i) => `        commands.Add(Command${i}());`),
    `        return new App(Binary, Version, ${cs(model.project.description)}, ${cs(model.project.defaultCommand ?? '')}, commands);`,
    '    }',
    '',
    ...methods,
    '}',
    '',
  ].join('\n')
}

function completionsClass(model, ns) {
  const arms = shellsFor(model).map(s => `            case ${cs(s)}:\n                return ${cs(completionScript(model, s))};`)
  return ['// Generated: the shell completion scripts, printed by the completion command.', `namespace ${ns}.Cli;`, '', 'internal static class Completions', '{', '    internal static string? Script(string shell)', '    {', '        switch (shell)', '        {', ...arms, '            default:', '                return null;', '        }', '    }', '}', ''].join('\n')
}

function cleanDir(outDir) {
  if (!fs.existsSync(outDir)) return
  for (const entry of fs.readdirSync(outDir)) {
    if (entry === 'bin' || entry === 'obj') continue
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
  const program = path.join(out, 'src', 'Cli', 'Program.cs')
  const ours = fs.existsSync(program) && /^\/\/ Generated/.test(fs.readFileSync(program, 'utf8'))
  if (!ours) throw new GenerateError(`the output folder ${out} is not empty and was not made by this generator, so it was left alone. Choose an empty folder.`)
}

function write(outDir, rel, text, files) {
  const target = path.join(outDir, rel)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, text)
  files.push(rel)
}

const xml = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export const targetFor = model => `net${Number(model.runtimes.cs?.minVersion) >= MIN_DOTNET ? Number(model.runtimes.cs.minVersion) : MIN_DOTNET}.0`

function projectFile(model, ns) {
  const b = model.project.binary
  return [
    '<Project Sdk="Microsoft.NET.Sdk">',
    '',
    '  <PropertyGroup>',
    '    <OutputType>Exe</OutputType>',
    `    <TargetFramework>${targetFor(model)}</TargetFramework>`,
    '    <Nullable>enable</Nullable>',
    '    <ImplicitUsings>disable</ImplicitUsings>',
    `    <AssemblyName>${xml(b)}</AssemblyName>`,
    `    <RootNamespace>${xml(ns)}</RootNamespace>`,
    `    <Version>${xml(model.project.version)}</Version>`,
    '    <InvariantGlobalization>true</InvariantGlobalization>',
    '    <Deterministic>true</Deterministic>',
    '    <SatelliteResourceLanguages>en</SatelliteResourceLanguages>',
    '    <EnableDefaultCompileItems>false</EnableDefaultCompileItems>',
    '  </PropertyGroup>',
    '',
    '  <ItemGroup>',
    '    <Compile Include="src/**/*.cs" />',
    '  </ItemGroup>',
    '',
    '</Project>',
    '',
  ].join('\n')
}

function testProjectFile(model, ns) {
  const b = model.project.binary
  return [
    '<Project Sdk="Microsoft.NET.Sdk">',
    '',
    '  <PropertyGroup>',
    '    <OutputType>Exe</OutputType>',
    `    <TargetFramework>${targetFor(model)}</TargetFramework>`,
    '    <Nullable>enable</Nullable>',
    '    <ImplicitUsings>disable</ImplicitUsings>',
    `    <AssemblyName>${xml(b)}.Tests</AssemblyName>`,
    `    <RootNamespace>${xml(ns)}.Tests</RootNamespace>`,
    '    <InvariantGlobalization>true</InvariantGlobalization>',
    '    <IsPackable>false</IsPackable>',
    '    <SatelliteResourceLanguages>en</SatelliteResourceLanguages>',
    '  </PropertyGroup>',
    '',
    '  <ItemGroup>',
    `    <ProjectReference Include="../${xml(b)}.csproj" />`,
    '  </ItemGroup>',
    '',
    '</Project>',
    '',
  ].join('\n')
}

function readmeFor(model, ns) {
  if (model.readme) return model.readme.replace(/^\/\*\s*@arkzen:term:readme\s*\n?/, '').replace(/\n?\/\*\s*@arkzen:term:readme:end\s*\*\/\s*$/, '').trim() + '\n'
  const b = model.project.binary
  const tfm = targetFor(model)
  return [
    `# ${model.project.name}`,
    '',
    model.project.description,
    '',
    `Needs the .NET SDK (${tfm.replace(/^net/, '').replace(/\.0$/, '')} or newer) to build, and the .NET runtime to run.`,
    '',
    '```',
    '# build',
    'dotnet build -c Release',
    '# run',
    `dotnet bin/Release/${tfm}/${b}.dll --help`,
    '# test',
    `dotnet build tests/${b}.Tests.csproj -c Release`,
    `dotnet tests/bin/Release/${tfm}/${b}.Tests.dll`,
    '```',
    '',
    `Handlers are in \`src/Commands/\`, one namespace each, in the namespace \`${ns}\`. A script is a static class in \`${ns}.Scripts\`.`,
    '',
    'The program uses the .NET base class library only. It has no packages to download.',
    '',
  ].join('\n')
}

function examplesTest(model, ns) {
  const rows = []
  for (const c of model.commands) {
    for (const e of c.examples) {
      rows.push(`        new ExampleCase(${cs(`${model.project.binary} ${e.cmd}`)}, new string[] { ${splitArgs(e.cmd).map(cs).join(', ')} }, ${e.expectExit}, ${e.expectStdout === null ? 'null' : cs(e.expectStdout)}, ${e.expectStderr === null ? 'null' : cs(e.expectStderr)}),`)
    }
  }
  return fs.readFileSync(path.join(TEMPLATES, 'ExamplesTest.cs'), 'utf8')
    .replaceAll('__NS__', ns)
    .replace('__BINARY__', () => cs(model.project.binary))
    .replace('__VERSION__', () => cs(model.project.version))
    .replace('__EXAMPLES__', () => rows.join('\n'))
}

export const launchFile = (outDir, binary, model) => path.join(outDir, 'bin', 'Release', targetFor(model), `${binary}.dll`)

// What running and checking a built project needs, without generating it again (used by `verify`).
export function verifyContextCs(model, outDir) {
  return {
    outDir, files: [], warnings: [], namespace: namespaceFor(model), declared: [],
    launch: { cmd: 'dotnet', prefix: [launchFile(outDir, model.project.binary, model)] },
  }
}

// Returns { outDir, files, warnings, launch, namespace, declared } or throws GenerateError.
export function generateCs(model, outDir) {
  const runtime = model.runtimes.cs
  if (!runtime) throw new GenerateError('this tatemono does not list cs in @arkzen:term:project runtimes')
  const { errors, warnings } = checkSupportedCs(model)
  if (errors.length) throw new GenerateError(errors.join('\n'))
  const ns = namespaceFor(model)
  const binary = model.project.binary

  const handlerModules = new Map()
  const names = moduleNames(model.commands.filter(c => !c.builtin).map(c => c.name))
  for (const c of model.commands) if (!c.builtin) handlerModules.set(c.name, names.get(c.name))
  const scriptClasses = classNames((model.scripts.cs ?? []).map(s => s.name))
  const testClasses = classNames((model.tests.cs ?? []).map(t => t.name), 'Test')

  assertSafeOutDir(outDir, model.sourceDir)
  cleanDir(outDir)
  fs.mkdirSync(outDir, { recursive: true })
  const files = []

  write(outDir, '.gitignore', 'bin/\nobj/\nrelease/\ntests/bin/\ntests/obj/\n', files)
  write(outDir, 'README.md', readmeFor(model, ns), files)
  write(outDir, `${binary}.csproj`, projectFile(model, ns), files)
  write(outDir, 'src/Main.cs', `using ${ns}.Cli;\n\nnamespace ${ns};\n\npublic static class EntryPoint\n{\n    public static int Main(string[] args)\n    {\n        return Program.Build().Start(args);\n    }\n}\n`, files)
  for (const f of fs.readdirSync(path.join(TEMPLATES, 'term')).sort()) write(outDir, `src/Term/${f}`, fs.readFileSync(path.join(TEMPLATES, 'term', f), 'utf8').replaceAll('__NS__', ns), files)
  write(outDir, 'src/Cli/Program.cs', buildProgram(model, handlerModules, ns), files)
  if (hasCompletionCommand(model)) write(outDir, 'src/Cli/Completions.cs', completionsClass(model, ns), files)
  else write(outDir, 'src/Cli/Completions.cs', `namespace ${ns}.Cli;\n\ninternal static class Completions\n{\n    internal static string? Script(string shell)\n    {\n        return null;\n    }\n}\n`, files)
  for (const shell of shellsFor(model)) {
    if (model.export?.completions?.length || hasCompletionCommand(model)) write(outDir, `completions/${binary}.${COMPLETION_EXTENSION[shell]}`, completionScript(model, shell), files)
  }
  if (model.export?.manPage && model.commands.length) write(outDir, `man/${binary}.1`, buildManPage(model), files)
  for (const [name, module] of handlerModules) {
    const { usings, body } = splitUsings(model.handlers.cs[name].raw)
    write(outDir, `src/Commands/${module}/Handler.cs`, [...usingBlock(ns, usings), '', `namespace ${ns}.Commands.${module};`, '', 'public static class Handler', '{', '    /// <summary>What the program calls. The block below can leave Run private.</summary>', '    public static int Execute(Ctx ctx)', '    {', '        return Run(ctx);', '    }', '', body, '}', ''].join('\n'), files)
  }
  for (const s of model.scripts.cs ?? []) {
    const { usings, body } = splitUsings(s.raw)
    const cls = scriptClasses.get(s.name)
    write(outDir, `src/Scripts/${cls}.cs`, [...usingBlock(ns, usings), '', `namespace ${ns}.Scripts;`, '', `public static class ${cls}`, '{', body, '}', ''].join('\n'), files)
  }
  write(outDir, `tests/${binary}.Tests.csproj`, testProjectFile(model, ns), files)
  for (const t of model.tests.cs ?? []) {
    const { usings, body } = splitUsings(t.raw)
    const cls = testClasses.get(t.name)
    write(outDir, `tests/${cls}.cs`, [...usingBlock(ns, usings), '', `namespace ${ns}.Tests;`, '', `public static class ${cls}`, '{', body, '}', ''].join('\n'), files)
  }
  write(outDir, 'tests/ExamplesTest.cs', examplesTest(model, ns), files)
  const classes = [...testClasses.values(), 'ExamplesTest'].sort()
  write(outDir, 'tests/AllTests.cs', fs.readFileSync(path.join(TEMPLATES, 'AllTests.cs'), 'utf8').replaceAll('__NS__', ns).replace('__CLASSES__', () => classes.map(c => `        typeof(${c}),`).join('\n')), files)

  return { ...verifyContextCs(model, outDir), files, warnings }
}

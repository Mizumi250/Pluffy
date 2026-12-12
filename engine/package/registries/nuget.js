// ============================================================
// PLUFF PACKAGE GENERATOR: NuGet (.NET) v1.0
//
//   pkg:source:cs:<name>  src/<name>.cs                        pkg:test:cs:<name>  tests/<name>.cs (xUnit project added)
//   pkg:target:nuget      name (the package id), target_frameworks, authors, tags, dependencies
//
// dependencies: { "Newtonsoft.Json": "13.0.3" }. Layout: src/<id>.csproj, tests/<id>.Tests.csproj, one .sln-free tree.
// Static checks (everywhere): the .csproj files are well-formed XML, verify.import types are declared as public.
// With dotnet installed: build, test, pack into dist/, and a throwaway console project that installs the packed .nupkg.
// Supported kind: library. Store publishing is a separate, explicitly confirmed CLI action.
// ============================================================

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { XMLValidator } from 'fast-xml-parser'
import { run } from '../common/run.js'
import { basics, buildRegistry, safeRel, step, symbolCheck, tail, toolVersion, unverifiedTool } from './common.js'

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const ID_RE = /^[A-Za-z0-9_](?:[A-Za-z0-9_.-]*[A-Za-z0-9_])?$/
const nsOf = text => (text.match(/^\s*namespace\s+([A-Za-z_][\w.]*)/m) ?? [])[1]

function planner({ tatemono, pkg }) {
  const b = basics({ registry: 'nuget', tatemono, pkg, lang: 'cs', kinds: ['library'] })
  const { fail, project, target } = b
  const id = target.name
  if (typeof id !== 'string' || !ID_RE.test(id)) fail('@arkzen:pkg:target:nuget needs name: the package id (letters, digits, . _ -)')
  const frameworks = Array.isArray(target.target_frameworks) ? target.target_frameworks.map(String) : [String(target.target_framework ?? 'net8.0')]
  if (!frameworks.every(f => /^net(standard)?\d+(\.\d+)?$/.test(f))) fail(`target_frameworks must look like net8.0 or netstandard2.0 (got ${frameworks.join(', ')})`)

  const files = b.sources.map(s => ({ rel: safeRel(fail, `@arkzen:pkg:source:cs:${s.name}`, `src/${s.header.path ?? `${s.name}.cs`}`), content: s.raw }))
  for (const t of b.tests) files.push({ rel: safeRel(fail, `@arkzen:pkg:test:cs:${t.name}`, `tests/${t.header.path ?? `${t.name}.cs`}`), content: t.raw })
  if (new Set(files.map(f => f.rel)).size !== files.length) fail('Two blocks write to the same file')

  const packageRefs = Object.entries(target.dependencies ?? {}).map(([n, v]) => `    <PackageReference Include="${esc(n)}" Version="${esc(v)}" />`)
  const tags = [...(Array.isArray(target.tags) ? target.tags : []), ...(Array.isArray(project.keywords) ? project.keywords : [])]
  const csproj = [
    '<Project Sdk="Microsoft.NET.Sdk">',
    '  <PropertyGroup>',
    frameworks.length > 1 ? `    <TargetFrameworks>${esc(frameworks.join(';'))}</TargetFrameworks>` : `    <TargetFramework>${esc(frameworks[0])}</TargetFramework>`,
    '    <ImplicitUsings>enable</ImplicitUsings>',
    '    <Nullable>enable</Nullable>',
    `    <PackageId>${esc(id)}</PackageId>`,
    `    <Version>${esc(b.version)}</Version>`,
    `    <Authors>${esc(target.authors ?? project.author ?? 'The authors')}</Authors>`,
    ...(b.description ? [`    <Description>${esc(b.description)}</Description>`] : []),
    ...(project.license ? [`    <PackageLicenseExpression>${esc(project.license)}</PackageLicenseExpression>`] : []),
    ...(project.repository ? [`    <RepositoryUrl>${esc(project.repository)}</RepositoryUrl>`, '    <RepositoryType>git</RepositoryType>'] : []),
    ...(project.homepage ? [`    <PackageProjectUrl>${esc(project.homepage)}</PackageProjectUrl>`] : []),
    ...(tags.length ? [`    <PackageTags>${esc(tags.join(' '))}</PackageTags>`] : []),
    '    <PackageReadmeFile>README.md</PackageReadmeFile>',
    '  </PropertyGroup>',
    '  <ItemGroup>',
    '    <None Include="../README.md" Pack="true" PackagePath="/" />',
    '  </ItemGroup>',
    ...(packageRefs.length ? ['  <ItemGroup>', ...packageRefs, '  </ItemGroup>'] : []),
    '</Project>',
  ].join('\n')
  files.push({ rel: `src/${id}.csproj`, content: csproj })
  if (b.tests.length) {
    files.push({ rel: `tests/${id}.Tests.csproj`, content: [
      '<Project Sdk="Microsoft.NET.Sdk">',
      '  <PropertyGroup>',
      `    <TargetFramework>${esc(frameworks[frameworks.length - 1])}</TargetFramework>`,
      '    <ImplicitUsings>enable</ImplicitUsings>',
      '    <Nullable>enable</Nullable>',
      '    <IsPackable>false</IsPackable>',
      '  </PropertyGroup>',
      '  <ItemGroup>',
      '    <PackageReference Include="Microsoft.NET.Test.Sdk" Version="17.9.0" />',
      '    <PackageReference Include="xunit" Version="2.7.0" />',
      '    <PackageReference Include="xunit.runner.visualstudio" Version="2.5.7" />',
      '  </ItemGroup>',
      '  <ItemGroup>',
      `    <ProjectReference Include="../src/${esc(id)}.csproj" />`,
      '  </ItemGroup>',
      '</Project>',
    ].join('\n') })
  }

  const declares = (text, sym) => new RegExp(`\\bpublic\\s+(?:static\\s+|sealed\\s+|abstract\\s+|partial\\s+|readonly\\s+)*(?:class|struct|interface|enum|record)\\s+${sym.split('.').pop()}\\b`).test(text)
  return {
    name: id, version: b.version, license: project.license, author: project.author, files, symbols: b.symbols, tools: {},
    warnings: [],
    readme: `# ${id}\n\n${b.description}\n\n## Install\n\n\`\`\`sh\ndotnet add package ${id}\n\`\`\`\n`,
    sourceTexts: b.sources.map(s => s.raw),
    staticChecks: [
      ({ staging, steps }) => {
        const problems = []
        for (const f of files.filter(x => x.rel.endsWith('.csproj'))) {
          const r = XMLValidator.validate(fs.readFileSync(path.join(staging, f.rel), 'utf8'))
          if (r !== true) problems.push(`${f.rel}: ${r.err.msg} (line ${r.err.line})`)
        }
        step(steps, '.csproj files are well-formed', problems.length ? 'failed' : 'passed', problems.length ? problems.join('; ') : `${id} ${b.version}`)
      },
      symbolCheck('public types', declares),
    ],
    toolchain: ({ staging, plan, steps, log }) => {
      const dotnet = toolVersion('dotnet', ['--version'])
      plan.tools.dotnet = dotnet
      if (!dotnet) return unverifiedTool(steps, 'dotnet build, test and pack', 'dotnet', 'Install the .NET SDK and build again.')
      log(`building ${id} with dotnet ${dotnet}`)
      const src = path.join(staging, 'src')
      const build = run('dotnet', ['build', '-c', 'Release', '--nologo', '-v', 'q'], { cwd: src, timeout: 900000 })
      step(steps, 'dotnet build', build.ok ? 'passed' : 'failed', build.ok ? 'ok' : tail(build.stdout + build.stderr))
      if (!build.ok) return
      if (b.tests.length) {
        const test = run('dotnet', ['test', '--nologo', '-v', 'q'], { cwd: path.join(staging, 'tests'), timeout: 900000 })
        step(steps, 'dotnet test', test.ok ? 'passed' : 'failed', test.ok ? 'tests pass' : tail(test.stdout + test.stderr))
      }
      const dist = path.join(staging, 'dist')
      const pack = run('dotnet', ['pack', '-c', 'Release', '--nologo', '-v', 'q', '-o', dist], { cwd: src, timeout: 900000 })
      const nupkg = fs.existsSync(dist) ? fs.readdirSync(dist).find(f => f.endsWith('.nupkg')) : null
      step(steps, 'dotnet pack', pack.ok && nupkg ? 'passed' : 'failed', pack.ok && nupkg ? nupkg : tail(pack.stdout + pack.stderr))
      if (!(pack.ok && nupkg)) return
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-nuget-consumer-'))
      try {
        const fw = frameworks[frameworks.length - 1]
        fs.writeFileSync(path.join(tmp, 'consumer.csproj'), `<Project Sdk="Microsoft.NET.Sdk">\n  <PropertyGroup>\n    <OutputType>Exe</OutputType>\n    <TargetFramework>${fw.startsWith('netstandard') ? 'net8.0' : fw}</TargetFramework>\n    <RestoreSources>${esc(dist)};https://api.nuget.org/v3/index.json</RestoreSources>\n  </PropertyGroup>\n  <ItemGroup>\n    <PackageReference Include="${esc(id)}" Version="${esc(b.version)}" />\n  </ItemGroup>\n</Project>\n`)
        const namespaces = [...new Set(b.sources.map(s => nsOf(s.raw)).filter(Boolean))]
        fs.writeFileSync(path.join(tmp, 'Program.cs'), consumerProgram(plan.symbols, namespaces))
        const r = run('dotnet', ['run', '--nologo'], { cwd: tmp, timeout: 900000 })
        step(steps, 'consumer project installs the .nupkg and runs', r.ok ? 'passed' : 'failed', r.ok ? 'restored from the packed package, compiled and ran' : tail(r.stdout + r.stderr))
      } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
    },
  }
}

// Program.cs of the throwaway consumer project. It has no implicit usings, so a bare symbol such as `Greeter` only
// resolves when the namespaces the package declares are imported.
export const consumerProgram = (symbols, namespaces) => {
  const usings = namespaces.map(n => `using ${n};`).join('\n')
  const types = symbols.map(sym => `_ = typeof(${sym});`).join('\n    ')
  return `${usings ? `${usings}\n\n` : ''}System.Console.WriteLine("ok");\n${symbols.length ? `\n// referenced so the compiler resolves them\nstatic void Touch()\n{\n    ${types}\n}\n` : ''}`
}

export const buildNuGetPackage = opts => buildRegistry({ ...opts, registry: 'nuget', planner })

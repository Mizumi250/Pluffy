// ============================================================
// PLUFF PACKAGE GENERATOR: Maven Central (Java) v1.0
//
//   pkg:source:java:<name>  src/main/java/<package>/<Class>.java (from the `package` line, or header path:)
//   pkg:test:java:<name>    src/test/java/<package>/<Class>.java  (JUnit 5 and surefire are added)
//   pkg:target:maven        group_id, artifact_id (required), java_version, packaging, name, url, dependencies, scm
//
// dependencies: a list of "group:artifact:version[:scope]" strings or { group, artifact, version, scope } maps.
// The pom has a `release` profile with the source, javadoc and gpg plugins that Maven Central asks for. Signing uses
// YOUR gpg key and publishing uses YOUR credentials; Pluffy never touches either.
// Static checks (everywhere): pom.xml is well-formed XML, every source's package line matches its folder, verify.import
// classes are declared. With mvn installed: `mvn package` (compile, test, jar). Supported kind: library.
// ============================================================

import fs from 'node:fs'
import path from 'node:path'
import { XMLValidator } from 'fast-xml-parser'
import { run } from '../common/run.js'
import { basics, buildRegistry, pascal, safeRel, step, symbolCheck, tail, toolVersion, unverifiedTool } from './common.js'

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const pkgOf = text => (text.match(/^\s*package\s+([A-Za-z_][\w.]*)\s*;/m) ?? [])[1]
// The top-level type of a source: the public one when there is one (Java requires the file to carry its name),
// otherwise the first type declared at the start of a line (package-private classes, such as JUnit test classes).
const classOf = text => (text.match(/\bpublic\s+(?:final\s+|abstract\s+|sealed\s+|non-sealed\s+|static\s+)*(?:class|interface|enum|record)\s+([A-Za-z_]\w*)/) ?? text.match(/^(?:(?:final|abstract|sealed|non-sealed)\s+)*(?:class|interface|enum|record)\s+([A-Za-z_]\w*)/m) ?? [])[1]

function depXml(d, fail) {
  let g, a, v, scope
  if (typeof d === 'string') [g, a, v, scope] = d.split(':')
  else if (d && typeof d === 'object') ({ group: g, artifact: a, version: v, scope } = d)
  if (!g || !a || !v) fail(`dependency ${JSON.stringify(d)} needs group, artifact and version ("group:artifact:version[:scope]")`)
  return `    <dependency>\n      <groupId>${esc(g)}</groupId>\n      <artifactId>${esc(a)}</artifactId>\n      <version>${esc(v)}</version>${scope ? `\n      <scope>${esc(scope)}</scope>` : ''}\n    </dependency>`
}

function planner({ tatemono, pkg }) {
  const b = basics({ registry: 'maven', tatemono, pkg, lang: 'java', kinds: ['library'] })
  const { fail, project, target } = b
  const { group_id: groupId, artifact_id: artifactId } = target
  if (typeof groupId !== 'string' || !/^[A-Za-z_][\w.]*$/.test(groupId)) fail('@arkzen:pkg:target:maven needs group_id: for example com.example')
  if (typeof artifactId !== 'string' || !/^[A-Za-z0-9_.-]+$/.test(artifactId)) fail('@arkzen:pkg:target:maven needs artifact_id: letters, digits, . _ -')
  const java = String(target.java_version ?? '17')
  if (!/^\d+$/.test(java)) fail('java_version must be a number such as 17')

  const files = []
  const layout = (text, name, baseDir, explicit) => {
    if (explicit) return `${baseDir}/${safeRel(fail, `@arkzen:pkg:source:java:${name}`, explicit)}`
    const pkgName = pkgOf(text)
    if (!pkgName) fail(`@arkzen:pkg:source:java:${name} has no "package ...;" line. Add one, or set path: in the header`)
    return `${baseDir}/${pkgName.replace(/\./g, '/')}/${classOf(text) ?? pascal(name)}.java`
  }
  for (const s of b.sources) files.push({ rel: layout(s.raw, s.name, 'src/main/java', s.header.path), content: s.raw })
  for (const t of b.tests) files.push({ rel: layout(t.raw, t.name, 'src/test/java', t.header.path), content: t.raw })
  if (new Set(files.map(f => f.rel)).size !== files.length) fail('Two blocks write to the same file')

  const deps = (Array.isArray(target.dependencies) ? target.dependencies : []).map(d => depXml(d, fail))
  if (b.tests.length) deps.push(depXml('org.junit.jupiter:junit-jupiter:5.10.2:test', fail))
  const pom = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<project xmlns="http://maven.apache.org/POM/4.0.0" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://maven.apache.org/POM/4.0.0 http://maven.apache.org/xsd/maven-4.0.0.xsd">',
    '  <modelVersion>4.0.0</modelVersion>',
    `  <groupId>${esc(groupId)}</groupId>`,
    `  <artifactId>${esc(artifactId)}</artifactId>`,
    `  <version>${esc(b.version)}</version>`,
    `  <packaging>${esc(target.packaging ?? 'jar')}</packaging>`,
    `  <name>${esc(target.name ?? artifactId)}</name>`,
    ...(b.description ? [`  <description>${esc(b.description)}</description>`] : []),
    ...(target.url ?? project.homepage ? [`  <url>${esc(target.url ?? project.homepage)}</url>`] : []),
    ...(project.license ? ['  <licenses>', '    <license>', `      <name>${esc(project.license)}</name>`, `      <url>https://spdx.org/licenses/${esc(project.license)}.html</url>`, '    </license>', '  </licenses>'] : []),
    ...(project.repository ? ['  <scm>', `    <url>${esc(project.repository)}</url>`, '  </scm>'] : []),
    '  <properties>',
    `    <maven.compiler.release>${java}</maven.compiler.release>`,
    '    <project.build.sourceEncoding>UTF-8</project.build.sourceEncoding>',
    '  </properties>',
    ...(deps.length ? ['  <dependencies>', ...deps, '  </dependencies>'] : []),
    '  <build>',
    '    <plugins>',
    '      <plugin><groupId>org.apache.maven.plugins</groupId><artifactId>maven-compiler-plugin</artifactId><version>3.12.1</version></plugin>',
    '      <plugin><groupId>org.apache.maven.plugins</groupId><artifactId>maven-surefire-plugin</artifactId><version>3.2.5</version></plugin>',
    '    </plugins>',
    '  </build>',
    '  <profiles>',
    '    <profile>',
    '      <id>release</id>',
    '      <build>',
    '        <plugins>',
    '          <plugin><groupId>org.apache.maven.plugins</groupId><artifactId>maven-source-plugin</artifactId><version>3.3.0</version><executions><execution><goals><goal>jar-no-fork</goal></goals></execution></executions></plugin>',
    '          <plugin><groupId>org.apache.maven.plugins</groupId><artifactId>maven-javadoc-plugin</artifactId><version>3.6.3</version><executions><execution><goals><goal>jar</goal></goals></execution></executions></plugin>',
    '          <plugin><groupId>org.apache.maven.plugins</groupId><artifactId>maven-gpg-plugin</artifactId><version>3.1.0</version><executions><execution><id>sign-artifacts</id><phase>verify</phase><goals><goal>sign</goal></goals></execution></executions></plugin>',
    '        </plugins>',
    '      </build>',
    '    </profile>',
    '  </profiles>',
    '</project>',
  ].join('\n')
  files.push({ rel: 'pom.xml', content: pom })

  return {
    name: `${groupId}:${artifactId}`, version: b.version, license: project.license, author: project.author, files, symbols: b.symbols, tools: {},
    warnings: ['Maven Central also needs a signed release (profile `release`, your gpg key) and a Central Portal account. Pluffy does neither.'],
    readme: `# ${artifactId}\n\n${b.description}\n\n## Use\n\n\`\`\`xml\n<dependency>\n  <groupId>${groupId}</groupId>\n  <artifactId>${artifactId}</artifactId>\n  <version>${b.version}</version>\n</dependency>\n\`\`\`\n`,
    sourceTexts: b.sources.map(s => s.raw),
    staticChecks: [
      ({ staging, steps }) => {
        const result = XMLValidator.validate(fs.readFileSync(path.join(staging, 'pom.xml'), 'utf8'))
        step(steps, 'pom.xml is well-formed', result === true ? 'passed' : 'failed', result === true ? `${groupId}:${artifactId}:${b.version}` : `${result.err.msg} (line ${result.err.line})`)
      },
      ({ steps }) => {
        const bad = files.filter(f => f.rel.endsWith('.java')).filter(f => { const p = pkgOf(f.content); return p && !f.rel.includes(`/${p.replace(/\./g, '/')}/`) }).map(f => f.rel)
        step(steps, 'package lines match the folders', bad.length ? 'failed' : 'passed', bad.length ? `package line and folder disagree: ${bad.join(', ')}` : `${files.filter(f => f.rel.endsWith('.java')).length} Java file(s)`)
      },
      symbolCheck('public types', (text, sym) => classOf(text) === sym.split('.').pop() || new RegExp(`\\b(?:class|interface|enum|record)\\s+${sym.split('.').pop()}\\b`).test(text)),
    ],
    toolchain: ({ staging, plan, steps, log }) => {
      const mvn = toolVersion('mvn', ['-v'])
      plan.tools.maven = mvn
      if (!mvn) return unverifiedTool(steps, 'mvn package', 'mvn (Maven)', 'Install Maven and a JDK, then build again.')
      log(`building ${artifactId} with ${mvn}`)
      const r = run('mvn', ['-B', '-q', 'package'], { cwd: staging, timeout: 1200000 })
      step(steps, 'mvn package', r.ok ? 'passed' : 'failed', r.ok ? 'compiled, tests passed, jar built in target/' : tail(r.stdout + r.stderr))
      const jar = fs.existsSync(path.join(staging, 'target')) ? fs.readdirSync(path.join(staging, 'target')).find(f => f.endsWith('.jar')) : null
      if (r.ok) step(steps, 'jar produced', jar ? 'passed' : 'failed', jar ?? 'no .jar in target/')
    },
  }
}

export const buildMavenPackage = opts => buildRegistry({ ...opts, registry: 'maven', planner })

// Builds and checks a generated C# project with the dotnet SDK. The project has no package references, so nothing is
// downloaded. The dotnet SDK is not installed where this was written, so none of this has been run by its author: the
// steps report UNVERIFIED when dotnet is missing, and the CI workflow is the first real check.
import path from 'node:path'
import fs from 'node:fs'
import { run } from '../common/run.js'
import { MIN_DOTNET } from './generator.js'

const tail = (text, n = 20) => text.trim().split('\n').slice(-n).join('\n')

// dotnet must not leave build servers running: they keep the output pipes open and hang a waiting parent.
export const dotnetEnv = (extra = {}) => ({
  ...process.env,
  NO_COLOR: '1',
  DOTNET_NOLOGO: '1',
  DOTNET_CLI_TELEMETRY_OPTOUT: '1',
  DOTNET_SKIP_FIRST_TIME_EXPERIENCE: '1',
  DOTNET_CLI_USE_MSBUILD_SERVER: '0',
  MSBUILDDISABLENODEREUSE: '1',
  ...extra,
})

export const BUILD_FLAGS = ['--nologo', '-nodeReuse:false', '-p:UseSharedCompilation=false']

export async function findDotnet() {
  const r = await run('dotnet', ['--version'], { env: dotnetEnv(), timeoutMs: 60_000 })
  if (r.error || r.code !== 0) return null
  const version = r.stdout.trim().split('\n').pop()
  const m = /^(\d+)\./.exec(version)
  return { version, major: m ? Number(m[1]) : null }
}

const csprojOf = (dir, skipTests = true) => fs.readdirSync(dir).find(f => f.endsWith('.csproj') && !(skipTests && f.endsWith('.Tests.csproj')))

export const readBinary = projectDir => {
  const text = fs.readFileSync(path.join(projectDir, 'src', 'Cli', 'Program.cs'), 'utf8')
  return /Binary = "([^"]+)"/.exec(text)[1]
}

export const readTarget = projectDir => {
  const text = fs.readFileSync(path.join(projectDir, csprojOf(projectDir)), 'utf8')
  return /<TargetFramework>([^<]+)<\/TargetFramework>/.exec(text)[1]
}

export const builtDll = projectDir => path.join(projectDir, 'bin', 'Release', readTarget(projectDir), `${readBinary(projectDir)}.dll`)

// Returns steps: { name, status: PASS | FAIL | UNVERIFIED, detail }
export async function installAndBuildCs(projectDir) {
  const found = await findDotnet()
  if (!found) return [{ name: 'dotnet', status: 'UNVERIFIED', detail: 'dotnet was not found on the PATH (install the .NET SDK, version 8 or newer)' }]
  if (found.major !== null && found.major < MIN_DOTNET) return [{ name: 'dotnet', status: 'UNVERIFIED', detail: `.NET SDK ${found.version} is too old, ${MIN_DOTNET} or newer is needed` }]
  const r = await run('dotnet', ['build', path.join(projectDir, csprojOf(projectDir)), '-c', 'Release', ...BUILD_FLAGS, '-v', 'q'], { cwd: projectDir, env: dotnetEnv(), timeoutMs: 290_000 })
  if (r.error || r.code !== 0) return [{ name: 'dotnet build', status: 'FAIL', detail: tail(r.stdout + r.stderr, 30) }]
  return [{ name: 'dotnet build', status: 'PASS' }]
}

export async function testCs(projectDir) {
  const name = 'dotnet tests (your tests and the generated example tests)'
  const found = await findDotnet()
  if (!found) return { name, status: 'UNVERIFIED', detail: 'dotnet was not found on the PATH' }
  const tests = csprojOf(path.join(projectDir, 'tests'), false)
  const build = await run('dotnet', ['build', path.join(projectDir, 'tests', tests), '-c', 'Release', ...BUILD_FLAGS, '-v', 'q'], { cwd: projectDir, env: dotnetEnv(), timeoutMs: 290_000 })
  if (build.error || build.code !== 0) return { name, status: 'FAIL', detail: tail(build.stdout + build.stderr, 30) }
  const dll = path.join(projectDir, 'tests', 'bin', 'Release', readTarget(projectDir), tests.replace(/\.csproj$/, '.dll'))
  const r = await run('dotnet', [dll], { cwd: projectDir, env: dotnetEnv(), timeoutMs: 280_000 })
  return r.code === 0 ? { name, status: 'PASS' } : { name, status: 'FAIL', detail: tail(r.stdout + r.stderr, 30) }
}

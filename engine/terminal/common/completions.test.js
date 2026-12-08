import { test, before } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { readTatemono } from './read.js'
import { buildModel } from './model.js'
import { completionScript, shellsFor, SHELLS } from './completions.js'
import { walkCommands, rootOptions, visibleNames } from '../ts/options.js'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pluffy-compl-'))
const models = {}
before(async () => {
  for (const name of ['term-todo-cli', 'term-cli-features', 'term-cli-prompts', 'term-create-site', 'term-cli-data', 'term-hybrid-shelf']) {
    const r = await readTatemono(name)
    assert.equal(r.valid, true, r.errors.join('\n'))
    models[name] = buildModel(r.parsed, { sourceDir: path.dirname(r.file) })
  }
})

const hasBash = spawnSync('bash', ['-c', 'true']).status === 0

// Asks the real bash what it would offer after the words typed so far. The last word is the one being completed.
function bashComplete(model, line) {
  const script = completionScript(model, 'bash')
  const file = path.join(tmp, `c-${Math.random().toString(36).slice(2)}.bash`)
  fs.writeFileSync(file, script)
  const words = line.split(' ')
  const fn = `_${model.project.binary.replace(/[^A-Za-z0-9]/g, '_')}_completions`
  const r = spawnSync('bash', ['-c', `source ${file}; COMP_WORDS=(${words.map(w => `'${w}'`).join(' ')}); COMP_CWORD=${words.length - 1}; ${fn}; printf '%s\\n' "\${COMPREPLY[@]}"`], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
  return r.stdout.split('\n').filter(Boolean).sort()
}

const f = () => models['term-cli-features']

test('bash: the commands are offered, a hidden one is not, and a prefix narrows them', t => {
  if (!hasBash) return t.skip('bash is not installed')
  const all = bashComplete(f(), 'features ')
  for (const name of ['status', 'sum', 'greet', 'upper', 'fail', 'die', 'deploy', 'people', 'db', 'help']) assert.ok(all.includes(name), `${name} missing from ${all}`)
  assert.equal(all.includes('old'), false, 'old is hidden')
  assert.deepEqual(bashComplete(f(), 'features g'), ['greet'])
  assert.deepEqual(bashComplete(f(), 'features d'), ['db', 'deploy', 'die'])
})

test('bash: options of a command, long and short, with the generated --no- form and --help', t => {
  if (!hasBash) return t.skip('bash is not installed')
  const flags = bashComplete(f(), 'features greet --')
  for (const o of ['--shout', '--times', '--tag', '--style', '--color', '--no-color', '--help']) assert.ok(flags.includes(o), `${o} missing from ${flags}`)
  assert.deepEqual(bashComplete(f(), 'features greet -s'), ['-s'])
  assert.ok(bashComplete(f(), 'features deploy -').includes('-h'))
  assert.ok(bashComplete(f(), 'features people --').includes('--json'), 'a command with an output has --json')
})

test('bash: a flag with choices offers its values, and one without offers nothing', t => {
  if (!hasBash) return t.skip('bash is not installed')
  assert.deepEqual(bashComplete(f(), 'features greet --style '), ['fancy', 'plain'])
  assert.deepEqual(bashComplete(f(), 'features greet --style f'), ['fancy'])
  assert.deepEqual(bashComplete(f(), 'features deploy --env '), ['prod', 'staging'])
  assert.deepEqual(bashComplete(f(), 'features greet --times '), [])
})

test('bash: nested commands and aliases are followed', t => {
  if (!hasBash) return t.skip('bash is not installed')
  assert.deepEqual(bashComplete(f(), 'features db '), ['m', 'migrate', 'seed'])
  assert.deepEqual(bashComplete(f(), 'features db seed '), ['run'])
  assert.ok(bashComplete(f(), 'features db migrate --').includes('--dry-run'))
  assert.ok(bashComplete(f(), 'features db m --').includes('--dry-run'), 'the alias m is the same command')
  assert.deepEqual(bashComplete(f(), 'features db m --d'), ['--dry-run'])
})

test('bash: a hidden command can still be completed once typed', t => {
  if (!hasBash) return t.skip('bash is not installed')
  assert.ok(bashComplete(f(), 'features old --').includes('--help'))
})

test('bash: choices of a positional argument are offered', t => {
  if (!hasBash) return t.skip('bash is not installed')
  const m = structuredClone(f())
  m.commandTree.find(c => c.name === 'upper').args = [{ name: 'mode', prop: 'mode', type: 'choice', required: true, variadic: false, choices: ['upper', 'lower'], default: undefined, description: '' }]
  assert.deepEqual(bashComplete(m, 'features upper '), ['lower', 'upper'])
})

test('bash: a binary name with a dash gets a valid function name', t => {
  if (!hasBash) return t.skip('bash is not installed')
  const m = structuredClone(f())
  m.project.binary = 'my-tool'
  const script = completionScript(m, 'bash')
  assert.match(script, /_my_tool_completions\(\)/)
  assert.match(script, /complete -F _my_tool_completions 'my-tool'/)
  assert.deepEqual(bashComplete(m, 'my-tool g'), ['greet'])
})

test('bash: choices that need quoting are left out rather than breaking the script', t => {
  if (!hasBash) return t.skip('bash is not installed')
  const m = structuredClone(f())
  m.commandTree.find(c => c.name === 'deploy').flags[0].choices = ['ok', 'has space', "it's", 'fine']
  assert.deepEqual(bashComplete(m, 'features deploy --env '), ['fine', 'ok'])
})

for (const name of ['term-todo-cli', 'term-cli-features', 'term-cli-prompts', 'term-create-site', 'term-cli-data', 'term-hybrid-shelf']) {
  test(`bash: ${name}: every command offers exactly its options, and the root offers its commands`, t => {
    if (!hasBash) return t.skip('bash is not installed')
    const model = models[name]
    const bin = model.project.binary
    const rootWanted = [...rootOptions(model).flatMap(o => [o.long, o.short]).filter(Boolean)].sort()
    assert.deepEqual(bashComplete(model, `${bin} -`), rootWanted)
    const rootNames = [...visibleNames(model.commandTree), ...(model.commands.length ? ['help'] : [])].sort()
    assert.deepEqual(bashComplete(model, `${bin} `), rootNames)
    for (const node of walkCommands(model)) {
      const wanted = node.options.flatMap(o => [o.long, o.short]).filter(Boolean).sort()
      assert.deepEqual(bashComplete(model, `${bin} ${node.path.join(' ')} -`), wanted, node.key)
      const argChoices = node.args.flatMap(a => a.choices ?? [])
      assert.deepEqual(bashComplete(model, `${bin} ${node.path.join(' ')} `), [...visibleNames(node.children), ...argChoices].sort(), `${node.key}: subcommands and argument choices`)
    }
  })
}

// ── the other shells: structure only, they cannot be run here ──

for (const shell of ['zsh', 'fish', 'powershell']) {
  test(`${shell}: the script names the binary, every visible command and every option`, () => {
    const model = f()
    const script = completionScript(model, shell)
    assert.ok(script.includes('features'))
    for (const name of visibleNames(model.commandTree)) assert.ok(script.includes(name), `${name} missing`)
    for (const node of walkCommands(model)) for (const o of node.options) assert.ok(script.includes(o.long.replace(/^--/, '')), `${o.long} missing`)
    const offered = { zsh: /'old:/, fish: /-a 'old'/, powershell: /Commands = @\([^)]*'old'/ }[shell]
    assert.equal(offered.test(script), false, 'the hidden command is not offered')
    assert.ok(script.includes("'old'") || script.includes('old'), 'but it can still be recognized once typed')
    assert.ok(script.includes('deploy') && script.includes('staging'), 'flag values are there')
  })
}

test('zsh, fish and powershell scripts have their own markers', () => {
  assert.match(completionScript(f(), 'zsh'), /^#compdef features/m)
  assert.match(completionScript(f(), 'zsh'), /compdef _features features/)
  assert.match(completionScript(f(), 'fish'), /complete -c features -f/)
  assert.match(completionScript(f(), 'fish'), /complete -c features -n 'test \(__features_path\) = \\'\\'' -a 'status'/)
  assert.match(completionScript(f(), 'powershell'), /Register-ArgumentCompleter -Native -CommandName 'features'/)
})

test('descriptions with quotes and colons are escaped in every shell', () => {
  const m = structuredClone(f())
  m.commandTree.find(c => c.name === 'sum').description = "Add it's: numbers \"now\""
  assert.doesNotThrow(() => { for (const s of SHELLS) completionScript(m, s) })
  assert.match(completionScript(m, 'zsh'), /sum:Add it'\\''s\\: numbers/)
})

test('an unknown shell is an error, and the shells default to all four', () => {
  assert.throws(() => completionScript(f(), 'tcsh'), /unknown shell "tcsh"/)
  assert.deepEqual(shellsFor({ export: null }), SHELLS)
  assert.deepEqual(shellsFor({ export: { completions: ['bash'] } }), ['bash'])
  assert.deepEqual(shellsFor({ export: { completions: [] } }), SHELLS)
})

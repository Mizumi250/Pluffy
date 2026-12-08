// Shell completion scripts for a command line program, from its command model.
//
// Every script works the same way: it rebuilds the command the person has typed (resolving aliases),
// then offers that command's subcommands, its options, or the allowed values of the flag just typed.
// Hidden commands are never offered. Only the bash script can be tested where bash is all there is,
// so the report says UNVERIFIED for the others.
import { COMPLETION_EXTENSION, SHELLS, rootOptions, shellsFor, visibleNames, walkCommands } from '../ts/options.js'

export { SHELLS, shellsFor }
export const EXTENSION = COMPLETION_EXTENSION

const oneLine = text => String(text ?? '').split('\n')[0].trim()
const ident = binary => binary.replace(/[^A-Za-z0-9]/g, '_')
// a word that can sit in a shell word list without quoting
const plainWord = w => /^[^\s'"\\$`;&|<>(){}*?!#~]+$/.test(w)

/** What the scripts need to know, shell independent. */
function describe(model) {
  const nodes = walkCommands(model)
  const levels = new Map()
  const rootCommands = model.commandTree
  levels.set('', { key: '', children: rootCommands, options: rootOptions(model), argChoices: [] })
  for (const n of nodes) {
    levels.set(n.key, { key: n.key, children: n.children, options: n.options, argChoices: n.args.flatMap(a => a.choices ?? []), cmd: n.cmd })
  }
  // typed path -> key, for every name a command answers to
  const canon = []
  for (const n of nodes) {
    const parent = n.path.slice(0, -1)
    for (const name of n.names) canon.push([[...parent, name].join('.'), n.key])
  }
  const subs = key => {
    const level = levels.get(key)
    const names = visibleNames(level.children)
    return key === '' && model.commands.length ? [...names, 'help'] : names
  }
  return { levels, canon, subs, binary: model.project.binary }
}

const valueOptions = level => level.options.filter(o => o.takesValue)

// ── bash ─────────────────────────────────────────────────

function bash(model) {
  const { levels, canon, subs, binary } = describe(model)
  const fn = `_${ident(binary)}_completions`
  const q = s => `'${s.replace(/'/g, `'\\''`)}'`
  const out = [
    `# bash completion for ${binary}`,
    `# Load it for this session with:  source <(${binary} completion bash)`,
    `${fn}_canon() {`,
    '  case "$1" in',
    ...canon.map(([typed, key]) => `    ${q(typed)}) echo ${q(key)} ;;`),
    '  esac',
    '}',
    '',
    `${fn}() {`,
    '  local cur prev cmd="" i w try words="" values="" files=""',
    '  cur="${COMP_WORDS[COMP_CWORD]}"',
    '  prev="${COMP_WORDS[COMP_CWORD-1]}"',
    '  for ((i = 1; i < COMP_CWORD; i++)); do',
    '    w="${COMP_WORDS[i]}"',
    '    case "$w" in -*) continue ;; esac',
    '    try="${cmd:+$cmd.}$w"',
    `    try="$(${fn}_canon "$try")"`,
    '    if [[ -n "$try" ]]; then cmd="$try"; fi',
    '  done',
    '  case "$cmd" in',
  ]
  for (const [key, level] of levels) {
    const flagWords = level.options.flatMap(o => [o.long, o.short]).filter(Boolean)
    const choices = [...subs(key), ...level.argChoices].filter(plainWord)
    out.push(`    ${q(key)})`)
    out.push(`      if [[ "$cur" == -* ]]; then words=${q(flagWords.join(' '))}; else words=${q(choices.join(' '))}; fi`)
    const wanting = valueOptions(level)
    if (wanting.length) {
      out.push('      case "$prev" in')
      for (const o of wanting) {
        const labels = [o.long, o.short].filter(Boolean).join('|')
        if (o.choices) out.push(`        ${labels}) values=${q(o.choices.filter(plainWord).join(' '))} ;;`)
        else if (o.valueType === 'path') out.push(`        ${labels}) files=1 ;;`)
        else out.push(`        ${labels}) words="" ;;`)
      }
      out.push('      esac')
    }
    out.push('      ;;')
  }
  out.push(
    '  esac',
    '  if [[ -n "$values" ]]; then',
    '    COMPREPLY=($(compgen -W "$values" -- "$cur"))',
    '  elif [[ -n "$files" ]]; then',
    '    COMPREPLY=($(compgen -f -- "$cur"))',
    '  else',
    '    COMPREPLY=($(compgen -W "$words" -- "$cur"))',
    '  fi',
    '}',
    '',
    `complete -F ${fn} ${q(binary)}`,
    '',
  )
  return out.join('\n')
}

// ── zsh ──────────────────────────────────────────────────

function zsh(model) {
  const { levels, canon, subs, binary } = describe(model)
  const fn = `_${ident(binary)}`
  const q = s => `'${s.replace(/'/g, `'\\''`)}'`
  const entry = (name, text) => q(`${name.replace(/:/g, '\\:')}:${oneLine(text).replace(/:/g, '\\:')}`)
  const out = [
    `#compdef ${binary}`,
    `# zsh completion for ${binary}`,
    `# Load it for this session with:  source <(${binary} completion zsh)`,
    `${fn}_canon() {`,
    '  case "$1" in',
    ...canon.map(([typed, key]) => `    ${q(typed)}) print -r -- ${q(key)} ;;`),
    '  esac',
    '}',
    '',
    `${fn}() {`,
    '  local cmd="" w try i',
    '  local -a subs opts vals',
    '  for (( i = 2; i < CURRENT; i++ )); do',
    '    w="$words[i]"',
    '    [[ "$w" == -* ]] && continue',
    '    try="${cmd:+$cmd.}$w"',
    `    try="$(${fn}_canon "$try")"`,
    '    [[ -n "$try" ]] && cmd="$try"',
    '  done',
    '  case "$cmd" in',
  ]
  for (const [key, level] of levels) {
    const descriptions = new Map(level.children.map(c => [c.leaf, c.description]))
    const names = subs(key)
    const subEntries = names.map(n => entry(n, n === 'help' ? 'Show help for a command' : descriptions.get(n) ?? level.children.find(c => c.aliases.includes(n))?.description ?? ''))
    const optEntries = level.options.flatMap(o => [entry(o.long, o.description), ...(o.short ? [entry(o.short, o.description)] : [])])
    out.push(`    ${q(key)})`, `      subs=(${subEntries.join(' ')})`, `      opts=(${optEntries.join(' ')}) ;;`)
  }
  out.push('  esac', '  case "$words[CURRENT-1]" in')
  const seen = new Set()
  for (const [, level] of levels) {
    for (const o of valueOptions(level)) {
      const labels = [o.long, o.short].filter(Boolean)
      const id = labels.join('|') + '=' + (o.choices ?? []).join(',') + o.valueType
      if (seen.has(id)) continue
      seen.add(id)
      if (o.choices) out.push(`    ${labels.join('|')}) vals=(${o.choices.filter(plainWord).map(q).join(' ')}); _describe 'value' vals; return ;;`)
      else if (o.valueType === 'path') out.push(`    ${labels.join('|')}) _files; return ;;`)
    }
  }
  out.push(
    '  esac',
    '  if [[ "$PREFIX" == -* ]]; then',
    "    _describe 'option' opts",
    '  else',
    "    _describe 'command' subs",
    '  fi',
    '}',
    '',
    `if [ "$funcstack[1]" = "${fn}" ]; then`,
    `  ${fn} "$@"`,
    'else',
    `  compdef ${fn} ${binary}`,
    'fi',
    '',
  )
  return out.join('\n')
}

// ── fish ─────────────────────────────────────────────────

function fish(model) {
  const { levels, canon, subs, binary } = describe(model)
  const fn = `__${ident(binary)}`
  const q = s => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`
  const out = [
    `# fish completion for ${binary}`,
    `# Load it for this session with:  ${binary} completion fish | source`,
    `function ${fn}_canon`,
    '  switch $argv[1]',
    ...canon.flatMap(([typed, key]) => [`    case ${q(typed)}`, `      echo ${q(key)}`]),
    '  end',
    'end',
    '',
    `function ${fn}_path`,
    "  set -l cmd ''",
    '  for w in (commandline -opc)[2..-1]',
    '    switch $w',
    "      case '-*'",
    '        continue',
    '    end',
    '    set -l try $w',
    '    if test -n "$cmd"',
    '      set try "$cmd.$w"',
    '    end',
    `    set -l canon (${fn}_canon $try)`,
    '    if test -n "$canon"',
    '      set cmd $canon',
    '    end',
    '  end',
    '  echo $cmd',
    'end',
    '',
    `complete -c ${binary} -f`,
  ]
  for (const [key, level] of levels) {
    const where = `-n ${q(`test (${fn}_path) = ${q(key)}`)}`
    const descriptions = new Map(level.children.map(c => [c.leaf, c.description]))
    for (const name of subs(key)) {
      const text = name === 'help' ? 'Show help for a command' : descriptions.get(name) ?? level.children.find(c => c.aliases.includes(name))?.description ?? ''
      out.push(`complete -c ${binary} ${where} -a ${q(name)} -d ${q(oneLine(text))}`)
    }
    for (const o of level.options) {
      const parts = [`-c ${binary}`, where, `-l ${o.long.replace(/^--/, '')}`]
      if (o.short) parts.push(`-s ${o.short.replace(/^-/, '')}`)
      if (o.takesValue) {
        if (o.choices) parts.push('-x', `-a ${q(o.choices.join(' '))}`)
        else parts.push(o.valueType === 'path' ? '-r' : '-x')
      }
      parts.push(`-d ${q(oneLine(o.description))}`)
      out.push(`complete ${parts.join(' ')}`)
    }
  }
  return out.join('\n') + '\n'
}

// ── powershell ───────────────────────────────────────────

function powershell(model) {
  const { levels, canon, subs, binary } = describe(model)
  const q = s => `'${String(s).replace(/'/g, "''")}'`
  const list = items => `@(${items.map(q).join(', ')})`
  const out = [
    `# PowerShell completion for ${binary}`,
    `# Load it for this session with:  ${binary} completion powershell | Out-String | Invoke-Expression`,
    `$script:${ident(binary)}Tree = @{`,
  ]
  for (const [key, level] of levels) {
    const values = valueOptions(level).filter(o => o.choices).flatMap(o => [o.long, o.short].filter(Boolean).map(n => `${q(n)} = ${list(o.choices)}`))
    out.push(`  ${q(key)} = @{ Commands = ${list(subs(key))}; Options = ${list(level.options.flatMap(o => [o.long, o.short]).filter(Boolean))}; Values = @{ ${values.join('; ')} } }`)
  }
  out.push('}', `$script:${ident(binary)}Alias = @{ ${canon.map(([typed, key]) => `${q(typed)} = ${q(key)}`).join('; ')} }`, '',
    `Register-ArgumentCompleter -Native -CommandName ${q(binary)} -ScriptBlock {`,
    '  param($wordToComplete, $commandAst, $cursorPosition)',
    '  $words = @($commandAst.CommandElements | ForEach-Object { $_.ToString() })',
    "  if ($wordToComplete -ne '' -and $words.Count -gt 0) { $words = @($words | Select-Object -First ($words.Count - 1)) }",
    `  $tree = $script:${ident(binary)}Tree`,
    `  $alias = $script:${ident(binary)}Alias`,
    "  $cmd = ''",
    '  foreach ($w in ($words | Select-Object -Skip 1)) {',
    "    if ($w.StartsWith('-')) { continue }",
    "    $try = if ($cmd -ne '') { \"$cmd.$w\" } else { $w }",
    '    if ($alias.ContainsKey($try)) { $cmd = $alias[$try] }',
    '  }',
    '  $level = $tree[$cmd]',
    "  $previous = if ($words.Count -gt 0) { $words[$words.Count - 1] } else { '' }",
    '  if ($level.Values.ContainsKey($previous)) { $candidates = $level.Values[$previous] }',
    "  elseif ($wordToComplete.StartsWith('-')) { $candidates = $level.Options }",
    '  else { $candidates = $level.Commands }',
    '  $candidates | Where-Object { $_ -like "$wordToComplete*" } | ForEach-Object {',
    "    [System.Management.Automation.CompletionResult]::new($_, $_, 'ParameterValue', $_)",
    '  }',
    '}',
    '')
  return out.join('\n')
}

const GENERATORS = { bash, zsh, fish, powershell }

/** The completion script for one shell. */
export function completionScript(model, shell) {
  if (!GENERATORS[shell]) throw new Error(`unknown shell "${shell}" (known: ${SHELLS.join(', ')})`)
  return GENERATORS[shell](model)
}

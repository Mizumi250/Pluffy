export const SHELLS = ['bash', 'zsh', 'fish', 'powershell']
export const COMPLETION_EXTENSION = { bash: 'bash', zsh: 'zsh', fish: 'fish', powershell: 'ps1' }

/** The shells a program offers: those named in term:export completions, otherwise all four. */
export function shellsFor(model) {
  const declared = model.export?.completions
  return declared && declared.length ? declared : SHELLS
}

/** The arguments a command takes. The built-in completion command takes a shell. */
export function commandArgs(model, cmd) {
  if (cmd.builtin === 'completion') return [{ name: 'shell', prop: 'shell', type: 'choice', required: true, variadic: false, choices: shellsFor(model), default: undefined, description: `One of: ${shellsFor(model).join(', ')}` }]
  return cmd.args
}

// The options each command of a generated program accepts, as the program itself builds them.
// Completions and man pages read this, and a test compares it with the real --help output, so the
// three cannot drift apart.

/** One option: { long, short, takesValue, choices, description, env, negation } */
function fromFlag(flag) {
  const takesValue = flag.type !== 'bool'
  const out = [{
    long: `--${flag.name}`, short: flag.short ? `-${flag.short}` : null, takesValue,
    choices: flag.choices ?? null, description: flag.description, env: flag.env, repeatable: flag.repeatable, valueType: flag.type,
  }]
  if (flag.type === 'bool' && flag.default === true) {
    out.push({ long: `--no-${flag.name}`, short: null, takesValue: false, choices: null, description: `Turn off --${flag.name}` })
  }
  return out
}

export function commandOptions(model, cmd) {
  const options = cmd.flags.flatMap(fromFlag)
  const taken = new Set(cmd.flags.map(f => f.name))
  if (cmd.output && !taken.has('json')) {
    options.push({ long: '--json', short: null, takesValue: false, choices: null, description: 'Print machine readable JSON' })
  }
  const prompt = cmd.prompt && !cmd.builtin ? model.prompts.find(p => p.name === cmd.prompt) : null
  if (prompt) {
    for (const step of prompt.steps) {
      const spec = prompt.fallback[step.id]
      if (!spec?.flag) continue
      const name = spec.flag.replace(/^--/, '')
      if (taken.has(name)) continue
      taken.add(name)
      if (step.type === 'confirm') {
        options.push({ long: `--${name}`, short: null, takesValue: false, choices: null, description: step.message, env: spec.env })
        options.push({ long: `--no-${name}`, short: null, takesValue: false, choices: null, description: `Answer no: ${step.message}` })
      } else {
        options.push({
          long: `--${name}`, short: null, takesValue: true, description: step.message, env: spec.env,
          choices: step.type === 'select' && step.choices ? step.choices : null, valueType: step.type === 'number' ? 'float' : undefined,
        })
      }
    }
    options.push({ long: '--no-input', short: null, takesValue: false, choices: null, description: 'Never ask questions: use flags, environment variables and defaults' })
    const generated = !Object.values(model.handlers).some(byName => byName?.[cmd.name]) && (model.assets?.templates.length ?? 0) > 0
    if (generated) options.push({ long: '--force', short: null, takesValue: false, choices: null, description: 'Overwrite files that already exist' })
  }
  return options
}

/** The options of the program itself. */
export function rootOptions(model) {
  const options = [
    { long: '--help', short: '-h', takesValue: false, choices: null, description: 'Show help' },
    { long: '--version', short: '-V', takesValue: false, choices: null, description: 'Print the version' },
  ]
  if (model.project.mode === 'hybrid') options.push({ long: model.project.tuiFlag, short: null, takesValue: false, choices: null, description: 'Open the terminal UI' })
  return options
}

/** Every command of the tree, in order, with its options and the names it answers to. Hidden commands are kept, marked. */
export function walkCommands(model) {
  const out = []
  const visit = (cmd, parentPath) => {
    const path = [...parentPath, cmd.leaf]
    out.push({
      cmd, args: commandArgs(model, cmd), path, key: path.join('.'), names: [cmd.leaf, ...cmd.aliases], hidden: cmd.hidden,
      options: [...commandOptions(model, cmd), { long: '--help', short: '-h', takesValue: false, choices: null, description: 'Show help' }],
      children: cmd.children,
    })
    for (const child of cmd.children) visit(child, path)
  }
  for (const cmd of model.commandTree) visit(cmd, [])
  return out
}

/** The commands a program offers at one level, as the names a person can type. */
export function visibleNames(commands) {
  return commands.filter(c => !c.hidden).flatMap(c => [c.leaf, ...c.aliases])
}

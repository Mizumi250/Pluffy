// A man page (roff, section 1) for a program, from its model, and a linter for the result.
import { rootOptions, walkCommands } from '../ts/options.js'

// ── roff text ────────────────────────────────────────────

/** Makes text safe to put in roff: backslashes, hyphens (so options can be copied) and leading dots. */
export function esc(text) {
  const safe = String(text ?? '').replace(/\\/g, '\\e').replace(/-/g, '\\-')
  return safe.split('\n').map(line => (/^[.']/.test(line) ? `\\&${line}` : line)).join('\n')
}
const bold = s => `\\fB${esc(s)}\\fR`
const italic = s => `\\fI${esc(s)}\\fR`
const quoteArg = s => `"${String(s).replace(/"/g, "'")}"`
const oneLine = text => String(text ?? '').split('\n')[0].trim()

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
/** The date on the page: SOURCE_DATE_EPOCH when set (so builds repeat), otherwise now. */
export function manDate(env = process.env, now = new Date()) {
  const epoch = env.SOURCE_DATE_EPOCH
  const d = epoch && /^\d+$/.test(epoch) ? new Date(Number(epoch) * 1000) : now
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`
}

const argSyntax = a => {
  const name = a.variadic ? `${a.name.toUpperCase()}...` : a.name.toUpperCase()
  return a.required ? italic(name) : `[${italic(name)}]`
}

function optionLabel(o) {
  const names = [o.short, o.long].filter(Boolean).map(n => bold(n))
  const value = o.takesValue ? ` ${italic((o.long.replace(/^--/, '')).toUpperCase())}` : ''
  return names.join(', ') + value
}

function optionText(o) {
  // a blank line would end the entry, so an option with no description still says something
  const parts = [oneLine(o.description) || (o.takesValue ? 'Takes a value.' : 'A switch.')]
  if (o.choices) parts.push(`One of: ${o.choices.join(', ')}.`)
  if (o.env) parts.push(`Can also be set with ${o.env}.`)
  if (o.repeatable) parts.push('May be given more than once.')
  return esc(parts.filter(Boolean).join(' '))
}

const upper = s => s.toUpperCase()

/** The page, as roff source. */
export function buildManPage(model, { date = manDate() } = {}) {
  const p = model.project
  const bin = p.binary
  const hasCommands = p.mode === 'cli' || p.mode === 'hybrid'
  const hasTui = p.mode === 'tui' || p.mode === 'hybrid'
  const nodes = walkCommands(model).filter(n => !n.hidden)
  const out = []
  const sh = title => out.push(`.SH ${title}`)

  out.push(`.TH ${upper(bin).replace(/[^A-Z0-9_.-]/g, '')} 1 ${quoteArg(date)} ${quoteArg(`${p.name} ${p.version}`)} "User Commands"`)
  sh('NAME')
  out.push(`${esc(bin)} \\- ${esc(oneLine(p.description) || p.name)}`)

  sh('SYNOPSIS')
  if (hasCommands) out.push(`.B ${esc(bin)}`, `[${italic('OPTIONS')}] ${italic('COMMAND')} [${italic('ARGS')}]`)
  if (p.mode === 'hybrid') out.push('.br', `.B ${esc(bin)} ${esc(p.tuiFlag)}`)
  if (p.mode === 'tui') out.push(`.B ${esc(bin)}`)

  sh('DESCRIPTION')
  out.push(esc(p.description || `${p.name} ${p.version}`))
  if (p.mode === 'tui' && model.loops.length) out.push('.PP', 'Runs in a terminal and is played with the keyboard.')
  else if (p.mode === 'tui') out.push('.PP', 'Opens a full screen terminal interface.')
  if (p.mode === 'hybrid') out.push('.PP', `Run with a command to use it from the command line. Run with ${bold(p.tuiFlag)}${p.defaultCommand ? '' : ' or with nothing'} to open the terminal interface.`)

  if (hasCommands && nodes.length) {
    sh('COMMANDS')
    for (const n of nodes) {
      const c = n.cmd
      out.push(`.SS ${quoteArg(`${bin} ${n.path.join(' ')}`)}`)
      out.push(`.B ${esc(bin)} ${esc(n.path.join(' '))}`, [`[${italic('OPTIONS')}]`, ...n.args.map(argSyntax)].join(' '))
      if (c.description) out.push('.PP', esc(c.description + (c.deprecated ? ' (deprecated' + (typeof c.deprecated === 'string' ? `: ${c.deprecated}` : '') + ')' : '')))
      if (c.aliases.length) out.push('.PP', `Also written as: ${c.aliases.map(bold).join(', ')}.`)
      const opts = n.options.filter(o => o.long !== '--help')
      for (const a of n.args) {
        out.push('.TP', argSyntax(a), esc([oneLine(a.description), a.choices ? `One of: ${a.choices.join(', ')}.` : '', a.default !== undefined ? `Default: ${a.default}.` : ''].filter(Boolean).join(' ') || (a.required ? 'Required.' : 'Optional.')))
      }
      for (const o of opts) out.push('.TP', optionLabel(o), optionText(o))
      if (c.stdin) out.push('.PP', 'Reads standard input.')
    }
  }

  sh('OPTIONS')
  for (const o of rootOptions(model)) out.push('.TP', optionLabel(o), esc(o.description))

  if (hasTui) {
    const maps = model.keymaps
    const first = model.screens[0]?.name ?? model.loops[0]?.name
    sh('KEYS')
    out.push('Arrow keys, Home, End and Page Up and Page Down move, Tab changes pane, ? shows the keys on screen, and Ctrl+C always quits.')
    for (const m of maps) {
      out.push('.PP', `Keys for ${m.scope === 'global' ? 'the whole program' : m.scope === first ? `the ${m.scope} ${model.loops.length ? 'game' : 'screen'}` : m.scope}:`)
      for (const [action, keys] of Object.entries(m.actions)) out.push('.TP', bold(action), esc(keys.join(', ')))
      if (m.vim) out.push('.TP', bold('vim'), 'h j k l move and g and G jump to the ends.')
    }
  }

  const env = new Map()
  for (const n of walkCommands(model)) for (const o of n.options) if (o.env) env.set(o.env, o.description || `Sets ${o.long}.`)
  const config = model.config
  const dataEnv = `${bin.toUpperCase().replace(/[^A-Z0-9]/g, '_')}_DATA_DIR`
  const configEnv = `${bin.toUpperCase().replace(/[^A-Z0-9]/g, '_')}_CONFIG_DIR`
  if (hasTui) env.set('NO_COLOR', 'Turns colors off when set.')
  if (model.data.length || model.loops.some(l => l.saveFile)) env.set(dataEnv, 'The folder that holds the data files.')
  if (config && hasCommands) {
    env.set(configEnv, 'The folder that holds the settings file.')
    if (config.envPrefix) env.set(`${config.envPrefix}<NAME>`, 'Overrides the setting of that name.')
  }
  if (model.prompts.some(pr => pr.steps.some(s => s.type === 'editor'))) env.set('EDITOR', 'The editor opened for a question that asks for longer text.')
  if (env.size) {
    sh('ENVIRONMENT')
    for (const [name, text] of env) out.push('.TP', bold(name), esc(oneLine(text)))
  }

  const files = []
  const where = (loc, dirEnv, xdg, fallback) => loc === 'cwd' ? 'the current folder' : loc === 'home' ? 'your home folder' : `${dirEnv} or ${xdg}/${bin} (usually ${fallback}/${bin})`
  for (const d of model.data) files.push([d.file, `Records of ${d.name}, in ${where(d.location, dataEnv, '$XDG_DATA_HOME', '~/.local/share')}.`])
  for (const l of model.loops) if (l.saveFile) files.push([l.saveFile, `Saved state of the game, in ${where('xdg', dataEnv, '$XDG_DATA_HOME', '~/.local/share')}.`])
  if (config && hasCommands) files.push([config.file, `Settings (${config.format}), in ${where(config.location, configEnv, '$XDG_CONFIG_HOME', '~/.config')}.`])
  if (files.length) {
    sh('FILES')
    for (const [name, text] of files) out.push('.TP', bold(name), esc(text))
  }

  sh('EXIT STATUS')
  // codes a command declares are shown with their meanings (joined when commands differ); the usual two fill in when nobody declares them
  const declared = new Map()
  for (const n of nodes) {
    for (const [code, meaning] of Object.entries(n.cmd.exitCodes)) {
      const list = declared.get(code) ?? []
      if (!list.includes(meaning)) list.push(meaning)
      declared.set(code, list)
    }
  }
  const codes = new Map([['0', 'Success.'], ['1', 'An error, or a usage mistake.']])
  if (model.prompts.length) codes.set('130', 'A question was cancelled with Ctrl+C.')
  for (const [code, meanings] of declared) codes.set(code, meanings.join('; '))
  for (const [code, text] of [...codes].sort((a, b) => Number(a[0]) - Number(b[0]))) out.push('.TP', bold(code), esc(text))

  const examples = nodes.flatMap(n => n.cmd.examples.map(e => `$ ${bin} ${e.cmd}`))
  if (examples.length) {
    sh('EXAMPLES')
    out.push('.nf', ...examples.map(e => esc(e)), '.fi')
  }

  if (p.author || p.license || p.homepage) {
    sh('AUTHOR')
    out.push([p.author ? esc(p.author) : '', p.license ? `Released under the ${esc(p.license)} license.` : '', p.homepage ? esc(p.homepage) : ''].filter(Boolean).join('\n.br\n'))
  }
  return out.join('\n') + '\n'
}

// ── checking a page ──────────────────────────────────────

const MACROS = new Set(['TH', 'SH', 'SS', 'TP', 'PP', 'P', 'LP', 'B', 'I', 'BR', 'RB', 'BI', 'IB', 'IR', 'RI', 'RS', 'RE', 'IP', 'HP', 'nf', 'fi', 'br', 'sp', 'ta'])

/** Returns a list of problems. Empty means the page is well formed. It checks structure, not rendering. */
export function lintMan(text) {
  const problems = []
  const lines = text.split('\n')
  const first = lines.find(l => l.trim() !== '')
  if (!first || !/^\.TH \S+ 1 /.test(first)) problems.push('the page must start with a .TH line for section 1')
  const sections = lines.filter(l => l.startsWith('.SH ')).map(l => l.slice(4).trim())
  for (const need of ['NAME', 'SYNOPSIS', 'DESCRIPTION']) if (!sections.includes(need)) problems.push(`missing the ${need} section`)
  const nameAt = lines.findIndex(l => l.trim() === '.SH NAME')
  if (nameAt >= 0 && !/^\S+ \\- \S/.test(lines[nameAt + 1] ?? '')) problems.push('the NAME section must read "name \\- description"')
  let nf = 0, rs = 0
  lines.forEach((line, i) => {
    const at = `line ${i + 1}`
    if (line.startsWith('.')) {
      const macro = /^\.(\S*)/.exec(line)[1]
      if (!MACROS.has(macro)) problems.push(`${at}: unknown macro .${macro}`)
      if (macro === 'nf') nf++
      if (macro === 'fi') nf--
      if (macro === 'RS') rs++
      if (macro === 'RE') rs--
      if (nf < 0) problems.push(`${at}: .fi without .nf`)
      if (rs < 0) problems.push(`${at}: .RE without .RS`)
      if ((macro === 'SH' || macro === 'SS') && !line.slice(3).trim()) problems.push(`${at}: a heading with no title`)
    } else if (line.startsWith("'")) {
      problems.push(`${at}: a line starting with a quote is read as a macro`)
    }
    // every backslash must begin a known escape
    const body = line.replace(/\\\\/g, '')
    for (const m of body.matchAll(/\\(.?)/g)) {
      const next = m[1]
      if (!['e', '-', '&', 'f', ' ', '~', '.', '(', '*', '|', '^', '%', '0'].includes(next)) problems.push(`${at}: unknown escape \\${next}`)
    }
    for (const m of line.matchAll(/\\f(.?)/g)) if (!['B', 'I', 'R', 'P', '1', '2', '3', '4'].includes(m[1])) problems.push(`${at}: bad font escape \\f${m[1]}`)
    if ((line.match(/\\fB|\\fI/g) ?? []).length > (line.match(/\\fR|\\fP/g) ?? []).length) problems.push(`${at}: a font change that is never closed`)
    if (/[\x00-\x08\x0b-\x1f]/.test(line)) problems.push(`${at}: a control character`)
  })
  if (nf !== 0) problems.push('.nf without .fi')
  if (rs !== 0) problems.push('.RS without .RE')
  return problems
}

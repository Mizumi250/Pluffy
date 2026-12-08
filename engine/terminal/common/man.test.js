import { test, before } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { readTatemono } from './read.js'
import { buildModel } from './model.js'
import { buildManPage, lintMan, esc, manDate } from './man.js'

const NAMES = ['term-todo-cli', 'term-cli-features', 'term-cli-prompts', 'term-create-site', 'term-cli-data', 'term-hybrid-shelf', 'term-shelf', 'term-snake', 'term-tui-notes']
const models = {}
before(async () => {
  for (const name of NAMES) {
    const r = await readTatemono(name)
    assert.equal(r.valid, true, r.errors.join('\n'))
    models[name] = buildModel(r.parsed, { sourceDir: path.dirname(r.file) })
  }
})
const DATE = 'December 2026'
const page = name => buildManPage(models[name], { date: DATE })

for (const name of NAMES) {
  test(`${name}: the page is well formed`, () => {
    assert.deepEqual(lintMan(page(name)), [])
  })
}

test('the heading, name and synopsis of a command line program', () => {
  const p = page('term-todo-cli')
  assert.match(p, /^\.TH TODO 1 "December 2026" "todo 1\.0\.0" "User Commands"\n/)
  assert.match(p, /\.SH NAME\ntodo \\- Command line todo list\n/)
  assert.match(p, /\.SH SYNOPSIS\n\.B todo\n\[\\fIOPTIONS\\fR\] \\fICOMMAND\\fR \[\\fIARGS\\fR\]\n/)
})

test('a terminal program and a hybrid program have their own synopsis', () => {
  const tui = page('term-shelf')
  assert.match(tui, /\.SH SYNOPSIS\n\.B shelf\n\.SH/)
  assert.match(tui, /full screen terminal interface/)
  const hybrid = page('term-hybrid-shelf')
  assert.match(hybrid, /\.br\n\.B hshelf \\\-\\\-tui/)
  assert.match(hybrid, /open the terminal interface/)
  assert.match(page('term-snake'), /played with the keyboard/)
})

test('every visible command has a section with its arguments, options and aliases', () => {
  const p = page('term-cli-features')
  for (const c of ['status', 'sum', 'greet', 'upper', 'fail', 'die', 'deploy', 'people', 'db', 'db migrate', 'db seed', 'db seed run']) assert.ok(p.includes(`.SS "features ${c}"`), c)
  assert.match(p, /Also written as: \\fBm\\fR\./)
  assert.match(p, /\\fB\\-n\\fR, \\fB\\-\\-times\\fR \\fITIMES\\fR/)
  assert.match(p, /One of: plain, fancy\. Can also be set with GREET_STYLE\./)
  assert.match(p, /May be given more than once\./)
  assert.match(p, /\\fB\\-\\-no\\-color\\fR\nTurn off \\\-\\\-color/)
  assert.match(p, /\.TP\n\\fINUMBERS\.\.\.\\fR\nRequired\./)
  assert.match(p, /Reads standard input\./)
})

test('a hidden command is left out of the page', () => {
  assert.equal(page('term-cli-features').includes('features old'), false)
})

test('a deprecated command says so', () => {
  const m = structuredClone(models['term-cli-features'])
  m.commandTree.find(c => c.name === 'old').hidden = false
  assert.match(buildManPage(m, { date: DATE }), /An old command \(deprecated: use status instead\)/)
})

test('an option or argument with no description still has text', () => {
  const p = page('term-todo-cli')
  assert.match(p, /\\fB\\-a\\fR, \\fB\\-\\-all\\fR\nA switch\./)
  for (const name of NAMES) assert.equal(/\.TP\n[^\n]*\n\n/.test(page(name)), false, `${name}: no blank line inside an entry`)
})

test('the global options are listed, and a hybrid program lists its flag', () => {
  assert.match(page('term-todo-cli'), /\.SH OPTIONS\n\.TP\n\\fB\\-h\\fR, \\fB\\-\\-help\\fR\nShow help/)
  assert.match(page('term-hybrid-shelf'), /\\fB\\-\\-tui\\fR\nOpen the terminal UI/)
})

test('environment: flag variables, the data and settings folders, the prefix, NO_COLOR and EDITOR', () => {
  const data = page('term-cli-data')
  assert.match(data, /\.SH ENVIRONMENT\n/)
  assert.match(data, /\\fBTASKS_DATA_DIR\\fR\nThe folder that holds the data files\./)
  assert.match(data, /\\fBTASKS_CONFIG_DIR\\fR/)
  assert.match(data, /\\fBTASKS_<NAME>\\fR\nOverrides the setting of that name\./)
  assert.match(page('term-cli-features'), /\\fBGREET_STYLE\\fR/)
  assert.match(page('term-shelf'), /\\fBNO_COLOR\\fR\nTurns colors off when set\./)
  assert.match(page('term-shelf'), /\\fBSHELF_DATA_DIR\\fR/)
  const m = structuredClone(models['term-cli-prompts'])
  m.prompts[0].steps.push({ id: 'notes', type: 'editor', message: 'Notes', prop: 'notes' })
  assert.match(buildManPage(m, { date: DATE }), /\\fBEDITOR\\fR/)
  assert.equal(page('term-todo-cli').includes('.SH ENVIRONMENT\n.TP\n\\fBNO_COLOR'), false, 'a plain command line program does not mention NO_COLOR')
})

test('files: data, settings and the saved game, and where they are', () => {
  const data = page('term-cli-data')
  assert.match(data, /\.SH FILES\n\.TP\n\\fBtasks\.jsonl\\fR\nRecords of tasks, in TASKS_DATA_DIR or \$XDG_DATA_HOME\/tasks/)
  assert.match(data, /\\fBtasks\.yaml\\fR\nSettings \(yaml\), in TASKS_CONFIG_DIR or \$XDG_CONFIG_HOME\/tasks/)
  assert.match(page('term-snake'), /\\fBbest\.json\\fR\nSaved state of the game/)
  assert.equal(page('term-create-site').includes('.SH FILES'), false, 'no files, no section')
})

test('keys: a terminal program lists its actions, a game lists its own', () => {
  const shelf = page('term-shelf')
  assert.match(shelf, /\.SH KEYS\n/)
  assert.match(shelf, /Keys for the main screen:/)
  assert.match(shelf, /\.TP\n\\fBnew\\fR\nn\n/)
  assert.match(shelf, /\\fBquit\\fR\nq, ctrl\+c/)
  assert.match(shelf, /\\fBvim\\fR/)
  assert.match(page('term-snake'), /\\fBrestart\\fR\nr/)
  assert.equal(page('term-todo-cli').includes('.SH KEYS'), false)
})

test('exit status: the standard ones, the declared ones, and the cancel code for prompts', () => {
  const f = page('term-cli-features')
  assert.match(f, /\.SH EXIT STATUS\n\.TP\n\\fB0\\fR\nnothing went wrong; deployed\n\.TP\n\\fB1\\fR\nusage error/, 'two commands declare 0, so both meanings are shown')
  assert.match(f, /\\fB3\\fR\nthe default failure/)
  assert.match(page('term-cli-prompts'), /\\fB130\\fR\nA question was cancelled with Ctrl\+C\./)
  assert.match(page('term-todo-cli'), /\\fB0\\fR\nSuccess\.\n\.TP\n\\fB1\\fR\nAn error, or a usage mistake\./)
})

test('examples are shown as typed, in a no-fill block', () => {
  assert.match(page('term-todo-cli'), /\.SH EXAMPLES\n\.nf\n\$ todo add "buy milk"\n\.fi/)
  assert.equal(page('term-shelf').includes('.SH EXAMPLES'), false)
})

test('author, licence and homepage', () => {
  assert.match(page('term-todo-cli'), /\.SH AUTHOR\nReleased under the MIT license\./)
  const m = structuredClone(models['term-todo-cli'])
  m.project.author = 'Ada'; m.project.homepage = 'https://example.com/todo'
  assert.match(buildManPage(m, { date: DATE }), /\.SH AUTHOR\nAda\n\.br\nReleased under the MIT license\.\n\.br\nhttps:\/\/example\.com\/todo/)
})

test('text is escaped: backslashes, hyphens, leading dots and quotes', () => {
  assert.equal(esc('a\\b'), 'a\\eb')
  assert.equal(esc('--flag well-known'), '\\-\\-flag well\\-known')
  assert.equal(esc('.hidden\n\'quoted\nfine'), '\\&.hidden\n\\&\'quoted\nfine')
  assert.equal(esc(undefined), '')
  const m = structuredClone(models['term-todo-cli'])
  m.project.description = '.starts with a dot and has \\ a backslash'
  m.project.name = 'to"do'
  const p = buildManPage(m, { date: DATE })
  assert.deepEqual(lintMan(p), [])
  assert.match(p, /\.TH TODO 1 "December 2026" "to'do 1\.0\.0"/)
  assert.match(p, /todo \\- \\&\.starts with a dot and has \\e a backslash/)
})

test('the date comes from SOURCE_DATE_EPOCH when set, so builds repeat', () => {
  assert.equal(manDate({ SOURCE_DATE_EPOCH: '1767225600' }, new Date(0)), 'January 2026')
  assert.equal(manDate({}, new Date(Date.UTC(2027, 4, 9))), 'May 2027')
  assert.equal(manDate({ SOURCE_DATE_EPOCH: 'junk' }, new Date(Date.UTC(2027, 4, 9))), 'May 2027')
  assert.equal(buildManPage(models['term-todo-cli'], { date: DATE }), buildManPage(models['term-todo-cli'], { date: DATE }))
})

// ── the linter has to be able to fail ──

const GOOD = '.TH T 1 "May 2026" "t 1" "User Commands"\n.SH NAME\nt \\- a tool\n.SH SYNOPSIS\n.B t\n.SH DESCRIPTION\nDoes things.\n'
test('lint: a minimal page is accepted', () => assert.deepEqual(lintMan(GOOD), []))

for (const [label, text, pattern] of [
  ['no .TH', GOOD.replace(/^\.TH.*\n/, ''), /must start with a \.TH line/],
  ['the wrong section', GOOD.replace('T 1 ', 'T 8 '), /must start with a \.TH line for section 1/],
  ['a missing section', GOOD.replace('.SH SYNOPSIS\n.B t\n', ''), /missing the SYNOPSIS section/],
  ['a NAME with no description', GOOD.replace('t \\- a tool', 'just a name'), /NAME section must read/],
  ['an unknown macro', GOOD + '.ZZ oops\n', /unknown macro \.ZZ/],
  ['an unclosed .nf', GOOD + '.nf\ntext\n', /\.nf without \.fi/],
  ['a stray .fi', GOOD + '.fi\n', /\.fi without \.nf/],
  ['an unclosed .RS', GOOD + '.RS\n', /\.RS without \.RE/],
  ['a stray .RE', GOOD + '.RE\n', /\.RE without \.RS/],
  ['a heading with no title', GOOD + '.SH\n', /a heading with no title/],
  ['a line starting with a quote', GOOD + "'quoted\n", /starting with a quote/],
  ['an unknown escape', GOOD + 'bad \\q escape\n', /unknown escape \\q/],
  ['a bad font escape', GOOD + '\\fXtext\\fR\n', /bad font escape \\fX/],
  ['a font that is never closed', GOOD + '\\fBbold forever\n', /never closed/],
  ['a control character', GOOD + 'bell\u0007\n', /control character/],
]) {
  test(`lint: ${label} is reported`, () => {
    const problems = lintMan(text)
    assert.ok(problems.some(p => pattern.test(p)), `no problem matched ${pattern}: ${problems.join(' | ')}`)
  })
}

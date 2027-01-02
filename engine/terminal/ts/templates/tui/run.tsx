// Generated support code: starts the terminal program, or prints the data when there is no terminal.
import React from 'react'
import { render } from 'ink'
import fs from 'node:fs'
import path from 'node:path'
import { Store, dataDir, label, show } from '../data.js'
import { formatTable } from '../runtime.js'
import { App } from './app.js'
import { GameApp } from './game.js'
import { GameSession } from './game-core.js'
import { datas, game, keymaps, loop, project, screens, theme } from './defs.js'

function openStores(): Record<string, Store> {
  const stores: Record<string, Store> = {}
  for (const def of Object.values(datas)) stores[def.name] = new Store(def, dataDir(project.binary, def.location))
  return stores
}

/** With no terminal there is nothing to draw on, so print what the first screen would list. */
function printPlain(stores: Record<string, Store>): void {
  let printed = false
  for (const pane of screens[0].panes) {
    if (!pane.data || (pane.widget !== 'table' && pane.widget !== 'list')) continue
    const def = datas[pane.data]
    const fields = (pane.columns ?? def.fields.map(f => f.name)).map(c => def.fields.find(f => f.name === c)).filter((f): f is NonNullable<typeof f> => !!f)
    const rows = stores[def.name].find('').map(r => Object.fromEntries(fields.map(f => [label(f), show(f, r[f.name])])))
    process.stdout.write(formatTable(rows, fields.map(label)) || '(no records)\n')
    printed = true
  }
  if (!printed) {
    process.stderr.write(`${project.binary} needs a terminal to show its screens\n`)
    process.exitCode = 1
  }
}

// ── a game ───────────────────────────────────────────────

function makeSession(columns: number, rows: number): GameSession {
  if (!loop || !game) throw new Error('this program has no game')
  const file = loop.saveFile ? path.join(dataDir(project.binary, 'xdg'), loop.saveFile) : null
  return new GameSession({
    loop, module: game, keymaps,
    width: loop.size?.width ?? columns - 2,
    height: loop.size?.height ?? rows - 4,
    ascii: project.unicode === 'ascii',
    store: file ? {
      load: () => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : undefined),
      save: value => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value)) },
    } : undefined,
  })
}

async function runGame(): Promise<void> {
  const columns = process.stdout.columns ?? 80
  const rows = process.stdout.rows ?? 24
  const session = makeSession(columns, rows)
  const themeOptions = { color: project.color, env: process.env, depth: process.stdout.getColorDepth?.() ?? 1 }
  const instance = render(
    <GameApp session={session} loop={loop!} project={project} keymaps={keymaps} theme={theme} themeOptions={themeOptions} />,
    // interactive: we only get here on a real terminal, and Ink would otherwise print only the last frame when CI is set
    { alternateScreen: project.altScreen, incrementalRendering: loop!.render === 'diff', interactive: true },
  )
  await instance.waitUntilExit()
}

/** With no terminal there is nothing to play on, so print the first picture. */
function printGame(): void {
  const session = makeSession(process.stdout.columns ?? 80, process.stdout.rows ?? 24)
  process.stdout.write(session.draw().lines().map(l => l.trimEnd()).join('\n') + '\n')
}

export async function runTui(): Promise<void> {
  if (loop) {
    if (!process.stdout.isTTY || !process.stdin.isTTY) printGame()
    else await runGame()
    return
  }
  const stores = openStores()
  if (!process.stdout.isTTY || !process.stdin.isTTY) { printPlain(stores); return }
  const instance = render(
    <App stores={stores} themeOptions={{ color: project.color, env: process.env, depth: process.stdout.getColorDepth?.() ?? 1 }} />,
    { alternateScreen: project.altScreen, interactive: true },
  )
  await instance.waitUntilExit()
}

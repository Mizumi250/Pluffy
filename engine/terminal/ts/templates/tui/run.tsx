// Generated support code: starts the terminal program, or prints the data when there is no terminal.
import React from 'react'
import { render } from 'ink'
import { Store, dataDir, label, show } from '../data.js'
import { formatTable } from '../runtime.js'
import { App } from './app.js'
import { datas, project, screens } from './defs.js'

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

export async function runTui(): Promise<void> {
  const stores = openStores()
  if (!process.stdout.isTTY || !process.stdin.isTTY) { printPlain(stores); return }
  const instance = render(
    <App stores={stores} themeOptions={{ color: project.color, env: process.env, depth: process.stdout.getColorDepth?.() ?? 1 }} />,
    { alternateScreen: project.altScreen },
  )
  await instance.waitUntilExit()
}

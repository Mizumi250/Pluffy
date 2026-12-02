// Tests for the runtime helpers, against a mocked chrome API. Run: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'

type Listener = (...args: any[]) => unknown
const listeners = { command: [] as Listener[], menuClick: [] as Listener[], installed: [] as Listener[], alarm: [] as Listener[], omnibox: { started: [] as Listener[], changed: [] as Listener[], entered: [] as Listener[], cancelled: [] as Listener[] } }
const alarmCalls: Array<[string, ...unknown[]]> = []
const calls: string[] = []
const created: unknown[] = []
let panelBehavior: unknown

// wxt/browser reads globalThis.chrome when it is first imported, so the mock has to exist before the import.
;(globalThis as any).chrome = {
  runtime: { id: 'test-ext', onInstalled: { addListener: (f: Listener) => listeners.installed.push(f) } },
  commands: { onCommand: { addListener: (f: Listener) => listeners.command.push(f) } },
  contextMenus: {
    onClicked: { addListener: (f: Listener) => listeners.menuClick.push(f) },
    removeAll: async () => { calls.push('removeAll') },
    create: (item: unknown) => { calls.push('create'); created.push(item) },
  },
  sidePanel: { setPanelBehavior: async (o: unknown) => { panelBehavior = o } },
  alarms: {
    onAlarm: { addListener: (f: Listener) => listeners.alarm.push(f) },
    create: async (name: string, info: unknown) => { alarmCalls.push(['create', name, info]) },
    clear: async (name: string) => { alarmCalls.push(['clear', name]); return true },
    get: async (name: string) => { alarmCalls.push(['get', name]); return { name, scheduledTime: 123 } },
  },
  omnibox: {
    onInputStarted:   { addListener: (f: Listener) => listeners.omnibox.started.push(f) },
    onInputChanged:   { addListener: (f: Listener) => listeners.omnibox.changed.push(f) },
    onInputEntered:   { addListener: (f: Listener) => listeners.omnibox.entered.push(f) },
    onInputCancelled: { addListener: (f: Listener) => listeners.omnibox.cancelled.push(f) },
  },
}
const { ext, registerMenus, openSidePanelOnActionClick } = await import('./ext')

test('ext.commands.on: runs the handler only for its own command, with the tab', () => {
  const seen: unknown[] = []
  ext.commands.on('toggle', tab => { seen.push(tab) })
  ext.commands.on('other', () => { seen.push('other ran') })
  for (const l of listeners.command) l('toggle', { id: 7 })
  for (const l of listeners.command) l('unrelated', { id: 8 })
  assert.deepEqual(seen, [{ id: 7 }])
})

test('ext.menus.on: matches menuItemId as a string, passes info and tab', () => {
  const seen: unknown[] = []
  ext.menus.on('save', (info, tab) => { seen.push([info.menuItemId, tab]) })
  for (const l of listeners.menuClick) l({ menuItemId: 'save' }, { id: 1 })
  for (const l of listeners.menuClick) l({ menuItemId: 'nope' }, { id: 2 })
  assert.deepEqual(seen, [['save', { id: 1 }]])
})

test('registerMenus: on install it removes old items first, then creates in the given order', async () => {
  registerMenus([{ id: 'root', title: 'Root' }, { id: 'child', title: 'Child', parentId: 'root' }])
  assert.equal(listeners.installed.length, 1)
  assert.deepEqual(calls, [], 'nothing happens until the extension is installed')
  await listeners.installed[0]!({ reason: 'install' })
  assert.deepEqual(calls, ['removeAll', 'create', 'create'])
  assert.deepEqual(created, [{ id: 'root', title: 'Root' }, { id: 'child', title: 'Child', parentId: 'root' }])
})

test('openSidePanelOnActionClick: asks Chrome to open the panel from the toolbar icon', () => {
  openSidePanelOnActionClick()
  assert.deepEqual(panelBehavior, { openPanelOnActionClick: true })
})

test('openSidePanelOnActionClick: does nothing, and does not throw, without chrome.sidePanel (Firefox)', () => {
  const real = (globalThis as any).chrome.sidePanel
  delete (globalThis as any).chrome.sidePanel
  try {
    assert.doesNotThrow(() => openSidePanelOnActionClick())
  } finally {
    ;(globalThis as any).chrome.sidePanel = real
  }
})

test('ext.alarms.on: runs the handler only for its own alarm, with the alarm', () => {
  const seen: unknown[] = []
  ext.alarms.on('focus-end', (alarm) => { seen.push(alarm) })
  ext.alarms.on('other', () => { seen.push('other ran') })
  for (const l of listeners.alarm) l({ name: 'focus-end', scheduledTime: 5 })
  for (const l of listeners.alarm) l({ name: 'unrelated', scheduledTime: 6 })
  assert.deepEqual(seen, [{ name: 'focus-end', scheduledTime: 5 }])
})

test('ext.alarms: create, clear and get go to the browser alarms API', async () => {
  alarmCalls.length = 0
  await ext.alarms.create('tick', { delayInMinutes: 1, periodInMinutes: 5 })
  assert.equal(await ext.alarms.clear('tick'), true)
  assert.deepEqual(await ext.alarms.get('tick'), { name: 'tick', scheduledTime: 123 })
  assert.deepEqual(alarmCalls, [['create', 'tick', { delayInMinutes: 1, periodInMinutes: 5 }], ['clear', 'tick'], ['get', 'tick']])
})

test('ext.omnibox.on: each event is connected to its own browser event and passes the arguments through', () => {
  const seen: Array<[string, ...unknown[]]> = []
  ext.omnibox.on('started',   () => { seen.push(['started']) })
  ext.omnibox.on('changed',   (text, suggest) => { seen.push(['changed', text, typeof suggest]) })
  ext.omnibox.on('entered',   (text, disposition) => { seen.push(['entered', text, disposition]) })
  ext.omnibox.on('cancelled', () => { seen.push(['cancelled']) })
  assert.deepEqual([listeners.omnibox.started.length, listeners.omnibox.changed.length, listeners.omnibox.entered.length, listeners.omnibox.cancelled.length], [1, 1, 1, 1])
  listeners.omnibox.started[0]!()
  listeners.omnibox.changed[0]!('25', () => {})
  listeners.omnibox.entered[0]!('25', 'currentTab')
  listeners.omnibox.cancelled[0]!()
  assert.deepEqual(seen, [['started'], ['changed', '25', 'function'], ['entered', '25', 'currentTab'], ['cancelled']])
})

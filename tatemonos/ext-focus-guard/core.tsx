/* @arkzen:meta
name: ext-focus-guard
version: 1.0.0
description: A focus timer with an address bar shortcut
auth: false
*/

/* @arkzen:ext:project
name: __MSG_extName__
description: __MSG_extDescription__
default_locale: en
omnibox_keyword: fg
targets: [chrome, firefox]
firefox:
  id: focus-guard@pluffy.example
  data_collection_permissions:
    required: [none]
*/

/* @arkzen:ext:locale:en
messages:
  extName:
    message: Focus Guard
    description: Name of the extension
  extDescription:
    message: A focus timer with an address bar shortcut.
  idle:
    message: No focus session running.
  remaining:
    message: $MINUTES$ min $SECONDS$ s left
    placeholders:
      minutes:
        content: $1
      seconds:
        content: $2
  start:
    message: Start $MINUTES$ minutes
    placeholders:
      minutes:
        content: $1
  stop:
    message: Stop
  omniboxHint:
    message: Type a number of minutes, for example fg 25
*/

/* @arkzen:ext:locale:es
messages:
  extName:
    message: Guarda de Foco
  extDescription:
    message: Un temporizador de enfoque con atajo en la barra de direcciones.
  idle:
    message: No hay ninguna sesion de enfoque.
  remaining:
    message: Quedan $MINUTES$ min $SECONDS$ s
    placeholders:
      minutes:
        content: $1
      seconds:
        content: $2
  start:
    message: Empezar $MINUTES$ minutos
    placeholders:
      minutes:
        content: $1
  stop:
    message: Detener
  omniboxHint:
    message: Escribe los minutos, por ejemplo fg 25
*/

/* @arkzen:ext:rules
rulesets:
  - id: distractions
    enabled: true
    rules:
      - id: 1
        priority: 1
        action:
          type: block
        condition:
          urlFilter: "||distractions.example.test^"
          resourceTypes: [main_frame, sub_frame]
  - id: https-only
    enabled: true
    rules:
      - id: 1
        priority: 1
        action:
          type: upgradeScheme
        condition:
          requestDomains: [example.test]
          resourceTypes: [main_frame]
*/

/* @arkzen:ext:popup
width: 300
height: 180
*/
import { useEffect, useState } from 'react'
import { browser } from 'wxt/browser'

const MINUTES = 25

// WXT types getMessage from the _locales, so these names are checked when the extension is type-checked
const text = {
  idle:      () => browser.i18n.getMessage('idle'),
  remaining: (minutes: number, seconds: number) => browser.i18n.getMessage('remaining', [String(minutes), String(seconds)]),
  start:     (minutes: number) => browser.i18n.getMessage('start', String(minutes)),
  stop:      () => browser.i18n.getMessage('stop'),
}

export default function Popup() {
  const [endsAt, setEndsAt] = useState<number | null>(null)
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    void ext.alarms.get('focus-end').then((alarm) => setEndsAt(alarm?.scheduledTime ?? null))
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  const left = endsAt === null ? 0 : Math.max(0, Math.round((endsAt - now) / 1000))
  const running = endsAt !== null && left > 0

  async function start() {
    await ext.alarms.create('focus-end', { delayInMinutes: MINUTES })
    await browser.action.setBadgeText({ text: String(MINUTES) })
    setEndsAt(Date.now() + MINUTES * 60_000)
  }

  async function stop() {
    await ext.alarms.clear('focus-end')
    await browser.action.setBadgeText({ text: '' })
    setEndsAt(null)
  }

  return (
    <main className="flex h-full flex-col justify-between bg-white p-4 text-sm text-neutral-900">
      <p aria-live="polite">{running ? text.remaining(Math.floor(left / 60), left % 60) : text.idle()}</p>
      <button
        className="rounded bg-neutral-900 px-3 py-2 text-white"
        onClick={running ? stop : start}
      >
        {running ? text.stop() : text.start(MINUTES)}
      </button>
    </main>
  )
}
/* @arkzen:ext:popup:end */

/* @arkzen:ext:background */
import { browser } from 'wxt/browser'

async function startSession(minutes: number) {
  await ext.alarms.create('focus-end', { delayInMinutes: minutes })
  await browser.action.setBadgeText({ text: String(minutes) })
}

ext.alarms.on('focus-end', () => browser.action.setBadgeText({ text: '' }))

ext.omnibox.on('started', () => {
  browser.omnibox.setDefaultSuggestion({ description: browser.i18n.getMessage('omniboxHint') })
})

ext.omnibox.on('changed', (text, suggest) => {
  const minutes = Number.parseInt(text, 10)
  if (minutes > 0) suggest([{ content: String(minutes), description: `${minutes} min` }])
})

ext.omnibox.on('entered', (text) => {
  const minutes = Number.parseInt(text, 10)
  if (minutes > 0) void startSession(minutes)
})
/* @arkzen:ext:background:end */

/* @arkzen:ext:export
browsers: [chrome, firefox]
zip: true
*/

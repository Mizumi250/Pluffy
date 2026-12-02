// The middle tier of the runtime: everything in ext-lite (commands, menus) plus ext.alarms and ext.omnibox.
// Like ext-lite it imports nothing but the browser API. It is a separate module so that a background that only
// handles commands and menus does not carry the alarms and omnibox code: a bundler cannot drop unused methods of an
// object, so adding them to ext-lite would make every such background bigger. The emitter picks the smallest tier
// that covers the namespaces the code uses (ext-lite, ext-plus, or the full ext).
import { browser, type Browser } from 'wxt/browser'
import { ext as lite } from './ext-lite'

type Alarm = Browser.alarms.Alarm

/** The four omnibox events, with the arguments the browser passes to each. */
export interface OmniboxEvents {
  started:   () => void
  changed:   (text: string, suggest: (suggestions: Browser.omnibox.SuggestResult[]) => void) => void
  entered:   (text: string, disposition: Browser.omnibox.OnInputEnteredDisposition) => void
  cancelled: () => void
}

export const ext = {
  ...lite,
  alarms: {
    /** Runs `handler` when the alarm called `name` fires. Needs the "alarms" permission, which the emitter adds. */
    on(name: string, handler: (alarm: Alarm) => void | Promise<void>): void {
      browser.alarms.onAlarm.addListener((alarm) => {
        if (alarm.name === name) void handler(alarm)
      })
    },
    /** Alarms survive the service worker being stopped. Creating one with an existing name replaces it. */
    create: (name: string, info: Browser.alarms.AlarmCreateInfo) => browser.alarms.create(name, info),
    clear:  (name: string) => browser.alarms.clear(name),
    get:    (name: string) => browser.alarms.get(name),
  },
  omnibox: {
    /**
     * Handles an event of the omnibox keyword set with omnibox_keyword in @arkzen:ext:project:
     *   ext.omnibox.on('changed', (text, suggest) => suggest([{ content: text, description: 'Search for ' + text }]))
     *   ext.omnibox.on('entered', (text, disposition) => { ... })
     */
    on<E extends keyof OmniboxEvents>(event: E, handler: OmniboxEvents[E]): void {
      const target = {
        started:   browser.omnibox.onInputStarted,
        changed:   browser.omnibox.onInputChanged,
        entered:   browser.omnibox.onInputEntered,
        cancelled: browser.omnibox.onInputCancelled,
      }[event]
      ;(target as { addListener(listener: unknown): void }).addListener(handler)
    },
  },
}

export { registerMenus, openSidePanelOnActionClick, type ExtMenuItem } from './ext-lite'

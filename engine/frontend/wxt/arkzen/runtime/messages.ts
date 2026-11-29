// ext.messages: messages between the extension's parts (popup, side panel, pages, background, content scripts).
//
//   const messages = ext.messages.define<{
//     'note:save':  { req: string; res: boolean }
//     'note:count': { res: number }
//   }>()
//
//   // background
//   messages.on('note:save', async (text) => { await save(text); return true })
//   // popup
//   const ok = await messages.send('note:save', 'hello')
//   // to a content script in a tab
//   const count = await messages.send('note:count', undefined, { tabId })
//
// A handler may be async. If it throws, send() rejects with that error. Messages that are not Arkzen messages
// are ignored, so this can live next to other runtime.onMessage listeners.
import { browser, type Browser } from 'wxt/browser'

const TAG = '__arkzen'

interface Envelope { [TAG]: true; type: string; payload: unknown }
type Reply = { ok: true; data: unknown } | { ok: false; error: string }

const isEnvelope = (message: unknown): message is Envelope =>
  typeof message === 'object' && message !== null && (message as Record<string, unknown>)[TAG] === true && typeof (message as Envelope).type === 'string'

export interface MessageDef { req?: unknown; res?: unknown }
type Req<D> = D extends { req: infer R } ? R : void
type Res<D> = D extends { res: infer R } ? R : void

export interface SendOptions {
  /** Send to the content scripts of this tab instead of the extension pages and background. */
  tabId?: number
}

async function send<T = unknown>(type: string, payload?: unknown, options: SendOptions = {}): Promise<T> {
  const envelope: Envelope = { [TAG]: true, type, payload }
  const reply = (options.tabId === undefined
    ? await browser.runtime.sendMessage(envelope)
    : await browser.tabs.sendMessage(options.tabId, envelope)) as Reply | undefined

  if (!reply) throw new Error(`[Arkzen] Nobody answered the message "${type}". Is there a handler for it (messages.on)?`)
  if (!reply.ok) throw new Error(reply.error)
  return reply.data as T
}

/** Registers a handler for one message type. Returns a function that removes it. */
function on<Q = unknown, A = unknown>(type: string, handler: (payload: Q, sender: Browser.runtime.MessageSender) => A | Promise<A>): () => void {
  const listener = (message: unknown, sender: Browser.runtime.MessageSender, sendResponse: (reply: Reply) => void): boolean | undefined => {
    if (!isEnvelope(message) || message.type !== type) return undefined
    // sendResponse plus `return true` is the form both Chrome and Firefox accept for an async answer
    Promise.resolve()
      .then(() => handler(message.payload as Q, sender))
      .then(
        (data)  => sendResponse({ ok: true, data }),
        (error) => sendResponse({ ok: false, error: error instanceof Error ? error.message : String(error) }),
      )
    return true
  }
  browser.runtime.onMessage.addListener(listener as Parameters<typeof browser.runtime.onMessage.addListener>[0])
  return () => browser.runtime.onMessage.removeListener(listener as Parameters<typeof browser.runtime.onMessage.removeListener>[0])
}

/** The same two functions with the message names and their payload and answer types checked. */
function define<P extends Record<string, MessageDef>>() {
  return {
    send: <K extends keyof P & string>(type: K, payload?: Req<P[K]>, options?: SendOptions): Promise<Res<P[K]>> => send<Res<P[K]>>(type, payload, options),
    on:   <K extends keyof P & string>(type: K, handler: (payload: Req<P[K]>, sender: Browser.runtime.MessageSender) => Res<P[K]> | Promise<Res<P[K]>>): (() => void) => on(type, handler),
  }
}

export const messages = { send, on, define }

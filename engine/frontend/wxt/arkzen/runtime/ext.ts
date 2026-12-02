// The full runtime: everything the DSL talks about.
//
//   ext.api        calls to the tatemono's backend (relative paths go to the build's base URL, with the user's token)
//   ext.auth       the auth store: ext.auth() in components, ext.auth.getState().login(...) anywhere
//   ext.storage    typed extension storage (local, sync, session)
//   ext.messages   messages between popup, side panel, pages, background and content scripts
//   ext.commands   ext.commands.on(id, fn) for @arkzen:ext:commands
//   ext.menus      ext.menus.on(id, fn) for @arkzen:ext:menus
//   ext.alarms     ext.alarms.on(name, fn), create, clear, get
//   ext.omnibox    ext.omnibox.on('entered' | 'changed' | 'started' | 'cancelled', fn)
//
// It imports the auth store (React, zustand), so the emitter only uses it when the code touches api, auth,
// storage or messages. Code that only uses commands and menus gets ext-lite.ts, and code that adds alarms or
// omnibox gets ext-plus.ts.
import { ext as plus } from './ext-plus'
import { api } from './api'
import { storage } from './storage'
import { messages } from './messages'
import { useAuthStore } from '../core/stores/authStore'

export { registerMenus, openSidePanelOnActionClick, type ExtMenuItem } from './ext-lite'

export const ext = {
  ...plus,
  api,
  auth: useAuthStore,
  storage,
  messages,
}

'use strict'
// Pluffy chat: Electron main process.
// Run from the repo root with:  node chat.js   (or: node mizumi.js chat)

const { app, BrowserWindow, ipcMain, dialog, shell, nativeTheme, safeStorage } = require('electron')
const path = require('node:path')
const { createChatService } = require('./service')

const ROOT = path.resolve(__dirname, '..')           // the Pluffy repo root (next to mizumi.js)
app.setPath('userData', path.join(app.getPath('appData'), 'pluffy-chat'))

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  main()
}

function main() {
  let win = null
  let svc = null

  const emit = (evt) => {
    for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.webContents.send('evt', evt)
  }

  // ---------- window ----------
  function createWindow() {
    const mac = process.platform === 'darwin'
    win = new BrowserWindow({
      width: 1100, height: 720, minWidth: 760, minHeight: 520,
      title: 'Pluffy',
      backgroundColor: nativeTheme.shouldUseDarkColors ? '#1c1c1e' : '#ffffff',
      autoHideMenuBar: true,
      ...(mac ? { titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 18, y: 18 } } : {}),
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        contextIsolation: true, nodeIntegration: false, sandbox: true,
      },
    })
    win.loadFile(path.join(__dirname, 'renderer', 'index.html'))
    win.webContents.on('will-navigate', (e) => e.preventDefault())
    win.webContents.setWindowOpenHandler(({ url }) => {
      if (/^https?:\/\//i.test(url)) shell.openExternal(url)
      return { action: 'deny' }
    })
    win.on('closed', () => { win = null })
  }


  // ---------- the chat service does the work; this file is only the window ----------
  const confirm = async ({ title, message, detail }) => {
    const r = await dialog.showMessageBox(win, {
      type: 'question', buttons: ['Approve', 'Decline'], defaultId: 1, cancelId: 1, noLink: true,
      title: title || 'Confirm', message: String(message || 'Approve this action?').slice(0, 300),
      detail: String(detail || '').slice(0, 2200),
    })
    return r.response === 0
  }
  const secure = {
    available: () => safeStorage.isEncryptionAvailable(),
    encrypt: (text) => safeStorage.encryptString(text).toString('base64'),
    decrypt: (b64) => safeStorage.decryptString(Buffer.from(b64, 'base64')),
  }

  // ---------- lifecycle ----------
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus() } })
  app.on('before-quit', () => { if (svc) svc.shutdown() })
  app.on('window-all-closed', () => { app.quit() })
  app.on('activate', () => { if (!win && svc) createWindow() })

  app.whenReady().then(() => {
    svc = createChatService({ root: ROOT, dbPath: path.join(app.getPath('userData'), 'pluffy-chat.sqlite'), emit, confirm, secure })
    for (const [name, fn] of Object.entries(svc.api)) ipcMain.handle(name, (_e, ...a) => fn(...a))
    createWindow()
  }).catch((err) => {
    dialog.showErrorBox('Pluffy chat could not start', String(err.message || err))
    app.quit()
  })
}

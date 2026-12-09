'use strict'
// Pluffy Studio: Electron main process.
// The CLI (mizumi.js) stays the engine. This app is a skin: a menu GUI, a terminal dock, the Pluffy chat
// and a tatemono editor (Monaco) that takes its language support from the Pluff Tatemono .vsix.
// Engine work (generators, CLI) happens in VS Code; use the VS Code button for that.

const path = require('node:path')

// The Pluffy chat is a separate Electron app that lives in the repo (chat/main.js).
// We start it with this same executable:  <exe> [app] --pluffy-chat <path to chat/main.js>
const chatAt = process.argv.indexOf('--pluffy-chat')
if (chatAt !== -1) require(path.resolve(process.argv[chatAt + 1]))
else startStudio()

function startStudio() {
  const { app, BrowserWindow, Menu, ipcMain, dialog, shell, nativeTheme } = require('electron')
  const fs = require('node:fs')
  const http = require('node:http')
  const crypto = require('node:crypto')
  const { spawn, execFile } = require('node:child_process')
  const engine = require('./lib/engine')
  const sys = require('./lib/system')
  const { Terms } = require('./lib/terminals')
  const { Tatemono } = require('./lib/tatemono')
  const repo = require('./lib/repo')
  const { createChatHub } = require('./lib/chat')
  const { createPhone } = require('./lib/phone')

  if (process.platform === 'win32') app.setAppUserModelId('app.pluffy.studio')   // taskbar and Start menu use the app's own icon, not Electron's
  if (!app.requestSingleInstanceLock()) { app.quit(); return }
  app.on('second-instance', () => {
    const w = BrowserWindow.getAllWindows()[0]
    if (w) { if (w.isMinimized()) w.restore(); w.focus() }
  })

  // ---------- settings ----------
  const settingsFile = () => path.join(app.getPath('userData'), 'settings.json')
  const loadSettings = () => { try { return JSON.parse(fs.readFileSync(settingsFile(), 'utf8')) } catch { return {} } }
  const saveSettings = (s) => {
    try { fs.mkdirSync(path.dirname(settingsFile()), { recursive: true }); fs.writeFileSync(settingsFile(), JSON.stringify(s, null, 2)) } catch { /* not fatal */ }
  }
  const settings = loadSettings()

  // ---------- state ----------
  let win = null
  let ROOT = ''
  let readyP = null
  const emit = (evt) => { for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.webContents.send('evt', evt) }
  // everything Studio shows goes through the phone link first, so the phone sees the same things
  let phone = null
  const tee = (evt) => (phone ? phone.tee(evt) : emit(evt))
  const terms = new Terms(tee)
  const chatHub = createChatHub({ getRoot: () => ROOT, userDataDir: app.getPath('userData'), safeStorage: require('electron').safeStorage, broadcast: tee })
  phone = createPhone({
    getRoot: () => ROOT, emit, terms, chatHub,
    getTheme: () => (settings.theme === 'dark' ? 'dark' : 'light'),
    setTheme: (mode) => { settings.theme = mode; saveSettings(settings); emit({ type: 'sync:theme', mode }) },
    onChange: (st) => emit({ type: 'phone', status: st }),
  })
  const tm = new Tatemono({ cacheDir: path.join(app.getPath('userData'), 'vsix-cache'), getRoot: () => ROOT, emit: tee })
  const vsixDir = () => path.join(app.getPath('userData'), 'vsix')

  // macOS: the three window buttons belong to the OS, but a hidden title bar can lose them after the
  // window is shown or comes back from full screen. Ask for them again at those moments.
  function keepTrafficLights(w) {
    if (process.platform !== 'darwin') return
    const put = () => { if (w.isDestroyed()) return; try { w.setWindowButtonVisibility(true); w.setWindowButtonPosition({ x: 18, y: 18 }) } catch { /* older Electron */ } }
    for (const ev of ['show', 'focus', 'restore', 'leave-full-screen', 'resize']) w.on(ev, put)
    put()
  }

  const APP_ICON = path.join(__dirname, 'build', 'icon.png')
  const BG = { light: '#f3ebe9', dark: '#1e171b' }

  function createWindow() {
    const mac = process.platform === 'darwin'
    const dark = settings.theme ? settings.theme === 'dark' : nativeTheme.shouldUseDarkColors
    win = new BrowserWindow({
      width: 1280, height: 820, minWidth: 980, minHeight: 640,
      title: 'Pluffy Studio', backgroundColor: dark ? BG.dark : BG.light, show: false,
      ...(fs.existsSync(APP_ICON) ? { icon: APP_ICON } : {}),
      // A Mac keeps its own window buttons. Everywhere else the window has no frame and the page draws
      // the red / yellow / green dots (see .lights in index.html), which call win:ctl below.
      ...(mac ? { titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 18, y: 18 } } : { frame: false }),
      webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
    })
    keepTrafficLights(win)
    win.once('ready-to-show', () => win.show())
    win.loadFile(path.join(__dirname, 'renderer', 'index.html'))
    win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/i.test(url)) shell.openExternal(url); return { action: 'deny' } })
    win.webContents.on('will-prevent-unload', (e) => {
      const stay = dialog.showMessageBoxSync(win, { type: 'question', buttons: ['Leave', 'Stay'], defaultId: 1, cancelId: 1, title: 'Unsaved changes', message: 'A tatemono has unsaved changes.', detail: 'Leave anyway and lose them?' })
      if (stay === 0) e.preventDefault()
    })
    win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file:')) e.preventDefault() })
    if (process.env.PLUFFY_DEVTOOLS) win.webContents.openDevTools({ mode: 'detach' })
    win.on('closed', () => { win = null })
  }

  async function boot() {
    ROOT = engine.resolveRoot(app, settings)
    const r = await engine.ensure(ROOT, engine.bundleDir(app), (msg) => emit({ type: 'boot', msg }))
    if (r.error) return { root: ROOT, error: r.error }
    installBuiltinVsix().catch(() => {})                       // quietly, in the background
    if (settings.phoneAuto) phone.start(phonePort()).catch(() => {})   // the phone link was on last time
    return { root: ROOT, synced: !!r.synced }
  }

  async function installBuiltinVsix() {
    const file = sys.builtinVsix(ROOT)
    if (!file || !(await sys.findCode())) return
    const tag = path.basename(file)
    if (settings.builtinInstalled === tag) return
    const r = await sys.installVsix(file)
    if (r.ok) {
      settings.builtinInstalled = tag; saveSettings(settings)
      emit({ type: 'toast', msg: `Installed built-in extension ${tag}` })
    }
  }

  const h = (ch, fn) => ipcMain.handle(ch, async (_e, ...a) => {
    try { return await fn(...a) } catch (err) { return { error: String((err && err.message) || err) } }
  })

  h('engine:ready', () => readyP)
  h('env:check', async () => ({ ...(await sys.envCheck()), engine: engine.info(ROOT) }))
  h('lists:get', () => ({ tatemonos: engine.listTatemonos(ROOT), projects: engine.listProjects(ROOT) }))

  h('term:hasPty', () => terms.hasPty)
  h('term:create', ({ cols, rows, log } = {}) => terms.create({ cwd: ROOT, cols, rows, log }))
  h('term:cli', (id, lists) => terms.cli(id, lists))
  h('term:kill', (id) => terms.kill(id))
  ipcMain.on('term:write', (_e, id, data) => terms.write(id, data))
  ipcMain.on('term:resize', (_e, id, c, r) => terms.resize(id, c, r))

  // window dots (red = close, yellow = minimize, green = maximize / restore)
  ipcMain.on('win:ctl', (e, action) => {
    const w = BrowserWindow.fromWebContents(e.sender)
    if (!w || w.isDestroyed()) return
    if (action === 'close') w.close()
    else if (action === 'min') w.minimize()
    else if (action === 'max') { if (w.isMaximized()) w.unmaximize(); else w.maximize() }
  })
  ipcMain.on('theme:set', (_e, mode) => {
    const next = mode === 'dark' ? 'dark' : 'light'
    if (settings.theme !== next) { settings.theme = next; saveSettings(settings); phone.themeChanged(next) }
  })

  // the four repo commands (install, push, pull, uninstall), always on Documents/Pluffy like mz.cmd
  const repoDir = () => engine.pluffyHome(app)
  h('repo:info', () => repo.info(repoDir()))
  h('repo:run', (op, id) => repo.run(op, {
    dir: repoDir(),
    say: (data) => emit({ type: 'term:data', id, data }),
    beforeDelete: () => { terms.killAll(id); tm.stop() },   // folders held open by a shell or a watcher cannot be deleted on Windows
  }))

  // chat lives inside Studio now: the window calls the chat service through these three
  h('chat:call', (name, ...args) => chatHub.call(String(name), ...args))
  h('chat:approve', (id, ok) => chatHub.approve(String(id), ok === true))
  h('chat:pending', () => chatHub.pending())

  const ytDlpPath = () => path.join(app.getPath('userData'), 'yt-dlp.exe')
  const musicFiles = new Map()
  let musicDirectory = ''
  let musicServer = null
  let musicServerUrl = null
  const ensureMusicDirectory = () => {
    if (!musicDirectory) musicDirectory = fs.mkdtempSync(path.join(app.getPath('temp'), 'pluffy-hana-music-'))
    return musicDirectory
  }
  function ensureMusicServer() {
    if (musicServerUrl) return musicServerUrl
    musicServer = http.createServer((req, res) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405).end()
        return
      }
      let pathname
      try { pathname = new URL(req.url, 'http://127.0.0.1').pathname } catch {
        res.writeHead(400).end()
        return
      }
      const match = pathname.match(/^\/audio\/([a-f0-9]{32})$/)
      const file = match && musicFiles.get(match[1])
      if (!file) {
        res.writeHead(404).end()
        return
      }
      let stat
      try { stat = fs.statSync(file) } catch {
        res.writeHead(404).end()
        return
      }
      if (!stat.isFile()) {
        res.writeHead(404).end()
        return
      }
      const contentType = path.extname(file).toLowerCase() === '.m4a' ? 'audio/mp4' : 'audio/mpeg'
      const range = req.headers.range
      let start = 0
      let end = stat.size - 1
      let status = 200
      if (range) {
        const parts = /^bytes=(\d*)-(\d*)$/.exec(range)
        if (!parts || (!parts[1] && !parts[2])) {
          res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` }).end()
          return
        }
        if (!parts[1]) start = Math.max(0, stat.size - Number(parts[2]))
        else start = Number(parts[1])
        if (parts[2] && parts[1]) end = Number(parts[2])
        if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= stat.size || end < start) {
          res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` }).end()
          return
        }
        end = Math.min(end, stat.size - 1)
        status = 206
      }
      const headers = {
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'no-store',
        'Content-Length': end - start + 1,
        'Content-Type': contentType,
        'X-Content-Type-Options': 'nosniff',
      }
      if (status === 206) headers['Content-Range'] = `bytes ${start}-${end}/${stat.size}`
      res.writeHead(status, headers)
      if (req.method === 'HEAD') {
        res.end()
        return
      }
      const stream = fs.createReadStream(file, { start, end })
      stream.on('error', () => { if (!res.headersSent) res.writeHead(500); res.end() })
      stream.pipe(res)
    })
    musicServerUrl = new Promise((resolve, reject) => {
      musicServer.once('error', (error) => {
        musicServerUrl = null
        reject(error)
      })
      musicServer.listen(0, '127.0.0.1', () => {
        const address = musicServer.address()
        if (!address || typeof address === 'string') {
          musicServerUrl = null
          reject(new Error('Could not start the local audio server.'))
          return
        }
        resolve(`http://127.0.0.1:${address.port}/audio/`)
      })
    })
    return musicServerUrl
  }
  async function ensureYtDlp() {
    if (process.platform !== 'win32') return 'yt-dlp'
    const exe = ytDlpPath()
    if (fs.existsSync(exe) && fs.statSync(exe).size > 100000) return exe
    fs.mkdirSync(path.dirname(exe), { recursive: true })
    const r = await fetch('https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe')
    if (!r.ok) throw new Error(`Could not download yt-dlp (HTTP ${r.status}).`)
    const buf = Buffer.from(await r.arrayBuffer())
    if (buf.length < 100000) throw new Error('The yt-dlp download was incomplete.')
    fs.writeFileSync(exe, buf)
    return exe
  }

  h('hana:music-search', async (query) => {
    const q = String(query || '').trim()
    if (!q) return { ok: false, error: 'Enter a song or artist.' }
    return await new Promise((resolve) => {
      ensureYtDlp().then((bin) => {
        const directUrl = /^https?:\/\//i.test(q)
        const args = directUrl
          ? ['--dump-single-json', '--skip-download', '--no-playlist', '--no-warnings', q]
          : ['ytsearch8:' + q, '--dump-json', '--skip-download', '--flat-playlist', '--no-warnings']
        execFile(bin, args, { windowsHide: true, maxBuffer: 8 * 1024 * 1024 }, (err, out, stdErr) => {
        if (err) {
          resolve({ ok: false, error: ((stdErr || err.message || '').trim().slice(0, 500) || 'YouTube search failed.') })
          return
        }
        const items = []
        const rows = directUrl ? [out] : out.split(/\r?\n/)
        for (const line of rows) {
          try {
            const x = JSON.parse(line)
            items.push({
              id: x.id || '',
              title: x.title || 'Unknown title',
              channel: x.channel || x.uploader || '',
              duration: Number.isFinite(x.duration) ? x.duration : null,
              url: x.webpage_url || (x.id ? 'https://www.youtube.com/watch?v=' + encodeURIComponent(x.id) : x.url || ''),
            })
          } catch { /* ignore partial JSON */ }
        }
        resolve({ ok: true, items })
        })
      }).catch((err) => resolve({ ok: false, error: err.message || 'Could not prepare yt-dlp.' }))
    })
  })

  h('hana:music-play', async (url) => {
    const u = String(url || '').trim()
    if (!/^https?:\/\//i.test(u)) return { ok: false, error: 'Paste a valid video or playlist link.' }
    return await new Promise((resolve) => {
      ensureYtDlp().then((bin) => {
        const id = crypto.randomBytes(16).toString('hex')
        const dir = ensureMusicDirectory()
        const output = path.join(dir, id + '.%(ext)s')
        const supportedFormat = 'bestaudio[ext=m4a]/bestaudio[ext=mp3]'
        execFile(bin, ['--no-warnings', '--no-playlist', '--no-part', '-f', supportedFormat, '-o', output, u], { windowsHide: true, maxBuffer: 2 * 1024 * 1024 }, async (err, _out, stdErr) => {
          const file = ['m4a', 'mp3'].map((ext) => path.join(dir, `${id}.${ext}`)).find((candidate) => fs.existsSync(candidate))
          if (err || !file) {
            for (const ext of ['m4a', 'mp3']) {
              for (const suffix of ['', '.part']) {
                const partial = path.join(dir, `${id}.${ext}${suffix}`)
                if (fs.existsSync(partial)) fs.unlinkSync(partial)
              }
            }
            resolve({ ok: false, error: ((stdErr || (err && err.message) || '').trim().slice(0, 500) || 'Could not download a browser-compatible audio file.') })
            return
          }
          try {
            const base = await ensureMusicServer()
            musicFiles.set(id, file)
            resolve({ ok: true, stream: base + id })
          } catch (error) {
            fs.unlinkSync(file)
            resolve({ ok: false, error: error.message || 'Could not start the local audio server.' })
          }
        })
      }).catch((err) => resolve({ ok: false, error: err.message || 'Could not prepare yt-dlp.' }))
    })
  })

  // the phone link: start it here, the phone mirrors this window
  const phonePort = () => Number(settings.phonePort) || 7471
  h('phone:status', () => ({ ...phone.status(), port: phone.running() ? phone.status().port : phonePort(), auto: !!settings.phoneAuto }))
  h('phone:start', async (port) => {
    if (port) settings.phonePort = Number(port) || 7471
    const st = await phone.start(phonePort())
    settings.phoneAuto = true; saveSettings(settings)
    return { ...st, auto: true }
  })
  h('phone:stop', () => { settings.phoneAuto = false; saveSettings(settings); return { ...phone.stop(), port: phonePort(), auto: false } })
  h('phone:revoke', (id) => phone.revoke(String(id)))

  h('open:vscode', () => sys.openVSCode(ROOT))
  h('open:cmd', () => sys.openTerminal(ROOT))
  h('open:folder', async () => { await shell.openPath(ROOT); return { ok: true } })
  h('open:chat', () => {
    const chatMain = path.join(ROOT, 'chat', 'main.js')
    if (!fs.existsSync(chatMain)) return { error: 'chat/main.js was not found in the engine folder.' }
    const args = app.isPackaged ? ['--pluffy-chat', chatMain] : [app.getAppPath(), '--pluffy-chat', chatMain]
    const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE
    spawn(process.execPath, args, { cwd: ROOT, env, detached: true, stdio: 'ignore' }).unref()
    return { ok: true }
  })

  // ---- tatemono editor (language support comes from the .vsix, see lib/tatemono.js) ----
  h('tm:assets', () => tm.assets())
  h('tm:lint', (a) => tm.lint(a))
  h('tm:outline', (text) => tm.outline(text))
  h('tm:complete', (a) => tm.complete(a))
  h('tm:hover', (a) => tm.hover(a))
  h('tm:definition', (a) => tm.definition(a))
  h('tm:fixes', (a) => tm.fixes(a))
  h('tm:catalog', (text) => tm.catalog(text))
  h('tm:candidates', (a) => tm.candidates(a))
  h('tm:plan', (a) => tm.plan(a))
  h('tm:files', (name) => tm.files(name))
  h('tm:read', (name, rel) => tm.read(name, rel))
  h('tm:write', (name, rel, text) => tm.write(name, rel, text))
  h('tm:watch', (name) => tm.watch(name))
  h('tm:reveal', async (name) => { await shell.openPath(tm.dir(name)); return { ok: true } })
  h('tm:vscode', (name, rel) => sys.openVSCodeAt(ROOT, path.join(tm.dir(name), rel || 'core.tsx')))

  h('ext:list', async () => {
    const installed = await sys.installedExtensions()
    const items = []
    const add = (file, kind) => items.push({ file, kind, ...sys.parseVsix(file), installed: sys.isInstalled(installed, file) })
    const b = sys.builtinVsix(ROOT); if (b) add(b, 'built-in')
    try { fs.readdirSync(vsixDir()).filter((f) => f.endsWith('.vsix')).forEach((f) => add(path.join(vsixDir(), f), 'imported')) } catch { /* none yet */ }
    return { hasCode: installed !== null, items }
  })
  h('ext:import', async () => {
    const r = await dialog.showOpenDialog(win, { title: 'Import .vsix', filters: [{ name: 'VS Code extension', extensions: ['vsix'] }], properties: ['openFile', 'multiSelections'] })
    if (r.canceled) return { results: [] }
    fs.mkdirSync(vsixDir(), { recursive: true })
    const results = []
    for (const f of r.filePaths) {
      const dest = path.join(vsixDir(), path.basename(f))
      fs.copyFileSync(f, dest)
      results.push({ file: path.basename(f), ...(await sys.installVsix(dest)) })
    }
    return { results }
  })
  h('ext:install', (file) => sys.installVsix(file))
  h('ext:folder', async () => { fs.mkdirSync(vsixDir(), { recursive: true }); await shell.openPath(vsixDir()); return { ok: true } })

  h('engine:info', () => engine.info(ROOT))
  h('engine:update', async () => {
    const r = await engine.updateFromGitHub(ROOT, (msg) => emit({ type: 'engine:progress', msg }))
    return { ok: true, ...r }
  })
  h('engine:resync', async () => { await engine.forceSync(ROOT, engine.bundleDir(app), (msg) => emit({ type: 'engine:progress', msg })); return { ok: true } })

  app.whenReady().then(() => {
    if (process.platform !== 'darwin') Menu.setApplicationMenu(null)
    // make sure the `mz` command exists in %USERPROFILE%\bin (and that folder is on PATH)
    try {
      const mz = require('./lib/mz').ensureMz()
      if (mz.error) console.warn('[mz]', mz.error)
      else if (mz.pathAdded) setTimeout(() => emit({ type: 'toast', msg: 'mz command installed. Open a NEW terminal to use it.' }), 4000)
    } catch (e) { console.warn('[mz]', e.message) }
    createWindow()
    readyP = boot().catch((e) => ({ root: ROOT, error: String(e.message || e) }))
  })
  app.on('window-all-closed', () => app.quit())
  app.on('before-quit', () => {
    terms.killAll()
    tm.stop()
    chatHub.shutdown()
    phone.stop()
    if (musicServer && musicServer.listening) musicServer.close()
    if (musicDirectory) {
      try { fs.rmSync(musicDirectory, { recursive: true, force: true }) } catch (error) { console.warn('[hana music] Could not remove temporary audio files:', error.message) }
    }
  })
}

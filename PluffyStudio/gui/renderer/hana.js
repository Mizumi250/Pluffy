'use strict'

window.HanaOverlay = (function () {
  let root
  let face
  let rail
  let replyBox
  let picker
  let musicPanel
  let chatWindow
  let chatBackdrop
  let searchMusicFn = null
  let replyTimer = null
  let drag = null
  let dragged = false
  let blinkTimer = null

  const $ = (selector, parent = document) => parent.querySelector(selector)
  const make = (tag, className, text) => {
    const node = document.createElement(tag)
    if (className) node.className = className
    if (text != null) node.textContent = text
    return node
  }

  function readPosition() {
    try {
      const saved = JSON.parse(localStorage.getItem('hanaPosition') || 'null')
      return saved && Number.isFinite(saved.x) && Number.isFinite(saved.y) ? saved : null
    } catch { return null }
  }

  function applyPage(name) {
    if (!root) return
    if (name === 'home') {
      root.classList.add('home-anchor')
      root.style.left = '50%'
      root.style.top = '50%'
      root.style.right = 'auto'
      root.style.bottom = 'auto'
      root.style.transform = 'translate(-50%, -50%)'
      return
    }
    root.classList.remove('home-anchor')
    root.style.transform = ''
    const saved = readPosition()
    if (saved) {
      root.style.left = saved.x + 'px'
      root.style.top = saved.y + 'px'
      root.style.right = 'auto'
      root.style.bottom = 'auto'
    } else {
      root.style.left = ''
      root.style.top = ''
      root.style.right = '84px'
      root.style.bottom = '46px'
    }
  }

  function setState(state) {
    if (!root) return
    root.classList.remove('thinking', 'speaking', 'listening')
    if (['thinking', 'speaking', 'listening'].includes(state)) root.classList.add(state)
  }

  function placeReply() {
    if (!root || !replyBox) return
    const rect = root.getBoundingClientRect()
    const width = Math.min(320, window.innerWidth - 24)
    replyBox.style.width = width + 'px'
    replyBox.style.left = Math.max(12, Math.min(window.innerWidth - width - 12, rect.left + rect.width / 2 - width / 2)) + 'px'
    replyBox.style.top = Math.max(12, rect.top - 10) + 'px'
  }

  function showReply(text) {
    if (!replyBox || !chatWindow || !chatWindow.classList.contains('hidden')) return
    const value = String(text || '').trim()
    if (!value) return
    replyBox.textContent = value.length > 260 ? value.slice(0, 257) + '...' : value
    placeReply()
    replyBox.classList.remove('hidden')
    clearTimeout(replyTimer)
    replyTimer = setTimeout(() => replyBox.classList.add('hidden'), 6500)
  }

  function closePanels() {
    if (picker) picker.classList.add('hidden')
    if (musicPanel) musicPanel.classList.remove('open')
  }

  function minimizeTalk() {
    if (!chatWindow || !chatBackdrop) return
    if (window.StudioChat) window.StudioChat.stopListening()
    chatWindow.classList.add('hidden')
    chatBackdrop.classList.add('hidden')
    if (face) face.focus()
  }

  function openTalk() {
    if (!chatWindow || !chatBackdrop) return Promise.resolve()
    closePanels()
    chatWindow.classList.remove('hidden')
    chatBackdrop.classList.remove('hidden')
    if (replyBox) replyBox.classList.add('hidden')
    return window.StudioChat ? window.StudioChat.show() : Promise.resolve()
  }

  function openTatemonoPicker() {
    if (musicPanel) musicPanel.classList.remove('open')
    picker.classList.toggle('hidden')
    if (!picker.classList.contains('hidden')) {
      paintPicker()
      picker.querySelector('input').focus()
    }

    function navigateTo(page) {
      closePanels()
      window.HanaStudio.navigate(page)
    }
  }

  function paintPicker() {
    const input = $('input', picker)
    const list = $('ul', picker)
    const query = input.value.trim().toLowerCase()
    const names = window.HanaStudio ? window.HanaStudio.tatemonos() : []
    const shown = names.filter((name) => name.toLowerCase().includes(query))
    list.replaceChildren()
    if (!shown.length) {
      list.append(make('li', 'hana-picker-empty', query ? 'No matching tatemonos.' : 'No tatemonos yet.'))
      return
    }
    for (const name of shown) {
      const row = make('li')
      const button = make('button', '', name)
      button.type = 'button'
      button.addEventListener('click', () => {
        Promise.resolve(window.HanaStudio.openTatemono(name)).then(() => picker.classList.add('hidden'))
      })
      row.append(button)
      list.append(row)
    }
  }

  function buildPicker() {
    picker = make('section', 'hana-picker hidden')
    picker.setAttribute('aria-label', 'Open a tatemono')
    const title = make('strong', '', 'Tatemonos')
    const input = make('input')
    input.type = 'search'
    input.placeholder = 'Find a tatemono'
    input.setAttribute('aria-label', 'Find a tatemono')
    input.addEventListener('input', paintPicker)
    const list = make('ul')
    picker.append(title, input, list)
    document.body.append(picker)
  }

  function buildMusic() {
    const panel = make('section', 'hana-music')
    panel.setAttribute('aria-label', 'Hana music player')
    const head = make('div', 'hana-music-head')
    const title = make('strong', '', 'Hana Music')
    const close = make('button', 'icon-btn')
    close.type = 'button'
    close.title = 'Close music'
    close.setAttribute('aria-label', 'Close music')
    close.append(icon('x', 16))
    close.addEventListener('click', () => panel.classList.remove('open'))
    head.append(title, close)

    const search = make('div', 'hana-music-search')
    const input = make('input')
    input.placeholder = 'Search a song or artist'
    input.setAttribute('aria-label', 'Search music')
    const go = make('button', 'ch-mini', 'Search')
    go.type = 'button'
    search.append(input, go)

    const results = make('div', 'hana-music-results')
    const message = make('p', 'hana-music-message', 'Audio-only playback. Install yt-dlp to search YouTube.')
    results.append(message)
    const audio = make('audio', 'hana-audio')
    audio.controls = true

    async function searchMusic() {
      const query = input.value.trim()
      if (!query) return
      go.disabled = true
      message.textContent = 'Searching...'
      let result
      try { result = await pluffy.hanaMusicSearch(query) } catch (error) {
        go.disabled = false
        message.textContent = error.message || 'Search failed.'
        return
      }
      go.disabled = false
      if (!result || !result.ok) { message.textContent = result && result.error || 'Search failed.'; return }
      message.textContent = result.items.length ? '' : 'No results.'
      results.replaceChildren(message)
      for (const item of result.items) {
        const row = make('button', 'hana-music-result')
        row.type = 'button'
        row.append(make('strong', '', item.title), make('span', '', item.channel))
        row.addEventListener('click', async () => {
          message.textContent = 'Loading audio...'
          results.append(message)
          let stream
          try { stream = await pluffy.hanaMusicPlay(item.url) } catch (error) {
            message.textContent = error.message || 'Could not play.'
            return
          }
          if (!stream || !stream.ok) { message.textContent = stream && stream.error || 'Could not play.'; return }
          audio.src = stream.stream
          try { await audio.play(); message.textContent = 'Now playing: ' + item.title } catch { message.textContent = 'Audio is ready. Press play.' }
          results.append(message)
        })
        results.append(row)
      }
    }

    go.addEventListener('click', searchMusic)
    input.addEventListener('keydown', (event) => { if (event.key === 'Enter') searchMusic() })
    searchMusicFn = async (query) => {
      if (query) input.value = query
      panel.classList.add('open')
      await searchMusic()
    }
    panel.append(head, search, results, audio)
    document.body.append(panel)
    musicPanel = panel
  }

  function railButton(label, iconName, action, view) {
    const button = make('button', 'hana-action')
    button.type = 'button'
    button.title = label
    button.setAttribute('aria-label', label)
    if (view) button.dataset.view = view
    button.append(icon(iconName, 17))
    button.addEventListener('click', (event) => {
      event.stopPropagation()
      action()
    })
    rail.append(button)
    return button
  }

  function buildRail() {
    rail = make('nav', 'hana-rail')
    rail.setAttribute('aria-label', 'Studio navigation')
    railButton('Chat with Hana', 'message-square', openTalk).classList.add('hana-chat-button')
    railButton('Home', 'house', () => navigateTo('home'), 'home')
    railButton('Tatemonos', 'building-2', openTatemonoPicker)
    railButton('New tatemono', 'plus', () => { closePanels(); window.HanaStudio.newTatemono() })
    railButton('Phone', 'smartphone', () => navigateTo('phone'), 'phone')
    railButton('Extensions', 'puzzle', () => navigateTo('extensions'), 'extensions')
    railButton('Engine', 'settings', () => navigateTo('engine'), 'engine')
    railButton('Terminal', 'square-terminal', () => { closePanels(); window.HanaStudio.terminal() })
    railButton('Commands', 'command', () => { closePanels(); window.HanaStudio.palette() })
    railButton('Music', 'music', () => { picker.classList.add('hidden'); musicPanel.classList.add('open') })
    document.body.append(rail)
  }

  function buildFace() {
    root = make('aside', 'hana-overlay')
    root.setAttribute('aria-label', 'Seol-ah Hana avatar')
    face = make('button', 'hana-face')
    face.type = 'button'
    face.title = 'Double-click Hana to speak'
    face.setAttribute('aria-label', 'Open Hana conversation. Double-click to speak.')
    const left = make('span', 'hana-eye left')
    const right = make('span', 'hana-eye right')
    face.append(left, right)

    replyBox = make('div', 'hana-reply hidden')
    replyBox.setAttribute('role', 'status')
    replyBox.setAttribute('aria-live', 'polite')
    root.append(face)
    document.body.append(root)
    document.body.append(replyBox)

    face.addEventListener('click', (event) => {
      if (event.detail > 1) return
      if (dragged) { dragged = false; return }
      if (chatWindow && !chatWindow.classList.contains('hidden')) minimizeTalk()
      else openTalk()
    })
    face.addEventListener('dblclick', () => {
      openTalk().then(() => window.StudioChat && window.StudioChat.listen())
    })
    face.addEventListener('pointerdown', (event) => {
      if (root.classList.contains('home-anchor')) return
      const rect = root.getBoundingClientRect()
      drag = { x: event.clientX - rect.left, y: event.clientY - rect.top, startX: event.clientX, startY: event.clientY, moved: false }
      face.setPointerCapture(event.pointerId)
    })
    face.addEventListener('pointermove', (event) => {
      if (!drag) return
      if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 6) return
      drag.moved = true
      dragged = true
      const maxX = Math.max(12, window.innerWidth - root.offsetWidth - 12)
      const maxY = Math.max(12, window.innerHeight - root.offsetHeight - 12)
      root.style.left = Math.max(12, Math.min(maxX, event.clientX - drag.x)) + 'px'
      root.style.top = Math.max(12, Math.min(maxY, event.clientY - drag.y)) + 'px'
      root.style.right = 'auto'
      root.style.bottom = 'auto'
    })
    face.addEventListener('pointerup', (event) => {
      if (drag && drag.moved) {
        event.preventDefault()
        try { localStorage.setItem('hanaPosition', JSON.stringify({ x: parseInt(root.style.left, 10), y: parseInt(root.style.top, 10) })) } catch {}
        setTimeout(() => { dragged = false }, 80)
      }
      drag = null
    })

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    function blink() {
      if (!document.hidden && !reducedMotion.matches) {
        root.classList.add('blinking')
        setTimeout(() => root.classList.remove('blinking'), 150)
      }
      blinkTimer = setTimeout(blink, 2600 + Math.random() * 3400)
    }
    blinkTimer = setTimeout(blink, 1800)
    document.addEventListener('pointermove', (event) => {
      if (reducedMotion.matches || root.classList.contains('home-anchor') && document.hidden) return
      const rect = face.getBoundingClientRect()
      const dx = Math.max(-5, Math.min(5, (event.clientX - (rect.left + rect.width / 2)) / 28))
      const dy = Math.max(-5, Math.min(5, (event.clientY - (rect.top + rect.height / 2)) / 28))
      root.style.setProperty('--gaze-x', dx + 'px')
      root.style.setProperty('--gaze-y', dy + 'px')
    }, { passive: true })
    window.addEventListener('resize', () => {
      if (root.classList.contains('home-anchor')) return
      const rect = root.getBoundingClientRect()
      const maxX = Math.max(12, window.innerWidth - rect.width - 12)
      const maxY = Math.max(12, window.innerHeight - rect.height - 12)
      if (root.style.left) root.style.left = Math.max(12, Math.min(maxX, rect.left)) + 'px'
      if (root.style.top) root.style.top = Math.max(12, Math.min(maxY, rect.top)) + 'px'
      placeReply()
    })
  }

  function build() {
    if (root) return
    chatWindow = $('#hana-chat-window')
    chatBackdrop = $('#hana-chat-backdrop')
    $('#hana-chat-minimize').addEventListener('click', minimizeTalk)
    chatBackdrop.addEventListener('click', minimizeTalk)
    buildFace()
    buildPicker()
    buildMusic()
    buildRail()
    window.addEventListener('hana:presence', (event) => setState(event.detail && event.detail.state))
    applyPage('home')
  }

  return {
    init: build,
    setPage: applyPage,
    setState,
    openTalk,
    minimizeTalk,
    reply: showReply,
    togglePicker: openTatemonoPicker,
    music: () => musicPanel && musicPanel.classList.add('open'),
    searchMusic(query) {
      if (!searchMusicFn) return Promise.resolve(false)
      return searchMusicFn(query)
    },
  }
})()

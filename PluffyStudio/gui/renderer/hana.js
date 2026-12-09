'use strict'

window.HanaOverlay = (function () {
  let root
  let face
  let homeStatus
  let rail
  let picker
  let musicPanel
  let searchMusicFn = null
  let drag = null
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

  function anchorHome() {
    const home = $('#view-home')
    if (!root || !home) return
    const rect = home.getBoundingClientRect()
    root.style.left = rect.left + rect.width / 2 + 'px'
    root.style.top = rect.top + rect.height / 2 + 'px'
    root.style.right = 'auto'
    root.style.bottom = 'auto'
    root.style.transform = 'translate(-50%, -50%)'
  }

  function applyPage(name) {
    if (!root) return
    document.body.classList.toggle('hana-home-page', name === 'home')
    if (name === 'home') {
      root.classList.add('home-anchor')
      anchorHome()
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
    const activeState = ['thinking', 'speaking', 'listening'].includes(state) ? state : 'idle'
    if (activeState !== 'idle') root.classList.add(activeState)
    if (homeStatus) {
      homeStatus.className = 'hana-home-status ' + activeState
      homeStatus.querySelector('span').textContent = {
        idle: 'Double-click to talk',
        listening: 'Listening',
        thinking: 'Hana is thinking',
        speaking: 'Hana is responding',
      }[activeState]
    }
  }

  function closePanels() {
    if (picker) picker.classList.add('hidden')
    if (musicPanel) {
      const search = musicPanel.querySelector('.hana-music-search')
      if (search) {
        search.classList.add('hidden')
        musicPanel.querySelector('.hana-music-toggle').setAttribute('aria-expanded', 'false')
      }
    }
  }

  function openTatemonoPicker() {
    picker.classList.toggle('hidden')
    if (!picker.classList.contains('hidden')) {
      paintPicker()
      picker.querySelector('input').focus()
    }

  }

  function navigateTo(page) {
    closePanels()
    if (window.HanaStudio) window.HanaStudio.navigate(page)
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
    const panel = make('section', 'hana-music home-music open')
    panel.setAttribute('aria-label', 'Music player')
    const controls = make('div', 'hana-music-controls')
    const audio = make('audio', 'hana-audio')
    audio.controls = true
    audio.preload = 'metadata'

    const searchButton = make('button', 'hana-music-toggle')
    searchButton.type = 'button'
    searchButton.title = 'Search or paste a video or playlist link'
    searchButton.setAttribute('aria-label', 'Open music search')
    searchButton.setAttribute('aria-expanded', 'false')
    searchButton.append(icon('search', 17))

    const search = make('form', 'hana-music-search hidden')
    const input = make('input')
    input.type = 'text'
    input.placeholder = 'Search songs or paste a YouTube link'
    input.setAttribute('aria-label', 'Paste a video or playlist link, or search for music')
    input.autocomplete = 'off'
    input.spellcheck = false
    const message = make('span', 'hana-music-message')
    message.setAttribute('aria-live', 'polite')
    const results = make('div', 'hana-music-results')
    results.setAttribute('aria-label', 'Music search results')
    search.append(input, message, results)

    const queue = []
    let queueIndex = 0
    function playbackError() {
      const code = audio.error && audio.error.code
      if (code === 1) return 'Audio loading was cancelled.'
      if (code === 2) return 'The audio stream could not be loaded.'
      if (code === 3) return 'This audio stream could not be decoded.'
      if (code === 4) return 'This audio format or stream is not supported.'
      return 'Audio playback failed.'
    }

    audio.addEventListener('error', () => { message.textContent = playbackError() })

    async function playNext() {
      queueIndex += 1
      if (queueIndex >= queue.length) return
      audio.src = queue[queueIndex]
      audio.load()
      try {
        await audio.play()
      } catch (error) {
        message.textContent = error.name === 'NotAllowedError' ? 'Next track is ready. Press play to continue.' : playbackError()
      }
    }
    audio.addEventListener('ended', () => { playNext() })

    function setSearchOpen(open) {
      search.classList.toggle('hidden', !open)
      searchButton.setAttribute('aria-expanded', open ? 'true' : 'false')
      if (open) input.focus()
    }

    function durationLabel(seconds) {
      if (!Number.isFinite(seconds) || seconds <= 0) return ''
      const minutes = Math.floor(seconds / 60)
      const remainder = Math.floor(seconds % 60).toString().padStart(2, '0')
      return `${minutes}:${remainder}`
    }

    function paintResults(items) {
      results.replaceChildren(...items.map((item) => {
        const button = make('button', 'hana-music-result')
        button.type = 'button'
        button.setAttribute('aria-label', `Play audio: ${item.title}`)
        button.append(make('strong', '', item.title))
        const details = [item.channel, durationLabel(item.duration)].filter(Boolean).join(' · ')
        if (details) button.append(make('span', '', details))
        button.addEventListener('click', () => playItem(item))
        return button
      }))
    }

    async function playItem(item) {
      searchButton.disabled = true
      results.querySelectorAll('button').forEach((button) => { button.disabled = true })
      message.textContent = `Preparing audio: ${item.title}`
      try {
        const result = await pluffy.hanaMusicPlay(item.url)
        if (!result || !result.ok) throw new Error(result && result.error || 'Could not play this link.')
        const streams = Array.isArray(result.streams) ? result.streams : [result.stream]
        queue.splice(0, queue.length, ...streams.filter((stream) => typeof stream === 'string' && /^https?:\/\//i.test(stream)))
        if (!queue.length) throw new Error('No audio stream was found.')
        queueIndex = 0
        audio.src = queue[0]
        audio.title = item.title
        audio.load()
        try {
          await audio.play()
          message.textContent = ''
          setSearchOpen(false)
        } catch (error) {
          message.textContent = error.name === 'NotAllowedError'
            ? 'Audio is ready. Press play to start.'
            : playbackError()
        }
      } catch (error) {
        message.textContent = error.message || 'Music could not be played.'
      } finally {
        searchButton.disabled = false
        results.querySelectorAll('button').forEach((button) => { button.disabled = false })
      }
    }

    async function searchMusic() {
      const query = input.value.trim()
      if (!query) { setSearchOpen(true); return }
      searchButton.disabled = true
      results.replaceChildren()
      message.textContent = 'Searching YouTube...'
      try {
        const found = await pluffy.hanaMusicSearch(query)
        if (!found || !found.ok) throw new Error(found && found.error || 'Music search failed.')
        if (!found.items || !found.items.length) throw new Error('No matching music found.')
        paintResults(found.items)
        message.textContent = `Found ${found.items.length} result${found.items.length === 1 ? '' : 's'}. Select one to play audio.`
      } catch (error) {
        message.textContent = error.message || 'Music search failed.'
      } finally {
        searchButton.disabled = false
      }
    }

    search.addEventListener('submit', (event) => {
      event.preventDefault()
      searchMusic()
    })
    input.addEventListener('input', () => { message.textContent = '' })
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') setSearchOpen(false)
    })
    searchButton.addEventListener('click', () => {
      if (search.classList.contains('hidden')) setSearchOpen(true)
      else if (input.value.trim()) searchMusic()
      else setSearchOpen(false)
    })
    searchMusicFn = async (query) => {
      if (query) input.value = query
      setSearchOpen(true)
      if (query) return searchMusic()
    }
    controls.append(audio, searchButton)
    panel.append(controls, search)
    $('#home-music').replaceChildren(panel)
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
    railButton('Mizumi JS menu', 'list-tree', () => { closePanels(); window.HanaStudio.menu() })
    const pickerButton = railButton('Tatemonos', 'building-2', openTatemonoPicker)
    railButton('New tatemono', 'plus', () => { closePanels(); window.HanaStudio.newTatemono() })
    railButton('Home', 'house', () => navigateTo('home'), 'home')
    railButton('Phone', 'smartphone', () => navigateTo('phone'), 'phone')
    railButton('Extensions', 'puzzle', () => navigateTo('extensions'), 'extensions')
    railButton('Engine', 'settings', () => navigateTo('engine'), 'engine')
    railButton('Terminal', 'square-terminal', () => { closePanels(); window.HanaStudio.terminal() })
    document.body.append(rail)
    document.addEventListener('pointerdown', (event) => {
      if (!picker || picker.classList.contains('hidden')) return
      if (picker.contains(event.target) || pickerButton.contains(event.target)) return
      picker.classList.add('hidden')
    })
  }

  function buildFace() {
    root = make('aside', 'hana-overlay')
    root.setAttribute('aria-label', 'Seol-ah Hana avatar')
    homeStatus = make('div', 'hana-home-status idle')
    homeStatus.setAttribute('role', 'status')
    homeStatus.setAttribute('aria-live', 'polite')
    homeStatus.append(make('i', 'hana-home-status-dot'), make('span', '', 'Double-click to talk'))
    face = make('button', 'hana-face')
    face.type = 'button'
    face.title = 'Seol-ah Hana'
    face.setAttribute('aria-label', 'Seol-ah Hana avatar')
    const left = make('span', 'hana-eye left')
    const right = make('span', 'hana-eye right')
    face.append(left, right)

    root.append(homeStatus, face)
    document.body.append(root)

    face.addEventListener('dblclick', () => {
      if (root.classList.contains('home-anchor') && window.HanaStudio) window.HanaStudio.listen()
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
      const gaze = (distance, size) => Math.max(-1, Math.min(1, distance / (size * 1.5))) * size * .12
      const dx = gaze(event.clientX - (rect.left + rect.width / 2), rect.width)
      const dy = gaze(event.clientY - (rect.top + rect.height / 2), rect.height)
      root.style.setProperty('--gaze-x', dx + 'px')
      root.style.setProperty('--gaze-y', dy + 'px')
    }, { passive: true })
    window.addEventListener('resize', () => {
      if (root.classList.contains('home-anchor')) { anchorHome(); return }
      const rect = root.getBoundingClientRect()
      const maxX = Math.max(12, window.innerWidth - rect.width - 12)
      const maxY = Math.max(12, window.innerHeight - rect.height - 12)
      if (root.style.left) root.style.left = Math.max(12, Math.min(maxX, rect.left)) + 'px'
      if (root.style.top) root.style.top = Math.max(12, Math.min(maxY, rect.top)) + 'px'
    })
  }

  function build() {
    if (root) return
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
    togglePicker: openTatemonoPicker,
    music: () => {
      const input = musicPanel && musicPanel.querySelector('input')
      const search = musicPanel && musicPanel.querySelector('.hana-music-search')
      if (search) {
        search.classList.remove('hidden')
        musicPanel.querySelector('.hana-music-toggle').setAttribute('aria-expanded', 'true')
      }
      if (input) input.focus()
    },
    searchMusic(query) {
      if (!searchMusicFn) return Promise.resolve(false)
      return searchMusicFn(query)
    },
  }
})()

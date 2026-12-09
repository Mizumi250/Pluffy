'use strict'

window.HanaOverlay = (function () {
  const $ = (s, r = document) => r.querySelector(s)

  function build() {
    const root = document.createElement('aside')
    root.className = 'hana-overlay'
    root.setAttribute('aria-label', 'Hana Studio assistant')

    const menu = document.createElement('div')
    menu.className = 'hana-menu'

    const panel = document.createElement('section')
    panel.className = 'hana-music'
    panel.setAttribute('aria-label', 'Hana music player')
    const musicHead = document.createElement('div')
    musicHead.className = 'hana-music-head'
    const musicTitle = document.createElement('strong')
    musicTitle.textContent = 'Hana Music'
    const closeMusic = document.createElement('button')
    closeMusic.type = 'button'
    closeMusic.className = 'icon-btn'
    closeMusic.title = 'Close music'
    closeMusic.setAttribute('aria-label', 'Close music')
    closeMusic.append(icon('x', 16))
    closeMusic.addEventListener('click', () => panel.classList.remove('open'))
    musicHead.append(musicTitle, closeMusic)

    const search = document.createElement('div')
    search.className = 'hana-music-search'
    const input = document.createElement('input')
    input.placeholder = 'Search a song or artist'
    input.setAttribute('aria-label', 'Search music')
    const go = document.createElement('button')
    go.type = 'button'
    go.className = 'ch-mini'
    go.textContent = 'Search'
    search.append(input, go)

    const results = document.createElement('div')
    results.className = 'hana-music-results'
    const message = document.createElement('p')
    message.className = 'hana-music-message'
    message.textContent = 'Audio-only playback. Install yt-dlp to search YouTube.'
    results.append(message)
    const audio = document.createElement('audio')
    audio.className = 'hana-audio'
    audio.controls = true

    async function searchMusic() {
      const query = input.value.trim()
      if (!query) return
      go.disabled = true
      message.textContent = 'Searching...'
      const r = await pluffy.hanaMusicSearch(query)
      go.disabled = false
      if (!r || !r.ok) { message.textContent = r && r.error || 'Search failed.'; return }
      message.textContent = r.items.length ? '' : 'No results.'
      results.replaceChildren(message)
      for (const item of r.items) {
        const row = document.createElement('button')
        row.type = 'button'
        row.className = 'hana-music-result'
        const title = document.createElement('strong')
        title.textContent = item.title
        const channel = document.createElement('span')
        channel.textContent = item.channel
        row.append(title, channel)
        row.addEventListener('click', async () => {
          message.textContent = 'Loading audio...'
          results.append(message)
          const p = await pluffy.hanaMusicPlay(item.url)
          if (!p || !p.ok) { message.textContent = p && p.error || 'Could not play.'; return }
          audio.src = p.stream
          try { await audio.play(); message.textContent = 'Now playing: ' + item.title } catch { message.textContent = 'Audio is ready. Press play.' }
          results.append(message)
        })
        results.append(row)
      }
    }
    go.addEventListener('click', searchMusic)
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') searchMusic() })
    panel.append(musicHead, search, results, audio)

    const actions = [
      ['house', 'Home', () => window.HanaStudio.navigate('home')],
      ['message-square', 'Chat', () => window.HanaStudio.navigate('chat')],
      ['building-2', 'Tatemonos', () => window.HanaStudio.navigate('tatemono')],
      ['square-terminal', 'Terminal', () => window.HanaStudio.terminal()],
      ['settings', 'Settings', () => window.HanaStudio.navigate('engine')],
      ['music', 'Music', () => panel.classList.add('open')],
    ]

    for (const [iconName, label, run] of actions) {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'hana-action'
      button.title = label
      button.setAttribute('aria-label', label)
      button.append(icon(iconName, 16))
      button.addEventListener('click', (e) => { e.stopPropagation(); run(); root.classList.remove('open') })
      menu.append(button)
    }

    const face = document.createElement('button')
    face.type = 'button'
    face.className = 'hana-face'
    face.title = 'Open Hana'
    face.setAttribute('aria-label', 'Open Hana')
    const left = document.createElement('span')
    left.className = 'hana-eye left'
    const right = document.createElement('span')
    right.className = 'hana-eye right'
    const mouth = document.createElement('span')
    mouth.className = 'hana-mouth'
    face.append(left, right, mouth)

    face.addEventListener('click', (e) => {
      e.stopPropagation()
      root.classList.toggle('open')
    })

    let drag = null
    face.addEventListener('pointerdown', (e) => {
      const rect = root.getBoundingClientRect()
      drag = { x: e.clientX - rect.left, y: e.clientY - rect.top, moved: false }
      face.setPointerCapture(e.pointerId)
    })
    face.addEventListener('pointermove', (e) => {
      if (!drag) return
      drag.moved = true
      const maxX = window.innerWidth - root.offsetWidth - 12
      const maxY = window.innerHeight - root.offsetHeight - 12
      root.style.left = Math.max(12, Math.min(maxX, e.clientX - drag.x)) + 'px'
      root.style.top = Math.max(12, Math.min(maxY, e.clientY - drag.y)) + 'px'
      root.style.right = 'auto'
      root.style.bottom = 'auto'
    })
    face.addEventListener('pointerup', (e) => {
      if (drag && drag.moved) e.preventDefault()
      drag = null
    })

    root.append(menu, face, panel)
    document.body.append(root)
  }

  return { init: build }
})()

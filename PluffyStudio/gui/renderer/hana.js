'use strict'

window.HanaOverlay = (function () {
  const $ = (s, r = document) => r.querySelector(s)
  let searchMusicFn = null
  let openTalkFn = null

  function build() {
    const root = document.createElement('aside')
    root.className = 'hana-overlay'
    root.setAttribute('aria-label', 'Hana Studio assistant')
    const saved = readPosition()
    if (saved) {
      root.style.left = saved.x + 'px'
      root.style.top = saved.y + 'px'
      root.style.right = 'auto'
      root.style.bottom = 'auto'
    }

    const menu = document.createElement('div')
    menu.className = 'hana-menu'

    const talk = document.createElement('section')
    talk.className = 'hana-talk'
    talk.setAttribute('aria-label', 'Talk with Seol-ah Hana')
    const talkHead = document.createElement('header')
    talkHead.className = 'hana-talk-head'
    const identity = document.createElement('div')
    identity.className = 'hana-talk-identity'
    const name = document.createElement('strong')
    name.textContent = 'Seol-ah Hana'
    const modelStatus = document.createElement('button')
    modelStatus.type = 'button'
    modelStatus.className = 'hana-model-link'
    modelStatus.textContent = 'Studio assistant'
    modelStatus.title = 'The selected model is shared with Studio Chat.'
    modelStatus.addEventListener('click', () => window.HanaStudio.navigate('chat'))
    const showSelectedAi = (e) => {
      if (e.detail && e.detail.name) modelStatus.textContent = 'Selected: ' + e.detail.name
    }
    window.addEventListener('hana:ai-selected', showSelectedAi)
    window.addEventListener('hana:model-status', showSelectedAi)
    identity.append(name, modelStatus)
    const voice = document.createElement('button')
    voice.type = 'button'
    voice.className = 'icon-btn'
    voice.title = 'Toggle spoken replies'
    voice.setAttribute('aria-label', 'Toggle spoken replies')
    voice.textContent = 'Voice off'
    const changeModel = document.createElement('button')
    changeModel.type = 'button'
    changeModel.className = 'icon-btn'
    changeModel.title = 'Choose the active AI in Studio Chat'
    changeModel.setAttribute('aria-label', 'Choose the active AI in Studio Chat')
    changeModel.append(icon('settings', 16))
    changeModel.addEventListener('click', () => window.HanaStudio.navigate('chat'))
    const closeTalk = document.createElement('button')
    closeTalk.type = 'button'
    closeTalk.className = 'icon-btn'
    closeTalk.title = 'Close conversation'
    closeTalk.setAttribute('aria-label', 'Close conversation')
    closeTalk.append(icon('x', 16))
    closeTalk.addEventListener('click', () => talk.classList.remove('open'))
    talkHead.append(identity, changeModel, voice, closeTalk)
    const thread = document.createElement('div')
    thread.className = 'hana-thread'
    thread.setAttribute('role', 'log')
    thread.setAttribute('aria-live', 'polite')
    const composer = document.createElement('form')
    composer.className = 'hana-composer'
    const messageInput = document.createElement('textarea')
    messageInput.rows = 1
    messageInput.maxLength = 8000
    messageInput.placeholder = 'Talk to Hana...'
    messageInput.setAttribute('aria-label', 'Message Hana')
    const mic = document.createElement('button')
    mic.type = 'button'
    mic.className = 'icon-btn'
    mic.title = 'Speak to Hana'
    mic.setAttribute('aria-label', 'Speak to Hana')
    mic.append(icon('mic', 16))
    const send = document.createElement('button')
    send.type = 'submit'
    send.className = 'hana-send'
    send.setAttribute('aria-label', 'Send message')
    send.append(icon('arrow-up', 17))
    composer.append(messageInput, mic, send)
    const contextNote = document.createElement('p')
    contextNote.className = 'hana-context-note'
    contextNote.textContent = 'I can see the current Studio page and visible control names, not your desktop or editor contents.'
    const status = document.createElement('p')
    status.className = 'hana-talk-status'
    status.setAttribute('aria-live', 'polite')
    talk.append(talkHead, thread, composer, contextNote, status)
    let sessionId = Number(localStorage.getItem('hanaSessionId')) || null
    let sessionReady = false
    let pendingReply = null
    let speakReplies = false
    let recognition = null

    function bubble(role, text) {
      const item = document.createElement('p')
      item.className = 'hana-bubble ' + role
      item.textContent = text
      thread.append(item)
      thread.scrollTop = thread.scrollHeight
      return item
    }
    async function prepareSession() {
      if (sessionReady) return
      status.textContent = 'Connecting to the selected Studio AI...'
      const [sessions, ais] = await Promise.all([
        pluffy.chat('sessions:list', ''),
        pluffy.chat('ais:get'),
      ])
      if (!Array.isArray(sessions)) throw new Error(sessions && sessions.error || 'Could not load chat sessions.')
      if (!ais || !Array.isArray(ais.list)) throw new Error(ais && ais.error || 'Could not load the selected Studio AI.')
      const valid = Array.isArray(sessions) && sessions.some((session) => session.id === sessionId)
      if (!valid) {
        const created = await pluffy.chat('sessions:create')
        if (!created || created.error || !created.id) throw new Error(created && created.error || 'Could not create a conversation.')
        sessionId = created.id
        try { localStorage.setItem('hanaSessionId', String(sessionId)) } catch {}
      }
      const active = ais && ais.list && ais.list.find((ai) => ai.id === ais.active)
      if (active) modelStatus.textContent = 'Selected: ' + active.name
      else modelStatus.textContent = 'No AI selected — open Studio Chat settings'
      const history = await pluffy.chat('messages:get', sessionId)
      if (!Array.isArray(history)) throw new Error(history && history.error || 'Could not load Hana’s conversation.')
      for (const msg of history) if ((msg.role === 'user' || msg.role === 'assistant') && msg.content) bubble(msg.role, msg.content)
      if (!history.length) bubble('assistant', 'I’m here, Master Mizumi. This conversation uses the AI selected in Studio Chat settings.')
      sessionReady = true
      status.textContent = ''
    }
    function revealTalk() {
      talk.classList.add('open')
      root.classList.remove('open')
      placeTalkPanel()
      prepareSession().catch((error) => { status.textContent = error.message || 'Could not connect.' })
      setTimeout(() => messageInput.focus(), 0)
    }
    openTalkFn = revealTalk
    async function sendMessage(text) {
      const value = String(text || '').trim()
      if (!value || pendingReply) return
      try {
        await prepareSession()
        const ais = await pluffy.chat('ais:get')
        if (!ais || !Array.isArray(ais.list)) throw new Error(ais && ais.error || 'Could not load the selected Studio AI.')
        const active = ais.list.find((ai) => ai.id === ais.active)
        modelStatus.textContent = active ? 'Selected: ' + active.name : 'No AI selected — open Studio Chat settings'
        bubble('user', value)
        messageInput.value = ''
        messageInput.disabled = true
        send.disabled = true
        status.textContent = 'Hana is thinking...'
        root.classList.add('thinking')
        pendingReply = { text: '' }
        const context = window.HanaStudio && window.HanaStudio.context ? window.HanaStudio.context() : {}
        const result = await pluffy.chat('chat:send', sessionId, value, context)
        if (!result || !result.ok) throw new Error(result && result.error || 'Message could not be sent.')
      } catch (error) {
        pendingReply = null
        root.classList.remove('thinking')
        messageInput.disabled = false
        send.disabled = false
        status.textContent = error.message || 'Chat connection failed.'
      }
    }
    composer.addEventListener('submit', (e) => { e.preventDefault(); sendMessage(messageInput.value) })
    messageInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); composer.requestSubmit() }
    })
    voice.addEventListener('click', () => {
      speakReplies = !speakReplies
      voice.textContent = speakReplies ? 'Voice on' : 'Voice off'
      voice.setAttribute('aria-pressed', String(speakReplies))
      if (!speakReplies && window.speechSynthesis) window.speechSynthesis.cancel()
    })
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (SpeechRecognition) {
      recognition = new SpeechRecognition()
      recognition.lang = navigator.language || 'en-US'
      recognition.interimResults = true
      recognition.onstart = () => { root.classList.add('listening'); status.textContent = 'Listening...' }
      recognition.onend = () => { root.classList.remove('listening'); if (!pendingReply) status.textContent = '' }
      recognition.onerror = (e) => { status.textContent = e.error === 'not-allowed' ? 'Microphone permission was denied.' : 'Voice input stopped: ' + e.error }
      recognition.onresult = (e) => {
        let transcript = ''
        for (let i = e.resultIndex; i < e.results.length; i++) transcript += e.results[i][0].transcript
        messageInput.value = transcript
      }
      mic.addEventListener('click', () => {
        if (root.classList.contains('listening')) recognition.stop()
        else { try { recognition.start() } catch (error) { status.textContent = error.message } }
      })
    } else {
      mic.disabled = true
      mic.title = 'Voice input is not supported in this runtime'
      mic.addEventListener('click', () => { status.textContent = 'Voice input is not supported in this runtime.' })
    }
    pluffy.onEvent((evt) => {
      const event = evt && evt.type === 'chat' ? evt.evt : evt
      if (!event || !sessionId || (event.sessionId !== sessionId && (!event.message || event.message.session_id !== sessionId))) return
      if (event.type === 'assistant:start') {
        pendingReply = { text: '' }
        root.classList.add('thinking')
        status.textContent = 'Hana is thinking...'
      } else if (event.type === 'assistant:token') {
        if (!pendingReply) pendingReply = { text: '' }
        pendingReply.text += event.delta || ''
        root.classList.add('speaking')
        status.textContent = 'Hana is replying...'
      } else if (event.type === 'assistant:done') {
        const response = event.content || pendingReply && pendingReply.text || ''
        if (response) bubble('assistant', response)
        pendingReply = null
        root.classList.remove('thinking', 'speaking')
        messageInput.disabled = false
        send.disabled = false
        status.textContent = ''
        if (speakReplies && response && window.speechSynthesis) {
          window.speechSynthesis.cancel()
          const utterance = new SpeechSynthesisUtterance(response)
          utterance.onstart = () => root.classList.add('speaking')
          utterance.onend = () => root.classList.remove('speaking')
          utterance.onerror = () => root.classList.remove('speaking')
          window.speechSynthesis.speak(utterance)
        }
      } else if (event.type === 'message' && event.message && event.message.role === 'assistant' && event.message.content) {
        bubble('assistant', event.message.content)
        if (event.message.meta && event.message.meta.error) status.textContent = 'The selected AI returned an error.'
        pendingReply = null
        root.classList.remove('thinking', 'speaking')
        messageInput.disabled = false
        send.disabled = false
      }
    })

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
      let r
      try { r = await pluffy.hanaMusicSearch(query) } catch (error) {
        go.disabled = false
        message.textContent = error.message || 'Search failed.'
        return
      }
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
          let p
          try { p = await pluffy.hanaMusicPlay(item.url) } catch (error) {
            message.textContent = error.message || 'Could not play.'
            return
          }
          if (!p || !p.ok) { message.textContent = p && p.error || 'Could not play.'; return }
          audio.src = p.stream
          try { await audio.play(); message.textContent = 'Now playing: ' + item.title } catch { message.textContent = 'Audio is ready. Press play.' }
          results.append(message)
        })
        results.append(row)
      }
    }
    searchMusicFn = async (query) => {
      if (query) input.value = query
      panel.classList.add('open')
      await searchMusic()
    }
    go.addEventListener('click', searchMusic)
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') searchMusic() })
    panel.append(musicHead, search, results, audio)

    const actions = [
      ['message-square', 'Talk to Hana', () => openTalk()],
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
      if (dragged) { dragged = false; return }
      if (talk.classList.contains('open')) talk.classList.remove('open')
      else revealTalk()
    })
    const menuToggle = document.createElement('button')
    menuToggle.type = 'button'
    menuToggle.className = 'hana-menu-toggle'
    menuToggle.title = 'Open Hana actions'
    menuToggle.setAttribute('aria-label', 'Open Hana actions')
    menuToggle.append(icon('ellipsis', 17))
    menuToggle.addEventListener('click', (e) => {
      e.stopPropagation()
      root.classList.toggle('open')
      talk.classList.remove('open')
    })

    let drag = null
    let dragged = false
    face.addEventListener('pointerdown', (e) => {
      const rect = root.getBoundingClientRect()
      drag = { x: e.clientX - rect.left, y: e.clientY - rect.top, startX: e.clientX, startY: e.clientY, moved: false }
      face.setPointerCapture(e.pointerId)
    })
    face.addEventListener('pointermove', (e) => {
      if (!drag) return
      const dx = e.clientX - drag.startX
      const dy = e.clientY - drag.startY
      if (!drag.moved && Math.hypot(dx, dy) < 6) return
      drag.moved = true
      dragged = true
      const maxX = Math.max(12, window.innerWidth - root.offsetWidth - 12)
      const maxY = Math.max(12, window.innerHeight - root.offsetHeight - 12)
      root.style.left = Math.max(12, Math.min(maxX, e.clientX - drag.x)) + 'px'
      root.style.top = Math.max(12, Math.min(maxY, e.clientY - drag.y)) + 'px'
      root.style.right = 'auto'
      root.style.bottom = 'auto'
    })
    face.addEventListener('pointerup', (e) => {
      if (drag && drag.moved) e.preventDefault()
      if (drag && drag.moved) {
        try { localStorage.setItem('hanaPosition', JSON.stringify({ x: parseInt(root.style.left, 10), y: parseInt(root.style.top, 10) })) } catch {}
        setTimeout(() => { dragged = false }, 0)
      }
      drag = null
    })

    let blinkTimer = null
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
    function blink() {
      if (document.hidden || motionPreference.matches) { blinkTimer = setTimeout(blink, 1000); return }
      root.classList.add('blinking')
      setTimeout(() => root.classList.remove('blinking'), 140)
      blinkTimer = setTimeout(blink, 2200 + Math.random() * 3600)
    }
    function placeTalkPanel() {
      const rect = root.getBoundingClientRect()
      root.classList.toggle('talk-left', rect.left < window.innerWidth / 2)
      root.classList.toggle('talk-below', rect.top < Math.min(520, window.innerHeight - 100) + 12)
    }
    blinkTimer = setTimeout(blink, 1400)
    document.addEventListener('pointermove', (e) => {
      if (motionPreference.matches) return
      const rect = face.getBoundingClientRect()
      const dx = Math.max(-2, Math.min(2, (e.clientX - (rect.left + rect.width / 2)) / 20))
      const dy = Math.max(-2, Math.min(2, (e.clientY - (rect.top + rect.height / 2)) / 20))
      root.style.setProperty('--gaze-x', dx + 'px')
      root.style.setProperty('--gaze-y', dy + 'px')
    }, { passive: true })
    window.addEventListener('resize', () => {
      const rect = root.getBoundingClientRect()
      const maxX = Math.max(12, window.innerWidth - rect.width - 12)
      const maxY = Math.max(12, window.innerHeight - rect.height - 12)
      if (root.style.left) root.style.left = Math.max(12, Math.min(maxX, rect.left)) + 'px'
      if (root.style.top) root.style.top = Math.max(12, Math.min(maxY, rect.top)) + 'px'
      placeTalkPanel()
    })
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && talk.classList.contains('open')) talk.classList.remove('open')
    })
    root.append(menu, face, menuToggle, talk, panel)
    document.body.append(root)
    placeTalkPanel()
  }

  function readPosition() {
    try {
      const saved = JSON.parse(localStorage.getItem('hanaPosition') || 'null')
      return saved && Number.isFinite(saved.x) && Number.isFinite(saved.y) ? saved : null
    } catch { return null }
  }

  function openTalk() {
    if (openTalkFn) openTalkFn()
  }

  return {
    init: build,
    openTalk,
    searchMusic(query) {
      if (!searchMusicFn) return Promise.resolve(false)
      return searchMusicFn(query)
    },
  }
})()

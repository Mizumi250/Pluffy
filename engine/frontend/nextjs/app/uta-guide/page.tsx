'use client'
// ============================================================
// ARKZEN GENERATED PAGE — uta-guide/index
// Layout: guest | Auth guard: false | Guest-only: false
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-11-28T14:08:10.390Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { GuestLayout } from '@/arkzen/core/layouts/GuestLayout'

// Page component code (from @arkzen:page:index)
const IndexPage = () => {
  const [songName, setSongName] = React.useState('Untitled session')
  const [vocalUrl, setVocalUrl] = React.useState('')
  const [backingUrl, setBackingUrl] = React.useState('')
  const [vocalName, setVocalName] = React.useState('')
  const [backingName, setBackingName] = React.useState('')
  const [isPlaying, setIsPlaying] = React.useState(false)
  const [backingPlaying, setBackingPlaying] = React.useState(false)
  const [guideOn, setGuideOn] = React.useState(true)
  const [volume, setVolume] = React.useState(35)
  const [currentNote, setCurrentNote] = React.useState('A3')
  const [currentHz, setCurrentHz] = React.useState('220.0 Hz')
  const [pitchReady, setPitchReady] = React.useState(false)
  const [activeTab, setActiveTab] = React.useState('studio')
  const [message, setMessage] = React.useState('Add a vocal stem and an instrumental to begin.')
  const vocalRef = React.useRef(null)
  const backingRef = React.useRef(null)
  const audioContextRef = React.useRef(null)
  const analyserRef = React.useRef(null)
  const sourceRef = React.useRef(null)
  const rafRef = React.useRef(null)
  const oscillatorRef = React.useRef(null)
  const gainRef = React.useRef(null)

  const noteNames = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
  const noteFromFrequency = (hz) => {
    if (!hz || hz < 55 || hz > 1200) return null
    const midi = Math.round(69 + 12 * Math.log2(hz / 440))
    return { name: noteNames[((midi % 12) + 12) % 12] + (Math.floor(midi / 12) - 1), midi, hz: 440 * Math.pow(2, (midi - 69) / 12) }
  }

  const detectPitch = (buffer, sampleRate) => {
    let rms = 0
    for (let i = 0; i < buffer.length; i++) rms += buffer[i] * buffer[i]
    rms = Math.sqrt(rms / buffer.length)
    if (rms < 0.012) return null
    let bestOffset = -1
    let bestCorrelation = 0
    const minOffset = Math.floor(sampleRate / 1000)
    const maxOffset = Math.min(Math.floor(sampleRate / 65), buffer.length / 2)
    for (let offset = minOffset; offset < maxOffset; offset++) {
      let correlation = 0
      for (let i = 0; i < buffer.length - offset; i++) correlation += buffer[i] * buffer[i + offset]
      correlation /= buffer.length - offset
      if (correlation > bestCorrelation) {
        bestCorrelation = correlation
        bestOffset = offset
      }
    }
    if (bestOffset < 0 || bestCorrelation < 0.01) return null
    return sampleRate / bestOffset
  }

  const stopPitchMonitor = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    rafRef.current = null
  }

  const monitorPitch = () => {
    const analyser = analyserRef.current
    const context = audioContextRef.current
    if (!analyser || !context) return
    const data = new Float32Array(analyser.fftSize)
    const tick = () => {
      analyser.getFloatTimeDomainData(data)
      const hz = detectPitch(data, context.sampleRate)
      const note = hz ? noteFromFrequency(hz) : null
      if (note) {
        setCurrentNote(note.name)
        setCurrentHz(note.hz.toFixed(1) + ' Hz')
        setPitchReady(true)
        if (oscillatorRef.current && gainRef.current) {
          oscillatorRef.current.frequency.setTargetAtTime(note.hz, context.currentTime, 0.04)
          gainRef.current.gain.setTargetAtTime(guideOn ? 0.055 : 0, context.currentTime, 0.04)
        }
      }
      rafRef.current = requestAnimationFrame(tick)
    }
    stopPitchMonitor()
    tick()
  }

  const attachPitchMonitor = async () => {
    const audio = vocalRef.current
    if (!audio) return
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) {
      setMessage('This browser does not support live pitch analysis.')
      return
    }
    if (!audioContextRef.current) {
      const context = new AudioCtx()
      const analyser = context.createAnalyser()
      analyser.fftSize = 4096
      const source = context.createMediaElementSource(audio)
      source.connect(analyser)
      analyser.connect(context.destination)
      audioContextRef.current = context
      analyserRef.current = analyser
      sourceRef.current = source
    }
    await audioContextRef.current.resume()
    monitorPitch()
  }

  const startGuideTone = async () => {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return
    if (!audioContextRef.current) audioContextRef.current = new AudioCtx()
    const context = audioContextRef.current
    await context.resume()
    if (!oscillatorRef.current) {
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      oscillator.type = 'sine'
      oscillator.frequency.value = 220
      gain.gain.value = guideOn ? 0.055 : 0
      oscillator.connect(gain)
      gain.connect(context.destination)
      oscillator.start()
      oscillatorRef.current = oscillator
      gainRef.current = gain
    }
  }

  const handleVocal = (event) => {
    const file = event.target.files && event.target.files[0]
    if (!file) return
    if (vocalUrl) URL.revokeObjectURL(vocalUrl)
    const url = URL.createObjectURL(file)
    setVocalUrl(url)
    setVocalName(file.name)
    setMessage('Vocal stem loaded. Press Play vocal to read its pitch.')
    setPitchReady(false)
  }

  const handleBacking = (event) => {
    const file = event.target.files && event.target.files[0]
    if (!file) return
    if (backingUrl) URL.revokeObjectURL(backingUrl)
    setBackingUrl(URL.createObjectURL(file))
    setBackingName(file.name)
    setMessage('Instrumental loaded. You can now sing along with the guide.')
  }

  const playVocal = async () => {
    if (!vocalRef.current) return
    await attachPitchMonitor()
    await startGuideTone()
    vocalRef.current.play()
    setIsPlaying(true)
  }

  const pauseVocal = () => {
    if (vocalRef.current) vocalRef.current.pause()
    stopPitchMonitor()
    setIsPlaying(false)
  }

  const playBacking = async () => {
    if (!backingRef.current) return
    await backingRef.current.play()
    setBackingPlaying(true)
  }

  const pauseBacking = () => {
    if (backingRef.current) backingRef.current.pause()
    setBackingPlaying(false)
  }

  const setGuideVolume = (value) => {
    setVolume(Number(value))
    if (gainRef.current && audioContextRef.current) {
      gainRef.current.gain.setTargetAtTime(guideOn ? Number(value) / 100 * 0.16 : 0, audioContextRef.current.currentTime, 0.04)
    }
  }

  const toggleGuide = async () => {
    const next = !guideOn
    setGuideOn(next)
    if (next) await startGuideTone()
    if (gainRef.current && audioContextRef.current) {
      gainRef.current.gain.setTargetAtTime(next ? volume / 100 * 0.16 : 0, audioContextRef.current.currentTime, 0.04)
    }
  }

  const resetSession = () => {
    pauseVocal()
    pauseBacking()
    if (vocalUrl) URL.revokeObjectURL(vocalUrl)
    if (backingUrl) URL.revokeObjectURL(backingUrl)
    setVocalUrl('')
    setBackingUrl('')
    setVocalName('')
    setBackingName('')
    setSongName('Untitled session')
    setPitchReady(false)
    setMessage('Add a vocal stem and an instrumental to begin.')
  }

  React.useEffect(() => {
    return () => {
      stopPitchMonitor()
      if (vocalUrl) URL.revokeObjectURL(vocalUrl)
      if (backingUrl) URL.revokeObjectURL(backingUrl)
      if (oscillatorRef.current) oscillatorRef.current.stop()
      if (audioContextRef.current) audioContextRef.current.close()
    }
  }, [])

  const ready = Boolean(vocalUrl && backingUrl)

  return (
    <div className="uta-shell">
      <header className="topbar">
        <a className="wordmark" href="/uta-guide">
          <span className="mark"><i></i><i></i><i></i></span>
          <span>uta<span className="wordmark-light">guide</span></span>
        </a>
        <div className="topbar-center"><span className="live-dot"></span> YOUR PRIVATE VOCAL ROOM</div>
        <button className="reset-button" onClick={resetSession}>New session <span>↗</span></button>
      </header>

      <main className="studio">
        <section className="intro-row">
          <div>
            <div className="eyebrow">SING IT, THEN UNDERSTAND IT</div>
            <h1>Find the melody.<br/><em>Make it yours.</em></h1>
          </div>
          <div className="intro-note">
            A quiet little room for learning the vocal line behind your favourite songs. Separate the voice, follow its pitch, then sing over the instrumental.
          </div>
        </section>

        <section className="workbench">
          <div className="workbench-head">
            <div className="session-name">
              <span className="tiny-label">CURRENT SESSION</span>
              <input aria-label="Song title" value={songName} onChange={(e) => setSongName(e.target.value)} />
            </div>
            <div className="session-state"><span className={ready ? 'state-dot ready' : 'state-dot'}></span>{ready ? 'TWO TRACKS LOADED' : 'WAITING FOR TRACKS'}</div>
          </div>

          <div className="track-grid">
            <label className={'track-card vocal-card ' + (vocalUrl ? 'has-file' : '')}>
              <input type="file" accept="audio/*" onChange={handleVocal} />
              <div className="track-top"><span className="track-index">01 / VOICE</span><span className="track-symbol voice-symbol">◖</span></div>
              <div className="track-title">Vocal stem</div>
              <div className="track-description">The original singer, isolated from the music.</div>
              <div className="file-line">
                <span className="file-icon">♫</span>
                <span className="file-name">{vocalName || 'Choose vocal audio'}</span>
                <span className="file-action">{vocalUrl ? 'REPLACE' : '＋ ADD FILE'}</span>
              </div>
            </label>
            <label className={'track-card music-card ' + (backingUrl ? 'has-file' : '')}>
              <input type="file" accept="audio/*" onChange={handleBacking} />
              <div className="track-top"><span className="track-index">02 / MUSIC</span><span className="track-symbol music-symbol">⌁</span></div>
              <div className="track-title">Instrumental</div>
              <div className="track-description">The minus-one track you will sing along to.</div>
              <div className="file-line">
                <span className="file-icon">♫</span>
                <span className="file-name">{backingName || 'Choose backing audio'}</span>
                <span className="file-action">{backingUrl ? 'REPLACE' : '＋ ADD FILE'}</span>
              </div>
            </label>
          </div>

          <div className="separation-note">
            <div className="separation-mark">✳</div>
            <div className="separation-copy">
              <strong>Starting with an original song?</strong>
              <span>Automatic vocal separation is not connected in this build. Import two stems here, or connect a local Demucs service before enabling one-click separation.</span>
            </div>
            <span className="separation-status">ENGINE NOT CONNECTED</span>
          </div>

          <div className="analysis-area">
            <div className="analysis-heading">
              <div><span className="tiny-label">LIVE PITCH READER</span><h2>The vocal line</h2></div>
              <div className="analysis-caption">Pitch detection reads the vocal stem during playback.</div>
            </div>
            <div className="pitch-display">
              <div className="note-readout">
                <span className="note-overline">CURRENT NOTE</span>
                <div className="note-value">{currentNote}</div>
                <div className="frequency">{currentHz}</div>
              </div>
              <div className="pitch-visual">
                <div className="pitch-ruler"><span>C3</span><span>D3</span><span>E3</span><span>F3</span><span>G3</span><span>A3</span><span>B3</span><span>C4</span><span>D4</span></div>
                <div className="pitch-grid">
                  {Array.from({length: 8}, (_, i) => <div className="pitch-row" key={i}><span className="pitch-line"></span></div>)}
                  <div className="pitch-cursor" style={{left: pitchReady ? '62%' : '48%'}}><span></span></div>
                  <div className="pitch-placeholder">{pitchReady ? 'LISTENING TO VOCAL PITCH' : 'PLAY THE VOCAL STEM TO BEGIN'}</div>
                </div>
              </div>
            </div>
            <div className="pitch-foot"><span><i className="legend-dot"></i> Detected fundamental</span><span>Live estimate, not a saved transcription</span></div>
          </div>

          <div className="player-area">
            <div className="player-head">
              <div><span className="tiny-label">PRACTICE DECK</span><h2>Listen & follow</h2></div>
              <div className="player-tabs">
                <button className={activeTab === 'studio' ? 'active' : ''} onClick={() => setActiveTab('studio')}>Studio</button>
                <button className={activeTab === 'guide' ? 'active' : ''} onClick={() => setActiveTab('guide')}>Guide tone</button>
              </div>
            </div>
            {activeTab === 'studio' ? (
              <div className="deck-row">
                <div className="deck-track">
                  <div className="deck-icon">V</div>
                  <div className="deck-info"><strong>Vocal reference</strong><span>{vocalName || 'No vocal stem selected'}</span></div>
                  <button className="play-button" disabled={!vocalUrl} onClick={isPlaying ? pauseVocal : playVocal}>{isPlaying ? 'Ⅱ' : '▶'}</button>
                </div>
                <div className="deck-track">
                  <div className="deck-icon backing-icon">M</div>
                  <div className="deck-info"><strong>Instrumental</strong><span>{backingName || 'No instrumental selected'}</span></div>
                  <button className="play-button" disabled={!backingUrl} onClick={backingPlaying ? pauseBacking : playBacking}>{backingPlaying ? 'Ⅱ' : '▶'}</button>
                </div>
              </div>
            ) : (
              <div className="guide-panel">
                <div><strong>Continuous pitch guide</strong><span>A soft sine tone follows the detected vocal note while the reference plays.</span></div>
                <button className={'guide-toggle ' + (guideOn ? 'enabled' : '')} onClick={toggleGuide}>{guideOn ? 'ON' : 'OFF'}</button>
                <label className="volume-control"><span>GUIDE LEVEL</span><input type="range" min="0" max="100" value={volume} onChange={(e) => setGuideVolume(e.target.value)} /></label>
              </div>
            )}
            <div className="deck-footer"><span className="deck-message">{message}</span><span className="local-badge">FILES STAY IN THIS BROWSER</span></div>
          </div>

          <div className="bottom-note">
            <span className="note-star">✳</span>
            <p><strong>A note about accuracy.</strong> This reader estimates pitch from a supplied vocal stem. It is a live guide, not a full melody transcription. Instrumental bleed, harmonies and noisy recordings can affect the reading.</p>
          </div>
        </section>
        <footer className="footer"><span>UTA GUIDE / 001</span><span>MADE FOR THE MOMENT BEFORE YOU SING</span><span>LOCAL AUDIO WORKSPACE</span></footer>
      </main>

      {vocalUrl && <audio ref={vocalRef} src={vocalUrl} onEnded={() => { setIsPlaying(false); stopPitchMonitor() }} />}
      {backingUrl && <audio ref={backingRef} src={backingUrl} onEnded={() => setBackingPlaying(false)} />}
    </div>
  )
}

// Wrapper for animation + layout
const ArkzenPage_UtaGuide_Index = () => {
  const pageRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!pageRef.current) return
    // Animations are managed by the page or not defined
  }, [])

  return (
    <GuestLayout>
      <motion.div
        ref={pageRef}
        variants={{}}
        initial="initial"
        animate="animate"
        exit="exit"
      >
        <IndexPage />
      </motion.div>
    </GuestLayout>
  )
}

export default ArkzenPage_UtaGuide_Index

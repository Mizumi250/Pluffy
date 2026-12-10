'use client'
// ============================================================
// ARKZEN GENERATED PAGE — pluffy-showcase/index
// Layout: guest | Auth guard: false | Guest-only: false
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T14:35:02.381Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { AddBlockDialog } from './components/AddBlockDialog'
import { Chip } from './components/Chip'
import { DockHead } from './components/DockHead'
import { EditorView } from './components/EditorView'
import { ExportDialog } from './components/ExportDialog'
import { Frame } from './components/Frame'
import { HomeView } from './components/HomeView'
import { Logo } from './components/Logo'
import { Mark } from './components/Mark'
import { PairPhone } from './components/PairPhone'
import { PairTerm } from './components/PairTerm'
import { TermExport } from './components/TermExport'
import { TermHero } from './components/TermHero'
import { TermStack } from './components/TermStack'
import { AZ, CLONE_CMD, DOWNLOAD_URL, FONTS_URL, IMG_BASE, RELEASE_URL, REPO_URL } from './components/constants'
import { GuestLayout } from '@/arkzen/core/layouts/GuestLayout'
import { pageVariants, pluffyShowcaseAnimations } from '@/arkzen/generated/pluffy-showcase.animations'
import { ArrowUpRight, Building2, ChevronDown, CircleCheck, CodeXml, Copy, Download, Home, Laptop, ListTree, Mic, Moon, MoreHorizontal, Plus, Puzzle, Search, Send, Settings, Smartphone, Terminal, Upload } from 'lucide-react'

// Page component code (from @arkzen:page:index)
const IndexPage = () => {
  const pageRef = useRef<HTMLDivElement>(null)
  const [toast, setToast] = useState('')
  const [menu, setMenu] = useState(false)
  const pillRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menu) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false) }
    const onDown = (e: PointerEvent) => { if (!pillRef.current?.contains(e.target as Node)) setMenu(false) }
    document.addEventListener('keydown', onKey); document.addEventListener('pointerdown', onDown)
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onDown) }
  }, [menu])

  useEffect(() => {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = FONTS_URL
    document.head.appendChild(link)
    return () => { link.remove() }
  }, [])

  useEffect(() => pluffyShowcaseAnimations(pageRef), [])

  const say = (m: string) => { setToast(m); window.setTimeout(() => setToast(''), 3800) }
  const copyClone = async (m: string) => {
    try { await navigator.clipboard.writeText(CLONE_CMD); say(m) }
    catch { say('Could not copy. Run: ' + CLONE_CMD) }
  }
  const PLAN = (f: string) => REPO_URL + '/blob/main/' + f
  const NAV = [['#platforms', 'Capabilities'], ['#pair', 'Pair your phone'], ['#built', 'Built with Pluffy']]
  const INTRO = 'This is Kairo, a 3D circuit board. All 2,298 lines live in one core.tsx. A database table, an API, the script, styles and the page sit in tagged blocks. Save, and the engine builds the site on the right.'

  const REAL: Array<[string | number, Array<[string, string]>]> = [
    [1, [['t', '/* ' + AZ + ':meta']]], [2, [['k', 'name: '], ['v', 'kairo']]], [3, [['k', 'version: '], ['v', '1.0.0']]],
    [4, [['k', 'description: '], ['v', 'Kairo, a 3D circuit board. Wire NAND gates, save the result as a chip, and reuse that chip as a part in bigger circuits.']]],
    [5, [['k', 'auth: '], ['v', 'false']]], [6, [['', '*/']]], ['\u2026', []],
    [15, [['t', '/* ' + AZ + ':database:chips']]], [16, [['k', 'table: '], ['v', 'chips']]], [17, [['k', 'timestamps: '], ['v', 'true']]],
    [18, [['k', 'softDeletes: '], ['v', 'false']]], [19, [['k', 'columns:']]], [20, [['k', '  name:']]], [21, [['k', '    type: '], ['v', 'string']]], [22, [['k', '    length: '], ['v', '60']]],
  ]
  const BLOCKS = [['meta', 1, '#b0642f'], ['meta:web', 8, '#b0642f'], ['database:chips', 15, '#b0642f'], ['api:chips', 48, '#6a4fb0'], ['web:script', 75, '#c2415b'], ['web:style', 1389, '#c2415b'], ['web:components:board', 1507, '#c2415b'], ['web:page:index', 2294, '#c2415b']]
  const platforms = [
    { t: 'Web', n: 'Ten web frameworks and stacks', c: [['nextjs', 'Next.js'], ['vite', 'React + Vite'], ['tanstack', 'TanStack Start'], ['astro', 'Astro'], ['inertia', 'React with Inertia'], ['vue', 'Vue'], ['svelte', 'Svelte'], ['inertia', 'Vue with Inertia'], ['svelte', 'SvelteKit'], ['angular', 'Angular']] },
    { t: 'Mobile', n: 'Expo, React Native, Lynx, Flutter and Android; Flutter and Android builds are not yet verified', c: [['expo', 'Expo'], ['react', 'React Native'], ['lynx', 'Lynx'], ['android', 'Android'], ['kotlin', 'Jetpack Compose']] },
    { t: 'Desktop', n: 'Tauri, Electron, Flutter, Compose Desktop and SwiftUI; Flutter and Compose builds are not yet verified', c: [['tauri', 'Tauri'], ['electron', 'Electron'], ['jetpack', 'Compose Desktop'], ['swift', 'SwiftUI']] },
    { t: 'Games', n: 'Generated from game DSLs', c: [['godot', 'Godot 4'], ['unity', 'Unity'], ['unreal', 'Unreal Engine 5']] },
    { t: 'Backend', n: 'Pick one per project', c: [['laravel', 'Laravel'], ['express', 'Express'], ['fastapi', 'FastAPI'], ['spring', 'Spring Boot'], ['dotnet', 'ASP.NET Core'], ['go', 'Go'], ['rust', 'Rust']] },
    { t: 'Database', n: 'One isolated database per tatemono', c: [['sqlite', 'SQLite'], ['postgres', 'PostgreSQL']] },
  ]
  const capabilities = [
    { t: 'Browser extensions', d: 'Generate WXT-powered Chrome and Firefox Manifest V3 extensions, including popup, side panel, pages, content scripts, background, commands, menus, network rules and translations, with an optional backend.', f: 'PLUFFY_RUN_GUIDE.md', c: [['wxt', 'WXT'], ['react', 'React'], ['vite', 'Vite']] },
    { t: 'Framework-native web pages', d: 'Generate Vue, Nuxt, Svelte, SvelteKit and Angular pages in their own syntax, alongside Vue with Inertia.', f: 'PLUFFY_RUN_GUIDE.md', c: [['vue', 'Vue'], ['nuxt', 'Nuxt'], ['svelte', 'Svelte'], ['angular', 'Angular']] },
    { t: 'Native mobile', d: 'Export Android and iOS projects, including Flutter (Dart) and Jetpack Compose (Kotlin) targets. Flutter and Android builds are generated but not yet verified.', f: 'PLUFFY_RUN_GUIDE.md', c: [['android', 'Android'], ['kotlin', 'Jetpack Compose']] },
    { t: 'Native desktop', d: 'Export Flutter desktop, Compose Desktop for Windows, macOS and Linux, and SwiftUI for macOS. Flutter and Compose builds are not yet verified.', f: 'PLUFFY_RUN_GUIDE.md', c: [['jetpack', 'Compose Desktop'], ['swift', 'SwiftUI']] },
    { t: 'Packages', d: 'Build and verify libraries, CLIs, components, SDKs, types, validators and OpenAPI specs for npm, GitHub Packages, JSR, PyPI, Rust, Go, Java, .NET and PHP.', f: 'PLUFFY_RUN_GUIDE.md', c: [['npm', 'npm'], ['pypi', 'PyPI'], ['rust', 'crates.io'], ['go', 'Go modules'], ['maven', 'Maven Central'], ['nuget', 'NuGet'], ['packagist', 'Packagist']] },
    { t: 'Terminal apps', d: 'Generate TypeScript CLIs and Ink terminal UIs, plus Python command-line programs with Click. Python terminal UIs, games and release files are still in progress.', f: 'PLUFFY_RUN_GUIDE.md', c: [['ts', 'TypeScript + Ink'], ['python', 'Python + Click']] },
    { t: 'Operating systems', d: 'Generate x86_64 Rust kernels with memory, interrupts, scheduling, userland, filesystems and an interactive shell, plus bare aarch64 and riscv64 kernels. Other OS phases remain in progress.', f: 'PLUFFY_RUN_GUIDE.md', c: [['rust', 'Rust'], ['linux', 'Linux']] },
  ]
  const scenes = [
    { id: 'a', h: 'Build the file one block at a time.', caps: ['Open Add block from any tatemono.', 'Search the list. Every block has a plain description.', 'Pick crud: a table and its API in one step.', 'Two blocks land in your file, ready to fill in.'] },
    { id: 'b', h: 'Swap the stack. The file stays put.', caps: ['One command switches the web stack.', 'Another switches the backend.', 'Check what is active. core.tsx never changed.'] },
    { id: 'c', h: 'Take it with you when it is done.', caps: ['Export opens from the editor.', 'Tick Docker for web exports.', 'Tick OpenAPI docs for Postman and Swagger.', 'Run writes a standalone project you can take anywhere.'] },
  ]
  const sceneWin = (id: string) => id === 'a'
    ? <Frame active="new" modal={<AddBlockDialog />}><EditorView stat extra /></Frame>
    : id === 'b'
      ? <Frame active="new" dock={<TermStack />}><EditorView stat /></Frame>
      : <Frame active="new" modal={<ExportDialog />} dock={<TermExport />}><EditorView stat /></Frame>

  return (
    <div ref={pageRef} className="pf-root">
      <div className="pf-wrap">
        <div className="pf-pill" ref={pillRef}>
          <div className="pf-pill-bar">
            <a className="pf-pill-brand" href="#top" onClick={() => setMenu(false)}><Mark />Pluffy</a>
            <button type="button" className="pf-pill-btn" aria-label={menu ? 'Close menu' : 'Open menu'} aria-expanded={menu} aria-controls="pf-menu" onClick={() => setMenu((m) => !m)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></g></svg>
            </button>
          </div>
          {menu && (
            <nav className="pf-menu" id="pf-menu" aria-label="Main">
              {NAV.map((n) => <a key={n[0]} href={n[0]} onClick={() => setMenu(false)}>{n[1]}</a>)}
              <a href={REPO_URL} target="_blank" rel="noreferrer">Source on GitHub<ArrowUpRight /></a>
              <a className="pri" href="#download" onClick={() => setMenu(false)}>Get Studio<Download /></a>
            </nav>
          )}
        </div>

        <section className="pf-hero" id="top">
          <h1 className="pf-h1"><span>Where one idea</span>{' '}<span>becomes your</span>{' '}<span>universe.</span></h1>
          <p className="pf-muted">Pluffy turns one core.tsx, called a tatemono, into a database, a backend, web pages, mobile screens and a desktop shell. Studio is where you write it.</p>
          <div className="pf-cta">
            <div className="pf-cta-row">
              <a className="pf-btn pf-primary" href={DOWNLOAD_URL} onClick={() => { copyClone('Download started. Clone command copied too.') }}><Download />Download for Windows</a>
              <button type="button" className="pf-btn pf-ghost" onClick={() => copyClone('Clone command copied. Paste it in a terminal.')}><Copy />Copy clone command</button>
            </div>
            <p className="pf-fine">v1.1.0 Windows x64 installer.</p>
          </div>
          <div className="pf-hero-meta"><span className="pf-hero-year">&copy;2026</span><span className="pf-hero-tag">/One core.tsx, every platform</span></div>
          <div className="pf-stage" id="hero-win">
            <Frame dock={<TermHero />}><HomeView /><EditorView /></Frame>
          </div>
        </section>
      </div>

      <section className="pf-scene pf-scene-r" id="scene-r">
        <div className="pf-wrap pf-sc-stick">
          <div className="pf-intro">
            <h2 className="pf-h2">Here is a whole app, in one file.</h2>
            <p className="pf-intro-p">{INTRO.split(' ').map((w, i) => <span className="pf-w" key={i}>{w}{' '}</span>)}</p>
          </div>
          <div className="pf-rc-wrap">
          <div className="pf-rc">
            <div className="pf-card pf-rc-code" aria-label="The opening lines and block list of the Kairo tatemono">
              <div className="pf-rc-bar">tatemonos/kairo/core.tsx, 2,298 lines</div>
              <div>
                {REAL.map((r, i) => (
                  <div className={'pf-rl' + (i > 5 ? ' x' : '')} key={i}><u>{r[0]}</u>{r[1].map((p, j) => <span key={j} className={p[0]}>{p[1]}</span>)}</div>
                ))}
              </div>
              <div className="pf-rc-blocks">
                {BLOCKS.map((b) => <div className="pf-rc-blk" key={String(b[0])}><i style={{ background: String(b[2]) }} /><b>{b[0]}</b><em>{b[1]}</em></div>)}
              </div>
            </div>
            <figure className="pf-card pf-rc-shot">
              <div className="pf-rc-img"><img src={IMG_BASE + 'built-kairo.webp'} alt="The Kairo site, built from that file" /><div className="pf-rc-cover" /></div>
            </figure>
          </div>
          </div>
        </div>
      </section>

      {scenes.map((s, n) => (
        <React.Fragment key={s.id}>
          <section className="pf-scene" id={'scene-' + s.id}>
            <div className="pf-wrap pf-sc-stick">
              <div className="pf-sc-head">
                <h2 className="pf-h2">{s.h}</h2>
                <p className="pf-cs">{s.caps.map((c, i) => <span key={c} className={i === 0 ? 'on' : ''}>{c}</span>)}</p>
              </div>
              <div className="pf-stage">{sceneWin(s.id)}</div>
            </div>
          </section>

          {n === 0 && (
            <section className="pf-wrap pf-section" id="platforms">
              <div className="pf-sec-row">
                <div className="pf-sec-head">
                  <h2 className="pf-h2">One tatemono, every place it runs.</h2>
                  <p className="pf-muted">Pick a stack and the same file runs on it. Some backends are further along than others, and the repo keeps a checklist of the gaps.</p>
                </div>
                <a className="pf-vlink" href={PLAN('Documentation/Backend-Feature-Parity.md')} target="_blank" rel="noreferrer">Backend feature reference<i><ArrowUpRight /></i></a>
              </div>
              <div className="pf-card pf-plat">
                {platforms.map((p) => (
                  <div className="pf-plat-row" key={p.t}>
                    <div><h3>{p.t}</h3><p>{p.n}</p></div>
                    <div className="pf-chips">{p.c.map((c) => <Chip key={c[0] + c[1]} id={c[0]} label={c[1]} />)}</div>
                  </div>
                ))}
              </div>
              <div className="pf-capability-grid">
                <div className="pf-cap-intro">
                  <h3 className="pf-h2">More than app stacks.</h3>
                  <p className="pf-muted">Extensions, native projects, packages, terminal programs and kernels grow from the same Tatemono source.</p>
                </div>
                <div className="pf-capability-list">
                  {capabilities.map((c) => (
                    <article className="pf-card pf-capability" key={c.t}>
                      <h3 className="pf-h3">{c.t}</h3>
                      <p>{c.d}</p>
                      <div className="pf-capability-foot">
                        <div className="pf-chips">{c.c.map((chip) => <Chip key={chip[0] + chip[1]} id={chip[0]} label={chip[1]} />)}</div>
                        <a className="pf-link" href={PLAN(c.f)} target="_blank" rel="noreferrer">Run guide<ArrowUpRight /></a>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            </section>
          )}

          {n === 2 && (
            <section className="pf-wrap pf-section" id="pair">
              <div className="pf-pair">
                <div className="pf-pair-l">
                  <h2 className="pf-h2">Pair your phone. Run it from across the room.</h2>
                  <p className="pf-muted">Your laptop keeps the engine and files. Pair Pluffy Mobile to run commands, chat with Hana, browse tatemonos and edit from your phone.</p>
                  <ol className="pf-pair-steps">
                    <li><span className="pf-n">1</span><span>On the laptop, run <code>node mizumi.js bridge</code>. It prints an address and a 6 digit PIN.</span></li>
                    <li><span className="pf-n">2</span><span>Type the address and the PIN into the app. The PIN works once and expires after 10 minutes.</span></li>
                    <li><span className="pf-n">3</span><span>Start commands from the phone. Output streams back as it runs, and Stop works.</span></li>
                  </ol>
                  <PairTerm />
                  <p className="pf-fine">The link is plain HTTP, so stay on your own Wi-Fi or a private network such as Tailscale.</p>
                  <a className="pf-link" href={REPO_URL + '/tree/main/PluffyStudio/mobile'} target="_blank" rel="noreferrer">How to build the app<ArrowUpRight /></a>
                </div>
                <div className="pf-pstage" id="pair-phone"><PairPhone /></div>
              </div>
            </section>
          )}
        </React.Fragment>
      ))}

      <section className="pf-built pf-wrap" id="built" aria-label="Apps built with Pluffy">
        <div className="pf-grid">
          <figure className="pf-card pf-fig"><img src={IMG_BASE + 'built-kotoba.webp'} alt="Kotoba homepage, built with Pluffy" loading="lazy" /></figure>
          <figure className="pf-card pf-fig"><img src={IMG_BASE + 'built-kairo.webp'} alt="Kairo homepage, built with Pluffy" loading="lazy" /></figure>
          <figure className="pf-card pf-fig"><img src={IMG_BASE + 'built-rubik.webp'} alt="Rubik Solver, built with Pluffy" loading="lazy" /></figure>
        </div>
      </section>

      <section className="pf-wrap" id="download">
        <div className="pf-card pf-get">
          <div>
            <h2 className="pf-h2">Get Pluffy Studio</h2>
            <ol className="pf-get-steps">
              <li><span className="pf-n">1</span><span>Download the v1.1.0 Windows installer.</span></li>
              <li><span className="pf-n">2</span><span>Run the setup file and follow the installation prompts.</span></li>
              <li><span className="pf-n">3</span><span>Launch Pluffy Studio from the installed app shortcut.</span></li>
            </ol>
            <div className="pf-cta-row" style={{ justifyContent: 'flex-start' }}>
              <a className="pf-btn pf-primary" href={DOWNLOAD_URL} onClick={() => { copyClone('Download started. Clone command copied too.') }}><Download />Download for Windows</a>
              <a className="pf-link" style={{ alignSelf: 'center' }} href={RELEASE_URL} target="_blank" rel="noreferrer">Release v1.1.0 notes<ArrowUpRight /></a>
            </div>
          </div>
          <div>
            <p className="pf-muted" style={{ marginBottom: 12 }}>On Mac or Linux, run it from source:</p>
            <div className="pf-code"><div>{CLONE_CMD}</div><div>cd Pluffy/PluffyStudio/gui</div><div>npm install</div><div>npm start</div></div>
            <div className="pf-cta-row" style={{ justifyContent: 'flex-start', marginTop: 16 }}>
              <button type="button" className="pf-btn pf-ghost" onClick={() => copyClone('Clone command copied. Paste it in a terminal.')}><Copy />Copy clone command</button>
            </div>
            <p className="pf-fine" style={{ marginTop: 12 }}>The Windows build is not code signed yet.</p>
          </div>
        </div>
      </section>

      <footer className="pf-wrap pf-foot">
        <span>Pluffy by Mizumi.</span>
        <nav aria-label="Footer"><a className="pf-link" href={REPO_URL} target="_blank" rel="noreferrer">GitHub</a><a className="pf-link" href={RELEASE_URL} target="_blank" rel="noreferrer">Releases</a><a className="pf-link" href={PLAN('PLUFF_GUIDELINES_v14.md')} target="_blank" rel="noreferrer">Language guide</a></nav>
      </footer>

      <div className={'pf-toast' + (toast ? ' on' : '')} role="status" aria-live="polite">{toast}</div>
    </div>
  )
}

// Wrapper for animation + layout
const ArkzenPage_PluffyShowcase_Index = () => {
  const pageRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!pageRef.current) return
    // Animations are managed by the page or not defined
  }, [])

  return (
    <GuestLayout>
      <motion.div
        ref={pageRef}
        variants={pageVariants}
        initial="initial"
        animate="animate"
        exit="exit"
      >
        <IndexPage />
      </motion.div>
    </GuestLayout>
  )
}

export default ArkzenPage_PluffyShowcase_Index

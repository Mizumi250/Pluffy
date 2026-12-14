/* @arkzen:meta
name: ext-nihongo-sprint
version: 1.0.0
description: Japanese from zero toward JLPT N1, built into your browsing
auth: false
*/

/* @arkzen:ext:project
name: Nihongo Sprint
description: Study Japanese before the internet opens, with words that sneak into every page
targets: [chrome]
minimum_chrome_version: "116"
permissions: [storage, unlimitedStorage, downloads, notifications]
icons:
  16: assets/icon-16.png
  32: assets/icon-32.png
  48: assets/icon-48.png
  128: assets/icon-128.png
action:
  default_title: Nihongo Sprint
*/

/* @arkzen:ext:script:kana */
// Kana tables and romaji conversion.
const ROWS: Array<[string, string]> = [
  ['a i u e o', 'あいうえお'], ['ka ki ku ke ko', 'かきくけこ'], ['sa shi su se so', 'さしすせそ'],
  ['ta chi tsu te to', 'たちつてと'], ['na ni nu ne no', 'なにぬねの'], ['ha hi fu he ho', 'はひふへほ'],
  ['ma mi mu me mo', 'まみむめも'], ['ya yu yo', 'やゆよ'], ['ra ri ru re ro', 'らりるれろ'], ['wa wo n', 'わをん'],
  ['ga gi gu ge go', 'がぎぐげご'], ['za ji zu ze zo', 'ざじずぜぞ'], ['da di du de do', 'だぢづでど'],
  ['ba bi bu be bo', 'ばびぶべぼ'], ['pa pi pu pe po', 'ぱぴぷぺぽ'],
]
const COMBO_HEADS: Array<[string, string]> = [
  ['ky', 'き'], ['sh', 'し'], ['ch', 'ち'], ['ny', 'に'], ['hy', 'ひ'], ['my', 'み'], ['ry', 'り'],
  ['gy', 'ぎ'], ['j', 'じ'], ['by', 'び'], ['py', 'ぴ'],
]

export interface Kana { kana: string; romaji: string }

export const toKatakana = (s: string) => s.replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60))
export const toHiragana = (s: string) => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60))

export const HIRAGANA: Kana[] = [
  ...ROWS.flatMap(([r, k]) => r.split(' ').map((romaji, i) => ({ kana: k[i] as string, romaji }))),
  ...COMBO_HEADS.flatMap(([head, k]) => ['a', 'u', 'o'].map((v, i) => ({ kana: k + 'ゃゅょ'[i], romaji: head + v }))),
]
export const KATAKANA: Kana[] = HIRAGANA.map(k => ({ kana: toKatakana(k.kana), romaji: k.romaji }))

const TABLE = new Map<string, string>(HIRAGANA.map(k => [k.romaji, k.kana]))
const EXTRA: Record<string, string> = {
  si: 'し', ti: 'ち', tu: 'つ', hu: 'ふ', zi: 'じ', sya: 'しゃ', syu: 'しゅ', syo: 'しょ', tya: 'ちゃ', tyu: 'ちゅ', tyo: 'ちょ',
  zya: 'じゃ', zyu: 'じゅ', zyo: 'じょ', fa: 'ふぁ', fi: 'ふぃ', fe: 'ふぇ', fo: 'ふぉ', va: 'ゔぁ', vu: 'ゔ',
  she: 'しぇ', che: 'ちぇ', je: 'じぇ', thi: 'てぃ', dhi: 'でぃ', wi: 'うぃ', we: 'うぇ', nn: 'ん', '-': 'ー',
}
for (const [r, k] of Object.entries(EXTRA)) TABLE.set(r, k)

export function romajiToHiragana(input: string): string {
  const s = input.toLowerCase().replace(/\s+/g, '')
  let out = ''
  for (let i = 0; i < s.length;) {
    const c = s[i] as string
    if (c === 'n' && s[i + 1] === 'n' && /[aiueoy]/.test(s[i + 2] ?? '')) { out += 'ん'; i += 1; continue }
    if (/[bcdfghjkmpqrstvwz]/.test(c) && s[i + 1] === c) { out += 'っ'; i += 1; continue }
    let hit = false
    for (const len of [3, 2, 1]) {
      const kana = TABLE.get(s.slice(i, i + len))
      if (kana) { out += kana; i += len; hit = true; break }
    }
    if (!hit) { out += c; i += 1 }
  }
  return out
}

export function kanaToRomaji(kana: string): string {
  const s = toHiragana(kana)
  const rev = new Map(HIRAGANA.map(k => [k.kana, k.romaji]))
  let out = ''
  for (let i = 0; i < s.length;) {
    const two = rev.get(s.slice(i, i + 2))
    if (two && s.slice(i, i + 2).length === 2) { out += two; i += 2; continue }
    const c = s[i] as string
    if (c === 'っ') { const next = rev.get(s.slice(i + 1, i + 3)) ?? rev.get(s[i + 1] ?? ''); out += next ? next[0] : ''; i++; continue }
    if (c === 'ー') { out += out.slice(-1); i++; continue }
    out += rev.get(c) ?? c
    i++
  }
  return out
}

/** Compares readings the forgiving way: katakana equals hiragana, and a long mark equals the repeated vowel. */
export function sameReading(typed: string, reading: string): boolean {
  const norm = (s: string) => {
    let h = toHiragana(s).replace(/[\s~〜～・()（）]/g, '')
    h = h.replace(/(.)ー/g, (_m, p: string) => {
      const v = kanaToRomaji(p).slice(-1)
      return p + (({ a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お' } as Record<string, string>)[v] ?? '')
    })
    return h
  }
  const want = reading.split(/[;、,／/]/).map(x => norm(x.trim())).filter(Boolean)
  return want.includes(norm(typed)) || want.includes(norm(romajiToHiragana(typed)))
}
/* @arkzen:ext:script:kana:end */

/* @arkzen:ext:script:sentences */
// Hand-written beginner sentences, verbs and particles for the drills.
export interface Sentence { en: string; tiles: string[] }
const s = (en: string, jp: string): Sentence => ({ en, tiles: jp.split(' ') })
export const SENTENCES: Sentence[] = [
  s('I am a student.', 'わたし は がくせい です'),
  s('This is a book.', 'これ は ほん です'),
  s('I drink water.', 'みず を のみます'),
  s('I eat sushi.', 'すし を たべます'),
  s('I go to school.', 'がっこう に いきます'),
  s('I study Japanese at home.', 'いえ で にほんご を べんきょうします'),
  s('The cat is under the chair.', 'ねこ は いす の した に います'),
  s('There is a book on the desk.', 'つくえ の うえ に ほん が あります'),
  s('I got up at seven.', 'しちじ に おきました'),
  s('Yesterday I watched a movie.', 'きのう えいが を みました'),
  s('Tomorrow I will meet my friend.', 'あした ともだち に あいます'),
  s('This ramen is delicious.', 'この ラーメン は おいしい です'),
  s('I do not drink coffee.', 'コーヒー は のみません'),
  s('Where is the station?', 'えき は どこ です か'),
  s('How much is this?', 'これ は いくら です か'),
  s('I like dogs.', 'いぬ が すき です'),
  s('I went to Japan last year.', 'きょねん にほん に いきました'),
  s('Please wait a moment.', 'ちょっと まって ください'),
  s('I am reading a newspaper now.', 'いま しんぶん を よんでいます'),
  s('I want to go to Kyoto.', 'きょうと に いきたい です'),
  s('It was hot today.', 'きょう は あつかった です'),
  s('I came by train.', 'でんしゃ で きました'),
  s('I bought bread and milk.', 'パン と ぎゅうにゅう を かいました'),
  s('I listen to music in my room.', 'へや で おんがく を ききます'),
]

/** dictionary form, meaning, polite, past polite, negative, te form */
export const VERBS: string[][] = [
  ['たべる', 'eat', 'たべます', 'たべました', 'たべない', 'たべて'],
  ['のむ', 'drink', 'のみます', 'のみました', 'のまない', 'のんで'],
  ['いく', 'go', 'いきます', 'いきました', 'いかない', 'いって'],
  ['みる', 'see', 'みます', 'みました', 'みない', 'みて'],
  ['する', 'do', 'します', 'しました', 'しない', 'して'],
  ['くる', 'come', 'きます', 'きました', 'こない', 'きて'],
  ['かく', 'write', 'かきます', 'かきました', 'かかない', 'かいて'],
  ['よむ', 'read', 'よみます', 'よみました', 'よまない', 'よんで'],
  ['はなす', 'speak', 'はなします', 'はなしました', 'はなさない', 'はなして'],
  ['かう', 'buy', 'かいます', 'かいました', 'かわない', 'かって'],
  ['まつ', 'wait', 'まちます', 'まちました', 'またない', 'まって'],
  ['ねる', 'sleep', 'ねます', 'ねました', 'ねない', 'ねて'],
  ['およぐ', 'swim', 'およぎます', 'およぎました', 'およがない', 'およいで'],
]
export const VERB_FORMS = ['polite (masu)', 'polite past (mashita)', 'negative (nai)', 'te form']
export const PARTICLES = ['を', 'に', 'で', 'の', 'と', 'か']
/* @arkzen:ext:script:sentences:end */

/* @arkzen:ext:script:deck */
// Loads the bundled word and kanji lists and lays them out in study order.
import { browser } from 'wxt/browser'
import { HIRAGANA, KATAKANA } from '@ext/kana'

export interface Item {
  id: string
  type: 'kana' | 'word' | 'kanji'
  level: number          // 5 (N5) to 1 (N1), kana are 6
  front: string          // what is written
  reading: string        // kana reading (romaji for a kana card)
  meaning: string
  on?: string
  kun?: string
  strokes?: number
}

export interface Deck { order: Item[]; byId: Map<string, Item> }

let cache: Promise<Deck> | null = null

async function text(path: string): Promise<string> {
  const url = browser.runtime.getURL(path as Parameters<typeof browser.runtime.getURL>[0])
  return (await fetch(url)).text()
}

async function build(): Promise<Deck> {
  const rows = (t: string) => t.split('\n').filter(l => l && !l.startsWith('#')).map(l => l.split('\t'))
  const [w, k] = await Promise.all([text('/data/words.tsv'), text('/data/kanji.tsv')])
  const words: Item[] = rows(w).map(([level, front, reading, meaning]) => ({
    id: `w:${front}|${reading}`, type: 'word', level: Number(level), front: front!, reading: reading!, meaning: meaning!,
  }))
  const kanji: Item[] = rows(k).map(([level, front, on, kun, meaning, strokes]) => ({
    id: `j:${front}`, type: 'kanji', level: Number(level), front: front!, reading: (kun || on || '').split('、')[0]!.replace(/[.\-]/g, ''),
    meaning: meaning!, on: on!, kun: kun!, strokes: Number(strokes),
  }))
  const kana: Item[] = [...HIRAGANA, ...KATAKANA].map(x => ({ id: `k:${x.kana}`, type: 'kana', level: 6, front: x.kana, reading: x.romaji, meaning: x.romaji }))

  // kana first, then each JLPT level with kanji spread evenly between the words
  const order: Item[] = [...kana]
  for (const level of [5, 4, 3, 2, 1]) {
    const lw = words.filter(x => x.level === level).sort((a, b) => a.reading.length - b.reading.length)
    const lk = kanji.filter(x => x.level === level)
    const step = Math.max(1, Math.round(lw.length / Math.max(1, lk.length)))
    let j = 0
    lw.forEach((word, i) => {
      order.push(word)
      if (i % step === step - 1 && j < lk.length) order.push(lk[j++]!)
    })
    order.push(...lk.slice(j))
  }
  return { order, byId: new Map(order.map(i => [i.id, i])) }
}

export function loadDeck(): Promise<Deck> {
  cache ??= build()
  return cache
}
/* @arkzen:ext:script:deck:end */

/* @arkzen:ext:script:core */
// State, spaced repetition, points, pause and lock rules.
import { browser } from 'wxt/browser'
import type { Deck, Item } from '@ext/deck'

export interface Card { iv: number; due: number; ease: number; reps: number; lapses: number }
export interface Day { correct: number; wrong: number; fresh: number; seconds: number; bonus?: boolean }
export interface Settings {
  goal: number; newPerDay: number; lockOn: boolean; sites: string[]; swapOn: boolean; swapMax: number
  quizEvery: number; romaji: 'auto' | 'on' | 'off'; immersionMin: number; immersionAt: string; autoBackup: boolean
}
export interface State {
  v: 1
  startedAt: number
  settings: Settings
  cards: Record<string, Card>
  days: Record<string, Day>
  points: number
  pauseUntil: number
  immersionUntil: number
  immersionDay: string
  timer: { endsAt: number; mode: 'focus' | 'break' } | null
  lastMicro: number
  lastBackup: number
  emergencyAt: number
}

export const MIN = 60_000
export const DAY = 86_400_000

export const DEFAULTS: Settings = {
  goal: 100, newPerDay: 30, lockOn: true,
  sites: ['youtube.com', 'facebook.com', 'instagram.com', 'tiktok.com', 'reddit.com', 'x.com'],
  swapOn: true, swapMax: 40, quizEvery: 10, romaji: 'auto', immersionMin: 20, immersionAt: '', autoBackup: true,
}

export function fresh(now = Date.now()): State {
  return {
    v: 1, startedAt: now, settings: { ...DEFAULTS }, cards: {}, days: {}, points: 0, pauseUntil: 0,
    immersionUntil: 0, immersionDay: '', timer: null, lastMicro: now, lastBackup: now, emergencyAt: 0,
  }
}

export function repair(raw: unknown): State {
  const base = fresh()
  if (!raw || typeof raw !== 'object') return base
  const s = raw as Partial<State>
  return { ...base, ...s, settings: { ...base.settings, ...(s.settings ?? {}) }, cards: s.cards ?? {}, days: s.days ?? {} } as State
}

export async function load(): Promise<State> {
  const got = await browser.storage.local.get('state')
  return repair(got.state)
}
export const save = (s: State) => browser.storage.local.set({ state: s })

export function watch(cb: (s: State) => void): () => void {
  const fn = (changes: Record<string, { newValue?: unknown }>, area: string) => {
    if (area === 'local' && changes.state) cb(repair(changes.state.newValue))
  }
  browser.storage.onChanged.addListener(fn)
  return () => browser.storage.onChanged.removeListener(fn)
}

export function dayKey(t = Date.now()): string {
  const d = new Date(t)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export const today = (s: State, now = Date.now()): Day => s.days[dayKey(now)] ?? { correct: 0, wrong: 0, fresh: 0, seconds: 0 }
export const paused = (s: State, now = Date.now()) => s.pauseUntil > now
export const immersed = (s: State, now = Date.now()) => s.immersionUntil > now && !paused(s, now)
export const goalMet = (s: State, now = Date.now()) => today(s, now).correct >= s.settings.goal

export function siteListed(s: State, host: string): boolean {
  return s.settings.sites.some(x => x && (host === x || host.endsWith(`.${x}`)))
}
export const locked = (s: State, host: string, now = Date.now()) =>
  s.settings.lockOn && !paused(s, now) && !goalMet(s, now) && siteListed(s, host)

/** Days in a row with the goal met. Today does not break the streak while it is still running. */
export function streak(s: State, now = Date.now()): number {
  let n = goalMet(s, now) ? 1 : 0
  for (let i = 1; ; i++) {
    const d = s.days[dayKey(now - i * DAY)]
    if (!d || d.correct < s.settings.goal) return n
    n++
  }
}

export function answer(s: State, id: string, ok: boolean, typed: boolean, ms: number, now = Date.now()): void {
  const key = dayKey(now)
  const day = (s.days[key] ??= { correct: 0, wrong: 0, fresh: 0, seconds: 0 })
  day.seconds += Math.min(60, Math.max(1, Math.round(ms / 1000)))
  if (id.startsWith('x:')) {           // drills without a card: sentences, particles, verbs
    if (ok) { day.correct++; s.points += typed ? 2 : 1 } else day.wrong++
  } else {
    let c = s.cards[id]
    if (!c) { c = s.cards[id] = { iv: 0, due: now, ease: 2.3, reps: 0, lapses: 0 }; day.fresh++ }
    if (ok) {
      const early = c.due > now && c.iv >= 1          // reviewing ahead does not stretch the interval
      if (!early) {
        c.iv = c.iv === 0 ? (c.reps === 0 ? 10 / 1440 : 1) : c.iv < 1 ? 1 : Math.min(365, c.iv * c.ease)
        c.due = now + c.iv * DAY
      }
      c.reps++
      day.correct++
      s.points += typed ? 2 : 1
    } else {
      c.iv = 0; c.due = now + MIN; c.ease = Math.max(1.3, c.ease - 0.2); c.lapses++
      day.wrong++
    }
  }
  if (!day.bonus && day.correct >= s.settings.goal) { day.bonus = true; s.points += 50 }
}

/** Looking a swapped word up means it is not known yet, so it comes back soon. */
export function peek(s: State, id: string, now = Date.now()): void {
  const c = s.cards[id]
  if (c && c.due > now + 10 * MIN) c.due = now + 10 * MIN
}

export function nextItem(s: State, deck: Deck, avoid = '', now = Date.now()): Item {
  let due: [string, Card] | undefined
  let soon: [string, Card] | undefined
  for (const e of Object.entries(s.cards)) {
    if (e[0] === avoid || !deck.byId.has(e[0])) continue
    if (e[1].due <= now && (!due || e[1].due < due[1].due)) due = e
    if (!soon || e[1].due < soon[1].due) soon = e
  }
  if (due) return deck.byId.get(due[0])!
  const next = deck.order.find(i => !s.cards[i.id] && i.id !== avoid)
  if (next && today(s, now).fresh < s.settings.newPerDay) return next
  return (soon && deck.byId.get(soon[0])) || next || deck.order[0]!
}

export const PAUSES = [
  { id: '30m', label: '30 minutes', cost: 40 },
  { id: '1h', label: '1 hour', cost: 70 },
  { id: 'tomorrow', label: 'Until 6 AM', cost: 250 },
] as const

export function buyPause(s: State, id: string, now = Date.now()): string {
  const p = PAUSES.find(x => x.id === id)
  if (!p) return 'Unknown pause.'
  if (s.points < p.cost) return `You need ${p.cost - s.points} more points.`
  let until = now + (id === '30m' ? 30 : 60) * MIN
  if (id === 'tomorrow') {
    const d = new Date(now)
    if (d.getHours() >= 6) d.setDate(d.getDate() + 1)
    d.setHours(6, 0, 0, 0)
    until = d.getTime()
  }
  s.points -= p.cost
  s.pauseUntil = Math.max(until, s.pauseUntil)
  s.immersionUntil = 0
  return ''
}

/** One free 10 minute unlock every 7 days. */
export function emergency(s: State, now = Date.now()): string {
  if (now - s.emergencyAt < 7 * DAY) return `Used already. Next one in ${Math.ceil((s.emergencyAt + 7 * DAY - now) / DAY)} days.`
  s.emergencyAt = now
  s.pauseUntil = Math.max(s.pauseUntil, now + 10 * MIN)
  return ''
}

/** While today's goal is open, rules can get stricter but not looser. */
export function changeSettings(s: State, next: Partial<Settings>, now = Date.now()): string {
  const cur = s.settings
  if (!goalMet(s, now) && !paused(s, now)) {
    const looser =
      (next.lockOn === false && cur.lockOn) ||
      (next.sites !== undefined && cur.sites.some(x => !next.sites!.includes(x))) ||
      (next.goal !== undefined && next.goal < cur.goal)
    if (looser) return 'Finish today or buy a pause before loosening the rules.'
  }
  s.settings = { ...cur, ...next }
  return ''
}

export interface Question { id: string; label: string; prompt: string; hint: string; options: string[]; answer: string; typed: boolean; speak: string }

export function shuffle<T>(list: T[]): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!] }
  return a
}

export const firstMeaning = (m: string) => m.split(/[;,]/)[0]!.trim()

export function question(s: State, deck: Deck, item: Item, mode: 'mixed' | 'listen' | 'type' = 'mixed'): Question {
  const card = s.cards[item.id]
  const reps = card?.reps ?? 0
  const pool = deck.order.filter(i => i.type === item.type && i.level === item.level && i.id !== item.id
    && (item.type !== 'kana' || (i.front.charCodeAt(0) < 0x30a0) === (item.front.charCodeAt(0) < 0x30a0)))
  const pick = (get: (i: Item) => string, right: string) => {
    const wrong = new Set<string>()
    for (const i of shuffle(pool)) { if (wrong.size === 3) break; const v = get(i); if (v && v !== right) wrong.add(v) }
    return shuffle([right, ...wrong])
  }
  const kanaKnown = Object.keys(s.cards).filter(id => id.startsWith('k:')).length
  const showRomaji = s.settings.romaji === 'on' || (s.settings.romaji === 'auto' && (item.type === 'kana' ? reps === 0 : kanaKnown < 60))
  const q: Question = { id: item.id, label: '', prompt: item.front, hint: '', options: [], answer: '', typed: false, speak: item.type === 'kana' ? item.front : item.reading }

  if (item.type === 'kana') {
    q.typed = mode === 'type' || (mode === 'mixed' && reps >= 3)
    if (mode === 'listen') { q.label = 'Which kana did you hear?'; q.prompt = ''; q.answer = item.front; q.options = pick(i => i.front, item.front) }
    else { q.label = q.typed ? 'Type the reading' : 'How is this read?'; q.answer = item.reading; q.options = q.typed ? [] : pick(i => i.reading, item.reading); q.hint = showRomaji ? `It reads "${item.reading}"` : '' }
    return q
  }
  const meaning = firstMeaning(item.meaning)
  const reading = item.front !== item.reading && item.type === 'word' ? item.reading : ''
  if (mode === 'listen' && item.type === 'word') {
    return { ...q, label: 'What did you hear?', prompt: '', answer: meaning, options: pick(i => firstMeaning(i.meaning), meaning) }
  }
  if (mode === 'type' && item.reading) {
    return { ...q, label: 'Type how it is read (romaji turns into kana)', answer: item.reading, typed: true, hint: meaning }
  }
  if (reps >= 2 && reps % 3 === 2 && item.type === 'word') {
    return { ...q, label: 'Which one means this?', prompt: meaning, answer: item.front, options: pick(i => i.front, item.front), speak: '' }
  }
  if (reps >= 2 && reps % 3 === 0 && item.reading && item.front !== item.reading) {
    return { ...q, label: 'Which reading is right?', answer: item.reading, options: pick(i => i.reading, item.reading), hint: meaning, speak: '' }
  }
  return { ...q, label: item.type === 'kanji' ? 'What does this kanji mean?' : 'What does this word mean?', answer: meaning, options: pick(i => firstMeaning(i.meaning), meaning), hint: reading ? (showRomaji ? `${reading}` : reading) : '' }
}

export function stats(s: State, deck: Deck, now = Date.now()) {
  const learned = Object.keys(s.cards).filter(id => deck.byId.has(id)).length
  const due = Object.values(s.cards).filter(c => c.due <= now).length
  const elapsed = Math.floor((now - s.startedAt) / DAY)
  const left = deck.order.length - learned
  const need = Math.ceil(left / Math.max(1, 365 - elapsed))
  const recent = Array.from({ length: 7 }, (_, i) => s.days[dayKey(now - i * DAY)]?.fresh ?? 0)
  const pace = recent.reduce((a, b) => a + b, 0) / Math.min(7, elapsed + 1)
  const finish = pace > 0 ? new Date(now + (left / pace) * DAY) : null
  const next = deck.order.find(i => !s.cards[i.id])
  const stage = !next ? 'N1 complete' : next.type === 'kana' ? (next.front.charCodeAt(0) < 0x30a0 ? 'Hiragana' : 'Katakana') : `N${next.level}`
  return { learned, total: deck.order.length, due, need, pace, finish, stage }
}
/* @arkzen:ext:script:core:end */

/* @arkzen:ext:script:theme */
// One stylesheet for the dashboard and the popup: open sky, cloud-white sheets, a floating dock.
export const CSS = `
@import url('https://fonts.googleapis.com/css2?family=M+PLUS+Rounded+1c:wght@400;500;700;800&display=swap');
:root { --ink:#10233f; --mute:#47607f; --sheet:rgba(255,255,255,.86); --line:rgba(16,35,63,.12); --sky:#2f7fe0; --deep:#12509e; --sun:#ffd257; --leaf:#177a4c; --bad:#b4232c; }
* { box-sizing:border-box; }
body { margin:0; min-height:100vh; color:var(--ink); font:500 16px/1.5 'M PLUS Rounded 1c','Hiragino Maru Gothic ProN','Yu Gothic UI',sans-serif;
  background:radial-gradient(60% 30% at 18% 108%, #fff 0 60%, transparent 62%), radial-gradient(55% 26% at 66% 112%, #fff 0 60%, transparent 62%), radial-gradient(40% 24% at 98% 106%, #fff 0 60%, transparent 62%), linear-gradient(#3f8fe6, #8cc4f4 55%, #dff0ff) fixed; }
button, input, select, textarea { font:inherit; color:inherit; }
button { cursor:pointer; border:0; border-radius:14px; padding:10px 16px; min-height:44px; background:#e6f0fc; font-weight:700; }
button:hover:not(:disabled) { background:#d4e6fb; }
button:focus-visible, input:focus-visible, textarea:focus-visible, select:focus-visible { outline:3px solid var(--sun); outline-offset:2px; }
button:disabled { opacity:.55; cursor:default; }
button.main { background:var(--deep); color:#fff; }
button.main:hover:not(:disabled) { background:#0c3f80; }
input, textarea, select { border:2px solid var(--line); border-radius:12px; padding:9px 12px; background:#fff; max-width:100%; }
h1 { font-size:40px; line-height:1.15; margin:0; font-weight:800; color:#fff; }
h1 span { display:block; color:#d3e9ff; }
h2 { font-size:21px; margin:0 0 10px; font-weight:800; }
p { margin:6px 0; max-width:65ch; }
.mute { color:var(--mute); font-size:14px; }
.wrap { max-width:1060px; margin:0 auto; padding:40px 20px 120px; }
.grid { display:grid; grid-template-columns:repeat(12,1fr); gap:18px; margin-top:26px; align-items:start; }
.sheet { background:var(--sheet); border-radius:24px; padding:22px; grid-column:span 12; }
.w7 { grid-column:span 7; } .w5 { grid-column:span 5; }
@media (max-width:760px) { .w7,.w5 { grid-column:span 12; } h1 { font-size:30px; } }
.row { display:flex; gap:10px; flex-wrap:wrap; align-items:center; }
.bar { height:16px; border-radius:9px; background:#d8e8fb; overflow:hidden; }
.bar i { display:block; height:100%; background:var(--sun); transform-origin:left; }
.big { font-size:44px; font-weight:800; line-height:1; }
.prompt { font-size:clamp(34px,8vw,72px); text-align:center; font-weight:700; margin:14px 0 6px; overflow-wrap:anywhere; }
.opts { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:14px; }
.opts button { font-size:19px; min-height:58px; overflow-wrap:anywhere; }
.opts button.right { background:#c9efd9; color:var(--leaf); } .opts button.wrong { background:#fbd9db; color:var(--bad); }
.note { min-height:24px; font-weight:700; text-align:center; margin-top:10px; }
.kanagrid { display:grid; grid-template-columns:repeat(auto-fill,minmax(64px,1fr)); gap:6px; }
.cell { border-radius:12px; background:#eef5fd; text-align:center; padding:8px 2px; min-height:64px; }
.cell b { display:block; font-size:24px; } .cell.seen { background:#fff0bf; } .cell.strong { background:#c9efd9; }
.days { display:grid; grid-template-rows:repeat(7,12px); grid-auto-flow:column; grid-auto-columns:12px; gap:3px; overflow-x:auto; }
.days i { border-radius:3px; background:#d8e8fb; }
.dock { position:fixed; left:50%; bottom:18px; transform:translateX(-50%); display:flex; gap:4px; padding:6px; border-radius:22px; background:#12345f; z-index:5; }
.dock button { background:transparent; color:#dcebff; display:flex; gap:8px; align-items:center; white-space:nowrap; }
.dock button:hover:not(:disabled) { background:#1d4a85; }
.dock button[aria-current="page"], .dock button[aria-current="page"]:hover:not(:disabled) { background:#fff; color:var(--ink); }
@media (max-width:560px) { .dock span { display:none; } }
.pop { width:360px; padding:16px; } .pop .sheet { padding:14px; margin-bottom:10px; } .pop .big { font-size:32px; }
`
/* @arkzen:ext:script:theme:end */

/* @arkzen:ext:page:newtab
role: newtab
title: Nihongo Sprint
*/
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { browser } from 'wxt/browser'
import { ext } from '@/arkzen/runtime/ext'
import { CSS } from '@ext/theme'
import { HIRAGANA, KATAKANA, romajiToHiragana, sameReading, toKatakana } from '@ext/kana'
import { loadDeck, type Deck, type Item } from '@ext/deck'
import { SENTENCES, VERBS, VERB_FORMS, PARTICLES } from '@ext/sentences'
import * as C from '@ext/core'

const send = <T,>(type: string, payload?: unknown) => ext.messages.send<T>(type, payload)

function say(text: string) {
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'ja-JP'; u.rate = 0.85
  speechSynthesis.cancel(); speechSynthesis.speak(u)
}

const ICONS: Record<string, string> = {
  today: 'M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  practice: 'M4 4h11l5 5v11H4zM8 12h8M8 16h5',
  library: 'M4 4h6v16H4zM14 4h6v16h-6z',
  settings: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 4v6M8 14v6',
}
const Icon = ({ name }: { name: string }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[name]} /></svg>
)

/** One question. `onDone` is told whether it was answered correctly. */
function Ask({ q, onDone }: { q: C.Question; onDone: (ok: boolean, typed: boolean, ms: number) => void }) {
  const [picked, setPicked] = useState<string | null>(null)
  const [typed, setTyped] = useState('')
  const [result, setResult] = useState<boolean | null>(null)
  const started = useRef(Date.now())
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => { if (!q.prompt && q.speak) say(q.speak); return () => clearTimeout(timer.current) }, [q])

  function finish(ok: boolean) {
    setResult(ok)
    const ms = Date.now() - started.current
    // a wrong answer stays on screen longer, so the right one is read and guessing does not pay
    timer.current = setTimeout(() => onDone(ok, q.typed, ms), ok ? 450 : 2500)
  }
  const isKanaReply = q.typed && !/^[\x00-\x7f]*$/.test(q.answer)
  const check = () => {
    if (!typed.trim() || result !== null) return
    finish(isKanaReply ? sameReading(typed, q.answer) : typed.trim().toLowerCase() === q.answer || sameReading(typed, romajiToHiragana(q.answer)))
  }

  return (
    <div>
      <p className="mute">{q.label}</p>
      <div className="prompt" lang="ja">{q.prompt || <button onClick={() => say(q.speak)}>Play sound again</button>}</div>
      <p style={{ textAlign: 'center', margin: '0 auto' }} className="mute">{q.hint}{q.prompt && q.speak ? <> <button onClick={() => say(q.speak)}>Hear it</button></> : null}</p>
      {q.typed ? (
        <form onSubmit={e => { e.preventDefault(); check() }} style={{ textAlign: 'center', marginTop: 14 }}>
          <input autoFocus aria-label="Your answer" value={typed} onChange={e => setTyped(e.target.value)} autoComplete="off" />{' '}
          <button className="main" disabled={result !== null}>Check</button>
          {isKanaReply && <p className="mute" lang="ja" style={{ margin: '6px auto' }}>{romajiToHiragana(typed)}</p>}
        </form>
      ) : (
        <div className="opts">
          {q.options.map(o => (
            <button key={o} lang="ja" disabled={result !== null}
              className={picked === null ? '' : o === q.answer ? 'right' : o === picked ? 'wrong' : ''}
              onClick={() => { setPicked(o); finish(o === q.answer) }}>{o}</button>
          ))}
        </div>
      )}
      <div className="note" aria-live="polite" style={{ color: result ? 'var(--leaf)' : 'var(--bad)' }}>
        {result === null ? '' : result ? 'Correct' : `It is ${q.answer}`}
      </div>
    </div>
  )
}

function Review({ deck, mode }: { deck: Deck; mode: 'mixed' | 'listen' | 'type' }) {
  const [q, setQ] = useState<C.Question | null>(null)
  const [turn, setTurn] = useState(0)
  const next = useCallback(async (avoid: string) => {
    const s = await C.load()
    let item: Item = C.nextItem(s, deck, avoid)
    if (mode === 'listen' && item.type === 'kanji') item = C.nextItem(s, deck, item.id)
    setQ(C.question(s, deck, item, mode)); setTurn(t => t + 1)
  }, [deck, mode])
  useEffect(() => { void next('') }, [next])
  if (!q) return <p>Loading.</p>
  return <Ask key={turn} q={q} onDone={async (ok, typed, ms) => { await send('answer', { id: q.id, ok, typed, ms }); await next(ok ? q.id : '') }} />
}

function Sentences() {
  const [i, setI] = useState(() => Math.floor(Math.random() * SENTENCES.length))
  const one = SENTENCES[i]!
  const tiles = useMemo(() => C.shuffle(one.tiles.map((t, k) => ({ t, k }))), [one])
  const [used, setUsed] = useState<number[]>([])
  const built = used.map(k => one.tiles[k]!)
  const full = used.length === one.tiles.length
  const ok = full && built.join('') === one.tiles.join('')
  const next = async () => { await send('answer', { id: 'x:sentence', ok, typed: true, ms: 15000 }); setUsed([]); setI((i + 1) % SENTENCES.length) }
  return (
    <div>
      <p className="mute">Put the words in Japanese order</p>
      <p style={{ fontSize: 22 }}>{one.en}</p>
      <div className="row" lang="ja" style={{ minHeight: 54, fontSize: 24, borderBottom: '2px solid var(--line)' }}>
        {used.map(k => <button key={k} onClick={() => setUsed(used.filter(x => x !== k))}>{one.tiles[k]}</button>)}
      </div>
      <div className="row" lang="ja" style={{ marginTop: 12 }}>
        {tiles.filter(x => !used.includes(x.k)).map(x => <button key={x.k} onClick={() => setUsed([...used, x.k])}>{x.t}</button>)}
      </div>
      <div className="note" aria-live="polite">{full ? (ok ? 'Correct' : `Answer: ${one.tiles.join(' ')}`) : ''}</div>
      <div className="row">{full && <button className="main" onClick={next}>Next</button>}<button onClick={() => say(one.tiles.join(''))}>Hear the answer</button></div>
    </div>
  )
}

function particleQuestion(): C.Question {
  const fits = SENTENCES.filter(s => s.tiles.some(t => PARTICLES.includes(t)))
  const one = fits[Math.floor(Math.random() * fits.length)]!
  const at = C.shuffle(one.tiles.map((t, k) => (PARTICLES.includes(t) ? k : -1)).filter(k => k >= 0))[0]!
  const right = one.tiles[at]!
  return { id: 'x:particle', label: one.en, prompt: '', hint: one.tiles.map((t, k) => (k === at ? '＿' : t)).join(' '), answer: right, options: C.shuffle([right, ...C.shuffle(PARTICLES.filter(p => p !== right)).slice(0, 3)]), typed: false, speak: '' }
}
function verbQuestion(): C.Question {
  const v = VERBS[Math.floor(Math.random() * VERBS.length)]!
  const f = Math.floor(Math.random() * VERB_FORMS.length)
  const right = v[f + 2]!
  return { id: 'x:verb', label: `${v[1]}: give the ${VERB_FORMS[f]}`, prompt: v[0]!, hint: 'Type in romaji, it turns into kana', answer: right, options: [], typed: true, speak: v[0]! }
}
function Drill({ make }: { make: () => C.Question }) {
  const [q, setQ] = useState(make)
  const [turn, setTurn] = useState(0)
  return <Ask key={turn} q={q.prompt ? q : { ...q, prompt: q.hint, hint: '' }} onDone={async (ok, typed, ms) => { await send('answer', { id: q.id, ok, typed, ms }); setQ(make()); setTurn(turn + 1) }} />
}

function Mock({ deck, state }: { deck: Deck; state: C.State }) {
  const [run, setRun] = useState<{ list: C.Question[]; at: number; score: number; start: number; end: number } | null>(null)
  const seen = Object.keys(state.cards).filter(id => deck.byId.has(id))
  if (seen.length < 10) return <p>Learn at least 10 items first, then take a mock test.</p>
  const start = () => setRun({ list: C.shuffle(seen).slice(0, 20).map(id => C.question(state, deck, deck.byId.get(id)!)), at: 0, score: 0, start: Date.now(), end: 0 })
  if (!run) return <div><p>Up to 20 questions from what you have learned, against the clock.</p><button className="main" onClick={start}>Start mock test</button></div>
  if (run.at >= run.list.length) return <div><p className="big">{run.score} / {run.list.length}</p><p>Finished in {Math.round((run.end - run.start) / 1000)} seconds.</p><button className="main" onClick={start}>Take another</button></div>
  const q = run.list[run.at]!
  return (
    <div>
      <p className="mute">Question {run.at + 1} of {run.list.length}</p>
      <Ask key={run.at} q={q} onDone={async (ok, typed, ms) => { await send('answer', { id: q.id, ok, typed, ms }); setRun({ ...run, at: run.at + 1, score: run.score + (ok ? 1 : 0), end: Date.now() }) }} />
    </div>
  )
}

const MODES = [['mixed', 'Review'], ['type', 'Typing'], ['listen', 'Listening'], ['sentence', 'Sentences'], ['particle', 'Particles'], ['verb', 'Verbs'], ['mock', 'Mock test']] as const

function Practice({ deck, state }: { deck: Deck; state: C.State }) {
  const [mode, setMode] = useState<(typeof MODES)[number][0]>('mixed')
  return (
    <section className="sheet">
      <div className="row" style={{ marginBottom: 12 }}>
        {MODES.map(([id, label]) => <button key={id} className={mode === id ? 'main' : ''} aria-pressed={mode === id} onClick={() => setMode(id)}>{label}</button>)}
      </div>
      {mode === 'sentence' ? <Sentences /> : mode === 'particle' ? <Drill key="p" make={particleQuestion} /> : mode === 'verb' ? <Drill key="v" make={verbQuestion} />
        : mode === 'mock' ? <Mock deck={deck} state={state} /> : <Review key={mode} deck={deck} mode={mode} />}
    </section>
  )
}

export function clock(ms: number): string {
  const t = Math.max(0, Math.round(ms / 1000))
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60
  return `${h ? `${h}:` : ''}${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function Today({ deck, state, now, go }: { deck: Deck; state: C.State; now: number; go: () => void }) {
  const [msg, setMsg] = useState('')
  const day = C.today(state, now)
  const st = C.stats(state, deck, now)
  const goal = state.settings.goal
  const act = async (type: string, payload?: unknown) => setMsg((await send<string>(type, payload)) || '')
  const heat = Array.from({ length: 119 }, (_, i) => { const k = C.dayKey(now - (118 - i) * C.DAY); const n = state.days[k]?.correct ?? 0; return { k, n } })
  return (
    <div className="grid">
      <section className="sheet w7">
        <h2>Today</h2>
        <div className="row" style={{ justifyContent: 'space-between' }}><span className="big">{day.correct}<span className="mute"> / {goal} correct</span></span><span>{C.goalMet(state, now) ? 'Goal done, sites are open' : `${goal - day.correct} to go`}</span></div>
        <div className="bar" style={{ margin: '10px 0' }}><i style={{ transform: `scaleX(${Math.min(1, day.correct / goal)})` }} /></div>
        <p className="mute">{st.due} due now, {day.fresh} new today, {Math.round(day.seconds / 60)} minutes studied. Stage: {st.stage}.</p>
        <div className="row"><button className="main" onClick={go}>Study now</button>
          {!state.startedAt || st.learned < HIRAGANA.length ? <button onClick={() => act('know-kana')}>I already know kana</button> : null}</div>
      </section>
      <section className="sheet w5">
        <h2>{state.points} points</h2>
        {C.paused(state, now) ? (
          <><p>Paused for <b>{clock(state.pauseUntil - now)}</b>. It switches back on by itself.</p><button className="main" onClick={() => act('resume')}>Turn back on now</button></>
        ) : (
          <><p className="mute">Spend points to unlock your sites.</p>
            <div className="row">{C.PAUSES.map(p => <button key={p.id} disabled={state.points < p.cost} onClick={() => act('pause', p.id)}>{p.label} ({p.cost})</button>)}
              <button onClick={() => act('emergency')}>Emergency 10 min (weekly)</button></div></>
        )}
        <p aria-live="polite">{msg}</p>
        <p className="mute">Streak: {C.streak(state, now)} {C.streak(state, now) === 1 ? 'day' : 'days'}</p>
      </section>
      <section className="sheet w5">
        <h2>Japanese only</h2>
        {C.immersed(state, now) ? (
          <><p><span className="big">{clock(state.immersionUntil - now)}</span></p><button onClick={() => act('immersion', false)}>Give up (costs 20 points)</button></>
        ) : (
          <><p>Every web page turns Japanese for {state.settings.immersionMin} minutes.</p><button className="main" onClick={() => act('immersion', true)}>Start now</button></>
        )}
        <Translator />
      </section>
      <section className="sheet w7">
        <h2>Study timer</h2>
        {state.timer ? (
          <><p><span className="big">{clock(state.timer.endsAt - now)}</span> {state.timer.mode === 'focus' ? 'focus' : 'break'}</p><button onClick={() => act('timer', null)}>Stop</button></>
        ) : <div className="row"><button className="main" onClick={() => act('timer', 'focus')}>Focus 25 minutes</button><button onClick={() => act('timer', 'break')}>Break 5 minutes</button></div>}
      </section>
      <section className="sheet">
        <h2>Road to N1</h2>
        <p>{st.learned.toLocaleString()} of {st.total.toLocaleString()} items started. A one year finish needs <b>{st.need} new a day</b>; your last week averaged {st.pace.toFixed(1)}.
          {st.finish ? ` At this pace you finish around ${st.finish.toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}.` : ''}</p>
        <div className="bar" style={{ margin: '10px 0 16px' }}><i style={{ transform: `scaleX(${st.learned / st.total})` }} /></div>
        <div className="days" role="img" aria-label="Correct answers over the last 17 weeks">
          {heat.map(d => <i key={d.k} title={`${d.k}: ${d.n}`} style={d.n ? { background: d.n >= goal ? '#177a4c' : d.n >= goal / 2 ? '#62b98b' : '#b7e2ca' } : undefined} />)}
        </div>
      </section>
    </div>
  )
}

function Translator() {
  const [status, setStatus] = useState('Checking the translator.')
  const api = (self as unknown as { Translator?: { availability(o: object): Promise<string>; create(o: object): Promise<unknown> } }).Translator
  const pairs = [{ sourceLanguage: 'en', targetLanguage: 'ja' }, { sourceLanguage: 'ja', targetLanguage: 'en' }]
  const check = useCallback(async () => {
    if (!api) return setStatus('none')
    const all = await Promise.all(pairs.map(p => api.availability(p)))
    setStatus(all.every(a => a === 'available') ? 'ready' : all.includes('unavailable') ? 'none' : 'download')
  }, [])
  useEffect(() => { void check() }, [check])
  async function prepare() {
    setStatus('Downloading. This can take a few minutes.')
    try { await Promise.all(pairs.map(p => api!.create(p))); await check() } catch (e) { setStatus(`Download failed: ${(e as Error).message}`) }
  }
  if (status === 'ready') return <p className="mute">Chrome translator is ready.</p>
  if (status === 'download') return <p><button onClick={prepare}>Download the translator (one time)</button></p>
  if (status === 'none') return <p className="mute">This browser has no built-in translator, so Japanese only mode swaps the words you know instead. Chrome 138 or newer on desktop has it.</p>
  return <p className="mute">{status}</p>
}

function Library({ deck, state }: { deck: Deck; state: C.State }) {
  const [find, setFind] = useState('')
  const [level, setLevel] = useState(5)
  const cls = (id: string) => { const c = state.cards[id]; return c ? (c.iv >= 7 ? 'cell strong' : 'cell seen') : 'cell' }
  const f = find.trim().toLowerCase()
  const hits = f ? deck.order.filter(i => i.type !== 'kana' && (i.front.includes(f) || i.reading.includes(romajiToHiragana(f)) || i.reading.includes(toKatakana(romajiToHiragana(f))) || i.meaning.toLowerCase().includes(f))).slice(0, 60) : []
  return (
    <div className="grid">
      <section className="sheet">
        <h2>Look up a word or kanji</h2>
        <input aria-label="Search" placeholder="water, mizu, 水" value={find} onChange={e => setFind(e.target.value)} />
        {hits.map(i => <p key={i.id}><button lang="ja" onClick={() => say(i.reading)}>{i.front}</button> <span lang="ja">{i.reading}</span> <span className="mute">N{i.level} · {i.meaning}{i.strokes ? ` · ${i.strokes} strokes` : ''}</span></p>)}
        {f && !hits.length ? <p>Nothing found. Try the English meaning or the romaji.</p> : null}
      </section>
      <section className="sheet">
        <h2>Kana</h2>
        <p className="mute">Yellow: started. Green: remembered for a week or more. Click one to hear it.</p>
        {[HIRAGANA, KATAKANA].map((set, n) => <div key={n} className="kanagrid" style={{ marginBottom: 16 }}>{set.map(k => <button key={k.kana} className={cls(`k:${k.kana}`)} onClick={() => say(k.kana)}><b lang="ja">{k.kana}</b><span className="mute">{k.romaji}</span></button>)}</div>)}
      </section>
      <section className="sheet">
        <div className="row"><h2 style={{ margin: 0 }}>Kanji</h2>{[5, 4, 3, 2, 1].map(n => <button key={n} className={level === n ? 'main' : ''} aria-pressed={level === n} onClick={() => setLevel(n)}>N{n}</button>)}</div>
        <div className="kanagrid" style={{ marginTop: 12 }}>{deck.order.filter(i => i.type === 'kanji' && i.level === level).map(i => <div key={i.id} className={cls(i.id)} title={`${i.meaning}\non: ${i.on || '-'}\nkun: ${i.kun || '-'}\n${i.strokes} strokes`}><b lang="ja">{i.front}</b></div>)}</div>
        <p className="mute">Word and kanji lists: JLPT lists by Jonathan Waller (tanos.co.uk, CC BY), packaged by open-anki-jlpt-decks (MIT). Kanji details from KANJIDIC (EDRDG, CC BY-SA 4.0) through kanji-data (MIT). There is no official JLPT list, so levels are estimates.</p>
      </section>
    </div>
  )
}

function Settings({ state }: { state: C.State }) {
  const [msg, setMsg] = useState('')
  const [sites, setSites] = useState(state.settings.sites.join('\n'))
  const set = async (next: Partial<C.Settings>) => setMsg((await send<string>('settings', next)) || 'Saved.')
  const s = state.settings
  const num = (label: string, key: 'goal' | 'newPerDay' | 'quizEvery' | 'immersionMin' | 'swapMax', min: number, max: number) => (
    <p className="row"><label htmlFor={key} style={{ minWidth: 260 }}>{label}</label>
      <input id={key} type="number" min={min} max={max} defaultValue={s[key]} key={s[key]} onBlur={e => { const v = Math.min(max, Math.max(min, Math.round(Number(e.target.value)))); if (Number.isFinite(v) && v !== s[key]) void set({ [key]: v }) }} /></p>
  )
  const check = (label: string, key: 'lockOn' | 'swapOn' | 'autoBackup') => (
    <p><label className="row"><input type="checkbox" checked={s[key]} onChange={e => set({ [key]: e.target.checked })} />{label}</label></p>
  )
  function download() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(state)], { type: 'application/json' }))
    a.download = `nihongo-sprint-${C.dayKey()}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }
  async function restore(file: File | undefined) {
    if (!file) return
    setMsg((await send<string>('import', await file.text())) || 'Progress restored.')
  }
  return (
    <div className="grid">
      <section className="sheet w7">
        <h2>Daily plan</h2>
        {num('Correct answers to unlock', 'goal', 10, 1000)}
        {num('New items a day', 'newPerDay', 5, 200)}
        {num('Minutes between pop-up quizzes (0 = off)', 'quizEvery', 0, 240)}
        {num('Japanese only mode, minutes', 'immersionMin', 5, 120)}
        <p className="row"><label htmlFor="at" style={{ minWidth: 260 }}>Start Japanese only daily at</label><input id="at" type="time" value={s.immersionAt} onChange={e => set({ immersionAt: e.target.value })} /></p>
        <p className="row"><label htmlFor="ro" style={{ minWidth: 260 }}>Romaji hints</label>
          <select id="ro" value={s.romaji} onChange={e => set({ romaji: e.target.value as C.Settings['romaji'] })}><option value="auto">Fade out as you learn</option><option value="on">Always</option><option value="off">Never</option></select></p>
        {check('Show Japanese words inside English pages', 'swapOn')}
        {num('Most swapped words on a page', 'swapMax', 5, 200)}
      </section>
      <section className="sheet w5">
        <h2>Site lock</h2>
        {check('Lock these sites until today is done', 'lockOn')}
        <textarea aria-label="Locked sites, one per line" rows={8} style={{ width: '100%' }} value={sites} onChange={e => setSites(e.target.value)} />
        <button onClick={() => set({ sites: sites.split(/\s+/).map(x => x.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0]!).filter(Boolean) })}>Save sites</button>
      </section>
      <section className="sheet">
        <h2>Your progress</h2>
        <p>Progress is saved in this browser. Removing the extension deletes it, so keep a backup file.</p>
        {check('Save a backup to Downloads once a week', 'autoBackup')}
        <div className="row"><button onClick={download}>Download backup now</button>
          <label>Restore from a backup <input type="file" accept="application/json" onChange={e => restore(e.target.files?.[0])} /></label></div>
      </section>
      <p className="sheet" aria-live="polite" style={{ padding: '10px 22px' }}>{msg || 'Changes are saved as you make them.'}</p>
    </div>
  )
}

const TABS = [['today', 'Today'], ['practice', 'Practice'], ['library', 'Library'], ['settings', 'Settings']] as const

export default function Page() {
  const [state, setState] = useState<C.State | null>(null)
  const [deck, setDeck] = useState<Deck | null>(null)
  const [now, setNow] = useState(Date.now())
  const [tab, setTab] = useState<(typeof TABS)[number][0]>(() => (TABS.find(t => `#${t[0]}` === location.hash)?.[0] ?? 'today'))
  useEffect(() => {
    void C.load().then(setState); void loadDeck().then(setDeck)
    const off = C.watch(setState)
    const tick = setInterval(() => setNow(Date.now()), 1000)
    return () => { off(); clearInterval(tick) }
  }, [])
  if (!state || !deck) return <><style>{CSS}</style><div className="wrap"><h1>Loading your words.</h1></div></>
  return (
    <>
      <style>{CSS}</style>
      <main className="wrap">
        <h1 lang="ja">にほんご、まいにち。<span lang="en">{C.goalMet(state, now) ? 'Done for today. Keep going if you like.' : 'Study first, then the internet.'}</span></h1>
        {tab === 'today' ? <Today deck={deck} state={state} now={now} go={() => setTab('practice')} />
          : <div className={tab === 'practice' ? 'grid' : ''}>{tab === 'practice' ? <Practice deck={deck} state={state} /> : tab === 'library' ? <Library deck={deck} state={state} /> : <Settings state={state} />}</div>}
      </main>
      <nav className="dock" aria-label="Sections">
        {TABS.map(([id, label]) => <button key={id} aria-current={tab === id ? 'page' : undefined} aria-label={label} onClick={() => { setTab(id); history.replaceState(null, '', `#${id}`) }}><Icon name={id} /><span>{label}</span></button>)}
      </nav>
    </>
  )
}
/* @arkzen:ext:page:newtab:end */

/* @arkzen:ext:popup
width: 392
*/
import { useEffect, useState } from 'react'
import { browser } from 'wxt/browser'
import { ext } from '@/arkzen/runtime/ext'
import { CSS } from '@ext/theme'
import * as C from '@ext/core'

const send = <T,>(type: string, payload?: unknown) => ext.messages.send<T>(type, payload)
const left = (ms: number) => { const t = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` }

export default function Popup() {
  const [s, setState] = useState<C.State | null>(null)
  const [now, setNow] = useState(Date.now())
  const [msg, setMsg] = useState('')
  useEffect(() => {
    void C.load().then(setState)
    const off = C.watch(setState)
    const tick = setInterval(() => setNow(Date.now()), 1000)
    return () => { off(); clearInterval(tick) }
  }, [])
  if (!s) return <><style>{CSS}</style><div className="pop">Loading.</div></>
  const act = async (type: string, payload?: unknown) => setMsg((await send<string>(type, payload)) || '')
  const day = C.today(s, now)
  const open = async (hash: string) => { await send('open', hash); window.close() }
  return (
    <>
      <style>{CSS}</style>
      <main className="pop">
        <section className="sheet">
          <div className="row" style={{ justifyContent: 'space-between' }}><span className="big">{day.correct}<span className="mute"> / {s.settings.goal}</span></span><b>{s.points} points</b></div>
          <div className="bar" style={{ margin: '8px 0' }}><i style={{ transform: `scaleX(${Math.min(1, day.correct / s.settings.goal)})` }} /></div>
          <div className="row"><button className="main" onClick={() => open('practice')}>Study now</button><button onClick={() => open('today')}>Dashboard</button></div>
        </section>
        <section className="sheet">
          {C.paused(s, now) ? (
            <div className="row"><span>Paused {left(s.pauseUntil - now)}</span><button className="main" onClick={() => act('resume')}>Turn back on</button></div>
          ) : (
            <div className="row">{C.PAUSES.map(p => <button key={p.id} disabled={s.points < p.cost} onClick={() => act('pause', p.id)}>{p.label} ({p.cost})</button>)}</div>
          )}
          <div className="row" style={{ marginTop: 10 }}>
            {C.immersed(s, now) ? <span>Japanese only {left(s.immersionUntil - now)}</span> : <button onClick={() => act('immersion', true)}>Japanese only, {s.settings.immersionMin} min</button>}
            {s.timer ? <button onClick={() => act('timer', null)}>Stop timer {left(s.timer.endsAt - now)}</button> : <button onClick={() => act('timer', 'focus')}>Focus 25 min</button>}
          </div>
          <p aria-live="polite">{msg}</p>
        </section>
      </main>
    </>
  )
}
/* @arkzen:ext:popup:end */

/* @arkzen:ext:page:translator
role: offscreen
title: Translator
reasons: [DOM_PARSER]
justification: Runs the built-in translator for page text
*/
// Offscreen document: runs Chrome's on-device translator for every tab, under the extension's own origin.
import { useEffect } from 'react'
import { ext } from '@/arkzen/runtime/ext'

interface Tr { translate(text: string): Promise<string> }
const made = new Map<string, Promise<Tr>>()

export default function Page() {
  useEffect(() => ext.messages.define<{ translate: { req: { texts: string[]; to: 'ja' | 'en' }; res: string[] } }>().on('translate', async ({ texts, to }) => {
    const api = (self as unknown as { Translator?: { availability(o: object): Promise<string>; create(o: object): Promise<Tr> } }).Translator
    if (!api) throw new Error('No built-in translator in this browser.')
    let t = made.get(to)
    if (!t) {
      const pair = { sourceLanguage: to === 'ja' ? 'en' : 'ja', targetLanguage: to }
      // a model that is not downloaded yet would leave create() waiting, so say so at once
      if (await api.availability(pair) !== 'available') throw new Error('The translator is not downloaded yet.')
      t = api.create(pair)
      made.set(to, t)
      t.catch(() => made.delete(to))
    }
    const tr = await t
    const out: string[] = []
    for (const text of texts) out.push(await tr.translate(text))
    return out
  }), [])
  return null
}
/* @arkzen:ext:page:translator:end */

/* @arkzen:ext:content:study
matches: ["http://*/*", "https://*/*"]
run_at: document_idle
mode: script
*/
import { browser } from 'wxt/browser'
import { ext } from '@/arkzen/runtime/ext'
import * as C from '@ext/core'

if (window.top !== window) return

const send = <T>(type: string, payload?: unknown) => ext.messages.send<T>(type, payload)
const host = location.hostname.replace(/^www\./, '')
const SKIP = 'script,style,noscript,textarea,input,select,option,code,pre,kbd,samp,svg,canvas,iframe,[contenteditable],[translate="no"],#nihongo-sprint'
const privatePage = () => !!document.querySelector('input[type="password"], input[autocomplete^="cc-"]')

let state: C.State
let ui: ShadowRoot

function mount() {
  const holder = document.createElement('div')
  holder.id = 'nihongo-sprint'
  ui = holder.attachShadow({ mode: 'open' })
  const style = document.createElement('style')
  style.textContent = `
    :host { all: initial; }
    * { box-sizing: border-box; font-family: 'M PLUS Rounded 1c','Hiragino Maru Gothic ProN','Yu Gothic UI',system-ui,sans-serif; }
    .veil { position: fixed; inset: 0; z-index: 2147483646; background: linear-gradient(#3f8fe6,#a9d3f7); display: flex; align-items: center; justify-content: center; padding: 16px; overflow: auto; }
    .box { width: min(440px, 100%); max-height: 100%; overflow: auto; background: #fff; color: #10233f; border-radius: 24px; padding: 20px; font-size: 16px; line-height: 1.5; }
    .corner { position: fixed; right: 16px; bottom: 16px; z-index: 2147483646; width: min(340px, calc(100vw - 32px)); box-shadow: 0 8px 28px rgba(16,35,63,.28); }
    h2 { margin: 0 0 8px; font-size: 20px; } p { margin: 6px 0; }
    .prompt { font-size: 44px; text-align: center; font-weight: 700; overflow-wrap: anywhere; }
    .opts { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 10px; }
    button { cursor: pointer; border: 0; border-radius: 12px; min-height: 44px; padding: 8px 12px; background: #e6f0fc; color: #10233f; font-size: 16px; font-weight: 700; overflow-wrap: anywhere; }
    button:focus-visible { outline: 3px solid #ffd257; outline-offset: 2px; }
    button.main { background: #12509e; color: #fff; } button.right { background: #c9efd9; } button.wrong { background: #fbd9db; }
    .bubble { position: fixed; z-index: 2147483647; max-width: 320px; background: #10233f; color: #fff; border-radius: 12px; padding: 8px 12px; font-size: 15px; line-height: 1.4; }
    .strip { position: fixed; left: 50%; top: 10px; transform: translateX(-50%); z-index: 2147483645; background: #10233f; color: #fff; border-radius: 14px; padding: 8px 14px; font-size: 14px; max-width: calc(100vw - 24px); }
  `
  ui.appendChild(style)
  document.documentElement.appendChild(holder)
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: Array<Node | string>): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props)
  node.append(...kids)
  return node
}

function say(text: string) {
  const u = new SpeechSynthesisUtterance(text); u.lang = 'ja-JP'
  speechSynthesis.cancel(); speechSynthesis.speak(u)
}

function quizCard(q: C.Question, done: () => void): HTMLElement {
  const note = el('p', {})
  note.setAttribute('aria-live', 'polite')
  const started = Date.now()
  const opts = el('div', { className: 'opts' })
  for (const option of q.options) {
    const b = el('button', { type: 'button' }, option)
    b.onclick = async () => {
      const ok = option === q.answer
      for (const other of opts.querySelectorAll('button')) { other.disabled = true; if (other.textContent === q.answer) other.className = 'right' }
      if (!ok) b.className = 'wrong'
      note.textContent = ok ? 'Correct' : `It is ${q.answer}`
      await send('answer', { id: q.id, ok, typed: false, ms: Date.now() - started })
      setTimeout(done, ok ? 600 : 2500)
    }
    opts.append(b)
  }
  const head = q.prompt ? el('div', { className: 'prompt', lang: 'ja' }, q.prompt) : el('button', { type: 'button', onclick: () => say(q.speak) }, 'Play sound')
  return el('div', {}, el('p', {}, q.label), head, el('p', {}, q.hint), opts, note)
}

// ── site lock ─────────────────────────────────
let veil: HTMLElement | null = null
async function lockCheck() {
  if (!C.locked(state, host)) { veil?.remove(); veil = null; return }
  if (veil) return
  veil = el('div', { className: 'veil' })
  veil.setAttribute('role', 'dialog')
  veil.setAttribute('aria-label', 'Study before using this site')
  ui.append(veil)
  document.querySelectorAll('video,audio').forEach(v => (v as HTMLMediaElement).pause())
  await lockQuestion('')
}
async function lockQuestion(avoid: string) {
  const q = await send<C.Question>('quiz', { force: true, avoid })
  if (!veil) return
  const rest = state.settings.goal - C.today(state).correct
  const box = el('div', { className: 'box' },
    el('h2', {}, `${host} opens after ${rest} more correct`),
    quizCard(q, () => void lockQuestion(q.id)),
    el('div', { className: 'opts' },
      el('button', { type: 'button', className: 'main', onclick: () => void send('open', 'practice') }, 'Full study'),
      el('button', { type: 'button', onclick: () => void send('open', 'today') }, `Unlock with points (${state.points})`)))
  veil.replaceChildren(box)
}
// keys typed on the locked page must not drive the site behind the veil
for (const type of ['keydown', 'keyup', 'keypress'] as const) {
  window.addEventListener(type, e => { if (veil && !e.composedPath().includes(veil)) e.stopImmediatePropagation() }, true)
}

// ── pop-up quiz ───────────────────────────────
let popped: HTMLElement | null = null
async function popQuiz(force = false) {
  if (popped || veil || (!force && (document.visibilityState !== 'visible' || !document.hasFocus() || privatePage() || document.fullscreenElement))) return
  const q = await send<C.Question | null>('quiz', { force })
  if (!q || popped) return
  const close = () => { popped?.remove(); popped = null }
  popped = el('div', { className: 'box corner' }, quizCard(q, close), el('button', { type: 'button', onclick: close }, 'Later'))
  ui.append(popped)
}

// ── text helpers ──────────────────────────────
function textNodes(root: Node, limit: number): Text[] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: n => !n.parentElement || n.parentElement.closest(SKIP) || !/[A-Za-z]{3}/.test(n.textContent ?? '') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  })
  const out: Text[] = []
  while (out.length < limit && walker.nextNode()) out.push(walker.currentNode as Text)
  return out
}

// ── word swap ─────────────────────────────────
let swapped: HTMLElement[] = []
let tip: HTMLElement | null = null
const hideBubble = () => { tip?.remove(); tip = null }
function unswap() {
  hideBubble()
  for (const span of swapped) span.replaceWith(document.createTextNode(span.dataset.en ?? ''))
  swapped = []
}
async function swap(max: number) {
  if (swapped.length || privatePage() || !document.body) return
  const map = await send<Record<string, { jp: string; id: string; hint: string }>>('swapmap')
  for (const node of textNodes(document.body, 3000)) {
    if (swapped.length >= max) break
    if (node.parentElement?.closest('a,button,[role="button"],nav,header')) continue
    const text = node.textContent ?? ''
    // one swap for each run of text keeps sentences readable
    for (const m of text.matchAll(/\b[A-Za-z]{3,14}\b/g)) {
      const hit = map[m[0].toLowerCase()]
      if (!hit) continue
      const span = el('span', { textContent: hit.jp, lang: 'ja' })
      span.dataset.en = m[0]
      span.style.cssText = 'border-bottom:2px dotted currentColor;cursor:help'
      span.onmouseenter = () => { bubble(span.getBoundingClientRect(), hit.hint.toLowerCase() === m[0].toLowerCase() ? m[0] : `${m[0]} (${hit.hint})`); void send('peek', hit.id) }
      span.onmouseleave = () => hideBubble()
      const rest = node.splitText(m.index!)
      rest.textContent = rest.textContent!.slice(m[0].length)
      rest.before(span)
      swapped.push(span)
      break
    }
  }
}

// ── translation ───────────────────────────────
async function translate(texts: string[], to: 'ja' | 'en'): Promise<string[]> {
  await send('translator')
  return Promise.race([
    send<string[]>('translate', { texts, to }),
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Translator timed out.')), 30000)),
  ])
}

function bubble(at: DOMRect, ...content: Array<Node | string>) {
  hideBubble()
  tip = el('div', { className: 'bubble' }, ...content)
  tip.style.left = `${Math.max(8, Math.min(at.left, innerWidth - 330))}px`
  tip.style.top = `${Math.min(at.bottom + 8, innerHeight - 90)}px`
  ui.append(tip)
}

// mostly Japanese text goes to English; an English sentence with a swapped word in it does not
const isJapanese = (t: string) => (t.match(/[぀-ヿ一-鿿]/g)?.length ?? 0) > (t.match(/[A-Za-z]/g)?.length ?? 0) / 3

async function showTranslation(text: string, at: DOMRect) {
  const to = isJapanese(text) ? 'en' : 'ja'
  bubble(at, 'Translating')
  try {
    const [out] = await translate([text.slice(0, 500)], to)
    bubble(at, el('div', { lang: to }, out!), ...(to === 'ja' ? [el('button', { type: 'button', onclick: () => say(out!) }, 'Hear it')] : []))
  } catch {
    bubble(at, 'The translator is not ready. Open the dashboard and download it.')
  }
}

document.addEventListener('mouseup', (e) => {
  if (e.composedPath().some(n => n === tip)) return
  hideBubble()
  const sel = getSelection()
  const text = sel?.toString().trim() ?? ''
  if (!state || C.paused(state) || !text || text.length > 200 || privatePage() || (e.target as Element).closest?.('input,textarea,[contenteditable]')) return
  const rect = sel!.getRangeAt(0).getBoundingClientRect()
  bubble(rect, el('button', { type: 'button', onclick: (ev: Event) => { ev.stopPropagation(); void showTranslation(text, rect) } }, isJapanese(text) ? 'To English' : '日本語'))
})

// ── Japanese only mode ────────────────────────
let originals = new Map<Text, string>()
let immersing = false
let strip: HTMLElement | null = null

async function immerse() {
  if (immersing || privatePage() || !document.body) return
  immersing = true
  unswap()
  strip = el('div', { className: 'strip', lang: 'ja' }, 'にほんご の じかん')
  ui.append(strip)
  try {
    while (immersing) {
      const nodes = textNodes(document.body, 4000).filter(n => !originals.has(n) && n.parentElement!.offsetParent !== null).slice(0, 25)
      if (!nodes.length) { await new Promise(r => setTimeout(r, 2000)); continue }
      const before = nodes.map(n => n.textContent ?? '')
      const after = await translate(before.map(t => t.trim()), 'ja')
      if (!immersing) return
      nodes.forEach((n, i) => { originals.set(n, before[i]!); n.textContent = before[i]!.match(/^\s*/)![0] + after[i]! + before[i]!.match(/\s*$/)![0] })
    }
  } catch {
    if (!immersing) return
    strip.textContent = 'Translator not ready, so only words you know are swapped. Download it from the dashboard.'
    await swap(400)
  }
}
function surface() {
  if (!immersing) return
  immersing = false
  strip?.remove(); strip = null
  for (const [node, text] of originals) node.textContent = text
  originals = new Map()
  unswap()
}

// ── keep the page in step with the state ──────
async function apply() {
  await lockCheck()
  if (veil) return
  if (C.immersed(state)) { void immerse(); return }
  surface()
  if (state.settings.swapOn && !C.paused(state)) await swap(state.settings.swapMax)
  else unswap()
}

void (async () => {
  state = await C.load()
  mount()
  ext.messages.on<string>('show-translation', (text) => { const r = getSelection()?.rangeCount ? getSelection()!.getRangeAt(0).getBoundingClientRect() : new DOMRect(16, 16, 0, 0); void showTranslation(text, r) })
  ext.messages.on('show-quiz', () => { void popQuiz(true) })
  C.watch((next) => {
    const before = state
    state = next
    if (C.locked(next, host) !== !!veil || C.immersed(next) !== immersing || next.settings.swapOn !== before.settings.swapOn || C.paused(next) !== C.paused(before)) void apply()
  })
  await apply()
  // pauses and immersion end by the clock, with nothing changing in storage
  setInterval(() => {
    if (!browser.runtime?.id) return
    if (C.locked(state, host) !== !!veil || C.immersed(state) !== immersing) void apply()
    void popQuiz()
  }, 15000)
})()
/* @arkzen:ext:content:study:end */

/* @arkzen:ext:background */
import { browser } from 'wxt/browser'
import { ext } from '@/arkzen/runtime/ext'
import * as C from '@ext/core'
import { loadDeck } from '@ext/deck'

// every change to the saved state goes through here, one at a time
let queue: Promise<unknown> = Promise.resolve()
function change<T>(fn: (s: C.State) => T | Promise<T>): Promise<T> {
  const run = queue.then(async () => { const s = await C.load(); const out = await fn(s); await C.save(s); return out })
  queue = run.catch(() => {})
  return run
}

async function badge() {
  const s = await C.load()
  const rest = s.settings.goal - C.today(s).correct
  const text = C.paused(s) ? 'II' : C.immersed(s) ? 'JP' : rest > 0 ? String(rest) : 'OK'
  await browser.action.setBadgeText({ text })
  await browser.action.setBadgeBackgroundColor({ color: C.paused(s) ? '#8a6500' : rest > 0 ? '#12509e' : '#177a4c' })
}

async function notify(title: string, message: string) {
  await browser.notifications.create({ type: 'basic', iconUrl: browser.runtime.getURL('/icons/icon-128.png' as Parameters<typeof browser.runtime.getURL>[0]), title, message })
}

async function backup(s: C.State) {
  const url = `data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(s))}`
  await browser.downloads.download({ url, filename: 'nihongo-sprint-backup.json', conflictAction: 'overwrite', saveAs: false })
}

async function offscreen() {
  const chromeApi = (globalThis as unknown as { chrome: { offscreen: { hasDocument(): Promise<boolean>; createDocument(o: object): Promise<void> } } }).chrome
  if (await chromeApi.offscreen.hasDocument()) return
  await chromeApi.offscreen.createDocument({ url: 'translator.html', reasons: ['DOM_PARSER'], justification: 'Run the built-in translator for page text.' }).catch(() => {})
}

async function tick() {
  const now = Date.now()
  const done = await change(async (s) => {
    let ended = ''
    if (s.timer && s.timer.endsAt <= now) { ended = s.timer.mode; s.timer = null }
    if (s.pauseUntil && s.pauseUntil <= now) s.pauseUntil = 0
    const at = s.settings.immersionAt
    const d = new Date(now)
    const clock = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
    if (at && clock >= at && s.immersionDay !== C.dayKey(now) && !C.paused(s, now)) {
      s.immersionDay = C.dayKey(now); s.immersionUntil = now + s.settings.immersionMin * C.MIN
    }
    if (s.settings.autoBackup && now - s.lastBackup > 7 * C.DAY) { s.lastBackup = now; await backup(s).catch(() => {}) }
    return ended
  })
  if (done === 'focus') await notify('Focus time is over', 'Take a five minute break.')
  if (done === 'break') await notify('Break is over', 'Back to the cards.')
  await badge()
}

const m = ext.messages
m.on<{ id: string; ok: boolean; typed: boolean; ms: number }>('answer', (a) => change(s => C.answer(s, a.id, a.ok, a.typed, a.ms)).then(badge))
m.on<string>('peek', (id) => change(s => C.peek(s, id)))
m.on<Partial<C.Settings>>('settings', (next) => change(s => C.changeSettings(s, next)).then(async r => { await badge(); return r }))
m.on<string>('pause', (id) => change(s => C.buyPause(s, id)).then(async r => { await badge(); return r }))
m.on('resume', () => change(s => { s.pauseUntil = 0; return '' }).then(async r => { await badge(); return r }))
m.on('emergency', () => change(s => C.emergency(s)).then(async r => { await badge(); return r }))
m.on<boolean>('immersion', (on) => change(s => {
  if (on) {
    if (C.paused(s)) return 'Turn the extension back on first.'
    s.immersionUntil = Date.now() + s.settings.immersionMin * C.MIN
  } else if (C.immersed(s)) { s.immersionUntil = 0; s.points = Math.max(0, s.points - 20) }
  return ''
}).then(async r => { await badge(); return r }))
m.on<'focus' | 'break' | null>('timer', (mode) => change(s => {
  s.timer = mode ? { mode, endsAt: Date.now() + (mode === 'focus' ? 25 : 5) * C.MIN } : null
  return ''
}))
m.on('know-kana', async () => {
  const deck = await loadDeck()
  return change(s => {
    for (const item of deck.order) if (item.type === 'kana') s.cards[item.id] ??= { iv: 7, due: Date.now() + 7 * C.DAY, ease: 2.3, reps: 3, lapses: 0 }
    return ''
  })
})
m.on<string>('import', (text) => change(s => {
  let raw: Partial<C.State>
  try { raw = JSON.parse(text) } catch { return 'That file is not a backup.' }
  if (raw.v !== 1 || !raw.cards || !raw.settings) return 'That file is not a backup.'
  Object.assign(s, C.repair(raw))
  return ''
}).then(async r => { await badge(); return r }))
m.on<string>('open', async (hash) => { await browser.tabs.create({ url: browser.runtime.getURL(`/newtab.html#${hash || 'today'}` as Parameters<typeof browser.runtime.getURL>[0]) }) })

/** A pop-up quiz question, or null when it is not time for one yet. */
m.on<{ force?: boolean; avoid?: string }>('quiz', async ({ force, avoid }) => {
  const deck = await loadDeck()
  return change(s => {
    const now = Date.now()
    if (!force) {
      if (C.paused(s, now) || !s.settings.quizEvery || now - s.lastMicro < s.settings.quizEvery * C.MIN) return null
      s.lastMicro = now
    }
    const q = C.question(s, deck, C.nextItem(s, deck, avoid ?? ''))
    // pop-ups are answered with a click, never typed
    return q.typed ? { ...C.question({ ...s, cards: {} }, deck, deck.byId.get(q.id)!), id: q.id } : q
  })
})

/** English words to swap on pages, limited to what has already been studied. */
m.on('swapmap', async () => {
  const deck = await loadDeck()
  const s = await C.load()
  const map: Record<string, { jp: string; id: string; hint: string }> = {}
  const skip = new Set(['the', 'and', 'for', 'you', 'this', 'that', 'can', 'not', 'are', 'was', 'one', 'all', 'but', 'his', 'her', 'its', 'our', 'out', 'get'])
  const add = (id: string) => {
    const i = deck.byId.get(id)
    if (!i || i.type !== 'word') return
    for (const part of i.meaning.toLowerCase().split(/[;,]/)) {
      const w = part.trim().replace(/^(a|an|the|to) /, '')
      if (/^[a-z]{3,14}$/.test(w) && !skip.has(w) && !map[w]) { map[w] = { jp: i.reading, id, hint: i.meaning }; return }
    }
  }
  Object.keys(s.cards).forEach(add)
  // before there are enough learned words, a few everyday ones so pages change from day one
  if (Object.keys(map).length < 25) {
    const everyday = new Set(['water', 'cat', 'dog', 'book', 'tea', 'fish', 'car', 'house', 'school', 'friend', 'today', 'tomorrow', 'morning', 'night', 'food', 'money', 'time', 'people', 'movie', 'music', 'phone', 'room', 'train', 'station', 'rain'])
    for (const i of deck.order) {
      if (i.type === 'word' && i.level === 5 && i.meaning.toLowerCase().split(/[;,]/).some(p => everyday.has(p.trim()))) add(i.id)
    }
  }
  return map
})

m.on('translator', offscreen)

ext.menus.on('translate', async (info, tab) => {
  if (tab?.id !== undefined && info.selectionText) await m.send('show-translation', info.selectionText, { tabId: tab.id })
})
ext.commands.on('quiz-now', async (tab) => {
  if (tab?.id !== undefined) await m.send('show-quiz', undefined, { tabId: tab.id }).catch(() => {})
})
ext.alarms.on('tick', tick)
void ext.alarms.create('tick', { periodInMinutes: 0.5 })
browser.runtime.onInstalled.addListener((d) => {
  if (d.reason === 'install') void change(() => {}).then(() => browser.tabs.create({ url: browser.runtime.getURL('/newtab.html' as Parameters<typeof browser.runtime.getURL>[0]) }))
})
void badge()
/* @arkzen:ext:background:end */

/* @arkzen:ext:commands
- id: quiz-now
  key: Alt+Shift+J
  description: Quiz me on this page
*/

/* @arkzen:ext:menus
- id: translate
  title: Translate to or from Japanese
  contexts: [selection]
*/

/* @arkzen:ext:export
browsers: [chrome]
zip: true
*/

/* @arkzen:file:words
path: public/data/words.tsv
*/
# level, word, reading, meaning. JLPT lists by Jonathan Waller (tanos.co.uk, CC BY) via open-anki-jlpt-decks (MIT)
5	ああ	ああ	Ah!, Oh!
5	会う	あう	to meet, to see
5	青	あお	blue
5	青い	あおい	blue
5	赤	あか	red
5	赤い	あかい	red
5	明るい	あかるい	bright (in reference to personality or weather); cheerful
5	秋	あき	fall (season)
5	開く	あく	to open, to become open
5	開ける	あける	to open (v.t.)
5	上げる	あげる	to raise, to lift
5	朝	あさ	morning
5	朝御飯	あさごはん	breakfast
5	明後日	あさって	day after tomorrow
5	足	あし	foot; leg
5	明日	あした	tomorrow
5	あそこ	あそこ	there, over there, that place
5	遊ぶ	あそぶ	to play; to spend time pleasantly; to hang out
5	暖かい	あたたかい	warm
5	頭	あたま	head
5	新しい	あたらしい	new
5	あちら	あちら	this way (polite)
5	暑い	あつい	hot (in reference to weather), warm
5	熱い	あつい	hot (objects)
5	厚い	あつい	kind, warm(hearted), thick, deep
5	あっち	あっち	over there
5	後	あと	afterwards (later); in the future; the rest; since then
5	あなた	あなた	you
5	兄	あに	(my) older brother (humble)
5	姉	あね	(my) older sister (humble)
5	アパート	アパート	apartment (abbr.)
5	あの	あの	that over there; like that, that way; um...
5	浴びる	あびる	to bathe, to shower
5	危ない	あぶない	dangerous, critical
5	甘い	あまい	generous, sweet
5	余り	あまり	not very; surplus
5	雨	あめ	rain
5	飴	あめ	(hard) candy
5	洗う	あらう	to wash
5	在る	ある	to be, to have
5	有る	ある	to be, to have
5	歩く	あるく	to walk
5	あれ	あれ	that one (over there)
5	いい	いい	good
5	いいえ	いいえ	no, not at all
5	言う	いう	to say
5	家	いえ	house, home
5	いかが	いかが	how, in what way
5	行く	いく	to go
5	いくつ	いくつ	how many, how old
5	いくら	いくら	how much, how many
5	池	いけ	pond
5	医者	いしゃ	doctor; physician
5	椅子	いす	chair
5	忙しい	いそがしい	busy (people, days)
5	痛い	いたい	hurt; painful; sore
5	一	いち	one
5	一日	いちにち	one day (duration)
5	一番	いちばん	best (most), first, number one
5	いつ	いつ	when
5	五日	いつか	five days; fifth day of the month
5	一緒	いっしょ	together
5	五つ	いつつ	five things
5	いつも	いつも	always, usually, every time, never (with neg. verb)
5	犬	いぬ	dog
5	今	いま	now
5	意味	いみ	meaning, significance
5	妹	いもうと	younger sister (humble)
5	嫌	いや	disagreeable, detestable, unpleasant
5	入口	いりぐち	entrance
5	居る	いる	(humble) to be (animate), to exist
5	要る	いる	to need
5	入れる	いれる	to put in
5	色	いろ	color
5	色々	いろいろ	various
5	上	うえ	above (up, top, etc.), over, on top of
5	後ろ	うしろ	back, behind, rear
5	薄い	うすい	thin, weak
5	歌	うた	a song
5	歌う	うたう	to sing
5	うち	うち	home; house; my place
5	生まれる	うまれる	to be born
5	海	うみ	sea, beach
5	売る	うる	to sell (v.t.)
5	うるさい	うるさい	noisy; annoying
5	上着	うわぎ	coat, jacket
5	絵	え	a painting; a picture; a drawing
5	映画	えいが	movie, film
5	映画館	えいがかん	movie theater, cinema
5	英語	えいご	English (language)
5	ええ	ええ	yes
5	駅	えき	station
5	エレベーター	エレベーター	elevator
5	～円	～えん	Yen
5	鉛筆	えんぴつ	pencil
5	お～	お～	honorable ~ (honorific)
5	美味しい	おいしい	delicious, tasty
5	多い	おおい	many; there are a lot
5	大きい	おおきい	big, large
5	大きな	おおきな	big
5	大勢	おおぜい	great number of people
5	お母さん	おかあさん	mother (formal)
5	お菓子	おかし	confections, sweets, snack
5	お金	おかね	money
5	起きる	おきる	to get up (e.g., from sleeping); to happen
5	置く	おく	to put; to lay; to place
5	奥さん	おくさん	(someone else's) wife (hon.)
5	お酒	おさけ	sake; alcohol
5	お皿	おさら	plate, dish
5	伯父	おじさん	uncle, middle-aged man
5	おじいさん	おじいさん	grandfather, male senior citizen
5	教える	おしえる	to teach, to inform, to instruct
5	押す	おす	to push, to press, to stamp (e.g., a passport)
5	遅い	おそい	slow; (to be) late
5	お茶	おちゃ	(green) tea
5	お手洗い	おてあらい	toilet, restroom, bathroom (lit., a place to wash one's hands)
5	お父さん	おとうさん	father (formal)
5	弟	おとうと	younger brother
5	男	おとこ	man, male
5	男の子	おとこのこ	boy
5	一昨日	おととい	the day before yesterday
5	おととし	おととし	year before last
5	大人	おとな	adult
5	お腹	おなか	stomach
5	同じ	おなじ	same, identical
5	お兄さん	おにいさん	(someone else's) older brother (formal)
5	お姉さん	おねえさん	older sister (formal)
5	伯母さん	おばさん	aunt
5	おばあさん	おばあさん	grandmother, female senior-citizen
5	お風呂	おふろ	a bath
5	お弁当	おべんとう	a boxed lunch
5	覚える	おぼえる	to learn, to commit to memory, to remember, to memorize
5	おまわりさん	おまわりさん	policeman (friendly term)
5	重い	おもい	heavy; serious
5	面白い	おもしろい	interesting, amusing
5	泳ぐ	およぐ	to swim
5	降りる	おりる	to get off
5	終る	おわる	to finish, to close
5	音楽	おんがく	Music
5	女	おんな	woman, female
5	女の子	おんなのこ	girl
5	～回	～かい	counter for occurrences (~ times)
5	～階	～かい	counter for stories (floors) of a building
5	外国	がいこく	foreign country; abroad
5	外国人	がいこくじん	foreigner
5	会社	かいしゃ	company, corporation
5	階段	かいだん	stairs
5	買い物	かいもの	shopping
5	買う	かう	to buy
5	返す	かえす	to return something
5	帰る	かえる	to go back, to go home, to return
5	顔	かお	face (body part)
5	かかる	かかる	it takes (amount of time, money) (v.i.)
5	鍵	かぎ	a lock; a key
5	書く	かく	to write
5	学生	がくせい	student
5	～か月	～かげつ	(number of) months
5	掛ける	かける	to put on (e.g., glasses); to hang (e.g., on a wall)
5	かける	かける	to dial/call (e.g., phone); to sit down
5	傘	かさ	umbrella, parasol
5	貸す	かす	to lend
5	風	かぜ	wind, breeze
5	風邪	かぜ	cold, flu
5	方	かた	-- honorific form for 人 (ひと) --; way of doing
5	家族	かぞく	family, members of a family
5	片仮名	かたかな	katakana
5	～月	～がつ	month of year
5	学校	がっこう	a school
5	カップ	カップ	cup
5	家庭	かてい	home; family
5	角	かど	corner (e.g., desk, pavement)
5	かばん	かばん	bag, basket
5	花瓶	かびん	(flower) vase
5	かぶる	かぶる	to wear, to put on (e.g., a hat on the head)
5	紙	かみ	paper
5	カメラ	カメラ	camera
5	火曜日	かようび	Tuesday
5	辛い	からい	hot and spicy; salty
5	体	からだ	body; health
5	借りる	かりる	to borrow, to owe
5	～がる	～がる	feel
5	軽い	かるい	light, non-serious, minor
5	カレー	カレー	curry (abbr. for curry and rice)
5	カレンダー	カレンダー	calendar
5	川	かわ	river
5	～側	～がわ	~ side
5	可愛い	かわいい	cute, adorable
5	漢字	かんじ	kanji; Chinese character
5	木	き	tree, wood, timber
5	黄色	きいろ	yellow
5	黄色い	きいろい	yellow
5	消える	きえる	to vanish, to disappear
5	聞く	きく	to hear, to listen, to ask
5	北	きた	north
5	ギター	ギター	guitar
5	汚い	きたない	dirty, unclean, filthy
5	喫茶店	きっさてん	café
5	切手	きって	postal (postage) stamps
5	切符	きっぷ	a ticket
5	昨日	きのう	yesterday
5	九	きゅう	nine
5	牛肉	ぎゅうにく	beef
5	牛乳	ぎゅうにゅう	milk
5	今日	きょう	today, this day
5	教室	きょうしつ	classroom
5	兄弟	きょうだい	siblings (humble), brothers and sisters
5	去年	きょねん	last year
5	嫌い	きらい	dislike
5	切る	きる	to cut; to hang up (a phone)
5	着る	きる	to put on (clothes above your waist); to wear
5	綺麗	きれい	pretty, clean, tidy
5	キロ	キロ	(abbr.) kilo (kilogram)
5	銀行	ぎんこう	bank
5	金曜日	きんようび	Friday
5	九	く	nine
5	薬	くすり	medicine
5	下さい	ください	(with te-form verb) please do for me
5	果物	くだもの	fruit
5	口	くち	job opening; mouth
5	靴	くつ	shoes, footwear
5	靴下	くつした	socks
5	国	くに	country; place of origin
5	曇り	くもり	cloudiness, cloudy weather
5	曇る	くもる	to become cloudy, to become dim
5	暗い	くらい	dark, gloomy
5	～くらい	～くらい	approximate (quantity)
5	クラス	クラス	a class
5	グラム	グラム	gram
5	来る	くる	to come
5	車	くるま	car, vehicle
5	黒	くろ	black
5	黒い	くろい	black; dark
5	警官	けいかん	police officer
5	今朝	けさ	this morning
5	消す	けす	to erase, to delete, to turn off power
5	結構	けっこう	splendid; enough, tolerably
5	結婚	けっこん (する)	marriage (get married)
5	月曜日	げつようび	Monday
5	玄関	げんかん	entrance (to a house or a building)
5	元気	げんき	health(y), energetic
5	～個	～こ	counter for small items (e.g., fruits, cups)
5	五	ご	five
5	～語	～ご	word, language
5	公園	こうえん	a park
5	交差点	こうさてん	intersection
5	紅茶	こうちゃ	black tea
5	交番	こうばん	police box
5	声	こえ	voice
5	コート	コート	coat; court (e.g., tennis)
5	コーヒー	コーヒー	coffee
5	ここ	ここ	here, this place
5	午後	ごご	afternoon, P.M.
5	九日	ここのか	nine days; ninth day of the month
5	九つ	ここのつ	nine things
5	午前	ごぜん	morning, A.M.
5	答える	こたえる	to answer, to reply
5	こちら	こちら	this person (polite); this way (polite)
5	こっち	こっち	this person; this direction; this side
5	コップ	コップ	a tumbler; a glass
5	今年	ことし	this year
5	言葉	ことば	language; word(s); expression(s)
5	子供	こども	child(ren)
5	この	この	this
5	御飯	ごはん	rice (cooked); meal
5	コピーする	コピーする	to copy
5	困る	こまる	to be bothered, to have difficulty
5	これ	これ	this one
5	～ころ	～ころ	about, toward, approximately (time)
5	今月	こんげつ	this month
5	今週	こんしゅう	this week
5	こんな	こんな	such, like this
5	今晩	こんばん	tonight, this evening
5	さあ	さあ	come now, well
5	～歳	～さい	~ years old
5	財布	さいふ	wallet
5	魚	さかな	fish
5	先	さき	future; recent, previous
5	咲く	さく	to bloom
5	作文	さくぶん	essay; composition
5	差す	さす	to raise (stretch out) hands, to raise (e.g., umbrella)
5	～冊	～さつ	counter for books
5	雑誌	ざっし	magazine, journal
5	砂糖	さとう	sugar
5	寒い	さむい	cold (in reference to weather)
5	さ来年	さらいねん	year after next
5	～さん	～さん	Mr. ~, Ms. ~
5	三	さん	three
5	散歩	さんぽ (する)	walk, stroll
5	四	し	four
5	～時	～じ	~ o'clock (time)
5	塩	しお	salt
5	しかし	しかし	however; but
5	時間	じかん	time
5	～時間	～じかん	~ hours
5	仕事	しごと	work, job, occupation, employment
5	辞書	じしょ	dictionary
5	静か	しずか	quiet, calm
5	下	した	under, below, beneath
5	七	しち	seven
5	質問	しつもん	question, inquiry
5	自転車	じてんしゃ	bicycle
5	自動車	じどうしゃ	automobile
5	死ぬ	しぬ	to die
5	字引	じびき	dictionary
5	自分	じぶん	myself, oneself
5	閉まる	しまる	to close, to be closed
5	閉める	しめる	to close, to shut
5	締める	しめる	to tie, to fasten, to tighten
5	じゃ	じゃ	well, well then
5	写真	しゃしん	a picture; a photograph
5	シャツ	シャツ	shirt
5	シャワー	シャワー	shower
5	十	じゅう	ten
5	～中	～じゅう	during, while
5	～週間	～しゅうかん	~ weeks
5	授業	じゅぎょう	a class (of school)
5	宿題	しゅくだい	homework
5	上手	じょうず	be good at, skillful
5	丈夫	じょうぶ	strong, solid, durable
5	醤油	しょうゆ	soy sauce
5	食堂	しょくどう	cafeteria, dining hall
5	知る	しる	to know, to understand
5	白	しろ	white
5	白い	しろい	white
5	～人	～じん	counter for people
5	新聞	しんぶん	newspaper
5	水曜日	すいようび	Wednesday
5	吸う	すう	to breathe in, to suck
5	スカート	スカート	skirt
5	好き	すき	liking, fondness, love
5	～すぎ	～すぎ	past; to exceed, ~ too much
5	少ない	すくない	a little; a few
5	すぐに	すぐに	immediately, soon
5	少し	すこし	little, few
5	涼しい	すずしい	cool, refreshing (in reference to weather)
5	～ずつ	～ずつ	at a time
5	ストーブ	ストーブ	heater (lit: stove)
5	スプーン	スプーン	spoon
5	スポーツ	スポーツ	sport(s)
5	ズボン	ズボン	trousers
5	住む	すむ	to reside, to live in
5	する	する	to do, to try; to wear small items (e.g., necktie, watch, etc.)
5	座る	すわる	to sit
5	背	せい	(one's) height, stature
5	生徒	せいと	student; pupil
5	セーター	セーター	sweater
5	石鹸	せっけん	soap
5	背広	せびろ	men's suit
5	狭い	せまい	narrow; not spacious
5	ゼロ	ゼロ	zero
5	千	せん	thousand
5	先月	せんげつ	last month
5	先週	せんしゅう	last week
5	先生	せんせい	teacher, professor; master; doctor
5	洗濯	せんたく	washing, laundry
5	全部	ぜんぶ	all, entire, whole
5	そう	そう	yes; appears, to be the case
5	掃除	そうじ (する)	cleaning, sweeping
5	そうして	そうして	and, like that
5	そこ	そこ	that place, there; bottom, sole
5	そちら	そちら	over there
5	そっち	そっち	over there
5	外	そと	outside, exterior
5	その	その	that
5	そば	そば	near, close, beside; Japanese traditional buckwheat noodle
5	空	そら	sky
5	それ	それ	that one
5	それから	それから	and then, after that
5	それでは	それでは	in that situation, well then...
5	～台	～だい	counter for vehicles; machines
5	大学	だいがく	college; university
5	大使館	たいしかん	embassy
5	大丈夫	だいじょうぶ	It's ok (all right); No need to worry; Everything is under control
5	大好き	だいすき	very like-able, like very much
5	大切	たいせつ	important
5	台所	だいどころ	kitchen
5	大変	たいへん	very; difficult, hard
5	高い	たかい	tall, high; expensive
5	～だけ	～だけ	only ~, just ~, as ~
5	沢山	たくさん	many, much
5	タクシー	タクシー	taxi
5	出す	だす	to take (something) out; to hand in (something)
5	～たち	～たち	plural suffix
5	立つ	たつ	to stand up
5	たて	たて	length, height
5	建物	たてもの	building
5	楽しい	たのしい	enjoyable, fun
5	頼む	たのむ	to request, to ask (a favor)
5	たばこ	たばこ	tobacco, cigarettes
5	多分	たぶん	perhaps, probably, maybe
5	食べ物	たべもの	food
5	食べる	たべる	to eat
5	卵	たまご	egg
5	誰	だれ	who
5	誰か	だれか	someone
5	誕生日	たんじょうび	birthday
5	段々	だんだん	gradually, by degrees
5	小さい	ちいさい	small, little
5	小さな	ちいさな	small, little
5	近い	ちかい	near, close by, short
5	違う	ちがう	to be different; to differ; wrong
5	近く	ちかく	nearby; in the neighborhood
5	地下鉄	ちかてつ	underground train, subway
5	地図	ちず	a map
5	父	ちち	(my) father
5	茶色	ちゃいろ	brown
5	茶碗	ちゃわん	rice bowl
5	～中	～ちゅう	during, while ~ing
5	丁度	ちょうど	just, right, exactly
5	ちょっと	ちょっと	a little, somewhat; just a little, somewhat
5	一日	ついたち	one day; first day of the month
5	使う	つかう	to use
5	疲れる	つかれる	to get (become) tired; to become fatigued
5	次	つぎ	next
5	着く	つく	to arrive at, to reach
5	机	つくえ	desk
5	作る	つくる	to make, to create
5	つける	つける	to turn on (e.g., a light); to take
5	勤める	つとめる	to work (for)
5	つまらない	つまらない	boring, dull; insignificant
5	冷たい	つめたい	cold (things, people)
5	強い	つよい	strong, powerful
5	手	て	hand
5	テープ	テープ	tape
5	テープレコーダー	テープレコーダー	tape recorder
5	テーブル	テーブル	table
5	出かける	でかける	to go out; to depart
5	手紙	てがみ	letter
5	できる	できる	to be able to (to accomplish)
5	出口	でぐち	an exit
5	テスト	テスト	test
5	では	では	then, well, so
5	デパート	デパート	(abbr.) department store
5	でも	でも	but, however
5	出る	でる	to appear, to leave
5	テレビ	テレビ	television, TV
5	天気	てんき	weather
5	電気	でんき	electricity, (electric) light
5	電車	でんしゃ	electric train
5	電話	でんわ	a telephone
5	戸	と	door (Japanese style)
5	～度	～ど	counter for occurrences; ~ degree; ~ point
5	ドア	ドア	door (Western style)
5	トイレ	トイレ	bathroom; toilet
5	どう	どう	how, in what way
5	どうして	どうして	why, for what reason
5	どうぞ	どうぞ	please, kindly, by all means
5	動物	どうぶつ	animal
5	どうも	どうも	Thank you; somehow; no matter how hard one may try
5	十	(〜を) とお	ten (~)
5	遠い	とおい	far (away), distant
5	十日	とおか	ten days; tenth day of the month
5	～時	～とき	at the time of ~
5	時々	ときどき	sometimes
5	時計	とけい	a watch; a clock
5	どこ	どこ	where, what place
5	所	ところ	place
5	年	とし	year, age
5	図書館	としょかん	library
5	どちら	どちら	which (one) (way); where (polite)
5	どっち	どっち	which one, which way
5	とても	とても	very (much), greatly, exceedingly
5	どなた	どなた	who
5	隣	となり	next to, next door to
5	どの	どの	which
5	飛ぶ	とぶ	to fly, to hop
5	止まる	とまる	to come to a halt
5	友達	ともだち	friend
5	土曜日	どようび	Saturday
5	鳥	とり	chicken (lit., bird)
5	鶏肉	とりにく	chicken meat
5	取る	とる	to take (a class); to get (a grade)
5	撮る	とる	to take (a photo), to make (a film)
5	どれ	どれ	which one
5	どんな	どんな	what, what kind of
5	ない	ない	there isn't, doesn't have
5	ナイフ	ナイフ	knife
5	中	なか	inside, middle, among
5	長い	ながい	long, lengthy
5	鳴く	なく	to make sound (animal)
5	無くす	なくす	to lose something
5	なぜ	なぜ	why (same as どうして)
5	夏	なつ	summer
5	夏休み	なつやすみ	summer vacation
5	～など	～など	et cetera
5	七つ	ななつ	seven things
5	何	なん	what
5	七日	なのか	seven days; seventh day (of the month)
5	名前	なまえ	name
5	習う	ならう	to learn
5	並ぶ	ならぶ	to line up, to stand in a line (v.i.)
5	並べる	ならべる	to put (things) side by side; to line up
5	なる	なる	to become
5	何～	なん～	what sort of ~
5	二	に	two
5	にぎやか	にぎやか	bustling, busy
5	肉	にく	meat
5	西	にし	west
5	～日	～にち	~ day of the month, for ~ days
5	日曜日	にちようび	Sunday
5	荷物	にもつ	luggage; baggage
5	ニュース	ニュース	news
5	庭	にわ	garden
5	～人	～にん	counter for people
5	脱ぐ	ぬぐ	to take off (clothes)
5	温い	ぬるい	lukewarm
5	ネクタイ	ネクタイ	tie, necktie
5	猫	ねこ	cat
5	寝る	ねる	to sleep; to go to sleep; to go to bed
5	～年	～ねん	~ years
5	ノート	ノート	notebook
5	登る	のぼる	to climb
5	飲み物	のみもの	drink, beverage
5	飲む	のむ	to drink
5	乗る	のる	to get on, to ride in, to board
5	歯	は	tooth
5	パーティー	パーティー	a party
5	はい	はい	yes
5	～杯	～はい	counter for cupfuls
5	灰皿	はいざら	ashtray
5	入る	はいる	to enter, to contain, to hold
5	葉書	はがき	postcard
5	はく	はく	to put on (items below your waist)
5	箱	はこ	box
5	橋	はし	bridge
5	箸	はし	chopsticks
5	始まる	はじまる	(something) begins
5	初め	はじめ	beginning, start
5	初めて	はじめて	for the first time
5	走る	はしる	to run
5	バス	バス	bus; bath; bass
5	バター	バター	butter
5	二十歳	はたち	20 years old
5	働く	はたらく	to work
5	八	はち	eight
5	二十日	はつか	twenty days, twentieth (day of the month)
5	花	はな	flower
5	鼻	はな	nose
5	話	はなし	talk (chat), story
5	話す	はなす	to speak
5	母	はは	(my) mother
5	早い	はやい	early
5	速い	はやい	fast, quick
5	春	はる	spring
5	貼る	はる	to post; to paste; to attach
5	晴れ	はれ	clear (sunny) weather
5	晴れる	はれる	to be sunny
5	半	はん	half (e.g., にじはん | half-past two)
5	晩	ばん	evening
5	～番	～ばん	~st; ~th best
5	パン	パン	bread
5	ハンカチ	ハンカチ	handkerchief
5	番号	ばんごう	number, series of digits
5	晩御飯	ばんごはん	dinner, evening meal
5	半分	はんぶん	half
5	東	ひがし	east
5	～匹	～ひき	counter for small animals
5	引く	ひく	to pull, to draw; subtract
5	弾く	ひく	to play (a string instrument or piano)
5	低い	ひくい	short, low
5	飛行機	ひこうき	airplane
5	左	ひだり	left hand side
5	人	ひと	man, person
5	一つ	ひとつ	one thing
5	一月	ひとつき	one month
5	一人	ひとり	one person
5	暇	ひま	free time, leisure
5	百	ひゃく	hundred
5	病院	びょういん	hospital
5	病気	びょうき	illness; sickness
5	平仮名	ひらがな	hiragana
5	昼	ひる	noon, daytime
5	昼御飯	ひるごはん	lunch, midday meal
5	広い	ひろい	spacious; wide; broad
5	フィルム	フィルム	film (roll of)
5	封筒	ふうとう	envelope
5	プール	プール	swimming pool
5	フォーク	フォーク	fork
5	吹く	ふく	to blow (wind, etc.)
5	服	ふく	clothes
5	二つ	ふたつ	two things
5	豚肉	ぶたにく	pork
5	二人	ふたり	two people
5	二日	ふつか	two days; second day of the month
5	太い	ふとい	fat, thick
5	冬	ふゆ	winter
5	降る	ふる	to precipitate, to fall (e.g., rain, snow, etc.)
5	古い	ふるい	old (in reference to objects, not people), aged, ancient
5	～分	～ふん	~ minutes
5	文章	ぶんしょう	sentence, text
5	ページ	ページ	a page
5	下手	へた	unskillful, poor
5	ベッド	ベッド	bed
5	ペット	ペット	pet
5	部屋	へや	a room
5	辺	へん	area, vicinity
5	ペン	ペン	pen
5	勉強	べんきょう (する)	study
5	便利	べんり	convenient, handy
5	帽子	ぼうし	hat; cap
5	ボールペン	ボールペン	ball-point pen
5	外	ほか	other, the rest
5	ポケット	ポケット	pocket
5	欲しい	ほしい	to want, in need of
5	ポスト	ポスト	mailbox; post, position
5	細い	ほそい	thin, slender, fine
5	ボタン	ボタン	button
5	ホテル	ホテル	hotel
5	本	ほん	book
5	～本	～ほん	counter for long cylindrical things
5	本棚	ほんだな	bookshelf
5	本当	ほんとう	real, true
5	～枚	～まい	counter for flat things
5	毎朝	まいあさ	every morning
5	毎月	まいげつ	every month, monthly
5	毎週	まいしゅう	every week
5	毎日	まいにち	every day
5	毎年	まいねん	every year, yearly, annually
5	毎晩	まいばん	every night
5	前	まえ	before, in front
5	～前	～まえ	in front of ~
5	曲る	まがる	to turn, to bend
5	まずい	まずい	terrible (in reference to food), unappetizing, unpleasant (taste)
5	また	また	and; furthermore
5	まだ	まだ	yet, still, besides
5	町	まち	town; city
5	待つ	まつ	to wait
5	まっすぐ	まっすぐ	straight (ahead), direct
5	マッチ	マッチ	match
5	窓	まど	window
5	丸い	まるい	round, circular
5	万	まん	ten thousand
5	万年筆	まんねんひつ	fountain pen
5	磨く	みがく	to brush (teeth); to polish
5	右	みぎ	right hand side
5	短い	みじかい	short (length)
5	水	みず	water
5	店	みせ	store, shop
5	見せる	みせる	to show, to display
5	道	みち	road, street; way, directions
5	三日	みっか	three days, third day of the month
5	三つ	みっつ	three things
5	緑	みどり	green
5	皆さん	みなさん	all of you, everyone
5	南	みなみ	South
5	耳	みみ	ear
5	見る	みる	to see, to look
5	みんな	みんな	all, everyone, everybody
5	六日	むいか	six days; sixth day of month
5	向こう	むこう	beyond, over there
5	難しい	むずかしい	difficult
5	六つ	むっつ	six things
5	村	むら	village
5	目	め	eye(s)
5	メートル	メートル	meter
5	眼鏡	めがね	eye glasses
5	もう	もう	already; again; more
5	木曜日	もくようび	Thursday
5	もしもし	もしもし	Hello? (used on the phone)
5	持つ	もつ	to hold, to carry; to possess
5	もっと	もっと	more
5	物	もの	thing (concrete object)
5	門	もん	gate
5	問題	もんだい	a problem
5	～屋	～や	~ shop
5	八百屋	やおや	greengrocer
5	野菜	やさい	vegetable
5	易しい	やさしい	easy, plain, simple
5	安い	やすい	inexpensive; cheap (things)
5	休み	やすみ	holiday; day off; absence
5	休む	やすむ	to rest, to have a break, to get time off
5	八つ	やっつ	eight things
5	山	やま	mountain
5	やる	やる	to do; to give (to pets, parents, siblings, etc.)
5	夕方	ゆうがた	late afternoon (typically just before dinner time), evening
5	夕飯	ゆうはん	dinner, supper, evening meal
5	郵便局	ゆうびんきょく	post office
5	昨夜	ゆうべ	last night
5	有名	ゆうめい	famous
5	雪	ゆき	snow
5	ゆっくりと	ゆっくりと	slowly, at ease
5	八日	ようか	eight days; eighth day of the month
5	洋服	ようふく	Western-style clothes
5	よく	よく	frequently, often (much); well, skillfully
5	横	よこ	beside; side; width
5	四日	よっか	four days; fourth day of the month
5	四つ	よっつ	four things
5	呼ぶ	よぶ	to call (one's name); to invite
5	読む	よむ	to read
5	夜	よる	evening, night
5	弱い	よわい	weak
5	来月	らいげつ	next month
5	来週	らいしゅう	next week
5	来年	らいねん	next year
5	ラジオ	ラジオ	radio
5	ラジオカセ	ラジオカセ	radio cassette player
5	りっぱ	りっぱ	splendid, fine
5	留学生	りゅうがくせい	international student
5	両親	りょうしん	parents (lit., both parents)
5	料理	りょうり	cooking; cuisine
5	旅行	りょこう	travel, trip
5	零	れい	zero, nought
5	冷蔵庫	れいぞうこ	refrigerator
5	レコード	レコード	record
5	レストラン	レストラン	restaurant
5	練習	れんしゅう (する)	(to) practice
5	廊下	ろうか	corridor
5	六	ろく	six
5	ワイシャツ	ワイシャツ	shirt (lit: white shirt), business shirt
5	若い	わかい	young
5	分かる	わかる	to understand
5	忘れる	わすれる	to forget
5	私	わたし	I, myself
5	私	わたくし	I (formal), myself, private affairs
5	渡す	わたす	to hand (something) over (v.t.); to get across
5	渡る	わたる	to cross over, to go across
5	悪い	わるい	bad, sinful; inferior
4	踏む	ふむ	to step on, to tread on
4	～区	～く	~ district, ~ ward, ~ borough
4	すっと	すっと	straight, quickly
4	盗む	ぬすむ	to steal; to rob
4	大抵	たいてい	generally, usually
4	とうとう	とうとう	finally, at last
4	ガソリン	ガソリン	gasoline, petrol
4	鳴る	なる	to sound, to ring (v.i.)
4	しっかり	しっかり	firmly, steady
4	生きる	いきる	to live
4	苦い	にがい	bitter
4	沸く	わく	to boil, to grow hot
4	意見	いけん	opinion, view, idea
4	やはり	やはり	as I thought, absolutely
4	漫画	まんが	comic (book), cartoon
4	ステレオ	ステレオ	stereo
4	医学	いがく	medical science
4	テキスト	テキスト	text; text book
4	～月	～つき	month
4	折る	おる	to snap, to break; to bend
4	～会	～かい	~ meeting
4	うかがう	うかがう	to ask
4	聞こえる	きこえる	to be heard, to be audible
4	僕	ぼく	I (used by men towards those of equal or lower status)
4	必ず	かならず	surely, certainly
4	壊す	こわす	to break, to break down
4	怒る	おこる	to get angry; to scold angrily
4	床屋	とこや	barber's (shop)
4	オートバイ	オートバイ	motorcycle (lit: auto-bi(ke))
4	運動	うんどうする	exercise
4	止む	やむ	to cease, to stop
4	もし	もし	if
4	表	おもて	surface; front; outside
4	大学生	だいがくせい	college student, university student
4	運転手	うんてんしゅ	driver (by occupation)
4	予習	よしゅう	preparation of lessons (for class)
4	心配	しんぱいする	worry, concern
4	別	べつ	distinction, different
4	非常に	ひじょうに	extremely; very
4	お宅	おたく	(someone else's) house; home -- polite word for 家 (いえ) --
4	柔らかい	やわらかい	soft (in reference to texture), tender
4	拾う	ひろう	to pick up (something), to find
4	～ございます	～ございます	to be (polite), to exist
4	気	き	spirit, mood
4	比べる	くらべる	to compare
4	ほとんど	ほとんど	mostly, almost
4	つもり	つもり	intention, plan
4	郊外	こうがい	suburb, outskirts
4	だめ	だめ	useless, no good, hopeless
4	売り場	うりば	place where things are sold
4	正月	しょうがつ	New Year, New Year's Day
4	規則	きそく	rule, regulation
4	うん	うん	yes (informal), all right (ok)
4	発音	はつおん	pronunciation
4	焼く	やく	to bake, to grill
4	屋上	おくじょう	rooftop
4	失礼	しつれい	discourtesy, impoliteness; Excuse me
4	ごみ	ごみ	trash, garbage
4	アフリカ	アフリカ	Africa
4	点	てん	mark, score, grade; point, dot
4	一生懸命	いっしょうけんめい	very hard (as in "to work hard"), with utmost effort
4	今度	こんど	now, this time, near future, one of these days, next time
4	機会	きかい	chance, opportunity
4	建てる	たてる	to build
4	複雑	ふくざつ	complexity, complication
4	彼	かれ	he, boyfriend
4	いらっしゃる	いらっしゃる	-- honorific expression for いく, くる, and いる --
4	布団	ふとん	futon
4	大事	だいじ	important, valuable, serious matter
4	贈り物	おくりもの	a gift; a present
4	泥棒	どろぼう	thief; burglar
4	～製	～せい	made in ~
4	注意	ちゅうい	caution, attention
4	台風	たいふう	typhoon
4	日	ひ	sun, sunshine, day
4	～軒	～けん	counter for houses
4	通る	とおる	to pass (by), to go through
4	過ぎる	すぎる	to exceed, to go beyond
4	レポート	レポート	report
4	葉	は	leaf
4	必要	ひつよう	necessary
4	課長	かちょう	section manager
4	地震	じしん	earthquake
4	すると	すると	and, then
4	止める	やめる	to end, to stop
4	ガラス	ガラス	glass, pane
4	～学部	～がくぶ	department of a university
4	厳しい	きびしい	hard; rigorous; strict
4	エスカレーター	エスカレーター	escalator
4	人口	じんこう	population
4	月	つき	moon
4	絹	きぬ	silk
4	ちっとも	ちっとも	not at all (neg. verb)
4	深い	ふかい	deep, profound
4	壊れる	こわれる	to be broken, to break
4	揺れる	ゆれる	to shake, to sway
4	落る	おちる	to fall, to drop
4	できるだけ	できるだけ	if at all possible, as much as possible
4	悲しい	かなしい	sad, sorrowful
4	中学校	ちゅうがっこう	junior high school pupil
4	ガス	ガス	gas
4	祈る	いのる	to pray; to wish
4	盛ん	さかん	prosperous, active, thriving
4	アルバイト	アルバイト	part-time job
4	起こす	おこす	to wake (someone) up
4	致す	いたす	-- extra-modest expression for する --
4	噛む	かむ	to bite, to chew
4	赤ちゃん	あかちゃん	baby, infant
4	浅い	あさい	shallow, superficial
4	嘘	うそ	lie
4	小説	しょうせつ	novel
4	親	おや	a parent
4	それに	それに	moreover; besides
4	西洋	せいよう	the West, Western countries
4	思う	おもう	to think, to feel
4	パート (タイム)	パート (タイム)	part time (esp. female part time employees)
4	時代	じだい	age, period, epoch, era
4	申し上げる	もうしあげる	(humble)to say, to tell
4	～式	～しき	~ ceremony; ~ style
4	出席	しゅっせきする	attendance
4	～家	～か	person who is specialized in ~
4	迎える	むかえる	to welcome; to meet; to greet
4	触る	さわる	to touch, to feel
4	建て	～だて	~ storied, separate housing
4	社長	しゃちょう	president of a company
4	動物園	どうぶつえん	zoo
4	捕まえる	つかまえる	to catch, to arrest
4	季節	きせつ	season (in reference to weather)
4	寄る	よる	to stop by
4	決まる	きまる	to be set; fixed (v.i.)
4	開く	ひらく	to open; to hold (an event)
4	逃げる	にげる	to escape, to run away
4	だから	だから	so; therefore
4	残念	ざんねん	regret; regrettable
4	畳	たたみ	tatami mat (Japanese straw mat)
4	丁寧	ていねい	polite, courteous, careful
4	地理	ちり	geography
4	さっき	さっき	a little while ago
4	怖い	こわい	scary, frightening
4	包む	つつむ	to wrap, to cover
4	なるべく	なるべく	if possible, as much as possible
4	無理	むり	unreasonable, impossible
4	サンドイッチ	サンドイッチ	sandwich
4	会議室	かいぎしつ	conference room
4	品物	しなもの	goods
4	人形	にんぎょう	doll, figure
4	利用	りよう	use, utilization
4	飾る	かざる	to decorate, to adorn
4	止める	とめる	to stop (something)
4	恥ずかしい	はずかしい	ashamed, embarrassed
4	いくら～ても	いくら～ても	however much one may ~
4	用事	ようじ	business to take care of; tasks; errands
4	ビル	ビル	(abbr.) building
4	けんかする	けんかする	quarrel
4	頑張る	がんばる	to try one's best, to try hard, to persist
4	投げる	なげる	to pitch, to cast away
4	故障	こしょうする	breakdown
4	力	ちから	strength, power
4	受ける	うける	to take (an examination, interview, etc.); to receive
4	気分	きぶん	feeling, mood
4	間違える	まちがえる	to make a mistake
4	そんな	そんな	such, like that, that sort of
4	星	ほし	star
4	場合	ばあい	case, situation
4	やっと	やっと	at last, finally
4	足りる	たりる	to be sufficient; to be enough
4	行う	おこなう	to carry out; to conduct (typically used in written language)
4	ぶどう	ぶどう	grapes
4	無くなる	なくなる	to disappear, to get lost
4	準備	じゅんびする	prepare
4	世界	せかい	world
4	住所	じゅうしょ	address; place of residence
4	再来月	さらいげつ	the month after next
4	林	はやし	woods, forest
4	倍	ばい	double
4	痩せる	やせる	to lose weight
4	線	せん	line, wire
4	戦争	せんそう	war
4	決める	きめる	to decide (v.t.)
4	調べる	しらべる	to check; to look up; to inquire; to search
4	寝坊	ねぼう	sleeping in late
4	パパ	パパ	papa, daddy
4	光る	ひかる	to shine, to glitter
4	夫	おっと	husband
4	雲	くも	cloud
4	坂	さか	slope, hill
4	～(て) しまう	～(て) しまう	to end up ~
4	飛行場	ひこうじょう	airport
4	柔道	じゅうどう	judo
4	決して	けっして	never
4	事務所	じむしょ	office
4	連絡	れんらく	communication, contact, connection
4	小学校	しょうがっこう	elementary school
4	客	きゃく	guest, customer
4	昔	むかし	old days; past
4	美しい	うつくしい	beautiful, lovely
4	捨てる	すてる	throw away (trash), dump, discard
4	なさる	なさる	-- honorific expression for する --
4	事	こと	thing(s), matter(s), fact
4	どんどん	どんどん	quickly and steadily; at a rapid pace
4	試合	しあい	match, game, competition
4	適当	てきとう	fitness, suitability
4	素晴らしい	すばらしい	wonderful; terrific
4	美術館	びじゅつかん	art gallery, art museum
4	文法	ぶんぽう	grammar
4	終わり	おわり	end
4	壁	かべ	wall
4	一度	いちど	once, one time
4	お礼	おれい	expression of gratitude; thanking; gift of appreciation; bow
4	親切	しんせつ	kindness
4	知らせる	しらせる	to notify
4	歯医者	はいしゃ	dentist
4	熱心	ねっしん	enthusiasm
4	始める	はじめる	to start, to begin
4	もらう	もらう	to receive
4	泣く	なく	to cry
4	治る	なおる	to get better; to recover from illness (v.i.)
4	熱	ねつ	fever, temperature
4	お祭り	おまつり	festival
4	水道	すいどう	water service, water line
4	匂い	におい	odor, smell
4	ベル	ベル	bell
4	赤ん坊	あかんぼう	baby
4	おかしい	おかしい	strange; odd; funny
4	事故	じこ	accident
4	変	へん	strange, odd
4	辞典	じてん	encyclopedia, reference book
4	残る	のこる	to remain (v.i.), to be left
4	立てる	たてる	to stand (something) up, to erect (something)
4	くれる	くれる	to give, to do for
4	～員	～いん	member of ~
4	原因	げんいん	cause, origin, source
4	驚く	おどろく	to be surprised, to be astonished
4	いただく	頂く	-- extra-modest expression for たべる and のむ; humble expression for もらう --
4	祖母	そぼ	grandmother
4	場所	ばしょ	place, location
4	答	こたえ	answer, response
4	もちろん	もちろん	certainly, of course
4	漬ける	つける	to soak, to moisten, to pickle
4	受付	うけつけ	reception(ist) desk
4	内	うち	within, inside
4	スクリーン	スクリーン	screen
4	増える	ふえる	to increase, to multiply
4	または	または	or, otherwise
4	けがする	けがする	injury (to animate object), hurt
4	以下	いか	less than, below
4	選ぶ	えらぶ	to choose; to select
4	～ばかり	～ばかり	just did ~, only
4	心	こころ	heart, mind
4	～だす	～だす	to start doing ~
4	サラダ	サラダ	salad
4	届ける	とどける	to deliver (v.t.)
4	挨拶	あいさつする	greet(ing)
4	景色	けしき	scenery, landscape
4	確か	たしか	if I remember correctly; certain, definite
4	ステーキ	ステーキ	steak
4	食料品	しょくりょうひん	foodstuff, groceries
4	森	もり	forest
4	以内	いない	within, less (no more) than
4	予定	よてい	plans, arrangement, schedule
4	オーバー	オーバー	overcoat; over, exceeding, exaggeration
4	乾く	かわく	to get dry
4	石	いし	stone
4	思い出す	おもいだす	to recall, to remember
4	踊る	おどる	to dance
4	細かい	こまかい	small; fine, minute
4	塗る	ぬる	to paint, to plaster
4	ご主人	ごしゅじん	(your, her) husband
4	珍しい	めずらしい	unusual, rare
4	用	よう	errand, task, business (to take care of)
4	公務員	こうむいん	government worker, public servant
4	お嬢さん	おじょうさん	(someone's) daughter (polite)
4	用意	ようい	preparation
4	探す	さがす	to search, to seek, to look for
4	形	かたち	shape
4	運転	うんてんする	driving
4	すっかり	すっかり	all, completely
4	アナウンサー	アナウンサー	announcer
4	お土産	おみやげ	souvenir
4	消しゴム	けしゴム	eraser
4	旅館	りょかん	a Japanese inn
4	海岸	かいがん	coast, seashore
4	寂しい	さびしい	lonely, lonesome
4	火	ひ	fire
4	育てる	そだてる	to raise (v.t.); to bring up
4	味噌	みそ	miso, bean paste
4	お祝い	おいわい	congratulation, celebration
4	乗り物	のりもの	vehicle
4	案内	あんないする	information, guidance
4	通う	かよう	to go back and forth; to commute
4	連れる	つれる	to lead, to take (a person)
4	技術	ぎじゅつ	technique, technology, skill
4	小鳥	ことり	small bird
4	下宿	げしゅく	lodging, boarding house
4	ジャム	ジャム	jam
4	招待	しょうたいする	invitation
4	鏡	かがみ	mirror
4	はず	はず	it should be so
4	法律	ほうりつ	law
4	進む	すすむ	to advance, to proceed
4	楽む	たのしむ	to enjoy
4	貿易	ぼうえき	trade
4	反対	はんたい	oppose, opposition, resistance
4	おる	おる	-- extra-modest expression for いる --
4	申す	もうす	-- extra-modest (humble) expression for 言う (いう) --
4	試験	しけん	an exam
4	真面目	まじめ	diligent, serious
4	ごらんになる	ごらんになる	-- honorific expression for みる --
4	店員	てんいん	clerk; shop-employee
4	泊まる	とまる	to stay (over night) (v.i.)
4	よろしい	よろしい	(hon.) good, OK, all right
4	今夜	こんや	this evening, tonight
4	おつり	おつり	change; balance of money returned to the purchaser
4	チェックする	チェックする	check
4	会話	かいわ	conversation
4	空気	くうき	air, atmosphere
4	交通	こうつう	traffic, transportation
4	ワープロ	ワープロ	word processor
4	喜ぶ	よろこぶ	to rejoice, to be delighted, to be glad
4	急行	きゅうこう	express train or bus
4	皆	みな	everyone
4	味	あじ	flavor, taste
4	空港	くうこう	airport
4	手袋	てぶくろ	glove(s)
4	校長	こうちょう	principal, headmaster
4	ごちそう	ごちそう	feast, treating (someone)
4	踊り	おどり	dance
4	興味	きょうみ	interest (in something)
4	引っ越す	ひっこす	to move to a new place of residence
4	冷房	れいぼう	cooling, air conditioning
4	都合	つごう	circumstances, convenience
4	遠慮	えんりょする	restraint, reserve, hesitate
4	亡くなる	なくなる	to pass away
4	科学	かがく	science
4	はっきり	はっきり	clearly, distinctly
4	差し上げる	さしあげる	-- humble expression for あげる --
4	気持ち	きもち	feeling, sensation, mood
4	祖父	そふ	grandfather
4	港	みなと	harbor, port
4	予約	よやく	reservation
4	凄い	すごい	terrific, great
4	入学	にゅうがくする	entry to school or university
4	片付ける	かたづける	to (clean) tidy up (v.t.), to put away
4	写す	うつす	to copy (v.t.); to photograph
4	パソコン	パソコン	(personal) computer
4	部長	ぶちょう	department (division) manager
4	火事	かじ	fire
4	足す	たす	to add (numbers)
4	教会	きょうかい	church
4	彼ら	かれら	they (usually male)
4	一杯	いっぱい	full, to the utmost
4	アメリカ	アメリカ	America, U.S.A.
4	男性	だんせい	man; male
4	理由	りゆう	reason
4	生産	せいさんする	production; to produce
4	着物	きもの	kimono; Japanese traditional dress
4	おもちゃ	おもちゃ	a toy
4	暮れる	くれる	to get dark, to come to an end
4	釣る	つる	to fish
4	～ちゃん	～ちゃん	suffix for familiar (female) person
4	打つ	うつ	to hit, to strike
4	あんな	あんな	such, like that
4	謝る	あやまる	to apologize
4	昼間	ひるま	daytime, during the day
4	教育	きょういく	education
4	女性	じょせい	woman
4	米	こめ	uncooked rice
4	邪魔	じゃま	hindrance, intrusion
4	国際	こくさい	international
4	隅	すみ	corner
4	伺う	うかがう	humble form of 行く (いく), 聞く (きく) and 来る (くる)
4	再来週	さらいしゅう	the week after next
4	夢	ゆめ	a dream
4	喉	のど	throat
4	最近	さいきん	recently, nowadays, in recent years, most recent, latest
4	周り	まわり	surroundings
4	歴史	れきし	history
4	不便	ふべん	inconvenience
4	血	ち	blood
4	～続ける	～つづける	to continue doing ~
4	毛	け	hair, fur
4	ひどい	ひどい	terrible, awful, unfair, cruel
4	例えば	たとえば	for example, e.g.
4	中々	なかなか	very, considerably, quite
4	随分	ずいぶん	extremely
4	～やすい	～やすい	easy to do ~
4	押し入れ	おしいれ	closet
4	電灯	でんとう	electric light
4	叱る	しかる	to scold
4	サンダル	サンダル	sandal
4	びっくりする	びっくりする	to be surprised
4	うまい	うまい	delicious; skillful; fortunate
4	変える	かえる	to change, to alter, to vary
4	講堂	こうどう	auditorium
4	子	こ	child
4	沸かす	わかす	to boil
4	レジ	レジ	register
4	しばらく	しばらく	little while
4	特に	とくに	particularly
4	空く	あく	to open, to become empty (vacant)
4	計画	けいかくする	plan, project, schedule
4	通り	とおり	~ Street, ~ Avenue
4	下着	したぎ	underwear
4	経済	けいざい	economics, finance, economy
4	こう	こう	like this, this way
4	是非	ぜひ	certainly, by all means; without fail
4	裏	うら	reverse side, back
4	為	ため	good, advantage, in order to
4	おいでになる	おいでになる	(hon.) to be
4	変わる	かわる	to change (v.i.), to be transformed, to vary
4	以外	いがい	other than, with the exception of, excepting
4	済む	すむ	to finish, to end
4	ハンバーグ	ハンバーグ	hamburger steak
4	市	し	city
4	引き出し	ひきだし	drawer
4	遊び	あそび	play
4	支度	したくする	preparation
4	～始める	～はじめる	to start doing ~
4	見える	みえる	to be visible; -- polite verb meaning 来る (くる) --
4	十分	じゅうぶん	enough
4	音	おと	sound, note
4	きっと	きっと	surely, definitely, undoubtedly, certainly
4	まず	まず	first (of all), to start with
4	遠く	とおく	far away, distant
4	大体	だいたい	approximately; in most cases; in general; to begin with (same as もともと)
4	折れる	おれる	to break, to be folded, to give in; to turn (a corner)
4	正しい	ただしい	correct
4	輸入	ゆにゅう	import
4	返事	へんじ	reply, answer
4	都	と	metropolitan
4	産業	さんぎょう	industry
4	伝える	つたえる	to convey (a message); to tell, to report
4	お金持ち	かねもち	rich person
4	説明	せつめい	explanation
4	島	しま	island
4	道具	どうぐ	tool
4	滑る	すべる	to slide, to slip
4	それほど	それほど	to that degree; extent
4	以上	いじょう	more than; this is all
4	～まま	～まま	as it is
4	特急	とっきゅう	limited express (train faster than an express)
4	プレゼント	プレゼント	present, gift
4	～(に) よると	～(に) よると	according to ~
4	妻	つま	wife (humble)
4	帰り	かえり	return, coming back
4	具合	ぐあい	condition, state, health
4	堅	かたい	solid, hard, firm
4	駐車場	ちゅうしゃじょう	parking lot
4	スーツ	スーツ	suit
4	危険	きけん	danger, risk, hazard
4	髪	かみ	hair
4	天気予報	てんきよほう	weather forecast
4	彼女	かのじょ	girlfriend; she
4	間	あいだ	space, interval
4	卒業	そつぎょう	graduation
4	それで	それで	and (conj.), thereupon, because of that
4	枝	えだ	branch, twig
4	専門	せんもん	major; speciality
4	そろそろ	そろそろ	gradually, soon
4	送る	おくる	to send, to dispatch
4	あげる	あげる	to give
4	騒ぐ	さわぐ	to make noise, to clamor
4	尋ねる	たずねる	to inquire (same as 質問する)
4	放送	ほうそうする	broadcasting
4	政治	せいじ	politics
4	市民	しみん	citizen
4	ファックス	ファックス	fax
4	負ける	まける	to lose (a game) (v.i.), to be defeated
4	指輪	ゆびわ	(finger) ring
4	田舎	いなか	rural, countryside
4	見つける	みつける	to discover, to find (v.t.)
4	高校生	こうこうせい	high school student
4	講義	こうぎ	a lecture
4	そんなに	そんなに	so much, like that
4	昼休み	ひるやすみ	lunch break, noon recess
4	忘れ物	わすれもの	lost article, something forgotten
4	下りる	おりる	to get down, to go; come down
4	腕	うで	arm (in reference to body)
4	訳	わけ	reason; explanation
4	承知	しょうちする	consent, acceptance
4	日記	にっき	diary, journal
4	高校	こうこう	high school; senior high school
4	似る	にる	to resemble, to be similar
4	～おわる	～おわる	to finish doing ~
4	暖房	だんぼう	heating
4	留守	るす	absence; not at home
4	割合	わりあい	rate, ratio, percentage
4	寺	てら	Buddhist temple
4	慣れる	なれる	to grow accustomed to
4	普通	ふつう	common; usual
4	手伝う	てつだう	to help
4	なるほど	なるほど	I see; I now understand
4	くださる	くださる	(hon.) to give, to confer
4	息子	むすこ	(humble) son
4	お子さん	おこさん	(someone else's) child (polite)
4	会場	かいじょう	venue, meeting place
4	笑う	わらう	to laugh, to smile
4	運ぶ	はこぶ	to transport, to carry
4	文学	ぶんがく	literature
4	光	ひかり	light
4	お見舞い	おみまい	calling on someone who is ill, visit
4	席	せき	a seat
4	～様	～さま	Mr., Mrs., Ms.
4	ご存じ	ごぞんじ	knowing, acquaintance
4	下る	さがる	to descend, to drop, to fall
4	字	じ	letter; character
4	アジア	アジア	Asia
4	褒める	ほめる	to praise; to say nice things
4	空く	すく	to be empty (in reference to people), to be less crowded
4	あ	あ	Ah
4	最も	もっとも	most
4	合う	あう	to fit, to match
4	～代	～だい	~ age; period
4	最後	さいご	last, end
4	値段	ねだん	price
4	退院	たいいんする	leaving hospital
4	展覧会	てんらんかい	exhibition
4	久しぶり	ひさしぶり	it has been a long time; for the first time in a long time
4	カーテン	カーテン	curtain
4	汽車	きしゃ	train (steam)
4	遅れる	おくれる	to (be) become late
4	見つかる	みつかる	to be found (v.i.), to be discovered
4	召し上がる	めしあがる	-- honorific form of 食べる (たべる) and 飲む (のむ) --
4	太る	ふとる	to gain weight
4	注射	ちゅうしゃ	injection
4	様	よう	way, manner, kind
4	～おき	～おき	after every ~
4	最初	さいしょ	beginning, first
4	御～	ご～	honorable ~
4	安心	あんしん	peace of mind, relief
4	直る	なおる	to be fixed
4	集める	あつめる	to collect, to gather (v.t.), to assemble
4	直す	なおす	to correct (v.t.); to fix
4	続く	つづく	to be continued
4	先輩	せんぱい	senior members of a group
4	約束	やくそく	arrangement, appointment, promise
4	世話	せわする	looking after; to look after
4	近所	きんじょ	neighborhood
4	将来	しょうらい	(in the) future; prospects
4	億	おく	hundred million
4	数学	すうがく	mathematics
4	文化	ぶんか	culture
4	払う	はらう	to pay
4	習慣	しゅうかん	custom (in reference to culture)
4	焼ける	やける	to burn, to be roasted
4	君	きみ	you (informal for men)
4	冷える	ひえる	to grow cold, to cool down
4	点く	つく	to be started, to be switched on
4	この間	このあいだ	the other day, recently
4	格好	かっこう	appearance, manner, shape, form, posture
4	かまう	かまう	to mind, to care about, to be concerned about
4	続ける	つづける	to continue, to keep up
4	落す	おとす	to drop, to lose
4	明日	あす	tomorrow
4	出発	しゅっぱつする	departure
4	拝見	はいけんする	(humble) (polite) seeing, look at
4	割れる	われる	to break
4	背中	せなか	back (of body)
4	新聞社	しんぶんしゃ	newspaper company
4	いじめる	いじめる	to bully, to torment
4	回る、回す	まわる、まわす	to go around, to revolve
4	～君	～くん	Mr. (junior) ~, master ~
4	おっしゃる	おっしゃる	-- honorific expression for いう --
4	眠い	ねむい	sleepy, drowsy
4	濡れる	ぬれる	to get wet
4	倒れる	たおれる	to collapse, to break down
4	スーパー (マーケット)	スーパー (マーケット)	supermarket
4	アクセサリー	アクセサリー	accessory
4	考える	かんがえる	to think (about); to consider
4	向かう	むかう	to face, to go towards
4	自由	じゆう	freedom
4	仕方	しかた	way (of doing something)
4	首	くび	neck
4	程	ほど	degree, extent
4	代わり	かわり	substitute, replacement
4	失敗	しっぱい	failure, mistake
4	工業	こうぎょう	(manufacturing) industry
4	移る	うつる	to move (from a house); to transfer (from a department); to shift
4	スーツケース	スーツケース	suitcase
4	ひげ	ひげ	beard
4	研究室	けんきゅうしつ	the professor's office; laboratory
4	工場	こうじょう	factory
4	紹介	しょうかい	an introduction
4	けれど	けれど	but, although
4	舟	ふね	ship, boat
4	動く	うごく	to move
4	～(に) ついて	～(に) ついて	about, concerning
4	コンサート	コンサート	concert
4	虫	むし	insect
4	優しい	やさしい	kind (person), gentle (person), easy (problem)
4	コンピュータ	コンピュータ	computer
4	植える	うえる	to plant
4	両方	りょうほう	both sides, both parties
4	汚れる	よごれる	to become dirty
4	水泳	すいえい	swimming
4	経験	けいけんする	experience
4	勝つ	かつ	to win
4	砂	すな	sand
4	警察	けいさつ	police; police station
4	取り替える	とりかえる	to exchange, to replace
4	急ぐ	いそぐ	to hurry, to be in a hurry, to rush
4	簡単	かんたん	simple
4	参る	まいる	humble expression for 行く and 来る
4	全然	ぜんぜん	not at all; wholly, entirely
4	特別	とくべつ	special
4	復習	ふくしゅう	review (of lessons), revision
4	間に合う	まにあう	to be in time for
4	役に立つ	やくにたつ	to be helpful, to be useful
4	もうすぐ	もうすぐ	very soon; in a few moments; days
4	真中	まんなか	middle, center
4	戻る	もどる	to return (v.i.); to come back
4	研究	けんきゅう	study, research, investigation
4	ケーキ	ケーキ	cake
4	草	くさ	grass
4	込む	こむ	to be crowded
4	この頃	このごろ	these days, nowadays
4	訪ねる	たずねる	to visit
4	下げる	さげる	to lower (v.t.); to hang
4	花見	はなみ	cherry-blossom viewing
4	途中	とちゅう	on the way, midway
4	入院	にゅういんする	hospitalization
4	乗り換える	のりかえる	to transfer (trains), to change (bus, train, etc.)
4	別れる	わかれる	to part from, to separate
4	～町	～ちょう	the town of ~
4	安全	あんぜん	safety, security
4	看護婦	かんごふ	(female) nurse
4	見物	けんぶつ	sightseeing
4	相談	そうだんする	consultation
4	ガソリンスタンド	ガソリンスタンド	gas station, service station
4	テニス	テニス	tennis
4	眠る	ねむる	to sleep
4	上がる	あがる	to rise, to go up
4	翻訳	ほんやく	translation
4	食事	しょくじする	meal
4	お陰	おかげ	thanks or owing to
4	娘	むすめ	daughter (humble)
4	湯	ゆ	hot water
4	競争	きょうそう	competition, contest
4	会議	かいぎ	business meeting; conference
4	湖	みずうみ	lake
4	集まる	あつまる	to gather (v.i.), to collect
4	～にくい	～にくい	difficult to do ~
4	生活	せいかつする	living, life; to live
4	糸	いと	thread
4	関係	かんけい	relation(ship), connection
4	ピアノ	ピアノ	piano
4	～目	～め	number ~ sequence, ~nd; ~th
4	番組	ばんぐみ	broadcast program
4	急	きゅう	urgent, sudden; steep
4	棚	たな	shelves, rack
4	木綿	もめん	cotton
4	輸出	ゆしゅつする	export
4	タイプ	タイプ	type, style
4	すり	すり	pickpocket
4	嬉しい	うれしい	to be happy; to be glad
4	アルコール	アルコール	alcohol
4	ソフト	ソフト	soft; soft hat; software
4	神社	じんじゃ	Shinto shrine
4	大分	だいぶ	fairly well, to a large extent, considerably, pretty much
4	楽しみ	たのしみ	pleasure, joy
4	趣味	しゅみ	hobby; pastime
4	電報	でんぽう	telegram
4	家内	かない	(one's own) wife
4	指	ゆび	finger
4	これから	これから	from now on, after this
4	たまに	たまに	occasionally
4	社会	しゃかい	society
3	作法	さほう	manners, etiquette, propriety
3	様々	さまざま	varied, various
3	冷ます	さます	to cool, to let cool
3	覚ます	さます	to awaken
3	冷める	さめる	to become cool, to wear off
3	覚める	さめる	to wake, to wake up
3	左右	さゆう	left and right; influence
3	皿	さら	plate, dish
3	更に	さらに	furthermore, moreover
3	去る	さる	to leave, to go away
3	猿	さる	monkey
3	騒ぎ	さわぎ	uproar, disturbance
3	参加	さんか	participation
3	参考	さんこう	reference, consultation
3	賛成	さんせい	approval, agreement
3	酸性	さんせい	acidity
3	酸素	さんそ	oxygen
3	氏	し	family name, lineage
3	詩	し	poem; poetry
3	幸せ	しあわせ	happiness, blessing
3	ジーンズ	ジーンズ	jeans
3	ジェット機	ジェットき	jet plane
3	四角	しかく	square
3	直に	じかに	immediately, readily, directly
3	しかも	しかも	moreover, furthermore, besides, plus
3	四季	しき	four seasons
3	直	じき	immediately, soon, shortly
3	時期	じき	time, season, period
3	支給	しきゅう	payment, allowance
3	至急	しきゅう	urgent, pressing
3	しきりに	しきりに	frequently, repeatedly, eagerly
3	刺激	しげき	stimulus, impetus, incentive
3	資源	しげん	resources
3	事件	じけん	event, affair, incident
3	時刻	じこく	time, hour
3	自殺	じさつ	suicide
3	事実	じじつ	fact, truth, reality
3	支出	ししゅつ	expenditure, expenses
3	事情	じじょう	circumstances, situation, reasons
3	詩人	しじん	poet
3	自身	じしん	oneself
3	沈む	しずむ	to sink; to feel depressed
3	自然	しぜん	nature, spontaneous
3	思想	しそう	thought, idea
3	舌	した	tongue
3	次第	しだい	order; circumstances; immediate(ly)
3	従う	したがう	to abide (by the rules), to obey
3	したがって	したがって	therefore, consequently
3	親しい	したしい	intimate, close (e.g., friend)
3	質	しつ	quality, nature (of person)
3	失業	しつぎょう	unemployment
3	湿気	しっけ	moisture, humidity, dampness
3	実験	じっけん	lab work; experiment
3	実現	じつげん	implementation, materialization, realization
3	実行	じっこう	practice, execution (e.g., program), realization
3	実際	じっさい	in fact; in actuality
3	実施	じっし	enforcement, carry out, operation
3	湿度	しつど	humidity
3	じっと	じっと	patiently, quietly
3	実に	じつに	indeed, truly, surely
3	実は	じつは	actually; in fact
3	失望	しつぼう	disappointment, despair
3	実力	じつりょく	ability; force
3	支店	してん	branch store (office)
3	指導	しどう	leadership, guidance, coaching
3	自動	じどう	automatic, self-motion
3	児童	じどう	children, juvenile
3	品	しな	thing, article, goods
3	支配	しはい	rule, control, direction
3	芝居	しばい	play, drama
3	しばしば	しばしば	often, again and again, frequently
3	芝生	しばふ	lawn
3	支払	しはらい	payment
3	支払う	しはらう	to pay
3	死亡	しぼう	death
3	資本	しほん	funds, capital
3	姉妹	しまい	sisters
3	しまった (かん)	しまった (かん)	Damn it!
3	自慢	じまん	pride, boast
3	地味	じみ	quiet, plain, conservative
3	示す	しめす	to show, to indicate
3	占める	しめる	to take up; to account for
3	湿る	しめる	to be wet, to be damp
3	下	しも	under, below, beneath
3	霜	しも	frost
3	借金	しゃっきん	debt, loan, liabilities
3	しゃべる	しゃべる	to talk, to chat, to chatter (same as 話す (はなす))
3	週	しゅう	week
3	州	しゅう	state, province
3	銃	じゅう	gun
3	周囲	しゅうい	surroundings, circumference, environs
3	収穫	しゅうかく	harvest, crop, ingathering
3	宗教	しゅうきょう	religion
3	重視	じゅうし	importance, stress
3	就職	しゅうしょく	finding employment
3	ジュース	ジュース	juice, soft drink; deuce
3	修正	しゅうせい	amendment, correction
3	重体	じゅうたい	seriously ill, critical state
3	渋滞	じゅうたい	congestion (e.g., traffic), delay
3	重大	じゅうだい	serious, important
3	住宅	じゅうたく	resident, housing
3	集団	しゅうだん	group, mass
3	集中	しゅうちゅう	concentration, focusing the mind
3	収入	しゅうにゅう	income, revenue
3	住民	じゅうみん	inhabitants, residents
3	重要	じゅうよう	important, essential
3	修理	しゅうり	repairing, mending
3	主義	しゅぎ	doctrine, cause, principle
3	宿泊	しゅくはく	lodging
3	手術	しゅじゅつ	surgical operation
3	首相	しゅしょう	Prime Minister
3	手段	しゅだん	means, way, measure
3	主張	しゅちょう	claim, insistence, assertion
3	出場	しゅつじょう	participation
3	出身	しゅっしん	come from
3	出版	しゅっぱん	publication
3	首都	しゅと	capital city
3	主婦	しゅふ	housewife
3	主要	しゅよう	chief, main
3	需要	じゅよう	demand
3	種類	しゅるい	variety, kind
3	順	じゅん	order, turn
3	瞬間	しゅんかん	moment, second
3	順調	じゅんちょう	doing well
3	順番	じゅんばん	turn (in line), order of things
3	使用	しよう	use (same as 使うこと (つかうこと)), application, employment, utilization
3	小	しょう	small
3	章	しょう	chapter, section; medal
3	賞	しょう	prize, award
3	上	じょう	first volume; superior quality; governmental
3	障害	しょうがい	obstacle, impediment
3	奨学金	しょうがくきん	scholarship
3	乗客	じょうきゃく	passenger
3	上京	じょうきょう	proceeding to the capital (Tokyo)
3	状況	じょうきょう	state of affairs, situation
3	条件	じょうけん	conditions, terms
3	正午	しょうご	noon, mid-day
3	正直	しょうじき	honesty, integrity, frankness
3	常識	じょうしき	common sense
3	少女	しょうじょ	young girl
3	少々	しょうしょう	a little; short (time) (formal for 少し (すこし))
3	症状	しょうじょう	symptoms, condition
3	生じる	しょうじる	to occur, to arise, to be generated
3	状態	じょうたい	condition, situation
3	上達	じょうたつ	improvement, advance
3	冗談	じょうだん	a joke
3	上等	じょうとう	first class, very good
3	衝突	しょうとつ	collision, conflict
3	商人	しょうにん	trader, shopkeeper, merchant
3	承認	しょうにん	recognition, approval
3	少年	しょうねん	boys, juveniles
3	商売	しょうばい	trade, business, commerce
3	消費	しょうひ	consumption, expenditure
3	商品	しょうひん	commodity, merchandise
3	賞品	しょうひん	prize, trophy
3	消防	しょうぼう	fire fighting, fire department
3	情報	じょうほう	information, (military) intelligence
3	証明	しょうめい	proof, verification
3	省略	しょうりゃく	omission, abbreviation, abridgment
3	女王	じょおう	queen
3	職	しょく	employment
3	職業	しょくぎょう	occupation, business
3	食卓	しょくたく	dining table
3	食品	しょくひん	foodstuff
3	植物	しょくぶつ	plant, vegetation
3	食物	しょくもつ	food, foodstuff
3	食欲	しょくよく	appetite (for food)
3	食料	しょくりょう	food
3	食糧	しょくりょう	provisions, rations
3	書斎	しょさい	study, den
3	女子	じょし	woman, girl
3	助手	じょしゅ	helper, assistant
3	徐々に	じょじょに	slowly, little by little
3	署名	しょめい	signature
3	書物	しょもつ	books
3	女優	じょゆう	actress
3	処理	しょり	processing, treatment, disposition
3	書類	しょるい	documents, official papers
3	知らせ	しらせ	notice
3	尻	しり	buttocks, bottom
3	知合い	しりあい	acquaintance
3	印	しるし	mark; symbol; evidence
3	城	しろ	castle
3	進学	しんがく	going on to university
3	神経	しんけい	nerve, sensitivity
3	真剣	しんけん	seriousness, earnestness
3	信仰	しんこう	(religious) faith, belief
3	信号	しんごう	traffic lights, signal, semaphore
3	人工	じんこう	artificial, man made, human work,
3	深刻	しんこく	serious
3	診察	しんさつ	medical examination (of a patient)
3	人種	じんしゅ	race (of people)
3	信じる	しんじる	to believe
3	人生	じんせい	(human) life (e.g., conception to death)
3	親戚	しんせき	relative(s)
3	新鮮	しんせん	fresh
3	心臓	しんぞう	heart
3	身体	しんたい	the body
3	身長	しんちょう	height (of body), stature
3	慎重	しんちょう	careful, prudent, cautious
3	審判	しんぱん	umpire, referee, judgment
3	人物	じんぶつ	character, personality, talented man
3	進歩	しんぽ	improvement, progress, development
3	親友	しんゆう	close friend, buddy
3	信用	しんよう	confidence, dependence
3	信頼	しんらい	reliance, trust, confidence
3	心理	しんり	mentality
3	人類	じんるい	mankind, humanity
3	巣	す	nest, breeding place
3	酢	す	vinegar
3	図	ず	figure, drawing, illustration
3	水準	すいじゅん	level, standard
3	推薦	すいせん	recommendation
3	スイッチ	スイッチ	switch
3	睡眠	すいみん	sleep
3	数	すう	number, figure
3	数字	すうじ	numeral, figure
3	スープ	スープ	(Western) soup
3	末	すえ	the end of, powder
3	姿	すがた	figure, shape, appearance
3	スキー	スキー	ski
3	救う	すくう	to rescue from, to help out of
3	すくなくとも	すくなくとも	at least
3	優れる	すぐれる	to surpass, to outstrip, to excel
3	スケート	スケート	skate(s), skating
3	スケジュール	スケジュール	schedule
3	少しも	すこしも	anything of, not one bit
3	過ごす	すごす	to pass, to spend (time)
3	筋	すじ	muscle, string, line
3	進める	すすめる	to advance, to promote, to hasten
3	勧める	すすめる	to urge (someone) to do (something), to recommend
3	スター	スター	star
3	スタイル	スタイル	style
3	スタンド	スタンド	stand
3	頭痛	ずつう	headache
3	ずっと	ずっと	for a long time; all the time; consecutively
3	すっぱい	すっぱい	sour, acid
3	すてき	すてき	lovely, great
3	既に	すでに	already (same as もう)
3	すなわち	すなわち	that is, namely, e.g.
3	スピーチ	スピーチ	speech
3	全て	すべて	all, the whole, entirely
3	済ませる	すませる	to be finished
3	角	すみ	corner
3	墨	すみ	ink
3	すみません (かん)	すみません (かん)	sorry, excuse me
3	澄む	すむ	to clear (e.g., weather), to become transparent
3	清む	すむ	to clear (e.g., weather), to become transparent
3	刷る	する	to print
3	為る	する	to do, to attempt
3	鋭い	するどい	pointed, sharp
3	すれ違う	すれちがう	to pass by one another
3	ずれる	ずれる	move, off the point
3	正	せい	(logical) true, regular
3	生	せい	birth
3	性	せい	sex, gender
3	姓	せい	surname, family name
3	所為	せい	cause, reason, fault
3	税	ぜい	tax
3	性格	せいかく	character, personality
3	正確	せいかく	accurate, punctuality, exact
3	世紀	せいき	century
3	請求	せいきゅう	claim, demand, request
3	税金	ぜいきん	tax, duty
3	清潔	せいけつ	clean
3	制限	せいげん	restriction, restraint, limitation
3	成功	せいこう	success, hit
3	正式	せいしき	official, formal
3	性質	せいしつ	nature, property, disposition
3	精神	せいしん	mind, soul, spirit
3	成人	せいじん	adult
3	精々	せいぜい	at the most, at best
3	成績	せいせき	grade (i.e., on a test), academic record
3	製造	せいぞう	manufacture, production
3	贅沢	ぜいたく	luxury, extravagance
3	成長	せいちょう	growth
3	生長	せいちょう	growth
3	制度	せいど	system, institution
3	青年	せいねん	youth, young man
3	生年月日	せいねんがっぴ	birth date
3	製品	せいひん	manufactured goods, finished goods
3	政府	せいふ	government, administration
3	生物	せいぶつ	living thing, organism
3	生命	せいめい	life
3	整理	せいり	sorting, arrangement
3	咳	せき	cough
3	石炭	せきたん	coal
3	責任	せきにん	duty, responsibility
3	石油	せきゆ	oil, petroleum, kerosene
3	世間	せけん	world, society
3	説	せつ	theory
3	積極的	せっきょくてき	positive, active, proactive
3	設計	せっけい	plan, design
3	絶対	ぜったい	definitely, without fail, absoluteness
3	セット	セット	set
3	愛	あい	love
3	相変わらず	あいかわらず	as ever, as usual
3	愛情	あいじょう	love, affection
3	合図	あいず	sign, signal
3	アイスクリーム	アイスクリーム	ice cream
3	愛する	あいする	to love
3	相手	あいて	partner; addressee; the person you are talking to
3	あいにく	あいにく	unfortunately
3	遭う	あう	to meet, to encounter (undesirable nuance)
3	アウト	アウト	out
3	明かり	あかり	lamplight, light (in general)
3	空き	あき	vacancy, opening, space
3	明らか	あきらか	obvious, clear
3	諦める	あきらめる	to give up, to abandon
3	飽きる	あきる	to get tired of, to lose interest in
3	握手	あくしゅ	handshake
3	悪魔	あくま	devil, demon, evil spirit
3	明ける	あける	to dawn, to become daylight
3	揚げる	あげる	to lift, to fry
3	挙げる	あげる	to raise; to list, to cite
3	預かる	あずかる	to keep (something) for (someone)
3	預ける	あずける	to give into custody, to deposit
3	汗	あせ	sweat, perspiration
3	与える	あたえる	to give
3	温かい	あたたかい	warm
3	暖まる	あたたまる	to warm up
3	温まる	あたたまる	to warm oneself, to get warm
3	暖める	あたためる	to warm (up to someone/something), to heat (up to someone/something)
3	温める	あたためる	to warm, to heat
3	辺り	あたり	vicinity, nearby
3	当たり前	あたりまえ	usual, common, obvious
3	当たる	あたる	to be hit, to be successful
3	あちこち	あちこち	here and there
3	扱う	あつかう	to treat, to handle, to deal with
3	集まり	あつまり	gathering, meeting, collection
3	当てる	あてる	to hit; to apply to
3	跡	あと	trace; remains; scar
3	穴	あな	hole
3	油	あぶら	oil
3	脂	あぶら	fat
3	誤り	あやまり	error
3	粗	あら	defect, flaw, fault
3	嵐	あらし	storm
3	争う	あらそう	to dispute, to argue, to fight
3	新た	あらた	new, fresh
3	あらゆる	あらゆる	all, every
3	表す	あらわす	to express, to show
3	現す	あらわす	to show, to appear, to reveal
3	著す	あらわす	to write, to publish
3	現れ	あらわれ	expression, indication, sign
3	現れる	あらわれる	to appear (v.i.), to become visible; to express
3	ありがとう	ありがとう	Thank you
3	或	ある	a certain..., some...
3	あるいは	あるいは	or, perhaps
3	アルバム	アルバム	album
3	泡	あわ	bubble, foam
3	合わせる	あわせる	to combine
3	慌てる	あわてる	to become confused、to panic
3	哀れ	あわれ	helpless, pity, pathetic
3	案	あん	plan, scheme, proposal
3	案外	あんがい	unexpectedly
3	暗記	あんき	memorization, learning by heart
3	安定	あんてい	stability, equilibrium
3	あんなに	あんなに	to that extent, to that degree
3	あんまり	あんまり	not very, not much
3	胃	い	stomach
3	委員	いいん	committee member
3	意外	いがい	unexpected, surprising
3	行き	いき	going
3	行き	ゆき	going
3	息	いき	breath
3	勢い	いきおい	force, vigor, momentum
3	生き物	いきもの	living thing, creature
3	いけない	いけない	must not do, bad, wrong
3	医師	いし	doctor, physician
3	意思	いし	intention, purpose
3	意志	いし	will, volition
3	維持	いじ	maintenance, preservation
3	意識	いしき	consciousness, senses
3	異常	いじょう	strangeness, abnormality, disorder
3	意地悪	いじわる	malicious, mean, unkind
3	泉	いずみ	spring, fountain
3	いずれ	いずれ	where, which, who
3	以前	いぜん	in the past; before
3	板	いた	board, plank
3	偉大	いだい	greatness
3	抱く	いだく	to hold (v.t.) (written expression), to embrace, to harbor
3	いたずら	いたずら	trick, practical joke
3	いただきます	いただきます	expression of gratitude before meals
3	痛み	いたみ	pain, ache, sore
3	至る	いたる	to come, to arrive
3	市	いち	market, fair
3	位置	いち	place, position
3	一時	いちじ	for a time, temporarily
3	一度に	いちどに	all at once
3	市場	いちば	market, bazaar
3	いつか	いつか	sometime, one day
3	一家	いっか	family, clan
3	一種	いっしゅ	a species, a kind, a variety
3	一瞬	いっしゅん	a moment, an instant
3	一生	いっしょう	throughout (one's) life
3	一層	いっそう	much more, still more
3	一体	いったい	one object; body; what on earth?; generally
3	一致	いっち	agreement; conformity
3	いつでも	いつでも	(at) any time, always
3	いつのまにか	いつのまにか	before one knows
3	一般	いっぱん	general, average
3	一方	いっぽう	on the other hand; meanwhile
3	いつまでも	いつまでも	forever, for good, eternally
3	移動	いどう	migration, movement
3	従兄弟	いとこ	cousin (male)
3	従姉妹	いとこ	cousin (female)
3	稲	いね	rice-plant
3	居眠り	いねむり	dozing, nodding off
3	命	いのち	life
3	違反	いはん	violation (of law), infringement
3	衣服	いふく	clothes
3	居間	いま	living room
3	今に	いまに	before long, soon
3	今にも	いまにも	at any time, soon
3	イメージ	イメージ	one's image
3	否	いや	no, the noes
3	以来	いらい	since, henceforth
3	依頼	いらい	request; dependence
3	いらいら	いらいら	getting nervous, irritation
3	いらっしゃい	いらっしゃい	welcome
3	医療	いりょう	medical care, medical treatment
3	岩	いわ	rock
3	祝い	いわい	celebration, festival
3	祝う	いわう	to congratulate, to celebrate
3	言わば	いわば	so to speak
3	いわゆる	いわゆる	the so-called, so-to-speak
3	インク	インク	ink
3	印刷	いんさつ	printing
3	印象	いんしょう	impression
3	引退	いんたい	retirement
3	インタビュー	インタビュー	interview
3	引用	いんよう	quotation, citation
3	ウイスキー	ウイスキー	whiskey
3	上	うわ	upper, outer, surface
3	魚	うお	fish
3	うがい	うがい	gargling
3	受け取る	うけとる	to receive, to get, to accept
3	動かす	うごかす	to move, to shift
3	兎	うさぎ	rabbit, hare
3	牛	うし	cattle, cow
3	失う	うしなう	to lose, to part with
3	疑う	うたがう	to doubt, to distrust
3	宇宙	うちゅう	universe, cosmos, space
3	討つ	うつ	to attack, to avenge
3	撃つ	うつ	to attack, to shoot
3	うっかり	うっかり	carelessly; inadvertently
3	映す	うつす	to project, to reflect, to cast (shadow)
3	訴える	うったえる	to complain, to appeal, to sue (a person)
3	写る	うつる	to be photographed, to be projected
3	映る	うつる	to be reflected, to come out (photo)
3	うなる	うなる	to groan, to moan
3	奪う	うばう	to rob, to deprive
3	馬	うま	horse; promoted bishop (in Japanese chess known as shogi)
3	生まれ	うまれ	birth, birth-place
3	有無	うむ	yes or no, presence or absence
3	梅	うめ	plum, lowest (of a three-tier ranking system)
3	埋める	うめる	to bury, to fill up, to fill (a seat, a vacant position)
3	裏切る	うらぎる	to betray, to turn traitor
3	羨ましい	うらやましい	envious, enviable
3	売れる	うれる	to be sold
3	噂	うわさ	rumor, gossip
3	運	うん	fortune, luck
3	運転	うんてん	operation, driving
3	柄	え	handle (of a sword, dagger, etc.), grip
3	永遠	えいえん	eternity, perpetuity, immortality
3	永久	えいきゅう	eternity, perpetuity, immortality
3	影響	えいきょう	influence, effect
3	営業	えいぎょう	business, trade, management
3	衛星	えいせい	satellite
3	栄養	えいよう	nutrition, nourishment
3	笑顔	えがお	smile (on one's face)
3	描く	えがく	to draw, to depict, to describe
3	餌	えさ	feed, bait
3	エネルギー	エネルギー	energy (GER: energie)
3	得る	える	to get, to gain, to win, to learn
3	得る	うる	to get, to gain, to win
3	円	えん	circle, yen
3	延期	えんき	postponement, adjournment
3	演技	えんぎ	acting, performance
3	援助	えんじょ	assistance, aid, support
3	エンジン	エンジン	engine
3	演説	えんぜつ	speech, address
3	演奏	えんそう	musical performance
3	老い	おい	old age, the aged
3	追い付く	おいつく	to overtake, to catch up (with)
3	王	おう	king
3	追う	おう	to chase, to run after
3	応援	おうえん	aid, assistance, help
3	王様	おうさま	king
3	王子	おうじ	prince
3	応じる	おうじる	to adapt, to respond, to comply with
3	横断	おうだん	crossing
3	終える	おえる	to finish
3	大いに	おおいに	much, considerably (same as 大変 (たいへん)), greatly
3	覆う	おおう	to cover, to hide, to conceal
3	大家	おおや	landlord
3	丘	おか	hill, height
3	沖	おき	open sea
3	奥	おく	interior, inner part
3	贈る	おくる	to present, to give to, to award to
3	起こる	おこる	to occur, to happen
3	押える	おさえる	to stop, to restrain, to press down
3	幼い	おさない	very young, childish
3	収める	おさめる	to store to pay, to supply
3	納める	おさめる	to store to pay, to supply
3	治める	おさめる	to govern, to manage; to subdue
3	お辞儀	おじぎ	bow
3	お洒落	おしゃれ	smartly dressed, fashion-conscious
3	お喋り	おしゃべり	chattering, talk
3	汚染	おせん	pollution, contamination
3	恐らく	おそらく	perhaps
3	恐れる	おそれる	to fear, to be afraid of
3	恐ろしい	おそろしい	terrible, dreadful
3	教わる	おそわる	to be taught
3	お互い	おたがい	mutual, reciprocal, each other
3	穏やか	おだやか	calm, gentle, quiet
3	男の人	おとこのひと	man
3	大人しい	おとなしい	obedient, docile, quiet
3	劣る	おとる	to fall behind, to be inferior to
3	鬼	おに	ogre, demon, 'it' (e.g.,in a game of tag)
3	帯	おび	band, sash
3	お昼	おひる	lunch, noon
3	オフィス	オフィス	office
3	溺れる	おぼれる	to be drowned, to indulge in
3	お前	おまえ	you (sing), presence (of a high personage)
3	おめでとう	おめでとう	Congratulations!, an auspicious occasion!
3	お目に掛かる	おめにかかる	meet ~, see ~
3	思い付く	おもいつく	to think of, to hit upon
3	思い出	おもいで	memories, recollections, reminiscence
3	主に	おもに	mainly, primarily
3	思わず	おもわず	unintentional, spontaneous
3	泳ぎ	およぎ	swimming
3	およそ	およそ	about, roughly, approximately
3	及ぼす	およぼす	to exert, to cause, to exercise
3	下す	おろす	to lower, to let go down
3	降ろす	おろす	to take down, to launch, to drop
3	卸す	おろす	to sell wholesale, grated (vegetables)
3	音	おん	sound, note
3	恩	おん	favor, obligation, debt of gratitude
3	温暖	おんだん	warmth
3	温度	おんど	temperature
3	可	か	passable
3	蚊	か	mosquito
3	課	か	department, division
3	カー	カー	car
3	カード	カード	card, curd
3	貝	かい	shell, shellfish
3	害	がい	harm, damage
3	会員	かいいん	member, the membership
3	絵画	かいが	picture, painting
3	海外	かいがい	foreign, abroad, overseas
3	会計	かいけい	account, finance
3	解決	かいけつ	settlement, solution, resolution
3	会合	かいごう	meeting, assembly
3	外交	がいこう	diplomacy
3	開始	かいし	start, commencement, beginning
3	解釈	かいしゃく	explanation, interpretation
3	外出	がいしゅつ	outing, going out
3	改善	かいぜん	betterment, improvement
3	快適	かいてき	pleasant, agreeable
3	回復	かいふく	recovery (from illness), rehabilitation, restoration
3	飼う	かう	to keep; to own (a pet); to raise; to feed
3	帰す	かえす	to send back
3	代える	かえる	to exchange, to interchange, to substitute
3	替える	かえる	to exchange, to interchange, to substitute
3	換える	かえる	to exchange, to interchange, to substitute
3	反る	かえる	to warp, to be warped, to curve
3	香り	かおり	aroma, fragrance
3	画家	がか	painter
3	抱える	かかえる	to hold or carry under or in the arms
3	価格	かかく	price, value
3	化学	かがく	chemistry
3	輝く	かがやく	to shine, to glitter, to sparkle
3	係	かかり	person in charge
3	罹る	かかる	to suffer from
3	限る	かぎる	to restrict, to limit, to confine
3	掻く	かく	to scratch
3	描く	かく	to draw, to depict, to describe
3	嗅ぐ	かぐ	to sniff, to smell
3	家具	かぐ	furniture
3	学	がく	learning, knowledge
3	額	がく	amount; frame
3	覚悟	かくご	resolution, resignation, readiness
3	確実	かくじつ	certainty, reliability, soundness
3	学者	がくしゃ	scholar
3	学習	がくしゅう	study, learning
3	隠す	かくす	to hide, to conceal
3	拡大	かくだい	magnification, enlargement
3	確認	かくにん	affirmation, confirmation
3	学問	がくもん	scholarship, study, learning
3	隠れる	かくれる	to hide, to be hidden
3	影	かげ	shade, shadow, other side
3	陰	かげ	shade, shadow, other side
3	欠ける	かける	to be lacking
3	加減	かげん	adjustment; addition and subtraction
3	過去	かこ	past
3	籠	かご	basket, cage
3	囲む	かこむ	to surround, to encircle
3	火災	かさい	conflagration, fire
3	重なる	かさなる	to be piled up, lie on top of one another
3	重ねる	かさねる	to pile up, to put something on another, to heap up
3	飾り	かざり	decoration
3	貸し	かし	loan, lending
3	菓子	かし	confectionery, sweet
3	家事	かじ	household matters; housework (same as 家の仕事 (いえのしごと))
3	賢い	かしこい	wise, clever, smart
3	歌手	かしゅ	singer
3	数	かず	number, figure, amount
3	稼ぐ	かせぐ	to earn income, to labor
3	数える	かぞえる	to count
3	型	かた	mold, model, style
3	肩	かた	shoulder
3	堅い	かたい	hard, firm, solid
3	硬い	かたい	hard, firm, solid
3	方々	かたがた	persons
3	片付く	かたづく	to put in order, to solve
3	刀	かたな	sword, saber
3	語る	かたる	to talk, to tell, to recite
3	勝ち	かち	win, victory
3	価値	かち	value, worth, merit
3	がっかり	がっかり	feel disappointed, be dejected, lose heart
3	活気	かっき	vigor; liveliness; vitality; energy
3	楽器	がっき	musical instrument
3	学期	がっき	term (school)
3	活動	かつどう	action, activity
3	活躍	かつやく	activity
3	活用	かつよう	conjugation; practical use
3	仮定	かてい	assumption, supposition, hypothesis
3	過程	かてい	process
3	課程	かてい	course, curriculum
3	悲しむ	かなしむ	to be sad, to mourn for, to regret
3	必ずしも	かならずしも	(not) always, (not) necessarily
3	かなり	かなり	considerably, fairly, quite
3	金	かね	gold, metal; money
3	鐘	かね	bell, chime
3	可能	かのう	possible, practicable, feasible
3	株	かぶ	stock; stump (of tree)
3	被る	かぶる	to wear; to be covered with
3	我慢	がまん	patience, endurance, perseverance
3	上	かみ	first volume; superior quality; governmental
3	神	かみ	god
3	雷	かみなり	thunder
3	髪の毛	かみのけ	hair (head)
3	科目	かもく	(school) subject, curriculum, course
3	かもしれない	かもしれない	maybe, perhaps
3	かゆい	かゆい	itchy, itching
3	歌謡	かよう	song, ballad
3	空	から	empty
3	殻	から	shell, husk, hull
3	柄	がら	pattern; build; character
3	刈る	かる	to cut (hair), to mow (grass), to harvest
3	河	かわ	river, stream
3	皮	かわ	skin, hide, leather
3	革	かわ	leather
3	可愛そう	かわいそう	poor, pitiable, pathetic
3	可愛らしい	かわいらしい	lovely, sweet
3	乾かす	かわかす	to dry
3	渇く	かわく	to be thirsty
3	代る	かわる	to take the place of, to relieve, to be substituted for
3	缶	かん	can, tin
3	勘	かん	perception, intuition, the sixth sense
3	考え	かんがえ	thinking, thought, ideas
3	感覚	かんかく	sense, sensation
3	間隔	かんかく	space, interval, SPC
3	観客	かんきゃく	audience, spectator(s)
3	環境	かんきょう	environment, circumstance
3	歓迎	かんげい	welcome, reception
3	観光	かんこう	sightseeing
3	観察	かんさつ	observation, survey
3	感じ	かんじ	feeling, sense, impression
3	感謝	かんしゃ	thanks, gratitude
3	患者	かんじゃ	patient
3	勘定	かんじょう	calculation, counting, consideration
3	感情	かんじょう	emotion(s), feeling(s), sentiment
3	感じる	かんじる	to feel, to sense
3	感心	かんしん	admiration
3	関心	かんしん	concern, interest
3	関する	かんする	to concern, to be related
3	完成	かんせい	complete, completion; perfection
3	完全	かんぜん	perfection, completeness
3	乾燥	かんそう	dry, arid, dehydrated
3	感想	かんそう	(one's) impressions, (one's) thoughts
3	感動	かんどう	being deeply moved, excitement
3	監督	かんとく	supervision, control, (movie) director
3	管理	かんり	control, management (e.g., of a business)
3	完了	かんりょう	completion, conclusion
3	関連	かんれん	relation, connection, relevance
3	議員	ぎいん	member of the Diet, congress, or parliament
3	記憶	きおく	memory, recollection, remembrance
3	気温	きおん	temperature (weather - not used for things)
3	機械	きかい	machine, machinery
3	器械	きかい	instrument
3	議会	ぎかい	Diet, congress, parliament
3	期間	きかん	period, term
3	機関	きかん	engine; institution, organization
3	企業	きぎょう	industry, business, undertaking
3	効く	きく	to be effective
3	期限	きげん	deadline, term
3	機嫌	きげん	humor, temper, mood
3	気候	きこう	climate
3	岸	きし	bank, coast, shore
3	生地	きじ	fabric; dough
3	記事	きじ	article, news story
3	技師	ぎし	engineer, technician
3	記者	きしゃ	reporter
3	傷	きず	wound, injury, hurt
3	期待	きたい	expectation, anticipation, hope
3	気体	きたい	vapor, gas
3	帰宅	きたく	returning home
3	貴重	きちょう	precious, valuable
3	議長	ぎちょう	chairman
3	きちんと	きちんと	precisely, accurately
3	きつい	きつい	tight, close, intense
3	気付く	きづく	to notice, to recognize, to become aware of
3	気に入る	きにいる	to like, to be please
3	記入	きにゅう	entry, filling in of forms
3	記念	きねん	commemoration, memory
3	機能	きのう	function, faculty
3	気の毒	きのどく	pitiful, a pity
3	寄付	きふ	contribution, donation
3	希望	きぼう	hope, wish, aspiration
3	基本	きほん	basic, basis
3	決まり	きまり	settlement, conclusion, rule
3	気味	きみ	-like, -looking, -looked
3	奇妙	きみょう	strange, queer, curious
3	義務	ぎむ	duty, obligation, responsibility
3	疑問	ぎもん	question, problem, doubt
3	逆	ぎゃく	reverse, opposite
3	キャプテン	キャプテン	captain
3	キャンプ	キャンプ	camp
3	旧	きゅう	ex-
3	級	きゅう	class, grade, rank
3	球	きゅう	globe, sphere, ball
3	休暇	きゅうか	vacation, holiday, day off
3	休憩	きゅうけい	rest, break, intermission
3	急激	きゅうげき	sudden, precipitous, radical
3	吸収	きゅうしゅう	absorption, suction
3	救助	きゅうじょ	relief, aid, rescue
3	急速	きゅうそく	rapid (e.g., progress)
3	休息	きゅうそく	rest, relief, relaxation
3	急に	きゅうに	suddenly
3	給料	きゅうりょう	salary, wages
3	器用	きよう	skillful, handy
3	教科書	きょうかしょ	textbook
3	競技	きょうぎ	game, match, contest
3	行儀	ぎょうぎ	manners
3	供給	きょうきゅう	supply, provision
3	教授	きょうじゅ	teaching, instruction; professor
3	強調	きょうちょう	emphasis, stress, stressed point
3	共通	きょうつう	commonness, mutual
3	共同	きょうどう	cooperation, association, collaboration
3	恐怖	きょうふ	fear, terror
3	協力	きょうりょく	cooperation, collaboration
3	強力	きょうりょく	powerful, strong
3	許可	きょか	permission, approval
3	局	きょく	office, bureau, station(TV, radio)
3	巨大	きょだい	huge, gigantic, enormous
3	嫌う	きらう	to hate, to dislike, to loathe
3	霧	きり	fog, mist
3	切れ	きれ	cloth, piece, cut
3	切れる	きれる	to cut well, to be sharp; to break (off)
3	記録	きろく	record, minutes, document
3	議論	ぎろん	argument, discussion, dispute
3	金	きん	gold, metal; money
3	銀	ぎん	silver
3	禁煙	きんえん	No Smoking
3	金額	きんがく	amount of money
3	金庫	きんこ	safe, vault
3	禁止	きんし	prohibition, ban
3	金銭	きんせん	money, cash
3	金属	きんぞく	metal
3	近代	きんだい	modern times
3	緊張	きんちょう	tension, mental strain, nervousness
3	筋肉	きんにく	muscle, sinews
3	金融	きんゆう	finance, money and banking
3	句	く	phrase
3	食う	くう	(male) (vulg.) to eat
3	偶然	ぐうぜん	(by) chance, unexpectedly
3	臭い	くさい	stinky, smelly, bad-smelling
3	鎖	くさり	chain
3	腐る	くさる	to rot, to go bad
3	癖	くせ	a habit (often a bad habit), peculiarity
3	管	くだ	pipe, tube
3	具体	ぐたい	concrete, tangible, material
3	下り	くだり	down-train (going away from Tokyo)
3	下る	くだる	to get down, to descend
3	苦痛	くつう	pain, agony
3	ぐっすり	ぐっすり	sound asleep, fast asleep
3	区別	くべつ	distinction, differentiation, classification
3	組	くみ	class, team, set
3	組合	くみあい	association, union
3	組む	くむ	to put together
3	汲む	くむ	to draw, to scoop, to pump
3	酌む	くむ	to serve sake
3	悔しい	くやしい	regrettable, mortifying, vexing
3	位	くらい	grade, rank, about
3	暮らし	くらし	living; life style
3	クラシック	クラシック	classic(s)
3	暮らす	くらす	to live, to get along
3	グラス	グラス	glass; grass
3	グランド	グランド	gland, grand, (electrical) ground
3	クリーム	クリーム	cream
3	繰り返す	くりかえす	to repeat, to do something over again
3	クリスマス	クリスマス	Christmas
3	狂う	くるう	to go mad, to get out of order
3	グループ	グループ	group
3	苦しい	くるしい	tough; physically strenuous
3	苦しむ	くるしむ	to suffer, to groan, to be worried
3	暮れ	くれ	year end,
3	苦労	くろう	hardship; suffering
3	加える	くわえる	to append, to sum up, to add (up)
3	咥える	くわえる	to hold something in the mouth
3	詳しい	くわしい	detailed; full; accurate
3	加わる	くわわる	to join in, to accede to
3	訓	くん	native Japanese reading of a Chinese character
3	軍	ぐん	army, force, troops
3	郡	ぐん	country, district
3	軍隊	ぐんたい	army, troops
3	訓練	くんれん	practice, training
3	下	げ	under, below, beneath
3	計	けい	plan; sum, total
3	敬意	けいい	respect, honor
3	経営	けいえい	management, administration
3	景気	けいき	condition, state, business (condition)
3	傾向	けいこう	tendency, trend, inclination
3	警告	けいこく	warning
3	計算	けいさん	calculation, reckoning
3	掲示	けいじ	notice, bulletin
3	刑事	けいじ	criminal case, (police) detective
3	芸術	げいじゅつ	(fine) art, the arts
3	契約	けいやく	contract, compact, agreement
3	経由	けいゆ	go by the way, via
3	ケース	ケース	case
3	ゲーム	ゲーム	game
3	劇	げき	drama, play
3	劇場	げきじょう	theater, playhouse
3	化粧	けしょう	make-up (cosmetic)
3	けち	けち	stinginess, miser
3	血液	けつえき	blood
3	結果	けっか	result, consequence
3	欠陥	けっかん	defect, fault, deficiency
3	結局	けっきょく	after all, eventually
3	決心	けっしん	determination, resolution
3	欠席	けっせき	absence, non-attendance
3	決定	けってい	decision, determination
3	欠点	けってん	faults, defect, weakness
3	結論	けつろん	conclusion
3	煙	けむり	smoke, fumes
3	蹴る	ける	to kick
3	券	けん	ticket, certificate
3	県	けん	prefecture
3	見解	けんかい	opinion, point of view
3	限界	げんかい	limit, bound
3	現金	げんきん	cash
3	言語	げんご	language
3	健康	けんこう	health(y)
3	検査	けんさ	inspection, examination
3	現在	げんざい	now (same as 今 (いま)), present, current
3	現実	げんじつ	reality
3	現象	げんしょう	phenomenon
3	現状	げんじょう	present condition, status quo
3	建設	けんせつ	construction, foundation
3	現代	げんだい	today, present-day
3	建築	けんちく	construction, architecture
3	見当	けんとう	estimate, guess
3	検討	けんとう	consideration, examination, investigation
3	現場	げんば	actual spot, scene, field
3	憲法	けんぽう	constitution
3	権利	けんり	right, privilege
3	後	ご	afterwards, since then
3	碁	ご	Go (board game of capturing territory)
3	恋	こい	love, tender passion
3	濃い	こい	thick (as of color, liquid), dense, strong
3	恋人	こいびと	lover; sweetheart; girlfriend
3	幸運	こううん	good luck, fortune
3	講演	こうえん	lecture, talk
3	効果	こうか	effect, result
3	硬貨	こうか	coin
3	高価	こうか	high price
3	豪華	ごうか	luxurious, gorgeous, extravagance
3	合格	ごうかく	success, passing (e.g., exam)
3	交換	こうかん	exchange, swap
3	航空	こうくう	aviation, flying
3	光景	こうけい	scene, spectacle
3	合計	ごうけい	sum total, total amount
3	攻撃	こうげき	attack, strike, offensive
3	貢献	こうけん	contribution, services
3	広告	こうこく	advertisement
3	交際	こうさい	friendship, association, acquaintance
3	校舎	こうしゃ	school building
3	後者	こうしゃ	the latter
3	工場	こうば	factory, plant
3	公正	こうせい	justice, fairness, impartiality
3	構成	こうせい	organization, composition
3	高速	こうそく	high speed, high gear
3	行動	こうどう	action, conduct, behavior
3	強盗	ごうとう	robbery, burglary
3	後輩	こうはい	junior members of a group
3	幸福	こうふく	happiness, blessedness
3	公平	こうへい	fairness, impartial, justice
3	候補	こうほ	candidacy
3	考慮	こうりょ	consideration, taking into account
3	越える	こえる	to exceed, to cross over, to cross
3	超える	こえる	to exceed, to cross over, to cross
3	コーチ	コーチ	coach
3	コード	コード	code; cord; chord
3	氷	こおり	ice, hail
3	凍る	こおる	to freeze, to be frozen over, to congeal
3	ゴール	ゴール	goal
3	誤解	ごかい	misunderstanding
3	語学	ごがく	language study
3	呼吸	こきゅう	breath, respiration
3	故郷	こきょう	hometown
3	極	ごく	quite, very
3	国語	こくご	national language
3	国籍	こくせき	nationality
3	黒板	こくばん	blackboard
3	克服	こくふく	conquest, overcome
3	国民	こくみん	national, people, citizen
3	穀物	こくもつ	grain, cereal, corn
3	腰	こし	hip, waist
3	胡椒	こしょう	pepper
3	個人	こじん	individual, private person
3	越す	こす	to go over (e.g., with audience)
3	超す	こす	to cross, to pass, to tide over
3	国家	こっか	state, country, nation
3	国会	こっかい	National Diet, parliament, congress
3	国境	こっきょう	national or state border
3	骨折	こっせつ	bone fracture
3	小包	こづつみ	parcel, package
3	琴	こと	Japanese harp
3	異なる	ことなる	to differ, to vary
3	諺	ことわざ	proverb, saying
3	断る	ことわる	to refuse, to decline, to dismiss
3	粉	こな	flour, powder
3	好み	このみ	liking, taste, choice
3	好む	このむ	to like, to prefer
3	こぼす	こぼす	to spill
3	こぼれる	こぼれる	to overflow, to spill
3	塵	ごみ	garbage, litter
3	小麦	こむぎ	wheat
3	ごめんなさい	ごめんなさい	I beg your pardon, excuse me, I'm sorry
3	小屋	こや	hut, cabin, shed
3	これら	これら	these
3	殺す	ころす	to kill
3	転ぶ	ころぶ	to fall down, to fall over
3	今回	こんかい	now, this time, lately
3	今後	こんご	from now on, hereafter
3	混雑	こんざつ	confusion, congestion
3	こんなに	こんなに	so, like this, in this way
3	困難	こんなん	difficulty, distress
3	今日	こんにち	today, this day
3	こんにちは	こんにちは	hello, good day (daytime greeting)
3	婚約	こんやく	engagement, betrothal
3	混乱	こんらん	chaos, confusion, mayhem
3	差	さ	difference, variation
3	サービス	サービス	service, support system; goods or services without charge
3	際	さい	on the occasion of, circumstances
3	最高	さいこう	highest, supreme, the most
3	財産	ざいさん	property, fortune, assets
3	最終	さいしゅう	last, closing
3	最中	さいちゅう	in the middle of
3	最低	さいてい	least, lowest, worst
3	才能	さいのう	talent, ability
3	裁判	さいばん	trial, judgment
3	材料	ざいりょう	ingredients, material
3	幸い	さいわい	fortunately; luckily
3	サイン	サイン	autograph; sign; sine
3	境	さかい	border, boundary, mental state
3	逆らう	さからう	to go against, to oppose, to disobey
3	盛り	さかり	helping, serving
3	作業	さぎょう	work, operation, manufacturing
3	裂く	さく	to tear, to split
3	昨	さく	last (year), yesterday
3	作品	さくひん	work, opus, production
3	作物	さくもつ	produce (e.g., agricultural), crops
3	桜	さくら	cherry blossom, cherry tree
3	酒	さけ	alcohol, sake
3	叫ぶ	さけぶ	to shout, to cry
3	避ける	さける	to avoid (physical contact); to ward off, to avert
3	支える	ささえる	support, hold, sustain
3	刺さる	ささる	to stick, to be stuck
3	刺す	さす	to sting, to bite (e.g., bug), to prick, to stab
3	指す	さす	to point,
3	挿す	さす	to insert, to put in, to graft
3	注す	さす	to pour (drink), to serve (drinks)
3	射す	さす	to shine, to strike
3	座席	ざせき	seat
3	誘う	さそう	to invite (someone to do something with you); to tempt, to lure
3	札	さつ	bill, note
3	作家	さっか	author, writer, novelist
3	作曲	さっきょく	composition (of music)
3	ざっと	ざっと	roughly, in round numbers
3	さっぱり	さっぱり	feeling refreshed, neat
3	さて	さて	well; now (typically used when switching to a new, usually more important topic)
3	砂漠	さばく	desert
3	差別	さべつ	discrimination, differentiation
3	ママ	ママ	Mama
3	豆	まめ	beans, peas
3	守る	まもる	to protect; to abide (by the rules)
3	迷う	まよう	to be puzzled, to be perplexed, to lose one's way
3	丸	まる	circle, full (month)
3	円	まる	circle
3	まるで	まるで	just like
3	万一	まんいち	by some chance, if by any chance
3	満足	まんぞく	satisfaction
3	身	み	body, main part
3	実	み	fruit, seed, good result
3	見送り	みおくり	seeing one off
3	味方	みかた	ally, supporter
3	見事	みごと	splendid, magnificent
3	ミス	ミス	miss (mistake, error, failure), Miss
3	満ちる	みちる	to be full, to mature
3	密	みつ	thick, close
3	認める	みとめる	to recognize, to notice; to approve
3	見舞い	みまい	expression of sympathy, expression of concern
3	土産	みやげ	souvenir
3	都	みやこ	city; capital
3	妙	みょう	strange, unusual
3	明後日	みょうごにち	day after tomorrow
3	未来	みらい	future (life tense)
3	魅力	みりょく	charm, fascination, appeal
3	診る	みる	to examine (a patient)
3	ミルク	ミルク	milk
3	無	む	nothing, naught, zero
3	向かい	むかい	facing, opposite, across
3	迎え	むかえ	meeting, person sent to pick up an arrival
3	向く	むく	to face
3	剥く	むく	to peel, to skin
3	向ける	むける	to turn towards, to point
3	無視	むし	disregard, ignore
3	蒸し暑い	むしあつい	humid, sultry
3	虫歯	むしば	cavity, tooth decay
3	寧ろ	むしろ	rather, better, instead
3	蒸す	むす	to steam, to poultice, to be sultry
3	結ぶ	むすぶ	to tie, to bind, to link
3	無駄	むだ	futility, uselessness
3	夢中	むちゅう	crush, crazy, be hooked on
3	胸	むね	breast, chest
3	無料	むりょう	free, no charge
3	芽	め	sprout
3	明確	めいかく	clear, definite
3	名刺	めいし	(name) card; business card
3	名詞	めいし	noun
3	命じる	めいじる	to order, to command, to appoint
3	名人	めいじん	master, expert
3	命令	めいれい	order, command, decree
3	迷惑	めいわく	trouble, bother, annoyance
3	目上	めうえ	person of higher status; one's senior
3	飯	めし	meals, food
3	滅多に	めったに	rarely (with neg. verb), seldom
3	メモ	メモ	memorandum, note
3	面	めん	face, mug, surface, side or facet, corner, page
3	綿	めん	cotton
3	免許	めんきょ	license, permit, certificate
3	面接	めんせつ	interview
3	面倒	めんどう	trouble, attention
3	メンバー	メンバー	member
3	申し込む	もうしこむ	to apply for, to make an application
3	申し訳	もうしわけ	apology, excuse
3	毛布	もうふ	blanket
3	燃える	もえる	to burn
3	目的	もくてき	purpose, goal, aim
3	目標	もくひょう	mark, objective, target
3	文字	もじ	letter (of alphabet), character
3	文字	もんじ	letter (of alphabet), character
3	もしかすると	もしかすると	perhaps, maybe, by some chance
3	もしも	もしも	if
3	持ち上げる	もちあげる	to raise, to lift up, to flatter
3	用いる	もちいる	to use, to make use of
3	もったいない	もったいない	wasteful; more than one deserves, unworthy of
3	尤も	もっとも	quite right, plausible, natural
3	元	もと	origin, original; former
3	基	もと	basis
3	素	もと	prime
3	戻す	もどす	to restore, to put back, to return
3	基づく	もとづく	to be grounded on, to be based on
3	求める	もとめる	to request, to ask for; to seek, to search for
3	者	もの	person (same as 人 (ひと))
3	物音	ものおと	sounds
3	物語	ものがたり	tale, story, legend
3	物事	ものごと	things, everything
3	燃やす	もやす	to burn
3	模様	もよう	pattern, figure, design
3	文句	もんく	a complaint
3	やがて	やがて	before long, soon, at length
3	役	やく	role, position
3	約	やく	approximately, about, some
3	訳	やく	translation
3	訳す	やくす	to translate
3	役割	やくわり	assigning (allotment of) parts, role, duties
3	家賃	やちん	rent
3	厄介	やっかい	trouble, burden, care
3	宿	やど	inn, lodging
3	雇う	やとう	to employ, to hire
3	屋根	やね	roof
3	破る	やぶる	to tear; to violate; to defeat
3	破れる	やぶれる	to get torn, to wear out
3	辞める	やめる	to retire
3	やや	やや	a little, partially, somewhat
3	唯一	ゆいいつ	only, sole, unique
3	勇気	ゆうき	courage, bravery, boldness
3	友好	ゆうこう	friendship
3	有効	ゆうこう	valid, effectual
3	優秀	ゆうしゅう	superiority, excellence
3	優勝	ゆうしょう	overall victory, championship
3	友情	ゆうじょう	friendship, fellowship
3	友人	ゆうじん	friend (formal)
3	有能	ゆうのう	able, capable, efficient
3	郵便	ゆうびん	mail, postal service
3	ユーモア	ユーモア	humor
3	有利	ゆうり	advantageous, better
3	床	ゆか	floor
3	愉快	ゆかい	pleasant, happy
3	譲る	ゆずる	to turn over, to assign, to hand over
3	豊か	ゆたか	abundant, wealthy, plentiful, rich
3	茹でる	ゆでる	to boil
3	許す	ゆるす	to permit, to allow, to approve
3	夜	よ	evening, night
3	夜明け	よあけ	dawn, daybreak
3	酔う	よう	to get drunk
3	容易	ようい	easy, simple, plain
3	容器	ようき	container, vessel
3	陽気	ようき	season, weather, cheerfulness
3	要求	ようきゅう	request, demand
3	用心	ようじん	care, precaution, caution
3	様子	ようす	aspect, state, appearance
3	要するに	ようするに	in a word, after all, in short …
3	要素	ようそ	element
3	要点	ようてん	gist, main point
3	曜日	ようび	day of the week
3	ヨーロッパ	ヨーロッパ	Europe
3	予期	よき	expectation, forecast
3	横切る	よこぎる	to cross (e.g., arms), to traverse
3	汚す	よごす	to pollute, to make dirty
3	予算	よさん	estimate, budget
3	止す	よす	to cease, to give up
3	寄せる	よせる	to collect, to gather, to put aside
3	予測	よそく	prediction, estimation
3	ヨット	ヨット	yacht
3	夜中	よなか	midnight, dead of night
3	世の中	よのなか	society, the world
3	余分	よぶん	extra, excess, surplus
3	予報	よほう	forecast, prediction
3	予防	よぼう	prevention, protection against
3	読み	よみ	reading
3	嫁	よめ	bride, daughter-in-law
3	余裕	よゆう	excess; surplus
3	より	より	twist, ply
3	因る	よる	to come from
3	喜び	よろこび	joy, pleasure, rejoicing
3	よろしく (かん)	よろしく (かん)	best regards, please remember me
3	四	よん	four
3	来	らい～	next ~
3	ライター	ライター	lighter; writer
3	楽	らく	comfort, ease
3	ラケット	ラケット	racket
3	利益	りえき	profits, gains
3	理解	りかい	understanding, comprehension
3	陸	りく	land, shore
3	利口	りこう	clever, shrewd, bright
3	離婚	りこん	divorce
3	理想	りそう	ideal
3	率	りつ	rate, ratio, percentage
3	留学	りゅうがく	studying abroad
3	流行	りゅうこう	fashionable, fad, prevailing
3	量	りょう	quantity, amount
3	寮	りょう	hostel, dormitory
3	両替	りょうがえ	change, money exchange
3	料金	りょうきん	fee, charge, fare
3	例	れい	instance, example, case
3	礼	れい	expression of gratitude; bow
3	例外	れいがい	exception
3	礼儀	れいぎ	manners, courtesy, etiquette
3	冷静	れいせい	calm, coolness
3	列	れつ	queue, line, row
3	列車	れっしゃ	train (ordinary)
3	レベル	レベル	level
3	連想	れんそう	association (of ideas), suggestion
3	連続	れんぞく	consecutive, continuity, continuing
3	老人	ろうじん	the aged, old person
3	労働	ろうどう	labor, work
3	ロケット	ロケット	locket, rocket
3	論じる	ろんじる	to argue, to discuss
3	論争	ろんそう	controversy, dispute
3	論文	ろんぶん	thesis, paper
3	輪	わ	ring, hoop, circle
3	ワイン	ワイン	wine
3	わがまま	わがまま	selfishness, egoism, willfulness
3	別れ	わかれ	parting, separation, farewell
3	分かれる	わかれる	to branch off, to diverge from
3	脇	わき	side
3	湧く	わく	to boil, to grow hot
3	分ける	わける	to divide, to separate
3	わざと	わざと	on purpose
3	僅か	わずか	only, merely, a little
3	綿	わた	cotton
3	話題	わだい	topic, subject
3	笑い	わらい	laugh, laughter, smile
3	割る	わる	to divide, to break
3	悪口	わるくち	abuse, insult
3	我々	われわれ	we
3	湾	わん	bay, gulf, inlet
3	椀	わん	bowl
3	碗	わん	bowl
3	悪	あく	evil, vice
3	当り	あたり	hit, success, reaching the mark
3	アップ	アップ	up
3	宛てる	あてる	to address, to put
3	アンケート	アンケート	questionnaire (FRE: enquete), survey
3	異	い	difference (of opinion)
3	意	い	will
3	医院	いいん	doctor's office (surgery), clinic
3	怒り	いかり	anger
3	粋	いき	chic, style, purity
3	意地	いじ	disposition, spirit, obstinacy, appetite
3	依然	いぜん	still, as yet
3	傷める	いためる	to damage, to impair, to spoil
3	炒める	いためる	to stir-fry
3	一帯	いったい	a region, the whole place
3	異動	いどう	a change, transfer
3	衣料	いりょう	clothing
3	渦	うず	swirl
3	埋まる	うまる	to be buried, to be filled
3	産む	うむ	to give birth (v.t.), to deliver, to produce
3	縁	えん	chance, tie, relationship
3	尾	お	tail, ridge
3	負う	おう	to bear, to owe
3	遅れ	おくれ	delay, lag
3	教え	おしえ	teachings, doctrine
3	驚き	おどろき	surprise, astonishment, wonder
3	織る	おる	to weave
3	欠く	かく	to lack, to crack
3	角	かく	angle
3	核	かく	nucleus, kernel
3	格	かく	status, character, case
3	学歴	がくれき	academic background
3	駆ける	かける	to run
3	賭ける	かける	to bet, to risk, to gamble
3	課題	かだい	subject, theme, task
3	片付け	かたづけ	tidying up, finishing
3	加味	かみ	seasoning, flavoring
3	借り	かり	borrowing, debt, loan
3	狩り	かり	hunting
3	管	かん	pipe, tube
3	～観	かん	feeling, view
3	癌	がん	cancer
3	刊行	かんこう	publication, issue
3	慣行	かんこう	customary practice, habit, traditional event
3	歓声	かんせい	cheer, shout of joy
3	官僚	かんりょう	bureaucrat, bureaucracy
3	器官	きかん	organ (of body, instrument)
3	季刊	きかん	quarterly (e.g., magazine)
3	起源	きげん	origin, beginning, rise
3	機構	きこう	mechanism, organization
3	築く	きずく	to build, to establish
3	規制	きせい	regulation
3	丘陵	きゅうりょう	hill
3	協議	きょうぎ	conference, discussion, negotiation
3	享受	きょうじゅ	enjoyment, being given
3	協調	きょうちょう	co-operation, conciliation, harmony
3	切り	きり	limits, place to leave off
3	菌	きん	germ, bacterium
3	近視	きんし	nearsightedness
3	苦	く	trouble, worry, difficulty
3	群	ぐん	group
3	刑	けい	penalty, sentence, punishment
3	経緯	けいい	sequence of events, course
3	計器	けいき	meter, gauge
3	契機	けいき	opportunity, chance
3	携帯	けいたい	carrying something; mobile telephone
3	形態	けいたい	form, shape, figure
3	血管	けっかん	blood vessel
3	決行	けっこう	doing (with resolve), carrying out (e.g., a plan)
3	件	けん	matter, case, item
3	減少	げんしょう	decrease, reduction, decline
3	公演	こうえん	public performance
3	後悔	こうかい	regret, repentance
3	航海	こうかい	sail, voyage
3	拘束	こうそく	restriction, restraint
3	荒廃	こうはい	ruin
3	降伏	こうふく	capitulation, surrender, submission
3	興奮	こうふん	excitement, stimulation
3	語句	ごく	words, phrases
3	個々	ここ	individual, one by one
3	故人	こじん	the deceased
3	小銭	こぜに	coins, small change
3	ことによると	ことによると	(depending on the circumstances)
3	コンテスト	コンテスト	contest
3	採集	さいしゅう	collecting, gathering
3	作	さく	a work, a harvest
3	策	さく	plan, policy
3	設備	せつび	equipment, device, facilities
3	絶滅	ぜつめつ	destruction, extinction
3	節約	せつやく	economizing, saving
3	攻める	せめる	to attack, to assault
3	責める	せめる	to condemn, to blame, to criticize
3	善	ぜん	good, virtue
3	全	ぜん	all, whole, entire
3	全員	ぜんいん	all members
3	専攻	せんこう	major subject, special study
3	全国	ぜんこく	the entire nation, country-wide, nation-wide
3	洗剤	せんざい	detergent
3	先日	せんじつ	the other day, a few days ago
3	前者	ぜんしゃ	the former
3	選手	せんしゅ	player selected for a team (usually athletic)
3	全身	ぜんしん	the whole body, full-length (portrait)
3	前進	ぜんしん	advance, drive, progress
3	センター	センター	center
3	全体	ぜんたい	whole, entirety, whatever (is the matter)
3	選択	せんたく	selection, choice
3	宣伝	せんでん	advertisement, publicity
3	象	ぞう	elephant
3	騒音	そうおん	noise
3	増加	ぞうか	increase, addition
3	操作	そうさ	operation, management, processing
3	想像	そうぞう	imagination, guess
3	相続	そうぞく	succession, inheritance
3	装置	そうち	equipment, installation, apparatus
3	相当	そうとう	considerably, fairly; worth ~
3	速度	そくど	speed, velocity, rate
3	底	そこ	bottom, sole
3	そこで	そこで	so (conj.), accordingly
3	組織	そしき	organization; structure; tissue
3	そして	そして	and then
3	注ぐ	そそぐ	to pour (into)
3	育つ	そだつ	to be brought up, to grow (up)
3	そっくり	そっくり	the splitting image of; entirely
3	そっと	そっと	softly, gently
3	袖	そで	sleeve
3	備える	そなえる	to prepare, to furnish, to store
3	具える	そなえる	to be furnished with
3	そのうえ	そのうえ	in addition, furthermore
3	そのうち	そのうち	before long, eventually, sooner or later
3	そのまま	そのまま	without change, as it is (e.g., now)
3	蕎麦	そば	soba (buckwheat noodles)
3	ソファー	ソファー	sofa, couch
3	粗末	そまつ	humble, miserable, crude
3	それぞれ	それぞれ	each, every, respectively
3	それでも	それでも	but (still), and yet, nevertheless
3	それと	それと	and
3	それとも	それとも	or, or else
3	揃う	そろう	to become complete, to be equal
3	揃える	そろえる	to put things in order, to arrange
3	損	そん	loss, disadvantage
3	損害	そんがい	damage, loss
3	尊敬	そんけい	respect, reverence, honor
3	存在	そんざい	existence, being
3	尊重	そんちょう	respect, esteem, regard
3	田	た	rice field
3	他	た	other (esp. places and things)
3	対	たい	pair, couple, set
3	大	だい	big, great
3	題	だい	title, subject, theme
3	体育	たいいく	physical education, gymnastics, athletics
3	体温	たいおん	temperature (body)
3	大会	たいかい	convention, (big) tournament, mass meeting
3	大気	たいき	atmosphere
3	代金	だいきん	price, cost
3	退屈	たいくつ	tedium, boring
3	滞在	たいざい	stay, sojourn
3	大使	たいし	ambassador
3	大した	たいした	significant, great, considerable
3	体重	たいじゅう	(body) weight
3	対象	たいしょう	target; object (of worship, study, etc.); subject (i.e., of taxation)
3	対照	たいしょう	contrast, antithesis, comparison
3	大臣	だいじん	cabinet minister
3	対する	たいする	to face, to confront, to oppose
3	大戦	たいせん	great war, great battle
3	態度	たいど	attitude, manner
3	大統領	だいとうりょう	president
3	大半	たいはん	most of, majority, mostly
3	代表	だいひょう	representative, delegation
3	大部分	だいぶぶん	most part, majority
3	タイプライター	タイプライター	typewriter
3	逮捕	たいほ	arrest, apprehension, capture
3	題名	だいめい	title
3	ダイヤ	ダイヤ	(railway) schedule; diamond
3	太陽	たいよう	sun
3	平ら	たいら	flatness, level, smooth
3	代理	だいり	representation, proxy, deputy
3	大陸	たいりく	continent
3	倒す	たおす	to throw down, to beat
3	タオル	タオル	(hand) towel
3	だが	だが	but, however
3	互い	たがい	mutual, each other
3	高める	たかめる	to raise, to lift, to boost
3	宝	たから	treasure
3	宅	たく	house, home
3	炊く	たく	to boil, to cook
3	焚く	たく	to burn, to kindle, to build a fire
3	抱く	だく	to embrace, to hug
3	だけど	だけど	however
3	たしか	たしか	certain, sure, if I remember correctly
3	確かめる	たしかめる	to ascertain, to make sure
3	多少	たしょう	a little (same as 少し (すこし))
3	助かる	たすかる	to be saved; (something) helps (v.i.)
3	助ける	たすける	to help (v.t.), to save, to rescue
3	ただ	ただ	free of charge; just (~); only (~)
3	只	ただ	free of charge, mere, only
3	唯	ただ	mere, sole, plain
3	戦い	たたかい	battle, fight
3	戦う	たたかう	to fight, to compete, to battle
3	叩く	たたく	to strike, to beat
3	直ちに	ただちに	at once, immediately
3	畳む	たたむ	to fold (clothes)
3	立ち上がる	たちあがる	to stand up
3	立場	たちば	standpoint, position, situation
3	建つ	たつ	to stand; to be built (v.i.), to erect, to be erected
3	経つ	たつ	(time) passes
3	達する	たっする	to reach, to get to
3	唯	たった	only, just
3	だって	だって	but, because, even
3	たっぷり	たっぷり	full, in plenty, ample
3	たとえ	たとえ	even if, no matter, though
3	谷	たに	valley
3	他人	たにん	unrelated person, stranger
3	種	たね	seed; material; cause
3	束	たば	bunch, bundle
3	足袋	たび	Japanese socks (with split toe)
3	度	たび	counter for occurrences
3	旅	たび	travel, trip, journey
3	たびたび	たびたび	often, repeatedly, frequently
3	玉	たま	ball, sphere, coin
3	球	たま	globe, sphere, ball
3	弾	たま	bullet, shot
3	偶	たま	even number, couple, friend
3	騙す	だます	to trick, to cheat, to deceive
3	偶々	たまたま	unexpectedly, accidentally, by chance
3	たまらない	たまらない	intolerable, unbearable, unendurable
3	溜まる	たまる	to collect, to gather, to accumulate
3	黙る	だまる	to be silent
3	試し	ためし	trial, test
3	試す	ためす	to attempt, to test
3	溜める	ためる	to accumulate, to collect
3	便り	たより	news, correspondence, letter
3	頼る	たよる	to rely on, to have recourse to, to depend on
3	段	だん	step, stair, grade
3	単位	たんい	credit (for a course in school); unit, denomination
3	単語	たんご	word; vocabulary
3	男子	だんし	young man
3	単純	たんじゅん	simplicity
3	誕生	たんじょう	birth
3	ダンス	ダンス	dance
3	団体	だんたい	organization, association
3	担当	たんとう	(in) charge
3	単なる	たんなる	mere, simple, sheer
3	単に	たんに	simply, merely
3	地	ち	earth
3	地位	ちい	(social) position, status
3	地域	ちいき	area, region
3	チーズ	チーズ	cheese
3	チーム	チーム	team
3	知恵	ちえ	wisdom, wit, intelligence
3	地下	ちか	basement, underground
3	違い	ちがい	difference, discrepancy
3	違いない	ちがいない	(phrase) sure, no mistaking it, for certain
3	近頃	ちかごろ	lately, recently, nowadays
3	地球	ちきゅう	the earth
3	地区	ちく	district, section
3	遅刻	ちこく	lateness, late coming
3	知事	ちじ	prefectural governor
3	知識	ちしき	knowledge, information
3	父親	ちちおや	father
3	知能	ちのう	intelligence, brains
3	地平線	ちへいせん	horizon
3	地方	ちほう	area, locality, region
3	茶	ちゃ	tea
3	チャンス	チャンス	chance, opportunity
3	ちゃんと	ちゃんと	perfectly, properly, exactly
3	中	ちゅう	inside, middle, among
3	注	ちゅう	annotation, explanatory note
3	中央	ちゅうおう	central, center, middle
3	中学	ちゅうがく	middle school, junior high school
3	中古	ちゅうこ	used, second-hand
3	中止	ちゅうし	suspension, stoppage, discontinuance
3	駐車	ちゅうしゃ	parking (e.g., car)
3	昼食	ちゅうしょく	lunch (same as 昼ご飯 (ひるごはん))
3	中心	ちゅうしん	center, core
3	注目	ちゅうもく	notice, attention, observation
3	注文	ちゅうもん	order, request
3	長期	ちょうき	long time period
3	調査	ちょうさ	survey; investigation
3	調子	ちょうし	condition, state, tune, tone
3	頂上	ちょうじょう	top, summit, peak
3	ちょうだい	ちょうだい	-- colloquial form of ください; typically used by children or women --
3	貯金	ちょきん	(bank) savings
3	直接	ちょくせつ	direct, immediate, firsthand
3	著者	ちょしゃ	author, writer
3	散らす	ちらす	to scatter, to disperse, to distribute
3	散る	ちる	to fall, to scatter (e.g., blossoms)
3	遂に	ついに	finally, at last
3	通過	つうか	passage through, passing
3	通貨	つうか	currency
3	通学	つうがく	commuting to school
3	通勤	つうきん	commuting to work
3	通行	つうこう	passage, passing
3	通じる	つうじる	to run to, to lead to, to communicate
3	通信	つうしん	correspondence, communications
3	通訳	つうやく	interpretation; interpreter
3	捕まる	つかまる	to be arrested; to be caught
3	掴む	つかむ	to seize, to catch, to grasp
3	疲れ	つかれ	tiredness, fatigue
3	付き合い	つきあい	socialization; friendship; association
3	付合う	つきあう	to associate with, to keep company with, to get on with
3	次々	つぎつぎ	in succession, one by one
3	付く	つく	to adjoin, to be attached, to adhere
3	就く	つく	to settle in (place), to take (seat position), to study (under teacher)
3	突く	つく	to thrust, to strike; to poke
3	次ぐ	つぐ	to rank next to, to come after
3	注ぐ	つぐ	to pour (into)
3	付ける	つける	to attach, to join, to add
3	着ける	つける	to put on, to wear; to draw up
3	伝わる	つたわる	to be handed down, to be transmitted
3	土	つち	earth, soil
3	続き	つづき	sequel, continuation
3	包み	つつみ	bundle, package
3	勤め	つとめ	work, employment
3	務め	つとめ	duty
3	繋がる	つながる	to be connected to, to be related to
3	繋ぐ	つなぐ	to tie, to fasten, to connect
3	繋げる	つなげる	to connect
3	常に	つねに	always (same as いつも) (written expression)
3	翼	つばさ	wings
3	つまり	つまり	namely; in other words; in short
3	罪	つみ	crime, fault, indiscretion
3	積む	つむ	to pile up, to stack
3	詰める	つめる	to pack, to shorten, to work out (details)
3	積もる	つもる	to pile up
3	梅雨	つゆ	rainy season
3	辛い	つらい	painful, heart-breaking
3	釣	つり	fishing
3	連れ	つれ	companion, company
3	出	で	outflow, coming (going) out, graduate (of)
3	出会い	であい	meeting, rendezvous, encounter
3	出合い	であい	an encounter
3	出会う	であう	to meet by chance, to come across, to happen to encounter
3	提案	ていあん	proposal, proposition, suggestion
3	定期	ていき	fixed term
3	抵抗	ていこう	resistance, opposition
3	提出	ていしゅつ	presentation, submission, filing
3	停電	ていでん	failure of electricity
3	程度	ていど	degree, amount, level
3	停留所	ていりゅうじょ	bus or tram stop
3	デート	デート	date (in the sense of 'social engagement' only)
3	敵	てき	enemy, rival
3	出来事	できごと	incident happening, event
3	適する	てきする	to fit, to suit
3	適切	てきせつ	appropriate, adequate, relevance
3	適度	てきど	moderate
3	適用	てきよう	applying
3	できれば	できれば	if possible…
3	手品	てじな	conjuring trick, magic
3	ですから	ですから	therefore
3	鉄	てつ	iron
3	哲学	てつがく	philosophy
3	手伝い	てつだい	help, helper, assistant
3	徹底	てってい	thoroughness, completeness
3	鉄道	てつどう	railway; railroad
3	徹夜	てつや	staying up all night, sleepless night
3	手間	てま	time, labor
3	デモ	デモ	demo, demonstration
3	典型	てんけい	type, pattern, archetypal
3	天候	てんこう	weather
3	電子	でんし	electron; electronic
3	テント	テント	tent
3	伝統	でんとう	tradition, convention
3	天然	てんねん	nature, spontaneity
3	問い	とい	question, query
3	党	とう	party (political)
3	塔	とう	tower, pagoda
3	答案	とうあん	examination paper, examination script
3	同一	どういつ	identity, sameness, similarity
3	銅貨	どうか	copper coin
3	当時	とうじ	at that time, in those days (same as そのころ)
3	動詞	どうし	verb
3	同時	どうじ	simultaneous(ly), same time
3	どうしても	どうしても	at any cost, no matter what, no matter how hard one tries
3	どうぞよろしく	どうぞよろしく	pleased to meet you
3	到着	とうちゃく	arrival
3	道徳	どうとく	morals
3	投票	とうひょう	voting, poll
3	東洋	とうよう	Orient
3	同様	どうよう	identical, same (kind), like
3	童謡	どうよう	children's song, nursery rhyme
3	同僚	どうりょう	colleague; co-worker
3	道路	どうろ	road
3	通す	とおす	to let pass, to overlook, to continue
3	通り過ぎる	とおりすぎる	to pass, to pass through
3	都会	とかい	city
3	溶く	とく	to dissolve (paint)
3	解く	とく	to unfasten; answer, solve
3	退く	どく	to retreat, to recede, to withdraw
3	毒	どく	poison, toxicant
3	得意	とくい	pride, triumph, prosperity
3	読書	どくしょ	reading
3	独身	どくしん	single, unmarried
3	特徴	とくちょう	characteristic(s); feature(s); trait(s)
3	特長	とくちょう	forte, merit
3	独特	どくとく	peculiarity, uniqueness, characteristic
3	独立	どくりつ	independence (e.g., Ind. Day), self-support
3	溶ける	とける	to melt, to thaw, to dissolve
3	解ける	とける	to come untied, to come apart
3	どこか	どこか	somewhere, anywhere
3	ところが	ところが	however, while, even if
3	ところで	ところで	by the way; even if
3	登山	とざん	mountain-climbing
3	都市	とし	town, city, urban
3	年月	としつき	months and years
3	図書	としょ	books
3	年寄	としより	old people, the aged
3	閉じる	とじる	to close (e.g., book, eyes), to shut
3	途端	とたん	just (now, at the moment, etc.)
3	土地	とち	plot of land, lot, soil
3	突然	とつぜん	abruptly, suddenly, unexpectedly
3	トップ	トップ	top
3	届く	とどく	to reach
3	とにかく	とにかく	anyhow, at any rate, anyway
3	飛ばす	とばす	to skip over, to omit
3	飛び出す	とびだす	to jump out, to rush out, to fly out
3	留める	とめる	to fasten, to turn off, to detain
3	泊める	とめる	to have someone stay (over night) (v.t.)
3	友	とも	friend, companion, pal
3	共に	ともに	sharing with, participate in
3	虎	とら	tiger
3	ドライブ	ドライブ	drive, driving
3	トラック	トラック	truck; (running) track
3	ドラマ	ドラマ	drama
3	トランプ	トランプ	playing cards (lit: trump)
3	取り上げる	とりあげる	to take up, to pick up; to confiscate
3	努力	どりょく	great effort, exertion, endeavor
3	トレーニング	トレーニング	training
3	ドレス	ドレス	dress
3	取れる	とれる	to come off, to be taken off
3	泥	どろ	mud
3	トン	トン	ton (1000 lbs.)
3	とんでもない	とんでもない	outrageous, No way!
3	どんなに	どんなに	how, how much
3	トンネル	トンネル	tunnel
3	名	な	name, reputation
3	内容	ないよう	subject, contents, detail
3	なお	なお	still, yet
3	仲	なか	relation, relationship
3	流す	ながす	to drain, to float, to shed (e.g., blood, tears)
3	半ば	なかば	middle, halfway
3	仲間	なかま	company, fellow, colleague, associate
3	中身	なかみ	content(s); substance
3	中味	なかみ	contents, interior, filling
3	眺め	ながめ	scene; view; prospect; outlook
3	眺める	ながめる	to view, to gaze at
3	流れ	ながれ	stream, current
3	流れる	ながれる	to flow, to be washed away
3	亡くす	なくす	to lose someone
3	殴る	なぐる	to strike; to hit; to punch
3	無し	なし	without
3	なぜなら	なぜなら	because
3	謎	なぞ	riddle, puzzle, enigma
3	納得	なっとく	consent, assent, understanding
3	何か	なにか	something
3	なにも	なにも	nothing
3	鍋	なべ	saucepan, pot
3	生	なま	raw, unprocessed
3	怠ける	なまける	to be idle, to neglect
3	波	なみ	wave
3	涙	なみだ	tear
3	悩む	なやむ	to agonize, to be troubled
3	鳴らす	ならす	to ring, to sound
3	為る	なる	to change, to be of use, to reach to
3	生る	なる	to bear fruit
3	馴れる	なれる	to become domesticated, to become tame
3	縄	なわ	rope
3	何で	なんで	Why, What for
3	何でも	なんでも	by all means, everything
3	何とか	なんとか	somehow, anyhow, one way or another
3	似合う	にあう	to suit (a person), to match (clothing), (something) becomes (someone)
3	煮える	にえる	to boil, to cook, to be cooked
3	苦手	にがて	poor (at), weak (in), dislike (of)
3	握る	にぎる	to grasp, to seize, to mold sushi
3	日	にち	day
3	日常	にちじょう	ordinary, regular, everyday
3	日光	にっこう	sunlight
3	日中	にっちゅう	daytime, broad daylight
3	にっこり	にっこり	smile sweetly, smile, grin
3	日本	にっぽん	Japan
3	日本	にほん	Japan
3	入場	にゅうじょう	entrance, admission, entering
3	煮る	にる	to boil, to cook
3	人気	にんき	popularity
3	人間	にんげん	human being, person
3	抜く	ぬく	to extract, to omit, to unplug
3	抜ける	ぬける	to come out, to fall out, to be omitted
3	布	ぬの	cloth
3	濡らす	ぬらす	to wet, to soak
3	根	ね	root
3	値	ね	value, price, cost
3	願い	ねがい	desire, wish, request
3	願う	ねがう	to desire, to wish, to request
3	鼠	ねずみ	mouse, rat
3	熱帯	ねったい	tropics
3	熱中	ねっちゅう	enthusiasm, zeal, mania
3	年間	ねんかん	year
3	年月	ねんげつ	months and years
3	年中	ねんじゅう	whole year, always, everyday
3	年代	ねんだい	age, era, period
3	年齢	ねんれい	age, years
3	野	の	field
3	能	のう	being skilled in, nicely, properly
3	農家	のうか	farmer, farm family
3	農業	のうぎょう	agriculture
3	農民	のうみん	farmers, peasants
3	能力	のうりょく	ability, faculty
3	ノー	ノー	no
3	軒	のき	eaves
3	残す	のこす	to leave (behind, over), to save, to reserve
3	残り	のこり	remaining, left-over
3	乗せる	のせる	to place on (something), to take on board
3	載せる	のせる	to place on (something); to publish
3	覗く	のぞく	to peek in, to look in
3	除く	のぞく	to remove, to exclude, to except
3	望み	のぞみ	wish, desire, (a) hope
3	望む	のぞむ	to desire, to wish for; to view
3	後	のち	afterwards, since then
3	ノック	ノック	knock; fungo (baseball)
3	伸ばす	のばす	to extend, to stretch, to reach out
3	延ばす	のばす	to extend, to stretch, to reach out
3	伸びる	のびる	to extend, to make progress, to grow
3	延びる	のびる	to be prolonged
3	述べる	のべる	to state, to express, to mention
3	上る	のぼる	to ascend, to go up, to climb
3	昇る	のぼる	to arise, to ascend, to go up
3	載る	のる	to appear (in print), to be recorded
3	のんびり	のんびり	carefree, at leisure
3	場	ば	place, field (physics)
3	はあ (かん)	はあ (かん)	(sigh)
3	パーセント	パーセント	percent
3	灰	はい	ash
3	梅雨	ばいう	rainy season
3	バイオリン	バイオリン	violin
3	ハイキング	ハイキング	hiking
3	配達	はいたつ	delivery, distribution
3	パイプ	パイプ	pipe; channels official or otherwise
3	俳優	はいゆう	actor, actress, performer
3	パイロット	パイロット	pilot
3	生える	はえる	to grow, to spring up; to cut (teeth)
3	墓	はか	grave, tomb
3	馬鹿	ばか	fool, idiot
3	博士	はかせ	doctorate, PhD., doctor
3	計る	はかる	to measure, to weigh, to survey
3	量る	はかる	to measure, to weigh, to survey
3	測る	はかる	to measure, to weigh, to survey
3	掃く	はく	to sweep, to brush, to gather up
3	吐く	はく	to throw up, to vomit
3	拍手	はくしゅ	clapping hands, applause
3	莫大	ばくだい	enormous, vast
3	爆発	ばくはつ	explosion, detonation, eruption
3	博物館	はくぶつかん	museum
3	激しい	はげしい	violent, vehement, intense
3	はさみ	はさみ	scissors
3	破産	はさん	(personal) bankruptcy
3	端	はし	end (e.g., of street), edge, margin
3	始まり	はじまり	origin, beginning
3	パス	パス	path, pass (in games)
3	外す	はずす	to unfasten, to remove
3	パスポート	パスポート	passport
3	外れる	はずれる	to be disconnected, to be out (e.g., of gear)
3	旗	はた	flag
3	肌	はだ	skin
3	裸	はだか	naked, nude
3	畑	はたけ	field, patch
3	働き	はたらき	work, labor
3	バッグ	バッグ	bag
3	発見	はっけん	discovery, detection, finding
3	発行	はっこう	issue (publications)
3	発車	はっしゃ	departure of a vehicle
3	発射	はっしゃ	firing, shooting, discharge
3	罰する	ばっする	to punish, to penalize
3	発達	はったつ	development, growth
3	ばったり	ばったり	(to meet) by chance
3	発展	はってん	development, growth, progress
3	発表	はっぴょう	announcement; publication; presentation
3	発明	はつめい	invention
3	派手	はで	showy, flashy, gaudy
3	話し合う	はなしあう	to discuss, to talk together
3	離す	はなす	to part, to separate
3	放す	はなす	to separate, to set free
3	離れる	はなれる	(something, someone) separates; parts from; to be apart
3	放れる	はなれる	to leave, to get free, to cut oneself off
3	羽	はね	wing
3	羽根	はね	feather
3	幅	はば	width, breadth
3	母親	ははおや	mother
3	省く	はぶく	to omit, to eliminate
3	場面	ばめん	scene, setting (e.g., of novel)
3	流行る	はやる	to be popular, to come into fashion
3	腹	はら	abdomen, belly, stomach
3	原	はら	field, plain
3	バランス	バランス	balance
3	針	はり	needle, hand (e.g., clock)
3	範囲	はんい	extent, scope, range
3	反抗	はんこう	opposition, resistance
3	犯罪	はんざい	crime
3	ハンサム	ハンサム	handsome
3	反省	はんせい	reflection, reconsideration, regret
3	判断	はんだん	judgment, decision
3	犯人	はんにん	offender, criminal
3	販売	はんばい	sale, selling, marketing
3	灯	ひ	light
3	ビール	ビール	beer
3	被害	ひがい	damage
3	比較	ひかく	comparison
3	ピクニック	ピクニック	picnic
3	悲劇	ひげき	tragedy
3	飛行	ひこう	aviation, flight
3	膝	ひざ	knee, lap
3	非常	ひじょう	emergency, extraordinary, unusual
3	美人	びじん	beautiful person (woman)
3	額	ひたい	forehead, brow
3	日付	ひづけ	date, dating
3	引越し	ひっこし	moving, changing residence
3	必死	ひっし	desperation, frantic, inevitable result
3	ぴったり	ぴったり	exactly, neatly, sharp
3	引っ張る	ひっぱる	to pull, to stretch, to drag
3	否定	ひてい	negation, denial
3	ビデオ	ビデオ	video tape; VCR
3	一言	ひとこと	one word
3	人込み	ひとごみ	crowd of people
3	等しい	ひとしい	equal
3	独り	ひとり	alone, unmarried
3	一人一人	ひとりひとり	one by one, each
3	批判	ひはん	criticism
3	批評	ひひょう	criticism, review, commentary
3	秘密	ひみつ	secret, secrecy
3	微妙	びみょう	delicate, subtle
3	紐	ひも	string, cord
3	冷やす	ひやす	to cool, to refrigerate
3	費用	ひよう	cost, expense
3	表	ひょう	table (e.g., Tab 1), chart, list
3	秒	びょう	second (60th min)
3	評価	ひょうか	assessment, evaluation
3	表現	ひょうげん	expression, presentation
3	表情	ひょうじょう	facial expression
3	平等	びょうどう	equality, impartiality, evenness
3	評判	ひょうばん	fame, reputation
3	表面	ひょうめん	surface, outside, face
3	広がる	ひろがる	to spread (out), to extend, to stretch, to reach to, to get around
3	広げる	ひろげる	to spread, to extend, to expand, to enlarge
3	広める	ひろめる	to broaden, to propagate
3	品	ひん	goods; taste, elegance
3	瓶	びん	bottle
3	便	びん	way, means; flight
3	ピン	ピン	pin
3	不	ふ	un(~), non(~), negative prefix
3	不	ぶ	un(~), non(~), negative prefix
3	無	ぶ	nothing, naught, nil, zero
3	分	ぶ	dividing, part
3	不安	ふあん	anxiety, uneasiness
3	風景	ふうけい	scenery
3	夫婦	ふうふ	married couple, husband and wife
3	笛	ふえ	flute, whistle
3	不可	ふか	wrong, bad, impossible
3	深まる	ふかまる	to deepen
3	武器	ぶき	weapon, arms
3	拭く	ふく	to wipe, to dry
3	服装	ふくそう	clothes, attire
3	含む	ふくむ	to contain, to include
3	含める	ふくめる	to include
3	袋	ふくろ	bag, sack
3	不幸	ふこう	unhappiness, sorrow, misfortune
3	節	ふし	tune, tone, knob
3	無事	ぶじ	safety, peace
3	不思議	ふしぎ	mystery, curiosity
3	不自由	ふじゆう	discomfort, disability, inconvenience
3	夫人	ふじん	wife, Mrs, madam
3	婦人	ふじん	woman (same as 女性 (じょせい)、女の人 (おんなのひと))
3	不正	ふせい	injustice, unfairness
3	防ぐ	ふせぐ	to defend (against), to protect, to prevent
3	不足	ふそく	insufficiency, shortage
3	舞台	ぶたい	stage (theater)
3	双子	ふたご	twins, a twin
3	再び	ふたたび	again, once more, a second time
3	普段	ふだん	in everyday situations, usually, ordinarily
3	縁	ふち	edge, rim
3	打つ	ぶつ	to hit, to strike
3	不通	ふつう	blockade, interruption, stoppage
3	物価	ぶっか	(commodity/consumer) prices
3	ぶつかる	ぶつかる	to strike, to collide with
3	ぶつける	ぶつける	to knock, to strike hard, to hit and attack
3	物質	ぶっしつ	material, substance
3	物理	ぶつり	physics
3	筆	ふで	writing brush
3	ふと	ふと	suddenly, accidentally, incidentally
3	部分	ぶぶん	portion, section, part
3	不平	ふへい	complaint, discontent, dissatisfaction
3	不満	ふまん	dissatisfaction, discontent, complaints
3	増やす	ふやす	to increase (v.t.), to add to
3	殖やす	ふやす	to increase, to add to
3	プラス	プラス	plus
3	プラスチック	プラスチック	plastic
3	プラン	プラン	plan
3	不利	ふり	disadvantage, drawback
3	振る	ふる	to wave, to shake; to sprinkle; to cast (actor)
3	震える	ふるえる	to shiver, to shake, to quake
3	ブレーキ	ブレーキ	a brake
3	触れる	ふれる	to touch, to feel, to violate
3	プロ	プロ	professional
3	分	ぶん	dividing, part, segment
3	文	ぶん	sentence
3	雰囲気	ふんいき	atmosphere (e.g., musical), mood, ambiance
3	分析	ぶんせき	analysis
3	文明	ぶんめい	civilization
3	分野	ぶんや	field, sphere
3	塀	へい	wall, fence
3	平均	へいきん	equilibrium, balance, average
3	平和	へいわ	peace
3	別に	べつに	(not) particularly, nothing
3	減らす	へらす	to decrease, to diminish
3	減る	へる	to decrease (in size or number), to diminish
3	ベルト	ベルト	Belt for western clothes
3	変化	へんか	change, variation, shift
3	ペンキ	ペンキ	paint
3	変更	へんこう	change, modification, alteration
3	ベンチ	ベンチ	bench
3	弁当	べんとう	box lunch
3	方	ほう	side
3	法	ほう	Act (law: the X Act)
3	棒	ぼう	pole, rod, stick
3	冒険	ぼうけん	risk, venture, adventure
3	方向	ほうこう	direction, course, way
3	報告	ほうこく	report, information
3	宝石	ほうせき	gem, jewel
3	包装	ほうそう	packing, wrapping
3	豊富	ほうふ	abundance, plenty
3	方法	ほうほう	method, means, technique
3	方々	ほうぼう	here and there, everywhere
3	訪問	ほうもん	call, visit
3	吠える	ほえる	to bark, to howl
3	ボーイ	ボーイ	porter; boy
3	ボート	ボート	rowing boat
3	ホーム	ホーム	platform; home
3	ボール	ボール	ball; bowl
3	他	ほか	other (esp. places and things)
3	誇り	ほこり	pride
3	埃	ほこり	dust
3	保証	ほしょう	guarantee, assurance, warranty
3	保存	ほぞん	preservation, conservation
3	歩道	ほどう	walkway
3	仏	ほとけ	Buddha
3	骨	ほね	bone
3	炎	ほのお	flame
3	頬	ほほ	cheek (of face)
3	頬	ほお	cheek (of face)
3	ほぼ	ほぼ	almost, roughly
3	微笑む	ほほえむ	to smile
3	堀	ほり	moat, canal
3	濠	ほり	moat
3	本当	ほんと	truth, reality
3	本人	ほんにん	the person himself
3	本物	ほんもの	genuine article
3	ぼんやり	ぼんやり	dim, faint, vague
3	間	ま	space, room, pause
3	まあ	まあ	well (used when making a modest or hesitant statement)
3	マーケット	マーケット	market
3	マイク	マイク	mic
3	迷子	まいご	lost (stray) child
3	マイナス	マイナス	minus
3	任せる	まかせる	to entrust to another, to leave to
3	巻く	まく	to wind, to coil, to roll
3	蒔く	まく	to sow (seeds)
3	撒く	まく	to scatter, to sprinkle, to sow
3	幕	まく	curtain, act (in play)
3	負け	まけ	defeat, loss
3	孫	まご	grandchild
3	まさか	まさか	by no means
3	まさに	まさに	correctly, surely
3	混ざる	まざる	to be mixed, to mingle with
3	交ざる	まざる	to be mixed, to mingle with
3	混じる	まじる	to be mixed, to mingle with
3	交じる	まじる	to be mixed, to mingle with
3	増す	ます	to increase, to gain
3	貧しい	まずしい	poor, needy
3	マスター	マスター	bar owner, master (e.g., arts, science)
3	ますます	ますます	increasingly (same as もっと), more and more
3	混ぜる	まぜる	to mix, to stir
3	交ぜる	まぜる	to be mixed, to be blended with
3	街	まち	town; street, road
3	間違い	まちがい	mistake
3	松	まつ	pine tree
3	真っ赤	まっか	deep red, flushed (of face)
3	全く	まったく	really, completely
3	祭	まつり	festival, feast
3	まとまる	まとまる	to be collected, to be settled, to be in order
3	まとめる	まとめる	to put in order, to collect, to bring to a conclusion
3	学ぶ	まなぶ	to learn; to study
3	真似	まね	mimicry, imitation, behavior
3	招く	まねく	to invite
3	まぶしい	まぶしい	dazzling, radiant
3	柵	さく	fence, paling
3	裂ける	さける	to split, to tear, to burst
3	裁く	さばく	to judge
3	酸化	さんか	oxidation
3	死	し	death, decease
3	資格	しかく	qualifications, requirements, capabilities
3	視覚	しかく	sense of sight, vision
3	指揮	しき	command, direction
3	磁気	じき	magnetism
3	磁器	じき	porcelain, china
3	自己	じこ	self, oneself
3	字体	じたい	font, lettering
3	辞退	じたい	refusal
3	視点	してん	opinion, point of view, visual point
3	脂肪	しぼう	fat, grease
3	志望	しぼう	wish, desire, ambition
3	衆	しゅう	masses, people
3	住	じゅう	dwelling, living
3	修飾	しゅうしょく	ornamentation; modification (gram)
3	私用	しよう	personal use, private business
3	仕様	しよう	way, method, specification
3	情	じょう	feelings, emotion, passion
3	生涯	しょうがい	one's lifetime
3	上司	じょうし	one's superior
3	正体	しょうたい	natural shape, one's true colors, true character
3	照明	しょうめい	illumination
3	女史	じょし	Ms.
3	助詞	じょし	(gram) particle(s), postposition
3	ショック	ショック	shock
3	進行	しんこう	advance
3	新興	しんこう	rising, developing, emergent
3	振興	しんこう	promotion, encouragement
3	申告	しんこく	report, statement
3	真理	しんり	truth
3	水洗	すいせん	flushing
3	ストレス	ストレス	stress
3	擦る	する	to rub, to chafe
3	正規	せいき	regular, legitimate
3	精巧	せいこう	elaborate, delicate, exquisite
3	精算	せいさん	exact calculation, adjustment
3	成年	せいねん	majority, adult age
3	声明	せいめい	declaration, statement, proclamation
3	姓名	せいめい	full name
3	生理	せいり	physiology, menses
3	節	せつ	when, if; section; clause
3	膳	ぜん	(small) table, tray, meal
3	禅	ぜん	Zen (Buddhism)
3	選挙	せんきょ	election
3	先行	せんこう	preceding, going first
3	選考	せんこう	selection, screening
3	相	そう	aspect, phase, countenance
3	沿う	そう	to run along, to follow
3	添う	そう	to accompany, to comply with
3	僧	そう	monk, priest
3	像	ぞう	statue, image
3	捜査	そうさ	search (esp. in criminal investigations, investigation)
3	操縦	そうじゅう	management, control, manipulation
3	創造	そうぞう	creation
3	隊	たい	party, troops
3	退学	たいがく	dropping out of school
3	タイトル	タイトル	title
3	ダウン	ダウン	down
3	高まる	たかまる	to rise; to grow; to mount (v.i.)
3	断つ	たつ	to sever, to cut off
3	盾	たて	shield
3	例え	たとえ	example; even though
3	チャイム	チャイム	chime
3	挑戦	ちょうせん	challenge, defiance
3	治療	ちりょう	medical treatment
3	対	つい	pair, couple, set
3	接ぐ	つぐ	to join; to piece together; to set (bones); to graft (trees)
3	継ぐ	つぐ	to succeed (someone in a business or inheritance
3	摘む	つむ	to pluck, to pick, to trim
3	露	つゆ	dew
3	強まる	つよまる	to get strong, to gain strength
3	強める	つよめる	to strengthen, to emphasize
3	データ	データ	data
3	デザイン	デザイン	design
3	デザート	デザート	dessert
3	転校	てんこう	change schools
3	伝言	でんごん	verbal message
3	と	と	and
3	問う	とう	to ask, to question
3	棟	とう	ridge (of roof
3	倒産	とうさん	(corporate) bankruptcy, insolvency
3	同士	どうし	one another, companion, comrade
3	同志	どうし	same mind, comrade, kindred soul
3	当然	とうぜん	obvious; natural
3	動揺	どうよう	disturbance, flutter shock
3	説く	とく	to explain, to advocate
3	綴じる	とじる	to bind, to file
3	供	とも	accompanying, attendant, companion, retinue
3	並	なみ	medium (e.g., food serving size, quality, price, etc.), ordinary
3	慣らす	ならす	to accustom
3	馴らす	ならす	to domesticate, to tame
3	難	なん	difficulty, hardships, defect
3	音	ね	sound, note
3	年鑑	ねんかん	yearbook
3	脳	のう	brain, memory
3	臨む	のぞむ	to look out on, to face, to attend (function)
3	肺	はい	lung
3	～敗	はい	counter for loss, defeat
3	映える	はえる	to shine, to look attractive, to look pretty
3	諮る	はかる	to consult with, to confer
3	図る	はかる	to plot, to attempt, to devise, to design, to refer A to B
3	生やす	はやす	to grow, to cultivate, to wear beard
3	班	はん	group, party, section (mil)
3	判	はん	size (of paper or books)
3	版	はん	edition
3	碑	ひ	stone monument bearing an inscription
3	非行	ひこう	delinquency, misconduct
3	票	ひょう	label, ballot, sign
3	広まる	ひろまる	to spread, to be propagated
3	深める	ふかめる	to deepen, to heighten, to intensify
3	福	ふく	good fortune
3	振り	ふり	style, manner
3	経る	へる	to pass, to elapse, to experience
3	保護	ほご	care, protection, shelter
3	保障	ほしょう	guarantee, security, warranty
3	補償	ほしょう	compensation, reparation
3	ほっと	ほっと	feel relieved
3	前もって	まえもって	in advance, beforehand, previously
3	膜	まく	membrane, film
3	マスコミ	マスコミ	mass communication
3	股	また	thigh, crotch
3	末	まつ	the end of
3	マッサージ	マッサージ	massage
3	見掛ける	みかける	to (happen to see), to notice, to catch sight of
3	捲る	めくる	to turn over, to turn pages of a book
3	メッセージ	メッセージ	message
3	野党	やとう	opposition party
3	優	ゆう	superiority, high grade
3	有機	ゆうき	organic
3	世	よ	world, society, generation
3	良い	よい	good, nice
3	予想	よそう	expectation, anticipation, prediction
3	弱まる	よわまる	to weaken, to be emaciated, to be dejected
3	弱める	よわめる	to weaken
3	ラベル	ラベル	label
3	ルール	ルール	rule
3	枠	わく	frame, slide
3	表示	ひょうじ	display, indication
2	〜 (まる) ごと	〜 (まる) ごと	whole ~, all of ~
2	(かさを～) さす	(かさを～) さす	to open; hold (an umbrella)
2	〜(日本) 式	～(にほん) しき	custom,
2	～位	～い	~th place
2	～いち (にほんいち)	～いち (にほんいち)	No. 1 ~ (in)
2	～園	～えん	~ garden (especially man made)
2	～おしまい (おわり)	～おしまい (おわり)	end up ~
2	～日	～か	counter for days
2	～下	～か	under ~
2	～化	～か	action of making something
2	～科	～か	family, group, course
2	～歌	～か	song of ~
2	～画	～が	picture, painting
2	～外	～がい	out of ~
2	～難い	～がたい	hard (difficult) to do ~
2	～がち	～がち	tend to do ~
2	～刊	～かん	~ issued (magazine, newspaper)
2	～間	～かん	between, during
2	～巻	～かん	volume
2	～館	～かん	~ hall, ~ building
2	～感	～かん	feeling, sense, impression
2	～期	～き	~age, ~period
2	～器	～き	device, equipment
2	～機	～き	machine
2	～気味	～ぎみ	slightly ~
2	～教	～きょう	religion
2	～行	～ぎょう	line, row
2	～業	～ぎょう	type of business
2	～きる	～きる	nevertheless, to carry through
2	～切れ	～きれ	out of ~
2	～口	～くち	~ opening; ~ entrance, ~ exit
2	～家	～け	~'s family, the house of ~
2	～形	～けい	shape of ~
2	～系	～けい	~ system, ~ lineage, ~ group
2	～圏	～けん	bloc, sphere, area
2	～校	～こう	counter for school
2	～港	～こう	~ port
2	～号	～ごう	counter for magazine; the name of ship
2	～国	～こく	nation of ~
2	～毎	～ごと	every ~, each ~
2	～山	～さん	the name of mountain
2	～産	～さん	made in ~
2	～史	～し	history of ~
2	～紙	～し	newspaper, type of paper
2	～寺	～じ	the name of temple
2	～時間目	～じかんめ	~th hour, ~th period
2	～室	～しつ	counter for room
2	～日	～じつ	day
2	～車	～しゃ	~ car
2	～者	～しゃ	person
2	～社	～しゃ	counter for company
2	～手	～しゅ	~ player, person who does ~
2	～酒	～しゅ	kind of alcohol
2	～集	～しゅう	collection of ~
2	～所	～しょ	place
2	～所	～じょ	place
2	～女	～じょ	count for sisters
2	～省	～しょう	kind of ministry
2	～商	～しょう	merchant, business
2	～勝	～しょう	count for victory
2	～条	～じょう	counter for article
2	～場	～じょう	kind of field, ground
2	～畳	～じょう	count for tatami, mat
2	～色	～しょく	kind of color
2	～過ぎる	～すぎる	too much ~
2	～済	～ずみ	finished
2	～席	～せき	counter for seats
2	～船	～せん	counter for ships
2	～戦	～せん	counter for games, matches
2	～前	～ぜん	before ~
2	～沿い	～そい	along
2	～艘	～そう	counter for ships
2	～足	～そく	counter for shoes
2	～だらけ	～だらけ	be full of ~, be filled with ~
2	～団	～だん	group, corps, party
2	～着	～ちゃく	counter for clothes; finishing place
2	～庁	～ちょう	office, agency
2	～兆	～ちょう	trillion
2	～長	～ちょう	leader, head
2	～帳	～ちょう	~ book, notebook
2	～丁目	～ちょうめ	~ district (of a town; city, block)
2	～通	～つう	counter for letters
2	～遣い	～づかい	use of ~
2	～付	～つき	with ~
2	～続く	～つづく	follow, continue, go on
2	～辛い	～づらい	hard to do ~
2	～滴	～てき	drop
2	～点	～てん	counter for scores
2	～頭	～とう	counter for animals
2	～等	～とう	level, place
2	～島	～とう	kind of islands
2	～道	～どう	kind of path, road
2	～通り	～とおり	in accordance with ~; following ~; ~ street, ~ avenue
2	～ところ	～ところ	about to do ~
2	～内	～ない	inside ~
2	～年生	～ねんせい	counter for school year
2	～泊	～はく	counter for staying (e.g., 2 nights)
2	～発	～はつ	counter for bullets
2	～番目	～ばんめ	~th
2	～費	～ひ	cost of ~
2	～病	～びょう	kind of disease
2	～部	～ぶ	~ part
2	～風	～ふう	~ style
2	～振り	～ぶり	after an interval of ~
2	～遍	～へん	time
2	～弁	～べん	speech, dialect
2	～歩	～ほ	step, pace
2	～ぽい	～ぽい	~ish
2	～ほう (ひかく)	～ほう (ひかく)	(in comparison)
2	～みたい	～みたい	looks like ~
2	～向け	～むけ	for ~
2	～名	～めい	counter for people
2	～もち	～もち	person who has ~
2	～問	～もん	counter for questions
2	～夜	～や	counter for nights
2	～等	～ら	plural persons
2	～流	～りゅう	fashion, manner, way
2	～料	～りょう	fare, charge
2	～領	～りょう	territory
2	～力	～りょく	power of ~
2	～論	～ろん	theory
2	～羽	～わ	counter for rabbits; birds
2	アイデア	アイデア	idea
2	あいまい	あいまい	vague, ambiguous
2	扇ぐ	あおぐ	to fan, to flap
2	青白い	あおじろい	pale
2	呆れる	あきれる	to be shocked, to be appalled
2	アクセント	アクセント	accent
2	あくび	あくび	yawn
2	飽くまで	あくまで	to the end, to the last, stubbornly
2	明くる～	あくる～	next, following
2	明け方	あけがた	dawn
2	憧れる	あこがれる	to long for, to yearn after
2	朝寝坊	あさねぼう	oversleeping, late riser
2	足跡	あしあと	footprint
2	足元	あしもと	at one's feet
2	味わう	あじわう	to taste, to savor
2	あちらこちら	あちらこちら	here and there
2	厚かましい	あつかましい	impudent, shameless,
2	圧縮	あっしゅく	compression, condensation, pressure
2	宛名	あてな	address, direction
2	当てはまる	あてはまる	to be applicable, to come under (a category)
2	当てはめる	あてはめる	to apply, to adapt
2	暴れる	あばれる	to act violently, to rage
2	あぶる	あぶる	to scorch, to roast
2	あふれる	あふれる	to flood, to overflow
2	雨戸	あまど	sliding storm door
2	甘やかす	あまやかす	to pamper, to spoil
2	余る	あまる	to be left over, to be in excess
2	編み物	あみもの	knitting
2	あみもの	あみもの	knitting, web
2	編む	あむ	to knit
2	危うい	あやうい	dangerous, critical
2	怪しい	あやしい	suspicious, dubious, doubtful
2	荒い	あらい	rough, rude, wild
2	粗い	あらい	coarse, rough
2	粗筋	あらすじ	outline, synopsis
2	改めて	あらためて	another time, again
2	改める	あらためる	to change, to reform, to revise
2	あらわす	あらわす	to write, to publish
2	有難い	ありがたい	grateful, thankful, appreciated
2	あれこれ	あれこれ	one thing or another, this and that
2	荒れる	あれる	to be stormy, to be rough, to be ruined
2	慌ただしい	あわただしい	busy, hurried
2	安易	あんい	easy-going
2	アンテナ	アンテナ	antenna
2	言い出す	いいだす	to start talking, to suggest
2	言い付ける	いいつける	to tell, to order
2	意義	いぎ	meaning, significance
2	生き生き	いきいき	vividly, lively
2	いきなり	いきなり	all of a sudden
2	幾～	いく～	several ~
2	育児	いくじ	childcare, nursing
2	幾分	いくぶん	somewhat
2	生け花	いけばな	flower arrangement
2	以後	いご	after this; from now on; hereafter
2	イコール	イコール	equal
2	以降	いこう	on and after, hereafter
2	勇ましい	いさましい	brave, valiant
2	衣食住	いしょくじゅう	food, clothing and shelter
2	いちいち	いちいち	one by one, separately
2	一応	いちおう	tentatively, for the time being
2	一段と	いちだんと	by far, greater
2	一流	いちりゅう	first class, leading
2	一昨日	いっさくじつ	day before yesterday
2	一昨年	いっさくねん	year before last
2	一斉	いっせい	simultaneous, all at once
2	一旦	いったん	once, for a moment
2	一定	いってい	fixed, settled, regular
2	行っていらっしゃい	いっていらっしゃい	have a nice day, see you
2	いってきます	いってきます	(Lit.) I'll go and come back, 'I'm going, see you later'
2	いってまいります	いってまいります	(Lit.) I'll go and come back, 'I'm going, see you later'
2	行ってらっしゃい	いってらっしゃい	have a nice day, see you
2	移転	いてん	moving, transfer
2	井戸	いど	water well
2	緯度	いど	latitude (navigation)
2	威張る	いばる	to be proud, to swagger
2	嫌がる	いやがる	reluctant, to dislike
2	いよいよ	いよいよ	more and more, increasingly, at last
2	煎る	いる	to roast
2	炒る	いる	to parch, to roast
2	入れ物	いれもの	container, case
2	インキ	インキ	ink
2	引力	いんりょく	gravity
2	ウーマン	ウーマン	woman
2	ウール	ウール	wool
2	ウエートレス	ウエートレス	waitress
2	植木	うえき	garden shrubs, trees, potted plant
2	飢える	うえる	to starve
2	浮ぶ	うかぶ	to float, to rise to surface, to come to mind
2	浮かべる	うかべる	to float; to express
2	浮く	うく	to float
2	承る	うけたまわる	(humble) to hear, to be told, to know
2	受取	うけとり	receipt
2	受け持つ	うけもつ	to take (be in) charge of
2	薄暗い	うすぐらい	dim, gloomy
2	薄める	うすめる	to dilute, to water down
2	打合せ	うちあわせ	business meeting, previous arrangement
2	打ち消す	うちけす	to deny, to negate
2	うどん	うどん	udon noodles (Japanese traditional noodles)
2	うなずく	うなずく	to nod
2	敬う	うやまう	to show respect, to honor
2	裏返す	うらがえす	to turn inside out, to turn (something) over
2	裏口	うらぐち	backdoor, rear entrance
2	占う	うらなう	to predict, to divine
2	恨み	うらみ	resentment
2	恨む	うらむ	to curse, to feel bitter
2	羨む	うらやむ	to envy
2	売上	うりあげ	amount sold, proceeds
2	売り上げ	うりあげ	amount sold, sales, proceeds, takings, turnover
2	売り切れ	うりきれ	sold-out
2	売り切れる	うりきれる	to be sold out
2	売行き	うれゆき	sales
2	売れ行き	うれゆき	sales, demand
2	うろうろ	うろうろ	loitering, aimless wandering
2	上～	うわ～	upper ~
2	運河	うんが	canal, waterway
2	うんと	うんと	a great deal, very much
2	英文	えいぶん	sentence in English
2	英和	えいわ	English-Japanese (e.g., dictionary)
2	ええと	ええと	let me see, well, er...
2	液体	えきたい	liquid, fluid
2	エチケット	エチケット	etiquette
2	絵の具	えのぐ	colors, paints
2	エプロン	エプロン	apron
2	偉い	えらい	great, celebrated, remarkable,
2	宴会	えんかい	party, banquet
2	園芸	えんげい	horticulture, gardening
2	演劇	えんげき	play (theatrical)
2	円周	えんしゅう	circumference
2	遠足	えんそく	trip, hike, picnic
2	延長	えんちょう	extension, prolongation
2	煙突	えんとつ	chimney
2	オーケストラ	オーケストラ	orchestra
2	オートメーション	オートメーション	automation
2	追いかける	おいかける	to chase or run after someone
2	追い越す	おいこす	to pass (e.g., car), to outdistance, to outstrip
2	オイル	オイル	oil
2	王女	おうじょ	princess
2	応ずる	おうずる	to respond, to comply with
2	応接	おうせつ	reception
2	応対	おうたい	receiving, dealing with
2	往復	おうふく	(col) round trip, coming and going, return ticket
2	欧米	おうべい	Europe and America, the West
2	応用	おうよう	application, put to practical use
2	おおざっぱ	おおざっぱ	rough (not precise), broad, sketchy
2	大通り	おおどおり	main street
2	大凡	おおよそ	about, approximately
2	お帰り	おかえり	return, welcome
2	おかけください	おかけください	please sit down
2	おかげさまで	おかげさまで	Thanks to god, thanks to you
2	おかず	おかず	side dish, accompaniment for rice dishes
2	おかまいなく	おかまいなく	please don't fuss over me
2	拝む	おがむ	to worship, to pray
2	お代わり	おかわり	second helping, another cup
2	補う	おぎなう	to compensate for
2	お気の毒に	おきのどくに	I'm sorry to hear that…
2	屋外	おくがい	outdoors
2	送り仮名	おくりがな	part of word written in kana
2	お元気で	おげんきで	Take care'
2	怠る	おこたる	to neglect, to fail
2	押さえる	おさえる	to pin down, to hold down, to press down, to hold in place, to hold steady to cover (esp. a part of one's body with one's hand), to clutch (a body part in pain), to press (a body part) to get a hold of, to obtain, to seize, to catch, to arrest
2	お先に	おさきに	before, after you
2	伯父	おじ	(humble) uncle (older than one's parent)
2	叔父	おじ	uncle (younger than one's parent)
2	惜しい	おしい	regrettable, disappointing
2	伯父さん	おじさん	(hon.) middle-aged gentleman, uncle
2	小父さん	おじさん	(hon.) middle-aged gentleman, uncle
2	叔父さん	おじさん	(hon.) middle-aged gentleman, uncle
2	お邪魔します	おじゃまします	Excuse me for disturbing you
2	お世話になりました	おせわになりました	I've been in your care
2	お大事に	おだいじに	Take care of yourself, Take care!, Get well soon
2	落着く	おちつく	to calm down, to settle down
2	お出掛け	おでかけ	outing
2	お手伝いさん	おてつだいさん	maid
2	脅かす	おどかす	to threaten, to coerce
2	落し物	おとしもの	lost property
2	驚かす	おどろかす	to surprise, to frighten
2	お願いします	おねがいします	Please (lit., I request)
2	各々	おのおの	each, every, either
2	伯母	おば	(humble) aunt (older than one's parent)
2	叔母	おば	aunt (younger than one's parent)
2	小母さん	おばさん	lady, woman, ma'am
2	おはよう	おはよう	(abbr.) Good morning
2	お参り	おまいり	worship, shrine visit
2	お待たせしました	おまたせしました	Sorry to have kept you waiting
2	お待ちください	おまちください	Please wait a moment
2	おまちどおさま	おまちどおさま	Sorry to have kept you waiting
2	おめでたい	おめでたい	happy event, matter for congratulation
2	思い掛けない	おもいがけない	unexpected, casual
2	思い切り	おもいきり	with all one's strength (heart), resignation, resolution
2	思い込む	おもいこむ	to be under impression that, to be convinced that
2	思いっ切り	おもいっきり	very, much, fully
2	思いっきり	おもいっきり	to the best of one's ability
2	重たい	おもたい	heavy, massive, serious
2	お休み	おやすみ	holiday, absence; (exp.) Good night
2	おやつ	おやつ	between meal snack, afternoon refreshment
2	親指	おやゆび	thumb
2	オルガン	オルガン	organ
2	御～	おん～	honorific ~
2	恩恵	おんけい	blessing, benefit
2	温室	おんしつ	greenhouse
2	温泉	おんせん	spa, hot spring
2	温帯	おんたい	temperate zone
2	御中	おんちゅう	Messrs.
2	女の人	おんなのひと	woman
2	カーブ	カーブ	curve; curve ball (baseball)
2	外～	がい～	foreign ~, outside ~
2	開会	かいかい	opening of a meeting
2	会館	かいかん	meeting hall, assembly hall
2	改札	かいさつ	examination of tickets
2	解散	かいさん	breakup, dissolution
2	海水浴	かいすいよく	sea bathing, seawater bath
2	回数	かいすう	number of times, frequency
2	回数券	かいすうけん	book of tickets
2	改正	かいせい	revision, amendment, alteration
2	快晴	かいせい	good weather
2	解説	かいせつ	explanation, commentary
2	改造	かいぞう	remodeling
2	開通	かいつう	opening, open
2	回転	かいてん	rotation, turning
2	解答	かいとう	answer, solution
2	回答	かいとう	reply, answer
2	外部	がいぶ	the outside, external
2	解放	かいほう	release, liberation, emancipation
2	開放	かいほう	open, throw open, liberalization
2	海洋	かいよう	ocean
2	概論	がいろん	introduction, general remark
2	却って	かえって	on the contrary, rather
2	家屋	かおく	house, building
2	係わる	かかわる	to concern oneself in, to be involved in
2	書留	かきとめ	registered mail
2	書取	かきとり	dictation
2	垣根	かきね	hedge
2	限り	かぎり	limit(s), as far as possible
2	各～	かく～	every ~, each ~
2	架空	かくう	imaginary, fiction, fanciful
2	各自	かくじ	individual, each
2	拡充	かくじゅう	expansion
2	学術	がくじゅつ	science, learning, scholarship
2	各地	かくち	various parts of the country
2	拡張	かくちょう	expansion, extension
2	角度	かくど	angle
2	学年	がくねん	year in school, grade in school
2	学部	がくぶ	department of a university undergraduate (course, program, etc.)
2	格別	かくべつ	exceptional
2	確率	かくりつ	probability
2	学力	がくりょく	scholarship, knowledge
2	掛け算	かけざん	multiplication
2	かけざん	かけざん	multiplication
2	可決	かけつ	approval, adoption (e.g., motion, bill), passage
2	火口	かこう	crater (of a volcano)
2	下降	かこう	decline, descent, fall
2	火山	かざん	volcano
2	かしこまりました	かしこまりました	Certainly
2	貸し出し	かしだし	lending, loaning
2	過失	かしつ	error, mistake, negligence
2	果実	かじつ	fruit
2	貸間	かしま	room to let
2	貸家	かしや	house for rent
2	箇所	かしょ	place, point, part
2	かしょ	かしょ	passage, place
2	過剰	かじょう	excess, over-
2	かじる	かじる	to chew, to bite (at)
2	課税	かぜい	taxation
2	カセット	カセット	cassette (tape)
2	下線	かせん	underline, underscore
2	加速	かそく	acceleration
2	加速度	かそくど	acceleration
2	かたかな	かたかな	katakana
2	かたづく	かたづく	to put in order, to dispose of, to solve
2	塊	かたまり	lump, mass, cluster
2	固まる	かたまる	to harden, to solidify, to become firm
2	片道	かたみち	one-way (trip)
2	傾く	かたむく	to incline toward, to slant, to lurch
2	片寄る	かたよる	to be one-sided, to incline, to be partial
2	学科	がっか	study subject, course of study
2	学会	がっかい	academic conference
2	学級	がっきゅう	class
2	担ぐ	かつぐ	to shoulder, to carry on shoulder
2	括弧	かっこ	parenthesis, brackets
2	活字	かつじ	printing type
2	勝手に	かってに	arbitrarily,
2	活力	かつりょく	vitality, energy
2	仮名	かな	kana
2	仮名遣い	かなづかい	kana orthography, syllabary spelling
2	加熱	かねつ	heating
2	兼ねる	かねる	to simultaneously serve two or more functions
2	カバー	カバー	cover (e.g., book)
2	過半数	かはんすう	majority
2	かび (～がはえる)	かび (～がはえる)	mold, mildew
2	被せる	かぶせる	to cover (with something)
2	釜	かま	iron pot, kettle
2	構いません	かまいません	it's all right; one doesn’t mind
2	紙屑	かみくず	wastepaper
2	神様	かみさま	god
2	剃刀	かみそり	razor
2	ガム	ガム	chewing gum
2	貨物	かもつ	cargo, freight
2	カラー	カラー	collar, color
2	からかう	からかう	to ridicule, to make fun of
2	空っぽ	からっぽ	empty, vacant, hollow
2	かるた	かるた	playing cards (POR: carta)
2	枯れる	かれる	to wither, to die (plant), to be blasted (plant)
2	カロリー	カロリー	calorie
2	可愛がる	かわいがる	to love, to be affectionate
2	為替	かわせ	money order, exchange
2	瓦	かわら	roof tile
2	換気	かんき	ventilation
2	感激	かんげき	deep emotion, impression, inspiration
2	関西	かんさい	south-western half of Japan, including Osaka
2	元日	がんじつ	New Year's Day
2	鑑賞	かんしょう	appreciation
2	感ずる	かんずる	to feel, to sense
2	間接	かんせつ	indirect, indirectness
2	観測	かんそく	observation
2	寒帯	かんたい	frigid zone
2	勘違い	かんちがい	misunderstanding, wrong guess
2	官庁	かんちょう	government office, authorities
2	缶詰	かんづめ	canning, canned goods,
2	乾電池	かんでんち	dry cell, battery
2	関東	かんとう	eastern half of Japan, including Tokyo
2	観念	かんねん	idea, notion; sense
2	乾杯	かんぱい	Cheers! (a toast)
2	看板	かんばん	sign, signboard
2	看病	かんびょう	nursing (a patient)
2	冠	かんむり	crown, wreath
2	漢和	かんわ	Chinese Character-Japanese (e.g., dictionary)
2	気圧	きあつ	atmospheric pressure
2	着替え	きがえ	changing clothes, change of clothes
2	着替える	きがえる	to change (one's) clothes
2	機関車	きかんしゃ	locomotive, engine
2	飢饉	ききん	famine
2	器具	きぐ	instrument
2	記号	きごう	symbol, code
2	刻む	きざむ	to mince, to carve, to engrave
2	儀式	ぎしき	ceremony, rite, ritual
2	基準	きじゅん	standard, basis, criteria
2	規準	きじゅん	standard, basis, criteria
2	起床	きしょう	rising, getting out of bed
2	着せる	きせる	to put on clothes
2	基礎	きそ	foundation, basis
2	基地	きち	base
2	きっかけ	きっかけ	prompt, trigger, cue
2	切っ掛け	きっかけ	chance, start, cue, excuse, motive, impetus, occassion
2	ぎっしり	ぎっしり	tightly, fully
2	基盤	きばん	foundation, basis
2	客席	きゃくせき	guest seating
2	客間	きゃくま	parlor, guest room
2	ギャング	ギャング	gang
2	キャンパス	キャンパス	campus
2	休業	きゅうぎょう	closure, shutdown, holiday
2	休講	きゅうこう	lecture canceled
2	給与	きゅうよ	salary
2	休養	きゅうよう	rest, break, recreation
2	清い	きよい	clear, pure, noble
2	強化	きょうか	strengthen, intensify, reinforce
2	境界	きょうかい	boundary
2	共産～	きょうさん～	communist ~
2	行事	ぎょうじ	event, function
2	恐縮	きょうしゅく	sorry to trouble
2	教養	きょうよう	culture, education, sophistication
2	行列	ぎょうれつ	line, procession; matrix (math)
2	漁業	ぎょぎょう	fishing (industry)
2	曲線	きょくせん	curve
2	規律	きりつ	order, rules, law
2	斬る	きる	to behead, to murder
2	気を付ける	きをつける	to be careful, to pay attention, to take care
2	琴	きん	13-string Japanese zither
2	金魚	きんぎょ	goldfish
2	クーラー	クーラー	air conditioner
2	区域	くいき	zone, district, area
2	空～	くう～	empty ~
2	偶数	ぐうすう	even number
2	空想	くうそう	daydream, fantasy
2	空中	くうちゅう	sky, air
2	釘	くぎ	nail
2	区切る	くぎる	to punctuate, to cut off, to mark off
2	櫛	くし	comb
2	くしゃみ	くしゃみ	sneeze
2	苦情	くじょう	complaint, grievance, grumble
2	苦心	くしん	pain, trouble
2	屑	くず	waste, scrap
2	崩す	くずす	to destroy, to make change (money)
2	薬指	くすりゆび	ring finger
2	崩れる	くずれる	to collapse, to crumble
2	砕く	くだく	to break, to smash
2	砕ける	くだける	to break, to be broken
2	くたびれる	くたびれる	to get tired, to wear out
2	くだらない	くだらない	good-for-nothing, stupid, worthless
2	唇	くちびる	lip
2	口紅	くちべに	lipstick
2	くっつく	くっつく	to adhere to, to keep close to
2	くっつける	くっつける	to attach
2	くどい	くどい	verbose, importunate, heavy (taste)
2	句読点	くとうてん	punctuation marks
2	配る	くばる	to distribute, to deliver
2	工夫	くふう	device, artifice, ingenuity
2	区分	くぶん	division, section, classification
2	組合せ	くみあわせ	combination
2	組み立てる	くみたてる	to assemble, to set up, to construct
2	悔やむ	くやむ	to regret, to mourn
2	クリーニング	クリーニング	cleaning, dry cleaning, laundry service
2	くるむ	くるむ	to be enveloped by, to wrap up
2	くれぐれも	くれぐれも	repeatedly, sincerely, earnestly
2	稽古	けいこ	practice, training, study
2	敬語	けいご	honorific language (lit., respect language)
2	蛍光灯	けいこうとう	fluorescent lamp
2	形式	けいしき	form, formality, format
2	継続	けいぞく	continuation
2	毛糸	けいと	knitting wool
2	経度	けいど	longitude
2	系統	けいとう	system, genealogy
2	芸能	げいのう	public entertainment, performing arts
2	競馬	けいば	horse racing
2	警備	けいび	defense, guard, policing, security
2	形容詞	けいようし	adjective
2	形容動詞	けいようどうし	adjectival noun, quasi-adjective
2	外科	げか	surgical department
2	毛皮	けがわ	fur, skin, pelt
2	激増	げきぞう	sudden increase
2	下車	げしゃ	alighting, getting off
2	下旬	げじゅん	month (last third of)
2	下水	げすい	drainage, sewage, ditch, gutter, sewerage
2	削る	けずる	to cut down little by little, to take a percentage
2	桁	けた	column, beam, digit
2	下駄	げた	(Japanese footwear), wooden clogs
2	血圧	けつあつ	blood pressure
2	月給	げっきゅう	monthly salary
2	傑作	けっさく	masterpiece, best work
2	月末	げつまつ	end of the month
2	気配	けはい	indication, sign, hint
2	下品	げひん	vulgar, indecent, coarse
2	下品(な)	げひん(な)	vulgar
2	煙い	けむい	smoky
2	険しい	けわしい	steep, rugged; severe
2	現～	げん～	present, incumbent
2	見学	けんがく	tour, study by observation
2	謙虚	けんきょ	modesty, humble
2	原稿	げんこう	manuscript, copy
2	原産	げんさん	place of origin
2	原始	げんし	origin, primeval
2	研修	けんしゅう	training
2	厳重	げんじゅう	strict, severe, firm
2	謙遜	けんそん	humble, humility, modesty
2	県庁	けんちょう	prefectural office
2	限度	げんど	limit, bounds
2	現に	げんに	actually, really
2	顕微鏡	けんびきょう	microscope
2	懸命	けんめい	eagerness, strenuous
2	原理	げんり	principle, theory, fundamental truth
2	原料	げんりょう	raw materials
2	小～	こ～	small ~
2	コース	コース	course
2	コーラス	コーラス	chorus
2	恋しい	こいしい	dear, beloved; to miss
2	高～	こう～	high (level) ~
2	工員	こういん	factory worker
2	強引	ごういん	forcible, assertive, pushy
2	公害	こうがい	public nuisance, pollution
2	高級	こうきゅう	high class; first-rate
2	公共	こうきょう	public, community, communal
2	工芸	こうげい	industrial arts
2	孝行	こうこう	filial piety
2	交差	こうさ	cross
2	講師	こうし	lecturer
2	工事	こうじ	construction work
2	公式	こうしき	formula, formality, official
2	口実	こうじつ	excuse
2	こうして	こうして	like this, with this
2	公衆	こうしゅう	the public
2	香水	こうすい	perfume
2	功績	こうせき	achievements, merit
2	光線	こうせん	beam, light ray
2	高層	こうそう	tall, high rise
2	構造	こうぞう	structure, construction
2	交替	こうたい	change, relief, alteration
2	交代	こうたい	alternation, change, relief, relay, shift, substitution (sports, etc.), taking turns
2	耕地	こうち	arable land
2	交通機関	こうつうきかん	transportation facilities
2	校庭	こうてい	school yard
2	肯定	こうてい	positive, affirmation
2	高度	こうど	altitude, height; advanced
2	高等	こうとう	high class, high grade
2	合同	ごうどう	combination, incorporation
2	高等学校	こうとうがっこう	senior high school
2	公表	こうひょう	official announcement, proclamation
2	鉱物	こうぶつ	mineral
2	公務	こうむ	official business, public business
2	項目	こうもく	item
2	紅葉	こうよう	fall colors (of leaves)
2	こうよう もみじ	こうよう もみじ	(Japanese) maple
2	合理	ごうり	rational
2	交流	こうりゅう	exchange; alternating current
2	合流	ごうりゅう	confluence, merge, join
2	効力	こうりょく	effect, efficacy
2	焦がす	こがす	to burn, to scorch
2	国王	こくおう	king
2	こくせき	こくせき	nationality
2	国立	こくりつ	national
2	ご苦労様	ごくろうさま	Thank you for your hard work
2	焦げる	こげる	to burn, to be burned
2	凍える	こごえる	to freeze, to be chilled, to be frozen
2	心当たり	こころあたり	having some knowledge of, happening to know
2	心得る	こころえる	to understand, to have thorough knowledge
2	腰掛け	こしかけ	seat, bench
2	腰掛	こしかけ	seat, bench
2	腰掛ける	こしかける	to sit (down)
2	五十音	ごじゅうおん	the Japanese syllabary
2	こしらえる	こしらえる	to make, to manufacture
2	擦る	こする	to rub, to chafe, to file, to frost (glass), to strike (match)
2	個体	こたい	an individual
2	ごちそうさま	ごちそうさま	Thank you for the meal
2	こちらこそ	こちらこそ	it is I who should say so
2	小遣い	こづかい	pocket money, allowance
2	コック	コック	cook; tap, cock
2	こっそり	こっそり	stealthily, secretly
2	古典	こてん	classics, classic
2	言付ける	ことづける	to leave a message
2	言葉遣い	ことばづかい	speech, expression, wording
2	こないだ	こないだ	the other day, lately, recently
2	御無沙汰	ごぶさた	not writing or contacting for a while
2	ゴム	ゴム	gum, rubber
2	御免	ごめん	declining (something); pardon, sorry
2	ごめんください	ごめんください	May I come in, Is anyone here
2	小指	こゆび	little finger
2	堪える	こらえる	to bear, to endure, to put up with
2	娯楽	ごらく	pleasure, amusement, recreation
2	御覧	ごらん	(hon.) look, inspection, try
2	コレクション	コレクション	collection; correction
2	転がす	ころがす	to roll
2	転がる	ころがる	to roll, to tumble
2	紺	こん	navy blue, deep blue
2	今～	こん～	this, current
2	コンクール	コンクール	contest (FRE: concours)
2	コンクリート	コンクリート	concrete
2	混合	こんごう	mixing, mixture
2	コンセント	コンセント	consent; power outlet
2	献立	こんだて	menu
2	こんばんは	こんばんは	good evening
2	サークル	サークル	circle, sports club (e.g., at a company)
2	再～	さい～	re ~
2	最～	さい～	the most ~
2	在学	ざいがく	(enrolled) in school
2	再三	さいさん	again and again, repeatedly
2	祭日	さいじつ	national holiday, festival day
2	催促	さいそく	demand, urge (action), press for
2	採点	さいてん	marking, grading
2	災難	さいなん	calamity, misfortune
2	裁縫	さいほう	sewing
2	材木	ざいもく	lumber, timber
2	サイレン	サイレン	siren
2	逆さ	さかさ	reverse, upside down
2	逆様	さかさま	reverse, upside down
2	捜す	さがす	to search, to seek, to look for
2	遡る	さかのぼる	to go back, to date back; ascend
2	酒場	さかば	bar, bar-room
2	一昨昨日	さきおととい	two days before yesterday, three days ago
2	先程	さきほど	a little while ago
2	索引	さくいん	index, indices
2	作者	さくしゃ	author, artist
2	削除	さくじょ	elimination, deletion
2	作成	さくせい	creation, preparation, to make
2	作製	さくせい	manufacture, production
2	探る	さぐる	to search, to look for, investigate
2	囁く	ささやく	to whisper, to murmur
2	匙	さじ	spoon
2	座敷	ざしき	tatami room
2	差し支え	さしつかえ	hindrance, impediment
2	差し引き	さしひき	deduction, balance
2	刺身	さしみ	sliced raw fish
2	流石	さすが	indeed, truly, as one would expect
2	撮影	さつえい	photographing
2	雑音	ざつおん	noise (jarring, grating)
2	さっさと	さっさと	quickly
2	早速	さっそく	at once, immediately, promptly
2	錆	さび	rust (color)
2	錆びる	さびる	to rust, to become rusty
2	座布団	ざぶとん	cushion (Japanese)
2	妨げる	さまたげる	to disturb, to prevent
2	さようなら	さようなら	good-bye
2	サラリーマン	サラリーマン	salaryman; company employee
2	騒がしい	さわがしい	noisy
2	さわやか	さわやか	fresh, refreshing
2	三角	さんかく	triangle, triangular
2	算数	さんすう	arithmetic
2	産地	さんち	producing area
2	サンプル	サンプル	sample
2	山林	さんりん	mountain forest
2	シーズン	シーズン	season (sporting)
2	シーツ	シーツ	sheet
2	仕上がる	しあがる	to be finished
2	明明後日	しあさって	two days after tomorrow
2	寺院	じいん	temple
2	しいんと (する)	しいんと (する)	silent (as the grave), (deathly) quiet
2	自衛	じえい	self-defense
2	塩辛	しおから	salty (taste)
2	塩辛い	しおからい	salty (taste)
2	司会	しかい	host, chairperson
2	しかく しかくい	しかく しかくい	square
2	四角い	しかくい	square
2	仕方がない	しかたがない	it can't be helped, it's inevitable
2	時間割	じかんわり	timetable, schedule
2	敷地	しきち	site
2	敷く	しく	to spread out, to lay out
2	茂る	しげる	to grow thick
2	持参	じさん	bringing, taking, carrying
2	磁石	じしゃく	magnet
2	四捨五入	ししゃごにゅう	rounding up (fractions)
2	始終	しじゅう	continuously, always, constantly
2	自習	じしゅう	self-study
2	静まる	しずまる	to quieten down, to calm down
2	姿勢	しせい	attitude; posture
2	自然科学	しぜんかがく	natural science
2	時速	じそく	speed (per hour)
2	子孫	しそん	descendant, offspring
2	死体	したい	corpse
2	下書き	したがき	rough copy, draft
2	自宅	じたく	one's own home (same as 自分の家 (じぶんのいえ))
2	下町	したまち	old parts of town
2	自治	じち	self-government, autonomy
2	室～	しつ～	room
2	実感	じっかん	feelings, realization
2	湿気	しっき	moisture, humidity, dampness
2	しつこい	しつこい	insistent, obstinate
2	実習	じっしゅう	practice, training
2	実績	じっせき	achievements, actual results
2	執筆	しっぴつ	writing
2	実物	じつぶつ	an actual thing
2	しっぽ	しっぽ	tail (animal)
2	実用	じつよう	practical use, utility
2	実例	じつれい	example, instance
2	しつれいしました (かん)	しつれいしました (かん)	Excuse me., I'm sorry.
2	失恋	しつれん	broken heart, unrequited love
2	指定	してい	designation, specification, assignment
2	私鉄	してつ	private railway
2	縛る	しばる	to tie, to bind
2	地盤	じばん	(the) ground
2	しびれる	しびれる	to become numb
2	紙幣	しへい	paper money, notes, bills
2	しぼむ	しぼむ	to wither, to shrivel
2	萎む	しぼむ	to wither (of flowers, dreams, etc.), to wilt
2	絞る	しぼる	to press, to wring, to squeeze
2	縞	しま	stripe
2	しみじみ	しみじみ	keenly, deeply, heartily
2	氏名	しめい	full name
2	締切	しめきり	deadline
2	締め切り	しめきり	deadline, closing, cut-off, end
2	締め切る	しめきる	to close, cancel
2	しめた (かん)	しめた (かん)	I've got it, all right, fine
2	しめる	しめる	to be wet, to become wet, to be damp
2	地面	じめん	ground, earth's surface
2	ジャーナリスト	ジャーナリスト	journalist
2	社会科学	しゃかいかがく	social science
2	しゃがむ	しゃがむ	to squat
2	蛇口	じゃぐち	faucet, tap
2	弱点	じゃくてん	weak point, weakness
2	車庫	しゃこ	garage, car shed
2	車掌	しゃしょう	(train) conductor
2	写生	しゃせい	sketching, drawing from nature
2	社説	しゃせつ	editorial
2	しゃっくり	しゃっくり	hiccough, hiccup
2	シャッター	シャッター	shutter
2	しゃぶる	しゃぶる	to suck, to chew
2	車輪	しゃりん	(car) wheel
2	洒落	しゃれ	joke, pun, witticism
2	じゃんけん	じゃんけん	rock-scissors-paper game
2	重～	じゅう～	heavy ~
2	集会	しゅうかい	meeting, assembly
2	住居	じゅうきょ	dwelling, house, residence, address
2	集金	しゅうきん	money collection
2	集合	しゅうごう	gathering, assembly
2	習字	しゅうじ	penmanship
2	修繕	しゅうぜん	repair, mending
2	じゅうたん (カーペット)	じゅうたん (カーペット)	carpet
2	終点	しゅうてん	terminus, last stop (e.g train)
2	重点	じゅうてん	important point, lay stress on, emphasis
2	就任	しゅうにん	inauguration, assumption of office
2	周辺	しゅうへん	circumference, peripheral
2	重役	じゅうやく	director, high executive
2	終了	しゅうりょう	end, close, termination
2	重量	じゅうりょう	heavyweight
2	重力	じゅうりょく	gravity
2	熟語	じゅくご	idiom, kanji compound
2	祝日	しゅくじつ	national holiday
2	縮小	しゅくしょう	reduction, curtailment
2	受験	じゅけん	taking an examination
2	主語	しゅご	(gram) subject
2	主人	しゅじん	(one's own) husband
2	出勤	しゅっきん	going to work, at work
2	述語	じゅつご	predicate
2	出張	しゅっちょう	official tour, business trip
2	寿命	じゅみょう	life span
2	主役	しゅやく	leading part
2	受話器	じゅわき	(telephone) receiver
2	循環	じゅんかん	circulation, rotation, cycle
2	巡査	じゅんさ	policeman
2	順々	じゅんじゅん	in order, in turn
2	順序	じゅんじょ	order, sequence, procedure
2	純情	じゅんじょう	pure heart
2	純粋	じゅんすい	pure, genuine, unmixed
2	初～	しょ～	first ~
2	諸～	しょ～	various ~
2	女～	じょ～	things done by women
2	省～	しょう～	economizing ~
2	消化	しょうか	digestion
2	小学生	しょうがくせい	elementary school pupil
2	しょうがない	しょうがない	It is not worth ~
2	将棋	しょうぎ	Japanese chess
2	蒸気	じょうき	steam, vapor
2	定規	じょうぎ	(measuring) ruler
2	上級	じょうきゅう	advanced level, high grade, senior
2	商業	しょうぎょう	commerce, trade, business
2	消極的	しょうきょくてき	passive
2	賞金	しょうきん	prize, monetary award
2	上下	じょうげ	high and low, up and down
2	障子	しょうじ	paper sliding door
2	商社	しょうしゃ	trading company
2	乗車	じょうしゃ	taking a train, entraining
2	上旬	じょうじゅん	first 10 days of month
2	小数	しょうすう	fraction (part of), decimal
2	生ずる	しょうずる	to cause, to arise, to be generated
2	商店	しょうてん	shop, business firm
2	焦点	しょうてん	focus, point
2	消毒	しょうどく	disinfection
2	勝敗	しょうはい	victory or defeat, issue (of battle)
2	蒸発	じょうはつ	evaporation; unexplained disappearance
2	上品	じょうひん	refined, elegant, well-mannered
2	勝負	しょうぶ	victory or defeat, game
2	小便	しょうべん	(col) urine, piss
2	消防署	しょうぼうしょ	fire station
2	正味	しょうみ	net (weight)
2	正面	しょうめん	front
2	消耗	しょうもう	exhaustion, consumption
2	初級	しょきゅう	elementary level
2	助教授	じょきょうじゅ	assistant professor
2	食塩	しょくえん	table salt
2	職人	しょくにん	artisan, craftsman
2	職場	しょくば	workplace
2	初旬	しょじゅん	first 10 days of the month
2	書籍	しょせき	book, publication
2	食器	しょっき	tableware
2	ショップ	ショップ	a shop
2	書店	しょてん	bookshop
2	書道	しょどう	calligraphy
2	初歩	しょほ	elements, rudiments
2	白髪	しらが	white or grey hair, trendy hair bleaching
2	シリーズ	シリーズ	series
2	知り合い	しりあい	acquaintance
2	私立	しりつ	private (establishment)
2	資料	しりょう	materials, data
2	汁	しる	juice, soup
2	素人	しろうと	layman, amateur, novice
2	しわ (かおの～)	しわ (かおの～)	wrinkles, creases
2	芯	しん	core, heart, wick
2	新幹線	しんかんせん	Shinkansen, "Bullet Train"
2	真空	しんくう	vacuum
2	人事	じんじ	human resources, personnel management
2	心身	しんしん	mind and body
2	信ずる	しんずる	to believe
2	申請	しんせい	application, request, petition
2	人造	じんぞう	man-made, synthetic, artificial
2	寝台	しんだい	bed
2	診断	しんだん	diagnosis
2	侵入	しんにゅう	invasion, raid, trespass
2	人文科学	じんぶんかがく	social sciences, humanities
2	人命	じんめい	(human) life
2	深夜	しんや	late at night
2	森林	しんりん	forest, woods
2	親類	しんるい	relative(s) (same as 親戚 (しんせき))
2	針路	しんろ	course, direction
2	神話	しんわ	myth, legend
2	水産	すいさん	marine products, fisheries
2	炊事	すいじ	cooking
2	水蒸気	すいじょうき	water vapor, steam
2	水素	すいそ	hydrogen
2	垂直	すいちょく	vertical, perpendicular
2	推定	すいてい	presumption, assumption, estimation
2	水滴	すいてき	drop of water
2	水筒	すいとう	canteen, flask, water bottle
2	随筆	ずいひつ	essays, miscellaneous writings
2	水分	すいぶん	moisture
2	水平	すいへい	level, horizontal
2	水平線	すいへいせん	horizon
2	水面	すいめん	water's surface
2	水曜	すいよう	Wednesday
2	図々しい	ずうずうしい	impudent, shameless
2	ずうっと	ずうっと	all the time, all the way
2	末っ子	すえっこ	youngest child
2	スカーフ	スカーフ	scarf
2	図鑑	ずかん	picture book
2	隙	すき	unguarded moment, chance
2	杉	すぎ	Japanese cedar
2	好き嫌い	すききらい	likes and dislikes, taste
2	好き好き	すきずき	matter of taste
2	透き通る	すきとおる	to be(come) transparent
2	隙間	すきま	crack, gap, opening
2	スクール	スクール	school
2	少なくとも	すくなくとも	at least
2	図形	ずけい	figure
2	鈴	すず	bell
2	涼む	すずむ	to cool oneself, to cool off
2	スタート	スタート	start
2	スチュワーデス	スチュワーデス	stewardess
2	すっきり	すっきり	shapely, clear, neat
2	ステージ	ステージ	stage; performance
2	ストッキング	ストッキング	stockings
2	ストップ	ストップ	stop
2	素直	すなお	obedient, meek, docile
2	頭脳	ずのう	head, brains, intellect
2	スピーカー	スピーカー	speaker
2	図表	ずひょう	chart, diagram, graph
2	スマート	スマート	smart, stylish, slim
2	住まい	すまい	dwelling, house
2	すまない	すまない	sorry (phrase)
2	相撲	すもう	sumo wrestling
2	スライド	スライド	slide
2	ずらす	ずらす	to put off, to delay
2	ずらり	ずらり	in a line, in a row
2	スリッパ	スリッパ	slippers
2	狡い	ずるい	sly, cunning
2	寸法	すんぽう	measurement, size, dimension
2	税関	ぜいかん	customs
2	製作	せいさく	manufacture, production
2	制作	せいさく	work (e.g., film, book)
2	清書	せいしょ	clean copy
2	青少年	せいしょうねん	youth, young person
2	整数	せいすう	integer
2	清掃	せいそう	cleaning
2	生存	せいぞん	existence, being, survival
2	政党	せいとう	(member of) political party
2	性能	せいのう	ability, capability
2	整備	せいび	maintenance, overhaul
2	成分	せいぶん	ingredient, component, composition
2	性別	せいべつ	sex, gender
2	正方形	せいほうけい	square
2	正門	せいもん	main gate, main entrance
2	成立	せいりつ	formation, establishment, completion
2	西暦	せいれき	Christian Era, after (Christ’s) death (A.D.)
2	背負う	せおう	to be burdened with; to carry on (one's) back or shoulder(s)
2	赤道	せきどう	equator
2	折角	せっかく	with trouble, at great pains, long-awaited
2	接近	せっきん	getting closer, drawing nearer, approaching
2	接する	せっする	to attend to (someone); to associate with
2	せっせと	せっせと	busily, away
2	接続	せつぞく	connection, union, join, link; changing trains
2	瀬戸物	せともの	earthenware, crockery, china
2	ぜひとも	ぜひとも	by all means (with sense of not taking 'no' for an answer)
2	迫る	せまる	to draw near, to press
2	ゼミ	ゼミ	seminar
2	せめて	せめて	at least
2	セメント	セメント	cement
2	台詞	せりふ	speech, words, one's lines, remarks
2	栓	せん	stopper, cork, stopcock
2	前～	ぜん～	former, late ~, past ~
2	前後	ぜんご	front and back, before and after
2	全集	ぜんしゅう	complete works
2	扇子	せんす	folding fan
2	専制	せんせい	despotism, autocracy
2	先々月	せんせんげつ	month before last
2	先々週	せんせんしゅう	2 weeks before
2	先祖	せんぞ	ancestor
2	先端	せんたん	pointed end, tip
2	センチ	センチ	centimeter
2	先頭	せんとう	head, lead, vanguard
2	全般	ぜんぱん	(the) whole, general
2	扇風機	せんぷうき	electric fan
2	洗面	せんめん	wash up (one's face), have a wash
2	全力	ぜんりょく	all one's power, whole energy
2	線路	せんろ	line, track, roadbed
2	総～	そう～	gross, general, entire
2	相違	そうい	difference, discrepancy, variation
2	そういえば	そういえば	which reminds me ..
2	雑巾	ぞうきん	house-cloth, dust cloth
2	増減	ぞうげん	increase and decrease, fluctuation
2	倉庫	そうこ	storehouse, warehouse
2	相互	そうご	mutual, reciprocal
2	創作	そうさく	production, creation, work
2	葬式	そうしき	funeral
2	造船	ぞうせん	shipbuilding
2	騒々しい	そうぞうしい	noisy, boisterous
2	増大	ぞうだい	increase, growth
2	そうっと	そうっと	softly, cautiously, gently
2	送別	そうべつ	farewell, send-off
2	草履	ぞうり	Japanese sandals (footwear)
2	総理大臣	そうりだいじん	Prime Minister
2	送料	そうりょう	postage, carriage
2	属する	ぞくする	to belong to, to come under
2	続々	ぞくぞく	successively, one after another
2	速達	そくたつ	express, special delivery
2	測定	そくてい	measurement
2	測量	そくりょう	measurement, surveying
2	速力	そくりょく	speed
2	素質	そしつ	talent, capability
2	祖先	そせん	ancestor(s)
2	そそっかしい	そそっかしい	careless, thoughtless
2	卒直	そっちょく	frank, candid, honest
2	率直	そっちょく	frank, candid, straightforward, openhearted, direct, outspoken
2	そのころ	そのころ	in those days, at that time, then
2	そのため	そのため	hence, for that reason
2	その他	そのほか	besides
2	剃る	そる	to shave
2	それなのに	それなのに	though, although
2	それなら	それなら	If that's the case..., If so..., That being the case...
2	それはいけませんね (かん)	それはいけませんね (かん)	that's not good
2	逸れる	それる	to stray (turn) from subject, to go astray
2	算盤	そろばん	abacus
2	存じる	ぞんじる	(humble) to know
2	存ずる	ぞんずる	(humble) to know
2	損得	そんとく	loss and gain, advantage and disadvantage
2	第～	だい～	~th
2	タイア	タイア	tire, tyre
2	だいいち (とりわけ)	だいいち (とりわけ)	first, foremost,&nbsp;&nbsp;#1
2	大学院	だいがくいん	graduate school
2	大工	だいく	carpenter
2	体系	たいけい	system, organization
2	太鼓	たいこ	drum, tambourine
2	対策	たいさく	counter-plan, counter-measure
2	大して	たいして	(not so) much, (not) very
2	大小	だいしょう	size
2	体制	たいせい	order, system, structure
2	体積	たいせき	capacity, volume
2	大層	たいそう	very much, greatly
2	体操	たいそう	gymnastics, physical exercises, calisthenics
2	大分	だいぶん	considerably, greatly, a lot
2	大木	たいぼく	large tree
2	代名詞	だいめいし	pronoun
2	ダイヤグラム	ダイヤグラム	diagram
2	ダイヤモンド	ダイヤモンド	diamond
2	ダイヤル	ダイヤル	dial
2	対立	たいりつ	confrontation, opposition, antagonism
2	田植え	たうえ	rice planting
2	絶えず	たえず	constantly
2	楕円	だえん	ellipse
2	耕す	たがやす	to till, to plow, to cultivate
2	滝	たき	waterfall
2	蓄える	たくわえる	to save, to store, to lay in stock
2	竹	たけ	bamboo
2	ただいま	ただいま	Here I am, I'm home!
2	但し	ただし	but, however, provided that
2	立ち止まる	たちどまる	to stop, to halt, to stand still
2	たちまち	たちまち	instantly, suddenly, all at once
2	脱線	だっせん	derailment, digression
2	妥当	だとう	proper, appropriate
2	例える	たとえる	to compare, to liken
2	頼もしい	たのもしい	reliable, promising
2	ダブル	ダブル	double
2	ダム	ダム	dam
2	溜息	ためいき	a sigh
2	ためらう	ためらう	to be hesitant
2	だらしない	だらしない	slovenly, loose, a slut
2	足る	たる	to be sufficient, to be enough
2	短～	たん～	short ~
2	段階	だんかい	gradation, grade, stage
2	短期	たんき	short term
2	炭鉱	たんこう	coal mine, coal pit
2	短所	たんしょ	defect, weak point; disadvantage
2	たんす	たんす	chest of drawers
2	淡水	たんすい	fresh water
2	断水	だんすい	water outage
2	単数	たんすう	singular (number)
2	団地	だんち	housing complex
2	断定	だんてい	conclusion, decision
2	短編	たんぺん	short (e.g., story, film)
2	田ぼ	たんぼ	paddy field, farm
2	誓う	ちかう	to swear, to vow
2	地下水	ちかすい	underground water
2	近々	ちかぢか	soon, before long
2	近付ける	ちかづける	to bring near, to put close, to let come near
2	近寄る	ちかよる	to approach, to draw near
2	力強い	ちからづよい	powerful, strong, vigorous
2	ちぎる	ちぎる	to cut up fine, to pick (fruit)
2	地質	ちしつ	geological features
2	知人	ちじん	friend, acquaintance
2	地帯	ちたい	area, zone
2	縮む	ちぢむ	to shrink, to be contracted
2	縮める	ちぢめる	to shorten, to reduce, to shrink
2	縮れる	ちぢれる	to be wavy, to be curled
2	チップ	チップ	gratuity, tip; chip
2	地点	ちてん	site, point on a map
2	地名	ちめい	place name
2	茶色い	ちゃいろい	brown
2	着々	ちゃくちゃく	steadily
2	中間	ちゅうかん	middle, midway, interim
2	中旬	ちゅうじゅん	second third of a month
2	抽象	ちゅうしょう	abstract
2	中世	ちゅうせい	Middle Ages, medieval times
2	中性	ちゅうせい	neuter gender, neutral
2	中途	ちゅうと	in the middle, half-way
2	中年	ちゅうねん	middle-aged
2	チョーク	チョーク	chalk
2	長～	ちょう～	long ~
2	超過	ちょうか	excess, being more than
2	彫刻	ちょうこく	carving, engraving, sculpture
2	長所	ちょうしょ	strong point, merit; advantage
2	長女	ちょうじょ	eldest daughter
2	調整	ちょうせい	regulation, adjustment, tuning
2	調節	ちょうせつ	regulation, adjustment, control
2	長短	ちょうたん	length, long and short, +-
2	頂点	ちょうてん	top, summit
2	長男	ちょうなん	eldest son
2	長方形	ちょうほうけい	rectangle, oblong
2	調味料	ちょうみりょう	condiment, seasoning
2	直後	ちょくご	immediately following
2	直線	ちょくせん	straight line
2	直前	ちょくぜん	just before
2	直通	ちょくつう	direct connection
2	直流	ちょくりゅう	direct current
2	貯蔵	ちょぞう	storage, preservation
2	直角	ちょっかく	right angle
2	直径	ちょっけい	diameter
2	散らかす	ちらかす	to scatter around, to leave untidy
2	散らかる	ちらかる	to be in disorder
2	塵紙	ちりがみ	tissue paper, toilet paper
2	追加	ついか	addition, supplement, appendix
2	ついで	ついで	opportunity, occasion
2	つうか	つうか	currency
2	通ずる	つうずる	to lead, to run, to open
2	通知	つうち	notice, notification
2	通帳	つうちょう	bankbook
2	通用	つうよう	popular use, circulation
2	通路	つうろ	passage, pathway
2	突き当たり	つきあたり	end (e.g., of street)
2	突き当たる	つきあたる	to run into, to collide with
2	月日	つきひ	time, years, days
2	突っ込む	つっこむ	to plunge into, to stick into
2	務める	つとめる	to serve, to act
2	努める	つとめる	to try, to aim
2	綱	つな	rope
2	繋がり	つながり	connection, link, relationship
2	粒	つぶ	grain
2	潰す	つぶす	to smash, to waste
2	潰れる	つぶれる	to be smashed, to go bankrupt
2	つまずく	つまずく	to stumble, to trip
2	躓く	つまずく	to trip (over), to stumble
2	詰まる	つまる	to be blocked, to be packed
2	爪	つめ	fingernail or toenail
2	艶	つや	gloss, glaze
2	強気	つよき	firm, strong
2	釣り合う	つりあう	to balance, to be in harmony, to suit
2	吊る	つる	to hang
2	吊す	つるす	to hang
2	テーマ	テーマ	theme, project, topic (GER: Thema)
2	手洗い	てあらい	restroom, lavatory
2	低～	てい～	low ~
2	定員	ていいん	fixed number of regular personnel, capacity (e.g., of boat)
2	定価	ていか	established price
2	低下	ていか	fall, decline
2	定期券	ていきけん	commuter pass, season ticket
2	定休日	ていきゅうび	regular holiday
2	停止	ていし	suspension, interruption, stoppage
2	停車	ていしゃ	stopping (e.g., train)
2	出入り	でいり	in and out, coming and going
2	出入口	でいりぐち	exit and entrance
2	出入り口	でいりぐち	exit and entrance
2	手入れ	ていれ	repairs, maintenance
2	出来上がり	できあがり	be finished, ready
2	出来上がる	できあがる	to be finished, to be ready
2	的確	てきかく	precise, accurate
2	適確	てきかく	precise, accurate
2	手首	てくび	wrist
2	凸凹	でこぼこ	unevenness, roughness, ruggedness
2	手頃	てごろ	moderate, handy
2	手ごろ	てごろ	handy, convenient suitable, reasoanble, moderate
2	弟子	でし	pupil, disciple, apprentice
2	でたらめ	でたらめ	irresponsible utterance, nonsense; random
2	手帳	てちょう	notebook
2	鉄橋	てっきょう	iron bridge
2	手続き	てつづき	procedure, (legal) process, formalities
2	鉄砲	てっぽう	gun
2	テニスコート	テニスコート	tennis court
2	手拭い	てぬぐい	(hand) towel
2	手前	てまえ	before, this side
2	出迎え	でむかえ	meeting, reception
2	出迎える	でむかえる	to meet, to greet
2	照らす	てらす	to shine on, to illuminate
2	照る	てる	to shine
2	展開	てんかい	develop, expansion (opposite of compression)
2	伝記	でんき	biography, life story
2	電球	でんきゅう	light bulb
2	点数	てんすう	marks, points, score
2	伝染	でんせん	contagion
2	電池	でんち	battery
2	電柱	でんちゅう	telephone pole, telegraph pole, light pole
2	点々	てんてん	here and there, little by little
2	転々	てんてん	from one to another
2	天皇	てんのう	Emperor of Japan
2	電波	でんぱ	electro-magnetic wave
2	テンポ	テンポ	tempo
2	電流	でんりゅう	electric current
2	電力	でんりょく	electric power
2	問い合わせ	といあわせ	inquiry
2	銅	どう	copper
2	同～	どう～	same ~
2	どういたしまして (かん)	どういたしまして (かん)	you are welcome, don't mention it
2	統一	とういつ	unity, consolidation, uniformity
2	同格	どうかく	the same rank, equality, apposition
2	峠	とうげ	ridge, (mountain) pass, difficult part
2	統計	とうけい	statistics
2	動作	どうさ	action, movements, motions
2	東西	とうざい	East and West, whole country
2	当日	とうじつ	appointed day, very day
2	投書	とうしょ	letter to the editor, letter from a reader, contribution
2	登場	とうじょう	entry (on stage)
2	どうせ	どうせ	anyhow, in any case, at any rate
2	灯台	とうだい	lighthouse
2	盗難	とうなん	theft, robbery
2	当番	とうばん	being on duty
2	等分	とうぶん	division into equal parts
2	透明	とうめい	transparency, cleanness
2	灯油	とうゆ	lamp oil, kerosene
2	童話	どうわ	fairy tale
2	通り掛かる	とおりかかる	to happen to pass by
2	溶かす	とかす	to melt, to dissolve
2	尖る	とがる	to taper to a point, to become sharp
2	どきどき	どきどき	throb, beat (fast)
2	特殊	とくしゅ	special, unique
2	特色	とくしょく	characteristic, feature
2	特定	とくてい	specific, special, particular
2	特売	とくばい	special sale
2	溶け込む	とけこむ	to melt into; to become a part of
2	退ける	どける	to dislodge, to put something out of the way
2	床の間	とこのま	alcove
2	所々	ところどころ	here and there, some parts (of something)
2	都心	としん	heart (of city)
2	戸棚	とだな	cupboard, cabinet
2	とっくに	とっくに	long ago, already, a long time ago
2	どっと	どっと	suddenly
2	整う	ととのう	to be prepared, to be in order, to be arranged
2	留まる	とどまる	to be fixed; to abide, to stay (in the one place)
2	怒鳴る	どなる	to shout, to yell
2	殿	どの	Mister (mostly in addressing someone on an envelope)
2	飛び込む	とびこむ	to jump in, to leap in, to plunge into
2	留まる	とまる	to be fixed; to abide, to stay (in the one place)
2	ともかく	ともかく	anyhow, at any rate, anyway
2	捕える	とらえる	to seize, to capture, to arrest
2	取り入れる	とりいれる	to harvest, to take in, to adopt
2	取り消す	とりけす	to cancel
2	取り出す	とりだす	to take out, to pick out
2	採る	とる	to adopt (measure, proposal); to pick (fruit)
2	捕る	とる	to take, to catch (fish)
2	丼	どんぶり	porcelain bowl, bowl of rice with food on top
2	内科	ないか	internist clinic, internal medicine
2	内線	ないせん	phone extension
2	ナイロン	ナイロン	nylon
2	長～	なが～	long ~
2	仲直り	なかなおり	reconciliation, make peace with
2	長引く	ながびく	to be prolonged, to drag on
2	中指	なかゆび	middle finger
2	仲良し	なかよし	intimate friend, bosom buddy
2	慰める	なぐさめる	to comfort, to console
2	為す	なす	to accomplish, to do
2	謎謎	なぞなぞ	riddle
2	傾らか	なだらか	gradual, gentle
2	懐かしい	なつかしい	dear, desired, missed
2	撫でる	なでる	to brush gently, to stroke
2	斜め	ななめ	diagonal, oblique
2	なにしろ	なにしろ	at any rate, in any case
2	何しろ	なにしろ	in any case, at any rate, anyhow, anyway, as you know, for you see, particularly
2	何々	なになに	such and such, What?
2	何分	なにぶん	by all means, please
2	生意気	なまいき	impertinent, impudent
2	生意気な	なまいきな	impertinent, saucy, cheeky, impudent, audacious, cocky, pert, brash
2	並木	なみき	roadside tree, row of trees
2	倣う	ならう	to imitate, to follow, to emulate
2	南極	なんきょく	south pole, Antarctic
2	なんとなく	なんとなく	somehow or other, for some reason or another
2	なんとも	なんとも	nothing (with neg. verb), quite, not a bit
2	何とも	なんとも	really, very, extremely, terribly, awfully (not) anything, (not) at all, (not) a bit
2	ナンバー	ナンバー	number
2	南米	なんべい	South America
2	南北	なんぼく	south and north
2	匂う	におう	to be fragrant, to smell
2	逃がす	にがす	to let loose, to set free, to let escape
2	憎い	にくい	hateful, abominable, detestable
2	憎む	にくむ	to hate, to detest
2	憎らしい	にくらしい	odious, hateful
2	にこにこ	にこにこ	smile sweetly, smiley
2	濁る	にごる	to become muddy, to get cloudy
2	虹	にじ	rainbow
2	日時	にちじ	date and time
2	日用品	にちようひん	daily necessities
2	日課	にっか	daily work, daily routine
2	日程	にってい	schedule
2	鈍い	にぶい	dull (e.g., a knife), thickheaded, slow (opposite of fast), stupid
2	入社	にゅうしゃ	entry to a company
2	女房	にょうぼう	wife
2	睨む	にらむ	to glare at, to stare; to keep an eye on
2	俄	にわか	sudden, abrupt, unexpected
2	縫う	ぬう	to sew
2	ねじ	ねじ	(a) screw
2	捩る	ねじる	to twist
2	ネックレス	ネックレス	necklace
2	熱する	ねっする	to heat
2	寝間着	ねまき	sleep-wear, pajamas
2	寝巻	ねまき	sleep-wear, pajamas
2	狙い	ねらい	aim
2	狙う	ねらう	to aim at
2	年度	ねんど	year, fiscal year
2	農産物	のうさんぶつ	agricultural produce
2	農村	のうそん	agricultural community
2	濃度	のうど	concentration, density
2	農薬	のうやく	agricultural chemicals
2	能率	のうりつ	efficiency
2	のこぎり	のこぎり	saw
2	残らず	のこらず	completely, without exception
2	上り	のぼり	up-train (going to Tokyo), ascent
2	糊	のり	glue, paste, starch
2	乗換	のりかえ	a transfer (e.g., trains, buses)
2	乗り換え	のりかえ	(n) transfer (trains, buses, etc.)
2	乗り越し	のりこし	riding past (one's station)
2	鈍い	のろい	dull (e.g., a knife), slow (opposite of fast), stupid
2	のろのろ	のろのろ	slowly, sluggishly
2	呑気	のんき	carefree, optimistic, careless
2	はい (かん)	はい (かん)	yes
2	灰色	はいいろ	grey, ashen
2	俳句	はいく	haiku poetry
2	売店	ばいてん	shop, stand
2	バイバイ	バイバイ	bye bye
2	売買	ばいばい	trade, buying and selling
2	這う	はう	to creep, to crawl
2	剥す	はがす	to tear off, to peel off, to rip off
2	剥がす	はがす	to tear off, to peel off, to rip off, to strip off, to skin, to flay, to disrobe, to deprive of, to detach, to disconnect
2	ばからしい	ばからしい	absurd
2	秤	はかり	scales, weighing machine
2	吐き気	はきけ	nausea, sickness in the stomach
2	はきはき	はきはき	clearly
2	歯車	はぐるま	gear, cog-wheel
2	バケツ	バケツ	bucket, pail
2	挟まる	はさまる	to get between, to be caught in
2	挟む	はさむ	to pinch; to hold between; to insert
2	梯子	はしご	ladder, stairs
2	始めに	はじめに	to begin with, first of all
2	初めに	はじめに	to begin with, first of all
2	はじめまして	はじめまして	How do you do, I am glad to meet you
2	斜	はす	diagonal
2	パターン	パターン	pattern
2	肌着	はだぎ	underwear
2	果して	はたして	as was expected, really
2	果たして	はたして	as was expected, just as one thought, sure enough
2	鉢	はち	a bowl, a pot
2	発	はつ	to depart (e.g., on a plane, train)
2	×	ばつ	cross
2	発揮	はっき	exhibition, demonstration, display
2	バック	バック	back
2	発想	はっそう	idea; way of thinking (same as 考え方 (かんがえかた))
2	発電	はつでん	generation (e.g., power)
2	発売	はつばい	sale
2	話合い	はなしあい	discussion, talk
2	話し合い	はなしあい	discussion, talk, conference
2	話し掛ける	はなしかける	to accost a person, to talk (to someone)
2	話中	はなしちゅう	while talking, the line is busy
2	甚だしい	はなはだしい	extreme, excessive, terrible
2	花火	はなび	fireworks
2	花嫁	はなよめ	bride
2	ばね	ばね	spring (e.g., coil, leaf)
2	跳ねる	はねる	to jump, to leap
2	破片	はへん	fragment, broken piece
2	歯磨き	はみがき	toothbrushing, toothpaste
2	はめる	はめる	(col) to get in, to insert, to put on
2	早口	はやくち	fast-talking
2	払い込む	はらいこむ	to deposit, to pay in
2	払い戻す	はらいもどす	to repay, to pay back
2	針金	はりがね	wire
2	張り切る	はりきる	to be in high spirits, to be full of vigor
2	反～	はん～	anti ~, counter ~
2	反映	はんえい	reflection, influence
2	半径	はんけい	radius
2	判子	はんこ	seal (used for signature)
2	万歳	ばんざい	banzai, Long live ~!
2	判事	はんじ	judge, justice
2	番地	ばんち	house number, address
2	パンツ	パンツ	underpants
2	バンド	バンド	band
2	半島	はんとう	peninsula
2	ハンドル	ハンドル	handle, steering wheel
2	非～	ひ～	anti~, counter~, an~, non~
2	日当たり	ひあたり	exposure to the sun, sunny place
2	日帰り	ひがえり	day trip
2	比較的	ひかくてき	comparatively; relatively
2	日陰	ひかげ	shadow
2	ぴかぴか	ぴかぴか	glitter, sparkle
2	引受る	ひきうける	to undertake, to take up, to take over
2	引き返す	ひきかえす	to turn back, to go back, reverse
2	引算	ひきざん	subtraction
2	引き出す	ひきだす	to pull out, to take out, to withdraw
2	引き止める	ひきとめる	to keep back, to prevent, to hold back
2	卑怯	ひきょう	cowardice, meanness, unfairness
2	引分け	ひきわけ	a draw (in competition), tie game
2	引き分け	ひきわけ	draw (in competition), tie game
2	陽射	ひざし	sunlight, rays of the sun
2	日差し	ひざし	sunlight
2	肘	ひじ	elbow
2	ピストル	ピストル	pistol
2	ビタミン	ビタミン	vitamin
2	ぴたり	ぴたり	exactly; close-fitting
2	引っ掛かる	ひっかかる	to be caught in, to be stuck in
2	筆記	ひっき	note taking, writing
2	引っ繰り返す	ひっくりかえす	to turn over, to overturn, to knock over
2	引っ繰り返る	ひっくりかえる	to be overturned, to be upset, to topple over, to be reversed
2	引っ越し	ひっこし	moving (dwelling, office, etc.), changing residence
2	引っ込む	ひっこむ	to draw back, to sink, to cave in
2	筆者	ひっしゃ	writer, author
2	必需品	ひつじゅひん	necessities, essential
2	一～	ひと～	one ~
2	人差指	ひとさしゆび	index finger
2	一通り	ひととおり	general, briefly
2	人通り	ひとどおり	pedestrian traffic
2	ひとまず	ひとまず	for the present, once, for the time being
2	瞳	ひとみ	pupil (of eye)
2	一休み	ひとやすみ	a rest
2	独り言	ひとりごと	a soliloquy, a monologue, speaking to oneself
2	ひとりでに	ひとりでに	by itself, automatically, naturally
2	ビニール	ビニール	vinyl
2	皮肉	ひにく	cynicism, sarcasm
2	日日	ひにち	date
2	日にち	ひにち	date (of a planned event, act, etc.), day
2	捻る	ひねる	to twist, to turn
2	日の入り	ひのいり	sunset
2	日の出	ひので	sunrise
2	響き	ひびき	echo, sound
2	響く	ひびく	to resound; to affect
2	皮膚	ひふ	skin
2	ひゃっかじてん	ひゃっかじてん	encyclopedia
2	百科事典	ひゃっかじてん	encyclopedia
2	美容	びよう	beauty of figure or form
2	表紙	ひょうし	front cover, binding
2	標識	ひょうしき	sign, mark
2	標準	ひょうじゅん	standard, level
2	標本	ひょうほん	example, specimen
2	評論	ひょうろん	criticism, critique
2	ビルディング	ビルディング	building
2	昼寝	ひるね	nap (at home), siesta
2	広さ	ひろさ	extent
2	広場	ひろば	plaza
2	広々	ひろびろ	extensive, spacious
2	ピンク	ピンク	pink
2	便箋	びんせん	writing paper, stationery
2	瓶詰	びんづめ	bottling, bottled
2	ファスナー	ファスナー	fastener, zipper
2	風船	ふうせん	balloon
2	不運	ふうん	unlucky, misfortune, bad luck
2	不規則	ふきそく	irregularity, unsteadiness
2	普及	ふきゅう	diffusion, spread
2	付近	ふきん	neighborhood, vicinity
2	副～	ふく～	vice ~
2	副詞	ふくし	adverb
2	複写	ふくしゃ	copy, duplicate
2	複数	ふくすう	plural, multiple
2	ふくめる	ふくめる	to include, to instruct, to make one understand
2	膨らます	ふくらます	to swell, to expand, to inflate
2	膨らむ	ふくらむ	to expand, to swell (out), to become inflated
2	不潔	ふけつ	unclean, dirty
2	更ける	ふける	to get late, to wear on
2	符号	ふごう	sign, mark, symbol
2	夫妻	ふさい	man and wife, married couple
2	塞がる	ふさがる	to be plugged up, to be shut up
2	塞ぐ	ふさぐ	to stuff, to close up, to block (up)
2	ふざける	ふざける	to romp, to gambol, to frolic
2	無沙汰	ぶさた	neglecting to stay in contact
2	武士	ぶし	warrior, samurai
2	部首	ぶしゅ	radical (of a kanji character)
2	蒸す	ふす	to steam (food, towel, etc.) to be hot and humid, to be sultry
2	襖	ふすま	sliding screen
2	附属	ふぞく	attached, belonging, affiliated
2	付属	ふぞく	being attached (to), being affiliated (to), belonging (to), going with
2	蓋	ふた	cover, lid, cap
2	物騒	ぶっそう	dangerous, disturbed, insecure
2	ぶつぶつ	ぶつぶつ	grumbling, complaining in a small voice
2	船便	ふなびん	surface mail (ship)
2	部品	ぶひん	parts, accessories
2	吹雪	ふぶき	snow storm
2	父母	ふぼ	father and mother, parents
2	踏切	ふみきり	railway crossing, level crossing, starting line, scratch, crossover
2	麓	ふもと	the foot, the bottom, the base (of a mountain)
2	フライパン	フライパン	fry pan, frying pan
2	ブラウス	ブラウス	blouse
2	ぶらさげる	ぶらさげる	to hang, to suspend, to swing
2	ブラシ	ブラシ	brush
2	プラットホーム	プラットホーム	platform
2	フリー	フリー	free
2	振り仮名	ふりがな	pronunciation key
2	振り向く	ふりむく	to turn one's face, to turn around
2	プリント	プリント	print, handout
2	古～	ふる～	old ~
2	故郷	ふるさと	home town, birthplace
2	古里	ふるさと	home town, birthplace
2	振舞う	ふるまう	to behave, to conduct
2	ブローチ	ブローチ	brooch
2	プログラム	プログラム	program
2	風呂敷	ふろしき	wrapping cloth, cloth wrapper
2	ふわふわ	ふわふわ	light, soft
2	噴火	ふんか	eruption
2	分解	ぶんかい	analysis, disassembly
2	文芸	ぶんげい	literature, art and literature
2	文献	ぶんけん	literature, books (reference)
2	噴水	ふんすい	water fountain
2	分数	ぶんすう	fraction (in math)
2	文体	ぶんたい	literary style
2	分布	ぶんぷ	distribution
2	文房具	ぶんぼうぐ	stationery
2	文脈	ぶんみゃく	context
2	分量	ぶんりょう	amount, quantity
2	分類	ぶんるい	classification
2	閉会	へいかい	closure
2	平気	へいき	coolness, calmness, unconcern
2	並行	へいこう	(going) side by side, concurrent, at the same time
2	平日	へいじつ	weekday
2	兵隊	へいたい	soldier
2	平凡	へいぼん	common, ordinary
2	平野	へいや	plain, open field
2	凹む	へこむ	to be dented, to be indented
2	へそ	へそ	navel, belly-button
2	隔てる	へだてる	to be shut out
2	別荘	べっそう	villa; vacation home; summer cottage
2	別々	べつべつ	separately, individually
2	ベテラン	ベテラン	veteran
2	ヘリコプター	ヘリコプター	helicopter
2	編集	へんしゅう	editing, compilation, editorial (e.g., committee)
2	便所	べんじょ	toilet, lavatory
2	ペンチ	ペンチ	pliers (lit: pinchers)
2	ボーナス	ボーナス	bonus
2	防～	ぼう～	~ prevention
2	望遠鏡	ぼうえんきょう	telescope
2	方角	ほうがく	direction, way
2	箒	ほうき	broom
2	方言	ほうげん	dialect
2	坊さん	ぼうさん	Buddhist priest, monk
2	防止	ぼうし	prevention, check
2	方針	ほうしん	objective, plan, policy
2	法則	ほうそく	law, rule
2	包帯	ほうたい	bandage
2	膨大	ぼうだい	enormous, extensive
2	包丁	ほうちょう	kitchen knife, carving knife
2	方程式	ほうていしき	equation
2	防犯	ぼうはん	prevention of crime
2	方面	ほうめん	direction; area
2	坊や	ぼうや	boy
2	放る	ほうる	to let go
2	朗らか	ほがらか	bright, cheerful, melodious
2	朗らか(な)	ほがらか(な)	cheerful, merry bright (sky, day, etc.), fine, clear
2	牧場	ぼくじょう	farm (livestock); pasture land
2	牧畜	ぼくちく	stock-farming
2	保健	ほけん	health preservation, hygiene, sanitation
2	募集	ぼしゅう	recruitment
2	干す	ほす	to air, to dry, to drink up
2	ポスター	ポスター	poster
2	北極	ほっきょく	North Pole
2	坊っちゃん	ぼっちゃん	son (of others)
2	解く	ほどく	to unfasten
2	掘る	ほる	to dig, to excavate
2	彫る	ほる	to carve, to chisel
2	ぼろ	ぼろ	rag, tattered clothes
2	盆	ぼん	Festival of the Dead; tray
2	盆地	ぼんち	basin (e.g., between mountains)
2	ほんの～	ほんの～	mere, just
2	本部	ほんぶ	headquarters
2	本来	ほんらい	essentially, naturally, by nature
2	まあまあ	まあまあ	okay; so-so; decent
2	毎～	まい～	every ~
2	枚数	まいすう	the number of flat things
2	毎度	まいど	each time, common service-sector greeting
2	まく	まく	to wind, to coil, to roll
2	枕	まくら	pillow
2	曲げる	まげる	to bend, to crook, to lean
2	まごまご	まごまご	confused, be at a loss
2	摩擦	まさつ	friction; rubbing; chafe
2	まざる	まざる	to be mixed, to be blended with, to associate with
2	まじる	まじる	to be mixed, to be blended with, to associate with
2	マスク	マスク	mask
2	まぜる	まぜる	to mix, to stir
2	またぐ	またぐ	to straddle
2	跨ぐ	またぐ	to step over/across, to stride over/across, to cross to stretch over, to span, to bridge, to saddle, to straddle
2	待合室	まちあいしつ	waiting room
2	待ち合わせる	まちあわせる	to rendezvous, to meet at a prearranged place and time
2	街角	まちかど	street corner
2	真っ暗	まっくら	total darkness
2	真っ黒	まっくろ	pitch black
2	真っ青	まっさお	deep blue, ghastly pale
2	真っ先	まっさき	foremost, beginning
2	真っ白	まっしろ	pure white
2	祭る	まつる	to deify, to enshrine
2	窓口	まどぐち	(ticket) window
2	真似る	まねる	to mimic, to imitate
2	まぶた	まぶた	eyelids
2	マフラー	マフラー	a winter scarf
2	間も無く	まもなく	soon, in a short time
2	間もなく	まもなく	soon, shortly, before long, in a short time, in a little while
2	マラソン	マラソン	marathon
2	稀	まれ	rare, seldom
2	回り道	まわりみち	detour
2	満員	まんいん	full house, no vacancy, sold out
2	マンション	マンション	multistory apartment house, condominium
2	満点	まんてん	perfect score
2	未～	み～	not yet ~
2	見上げる	みあげる	to look up at, to admire
2	見送る	みおくる	to see off; to escort; to let pass
2	見下ろす	みおろす	to overlook, to look down on something
2	見掛け	みかけ	outward appearance
2	三日月	みかづき	crescent moon
2	岬	みさき	cape (on coast)
2	みじめ	みじめ	sad, pitiful, wretched
2	惨めな	みじめな	miserable, wretched, unhappy, sad, pitiable
2	ミシン	ミシン	sewing machine
2	自ら	みずから	for one's self, personally
2	水着	みずぎ	bathing suit (woman's)
2	店屋	みせや	store, shop
2	見出し	みだし	heading, index
2	道順	みちじゅん	itinerary, route
2	みっともない	みっともない	shameful, indecent
2	見詰める	みつめる	to stare at, to gaze at
2	見直す	みなおす	to look over again, to review
2	見慣れる	みなれる	to become used to seeing, to be familiar with
2	醜い	みにくい	ugly
2	実る	みのる	to bear fruit, to ripen
2	身分	みぶん	position, status
2	見本	みほん	sample
2	見舞う	みまう	to ask after (health), to visit
2	未満	みまん	less than, insufficient
2	名字	みょうじ	surname, family name
2	ミリ (メートル)	ミリ (メートル)	milli-
2	民間	みんかん	private, civilian
2	民主～	みんしゅ～	democratic
2	民謡	みんよう	folk song, popular song
2	無限	むげん	infinite
2	無地	むじ	plain
2	矛盾	むじゅん	contradiction, inconsistency
2	無数	むすう	countless number, infinite number
2	紫	むらさき	purple color, violet
2	群れ	むれ	crowd, flock, herd
2	姪	めい	niece
2	名～	めい～	famous ~
2	名作	めいさく	masterpiece
2	名所	めいしょ	famous place
2	迷信	めいしん	superstition
2	命ずる	めいずる	to command, to appoint
2	名物	めいぶつ	famous product, special product, speciality
2	銘々	めいめい	each, individual
2	恵まれる	めぐまれる	to be blessed with, to be rich in
2	巡る	めぐる	to go around
2	目指す	めざす	to aim at, to have an eye on
2	目覚し	めざまし	alarm-clock
2	目下	めした	at present, now
2	目印	めじるし	mark, sign, landmark
2	目立つ	めだつ	to be conspicuous, to stand out
2	めちゃくちゃ	めちゃくちゃ	absurd, messed up, wrecked
2	めっきり	めっきり	remarkably
2	めでたい	めでたい	happy, propitious, joyous
2	メニュー	メニュー	menu
2	めまい	めまい	dizziness, giddiness
2	目安	めやす	criterion, aim
2	免税	めんぜい	tax exemption
2	面積	めんせき	area
2	面倒臭い	めんどうくさい	bother to do, tiresome
2	モーター	モーター	motor
2	儲かる	もうかる	to be profitable, to yield a profit
2	儲ける	もうける	to earn, to have (bear, beget) a child
2	申し訳ない	もうしわけない	inexcusable, I am sorry
2	木材	もくざい	lumber, timber, wood
2	目次	もくじ	table of contents
2	潜る	もぐる	to dive, to pass through; to evade, to hide
2	もしかしたら	もしかしたら	perhaps, maybe, by some chance
2	もたれる	もたれる	to lean against, to lean on
2	凭れる	もたれる	to lean against, to lean on, to recline on
2	モダン	モダン	modern
2	餅	もち	sticky rice cake
2	モデル	モデル	a fashion model
2	元々	もともと	originally, by nature, from the start
2	物置	ものおき	storage room
2	物語る	ものがたる	to tell, to indicate
2	物差し	ものさし	ruler, measure
2	物凄い	ものすごい	earth-shattering, staggering, to a very great extent
2	モノレール	モノレール	monorail
2	紅葉	もみじ	(Japanese) maple
2	揉む	もむ	to rub, to crumple (up), to wrinkle
2	もやす	もやす	to burn
2	催し	もよおし	event, festivities, function
2	盛る	もる	to serve (food); to fill up; to prescribe
2	問答	もんどう	questions and answers, dialogue
2	やかましい	やかましい	to be fussy, to be overly critical
2	喧しい	やかましい	noisy, loud, clamorous, boisterous
2	夜間	やかん	at night, nighttime
2	やかん	やかん	kettle
2	役者	やくしゃ	actor
2	役所	やくしょ	government office, public office
2	役人	やくにん	government official
2	薬品	やくひん	medicine(s), chemical(s)
2	役目	やくめ	duty, business
2	火傷	やけど	burn, scald
2	夜行	やこう	night train, night travel
2	矢印	やじるし	directing arrow
2	やたらに	やたらに	randomly, recklessly, blindly
2	薬局	やっきょく	pharmacy, drugstore
2	やっつける	やっつける	to attack (an enemy), to beat, to finish off
2	やっぱり	やっぱり	after all, anyway
2	家主	やぬし	landlord
2	破く	やぶく	to tear
2	やむをえない	やむをえない	cannot be helped, unavoidable
2	軟らかい	やわらかい	soft, tender, limp
2	遊園地	ゆうえんち	amusement park
2	夕刊	ゆうかん	evening paper
2	郵送	ゆうそう	mailing
2	夕立	ゆうだち	(sudden) evening shower (rain)
2	夕日	ゆうひ	(in) the evening sun, setting sun
2	悠々	ゆうゆう	quiet, calm, leisurely
2	有料	ゆうりょう	admission-paid, toll
2	浴衣	ゆかた	bathrobe, informal summer kimono
2	行方	ゆくえ	one's whereabouts
2	湯気	ゆげ	steam
2	輸血	ゆけつ	blood transfusion
2	輸送	ゆそう	transport, transportation
2	油断	ゆだん	negligence, unpreparedness
2	湯飲み	ゆのみ	teacup
2	湯飲	ゆのみ	teacup
2	緩い	ゆるい	loose, lenient, slow
2	溶岩	ようがん	lava
2	用語	ようご	term, terminology
2	要旨	ようし	gist, essentials, summary
2	幼児	ようじ	infant, baby, child
2	容積	ようせき	capacity, volume
2	幼稚	ようち	infancy, childish, infantile
2	幼稚園	ようちえん	kindergarten
2	用途	ようと	use, usefulness
2	洋品店	ようひんてん	clothes store
2	養分	ようぶん	nourishment, nutrient
2	羊毛	ようもう	wool
2	漸く	ようやく	at last, finally, hardly
2	要領	ようりょう	gist, essentials, outline
2	翌～	よく～	next ~
2	欲張り	よくばり	greedy
2	余計	よけい	too much, unnecessary, abundance, surplus, excess, superfluity
2	よこす	よこす	to send, to forward; to hand over (e.g., money)
2	よごす	よごす	(1) to disgrace, to dishonour, (2) to pollute, to contaminate, to soil, to make dirty, to stain
2	余所	よそ	another place, somewhere else, strange parts
2	四つ角	よつかど	four corners, crossroads
2	酔っ払い	よっぱらい	drunkard
2	予備	よび	preparation, spare
2	呼び掛ける	よびかける	to call out to, to accost, to address (crowd), to appeal
2	呼び出す	よびだす	to summon, to call (e.g., phone)
2	蘇る	よみがえる	to be resurrected, to be revived
2	慶ぶ	よろこぶ	to be delighted, to be glad
2	来日	らいにち	coming to Japan, visit to Japan
2	落第	らくだい	failure, dropping out of a class
2	ラッシュアワー	ラッシュアワー	rush hour
2	欄	らん	column of text (e.g., as in a newspaper)
2	ランチ	ランチ	lunch
2	ランニング	ランニング	running; tank top
2	乱暴	らんぼう	rude, violent, rough
2	理科	りか	science
2	利害	りがい	advantages and disadvantages, interest
2	リズム	リズム	rhythm
2	リットル	リットル	liter
2	リポート	リポート	report, paper
2	リボン	リボン	ribbon
2	略す	りゃくす	to abbreviate
2	流域	りゅういき	(river) basin
2	両～	りょう～	both ~
2	両側	りょうがわ	both sides
2	漁師	りょうし	fisherman
2	領事	りょうじ	consul
2	領収	りょうしゅう	receipt, voucher
2	臨時	りんじ	temporary, special, extraordinary
2	留守番	るすばん	care-taking, caretaker, house-watching
2	零点	れいてん	zero, no marks
2	冷凍	れいとう	freezing, cold storage, refrigeration
2	レインコート	レインコート	raincoat
2	レクリェーション	レクリェーション	recreation
2	レジャー	レジャー	leisure
2	列島	れっとう	chain of islands
2	煉瓦	れんが	brick
2	連合	れんごう	union, alliance
2	レンズ	レンズ	lens
2	ローマ字	ローマじ	romanization, Roman letters (alphabet)
2	ろうそく	ろうそく	candle
2	録音	ろくおん	(audio) recording
2	ロッカー	ロッカー	locker
2	ロビー	ロビー	lobby
2	論ずる	ろんずる	to argue, to discuss
2	和～	わ～	Japanese style
2	和英	わえい	Japanese-English
2	我～	わが～	our ~
2	若々しい	わかわかしい	youthful, young
2	詫びる	わびる	to apologize
2	和服	わふく	Japanese clothes
2	割合に	わりあいに	relatively, comparatively
2	割算	わりざん	division (math)
2	割と	わりと	relatively, comparatively
2	割引	わりびき	discount
2	ワンピース	ワンピース	one-piece dress
1	現像	げんぞう	developing (film)
1	原則	げんそく	principle, general rule
1	見地	けんち	point of view
1	現地	げんち	actual place, local
1	限定	げんてい	limit, restriction
1	原点	げんてん	origin (coordinates, starting point)
1	原典	げんてん	original, source
1	原爆	げんばく	atomic bomb
1	原文	げんぶん	the text, original
1	厳密	げんみつ	strict, close
1	賢明	けんめい	wisdom, intelligence, prudence
1	倹約	けんやく	thrift, economy, frugality
1	原油	げんゆ	crude oil
1	兼用	けんよう	multi-use, combined use
1	権力	けんりょく	(political) power, authority, influence
1	言論	げんろん	discussion, speech
1	故～	こ～	deceased, late
1	語彙	ごい	vocabulary, glossary
1	恋する	こいする	to fall in love with, to love
1	甲	こう	1st in rank; shell
1	～光	～こう	light
1	好意	こうい	good will, favor, courtesy
1	行為	こうい	act, deed, conduct
1	合意	ごうい	agreement, consent, mutual understanding
1	工学	こうがく	engineering
1	抗議	こうぎ	protest, objection
1	合議	ごうぎ	consultation, conference
1	皇居	こうきょ	Imperial Palace
1	好況	こうきょう	prosperous conditions, healthy economy
1	鉱業	こうぎょう	mining industry
1	興業	こうぎょう	starting a business; industry
1	高原	こうげん	tableland, plateau
1	交互	こうご	mutual, reciprocal, alternate
1	煌々と	こうこうと	brightly
1	考古学	こうこがく	archeology
1	工作	こうさく	handicraft, maneuvering
1	耕作	こうさく	cultivation, farming
1	鉱山	こうざん	mine
1	講習	こうしゅう	short course, training
1	口述	こうじゅつ	verbal statement
1	控除	こうじょ	subsidy, deduction
1	交渉	こうしょう	negotiation
1	高尚	こうしょう	high, noble, refined
1	向上	こうじょう	rise, improvement, progress
1	行進	こうしん	march, parade
1	香辛料	こうしんりょう	spices
1	降水	こうすい	rainfall, precipitation
1	洪水	こうずい	flood
1	合成	ごうせい	synthetic, mixed
1	公然	こうぜん	openly
1	抗争	こうそう	dispute, resistance
1	構想	こうそう	plan, plot, idea, conception
1	後退	こうたい	retreat, backspace
1	光沢	こうたく	luster, glossy finish (of photographs)
1	公団	こうだん	public corporation
1	好調	こうちょう	satisfactory, in good shape
1	口頭	こうとう	oral
1	講読	こうどく	reading
1	購読	こうどく	subscription
1	購入	こうにゅう	purchase, buy
1	公認	こうにん	official recognition, authorization
1	光熱費	こうねつひ	cost of fuel and light
1	購買	こうばい	purchase, buy
1	好評	こうひょう	popularity, favorable reputation
1	交付	こうふ	delivering, furnishing (with copies)
1	公募	こうぼ	public appeal, public contribution
1	巧妙	こうみょう	ingenious, skillful, clever
1	公用	こうよう	government business, public use, public expense
1	小売	こうり	retail
1	効率	こうりつ	efficiency
1	公立	こうりつ	public institution
1	護衛	ごえい	guard, convoy, escort
1	コーナー	コーナー	corner
1	小柄	こがら	small, diminutive
1	小切手	こぎって	cheque, check
1	国産	こくさん	domestic products
1	国定	こくてい	state-sponsored, national
1	告白	こくはく	confession, acknowledgment
1	国防	こくぼう	national defense
1	国有	こくゆう	national ownership
1	極楽	ごくらく	paradise
1	国連	こくれん	U.N., United Nations
1	焦げ茶	こげちゃ	dark brown
1	語源	ごげん	word root, word derivation, etymology
1	心地	ここち	feeling, sensation, mood
1	心得	こころえ	knowledge, information
1	心掛け	こころがけ	readiness, intention, aim
1	心掛ける	こころがける	to bear in mind, to aim to do
1	志	こころざし	will, intention, motive
1	志す	こころざす	to plan, to intend, to aspire to
1	心強い	こころづよい	heartening, reassuring
1	心細い	こころぼそい	helpless, hopeless, discouraging
1	試み	こころみ	trial, experiment
1	試みる	こころみる	to try, to test
1	快い	こころよい	pleasant, agreeable
1	誤差	ごさ	error
1	ございます (かん)	ございます (かん)	to be (polite, to exist)
1	孤児	こじ	orphan
1	こじれる	こじれる	to get complicated, to grow worse
1	こす (みずを～)	こす (みずを～)	to strain, to filter
1	梢	こずえ	treetop
1	個性	こせい	individuality, personality, idiosyncrasy
1	戸籍	こせき	census, family register
1	古代	こだい	ancient times
1	こたつ	こたつ	table with heater, (originally) charcoal brazier in a floor well
1	こだわる	こだわる	to fuss over, to be particular about
1	誇張	こちょう	exaggeration
1	こつ (をつかむ)	こつ (をつかむ)	secret, trick, hang
1	滑稽	こっけい	funny, humorous, comical
1	国交	こっこう	diplomatic relations
1	骨董品	こっとうひん	curio
1	固定	こてい	fixation, fixing (e.g., salary, capital)
1	事柄	ことがら	matter, thing, affair, circumstance
1	孤独	こどく	isolation, loneliness, solitude
1	ことごとく	ことごとく	altogether, entirely
1	言付け	ことづけ	to leave a message
1	殊に	ことに	especially, above all
1	粉々	こなごな	in very small pieces
1	好ましい	このましい	nice, likable, desirable
1	碁盤	ごばん	Go board
1	個別	こべつ	particular case
1	ごまかす	ごまかす	to deceive, to falsify, to misrepresent
1	細やか	こまやか	meager, modest
1	コマーシャル	コマーシャル	a commercial
1	込める	こめる	to include, to put into
1	コメント	コメント	comment
1	籠もる	こもる	to seclude oneself, to be confined in
1	固有	こゆう	characteristic, tradition, peculiar
1	暦	こよみ	calendar, almanac
1	凝らす	こらす	to concentrate, to devote, to peer into
1	ごらんなさい (かん)	ごらんなさい (かん)	look, (please) try to do
1	孤立	こりつ	isolation, helplessness
1	懲りる	こりる	to learn by experience, to be disgusted with
1	凝る	こる	to stiffen, to harden
1	根気	こんき	patience; perseverance, energy
1	根拠	こんきょ	basis, foundation
1	混血	こんけつ	mixed race, mixed parentage
1	コンタクト (レンズ)	コンタクト (レンズ)	contact; contact lens
1	昆虫	こんちゅう	insect, bug
1	根底	こんてい	root, basis, foundation
1	混同	こんどう	confusion, mixing, merger
1	コントラスト	コントラスト	contrast
1	コントロール	コントロール	control
1	コンパス	コンパス	compass
1	根本	こんぽん	foundation, root, base
1	財	ざい	fortune, riches
1	再会	さいかい	meeting again, reunion
1	災害	さいがい	calamity, disaster, misfortune
1	細菌	さいきん	bacillus, bacterium, germ
1	細工	さいく	work, craftsmanship, trick
1	採掘	さいくつ	mining
1	サイクル	サイクル	cycle
1	採決	さいけつ	vote, roll call
1	再建	さいけん	(temple or shrine) rebuilding
1	再現	さいげん	reproduction, return, revival
1	財源	ざいげん	source of funds, resources, finances
1	在庫	ざいこ	stockpile, stock
1	採算	さいさん	profit
1	サイズ	サイズ	size
1	再生	さいせい	playback, regeneration, resuscitation
1	財政	ざいせい	economy, financial affairs
1	最善	さいぜん	the very best
1	採択	さいたく	adoption, selection, choice
1	栽培	さいばい	cultivation
1	再発	さいはつ	return, relapse, reoccurrence
1	細胞	さいぼう	cell
1	採用	さいよう	use, adopt
1	遮る	さえぎる	to interrupt, to intercept, to obstruct
1	さえずる	さえずる	to sing, to chirp, to twitter
1	冴える	さえる	to be clear, to be bright, to be skillful
1	竿	さお	rod, pole (e.g., for drying laundry)
1	栄える	さかえる	to flourish, to prosper, to thrive
1	差額	さがく	balance, difference, margin
1	杯	さかずき	wine cup
1	逆立ち	さかだち	handstand, headstand
1	さきに (いぜん)	さきに (いぜん)	before, earlier than, previously
1	詐欺	さぎ	fraud, swindle
1	削減	さくげん	cut, reduction
1	錯誤	さくご	mistake
1	作戦	さくせん	military operations, tactics, strategy
1	叫び	さけび	shout, scream, outcry
1	捧げる	ささげる	to lift up, to give, to offer
1	差し掛かる	さしかかる	to come near to, to approach
1	指図	さしず	instruction, mandate
1	差し出す	さしだす	to present, to submit, to hold out
1	差し支える	さしつかえる	to interfere, to hinder
1	授ける	さずける	to grant, to award, to teach
1	摩する	さする	to rub, to stroke
1	さぞ (さぞや。さぞかし)	さぞ (さぞや。さぞかし)	I am sure, certainly, no doubt
1	定まる	さだまる	to become settled, to be fixed
1	定める	さだめる	to decide, to determine
1	座談会	ざだんかい	symposium, round-table discussion
1	雑	ざつ	rough, crude
1	雑貨	ざっか	miscellaneous goods, general goods
1	殺人	さつじん	murder
1	察する	さっする	to guess, to sense, to judge
1	雑談	ざつだん	chatting, idle talk
1	さっと	さっと	suddenly, smoothly
1	さっぱりする	さっぱりする	to refresh
1	悟る	さとる	to attain enlightenment, to understand
1	最中	さなか	in the middle of, midst
1	座標	ざひょう	coordinates
1	さほど	さほど	not so, not that much
1	サボる	サボる	to cut (skip) classes; to loaf on the job; to idle away one's time
1	様	さま	state; way (a person does something); Mr. or Mrs.
1	寒気	さむけ	chill, shiver, cold
1	侍	さむらい	samurai
1	さも	さも	with gusto, with satisfaction
1	作用	さよう	operation, effect, function
1	さらう (こどもを～)	さらう (こどもを～)	to kidnap
1	障る	さわる	to hinder, to interfere with, to affect
1	酸	さん	acid
1	山岳	さんがく	mountains
1	参議院	さんぎいん	House of Councilors
1	産休	さんきゅう	maternity leave
1	サンキュー	サンキュー	thank you
1	残金	ざんきん	remaining money
1	産後	さんご	postpartum, after childbirth
1	残酷	ざんこく	cruelty, harshness
1	産出	さんしゅつ	yield, produce
1	参照	さんしょう	reference, consultation, consultation
1	参上	さんじょう	calling on, visiting
1	残高	ざんだか	(bank) balance, remainder
1	サンタクロース	サンタクロース	Santa Claus
1	桟橋	さんばし	wharf, jetty, pier
1	賛美	さんび	praise, adoration, glorification
1	山腹	さんぷく	hillside, mountainside
1	産婦人科	さんふじんか	maternity and gynecology department
1	産物	さんぶつ	product, result, fruit
1	山脈	さんみゃく	mountain range
1	仕上がり	しあがり	finish, end, completion
1	仕上	しあげ	end, finishing touches
1	仕上げる	しあげる	to finish up, to complete
1	飼育	しいく	breeding, raising, rearing
1	強いて	しいて	to dare, to insist
1	シート	シート	seat; sheet
1	ジーパン	ジーパン	jeans
1	仕入れる	しいれる	to lay in stock, to replenish stock, to procure
1	強いる	しいる	to force, to compel, to coerce
1	潮	しお	tide
1	歯科	しか	dentistry
1	自我	じが	self, ego
1	自覚	じかく	self-conscious
1	仕掛	しかけ	device, trick, mechanism
1	仕掛ける	しかける	to lay, to set, to wage
1	しかしながら	しかしながら	however, nevertheless
1	色彩	しきさい	color
1	式場	しきじょう	ceremonial hall, place of ceremony (e.g., marriage)
1	しきたり	しきたり	custom, conventional practice, tradition
1	事業	じぎょう	project, enterprise, business
1	軽蔑	けいべつ	scorn, disdain
1	経歴	けいれき	personal history, career
1	経路	けいろ	course, route, channel
1	けがらわしい	けがらわしい	filthy, unfair
1	劇団	げきだん	troupe, theatrical company
1	激励	げきれい	encouragement
1	ゲスト	ゲスト	guest
1	獣	けだもの	beast, brute
1	決	けつ	decision, vote
1	決意	けつい	decision, determination
1	結核	けっかく	tuberculosis
1	決議	けつぎ	resolution, vote, decision
1	結合	けつごう	combination, union
1	決算	けっさん	balance sheet, settlement of accounts
1	月謝	げっしゃ	monthly tuition fee
1	決勝	けっしょう	finals (in sports)
1	結晶	けっしょう	crystal, crystallization
1	結成	けっせい	formation
1	結束	けっそく	union, unity
1	げっそり	げっそり	being disheartened, losing weight
1	決断	けつだん	decision, determination
1	月賦	げっぷ	monthly installment
1	欠乏	けつぼう	shortage
1	蹴飛ばす	けとばす	to kick away, to kick (someone)
1	けなす	けなす	to speak ill of
1	煙たい	けむたい	smoky, feeling awkward
1	煙る	けむる	to smoke (e.g., fire)
1	獣	けもの	beast, brute
1	家来	けらい	retainer, retinue, servant
1	下痢	げり	diarrhea
1	権威	けんい	authority, power, influence
1	兼業	けんぎょう	holding two jobs at the same time
1	原形	げんけい	original form, base form
1	原型	げんけい	prototype, model, archetypal
1	権限	けんげん	power, authority, jurisdiction
1	現行	げんこう	present, current, in operation
1	健在	けんざい	in good health, well
1	原作	げんさく	original work
1	検事	けんじ	public prosecutor
1	原子	げんし	atom
1	元首	げんしゅ	ruler, sovereign
1	原書	げんしょ	original document
1	懸賞	けんしょう	offering prizes, winning, reward
1	健全	けんぜん	health, soundness, wholesome
1	元素	げんそ	element
1	同調	どうちょう	sympathy, agree with, alignment
1	到底	とうてい	(cannot) possibly
1	動的	どうてき	dynamic, kinetic
1	尊い	とうとい	precious, valuable, noble
1	貴い	とうとい	precious, valuable, noble
1	同等	どうとう	equality, equal, same rank
1	堂々	どうどう	magnificent, grand, impressive
1	尊ぶ	とうとぶ	to value, to prize, to esteem
1	どうにか	どうにか	in some way or other, one way or another
1	投入	とうにゅう	throw, investment, making (an electrical circuit)
1	導入	どうにゅう	introduction, bringing in, leading in
1	当人	とうにん	the one concerned, the said person
1	同封	どうふう	enclosure (e.g., in a letter)
1	逃亡	とうぼう	escape
1	冬眠	とうみん	hibernation, winter sleep
1	同盟	どうめい	alliance, union, league
1	どうやら	どうやら	it seems like, somehow or other
1	動力	どうりょく	power, motive power, dynamic force
1	登録	とうろく	registration, register, record
1	討論	とうろん	discussion; debate
1	遠ざかる	とおざかる	to go far off
1	遠回り	とおまわり	detour, roundabout way
1	トーン	トーン	tone
1	とかく	とかく	anyhow, anyway, in any case
1	とがめる	とがめる	to blame, to rebuke
1	時折	ときおり	sometimes
1	とぎれる	とぎれる	to pause, to be interrupted
1	研ぐ	とぐ	to sharpen, to grind, to polish
1	特技	とくぎ	special talent; skill
1	独裁	どくさい	dictatorship, despotism
1	特産	とくさん	specialty, special product
1	独自	どくじ	original, peculiar, characteristic
1	特集	とくしゅう	feature (e.g., newspaper, special edition, report)
1	独占	どくせん	monopoly
1	独創	どくそう	originality
1	得点	とくてん	score, points made
1	特派	とくは	send specially, special envoy
1	特有	とくゆう	characteristic (of, peculiar (to))
1	とげ (をさす)	とげ (をさす)	thorn
1	遂げる	とげる	to accomplish, to achieve, to carry out
1	～どころか	～どころか	rather, far from
1	年頃	としごろ	age, marriageable age, adolescence
1	戸締り	とじまり	closing up, locking the doors
1	途上	とじょう	en/in route, half way
1	土台	どだい	foundation, base, basis
1	途絶える	とだえる	to stop, to cease, to come to an end
1	特許	とっきょ	special permission, patent
1	特権	とっけん	privilege, special right
1	とっさに	とっさに	at once
1	突如	とつじょ	suddenly, all of a sudden
1	とって	とって	handle, grip, knob
1	突破	とっぱ	breaking through, breakthrough, penetration
1	土手	どて	embankment, bank
1	届	とどけ	report, notification, registration
1	滞る	とどこおる	to stagnate, to be delayed
1	整える	ととのえる	to put in order, to arrange, to adjust; to get ready, to prepare; to raise money
1	止める	とどめる	to end, to stop, to cease, to resign
1	唱える	となえる	to recite, to chant, to call upon
1	殿様	とのさま	feudal lord
1	土俵	どひょう	arena
1	扉	とびら	door, opening
1	溝	どぶ	ditch, drain, gap
1	徒歩	とほ	walking, going on foot
1	土木	どぼく	public works
1	とぼける	とぼける	to play dumb, to feign ignorance, to play innocent, to have a blank facial expression; to play the fool; to be in one's dotage
1	乏しい	とぼしい	meager, scarce, hard up, poor
1	富	とみ	wealth, fortune
1	富む	とむ	to be rich, to become rich
1	共稼ぎ	ともかせぎ	working together, (husband and wife) earning a living together
1	伴う	ともなう	to accompany, to bring with
1	共働き	ともばたらき	dual income (husband and wife both working)
1	ドライ	ドライ	dry
1	ドライクリーニング	ドライクリーニング	dry cleaning
1	ドライバー	ドライバー	driver, screwdriver
1	ドライブイン	ドライブイン	drive in
1	トラブル	トラブル	trouble (sometimes used as a verb)
1	トランジスター	トランジスター	transistor
1	とりあえず	とりあえず	at once, first of all, for the time being
1	取扱	とりあつかい	treatment, handling, management
1	取り扱う	とりあつかう	to treat, to handle, to deal in
1	鳥居	とりい	Shinto shrine archway
1	取り替え	とりかえ	swap, exchange
1	取り組む	とりくむ	to tackle, to engage in a bout, to come to grips with
1	取締り	とりしまり	control, crackdown, supervision
1	取り締まる	とりしまる	to crack down, to control, to supervise
1	取り調べる	とりしらべる	to investigate, to examine
1	取り立てる	とりたてる	to collect, to extort
1	取り次ぐ	とりつぐ	to act as an agent for, to announce (someone), to convey (a message)
1	取り付ける	とりつける	to furnish, to install; to get someone's agreement
1	取り除く	とりのぞく	to remove, to take away, to set apart
1	取引	とりひき	transactions, dealings, business
1	取り巻く	とりまく	to surround, to circle, to enclose
1	取り混ぜる	とりまぜる	to mix, to put together
1	取り戻す	とりもどす	to take back, to regain
1	取り寄せる	とりよせる	to order, to send away for
1	ドリル	ドリル	drill
1	副	とりわけ	especially, above all
1	とろける	とろける	melt; to be enchanted with
1	鈍感	どんかん	thickheadedness, stolidity
1	とんだ	とんだ	terrible, awful, serious, absolutely not
1	度忘れ	どわすれ	lapse of memory, forget for a moment
1	問屋	とんや	wholesale store
1	内閣	ないかく	cabinet, (government)
1	乃至	ないし	from...to, between...and, or
1	内緒	ないしょ	secrecy, privacy, secret
1	内心	ないしん	innermost thoughts, real intention, inmost heart
1	内蔵	ないぞう	internal organ; built-in
1	ナイター	ナイター	game under lights (e.g., baseball), night game
1	内部	ないぶ	interior, inside, internal
1	内乱	ないらん	civil war, domestic conflict
1	内陸	ないりく	inland
1	苗	なえ	rice seedling
1	なおさら	なおさら	all the more, still less
1	流し	ながし	sink
1	長々	ながなが	long, drawn-out, very long
1	中程	なかほど	middle, midway
1	渚	なぎさ	water's edge, beach, shore
1	嘆く	なげく	to sigh, to lament, to grieve
1	投げ出す	なげだす	to abandon, to throw out
1	仲人	なこうど	go-between, matchmaker
1	和やか	なごやか	mild, calm, harmonious
1	名残	なごり	remains, traces, memory
1	情け	なさけ	sympathy, compassion
1	情無い	なさけない	miserable, pitiable, shameful
1	情深い	なさけぶかい	tender-hearted, compassionate
1	詰る	なじる	to rebuke, to scold, to tell off
1	名高い	なだかい	famous, celebrated, well-known
1	雪崩	なだれ	avalanche
1	懐く	なつく	to become emotionally attached
1	名付ける	なづける	to name
1	何気ない	なにげない	casual, unconcerned
1	なにとぞ	なにとぞ	please, kindly, by all means
1	なにより	なにより	most, best
1	ナプキン	ナプキン	napkin
1	名札	なふだ	name plate, name tag
1	生臭い	なまぐさい	smelling of fish or blood, fish or meat
1	生温い	なまぬるい	lukewarm, halfhearted
1	生身	なまみ	living flesh, flesh and blood, the quick
1	鉛	なまり	lead (the metal)
1	滑らか	なめらか	smoothness, glassiness
1	嘗める	なめる	to lick; to experience; to make fun of
1	悩ましい	なやましい	seductive, melancholy, languid
1	悩ます	なやます	to bother, to harass, to molest
1	悩み	なやみ	trouble(s), worry, distress
1	並びに	ならびに	and
1	成り立つ	なりたつ	to consist of; to be practical (logical, feasible, viable), to be concluded, to hold true
1	なるたけ	なるたけ	as much as possible, if possible
1	慣れ	なれ	practice, experience
1	馴々しい	なれなれしい	familiar, make free with
1	～なんか	～なんか	in the least ~
1	ナンセンス	ナンセンス	nonsense
1	何だか	なんだか	a little, somewhat, somehow
1	なんだかんだ	なんだかんだ	something or other
1	なんなり	なんなり	anything, whatever
1	荷	に	load, baggage, cargo
1	似通う	にかよう	to resemble closely
1	にきび	にきび	pimple, acne
1	賑わう	にぎわう	to prosper, to flourish, to be crowded with people
1	憎しみ	にくしみ	hatred
1	肉親	にくしん	blood relationship, blood relative
1	肉体	にくたい	the body, the flesh
1	逃げ出す	にげだす	to run away, to escape from
1	西日	にしび	westering sun
1	滲む	にじむ	to run, to blur, to spread
1	にせ物	にせもの	imitation, counterfeit
1	日夜	にちや	day and night, always
1	荷造り	にづくり	packing, baling, crating
1	担う	になう	to carry on shoulder, to bear (burden), to shoulder (gun)
1	鈍る	にぶる	to become less capable, to grow dull, to become blunt, to weaken
1	にも関わらず	にもかかわらず	in spite of, nevertheless
1	ニュアンス	ニュアンス	nuance
1	ニュー	ニュー	new
1	入手	にゅうしゅ	obtaining, coming to hand
1	入賞	にゅうしょう	winning a prize or place (in a contest
1	入浴	にゅうよく	bathe, bathing
1	尿	にょう	urine
1	認識	にんしき	recognition, cognizance
1	妊娠	にんしん	conception, pregnancy
1	任務	にんむ	duty, mission, task
1	任命	にんめい	appointment, nomination, ordination
1	抜かす	ぬかす	to omit, to leave out
1	抜け出す	ぬけだす	to slip out, to sneak away, to excel
1	主	ぬし	owner, master, god
1	沼	ぬま	swamp, bog, pond
1	音色	ねいろ	tone color, timbre
1	値打ち	ねうち	value, worth, price
1	ネガ	ネガ	(photographic) negative
1	寝かせる	ねかせる	to put to bed, to lay down, to ferment
1	ねじまわし	ねじまわし	screwdriver
1	捩れる	ねじれる	twist, strain
1	妬む	ねたむ	to be jealous, to be envious
1	ねだる	ねだる	to nag, to demand
1	熱意	ねつい	zeal, enthusiasm
1	熱湯	ねっとう	boiling water
1	熱量	ねつりょう	calorific value
1	粘り	ねばり	stickiness, viscosity
1	粘る	ねばる	to be sticky, to be adhesive, to persist, to stick to
1	値引き	ねびき	price reduction, discount
1	根回し	ねまわし	making necessary arrangements
1	眠たい	ねむたい	sleepy
1	練る	ねる	to knead, to work over, to polish up
1	念	ねん	sense, feeling, desire
1	年賀	ねんが	New Year's greetings, New Year's card
1	念願	ねんがん	one's heart's desire, earnest petition
1	年号	ねんごう	name of an era, year number
1	燃焼	ねんしょう	burning, combustion
1	年長	ねんちょう	seniority
1	燃料	ねんりょう	fuel
1	年輪	ねんりん	annual tree ring
1	ノイローゼ	ノイローゼ	neurosis (GER: Neurose)
1	農耕	のうこう	farming, agriculture
1	農場	のうじょう	farm
1	農地	のうち	agricultural land
1	納入	のうにゅう	payment, supply
1	逃す	のがす	to let loose, to set free, to let escape
1	逃れる	のがれる	to escape
1	軒並	のきなみ	row of houses; uniformly
1	望ましい	のぞましい	desirable, hoped for
1	乗っ取る	のっとる	to capture, to occupy, to take over
1	のどか	のどか	tranquil, calm, quiet
1	罵る	ののしる	to speak ill of, to abuse
1	延べ	のべ	futures, credit (buying), stretching, total
1	飲み込む	のみこむ	to gulp down, to swallow deeply, to understand
1	乗り込む	のりこむ	to board, to get into (a car); to march into, to enter
1	刃	は	blade, sword
1	～派	～は	group, party, section (mil)
1	バー	バー	bar
1	把握	はあく	grasp, catch, understanding
1	パート	パート	part-time job
1	廃棄	はいき	disposal, abandon, discarding
1	配給	はいきゅう	distribution (e.g., films, rice
1	ばい菌	ばいきん	bacteria, germ(s)
1	配偶者	はいぐうしゃ	spouse
1	拝啓	はいけい	-- a formal greeting used at the beginning of a letter --
1	背景	はいけい	background, scenery, setting
1	背後	はいご	back, rear
1	廃止	はいし	abolition, repeal
1	拝借	はいしゃく	(humble) (polite) borrowing
1	排除	はいじょ	exclusion, removal, rejection
1	賠償	ばいしょう	reparations, indemnity, compensation
1	排水	はいすい	drainage
1	敗戦	はいせん	defeat, losing a war
1	配置	はいち	arrangement (of resources), disposition
1	配布	はいふ	distribution
1	配分	はいぶん	distribution, allotment
1	敗北	はいぼく	defeat (as a verb it means 'to be defeated')
1	倍率	ばいりつ	diameter, magnification
1	配慮	はいりょ	consideration, concern, forethought
1	配列	はいれつ	arrangement, array (programming)
1	破壊	はかい	destruction
1	いたわる	いたわる	to sympathize with, to console, to care for
1	一概に	いちがいに	unconditionally, necessarily
1	著しい	いちじるしい	remarkable, considerable
1	一同	いちどう	all present, all concerned, all of us
1	一部分	いちぶぶん	a part, a portion
1	一別	いちべつ	parting
1	一面	いちめん	one side, the other hand
1	一目	いちもく	a glance, a look, a glimpse
1	一様	いちよう	uniform, similar, equal
1	一律	いちりつ	even, uniform, equal
1	一連	いちれん	a series, a chain, a ream (of paper)
1	一括	いっかつ	all together, batch
1	一気	いっき	at one push, in one gulp
1	一挙に	いっきょに	at a stroke, with a single swoop
1	一見	いっけん	a look, a glimpse, glance; first meeting
1	一切	いっさい	without exception, the whole
1	一心	いっしん	one mind, with rapt attention
1	いっそ	いっそ	rather, sooner, might as well
1	一変	いっぺん	complete change
1	意図	いと	intention, aim, design
1	営む	いとなむ	to carry on (e.g., in ceremony), to run a business
1	挑む	いどむ	to challenge
1	稲光	いなびかり	(flash of) lightning
1	祈り	いのり	prayer, supplication
1	いびき	いびき	snoring
1	今更	いまさら	now, again
1	未だ	いまだ	yet, still
1	移民	いみん	emigrant, immigrant
1	嫌々	いやいや	reluctantly, by no means, unwillingly
1	卑しい	いやしい	greedy, vulgar, shabby
1	いやに	いやに	awfully, terribly
1	いやらしい	いやらしい	unpleasant, disgusting, indecent
1	意欲	いよく	will, desire, ambition
1	威力	いりょく	power, might, authority
1	衣類	いるい	clothes, clothing, garments
1	異論	いろん	different opinion, objection
1	印鑑	いんかん	stamp, seal
1	陰気	いんき	gloom, melancholy
1	隠居	いんきょ	retirement; retired person
1	インターチェンジ	インターチェンジ	interchange
1	インターナショナル	インターナショナル	international
1	インターフォン	インターフォン	entry phone, intercom
1	インテリ	インテリ	(abbr.) egghead, intelligentsia
1	インフォメーション	インフォメーション	information
1	インフレ	インフレ	(abbr.) inflation
1	受かる	うかる	to pass (examination)
1	受け入れ	うけいれ	receiving, acceptance
1	受け入れる	うけいれる	to accept, to receive
1	受け継ぐ	うけつぐ	to inherit, to succeed
1	受け付ける	うけつける	to be accepted, to receive (an application)
1	受け止める	うけとめる	to catch, to react to, to take
1	受身	うけみ	passive, passive voice
1	受持ち	うけもち	charge (of something), matter in one's charge
1	動き	うごき	movement, activity, trend
1	埋める	うずめる	to bury, to fill
1	嘘つき	うそつき	liar
1	うたた寝	うたたね	dozing, napping
1	打ち明ける	うちあける	to confess, to be open
1	打ち切る	うちきる	to stop, to abort, to discontinue, to close
1	打ち消し	うちけし	(gram) negation, denial, negative
1	打ち込む	うちこむ	to devote oneself to, to shoot into
1	団扇	うちわ	fan
1	内訳	うちわけ	the items, breakdown, classification
1	写し	うつし	copy, duplicate
1	訴え	うったえ	lawsuit, complaint
1	うっとうしい	うっとうしい	weary, annoying
1	うつむく	うつむく	to look downward, to stoop
1	空ろ	うつろ	blank, hollow, empty
1	器	うつわ	bowl, vessel, container
1	腕前	うでまえ	ability, skill, facility
1	雨天	うてん	rainy weather
1	促す	うながす	to urge, to suggest, to demand
1	うぬぼれ	うぬぼれ	pretension, conceit, hubris
1	生まれつき	うまれつき	by nature, by birth, native
1	埋め込む	うめこむ	to embed, implant
1	梅干し	うめぼし	dried plum
1	裏返し	うらがえし	inside out, reverse
1	売り出し	うりだし	(bargain) sale
1	売り出す	うりだす	to put on sale, to market
1	潤う	うるおう	to be moist; to profit by
1	浮気	うわき	affair, to cheat
1	上回る	うわまわる	to exceed
1	植わる	うわる	to be planted
1	運営	うんえい	management, administration, operation
1	うんざり	うんざり	tedious, boring, being fed up with
1	運送	うんそう	shipping, freight
1	運賃	うんちん	freight rates, shipping expenses, (passenger) fare
1	云々	うんぬん	and so on, and so forth
1	運搬	うんぱん	transport, carriage
1	運命	うんめい	fate
1	運輸	うんゆ	transportation
1	運用	うんよう	making use of, application, practical use
1	エアメール	エアメール	air mail
1	～営	～えい	~ run
1	英字	えいじ	English letter (character)
1	映写	えいしゃ	projection
1	映像	えいぞう	reflection, image
1	英雄	えいゆう	hero, great man
1	液	えき	liquid, fluid
1	閲覧	えつらん	inspection, reference, browse
1	獲物	えもの	game, spoils, trophy
1	襟	えり	neck, collar
1	エレガント	エレガント	elegant
1	円滑	えんかつ	harmony, smoothness
1	縁側	えんがわ	veranda, porch, balcony, open corridor
1	沿岸	えんがん	coast, shore
1	婉曲	えんきょく	euphemistic, indirect, insinuating
1	演出	えんしゅつ	production (erg. play, direction)
1	エンジニア	エンジニア	engineer
1	演じる	えんじる	to perform, to play (a part), to act
1	演ずる	えんずる	to perform, to play (a part), to act
1	沿線	えんせん	along railway line
1	縁談	えんだん	marriage proposal
1	遠方	えんぽう	long way, distant place
1	円満	えんまん	harmony, peace, smoothness
1	追い込む	おいこむ	to herd, to corner, to drive
1	追い出す	おいだす	to expel, to drive out
1	於いて	おいて	at, in, on
1	老いる	おいる	to age, to grow old
1	応急	おうきゅう	emergency
1	黄金	おうごん	gold
1	往診	おうしん	doctor's visit, house call
1	応募	おうぼ	subscription, application
1	おおい (かん)	おおい (かん)	hey
1	大方	おおかた	almost all, majority
1	大柄	おおがら	large build, large pattern
1	おおげさ	おおげさ	grandiose, exaggerated
1	大筋	おおすじ	outline, summary
1	大空	おおぞら	heaven, the sky
1	オートマチック	オートマチック	automatic
1	大幅	おおはば	full width, large scale, drastic
1	おおまかな	おおまかな	rough, approximate
1	大水	おおみず	flood
1	公	おおやけ	public
1	犯す	おかす	to perpetrate, to violate
1	侵す	おかす	to invade, to raid, to trespass
1	臆病	おくびょう	cowardice, timidity
1	遅らす	おくらす	to retard, to delay
1	厳か	おごそか	majestic, dignified
1	行い	おこない	conduct, behavior, action
1	おごる (ゆうしょくを～)	おごる (ゆうしょくを～)	to give (someone) a treat
1	収まる	おさまる	to settle into; to be obtained
1	納まる	おさまる	to settle into; to be obtained
1	治まる	おさまる	to be at peace, to calm down
1	お産	おさん	(giving) birth
1	押し切る	おしきる	to have one's own way
1	押し込む	おしこむ	to push into, to crowd into
1	惜しむ	おしむ	to be frugal, to value, to regret
1	押し寄せる	おしよせる	to push aside, to advance on
1	雄	おす	male (animal)
1	御世辞	おせじ	flattery, compliment
1	襲う	おそう	to attack
1	遅くとも	おそくとも	at the latest
1	恐れ	おそれ	fear, horror
1	恐れ入る	おそれいる	to be filled with awe, to feel small
1	おだてる	おだてる	to flatter
1	落ち込む	おちこむ	to get depressed
1	落ち着き	おちつき	calm, composure
1	落葉	おちば	fallen leaves
1	乙	おつ	2nd in rank
1	お使い	おつかい	errand
1	おっかない	おっかない	frightening, scary
1	お手上げ	おてあげ	given in, given up hope
1	おどおど	おどおど	coweringly, hesitantly
1	脅す	おどす	to threaten, to menace
1	訪れる	おとずれる	to visit
1	お供	おとも	attendant, companion
1	衰える	おとろえる	to become weak, to decline
1	同い年	おないどし	of the same age
1	自ずから	おのずから	naturally, as a matter of course
1	怯える	おびえる	to become frightened
1	おびただしい	おびただしい	abundantly, innumerably
1	脅かす	おびやかす	to threaten, to coerce
1	帯びる	おびる	to bear, to carry, to be entrusted
1	お袋	おふくろ	mother
1	覚え	おぼえ	memory, sense, experience
1	おまけ	おまけ	a discount; something additional
1	お宮	おみや	Shinto shrine
1	おむつ	おむつ	diaper, nappy
1	思い付き	おもいつき	plan, idea, suggestion
1	趣	おもむき	flavor, appearance, quaint
1	赴く	おもむく	to go, to proceed
1	重んじる	おもんじる	to respect, to honor, to esteem, to prize
1	重んずる	おもんずる	to honor, to respect, to value
1	親父	おやじ	one's father, old man, one's boss
1	及び	および	and, as well as
1	及ぶ	およぶ	to reach, to extend
1	折	おり	chance, occasion
1	檻	おり	cage, pen, jail cell
1	オリエンテーション	オリエンテーション	orientation
1	折り返す	おりかえす	to turn up, to fold back
1	織物	おりもの	textile, fabric
1	俺	おれ	I (ego) (boastful first-person pronoun)
1	愚か	おろか	foolish, stupid
1	おろそか	おろそか	neglect, negligence, carelessness
1	おんぶ	おんぶ	carrying on one's back (erg. Baby)
1	オンライン	オンライン	on-line
1	温和	おんわ	gentle, mild, moderate
1	我	が～	ego
1	カーペット	カーペット	carpet
1	～界	～かい	world, circle, kingdom
1	～街	～がい	town
1	改悪	かいあく	deterioration, changing for the worse
1	海運	かいうん	marine transportation
1	外貨	がいか	foreign money
1	改革	かいかく	reform, reformation, innovation
1	貝殻	かいがら	shell
1	外観	がいかん	appearance, exterior, facade
1	階級	かいきゅう	class, rank, grade
1	海峡	かいきょう	channel
1	会見	かいけん	interview, conference
1	介護	かいご	nursing
1	開催	かいさい	holding a meeting, open an exhibition
1	回収	かいしゅう	collection, recovery
1	改修	かいしゅう	repair, improvement
1	怪獣	かいじゅう	monster
1	解除	かいじょ	cancellation, release, cancel
1	外相	がいしょう	Foreign Minister
1	害する	がいする	to harm, to offend
1	概説	がいせつ	general statement, outline
1	回送	かいそう	forwarding
1	階層	かいそう	class, level, stratum, hierarchy
1	開拓	かいたく	cultivation, pioneer
1	会談	かいだん	conversation, interview
1	改定	かいてい	reform
1	改訂	かいてい	revision
1	ガイド	ガイド	guide
1	街道	かいどう	highway
1	該当	がいとう	corresponding, answering to, coming under
1	街頭	がいとう	in the street
1	ガイドブック	ガイドブック	guidebook
1	介入	かいにゅう	intervention
1	概念	がいねん	general idea, concept, notion
1	開発	かいはつ	development, exploitation
1	海抜	かいばつ	height above sea level
1	介抱	かいほう	nursing, looking after
1	解剖	かいぼう	dissection, autopsy
1	外来	がいらい	(abbr.) imported, outpatient clinic
1	回覧	かいらん	circulation
1	概略	がいりゃく	outline, summary, gist
1	海流	かいりゅう	ocean current
1	改良	かいりょう	improvement, reform
1	回路	かいろ	circuit (electric)
1	海路	かいろ	sea route
1	省みる	かえりみる	to reflect
1	顧みる	かえりみる	to look back, to turn around, to review
1	顔付き	かおつき	facial expression
1	課外	かがい	extracurricular
1	掲げる	かかげる	to hoist, to fly (a sail), to float (a flag)
1	かかと	かかと	shoe heel
1	書き取る	かきとる	to write down, to take dictation
1	掻き回す	かきまわす	to stir up, to churn, to disturb
1	かく (はじを)	かく (はじを)	to humiliate oneself
1	～画	～かく	~ strokes
1	学芸	がくげい	arts and sciences, liberal arts
1	格差	かくさ	difference, disparity
1	拡散	かくさん	scattering, diffusion
1	学士	がくし	university graduate
1	各種	かくしゅ	every kind, all sorts
1	隔週	かくしゅう	every other week
1	確信	かくしん	conviction, confidence
1	革新	かくしん	reform, innovation
1	学説	がくせつ	theory
1	確定	かくてい	fixed, decision
1	カクテル	カクテル	cocktail
1	獲得	かくとく	acquisition, possession
1	楽譜	がくふ	score (music, sheet music)
1	確保	かくほ	guarantee, insure, secure
1	革命	かくめい	revolution
1	確立	かくりつ	establishment
1	賭	かけ	betting, gambling, a gamble
1	掛～	かけ～	credit
1	～掛け	～かけ	rack, hanger
1	崖	がけ	cliff
1	駆け足	かけあし	running fast, double time
1	家計	かけい	household economy, family finances
1	駆けっこ	かけっこ	(foot) race
1	加工	かこう	manufacturing, processing, treatment
1	化合	かごう	chemical combination
1	かさばる	かさばる	to be bulky
1	かさむ	かさむ	to pile up, to increase
1	箇条書	かじょうがき	itemized form, itemization
1	頭	かしら	head, chief
1	微か	かすか	faint, dim, weak
1	霞む	かすむ	to grow hazy, to be misty
1	擦る	かする	to rub, to chafe
1	火星	かせい	Mars
1	化石	かせき	fossil, petrifaction, fossilization
1	河川	かせん	rivers
1	化繊	かせん	synthetic fibers
1	過疎	かそ	depopulation
1	片～	かた～	single ~
1	片言	かたこと	broken (in reference to speaking style, e.g., Japanese)
1	傾ける	かたむける	to incline, to tilt, to bend
1	固める	かためる	to harden, to freeze, to fortify
1	傍ら	かたわら	beside(s, while, nearby
1	花壇	かだん	flower bed
1	家畜	かちく	domestic animals, livestock, cattle
1	且つ	かつ	yet, and
1	がっくり	がっくり	heartbroken
1	合唱	がっしょう	chorus, singing in a chorus
1	がっしり	がっしり	firmly, solidly, tough
1	合致	がっち	agreement, concurrence, conforming to
1	がっちり	がっちり	solidly built, tightly
1	かつて	かつて	once, before, formerly
1	勝手	かって	kitchen; one's way, selfishness
1	カット	カット	cut, cutting
1	活発	かっぱつ	vigor, active
1	合併	がっぺい	combination, amalgamation, merger
1	カテゴリー	カテゴリー	category
1	叶う	かなう	to come true
1	叶える	かなえる	to grant (request, wish)
1	金槌	かなづち	(iron) hammer
1	かなわない	かなわない	be beyond one's power, be unable
1	加入	かにゅう	becoming a member, admission
1	予て	かねて	previously, already, lately
1	庇う	かばう	to protect someone, to&nbsp;&nbsp;cover up for someone
1	株式	かぶしき	stock
1	かぶれる	かぶれる	to react to; to be influenced by
1	花粉	かふん	pollen
1	貨幣	かへい	money, currency, coinage
1	構える	かまえる	to set up
1	過密	かみつ	crowded
1	噛み切る	かみきる	to bite off, to gnaw through
1	カムバック	カムバック	comeback
1	カメラマン	カメラマン	cameraman
1	粥	かゆ	rice porridge
1	体付き	からだつき	body build, figure
1	絡む	からむ	to entangle, to entwine
1	かりに	かりに	temporarily; if, for argument's sake
1	カルテ	カルテ	clinical records (GER: Karte)
1	ガレージ	ガレージ	garage (at house)
1	過労	かろう	overwork, strain
1	かろうじて	かろうじて	barely, narrowly
1	交す	かわす	to exchange
1	代る代る	かわるがわる	alternately
1	簡易	かんい	simplicity, easiness, quasi-
1	灌漑	かんがい	irrigation
1	眼科	がんか	ophthalmology
1	眼球	がんきゅう	eyeball
1	玩具	がんぐ	toy
1	簡潔	かんけつ	brevity, concise, simple
1	還元	かんげん	resolution, reduction, return
1	看護	かんご	nursing
1	漢語	かんご	Chinese word, Sino-Japanese word
1	頑固	がんこ	stubbornness, obstinacy
1	勧告	かんこく	advice, counsel
1	換算	かんさん	conversion, change, exchange
1	監視	かんし	observation, guarding, surveillance
1	慣習	かんしゅう	usual (historical) custom
1	観衆	かんしゅう	spectators, audience
1	願書	がんしょ	application form
1	干渉	かんしょう	interference, intervention
1	頑丈	がんじょう	solid, firm, strong
1	感触	かんしょく	sense of touch, feeling, sensation
1	肝心	かんじん	essential, fundamental, crucial
1	肝腎	かんじん	essential, fundamental, crucial
1	関税	かんぜい	customs, duty, tariff
1	岩石	がんせき	rock
1	感染	かんせん	infection, contagion
1	幹線	かんせん	main line, trunk line
1	簡素	かんそ	simplicity, plain
1	観点	かんてん	point of view
1	感度	かんど	sensitivity, severity (quake)
1	カンニング	カンニング	cunning, cheat
1	元年	がんねん	first year (of a specific reign)
1	幹部	かんぶ	management, executive
1	完ぺき	かんぺき	perfection, completeness, flawless
1	勘弁	かんべん	pardon, forgiveness, forbearance
1	感無量	かんむりょう	deep feeling, filled with emotion
1	勧誘	かんゆう	invitation, canvassing, inducement
1	関与	かんよ	participation, taking part in
1	寛容	かんよう	forbearance, tolerance, generosity, involvement
1	元来	がんらい	originally, naturally
1	観覧	かんらん	viewing
1	慣例	かんれい	custom, precedent, of convention
1	還暦	かんれき	60th birthday
1	貫禄	かんろく	presence, dignity
1	緩和	かんわ	relief, mitigation
1	議案	ぎあん	legislative bill
1	危害	きがい	injury, harm, danger
1	企画	きかく	planning, project
1	規格	きかく	standard, norm
1	着飾る	きかざる	to dress up
1	気兼ね	きがね	hesitance, diffidence, feeling constraint
1	気軽	きがる	cheerful, buoyant, lighthearted
1	危機	きき	crisis
1	聞き取り	ききとり	listening comprehension
1	効き目	ききめ	effect, virtue, efficacy
1	帰京	ききょう	returning to Tokyo
1	戯曲	ぎきょく	play, drama
1	基金	ききん	fund, foundation
1	喜劇	きげき	comedy, funny show
1	議決	ぎけつ	resolution, decision, vote
1	棄権	きけん	abstain from voting, renunciation of a right
1	既婚	きこん	married
1	気障	きざ	affectation, conceit, snobbery
1	記載	きさい	mention, entry
1	兆	きざし	sign, omen, indication
1	気質	きしつ	character, trait, temperament
1	期日	きじつ	fixed date, settlement date
1	きしむ	きしむ	to jar, to creak, to grate
1	議事堂	ぎじどう	Diet building
1	記述	きじゅつ	describing, descriptor
1	気象	きしょう	weather, climate
1	傷付く	きずつく	to be hurt, to be wounded, to get injured
1	傷付ける	きずつける	to wound, to hurt someone's feelings
1	犠牲	ぎせい	sacrifice
1	汽船	きせん	steamship
1	寄贈	きぞう	donation, presentation
1	偽造	ぎぞう	forgery, fabrication, counterfeiting
1	貴族	きぞく	noble, aristocrat
1	議題	ぎだい	topic of discussion, agenda
1	鍛える	きたえる	to forge, to train, to discipline
1	気立て	きだて	good-natured, kind-hearted
1	来る	きたる	to come, to approach,
1	きちっと	きちっと	exactly, perfectly
1	几帳面	きちょうめん	methodical, punctual, steady
1	きっかり	きっかり	exactly, precisely
1	きっちり	きっちり	precisely, tightly
1	きっぱり	きっぱり	clearly, plainly, distinctly
1	規定	きてい	regulation, provisions
1	起点	きてん	starting point
1	軌道	きどう	orbit; track
1	技能	ぎのう	technical skill, ability, capacity
1	規範	きはん	model, standard, example
1	気品	きひん	grace, elegance
1	気風	きふう	character, traits, ethos
1	起伏	きふく	undulation
1	規模	きぼ	scale, scope, plan, structure
1	気まぐれ	きまぐれ	whim, caprice, uneven temper
1	生真面目	きまじめ	serious, sincerity
1	期末	きまつ	(end of the season or term)
1	きまりわるい	きまりわるい	feeling awkward, being ashamed
1	記名	きめい	signature, register
1	規約	きやく	agreement, rules, code
1	脚色	きゃくしょく	dramatization (e.g., film
1	逆転	ぎゃくてん	(sudden) change, reversal, turn-around
1	脚本	きゃくほん	scenario
1	華奢	きゃしゃ	delicate, slender
1	客観	きゃっかん	objective
1	キャッチ	キャッチ	catch
1	キャリア	キャリア	career, career government employee
1	救援	きゅうえん	relief, rescue, reinforcement
1	休学	きゅうがく	temporary absence from school, suspension
1	究極	きゅうきょく	ultimate, final, eventual
1	窮屈	きゅうくつ	narrow, tight, formal
1	球根	きゅうこん	(plant) bulb
1	救済	きゅうさい	relief, aid, rescue
1	給仕	きゅうじ	waiter
1	給食	きゅうしょく	school lunch, providing a meal
1	休戦	きゅうせん	truce, armistice
1	宮殿	きゅうでん	palace
1	旧知	きゅうち	old friend, old friendship
1	窮乏	きゅうぼう	poverty
1	寄与	きよ	contribution, service
1	強	きょう	strong
1	～狂	～きょう	maniac, fan, freak
1	驚異	きょうい	wonder, miracle
1	教科	きょうか	subject, curriculum
1	協会	きょうかい	association, society, organization
1	共学	きょうがく	coeducation
1	共感	きょうかん	sympathy, response
1	境遇	きょうぐう	environment, circumstances
1	教訓	きょうくん	lesson, precept, moral instruction
1	強行	きょうこう	forcing, enforcement
1	強硬	きょうこう	firm, vigorous, stubborn
1	教材	きょうざい	teaching materials
1	凶作	きょうさく	bad harvest, poor crop
1	業者	ぎょうしゃ	trader, merchant
1	教習	きょうしゅう	training, instruction
1	郷愁	きょうしゅう	nostalgia, homesickness
1	教職	きょうしょく	teaching profession
1	興じる	きょうじる	to amuse oneself, to make merry
1	強制	きょうせい	obligation, compulsion, enforcement
1	行政	ぎょうせい	administration
1	業績	ぎょうせき	achievement, work, contribution
1	共存	きょうぞん	coexistence
1	協定	きょうてい	arrangement, pact, agreement
1	郷土	きょうど	homeland
1	脅迫	きょうはく	threat, coercion
1	業務	ぎょうむ	business, duties, work
1	共鳴	きょうめい	resonance, sympathy
1	郷里	きょうり	birth-place, home town
1	強烈	きょうれつ	strong, intense, severe
1	共和	きょうわ	republicanism, cooperation
1	局限	きょくげん	limit, localize
1	極端	きょくたん	extreme, extremity
1	居住	きょじゅう	residence
1	拒絶	きょぜつ	refusal, rejection
1	漁船	ぎょせん	fishing boat
1	漁村	ぎょそん	fishing village
1	拒否	きょひ	denial, rejection, refusal
1	許容	きょよう	permission, pardon
1	清らか	きよらか	clean, pure, chaste
1	きらびやか	きらびやか	gorgeous, gaudy, dazzling
1	～きり	～きり	only
1	義理	ぎり	debt of gratitude, obligation
1	切替	きりかえ	exchange, conversion, switchover
1	気流	きりゅう	atmospheric current
1	切れ目	きれめ	break, pause, gap
1	疑惑	ぎわく	doubt, misgivings, suspicion
1	極めて	きわめて	exceedingly, extremely (written expression)
1	近眼	きんがん	nearsightedness
1	緊急	きんきゅう	urgent, pressing, emergency
1	近郊	きんこう	suburbs, outskirts
1	均衡	きんこう	equilibrium, balance
1	禁じる	きんじる	to prohibit
1	勤勉	きんべん	industry, diligence
1	吟味	ぎんみ	examination, careful investigation
1	勤務	きんむ	service, duty, work
1	禁物	きんもつ	taboo, forbidden thing
1	勤労	きんろう	labor, exertion, diligent service
1	クイズ	クイズ	quiz
1	食い違う	くいちがう	to cross each other, to differ
1	空間	くうかん	space, room, airspace
1	空腹	くうふく	hunger
1	区画	くかく	division, section, area
1	区間	くかん	section
1	茎	くき	stalk
1	区切り	くぎり	an end, a stop, punctuation
1	くぐる	くぐる	to pass through; to go around
1	くじ (～をひく)	くじ (～をひく)	lottery, lot
1	くじびき	くじびき	lottery, drawn lot
1	くすぐったい	くすぐったい	ticklish
1	愚痴	ぐち	idle complaint, grumble
1	口吟む	くちずさむ	to humble
1	嘴	くちばし	beak, bill
1	朽ちる	くちる	to rot
1	覆す	くつがえす	to overturn, to upset, to overthrow
1	くっきり	くっきり	distinctly, clearly, boldly
1	屈折	くっせつ	bending, indentation, refraction
1	ぐっと	ぐっと	firmly, fast, more
1	首飾り	くびかざり	necklace
1	首輪	くびわ	necklace, choker
1	組み込む	くみこむ	to insert, to include, to cut in (printing)
1	組み合わせる	くみあわせる	to join together, to combine, to join up
1	蔵	くら	warehouse, cellar
1	グレー	グレー	grey, gray
1	クレーン	クレーン	crane
1	玄人	くろうと	expert, professional
1	黒字	くろじ	balance (figure) in the black
1	軍艦	ぐんかん	warship, battleship
1	軍事	ぐんじ	military affairs
1	君主	くんしゅ	ruler, monarch
1	群集	ぐんしゅう	(social) group, crowd, mob
1	群衆	ぐんしゅう	(social) group, crowd, mob
1	軍備	ぐんび	armaments, military preparations
1	軍服	ぐんぷく	military or naval uniform
1	芸	げい	art, accomplishment, performance
1	経過	けいか	passage, progress
1	軽快	けいかい	lively, casual, light
1	警戒	けいかい	warning, admonition, vigilance
1	敬具	けいぐ	Sincerely (used at the end of letter)
1	軽減	けいげん	reduction, lessening
1	掲載	けいさい	appearance (e.g., article in paper)
1	傾斜	けいしゃ	inclination, slope, dip
1	形成	けいせい	formation
1	形勢	けいせい	condition, situation, prospects
1	軽率	けいそつ	thoughtless, careless, hasty
1	刑罰	けいばつ	judgment, penalty, punishment
1	経費	けいひ	expenses, cost, outlay
1	警部	けいぶ	police inspector
1	転換	てんかん	convert, divert
1	転居	てんきょ	moving, changing residence
1	転勤	てんきん	transfer (to another office of a company)
1	点検	てんけん	inspection, examination, checking
1	電源	でんげん	source of electricity, power (e.g., button on TV)
1	天国	てんごく	paradise, heaven, Kingdom of Heaven
1	天才	てんさい	a genius
1	天災	てんさい	natural calamity, disaster
1	展示	てんじ	exhibition, display
1	伝説	でんせつ	tradition, legend, folklore
1	点線	てんせん	dotted line
1	転じる	てんじる	to turn, to shift
1	転ずる	てんずる	to turn, to shift
1	天体	てんたい	heavenly body
1	伝達	でんたつ	transmission (e.g., news, communication, delivery)
1	天地	てんち	heaven and earth, the universe
1	てんで	てんで	(not) at all, altogether, entirely
1	転任	てんにん	change of post
1	展望	てんぼう	view, outlook, prospect
1	伝来	でんらい	ancestral, hereditary, imported
1	転落	てんらく	fall, degradation
1	問い合わせる	といあわせる	to inquire, to seek information
1	当～	とう～	Our ~ (e.g., Hotel, plane, etc.)
1	胴	どう	trunk, body, frame
1	同意	どうい	agreement, consent; same meaning
1	動員	どういん	mobilization
1	同感	どうかん	agreement, same opinion, same feeling
1	陶器	とうき	pottery, ceramics
1	討議	とうぎ	debate, discussion
1	動機	どうき	motive, incentive
1	等級	とうきゅう	grade, class
1	同級	どうきゅう	the same grade, same class
1	同居	どうきょ	living together
1	登校	とうこう	attendance (at school)
1	統合	とうごう	integration, unification, synthesis
1	動向	どうこう	trend, tendency, movement, attitude
1	投資	とうし	investment
1	同情	どうじょう	sympathy, compassion, sympathize
1	道場	どうじょう	(arch) dojo, hall used for martial arts training, mandala
1	統制	とうせい	regulation, control
1	当選	とうせん	being elected, winning the prize
1	逃走	とうそう	flight, desertion, escape
1	統率	とうそつ	command, generalship, leadership
1	到達	とうたつ	reaching, attaining, arrival
1	統治	とうち	rule, reign, governing
1	仕切る	しきる	to partition, to divide, to mark off
1	資金	しきん	funds, capital
1	軸	じく	axis, stem, shaft
1	しくじる	しくじる	to fail, to fall through, to blunder
1	仕組	しくみ	structure, mechanism
1	死刑	しけい	death penalty
1	湿気る	しける	to be damp, to be moist
1	施行	しこう	enforcement, operation
1	思考	しこう	thought
1	志向	しこう	intention, aim
1	嗜好	しこう	taste, liking, preference
1	事項	じこう	matter(s), item(s), facts
1	時刻表	じこくひょう	timetable, (train) schedule
1	地獄	じごく	hell
1	時差	じさ	time difference
1	自在	じざい	freely, at will
1	視察	しさつ	inspection, observation
1	資産	しさん	property, fortune, assets
1	支持	しじ	support
1	自主	じしゅ	independence, autonomy
1	自首	じしゅ	surrender, give oneself up
1	刺繍	ししゅう	embroidery
1	市場	しじょう	(the) market (as a concept)
1	辞職	じしょく	resignation
1	雫	しずく	drop (of water)
1	システム	システム	system
1	沈める	しずめる	to sink, to submerge
1	施設	しせつ	establishment, facility
1	事前	じぜん	prior, beforehand, in advance
1	子息	しそく	(hon.) son
1	持続	じぞく	continuation, endurance
1	自尊心	じそんしん	self-respect, conceit
1	慕う	したう	to yearn to adore
1	下心	したごころ	secret intention, motive
1	下地	したじ	groundwork, foundation
1	親しむ	したしむ	to be intimate with, to befriend
1	下調べ	したしらべ	preliminary investigation
1	愛想	あいそう	sociability
1	間柄	あいだがら	relationship
1	合間	あいま	interval
1	敢えて	あえて	dare (to do), venture (to do), challenge (to do)
1	仰ぐ	あおぐ	to look up (to), to respect; to ask for
1	垢	あか	dirt, filth
1	赤字	あかじ	deficit, go in the red
1	明かす	あかす	to reveal; to stay up
1	赤らむ	あからむ	to become red, to blush
1	上がり	あがり	ascent; income; completion, stop
1	諦め	あきらめ	resignation, reconciliation, consolation
1	アクセル	アクセル	(abbr.) accelerator
1	あくどい	あくどい	gaudy vicious
1	顎	あご	chin
1	憧れ	あこがれ	yearning, longing, aspiration
1	麻	あさ	hemp
1	あざ	あざ	birthmark, bruise
1	浅ましい	あさましい	shameful, mean, despicable
1	欺く	あざむく	to deceive
1	鮮やか	あざやか	vivid, clear
1	嘲笑う	あざわらう	to sneer at, to ridicule
1	悪しからず	あしからず	don't take me wrong, but..., I'm sorry
1	味わい	あじわい	flavor, relish
1	焦る	あせる	to be in a hurry, to be impatient
1	あせる (こえが～)	あせる (こえが～)	to fade, to discolor
1	値	あたい	value, price, worth
1	値する	あたいする	to be worth, to deserve
1	悪化	あっか	deterioration, worsen
1	扱い	あつかい	treatment, service
1	呆気ない	あっけない	not enough, too quick (short, long, etc.)
1	あっさり	あっさり	easily, readily, quickly
1	斡旋	あっせん	kind offices, mediation
1	圧倒	あっとう	overwhelm, overpower
1	圧迫	あっぱく	pressure, coercion, oppression
1	あつらえる	あつらえる	to give an order, to place an order
1	圧力	あつりょく	stress, pressure
1	当て	あて	expectations; depend
1	～宛	～あて	for…(e.g., In a letter)
1	当て字	あてじ	phonetic-equivalent character, substitute character
1	跡継ぎ	あとつぎ	heir, successor
1	後回し	あとまわし	putting off, postponing
1	油絵	あぶらえ	oil painting
1	アプローチ	アプローチ	approach (in golf)
1	あべこべ	あべこべ	contrary, opposite, inverse
1	甘える	あまえる	to behave like a spoiled child, to fawn on
1	雨具	あまぐ	rain gear
1	甘口	あまくち	sweet flavor
1	アマチュア	アマチュア	amateur
1	網	あみ	net
1	操る	あやつる	to manipulate, to operate, to pull strings
1	危ぶむ	あやぶむ	to fear, to have misgivings, to be doubtful
1	あやふや	あやふや	uncertain, vague, ambiguous
1	過ち	あやまち	fault, error, indiscretion
1	誤る	あやまる	to make a mistake
1	歩み	あゆみ	step, progress, history
1	歩む	あゆむ	to walk
1	予め	あらかじめ	in advance, previously
1	荒らす	あらす	to damage; to invade
1	争い	あらそい	dispute, quarrel, conflict
1	改まる	あらたまる	to be renewed; to be formal
1	荒っぽい	あらっぽい	rough, rude
1	アラブ	アラブ	Arab
1	霰	あられ	hail (e.g., falling ice balls)
1	有り様	ありさま	state, condition
1	ありのまま	ありのまま	the truth, as it is, frankly
1	ありふれる	ありふれる	common, ordinary, routine
1	アルカリ	アルカリ	alkali
1	アルミ	アルミ	aluminum (Al, aluminum)
1	アワー	アワー	hour
1	合わす	あわす	to join together, to face, to unite
1	～合せ	～あわせ	in all
1	アンコール	アンコール	encore
1	暗殺	あんさつ	assassination
1	暗算	あんざん	mental arithmetic
1	暗示	あんじ	hint, suggestion
1	案じる	あんじる	to be anxious, to ponder
1	安静	あんせい	rest
1	案の定	あんのじょう	sure enough, as usual
1	いい加減	いいかげん	random, irresponsible
1	言い訳	いいわけ	excuse, explanation
1	イェス	イェス	yes; Jesus
1	家出	いえで	running away from home
1	生かす	いかす	to keep something alive; to make use of
1	いかに	いかに	how, in what way
1	いかにも	いかにも	truly (same as 実に (じつに))
1	異議	いぎ	objection, dissent, protest
1	生き甲斐	いきがい	something one lives for, very important
1	行き違い	いきちがい	misunderstanding, disagreement
1	意気込む	いきごむ	to be enthusiastic about
1	育成	いくせい	rearing, training, cultivation
1	幾多	いくた	many, numerous
1	(花を〜) 生ける, 活ける	(はなを～) いける	to arrange (flowers)
1	異見	いけん	different opinion, objection
1	意向	いこう	intention, idea, inclination
1	移行	いこう	switching over to
1	いざ	いざ	now, come (now), crucial moment
1	移住	いじゅう	migration, immigration
1	衣装	いしょう	clothing, costume, outfit
1	いじる	いじる	to touch, to tamper with
1	異性	いせい	the opposite sex
1	遺跡	いせき	historic ruins
1	依存	いぞん	dependence, dependent, reliance
1	委託	いたく	consign (goods (for sale) to a firm), entrust
1	いたって	いたって	very much, exceedingly, extremely
1	出世	しゅっせ	promotion, successful career, eminence
1	出題	しゅつだい	proposing a question
1	出動	しゅつどう	mobilization, action
1	出費	しゅっぴ	expenses, disbursements
1	出品	しゅっぴん	exhibit, display
1	主導	しゅどう	main leadership
1	主任	しゅにん	person in charge, responsible official
1	首脳	しゅのう	head, leader
1	守備	しゅび	defense
1	手法	しゅほう	technique
1	樹木	じゅもく	trees and shrubs, arbor
1	樹立	じゅりつ	establish, create
1	準急	じゅんきゅう	local express (train, slower than an express)
1	準じる	じゅんじる	to follow, to conform, to apply to
1	～署	～しょ	department
1	～症	～しょう	disease
1	～証	～しょう	proof, certificate
1	～嬢	～じょう	young woman
1	上位	じょうい	superior, higher order
1	上演	じょうえん	art performance
1	城下	じょうか	land near the castle
1	消去	しょうきょ	elimination, erasing
1	上空	じょうくう	sky, high-altitude sky, upper air
1	衝撃	しょうげき	shock, crash, impact, ballistic
1	証言	しょうげん	evidence, testimony
1	証拠	しょうこ	evidence, proof
1	照合	しょうごう	check, verification
1	詳細	しょうさい	detail, particulars
1	上昇	じょうしょう	rising, ascending, climbing
1	昇進	しょうしん	promotion
1	称する	しょうする	to take the name of, to call oneself
1	情勢	じょうせい	state of things, condition, situation
1	消息	しょうそく	news, letter, circumstances
1	承諾	しょうだく	consent, agreement
1	情緒	じょうちょ	emotion, feeling
1	情緒	じょうしょ	emotion, feeling
1	象徴	しょうちょう	symbol
1	小児科	しょうにか	pediatrics
1	使用人	しようにん	employee, servant
1	情熱	じょうねつ	passion, enthusiasm, zeal
1	譲歩	じょうほ	concession, conciliation, compromise
1	条約	じょうやく	treaty, pact
1	勝利	しょうり	victory, triumph, win
1	上陸	じょうりく	landing, disembarkation
1	蒸溜	じょうりゅう	distillation
1	奨励	しょうれい	encouragement, promotion
1	ショー	ショー	show
1	除外	じょがい	exception, exclusion
1	職員	しょくいん	staff member, personnel
1	植民地	しょくみんち	colony
1	職務	しょくむ	professional duties
1	諸君	しょくん	Gentlemen!, Ladies!
1	助言	じょげん	advice, suggestion
1	徐行	じょこう	going slowly
1	所在	しょざい	whereabouts
1	所持	しょじ	possession, owning
1	所属	しょぞく	attached to, belong to
1	処置	しょち	treatment
1	しょっちゅう	しょっちゅう	always, constantly
1	所定	しょてい	fixed, prescribed
1	所得	しょとく	income
1	処罰	しょばつ	punishment
1	初版	しょはん	first edition
1	書評	しょひょう	book review
1	処分	しょぶん	disposal, dealing, punishment
1	庶民	しょみん	masses, common people
1	庶務	しょむ	general affairs
1	所有	しょゆう	one's possessions, ownership
1	調べ	しらべ	investigation, inspection
1	自立	じりつ	independence, self-reliance
1	記す	しるす	to note, to write down
1	指令	しれい	orders, instructions, directive
1	～心	～しん	mind of ~
1	陣	じん	battle formation, camp, encampment
1	進化	しんか	evolution, progress
1	人格	じんかく	personality, character
1	審議	しんぎ	deliberation
1	新婚	しんこん	newly-wed
1	審査	しんさ	judging, inspection, examination
1	人材	じんざい	man of talent
1	紳士	しんし	gentleman
1	真実	しんじつ	truth, reality
1	信者	しんじゃ	believer, devotee
1	真珠	しんじゅ	pearl
1	進出	しんしゅつ	advancement
1	心情	しんじょう	mentality
1	新人	しんじん	new face, newcomer
1	神聖	しんせい	holiness, sacredness, dignity
1	親善	しんぜん	friendship
1	真相	しんそう	truth, real situation
1	迅速	じんそく	quick, fast, prompt
1	人体	じんたい	human body
1	新築	しんちく	new building, new construction
1	心中	しんじゅう	double suicide
1	進呈	しんてい	presentation
1	進展	しんてん	progress, development
1	神殿	しんでん	temple, sacred place
1	進度	しんど	progress
1	振動	しんどう	oscillation, vibration
1	新入生	しんにゅうせい	new student, first-year student, freshman
1	信任	しんにん	trust, confidence, credence
1	神秘	しんぴ	mystery
1	辛抱	しんぼう	patience, endurance
1	人民	じんみん	people, public
1	侵略	しんりゃく	aggression, invasion, raid
1	診療	しんりょう	medical examination and treatment
1	粋	すい	essence
1	水源	すいげん	source of river
1	推進	すいしん	propulsion, driving force
1	吹奏	すいそう	playing wind instruments
1	推測	すいそく	guess, conjecture
1	水田	すいでん	(water-filled) paddy field
1	推理	すいり	reasoning, inference, mystery or detective genre
1	数詞	すうし	numeral
1	崇拝	すうはい	worship, adoration
1	据え付ける	すえつける	to install, to equip, to mount
1	据える	すえる	to set, to lay, to place
1	すがすがしい	すがすがしい	fresh, refreshing
1	救い	すくい	help, aid, relief
1	すくう (みずを～)	すくう (みずを～)	to scoop
1	健やか	すこやか	vigorous, healthy, sound
1	濯ぐ	すすぐ	to rinse, to wash out
1	進み	すすみ	progress
1	裾	すそ	(trouser) cuff, (skirt) hem, cut edge of a hairdo
1	スタジオ	スタジオ	studio
1	スチーム	スチーム	steam
1	ストライキ	ストライキ	strike
1	スト	スト	(abbr.) strike
1	ストロー	ストロー	straw
1	ストロボ	ストロボ	stroboscope (literally: strobo, strobe lamp, stroboscopic lamp)
1	すばしこい	すばしこい	nimble, smart, quick
1	素早い	すばやい	fast, quick
1	ずばり	ずばり	decisively, unreservedly, frankly
1	スプリング	スプリング	spring
1	スペース	スペース	space
1	ずぶぬれ	ずぶぬれ	soaked, dripping wet
1	スポーツカー	スポーツカー	sports car
1	澄ます	すます	to clear, to make clear, to listen for
1	清ます	すます	to clear, to make clear, to listen for
1	済ます	すます	to finish; to settle; to do without
1	すみやか	すみやか	speedy
1	スラックス	スラックス	slacks
1	ずらっと	ずらっと	in a line, in a row
1	ずるずる	ずるずる	dragging on, sound of sniffling
1	ずれ	ずれ	difference, gap
1	すれちがい	すれちがい	chance encounter
1	擦れる	すれる	to rub, to chafe
1	すんなり	すんなり	pass with no objection, slim, slender
1	生育	せいいく	growth, development, breeding
1	成育	せいいく	growth, raising
1	成果	せいか	results, fruits
1	正解	せいかい	correct, right answer, solution
1	正義	せいぎ	justice, right, righteousness
1	生計	せいけい	livelihood, living
1	政権	せいけん	(political) administration, political power
1	星座	せいざ	constellation
1	制裁	せいさい	restraint, sanctions, punishment
1	政策	せいさく	political measures, policy
1	生死	せいし	life and death
1	静止	せいし	stillness, repose, standing still
1	誠実	せいじつ	sincere, honest, faithful
1	成熟	せいじゅく	maturity, ripeness
1	青春	せいしゅん	youth, springtime of life, adolescent
1	清純	せいじゅん	purity, innocence
1	聖書	せいしょ	Bible
1	正常	せいじょう	normalcy, normality, normal
1	制する	せいする	to control, to command
1	整然	せいぜん	orderly, regular, well-organized
1	盛装	せいそう	be dressed up, wear rich clothes
1	盛大	せいだい	grand, prosperous, magnificent
1	清濁	せいだく	good and evil, purity and impurity
1	制定	せいてい	enactment, establishment, creation
1	静的	せいてき	static
1	製鉄	せいてつ	iron manufacture
1	晴天	せいてん	fine weather
1	正当	せいとう	just, due, proper
1	制服	せいふく	uniform
1	征服	せいふく	conquest, subjugation, overcoming
1	製法	せいほう	manufacturing method, recipe, formula
1	精密	せいみつ	precise, exact, detailed, minute
1	税務署	ぜいむしょ	tax office
1	制約	せいやく	limitation, constraints
1	勢力	せいりょく	influence, power, might, strength
1	整列	せいれつ	stand in a row, form a line
1	セール	セール	sale
1	急かす	せかす	to hurry, to urge on
1	伜	せがれ	son, my son
1	責務	せきむ	duty, obligation
1	セクション	セクション	section
1	世辞	せじ	flattery, compliment
1	世帯	せたい	household
1	是正	ぜせい	correction, revision
1	世代	せだい	generation
1	切開	せっかい	opening up, cutting through
1	セックス	セックス	sex
1	切実	せつじつ	compelling, serious, severe, acute
1	接触	せっしょく	touch, contact
1	接続詞	せつぞくし	conjunction
1	設置	せっち	establishment, institution
1	折衷	せっちゅう	compromise, cross, blending, eclecticism
1	設定	せってい	establishment, creation
1	説得	せっとく	persuasion
1	切ない	せつない	painful, trying, sad
1	絶版	ぜっぱん	out of print
1	設立	せつりつ	establishment, foundation, institution
1	攻め	せめ	attack, offense
1	ゼリー	ゼリー	jelly
1	セレモニー	セレモニー	ceremony
1	世論	せろん	public opinion
1	先	せん	priority, precedence, previous
1	繊維	せんい	fiber, fiber, textile
1	全快	ぜんかい	complete recovery of health
1	宣教	せんきょう	religious mission
1	宣言	せんげん	declaration, proclamation, announcement
1	戦災	せんさい	war damage
1	専修	せんしゅう	specialization
1	戦術	せんじゅつ	tactics
1	センス	センス	sense (for music, style, tact, etc.)
1	潜水	せんすい	diving
1	全盛	ぜんせい	height of prosperity
1	先代	せんだい	family predecessor, previous age, previous generation
1	先だって	せんだって	recently, the other day
1	先着	せんちゃく	first arrival
1	前提	ぜんてい	preamble, premise, prerequisite
1	先天的	せんてんてき	inherent, congenital, hereditary
1	前途	ぜんと	future prospects, outlook, the journey ahead
1	戦闘	せんとう	battle, fight, combat
1	潜入	せんにゅう	infiltration, sneaking in
1	船舶	せんぱく	ship
1	全滅	ぜんめつ	annihilation
1	専用	せんよう	exclusive use, personal use
1	占領	せんりょう	occupation, possession, have a room to oneself
1	善良	ぜんりょう	goodness, excellence, virtue
1	戦力	せんりょく	war potential
1	前例	ぜんれい	precedent
1	相応	そうおう	suitability, fitness
1	総会	そうかい	general meeting
1	創刊	そうかん	launching (e.g., newspaper, first issue)
1	雑木	ぞうき	various kinds of small trees, assorted trees
1	早急	そうきゅう	urgent
1	早急	さっきゅう	urgent
1	増強	ぞうきょう	reinforce, increase
1	送金	そうきん	remittance, sending money
1	走行	そうこう	running a wheeled vehicle (e.g., car, traveling)
1	総合	そうごう	synthesis, generalization
1	捜索	そうさく	search (esp. for someone or something missing, investigation)
1	蔵相	ぞうしょう	Minister of Finance
1	装飾	そうしょく	ornament
1	増進	ぞうしん	promoting, increase, advance
1	相対	そうたい	relative
1	壮大	そうだい	magnificent, grand, majestic
1	騒動	そうどう	strife, riot, rebellion
1	遭難	そうなん	disaster, shipwreck, accident
1	相場	そうば	market price, speculation, estimation
1	装備	そうび	equipment
1	創立	そうりつ	establishment, founding
1	添える	そえる	to add to, to attach, to accompany
1	ソース	ソース	source
1	即座に	そくざに	immediately, right away
1	促進	そくしん	promotion, acceleration, encouragement
1	即する	そくする	to conform to, to agree with, to be adapted to,
1	束縛	そくばく	restraint, restriction, confinement
1	側面	そくめん	side, sidelight, lateral
1	損う	そこなう	to harm, to hurt
1	そこら	そこら	everywhere, somewhere
1	素材	そざい	raw materials, subject matter
1	阻止	そし	obstruction, check, hindrance
1	訴訟	そしょう	litigation, lawsuit
1	育ち	そだち	breeding, growth
1	措置	そち	measure, step
1	ソックス	ソックス	socks
1	素っ気無い	そっけない	cold, short, curt, blunt
1	外方	そっぽ	look (or turn) the other way
1	備え付ける	そなえつける	to provide, to equip, to install
1	備わる	そなわる	to be furnished with
1	具わる	そなわる	to be furnished with
1	聳える	そびえる	to rise, to tower, to soar
1	素朴	そぼく	simplicity, artlessness, naivety
1	背く	そむく	to run counter to, to go against
1	染まる	そまる	to be dyed
1	染める	そめる	to dye, to color
1	そらす	そらす	to bend, to warp
1	そり (～にのる)	そり (～にのる)	sleigh, sled
1	反る	そる	to warp, to be warped, to curve
1	それゆえ	それゆえ	therefore, for that reason, so
1	ソロ	ソロ	solo
1	揃い	そろい	set, suit, uniform
1	ぞんざい	ぞんざい	rude, careless, slovenly
1	損失	そんしつ	loss
1	存続	そんぞく	duration, continuance
1	ダース	ダース	dozen
1	対応	たいおう	dealing with
1	大家	たいか	rich family, distinguished family
1	退化	たいか	degeneration, retrogression
1	大概	たいがい	in general, mainly
1	体格	たいかく	physique, constitution
1	大金	たいきん	large amount of money
1	待遇	たいぐう	treatment, reception
1	対決	たいけつ	confrontation, showdown
1	体験	たいけん	personal experience
1	対抗	たいこう	opposition, antagonism
1	退治	たいじ	extermination
1	大衆	たいしゅう	general public
1	対処	たいしょ	deal with, cope
1	退職	たいしょく	retirement (from office)
1	題する	だいする	to title
1	態勢	たいせい	attitude, conditions, tendency
1	対談	たいだん	talk, dialogue
1	大胆	だいたん	bold, daring, audacious
1	対等	たいとう	equivalent
1	台無し	だいなし	mess, spoiled, (come to) nothing
1	滞納	たいのう	non-payment, default
1	対比	たいひ	contrast, comparison
1	タイピスト	タイピスト	typist
1	大部	たいぶ	most (e.g., most part, greater, fairly, a good deal, much)
1	大便	だいべん	feces
1	代弁	だいべん	speak for another
1	待望	たいぼう	long-expected, waiting
1	台本	だいほん	libretto, scenario
1	タイマー	タイマー	timer
1	怠慢	たいまん	negligence, carelessness
1	タイミング	タイミング	timing
1	タイム	タイム	time
1	タイムリー	タイムリー	timely, run-batted-in (baseball), RBI
1	対面	たいめん	interview, meeting
1	代用	だいよう	substitution
1	体力	たいりょく	physical strength
1	タイル	タイル	tile
1	対話	たいわ	conversation, dialogue
1	耐える	たえる	to endure, to put up with
1	堪える	たえる	to endure, to put up with
1	絶える	たえる	to die out, to become extinct
1	断える	たえる	to cease, to become extinct
1	打開	だかい	solution, breakthrough
1	焚火	たきび	(open) fire
1	妥協	だきょう	compromise, giving in
1	たくましい	たくましい	burly, strong, sturdy
1	巧み	たくみ	skill, cleverness
1	丈	たけ	length, height
1	打撃	だげき	blow, damage; batting (baseball)
1	妥結	だけつ	agreement
1	駄作	ださく	poor work
1	足し算	たしざん	addition
1	多数決	たすうけつ	majority rule
1	助け	たすけ	assistance
1	携わる	たずさわる	to engage, to involve
1	漂う	ただよう	to drift about, to float, to hang in air
1	立ち去る	たちさる	to leave, to depart
1	立ち寄る	たちよる	to stop by, to drop in for a short visit
1	抱っこ	だっこ	(child's) hug
1	達者	たっしゃ	skillful, in good health
1	脱出	だっしゅつ	escape
1	脱する	だっする	to escape from, to get out
1	達成	たっせい	achievement
1	脱退	だったい	secession, withdrawal
1	だったら	だったら	if it's the case
1	立て替える	たてかえる	to pay in advance, to pay for another
1	建前	たてまえ	position; stance one takes in public; principle
1	奉る	たてまつる	to offer, to do respectfully
1	だと	だと	if it's the case
1	他動詞	たどうし	transitive verb (direct object)
1	辿り着く	たどりつく	to reach, to make it somehow
1	辿る	たどる	to follow (road, to pursue (course), to follow up
1	束ねる	たばねる	to tie up in a bundle, to control
1	だぶだぶ	だぶだぶ	loose, baggy
1	他方	たほう	another side, on the other hand
1	多忙	たぼう	busy
1	給う	たまう	to receive, to grant
1	魂	たましい	soul, spirit
1	溜まり	たまり	collected things, gathering place, arrears
1	賜る	たまわる	to grant, to bestow
1	保つ	たもつ	to keep, to preserve, to sustain
1	たやすい	たやすい	easy, simple, light
1	多様	たよう	diversity, variety
1	だるい	だるい	sluggish, feel heavy (tired), languid
1	弛み	たるみ	slack, slackening
1	弛む	たるむ	to slacken, to loosen, to relax
1	垂れる	たれる	to hang, to droop; to drip
1	タレント	タレント	talent, star, personality
1	タワー	タワー	tower
1	単一	たんいつ	single, simple, sole
1	短歌	たんか	31-syllable Japanese poem
1	担架	たんか	stretcher, litter
1	短気	たんき	quick temper
1	団結	だんけつ	unity, union, solidarity
1	探検	たんけん	exploration, expedition
1	断言	だんげん	assertion, declaration, affirmation
1	短縮	たんしゅく	shortening, abbreviation, reduction
1	断然	だんぜん	firmly, absolutely, definitely
1	炭素	たんそ	carbon (C)
1	短大	たんだい	junior college
1	単調	たんちょう	monotony, monotone, dullness
1	単独	たんどく	sole, single
1	旦那	だんな	master (of house), husband (informal)
1	短波	たんぱ	short wave
1	蛋白質	たんぱくしつ	protein
1	ダンプ	ダンプ	dump truck
1	断面	だんめん	cross section
1	弾力	だんりょく	elasticity, flexibility
1	治安	ちあん	public order, security
1	チームワーク	チームワーク	teamwork
1	チェンジ	チェンジ	change
1	違える	ちがえる	to change
1	畜産	ちくさん	animal husbandry
1	畜生	ちくしょう	beast, brute, damn
1	蓄積	ちくせき	accumulation, accumulate, store
1	地形	ちけい	landform, geographical features, topography
1	知性	ちせい	intelligence
1	乳	ちち	milk, breast, loop
1	縮まる	ちぢまる	to be shortened, to be contracted, to shrink
1	秩序	ちつじょ	order, regularity
1	窒息	ちっそく	suffocation
1	知的	ちてき	intellectual
1	着手	ちゃくしゅ	embarkation, launch
1	着色	ちゃくしょく	coloring, coloring
1	着席	ちゃくせき	sit down, seat
1	着目	ちゃくもく	attention
1	着陸	ちゃくりく	landing, touch down
1	着工	ちゃっこう	start of (construction) work
1	茶の間	ちゃのま	living room (Japanese style)
1	茶の湯	ちゃのゆ	tea ceremony
1	ちやほや	ちやほや	pamper, make a fuss of, spoil
1	チャンネル	チャンネル	a channel
1	宙返り	ちゅうがえり	somersault, looping-the-loop
1	中継	ちゅうけい	relay, hook-up
1	忠告	ちゅうこく	advice, warning
1	中傷	ちゅうしょう	slander, libel, defamation
1	中枢	ちゅうすう	center, mainstay, nucleus
1	抽選	ちゅうせん	lottery, raffle, drawing (of lots)
1	中断	ちゅうだん	interruption, suspension, break
1	中毒	ちゅうどく	poisoning
1	中腹	ちゅうふく	mountain side, halfway up
1	中立	ちゅうりつ	neutrality
1	中和	ちゅうわ	neutralize, counteract
1	～著	～ちょ	written by ~
1	腸	ちょう	bowels, intestines
1	蝶	ちょう	butterfly
1	超	ちょう	super-, ultra-, hyper-
1	調印	ちょういん	signature, sign, sealing
1	聴覚	ちょうかく	the sense of hearing
1	長官	ちょうかん	chief, (government) secretary
1	聴講	ちょうこう	lecture attendance, auditing
1	徴収	ちょうしゅう	collection, levy
1	聴診器	ちょうしんき	stethoscope
1	調停	ちょうてい	arbitration, conciliation, mediation
1	重複	ちょうふく	duplication, repetition, overlapping, redundancy, restoration
1	長編	ちょうへん	long (e.g., novel, film)
1	重宝	ちょうほう	convenient, useful
1	調理	ちょうり	cooking
1	調和	ちょうわ	harmony
1	ちょくちょく	ちょくちょく	often, frequently, now and then, occasionally
1	直面	ちょくめん	confrontation
1	著書	ちょしょ	literary work, book
1	貯蓄	ちょちく	savings
1	直感	ちょっかん	intuition, instinct
1	著名	ちょめい	well-known, noted, celebrated
1	ちらっと	ちらっと	at a glance, by accident
1	塵	ちり	dust, dirt
1	塵取り	ちりとり	dustpan
1	賃金	ちんぎん	wages
1	沈殿	ちんでん	precipitation, deposition, settlement
1	沈没	ちんぼつ	sinking, foundering
1	沈黙	ちんもく	silence, reticence
1	陳列	ちんれつ	exhibition, display, show
1	追及	ついきゅう	investigation, inquiry
1	追跡	ついせき	pursuit
1	追放	ついほう	exile, banishment
1	費やす	ついやす	to spend, to devote, to waste
1	墜落	ついらく	falling, crashing
1	痛感	つうかん	feeling keenly, fully realizing
1	通常	つうじょう	common, normal, usual
1	痛切	つうせつ	keen, deep
1	杖	つえ	cane
1	使い道	つかいみち	use
1	仕える	つかえる	to serve, to work for
1	司る	つかさどる	to rule, to govern, to administer
1	つかの間	つかのま	moment, brief time,
1	月並	つきなみ	conventional, trite, common
1	継目	つぎめ	joint, seam
1	尽きる	つきる	to be used up, to be run out
1	尽くす	つくす	to exhaust, to run out; to devote, to serve
1	つくづく	つくづく	completely, really
1	作り	つくり	make up, structure, physique
1	造り	つくり	make up, structure, physique
1	繕う	つくろう	to mend, to repair
1	付け加える	つけくわえる	to add one thing to another
1	告げる	つげる	to inform
1	つじつま (はなしの～)	つじつま (はなしの～)	coherence, consistency
1	筒	つつ	pipe, tube
1	突く	つつく	to thrust, to strike, to attack; to poke, to nudge, to pick at
1	突っ突く	つっつく	to prompt someone
1	謹む	つつしむ	to be careful, to be chaste or discreet
1	突っ張る	つっぱる	to support, to become stiff; to thrust (ones opponent), to stick to (ones opinion), to insist on
1	務まる	つとまる	be equal, be fit
1	勤め先	つとめさき	place of work
1	努めて	つとめて	make an effort!, work hard!
1	津波	つなみ	tsunami, tidal wave
1	つねる	つねる	to pinch
1	角	つの	horn
1	募る	つのる	to invite, to solicit help, participation, etc
1	唾	つば	saliva, spit, sputum
1	呟く	つぶやく	to mutter, to murmur
1	つぶら	つぶら	round, rotund
1	つぶる (めを～)	つぶる (めを～)	to close the eyes
1	壷	つぼ	jar, pot, vase
1	蕾	つぼみ	bud, flower bud
1	連なる	つらなる	to extend, to stretch out, to stand in a row
1	貫く	つらぬく	to go through
1	連ねる	つらねる	to link, to join, to put together
1	釣り鐘	つりがね	temple bell (for striking)
1	吊り革	つりかわ	strap
1	手当	てあて	allowance, compensation; treatment
1	定義	ていぎ	definition
1	提供	ていきょう	offer, program sponsoring
1	提携	ていけい	cooperation, tie-up, joint business
1	体裁	ていさい	decency, style, form, appearance
1	提示	ていじ	presentation, exhibit, suggest, citation
1	ティシュペーパー	ティシュペーパー	tissue
1	定食	ていしょく	fixed-price lunch, set meal, dinner
1	訂正	ていせい	correction, revision
1	停滞	ていたい	stagnation, tie-up, congestion, retention
1	邸宅	ていたく	mansion, residence
1	定年	ていねん	retirement age
1	堤防	ていぼう	bank, weir
1	手遅れ	ておくれ	being (too); belated treatment
1	でかい	でかい	huge
1	手掛かり	てがかり	hint, clue, key
1	手掛ける	てがける	to handle, to manage, to work with
1	手数	てかず	trouble, labor, handling
1	手軽	てがる	easy, simple, cheap
1	適応	てきおう	adaptation, accommodation, conformity
1	適宜	てきぎ	suitability
1	適性	てきせい	aptitude
1	できもの	できもの	boil, rash
1	手際	てぎわ	performance, skill, tact
1	出くわす	でくわす	to happen to meet, to come across
1	手順	てじゅん	process, procedure, protocol
1	手錠	てじょう	handcuffs, manacles
1	手数	てすう	trouble, labor, handling
1	デコレーション	デコレーション	decoration
1	手近	てぢか	near, handy, familiar
1	てっきり	てっきり	surely, certainly, beyond doubt
1	鉄鋼	てっこう	iron and steel
1	デッサン	デッサン	rough sketch (FRE: dessin)
1	徹する	てっする	to devote oneself, to believe in
1	てっぺん	てっぺん	top, summit, apex
1	鉄棒	てつぼう	iron rod, crowbar, horizontal bar (gymnastics)
1	出直し	でなおし	adjustment, touch up
1	掌	てのひら	the palm
1	手配	てはい	arrangement, search (by police)
1	手筈	てはず	arrangement, plan, program
1	手引	てびき	guidance, guide, introduction
1	手本	てほん	model, pattern
1	手回し	てまわし	preparations, arrangements
1	手元	てもと	(money) on hand or at home, one's purse; usual skill
1	デモンストレーション	デモンストレーション	demonstration
1	照り返す	てりかえす	to reflect, to throw back light
1	テレックス	テレックス	telex, teletypewriter exchange
1	手分け	てわけ	division of labor
1	天	てん	heaven, sky
1	田園	でんえん	country, rural districts
1	天下	てんか	the world, whole country
1	転回	てんかい	revolution, rotation
1	連休	れんきゅう	consecutive holidays
1	レンジ	レンジ	range, stove
1	連日	れんじつ	every day
1	連帯	れんたい	solidarity
1	レンタカー	レンタカー	rented car
1	連中	れんちゅう	colleagues, company, a lot
1	レントゲン	レントゲン	X-ray (lit: Roentgen)
1	連邦	れんぽう	commonwealth, federation of states
1	連盟	れんめい	league, union, alliance
1	老衰	ろうすい	senility, senile decay
1	朗読	ろうどく	reading aloud, recitation
1	浪費	ろうひ	waste, extravagance
1	労力	ろうりょく	labor, effort, trouble
1	ロープウエイ	ロープウエイ	ropeway, aerial tram
1	ロープ	ロープ	rope
1	ろくな	ろくな	satisfactory, decent
1	露骨	ろこつ	blunt, outspoken; conspicuous; broad, suggestive
1	ロマンチック	ロマンチック	romantic
1	論議	ろんぎ	discussion
1	論理	ろんり	logic
1	惑星	わくせい	planet
1	技	わざ	art, technique
1	わざわざ	わざわざ	take the trouble (to do), doing something especially rather than incidentally
1	煩わしい	わずらわしい	burdensome, troublesome, complicated
1	渡り鳥	わたりどり	migratory bird, bird of passage
1	ワット	ワット	watt
1	詫び	わび	apology
1	和文	わぶん	Japanese text, sentence in Japanese
1	藁	わら	straw
1	～割	～わり	~ percent
1	割当	わりあて	allotment, allocation, quota
1	割込む	わりこむ	to cut in, to disturb
1	悪者	わるもの	bad fellow, rascal
1	我	われ	me, oneself, self, ego
1	捗る	はかどる	to make progress, to move right ahead (with the work), to advance
1	はかない	はかない	short-lived, momentary, ephemeral
1	ばかばかしい	ばかばかしい	stupid
1	破棄	はき	revocation, annulment, breaking (e.g., treaty)
1	剥ぐ	はぐ	to tear off, to peel off, to rip off
1	迫害	はくがい	persecution
1	薄弱	はくじゃく	feebleness, weakness, weak
1	白状	はくじょう	confession
1	漠然	ばくぜん	obscure, vague, equivocal
1	爆弾	ばくだん	bomb
1	爆破	ばくは	blast, explosion, blow up
1	暴露	ばくろ	disclosure, exposure, revelation
1	励ます	はげます	to encourage, to cheer, to raise (the voice)
1	励む	はげむ	to be zealous, to make an effort
1	剥げる	はげる	to come off, to be worn off, to fade, to discolor
1	化ける	ばける	to disguise, to take the form of
1	派遣	はけん	dispatch, send
1	恥	はじ	shame, embarrassment
1	弾く	はじく	to play (piano, guitar)
1	パジャマ	パジャマ	pajamas
1	恥じらう	はじらう	to feel shy, to be bashful, to blush
1	恥じる	はじる	to feel ashamed
1	橋渡し	はしわたし	bridge building', mediation
1	弾む	はずむ	to bounce, to be encouraged, to splurge on
1	破損	はそん	damage
1	叩く	はたく	to strike, to clap, to dust, to beat
1	裸足	はだし	barefoot
1	果たす	はたす	to accomplish, to fulfill, to carry out, to achieve
1	蜂蜜	はちみつ	honey
1	パチンコ	パチンコ	pachinko (Japanese pinball)
1	罰	ばつ	punishment, penalty
1	発育	はついく	(physical) growth, development
1	発芽	はつが	germination
1	発掘	はっくつ	excavation, exhumation; discovery (e.g., new talent)
1	発言	はつげん	utterance, speech, proposal
1	バッジ	バッジ	badge
1	発生	はっせい	outbreak, spring forth, occurrence
1	仕立てる	したてる	to tailor, to make, to prepare
1	下取り	したどり	trade in, part exchange
1	下火	したび	burning low, waning, declining
1	実	じつ	fruit, good result
1	実家	じっか	(one's parents') home
1	失格	しっかく	disqualification, elimination, incapacity (legal)
1	質疑	しつぎ	question
1	失脚	しっきゃく	losing one's standing, being overthrown, falling
1	実業家	じつぎょうか	industrialist, businessman
1	シック	シック	chic
1	じっくり	じっくり	deliberately, carefully
1	躾	しつけ	discipline, training
1	躾ける	しつける	to discipline, to teach manners
1	実践	じっせん	practice, put into practice
1	質素	しっそ	simplicity, modesty, frugality
1	実態	じったい	truth, fact
1	失調	しっちょう	lack of harmony, imbalance
1	嫉妬	しっと	jealousy
1	実費	じっぴ	actual expense, cost price
1	指摘	してき	pointing out, identification
1	自転	じてん	rotation, spin
1	助動詞	じょどうし	auxiliary verb
1	淑やか	しとやか	graceful
1	萎びる	しなびる	to shrivel, to fade
1	シナリオ	シナリオ	scenario
1	しなやか	しなやか	supple, flexible, elastic
1	屎尿	しにょう	human waste
1	地主	じぬし	landlord
1	凌ぐ	しのぐ	to outdo, to surpass; to endure
1	芝	しば	lawn
1	始発	しはつ	first train
1	耳鼻科	じびか	otolaryngology
1	私物	しぶつ	private property, personal effects
1	しぶとい	しぶとい	tenacious, stubborn
1	司法	しほう	administration of justice
1	始末	しまつ	disposal; cleaning up afterwards
1	染みる	しみる	to soak; pierce
1	使命	しめい	mission, errand, message
1	地元	じもと	local
1	視野	しや	field of vision, outlook
1	弱	じゃく	delicate, supple
1	社交	しゃこう	social life
1	ジャズ	ジャズ	jazz
1	謝絶	しゃぜつ	refusal
1	社宅	しゃたく	company owned house
1	若干	じゃっかん	some, few, number of
1	三味線	しゃみせん	three-stringed Japanese guitar
1	斜面	しゃめん	slope, slanting surface, bevel
1	砂利	じゃり	gravel, ballast, pebbles
1	洒落る	しゃれる	to joke, to play on words; stylish
1	ジャンパー	ジャンパー	jacket, jumper
1	ジャンプ	ジャンプ	jump
1	ジャンボ	ジャンボ	jumbo
1	ジャンル	ジャンル	genre
1	主	しゅ	owner, master, god
1	種	しゅ	seed; variety
1	私有	しゆう	private ownership
1	～宗	～しゅう	sect
1	収益	しゅうえき	earnings, proceeds, returns
1	修学	しゅうがく	learning
1	周期	しゅうき	cycle, period
1	衆議院	しゅうぎいん	Lower House, House of Representatives
1	就業	しゅうぎょう	employment, starting work
1	従業員	じゅうぎょういん	employee, worker
1	集計	しゅうけい	totalization, aggregate
1	襲撃	しゅうげき	attack, charge, raid
1	収支	しゅうし	income and expenditure
1	終始	しゅうし	from beginning to end; consistent(ly)
1	修士	しゅうし	Masters degree program
1	従事	じゅうじ	engaging, pursuing, following
1	終日	しゅうじつ	all day
1	充実	じゅうじつ	fullness, perfection
1	収集	しゅうしゅう	gathering up, collection
1	十字路	じゅうじろ	crossroads
1	執着	しゅうじゃく	attachment, adhesion, tenacity
1	執着	しゅうちゃく	attachment, adhesion, tenacity
1	柔軟	じゅうなん	flexible
1	重複	じゅうふく	duplication, repetition, overlapping
1	収容	しゅうよう	accommodation; seating; custody
1	従来	じゅうらい	up to now, so far, traditional
1	守衛	しゅえい	security guard, doorkeeper
1	主演	しゅえん	starring, playing the leading part
1	主観	しゅかん	subjectivity, subject, ego
1	修行	しゅぎょう	pursuit of knowledge, training, ascetic practice
1	塾	じゅく	after-school (cram) school
1	祝賀	しゅくが	celebration, congratulations
1	宿命	しゅくめい	fate, destiny, predestination
1	手芸	しゅげい	handicrafts
1	主権	しゅけん	sovereignty
1	主催	しゅさい	organization, sponsorship, to host
1	取材	しゅざい	coverage, collecting data
1	趣旨	しゅし	object, meaning
1	種々	しゅじゅ	variety
1	主食	しゅしょく	staple food
1	主人公	しゅじんこう	protagonist
1	主体	しゅたい	subject, main constituent
1	主題	しゅだい	subject, theme, motif
1	出演	しゅつえん	leading performer, stage appearance
1	出血	しゅっけつ	bleeding
1	出現	しゅつげん	appearance, arrival
1	出産	しゅっさん	childbirth
1	出社	しゅっしゃ	come to work
1	出生	しゅっしょう	birth
1	出生	しゅっせい	birth
1	微量	びりょう	minuscule amount, extremely small quantity
1	昼飯	ひるめし	lunch (mid-day meal)
1	比例	ひれい	proportion
1	疲労	ひろう	fatigue, weariness
1	敏感	びんかん	sensibility, susceptibility, sensitive (to)
1	貧困	ひんこん	poverty, lack
1	品質	ひんしつ	quality
1	貧弱	ひんじゃく	poor, meager, insubstantial
1	品種	ひんしゅ	breed, type, variety
1	ヒント	ヒント	hint
1	頻繁	ひんぱん	frequency
1	貧乏	びんぼう	poverty, destitute, poor
1	ファイト	ファイト	fight
1	ファイル	ファイル	file; portfolio
1	ファン	ファン	fan
1	不意	ふい	sudden, abrupt, unexpected
1	フィルタ	フィルタ	filter
1	封	ふう	seal
1	封鎖	ふうさ	blockade, freezing (funds)
1	風車	ふうしゃ	windmill
1	風習	ふうしゅう	custom
1	風俗	ふうぞく	manners, customs; sex industry
1	ブーツ	ブーツ	boots
1	風土	ふうど	natural features, climate
1	ブーム	ブーム	boom
1	フォーム	フォーム	foam; form
1	部下	ぶか	one's subordinate
1	不可欠	ふかけつ	indispensable, essential
1	ぶかぶか	ぶかぶか	too big, baggy
1	不吉	ふきつ	ominous, sinister, bad luck, ill omen
1	不況	ふきょう	recession, depression, slump
1	布巾	ふきん	dish cloth
1	複合	ふくごう	composite, complex
1	福祉	ふくし	welfare, well-being
1	覆面	ふくめん	mask, veil, disguise
1	膨れる	ふくれる	to swell (out), to be inflated, to bulge
1	不景気	ふけいき	business recession, hard times, depression
1	耽る	ふける	to indulge in, to give oneself up to, to be absorbed in
1	老ける	ふける	to age
1	富豪	ふごう	wealthy person, millionaire
1	布告	ふこく	edict, ordinance, proclamation
1	ブザー	ブザー	buzzer
1	負債	ふさい	debt, liabilities
1	不在	ふざい	absence
1	ふさわしい	ふさわしい	appropriate
1	不順	ふじゅん	irregularity, unseasonableness
1	負傷	ふしょう	injury, wound
1	侮辱	ぶじょく	insult, contempt, slight
1	不審	ふしん	suspicious, doubt, infidelity
1	不振	ふしん	dullness, slump, stagnation
1	武装	ぶそう	arms, armament, armed
1	札	ふだ	token, label; ticket, card; charm, talisman
1	負担	ふたん	burden; load
1	不調	ふちょう	bad condition, disorder, slump
1	復活	ふっかつ	revival (e.g., musical), restoration
1	物議	ぶつぎ	public discussion (criticism)
1	復旧	ふっきゅう	restoration, restitution, rehabilitation
1	復興	ふっこう	revival, renaissance, reconstruction
1	物資	ぶっし	goods, materials
1	仏像	ぶつぞう	Buddhist image (statue)
1	物体	ぶったい	object
1	沸騰	ふっとう	boiling, seething
1	不当	ふとう	injustice, impropriety, unfair
1	不動産	ふどうさん	real estate
1	無難	ぶなん	safety, security
1	赴任	ふにん	(proceeding to) new appointment
1	腐敗	ふはい	decay, depravity
1	不評	ふひょう	bad reputation, disgrace, unpopularity
1	不服	ふふく	dissatisfaction, discontent, disapproval
1	普遍	ふへん	universality, ubiquity, omnipresence
1	踏まえる	ふまえる	to be based on, to have origin in
1	踏み込む	ふみこむ	to step into (someone else's territory, to break into, to raid
1	不明	ふめい	unknown, ambiguous
1	部門	ぶもん	class, group, category, department, field, branch
1	扶養	ふよう	support, maintenance
1	ふらふら	ふらふら	unsteady on one's feet, totter, dizzy
1	ぶらぶら	ぶらぶら	dangle heavily, sway to and fro, stroll idly
1	振り返る	ふりかえる	to turn head, to turn around, to look back
1	振り出し	ふりだし	outset, starting point, drawing or issuing (draft)
1	不良	ふりょう	badness, delinquent, failure
1	浮力	ふりょく	buoyancy
1	武力	ぶりょく	armed might, military power, the sword, force
1	ブル	ブル	bull
1	震わせる	ふるわせる	to be shaking, to be trembling
1	無礼	ぶれい	impolite, rude
1	付録	ふろく	appendix, supplement
1	フロント	フロント	front
1	憤慨	ふんがい	indignation, resentment
1	文化財	ぶんかざい	cultural assets, cultural property
1	分業	ぶんぎょう	division of labor, specialization, assembly-line production
1	文語	ぶんご	written language, literary language
1	分散	ぶんさん	dispersion, decentralization, variance (statistics)
1	分子	ぶんし	numerator, molecule
1	紛失	ふんしつ	losing something
1	噴出	ふんしゅつ	spewing, gushing, spouting
1	文書	ぶんしょ	document, writing
1	紛争	ふんそう	dispute, trouble, strife
1	ふんだん	ふんだん	plentiful, abundant, lavish
1	分担	ぶんたん	apportionment, sharing
1	奮闘	ふんとう	hard struggle, strenuous effort
1	分配	ぶんぱい	division, sharing
1	分母	ぶんぼ	denominator
1	粉末	ふんまつ	fine powder
1	分離	ぶんり	separation, detachment, segregation
1	分裂	ぶんれつ	split, division, break up
1	ペア	ペア	pair, pear
1	兵器	へいき	arms, weapons, ordinance
1	閉口	へいこう	shut mouth
1	閉鎖	へいさ	closing, closure, shutdown
1	兵士	へいし	soldier
1	平常	へいじょう	normal, usual
1	平方	へいほう	square (e.g., meter, square)
1	並列	へいれつ	arrangement, parallel, abreast
1	ベース	ベース	base, bass
1	辟易	へきえき	wince, shrink back, succumbing to, being frightened
1	ぺこぺこ	ぺこぺこ	fawn, be very hungry
1	ベスト	ベスト	best; vest
1	ベストセラー	ベストセラー	best-seller
1	隔たる	へだたる	to be distant
1	縁	へり	edge
1	へりくだる	へりくだる	to deprecate oneself and praise the listener
1	弁解	べんかい	explanation, justification, excuse
1	変革	へんかく	change, reform(the) Reformation
1	返還	へんかん	return, restoration
1	便宜	べんぎ	convenience, accommodation
1	偏見	へんけん	prejudice, narrow view
1	弁護	べんご	defense, pleading, advocacy
1	返済	へんさい	repayment
1	弁償	べんしょう	compensation, reparation, reimbursement
1	変遷	へんせん	change, transition, vicissitudes
1	返答	へんとう	reply
1	変動	へんどう	change, fluctuation
1	弁論	べんろん	discussion, debate, argument
1	穂	ほ	ear (of plant), head (of plant)
1	保育	ほいく	nursing, nurturing, rearing
1	ボイコット	ボイコット	boycott
1	ポイント	ポイント	point
1	法案	ほうあん	bill (law)
1	防衛	ぼうえい	defense, protection, self-defense
1	防火	ぼうか	fire prevention, fire fighting, fire proof
1	崩壊	ほうかい	collapse, decay (physics), crumbling
1	妨害	ぼうがい	disturbance, obstruction, interference
1	法学	ほうがく	law, jurisprudence
1	封建	ほうけん	feudalistic
1	豊作	ほうさく	abundant harvest, bumper crop
1	方策	ほうさく	plan, policy
1	奉仕	ほうし	attendance, service
1	方式	ほうしき	form, method, system
1	放射	ほうしゃ	radiation, emission
1	放射能	ほうしゃのう	radioactivity
1	報酬	ほうしゅう	remuneration, recompense, reward
1	放出	ほうしゅつ	release, emit
1	報じる	ほうじる	to inform, to report
1	報ずる	ほうずる	to inform, to report
1	紡績	ぼうせき	spinning
1	呆然	ぼうぜん	dumbfounded, overcome with surprise
1	放置	ほうち	leave as is, leave alone, neglect
1	膨張	ぼうちょう	expansion, swelling, increase
1	法廷	ほうてい	courtroom
1	報道	ほうどう	coverage, report
1	冒頭	ぼうとう	beginning, start, outset
1	暴動	ぼうどう	insurrection, riot, uprising
1	褒美	ほうび	reward, prize
1	暴風	ぼうふう	storm, windstorm, gale
1	葬る	ほうむる	to bury, to entomb
1	放り込む	ほうりこむ	to throw into
1	放り出す	ほうりだす	to throw out, to give up, to abandon
1	暴力	ぼうりょく	violence
1	飽和	ほうわ	saturation
1	ホース	ホース	hose
1	ポーズ	ポーズ	pause
1	ホール	ホール	hall; hole
1	保温	ほおん	retaining warmth, keeping heat in, heat insulation
1	捕獲	ほかく	capture, seizure
1	保管	ほかん	custody, safekeeping, storage
1	補給	ほきゅう	supply, supplying, replenishment
1	補強	ほきょう	reinforcement
1	募金	ぼきん	fund-raising, collection of funds
1	牧師	ぼくし	pastor, minister, clergyman
1	捕鯨	ほげい	whaling
1	惚ける	ぼける	to grow senile, to fade
1	保険	ほけん	insurance, guarantee
1	母校	ぼこう	alma mater
1	母国	ぼこく	one's home country (same as 自分の国 (じぶんのくに))
1	誇る	ほこる	to boast of, to be proud of
1	綻びる	ほころびる	to come apart at the seams, to smile broadly
1	干し～	ほし～	dried ~
1	ポジション	ポジション	position
1	干し物	ほしもの	dried washing (clothes
1	保守	ほしゅ	conservative, maintaining
1	補充	ほじゅう	supplementation, replenishment, replenishing
1	補助	ほじょ	assistance, support, auxiliary
1	舗装	ほそう	pavement, road surface
1	補足	ほそく	supplement, complement
1	墓地	ぼち	cemetery, graveyard
1	発作	ほっさ	fit, attack
1	没収	ぼっしゅう	forfeited
1	発足	ほっそく	starting, inauguration
1	ポット	ポット	pot
1	ほっぺた	ほっぺた	cheek
1	ぼつぼつ	ぼつぼつ	gradually, here and there, spots
1	没落	ぼつらく	ruin, fall, collapse
1	解ける	ほどける	to come untied, to come apart
1	施す	ほどこす	to give, to conduct, to perform
1	ほとり	ほとり	vicinity of lake; river
1	ぼやく	ぼやく	to grumble, to complain
1	ぼやける	ぼやける	to become dim, to become blurred
1	保養	ほよう	health preservation, recuperation, recreation
1	捕虜	ほりょ	prisoner of war
1	ボルト	ボルト	volt; bolt
1	滅びる	ほろびる	to be ruined, to perish, to be destroyed
1	滅ぼす	ほろぼす	to destroy, to overthrow, to ruin
1	本格	ほんかく	propriety, full-scale
1	本館	ほんかん	main building
1	本気	ほんき	seriousness, truth, sanctity
1	本国	ほんごく	one's own country
1	本質	ほんしつ	essence, true nature, reality
1	本体	ほんたい	substance, body, trunk
1	本音	ほんね	(one's) real intention, motive
1	本能	ほんのう	instinct
1	本場	ほんば	home, best place, genuine
1	ポンプ	ポンプ	pump
1	本文	ほんぶん	text (of document), body (of letter)
1	本名	ほんみょう	real name
1	マーク	マーク	mark
1	マイ～	マイ～	my ~, one's own ~
1	マイクロフォン	マイクロフォン	microphone
1	埋蔵	まいぞう	buried property, treasure trove
1	舞う	まう	to dance, to flutter about, to revolve
1	真上	まうえ	just above, right overhead
1	前売	まえうり	advance sale, booking
1	前置き	まえおき	preface, introduction
1	任す	まかす	to entrust, to leave to a person
1	負かす	まかす	to defeat
1	賄う	まかなう	to give board to, to provide meals, to pay
1	紛らわしい	まぎらわしい	confusing, misleading, ambiguous
1	紛れる	まぎれる	to be diverted, to slip into
1	真心	まごころ	sincerity, devotion
1	まごつく	まごつく	to be confused, to be flustered
1	誠	まこと	truth, faith, fidelity
1	誠に	まことに	indeed, really (very polite), absolutely
1	まさしく	まさしく	surely, no doubt, evidently
1	勝る	まさる	to excel, to surpass, to out-rival
1	～増し	～まし	~increase
1	交える	まじえる	to mix, to converse with, to cross (swords)
1	真下	ました	right under, directly below
1	まして	まして	still more, still less (with neg. verb), to say nothing of
1	交わる	まじわる	to cross, to intersect, to mingle with,
1	麻酔	ますい	anesthesia
1	またがる (うまを～)	またがる (うまを～)	to straddle
1	待ち合わせ	まちあわせ	appointment
1	待ち遠しい	まちどおしい	looking forward to
1	待ち望む	まちのぞむ	to look anxiously for, to wait eagerly for
1	まちまち	まちまち	various, different
1	末期	まっき	deathbed, hour of death
1	真っ二つ	まっぷたつ	in two equal parts
1	まと	まと	mark, target
1	纏まり	まとまり	conclusion, settlement, consistency
1	纏め	まとめ	settlement, conclusion
1	免れる	まぬがれる	to escape from, to be exempted
1	招き	まねき	invitation
1	瞬き	まばたき	wink, twinkling (of stars), flicker (of light)
1	麻痺	まひ	paralysis, palsy, numbness
1	～まみれ	～まみれ	covered with (by, in) ~
1	眉	まゆ	eyebrow
1	鞠	まり	ball
1	丸ごと	まるごと	in its entirety, whole, wholly
1	まるっきり	まるっきり	completely, perfectly, just as if
1	丸々	まるまる	completely
1	丸める	まるめる	to make round, to round off, to roll up
1	満月	まんげつ	full moon
1	満場	まんじょう	unanimous, whole audience
1	真ん前	まんまえ	right in front, under the nose
1	真ん丸い	まんまるい	perfectly circular
1	真ん円い	まんまるい	perfectly round
1	～味	～み	~ cast (sense of taste)
1	見合い	みあい	formal marriage interview
1	見合わせる	みあわせる	to exchange glances; to postpone
1	見落とす	みおとす	to overlook, to fail to notice
1	未開	みかい	savage land, backward region, uncivilized
1	味覚	みかく	taste, palate, sense of taste
1	幹	みき	(tree) trunk
1	見苦しい	みぐるしい	unsightly, ugly
1	見込み	みこみ	prospects, expectation, hope
1	未婚	みこん	unmarried
1	未熟	みじゅく	inexperience, unskilled, immature
1	微塵	みじん	particle, atom
1	水気	みずけ	moisture, dampness
1	ミスプリント	ミスプリント	misprint
1	みすぼらしい	みすぼらしい	shabby, seedy
1	ミセス	ミセス	Mrs.
1	見せびらかす	みせびらかす	to show off, to flaunt
1	見せ物	みせもの	show, exhibition
1	溝	みぞ	ditch, drain, gutter, gap
1	満たす	みたす	to satisfy, to ingratiate, to fill, to fulfill
1	乱す	みだす	to throw out of order, to disarrange, to disturb
1	乱れる	みだれる	to get confused, to be disordered, to be disturbed
1	未知	みち	not yet known
1	身近	みぢか	near oneself, close to one, familiar
1	導く	みちびく	to be guided, to be shown
1	密集	みっしゅう	crowd, close formation, dense
1	密接	みっせつ	connected, close, intimate
1	密度	みつど	density
1	見積もり	みつもり	estimation, quotation
1	未定	みてい	not yet fixed, undecided, pending
1	見通し	みとおし	perspective, unobstructed view, prospect
1	見なす	みなす	to consider as, to regard
1	源	みなもと	source, origin
1	見習う	みならう	to follow another's example
1	身なり	みなり	personal appearance
1	峰	みね	peak, ridge
1	身の上	みのうえ	one's future, one's welfare, one's personal history
1	見逃す	みのがす	to miss, to overlook, to leave at large
1	身の回り	みのまわり	one's personal appearance, personal belongings
1	見計らう	みはからう	to choose at one's own discretion
1	見晴らし	みはらし	view
1	身振り	みぶり	gesture
1	脈	みゃく	pulse
1	ミュージック	ミュージック	music
1	未練	みれん	lingering affection, attachment, regret(s)
1	見渡す	みわたす	to look out over, to survey (scene), to take an extensive view of
1	民宿	みんしゅく	private house providing lodging and meals to tourists
1	民族	みんぞく	people, race
1	民俗	みんぞく	folk customs
1	無意味	むいみ	nonsense, no meaning
1	ムード	ムード	mood
1	無口	むくち	reticence
1	婿	むこ	son-in-law
1	無効	むこう	invalid, no effect, unavailable
1	無言	むごん	silence
1	無邪気	むじゃき	innocence, simple-mindedness
1	むしる	むしる	to pluck, to pick, to tear
1	結び	むすび	ending, conclusion, union
1	結び付き	むすびつき	connection, relation
1	結び付く	むすびつく	to be connected or related, to join together
1	結び付ける	むすびつける	to combine, to join, to tie on, to attach with a knot
1	無線	むせん	wireless, radio
1	無駄遣い	むだづかい	waste money on, squander money on
1	無断	むだん	without permission, without notice
1	無知	むち	ignorance
1	無茶	むちゃ	absurd, unreasonable
1	無茶苦茶	むちゃくちゃ	confused, jumbled, mixed up, unreasonable
1	空しい	むなしい	vacant, futile, vain
1	無念	むねん	chagrin, regret
1	無能	むのう	inefficiency, incompetence
1	無闇に	むやみに	unreasonably, absurdly, at random
1	無用	むよう	useless, needlessness, unnecessariness
1	斑	むら	unevenness, inconsistency, irregularity
1	群がる	むらがる	to swarm, to gather
1	無論	むろん	of course, naturally
1	名産	めいさん	noted product
1	名称	めいしょう	name
1	命中	めいちゅう	a hit
1	明白	めいはく	obvious, clear
1	名簿	めいぼ	register of names
1	名誉	めいよ	honor, credit, prestige
1	明瞭	めいりょう	clarity
1	明朗	めいろう	bright, clear, cheerful
1	メーカー	メーカー	manufacturer
1	目方	めかた	weight
1	恵み	めぐみ	blessing
1	恵む	めぐむ	to bless, to show mercy to
1	目覚しい	めざましい	brilliant, remarkable
1	目覚める	めざめる	to wake up
1	召す	めす	to call, to send for, to put on
1	雌	めす	female (animal)
1	目付き	めつき	look, expression of the eyes, eyes
1	滅亡	めつぼう	downfall, collapse, destruction
1	メディア	メディア	media
1	目途	めど	goal, outlook
1	目盛	めもり	scale, gradations
1	メロディー	メロディー	melody
1	面会	めんかい	interview
1	免除	めんじょ	exemption, exoneration, discharge
1	面する	めんする	to face on, to look out on to
1	面目	めんぼく	face, honor, reputation
1	面目	めんもく	face, honor, reputation
1	～網	～もう	~ network
1	設ける	もうける	to create, to establish
1	申し入れる	もうしいれる	to propose, to suggest
1	申込	もうしこみ	application, request, proposal
1	申出	もうしで	request, claim, report
1	申し出る	もうしでる	to report to, to tell, to suggest
1	申し分	もうしぶん	objection, shortcomings
1	盲点	もうてん	blind spot
1	猛烈	もうれつ	violent, vehement, rage
1	モーテル	モーテル	motel
1	もがく	もがく	to struggle, to wriggle, to be impatient
1	目録	もくろく	catalogue, catalog, list
1	目論見	もくろみ	a plan, a scheme, intention
1	模型	もけい	model, dummy, marquette
1	模索	もさく	groping (for)
1	もしかして	もしかして	perhaps, possibly
1	もしくは	もしくは	or, otherwise
1	もたらす	もたらす	to bring, to take, to bring about
1	持ち切り	もちきり	hot topic, talk of the town
1	目下	もっか	at present, now
1	専ら	もっぱら	wholly, solely, entirely
1	もてなす	もてなす	to entertain, to make welcome
1	もてる	もてる	to be well liked, to be popular
1	モニター	モニター	(computer) monitor
1	物好き	ものずき	(idle) curiosity
1	物足りない	ものたりない	unsatisfied, unsatisfactory
1	もはや	もはや	already, now
1	模範	もはん	model, example
1	模倣	もほう	imitation, copying
1	もめる	もめる	to disagree, to dispute
1	股	もも	thigh, femur
1	腿	もも	thigh, femur
1	催す	もよおす	to hold (a meeting), to give (a dinner)
1	漏らす	もらす	to let leak, to reveal
1	盛り上がる	もりあがる	to rouse, to swell, to rise
1	漏る	もる	to leak, to run out
1	漏れる	もれる	to leak out, to escape, to filter out
1	脆い	もろい	brittle, fragile, tender-hearted
1	もろに	もろに	completely, altogether, bodily
1	矢	や	arrow
1	野外	やがい	fields, outskirts, open air, suburbs
1	～薬	～やく	medicine
1	夜具	やぐ	bedding
1	役職	やくしょく	post, managerial position, official position
1	役場	やくば	town hall
1	やけに	やけに	sure, very
1	屋敷	やしき	mansion
1	養う	やしなう	to rear, to maintain, to cultivate
1	野心	やしん	ambition, aspiration
1	安っぽい	やすっぽい	cheap-looking, tawdry
1	休める	やすめる	to rest, to suspend, to give relief
1	野生	やせい	wild
1	奴	やつ	(vulg.) fellow, guy, chap
1	闇	やみ	darkness, shady, illegal
1	病む	やむ	to fall ill, to be ill
1	ややこしい	ややこしい	puzzling, tangled, complicated, complex
1	やりとおす	やりとおす	to carry through, to achieve, to complete
1	やりとげる	やりとげる	to accomplish
1	和らげる	やわらげる	to soften, to moderate, to relieve
1	ヤング	ヤング	young
1	～油	～ゆ	~ oil
1	優位	ゆうい	predominance, ascendancy, superiority
1	憂鬱	ゆううつ	depression, melancholy
1	有益	ゆうえき	beneficial, profitable
1	優越	ゆうえつ	supremacy, predominance, being superior to
1	勇敢	ゆうかん	bravery, heroism, gallantry
1	夕暮れ	ゆうぐれ	evening, (evening) twilight
1	融資	ゆうし	financing, loan
1	有する	ゆうする	to own, to be endowed with
1	優勢	ゆうせい	superiority, superior power, predominance
1	優先	ゆうせん	preference, priority
1	誘導	ゆうどう	guidance, leading, inducement
1	融通	ゆうずう	adaptability, versatility, finance
1	優美	ゆうび	grace, refinement, elegance
1	有望	ゆうぼう	good prospects, full of hope, promising
1	遊牧	ゆうぼく	nomadism
1	夕焼け	ゆうやけ	sunset
1	有力	ゆうりょく	influence, prominence; potent
1	幽霊	ゆうれい	ghost, specter, phantom
1	誘惑	ゆうわく	temptation, allurement, lure
1	故	ゆえ	reason, cause, circumstances
1	歪む	ゆがむ	to warp, to be crooked, to be distorted
1	揺さぶる	ゆさぶる	to shake, to jolt, to rock, to swing
1	濯ぐ	ゆすぐ	to rinse, to wash out
1	ゆとり	ゆとり	reserve, affluence, time (to spare)
1	ユニーク	ユニーク	unique
1	ユニフォーム	ユニフォーム	uniform
1	指差す	ゆびさす	to point at
1	弓	ゆみ	bow
1	揺らぐ	ゆらぐ	to swing, to sway, to shake
1	緩む	ゆるむ	to become loose, to slacken
1	緩める	ゆるめる	to loosen, to slow down
1	緩やか	ゆるやか	lenient
1	要因	よういん	primary factor, main cause
1	溶液	ようえき	solution
1	用件	ようけん	business
1	養護	ようご	protection, nursing, protective care
1	用紙	ようし	a form
1	様式	ようしき	style, form, pattern
1	要する	ようする	to demand, to require, to take
1	要請	ようせい	claim, demand, request, application
1	様相	ようそう	aspect
1	用品	ようひん	articles, supplies, parts
1	洋風	ようふう	western style
1	用法	ようほう	directions, rules of use
1	要望	ようぼう	demand for, request
1	余暇	よか	leisure, leisure time, spare time
1	予感	よかん	presentiment, premonition
1	余興	よきょう	side show, entertainment
1	預金	よきん	deposit, bank account
1	欲	よく	greed, wants
1	抑圧	よくあつ	restraint, oppression, suppression
1	浴室	よくしつ	bathroom, bath
1	抑制	よくせい	control, restraint, suppression
1	欲深い	よくふかい	greedy
1	欲望	よくぼう	desire, appetite
1	避ける	よける	to avoid (physical contact with; to ward off, to avert
1	予言	よげん	prediction, promise, prognostication
1	横綱	よこづな	sumo grand champion
1	汚れ	よごれ	dirt, filth
1	よし (かん)	よし (かん)	all right!
1	良し	よし	all right!
1	善し悪し	よしあし	good or bad, merits or demerits, quality
1	余所見	よそみ	looking away, looking aside
1	余地	よち	place, room, margin
1	よって (よりどころ)	よって (よりどころ)	therefore, consequently
1	与党	よとう	government party, (ruling) party in power, government
1	呼び止める	よびとめる	to flag down
1	夜更し	よふかし	staying up late, keeping late hours
1	夜更け	よふけ	late at night
1	余程	よほど	very, much, to a large extent, quite
1	読み上げる	よみあげる	to read out loud (and clearly), to call a roll
1	～寄り	～より	near to ~ (e.g., North by East)
1	寄り掛かる	よりかかる	to lean against, to recline on, to lean on, to rely on
1	世論	よろん	public opinion
1	弱る	よわる	to weaken, to be troubled, to be emaciated
1	来場	らいじょう	attendance
1	ライス	ライス	rice
1	酪農	らくのう	dairy farming
1	落下	らっか	fall, drop, come down
1	楽観	らっかん	optimism
1	ランプ	ランプ	lamp; ramp
1	濫用	らんよう	abuse, misuse, using to excess
1	リード	リード	lead; reed
1	理屈	りくつ	theory, reason
1	利子	りし	interest (bank)
1	利潤	りじゅん	profit, returns
1	理性	りせい	reason, sense
1	利息	りそく	interest (bank)
1	立体	りったい	solid body
1	立方	りっぽう	cube
1	立法	りっぽう	legislation, lawmaking
1	利点	りてん	advantage, point in favor
1	略奪	りゃくだつ	pillage, looting, robbery
1	略語	りゃくご	abbreviation, acronym
1	流通	りゅうつう	circulation of money or goods, distribution
1	領域	りょういき	area, territory, region
1	了解	りょうかい	comprehension, consent, understanding
1	領海	りょうかい	territorial waters
1	両極	りょうきょく	both extremities, north and south poles
1	良好	りょうこう	favorable, satisfactory
1	良識	りょうしき	good sense
1	良質	りょうしつ	good quality, superior quality
1	了承	りょうしょう	acknowledgment, understanding
1	良心	りょうしん	conscience
1	領地	りょうち	territory
1	領土	りょうど	territory, possession
1	両立	りょうりつ	compatibility, coexistence, standing together
1	旅客	りょかく	passenger
1	旅券	りょけん	passport
1	履歴	りれき	personal history, background, log
1	理論	りろん	theory
1	林業	りんぎょう	forestry
1	類	るい	kind, class, family
1	類推	るいすい	analogy
1	類似	るいじ	analogous
1	ルーズ	ルーズ	loose
1	冷酷	れいこく	cruelty, coldheartedness, ruthless
1	冷蔵	れいぞう	refrigeration
1	冷淡	れいたん	coolness, indifference
1	レース	レース	race; lace
1	レギュラー	レギュラー	regular
1	レッスン	レッスン	lesson
1	レディー	レディー	lady
1	レバー	レバー	lever; liver
1	恋愛	れんあい	love, romance
1	バッテリー	バッテリー	battery
1	バット	バット	bat, vat
1	発病	はつびょう	attack, to become sick
1	初耳	はつみみ	something heard for the first time
1	果て	はて	the end, the extremity, the limit(s)
1	果てる	はてる	to end, to be finished, to be exhausted
1	ばてる	ばてる	to be exhausted, to be worn out
1	パトカー	パトカー	patrol car
1	甚だ	はなはだ	very, greatly, exceedingly
1	華々しい	はなばなしい	brilliant, magnificent, spectacular
1	花びら	はなびら	(flower) petal
1	華やか	はなやか	brilliant, gorgeous, florid
1	阻む	はばむ	to keep someone from doing, to stop, to oppose
1	浜	はま	beach, seashore
1	浜辺	はまべ	beach, foreshore
1	はまる	はまる	to get into, to go into, to fit, to be fit for, to suit
1	早める	はやめる	to hasten, to quicken, to accelerate
1	腹立ち	はらだち	anger
1	原っぱ	はらっぱ	open field, empty lot, plain
1	はらはら	はらはら	feel nervous
1	ばらまく	ばらまく	to disseminate, to scatter
1	張り紙	はりがみ	notice, poster
1	遥か	はるか	far, far-away, distant
1	破裂	はれつ	explosion, rupture, break off
1	腫れる	はれる	to swell (from inflammation, to become swollen)
1	繁栄	はんえい	prospering, prosperity, flourishing
1	版画	はんが	art print
1	ハンガー	ハンガー	(coat) hanger
1	反感	はんかん	antipathy, revolt, animosity
1	反響	はんきょう	echo, reverberation, repercussion
1	パンク	パンク	puncture, bursting; punk
1	反撃	はんげき	counterattack, counteroffensive, counterblow
1	判決	はんけつ	judicial decision, judgment, sentence, decree
1	反射	はんしゃ	reflection, reverberation
1	繁盛	はんじょう	prosperity, flourishing, thriving
1	繁殖	はんしょく	breed, multiply, propagation
1	反する	はんする	to be inconsistent with, to oppose, to contradict
1	判定	はんてい	judgment, decision, award, verdict
1	万人	ばんにん	all people, everybody, 10000 people
1	晩年	ばんねん	(one's) last years
1	反応	はんのう	reaction, response
1	万能	ばんのう	all-purpose, almighty, omnipotent
1	半端	はんぱ	fragment, fraction, incompleteness
1	反発	はんぱつ	repelling, rebound, oppose
1	反乱	はんらん	rebellion, revolt, uprising
1	氾濫	はんらん	overflowing, flood
1	美	び	beauty
1	ひいては	ひいては	not only…but also, in addition to, consequently
1	ビールス	ビールス	virus
1	控室	ひかえしつ	waiting room
1	控える	ひかえる	to hold back; to make notes
1	悲観	ひかん	pessimism, disappointment
1	引き上げる	ひきあげる	to withdraw, to leave, to pull out
1	率いる	ひきいる	to lead, to spearhead (a group), to command (troops)
1	引き起こす	ひきおこす	to cause
1	引下げる	ひきさげる	to pull down, to lower, to reduce, to withdraw
1	引きずる	ひきずる	to drag along, to pull, to prolong
1	引取る	ひきとる	to take back; to adopt; to leave
1	否決	ひけつ	rejection, negation, voting down
1	日頃	ひごろ	normally, habitually
1	久しい	ひさしい	long, long-continued, old (story)
1	悲惨	ひさん	tragedy, disaster; misery, wretched, pitiful
1	ビジネス	ビジネス	business
1	比重	ひじゅう	specific gravity
1	美術	びじゅつ	art, fine arts
1	秘書	ひしょ	(private) secretary
1	微笑	びしょう	smile
1	歪む	ひずむ	to warp, to be distorted
1	密か	ひそか	secret, private, surreptitious
1	浸す	ひたす	to soak, to dip, to drench
1	ひたすら	ひたすら	nothing but, earnestly, intently
1	左利き	ひだりきき	left-handedness, sake drinker, left-hander
1	引っ掻く	ひっかく	to scratch
1	必修	ひっしゅう	required (subject)
1	びっしょり	びっしょり	wet through, drenched
1	必然	ひつぜん	inevitable, necessary
1	匹敵	ひってき	comparing with, rival, equal
1	一息	ひといき	a breath, a pause, an effort
1	人影	ひとかげ	man's shadow, soul
1	人柄	ひとがら	personality, character
1	人気	ひとけ	sign of life
1	一頃	ひところ	once, some time ago
1	人質	ひとじち	hostage
1	一筋	ひとすじ	a line, earnestly, blindly, straightforwardly
1	人目	ひとめ	glimpse, public gaze
1	日取り	ひどり	fixed date, appointed day
1	雛	ひな	young bird, chick, doll
1	雛祭	ひなまつり	Girls' (dolls') Festival
1	日向	ひなた	sunny place, in the sun
1	非難	ひなん	blame, attack, criticism
1	避難	ひなん	taking refuge, finding shelter
1	日の丸	ひのまる	the Japanese flag
1	火花	ひばな	spark
1	ひび (かべの～)	ひび (かべの～)	crack, fissure, flaw
1	悲鳴	ひめい	shriek, scream
1	冷やかす	ひやかす	to banter, to make fun of, to jeer at, to cool, to refrigerate
1	日焼け	ひやけ	sunburn
1	標語	ひょうご	motto, slogan, catchword
1	描写	びょうしゃ	depiction, description, portrayal
1	ひょっと	ひょっと	possibly, accidentally
1	びら	びら	handout, leaflet
1	平たい	ひらたい	flat, even, level
1	びり	びり	last on the list, at the bottom
1	比率	ひりつ	ratio, proportion, percentage
/* @arkzen:file:words:end */

/* @arkzen:file:kanji
path: public/data/kanji.tsv
*/
# level, kanji, on, kun, meaning, strokes. KANJIDIC (EDRDG, CC BY-SA 4.0) via kanji-data (MIT)
5	日	にち、じつ	ひ	Day, Sun, Japan, Counter For Days	4
5	一	いち、いつ	ひと-、ひと.つ	One, One Radical (no.1)	1
5	国	こく	くに	Country	8
5	人	じん、にん	ひと	Person	2
5	年	ねん	とし	Year, Counter For Years	6
5	大	だい、たい	おお-、おお.きい	Large, Big	3
5	十	じゅう、じっ、じゅっ	とお、と	Ten	2
5	二	に、じ	ふた、ふた.つ、ふたたび	Two, Two Radical (no. 7)	2
5	本	ほん	もと	Book, Present, Main, Origin, True, Real, Counter For Long Cylindrical Things	5
5	中	ちゅう	なか、うち、あた.る	In, Inside, Middle, Mean, Center	4
5	長	ちょう	なが.い、おさ	Long, Leader, Superior, Senior	8
5	出	しゅつ、すい	で.る、だ.す、い.でる、い.だす	Exit, Leave, Go Out, Come Out, Put Out, Protrude	5
5	三	さん、ぞう	み、み.つ、みっ.つ	Three	3
5	時	じ	とき	Time, Hour	10
5	行	こう、ぎょう、あん	い.く、ゆ.く、おこな.う、おこ.なう	Going, Journey, Carry Out, Conduct, Act, Line, Row, Bank	6
5	見	けん	み.る、み.える、み.せる	See, Hopes, Chances, Idea, Opinion, Look At, Visible	7
5	月	げつ、がつ	つき	Month, Moon	4
5	後	ご、こう	のち、うし.ろ、うしろ、あと、おく.れる	Behind, Back, Later	9
5	前	ぜん	まえ	In Front, Before	9
5	生	せい、しょう	い.きる、い.かす、い.ける、う.まれる、うま.れる、う.まれ、うまれ、う.む、お.う、は.える、は.やす、き、なま、なま-、な.る、な.す、む.す	Life, Genuine, Birth	5
5	五	ご	いつ、いつ.つ	Five	4
5	間	かん、けん	あいだ、ま、あい	Interval, Space	12
5	上	じょう、しょう、しゃん	うえ、うわ-、かみ、あ.げる、あ.がる、あ.がり、のぼ.る、のぼ.り、のぼ.せる、のぼ.す、たてまつ.る	Above, Up	3
5	東	とう	ひがし	East	8
5	四	し	よ、よ.つ、よっ.つ、よん	Four	5
5	今	こん、きん	いま	Now	4
5	金	きん、こん、ごん	かね、かな-	Gold	8
5	九	きゅう、く	ここの、ここの.つ	Nine	2
5	入	にゅう、じゅ	い.る、い.れる、はい.る	Enter, Insert	2
5	学	がく	まな.ぶ	Study, Learning, Science	8
5	高	こう	たか.い、たか、たか.まる、たか.める	Tall, High, Expensive	10
5	円	えん	まる.い、まる、まど、まど.か、まろ.やか	Circle, Yen, Round	4
5	子	し、す、つ	こ、ね	Child, Sign Of The Rat, 11pm-1am, First Sign Of Chinese Zodiac	3
5	外	がい、げ	そと、ほか、はず.す、はず.れる、と-	Outside	5
5	八	はち	や、や.つ、やっ.つ、よう	Eight, Eight Radical (no. 12)	2
5	六	ろく、りく	む、む.つ、むっ.つ、むい	Six	4
5	下	か、げ	した、しも、もと、さ.げる、さ.がる、くだ.る、くだ.り、くだ.す、くだ.さる、お.ろす、お.りる	Below, Down, Descend, Give, Low, Inferior	3
5	来	らい、たい	く.る、きた.る、きた.す、き.たす、き.たる、き、こ	Come, Due, Next, Cause, Become	7
5	気	き、け	いき	Spirit, Mind, Air, Atmosphere, Mood	6
5	小	しょう	ちい.さい、こ-、お-、さ-	Little, Small	3
5	七	しち	なな、なな.つ、なの	Seven	2
5	山	さん、せん	やま	Mountain	3
5	話	わ	はな.す、はなし	Tale, Talk	13
5	女	じょ、にょ、にょう	おんな、め	Woman, Female	3
5	北	ほく	きた	North	5
5	午	ご	うま	Noon, Sign Of The Horse, 11am-1pm, Seventh Sign Of Chinese Zodiac	4
5	百	ひゃく、びゃく	もも	Hundred	6
5	書	しょ	か.く	Write	10
5	先	せん	さき、ま.ず	Before, Ahead, Previous, Future, Precedence	6
5	名	めい、みょう	な	Name, Noted, Distinguished, Reputation	6
5	川	せん	かわ	Stream, River, River Or Three-stroke River Radical (no. 47)	3
5	千	せん	ち	Thousand	3
5	水	すい	みず、みず-	Water	4
5	半	はん	なか.ば	Half, Middle, Odd Number, Semi-, Part-	5
5	男	だん、なん	おとこ、お	Male	7
5	西	せい、さい、す	にし	West, Spain	6
5	電	でん		Electricity	13
5	校	こう、きょう		Exam, School, Printing, Proof, Correction	10
5	語	ご	かた.る、かた.らう	Word, Speech, Language	14
5	土	ど、と	つち	Soil, Earth, Ground, Turkey	3
5	木	ぼく、もく	き、こ-	Tree, Wood	4
5	聞	ぶん、もん	き.く、き.こえる	Hear, Ask, Listen	14
5	食	しょく、じき	く.う、く.らう、た.べる、は.む	Eat, Food	9
5	車	しゃ	くるま	Car	7
5	何	か	なに、なん、なに-、なん-	What	7
5	南	なん、な	みなみ	South	9
5	万	まん、ばん	よろず	Ten Thousand, 10,000	3
5	毎	まい	ごと	Every	6
5	白	はく、びゃく	しろ、しら-、しろ.い	White	5
5	天	てん	あまつ、あめ、あま-	Heavens, Sky, Imperial	4
5	母	ぼ	はは、も	Mother	5
5	火	か	ひ、ほ-	Fire	4
5	右	う、ゆう	みぎ	Right	5
5	読	どく、とく、とう	よ.む	Read	14
5	友	ゆう	とも	Friend	4
5	左	さ、しゃ	ひだり	Left	5
5	休	きゅう	やす.む、やす.まる、やす.める	Rest, Day Off, Retire, Sleep	6
5	父	ふ	ちち	Father	4
5	雨	う	あめ、あま-	Rain	8
4	会	かい、え	あ.う、あ.わせる、あつ.まる	Meeting, Meet, Party, Association, Interview, Join	6
4	同	どう	おな.じ	Same, Agree, Equal	6
4	事	じ、ず	こと、つか.う、つか.える	Matter, Thing, Fact, Business, Reason, Possibly	8
4	自	じ、し	みずか.ら、おの.ずから、おの.ずと	Oneself	6
4	社	しゃ	やしろ	Company, Firm, Office, Association, Shrine	7
4	発	はつ、ほつ	た.つ、あば.く、おこ.る、つか.わす、はな.つ	Departure, Discharge, Publish, Emit, Start From, Disclose, Counter For Gunshots	9
4	者	しゃ	もの	Someone, Person	8
4	地	ち、じ		Ground, Earth	6
4	業	ぎょう、ごう	わざ	Business, Vocation, Arts, Performance	13
4	方	ほう	かた	Direction, Person, Alternative	4
4	新	しん	あたら.しい、あら.た、あら-、にい-	New	13
4	場	じょう、ちょう	ば	Location, Place	12
4	員	いん		Employee, Member, Number, The One In Charge	10
4	立	りつ、りゅう、りっとる	た.つ、た.ち-、た.てる、た.て-、たて-	Stand Up, Rise, Set Up, Erect	5
4	開	かい	ひら.く、ひら.き、ひら.ける、あ.く、あ.ける	Open, Unfold, Unseal	12
4	手	しゅ、ず	て、て-、た-	Hand	4
4	力	りょく、りき、りい	ちから	Power, Strength, Strong, Strain, Bear Up, Exert	2
4	問	もん	と.う、と.い、とん	Question, Ask, Problem	11
4	代	だい、たい	か.わる、かわ.る、かわ.り、か.わり、か.える、よ、しろ	Substitute, Change, Convert, Replace, Period, Age, Counter For Decades Of Ages, Eras, Etc., Generation, Charge, Rate, Fee	5
4	明	めい、みょう、みん	あ.かり、あか.るい、あか.るむ、あか.らむ、あき.らか、あ.ける、あ.く、あ.くる、あ.かす	Bright, Light	8
4	動	どう	うご.く、うご.かす	Move, Motion, Change, Confusion, Shift, Shake	11
4	京	きょう、けい、きん	みやこ	Capital, 10**16	8
4	目	もく、ぼく	め、ま-	Eye, Class, Look, Insight, Experience, Care, Favor	5
4	通	つう、つ	とお.る、とお.り、とお.す、とお.し、かよ.う	Traffic, Pass Through, Avenue, Commute, Counter For Letters, Notes, Documents, Etc.	10
4	言	げん、ごん	い.う、こと	Say, Word	7
4	理	り	ことわり	Logic, Arrangement, Reason, Justice, Truth	11
4	体	たい、てい	からだ、かたち	Body, Substance, Object, Reality, Counter For Images	7
4	田	でん	た	Rice Field, Rice Paddy	5
4	主	しゅ、す、しゅう	ぬし、おも、あるじ	Lord, Chief, Master, Main Thing, Principal	5
4	題	だい		Topic, Subject	18
4	意	い		Idea, Mind, Heart, Taste, Thought, Desire, Care, Liking	13
4	不	ふ、ぶ		Negative, Non-, Bad, Ugly, Clumsy	4
4	作	さく、さ	つく.る、つく.り	Make, Production, Prepare, Build	7
4	用	よう	もち.いる	Utilize, Business, Service, Use, Employ	5
4	度	ど、と、たく	たび	Degrees, Occurrence, Time, Counter For Occurrences, Consider, Attitude	9
4	強	きょう、ごう	つよ.い、つよ.まる、つよ.める、し.いる、こわ.い	Strong	11
4	公	こう、く	おおやけ	Public, Prince, Official, Governmental	4
4	持	じ	も.つ、も.てる	Hold, Have	9
4	野	や、しょ	の、の-	Plains, Field, Rustic, Civilian Life	11
4	以	い	もっ.て	By Means Of, Because, In View Of, Compared With	5
4	思	し	おも.う、おもえら.く、おぼ.す	Think	9
4	家	か、け	いえ、や、うち	House, Home, Family, Professional, Expert, Performer	10
4	世	せい、せ、そう	よ	Generation, World, Society, Public	5
4	多	た	おお.い、まさ.に、まさ.る	Many, Frequent, Much	6
4	正	せい、しょう	ただ.しい、ただ.す、まさ、まさ.に	Correct, Justice, Righteous, 10**40	5
4	安	あん	やす.い、やす.まる、やす、やす.らか	Relax, Cheap, Low, Quiet, Rested, Contented, Peaceful	6
4	院	いん		Inst., Institution, Temple, Mansion, School	10
4	心	しん	こころ	Heart, Mind, Spirit, Heart Radical (no. 61)	4
4	界	かい		World, Boundary	9
4	教	きょう	おし.える、おそ.わる	Teach, Faith, Doctrine	11
4	文	ぶん、もん	ふみ、あや	Sentence, Literature, Style, Art, Decoration, Figures, Plan, Literary Radical (no. 67)	4
4	元	げん、がん	もと	Beginning, Former Time, Origin	4
4	重	じゅう、ちょう	え、おも.い、おも.り、おも.なう、かさ.ねる、かさ.なる、おも	Heavy, Important, Esteem, Respect, Heap Up, Pile Up, Nest Of Boxes, -fold	9
4	近	きん、こん	ちか.い	Near, Early, Akin, Tantamount	7
4	考	こう	かんが.える、かんが.え	Consider, Think Over	6
4	画	が、かく、え、かい	えが.く、かく.する、かぎ.る、はかりごと、はか.る	Brush-stroke, Picture	8
4	海	かい	うみ	Sea, Ocean	9
4	売	ばい	う.る、う.れる	Sell	7
4	知	ち	し.る、し.らせる	Know, Wisdom	8
4	道	どう、とう	みち、いう	Road-way, Street, District, Journey, Course, Moral, Teachings	12
4	集	しゅう	あつ.まる、あつ.める、つど.う	Gather, Meet, Congregate, Swarm, Flock	12
4	別	べつ	わか.れる、わ.ける	Separate, Branch Off, Diverge, Fork, Another, Extra, Specially	7
4	物	ぶつ、もつ	もの、もの-	Thing, Object, Matter	8
4	使	し	つか.う、つか.い	Use, Send On A Mission, Order, Messenger, Envoy, Ambassador, Cause	8
4	品	ひん、ほん	しな	Goods, Refinement, Dignity, Article, Counter For Meal Courses	9
4	計	けい	はか.る、はか.らう	Plot, Plan, Scheme, Measure	9
4	死	し	し.ぬ、し.に-	Death, Die	6
4	特	とく		Special	10
4	私	し	わたくし、わたし	Private, I, Me	7
4	始	し	はじ.める、はじ.まる	Commence, Begin	8
4	朝	ちょう	あさ	Morning, Dynasty, Regime, Epoch, Period, (north) Korea	12
4	運	うん	はこ.ぶ	Carry, Luck, Destiny, Fate, Lot, Transport, Progress, Advance	12
4	終	しゅう	お.わる、おわ.る、お.える、つい、つい.に	End, Finish	11
4	台	だい、たい	うてな、われ、つかさ	Pedestal, A Stand, Counter For Machines And Vehicles	5
4	広	こう	ひろ.い、ひろ.まる、ひろ.める、ひろ.がる、ひろ.げる	Wide, Broad, Spacious	5
4	住	じゅう、ぢゅう、ちゅう	す.む、す.まう	Dwell, Reside, Live, Inhabit	7
4	真	しん	ま、ま-、まこと	True, Reality, Buddhist Sect	10
4	有	ゆう、う	あ.る	Possess, Have, Exist, Happen, Occur, Approx	6
4	口	こう、く	くち	Mouth	3
4	少	しょう	すく.ない、すこ.し	Few, Little	4
4	町	ちょう	まち	Town, Village, Block, Street	7
4	料	りょう		Fee, Materials	10
4	工	こう、く、ぐ		Craft, Construction, Katakana E Radical (no. 48)	3
4	建	けん、こん	た.てる、た.て、た.つ	Build	9
4	空	くう	そら、あ.く、あ.き、あ.ける、から、す.く、す.かす、むな.しい	Empty, Sky, Void, Vacant, Vacuum	8
4	急	きゅう	いそ.ぐ、いそ.ぎ、せ.く	Hurry, Emergency, Sudden, Steep	9
4	止	し	と.まる、と.める、とど.める、とど.め、とど.まる、や.める、や.む、よ.す	Stop, Halt	4
4	送	そう	おく.る	Escort, Send	9
4	切	せつ、さい	き.る、き.り、き.れる、き.れ	Cut, Cutoff, Be Sharp	4
4	転	てん	ころ.がる、ころ.げる、ころ.がす、ころ.ぶ、まろ.ぶ、うたた、うつ.る、くる.めく	Revolve, Turn Around, Change	11
4	研	けん	と.ぐ	Polish, Study Of, Sharpen	9
4	足	そく	あし、た.りる、た.る、た.す	Leg, Foot, Be Sufficient, Counter For Pairs Of Footwear	7
4	究	きゅう、く	きわ.める	Research, Study	7
4	楽	がく、らく、ごう	たの.しい、たの.しむ、この.む	Music, Comfort, Ease	13
4	起	き	お.きる、お.こる、お.こす、おこ.す、た.つ	Rouse, Wake Up, Get Up	10
4	着	ちゃく、じゃく	き.る、き.せる、つ.く、つ.ける	Don, Arrive, Wear, Counter For Suits Of Clothing	12
4	店	てん	みせ、たな	Store, Shop	8
4	病	びょう、へい	や.む、やまい	Ill, Sick	10
4	質	しつ、しち、ち	たち、ただ.す、もと、わりふ	Substance, Quality, Matter, Temperament	15
4	待	たい	ま.つ	Wait, Depend On	9
4	試	し	こころ.みる、ため.す	Test, Try, Attempt, Experiment, Ordeal	13
4	族	ぞく		Tribe, Family	11
4	銀	ぎん	しろがね	Silver	14
4	早	そう、さっ	はや.い、はや、はや-、はや.まる、はや.める、さ-	Early, Fast	6
4	映	えい	うつ.る、うつ.す、は.える	Reflect, Reflection, Projection	9
4	親	しん	おや、おや-、した.しい、した.しむ	Parent, Intimacy, Relative, Familiarity, Dealer (cards)	16
4	験	けん、げん	あかし、しるし、ため.す、ためし	Verification, Effect, Testing	18
4	英	えい	はなぶさ	England, English, Hero, Outstanding, Calyx	8
4	医	い	い.やす、い.する、くすし	Doctor, Medicine	7
4	仕	し、じ	つか.える	Attend, Doing, Official, Serve	5
4	去	きょ、こ	さ.る	Gone, Past, Quit, Leave, Elapse, Eliminate, Divorce	5
4	味	み	あじ、あじ.わう	Flavor, Taste	8
4	写	しゃ、じゃ	うつ.す、うつ.る、うつ-、うつ.し	Copy, Be Photographed, Describe	5
4	字	じ	あざ、あざな	Character, Letter, Word, Section Of Village	6
4	答	とう	こた.える、こた.え	Solution, Answer	12
4	夜	や	よ、よる	Night, Evening	8
4	音	おん、いん	おと、ね	Sound, Noise	9
4	注	ちゅう	そそ.ぐ、さ.す、つ.ぐ	Pour, Irrigate, Shed (tears), Flow Into, Concentrate On, Notes, Comment, Annotate	8
4	帰	き	かえ.る、かえ.す、おく.る、とつ.ぐ	Homecoming, Arrive At, Lead To, Result In	10
4	古	こ	ふる.い、ふる-	Old	5
4	歌	か	うた、うた.う	Song, Sing	14
4	買	ばい	か.う	Buy	12
4	悪	あく、お	わる.い、わる-、あ.し、にく.い、ああ、いずくに、いずくんぞ、にく.む	Bad, Vice, Rascal, False, Evil, Wrong	11
4	図	ず、と	え、はか.る	Map, Drawing, Plan, Extraordinary, Audacious	7
4	週	しゅう		Week	11
4	室	しつ	むろ	Room, Apartment, Chamber, Greenhouse, Cellar	9
4	歩	ほ、ぶ、ふ	ある.く、あゆ.む	Walk, Counter For Steps	8
4	風	ふう、ふ	かぜ、かざ-	Wind, Air, Style, Manner	9
4	紙	し	かみ	Paper	10
4	黒	こく	くろ、くろ.ずむ、くろ.い	Black	11
4	花	か、け	はな	Flower	7
4	春	しゅん	はる	Springtime, Spring (season)	9
4	赤	せき、しゃく	あか、あか-、あか.い、あか.らむ、あか.らめる	Red	7
4	青	せい、しょう	あお、あお-、あお.い	Blue, Green	8
4	館	かん	やかた、たて	Building, Mansion, Large Building, Palace	16
4	屋	おく	や	Roof, House, Shop, Dealer, Seller	9
4	色	しょく、しき	いろ	Color	6
4	走	そう	はし.る	Run	7
4	秋	しゅう	あき、とき	Autumn	9
4	夏	か、が、げ	なつ	Summer	10
4	習	しゅう、じゅ	なら.う、なら.い	Learn	11
4	駅	えき		Station	14
4	洋	よう		Ocean, Sea, Foreign, Western Style	9
4	旅	りょ	たび	Trip, Travel	10
4	服	ふく		Clothing, Admit, Obey, Discharge	8
4	夕	せき	ゆう	Evening	3
4	借	しゃく	か.りる	Borrow, Rent	10
4	曜	よう		Weekday	18
4	飲	いん、おん	の.む	Drink, Smoke, Take	12
4	肉	にく	しし	Meat	6
4	貸	たい	か.す、か.し-、かし-	Lend	12
4	堂	どう		Public Chamber, Hall	11
4	鳥	ちょう	とり	Bird, Chicken	11
4	飯	はん	めし	Meal, Boiled Rice	12
4	勉	べん	つと.める	Exertion, Endeavour, Encourage, Strive, Make Effort, Diligent	10
4	冬	とう	ふゆ	Winter	5
4	昼	ちゅう	ひる	Daytime, Noon	9
4	茶	ちゃ、さ		Tea	9
4	弟	てい、だい、で	おとうと	Younger Brother, Faithful Service To Elders	7
4	牛	ぎゅう	うし	Cow	4
4	魚	ぎょ	うお、さかな	Fish	11
4	兄	けい、きょう	あに	Elder Brother, Big Brother	5
4	犬	けん	いぬ、いぬ-	Dog	4
4	妹	まい	いもうと	Younger Sister	8
4	姉	し	あね、はは	Elder Sister	8
4	漢	かん		Sino-, China	13
3	政	せい、しょう	まつりごと、まん	Politics, Government	9
3	議	ぎ		Deliberation, Consultation, Debate, Consideration	20
3	民	みん	たみ	People, Nation, Subjects	5
3	連	れん	つら.なる、つら.ねる、つ.れる	Take Along, Lead, Join, Connect, Party, Gang, Clique	10
3	対	たい、つい	あいて、こた.える、そろ.い、つれあ.い、なら.ぶ、むか.う	Vis-a-vis, Opposite, Even, Equal, Versus, Anti-, Compare	7
3	部	ぶ		Section, Bureau, Dept, Class, Copy, Part, Portion, Counter For Copies Of A Newspaper Or Magazine	11
3	合	ごう、がっ、かっ	あ.う、あ.い、あい-、あ.わす、あ.わせる	Fit, Suit, Join, 0.1	6
3	市	し	いち	Market, City, Town	5
3	内	ない、だい	うち	Inside, Within, Between, Among, House, Home	4
3	相	そう、しょう	あい-	Inter-, Mutual, Together, Each Other, Minister Of State, Councillor, Aspect, Phase, Physiognomy	9
3	定	てい、じょう	さだ.める、さだ.まる、さだ.か	Determine, Fix, Establish, Decide	8
3	回	かい、え	まわ.る、まわ.す、まわ.し-、もとお.る、か.える	-times, Round, Game, Revolve, Counter For Occurrences	6
3	選	せん	えら.ぶ	Elect, Select, Choose, Prefer	15
3	米	べい、まい、めえとる	こめ、よね	Rice, Usa, Metre	6
3	実	じつ、しつ	み、みの.る、まこと、みの、みち.る	Reality, Truth	8
3	関	かん	せき、かか.わる、からくり、かんぬき	Connection, Barrier, Gateway, Involve, Concerning	14
3	決	けつ	き.める、き.まる、さ.く	Decide, Fix, Agree Upon, Appoint	7
3	全	ぜん	まった.く、すべ.て	Whole, Entire, All, Complete, Fulfill	6
3	表	ひょう	おもて、あらわ.す、あらわ.れる、あら.わす	Surface, Table, Chart, Diagram	8
3	戦	せん	いくさ、たたか.う、おのの.く、そよ.ぐ、わなな.く	War, Battle, Match	13
3	経	けい、きょう、きん	へ.る、た.つ、たていと、はか.る、のり	Sutra, Longitude, Pass Thru, Expire, Warp	11
3	最	さい、しゅ	もっと.も、つま	Utmost, Most, Extreme	12
3	現	げん	あらわ.れる、あらわ.す、うつつ、うつ.つ	Present, Existing, Actual	11
3	調	ちょう	しら.べる、しら.べ、ととの.う、ととの.える	Tune, Tone, Meter, Key (music), Writing Style, Prepare, Exorcise, Investigate, Harmonize, Mediate	15
3	化	か、け	ば.ける、ば.かす、ふ.ける、け.する	Change, Take The Form Of, Influence, Enchant, Delude, -ization	4
3	当	とう	あ.たる、あ.たり、あ.てる、あ.て、まさ.に、まさ.にべし	Hit, Right, Appropriate, Himself	6
3	約	やく	つづ.まる、つづ.める、つづま.やか	Promise, Approximately, Shrink	9
3	首	しゅ	くび	Neck, Counter For Songs And Poems	9
3	法	ほう、はっ、ほっ、ふらん	のり	Method, Law, Rule, Principle, Model, System	8
3	性	せい、しょう	さが	Sex, Gender, Nature	8
3	要	よう	い.る、かなめ	Need, Main Point, Essence, Pivot, Key To	9
3	制	せい		System, Law, Rule	8
3	治	じ、ち	おさ.める、おさ.まる、なお.る、なお.す	Reign, Be At Peace, Calm Down, Subdue, Quell, Govt, Cure, Heal, Rule, Conserve	8
3	務	む	つと.める	Task, Duties	11
3	成	せい、じょう	な.る、な.す	Turn Into, Become, Get, Grow, Elapse, Reach	6
3	期	き、ご		Period, Time, Date, Term	12
3	取	しゅ	と.る、と.り、と.り-、とり	Take, Fetch, Take Up	8
3	都	と、つ	みやこ	Metropolis, Capital, All, Everything	11
3	和	わ、お、か	やわ.らぐ、やわ.らげる、なご.む、なご.やか、あ.える	Harmony, Japanese Style, Peace, Soften, Japan	8
3	機	き	はた	Loom, Mechanism, Machine, Airplane, Opportunity, Potency, Efficacy, Occasion	16
3	平	へい、びょう、ひょう	たい.ら、ひら、ひら-	Even, Flat, Peace	5
3	加	か	くわ.える、くわ.わる	Add, Addition, Increase, Join, Include, Canada	5
3	受	じゅ	う.ける、う.かる	Accept, Undergo, Answer (phone), Take, Get, Catch, Receive	8
3	続	ぞく、しょく、こう、きょう	つづ.く、つづ.ける、つぐ.ない	Continue, Series, Sequel	13
3	進	しん	すす.む、すす.める	Advance, Proceed, Progress, Promote	11
3	数	すう、す、さく、そく、しゅ	かず、かぞ.える、しばしば、せ.める、わずらわ.しい	Number, Strength, Fate, Law, Figures	13
3	記	き	しる.す	Scribe, Account, Narrative	10
3	初	しょ	はじ.め、はじ.めて、はつ、はつ-、うい-	First Time, Beginning	7
3	指	し	ゆび、さ.す	Finger, Point To, Indicate, Put Into, Play (chess), Measure (ruler)	9
3	権	けん、ごん	おもり、かり、はか.る	Authority, Power, Rights	15
3	支	し	ささ.える、つか.える、か.う	Branch, Support, Sustain, Branch Radical (no. 65)	4
3	産	さん	う.む、う.まれる、うぶ-、む.す	Products, Bear, Give Birth, Yield, Childbirth, Native, Property	11
3	点	てん	つ.ける、つ.く、た.てる、さ.す、とぼ.す、とも.す、ぼち	Spot, Point, Mark, Speck, Decimal Point	9
3	報	ほう	むく.いる	Report, News, Reward, Retribution	12
3	済	さい、せい	す.む、す.まない、す.ます、すく.う、な.す、わたし、わた.る	Settle (debt, Etc.), Relieve (burden), Finish, Come To An End, Excusable, Need Not	11
3	活	かつ	い.きる、い.かす、い.ける	Lively, Resuscitation, Being Helped, Living	9
3	原	げん	はら	Meadow, Original, Primitive, Field, Plain, Prairie, Tundra, Wilderness	10
3	共	きょう	とも、とも.に	Together, Both, Neither, All, And, Alike, With	6
3	得	とく	え.る、う.る	Gain, Get, Find, Earn, Acquire, Can, May, Able To, Profit, Advantage, Benefit	11
3	解	かい、げ	と.く、と.かす、と.ける、ほど.く、ほど.ける、わか.る、さと.る	Unravel, Notes, Key, Explanation, Understanding, Untie, Undo, Solve, Answer, Cancel, Absolve, Explain, Minute	13
3	交	こう	まじ.わる、まじ.える、ま.じる、まじ.る、ま.ざる、ま.ぜる、か.わす、かわ.す、こもごも	Mingle, Mixing, Association, Coming & Going	6
3	資	し		Assets, Resources, Capital, Funds, Data, Be Conducive To, Contribute To	13
3	予	よ、しゃ	あらかじ.め	Beforehand, Previous, Myself, I	4
3	向	こう	む.く、む.い、む.ける、む.かう、む.かい、む.こう、む.こう-、むこ、むか.い	Yonder, Facing, Beyond, Confront, Defy, Tend Toward, Approach	6
3	際	さい	きわ	Occasion, Side, Edge, Verge, Dangerous, Adventurous, Indecent, Time, When	14
3	勝	しょう	か.つ、まさ.る、すぐ.れる、かつ	Victory, Win, Prevail, Excel	12
3	面	めん、べん	おも、おもて、つら	Mask, Face, Features, Surface	9
3	告	こく	つ.げる	Revelation, Tell, Inform, Announce	7
3	反	はん、ほん、たん、ほ	そ.る、そ.らす、かえ.す、かえ.る	Anti-	4
3	判	はん、ばん	わか.る	Judgement, Signature, Stamp, Seal	7
3	認	にん	みと.める、したた.める	Acknowledge, Witness, Discern, Recognize, Appreciate, Believe	14
3	参	さん、しん	まい.る、まい-、まじわる、みつ	Nonplussed, Three (in Documents), Going, Coming, Visiting, Visit, Be Defeated, Die, Be Madly In Love, Participate, Take Part In	8
3	利	り	き.く	Profit, Advantage, Benefit	7
3	組	そ	く.む、くみ	Association, Braid, Plait, Construct, Assemble, Unite, Cooperate, Grapple	11
3	信	しん		Faith, Truth, Fidelity, Trust	9
3	在	ざい	あ.る	Exist, Outskirts, Suburbs, Located In	6
3	件	けん	くだん	Affair, Case, Matter, Item	6
3	側	そく	かわ、がわ、そば	Side, Lean, Oppose, Regret	11
3	任	にん	まか.せる、まか.す	Responsibility, Duty, Term, Entrust To, Appoint	6
3	引	いん	ひ.く、ひ.き、ひ.き-、ひ.ける	Pull, Tug, Jerk, Admit, Install, Quote, Refer To	4
3	求	きゅう、ぐ	もと.める	Request, Want, Wish For, Require, Demand	7
3	所	しょ	ところ、どころ、とこ	Place, Extent	8
3	次	じ、し	つ.ぐ、つぎ	Next, Order, Sequence	6
3	昨	さく		Yesterday, Previous	9
3	論	ろん		Argument, Discourse	15
3	官	かん		Bureaucrat, The Government, Organ	8
3	増	ぞう	ま.す、ま.し、ふ.える、ふ.やす	Increase, Add, Augment, Gain, Promote	14
3	係	けい	かか.る、かかり、かか.わる	Person In Charge, Connection, Duty, Concern Oneself	9
3	感	かん		Emotion, Feeling, Sensation	13
3	情	じょう、せい	なさ.け	Feelings, Emotion, Passion, Sympathy, Circumstances, Facts	11
3	投	とう	な.げる	Throw, Discard, Abandon, Launch Into, Join, Invest In, Hurl, Give Up, Sell At A Loss	7
3	示	じ、し	しめ.す	Show, Indicate, Point Out, Express, Display	5
3	変	へん	か.わる、か.わり、か.える	Unusual, Change, Strange	9
3	打	だ、だあす	う.つ、う.ち-、ぶ.つ	Strike, Hit, Knock, Pound, Dozen	5
3	直	ちょく、じき、じか	ただ.ちに、なお.す、なお.る、なお.き、す.ぐ	Straightaway, Honesty, Frankness, Fix, Repair	8
3	両	りょう	てる、ふたつ	Both, Old Japanese Coin, Counter For Carriages (e.g., In A Train), Two	6
3	式	しき		Style, Ceremony, Rite, Function, Method, System, Form, Expression	6
3	確	かく、こう	たし.か、たし.かめる	Assurance, Firm, Tight, Hard, Solid, Confirm, Clear, Evident	15
3	果	か	は.たす、はた.す、は.てる、は.て	Fruit, Reward, Carry Out, Achieve, Complete, End, Finish, Succeed	8
3	容	よう	い.れる	Contain, Form, Looks	10
3	必	ひつ	かなら.ず	Invariably, Certain, Inevitable	5
3	演	えん		Performance, Act, Play, Render, Stage	14
3	歳	さい、せい	とし、とせ、よわい	Year-end, Age, Occasion, Opportunity	13
3	争	そう	あらそ.う、いか.でか	Contend, Dispute, Argue	6
3	談	だん		Discuss, Talk	15
3	能	のう	よ.く	Ability, Talent, Skill, Capacity	10
3	位	い	くらい、ぐらい	Rank, Grade, Throne, Crown, About, Some	7
3	置	ち	お.く	Placement, Put, Set, Deposit, Leave Behind, Keep, Employ, Pawn	13
3	流	りゅう、る	なが.れる、なが.れ、なが.す	Current, A Sink, Flow, Forfeit	10
3	格	かく、こう、きゃく、ごう		Status, Rank, Capacity, Character, Case (law, Grammar)	10
3	疑	ぎ	うたが.う	Doubt, Distrust, Be Suspicious, Question	14
3	過	か	す.ぎる、す.ごす、あやま.つ、あやま.ち、よ.ぎる	Overdo, Exceed, Go Beyond, Error	12
3	局	きょく	つぼね	Bureau, Board, Office, Affair, Conclusion, Court Lady, Lady-in-waiting, Her Apartment	7
3	放	ほう	はな.す、はな.つ、はな.れる、こ.く、ほう.る	Set Free, Release, Fire, Shoot, Emit, Banish, Liberate	8
3	常	じょう	つね、とこ-	Usual, Ordinary, Normal, Common, Regular, Continually, Always, Long-lasting	11
3	状	じょう		Status Quo, Conditions, Circumstances, Form, Appearance	7
3	球	きゅう	たま	Ball, Sphere	11
3	職	しょく、そく		Post, Employment, Work	18
3	与	よ	あた.える、あずか.る、くみ.する、ともに	Bestow, Participate In, Give, Award, Impart, Provide, Cause, Gift, Godsend	3
3	供	きょう、く、くう、ぐ	そな.える、とも	Submit, Offer, Present, Serve (meal), Accompany	8
3	役	やく、えき		Duty, War, Campaign, Drafted Labor, Office, Service, Role	7
3	構	こう	かま.える、かま.う	Posture, Build, Pretend	14
3	割	かつ	わ.る、わり、わ.り、わ.れる、さ.く	Proportion, Comparatively, Divide, Cut, Separate, Split	12
3	費	ひ	つい.やす、つい.える	Expense, Cost, Spend, Consume, Waste	12
3	付	ふ	つ.ける、つ.け、つ.け-、つ.く、つ.き	Adhere, Attach, Refer To, Append	5
3	由	ゆ、ゆう、ゆい	よし、よ.る	Wherefore, A Reason	5
3	説	せつ、ぜい	と.く	Opinion, Theory, Explanation, Rumor	14
3	難	なん	かた.い、むずか.しい、むづか.しい、むつか.しい	Difficult, Impossible, Trouble, Accident, Defect	18
3	優	ゆう、う	やさ.しい、すぐ.れる、まさ.る	Tenderness, Excel, Surpass, Actor, Superiority, Gentleness	17
3	夫	ふ、ふう、ぶ	おっと、それ	Husband, Man	4
3	収	しゅう	おさ.める、おさ.まる	Income, Obtain, Reap, Pay, Supply, Store	4
3	断	だん	た.つ、ことわ.る、さだ.める	Severance, Decline, Refuse, Apologize, Warn, Dismiss, Prohibit, Decision, Judgement, Cutting	11
3	石	せき、しゃく、こく	いし	Stone	5
3	違	い	ちが.う、ちが.い、ちが.える、たが.う、たが.える	Difference, Differ	13
3	消	しょう	き.える、け.す	Extinguish, Blow Out, Turn Off, Neutralize, Cancel	10
3	神	しん、じん	かみ、かん-、こう-	Gods, Mind, Soul	9
3	番	ばん	つが.い	Turn, Number In A Series	12
3	規	き		Standard, Measure	11
3	術	じゅつ	すべ	Art, Technique, Skill, Means, Trick, Resources, Magic	11
3	備	び	そな.える、そな.わる、つぶさ.に	Equip, Provision, Preparation	12
3	宅	たく		Home, House, Residence, Our House, My Husband	6
3	害	がい		Harm, Injury	10
3	配	はい	くば.る	Distribute, Spouse, Exile, Rationing	10
3	警	けい	いまし.める	Admonish, Commandment	19
3	育	いく	そだ.つ、そだ.ち、そだ.てる、はぐく.む	Bring Up, Grow Up, Raise, Rear	8
3	席	せき	むしろ	Seat, Mat, Occasion, Place	10
3	訪	ほう	おとず.れる、たず.ねる、と.う	Call On, Visit, Look Up, Offer Sympathy	11
3	乗	じょう、しょう	の.る、の.せる	Ride, Power, Multiplication, Record, Counter For Vehicles, Board, Mount, Join	9
3	残	ざん、さん	のこ.る、のこ.す、そこな.う、のこ.り	Remainder, Leftover, Balance	10
3	想	そう、そ	おも.う	Concept, Think, Idea, Thought	13
3	声	せい、しょう	こえ、こわ-	Voice	7
3	念	ねん		Wish, Sense, Idea, Thought, Feeling, Desire, Attention	8
3	助	じょ	たす.ける、たす.かる、す.ける、すけ	Help, Rescue, Assist	7
3	労	ろう	ろう.する、いたわ.る、いた.ずき、ねぎら、つか.れる、ねぎら.う	Labor, Thank For, Reward For, Toil, Trouble	7
3	例	れい	たと.える	Example, Custom, Usage, Precedent	8
3	然	ぜん、ねん	しか、しか.り、しか.し、さ	Sort Of Thing, So, If So, In That Case, Well	12
3	限	げん	かぎ.る、かぎ.り	Limit, Restrict, To Best Of Ability	9
3	追	つい	お.う	Chase, Drive Away, Follow, Pursue, Meanwhile	9
3	商	しょう	あきな.う	Make A Deal, Selling, Dealing In, Merchant	11
3	葉	よう	は	Leaf, Plane, Lobe, Needle, Blade, Spear, Counter For Flat Things, Fragment, Piece	12
3	伝	でん、てん	つた.わる、つた.える、つた.う、つだ.う、つて	Transmit, Go Along, Walk Along, Follow, Report, Communicate, Legend, Tradition	6
3	働	どう	はたら.く	Work, (kokuji)	13
3	形	けい、ぎょう	かた、かたち、なり	Shape, Form, Style	7
3	景	けい		Scenery, View	12
3	落	らく	お.ちる、お.ち、お.とす	Fall, Drop, Come Down, Village, Hamlet	12
3	好	こう	この.む、す.く、よ.い、い.い	Fond, Pleasing, Like Something	6
3	退	たい	しりぞ.く、しりぞ.ける、ひ.く、の.く、の.ける、ど.く	Retreat, Withdraw, Retire, Resign, Repel, Expel, Reject	9
3	頭	とう、ず、と	あたま、かしら、かぶり	Head, Counter For Large Animals	16
3	負	ふ	ま.ける、ま.かす、お.う	Defeat, Negative, -, Minus, Bear, Owe, Assume A Responsibility	9
3	渡	と	わた.る、わた.す	Transit, Ford, Ferry, Cross, Import, Deliver, Diameter, Migrate	12
3	失	しつ	うしな.う、う.せる	Lose, Error, Fault, Disadvantage, Loss	5
3	差	さ	さ.す、さ.し	Distinction, Difference, Variation, Discrepancy, Margin, Balance	10
3	末	まつ、ばつ	すえ	End, Close, Tip, Powder, Posterity	5
3	守	しゅ、す	まも.る、まも.り、もり、かみ	Guard, Protect, Defend, Obey	6
3	若	じゃく、にゃく、にゃ	わか.い、わか-、も.しくわ、も.し、も.しくは、ごと.し	Young, If, Perhaps, Possibly, Low Number, Immature	8
3	種	しゅ	たね	Species, Kind, Class, Variety, Seed	14
3	美	び、み	うつく.しい	Beauty, Beautiful	9
3	命	めい、みょう	いのち	Fate, Command, Decree, Destiny, Life, Appoint	8
3	福	ふく		Blessing, Fortune, Luck, Wealth	13
3	望	ぼう、もう	のぞ.む、もち	Ambition, Full Moon, Hope, Desire, Aspire To, Expect	11
3	非	ひ	あら.ず	Un-, Mistake, Negative, Injustice, Non-	8
3	観	かん	み.る、しめ.す	Outlook, Look, Appearance, Condition, View	18
3	察	さつ		Guess, Presume, Surmise, Judge, Understand	14
3	段	だん、たん		Grade, Steps, Stairs	9
3	横	おう	よこ	Sideways, Side, Horizontal, Width, Woof, Unreasonable, Perverse	15
3	深	しん	ふか.い、ふか.まる、ふか.める、み-	Deep, Heighten, Intensify, Strengthen	11
3	申	しん	もう.す、もう.し-、さる	Have The Honor To, Sign Of The Monkey, 3-5pm, Ninth Sign Of Chinese Zodiac	5
3	様	よう、しょう	さま、さん	Esq., Way, Manner, Situation, Polite Suffix	14
3	財	ざい、さい、ぞく	たから	Property, Money, Wealth, Assets	10
3	港	こう	みなと	Harbor	12
3	識	しき	し.る、しる.す	Discriminating, Know, Write	19
3	呼	こ	よ.ぶ	Call, Call Out To, Invite	8
3	達	たつ、だ		Accomplished, Reach, Arrive, Attain	12
3	良	りょう	よ.い、い.い	Good, Pleasing, Skilled	7
3	候	こう	そうろう	Climate, Season, Weather, Wait For, Expect	10
3	程	てい	ほど	Extent, Degree, Law, Formula, Distance, Limits, Amount	12
3	満	まん、ばん	み.ちる、み.つ、み.たす	Full, Fullness, Enough, Satisfy	12
3	敗	はい	やぶ.れる	Failure, Defeat, Reversal	11
3	値	ち	ね、あたい	Price, Cost, Value	10
3	突	とつ、か	つ.く	Stab, Protruding, Thrust, Pierce, Prick, Collision, Sudden	8
3	光	こう	ひか.る、ひかり	Ray, Light	6
3	路	ろ、る	みち	Path, Route, Road, Distance	13
3	科	か		Department, Course, Section	9
3	積	せき	つ.む、つ.もる、つ.もり	Volume, Product (x*y), Acreage, Contents, Pile Up, Stack, Load, Amass	16
3	他	た	ほか	Other, Another, The Others	5
3	処	しょ	ところ、お.る	Dispose, Manage, Deal With, Sentence, Condemn, Act, Behave, Place	5
3	太	たい、た	ふと.い、ふと.る	Plump, Thick, Big Around	4
3	客	きゃく、かく		Guest, Visitor, Customer, Client	9
3	否	ひ	いな、いや	Negate, No, Noes, Refuse, Decline, Deny	7
3	師	し	いくさ	Expert, Teacher, Master, Model, Exemplar, Army (incl. Counter), War	10
3	登	とう、と、どう、しょう、ちょう	のぼ.る、あ.がる	Ascend, Climb Up	12
3	易	えき、い	やさ.しい、やす.い	Easy, Ready To, Simple, Fortune-telling, Divination	8
3	速	そく	はや.い、はや-、はや.める、すみ.やか	Quick, Fast	10
3	存	そん、ぞん	ながら.える、あ.る、たも.つ、と.う	Exist, Suppose, Be Aware Of, Believe, Feel	6
3	飛	ひ	と.ぶ、と.ばす	Fly, Skip (pages), Scatter	9
3	殺	さつ、さい、せつ	ころ.す、そ.ぐ	Kill, Murder, Butcher, Slice Off, Split, Diminish, Reduce, Spoil	10
3	号	ごう	さけ.ぶ、よびな	Nickname, Number, Item, Title, Pseudonym, Name, Call	5
3	単	たん	ひとえ	Simple, One, Single, Merely	9
3	座	ざ	すわ.る	Squat, Seat, Cushion, Gathering, Sit	10
3	破	は	やぶ.る、やぶ.れる、わ.れる	Rend, Rip, Tear, Break, Destroy, Defeat, Frustrate	10
3	除	じょ、じ	のぞ.く	Exclude, Division (x/3), Remove, Abolish, Cancel, Except	10
3	完	かん		Perfect, Completion, End	7
3	降	こう、ご	お.りる、お.ろす、ふ.る、ふ.り、くだ.る、くだ.す	Descend, Precipitate, Fall, Surrender	10
3	責	せき	せ.める	Blame, Condemn, Censure	11
3	捕	ほ	と.らえる、と.らわれる、と.る、とら.える、とら.われる、つか.まえる、つか.まる	Catch, Capture	10
3	危	き	あぶ.ない、あや.うい、あや.ぶむ	Dangerous, Fear, Uneasy	6
3	給	きゅう	たま.う、たも.う	Salary, Wage, Gift, Allow, Grant, Bestow On	12
3	苦	く	くる.しい、くる.しむ、くる.しめる、にが.い、にが.る	Suffering, Trial, Worry, Hardship, Feel Bitter, Scowl	8
3	迎	げい	むか.える	Welcome, Meet, Greet	7
3	園	えん	その	Park, Garden, Yard, Farm	13
3	具	ぐ	そな.える、つぶさ.に	Tool, Utensil, Means, Possess, Ingredients, Counter For Armor, Suits, Sets Of Furniture	8
3	辞	じ	や.める、いな.む	Resign, Word, Term, Expression	13
3	因	いん	よ.る、ちな.む	Cause, Factor, Be Associated With, Depend On, Be Limited To	6
3	馬	ば	うま、うま-、ま	Horse	10
3	愛	あい	いと.しい、かな.しい、め.でる、お.しむ、まな	Love, Affection, Favourite	13
3	富	ふ、ふう	と.む、とみ	Wealth, Enrich, Abundant	12
3	彼	ひ	かれ、かの、か.の	He, That, The	8
3	未	み、び	いま.だ、ま.だ、ひつじ	Un-, Not Yet, Hitherto, Still, Even Now, Sign Of The Ram, 1-3pm, Eighth Sign Of Chinese Zodiac	5
3	舞	ぶ	ま.う、まい	Dance, Flit, Circle, Wheel	15
3	亡	ぼう、もう	な.い、な.き-、ほろ.びる、ほろ.ぶ、ほろ.ぼす	Deceased, The Late, Dying, Perish	3
3	冷	れい	つめ.たい、ひ.える、ひ.や、ひ.ややか、ひ.やす、ひ.やかす、さ.める、さ.ます	Cool, Cold (beer, Person), Chill	7
3	適	てき	かな.う	Suitable, Occasional, Rare, Qualified, Capable	14
3	婦	ふ	よめ	Lady, Woman, Wife, Bride	11
3	寄	き	よ.る、よ.せる	Draw Near, Stop In, Bring Near, Gather, Collect, Send, Forward	11
3	込		こ.む、こ.み、こ.める	Crowded, Mixture, In Bulk, Included, (kokuji)	5
3	顔	がん	かお	Face, Expression	18
3	類	るい	たぐ.い	Sort, Kind, Variety, Class, Genus	18
3	余	よ	あま.る、あま.り、あま.す、あんま.り	Too Much, Myself, Surplus, Other, Remainder	7
3	王	おう		King, Rule, Magnate	4
3	返	へん	かえ.す、かえ.る	Return, Answer, Fade, Repay	7
3	妻	さい	つま	Wife, Spouse	8
3	背	はい	せ、せい、そむ.く、そむ.ける	Stature, Height, Back, Behind, Disobey, Defy, Go Back On, Rebel	9
3	熱	ねつ	あつ.い	Heat, Temperature, Fever, Mania, Passion	15
3	宿	しゅく	やど、やど.る、やど.す	Inn, Lodging, Relay Station, Dwell, Lodge, Be Pregnant, Home, Dwelling	11
3	薬	やく	くすり	Medicine, Chemical, Enamel, Gunpowder, Benefit	16
3	険	けん	けわ.しい	Precipitous, Inaccessible Place, Impregnable Position, Steep Place, Sharp Eyes	11
3	頼	らい	たの.む、たの.もしい、たよ.る	Trust, Request	16
3	覚	かく	おぼ.える、さ.ます、さ.める、さと.る	Memorize, Learn, Remember, Awake, Sober Up	12
3	船	せん	ふね、ふな-	Ship, Boat	11
3	途	と	みち	Route, Way, Road	10
3	許	きょ	ゆる.す、もと	Permit, Approve	11
3	抜	ばつ、はつ、はい	ぬ.く、ぬ.き、ぬ.ける、ぬ.かす、ぬ.かる	Slip Out, Extract, Pull Out, Pilfer, Quote, Remove, Omit	7
3	便	べん、びん	たよ.り	Convenience, Facility, Excrement, Feces, Letter, Chance	9
3	留	りゅう、る	と.める、と.まる、とど.める、とど.まる、るうぶる	Detain, Fasten, Halt, Stop	10
3	罪	ざい	つみ	Guilt, Sin, Crime, Fault, Blame, Offense	13
3	努	ど	つと.める	Toil, Diligent, As Much As Possible	7
3	精	せい、しょう	しら.げる、くわ.しい	Refined, Ghost, Fairy, Energy, Vitality, Semen, Excellence, Purity, Skill	14
3	散	さん	ち.る、ち.らす、ち.らかす、ち.らかる、ち.らばる、ばら、ばら.ける	Scatter, Disperse, Spend, Squander	12
3	静	せい、じょう	しず-、しず.か、しず.まる、しず.める	Quiet	14
3	婚	こん		Marriage	11
3	喜	き	よろこ.ぶ、よろこ.ばす	Rejoice, Take Pleasure In	12
3	浮	ふ	う.く、う.かれる、う.かぶ、む、う.かべる	Floating, Float, Rise To Surface	10
3	絶	ぜつ	た.える、た.やす、た.つ	Discontinue, Sever, Cut Off, Abstain, Interrupt, Suppress, Be Beyond, Without Match, Peerless, Unparalleled	12
3	幸	こう	さいわ.い、さち、しあわ.せ	Happiness, Blessing, Fortune	8
3	押	おう	お.す、お.し-、お.っ-、お.さえる、おさ.える	Push, Stop, Check, Subdue, Attach, Seize, Weight, Shove, Press, Seal, Do In Spite Of	8
3	倒	とう	たお.れる、たお.す、さかさま、さかさ、さかしま	Overthrow, Fall, Collapse, Drop, Break Down	10
3	等	とう	ひと.しい、など	Etc., And So Forth, Class (first), Quality, Equal, Similar	12
3	老	ろう	お.いる、ふ.ける	Old Man, Old Age, Grow Old	6
3	曲	きょく	ま.がる、ま.げる、くま	Bend, Music, Melody, Composition, Pleasure, Injustice, Fault, Curve, Crooked, Perverse, Lean	6
3	払	ふつ、ひつ、ほつ	はら.う	Pay, Clear Out, Prune, Banish, Dispose Of	5
3	庭	てい	にわ	Courtyard, Garden, Yard	10
3	徒	と	いたずら、あだ	On Foot, Junior, Emptiness, Vanity, Futility, Uselessness, Ephemeral Thing, Gang, Set, Party, People	10
3	勤	きん、ごん	つと.める、つと.まる、いそ.しむ	Diligence, Become Employed, Serve	12
3	遅	ち	おく.れる、おく.らす、おそ.い	Slow, Late, Back, Later	12
3	居	きょ、こ	い.る、お.る	Reside, To Be, Exist, Live With	8
3	雑	ざつ、ぞう	まじ.える、まじ.る	Miscellaneous	14
3	招	しょう	まね.く	Beckon, Invite, Summon, Engage	8
3	困	こん	こま.る	Quandary, Become Distressed, Annoyed	7
3	欠	けつ、けん	か.ける、か.く	Lack, Gap, Fail, Yawning Radical (no. 76)	4
3	更	こう	さら、さら.に、ふ.ける、ふ.かす	Grow Late, Night Watch, Sit Up Late, Of Course, Renew, Renovate, Again, More And More, Further	7
3	刻	こく	きざ.む、きざ.み	Engrave, Cut Fine, Chop, Hash, Mince, Time, Carving	8
3	賛	さん	たす.ける、たた.える	Approve, Praise, Title Or Inscription On Picture, Assist, Agree With	15
3	抱	ほう	だ.く、いだ.く、かか.える	Embrace, Hug, Hold In Arms	8
3	犯	はん、ぼん	おか.す	Crime, Sin, Offense	5
3	恐	きょう	おそ.れる、おそ.る、おそ.ろしい、こわ.い、こわ.がる	Fear, Dread, Awe	10
3	息	そく	いき	Breath, Respiration, Son, Interest (on Money)	10
3	遠	えん、おん	とお.い	Distant, Far	13
3	戻	れい	もど.す、もど.る	Re-, Return, Revert, Resume, Restore, Go Backwards	7
3	願	がん	ねが.う	Petition, Request, Vow, Wish, Hope	19
3	絵	かい、え		Picture, Drawing, Painting, Sketch	12
3	越	えつ、おつ	こ.す、こ.える	Surpass, Cross Over, Move To, Exceed, Vietnam	12
3	欲	よく	ほっ.する、ほ.しい	Longing, Covetousness, Greed, Passion, Desire, Craving	11
3	痛	つう	いた.い、いた.む、いた.ましい、いた.める	Pain, Hurt, Damage, Bruise	12
3	笑	しょう	わら.う、え.む	Laugh	10
3	互	ご	たが.い、かたみ.に	Mutually, Reciprocally, Together	4
3	束	そく	たば、たば.ねる、つか、つか.ねる	Bundle, Sheaf, Ream, Tie In Bundles, Govern, Manage, Control	7
3	似	じ	に.る、ひ.る	Becoming, Resemble, Counterfeit, Imitate, Suitable	7
3	列	れつ、れ		File, Row, Rank, Tier, Column	6
3	探	たん	さぐ.る、さが.す	Grope, Search, Look For	11
3	逃	とう	に.げる、に.がす、のが.す、のが.れる	Escape, Flee, Shirk, Evade, Set Free	9
3	遊	ゆう、ゆ	あそ.ぶ、あそ.ばす	Play	12
3	迷	めい	まよ.う	Astray, Be Perplexed, In Doubt, Lost, Err, Illusion	9
3	夢	む、ぼう	ゆめ、ゆめ.みる、くら.い	Dream, Vision, Illusion	13
3	君	くん	きみ	Mister, You, Ruler, Male Name Suffix	7
3	閉	へい	と.じる、と.ざす、し.める、し.まる、た.てる	Closed, Shut	11
3	緒	しょ、ちょ	お、いとぐち	Thong, Beginning, Inception, End, Cord, Strap, Mental Or Emotional State	14
3	折	せつ、しゃく	お.る、おり、お.り、お.れる	Fold, Break, Fracture, Bend, Yield, Submit	7
3	草	そう	くさ、くさ-	Grass, Weeds, Herbs, Pasture, Write, Draft	9
3	暮	ぼ	く.れる、く.らす	Evening, Twilight, Season's End, Livelihood, Make A Living, Spend Time	14
3	酒	しゅ	さけ、さか-	Sake, Alcohol	10
3	悲	ひ	かな.しい、かな.しむ	Grieve, Sad, Deplore, Regret	12
3	晴	せい	は.れる、は.れ、は.れ-、は.らす	Clear Up	12
3	掛	かい、けい	か.ける、か.け、か.かる、か.かり、かかり	Hang, Suspend, Depend, Arrive At, Tax, Pour	11
3	到	とう	いた.る	Arrival, Proceed, Reach, Attain, Result In	8
3	寝	しん	ね.る、ね.かす、い.ぬ、みたまや、や.める	Lie Down, Sleep, Rest, Bed, Remain Unsold	13
3	暗	あん	くら.い、くら.む、くれ.る	Darkness, Disappear, Shade, Informal, Grow Dark, Be Blinded	13
3	盗	とう	ぬす.む、ぬす.み	Steal, Rob, Pilfer	11
3	吸	きゅう	す.う	Suck, Imbibe, Inhale, Sip	6
3	陽	よう	ひ	Sunshine, Yang Principle, Positive, Male, Heaven, Daytime	12
3	御	ぎょ、ご	おん-、お-、み-	Honorable, Manipulate, Govern	12
3	歯	し	よわい、は、よわ.い、よわい.する	Tooth, Cog	12
3	忘	ぼう	わす.れる	Forget	7
3	雪	せつ	ゆき	Snow	11
3	吹	すい	ふ.く	Blow, Breathe, Puff, Emit, Smoke	7
3	娘	じょう	むすめ、こ	Daughter, Girl	10
3	誤	ご	あやま.る	Mistake, Err, Do Wrong, Mislead	14
3	洗	せん	あら.う	Wash, Inquire Into, Probe	9
3	慣	かん	な.れる、な.らす	Accustomed, Get Used To, Become Experienced	14
3	礼	れい、らい		Salute, Bow, Ceremony, Thanks, Remuneration	5
3	窓	そう、す	まど、てんまど、けむだし	Window, Pane	11
3	昔	せき、しゃく	むかし	Once Upon A Time, Antiquity, Old Times	8
3	貧	ひん、びん	まず.しい	Poverty, Poor	11
3	怒	ど、ぬ	いか.る、おこ.る	Angry, Be Offended	9
3	泳	えい	およ.ぐ	Swim	8
3	祖	そ		Ancestor, Pioneer, Founder	9
3	杯	はい	さかずき	Counter For Cupfuls, Wine Glass, Glass, Toast	8
3	疲	ひ	つか.れる、つか.らす	Exhausted, Tire, Weary	10
3	皆	かい	みな、みんな	All, Everything	9
3	鳴	めい	な.く、な.る、な.らす	Chirp, Cry, Bark, Sound, Ring, Echo, Honk	14
3	腹	ふく	はら	Abdomen, Belly, Stomach	13
3	煙	えん	けむ.る、けむり、けむ.い	Smoke	13
3	眠	みん	ねむ.る、ねむ.い	Sleep, Die, Sleepy	10
3	怖	ふ、ほ	こわ.い、こわ.がる、お.じる、おそ.れる	Dreadful, Be Frightened, Fearful	8
3	耳	じ	みみ	Ear	6
3	頂	ちょう	いただ.く、いただき	Place On The Head, Receive, Top Of Head, Top, Summit, Peak	11
3	箱	そう	はこ	Box, Chest, Case, Bin, Railway Car	15
3	晩	ばん		Nightfall, Night	12
3	寒	かん	さむ.い	Cold	12
3	髪	はつ	かみ	Hair Of The Head	14
3	忙	ぼう、もう	いそが.しい、せわ.しい、おそ.れる、うれえるさま	Busy, Occupied, Restless	6
3	才	さい		Genius, Years Old, Cubic Shaku	3
3	靴	か	くつ	Shoes	13
3	恥	ち	は.じる、はじ、は.じらう、は.ずかしい	Shame, Dishonor	10
3	偶	ぐう	たま	Accidentally, Even Number, Couple, Man & Wife, Same Kind	11
3	偉	い	えら.い	Admirable, Greatness, Remarkable, Conceited, Famous, Excellent	12
3	猫	びょう	ねこ	Cat	11
3	幾	き	いく-、いく.つ、いく.ら	How Many, How Much, How Far, How Long, Some, Several	12
2	党	とう	なかま、むら	Party, Faction, Clique	10
2	協	きょう		Co-, Cooperation	8
2	総	そう	す.べて、すべ.て、ふさ	General, Whole, All, Full, Total	14
2	区	く、おう、こう		Ward, District	4
2	領	りょう	えり	Jurisdiction, Dominion, Territory, Fief, Reign	14
2	県	けん	か.ける	Prefecture	9
2	設	せつ	もう.ける	Establishment, Provision, Prepare	11
2	改	かい	あらた.める、あらた.まる	Reformation, Change, Modify, Mend, Renew, Examine, Inspect, Search	7
2	府	ふ		Borough, Urban Prefecture, Govt Office, Representative Body, Storehouse	8
2	査	さ		Investigate	9
2	委	い	ゆだ.ねる	Committee, Entrust To, Leave To, Devote, Discard	8
2	軍	ぐん	いくさ	Army, Force, Troops, War, Battle	9
2	団	だん、とん	かたまり、まる.い	Group, Association	6
2	各	かく	おのおの	Each, Every, Either	6
2	島	とう	しま	Island	10
2	革	かく	かわ	Leather, Skin, Reform, Become Serious	9
2	村	そん	むら	Village, Town	7
2	勢	せい、ぜい	いきお.い、はずみ	Forces, Energy, Military Strength	13
2	減	げん	へ.る、へ.らす	Dwindle, Decrease, Reduce, Decline, Curtail, Get Hungry	12
2	再	さい、さ	ふたた.び	Again, Twice, Second Time	6
2	税	ぜい		Tax, Duty	12
2	営	えい	いとな.む、いとな.み	Occupation, Camp, Perform, Build, Conduct (business)	12
2	比	ひ	くら.べる	Compare, Race, Ratio, Philippines	4
2	防	ぼう	ふせ.ぐ	Ward Off, Defend, Protect, Resist	7
2	補	ほ	おぎな.う	Supplement, Supply, Make Good, Offset, Compensate, Assistant, Learner	12
2	境	きょう、けい	さかい	Boundary, Border, Region	14
2	導	どう	みちび.く	Guidance, Leading, Conduct, Usher	15
2	副	ふく		Vice-, Assistant, Aide, Duplicate, Copy	11
2	算	さん	そろ	Calculate, Divining, Number, Abacus, Probability	14
2	輸	ゆ、しゅ		Transport, Send, Be Inferior	16
2	述	じゅつ	の.べる	Mention, State, Speak, Relate	8
2	線	せん	すじ	Line, Track	15
2	農	のう		Agriculture, Farmers	13
2	州	しゅう、す	す	State, Province	6
2	武	ぶ、む	たけ、たけ.し	Warrior, Military, Chivalry, Arms	8
2	象	しょう、ぞう	かたど.る	Elephant, Pattern After, Imitate, Image, Shape, Sign (of The Times)	12
2	域	いき		Range, Region, Limits, Stage, Level	11
2	額	がく	ひたい	Forehead, Tablet, Plaque, Framed Picture, Sum, Amount, Volume	18
2	欧	おう	うた.う、は.く	Europe	8
2	担	たん	かつ.ぐ、にな.う	Shouldering, Carry, Raise, Bear	8
2	準	じゅん	じゅん.じる、じゅん.ずる、なぞら.える、のり、ひと.しい、みずもり	Semi-, Correspond To, Proportionate To, Conform, Imitate	13
2	賞	しょう	ほ.める	Prize, Reward, Praise	15
2	辺	へん	あた.り、ほと.り	Environs, Boundary, Border, Vicinity	5
2	造	ぞう	つく.る、つく.り	Create, Make, Structure, Physique	10
2	被	ひ	こうむ.る、おお.う、かぶ.る、かぶ.せる	Incur, Cover, Veil, Brood Over, Shelter, Wear, Put On, Be Exposed (film), Receiving	10
2	技	ぎ	わざ	Skill, Art, Craft, Ability, Feat, Performance, Vocation, Arts	7
2	低	てい	ひく.い、ひく.める、ひく.まる	Lower, Short, Humble	7
2	復	ふく	また	Restore, Return To, Revert, Resume	12
2	移	い	うつ.る、うつ.す	Shift, Move, Change, Drift, Catch (cold, Fire), Pass Into	11
2	個	こ、か		Individual, Counter For Articles	10
2	門	もん	かど、と	Gate, Counter For Cannons	8
2	課	か		Chapter, Lesson, Section, Department, Division, Counter For Chapters (of A Book)	15
2	脳	のう、どう	のうずる	Brain, Memory	11
2	極	きょく、ごく	きわ.める、きわ.まる、きわ.まり、きわ.み、き.める、き.まる	Poles, Settlement, Conclusion, End, Highest Rank, Electric Poles, Very, Extremely, Most, Highly, 10**48	12
2	含	がん	ふく.む、ふく.める	Contain, Include, Hold In The Mouth, Bear In Mind, Understand, Cherish	7
2	蔵	ぞう、そう	くら、おさ.める、かく.れる	Storehouse, Hide, Own, Have, Possess	15
2	量	りょう	はか.る	Quantity, Measure, Weight, Amount, Consider, Estimate, Surmise	12
2	型	けい	かた	Mould, Type, Model	9
2	況	きょう	まし.て、いわ.んや、おもむき	Condition, Situation	8
2	針	しん	はり	Needle, Pin, Staple, Stinger	10
2	専	せん	もっぱ.ら	Specialty, Exclusive, Mainly, Solely	9
2	谷	こく	たに、きわ.まる	Valley	7
2	史	し		History, Chronicle	5
2	階	かい	きざはし	Storey, Stair, Counter For Storeys Of A Building	12
2	管	かん	くだ	Pipe, Tube, Wind Instrument, Drunken Talk, Control, Jurisdiction	14
2	兵	へい、ひょう	つわもの	Soldier, Private, Troops, Army, Warfare, Strategy, Tactics	7
2	接	せつ、しょう	つ.ぐ	Touch, Contact, Adjoin, Piece Together	11
2	細	さい	ほそ.い、ほそ.る、こま.か、こま.かい	Dainty, Get Thin, Taper, Slender, Narrow, Detailed, Precise	11
2	効	こう	き.く、ききめ、なら.う	Merit, Efficacy, Efficiency, Benefit	8
2	丸	がん	まる、まる.める、まる.い	Round, Full (month), Perfection, -ship, Pills, Make Round, Roll Up, Curl Up, Seduce, Explain Away	3
2	湾	わん	いりえ	Gulf, Bay, Inlet	12
2	録	ろく	しる.す、と.る	Record	16
2	省	せい、しょう	かえり.みる、はぶ.く	Focus, Government Ministry, Conserve	9
2	旧	きゅう	ふる.い、もと	Old Times, Old Things, Old Friend, Former, Ex-	5
2	橋	きょう	はし	Bridge	16
2	岸	がん	きし	Beach	8
2	周	しゅう	まわ.り	Circumference, Circuit, Lap	8
2	材	ざい		Lumber, Log, Timber, Wood, Materials, Ingredients, Talent	7
2	戸	こ	と	Door, Counter For Houses, Door Radical (no. 63)	4
2	央	おう		Center, Middle	5
2	券	けん		Ticket	8
2	編	へん	あ.む	Compilation, Knit, Plait, Braid, Twist, Editing, Completed Poem, Part Of A Book	15
2	捜	そう、しゅ、しゅう	さが.す	Search, Look For, Locate	10
2	竹	ちく	たけ	Bamboo	6
2	超	ちょう	こ.える、こ.す	Transcend, Super-, Ultra-	12
2	並	へい、ほう	な.み、なみ、なら.べる、なら.ぶ、なら.びに	Row, And, Besides, As Well As, Line Up, Rank With, Rival, Equal	8
2	療	りょう		Heal, Cure	17
2	採	さい	と.る	Pick, Take, Fetch, Take Up	11
2	森	しん	もり	Forest, Woods	12
2	競	きょう、けい	きそ.う、せ.る、くら.べる	Emulate, Compete With, Bid, Sell At Auction, Bout, Contest, Race	20
2	介	かい		Jammed In, Shellfish, Mediate, Concern Oneself With	4
2	根	こん	ね	Root, Radical, Head (pimple)	10
2	販	はん		Marketing, Sell, Trade	11
2	歴	れき、れっき		Curriculum, Continuation, Passage Of Time	14
2	将	しょう、そう	まさ.に、はた、まさ、ひきい.る、もって	Leader, Commander, General, Admiral, Or, And Again, Soon, From Now On, Just About	10
2	幅	ふく	はば	Hanging Scroll, Width	12
2	般	はん		Carrier, Carry, All, General, Sort, Kind	10
2	貿	ぼう		Trade, Exchange	12
2	講	こう		Lecture, Club, Association	17
2	林	りん	はやし	Grove, Forest	8
2	装	そう、しょう	よそお.う、よそお.い	Attire, Dress, Pretend, Disguise, Profess	12
2	諸	しょ	もろ	Various, Many, Several, Together	15
2	劇	げき		Drama, Play	15
2	河	か	かわ	River	8
2	航	こう		Navigate, Sail, Cruise, Fly	10
2	鉄	てつ	くろがね	Iron	13
2	児	じ、に、げい	こ	Newborn Babe, Child, Young Of Animals	7
2	禁	きん		Prohibition, Ban, Forbid	13
2	印	いん	しるし、しる.す	Stamp, Seal, Mark, Imprint, Symbol, Emblem, Trademark, Evidence, Souvenir, India	6
2	逆	ぎゃく、げき	さか、さか.さ、さか.らう	Inverted, Reverse, Opposite, Wicked	9
2	換	かん	か.える、か.わる	Interchange, Period, Change, Convert, Replace, Renew	12
2	久	きゅう、く	ひさ.しい	Long Time, Old Story	3
2	短	たん	みじか.い	Short, Brevity, Fault, Defect, Weak Point	12
2	油	ゆ、ゆう	あぶら	Oil, Fat	8
2	暴	ぼう、ばく	あば.く、あば.れる	Outburst, Rave, Fret, Force, Violence, Cruelty, Outrage	15
2	輪	りん	わ	Wheel, Ring, Circle, Link, Loop, Counter For Wheels And Flowers	15
2	占	せん	し.める、うらな.う	Fortune-telling, Divining, Forecasting, Occupy, Hold, Have, Get, Take	5
2	植	しょく	う.える、う.わる	Plant	12
2	清	せい、しょう、しん	きよ.い、きよ.まる、きよ.める	Pure, Purify, Cleanse, Exorcise, Manchu Dynasty	11
2	倍	ばい		Double, Twice, Times, Fold	10
2	均	きん	なら.す	Level, Average	7
2	億	おく		Hundred Million, 10**8	15
2	圧	あつ、えん、おう	お.す、へ.す、おさ.える、お.さえる	Pressure, Push, Overwhelm, Oppress, Dominate	5
2	芸	げい、うん	う.える、のり、わざ	Technique, Art, Craft, Performance, Acting, Trick, Stunt	7
2	署	しょ		Signature, Govt Office, Police Station	13
2	伸	しん	の.びる、の.ばす、の.べる、の.す	Expand, Stretch, Extend, Lengthen, Increase	7
2	停	てい	と.める、と.まる	Halt, Stopping	11
2	爆	ばく	は.ぜる	Bomb, Burst Open, Pop, Split	19
2	陸	りく、ろく	おか	Land, Six	11
2	玉	ぎょく	たま、たま-	Jewel, Ball	5
2	波	は	なみ	Waves, Billows, Poland	8
2	帯	たい	お.びる、おび	Sash, Belt, Obi, Zone, Region	10
2	延	えん	の.びる、の.べる、の.べ、の.ばす	Prolong, Stretching	8
2	羽	う	は、わ、はね	Feathers, Counter For Birds, Rabbits	6
2	固	こ	かた.める、かた.まる、かた.まり、かた.い	Harden, Set, Clot, Curdle	8
2	則	そく	のっと.る	Rule, Follow, Based On, Model After	9
2	乱	らん、ろん	みだ.れる、みだ.る、みだ.す、みだ、おさ.める、わた.る	Riot, War, Disorder, Disturb	7
2	普	ふ	あまね.く、あまねし	Universal, Wide(ly), Generally, Prussia	12
2	測	そく	はか.る	Fathom, Plan, Scheme, Measure	12
2	豊	ほう、ぶ	ゆた.か、とよ	Bountiful, Excellent, Rich	13
2	厚	こう	あつ.い、あか	Thick, Heavy, Rich, Kind, Cordial, Brazen, Shameless	9
2	齢	れい	よわい、とし	Age	17
2	囲	い	かこ.む、かこ.う、かこ.い	Surround, Besiege, Store, Paling, Enclosure, Encircle, Preserve, Keep	7
2	卒	そつ、しゅつ	そっ.する、お.える、お.わる、ついに、にわか	Graduate, Soldier, Private, Die	8
2	略	りゃく	ほぼ、はぶ.く、おか.す、おさ.める、はかりごと、はか.る	Abbreviation, Omission, Outline, Shorten, Capture, Plunder	11
2	承	しょう、じょう	うけたまわ.る、う.ける	Acquiesce, Hear, Listen To, Be Informed, Receive	8
2	順	じゅん		Obey, Order, Turn, Right, Docility, Occasion	12
2	岩	がん	いわ	Boulder, Rock, Cliff	8
2	練	れん	ね.る、ね.り	Practice, Gloss, Train, Drill, Polish, Refine	14
2	軽	けい、きょう、きん	かる.い、かろ.やか、かろ.んじる	Lightly, Trifling, Unimportant	12
2	了	りょう		Complete, Finish	2
2	庁	ちょう、てい	やくしょ	Government Office	5
2	城	じょう、せい	しろ	Castle	9
2	患	かん	わずら.う	Afflicted, Disease, Suffer From, Be Ill	11
2	層	そう		Stratum, Social Class, Layer, Story, Floor	14
2	版	はん		Printing Block, Printing Plate, Edition, Impression, Label	8
2	令	れい		Orders, Ancient Laws, Command, Decree	5
2	角	かく	かど、つの	Angle, Corner, Square, Horn, Antlers	7
2	絡	らく	から.む、から.まる	Entwine, Coil Around, Get Caught In	12
2	損	そん	そこ.なう、そこな.う、そこ.ねる	Damage, Loss, Disadvantage, Hurt, Injure	13
2	募	ぼ	つの.る	Recruit, Campaign, Gather (contributions), Enlist, Grow Violent	12
2	裏	り	うら	Back, Amidst, In, Reverse, Inside, Palm, Sole, Rear, Lining, Wrong Side	13
2	仏	ぶつ、ふつ	ほとけ	Buddha, The Dead, France	4
2	績	せき		Exploits, Achievements, Unreeling Cocoons	17
2	築	ちく	きず.く	Fabricate, Build, Construct	16
2	貨	か	たから	Freight, Goods, Property	11
2	混	こん	ま.じる、ま.ざる、ま.ぜる、こ.む	Mix, Blend, Confuse	11
2	昇	しょう	のぼ.る	Rise Up	8
2	池	ち	いけ	Pond, Cistern, Pool, Reservoir	6
2	血	けつ	ち	Blood	6
2	温	おん	あたた.か、あたた.かい、あたた.まる、あたた.める、ぬく	Warm	12
2	季	き		Seasons	8
2	星	せい、しょう	ほし	Star, Spot, Dot, Mark	9
2	永	えい	なが.い	Eternity, Long, Lengthy	5
2	著	ちょ、ちゃく	あらわ.す、いちじる.しい	Renowned, Publish, Write, Remarkable, Phenomenal, Put On, Don, Wear, Arrival, Finish (race), Counter For Suits Of Clothing, Literary Work	11
2	誌	し		Document, Records	14
2	庫	こ、く	くら	Warehouse, Storehouse	10
2	刊	かん		Publish, Carve, Engrave	5
2	像	ぞう		Statue, Picture, Image, Figure, Portrait	14
2	香	こう、きょう	か、かお.り、かお.る	Incense, Smell, Perfume	9
2	坂	はん	さか	Slope, Incline, Hill	7
2	底	てい	そこ	Bottom, Sole, Depth, Bottom Price, Base, Kind, Sort	8
2	布	ふ	ぬの	Linen, Cloth, Spread, Distribute	5
2	寺	じ	てら	Buddhist Temple	6
2	宇	う		Eaves, Roof, House, Heaven	6
2	巨	きょ		Gigantic, Big, Large, Great	5
2	震	しん	ふる.う、ふる.える	Quake, Shake, Tremble, Quiver, Shiver	15
2	希	き、け	まれ	Hope, Beg, Request, Pray, Beseech, Greece, Dilute (acid), Rare, Few, Phenomenal	7
2	触	しょく	ふ.れる、さわ.る、さわ	Contact, Touch, Feel, Hit, Proclaim, Announce, Conflict	13
2	依	い、え	よ.る	Reliant, Depend On, Consequently, Therefore, Due To	8
2	籍	せき		Enroll, Domiciliary Register, Membership	20
2	汚	お	けが.す、けが.れる、けが.らわしい、よご.す、よご.れる、きたな.い	Dirty, Pollute, Disgrace, Rape, Defile	6
2	枚	まい、ばい		Sheet Of..., Counter For Flat Thin Objects Or Sheets	8
2	複	ふく		Duplicate, Double, Compound, Multiple	14
2	郵	ゆう		Mail, Stagecoach Stop	11
2	仲	ちゅう	なか	Go-between, Relationship	6
2	栄	えい、よう	さか.える、は.え、は.える、え	Flourish, Prosperity, Honor, Glory, Splendor	9
2	札	さつ	ふだ	Tag, Paper Money, Counter For Bonds, Placard, Bid	5
2	板	はん、ばん	いた	Plank, Board, Plate, Stage	8
2	骨	こつ	ほね	Skeleton, Bone, Remains, Frame	10
2	傾	けい	かたむ.く、かたむ.ける、かたぶ.く、かた.げる、かし.げる	Lean, Incline, Tilt, Trend, Wane, Sink, Ruin, Bias	13
2	届	かい	とど.ける、とど.く	Deliver, Reach, Arrive, Report, Notify, Forward	8
2	巻	かん、けん	ま.く、まき、ま.き	Scroll, Volume, Book, Part, Roll Up, Wind Up, Tie, Coil, Counter For Texts (or Book Scrolls)	9
2	燃	ねん	も.える、も.やす、も.す	Burn, Blaze, Glow	16
2	跡	せき	あと	Tracks, Mark, Print, Impression	13
2	包	ほう	つつ.む、くる.む	Wrap, Pack Up, Cover, Conceal	5
2	駐	ちゅう		Stop-over, Reside In, Resident	15
2	弱	じゃく	よわ.い、よわ.る、よわ.まる、よわ.める	Weak, Frail	10
2	紹	しょう		Introduce, Inherit, Help	11
2	雇	こ	やと.う	Employ, Hire	12
2	替	たい	か.える、か.え-、か.わる	Exchange, Spare, Substitute, Per-	12
2	預	よ	あず.ける、あず.かる	Deposit, Custody, Leave With, Entrust To	13
2	焼	しょう	や.く、や.き、や.き-、や.ける	Bake, Burning	12
2	簡	かん、けん	えら.ぶ、ふだ	Simplicity, Brevity	18
2	章	しょう		Badge, Chapter, Composition, Poem, Design	11
2	臓	ぞう	はらわた	Entrails, Viscera, Bowels	19
2	律	りつ、りち、れつ		Rhythm, Law, Regulation, Gauge, Control	9
2	贈	ぞう、そう	おく.る	Presents, Send, Give To, Award To, Confer On, Presenting Something	18
2	照	しょう	て.る、て.らす、て.れる	Illuminate, Shine, Compare, Bashful	13
2	薄	はく	うす.い、うす-、うす.める、うす.まる、うす.らぐ、うす.ら-、うす.れる、すすき	Dilute, Thin, Weak (tea), Pampas Grass	16
2	群	ぐん	む.れる、む.れ、むら、むら.がる	Flock, Group, Crowd, Herd, Swarm, Cluster	13
2	秒	びょう		Second (1/60 Minute)	9
2	奥	おう	おく、おく.まる、くま	Heart, Interior	12
2	詰	きつ、きち	つ.める、つ.め、つ.まる、つ.む	Packed, Close, Pressed, Reprove, Rebuke, Blame	13
2	双	そう	ふた、たぐい、ならぶ、ふたつ	Pair, Set, Comparison, Counter For Pairs	4
2	刺	し	さ.す、さ.さる、さ.し、さし、とげ	Thorn, Pierce, Stab, Prick, Sting, Calling Card	8
2	純	じゅん		Genuine, Purity, Innocence, Net (profit)	10
2	翌	よく		The Following, Next	11
2	快	かい	こころよ.い	Cheerful, Pleasant, Agreeable, Comfortable	7
2	片	へん	かた-、かた	One-sided, Leaf, Sheet, Right-side Kata Radical (no. 91)	4
2	敬	けい、きょう	うやま.う	Awe, Respect, Honor, Revere	12
2	悩	のう	なや.む、なや.ます、なや.ましい、なやみ	Trouble, Worry, In Pain, Distress, Illness	10
2	泉	せん	いずみ	Spring, Fountain	9
2	皮	ひ	かわ	Pelt, Skin, Hide, Leather, Skin Radical (no. 107)	5
2	漁	ぎょ、りょう	あさ.る	Fishing, Fishery	14
2	荒	こう	あら.い、あら-、あ.れる、あ.らす、すさ.む	Laid Waste, Rough, Rude, Wild	9
2	貯	ちょ	た.める、たくわ.える	Savings, Store, Lay In, Keep, Wear Mustache	12
2	硬	こう	かた.い	Stiff, Hard	12
2	埋	まい	う.める、う.まる、う.もれる、うず.める、うず.まる、い.ける	Bury, Be Filled Up, Embedded	10
2	柱	ちゅう	はしら	Pillar, Post, Cylinder, Support	9
2	祭	さい	まつ.る、まつ.り、まつり	Ritual, Offer Prayers, Celebrate, Deify, Enshrine, Worship	11
2	袋	たい、だい	ふくろ	Sack, Bag, Pouch	11
2	筆	ひつ	ふで	Writing Brush, Writing, Painting Brush, Handwriting	12
2	訓	くん、きん	おし.える、よ.む、くん.ずる	Instruction, Japanese Character Reading, Explanation, Read	10
2	浴	よく	あ.びる、あ.びせる	Bathe, Be Favored With, Bask In	10
2	童	どう	わらべ	Juvenile, Child	12
2	宝	ほう	たから	Treasure, Wealth, Valuables	8
2	封	ふう、ほう		Seal, Closing	9
2	胸	きょう	むね、むな-	Bosom, Breast, Chest, Heart, Feelings	10
2	砂	さ、しゃ	すな	Sand	9
2	塩	えん	しお	Salt	13
2	賢	けん	かしこ.い	Intelligent, Wise, Wisdom, Cleverness	16
2	腕	わん	うで	Arm, Ability, Talent	12
2	兆	ちょう	きざ.す、きざ.し	Portent, 10**12, Trillion, Sign, Omen, Symptoms	6
2	床	しょう	とこ、ゆか	Bed, Counter For Beds, Floor, Padding, Tatami	7
2	毛	もう	け	Fur, Hair, Feather, Down	4
2	緑	りょく、ろく	みどり	Green	14
2	尊	そん	たっと.い、とうと.い、たっと.ぶ、とうと.ぶ	Revered, Valuable, Precious, Noble, Exalted	12
2	祝	しゅく、しゅう	いわ.う	Celebrate, Congratulate	9
2	柔	じゅう、にゅう	やわ.らか、やわ.らかい、やわ、やわ.ら	Tender, Weakness, Gentleness, Softness	9
2	殿	でん、てん	との	Mr., Hall, Mansion, Palace, Temple, Lord	13
2	濃	のう	こ.い	Concentrated, Thick, Dark, Undiluted	16
2	液	えき		Fluid, Liquid, Juice, Sap, Secretion	11
2	衣	い、え	ころも、きぬ	Garment, Clothes, Dressing	6
2	肩	けん	かた	Shoulder	8
2	零	れい	ぜろ、こぼ.す、こぼ.れる	Zero, Spill, Overflow, Nothing, Cipher	13
2	幼	よう	おさな.い	Infancy, Childhood	5
2	荷	か	に	Baggage, Shoulder-pole Load, Bear (a Burden), Shoulder (a Gun), Load, Cargo, Freight	10
2	泊	はく	と.まる、と.める	Overnight Stay, Put Up At, Ride At Anchor	8
2	黄	こう、おう	き、こ-	Yellow	11
2	甘	かん	あま.い、あま.える、あま.やかす、うま.い	Sweet, Coax, Pamper, Be Content, Sugary	5
2	臣	しん、じん		Retainer, Subject	7
2	浅	せん	あさ.い	Shallow, Superficial, Frivolous, Wretched, Shameful	9
2	掃	そう、しゅ	は.く	Sweep, Brush	11
2	雲	うん	くも	Cloud	12
2	掘	くつ	ほ.る	Dig, Delve, Excavate	11
2	捨	しゃ	す.てる	Discard, Throw Away, Abandon, Resign, Reject, Sacrifice	11
2	軟	なん	やわ.らか、やわ.らかい	Soft	11
2	沈	ちん、じん	しず.む、しず.める	Sink, Be Submerged, Subside, Be Depressed, Aloes	7
2	凍	とう	こお.る、こご.える、こご.る、い.てる、し.みる	Frozen, Congeal, Refrigerate	10
2	乳	にゅう	ちち、ち	Milk, Breasts	8
2	恋	れん	こ.う、こい、こい.しい	Romance, In Love, Yearn For, Miss, Darling	10
2	紅	こう、く	べに、くれない、あか.い	Crimson, Deep Red	9
2	郊	こう		Outskirts, Suburbs, Rural Area	9
2	腰	よう	こし	Loins, Hips, Waist, Low Wainscoting	13
2	炭	たん	すみ	Charcoal, Coal	9
2	踊	よう	おど.る	Jump, Dance, Leap, Skip	14
2	冊	さつ、さく	ふみ	Tome, Counter For Books, Volume	5
2	勇	ゆう	いさ.む	Courage, Cheer Up, Be In High Spirits, Bravery, Heroism	9
2	械	かい	かせ	Contraption, Fetter, Machine, Instrument	11
2	菜	さい	な	Vegetable, Side Dish, Greens	11
2	珍	ちん	めずら.しい、たから	Rare, Curious, Strange	9
2	卵	らん	たまご	Egg, Ovum, Spawn, Roe	7
2	湖	こ	みずうみ	Lake	12
2	喫	きつ	の.む	Consume, Eat, Drink, Smoke, Receive (a Blow)	12
2	干	かん	ほ.す、ほ.し-、ひ.る	Dry, Parch, Ebb, Recede, Interfere, Intercede	3
2	虫	ちゅう、き	むし	Insect, Bug, Temper	6
2	刷	さつ	す.る、は.く	Printing, Print, Brush	8
2	湯	とう	ゆ	Hot Water, Bath, Hot Spring	12
2	溶	よう	と.ける、と.かす、と.く	Melt, Dissolve, Thaw	13
2	鉱	こう	あらがね	Mineral, Ore	13
2	涙	るい、れい	なみだ	Tears, Sympathy	10
2	匹	ひつ	ひき	Equal, Head, Counter For Small Animals, Roll Of Cloth	4
2	孫	そん	まご	Grandchild, Descendants	10
2	鋭	えい	するど.い	Pointed, Sharpness, Edge, Weapon, Sharp, Violent	15
2	枝	し	えだ	Bough, Branch, Twig, Limb, Counter For Branches	8
2	塗	と	ぬ.る、ぬ.り、まみ.れる	Paint, Plaster, Daub, Smear, Coating	13
2	軒	けん	のき	Flats, Counter For Houses, Eaves	10
2	毒	どく		Poison, Virus, Venom, Germ, Harm, Injury, Spite	8
2	叫	きょう	さけ.ぶ	Shout, Exclaim, Yell	6
2	拝	はい	おが.む、おろが.む	Worship, Adore, Pray To	8
2	氷	ひょう	こおり、ひ、こお.る	Icicle, Ice, Hail, Freeze, Congeal	5
2	乾	かん、けん	かわ.く、かわ.かす、ほ.す、ひ.る、いぬい	Drought, Dry, Dessicate, Drink Up, Heaven, Emperor	11
2	棒	ぼう		Rod, Stick, Cane, Pole, Club, Line	12
2	祈	き	いの.る	Pray, Wish	8
2	拾	しゅう、じゅう	ひろ.う	Pick Up, Gather, Find, Go On Foot, Ten	9
2	粉	ふん	デシメートル、こ、こな	Flour, Powder, Dust	10
2	糸	し	いと	Thread	6
2	綿	めん	わた	Cotton	14
2	汗	かん	あせ	Sweat, Perspire	6
2	銅	どう	あかがね	Copper	14
2	湿	しつ、しゅう	しめ.る、しめ.す、うるお.う、うるお.す	Damp, Wet, Moist	12
2	瓶	びん	かめ	Bottle, Vial, Jar, Jug, Vat, Urn	11
2	咲	しょう	さ.く	Blossom, Bloom	9
2	召	しょう	め.す	Seduce, Call, Send For, Wear, Put On, Ride In, Buy, Eat, Drink, Catch (cold)	5
2	缶	かん	かま	Tin Can, Container, Jar Radical (no. 121)	6
2	隻	せき		Vessels, Counter For Ships, Fish, Birds, Arrows, One Of A Pair	10
2	脂	し	あぶら	Fat, Grease, Tallow, Lard, Rosin, Gum, Tar	10
2	蒸	じょう、せい	む.す、む.れる、む.らす	Steam, Heat, Sultry, Foment, Get Musty	13
2	肌	き	はだ	Texture, Skin, Body, Grain	6
2	耕	こう	たがや.す	Till, Plow, Cultivate	10
2	鈍	どん	にぶ.い、にぶ.る、にぶ-、なま.る、なまく.ら	Dull, Slow, Foolish, Blunt	12
2	泥	でい、ない、で、に	どろ、なず.む	Mud, Mire, Adhere To, Be Attached To	8
2	隅	ぐう	すみ	Corner, Nook	12
2	灯	とう	ひ、ほ-、ともしび、とも.す、あかり	Lamp, A Light, Light, Counter For Lights	6
2	辛	しん	から.い、つら.い、かのと	Spicy, Bitter, Hot, Acrid	7
2	磨	ま	みが.く、す.る	Grind, Polish, Scour, Improve, Brush (teeth)	16
2	麦	ばく	むぎ	Barley, Wheat	7
2	姓	せい、しょう		Surname	8
2	筒	とう	つつ	Cylinder, Pipe, Tube, Gun Barrel, Sleeve	12
2	鼻	び	はな	Nose, Snout	14
2	粒	りゅう	つぶ	Grains, Drop, Counter For Tiny Particles	11
2	詞	し	ことば	Part Of Speech, Words, Poetry	12
2	胃	い		Stomach, Paunch, Crop, Craw	9
2	畳	じょう、ちょう	たた.む、たたみ、かさ.なる	Tatami Mat, Counter For Tatami Mats, Fold, Shut Up, Do Away With	12
2	机	き	つくえ	Desk, Table	6
2	膚	ふ	はだ	Skin, Body, Grain, Texture, Disposition	15
2	濯	たく	すす.ぐ、ゆす.ぐ	Laundry, Wash, Pour On, Rinse	17
2	塔	とう		Pagoda, Tower, Steeple	12
2	沸	ふつ	わ.く、わ.かす	Seethe, Boil, Ferment, Uproar, Breed	8
2	灰	かい	はい	Ashes, Puckery Juice, Cremate	6
2	菓	か		Candy, Cakes, Fruit	11
2	帽	ぼう、もう	ずきん、おお.う	Cap, Headgear	12
2	枯	こ	か.れる、か.らす	Wither, Die, Dry Up, Be Seasoned	9
2	涼	りょう	すず.しい、すず.む、すず.やか、うす.い、ひや.す、まことに	Refreshing, Nice And Cool	11
2	舟	しゅう	ふね、ふな-	Boat, Ship	6
2	貝	ばい	かい	Shellfish	7
2	符	ふ		Token, Sign, Mark, Tally, Charm	11
2	憎	ぞう	にく.む、にく.い、にく.らしい、にく.しみ	Hate, Detest	14
2	皿	べい	さら	Dish, A Helping, Plate	5
2	肯	こう	がえんじ.る	Agreement, Consent, Comply With	8
2	燥	そう	はしゃ.ぐ	Parch, Dry Up	17
2	畜	ちく		Livestock, Domestic Fowl And Animals	10
2	挟	きょう、しょう	はさ.む、はさ.まる、わきばさ.む、さしはさ.む	Pinch, Between	9
2	曇	どん	くも.る	Cloudy Weather, Cloud Up	16
2	滴	てき	しずく、したた.る	Drip, Drop	14
2	伺	し	うかが.う	Pay Respects, Visit, Ask, Inquire, Question, Implore	7
1	氏	し	うじ	Family Name, Surname, Clan	4
1	統	とう	す.べる、ほび.る	Overall, Relationship, Ruling, Governing	12
1	保	ほ、ほう	たも.つ	Protect, Guarantee, Keep, Preserve, Sustain, Support	9
1	第	だい、てい		No., Residence	11
1	結	けつ、けち	むす.ぶ、ゆ.う、ゆ.わえる	Tie, Bind, Contract, Join, Organize, Do Up Hair, Fasten	12
1	派	は		Faction, Group, Party, Clique, Sect, School	9
1	案	あん	つくえ	Plan, Suggestion, Draft, Ponder, Fear, Proposition, Idea, Expectation, Worry, Table, Bench	10
1	策	さく		Scheme, Plan, Policy, Step, Means	12
1	基	き	もと、もとい	Fundamentals, Radical (chem), Counter For Machines, Foundation	11
1	価	か、け	あたい	Value, Price	8
1	提	てい、ちょう、だい	さ.げる	Propose, Take Along, Carry In Hand	12
1	挙	きょ	あ.げる、あ.がる、こぞ.る	Raise, Plan, Project, Behavior, Actions	10
1	応	おう、よう	あた.る、まさに、こた.える	Apply, Answer, Yes, Ok, Reply, Accept	7
1	企	き	くわだ.てる、たくら.む	Undertake, Scheme, Design, Attempt, Plan	6
1	検	けん	しら.べる	Examination, Investigate	12
1	藤	とう、どう	ふじ	Wisteria	18
1	沢	たく	さわ、うるお.い、うるお.す、つや	Swamp, Marsh, Brilliance, Grace	7
1	裁	さい	た.つ、さば.く	Tailor, Judge, Decision, Cut Out (pattern)	12
1	証	しょう	あかし	Evidence, Proof, Certificate	12
1	援	えん		Abet, Help, Save	12
1	施	し、せ	ほどこ.す	Give, Bestow, Perform, Alms	9
1	井	せい、しょう	い	Well, Well Crib, Town, Community	4
1	護	ご	まも.る	Safeguard, Protect	20
1	展	てん		Unfold, Expand	10
1	態	たい	わざ.と	Attitude, Condition, Figure, Appearance, Voice (of Verbs)	14
1	鮮	せん	あざ.やか	Fresh, Vivid, Clear, Brilliant, Korea	17
1	視	し	み.る	Inspection, Regard As, See, Look At	11
1	条	じょう、ちょう、でき	えだ、すじ	Article, Clause, Item, Stripe, Streak	7
1	幹	かん	みき	Tree Trunk, Main Part, Talent, Capability	13
1	独	どく、とく	ひと.り	Single, Alone, Spontaneously, Germany	9
1	宮	きゅう、ぐう、く、くう	みや	Shinto Shrine, Constellations, Palace, Princess	10
1	率	そつ、りつ、しゅつ	ひき.いる	Ratio, Rate, Proportion, %, Factor, Lead, Spearhead, Command	11
1	衛	えい、え		Defense, Protection	16
1	張	ちょう	は.る	Lengthen, Counter For Bows & Stringed Instruments, Stretch, Spread, Put Up (tent)	11
1	監	かん		Oversee, Official, Govt Office, Rule, Administer	15
1	環	かん	わ	Ring, Circle, Link, Wheel	17
1	審	しん	つまび.らか、つぶさ.に	Hearing, Judge, Trial	15
1	義	ぎ		Righteousness, Justice, Morality, Honor, Loyalty, Meaning	13
1	訴	そ	うった.える	Accusation, Sue, Complain Of Pain, Appeal To	12
1	株	しゅ	かぶ	Stocks, Stump, Shares, Stock, Counter For Small Plants	10
1	姿	し	すがた	Figure, Form, Shape	9
1	閣	かく		Tower, Tall Building, Palace	14
1	衆	しゅう、しゅ	おお.い	Masses, Great Numbers, Multitude, Populace	12
1	評	ひょう		Evaluate, Criticism, Comment	12
1	影	えい	かげ	Shadow, Silhouette, Phantom	15
1	松	しょう	まつ	Pine Tree	8
1	撃	げき	う.つ	Beat, Attack, Defeat, Conquer	15
1	佐	さ		Assistant, Help	7
1	核	かく		Nucleus, Core, Kernel	10
1	整	せい	ととの.える、ととの.う	Organize, Arranging, Tune, Tone, Meter, Key (music)	16
1	融	ゆう	と.ける、と.かす	Dissolve, Melt	16
1	製	せい		Made In..., Manufacture	14
1	票	ひょう		Ballot, Label, Ticket, Sign	11
1	渉	しょう	わた.る	Ford, Go Cross, Transit, Ferry, Import, Involve	11
1	響	きょう	ひび.く	Echo, Sound, Resound, Ring, Vibrate	20
1	推	すい	お.す	Conjecture, Infer, Guess, Suppose, Support, Push (for)	11
1	請	せい、しん、しょう	こ.う、う.ける	Solicit, Invite, Ask	15
1	器	き	うつわ	Utensil, Vessel, Receptacle, Implement, Instrument, Ability, Container, Tool, Set	15
1	士	し	さむらい	Gentleman, Scholar, Samurai, Samurai Radical (no. 33)	3
1	討	とう	う.つ	Chastise, Attack, Defeat, Destroy, Conquer	10
1	攻	こう	せ.める	Aggression, Attack, Criticize, Polish	7
1	崎	き	さき、さい、みさき	Promontory, Cape, Spit	11
1	督	とく		Coach, Command, Urge, Lead, Supervise	13
1	授	じゅ	さず.ける、さず.かる	Impart, Instruct, Grant, Confer	11
1	催	さい	もよう.す、もよお.す	Sponsor, Hold (a Meeting), Give (a Dinner)	13
1	及	きゅう	およ.ぶ、およ.び、および、およ.ぼす	Reach Out, Exert, Exercise, Cause	3
1	憲	けん		Constitution, Law	16
1	離	り	はな.れる、はな.す	Detach, Separation, Disjoin, Digress	19
1	激	げき	はげ.しい	Violent, Get Excited, Enraged, Chafe, Incite	16
1	摘	てき	つ.む	Pinch, Pick, Pluck, Trim, Clip, Summarize	14
1	系	けい		Lineage, System	7
1	批	ひ		Criticism, Strike	7
1	郎	ろう、りょう	おとこ	Son, Counter For Sons	9
1	健	けん	すこ.やか	Healthy, Health, Strength, Persistence	11
1	盟	めい		Alliance, Oath	13
1	従	じゅう、しょう、じゅ	したが.う、したが.える、より	Accompany, Obey, Submit To, Comply, Follow, Secondary, Incidental, Subordinate	10
1	修	しゅう、しゅ	おさ.める、おさ.まる	Discipline, Conduct Oneself Well, Study, Master	10
1	隊	たい		Regiment, Party, Company, Squad	12
1	織	しょく、しき	お.る、お.り、おり	Weave, Fabric	18
1	拡	かく、こう	ひろ.がる、ひろ.げる、ひろ.める	Broaden, Extend, Expand, Enlarge	8
1	故	こ	ゆえ、ふる.い、もと	Happenstance, Especially, Intentionally, Reason, Cause, Circumstances, The Late, Therefore, Consequently	9
1	振	しん	ふ.る、ぶ.る、ふ.り、ふ.るう	Shake, Wave, Wag, Swing	10
1	弁	べん、へん	かんむり、わきま.える、わ.ける、はなびら、あらそ.う	Valve, Petal, Braid, Speech, Dialect, Discrimination, Dispose Of, Distinguish, Conical Cap	5
1	就	しゅう、じゅ	つ.く、つ.ける	Concerning, Settle, Take Position, Depart, Study, Per	12
1	異	い	こと、こと.なる、け	Uncommon, Different, Queerness, Strangeness, Wonderful, Curious, Unusual	11
1	献	けん、こん	たてまつ.る	Offering, Counter For Drinks, Present, Offer	13
1	厳	げん、ごん	おごそ.か、きび.しい、いか.めしい、いつくし	Stern, Strictness, Severity, Rigidity	17
1	維	い		Fiber, Tie, Rope	14
1	浜	ひん	はま	Seacoast, Beach, Seashore	10
1	遺	い、ゆい	のこ.す	Bequeath, Leave Behind, Reserve	15
1	塁	るい、らい、すい	とりで	Bases, Fort, Rampart, Walls, Base(ball)	12
1	邦	ほう	くに	Home Country, Country, Japan	7
1	素	そ、す	もと	Elementary, Principle, Naked, Uncovered	10
1	遣	けん	つか.う、つか.わす、や.る	Dispatch, Despatch, Send, Give, Donate, Do, Undertake	13
1	抗	こう	あらが.う	Confront, Resist, Defy, Oppose	7
1	模	も、ぼ		Imitation, Copy, Mock	14
1	雄	ゆう	お-、おす、おん	Masculine, Male, Hero, Leader, Superiority, Excellence	12
1	益	えき、やく	ま.す	Benefit, Gain, Profit, Advantage	10
1	緊	きん	し.める、し.まる	Tense, Solid, Hard, Reliable, Tight	15
1	標	ひょう	しるべ、しるし	Signpost, Seal, Mark, Stamp, Imprint, Symbol, Emblem, Trademark, Evidence, Souvenir, Target	15
1	宣	せん	のたま.う	Proclaim, Say, Announce	9
1	昭	しょう		Shining, Bright	9
1	廃	はい	すた.れる、すた.る	Abolish, Obsolete, Cessation, Discarding, Abandon	12
1	伊	い	かれ	Italy, That One	6
1	江	こう	え	Creek, Inlet, Bay	6
1	僚	りょう		Colleague, Official, Companion	14
1	吉	きち、きつ	よし	Good Luck, Joy, Congratulations	6
1	盛	せい、じょう	も.る、さか.る、さか.ん	Boom, Prosper, Copulate	11
1	皇	こう、おう		Emperor	9
1	臨	りん	のぞ.む	Look To, Face, Meet, Confront, Attend, Call On	18
1	踏	とう	ふ.む、ふ.まえる	Step, Trample, Carry Through, Appraise, Evade Payment	15
1	壊	かい、え	こわ.す、こわ.れる、やぶ.る	Demolition, Break, Destroy	16
1	債	さい		Bond, Loan, Debt	13
1	興	こう、きょう	おこ.る、おこ.す	Entertain, Revive, Retrieve, Interest, Pleasure	16
1	源	げん	みなもと	Source, Origin	13
1	儀	ぎ		Ceremony, Rule, Affair, Case, A Matter	15
1	創	そう、しょう	つく.る、はじ.める、きず、けず.しける	Genesis, Wound, Injury, Hurt, Start, Originate	12
1	障	しょう	さわ.る	Hinder, Hurt, Harm	14
1	継	けい	つ.ぐ、まま-	Inherit, Succeed, Continue, Patch, Graft (tree)	13
1	筋	きん	すじ	Muscle, Sinew, Tendon, Fiber, Plot, Plan, Descent	12
1	闘	とう	たたか.う、あらそ.う	Fight, War	18
1	葬	そう	ほうむ.る	Interment, Bury, Shelve	12
1	避	ひ	さ.ける、よ.ける	Evade, Avoid, Avert, Ward Off, Shirk, Shun	16
1	司	し	つかさど.る	Director, Official, Govt Office, Rule, Administer	5
1	康	こう		Ease, Peace	11
1	善	ぜん	よ.い、い.い、よ.く、よし.とする	Virtuous, Good, Goodness	12
1	逮	たい		Apprehend, Chase	11
1	迫	はく	せま.る	Urge, Force, Imminent, Spur On	8
1	惑	わく	まど.う	Beguile, Delusion, Perplexity	12
1	崩	ほう	くず.れる、くず.す	Crumble, Die, Demolish, Level	11
1	紀	き		Chronicle, Account, Narrative, History, Annals, Geologic Period	9
1	聴	ちょう、てい	き.く、ゆる.す	Listen, Headstrong, Naughty, Careful Inquiry	17
1	脱	だつ	ぬ.ぐ、ぬ.げる	Undress, Removing, Escape From, Get Rid Of, Be Left Out, Take Off	11
1	級	きゅう		Class, Rank, Grade	9
1	博	はく、ばく		Dr., Command, Esteem, Win Acclaim, Ph.d., Exposition, Fair	12
1	締	てい	し.まる、し.まり、し.める	Tighten, Tie, Shut, Lock, Fasten	15
1	救	きゅう	すく.う	Salvation, Save, Help, Rescue, Reclaim	11
1	執	しつ、しゅう	と.る	Tenacious, Take Hold, Grasp, Take To Heart	11
1	房	ぼう	ふさ	Tassel, Tuft, Fringe, Bunch, Lock (hair), Segment (orange), House, Room	8
1	撤	てつ		Remove, Withdraw, Disarm, Dismantle, Reject, Exclude	15
1	削	さく	けず.る、はつ.る、そ.ぐ	Plane, Sharpen, Whittle, Pare, Shave	9
1	密	みつ	ひそ.か	Secrecy, Density (pop), Minuteness, Carefulness	11
1	措	そ	お.く	Set Aside, Give Up, Suspend, Discontinue, Lay Aside, Except	11
1	志	し	シリング、こころざ.す、こころざし	Intention, Plan, Resolve, Aspire, Motive, Hopes, Shilling	7
1	載	さい	の.せる、の.る	Ride, Board, Get On, Place, Spread, 10**44, Record, Publish	13
1	陣	じん		Camp, Battle Array, Ranks, Position, Sudden, Brief Time	10
1	我	が	われ、わ、わ.が-、わが-	Ego, I, Selfish, Our, Oneself	7
1	為	い	ため、な.る、な.す、す.る、たり、つく.る、なり	Do, Change, Make, Benefit, Welfare, Be Of Use, Reach To, Try, Practice, Cost, Serve As, Good, Advantage, As A Result Of	9
1	抑	よく	おさ.える	Repress, Well, Now, In The First Place, Push, Shove, Press, Seal, Do In Spite Of	7
1	幕	まく、ばく	とばり	Curtain, Bunting, Act Of Play	13
1	染	せん	そ.める、そ.まる、し.みる、し.み	Dye, Color, Paint, Stain, Print	9
1	奈	な、ない、だい	いかん、からなし	Nara, What?	8
1	傷	しょう	きず、いた.む、いた.める	Wound, Hurt, Injure, Impair, Pain, Injury, Cut, Gash, Scar, Weak Point	13
1	択	たく	えら.ぶ	Choose, Select, Elect, Prefer	7
1	秀	しゅう	ひい.でる	Excel, Excellence, Beauty, Surpass	7
1	徴	ちょう、ち	しるし	Indications, Sign, Omen, Symptom, Collect, Seek, Refer To, Question	14
1	弾	だん、たん	ひ.く、はず.む、たま、はじ.く、はじ.ける、ただ.す、はじ.きゆみ	Bullet, Twang, Flip, Snap	12
1	償	しょう	つぐな.う	Reparation, Make Up For, Recompense, Redeem	17
1	功	こう、く	いさお	Achievement, Merits, Success, Honor, Credit	5
1	拠	きょ、こ	よ.る	Foothold, Based On, Follow, Therefore	8
1	秘	ひ	ひ.める、ひそ.か、かく.す	Secret, Conceal	10
1	拒	きょ、ご	こば.む	Repel, Refuse, Reject, Decline	8
1	刑	けい		Punish, Penalty, Sentence, Punishment	6
1	塚	ちょう	つか	Hillock, Mound	12
1	致	ち	いた.す	Doth, Do, Send, Forward, Cause, Exert, Incur, Engage	10
1	繰	そう	く.る	Winding, Reel, Spin, Turn (pages), Look Up, Refer To	19
1	尾	び	お	Tail, End, Counter For Fish, Lower Slope Of Mountain	7
1	描	びょう	えが.く、か.く	Sketch, Compose, Write, Draw, Paint	11
1	鈴	れい、りん	すず	Small Bell, Buzzer	13
1	盤	ばん		Tray, Shallow Bowl, Platter, Tub, Board, Phonograph Record	15
1	項	こう	うなじ	Paragraph, Nape Of Neck, Clause, Item, Term (expression)	12
1	喪	そう	も	Miss, Mourning	12
1	伴	はん、ばん	ともな.う	Consort, Accompany, Bring With, Companion	7
1	養	よう、りょう	やしな.う	Foster, Bring Up, Rear, Develop, Nurture	15
1	懸	けん、け	か.ける、か.かる	State Of Suspension, Hang, Depend, Consult, Distant, Far Apart	20
1	街	がい、かい	まち	Boulevard, Street, Town	12
1	契	けい	ちぎ.る	Pledge, Promise, Vow	9
1	掲	けい	かか.げる	Put Up (a Notice), Put Up, Hoist, Display, Hang Out, Publish, Describe	11
1	躍	やく	おど.る	Leap, Dance, Skip	21
1	棄	き	す.てる	Abandon, Throw Away, Discard, Resign, Reject, Sacrifice	13
1	邸	てい	やしき	Residence, Mansion	8
1	縮	しゅく	ちぢ.む、ちぢ.まる、ちぢ.める、ちぢ.れる、ちぢ.らす	Shrink, Contract, Shrivel, Wrinkle, Reduce	17
1	還	かん	かえ.る	Send Back, Return	16
1	属	ぞく、しょく	さかん、つく、やから	Belong, Genus, Subordinate Official, Affiliated	12
1	慮	りょ	おもんぱく.る、おもんぱか.る	Prudence, Thought, Concern, Consider, Deliberate, Fear	15
1	枠		わく	Frame, Framework, Spindle, Spool, Bounding-box, (kokuji)	8
1	恵	けい、え	めぐ.む、めぐ.み	Favor, Blessing, Grace, Kindness	10
1	露	ろ、ろう	つゆ	Dew, Tears, Expose, Russia	21
1	沖	ちゅう	おき、おきつ、ちゅう.する、わく	Open Sea, Offing, Rise High Into Sky	7
1	緩	かん	ゆる.い、ゆる.やか、ゆる.む、ゆる.める	Slacken, Loosen, Relax, Lessen, Be Moderate, Ease	15
1	節	せつ、せち	ふし、のっと	Node, Season, Period, Occasion, Verse, Clause, Stanza, Honor, Joint, Knuckle, Knob, Knot, Tune, Melody	13
1	需	じゅ		Demand, Request, Need	14
1	射	しゃ	い.る、さ.す、う.つ	Shoot, Shine Into, Onto, Archery	10
1	購	こう		Subscription, Buy	17
1	揮	き	ふる.う	Brandish, Wave, Wag, Swing, Shake	12
1	充	じゅう	あ.てる、み.たす	Allot, Fill	6
1	貢	こう、く	みつ.ぐ	Tribute, Support, Finance	10
1	鹿	ろく	しか、か	Deer	11
1	却	きゃく	かえ.って、しりぞ.く、しりぞ.ける	Instead, On The Contrary, Rather, Step Back, Withdraw, Retreat	7
1	端	たん	はし、は、はた、はな	Edge, Origin, End, Point, Border, Verge, Cape	14
1	賃	ちん		Fare, Fee, Hire, Rent, Wages, Charge	13
1	獲	かく	え.る	Seize, Get, Find, Earn, Acquire, Can, May, Able To	16
1	郡	ぐん	こおり	County, District	10
1	併	へい	あわ.せる	Join, Get Together, Unite, Collective	8
1	徹	てつ		Penetrate, Clear, Pierce, Strike Home, Sit Up (all Night)	15
1	貴	き	たっと.い、とうと.い、たっと.ぶ、とうと.ぶ	Precious, Value, Prize, Esteem, Honor	12
1	衝	しょう	つ.く	Collide, Brunt, Highway, Opposition (astronomy), Thrust, Pierce, Stab, Prick	15
1	焦	しょう	こ.げる、こ.がす、こ.がれる、あせ.る	Char, Hurry, Impatient, Irritate, Burn, Scorch, Singe	12
1	奪	だつ	うば.う	Rob, Take By Force, Snatch Away, Dispossess, Plunder, Usurp	14
1	災	さい	わざわ.い	Disaster, Calamity, Woe, Curse, Evil	7
1	浦	ほ	うら	Bay, Creek, Inlet, Gulf, Beach, Seacoast	10
1	析	せき		Chop, Divide, Tear, Analyze	8
1	譲	じょう	ゆず.る	Defer, Turnover, Transfer, Convey	20
1	称	しょう	たた.える、とな.える、あ.げる、かな.う、はか.り、はか.る、ほめ.る	Appellation, Praise, Admire, Name, Title, Fame	10
1	納	のう、なっ、な、なん、とう	おさ.める、おさ.まる	Settlement, Obtain, Reap, Pay, Supply, Store	10
1	樹	じゅ	き	Timber, Trees, Wood, Establish, Set Up	16
1	挑	ちょう	いど.む	Challenge, Contend For, Make Love To	9
1	誘	ゆう	さそ.う、いざな.う	Entice, Lead, Tempt, Invite, Ask, Call For, Seduce, Allure	14
1	紛	ふん	まぎ.れる、まぎ.らす、まぎ.らわす、まぎ.らわしい	Distract, Be Mistaken For, Go Astray, Divert	10
1	至	し	いた.る	Climax, Arrive, Proceed, Reach, Attain, Result In	6
1	宗	しゅう、そう	むね	Religion, Sect, Denomination, Main Point, Origin, Essence	8
1	促	そく	うなが.す	Stimulate, Urge, Press, Demand, Incite	9
1	慎	しん	つつし.む、つつ.ましい、つつし、つつし.み	Humility, Be Careful, Discreet, Prudent	13
1	控	こう	ひか.える、ひか.え	Withdraw, Draw In, Hold Back, Refrain From, Be Moderate	11
1	智	ち		Wisdom, Intellect, Reason	12
1	握	あく	にぎ.る	Grip, Hold, Mould Sushi, Bribe	12
1	宙	ちゅう		Mid-air, Air, Space, Sky, Memorization, Interval Of Time	8
1	俊	しゅん		Sagacious, Genius, Excellence	9
1	銭	せん、ぜん	ぜに、すき	Coin, .01 Yen, Money	14
1	渋	じゅう、しゅう	しぶ、しぶ.い、しぶ.る	Astringent, Hesitate, Reluctant, Have Diarrhea	11
1	銃	じゅう	つつ	Gun, Arms	14
1	操	そう、さん	みさお、あやつ.る	Maneuver, Manipulate, Operate, Steer, Chastity, Virginity, Fidelity	16
1	携	けい	たずさ.える、たずさ.わる	Portable, Carry (in Hand), Armed With, Bring Along	13
1	診	しん	み.る	Checkup, Seeing, Diagnose, Examine	12
1	託	たく	かこつ.ける、かこ.つ、かこ.つける	Consign, Requesting, Entrusting With, Pretend, Hint	10
1	撮	さつ	と.る、つま.む	Snapshot, Take Pictures	15
1	誕	たん		Nativity, Be Born, Declension, Lie, Be Arbitrary	15
1	侵	しん	おか.す	Encroach, Invade, Raid, Trespass, Violate	9
1	括	かつ	くく.る	Fasten, Tie Up, Arrest, Constrict	9
1	謝	しゃ	あやま.る	Apologize, Thank, Refuse	17
1	駆	く	か.ける、か.る	Drive, Run, Gallop, Advance, Inspire, Impel	14
1	透	とう	す.く、す.かす、す.ける、とう.る、とう.す	Transparent, Permeate, Filter, Penetrate	10
1	津	しん	つ	Haven, Port, Harbor, Ferry	9
1	壁	へき	かべ	Wall, Lining (stomach), Fence	16
1	稲	とう、て	いね、いな-	Rice Plant	14
1	仮	か、け	かり、かり-	Sham, Temporary, Interim, Assumed (name), Informal	6
1	裂	れつ	さ.く、さ.ける	Split, Rend, Tear	12
1	敏	びん	さとい	Cleverness, Agile, Alert	10
1	是	ぜ、し	これ、この、ここ	Just So, This, Right, Justice	9
1	排	はい		Repudiate, Exclude, Expel, Reject, Line Up, Arrange	11
1	裕	ゆう		Abundant, Rich, Fertile	12
1	堅	けん	かた.い	Strict, Hard, Solid, Tough, Tight, Reliable	12
1	訳	やく	わけ	Translate, Reason, Circumstance, Case	11
1	芝	し	しば	Turf, Lawn	6
1	綱	こう	つな	Hawser, Class (genus), Rope, Cord, Cable	14
1	典	てん、でん		Code, Ceremony, Law, Rule	8
1	賀	が		Congratulations, Joy	12
1	扱	そう、きゅう	あつか.い、あつか.う、あつか.る、こ.く	Handle, Entertain, Thresh, Strip	6
1	顧	こ	かえり.みる	Look Back, Review, Examine Oneself, Turn Around	21
1	弘	こう、ぐ	ひろ.い	Vast, Broad, Wide	5
1	看	かん	み.る	Watch Over, See	9
1	訟	しょう		Sue, Accuse	11
1	戒	かい	いまし.める	Commandment	7
1	祉	し		Welfare, Happiness	8
1	誉	よ	ほま.れ、ほ.める	Reputation, Praise, Honor, Glory	13
1	歓	かん	よろこ.ぶ	Delight, Joy	15
1	奏	そう	かな.でる	Play Music, Speak To A Ruler, Complete	9
1	勧	かん、けん	すす.める	Persuade, Recommend, Advise, Encourage, Offer	13
1	騒	そう	さわ.ぐ、うれい、さわ.がしい	Boisterous, Make Noise, Clamor, Disturb, Excite	18
1	閥	ばつ		Clique, Lineage, Pedigree, Faction, Clan	14
1	甲	こう、かん	きのえ	Armor, High (voice), A Grade, First Class, Former, Instep, Carapace	5
1	縄	じょう	なわ、ただ.す	Straw Rope, Cord	15
1	郷	きょう、ごう	さと	Home Town, Village, Native Place, District	11
1	揺	よう	ゆ.れる、ゆ.る、ゆ.らぐ、ゆ.るぐ、ゆ.する、ゆ.さぶる、ゆ.すぶる、うご.く	Swing, Shake, Sway, Rock, Tremble, Vibrate	12
1	免	めん	まぬか.れる、まぬが.れる	Excuse, Dismissal	8
1	既	き	すで.に	Previously, Already, Long Ago	10
1	薦	せん	すす.める	Recommend, Mat, Advise, Encourage, Offer	16
1	隣	りん	とな.る、となり	Neighboring	16
1	華	か、け	はな	Splendor, Flower, Petal, Shine, Luster, Ostentatious, Showy, Gay, Gorgeous	10
1	範	はん		Pattern, Example, Model	15
1	隠	いん、おん	かく.す、かく.し、かく.れる、かか.す、よ.る	Conceal, Hide, Cover	14
1	徳	とく		Benevolence, Virtue, Goodness, Commanding Respect	14
1	哲	てつ	さとい、あきらか	Philosophy, Clear	10
1	杉	さん	すぎ	Cedar, Cryptomeria	7
1	釈	しゃく、せき	とく、す.てる、ゆる.す	Explanation	11
1	己	こ、き	おのれ、つちのと、な	Self	3
1	妥	だ		Gentle, Peace, Depravity	7
1	威	い	おど.す、おど.し、おど.かす	Intimidate, Dignity, Majesty, Menace, Threaten	9
1	豪	ごう	えら.い	Overpowering, Great, Powerful, Excelling, Australia	14
1	熊	ゆう	くま	Bear	14
1	滞	たい、てい	とどこお.る	Stagnate, Be Delayed, Overdue, Arrears	13
1	微	び	かす.か	Delicate, Minuteness, Insignificance	13
1	隆	りゅう		Hump, High, Noble, Prosperity	11
1	症	しょう		Symptoms, Illness	10
1	暫	ざん	しばら.く	Temporarily, A While, Moment, Long Time	15
1	忠	ちゅう		Loyalty, Fidelity, Faithfulness	8
1	倉	そう	くら	Godown, Warehouse, Storehouse, Cellar, Treasury	10
1	彦	げん	ひこ	Lad, Boy (ancient)	9
1	肝	かん	きも	Liver, Pluck, Nerve, Chutzpah	7
1	喚	かん	わめ.く	Yell, Cry, Call, Scream, Summon	12
1	沿	えん	そ.う	Run Alongside, Follow Along, Run Along, Lie Along	8
1	妙	みょう、びょう	たえ	Exquisite, Strange, Queer, Mystery, Miracle, Excellent, Delicate, Charming	7
1	唱	しょう	とな.える	Chant, Recite, Call Upon, Yell	11
1	阿	あ、お	おもね.る、くま	Africa, Flatter, Fawn Upon, Corner, Nook, Recess	8
1	索	さく		Cord, Rope, Searching, Inquiring	10
1	誠	せい	まこと	Sincerity, Admonish, Warn, Prohibit, Truth, Fidelity	13
1	襲	しゅう	おそ.う、かさ.ね	Attack, Advance On, Succeed To, Pile, Heap	22
1	懇	こん	ねんご.ろ	Sociable, Kind, Courteous, Hospitable, Cordial	17
1	俳	はい		Haiku, Actor	10
1	柄	へい	がら、え、つか	Design, Pattern, Build, Nature, Character, Handle, Crank, Grip, Knob, Shaft	9
1	驚	きょう	おどろ.く、おどろ.かす	Wonder, Be Surprised, Frightened, Amazed	22
1	麻	ま、まあ	あさ	Hemp, Flax, Numb	11
1	李	り	すもも	Plum	7
1	浩	こう	おおき.い、ひろ.い	Wide Expanse, Abundance, Vigorous	10
1	剤	ざい、すい、せい	かる、けず.る	Dose, Medicine, Drug	10
1	瀬	らい	せ	Rapids, Current, Torrent, Shallows, Shoal	19
1	趣	しゅ	おもむき、おもむ.く	Purport, Gist, Elegance, Interest, Proceed To, Tend, Become	15
1	陥	かん	おちい.る、おとしい.れる	Collapse, Fall Into, Cave In, Fall (castle), Slide Into	10
1	斎	さい	とき、つつし.む、ものいみ、い.む、いわ.う、いつ.く	Purification, Buddhist Food, Room, Worship, Avoid, Alike	11
1	貫	かん	つらぬ.く、ぬ.く、ぬき	Pierce, 8 1/3lbs, Penetrate, Brace	11
1	仙	せん、せんと		Hermit, Wizard, Cent	5
1	慰	い	なぐさ.める、なぐさ.む	Consolation, Amusement, Seduce, Cheer, Make Sport Of, Comfort, Console	15
1	序	じょ	つい.で、ついで	Preface, Beginning, Order, Precedence, Occasion, Chance, Incidentally	7
1	旬	じゅん、しゅん		Decameron, Ten-day Period, Season (for Specific Products)	6
1	兼	けん	か.ねる	Concurrently, And, Beforehand, In Advance	10
1	聖	せい、しょう	ひじり	Holy, Saint, Sage, Master, Priest	13
1	旨	し	むね、うま.い	Delicious, Relish, Show A Liking For, Purport, Will, Clever, Expert	6
1	即	そく	つ.く、つ.ける、すなわ.ち	Instant, Namely, As Is, Conform, Agree, Adapt	7
1	柳	りゅう	やなぎ	Willow	9
1	舎	しゃ、せき	やど.る	Cottage, Inn, Hut, House, Mansion	8
1	偽	ぎ、か	いつわ.る、にせ、いつわ.り	Falsehood, Lie, Deceive, Pretend, Counterfeit, Forgery	11
1	較	かく、こう	くら.べる	Contrast, Compare	13
1	覇	は、はく	はたがしら	Hegemony, Supremacy, Leadership, Champion	19
1	詳	しょう	くわ.しい、つまび.らか	Detailed, Full, Minute, Accurate, Well-informed	13
1	抵	てい		Resist, Reach, Touch	8
1	脅	きょう	おびや.かす、おど.す、おど.かす	Threaten, Coerce	10
1	茂	も	しげ.る	Overgrown, Grow Thick, Be Luxuriant	8
1	犠	ぎ、き	いけにえ	Sacrifice	17
1	旗	き	はた	National Flag, Banner, Standard	14
1	距	きょ	へだ.たる、けづめ	Long-distance, Spur, Fetlock	12
1	雅	が	みや.び	Gracious, Elegant, Graceful, Refined	13
1	飾	しょく	かざ.る、かざ.り	Decorate, Ornament, Adorn, Embellish	13
1	網	もう	あみ	Netting, Network	14
1	竜	りゅう、りょう、ろう	たつ、いせ	Dragon, Imperial	10
1	詩	し	うた	Poem, Poetry	13
1	繁	はん	しげ.る、しげ.く	Luxuriant, Thick, Overgrown, Frequency, Complexity, Trouble	16
1	翼	よく	つばさ	Wing, Plane, Flank	17
1	潟	せき	かた	Lagoon	15
1	敵	てき	かたき、あだ、かな.う	Enemy, Foe, Opponent	15
1	魅	み		Fascination, Charm, Bewitch	15
1	嫌	けん、げん	きら.う、きら.い、いや	Dislike, Detest, Hate	13
1	斉	せい、さい	そろ.う、ひと.しい、ひと.しく、あたる、はやい	Adjusted, Alike, Equal, Similar Variety Of	8
1	敷	ふ	し.く	Spread, Pave, Sit, Promulgate	15
1	擁	よう		Hug, Embrace, Possess, Protect, Lead	16
1	圏	けん	かこ.い	Sphere, Circle, Radius, Range	12
1	酸	さん	す.い	Acid, Bitterness, Sour, Tart	14
1	罰	ばつ、ばち、はつ	ばっ.する	Penalty, Punishment	14
1	滅	めつ	ほろ.びる、ほろ.ぶ、ほろ.ぼす	Destroy, Ruin, Overthrow, Perish	13
1	礎	そ	いしずえ	Cornerstone, Foundation Stone	18
1	腐	ふ	くさ.る、くさ.れる、くさ.れ、くさ.らす、くさ.す	Rot, Decay, Sour	14
1	脚	きゃく、きゃ、かく	あし	Skids, Leg, Undercarriage, Lower Part, Base	11
1	潮	ちょう	しお、うしお	Tide, Salt Water, Opportunity	15
1	梅	ばい	うめ	Plum	10
1	尽	じん、さん	つ.くす、つ.きる、つ.かす、さかづき、ことごと.く、つか、つき	Exhaust, Use Up, Run Out Of, Deplete, Befriend, Serve	6
1	僕	ぼく	しもべ	Me, I (male), Servant, Manservant	14
1	桜	おう、よう	さくら	Cherry	10
1	滑	かつ、こつ	すべ.る、なめ.らか	Slippery, Slide, Slip, Flunk	13
1	孤	こ		Orphan, Alone	9
1	炎	えん	ほのお	Inflammation, Flame, Blaze	8
1	賠	ばい		Compensation, Indemnify	15
1	句	く		Phrase, Clause, Sentence, Passage, Paragraph, Counter For Haiku	5
1	鋼	こう	はがね	Steel	16
1	頑	がん	かたく	Stubborn, Foolish, Firmly	13
1	鎖	さ	くさり、とざ.す	Chain, Irons, Connection	18
1	彩	さい	いろど.る	Coloring, Paint, Makeup	11
1	摩	ま	ま.する、さす.る、す.る	Chafe, Rub, Polish, Grind, Scrape	15
1	励	れい	はげ.む、はげ.ます	Encourage, Be Diligent, Inspire	7
1	縦	じゅう	たて	Vertical, Length, Height, Self-indulgent, Wayward	16
1	輝	き	かがや.く	Radiance, Shine, Sparkle, Gleam, Twinkle	15
1	蓄	ちく	たくわ.える	Amass, Raise, Hoard, Store	13
1	軸	じく		Axis, Pivot, Stem, Stalk, Counter For Book Scrolls	12
1	巡	じゅん	めぐ.る、めぐ.り	Patrol, Go Around, Circumference	6
1	稼	か	かせ.ぐ	Earnings, Work, Earn Money	15
1	瞬	しゅん	またた.く、まじろ.ぐ	Wink, Blink, Twinkle	18
1	砲	ほう		Cannon, Gun	10
1	噴	ふん	ふ.く	Erupt, Spout, Emit, Flush Out	15
1	誇	こ	ほこ.る	Boast, Be Proud, Pride, Triumphantly	13
1	祥	しょう	さいわ.い、きざ.し、よ.い、つまび.らか	Auspicious, Happiness, Blessedness, Good Omen, Good Fortune	10
1	牲	せい		Animal Sacrifice, Offering	9
1	秩	ちつ		Regularity, Salary, Order	10
1	帝	てい	みかど	Sovereign, The Emperor, God, Creator	9
1	宏	こう	ひろ.い	Wide, Large	7
1	唆	さ	そそ.る、そそのか.す	Tempt, Seduce, Instigate, Promote	10
1	阻	そ	はば.む	Thwart, Separate From, Prevent, Obstruct, Deter, Impede	8
1	泰	たい		Peaceful, Calm, Peace, Easy, Thailand, Extreme, Excessive, Great	10
1	賄	わい	まかな.う	Bribe, Board, Supply, Finance	13
1	撲	ぼく		Slap, Strike, Hit, Beat, Tell, Speak	15
1	堀	くつ	ほり	Ditch, Moat, Canal	11
1	菊	きく		Chrysanthemum	11
1	絞	こう	しぼ.る、し.める、し.まる	Strangle, Constrict, Wring	12
1	縁	えん	ふち、ふちど.る、ゆかり、よすが、へり、えにし	Affinity, Relation, Connection, Edge, Border, Verge, Brink	15
1	唯	ゆい、い	ただ	Solely, Only, Merely, Simply	11
1	膨	ぼう	ふく.らむ、ふく.れる	Swell, Get Fat, Thick	16
1	矢	し	や	Dart, Arrow	5
1	耐	たい	た.える	-proof, Enduring	9
1	塾	じゅく		Cram School, Private School	14
1	漏	ろう	も.る、も.れる、も.らす	Leak, Escape, Time	14
1	慶	けい	よろこ.び	Jubilation, Congratulate, Rejoice, Be Happy	15
1	猛	もう		Fierce, Rave, Rush, Become Furious, Wildness, Strength	11
1	芳	ほう	かんば.しい	Perfume, Balmy, Favorable, Fragrant	7
1	懲	ちょう	こ.りる、こ.らす、こ.らしめる	Penal, Chastise, Punish, Discipline	18
1	剣	けん	つるぎ	Sabre, Sword, Blade, Clock Hand	10
1	彰	しょう		Patent, Clear	14
1	棋	き	ご	Chess Piece, Japanese Chess, Shogi	12
1	丁	ちょう、てい、ちん、とう、ち	ひのと	Street, Ward, Town, Counter For Guns, Tools, Leaves Or Cakes Of Something, Even Number, 4th Calendar Sign	2
1	恒	こう	つね、つねに	Constancy, Always	9
1	揚	よう	あ.げる、あ.がる	Raise, Elevate, Hoist, Praise, Extol, Fry In Deep Fat	12
1	冒	ぼう	おか.す	Risk, Face, Defy, Dare, Damage, Assume (a Name)	9
1	之	し	の、これ、ゆく、この	Of, This	3
1	倫	りん		Ethics, Companion	10
1	陳	ちん	ひ.ねる	Exhibit, State, Relate, Explain	11
1	憶	おく		Recollection, Think, Remember	16
1	潜	せん	ひそ.む、もぐ.る、かく.れる、くぐ.る、ひそ.める	Submerge, Conceal, Hide, Lower (voice), Hush	15
1	梨	り	なし	Pear Tree	11
1	仁	じん、に、にん		Humanity, Virtue, Benevolence, Charity, Man, Kernel	4
1	克	こく	か.つ	Overcome, Kindly, Skillfully	7
1	岳	がく	たけ	Point, Peak, Mountain	8
1	概	がい	おおむ.ね	Outline, Condition, Approximation, Generally	14
1	拘	こう	かか.わる	Arrest, Seize, Concerned, Adhere To, Despite	8
1	墓	ぼ	はか	Grave, Tomb	13
1	黙	もく、ぼく	だま.る、もだ.す	Silence, Become Silent, Stop Speaking, Leave As Is	15
1	須	す、しゅ	すべから.く、すべし、ひげ、まつ、もち.いる、もと.める	Ought, By All Means, Necessarily	12
1	偏	へん	かたよ.る	Partial, Side, Left-side Radical, Inclining, Biased	11
1	雰	ふん		Atmosphere, Fog	12
1	遇	ぐう	あ.う	Meet, Encounter, Interview, Treat, Entertain, Receive, Deal With	12
1	諮	し	はか.る	Consult With	16
1	狭	きょう、こう	せま.い、せば.める、せば.まる、さ	Cramped, Narrow, Contract, Tight	9
1	卓	たく		Eminent, Table, Desk, High	8
1	亀	き、きゅう、きん	かめ	Tortoise, Turtle	11
1	糧	りょう、ろう	かて	Provisions, Food, Bread	18
1	簿	ぼ		Register, Record Book	19
1	炉	ろ	いろり	Hearth, Furnace, Kiln, Reactor	8
1	牧	ぼく	まき	Breed, Care For, Shepherd, Feed, Pasture	8
1	殊	しゅ	こと	Particularly, Especially, Exceptionally	10
1	殖	しょく	ふ.える、ふ.やす	Augment, Increase, Multiply, Raise	12
1	艦	かん		Warship	21
1	輩	はい	やから、やかい、ともがら	Comrade, Fellow, People, Companions	15
1	穴	けつ	あな	Hole, Aperture, Slit, Cave, Den	5
1	奇	き	く.しき、あや.しい、くし、めずら.しい	Strange, Strangeness, Curiosity	8
1	慢	まん		Ridicule, Laziness	14
1	鶴	かく	つる	Crane, Stork	21
1	謀	ぼう、む	はか.る、たばか.る、はかりごと	Conspire, Cheat, Impose On, Plan, Devise, Scheme, Have In Mind, Deceive	16
1	暖	だん、のん	あたた.か、あたた.かい、あたた.まる、あたた.める	Warmth	13
1	昌	しょう	さかん	Prosperous, Bright, Clear	8
1	拍	はく、ひょう		Clap, Beat (music)	8
1	朗	ろう	ほが.らか、あき.らか	Melodious, Clear, Bright, Serene, Cheerful	10
1	寛	かん	くつろ.ぐ、ひろ.い、ゆる.やか	Tolerant, Leniency, Generosity, Relax, Feel At Home, Be At Ease, Broadminded	13
1	覆	ふく	おお.う、くつがえ.す、くつがえ.る	Capsize, Cover, Shade, Mantle, Be Ruined	18
1	胞	ほう		Placenta, Sac, Sheath	9
1	泣	きゅう	な.く	Cry, Weep, Moan	8
1	隔	かく	へだ.てる、へだ.たる	Isolate, Alternate, Distance, Separate, Gulf	13
1	浄	じょう、せい	きよ.める、きよ.い	Clean, Purify, Cleanse, Exorcise, Manchu Dynasty	9
1	没	ぼつ、もつ	おぼ.れる、しず.む、ない	Drown, Sink, Hide, Fall Into, Disappear, Die	7
1	暇	か	ひま、いとま	Spare Time, Rest, Leisure, Time, Leave Of Absence	13
1	肺	はい		Lungs	9
1	貞	てい	さだ	Upright, Chastity, Constancy, Righteousness	9
1	靖	せい、じょう	やす.んじる	Peaceful	13
1	鑑	かん	かんが.みる、かがみ	Specimen, Take Warning From, Learn From	23
1	飼	し	か.う	Domesticate, Raise, Keep, Feed	13
1	陰	いん	かげ、かげ.る	Shade, Yin, Negative, Sex Organs, Secret, Shadow	11
1	銘	めい		Inscription, Signature (of Artisan)	14
1	随	ずい	まにま.に、したが.う	Follow, Though, Notwithstanding, While, During, Both, All, Obey, Submit To, Comply, At The Mercy Of (the Waves)	12
1	烈	れつ	はげ.しい	Ardent, Violent, Vehement, Furious, Severe, Extreme	10
1	尋	じん	たず.ねる、ひろ	Inquire, Fathom, Look For	12
1	稿	こう	わら、したがき	Draft, Copy, Manuscript, Straw	15
1	丹	たん	に	Rust-colored, Red, Red Lead, Pills, Sincerity	4
1	啓	けい	ひら.く、さと.す	Disclose, Open, Say	11
1	也	や、え	なり、か、また	To Be (classical)	3
1	丘	きゅう	おか	Hill, Knoll	5
1	棟	とう	むね、むな-	Ridgepole, Ridge	12
1	壌	じょう	つち	Lot, Earth, Soil	16
1	漫	まん	みだり.に、そぞ.ろ	Cartoon, Involuntarily, Unrestrained, In Spite Of Oneself, Corrupt	14
1	玄	げん	くろ、くろ.い	Mysterious, Occultness, Black, Deep, Profound	5
1	粘	ねん	ねば.る	Sticky, Glutinous, Greasy, Persevere	11
1	悟	ご	さと.る	Enlightenment, Perceive, Discern, Realize, Understand	10
1	舗	ほ		Shop, Store, Pave	15
1	妊	にん、じん	はら.む、みごも.る	Pregnancy	7
1	熟	じゅく	う.れる	Mellow, Ripen, Mature, Acquire Skill	15
1	旭	きょく	あさひ	Rising Sun, Morning Sun	6
1	恩	おん		Grace, Kindness, Goodness, Favor, Mercy, Blessing, Benefit	10
1	騰	とう	あが.る、のぼ.る	Leaping Up, Jumping Up, Rising, Advancing, Going	20
1	往	おう	い.く、いにしえ、さき.に、ゆ.く	Journey, Travel, Chase Away, Let Go, Going, Before, Formerly	8
1	豆	とう、ず	まめ、まめ-	Beans, Pea, Midget	7
1	遂	すい	と.げる、つい.に	Consummate, Accomplish, Attain, Commit (suicide)	12
1	狂	きょう	くる.う、くる.おしい、くるお.しい	Lunatic, Insane, Crazy, Confuse	7
1	岐	き、ぎ		Branch Off, Fork In Road, Scene, Arena, Theater	7
1	陛	へい		Highness, Steps (of Throne)	10
1	緯	い	よこいと、ぬき	Horizontal, Woof, Left & Right, (parallels Of) Latitude, Prediction	16
1	培	ばい	つちか.う	Cultivate, Foster	11
1	衰	すい	おとろ.える	Decline, Wane, Weaken	10
1	艇	てい		Rowboat, Small Boat	13
1	屈	くつ	かが.む、かが.める	Yield, Bend, Flinch, Submit	8
1	径	けい	みち、こみち、さしわたし、ただちに	Diameter, Path, Method	8
1	淡	たん	あわ.い	Thin, Faint, Pale, Fleeting	11
1	抽	ちゅう	ひき-	Pluck, Pull, Extract, Excel	8
1	披	ひ		Expose, Open	8
1	廷	てい		Courts, Imperial Court, Government Office	7
1	錦	きん	にしき	Brocade, Fine Dress, Honors	16
1	准	じゅん		Quasi-, Semi-, Associate	10
1	暑	しょ	あつ.い	Sultry, Hot, Summer Heat	12
1	磯	き	いそ	Seashore, Beach	17
1	奨	しょう、そう	すす.める	Exhort, Urge, Encourage	13
1	浸	しん	ひた.す、ひた.る、つ.かる	Immersed, Soak, Dip, Steep, Moisten, Wet, Dunk	10
1	剰	じょう	あまつさえ、あま.り、あま.る	Surplus, Besides	11
1	胆	たん	きも	Gall Bladder, Courage, Pluck, Nerve	9
1	繊	せん		Slender, Fine, Thin Kimono	17
1	駒	く	こま	Pony, Horse, Colt	15
1	虚	きょ、こ	むな.しい、うつ.ろ	Void, Emptiness, Unpreparedness, Crack, Fissure, Untruth	11
1	霊	れい、りょう	たま	Spirits, Soul	15
1	帳	ちょう	とばり	Notebook, Account Book, Album, Curtain, Veil, Net, Tent	11
1	悔	かい	く.いる、く.やむ、くや.しい	Repent, Regret	9
1	諭	ゆ	さと.す	Rebuke, Admonish, Charge, Warn, Persuade	16
1	惨	さん、ざん	みじ.め、いた.む、むご.い	Wretched, Disaster, Cruelty, Harsh	11
1	虐	ぎゃく	しいた.げる	Tyrannize, Oppress	9
1	翻	ほん、はん	ひるがえ.る、ひるがえ.す	Flip, Turn Over, Wave, Flutter, Change (mind)	18
1	墜	つい	お.ちる、お.つ	Crash, Fall (down)	15
1	沼	しょう	ぬま	Marsh, Lake, Bog, Swamp, Pond	8
1	据	きょ	す.える、す.わる	Set, Lay A Foundation, Install, Equip, Squat Down, Sit Down	11
1	肥	ひ	こ.える、こえ、こ.やす、こ.やし、ふと.る	Fertilizer, Get Fat, Fertile, Manure, Pamper	8
1	徐	じょ	おもむ.ろに	Gradually, Slowly, Deliberately, Gently	10
1	糖	とう		Sugar	16
1	搭	とう		Board, Load (a Vehicle), Ride	12
1	盾	じゅん	たて	Shield, Escutcheon, Pretext	9
1	脈	みゃく	すじ	Vein, Pulse, Hope	10
1	滝	ろう、そう	たき	Waterfall, Rapids, Cascade	13
1	軌	き		Rut, Wheel, Track, Model, Way Of Doing	9
1	俵	ひょう	たわら	Bag, Bale, Sack, Counter For Bags	10
1	妨	ぼう	さまた.げる	Disturb, Prevent, Hamper, Obstruct	7
1	擦	さつ	す.る、す.れる、こす.る、こす.れる	Grate, Rub, Scratch, Scrape, Chafe, Scour	17
1	鯨	げい	くじら	Whale	19
1	荘	そう、しょう、ちゃん	ほうき、おごそ.か	Villa, Inn, Cottage, Feudal Manor, Solemn, Dignified	9
1	諾	だく		Consent, Assent, Agreement	15
1	雷	らい	かみなり、いかずち、いかづち	Thunder, Lightning Bolt	13
1	漂	ひょう	ただよ.う	Drift, Float (on Liquid)	14
1	懐	かい、え	ふところ、なつ.かしい、なつ.かしむ、なつ.く、なつ.ける、なず.ける、いだ.く、おも.う	Pocket, Feelings, Heart, Yearn, Miss Someone, Become Attached To, Bosom, Breast	16
1	勘	かん		Intuition, Perception, Check, Compare, Sixth Sense	11
1	栽	さい		Plantation, Planting	10
1	拐	かい		Kidnap, Falsify	8
1	駄	だ、た		Burdensome, Pack Horse, Horse Load, Send By Horse, Trivial, Worthless	14
1	添	てん	そ.える、そ.う	Annexed, Accompany, Marry, Suit, Meet, Satisfy, Attach, Append, Garnish, Imitate	11
1	冠	かん	かんむり	Crown, Best, Peerless	9
1	斜	しゃ	なな.め、はす	Diagonal, Slanting, Oblique	11
1	鏡	きょう、けい	かがみ	Mirror, Speculum, Barrel-head, Round Rice-cake Offering	19
1	聡	そう	さと.い、みみざと.い	Wise, Fast Learner	14
1	浪	ろう		Wandering, Waves, Billows, Reckless, Unrestrained	10
1	亜	あ	つ.ぐ	Asia, Rank Next, Come After, -ous	7
1	覧	らん	み.る	Perusal, See	17
1	詐	さ	いつわ.る	Lie, Falsehood, Deceive, Pretend	12
1	壇	だん、たん		Podium, Stage, Rostrum, Terrace	16
1	勲	くん	いさお	Meritorious Deed, Merit	15
1	魔	ま		Witch, Demon, Evil Spirit	21
1	酬	しゅう、しゅ、とう	むく.いる	Repay, Reward, Retribution	13
1	紫	し	むらさき	Purple, Violet	12
1	曙	しょ	あけぼの	Dawn, Daybreak	17
1	紋	もん		Family Crest, Figures	10
1	卸	しゃ	おろ.す、おろし、おろ.し	Wholesale	9
1	奮	ふん	ふる.う	Stirred Up, Be Invigorated, Flourish	16
1	欄	らん	てすり	Column, Handrail, Blank, Space	20
1	逸	いつ	そ.れる、そ.らす、はぐ.れる	Deviate, Idleness, Leisure, Miss The Mark, Evade, Elude, Parry, Diverge	11
1	涯	がい	はて	Horizon, Shore, Limit, Bound	11
1	拓	たく	ひら.く	Clear (the Land), Open, Break Up (land)	8
1	眼	がん、げん	まなこ、め	Eyeball	11
1	獄	ごく		Prison, Jail	14
1	尚	しょう	なお	Esteem, Furthermore, Still, Yet	8
1	彫	ちょう	ほ.る	Carve, Engrave, Chisel	11
1	穏	おん	おだ.やか	Calm, Quiet, Moderation	16
1	顕	けん	あきらか、あらわ.れる	Appear, Existing	18
1	巧	こう	たく.み、たく.む、うま.い	Adroit, Skilled, Ingenuity	5
1	矛	む、ぼう	ほこ	Halberd, Arms, Festival Float	5
1	垣	えん	かき	Hedge, Fence, Wall	9
1	欺	ぎ	あざむ.く	Deceit, Cheat, Delude	12
1	釣	ちょう	つ.る、つ.り、つ.り-	Angling, Fish, Catch, Allure, Ensnare	11
1	萩	しゅう	はぎ	Bush Clover	12
1	粛	しゅく、すく	つつし.む	Solemn, Quietly, Softly	11
1	栗	りつ、り	くり、おののく	Chestnut	10
1	愚	ぐ	おろ.か	Foolish, Folly, Absurdity, Stupid	13
1	嘉	か	よみ.する、よい	Applaud, Praise, Esteem, Happy, Auspicious	14
1	遭	そう	あ.う、あ.わせる	Encounter, Meet, Party, Association, Interview, Join	14
1	架	か	か.ける、か.かる	Erect, Frame, Mount, Support, Shelf, Construct	9
1	鬼	き	おに、おに-	Ghost, Devil	10
1	庶	しょ		Commoner, All, Bastard	11
1	稚	ち、じ	いとけない、おさない、おくて、おでる	Immature, Young	13
1	滋	じ、し		Nourishing, More & More, Be Luxuriant, Planting, Turbidity	12
1	幻	げん	まぼろし	Phantasm, Vision, Dream, Illusion, Apparition	4
1	煮	しゃ	に.る、に.える、に.やす	Boil, Cook	12
1	姫	き	ひめ、ひめ-	Princess	10
1	誓	せい	ちか.う	Vow, Swear, Pledge	14
1	把	は、わ		Grasp, Faggot, Bunch, Counter For Bundles	7
1	践	せん	ふ.む	Tread, Step On, Trample, Practice, Carry Through	13
1	呈	てい		Display, Offer, Present, Send, Exhibit	7
1	疎	そ、しょ	うと.い、うと.む、まば.ら	Alienate, Rough, Neglect, Shun, Sparse, Penetrate	12
1	仰	ぎょう、こう	あお.ぐ、おお.せ、お.っしゃる、おっしゃ.る	Face-up, Look Up, Depend, Seek, Respect, Rever, Drink, Take	6
1	剛	ごう		Sturdy, Strength	10
1	疾	しつ	はや.い	Rapidly	10
1	征	せい		Subjugate, Attack The Rebellious, Collect Taxes	8
1	砕	さい	くだ.く、くだ.ける	Smash, Break, Crush, Familiar, Popular	9
1	謡	よう	うた.い、うた.う	Song, Sing, Ballad, Noh Chanting	16
1	嫁	か	よめ、とつ.ぐ、い.く、ゆ.く	Marry Into, Bride	13
1	謙	けん	へりくだ.る	Self-effacing, Humble Oneself, Condescend, Be Modest	17
1	后	こう、ご	きさき	Empress, Queen, After, Behind, Back, Later	6
1	嘆	たん	なげ.く、なげ.かわしい	Sigh, Lament, Moan, Grieve, Sigh Of Admiration	13
1	菌	きん		Germ, Fungus, Bacteria	11
1	鎌	れん、けん	かま	Sickle, Scythe, Trick	18
1	巣	そう	す、す.くう	Nest, Rookery, Hive, Cobweb, Den	11
1	頻	ひん	しき.りに	Repeatedly, Recur	17
1	琴	きん、ごん	こと	Harp, Koto	12
1	班	はん		Squad, Corps, Unit, Group	10
1	棚	ほう	たな	Shelf, Ledge, Rack, Mount, Mantle, Trellis	12
1	潔	けつ	いさぎよ.い	Undefiled, Pure, Clean, Righteous, Gallant	15
1	酷	こく	ひど.い	Cruel, Severe, Atrocious, Unjust	14
1	宰	さい		Superintend, Manager, Rule	10
1	廊	ろう		Corridor, Hall, Tower	12
1	寂	じゃく、せき	さび、さび.しい、さび.れる、さみ.しい	Loneliness, Quietly, Mellow, Mature, Death Of A Priest	11
1	辰	しん、じん	たつ	Sign Of The Dragon, 7-9am, Fifth Sign Of Chinese Zodiac, Shin Dragon Radical (no. 161)	7
1	霞	か、げ	かすみ、かす.む	Be Hazy, Grow Dim, Blurred	17
1	伏	ふく	ふ.せる、ふ.す	Prostrated, Bend Down, Bow, Cover, Lay (pipes)	6
1	碁	ご		Go	13
1	俗	ぞく		Vulgar, Customs, Manners, Worldliness, Mundane Things	9
1	漠	ばく		Vague, Obscure, Desert, Wide	13
1	邪	じゃ	よこし.ま	Wicked, Injustice, Wrong	8
1	晶	しょう		Sparkle, Clear, Crystal	12
1	墨	ぼく	すみ	Black Ink, India Ink, Ink Stick, Mexico	14
1	鎮	ちん	しず.める、しず.まる、おさえ	Tranquilize, Ancient Peace-preservation Centers	18
1	洞	どう	ほら	Den, Cave, Excavation	9
1	履	り	は.く	Perform, Complete, Footgear, Shoes, Boots, Put On (the Feet)	15
1	劣	れつ	おと.る	Inferiority, Be Inferior To, Be Worse	6
1	那	な、だ	なに、なんぞ、いかん	What?	7
1	殴	おう	なぐ.る	Assault, Hit, Beat, Thrash	8
1	娠	しん		With Child, Pregnancy	10
1	奉	ほう、ぶ	たてまつ.る、まつ.る、ほう.ずる	Observance, Offer, Present, Dedicate	8
1	憂	ゆう	うれ.える、うれ.い、う.い、う.き	Melancholy, Grieve, Lament, Be Anxious, Sad, Unhappy	15
1	朴	ぼく	ほう、ほお、えのき	Crude, Simple, Plain, Docile	6
1	亭	てい、ちん		Pavilion, Restaurant, Mansion, Arbor, Cottage, Vaudeville, Music Hall, Stage Name	9
1	淳	じゅん、しゅん	あつ.い	Pure	11
1	怪	かい、け	あや.しい、あや.しむ	Suspicious, Mystery, Apparition	8
1	鳩	きゅう、く	はと、あつ.める	Pigeon, Dove	13
1	酔	すい	よ.う、よ.い、よ	Drunk, Feel Sick, Poisoned, Elated, Spellbound	11
1	惜	せき	お.しい、お.しむ	Pity, Be Sparing Of, Frugal, Stingy, Regret	11
1	穫	かく		Harvest, Reap	18
1	佳	か		Excellent, Beautiful, Good, Pleasing, Skilled	8
1	潤	じゅん	うるお.う、うるお.す、うる.む	Wet, Be Watered, Profit By, Receive Benefits, Favor, Charm, Steep	15
1	悼	とう	いた.む	Lament, Grieve Over	11
1	乏	ぼう	とぼ.しい、とも.しい	Destitution, Scarce, Limited	4
1	該	がい		Above-stated, The Said, That Specific	13
1	赴	ふ	おもむ.く	Proceed, Get, Become, Tend	9
1	桑	そう	くわ	Mulberry	10
1	桂	けい	かつら	Japanese Judas-tree, Cinnamon Tree	10
1	髄	ずい		Marrow, Pith, Essence	19
1	虎	こ	とら	Tiger, Drunkard	8
1	盆	ぼん		Basin, Lantern Festival, Tray	9
1	晋	しん	すす.む	Advance	10
1	穂	すい	ほ	Ear, Ear (grain), Head, Crest (wave)	15
1	壮	そう	さかん	Robust, Manhood, Prosperity	6
1	堤	てい	つつみ	Dike, Bank, Embankment	12
1	飢	き	う.える	Hungry, Starve	10
1	傍	ぼう	かたわ.ら、わき、おか-、はた、そば	Bystander, Side, Besides, While, Nearby, Third Person	12
1	疫	えき、やく		Epidemic	9
1	累	るい		Accumulate, Involvement, Trouble, Tie Up, Continually	11
1	痴	ち	し.れる、おろか	Stupid, Foolish	13
1	搬	はん		Conveyor, Carry, Transport	13
1	晃	こう	あきらか	Clear	10
1	癒	ゆ	い.える、いや.す、い.やす	Healing, Cure, Quench (thirst), Wreak	18
1	桐	とう、どう	きり	Paulownia	10
1	寸	すん		Measurement, Tenth Of A Shaku, A Little, Small	3
1	郭	かく	くるわ	Enclosure, Quarters, Fortification, Red-light District	11
1	尿	にょう	ゆばり、いばり、しと	Urine	7
1	凶	きょう		Villain, Evil, Bad Luck, Disaster	4
1	吐	と	は.く、つ.く	Spit, Vomit, Belch, Confess, Tell (lies)	6
1	宴	えん	うたげ	Banquet, Feast, Party	10
1	鷹	よう、おう	たか	Hawk	24
1	賓	ひん		V.i.p., Guest	15
1	虜	りょ、ろ	とりこ、とりく	Captive, Barbarian, Low Epithet For The Enemy	13
1	陶	とう	すえ	Pottery, Porcelain	11
1	鐘	しょう	かね	Bell, Gong, Chimes	20
1	憾	かん	うら.む	Remorse, Regret, Be Sorry	16
1	猪	ちょ	い、いのしし	Boar	11
1	紘	こう	おおづな、つな、つなぐ	Large	10
1	磁	じ		Magnet, Porcelain	14
1	弥	み、び	や、いや、いよ.いよ、わた.る	All The More, Increasingly	8
1	昆	こん		Descendants, Elder Brother, Insect	8
1	粗	そ	あら.い、あら-	Coarse, Rough, Rugged	11
1	訂	てい	ただ.す	Revise, Correct, Decide	9
1	芽	が	め	Bud, Sprout, Spear, Germ	8
1	庄	しょう、そ、そう、ほう		Level, In The Country, Manor, Village, Hamlet	6
1	傘	さん	かさ	Umbrella	12
1	敦	とん、たい、だん、ちょう	あつ.い	Industry, Kindliness	12
1	騎	き		Equestrian, Riding On Horses, Counter For Equestrians	18
1	寧	ねい	むし.ろ	Rather, Preferably, Peaceful, Quiet, Tranquility	14
1	循	じゅん		Sequential, Follow	12
1	忍	にん	しの.ぶ、しの.ばせる	Endure, Bear, Put Up With, Conceal, Secrete, Spy, Sneak	7
1	怠	たい	おこた.る、なま.ける	Neglect, Laziness	9
1	如	じょ、にょ	ごと.し	Likeness, Like, Such As, As If, Better, Best, Equal	6
1	寮	りょう		Dormitory, Hostel, Villa, Tea Pavillion	15
1	祐	ゆう、う	たす.ける	Help	9
1	鵬	ほう	おおとり	Phoenix	19
1	鉛	えん	なまり	Lead	13
1	珠	しゅ	たま	Pearl, Gem, Jewel	10
1	凝	ぎょう	こ.る、こ.らす、こご.らす、こご.らせる、こご.る	Congeal, Freeze, Stiff, Be Absorbed In	16
1	苗	びょう、みょう	なえ、なわ-	Seedling, Sapling, Shoot	8
1	獣	じゅう	けもの、けだもの	Animal, Beast	16
1	哀	あい	あわ.れ、あわ.れむ、かな.しい	Pathetic, Grief, Sorrow, Pathos, Pity, Sympathize	9
1	跳	ちょう	は.ねる、と.ぶ	Hop, Leap Up, Spring, Jerk, Prance, Buck, Splash, Sputter, Snap	13
1	匠	しょう	たくみ	Artisan, Workman, Carpenter	6
1	垂	すい	た.れる、た.らす、た.れ、なんなんと.す	Droop, Suspend, Hang, Slouch	8
1	蛇	じゃ、だ、い、や	へび	Snake, Serpent, Hard Drinker	11
1	澄	ちょう	す.む、す.ます	Lucidity, Be Clear, Clear, Clarify, Settle, Strain, Look Grave	15
1	縫	ほう	ぬ.う	Sew, Stitch, Embroider	16
1	僧	そう		Buddhist Priest, Monk	13
1	眺	ちょう	なが.める	Stare, Watch, Look At, See, Scrutinize	11
1	亘	こう、かん、せん	わた.る、もと.める	Span, Range, Extend Over	6
1	呉	ご	く.れる、くれ	Give, Do Something For, Kingdom Of Wu	7
1	凡	ぼん、はん	およ.そ、おうよ.そ、すべ.て	Commonplace, Ordinary, Mediocre	3
1	憩	けい	いこ.い、いこ.う	Recess, Rest, Relax, Repose	16
1	媛	えん	ひめ	Beautiful Woman, Princess	12
1	溝	こう	みぞ	Gutter, Ditch, Sewer, Drain, 10**32	13
1	恭	きょう	うやうや.しい	Respect, Reverent	10
1	刈	がい、かい	か.る	Reap, Cut, Clip, Trim, Prune	4
1	睡	すい	ねむ.る、ねむ.い	Drowsy, Sleep, Die	13
1	錯	さく、しゃく		Confused, Mix, Be In Disorder	16
1	伯	はく		Chief, Count, Earl, Uncle, Brazil	7
1	笹		ささ	Bamboo Grass, (kokuji)	11
1	穀	こく		Cereals, Grain	14
1	陵	りょう	みささぎ	Mausoleum, Imperial Tomb, Mound, Hill	11
1	霧	む、ぼう、ぶ	きり	Fog, Mist	19
1	魂	こん	たましい、たま	Soul, Spirit	14
1	弊	へい		Abuse, Evil, Vice, Breakage	15
1	妃	ひ	きさき	Queen, Princess	6
1	舶	はく		Liner, Ship	11
1	餓	が	う.える	Starve, Hungry, Thirst	15
1	窮	きゅう、きょう	きわ.める、きわ.まる、きわ.まり、きわ.み	Hard Up, Destitute, Suffer, Perplexed, Cornered	15
1	掌	しょう	てのひら、たなごころ	Manipulate, Rule, Administer, Conduct, Palm Of Hand	12
1	麗	れい	うるわ.しい、うら.らか	Lovely, Beautiful, Graceful, Resplendent	19
1	綾	りん	あや	Design, Figured Cloth, Twill	14
1	臭	しゅう	くさ.い、にお.う、にお.い	Stinking, Ill-smelling, Suspicious Looking, Odor, Savor, Fragrance, Be Fragrant, Stink, Glow, Be Bright	9
1	悦	えつ	よろこ.ぶ、よろこ.ばす	Ecstasy, Joy, Rapture	10
1	刃	じん、にん	は、やいば、き.る	Blade, Sword, Edge	3
1	縛	ばく	しば.る	Truss, Arrest, Bind, Tie, Restrain	16
1	暦	れき、りゃく	こよみ	Calendar, Almanac	14
1	宜	ぎ	よろ.しい、よろ.しく	Best Regards, Good	8
1	盲	もう	めくら	Blind, Blind Man, Ignoramus	8
1	粋	すい	いき	Chic, Style, Purity, Essence, Pith, Cream, Elite, Choice	10
1	辱	じょく	はずかし.める	Embarrass, Humiliate, Shame	10
1	毅	き、ぎ	つよ.い	Strong	15
1	轄	かつ	くさび	Control, Wedge	17
1	猿	えん	さる	Monkey	13
1	弦	げん	つる	Bowstring, Chord, Hypotenuse	8
1	稔	ねん、じん、にん	みの.る、みのり	Harvest, Ripen	13
1	窒	ちつ		Plug Up, Obstruct	11
1	炊	すい	た.く	Cook, Boil	8
1	洪	こう		Deluge, Flood, Vast	9
1	摂	せつ、しょう	おさ.める、かね.る、と.る	Vicarious, Surrogate, Act In Addition To, Take In, Absorb	13
1	飽	ほう	あ.きる、あ.かす、あ.く	Sated, Tired Of, Bored, Satiate	13
1	冗	じょう		Superfluous, Uselessness	4
1	桃	とう	もも	Peach	10
1	狩	しゅ	か.る、か.り	Hunt, Raid, Gather	9
1	朱	しゅ	あけ	Vermilion, Cinnabar, Scarlet, Red, Bloody	6
1	渦	か	うず	Whirlpool, Eddy, Vortex	12
1	紳	しん		Sire, Good Belt, Gentleman	11
1	枢	すう、しゅ	とぼそ、からくり	Hinge, Pivot, Door	8
1	碑	ひ	いしぶみ	Tombstone, Monument	14
1	鍛	たん	きた.える	Forge, Discipline, Train	17
1	刀	とう	かたな、そり	Sword, Saber, Knife	2
1	鼓	こ	つづみ	Drum, Beat, Rouse, Muster	13
1	裸	ら	はだか	Naked, Nude, Uncovered, Partially Clothed	13
1	猶	ゆう、ゆ	なお	Furthermore, Still, Yet	12
1	塊	かい、け	かたまり、つちくれ	Clod, Lump, Chunk, Clot, Mass	13
1	旋	せん	め.ぐる、いばり	Rotation, Go Around	11
1	弓	きゅう	ゆみ	Bow, Bow (archery, Violin)	3
1	幣	へい	ぬさ	Cash, Bad Habit, Humble Prefix, Gift, Shinto Offerings Of Cloth, Rope, Cut Paper	15
1	膜	まく		Membrane	14
1	扇	せん	おうぎ	Fan, Folding Fan	10
1	腸	ちょう	はらわた、わた	Intestines, Guts, Bowels, Viscera	13
1	槽	そう	ふね	Vat, Tub, Tank	15
1	慈	じ	いつく.しむ	Mercy	13
1	楊	よう	やなぎ	Willow	13
1	伐	ばつ、はつ、か、ぼち	き.る、そむ.く、う.つ	Fell, Strike, Attack, Punish	6
1	駿	しゅん、すん	すぐ.れる	A Good Horse, Speed, A Fast Person	17
1	漬	し	つ.ける、つ.かる	Pickling, Soak, Moisten, Steep	14
1	糾	きゅう	ただ.す	Twist, Ask, Investigate, Verify	9
1	亮	りょう	あきらか	Clear, Help	9
1	墳	ふん		Tomb, Mound	15
1	坪	へい	つぼ	Two-mat Area, Approx. Thirty-six Sq Ft	8
1	紺	こん		Dark Blue, Navy	11
1	娯	ご		Recreation, Pleasure	10
1	椿	ちん、ちゅん	つばき	Camellia	13
1	舌	ぜつ	した	Tongue, Reed, Clapper	6
1	羅	ら	うすもの	Gauze, Thin Silk, Rome, Arrange, Spread Out	19
1	峡	きょう、こう	はざま	Gorge, Ravine	9
1	俸	ほう		Stipend, Salary	10
1	厘	りん		Rin, 1/10 Sen, 1/10 Bu	9
1	峰	ほう	みね、ね	Summit, Peak	10
1	圭	けい、け		Square Jewel, Corner, Angle, Edge	6
1	醸	じょう	かも.す	Brew, Cause	20
1	蓮	れん	はす、はちす	Lotus	13
1	弔	ちょう	とむら.う、とぶら.う	Condolences, Mourning, Funeral	4
1	乙	おつ、いつ	おと-、きのと	The Latter, Duplicate, Strange, Witty, Fishhook Radical (no. 5)	1
1	汁	じゅう	しる、つゆ	Soup, Juice, Broth, Sap, Gravy, Pus	5
1	尼	に	あま	Nun	5
1	遍	へん	あまね.く	Everywhere, Times, Widely, Generally	12
1	衡	こう		Equilibrium, Measuring Rod, Scale	16
1	薫	くん	かお.る	Send Forth Fragrance, Fragrant, Be Scented, Smoke (tobacco)	16
1	猟	りょう	かり、か.る	Game-hunting, Shooting, Game, Bag	11
1	羊	よう	ひつじ	Sheep	6
1	款	かん		Goodwill, Article, Section, Friendship, Collusion	12
1	閲	えつ	けみ.する	Review, Inspection, Revision	15
1	偵	てい		Spy	11
1	喝	かつ		Hoarse, Scold	11
1	敢	かん	あ.えて、あ.えない、あ.えず	Daring, Brave, Bold, Sad, Tragic, Pitiful	12
1	胎	たい		Womb, Uterus	9
1	酵	こう		Fermentation	14
1	憤	ふん	いきどお.る	Aroused, Resent, Be Indignant, Anger	15
1	豚	とん	ぶた	Pork, Pig	11
1	遮	しゃ	さえぎ.る	Intercept, Interrupt, Obstruct	14
1	扉	ひ	とびら	Front Door, Title Page, Front Page	12
1	硫	りゅう		Sulphur	12
1	赦	しゃ		Pardon, Forgiveness	11
1	窃	せつ	ぬす.む、ひそ.か	Stealth, Steal, Secret, Private, Hushed	9
1	泡	ほう	あわ	Bubbles, Foam, Suds, Froth	8
1	瑞	ずい、すい	みず-、しるし	Congratulations	13
1	又	ゆう	また、また-、また.の-	Or Again, Furthermore, On The Other Hand	2
1	慨	がい		Rue, Be Sad, Sigh, Lament	13
1	紡	ぼう	つむ.ぐ	Spinning	10
1	恨	こん	うら.む、うら.めしい	Regret, Bear A Grudge, Resentment, Malice, Hatred	9
1	肪	ぼう		Obese, Fat	8
1	扶	ふ	たす.ける	Aid, Help, Assist	7
1	戯	ぎ、げ	たわむ.れる、ざ.れる、じゃ.れる	Frolic, Play, Sport	15
1	伍	ご	いつつ	Five, Five-man Squad, File, Line	6
1	忌	き	い.む、い.み、い.まわしい	Mourning, Abhor, Detestable, Death Anniversary	7
1	濁	だく、じょく	にご.る、にご.す	Voiced, Uncleanness, Wrong, Nigori, Impurity	16
1	奔	ほん	はし.る	Run, Bustle	8
1	斗	と、とう		Big Dipper, Ten Sho (vol), Sake Dipper, Dots And Cross Radical (no. 68)	4
1	蘭	らん、ら		Orchid, Holland	19
1	迅	じん		Swift, Fast	6
1	肖	しょう	あやか.る	Resemblance	7
1	鉢	はち、はつ		Bowl, Rice Tub, Pot, Crown	13
1	朽	きゅう	く.ちる	Decay, Rot, Remain In Seclusion	6
1	殻	かく、こく、ばい	から、がら	Husk, Nut Shell	11
1	享	きょう、こう	う.ける	Enjoy, Receive, Undergo, Answer (phone), Take, Get, Catch	8
1	秦	しん	はた	Manchu Dynasty, Name Given To Naturalized Foreigners	10
1	茅	ぼう、みょう	かや、ちがや	Miscanthus Reed	8
1	藩	はん		Clan, Enclosure	18
1	沙	さ、しゃ	すな、よなげる	Sand	7
1	輔	ほ、ふ	たす.ける	Help	14
1	媒	ばい	なこうど	Mediator, Go-between	12
1	鶏	けい	にわとり、とり	Chicken	19
1	禅	ぜん、せん	しずか、ゆず.る	Zen, Silent Meditation	13
1	嘱	しょく	しょく.する、たの.む	Entrust, Request, Send A Message	15
1	胴	どう		Trunk, Torso, Hull (ship), Hub Of Wheel	10
1	迭	てつ		Transfer, Alternation	8
1	挿	そう	さ.す、はさ.む	Insert, Put In, Graft, Wear (sword)	10
1	嵐	らん	あらし	Storm, Tempest	12
1	椎	つい、すい	つち、う.つ	Chinquapin, Mallet, Spine	12
1	絹	けん	きぬ	Silk	13
1	陪	ばい		Obeisance, Follow, Accompany, Attend On	11
1	剖	ぼう		Divide	10
1	譜	ふ		Musical Score, Music, Note, Staff, Table, Genealogy	19
1	郁	いく		Cultural Progress, Perfume	9
1	悠	ゆう		Permanence, Distant, Long Time, Leisure	11
1	淑	しゅく	しと.やか	Graceful, Gentle, Pure	11
1	帆	はん	ほ	Sail	6
1	暁	ぎょう、きょう	あかつき、さと.る	Daybreak, Dawn, In The Event	12
1	傑	けつ	すぐ.れる	Greatness, Excellence	13
1	楠	なん、だん、ぜん、ねん	くす、くすのき	Camphor Tree	13
1	笛	てき	ふえ	Flute, Clarinet, Pipe, Whistle, Bagpipe, Piccolo	11
1	玲	れい		Sound Of Jewels	9
1	奴	ど	やつ、やっこ	Guy, Slave, Manservant, Fellow	5
1	錠	じょう		Lock, Fetters, Shackles	16
1	拳	けん、げん	こぶし	Fist	10
1	翔	しょう	かけ.る、と.ぶ	Soar, Fly	12
1	遷	せん	うつ.る、うつ.す、みやこがえ	Transition, Move, Change	15
1	拙	せつ	つたな.い	Bungling, Clumsy, Unskillful	8
1	侍	じ、し	さむらい、はべ.る	Waiter, Samurai, Wait Upon, Serve	8
1	尺	しゃく		Shaku, Japanese Foot, Measure, Scale, Rule	4
1	峠		とうげ	Mountain Peak, Mountain Pass, Climax, Crest, (kokuji)	9
1	篤	とく	あつ.い	Fervent, Kind, Cordial, Serious, Deliberate	16
1	肇	ちょう、じょう、とう	はじ.める、はじめ	Beginning	14
1	渇	かつ	かわ.く	Thirst, Dry Up, Parch	11
1	叔	しゅく		Uncle, Youth	8
1	雌	し	め-、めす、めん	Feminine, Female	14
1	亨	こう、きょう、ほう	とお.る	Pass Through, Go Smoothly	7
1	堪	かん、たん	た.える、たま.る、こら.える、こた.える	Withstand, Endure, Support, Resist	12
1	叙	じょ	つい.ず、ついで	Confer, Relate, Narrate, Describe	9
1	酢	さく	す	Vinegar, Sour, Acid, Tart	12
1	吟	ぎん		Versify, Singing, Recital	7
1	逓	てい	かわ.る、たがいに	Relay, In Turn, Sending	10
1	嶺	れい、りょう	みね	Peak, Summit	17
1	甚	じん	はなは.だ、はなは.だしい	Tremendously, Very, Great, Exceedingly	9
1	喬	きょう	たか.い	High, Boasting	12
1	崇	すう	あが.める	Adore, Respect, Revere, Worship	11
1	漆	しつ	うるし	Lacquer, Varnish, Seven	14
1	岬	こう	みさき	Headland, Cape, Spit, Promontory	8
1	癖	へき	くせ、くせ.に	Mannerism, Habit, Vice, Trait, Fault, Kink	18
1	愉	ゆ	たの.しい、たの.しむ	Pleasure, Happy, Rejoice	12
1	寅	いん	とら	Sign Of The Tiger, 3-5am, Third Sign Of Chinese Zodiac	11
1	礁	しょう		Reef, Sunken Rock	17
1	乃	ない、だい、の、あい	の、すなわ.ち、なんじ	From, Possessive Particle, Whereupon, Accordingly	2
1	洲	しゅう、す	しま	Continent, Sandbar, Island, Country	9
1	屯	とん	たむろ	Barracks, Police Station, Camp, Ton	4
1	樺	か	かば、かんば	Birch, Dark Red	14
1	槙	てん、しん	まき、こずえ	Twig, Ornamental Evergreen	14
1	姻	いん		Matrimony, Marry	9
1	巌	がん	いわ、いわお、けわ.しい	Rock, Crag, Boulder	20
1	擬	ぎ	まが.い、もど.き	Mimic, Aim (a Gun) At, Nominate, Imitate	17
1	塀	へい、べい		Fence, Wall, (kokuji)	12
1	唇	しん	くちびる	Lips	10
1	睦	ぼく、もく	むつ.まじい、むつ.む、むつ.ぶ	Intimate, Friendly, Harmonious	13
1	閑	かん		Leisure	12
1	胡	う、こ、ご	なんぞ	Barbarian, Foreign	9
1	幽	ゆう	ふか.い、かす.か、くら.い、しろ.い	Seclude, Confine To A Room, Deep, Profound, Secluded, Faint, Dark, Tranquil, Calm	9
1	峻	しゅん	けわ.しい、たか.い	High, Steep	10
1	曹	そう、ぞう		Office, Official, Comrade, Fellow	11
1	詠	えい	よ.む、うた.う	Recitation, Poem, Song, Composing	12
1	卑	ひ	いや.しい、いや.しむ、いや.しめる	Lowly, Base, Vile, Vulgar	9
1	侮	ぶ	あなど.る、あなず.る	Scorn, Despise, Make Light Of, Contempt	8
1	鋳	ちゅう、い、しゅ、しゅう	い.る	Casting, Mint	15
1	抹	まつ		Rub, Paint, Erase	8
1	尉	い、じょう		Military Officer, Jailer, Old Man, Rank	11
1	槻	き	つき	Zelkova Tree	15
1	隷	れい	したが.う、しもべ	Slave, Servant, Prisoner, Criminal, Follower	16
1	禍	か	わざわい	Calamity, Misfortune, Evil, Curse	13
1	蝶	ちょう		Butterfly	15
1	酪	らく		Dairy Products, Whey, Broth, Fruit Juice	13
1	茎	けい、きょう	くき	Stalk, Stem	8
1	帥	すい		Commander, Leading Troops, Governor	9
1	逝	せい	ゆ.く、い.く	Departed, Die	10
1	汽	き		Vapor, Steam	7
1	琢	たく	みが.く	Polish	11
1	匿	とく	かくま.う	Hide, Shelter, Shield	10
1	襟	きん	えり	Collar, Neck, Lapel, One's Inner Feelings	18
1	蛍	けい	ほたる	Lightning-bug, Firefly	11
1	蕉	しょう		Banana, Plantain	15
1	寡	か		Widow, Minority, Few	14
1	琉	りゅう、る		Precious Stone, Gem, Lapis Lazuli	11
1	痢	り		Diarrhea	12
1	庸	よう		Commonplace, Ordinary, Employment	11
1	朋	ほう	とも	Companion, Friend	8
1	坑	こう		Pit, Hole	7
1	藍	らん	あい	Indigo	18
1	賊	ぞく		Burglar, Rebel, Traitor, Robber	13
1	搾	さく	しぼ.る	Squeeze	13
1	畔	はん	あぜ、くろ、ほとり	Paddy Ridge, Levee	10
1	遼	りょう		Distant	15
1	唄	ばい	うた、うた.う	Song, Ballad	10
1	孔	こう、く	あな	Cavity, Hole, Slit, Very, Great, Exceedingly	4
1	橘	きつ	たちばな	Mandarin Orange	16
1	漱	そう、しゅう、す	くちすす.ぐ、くちそそ.ぐ、うがい、すす.ぐ	Gargle, Rinse Mouth	14
1	呂	ろ、りょ	せぼね	Spine, Backbone	7
1	拷	ごう		Torture, Beat	9
1	嬢	じょう	むすめ	Lass, Girl, Miss, Daughter	16
1	苑	えん、おん	その、う.つ	Garden, Farm, Park	8
1	巽	そん	たつみ	Southeast	12
1	杜	と、とう、ず	もり、ふさ.ぐ、やまなし	Woods, Grove	7
1	渓	けい	たに、たにがわ	Mountain Stream, Valley	11
1	翁	おう	おきな	Venerable Old Man	10
1	廉	れん		Bargain, Reason, Charge, Suspicion, Point, Account, Purity, Honest, Low Price, Cheap, Rested, Contented, Peaceful	13
1	謹	きん	つつし.む	Discreet, Reverently, Humbly	17
1	瞳	どう、とう	ひとみ	Pupil (of Eye)	17
1	湧	ゆう、よう、ゆ	わ.く	Boil, Ferment, Seethe, Uproar, Breed	12
1	欣	きん、ごん、こん	よろこ.ぶ、よろこ.び	Take Pleasure In, Rejoice	8
1	窯	よう	かま	Kiln, Oven, Furnace	15
1	褒	ほう	ほ.める	Praise, Extol	15
1	醜	しゅう	みにく.い、しこ	Ugly, Unclean, Shame, Bad Looking	17
1	升	しょう	ます	Measuring Box, 1.8 Liter	4
1	殉	じゅん		Martyrdom, Follow By Resigning	10
1	煩	はん、ぼん	わずら.う、わずら.わす、うるさ.がる、うるさ.い	Anxiety, Trouble, Worry, Pain, Ill, Annoy, Nuisance, Irksome	13
1	巴	は	ともえ、うずまき	Comma-design	4
1	禎	てい	さいわ.い	Happiness, Blessed, Good Fortune, Auspicious	13
1	劾	がい		Censure, Criminal Investigation	8
1	堕	だ	お.ちる、くず.す、くず.れる	Degenerate, Descend To, Lapse Into	12
1	租	そ		Tariff, Crop Tax, Borrowing	10
1	稜	りょう、ろう	いつ、かど	Angle, Edge, Corner, Power, Majesty	13
1	桟	さん、せん	かけはし	Scaffold, Cleat, Frame, Jetty, Bolt (door)	10
1	倭	わ、い	やまと、したが.う	Yamato, Ancient Japan	10
1	婿	せい	むこ	Bridegroom, Son-in-law	12
1	慕	ぼ	した.う	Pining, Yearn For, Love Dearly, Adore	14
1	斐	ひ、い		Beautiful, Patterned	12
1	罷	ひ	まか.り-、や.める	Quit, Stop, Leave, Withdraw, Go	15
1	矯	きょう	た.める	Rectify, Straighten, Correct, Reform, Cure, Control, Pretend, Falsify	17
1	某	ぼう	それがし、なにがし	So-and-so, One, A Certain, That Person	9
1	囚	しゅう	とら.われる	Captured, Criminal, Arrest, Catch	5
1	魁	かい	さきがけ、かしら	Charging Ahead Of Others	14
1	虹	こう	にじ	Rainbow	9
1	鴻	こう、ごう	おおとり、ひしくい、おおがり	Large Bird, Wild Goose, Large, Great, Powerful, Prosperous	17
1	泌	ひつ、ひ		Ooze, Flow, Soak In, Penetrate, Secrete	8
1	於	お、よ	おい.て、お.ける、ああ、より	At, In, On, As For	8
1	赳	きゅう		Strong And Brave	10
1	漸	ぜん	ようや.く、やや、ようよ.う、すす.む	Steadily, Gradually Advancing, Finally, Barely	14
1	蚊	ぶん	か	Mosquito	10
1	葵	き	あおい	Hollyhock	12
1	厄	やく		Unlucky, Misfortune, Bad Luck, Disaster	4
1	藻	そう	も	Seaweed, Duckweed	19
1	禄	ろく	さいわ.い、ふち	Fief, Allowance, Pension, Grant, Happiness	12
1	孟	もう、ぼう、みょう	かしら	Chief, Beginning	8
1	嫡	ちゃく、てき		Legitimate Wife, Direct Descent (non-bastard)	14
1	尭	ぎょう	たか.い	High, Far	8
1	嚇	かく	おど.す	Menacing, Dignity, Majesty, Threaten	17
1	巳	し	み	Sign Of The Snake Or Serpent, 9-11am, Sixth Sign Of Chinese Zodiac	3
1	凸	とつ	でこ	Convex, Beetle Brow, Uneven	5
1	暢	ちょう	のび.る	Stretch	14
1	韻	いん		Rhyme, Elegance, Tone	19
1	霜	そう	しも	Frost	17
1	硝	しょう		Nitrate, Saltpeter	12
1	勅	ちょく	いまし.める、みことのり	Imperial Order	9
1	芹	きん	せり	Parsley	7
1	杏	きょう、あん、こう	あんず	Apricot	7
1	棺	かん		Coffin, Casket	12
1	儒	じゅ		Confucian	16
1	鳳	ほう、ふう		Male Mythical Bird	14
1	馨	けい、きょう	かお.る、かおり	Fragrant, Balmy, Favourable	20
1	慧	けい、え	さとい	Wise	15
1	愁	しゅう	うれ.える、うれ.い	Distress, Grieve, Lament, Be Anxious	13
1	楼	ろう	たかどの	Watchtower, Lookout, High Building	13
1	彬	ひん、ふん	うるわ.しい、あき.らか	Refined, Gentle	11
1	匡	きょう、おう	すく.う	Correct, Save, Assist	6
1	眉	び、み	まゆ	Eyebrow	9
1	欽	きん、こん	つつし.む	Respect, Revere, Long For	12
1	薪	しん	たきぎ、まき	Fuel, Firewood, Kindling	16
1	褐	かつ		Brown, Woollen Kimono	13
1	賜	し	たまわ.る、たま.う、たも.う	Grant, Gift, Boon, Results	15
1	嵯	さ、し		Steep, Craggy, Rugged	13
1	綜	そう	おさ.める、す.べる	Rule, Synthesize	14
1	繕	ぜん	つくろ.う	Darning, Repair, Mend, Trim, Tidy Up, Adjust	18
1	栓	せん		Plug, Bolt, Cork, Bung, Stopper	10
1	翠	すい	かわせみ、みどり	Green, Kingfisher	14
1	鮎	でん、ねん	あゆ、なまず	Freshwater Trout, Smelt	16
1	榛	しん、はん	はしばみ、はり	Hazelnut, Filbert	14
1	凹	おう	くぼ.む、へこ.む、ぼこ	Concave, Hollow, Sunken	5
1	艶	えん	つや、なま.めかしい、あで.やか、つや.めく、なま.めく	Glossy, Luster, Glaze, Polish, Charm, Colorful, Captivating	19
1	惣	そう	すべ.て	All	12
1	蔦	ちょう	つた	Vine, Ivy	14
1	錬	れん	ね.る	Tempering, Refine, Drill, Train, Polish	16
1	隼	しゅん、じゅん	はやぶさ	Falcon	10
1	渚	しょ	なぎさ	Strand, Beach, Shore	11
1	衷	ちゅう		Inmost, Heart, Mind, Inside	10
1	逐	ちく		Pursue, Drive Away, Chase, Accomplish, Attain, Commit	10
1	斥	せき	しりぞ.ける	Reject, Retreat, Recede, Withdraw, Repel, Repulse	5
1	稀	き、け	まれ、まばら	Rare, Phenomenal, Dilute (acid)	12
1	芙	ふ		Lotus, Mt Fuji	7
1	詔	しょう	みことのり	Imperial Edict	12
1	皐	こう	さつき	Swamp, Shore	11
1	雛	すう、す、じゅ	ひな、ひよこ	Chick, Squab, Duckling, Doll	18
1	惟	い、ゆい	おも.んみる、これ、おも.うに	Consider, Reflect, Think	11
1	佑	ゆう、う	たす.ける	Help, Assist	7
1	耀	よう	かがや.く、ひかり	Shine, Sparkle, Gleam, Twinkle	20
1	黛	たい	まゆずみ	Blackened Eyebrows	16
1	渥	あく	あつ.い、うるお.う	Kindness, Moisten	12
1	憧	しょう、とう、どう	あこが.れる	Yearn After, Long For, Aspire To, Admire, Adore	15
1	宵	しょう	よい	Wee Hours, Evening, Early Night	10
1	妄	もう、ぼう	みだ.りに	Delusion, Unnecessarily, Without Authority, Reckless	6
1	惇	しゅん、じゅん、とん	あつ.い	Sincere, Kind, Considerate	11
1	脩	しゅう	おさ.める、なが.い、ほじし	Dried Meat	11
1	甫	ほ、ふ	はじ.めて	For The First Time, Not Until	7
1	酌	しゃく	く.む	Bar-tending, Serving Sake, The Host, Draw (water), Ladle, Scoop, Pump	10
1	蚕	さん、てん	かいこ、こ	Silkworm	10
1	嬉	き	うれ.しい、たの.しむ	Glad, Pleased, Rejoice	15
1	蒼	そう	あお.い	Blue, Pale	13
1	暉	き	かが.やく	Shine, Light	13
1	頒	はん	わか.つ	Distribute, Disseminate, Partition, Understand	13
1	只	し	ただ	Only, Free, In Addition	5
1	肢	し		Limb, Arms & Legs	8
1	檀	だん、たん	まゆみ	Cedar, Sandlewood, Spindle Tree	17
1	凱	がい、かい	かちどき、やわらぐ	Victory Song	12
1	彗	すい、え、けい、せい	ほうき	Comet	11
1	謄	とう		Mimeograph, Copy	17
1	梓	し	あずさ	Catalpa Tree, Woodblock Printing	11
1	丑	ちゅう	うし	Sign Of The Ox Or Cow, 1-3am, Second Sign Of Chinese Zodiac	4
1	嗣	し		Heir, Succeed	13
1	叶	きょう	かな.える、かな.う	Grant, Answer	5
1	汐	せき	しお、うしお、せい	Eventide, Tide, Salt Water, Opportunity	6
1	絢	けん		Brilliant Fabric Design	12
1	朔	さく	ついたち	Conjunction (astronomy), First Day Of Month, North	10
1	伽	か、が、きゃ、ぎゃ	とぎ	Nursing, Attending, Entertainer	7
1	畝	ぼう、ほ、も、む	せ、うね	Furrow, Thirty Tsubo, Ridge, Rib	10
1	抄	しょう		Extract, Selection, Summary, Copy, Spread Thin	7
1	爽	そう	あき.らか、さわ.やか、たがう	Refreshing, Bracing, Resonant, Sweet, Clear	11
1	黎	れい、り	くろ.い	Dark, Black, Many	15
1	惰	だ		Lazy, Laziness	12
1	蛮	ばん	えびす	Barbarian	12
1	冴	ご、こ	さ.える、こお.る、ひ.える	Be Clear, Serene, Cold, Skilful	7
1	旺	おう、きょう、ごう	かがや.き、うつくし.い、さかん	Flourishing, Successful, Beautiful, Vigorous	8
1	萌	ほう	も.える、きざ.す、めばえ、きざ.し	Show Symptoms Of, Sprout, Bud, Malt	11
1	偲	さい、し	しの.ぶ	Recollect, Remember	11
1	壱	いち、いつ	ひとつ	One (in Documents)	7
1	瑠	る、りゅう		Lapis Lazuli	14
1	允	いん	じょう、まこと.に、ゆるす	License, Sincerity, Permit	4
1	侯	こう		Marquis, Lord, Daimyo	9
1	蒔	し、じ	う.える、ま.く	Sow (seeds)	13
1	鯉	り	こい	Carp	18
1	弧	こ		Arc, Arch, Bow	9
1	遥	よう	はる.か	Far Off, Distant, Long Ago	12
1	舜	しゅん		Type Of Morning Glory, Rose Of Sharon, Althea	13
1	瑛	えい		Sparkle Of Jewelry, Crystal	12
1	附	ふ	つ.ける、つ.く	Affixed, Attach, Refer To, Append	8
1	彪	ひょう、ひゅう	あや	Spotted, Mottled, Patterned, Small Tiger	11
1	卯	ぼう、もう	う	Sign Of The Hare Or Rabbit, Fourth Sign Of Chinese Zodiac, 5-7am, East	5
1	但	たん	ただ.し	However, But	7
1	綺	き	あや	Figured Cloth, Beautiful	14
1	芋	う	いも	Potato	6
1	茜	せん	あかね	Madder, Red Dye, Turkey Red	9
1	凌	りょう	しの.ぐ	Endure, Keep (rain)out, Stave Off, Tide Over, Defy, Slight, Surpass	10
1	皓	こう	しろ.い、ひか.る	White, Clear	12
1	洸	こう		Sparkling Water	9
1	毬	きゅう	いが、まり	Burr, Ball	11
1	婆	ば	ばば、ばあ	Old Woman, Grandma, Wet Nurse	11
1	緋	ひ	あけ、あか	Scarlet, Cardinal	14
1	鯛	ちょう	たい	Sea Bream, Red Snapper	19
1	怜	れい、れん、りょう	あわ.れむ、さと.い	Wise	8
1	邑	ゆう	むら	Village, Rural Community, Right Village Radical (no. 163)	7
1	倣	ほう	なら.う	Emulate, Imitate	10
1	碧	へき、ひゃく		Blue, Green	14
1	啄	たく、つく、とく	ついば.む、つつ.く	Peck, Pick Up	10
1	穣	じょう	わら、ゆたか	Good Crops, Prosperity, 10**28	18
1	酉	ゆう	とり	West, Bird, Sign Of The Bird, 5-7pm, Tenth Sign Of Chinese Zodiac, Sake Radical (no. 164)	7
1	悌	てい、だい		Serving Our Elders	10
1	倹	けん	つま.しい、つづまやか	Frugal, Economy, Thrifty	10
1	柚	ゆ、ゆう、じく	ゆず	Citron	9
1	繭	けん	まゆ、きぬ	Cocoon	18
1	且	しょ、そ、しょう	か.つ	Moreover, Also, Furthermore	5
1	丙	へい	ひのえ	Third Class, 3rd, 3rd Calendar Sign	5
1	丞	じょう、しょう	すく.う、たす.ける	Help	6
1	亥	がい、かい	い	Sign Of The Hog, 9-11pm, Twelfth Sign Of The Chinese Zodiac	6
1	亦	えき、やく	また	Also, Again	6
1	伎	ぎ、き	わざ、わざおぎ	Deed, Skill	6
1	伶	れい、りょう	わざおぎ	Actor	7
1	侃	かん	つよ.い	Strong, Just, Righteous, Peace-loving	8
1	侑	ゆう、う	すす.める、たす.ける	Urge To Eat	8
1	倖	こう	しあわ.せ、さいわ.い	Happiness, Luck	10
1	冶	や	い.る	Melting, Smelting	7
1	凜	りん	きびし.い	Cold, Strict, Severe	15
1	凪		なぎ、な.ぐ	Lull, Calm, (kokuji)	6
1	勁	けい	つよ.い	Strong	9
1	勺	しゃく		Ladle, One Tenth Of A Go, Dip	3
1	匁		もんめ、め	Monme, 3.75 Grams, (kokuji)	4
1	叡	えい	あき.らか	Intelligence, Imperial	16
1	吏	り		Officer, An Official	6
1	哉	さい	かな、や	How, What, Alas, Question Mark, Exclamation Mark	9
1	塑	そ	でく	Model, Molding	13
1	墾	こん	は.る、ひら.く	Ground-breaking, Open Up Farmland	16
1	奎	けい、き		Star, God Of Literature	9
1	宥	ゆう	なだ.める、ゆる.す	Soothe, Calm, Pacify	9
1	崚	りょう		Mountains Towering In A Row	11
1	嵩	すう、しゅう	かさ、かさ.む、たか.い	Be Aggravated, Grow Worse, Grow Bulky, Swell	13
1	弐	に、じ	ふた.つ、そえ	Ii, Two, Second	6
1	恕	じょ、しょ	ゆる.す	Excuse, Tolerate, Forgive	10
1	捷	しょう、そう	はや.い	Victory, Fast	11
1	捺	なつ、だつ	さ.す、お.す	Press, Print, Affix A Seal, Stamp	11
1	斤	きん		Axe, 1.32 Lb, Catty, Counter For Loaves Of Bread, Axe Radical (no. 69)	4
1	旦	たん、だん	あき.らか、あきら、ただし、あさ、あした	Daybreak, Dawn, Morning	5
1	昂	こう、ごう	あ.がる、たか.い、たか.ぶる	Rise	8
1	昴	こう、ぼう	すばる	The Pleiades	9
1	晏	あん	おそ.い	Late, Quiet, Sets (sun)	10
1	晟	せい、じょう	あきらか	Clear	10
1	晨	しん	あした、とき、あさ	Morning, Early	11
1	朕	ちん		Majestic Plural, Imperial We	10
1	柊	しゅ、しゅう	ひいらぎ	Holly	9
1	柾		まさ、まさめ、まさき	Straight Grain, Spindle Tree, (kokuji)	9
1	栞	かん	しおり	Bookmark, Guidebook	10
1	梢	しょう	こずえ、くすのき	Treetops, Twig	11
1	梧	ご	あおぎり	Chinese Parasol Tree, Phoenix Tree	11
1	椋	りょう	むく	Type Of Deciduous Tree, Grey Starling	12
1	椰	や	やし	Coconut Tree	13
1	楓	ふう	かえで	Maple	13
1	汰	た、たい	おご.る、にご.る、よな.げる	Washing, Sieving, Filtering, Weeding Out, Luxury	7
1	洵	じゅん、しゅん	の.ぶ、まこと.に	Alike, Truth	9
1	滉	こう	ひろ.い	Deep And Broad	13
1	澪	れい	みお	Water Route, Shipping Channel	16
1	濫	らん	みだ.りに、みだ.りがましい	Excessive, Overflow, Spread Out	18
1	熙	き	たのし.む、ひか.る、ひろ.い、よろこ.ぶ、かわ.く、あきらか、ひろ.める、ひろ.まる	Bright, Sunny, Prosperous, Merry	15
1	燎	りょう	かがりび	Burn, Bonfire	16
1	燦	さん	さん.たる、あき.らか、きらめ.く、きら.めく	Brilliant	17
1	燿	よう	かがや.く、ひかり	Shine	18
1	爵	しゃく		Baron, Peerage, Court Rank	17
1	爾	じ、に	なんじ、しかり、その、のみ、おれ、しか	You, Thou, Second Person	14
1	玖	きゅう、く		Beautiful Black Jewel, Nine	7
1	琳	りん		Jewel, Tinkling Of Jewelry	12
1	瑚	こ、ご		Ancestral Offering Receptacle, Coral	13
1	瑳	さ	みが.く	Polish, Brilliant White Luster Of A Gem, Artful Smile	14
1	瑶	よう	たま	Beautiful As A Jewel	13
1	璃	り		Glassy, Lapis Lazuli	15
1	痘	とう		Pox, Smallpox	12
1	眸	ぼう、む	ひとみ	Pupil Of The Eye	11
1	瞭	りょう	あきらか	Clear	17
1	碩	せき	おお.きい	Large, Great, Eminent	14
1	竣	どう、しゅん	わらわ、わらべ、おわ.る	End, Finish	12
1	笙	しょう、そう	ふえ	A Reed Instrument	11
1	箇	か、こ		Counter For Articles	14
1	紗	さ、しゃ	うすぎぬ	Gauze, Gossamer	10
1	紬	ちゅう	つむぎ、つむ.ぐ	Pongee (a Knotted Silk Cloth)	11
1	絃	げん	いと	String, Cord, Samisen Music	11
1	綸	りん、かん	いと	Thread, Silk Cloth	14
1	耗	もう、こう		Decrease	10
1	耶	や、じゃ	か	Question Mark	9
1	胤	いん	たね	Descendent, Issue, Offspring	9
1	脹	ちょう	は.れる、ふく.らむ、ふく.れる	Dilate, Distend, Bulge, Fill Out, Swell	12
1	茄	か		Eggplant	8
1	茉	まつ、ばつ、ま		Jasmine	8
1	莉	り、らい、れい		Jasmine	10
1	莞	かん	い	Smiling, Reed Used To Cover Tatami	10
1	菖	しょう		Iris	11
1	菫	きん	すみれ	The Violet	11
1	蓉	よう		Lotus	13
1	蕗	ろ、る	ふき	Butterbur, Bog Rhubarb	16
1	虞	ぐ	おそれ、おもんぱか.る、はか.る、うれ.える、あざむ.く、あやま.る、のぞ.む、たの.しむ	Fear, Uneasiness, Anxiety, Concern, Expectation, Consideration	13
1	衿	きん、こん	えり	Neck, Collar, Lapel	9
1	袈	け、か		A Coarse Camlet	11
1	裟	さ、しゃ		Buddhist Surplice	13
1	詢	じゅん、しゅん	はか.る、まこと	Consult With	13
1	誼	ぎ	よしみ、よい	Friendship, Intimacy	15
1	諄	しゅん	ひちくど.い、くど.い、くどくど、ねんご.ろ	Tedious	15
1	諒	りょう	あきら.か、まことに	Fact, Reality, Understand, Appreciate	15
1	謁	えつ		Audience, Audience (with King)	15
1	賦	ふ、ぶ		Levy, Ode, Prose, Poem, Tribute, Installment	15
1	迪	てき	みち、みちび.く、すす.む、いた.る	Edify, Way, Path	8
1	遵	じゅん		Abide By, Follow, Obey, Learn	15
1	采	さい	と.る、いろどり	Dice, Form, Appearance, Take, Gather, Coloring	8
1	銑	せん		Pig Iron	14
1	錘	すい	つむ、おもり	Weight, Plumb Bob, Sinker, Spindle	16
1	鞠	きく、きゅう	まり	Ball	17
1	頌	しょう、じゅ、よう	かたち、たた.える、ほめ.る	Eulogy	13
1	颯	さつ、そう	さっ.と	Sudden, Quick, Sound Of The Wind	14
1	麟	りん		Chinese Unicorn, Genius, Giraffe, Bright, Shining	24
1	麿		まろ	I, You, (kokuji)	18
/* @arkzen:file:kanji:end */

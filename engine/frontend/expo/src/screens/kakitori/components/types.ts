// ============================================================
// ARKZEN GENERATED NATIVE TYPES — kakitori [Expo]
// Source: @arkzen:native:components (kakitori)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T17:46:15.915Z
// ============================================================

// ─── Types ────────────────────────────────────────────────────
export type Skill = 'recognition' | 'recall' | 'typing' | 'listening' | 'reading' | 'writing' | 'sentence' | 'dictation'

export type Script = 'hiragana' | 'katakana'

export type KanaItem = { g: string; r: string; alt: string[]; script: Script; kind: string; group: string; ex: [string, string, string] | null }

export type GroupItem = { id: string; script: Script; kind: string; label: string; items: string[] }

export type KanjiItem = { g: string; on: string; kun: string; meaning: string; ex: [string, string, string, string]; lv: string }

export type VocabItem = { key: string; kanji: string; kana: string; romaji: string; meaning: string; level: string }

export type GrammarEx = { s: string; choices: string[]; answer: string; en: string }

export type GrammarLesson = { id: string; short: string; title: string; gist: string; explain: string; examples: [string, string, string][]; exercises: GrammarEx[] }

export type SentenceItem = { id: string; chunks: string[]; romaji: string; en: string }

export type Passage = { id: string; title: string; text: string; gloss: [string, string, string][]; questions: { q: string; choices: string[]; answer: string }[] }

export type WordItem = { id: string; kana: string; kanji: string; romaji: string; meaning: string; sentence: string; sentenceMeaning: string; tags: string; difficulty: number; notes: string; added: number }

export type Review = { key: string; skill: Skill; item: string; due: number; interval: number; ease: number; reps: number; lapses: number; last: number; seen: number }

export type Attempt = { t: number; item: string; skill: Skill; ok: boolean; ms: number; ans: string; exp: string }

export type Session = { id: string; t: number; mode: string; source: string; total: number; correct: number; ms: number; exam: boolean; stopped: boolean }

export type StudySettings = { onboarded: boolean; level: string; dailyMinutes: number; romaji: boolean; theme: 'light' | 'dark' | 'system'; speak: boolean; timerSeconds: number; slow: boolean; forceMode: boolean; haptics: boolean; reminder: string }

export type Question = { id: string; item: string; skill: Skill; kind: 'kana' | 'word' | 'kanji' | 'grammar' | 'sentence'; prompt: string; promptKind: 'glyph' | 'romaji' | 'meaning' | 'audio' | 'word' | 'sentence'; sub?: string; speak?: string; chunks?: string[]; bank?: string[]; choices?: string[]; answer: string; accepted: string[]; loose?: boolean }

export type QuizConfig = { mode: string; source: string; count: number; timer: number; exam: boolean; keys?: string[]; total?: number; lives?: number; squeeze?: boolean }

export type ResultData = { session: Session; cfg: QuizConfig; misses: { q: Question; ans: string }[]; answered: { q: Question; ans: string; ok: boolean; ms: number }[] }

export type StudyState = {
  ready: boolean; loading: boolean; readFailed: boolean; saveError: boolean
  settings: StudySettings; reviews: Record<string, Review>; attempts: Attempt[]; sessions: Session[]
  words: WordItem[]; lessons: Record<string, number>; recordings: Record<string, string>; notes: Record<string, string>; stars: Record<string, boolean>; updatedAt: number; syncedAt: number; deviceId: string
  load: () => Promise<void>
  updateSettings: (p: Partial<StudySettings>) => void
  answer: (q: { item: string; skill: Skill; answer: string }, ans: string, ok: boolean, ms: number) => void
  finishSession: (s: Session) => void
  addWord: (w: Omit<WordItem, 'id' | 'added'>) => string
  updateWord: (id: string, w: Partial<WordItem>) => void
  removeWord: (id: string) => void
  addStarterWords: () => number
  exportData: () => string
  importData: (json: string) => { ok: boolean; message: string }
  replaceFromCloud: (json: string, at: number) => boolean
  markSynced: (at: number) => void
  resetAll: () => void
  startFresh: () => void
  setRecording: (item: string, uri: string) => void
  setNote: (item: string, text: string) => void
  toggleStar: (item: string) => void
}

// ─── Theme (quiet desk: paper, ink, one vermilion seal) ───────
// seal is the plan's #C8402F, used for large marks. sealText is a slightly deeper
// vermilion for text and buttons so paper text on it keeps 4.5:1.

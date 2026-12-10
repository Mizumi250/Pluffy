/* @arkzen:meta
name: kakitori
version: 1.0.0
description: A soft pink desk for learning Japanese: kana, kanji, grammar, sentences, reading and listening, with stroke order, handwriting checks and voice recording. Kana first, then words. Local first on the phone (Expo), with optional sign in to sync one snapshot between devices.
auth: true
auth_seed:
  users:
    - name: Haruka Mori
      email: haruka@kakitori.app
      password: password123
      role: user
*/

/* @arkzen:meta:native
label: Kakitori
description: Learn hiragana, katakana and your first words by recalling them, typing them and writing them.
expo:
  bundle_id: com.kakitori.app
  scheme: kakitori
  version: 1.0.0
  orientation: portrait
  status_bar_style: default
  permissions: [RECORD_AUDIO]
*/

/* @arkzen:native:config
theme:
  primary: "#2B1D21"
  background: "#F6E3E1"
  surface: "#FFF9F6"
  text: "#2B1D21"
  muted: "#6F565C"
*/

/* @arkzen:database:sync_snapshots
table: sync_snapshots
timestamps: true
columns:
  id:
    type: integer
    primary: true
    autoIncrement: true
  user_id:
    type: integer
    nullable: false
  device_name:
    type: string
    length: 80
    nullable: true
  payload:
    type: longText
    nullable: false
  client_updated_at:
    type: bigInteger
    nullable: false
    default: 0
  version:
    type: integer
    default: 1
indexes:
  - { columns: [user_id], unique: false }
*/

/* @arkzen:api:sync_snapshots
model: SyncSnapshot
controller: SyncSnapshotController
prefix: /api/kakitori/snapshots
middleware: [auth]
resource: false
policy: true
endpoints:
  index:
    method: GET
    route: /
    description: List snapshots. The app keeps the row whose user_id is the signed in user. v1 is meant for one owner, see the notes in the plan.
    response:
      type: collection
  store:
    method: POST
    route: /
    description: Create the first cloud snapshot of this learner's study data
    validation:
      user_id: required|integer
      device_name: sometimes|nullable|string|max:80
      payload: required|string
      client_updated_at: required|integer
      version: sometimes|integer
    response:
      type: single
  update:
    method: PUT
    route: /{id}
    description: Replace the cloud snapshot with the latest study data from a device
    validation:
      device_name: sometimes|nullable|string|max:80
      payload: sometimes|string
      client_updated_at: sometimes|integer
      version: sometimes|integer
    response:
      type: single
  destroy:
    method: DELETE
    route: /{id}
    description: Delete the cloud snapshot
    response:
      type: message
      value: Cloud copy deleted
*/


/* @arkzen:native:components:shared */

/* @arkzen:import:expo */
import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { View, Text, TextInput, TouchableOpacity, Pressable, ScrollView, ActivityIndicator, Platform, Alert, Animated, PanResponder, AccessibilityInfo, useColorScheme, KeyboardAvoidingView } from 'react-native'
import { useRouter, usePathname } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Path, Circle, Text as SvgText } from 'react-native-svg'
import { useAudioRecorder, RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioPlayer } from 'expo-audio'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Speech from 'expo-speech'
import * as Clipboard from 'expo-clipboard'
import { Home, GraduationCap, Brain, Book, TrendingUp, Settings, ChevronRight, ArrowLeft, Volume2, Plus, Trash2, Undo2, Eye, Cloud, WifiOff, Check, X, Pencil, Mic, Square, Play, RotateCcw, Copy } from 'lucide-react-native'
import { arkzenFetch, useAuthStore, setActiveTatemono } from '@/arkzen/core/stores/authStore'

setActiveTatemono('kakitori')
/* @arkzen:import:expo:end */

// ─── Types ────────────────────────────────────────────────────
export type Skill = 'recognition' | 'recall' | 'typing' | 'listening' | 'reading' | 'writing' | 'sentence' | 'dictation'
export type Script = 'hiragana' | 'katakana'
export type KanaItem = { g: string; r: string; alt: string[]; script: Script; kind: string; group: string; ex: [string, string, string] | null }
export type GroupItem = { id: string; script: Script; kind: string; label: string; items: string[] }
export type KanjiItem = { g: string; on: string; kun: string; meaning: string; ex: [string, string, string, string] }
export type GrammarEx = { s: string; choices: string[]; answer: string; en: string }
export type GrammarLesson = { id: string; short: string; title: string; gist: string; explain: string; examples: [string, string, string][]; exercises: GrammarEx[] }
export type SentenceItem = { id: string; chunks: string[]; romaji: string; en: string }
export type Passage = { id: string; title: string; text: string; gloss: [string, string, string][]; questions: { q: string; choices: string[]; answer: string }[] }
export type WordItem = { id: string; kana: string; kanji: string; romaji: string; meaning: string; sentence: string; sentenceMeaning: string; tags: string; difficulty: number; notes: string; added: number }
export type Review = { key: string; skill: Skill; item: string; due: number; interval: number; ease: number; reps: number; lapses: number; last: number; seen: number }
export type Attempt = { t: number; item: string; skill: Skill; ok: boolean; ms: number; ans: string; exp: string }
export type Session = { id: string; t: number; mode: string; source: string; total: number; correct: number; ms: number; exam: boolean; stopped: boolean }
export type Settings = { onboarded: boolean; level: string; dailyMinutes: number; romaji: boolean; theme: 'light' | 'dark' | 'system'; speak: boolean; timerSeconds: number; slow: boolean }
export type Question = { id: string; item: string; skill: Skill; kind: 'kana' | 'word' | 'kanji' | 'grammar' | 'sentence'; prompt: string; promptKind: 'glyph' | 'romaji' | 'meaning' | 'audio' | 'word' | 'sentence'; sub?: string; speak?: string; chunks?: string[]; bank?: string[]; choices?: string[]; answer: string; accepted: string[]; loose?: boolean }
export type QuizConfig = { mode: string; source: string; count: number; timer: number; exam: boolean; keys?: string[] }
export type ResultData = { session: Session; cfg: QuizConfig; misses: { q: Question; ans: string }[]; answered: { q: Question; ans: string; ok: boolean; ms: number }[] }
export type StudyState = {
  ready: boolean; loading: boolean; readFailed: boolean; saveError: boolean
  settings: Settings; reviews: Record<string, Review>; attempts: Attempt[]; sessions: Session[]
  words: WordItem[]; lessons: Record<string, number>; recordings: Record<string, string>; updatedAt: number; syncedAt: number; deviceId: string
  load: () => Promise<void>
  updateSettings: (p: Partial<Settings>) => void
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
}

// ─── Theme (quiet desk: paper, ink, one vermilion seal) ───────
// seal is the plan's #C8402F, used for large marks. sealText is a slightly deeper
// vermilion for text and buttons so paper text on it keeps 4.5:1.
export const THEMES = {
  light: { dark: false, bg: '#F6E3E1', card: '#FFF9F6', fill: '#F9ECE9', ink: '#2B1D21', sub: '#6F565C', line: 'rgba(43,29,33,0.12)', seal: '#EE7B8E', sealText: '#B83656', onSeal: '#2B1D21', indigo: '#5B4B8A', moss: '#5F8F6B', mossText: '#3F6B4C', onInk: '#FFF9F6', shadow: '#7A3B4A' },
  dark: { dark: true, bg: '#1D1418', card: '#291D22', fill: '#33252B', ink: '#F7E8EA', sub: '#C9AEB4', line: 'rgba(247,232,234,0.16)', seal: '#F08CA0', sealText: '#F5A3B3', onSeal: '#1D1418', indigo: '#B7A8E6', moss: '#86B58A', mossText: '#9CC7A0', onInk: '#1D1418', shadow: '#000000' },
}
// Soft lift used by cards. Both themes share it so every surface sits at the same height.
export const LIFT = (T: any) => ({ shadowColor: T.shadow, shadowOpacity: T.dark ? 0.35 : 0.1, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 3 })
export const SERIF = Platform.OS === 'ios' ? 'Hiragino Mincho ProN' : 'serif'
export const STORE_KEY = 'kakitori:v1'
export const PERSIST: { timer: any } = { timer: null }

export const DEFAULT_SETTINGS: Settings = { onboarded: false, level: 'zero', dailyMinutes: 10, romaji: true, theme: 'system', speak: true, timerSeconds: 0, slow: false }

// Cross-screen state. React Native has no URL params here, so screens hand values over in this object.
export const NAV: { char: string; group: string; wordId: string; lesson: string; passage: string; quiz: QuizConfig | null; result: ResultData | null; preset: { mode: string; source: string } | null } = { char: '', group: '', wordId: '', lesson: '', passage: '', quiz: null, result: null, preset: null }

// ─── Learning content (kept apart from quiz logic and from progress) ───
// Written for this app. No third party dictionary data is used yet (see the Credits screen).
export const SPECIALS: Record<string, string[]> = {
  'し': ['si'], 'ち': ['ti'], 'つ': ['tu'], 'ふ': ['hu'], 'じ': ['zi'], 'ぢ': ['di', 'ji', 'zi'], 'づ': ['du', 'zu'],
  'ん': ['nn', "n'"], 'を': ['o'],
  'しゃ': ['sya'], 'しゅ': ['syu'], 'しょ': ['syo'], 'ちゃ': ['tya'], 'ちゅ': ['tyu'], 'ちょ': ['tyo'],
  'じゃ': ['zya', 'jya'], 'じゅ': ['zyu', 'jyu'], 'じょ': ['zyo', 'jyo'],
}

// [kind, group id, label, 'kana=romaji' pairs]
export const KANA_SPEC: [string, string, string, string][] = [
  ['basic', 'vowels', 'Vowels', 'あ=a い=i う=u え=e お=o'],
  ['basic', 'k', 'K row', 'か=ka き=ki く=ku け=ke こ=ko'],
  ['basic', 's', 'S row', 'さ=sa し=shi す=su せ=se そ=so'],
  ['basic', 't', 'T row', 'た=ta ち=chi つ=tsu て=te と=to'],
  ['basic', 'n', 'N row', 'な=na に=ni ぬ=nu ね=ne の=no'],
  ['basic', 'h', 'H row', 'は=ha ひ=hi ふ=fu へ=he ほ=ho'],
  ['basic', 'm', 'M row', 'ま=ma み=mi む=mu め=me も=mo'],
  ['basic', 'y', 'Y row', 'や=ya ゆ=yu よ=yo'],
  ['basic', 'r', 'R row', 'ら=ra り=ri る=ru れ=re ろ=ro'],
  ['basic', 'w', 'W row and N', 'わ=wa を=wo ん=n'],
  ['dakuten', 'g', 'G row', 'が=ga ぎ=gi ぐ=gu げ=ge ご=go'],
  ['dakuten', 'z', 'Z row', 'ざ=za じ=ji ず=zu ぜ=ze ぞ=zo'],
  ['dakuten', 'd', 'D row', 'だ=da ぢ=ji づ=zu で=de ど=do'],
  ['dakuten', 'b', 'B row', 'ば=ba び=bi ぶ=bu べ=be ぼ=bo'],
  ['dakuten', 'p', 'P row', 'ぱ=pa ぴ=pi ぷ=pu ぺ=pe ぽ=po'],
  ['youon', 'ky', 'KY combinations', 'きゃ=kya きゅ=kyu きょ=kyo'],
  ['youon', 'sh', 'SH combinations', 'しゃ=sha しゅ=shu しょ=sho'],
  ['youon', 'ch', 'CH combinations', 'ちゃ=cha ちゅ=chu ちょ=cho'],
  ['youon', 'ny', 'NY combinations', 'にゃ=nya にゅ=nyu にょ=nyo'],
  ['youon', 'hy', 'HY combinations', 'ひゃ=hya ひゅ=hyu ひょ=hyo'],
  ['youon', 'my', 'MY combinations', 'みゃ=mya みゅ=myu みょ=myo'],
  ['youon', 'ry', 'RY combinations', 'りゃ=rya りゅ=ryu りょ=ryo'],
  ['youon', 'gy', 'GY combinations', 'ぎゃ=gya ぎゅ=gyu ぎょ=gyo'],
  ['youon', 'j', 'J combinations', 'じゃ=ja じゅ=ju じょ=jo'],
  ['youon', 'by', 'BY combinations', 'びゃ=bya びゅ=byu びょ=byo'],
  ['youon', 'py', 'PY combinations', 'ぴゃ=pya ぴゅ=pyu ぴょ=pyo'],
]

// 'kana|word|romaji|meaning' separated by ';'
export const EX_HIRA = 'あ|あめ|ame|rain;い|いぬ|inu|dog;う|うみ|umi|sea;え|えき|eki|station;お|おちゃ|ocha|tea;か|かさ|kasa|umbrella;き|きのこ|kinoko|mushroom;く|くるま|kuruma|car;け|けむり|kemuri|smoke;こ|こども|kodomo|child;さ|さかな|sakana|fish;し|しお|shio|salt;す|すし|sushi|sushi;せ|せかい|sekai|world;そ|そら|sora|sky;た|たまご|tamago|egg;ち|ちず|chizu|map;つ|つくえ|tsukue|desk;て|てがみ|tegami|letter;と|とり|tori|bird;な|なつ|natsu|summer;に|にく|niku|meat;ぬ|ぬの|nuno|cloth;ね|ねこ|neko|cat;の|のり|nori|seaweed;は|はな|hana|flower;ひ|ひかり|hikari|light;ふ|ふね|fune|ship;へ|へや|heya|room;ほ|ほし|hoshi|star;ま|まど|mado|window;み|みず|mizu|water;む|むし|mushi|insect;め|めがね|megane|glasses;も|もも|momo|peach;や|やま|yama|mountain;ゆ|ゆき|yuki|snow;よ|よる|yoru|night;ら|らくだ|rakuda|camel;り|りんご|ringo|apple;る|るす|rusu|being out;れ|れきし|rekishi|history;ろ|ろうそく|rousoku|candle;わ|わに|wani|crocodile;を|ほんをよむ|hon o yomu|read a book (を marks the object);ん|ほん|hon|book'
export const EX_KATA = 'ア|アイス|aisu|ice cream;イ|インク|inku|ink;ウ|ウール|uuru|wool;エ|エアコン|eakon|air conditioner;オ|オレンジ|orenji|orange;カ|カメラ|kamera|camera;キ|キロ|kiro|kilo;ク|クラス|kurasu|class;ケ|ケーキ|keeki|cake;コ|コーヒー|koohii|coffee;サ|サラダ|sarada|salad;シ|シャツ|shatsu|shirt;ス|スープ|suupu|soup;セ|セーター|seetaa|sweater;ソ|ソファ|sofa|sofa;タ|タクシー|takushii|taxi;チ|チーズ|chiizu|cheese;ツ|ツアー|tsuaa|tour;テ|テレビ|terebi|television;ト|トマト|tomato|tomato;ナ|ナイフ|naifu|knife;ニ|ニュース|nyuusu|news;ヌ|ヌードル|nuudoru|noodles;ネ|ネクタイ|nekutai|necktie;ノ|ノート|nooto|notebook;ハ|ハム|hamu|ham;ヒ|ヒーター|hiitaa|heater;フ|フォーク|fooku|fork;ヘ|ヘリコプター|herikoputaa|helicopter;ホ|ホテル|hoteru|hotel;マ|マスク|masuku|mask;ミ|ミルク|miruku|milk;ム|ムード|muudo|mood;メ|メニュー|menyuu|menu;モ|モデル|moderu|model;ヤ|ヤード|yaado|yard;ユ|ユーモア|yuumoa|humor;ヨ|ヨーグルト|yooguruto|yogurt;ラ|ラジオ|rajio|radio;リ|リボン|ribon|ribbon;ル|ルール|ruuru|rule;レ|レモン|remon|lemon;ロ|ロボット|robotto|robot;ワ|ワイン|wain|wine;ン|パン|pan|bread'

export const KANA: KanaItem[] = (() => {
  const toKata = (s: string) => s.replace(/[\u3041-\u3096]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60))
  const parse = (raw: string) => {
    const m: Record<string, [string, string, string]> = {}
    for (const row of raw.split(';')) { const p = row.split('|'); m[p[0]] = [p[1], p[2], p[3]] }
    return m
  }
  const exH = parse(EX_HIRA)
  const exK = parse(EX_KATA)
  const out: KanaItem[] = []
  const scripts: Script[] = ['hiragana', 'katakana']
  for (const script of scripts) {
    for (const spec of KANA_SPEC) {
      for (const pair of spec[3].split(' ')) {
        const bits = pair.split('=')
        const h = bits[0]
        const g = script === 'hiragana' ? h : toKata(h)
        const ex = (script === 'hiragana' ? exH : exK)[g] ?? null
        out.push({ g, r: bits[1], alt: SPECIALS[h] ?? [], script, kind: spec[0], group: script + ':' + spec[1], ex })
      }
    }
  }
  return out
})()

export const KANA_MAP: Map<string, KanaItem> = new Map(KANA.map((k): [string, KanaItem] => [k.g, k]))

export const GROUPS: GroupItem[] = (() => {
  const make = (script: Script, kind: string): GroupItem[] => KANA_SPEC.filter((s) => s[0] === kind).map((s) => ({
    id: script + ':' + s[1], script, kind, label: s[2],
    items: KANA.filter((k) => k.group === script + ':' + s[1]).map((k) => k.g),
  }))
  return [...make('hiragana', 'basic'), ...make('katakana', 'basic'), ...make('hiragana', 'dakuten'), ...make('katakana', 'dakuten'), ...make('hiragana', 'youon'), ...make('katakana', 'youon')]
})()

// Pairs that look alike. Used for wrong answers in multiple choice and for the "often mixed up" list.
export const CONFUSABLES: [string, string][] = [
  ['シ', 'ツ'], ['ソ', 'ン'], ['ぬ', 'め'], ['わ', 'れ'], ['ね', 'れ'], ['る', 'ろ'], ['は', 'ほ'], ['き', 'さ'],
  ['ク', 'ケ'], ['ウ', 'ワ'], ['ノ', 'メ'], ['コ', 'ユ'], ['ナ', 'メ'], ['フ', 'ワ'], ['ス', 'ヌ'], ['マ', 'ア'],
  ['チ', 'テ'], ['ミ', 'シ'], ['の', 'め'], ['い', 'り'], ['こ', 'に'], ['さ', 'ち'], ['す', 'む'], ['あ', 'お'],
  ['ば', 'ぱ'], ['ビ', 'ピ'],
]
// Two kana share a sound (ぢ/じ, づ/ず), so they are left out of recall and listening where the answer would be ambiguous.
export const AMBIG: Set<string> = new Set(['ぢ', 'づ', 'ヂ', 'ヅ'])

// A small checked set of words. The learner adds them to their own list; nothing is added silently.
// id, kana, kanji, romaji, meaning, sentence, sentence meaning, tags, difficulty
export const STARTER_WORDS: [string, string, string, string, string, string, string, string, number][] = [
  ['neko', 'ねこ', '猫', 'neko', 'cat', 'ねこがねています。', 'The cat is sleeping.', 'animal', 1],
  ['inu', 'いぬ', '犬', 'inu', 'dog', 'いぬはにわにいます。', 'The dog is in the garden.', 'animal', 1],
  ['mizu', 'みず', '水', 'mizu', 'water', 'みずをのみます。', 'I drink water.', 'food', 1],
  ['hon', 'ほん', '本', 'hon', 'book', 'ほんをよみます。', 'I read a book.', 'study', 1],
  ['hito', 'ひと', '人', 'hito', 'person', 'あのひとはせんせいです。', 'That person is a teacher.', 'people', 1],
  ['yama', 'やま', '山', 'yama', 'mountain', 'やまにのぼります。', 'I climb the mountain.', 'nature', 1],
  ['kawa', 'かわ', '川', 'kawa', 'river', 'かわがきれいです。', 'The river is beautiful.', 'nature', 1],
  ['sora', 'そら', '空', 'sora', 'sky', 'そらがあおいです。', 'The sky is blue.', 'nature', 1],
  ['hana', 'はな', '花', 'hana', 'flower', 'はながさいています。', 'Flowers are blooming.', 'nature', 1],
  ['sakana', 'さかな', '魚', 'sakana', 'fish', 'さかなをたべます。', 'I eat fish.', 'animal,food', 1],
  ['taberu', 'たべる', '食べる', 'taberu', 'to eat', 'あさごはんをたべる。', 'I eat breakfast.', 'verb', 2],
  ['nomu', 'のむ', '飲む', 'nomu', 'to drink', 'おちゃをのむ。', 'I drink tea.', 'verb', 2],
  ['miru', 'みる', '見る', 'miru', 'to see, to watch', 'えいがをみる。', 'I watch a movie.', 'verb', 2],
  ['iku', 'いく', '行く', 'iku', 'to go', 'がっこうにいく。', 'I go to school.', 'verb', 2],
  ['kuru', 'くる', '来る', 'kuru', 'to come', 'ともだちがくる。', 'A friend comes.', 'verb', 2],
  ['asa', 'あさ', '朝', 'asa', 'morning', 'あさはやくおきます。', 'I get up early in the morning.', 'time', 1],
  ['yoru', 'よる', '夜', 'yoru', 'night', 'よるはしずかです。', 'The night is quiet.', 'time', 1],
  ['tomodachi', 'ともだち', '友達', 'tomodachi', 'friend', 'ともだちとあそびます。', 'I play with my friends.', 'people', 2],
  ['gakkou', 'がっこう', '学校', 'gakkou', 'school', 'がっこうはちかいです。', 'School is close.', 'study', 2],
  ['sensei', 'せんせい', '先生', 'sensei', 'teacher', 'せんせいにききます。', 'I ask the teacher.', 'people,study', 2],
  ['ocha', 'おちゃ', 'お茶', 'ocha', 'tea', 'おちゃをどうぞ。', 'Please have some tea.', 'food', 1],
  ['arigatou', 'ありがとう', '', 'arigatou', 'thank you', 'ほんとうにありがとう。', 'Thank you very much.', 'phrase', 2],
  ['sakura', 'さくら', '桜', 'sakura', 'cherry blossom', 'さくらがきれいです。', 'The cherry blossoms are beautiful.', 'nature', 2],
  ['tsukue', 'つくえ', '机', 'tsukue', 'desk', 'つくえのうえにほんがあります。', 'There is a book on the desk.', 'home,study', 2],
]

export const MODES: { key: string; label: string; sub: string }[] = [
  { key: 'recognition', label: 'Recognition', sub: 'See a character, pick its reading.' },
  { key: 'recall', label: 'Recall', sub: 'See a reading, pick the character.' },
  { key: 'typing', label: 'Typing', sub: 'See a character, type its reading in romaji.' },
  { key: 'listening', label: 'Listening', sub: 'Hear it, pick the character.' },
  { key: 'reading', label: 'Reading', sub: 'See a word with kanji, pick its kana. Uses your words.' },
  { key: 'speed', label: 'Speed', sub: 'Recognition against a short clock. Speed and accuracy are scored separately.' },
  { key: 'sentence', label: 'Sentence building', sub: 'Read the English, put the Japanese pieces in order. Uses sentences.' },
  { key: 'dictation', label: 'Dictation', sub: 'Hear a sentence, then build it from pieces. Uses sentences.' },
  { key: 'mixed', label: 'Mixed', sub: 'A rotation of recognition, recall, typing and listening.' },
  { key: 'exam', label: 'Exam', sub: 'Mixed, no hints, and answers are shown only at the end.' },
]
export const SOURCES: { key: string; label: string }[] = [
  { key: 'hiragana', label: 'Hiragana' }, { key: 'katakana', label: 'Katakana' }, { key: 'both', label: 'Both scripts' },
  { key: 'youon', label: 'Combinations' }, { key: 'due', label: 'Due now' }, { key: 'weak', label: 'Weak items' }, { key: 'words', label: 'My words' },
  { key: 'kanji', label: 'Kanji' }, { key: 'grammar', label: 'Grammar' }, { key: 'sentences', label: 'Sentences' },
]
export const STAGES: { key: string; label: string; route: string }[] = [
  { key: 'hiragana', label: 'Hiragana', route: '' }, { key: 'katakana', label: 'Katakana', route: '' },
  { key: 'words', label: 'Basic words', route: 'words' }, { key: 'grammar', label: 'Grammar', route: 'grammar' },
  { key: 'kanji', label: 'Kanji', route: 'kanji' }, { key: 'sentences', label: 'Sentences', route: 'sentences' },
  { key: 'reading', label: 'Reading', route: 'read' }, { key: 'listening', label: 'Listening', route: 'listen' },
]
export const TABS = [
  { key: 'index', label: 'Today', Icon: Home }, { key: 'learn', label: 'Learn', Icon: GraduationCap },
  { key: 'quizsetup', label: 'Quiz', Icon: Brain }, { key: 'words', label: 'Words', Icon: Book }, { key: 'progress', label: 'Progress', Icon: TrendingUp },
]
export const TAB_OF: Record<string, string> = {
  index: 'index', learn: 'learn', lesson: 'learn', grid: 'learn', character: 'learn', write: 'learn',
  kanji: 'learn', grammar: 'learn', grammarlesson: 'learn', read: 'learn', passage: 'learn', listen: 'learn', sentences: 'learn',
  quizsetup: 'quizsetup', results: 'quizsetup', words: 'words', word: 'words', wordedit: 'words', progress: 'progress',
}

// ─── Stroke order data ────────────────────────────────────────
// Derived from KanjiVG (c) Ulrich Apel, CC BY-SA 3.0, https://kanjivg.tagaini.net. Each stroke is sampled to 20 points on a 109 unit grid.
// Format: 'char:x,y x,y ...|x,y ...' one entry per line, strokes separated by |. Credited on the Credits screen.
export const STROKE_DATA = [
  'あ:31,33 33,34 35,35 37,35 39,35 42,34 44,34 46,34 48,34 50,33 53,33 55,33 57,32 59,32 61,31 64,31 66,30 68,30 70,30 72,30|50,18 51,21 51,25 50,29 49,33 49,36 48,40 47,44 47,48 47,52 46,56 46,60 46,63 46,67 46,71 46,75 46,79 47,83 48,87 49,90|66,44 65,54 60,63 54,72 47,80 40,87 30,88 25,80 27,70 33,62 42,56 52,52 62,50 72,51 82,55 87,64 88,74 84,83 76,90 67,94',
  'い:22,30 23,33 24,36 23,40 23,43 23,47 22,50 22,54 23,57 23,61 24,64 25,68 26,71 28,74 30,77 32,79 35,82 38,80 38,77 39,73|73,37 75,38 76,39 78,41 79,42 80,44 82,45 83,47 84,49 85,51 86,52 87,54 88,56 89,58 90,60 90,62 91,64 91,66 91,68 91,70',
  'う:42,16 43,16 45,16 46,17 48,17 49,18 50,18 52,18 53,18 55,18 56,19 58,19 59,19 60,19 61,20 60,21 58,22 57,23 56,23 54,24|33,42 38,44 43,43 48,41 53,39 58,37 63,37 67,41 69,46 70,51 70,56 70,62 68,67 67,72 64,77 61,81 58,85 54,89 50,93 46,96',
  'え:41,13 42,14 43,14 45,15 46,15 48,15 49,16 51,16 52,16 54,16 55,16 57,16 58,16 60,17 61,18 59,19 58,20 57,20 56,21 54,22|33,45 42,45 51,41 60,36 67,39 60,47 53,54 47,62 40,70 33,77 26,84 30,84 36,77 44,70 53,66 56,76 57,86 64,92 74,92 84,91',
  'お:23,35 24,36 26,37 28,37 30,37 31,37 33,36 35,36 37,35 38,35 40,34 42,34 44,33 45,33 47,32 49,32 51,31 52,31 54,30 56,29|42,16 44,27 43,39 42,50 42,62 42,74 43,86 35,89 25,82 24,72 33,64 43,59 54,55 66,53 78,55 88,61 91,72 86,82 76,88 64,91|73,22 74,23 75,23 76,24 77,24 78,25 78,25 79,26 80,27 81,27 82,28 82,29 83,30 84,30 84,31 85,32 85,33 84,34 83,35 82,35',
  'か:25,39 29,40 35,39 40,38 45,36 50,35 55,35 60,37 62,42 63,47 63,53 62,58 61,63 60,68 58,73 56,78 54,83 51,87 46,87 42,83|48,18 49,21 49,25 48,29 46,32 45,36 43,40 42,43 40,47 38,50 37,54 35,57 33,61 32,64 30,68 28,71 26,75 24,78 22,81 20,85|77,32 78,33 80,34 81,35 82,36 83,37 84,38 85,40 86,41 86,42 87,44 88,45 89,46 89,48 90,49 91,51 91,52 92,53 92,55 92,56',
  'き:30,30 32,31 34,31 36,31 38,31 40,30 42,30 44,30 46,29 48,29 50,28 52,28 54,27 56,27 58,26 60,26 62,25 64,25 66,24 68,23|36,49 38,49 40,50 43,50 45,49 47,49 49,48 51,48 53,48 55,47 58,47 60,46 62,46 64,45 66,44 68,44 70,43 72,42 74,42 76,41|42,14 45,17 47,21 48,24 50,28 52,31 54,35 56,38 58,42 61,45 63,48 65,52 68,55 70,58 73,61 76,64 78,67 74,67 70,65 66,64|34,83 35,85 37,86 39,87 41,88 43,89 45,89 47,90 49,90 51,91 53,91 55,91 57,91 59,91 62,91 64,90 66,90 68,89 70,89 72,88',
  'く:61,15 61,20 58,24 56,28 53,32 50,36 47,40 44,44 41,47 38,52 39,56 42,60 45,64 47,68 50,73 53,77 55,81 58,85 60,89 62,94',
  'け:25,20 27,23 27,27 26,31 25,35 24,39 24,43 23,47 22,51 22,55 22,58 22,62 22,66 22,70 22,74 23,78 25,78 26,75 27,71 29,67|54,39 55,40 57,40 59,40 61,40 63,40 64,40 66,39 68,39 70,39 72,38 74,38 75,38 77,37 79,37 81,36 83,36 84,35 86,35 88,35|72,14 74,18 75,22 75,26 75,31 75,35 75,39 75,44 75,48 75,52 75,56 74,61 74,65 74,69 73,74 72,78 70,82 68,85 65,89 62,92',
  'こ:35,27 37,28 40,28 43,28 46,27 48,27 51,27 54,26 57,26 60,26 62,26 65,26 68,26 71,27 70,29 68,30 65,32 63,33 60,34 57,35|30,68 31,71 32,74 33,76 35,79 37,81 40,82 43,83 46,84 49,85 52,85 55,85 58,85 61,85 64,85 67,84 70,84 73,83 76,83 79,82',
  'さ:27,39 30,40 32,40 35,40 38,40 40,39 43,38 46,38 48,37 51,36 53,35 56,35 58,34 61,33 64,32 66,31 69,30 71,29 73,27 76,26|42,14 44,17 46,20 48,24 50,27 52,31 54,34 56,37 58,41 60,44 63,47 65,50 68,53 71,56 73,59 76,62 78,65 74,65 70,63 67,62|35,80 36,83 38,84 39,86 41,87 43,88 45,89 47,90 49,90 51,91 54,91 56,91 58,91 60,91 63,90 65,90 67,90 69,89 71,89 74,88',
  'し:39,18 40,23 39,29 38,35 38,41 37,47 37,53 37,59 37,65 37,71 38,76 40,82 43,87 48,90 54,91 60,91 65,90 71,89 77,87 82,84',
  'す:16,37 19,38 23,38 27,38 31,37 36,36 40,35 44,35 48,34 52,33 56,33 60,32 64,32 68,32 72,31 76,31 80,30 84,30 89,31 93,31|58,13 60,20 60,28 60,36 60,43 60,51 60,59 59,66 54,72 47,69 45,62 47,55 54,52 60,56 62,63 63,71 61,79 57,85 52,91 47,97',
  'せ:16,50 20,51 24,51 29,51 33,50 37,49 41,48 45,48 49,47 53,46 57,46 61,45 65,44 69,44 73,43 78,43 82,42 86,42 90,42 94,42|70,18 72,20 72,23 72,26 72,30 72,33 72,36 72,39 72,42 72,46 72,49 72,52 72,55 72,58 71,62 71,65 69,67 66,69 63,68 61,66|36,26 38,30 38,35 38,41 38,46 38,51 38,56 38,61 38,66 39,71 40,76 42,80 46,83 51,85 56,86 61,86 66,86 71,85 76,85 81,84',
  'そ:38,22 51,21 64,17 67,24 57,32 46,40 36,48 25,56 36,55 49,52 62,49 76,47 86,46 73,49 61,55 51,63 47,75 52,87 65,91 78,90',
  'た:24,35 26,36 28,37 30,37 33,36 35,36 37,36 39,35 41,35 43,34 45,34 47,34 49,33 51,33 53,32 55,32 57,31 59,31 61,30 63,29|45,17 46,21 45,25 43,29 42,32 41,36 40,40 38,44 37,48 35,51 34,55 32,59 31,63 30,67 28,70 27,74 25,78 24,82 22,85 21,89|56,53 59,53 61,52 63,52 65,51 67,51 69,51 71,50 74,50 76,50 78,50 80,50 82,50 85,51 86,52 84,52 82,53 80,53 78,54 76,55|54,82 55,84 57,85 58,86 60,87 62,88 64,88 66,89 67,89 69,89 71,89 73,89 75,89 77,89 79,89 81,89 83,88 85,88 87,88 89,88',
  'ち:24,33 27,33 29,34 31,34 33,33 35,33 37,32 40,32 42,31 44,31 46,30 48,30 50,29 53,29 55,28 57,28 59,27 61,27 63,26 65,25|46,16 45,24 44,32 42,40 40,48 38,56 36,64 37,67 44,62 51,58 59,56 67,54 76,55 82,60 84,68 82,76 77,83 70,87 62,90 54,92',
  'つ:14,45 21,46 29,43 36,40 43,38 51,36 59,35 66,34 74,35 81,38 87,44 90,51 89,59 86,66 81,71 74,76 67,79 60,82 52,84 45,86',
  'て:20,26 30,28 39,26 49,24 59,23 68,21 78,20 88,18 80,21 70,23 62,28 55,35 49,43 46,52 46,62 48,71 54,79 62,84 71,88 80,89',
  'と:36,18 37,19 38,21 39,22 40,24 40,26 40,28 41,30 41,32 41,33 42,35 42,37 43,39 43,41 43,43 44,44 44,46 44,48 45,50 45,52|78,26 76,31 70,35 65,39 59,42 54,46 48,50 43,54 39,59 35,64 32,70 32,77 35,82 41,86 47,87 54,88 60,88 67,88 73,87 80,87',
  'な:23,29 25,30 26,30 28,30 30,30 32,30 34,30 35,29 37,29 39,29 41,29 43,28 44,28 46,27 48,27 50,26 51,26 53,25 55,24 56,23|43,14 43,17 43,20 42,23 41,26 41,29 40,31 39,34 38,37 37,40 35,43 34,45 33,48 32,51 30,53 29,56 27,59 26,61 24,64 23,66|72,23 74,24 75,24 76,25 78,25 79,26 80,27 82,28 83,28 84,29 85,30 86,31 87,32 88,34 88,35 89,36 88,37 86,37 85,37 84,37|69,45 67,51 67,57 68,63 68,70 68,76 66,82 62,86 56,89 50,90 44,88 41,83 44,78 49,75 56,75 62,75 68,77 74,79 79,82 84,86',
  'に:25,23 26,27 25,31 24,35 24,39 23,43 22,47 21,51 20,55 19,60 18,64 18,68 18,72 18,76 19,80 20,85 22,85 24,81 25,77 27,73|53,31 56,32 58,32 61,32 63,31 66,31 68,30 71,30 74,29 76,29 79,29 81,29 84,29 86,30 84,31 82,32 79,33 77,34 74,35 72,36|53,68 53,70 54,73 55,75 56,77 58,79 60,80 62,81 64,82 67,83 69,83 72,83 74,83 76,83 79,83 81,82 84,82 86,82 89,81 91,81',
  'ぬ:25,28 27,31 29,33 29,36 30,39 30,42 31,45 31,48 32,51 33,54 33,57 34,60 35,63 36,66 37,68 38,71 39,74 41,76 42,79 44,82|57,19 55,34 51,49 45,63 38,76 26,82 19,69 25,55 36,45 49,38 64,35 79,38 89,50 90,65 85,78 72,86 58,82 67,74 82,77 94,86',
  'ね:33,14 35,18 35,22 35,26 34,29 34,33 34,37 34,41 34,45 33,49 33,53 33,57 33,60 33,64 33,68 33,72 33,76 33,80 32,84 32,88|17,38 31,36 39,37 30,49 22,61 18,71 29,61 39,51 50,42 62,34 75,29 86,36 89,50 88,65 84,78 71,84 59,78 69,71 83,74 94,83',
  'の:54,29 53,41 50,53 45,65 39,76 29,80 21,70 18,58 22,46 31,36 41,29 53,25 66,25 78,29 87,38 92,49 91,62 86,74 77,82 65,87',
  'は:25,18 26,22 26,26 25,31 24,35 23,39 23,44 22,48 22,52 21,57 21,61 21,66 21,70 21,74 22,79 23,83 24,86 25,82 26,77 28,73|50,38 51,39 53,40 56,40 58,40 60,39 62,39 64,39 66,38 68,38 70,37 72,37 74,37 76,36 78,36 80,35 82,35 84,34 87,34 89,34|70,16 73,23 73,31 73,39 73,47 74,55 74,62 74,70 73,78 68,84 61,88 54,88 46,86 44,79 51,76 59,76 66,77 74,79 80,83 86,88',
  'ひ:20,25 32,25 43,21 38,31 31,41 26,53 23,65 25,77 33,86 45,89 57,86 66,77 72,66 75,54 76,42 76,29 78,25 83,37 89,47 97,57',
  'ふ:43,16 44,17 45,18 46,18 47,19 49,20 50,20 51,21 53,21 54,22 56,22 57,22 59,22 60,23 60,24 59,25 57,26 56,27 55,27 53,28|44,47 45,50 47,53 50,55 52,58 54,60 57,63 59,66 61,69 62,72 62,75 62,79 60,82 58,85 55,87 52,88 49,88 45,88 42,87 39,86|16,73 17,75 17,76 18,78 18,79 19,80 19,82 20,83 22,84 23,83 24,81 25,80 26,79 27,79 28,78 29,77 31,76 32,76 33,75 35,74|80,62 81,63 83,64 84,64 85,65 86,66 87,67 89,68 90,69 91,70 92,71 93,72 93,73 94,75 94,76 93,77 91,77 90,77 88,77 87,78',
  'へ:15,49 20,50 24,46 28,43 32,39 36,36 40,34 45,36 49,39 53,43 57,46 61,49 65,53 69,56 73,59 77,63 82,66 86,69 90,73 94,76',
  'ほ:25,19 26,23 26,27 25,32 24,36 23,40 23,45 22,49 22,54 21,58 21,63 21,67 21,71 21,76 22,80 23,85 24,88 25,83 26,79 28,75|53,21 55,22 56,22 58,23 59,23 61,22 63,22 64,22 66,21 68,21 69,21 71,20 72,20 74,20 76,19 77,19 79,18 80,18 82,18 84,18|54,44 56,45 57,46 59,46 61,46 63,46 65,45 67,45 69,45 71,44 73,44 75,44 76,43 78,43 80,42 82,42 84,42 86,41 88,41 90,41|73,23 74,30 75,38 75,45 75,52 76,60 76,67 76,75 74,82 68,86 61,88 53,88 47,84 49,78 56,75 63,75 70,77 77,80 83,84 89,88',
  'ま:30,32 32,33 35,34 37,33 40,33 43,33 45,33 48,32 50,32 53,32 56,31 58,31 61,31 63,30 66,30 68,29 71,29 74,28 76,28 79,28|34,52 36,53 38,53 40,53 43,53 45,53 47,52 50,52 52,51 54,51 57,51 59,50 61,50 63,49 66,49 68,48 70,48 72,47 75,47 77,47|56,14 58,22 58,31 58,40 58,48 58,57 58,66 58,75 56,83 51,89 43,92 34,91 28,86 33,79 41,77 50,77 58,79 67,82 74,86 81,91',
  'み:32,26 42,27 52,24 55,31 52,40 48,50 44,59 39,69 34,77 26,84 16,83 15,74 23,67 32,64 43,64 53,65 63,68 73,70 83,74 92,79|79,55 80,57 80,60 79,62 78,65 78,67 77,69 76,72 75,74 74,76 73,78 71,81 70,83 68,85 67,87 65,88 63,90 61,92 59,93 57,95',
  'む:20,32 21,33 23,33 25,33 27,33 29,32 31,32 33,32 35,31 37,31 39,30 41,30 43,30 45,29 47,29 49,28 51,28 53,27 55,27 57,27|37,16 39,25 38,36 37,46 35,57 31,66 22,70 17,63 21,53 30,49 38,55 35,65 30,74 27,83 34,89 45,90 55,90 66,90 76,87 76,78|79,36 80,37 81,38 83,38 84,39 86,40 87,41 88,42 90,43 91,44 92,45 93,46 94,47 95,49 96,50 95,51 94,51 92,51 90,51 89,51',
  'め:27,32 29,34 30,36 30,39 30,42 31,44 31,47 31,50 32,52 32,55 33,58 34,60 35,63 36,65 37,68 38,70 40,72 41,75 43,77 44,79|60,19 59,32 55,43 50,55 45,66 38,77 28,85 20,77 19,65 25,55 35,47 46,41 58,38 70,38 82,44 89,54 90,66 85,77 75,85 64,89',
  'も:49,15 50,22 49,29 48,37 46,44 45,52 44,59 43,67 42,74 43,82 45,89 51,93 58,95 66,94 73,92 79,88 83,81 84,74 82,66 80,59|27,35 28,36 31,37 33,37 35,36 37,36 40,36 42,36 44,36 47,35 49,35 51,35 53,34 56,34 58,34 60,33 62,33 65,32 67,32 69,32|26,53 26,56 27,58 29,59 31,60 33,60 35,60 38,60 40,60 42,60 44,60 47,60 49,59 51,59 53,59 56,58 58,58 60,58 62,57 65,56',
  'や:18,49 24,51 30,49 35,46 41,43 47,40 52,38 58,35 64,33 70,32 76,31 83,32 88,34 92,38 93,45 91,50 86,55 81,58 75,60 69,61|47,16 48,16 49,16 50,17 51,17 52,17 53,18 54,18 55,19 56,20 57,20 58,21 58,22 59,23 59,24 59,25 59,26 58,25 57,25 56,25|30,24 33,27 34,30 35,34 36,38 37,41 38,45 39,48 40,52 41,56 42,59 43,63 44,66 45,70 46,74 47,77 48,81 49,84 50,88 52,92',
  'ゆ:21,25 22,36 20,47 20,59 21,70 23,71 26,60 32,50 40,42 49,36 59,32 71,31 81,34 88,43 90,54 86,64 78,72 68,75 56,74 47,68|58,17 61,20 62,24 62,28 63,32 63,37 63,41 63,45 63,49 64,53 64,58 63,62 63,66 62,70 61,74 60,78 58,82 56,86 54,89 51,92',
  'よ:58,35 60,35 61,35 62,35 63,34 65,34 66,34 67,34 69,33 70,33 71,33 73,32 74,32 75,32 76,31 78,31 79,31 80,30 82,30 83,30|55,14 57,22 57,31 57,40 57,49 58,58 58,67 59,76 56,84 49,90 41,92 32,91 24,87 28,79 37,77 46,78 55,80 63,83 71,86 78,92',
  'ら:35,15 37,16 38,17 39,17 41,18 42,18 44,19 45,19 47,19 48,19 50,19 51,19 53,19 54,19 56,19 56,20 55,21 53,21 52,22 51,23|36,36 33,43 33,51 32,59 31,67 30,74 35,71 41,66 48,62 56,60 64,59 71,60 78,63 83,70 82,77 79,84 73,89 66,93 58,95 50,96',
  'り:39,25 40,28 40,32 40,35 39,39 38,42 37,46 37,49 36,53 36,56 36,60 36,64 36,67 36,71 36,74 37,78 38,78 39,75 40,71 42,68|69,19 72,22 72,26 72,30 72,35 72,39 72,43 72,47 72,51 72,56 72,60 72,64 72,68 71,72 70,76 69,80 67,84 65,88 62,91 60,94',
  'る:34,20 47,21 59,17 61,23 54,33 46,43 37,53 28,62 36,59 48,54 61,52 72,57 78,68 77,80 67,88 55,92 43,90 40,80 52,78 62,84',
  'れ:34,13 37,16 37,21 37,25 36,29 36,33 36,37 36,42 35,46 35,50 35,54 35,58 35,62 34,67 34,71 34,75 34,79 34,83 34,88 34,92|17,41 28,39 39,35 37,43 31,53 24,63 17,72 23,71 31,63 40,55 48,47 57,39 66,32 76,33 76,45 75,57 74,68 75,80 85,84 94,77',
  'ろ:37,22 47,24 57,21 64,22 58,31 51,39 45,48 38,56 32,64 35,64 44,59 54,55 64,53 75,55 83,61 85,72 81,81 73,88 63,93 53,95',
  'わ:39,15 40,18 40,23 40,27 40,31 40,35 39,39 39,43 39,48 39,52 38,56 38,60 38,64 38,68 38,73 38,77 38,81 37,85 37,89 37,94|18,41 29,40 40,35 44,39 36,48 29,58 22,67 18,75 27,67 37,60 46,53 56,48 68,44 79,43 89,49 94,60 92,71 86,81 76,87 65,91',
  'を:29,28 30,29 32,29 35,29 37,29 39,28 41,28 43,27 45,27 47,27 49,26 51,26 53,25 55,25 57,25 59,24 61,24 63,24 66,23 68,24|50,14 50,20 48,25 46,30 43,35 40,40 37,44 34,49 31,54 27,58 30,57 34,54 39,50 44,48 49,48 54,51 56,56 58,61 58,67 58,73|83,40 81,45 76,48 70,51 65,54 60,57 55,60 50,63 45,67 41,71 37,76 35,82 37,87 42,90 48,92 54,92 60,92 66,92 72,91 78,90',
  'ん:56,16 55,27 49,36 43,45 37,55 31,64 26,73 20,83 17,90 23,81 30,72 37,64 47,60 55,67 56,77 59,88 68,92 78,87 84,78 90,69',
  'が:25,39 29,40 35,39 40,38 45,36 50,35 55,35 60,37 62,42 63,47 63,53 62,58 61,63 60,68 58,73 56,78 54,83 51,87 46,87 42,83|48,18 49,21 49,25 48,29 46,32 45,36 43,40 42,43 40,47 38,50 37,54 35,57 33,61 32,64 30,68 28,71 26,75 24,78 22,81 20,85|77,32 78,33 80,34 81,35 82,36 83,37 84,38 85,40 86,41 86,42 87,44 88,45 89,46 89,48 90,49 91,51 91,52 92,53 92,55 92,56|80,18 81,19 81,19 82,19 82,20 83,20 83,21 84,21 84,21 85,22 85,22 85,23 86,23 86,24 87,24 87,25 87,25 88,26 88,26 88,27|87,13 87,14 88,14 88,14 89,15 89,15 90,15 90,16 91,16 91,17 92,17 92,17 93,18 93,18 94,19 94,19 94,20 95,20 95,21 95,21',
  'ぎ:30,30 32,31 34,31 36,31 38,31 40,31 42,30 44,30 46,29 48,29 50,29 52,28 54,28 56,27 58,27 60,26 62,26 64,25 66,24 68,23|36,49 38,50 40,50 43,50 45,50 47,49 49,49 51,48 53,48 55,47 58,47 60,46 62,46 64,45 66,45 68,44 70,43 72,43 74,42 76,41|42,14 45,17 47,21 48,25 50,28 52,32 54,35 56,39 58,42 61,45 63,49 65,52 68,55 70,58 73,61 76,64 78,67 74,67 70,65 66,64|34,84 35,85 37,86 39,87 41,88 43,89 45,90 47,90 49,91 51,91 53,91 55,91 57,91 59,91 62,91 64,90 66,90 68,90 70,89 72,88|77,19 78,19 78,20 79,20 79,20 80,21 80,21 81,22 81,22 81,23 82,23 82,24 83,24 83,24 83,25 84,25 84,26 84,26 85,27 85,28|84,14 84,14 85,15 85,15 86,15 86,16 87,16 87,16 88,17 88,17 89,18 89,18 90,19 90,19 90,19 91,20 91,20 92,21 92,21 92,22',
  'ぐ:61,15 61,20 58,24 55,28 53,32 50,36 47,40 44,44 41,47 38,52 39,56 42,60 45,64 47,68 50,73 53,77 55,81 58,85 60,89 62,94|74,30 74,30 75,31 75,31 75,31 76,32 76,32 77,33 77,33 78,34 78,34 78,35 79,35 79,35 80,36 80,36 80,37 81,37 81,38 81,38|80,25 80,25 81,26 81,26 82,26 82,27 83,27 83,27 84,28 84,28 85,29 85,29 86,30 86,30 87,30 87,31 87,31 88,32 88,32 89,33',
  'げ:25,20 27,24 27,28 26,32 25,35 24,39 24,43 23,47 22,51 22,55 22,59 22,63 22,67 22,71 22,75 23,79 25,79 26,75 27,71 29,68|54,39 55,40 57,41 59,41 61,41 63,40 64,40 66,40 68,39 70,39 72,39 74,38 75,38 77,38 79,37 81,37 83,36 84,36 86,36 88,36|72,15 74,18 75,22 75,27 75,31 75,35 75,40 75,44 75,48 75,53 75,57 74,61 74,66 74,70 73,74 72,78 70,82 68,86 65,89 62,92|86,13 87,13 87,14 88,14 88,14 89,15 89,15 89,16 90,16 90,17 91,17 91,18 91,18 92,18 92,19 93,19 93,20 93,20 94,21 94,22|93,8 93,8 94,9 94,9 95,9 95,10 96,10 96,10 97,11 97,11 97,12 98,12 98,13 99,13 99,13 100,14 100,14 100,15 101,15 101,16',
  'ご:35,27 37,28 40,29 43,28 46,28 48,27 51,27 54,26 57,26 60,26 62,26 65,26 68,26 71,27 70,29 68,31 65,32 63,33 60,34 57,35|30,68 31,71 32,74 33,77 35,79 37,81 40,82 43,84 46,84 49,85 52,85 55,85 58,85 61,85 64,85 67,85 70,84 73,84 76,83 79,82|80,16 81,17 81,17 82,17 82,18 83,18 83,19 84,19 84,19 84,20 85,20 85,21 86,21 86,22 86,22 87,23 87,23 87,24 88,24 88,25|87,11 87,12 88,12 88,12 89,13 89,13 90,13 90,14 91,14 91,15 92,15 92,15 93,16 93,16 93,17 94,17 94,18 95,18 95,19 95,19',
  'ざ:27,39 30,40 32,40 35,40 38,40 40,39 43,39 46,38 48,37 51,36 53,36 56,35 58,34 61,33 64,32 66,31 69,30 71,29 73,27 76,26|42,14 44,17 46,20 48,24 50,27 52,31 54,34 56,38 58,41 60,44 63,47 65,50 68,53 71,56 73,59 76,62 78,66 74,65 70,64 67,62|35,81 36,83 38,85 39,86 41,88 43,89 45,90 47,90 49,91 51,91 54,91 56,91 58,91 60,91 63,91 65,90 67,90 69,89 71,89 74,88|80,14 80,15 81,15 81,15 82,16 82,16 83,17 83,17 84,17 84,18 84,18 85,19 85,19 86,20 86,20 86,21 87,21 87,22 87,22 88,23|86,9 87,10 87,10 88,10 88,11 89,11 89,11 90,12 90,12 91,13 91,13 92,13 92,14 93,14 93,15 93,15 94,16 94,16 95,17 95,17',
  'じ:39,17 40,23 39,29 38,35 38,41 37,47 37,53 37,58 37,64 37,70 38,76 40,82 43,86 48,90 54,91 60,91 65,90 71,88 77,86 82,84|64,27 65,27 65,28 66,28 66,28 67,29 67,29 68,30 68,30 68,31 69,31 69,32 70,32 70,32 70,33 71,33 71,34 71,34 72,35 72,36|71,22 71,22 72,23 72,23 73,23 73,24 74,24 74,24 75,25 75,25 76,26 76,26 76,27 77,27 77,27 78,28 78,28 79,29 79,29 79,30',
  'ず:16,37 19,38 23,38 27,38 31,37 36,36 40,35 44,35 48,34 52,33 56,33 60,32 64,32 68,32 72,31 76,31 80,30 84,30 89,31 93,31|58,13 60,20 60,28 60,36 60,43 60,51 60,59 59,66 54,72 47,69 45,62 47,55 54,52 60,56 62,63 63,71 61,79 57,85 52,91 47,97|77,13 78,13 78,14 78,14 79,14 79,15 80,15 80,16 81,16 81,17 82,17 82,18 82,18 83,18 83,19 83,19 84,20 84,20 84,21 85,22|83,8 84,8 84,9 85,9 85,9 86,10 86,10 87,10 87,11 88,11 88,12 89,12 89,13 90,13 90,13 90,14 91,14 91,15 92,15 92,16',
  'ぜ:16,50 20,51 24,51 29,51 33,50 37,49 41,48 45,48 49,47 53,46 57,46 61,45 65,45 69,44 74,43 78,43 82,42 86,42 90,42 94,42|70,18 72,20 72,23 72,26 72,30 72,33 72,36 72,39 72,42 72,46 72,49 72,52 72,55 72,58 71,62 71,65 69,67 66,69 63,68 61,66|36,26 38,30 38,35 38,41 38,46 38,51 38,56 38,61 38,66 39,71 40,76 42,80 46,83 51,85 56,86 61,86 66,86 71,85 76,85 81,84|84,17 85,18 85,18 86,18 86,19 87,19 87,20 88,20 88,20 89,21 89,21 89,22 90,22 90,23 91,23 91,24 91,24 92,25 92,25 92,26|91,12 91,13 92,13 92,13 93,14 93,14 94,14 94,15 95,15 95,16 96,16 96,16 97,17 97,17 98,18 98,18 98,19 99,19 99,20 99,20',
  'ぞ:38,22 51,21 64,17 67,24 57,32 46,40 36,48 25,56 36,55 49,52 62,49 76,47 86,46 73,49 61,55 51,63 47,75 52,87 65,91 78,90|82,27 82,27 83,27 83,28 84,28 84,29 85,29 85,29 85,30 86,30 86,31 87,31 87,32 87,32 88,33 88,33 89,34 89,34 89,35 90,35|88,22 89,22 89,22 90,23 90,23 91,24 91,24 92,24 92,25 93,25 93,25 94,26 94,26 94,27 95,27 95,28 96,28 96,29 96,29 97,30',
  'だ:24,35 26,36 28,37 30,37 33,36 35,36 37,36 39,35 41,35 43,34 45,34 47,34 49,33 51,33 53,32 55,32 57,31 59,31 61,30 63,29|45,17 46,21 45,25 43,29 42,32 41,36 40,40 38,44 37,48 35,51 34,55 32,59 31,63 30,67 28,70 27,74 25,78 24,82 22,85 21,89|56,53 59,53 61,52 63,52 65,51 67,51 69,51 71,50 74,50 76,50 78,50 80,50 82,50 85,51 86,52 84,52 82,53 80,53 78,54 76,55|54,82 55,84 57,85 58,86 60,87 62,88 64,88 66,89 67,89 69,89 71,89 73,89 75,89 77,89 79,89 81,89 83,88 85,88 87,88 89,88|76,22 77,23 77,23 77,24 78,24 78,24 79,25 79,25 80,26 80,26 81,27 81,27 81,27 82,28 82,28 82,29 83,29 83,30 83,30 84,31|82,18 83,18 83,18 84,19 84,19 85,19 85,20 86,20 86,20 87,21 87,21 88,22 88,22 89,22 89,23 89,23 90,24 90,24 91,25 91,25',
  'ぢ:24,33 27,34 29,34 31,34 33,34 35,33 37,33 40,32 42,32 44,31 46,31 48,30 50,30 53,29 55,29 57,28 59,28 61,27 63,26 65,26|46,16 45,24 44,32 42,40 40,48 38,56 36,64 37,67 44,62 51,59 59,56 67,55 76,56 82,61 84,69 82,76 77,83 70,87 62,90 54,92|75,22 75,22 76,22 76,23 77,23 77,24 77,24 78,24 78,25 79,25 79,26 80,26 80,27 80,27 81,28 81,28 81,29 82,29 82,30 82,30|81,17 82,17 82,17 83,18 83,18 84,19 84,19 85,19 85,20 85,20 86,20 86,21 87,21 87,22 88,22 88,23 89,23 89,24 89,24 90,24',
  'づ:14,45 21,46 29,43 36,40 43,38 51,36 59,35 66,34 74,35 81,38 87,44 90,51 89,59 86,66 81,71 74,76 67,79 60,82 52,84 45,86|81,18 82,18 82,19 82,19 83,19 83,20 84,20 84,21 85,21 85,22 86,22 86,23 86,23 87,23 87,24 87,24 88,25 88,25 88,26 89,26|87,13 88,13 88,14 89,14 89,14 90,15 90,15 91,15 91,16 92,16 92,17 93,17 93,18 94,18 94,18 94,19 95,19 95,20 96,20 96,21',
  'で:20,26 30,28 39,26 49,24 59,23 68,21 78,20 88,18 80,21 70,23 62,28 55,35 49,43 46,52 46,62 48,71 54,79 62,84 71,88 80,89|75,42 76,42 76,42 76,43 77,43 77,44 78,44 78,44 79,45 79,45 80,46 80,46 80,47 81,47 81,48 81,48 82,49 82,49 82,50 83,50|81,37 82,37 82,37 83,38 83,38 84,39 84,39 85,39 85,40 86,40 86,40 87,41 87,41 88,42 88,42 88,43 89,43 89,44 90,44 90,44',
  'ど:36,18 37,19 38,21 39,22 40,24 40,26 40,28 41,30 41,32 41,33 42,35 42,37 43,39 43,41 43,43 44,44 44,46 44,48 45,50 45,52|78,26 76,31 70,35 65,39 59,42 54,46 48,50 43,54 39,59 35,64 32,70 32,77 35,82 41,86 47,87 54,88 60,88 67,88 73,87 80,87|84,14 85,15 85,15 86,16 86,16 87,16 87,17 88,17 88,18 88,18 89,19 89,19 90,19 90,20 90,20 91,21 91,21 91,22 92,22 92,23|91,10 91,10 92,10 92,11 93,11 93,11 94,12 94,12 95,12 95,13 96,13 96,14 96,14 97,14 97,15 98,15 98,16 99,16 99,17 99,17',
  'ば:25,18 26,22 26,26 25,31 24,35 23,39 23,44 22,48 22,52 21,57 21,61 21,66 21,70 21,74 22,79 23,83 24,86 25,82 26,77 28,73|50,38 52,39 54,40 56,40 58,40 60,40 62,39 64,39 66,38 68,38 70,38 72,37 74,37 76,36 78,36 80,35 82,35 84,34 87,34 89,34|70,16 73,23 73,31 73,39 73,47 74,55 74,62 74,70 73,78 68,84 61,88 54,88 46,86 44,79 51,76 59,76 66,77 74,79 80,83 86,88|85,15 85,16 86,16 86,16 87,17 87,17 88,18 88,18 88,18 89,19 89,19 90,20 90,20 90,21 91,21 91,22 92,22 92,23 92,23 92,24|91,10 92,11 92,11 93,11 93,12 94,12 94,12 95,13 95,13 96,14 96,14 97,14 97,15 97,15 98,16 98,16 99,17 99,17 99,18 100,18',
  'び:20,25 32,25 43,21 38,31 31,41 26,53 23,65 25,77 33,86 45,89 57,86 66,77 72,66 75,54 76,42 76,29 78,25 83,37 89,47 97,57|86,14 87,14 87,14 88,15 88,15 89,15 89,16 90,16 90,17 91,17 91,18 91,18 92,18 92,19 93,19 93,20 93,20 94,21 94,21 94,22|93,9 93,9 94,9 94,10 95,10 95,10 96,11 96,11 97,11 97,12 98,12 98,13 99,13 99,13 100,14 100,14 100,15 101,15 101,16 101,16',
  'ぶ:42,16 43,17 44,18 46,18 47,19 48,20 50,20 51,21 52,21 54,22 55,22 57,22 58,22 60,23 60,24 58,25 57,26 56,27 54,27 53,28|43,47 45,50 47,53 49,55 52,58 54,60 56,63 58,66 60,69 61,72 62,75 61,79 60,82 58,85 55,87 52,88 48,88 45,88 42,87 38,86|16,74 17,75 17,77 18,78 18,80 19,81 19,82 20,83 22,84 23,83 24,82 25,81 26,80 27,79 28,78 29,78 31,77 32,76 33,76 35,75|80,62 81,63 82,63 83,64 85,65 86,66 87,67 88,68 89,69 90,70 91,71 92,72 93,73 94,75 94,76 92,77 91,77 89,77 88,77 86,78|74,16 74,17 75,17 75,17 76,18 76,18 76,19 77,19 77,19 78,20 78,20 79,21 79,21 79,22 80,22 80,23 80,23 81,24 81,24 81,25|80,11 81,12 81,12 82,12 82,13 83,13 83,13 84,14 84,14 84,15 85,15 85,15 86,16 86,16 87,17 87,17 88,18 88,18 88,19 89,19',
  'べ:15,49 20,49 24,46 28,43 32,39 36,36 41,34 45,36 49,39 53,43 57,46 61,49 65,53 69,56 73,59 78,63 82,66 86,69 90,73 94,76|67,27 67,27 68,27 68,28 69,28 69,29 70,29 70,29 70,30 71,30 71,31 72,31 72,32 72,32 73,33 73,33 74,34 74,34 74,35 75,35|73,22 74,22 74,22 75,23 75,23 76,24 76,24 77,24 77,25 78,25 78,25 79,26 79,26 79,27 80,27 80,28 81,28 81,29 81,29 82,30',
  'ぼ:25,19 26,23 26,27 25,32 24,36 23,40 23,45 22,49 22,54 21,58 21,63 21,67 21,71 21,76 22,80 23,85 24,88 25,83 26,79 28,75|53,21 55,22 56,22 58,23 59,23 61,22 63,22 64,22 66,21 68,21 69,21 71,20 72,20 74,20 76,19 77,19 79,18 80,18 82,18 84,18|54,44 56,45 57,46 59,46 61,46 63,46 65,45 67,45 69,45 71,44 73,44 75,44 76,43 78,43 80,42 82,42 84,42 86,41 88,41 90,41|73,23 74,30 75,38 75,45 75,52 76,60 76,67 76,75 74,82 68,86 61,88 53,88 47,84 49,78 56,75 63,75 70,77 77,80 83,84 89,88|88,26 88,26 89,27 89,27 89,27 90,28 90,28 91,29 91,29 92,30 92,30 92,31 93,31 93,31 94,32 94,32 94,33 95,33 95,34 95,34|94,21 94,21 95,22 95,22 96,22 96,23 97,23 97,23 98,24 98,24 99,25 99,25 100,26 100,26 101,26 101,27 101,27 102,28 102,28 102,29',
  'ぱ:25,18 26,22 26,26 25,31 24,35 23,39 23,44 22,48 22,52 21,57 21,61 21,66 21,70 21,74 22,79 23,83 24,86 25,82 26,77 28,73|50,38 51,39 53,40 56,40 58,40 60,39 62,39 64,39 66,38 68,38 70,37 72,37 74,37 76,36 78,36 80,35 82,35 84,34 87,34 89,34|70,16 73,23 73,31 73,39 73,47 74,55 74,62 74,70 73,78 68,84 61,88 54,88 46,86 44,79 51,76 59,76 66,77 74,79 80,83 86,88|91,24 89,24 87,23 85,21 84,19 84,17 85,14 86,12 88,11 90,10 92,10 95,11 96,12 98,14 98,17 98,19 97,21 95,23 93,24 91,24',
  'ぴ:20,25 32,25 43,21 38,31 31,41 26,53 23,65 25,77 33,86 45,89 57,86 66,77 72,66 75,54 76,42 76,29 78,25 83,37 89,47 97,57|94,22 92,22 89,21 88,19 87,17 87,14 87,12 89,10 91,9 93,8 95,8 97,9 99,10 101,12 101,14 101,17 100,19 98,21 96,22 94,22',
  'ぷ:42,16 43,17 44,18 46,18 47,19 48,20 50,20 51,21 52,21 54,22 55,22 57,22 58,22 60,23 60,24 58,25 57,26 56,27 54,27 53,28|43,47 45,50 47,53 49,55 52,58 54,60 56,63 58,66 60,69 61,72 62,75 61,79 60,82 58,85 55,87 52,88 48,88 45,88 42,87 38,86|16,74 17,75 17,77 18,78 18,80 19,81 19,82 20,83 22,84 23,83 24,82 25,81 26,80 27,79 28,78 29,78 31,77 32,76 33,76 35,75|80,62 81,63 82,63 83,64 85,65 86,66 87,67 88,68 89,69 90,70 91,71 92,72 93,73 94,75 94,76 92,77 91,77 89,77 88,77 86,78|81,27 79,26 76,25 75,23 74,21 74,19 74,17 76,15 78,13 80,13 82,13 84,13 86,15 88,17 88,19 88,21 87,23 85,25 83,26 81,27',
  'ぺ:15,49 20,50 24,46 28,43 32,39 36,36 40,34 45,36 49,39 53,43 57,46 61,49 65,53 69,56 73,59 77,63 82,66 86,69 90,73 94,76|74,37 71,36 69,35 68,34 67,31 67,29 67,27 68,25 70,23 73,23 75,23 77,23 79,25 80,27 81,29 81,31 80,34 78,35 76,36 74,37',
  'ぽ:25,19 26,23 26,27 25,32 24,36 23,41 23,45 22,49 22,54 21,58 21,63 21,67 21,72 21,76 22,81 23,85 24,88 25,84 26,79 28,75|53,21 55,22 56,23 58,23 59,23 61,22 63,22 64,22 66,22 68,21 69,21 71,21 72,20 74,20 76,20 77,19 79,19 80,18 82,18 84,18|54,45 56,45 57,46 59,46 61,46 63,46 65,46 67,45 69,45 71,45 73,44 75,44 76,44 78,43 80,43 82,42 84,42 86,41 88,41 90,41|73,23 74,30 75,38 75,45 75,53 76,60 76,68 76,75 74,82 68,86 61,88 53,88 47,84 49,78 56,75 63,76 70,77 77,80 83,84 89,89|95,34 93,34 91,33 89,31 88,29 88,27 89,24 90,22 92,21 94,20 96,20 99,21 101,22 102,25 102,27 102,29 101,31 100,33 97,34 95,34',
  'ゃ:26,61 31,62 35,61 40,58 44,56 49,54 53,52 58,50 62,48 67,47 72,47 77,47 82,49 85,52 86,57 84,62 80,65 76,68 71,70 66,70|49,34 50,35 51,35 52,35 52,35 53,36 54,36 55,36 55,37 56,37 57,38 57,39 58,39 58,40 59,41 59,42 58,42 58,42 57,42 56,42|36,41 38,43 39,46 39,49 40,52 41,55 42,57 43,60 43,63 44,66 45,69 46,72 47,75 47,77 48,80 49,83 50,86 51,89 52,92 53,94',
  'ゅ:28,41 28,49 27,58 27,67 28,76 29,77 32,68 36,61 43,54 50,49 58,46 67,45 76,48 82,55 83,63 80,72 74,78 65,81 56,79 48,75|58,34 60,36 60,40 61,43 61,46 61,50 61,53 62,56 62,60 62,63 62,67 62,70 61,73 61,77 60,80 59,83 58,86 56,89 54,92 52,94',
  'ょ:58,50 59,50 60,50 61,50 62,49 63,49 64,49 65,49 66,48 67,48 68,48 69,48 70,47 71,47 72,47 73,47 74,46 75,46 76,46 78,46|55,33 57,39 57,47 57,54 57,61 57,68 58,75 58,82 56,89 51,93 44,95 36,94 31,91 34,85 41,83 48,84 55,85 62,87 68,91 74,95',
  'っ:23,61 29,62 35,60 40,57 46,55 52,54 59,53 65,53 71,54 77,56 81,60 83,66 83,72 80,78 76,83 71,86 66,89 60,91 54,93 48,94',
  'ア:24,26 28,27 33,27 39,26 44,25 49,25 54,24 59,23 64,22 69,22 74,21 79,20 84,21 85,25 81,28 77,31 72,34 68,37 64,39 60,42|53,41 54,44 54,47 53,50 52,52 51,55 51,58 50,61 49,64 48,66 47,69 46,72 44,74 43,77 42,80 40,82 39,85 37,87 35,89 34,92',
  'イ:70,17 69,20 67,23 65,26 63,29 60,32 58,35 56,37 53,40 51,43 48,45 46,48 43,50 40,52 37,55 34,57 32,59 29,61 26,63 22,65|56,44 57,46 58,49 58,52 58,54 58,57 58,60 58,63 58,65 58,68 58,71 58,73 58,76 58,79 58,81 58,84 58,87 58,89 58,92 58,95',
  'ウ:53,15 54,15 54,16 54,17 54,18 54,19 54,20 55,21 54,22 55,23 54,24 54,25 54,25 54,26 54,27 54,28 54,29 54,30 54,31 54,32|26,31 27,33 28,34 28,35 28,37 28,38 28,40 28,41 28,43 28,44 28,46 28,47 28,49 28,50 28,51 28,53 28,54 28,56 28,57 28,59|29,36 36,35 43,34 50,34 57,33 64,32 71,31 78,30 85,31 84,38 82,44 79,51 75,57 72,63 68,69 64,75 59,80 54,85 49,90 43,94',
  'エ:32,36 34,36 37,36 39,36 42,36 44,35 47,35 49,35 52,34 55,34 57,34 60,33 62,33 65,33 67,33 70,32 72,32 75,32 77,32 80,32|53,38 54,40 55,41 55,43 55,45 54,47 54,49 54,50 54,52 54,54 54,56 54,58 54,59 54,61 54,63 54,65 54,67 54,69 54,70 54,72|19,75 23,76 27,76 30,76 34,75 38,75 42,74 46,74 49,74 53,73 57,73 61,73 65,72 68,72 72,72 76,72 80,72 84,72 87,73 91,74',
  'オ:20,38 23,39 27,39 31,39 35,38 38,38 42,37 46,37 50,36 54,36 57,35 61,35 65,35 69,34 73,34 76,34 80,34 84,33 88,34 92,35|60,16 62,21 62,25 62,30 62,34 62,39 62,43 62,48 62,52 62,57 62,61 62,66 62,71 62,75 62,80 62,84 61,89 59,92 56,90 53,87|60,36 59,39 58,41 56,44 54,46 52,48 50,50 48,52 46,54 44,56 42,58 40,60 38,62 35,64 33,66 31,68 29,70 27,72 24,74 22,75',
  'カ:26,41 32,42 38,41 45,40 52,39 58,39 65,38 71,37 78,36 84,38 84,45 82,51 80,57 78,64 76,70 73,76 70,82 67,87 61,89 55,85|56,17 57,21 56,25 56,29 55,32 54,36 52,40 51,43 50,47 48,51 47,54 45,58 43,61 41,64 39,68 37,71 34,74 32,77 29,80 26,83',
  'キ:27,40 30,41 33,41 36,41 38,40 41,39 44,38 47,37 50,37 52,36 55,35 58,35 61,34 64,33 66,32 69,32 72,31 75,30 78,30 81,30|20,66 23,67 27,66 31,65 34,64 38,63 42,62 45,61 49,60 53,59 56,58 60,57 64,56 67,56 71,55 75,54 79,53 82,52 86,52 90,52|49,17 52,20 53,24 53,28 54,32 55,36 55,40 56,44 56,48 57,52 58,56 58,60 59,65 59,69 60,73 60,77 61,81 61,85 62,89 62,93',
  'ク:50,20 50,21 50,23 49,25 49,27 48,28 47,30 46,31 45,33 44,34 43,36 42,38 41,39 40,41 39,42 38,43 37,45 36,46 35,48 33,49|51,29 57,28 63,27 69,25 74,24 80,24 79,30 76,35 73,40 70,46 67,51 64,56 60,60 56,65 53,69 48,74 44,78 40,82 35,86 31,89',
  'ケ:41,18 41,20 41,22 40,24 39,27 38,29 37,31 36,33 35,35 34,37 33,39 32,40 31,42 30,44 28,46 27,48 26,50 24,52 23,53 21,55|38,38 41,38 43,38 46,38 49,37 51,37 54,36 57,36 60,35 62,35 65,34 68,34 70,33 73,33 76,32 79,32 81,31 84,31 87,31 90,31|64,39 65,42 64,45 64,48 63,51 62,54 61,57 60,59 59,62 58,65 56,68 55,71 53,73 52,76 50,78 48,81 46,83 44,85 42,87 40,89',
  'コ:30,35 35,37 40,36 45,35 50,35 55,34 60,33 65,32 70,32 75,31 80,31 83,34 82,39 81,44 80,49 78,54 77,59 77,64 76,69 75,74|28,77 30,78 33,79 36,78 38,78 41,78 44,77 46,77 49,77 52,76 55,76 57,76 60,76 63,75 65,75 68,75 71,75 74,75 76,75 79,76',
  'サ:16,44 20,46 25,46 29,45 33,44 37,44 41,43 45,43 49,42 53,42 57,41 61,41 66,41 70,41 74,40 78,40 82,40 86,40 90,40 94,41|37,23 38,25 38,28 38,30 38,32 38,34 38,37 38,39 38,41 38,44 38,46 38,48 38,50 38,53 39,55 39,57 39,59 39,62 39,64 39,66|70,17 71,21 71,25 71,29 71,34 71,38 71,42 71,47 70,51 69,55 68,59 67,64 66,68 64,72 62,75 60,79 57,83 54,86 51,89 48,92',
  'シ:40,20 41,20 41,20 42,21 43,21 43,21 44,22 45,22 45,23 46,23 47,23 47,24 48,24 48,25 49,25 49,26 50,27 50,27 51,28 51,28|26,43 27,43 27,43 28,43 29,44 30,44 30,45 31,45 32,45 32,46 33,46 34,47 34,47 35,48 35,48 36,49 37,49 37,50 38,50 38,51|33,85 37,85 41,85 44,83 48,81 51,79 54,77 57,74 60,72 63,70 66,67 69,64 72,62 75,59 77,56 80,53 82,50 85,47 87,44 90,41',
  'ス:30,29 37,31 43,29 50,28 57,26 64,24 70,23 75,26 73,33 70,39 66,45 62,50 58,56 54,61 49,67 44,71 39,76 33,80 27,83 21,86|61,57 63,58 64,60 66,61 68,62 70,64 71,65 73,66 74,68 76,69 77,71 79,72 80,74 82,76 83,77 84,79 85,81 87,82 88,84 89,86',
  'セ:17,49 22,51 27,50 32,49 37,48 42,47 47,46 52,45 57,44 62,42 66,41 71,40 76,39 81,38 86,38 87,42 84,46 80,50 77,54 73,57|42,20 44,24 44,30 44,35 44,40 44,46 44,51 44,56 44,62 44,67 44,72 45,78 48,82 52,84 58,84 63,84 69,84 74,84 79,84 84,83',
  'ソ:24,26 24,26 25,27 26,28 26,29 27,30 28,31 28,32 29,32 29,33 30,34 31,35 31,36 32,37 32,38 33,39 33,40 33,41 34,42 34,43|84,21 84,25 84,30 82,34 80,38 78,42 76,47 74,51 72,54 69,58 67,62 64,66 61,69 58,73 55,76 52,79 49,82 45,85 42,88 38,91',
  'タ:49,20 49,22 49,24 48,26 47,28 46,30 45,31 44,33 43,35 42,37 41,39 40,40 39,42 38,44 36,45 35,47 34,49 32,50 31,52 30,53|50,30 56,30 62,29 68,27 74,26 79,26 79,32 76,37 74,43 71,48 68,53 65,59 61,64 57,68 53,73 49,77 44,81 39,85 34,88 29,91|43,46 44,46 45,47 46,47 47,48 48,49 49,49 50,50 51,51 52,52 52,52 53,53 54,54 54,55 55,56 56,57 56,58 57,59 58,60 58,61',
  'チ:70,15 69,17 68,19 66,21 64,22 62,23 59,24 57,25 55,26 53,27 51,28 49,29 46,29 44,30 42,31 40,32 37,32 35,33 33,33 30,34|18,52 22,53 26,53 30,52 34,52 38,51 42,51 46,51 50,50 54,50 58,49 62,49 66,49 70,48 74,48 78,48 82,48 86,48 90,48 93,49|55,31 56,34 57,37 57,41 57,44 57,48 57,52 57,55 56,59 56,62 56,66 55,69 54,73 52,76 51,79 49,82 47,85 45,88 43,91 40,93',
  'ツ:22,31 22,32 22,33 23,33 23,34 23,35 24,35 24,36 24,37 25,38 25,38 25,39 25,40 26,41 26,41 26,42 26,43 26,44 26,44 26,45|46,24 46,24 47,25 47,26 48,26 48,27 49,28 49,29 50,29 50,30 50,31 51,32 51,33 51,33 52,34 52,35 52,36 52,37 53,38 53,39|85,28 85,32 84,36 82,40 80,44 78,47 76,51 74,55 72,58 70,62 67,65 64,68 62,71 59,74 55,77 52,80 49,82 45,84 42,86 38,88',
  'テ:36,22 38,22 41,23 43,23 45,23 47,22 49,22 51,22 53,22 55,21 57,21 60,21 62,20 64,20 66,20 68,20 70,19 72,19 74,19 76,19|20,44 24,45 28,45 31,44 35,44 39,43 43,43 46,42 50,42 54,41 58,41 62,40 65,40 69,39 73,39 77,39 81,39 84,39 88,39 92,39|58,43 59,46 59,49 59,52 58,54 57,57 56,60 55,63 54,65 53,68 52,71 50,73 49,75 47,78 45,80 43,82 41,84 39,86 37,88 34,90',
  'ト:44,16 46,20 46,24 46,28 46,32 46,36 46,40 46,44 46,48 46,52 46,56 46,60 46,64 46,69 46,73 46,77 46,81 46,85 46,89 46,93|49,43 51,44 52,44 54,45 55,46 57,46 58,47 60,48 61,49 62,50 64,51 65,52 66,53 67,54 68,56 70,57 71,58 72,59 73,61 74,62',
  'ナ:18,44 22,45 26,45 30,44 34,44 38,43 42,43 45,42 49,42 53,41 57,41 61,40 65,40 69,40 72,40 76,39 80,39 84,39 88,39 92,39|53,14 56,18 56,23 56,27 56,32 56,36 56,40 56,45 56,49 56,54 55,58 54,63 53,67 52,71 50,76 48,80 46,84 44,87 41,91 38,94',
  'ニ:33,35 35,36 37,36 39,36 42,36 44,36 46,35 48,35 51,35 53,35 55,34 57,34 60,34 62,33 64,33 66,33 69,33 71,33 73,33 76,33|20,75 24,76 28,76 31,75 35,75 39,74 43,74 47,73 51,73 54,73 58,72 62,72 66,72 70,72 74,72 78,72 81,72 85,72 89,73 93,74',
  'ヌ:33,28 40,29 46,27 53,26 60,25 66,24 73,23 77,26 74,32 72,38 68,44 65,50 61,55 57,61 53,66 48,70 43,75 38,79 33,83 27,87|45,46 47,47 49,49 51,50 52,51 54,52 56,54 58,55 59,56 61,58 63,59 64,61 66,62 67,64 69,66 70,67 72,69 73,71 74,73 76,74',
  'ネ:51,12 52,13 53,13 53,14 54,14 55,15 55,15 56,16 57,16 57,17 58,17 58,18 59,19 59,19 60,20 61,21 61,21 61,22 62,23 62,23|27,36 33,38 38,37 44,35 50,34 56,32 62,31 68,30 73,31 69,36 65,41 61,45 56,49 52,53 47,56 42,60 37,63 32,66 27,70 22,72|54,54 55,56 56,58 56,60 56,63 56,65 56,67 56,69 56,72 56,74 56,76 56,78 56,81 56,83 56,85 56,87 56,90 56,92 56,94 56,96|65,54 67,54 68,55 70,56 71,57 73,57 74,58 76,59 77,60 78,61 80,62 81,63 82,64 84,65 85,66 86,67 87,69 88,70 89,71 90,72',
  'ノ:72,25 73,29 72,34 71,38 69,42 68,45 66,49 64,53 62,57 59,60 57,63 54,67 51,70 48,73 45,76 42,79 39,82 36,84 32,87 29,89',
  'ハ:39,37 40,39 39,41 38,43 37,45 36,48 35,50 34,52 33,54 31,55 30,57 29,59 28,61 26,63 25,65 23,67 22,68 20,70 19,72 17,73|66,36 67,38 69,39 71,41 73,42 74,44 76,45 78,47 79,49 81,50 82,52 84,54 85,56 87,58 88,60 89,62 90,64 91,66 92,68 94,70',
  'ヒ:35,44 37,46 39,46 41,46 44,46 46,46 48,46 50,45 52,45 54,44 57,44 59,44 61,43 63,43 65,42 67,42 69,42 72,41 74,41 76,41|31,18 33,23 33,29 33,35 33,41 32,47 32,53 32,58 32,64 32,70 32,76 35,81 40,85 45,86 51,86 57,86 63,86 69,86 75,85 81,84',
  'フ:24,30 31,32 39,31 46,29 54,28 61,27 68,26 76,25 82,27 82,34 78,40 74,47 70,53 66,59 61,65 56,71 51,76 45,80 38,84 32,88',
  'ヘ:16,49 21,49 25,46 28,43 32,39 36,36 41,34 46,36 50,39 54,42 58,46 62,49 66,52 70,56 74,59 78,63 82,66 86,69 89,73 93,76',
  'ホ:23,40 26,41 29,42 33,42 36,41 40,41 43,40 47,40 50,40 54,40 57,39 61,39 64,39 67,38 71,38 74,38 78,38 81,38 85,38 88,38|54,17 55,21 55,26 55,30 55,34 55,39 55,43 55,47 55,52 55,56 55,60 55,65 55,69 55,73 55,78 55,82 54,86 52,90 49,89 45,86|27,59 27,61 27,62 27,63 27,64 27,66 27,67 27,68 27,69 27,70 26,72 26,73 26,74 25,75 25,76 24,77 23,78 23,79 22,80 21,81|73,53 74,54 76,55 77,56 78,57 79,58 80,60 81,61 82,62 83,63 84,65 85,66 86,67 87,69 87,70 88,71 89,73 89,74 90,76 90,78',
  'マ:22,34 27,35 33,35 39,34 45,33 51,33 57,32 63,31 69,30 75,30 81,29 86,31 84,37 80,41 76,46 71,50 67,55 63,59 59,64 55,68|43,59 45,60 46,61 47,62 49,63 50,65 51,66 52,67 54,69 55,70 56,71 57,73 58,74 59,76 60,77 61,79 62,80 62,82 63,83 64,85',
  'ミ:42,20 43,20 45,21 46,21 47,21 49,22 50,22 52,23 53,23 54,24 56,24 57,25 58,25 60,26 61,27 62,27 63,28 65,29 66,29 67,30|42,47 43,47 45,48 46,48 48,48 49,49 51,49 52,50 53,50 55,51 56,51 58,52 59,52 60,53 62,54 63,54 64,55 65,56 67,57 68,58|36,75 39,76 41,76 43,77 45,78 47,78 49,79 51,80 53,81 55,82 57,82 59,83 61,84 63,85 65,87 67,88 69,89 71,90 73,92 74,93',
  'ム:54,22 54,29 51,35 48,40 45,46 42,52 39,58 35,63 32,69 29,74 26,80 31,82 37,81 44,80 50,79 57,78 63,77 69,76 76,75 82,73|72,60 73,61 75,62 76,63 77,65 78,66 79,67 80,68 81,70 82,71 83,72 83,74 84,75 85,76 86,78 86,79 87,81 87,82 88,84 88,86',
  'メ:73,19 74,24 72,28 71,32 69,36 67,40 65,44 63,48 61,52 59,56 56,60 54,64 51,67 48,71 45,74 42,77 39,81 35,84 32,86 28,89|40,40 42,41 44,42 47,43 49,44 51,46 54,47 56,48 58,50 60,51 62,53 64,54 66,56 68,58 70,60 72,62 74,64 75,66 77,68 78,70',
  'モ:28,26 30,27 33,28 35,28 38,27 41,27 43,27 46,27 48,26 51,26 53,26 56,25 59,25 61,25 64,24 66,24 69,24 71,23 74,23 77,23|18,54 21,55 25,55 29,55 33,54 36,54 40,53 44,52 48,52 51,51 55,51 59,50 63,50 67,50 70,49 74,49 78,49 82,49 86,49 89,50|49,30 50,34 50,39 50,43 50,48 50,52 50,57 50,61 50,66 50,70 50,75 51,79 55,82 59,83 63,84 68,84 73,84 77,84 82,83 86,82',
  'ヤ:18,46 23,47 28,47 32,46 37,45 42,44 47,43 52,41 57,40 62,39 66,38 71,37 76,35 81,34 86,35 86,39 84,44 81,48 77,51 74,55|38,19 41,22 42,26 43,30 44,34 45,38 46,42 46,46 47,50 48,54 49,58 50,61 51,65 52,69 53,73 54,77 54,81 55,85 56,89 57,93',
  'ユ:30,35 34,37 38,37 43,36 47,36 51,35 56,34 60,34 65,33 69,33 73,34 73,39 72,43 71,47 70,52 70,56 69,61 68,65 67,69 66,74|17,77 21,78 25,79 28,78 32,78 36,77 40,77 44,76 48,76 52,76 56,75 60,75 64,75 68,75 72,75 76,75 80,75 84,75 87,75 91,76',
  'ヨ:29,30 34,32 39,32 45,31 50,30 55,30 60,29 66,28 71,28 76,27 81,29 81,34 81,39 81,44 80,50 80,55 80,60 79,65 79,71 78,76|29,53 32,54 34,54 37,55 39,54 42,54 44,54 47,53 49,53 52,53 54,53 57,52 60,52 62,52 65,52 67,52 70,51 72,51 75,51 77,52|24,79 26,80 30,80 33,80 36,80 39,80 42,79 45,79 49,79 52,78 55,78 58,78 61,78 64,78 68,77 71,77 74,77 77,77 80,77 83,78',
  'ラ:39,21 40,22 42,23 44,23 46,23 48,23 50,23 52,23 54,22 55,22 57,22 59,22 61,21 63,21 65,21 67,20 69,20 71,20 73,20 75,20|26,42 32,44 39,43 46,42 53,41 60,40 67,39 73,38 80,37 83,42 80,49 77,55 73,61 69,66 65,72 60,76 55,81 49,85 43,89 37,92',
  'リ:35,18 36,20 37,22 37,24 37,26 37,29 37,31 37,33 37,35 37,37 37,39 37,41 37,43 37,45 37,47 37,50 37,52 37,54 37,56 37,58|71,15 73,19 73,24 73,28 73,33 73,38 73,42 73,47 73,51 73,56 73,60 72,65 71,69 69,74 67,78 65,82 62,85 59,88 55,91 52,94',
  'ル:34,32 36,35 36,38 36,41 35,44 35,47 35,50 34,53 33,56 33,59 32,62 31,65 30,68 28,71 27,73 26,76 24,79 22,81 21,84 19,86|57,20 59,25 59,31 59,37 59,43 59,49 59,55 59,60 59,66 59,72 59,78 59,84 64,82 69,79 74,75 78,71 82,67 86,62 91,58 95,54',
  'レ:34,20 37,26 37,33 37,40 37,47 37,54 37,61 37,67 37,74 37,81 39,86 46,83 52,80 58,76 63,72 69,68 74,64 79,59 85,54 89,50',
  'ロ:25,33 27,35 27,38 28,41 28,43 28,46 28,48 29,51 29,54 29,56 29,59 29,62 30,64 30,67 30,70 30,72 31,75 31,78 31,80 31,83|28,36 33,36 38,35 43,35 48,34 53,34 58,33 63,33 68,33 73,32 78,32 82,34 82,39 81,44 80,49 79,54 78,59 77,64 76,68 75,73|32,78 35,78 37,78 40,77 42,77 45,77 47,77 50,77 52,76 55,76 57,76 60,76 62,76 65,75 67,75 70,75 72,75 75,75 77,75 80,75',
  'ワ:25,24 26,25 27,27 27,28 28,30 28,32 28,34 28,36 28,38 28,39 29,41 29,43 29,45 29,47 29,49 29,50 30,52 30,54 30,56 30,58|28,26 35,26 43,26 50,25 58,24 65,24 72,23 80,22 86,25 85,32 83,40 81,47 78,54 74,60 70,66 65,72 60,77 54,82 48,87 42,91',
  'ヲ:30,25 32,26 35,27 38,27 40,27 43,27 45,26 48,26 50,26 53,25 55,25 58,25 60,24 63,24 65,24 68,23 70,23 73,23 76,23 78,22|29,47 31,48 33,48 36,48 38,48 40,48 43,47 45,47 47,47 49,46 52,46 54,46 56,46 59,45 61,45 63,45 65,44 68,44 70,44 72,43|78,23 79,27 78,32 77,36 75,40 73,44 72,48 69,52 67,56 65,59 62,63 60,67 57,70 54,73 51,77 48,80 45,83 41,85 38,88 34,91',
  'ン:26,25 28,25 29,26 30,26 31,27 31,28 32,28 33,29 34,30 35,30 36,31 37,32 38,33 38,34 39,34 40,35 40,36 41,37 42,38 42,39|29,84 32,85 36,83 39,81 42,79 46,77 49,75 52,73 55,71 58,68 61,66 64,63 67,61 70,58 73,56 75,53 78,50 81,48 83,45 86,42',
  'ガ:26,41 32,42 38,41 45,40 52,39 58,39 65,38 71,37 78,36 84,38 84,45 82,51 80,57 78,64 76,70 73,76 70,82 67,87 61,89 55,85|56,17 57,21 56,25 56,29 55,32 54,36 52,40 51,43 50,47 48,51 47,54 45,58 43,61 41,64 39,68 37,71 34,74 32,77 29,80 26,83|83,20 84,20 84,20 84,21 85,21 85,22 86,22 86,22 87,23 87,23 88,24 88,24 88,25 89,25 89,26 89,26 90,27 90,27 90,28 91,28|89,15 90,15 90,15 91,16 91,16 92,17 92,17 93,17 93,18 94,18 94,18 95,19 95,19 96,20 96,20 96,21 97,21 97,22 98,22 98,22',
  'ギ:27,40 30,41 33,41 36,41 38,40 41,39 44,38 47,37 50,37 52,36 55,35 58,35 61,34 64,33 66,32 69,32 72,31 75,30 78,30 81,30|20,66 23,67 27,66 31,65 34,64 38,63 42,62 45,61 49,60 53,59 56,58 60,57 64,56 67,56 71,55 75,54 79,53 82,52 86,52 90,52|49,17 52,20 53,24 53,28 54,32 55,36 55,40 56,44 56,48 57,52 58,56 58,60 59,65 59,69 60,73 60,77 61,81 61,85 62,89 62,93|82,15 82,16 83,16 83,16 84,17 84,17 85,18 85,18 86,19 86,19 86,20 87,20 87,21 88,21 88,22 88,22 89,23 89,23 89,24 90,24|88,10 89,10 89,11 90,11 90,11 91,12 91,12 91,13 92,13 92,14 93,14 93,14 93,15 94,15 94,16 95,16 95,17 95,17 96,18 96,18',
  'グ:50,20 50,21 50,23 49,25 49,27 48,28 47,30 46,31 45,33 44,34 43,36 42,38 41,39 40,41 39,42 38,43 37,45 36,46 35,48 33,49|51,29 57,28 63,27 69,25 74,24 80,24 79,30 76,35 73,40 70,46 67,51 64,56 60,60 56,65 53,69 48,74 44,78 40,82 35,86 31,89|84,14 84,14 85,14 85,15 86,15 86,15 87,16 87,16 87,17 88,17 88,18 89,18 89,18 89,19 90,19 90,20 91,20 91,21 91,21 92,22|90,9 91,9 91,9 92,10 92,10 93,10 93,11 94,11 94,11 95,12 95,12 96,13 96,13 96,13 97,14 97,14 98,15 98,15 98,16 99,16',
  'ゲ:41,18 41,20 41,22 40,24 39,27 38,29 37,31 36,33 35,35 34,37 33,39 32,40 31,42 30,44 28,46 27,48 26,50 24,52 23,53 21,55|38,38 41,38 43,38 46,38 49,37 51,37 54,36 57,36 60,35 62,35 65,34 68,34 70,33 73,33 76,32 79,32 81,31 84,31 87,31 90,31|64,39 65,42 64,45 64,48 63,51 62,54 61,57 60,59 59,62 58,65 56,68 55,71 53,73 52,76 50,78 48,81 46,83 44,85 42,87 40,89|84,14 84,14 85,15 85,15 86,15 86,16 87,16 87,17 88,17 88,18 88,18 89,19 89,19 90,20 90,20 91,21 91,21 91,22 92,22 92,23|90,9 91,9 91,10 92,10 92,10 93,11 93,11 94,12 94,12 95,12 95,13 95,13 96,14 96,14 97,15 97,15 98,16 98,16 98,17 99,17',
  'ゴ:30,35 35,37 40,36 45,35 50,35 55,34 60,33 65,32 70,32 75,31 80,31 83,34 82,39 81,44 80,49 78,54 77,59 77,64 76,69 75,74|28,77 30,78 33,79 36,78 38,78 41,78 44,77 46,77 49,77 52,76 55,76 57,76 60,76 63,75 65,75 68,75 71,75 74,75 76,75 79,76|85,16 85,16 86,16 86,17 87,17 87,17 88,18 88,18 88,19 89,19 89,20 90,20 90,20 90,21 91,21 91,22 92,22 92,23 92,23 92,24|91,10 91,11 92,11 92,11 93,12 93,12 94,12 94,13 95,13 95,14 96,14 96,14 97,15 97,15 98,16 98,16 98,17 99,17 99,18 99,18',
  'ザ:16,44 20,46 25,46 29,45 33,44 37,44 41,43 45,43 49,42 53,42 57,41 61,41 66,41 70,41 74,40 78,40 82,40 86,40 90,40 94,41|37,23 38,25 38,28 38,30 38,32 38,34 38,37 38,39 38,41 38,44 38,46 38,48 38,50 38,53 39,55 39,57 39,59 39,62 39,64 39,66|70,17 71,21 71,25 71,29 71,34 71,38 71,42 71,47 70,51 69,55 68,59 67,64 66,68 64,72 62,75 60,79 57,83 54,86 51,89 48,92|83,19 83,19 84,19 84,20 85,20 85,21 86,21 86,21 87,22 87,22 87,23 88,23 88,24 89,24 89,25 89,25 90,26 90,26 90,27 91,27|90,14 90,14 91,15 91,15 92,15 92,16 92,16 93,17 93,17 94,17 94,18 95,18 95,19 96,19 96,19 96,20 97,20 97,21 97,21 98,22',
  'ジ:40,20 41,20 41,20 42,21 43,21 43,21 44,22 45,22 45,23 46,23 47,23 47,24 48,24 48,25 49,25 49,26 50,27 50,27 51,28 51,28|26,43 27,43 27,43 28,43 29,44 30,44 30,45 31,45 32,45 32,46 33,46 34,47 34,47 35,48 35,48 36,49 37,49 37,50 38,50 38,51|33,85 37,86 41,85 44,83 47,81 51,79 54,77 57,75 60,72 63,70 66,67 69,64 72,62 75,59 77,56 80,53 82,50 85,47 87,44 90,41|78,19 79,19 80,20 80,20 81,20 81,21 81,21 82,22 82,22 83,23 83,23 84,24 84,24 84,25 85,25 85,26 86,26 86,27 86,27 87,28|85,14 86,15 86,15 87,15 87,16 88,16 88,16 89,17 89,17 90,18 90,18 90,18 91,19 91,19 92,20 92,20 92,21 93,21 93,22 94,22',
  'ズ:30,29 37,31 43,29 50,28 57,26 64,24 70,23 75,26 73,33 70,39 66,45 62,50 58,56 54,61 49,67 44,71 39,76 33,80 27,83 21,86|61,57 63,58 64,60 66,61 68,62 70,64 71,65 73,66 74,68 76,69 77,71 79,72 80,74 82,76 83,77 84,79 85,81 87,82 88,84 89,86|85,16 86,17 86,17 87,18 87,18 88,18 88,19 89,19 89,20 90,20 90,21 90,21 91,21 91,22 91,22 92,23 92,23 92,24 93,24 93,25|92,12 92,12 93,12 93,13 94,13 94,13 95,14 95,14 96,14 96,15 97,15 97,16 98,16 98,16 98,17 99,17 99,18 100,18 100,19 100,19',
  'ゼ:17,49 22,51 27,50 32,49 37,48 42,47 47,46 52,45 57,44 62,42 66,41 71,40 76,39 81,38 86,38 87,42 84,46 80,50 77,54 73,57|42,20 44,24 44,30 44,35 44,40 44,46 44,51 44,56 44,62 44,67 44,72 45,78 48,82 52,84 58,84 63,84 69,84 74,84 79,84 84,83|83,20 84,21 84,21 85,21 85,22 86,22 86,23 87,23 87,23 88,24 88,24 88,25 89,25 89,26 89,26 90,27 90,27 90,28 91,28 91,29|90,15 90,16 91,16 91,16 92,17 92,17 93,17 93,18 94,18 94,19 95,19 95,19 96,20 96,20 96,21 97,21 97,22 98,22 98,23 98,23',
  'ゾ:24,27 24,27 25,28 26,29 26,30 27,31 28,32 28,33 29,33 29,34 30,35 30,36 31,37 31,38 32,39 32,40 33,41 33,42 34,43 34,44|83,22 84,26 83,31 82,35 80,39 78,43 76,47 74,51 71,55 69,59 66,63 64,66 61,70 58,73 55,77 52,80 48,83 45,86 41,89 38,91|86,11 87,11 87,11 88,12 88,12 89,13 89,13 90,13 90,14 90,14 91,15 91,15 92,16 92,16 92,17 93,17 93,18 93,18 94,19 94,19|93,6 93,6 94,6 94,7 95,7 95,7 96,8 96,8 97,9 97,9 98,9 98,10 98,10 99,11 99,11 100,11 100,12 101,12 101,13 101,13',
  'ダ:49,20 49,22 49,24 48,26 47,28 46,30 45,31 44,33 43,35 42,37 41,39 40,40 39,42 38,44 36,45 35,47 34,49 32,50 31,52 30,53|50,30 56,30 62,29 68,27 74,26 79,26 79,32 76,37 74,43 71,48 68,53 65,59 61,64 57,68 53,73 49,77 44,81 39,85 34,88 29,91|43,46 44,46 45,47 46,47 47,48 48,49 49,49 50,50 51,51 52,52 52,52 53,53 54,54 54,55 55,56 56,57 56,58 57,59 58,60 58,61|84,14 84,15 85,15 85,15 86,16 86,16 87,17 87,17 88,17 88,18 88,18 89,19 89,19 90,20 90,20 91,21 91,21 91,22 92,22 92,23|90,9 91,10 91,10 92,10 92,11 93,11 93,11 94,12 94,12 95,13 95,13 95,14 96,14 96,14 97,15 97,15 98,16 98,16 98,17 99,17',
  'ヂ:70,15 69,17 68,19 66,21 64,22 62,23 59,24 57,25 55,26 53,27 51,28 49,29 46,29 44,30 42,31 40,32 37,32 35,33 33,33 30,34|18,52 22,53 26,53 30,52 34,52 38,51 42,51 46,51 50,50 54,50 58,49 62,49 66,49 70,48 74,48 78,48 82,48 86,48 90,48 93,49|55,31 56,34 57,37 57,41 57,44 57,48 57,52 57,55 56,59 56,62 56,66 55,69 54,73 52,76 51,79 49,82 47,85 45,88 43,91 40,93|80,26 80,26 81,26 81,27 82,27 82,28 83,28 83,28 84,29 84,29 85,30 85,30 85,31 86,31 86,32 87,32 87,33 87,33 88,34 88,34|87,21 87,21 88,22 88,22 89,22 89,23 90,23 90,24 91,24 91,24 91,25 92,25 92,26 93,26 93,26 93,27 94,27 94,28 95,28 95,29',
  'ヅ:22,31 22,31 22,32 23,33 23,33 24,34 24,35 24,35 25,36 25,37 25,38 25,38 26,39 26,40 26,41 26,41 27,42 27,43 27,44 27,44|46,23 46,24 47,24 48,25 48,26 49,26 49,27 50,28 50,29 50,29 51,30 51,31 51,32 52,33 52,34 52,34 52,35 53,36 53,37 53,38|85,28 85,32 84,36 82,40 80,43 78,47 76,51 74,55 72,58 70,62 67,65 64,68 62,71 59,74 55,77 52,80 49,82 45,84 42,86 38,88|86,15 87,15 87,15 88,16 88,16 89,17 89,17 90,18 90,18 90,19 91,19 91,20 92,20 92,21 92,21 93,22 93,22 93,23 94,23 94,24|93,10 93,10 94,10 94,11 95,11 95,12 96,12 96,12 96,13 97,13 97,14 98,14 98,15 98,15 99,16 99,16 99,17 100,17 100,18 100,18',
  'デ:36,22 38,22 41,23 43,23 45,23 47,22 49,22 51,22 53,22 55,21 57,21 60,21 62,20 64,20 66,20 68,20 70,19 72,19 74,19 76,19|20,44 24,45 28,45 31,44 35,44 39,43 43,43 46,42 50,42 54,41 58,41 62,40 65,40 69,39 73,39 77,39 81,39 84,39 88,39 92,39|58,43 59,46 59,49 59,52 58,54 57,57 56,60 55,63 54,65 53,68 52,71 50,73 49,75 47,78 45,80 43,82 41,84 39,86 37,88 34,90|84,17 85,17 85,18 86,18 86,18 87,19 87,19 88,20 88,20 89,21 89,21 89,22 90,22 90,23 91,23 91,24 91,24 92,25 92,25 92,26|91,12 92,13 92,13 93,13 93,14 93,14 94,14 94,15 95,15 95,16 96,16 96,16 97,17 97,17 97,18 98,18 98,19 99,19 99,20 99,20',
  'ド:44,16 46,20 46,24 46,28 46,32 46,36 46,40 46,44 46,48 46,52 46,56 46,60 46,64 46,69 46,73 46,77 46,81 46,85 46,89 46,93|49,43 51,44 52,44 54,45 55,46 57,46 58,47 60,48 61,49 62,50 64,51 65,52 66,53 67,54 68,56 70,57 71,58 72,59 73,61 74,62|67,27 67,27 68,27 68,28 69,28 69,29 70,29 70,29 71,30 71,30 71,31 72,31 72,32 73,32 73,33 73,33 74,34 74,34 74,35 75,35|73,22 74,22 74,22 75,23 75,23 76,24 76,24 77,24 77,25 78,25 78,25 79,26 79,26 80,27 80,27 80,28 81,28 81,29 81,29 82,30',
  'バ:39,37 39,39 39,41 38,43 37,45 36,47 35,50 34,52 33,54 32,56 30,57 29,59 28,61 26,63 25,65 23,67 22,68 20,70 19,72 17,73|66,36 67,38 69,39 71,41 73,42 74,44 76,45 78,47 79,49 81,50 82,52 84,54 85,56 87,58 88,60 89,62 90,64 91,66 92,68 94,70|81,21 82,21 82,22 83,22 83,22 84,23 84,23 84,24 85,24 85,25 86,25 86,26 86,26 87,26 87,27 88,27 88,28 88,28 89,29 89,30|88,16 88,16 89,17 89,17 90,17 90,18 91,18 91,18 92,19 92,19 92,20 93,20 93,21 94,21 94,21 95,22 95,22 95,23 96,23 96,24',
  'ビ:35,44 37,46 39,46 41,46 44,46 46,46 48,46 50,45 52,45 54,44 57,44 59,44 61,43 63,43 65,42 67,42 69,42 72,41 74,41 76,41|31,18 33,23 33,29 33,35 33,41 32,47 32,53 32,58 32,64 32,70 32,76 35,81 40,85 45,86 51,86 57,86 63,86 69,86 75,85 81,84|78,26 79,27 79,27 80,27 80,28 81,28 81,29 81,29 82,29 82,30 83,30 83,31 83,31 84,32 84,32 85,33 85,33 85,34 86,34 86,35|84,21 85,22 86,22 86,22 87,23 87,23 88,23 88,24 89,24 89,25 89,25 90,25 90,26 91,26 91,27 92,27 92,28 92,28 93,29 93,29',
  'ブ:24,30 31,32 39,31 46,29 54,28 61,27 68,26 76,25 82,27 82,34 78,40 74,47 70,53 66,59 61,65 56,71 51,76 45,80 38,84 32,88|86,16 86,16 87,16 87,17 88,17 88,18 89,18 89,19 90,19 90,20 90,20 91,21 91,21 91,22 92,22 92,23 92,23 93,24 93,24 93,25|92,10 93,11 93,11 94,12 94,12 95,12 95,13 95,13 96,14 96,14 97,15 97,15 98,16 98,16 98,17 99,17 99,18 99,18 100,19 100,19',
  'ベ:16,49 21,49 25,46 28,42 32,39 36,35 41,34 46,36 50,39 54,43 58,46 62,49 66,53 70,56 74,60 78,63 82,66 86,70 90,73 94,76|67,27 67,27 68,28 68,28 69,28 69,29 70,29 70,30 71,30 71,31 71,31 72,32 72,32 73,32 73,33 73,33 74,34 74,34 74,35 75,36|73,22 74,22 74,23 75,23 75,23 76,24 76,24 77,24 77,25 78,25 78,26 79,26 79,27 80,27 80,27 80,28 81,28 81,29 82,29 82,30',
  'ボ:23,40 26,41 29,42 33,42 36,41 40,41 43,40 47,40 50,40 54,40 57,39 61,39 64,39 67,38 71,38 74,38 78,38 81,38 85,38 88,38|54,17 55,21 55,26 55,30 55,34 55,39 55,43 55,47 55,52 55,56 55,60 55,65 55,69 55,73 55,78 55,82 54,86 52,90 49,89 45,86|27,59 27,61 27,62 27,63 27,64 27,66 27,67 27,68 27,69 27,70 26,72 26,73 26,74 25,75 25,76 24,77 23,78 23,79 22,80 21,81|74,53 75,54 76,55 77,56 78,57 79,59 80,60 81,61 82,62 83,63 84,65 85,66 86,67 87,69 88,70 88,72 89,73 89,75 90,76 90,78|73,18 73,18 74,18 74,19 75,19 75,19 75,20 76,20 76,21 77,21 77,22 78,22 78,22 78,23 79,23 79,24 79,24 80,25 80,25 80,26|79,13 80,13 80,13 81,14 81,14 82,14 82,15 83,15 83,15 84,16 84,16 84,17 85,17 85,17 86,18 86,18 87,19 87,19 87,20 88,20',
  'パ:39,37 39,39 39,41 38,43 37,45 36,47 35,50 34,52 33,54 32,56 30,57 29,59 28,61 26,63 25,65 23,67 22,68 20,70 19,72 17,73|66,36 67,38 69,39 71,41 73,42 74,44 76,45 78,47 79,49 81,50 82,52 84,54 85,56 87,58 88,60 89,62 90,64 91,66 92,68 94,70|86,30 84,30 82,29 80,27 79,25 79,22 80,20 81,18 83,17 85,16 87,16 90,17 91,18 93,20 93,22 93,25 92,27 90,29 88,30 86,30',
  'ピ:35,44 37,46 39,46 41,46 44,46 46,46 48,46 50,45 52,45 54,44 57,44 59,44 61,43 63,43 65,42 67,42 69,42 72,41 74,41 76,41|31,18 33,23 33,29 33,35 33,41 32,47 32,53 32,58 32,64 32,70 32,76 35,81 40,85 45,86 51,86 57,86 63,86 69,86 75,85 81,84|83,33 81,33 79,31 77,30 76,28 76,25 77,23 78,21 80,19 82,19 84,19 87,19 88,21 90,23 90,25 90,28 89,30 87,31 85,33 83,33',
  'プ:24,30 31,32 39,31 46,29 54,28 61,27 68,26 76,25 82,27 82,34 78,40 74,47 70,53 66,59 61,65 56,71 51,76 45,80 38,84 32,88|93,24 90,24 88,22 87,21 86,19 86,16 86,14 87,12 89,10 92,10 94,10 96,10 98,12 99,14 100,16 100,19 99,21 97,22 95,24 93,24',
  'ペ:16,49 21,50 25,46 28,43 32,39 36,35 41,34 46,36 50,39 54,42 58,46 62,49 66,53 70,56 74,59 78,63 82,66 86,69 90,73 94,76|73,36 70,36 68,35 67,33 66,31 66,28 66,26 68,24 69,23 72,22 74,22 76,23 78,24 79,26 80,28 80,31 79,33 77,35 75,36 73,36',
  'ポ:23,40 26,41 29,42 33,42 36,41 40,41 43,40 47,40 50,40 54,40 57,39 61,39 64,39 67,38 71,38 74,38 78,38 81,38 85,38 88,38|54,17 55,21 55,26 55,30 55,34 55,39 55,43 55,47 55,52 55,56 55,60 55,65 55,69 55,73 55,78 55,82 54,86 52,90 49,89 45,86|27,59 27,61 27,62 27,63 27,64 27,66 27,67 27,68 27,69 27,70 26,72 26,73 26,74 25,75 25,76 24,77 23,78 23,79 22,80 21,81|74,53 75,54 76,55 77,56 78,57 79,59 80,60 81,61 82,62 83,63 84,65 85,66 86,67 87,69 88,70 88,72 89,73 89,75 90,76 90,78|80,26 77,25 75,24 74,22 73,20 73,18 73,16 75,14 76,12 79,12 81,12 83,12 85,14 86,16 87,18 87,20 86,22 84,24 82,25 80,26',
  'ャ:25,56 29,58 33,57 36,56 40,56 44,55 48,54 52,53 55,52 59,51 63,50 67,49 71,48 75,47 78,48 79,51 77,55 74,58 72,61 69,64|41,36 43,38 44,41 45,44 45,47 46,50 47,53 47,56 48,59 49,62 49,66 50,69 51,72 52,75 52,78 53,81 54,84 54,87 55,90 56,93',
  'ュ:35,53 38,54 42,54 45,54 49,53 52,53 56,52 59,52 63,51 66,51 69,52 69,56 69,59 68,63 67,66 66,70 66,73 65,77 65,80 64,84|24,86 27,87 31,88 34,87 37,87 40,86 43,86 46,86 49,85 53,85 56,85 59,85 62,84 65,84 68,84 72,84 75,84 78,84 81,85 84,85',
  'ョ:34,51 37,52 42,52 46,51 50,51 54,50 59,50 63,49 67,49 71,48 75,50 75,54 75,58 75,62 74,67 74,71 74,75 73,79 73,84 73,88|34,69 35,70 37,70 39,70 42,70 44,70 46,70 48,70 50,69 52,69 54,69 56,69 58,69 60,68 62,68 64,68 66,68 68,68 70,68 72,68|29,90 31,91 34,91 36,91 39,91 41,91 44,90 47,90 49,90 52,90 54,90 57,89 59,89 62,89 64,89 67,89 69,89 72,89 74,89 77,89',
  'ッ:29,52 29,52 30,53 30,53 30,54 31,55 31,55 31,56 31,56 32,57 32,58 32,58 32,59 32,59 32,60 33,61 33,61 33,62 33,62 33,63|48,46 49,46 49,47 50,47 50,48 50,49 51,49 51,50 52,50 52,51 52,52 52,52 53,53 53,54 53,54 53,55 54,56 54,56 54,57 54,58|79,50 80,53 79,56 77,59 76,62 74,65 73,68 71,71 69,74 67,77 65,79 63,82 61,84 59,87 56,89 53,91 51,93 48,95 45,96 42,98',
  '一:11,54 15,55 20,55 25,54 29,54 34,54 38,53 43,53 47,52 52,52 56,52 61,51 65,51 70,50 74,50 79,50 83,50 88,50 92,50 97,50',
  '二:25,32 28,33 31,33 34,33 37,32 39,32 42,32 45,31 48,31 51,31 54,30 56,30 59,30 62,30 65,29 68,29 71,29 74,29 76,29 79,29|12,81 16,81 21,81 25,81 30,81 34,80 39,80 43,79 48,79 52,79 57,78 61,78 66,78 70,77 75,77 79,77 83,77 88,77 92,77 97,77',
  '三:28,24 31,24 34,24 37,24 40,23 43,23 46,23 49,23 52,22 55,22 58,22 61,21 64,21 67,21 70,21 73,20 76,20 79,20 82,20 85,20|29,55 31,56 34,56 37,55 40,55 43,55 45,55 48,54 51,54 54,54 56,54 59,53 62,53 65,53 67,53 70,52 73,52 76,52 78,52 81,53|13,88 17,89 22,89 26,88 31,88 35,88 39,88 44,87 48,87 53,87 57,86 61,86 66,86 70,85 75,85 79,85 83,85 88,84 92,85 97,85',
  '四:14,31 16,34 17,36 17,39 18,42 18,45 18,48 19,50 19,53 19,56 19,59 20,61 20,64 20,67 21,70 21,73 21,75 21,78 22,81 22,84|18,34 24,33 31,33 37,32 44,32 50,32 57,31 63,31 70,30 76,30 83,30 89,30 92,36 91,42 90,49 89,55 88,62 87,68 85,74 84,81|40,36 41,38 40,39 40,40 39,42 39,43 38,45 38,46 37,48 36,49 35,50 35,52 34,53 33,54 32,55 31,57 30,58 29,59 28,60 27,61|60,34 61,36 61,38 61,40 61,42 61,44 61,46 61,48 61,51 62,53 63,54 65,55 67,55 69,56 71,56 73,56 75,55 77,55 79,55 81,54|23,79 26,79 29,79 32,79 36,79 39,79 42,79 45,78 48,78 52,78 55,78 58,78 61,78 65,78 68,78 71,78 74,77 77,77 81,77 84,77',
  '五:32,23 34,24 37,24 40,23 42,23 45,23 48,22 50,22 53,22 55,22 58,21 61,21 63,21 66,21 69,20 71,20 74,20 76,20 79,20 82,20|56,25 56,29 56,32 55,36 54,39 53,42 52,46 51,49 49,52 48,56 47,59 46,63 45,66 44,69 43,73 41,76 40,79 39,83 38,86 36,89|26,55 30,56 35,56 39,55 44,55 49,54 53,54 58,54 62,53 67,53 72,52 76,52 78,56 77,60 76,65 74,69 73,74 72,78 71,83 70,87|11,90 16,91 20,91 25,91 30,90 34,90 39,90 44,89 48,89 53,89 57,89 62,88 67,88 71,88 76,88 80,87 85,87 90,87 94,87 99,88',
  '六:52,18 53,18 53,19 54,20 54,21 54,22 55,24 55,25 55,26 55,27 55,28 55,29 55,30 55,32 55,33 55,34 55,35 55,36 55,37 55,38|14,42 18,43 22,43 27,42 31,42 35,42 40,41 44,41 48,40 53,40 57,39 61,39 66,38 70,38 74,38 79,38 83,37 87,37 92,38 96,38|38,59 38,61 38,63 37,64 36,66 35,68 34,70 33,71 31,73 30,74 29,76 27,78 26,79 25,81 23,82 22,83 20,85 19,86 17,87 15,89|70,60 72,61 73,63 75,64 76,65 77,67 79,68 80,70 81,71 83,72 84,74 85,76 86,77 87,79 88,80 90,82 91,84 92,85 92,87 93,89',
  '七:16,52 20,52 24,52 28,51 32,51 36,50 40,50 44,49 48,48 52,48 56,47 60,47 65,46 69,45 73,45 77,44 81,44 85,44 89,44 93,44|43,20 45,25 45,31 45,36 45,42 45,47 45,53 45,58 45,64 45,69 45,75 45,80 47,85 53,87 58,88 64,88 69,88 75,88 80,87 85,86',
  '八:37,45 37,47 37,50 36,52 35,54 33,56 32,58 31,60 30,62 28,64 27,66 25,68 24,70 22,72 21,74 19,76 17,77 16,79 14,81 12,82|48,27 51,29 54,31 57,34 59,37 61,40 63,43 65,46 68,50 70,53 72,56 74,59 76,62 78,65 81,68 83,71 86,74 89,76 92,78 95,80',
  '九:42,14 43,18 43,23 43,27 43,32 43,36 42,41 42,45 41,49 40,54 39,58 37,62 36,66 34,70 31,74 29,77 25,80 22,83 19,86 15,88|14,46 21,45 29,43 37,41 44,40 52,38 60,36 67,37 66,45 64,52 63,60 61,68 60,76 60,84 64,90 72,92 80,92 88,92 95,89 98,82',
  '十:12,51 16,52 21,51 25,51 30,51 34,50 38,50 43,49 47,49 52,48 56,48 61,48 65,47 69,47 74,46 78,46 83,46 87,45 92,46 96,46|52,12 54,16 54,20 54,25 54,30 54,34 54,39 54,44 54,48 54,53 54,58 54,62 54,67 54,72 54,76 54,81 54,85 54,90 54,95 54,99',
  '百:16,20 20,21 24,21 28,20 32,20 36,20 40,19 44,19 48,18 52,18 56,18 60,17 64,17 68,17 72,16 76,16 80,16 84,16 88,16 92,16|52,22 52,23 52,24 52,25 52,26 51,27 51,28 50,29 50,30 49,31 49,32 48,33 48,34 47,35 46,36 46,37 45,38 45,39 44,39 43,40|31,43 32,45 33,48 33,51 33,54 33,56 33,59 33,62 33,65 33,67 33,70 33,73 33,76 33,79 33,81 34,84 34,87 34,90 34,92 34,95|34,45 39,44 44,44 49,43 54,42 59,42 64,41 69,41 74,40 77,43 77,48 77,54 77,59 77,64 77,69 77,74 77,79 76,84 76,89 76,94|34,67 36,67 38,67 41,66 43,66 45,66 47,66 49,65 52,65 54,65 56,65 58,65 60,64 62,64 65,64 67,64 69,64 71,64 73,63 76,63|35,93 37,93 39,93 41,92 43,92 45,92 48,92 50,92 52,92 54,91 56,91 58,91 60,91 62,91 64,91 67,91 69,91 71,91 73,91 75,90',
  '千:70,10 69,13 68,14 65,16 63,17 61,18 59,19 56,21 54,22 51,23 49,24 47,25 44,25 42,26 39,27 37,28 34,29 32,29 29,30 27,31|12,51 17,51 21,51 26,51 30,51 35,50 39,50 44,49 48,49 53,49 57,48 62,48 66,47 71,47 75,47 80,47 85,47 89,46 94,46 98,47|55,25 56,29 57,33 57,37 57,41 57,45 57,49 57,52 57,56 57,60 56,64 56,68 56,72 56,76 56,80 56,84 56,88 56,92 56,96 56,100',
  '円:22,20 23,23 23,27 23,31 23,35 23,39 23,43 23,47 23,51 23,55 23,59 23,62 23,66 23,70 23,74 23,78 23,82 23,86 23,90 23,94|24,22 32,21 40,20 47,19 55,18 63,17 71,16 78,16 86,17 87,24 87,32 87,40 87,48 87,55 87,63 87,71 87,79 87,87 84,93 78,88|52,21 53,22 54,24 54,26 54,28 54,30 54,31 54,33 54,35 54,37 54,39 54,41 54,43 54,44 54,46 54,48 54,50 54,52 54,54 54,56|25,60 28,59 31,59 34,59 37,58 41,58 44,58 47,57 50,57 53,57 57,57 60,56 63,56 66,56 69,56 72,55 76,55 79,55 82,55 85,54',
  '日:32,24 33,28 33,31 33,34 33,38 33,41 33,45 33,48 33,52 33,55 33,59 33,62 33,65 33,69 33,72 33,76 33,79 33,83 33,86 33,90|33,26 39,26 45,25 51,25 57,24 62,24 68,23 74,23 79,25 79,31 79,37 79,43 79,48 79,54 79,60 79,66 79,72 79,77 79,83 79,89|34,55 37,55 39,55 41,55 43,55 46,54 48,54 50,54 53,54 55,54 57,54 60,54 62,53 64,53 67,53 69,53 71,53 74,53 76,53 78,52|34,86 37,86 39,86 41,86 43,86 46,86 48,86 50,85 53,85 55,85 57,85 60,85 62,85 64,85 67,85 69,85 71,84 73,84 76,84 78,84',
  '月:34,16 36,20 36,24 36,29 36,33 36,37 36,41 36,45 36,50 36,54 36,58 36,62 35,66 35,71 34,75 33,79 31,83 30,87 27,90 25,94|36,19 43,18 50,17 56,16 63,15 70,14 75,17 75,24 75,30 75,37 75,44 75,51 75,57 75,64 75,71 75,77 75,84 74,91 71,95 66,90|37,38 39,38 41,37 43,37 45,37 47,37 49,36 51,36 52,36 54,36 56,35 58,35 60,35 62,35 64,34 66,34 68,34 70,34 72,34 74,34|37,58 39,58 41,58 43,58 45,57 47,57 48,57 50,57 52,56 54,56 56,56 58,56 60,55 62,55 64,55 66,55 68,55 69,55 71,54 73,54',
  '火:24,34 25,35 26,36 26,36 27,37 27,38 28,39 29,40 29,41 30,42 30,43 31,44 31,45 32,46 32,47 32,48 33,49 33,50 33,51 34,52|83,27 83,29 83,30 83,31 82,32 81,34 81,35 80,36 79,37 78,38 78,39 77,40 76,42 75,43 74,44 73,45 73,46 72,47 71,48 70,49|52,14 54,19 54,23 54,28 54,33 53,37 53,42 52,47 51,51 50,56 49,61 47,65 45,69 42,73 39,77 36,80 33,83 29,86 25,89 21,92|53,50 55,52 57,55 59,57 61,59 63,62 65,64 67,66 69,69 71,71 74,73 76,75 78,78 80,80 82,82 84,84 87,86 89,88 92,90 95,91',
  '水:53,15 54,19 55,24 55,28 55,33 55,38 55,42 55,47 55,51 55,56 55,61 54,65 54,70 54,74 54,79 54,84 54,88 52,92 48,90 45,86|18,46 21,46 25,45 28,44 31,43 35,42 38,40 41,40 42,44 41,47 40,50 38,53 36,56 34,59 32,62 30,65 27,68 25,70 22,73 19,75|81,28 81,29 80,30 79,31 78,32 76,33 75,34 74,35 73,36 71,37 70,38 69,39 67,40 66,40 64,41 63,42 62,42 60,43 59,44 57,44|57,46 59,48 60,50 62,52 64,54 65,55 67,57 69,59 70,61 72,63 74,64 76,66 78,68 80,69 82,71 84,72 86,74 88,75 90,76 92,77',
  '木:20,40 23,40 27,40 30,40 34,40 37,40 41,39 44,39 48,38 51,38 55,38 59,37 62,37 66,37 69,37 73,36 76,36 80,36 84,36 87,37|52,10 54,15 54,19 54,24 54,29 54,33 54,38 54,43 54,47 54,52 54,57 54,61 54,66 54,71 54,75 54,80 54,85 54,89 54,94 54,98|51,40 50,42 49,45 47,47 46,50 44,52 42,54 41,57 39,59 37,61 35,63 33,65 31,67 29,70 27,72 25,73 23,75 21,77 18,79 16,80|54,39 56,41 58,44 60,46 62,48 64,50 66,52 68,55 70,57 72,59 74,61 76,63 78,65 80,68 82,70 85,72 87,74 89,76 91,78 94,79',
  '金:52,12 52,15 50,18 49,21 47,24 45,26 44,29 42,32 40,34 38,37 36,39 34,41 32,44 29,46 27,48 25,50 22,53 20,54 17,56 14,58|52,18 55,20 57,22 59,24 61,26 63,28 66,30 68,32 70,34 72,36 74,38 76,40 79,42 81,44 83,46 85,47 87,49 90,51 92,53 95,54|34,47 36,47 38,47 40,47 42,47 43,47 45,47 47,47 49,46 51,46 53,46 55,46 57,45 58,45 60,45 62,45 64,45 66,44 68,44 70,45|30,65 33,65 35,65 37,65 40,65 42,65 44,64 47,64 49,64 51,64 54,64 56,63 58,63 61,63 63,63 66,63 68,63 70,62 73,62 75,63|51,49 52,51 52,53 52,56 52,58 52,60 52,63 52,65 52,67 52,70 52,72 52,74 53,77 53,79 53,81 53,84 53,86 53,88 53,91 53,93|31,75 32,75 32,76 33,76 33,77 34,78 34,78 35,79 35,79 36,80 36,81 36,81 37,82 37,83 38,83 38,84 38,85 39,85 39,86 40,87|73,72 73,73 73,74 73,75 72,76 72,76 71,77 71,78 70,79 70,79 69,80 68,81 68,82 67,82 66,83 66,84 65,84 64,85 64,85 63,86|18,95 22,95 26,95 30,95 33,95 37,94 41,94 44,94 48,94 52,93 55,93 59,93 63,93 67,93 70,92 74,92 78,92 81,92 85,92 89,93',
  '土:27,51 29,51 32,51 35,51 38,51 41,50 44,50 47,50 50,49 53,49 55,49 58,49 61,48 64,48 67,48 70,47 73,47 76,47 79,47 81,47|52,17 54,20 54,24 54,28 54,31 54,35 54,38 54,42 54,46 54,49 54,53 54,57 54,60 54,64 54,67 54,71 54,75 54,78 54,82 54,85|15,88 20,88 24,88 28,88 33,87 37,87 41,87 46,86 50,86 54,86 59,85 63,85 67,85 72,85 76,84 80,84 85,84 89,84 93,84 98,84',
  '人:54,20 55,24 54,28 53,32 51,36 50,40 48,44 47,48 45,52 43,55 41,59 39,63 36,66 34,69 32,73 29,76 26,79 23,82 20,85 16,87|46,54 48,56 51,58 53,61 55,63 58,65 60,67 62,69 65,71 67,73 70,75 72,77 74,78 77,80 79,82 82,84 84,86 87,88 90,89 93,90',
  '口:22,33 24,35 25,38 25,41 25,43 26,46 26,49 26,51 27,54 27,56 27,59 28,62 28,64 28,67 29,70 29,72 29,75 29,78 30,80 30,83|25,36 31,35 36,34 42,34 47,33 53,32 58,32 64,31 69,31 75,30 80,30 85,31 86,36 85,42 84,47 82,52 81,58 80,63 79,68 78,74|30,78 33,78 36,77 38,77 41,77 44,77 46,77 49,76 52,76 54,76 57,76 60,76 62,76 65,75 68,75 70,75 73,75 76,75 78,75 81,74',
  '目:30,19 31,23 32,26 32,30 32,34 32,38 32,42 32,46 32,50 32,54 32,58 32,62 32,66 32,70 32,73 32,77 32,81 32,85 32,89 32,93|33,21 39,21 45,20 51,19 58,19 64,18 70,17 77,17 79,22 79,29 79,35 79,41 79,48 79,54 79,60 79,67 79,73 79,79 79,86 79,92|33,44 35,43 38,43 40,43 43,43 45,42 47,42 50,42 52,42 54,41 57,41 59,41 62,41 64,41 66,40 69,40 71,40 73,40 76,40 78,40|33,66 35,66 38,66 40,65 42,65 45,65 47,65 49,65 52,64 54,64 56,64 59,64 61,64 64,63 66,63 68,63 71,63 73,63 75,63 78,63|33,90 35,90 38,90 40,90 42,90 45,90 47,90 49,89 52,89 54,89 57,89 59,89 61,89 64,89 66,88 68,88 71,88 73,88 75,88 78,88',
  '耳:20,20 24,21 27,20 31,20 34,20 38,19 41,19 45,18 49,18 52,18 56,17 59,17 63,16 66,16 70,16 73,15 77,15 80,15 84,15 88,16|37,22 38,25 38,27 38,29 38,32 38,34 38,37 38,39 38,42 38,44 38,47 38,49 38,52 38,54 38,56 38,59 38,61 38,64 38,66 38,69|40,36 41,35 43,35 45,35 46,35 48,34 50,34 51,34 53,34 55,34 56,34 58,33 60,33 62,33 63,33 65,33 67,33 68,32 70,32 72,32|39,51 41,51 43,51 44,51 46,51 48,50 49,50 51,50 53,50 55,50 56,50 58,49 60,49 61,49 63,49 65,49 66,49 68,48 70,48 72,48|17,71 20,73 23,72 27,71 30,71 33,70 37,70 40,69 43,68 47,68 50,67 53,67 57,66 60,65 63,65 66,64 70,64 73,63 76,62 80,62|71,18 73,22 73,26 73,30 73,34 73,38 73,43 73,47 73,51 73,55 73,59 73,63 73,67 73,71 73,75 73,79 73,83 73,88 73,92 73,96',
  '手:61,12 61,13 60,15 58,16 57,17 55,18 54,18 52,19 50,20 49,21 47,21 45,22 43,23 42,23 40,24 38,24 37,25 35,25 33,26 31,26|26,43 29,43 32,43 35,43 37,43 40,42 43,42 46,41 48,41 51,40 54,40 57,40 59,39 62,39 65,38 68,38 70,38 73,38 76,38 79,38|13,63 18,63 22,63 26,63 31,62 35,62 39,61 44,61 48,60 52,60 57,59 61,59 65,58 70,58 74,57 78,57 83,57 87,56 91,56 96,57|49,24 52,27 54,30 56,34 57,39 58,43 59,47 60,52 60,56 60,61 60,65 60,69 60,74 59,78 59,83 58,87 57,91 55,95 51,94 48,91',
  '足:30,19 31,20 31,21 32,22 32,24 32,25 33,26 33,27 33,29 34,30 34,31 34,33 35,34 35,35 35,37 36,38 36,39 36,40 36,42 37,43|32,20 35,19 38,19 42,18 45,18 48,17 52,17 55,16 58,16 62,15 65,15 69,15 72,14 75,16 75,19 75,23 74,26 73,29 72,32 71,36|37,41 39,41 41,40 43,40 45,40 47,40 49,40 51,39 53,39 54,39 56,39 58,38 60,38 62,38 64,38 66,37 68,37 70,37 72,37 74,37|53,41 54,43 54,45 54,47 54,49 54,51 54,53 54,55 54,57 54,59 54,61 54,63 54,65 54,67 54,69 54,71 54,73 54,75 54,77 54,78|56,59 57,59 58,59 59,59 60,59 62,58 63,58 64,58 65,58 66,58 67,58 68,57 70,57 71,57 72,57 73,57 74,56 75,56 77,56 78,56|36,55 37,57 36,59 36,61 35,63 34,65 33,67 33,69 32,71 31,73 30,75 29,77 28,79 26,80 25,82 24,84 23,86 21,87 20,89 18,90|33,71 36,72 40,73 43,74 46,76 49,77 52,78 55,80 58,81 61,83 64,84 67,86 70,87 73,89 76,90 79,91 82,92 85,93 88,94 92,94',
  '山:52,16 54,18 55,22 55,25 55,29 55,32 55,36 55,39 55,43 55,46 55,49 55,53 55,56 55,60 55,63 55,67 55,70 55,74 55,77 54,80|21,54 23,59 22,65 22,70 21,75 21,80 21,85 26,85 31,84 36,83 41,83 46,82 52,82 57,81 62,81 67,80 72,80 77,80 83,79 88,79|89,49 90,51 91,53 91,55 90,57 90,59 90,61 90,63 90,65 90,67 89,69 89,71 89,73 89,75 89,77 88,79 88,81 88,83 88,85 88,87',
  '川:27,26 28,29 28,32 28,35 28,38 28,41 28,45 28,48 28,51 27,54 27,57 26,60 26,64 25,67 24,70 23,73 22,76 21,79 19,81 17,84|54,24 55,26 55,29 55,32 55,34 55,37 55,40 55,43 55,45 55,48 55,51 55,54 55,56 55,59 55,62 55,65 55,68 55,70 55,73 55,76|86,16 87,19 87,24 87,28 87,32 87,36 87,40 87,44 87,49 87,53 87,57 87,61 87,65 87,70 87,74 87,78 87,82 87,86 87,90 87,95',
  '田:18,27 20,30 21,33 21,36 21,39 22,42 22,45 22,49 23,52 23,55 23,58 23,61 24,64 24,67 24,70 24,74 25,77 25,80 25,83 25,86|21,29 27,29 34,28 41,28 47,28 54,27 61,27 67,26 74,26 80,25 87,26 89,32 89,38 88,45 88,51 87,58 87,65 86,71 85,78 85,84|53,29 54,31 54,34 54,37 54,39 54,42 54,45 55,48 55,50 55,53 55,56 55,58 55,61 55,64 55,66 55,69 55,72 55,74 55,77 55,80|24,56 27,55 31,55 34,55 37,55 40,54 44,54 47,54 50,54 54,54 57,54 60,53 63,53 67,53 70,53 73,53 77,52 80,52 83,52 86,52|26,83 29,83 32,83 35,83 38,82 41,82 44,82 47,82 50,82 54,82 57,81 60,81 63,81 66,81 69,81 72,81 75,81 78,80 81,80 84,80',
  '大:19,48 23,49 26,49 30,48 33,48 36,47 40,47 43,46 47,46 50,45 54,45 57,44 60,44 64,44 67,43 71,43 74,43 78,42 81,42 84,43|50,18 50,22 50,27 50,31 50,36 49,40 48,45 48,49 46,53 45,57 43,62 42,66 40,70 37,74 35,77 32,81 29,84 25,87 22,89 18,92|50,46 52,49 54,51 56,54 58,57 60,59 63,62 65,65 67,67 69,70 71,73 74,75 76,78 78,80 80,83 83,85 85,88 88,90 91,92 94,93',
  '小:55,18 57,22 57,26 57,31 57,35 57,39 57,43 57,48 57,52 57,56 57,60 57,65 57,69 57,73 57,77 57,82 57,86 55,89 51,87 48,84|32,48 32,49 32,51 31,52 30,54 30,55 29,57 28,58 27,59 27,61 26,62 25,63 24,65 23,66 22,67 21,68 20,70 19,71 18,72 17,73|81,47 82,48 83,49 84,50 85,52 86,53 87,54 88,55 89,57 90,58 91,59 92,61 93,62 93,63 94,65 95,66 95,68 96,69 97,70 97,72',
  '中:20,37 21,38 22,40 22,42 22,43 23,45 23,47 23,49 24,50 24,52 24,54 25,56 25,57 25,59 26,61 26,63 26,64 26,66 27,68 27,70|23,40 28,39 33,38 38,38 43,37 47,37 52,36 57,36 62,35 67,35 72,34 77,34 81,33 86,33 89,36 88,41 87,46 86,50 84,55 83,60|28,65 31,65 34,64 37,64 40,64 43,64 46,63 49,63 52,63 55,63 59,62 62,62 65,62 68,62 71,61 74,61 77,61 80,61 83,61 86,60|52,12 55,16 55,20 55,25 55,30 55,34 55,39 55,44 55,48 55,53 55,58 55,62 55,67 55,72 55,76 55,81 55,86 55,90 55,95 54,100',
  '上:52,16 54,19 54,23 54,26 54,30 54,34 54,38 54,41 54,45 54,49 54,52 54,56 54,60 54,63 54,67 54,71 54,75 54,78 54,82 54,86|58,45 59,45 60,44 62,44 63,44 64,44 65,44 66,44 67,43 69,43 70,43 71,43 72,42 73,42 75,42 76,42 77,42 78,42 79,42 80,42|13,88 18,89 22,89 26,88 31,88 35,88 39,88 44,87 48,87 52,87 57,87 61,86 65,86 70,86 74,86 78,86 83,86 87,86 91,86 96,87',
  '下:13,22 18,23 22,23 26,23 30,22 35,22 39,22 43,21 48,21 52,20 56,20 61,20 65,19 69,19 74,19 78,19 82,19 87,19 91,19 95,20|53,23 54,27 55,30 55,34 55,38 54,42 54,45 54,49 54,53 54,57 54,60 54,64 54,68 54,72 54,75 54,79 54,83 54,87 54,90 54,94|68,37 69,38 70,38 71,39 71,40 72,40 73,41 74,42 75,43 75,43 76,44 77,45 78,46 78,47 79,48 80,48 80,49 81,50 81,51 82,52',
  '本:20,34 24,34 28,34 31,34 35,34 38,33 42,33 46,33 49,32 53,32 56,32 60,31 64,31 67,31 71,31 74,30 78,30 82,30 85,30 89,30|52,11 54,15 54,20 54,25 54,29 54,34 54,39 54,43 54,48 54,53 54,57 54,62 54,67 54,71 54,76 54,81 54,85 54,90 54,95 54,99|52,34 51,36 49,39 48,42 46,44 45,47 43,49 41,52 39,54 37,56 35,58 33,61 30,63 28,65 26,67 23,69 21,70 18,72 16,74 13,76|55,36 57,38 59,40 61,42 63,44 65,46 67,48 69,50 71,52 73,54 76,56 78,58 80,60 82,62 84,64 86,66 89,68 91,69 93,71 96,72|34,74 36,74 38,75 40,74 42,74 44,74 46,74 48,74 50,74 52,73 55,73 57,73 59,73 61,72 63,72 65,72 67,72 69,71 71,71 73,72',
  '学:30,17 30,18 30,18 31,19 31,19 32,20 32,20 33,21 33,21 34,22 34,22 34,23 35,23 35,24 36,24 36,25 36,25 37,26 37,26 37,27|49,12 49,13 50,13 50,14 50,14 51,15 51,15 51,16 52,17 52,17 52,18 52,18 53,19 53,20 53,20 54,21 54,22 54,22 54,23 54,24|75,11 75,12 75,13 75,14 75,14 74,15 74,16 74,17 73,17 73,18 72,19 72,20 71,20 71,21 70,22 70,22 69,23 69,24 68,24 68,25|21,34 21,35 21,36 21,36 21,37 21,38 21,39 20,40 20,41 20,42 20,42 20,43 20,44 19,45 19,46 19,47 18,48 18,48 18,49 18,50|24,36 27,36 31,36 35,35 39,35 43,34 47,34 51,33 55,33 59,32 63,32 67,32 71,31 75,31 79,31 83,31 87,31 89,34 86,37 84,40|37,46 40,47 42,46 44,46 47,45 49,45 51,44 53,44 56,43 58,43 60,43 63,42 65,43 63,45 62,47 60,48 58,50 56,52 55,53 53,55|51,56 52,58 53,61 53,64 54,66 55,69 55,72 55,74 55,77 55,80 55,83 55,85 54,88 54,91 53,93 51,96 49,97 46,96 44,94 43,92|16,68 20,69 24,69 28,68 31,68 35,67 39,67 43,66 47,66 51,65 55,65 59,64 63,64 67,64 71,63 75,63 79,63 83,63 87,63 91,64',
  '校:12,41 13,41 15,41 16,41 18,41 20,41 21,40 23,40 25,40 26,39 28,39 29,39 31,38 33,38 34,38 36,38 37,37 39,37 41,37 42,37|29,17 31,21 31,25 31,29 31,33 31,37 31,41 31,45 31,49 31,53 31,57 31,61 31,65 31,69 31,74 31,78 31,82 31,86 31,90 30,94|30,41 30,42 29,44 29,46 28,47 27,49 27,51 26,52 25,54 24,55 23,57 23,58 22,60 21,61 20,63 19,64 18,66 17,67 16,69 15,70|34,51 34,52 35,52 35,52 36,53 36,53 36,53 37,54 37,54 38,54 38,55 38,55 39,56 39,56 39,57 40,57 40,58 40,58 41,59 41,59|66,16 67,16 67,17 68,17 68,18 68,19 68,20 68,20 68,21 68,22 68,23 68,23 68,24 68,25 68,26 68,26 68,27 68,28 68,29 68,30|48,32 50,32 53,32 55,32 57,32 60,31 62,31 64,31 67,30 69,30 71,30 74,30 76,29 78,29 80,29 83,29 85,29 87,28 90,28 92,29|59,39 59,40 59,41 59,42 59,42 58,43 58,44 57,45 57,45 56,46 56,47 55,47 55,48 54,49 53,49 53,50 52,51 51,51 51,52 50,52|79,38 80,39 81,40 81,40 82,41 83,41 83,42 84,43 84,43 85,44 86,45 86,45 87,46 87,47 88,47 88,48 89,49 89,49 90,50 90,51|79,49 79,52 78,55 77,57 75,60 74,63 72,65 70,67 68,70 66,72 65,74 63,77 60,79 58,81 56,83 54,85 51,86 49,88 47,90 44,91|56,56 58,57 60,59 62,61 65,63 66,65 68,67 70,69 72,71 74,73 76,75 78,77 80,79 82,81 84,83 86,85 88,87 91,89 93,90 96,91',
  '先:38,21 38,22 37,24 37,25 36,27 36,28 35,29 34,31 34,32 33,33 32,34 32,36 31,37 30,38 29,39 28,41 27,42 26,43 25,44 24,45|38,32 40,32 42,32 44,32 46,32 48,31 50,31 52,31 54,31 56,31 58,30 60,30 62,30 64,30 66,30 68,29 70,29 72,29 74,29 76,29|53,12 54,14 55,16 55,18 55,20 55,22 55,24 55,26 55,28 55,30 55,32 55,34 55,36 55,38 55,40 55,42 55,44 55,46 55,48 55,50|16,53 20,54 24,54 28,53 32,53 36,53 41,52 45,52 49,52 53,51 57,51 61,51 65,50 69,50 74,50 78,49 82,49 86,49 90,49 94,50|45,56 45,58 45,61 44,63 43,66 42,68 41,71 40,73 39,75 37,77 36,80 35,82 33,84 31,86 30,88 28,90 26,92 24,93 22,95 20,96|60,54 62,57 62,62 62,66 62,70 62,74 62,78 62,82 62,86 62,91 64,94 68,96 72,96 76,97 80,96 84,96 88,96 92,93 93,89 93,85',
  '生:31,26 32,28 31,29 31,31 30,32 29,34 29,36 28,37 27,39 27,40 26,42 25,43 24,45 23,46 22,47 21,49 20,50 19,51 17,53 16,54|31,41 34,41 36,41 39,40 41,40 44,40 46,39 49,39 52,38 54,38 57,37 59,37 62,37 64,36 67,36 69,35 72,35 74,34 77,34 80,34|52,13 54,16 54,20 54,24 54,28 54,32 54,36 54,40 54,44 54,48 54,52 54,56 54,60 54,64 54,68 54,72 54,76 54,80 54,84 54,88|29,64 32,64 35,64 37,64 40,64 43,63 45,63 48,63 51,62 53,62 56,62 59,61 61,61 64,61 67,61 69,60 72,60 75,60 77,59 80,60|16,90 20,91 24,91 28,91 32,90 36,90 40,90 44,89 48,89 53,88 57,88 61,88 65,87 69,87 73,86 77,86 81,86 85,86 89,86 93,86',
  '年:40,12 40,13 40,15 39,16 38,18 38,19 37,21 36,22 35,23 34,24 33,26 32,27 31,28 30,29 29,30 28,32 27,33 26,34 24,35 23,36|39,24 41,24 44,24 46,24 48,23 51,23 53,23 55,22 58,22 60,22 62,21 65,21 67,21 69,21 72,20 74,20 76,20 79,20 81,20 83,20|30,44 33,44 35,44 38,44 41,43 43,43 46,43 49,42 51,42 54,42 57,42 59,41 62,41 65,41 68,40 70,40 73,40 76,40 78,40 81,40|34,44 34,45 35,47 35,48 35,49 35,50 35,51 35,52 35,54 35,55 35,56 35,57 35,58 35,59 35,60 35,62 35,63 35,64 35,65 35,66|14,68 18,68 22,68 27,68 31,67 35,67 39,66 44,66 48,65 52,65 57,65 61,64 65,64 69,64 74,63 78,63 82,63 86,63 91,63 95,63|57,25 58,29 58,33 58,37 58,40 58,44 58,48 58,52 58,56 58,60 58,64 58,68 58,71 58,75 58,79 58,83 58,87 58,91 58,95 58,98',
  '今:49,14 49,17 48,21 47,23 45,26 43,29 41,32 40,35 38,37 35,40 33,42 31,45 29,47 27,49 24,51 22,54 19,56 17,58 14,60 11,62|51,19 53,21 55,24 57,26 60,28 62,31 64,33 67,35 69,37 72,39 74,42 76,44 79,46 81,48 84,50 86,52 89,54 91,56 94,58 97,58|39,50 41,50 42,51 43,50 44,50 46,50 47,50 48,50 50,50 51,49 52,49 54,49 55,49 56,49 57,48 59,48 60,48 61,48 63,48 64,48|33,68 37,68 41,68 44,67 48,67 52,66 55,65 59,65 62,64 66,63 69,65 68,69 66,72 64,75 62,79 61,82 59,85 57,88 55,91 53,94',
  '前:34,14 34,15 35,15 35,16 36,17 37,17 37,18 38,18 38,19 39,19 39,20 40,21 40,21 41,22 41,23 42,23 42,24 42,25 43,25 43,26|73,12 73,13 73,14 72,15 72,16 71,16 71,17 70,18 70,19 69,19 69,20 68,21 68,22 67,22 67,23 66,24 65,24 65,25 64,26 64,26|13,33 18,34 22,34 26,34 31,33 35,33 39,33 44,32 48,32 52,32 56,31 61,31 65,31 69,30 74,30 78,30 82,30 87,29 91,29 95,30|25,45 26,48 26,50 26,53 26,56 26,59 26,61 26,64 26,67 26,69 26,72 26,75 26,77 26,80 26,83 26,85 26,88 26,91 26,94 26,96|27,47 31,46 35,45 39,45 43,44 47,45 48,48 48,52 48,57 48,61 48,65 48,69 48,73 48,77 48,81 48,85 48,89 47,93 45,95 42,92|28,60 29,60 30,60 31,60 32,59 33,59 34,59 34,59 35,59 36,59 37,59 38,59 39,58 40,58 41,58 42,58 43,58 44,58 45,58 46,58|28,73 29,73 30,73 30,73 31,73 32,73 33,73 34,73 35,73 36,72 37,72 38,72 39,72 40,72 41,72 42,72 43,72 44,72 45,72 46,72|62,48 63,49 64,50 64,51 64,53 64,54 64,56 64,57 64,59 64,60 64,62 64,63 64,65 64,66 64,68 64,69 64,70 64,72 64,73 64,75|79,39 81,42 81,46 81,49 81,53 81,56 81,59 81,63 81,66 81,70 81,73 81,77 81,80 81,84 81,87 81,90 81,94 79,96 76,94 73,92',
  '後:34,18 34,20 34,21 33,22 32,23 31,24 30,25 29,25 28,26 28,27 27,28 26,29 25,30 24,30 23,31 22,32 21,33 19,33 18,34 17,35|39,37 39,38 38,40 37,42 36,43 34,45 33,46 32,48 31,49 29,50 28,52 27,53 25,54 24,56 23,57 21,58 20,60 18,61 17,62 15,63|28,54 30,56 30,59 30,61 30,63 30,65 30,68 30,70 30,72 30,74 30,77 30,79 30,81 30,84 30,86 30,88 30,90 30,93 30,95 30,97|61,13 61,14 61,16 60,18 59,19 58,21 57,22 56,23 55,25 54,26 52,27 51,29 50,30 51,32 52,32 54,33 55,34 57,35 58,36 60,37|76,20 75,24 72,27 69,30 67,32 64,35 61,38 58,41 55,44 52,46 49,49 51,50 55,49 59,48 63,47 67,46 71,45 75,45 79,44 82,43|78,36 79,37 79,37 80,38 81,38 81,39 82,40 82,40 83,41 84,41 84,42 85,43 85,44 86,44 86,45 87,46 87,46 88,47 88,48 88,49|58,53 58,55 57,56 57,58 56,59 55,60 55,62 54,63 53,64 52,66 51,67 50,68 49,69 48,71 47,72 46,73 45,74 44,75 43,76 42,77|59,60 63,60 67,59 71,58 75,58 79,58 78,61 77,65 75,68 72,71 70,74 68,77 65,80 62,83 59,86 56,88 53,90 50,93 46,95 43,96|55,68 57,69 59,70 61,72 63,73 65,75 67,76 69,78 71,80 73,81 75,83 77,85 79,86 81,88 83,89 85,91 87,92 89,94 91,95 94,96',
  '午:38,9 38,11 37,13 36,15 35,16 34,18 33,20 32,21 31,23 30,24 29,26 28,28 27,29 25,30 24,32 23,33 22,35 20,36 19,38 18,39|32,27 35,27 37,27 39,27 42,27 44,26 46,26 49,26 51,26 53,25 56,25 58,24 60,24 63,24 65,23 68,23 70,23 72,22 75,22 77,22|14,55 18,55 22,55 27,55 31,54 35,54 40,53 44,53 48,52 53,52 57,51 61,51 65,51 70,50 74,50 78,49 83,49 87,49 91,49 96,49|53,28 55,31 55,35 55,39 55,43 55,47 55,50 55,54 55,58 55,62 55,65 55,69 55,73 55,77 55,81 55,84 55,88 55,92 55,96 55,99',
  '時:16,30 17,32 17,35 17,37 17,40 17,42 17,45 17,47 17,50 17,52 17,55 17,57 17,60 17,63 17,65 17,68 17,70 17,73 17,75 17,78|18,31 21,30 25,30 28,29 32,29 35,28 38,30 38,34 38,37 38,41 38,44 38,48 38,52 38,55 38,59 38,62 38,66 38,69 38,73 38,76|19,52 20,52 21,52 22,52 23,51 24,51 24,51 25,51 26,51 27,51 28,51 29,50 30,50 31,50 32,50 33,50 34,50 35,50 36,50 37,50|18,75 19,74 20,74 21,74 22,74 23,74 24,74 25,73 26,73 27,73 28,73 29,73 30,73 31,73 32,72 33,72 34,72 35,72 36,72 37,72|51,29 53,29 55,29 57,29 59,29 61,29 63,28 65,28 66,28 68,28 70,27 72,27 74,27 76,27 78,27 80,26 81,26 83,26 85,26 87,26|68,11 69,13 69,14 69,16 69,18 69,19 69,21 69,23 69,24 69,26 69,28 69,29 69,31 69,33 69,34 69,36 69,38 69,39 69,41 69,43|45,45 48,46 51,46 53,46 56,45 59,45 61,45 64,44 66,44 69,44 72,43 74,43 77,43 80,43 82,42 85,42 88,42 90,42 93,42 96,42|46,61 49,61 51,61 54,61 57,61 59,61 62,60 64,60 67,60 70,60 72,59 75,59 78,59 80,58 83,58 86,58 88,58 91,58 94,58 96,58|78,46 79,49 80,52 80,55 80,58 80,61 80,64 80,67 80,70 80,73 80,76 80,79 80,82 80,85 80,88 80,91 79,94 76,94 74,92 72,90|57,70 57,71 58,71 58,71 59,72 59,72 60,73 60,73 60,74 61,74 61,75 62,75 62,76 62,76 63,77 63,77 63,78 64,78 64,79 64,80',
  '間:19,15 20,19 20,24 20,28 20,32 20,36 20,41 20,45 20,49 20,53 20,58 20,62 20,66 20,71 20,75 20,79 20,83 20,88 20,92 20,96|21,17 24,17 26,16 29,16 31,15 34,15 36,15 39,14 41,14 44,14 44,17 44,19 44,22 44,24 44,27 44,29 44,32 44,34 44,37 43,39|21,27 22,27 23,27 24,27 26,27 27,27 28,26 29,26 30,26 31,26 32,26 34,26 35,26 36,25 37,25 38,25 39,25 41,25 42,25 43,25|21,39 22,39 23,39 24,39 25,38 27,38 28,38 29,38 30,38 31,38 32,37 33,37 34,37 36,37 37,37 38,37 39,37 40,37 41,36 42,36|63,13 64,14 64,15 65,17 65,18 65,20 65,21 65,22 65,24 64,25 64,26 64,28 64,29 64,30 64,32 64,33 64,34 64,36 64,37 65,39|65,15 72,14 78,13 84,12 90,12 91,18 90,25 90,31 90,37 90,44 90,50 90,56 90,62 90,69 90,75 90,81 90,87 90,94 87,97 83,93|66,25 67,25 68,25 69,24 71,24 72,24 73,24 74,24 75,24 77,24 78,24 79,24 80,23 82,23 83,23 84,23 85,23 87,23 88,23 89,23|65,36 66,36 68,36 69,36 70,36 71,36 73,36 74,35 75,35 76,35 78,35 79,35 80,35 81,35 83,35 84,35 85,35 86,34 87,34 89,34|41,51 41,53 42,54 42,56 42,58 42,60 42,62 42,64 42,66 42,67 42,69 42,71 42,73 42,75 42,77 42,79 42,80 42,82 42,84 42,86|42,52 45,52 48,52 51,51 54,51 58,51 61,50 64,50 66,52 66,55 66,58 66,61 66,64 66,67 66,70 66,73 66,76 66,79 66,82 66,85|43,67 44,66 45,66 46,66 47,66 48,66 50,66 51,66 52,66 53,66 54,65 55,65 56,65 58,65 59,65 60,65 61,65 62,65 63,65 65,65|42,83 43,83 45,83 46,83 47,82 48,82 49,82 50,82 52,82 53,82 54,82 55,82 56,82 57,81 59,81 60,81 61,81 62,81 63,81 65,81',
  '分:41,19 41,22 40,24 39,26 37,27 36,29 35,31 33,33 32,35 30,36 29,38 27,40 25,41 24,43 22,44 20,46 18,47 17,48 15,50 13,51|55,14 57,14 60,16 62,17 64,19 66,21 68,23 70,25 71,27 73,29 75,31 77,33 79,35 81,37 83,39 85,40 87,42 89,43 92,44 94,45|29,55 35,56 40,55 45,54 50,53 56,52 61,52 66,51 72,50 76,52 75,58 74,63 73,68 71,73 70,78 68,84 66,88 63,93 59,94 55,90|49,57 49,60 48,62 47,64 46,66 45,68 44,70 43,72 41,74 40,75 38,77 37,79 35,81 33,82 32,84 30,85 28,87 26,88 24,89 22,91',
  '来:26,28 28,29 31,29 34,28 37,28 40,28 43,28 46,27 49,27 52,27 55,26 58,26 61,26 63,26 66,25 69,25 72,25 75,25 78,25 81,25|30,38 31,38 31,39 32,39 32,40 33,40 33,41 34,41 34,42 35,42 35,43 35,44 36,44 36,45 37,45 37,46 37,47 38,47 38,48 38,49|75,33 75,34 74,35 74,36 74,36 73,37 73,38 72,39 72,40 71,40 71,41 70,42 70,42 69,43 68,44 68,44 67,45 66,46 66,46 65,47|17,57 21,58 24,58 28,57 32,57 36,57 40,56 44,56 48,56 52,55 56,55 60,55 64,54 68,54 72,54 76,54 80,53 84,53 88,53 92,54|52,11 54,15 54,19 54,24 54,29 54,33 54,38 54,43 54,47 54,52 54,57 54,61 54,66 54,71 54,75 54,80 54,85 54,89 54,94 54,99|50,56 49,59 48,61 46,63 45,65 43,67 42,69 40,71 38,73 36,75 35,77 33,79 31,80 29,82 27,84 25,85 22,87 20,88 18,89 16,90|55,56 57,58 59,60 61,62 63,64 65,65 67,67 69,69 71,71 73,73 75,74 77,76 79,78 81,80 83,81 85,83 87,84 90,86 92,87 95,88',
  '行:32,12 32,13 31,15 31,16 30,16 29,17 27,18 26,19 25,20 24,21 23,22 22,22 21,23 20,24 18,25 17,25 16,26 15,27 14,27 12,28|36,32 36,34 36,36 34,38 33,40 32,41 31,43 29,45 28,46 27,48 25,50 24,51 22,53 21,54 19,56 18,57 16,59 14,60 13,61 11,63|26,52 27,54 27,56 27,58 27,61 27,63 27,65 27,68 27,70 27,72 27,74 27,77 27,79 27,81 27,84 27,86 27,88 27,91 27,93 27,95|50,18 52,19 54,19 56,19 58,19 60,18 61,18 63,18 65,18 67,17 69,17 71,17 72,17 74,16 76,16 78,16 80,16 82,16 83,16 85,16|43,41 46,42 49,42 51,41 54,41 57,41 60,40 63,40 65,40 68,39 71,39 74,38 77,38 79,38 82,37 85,37 88,37 90,36 93,36 96,37|72,41 73,44 73,47 73,51 73,54 73,57 73,61 73,64 73,67 73,70 73,74 73,77 73,80 73,84 73,87 73,90 72,93 69,93 67,91 64,88',
  '見:32,15 34,18 34,20 34,23 34,25 34,28 34,31 34,33 34,36 34,38 34,41 34,43 34,46 34,48 34,51 34,54 34,56 34,59 34,61 34,64|35,17 39,17 43,16 47,16 52,15 56,15 60,14 65,14 69,14 70,18 70,22 70,26 70,31 70,35 70,39 70,44 70,48 70,52 70,57 70,61|35,31 37,31 38,31 40,31 42,30 44,30 46,30 47,30 49,30 51,29 53,29 54,29 56,29 58,29 60,28 62,28 63,28 65,28 67,28 69,28|35,45 37,44 38,44 40,44 42,44 44,44 46,44 47,43 49,43 51,43 53,43 54,43 56,43 58,42 60,42 61,42 63,42 65,42 67,42 69,42|35,60 36,60 38,59 40,59 42,59 44,59 45,59 47,59 49,58 51,58 52,58 54,58 56,58 58,58 60,58 61,57 63,57 65,57 67,57 68,57|42,67 42,69 41,71 40,73 39,75 38,77 36,79 35,81 33,83 32,85 30,86 28,88 27,90 25,91 23,92 21,94 19,95 17,96 15,98 13,99|54,61 56,65 56,69 56,73 56,77 56,81 56,85 56,89 58,93 61,95 65,95 69,95 73,96 77,96 81,95 85,95 89,95 92,93 94,89 94,85',
  '食:53,10 52,13 51,16 49,19 47,21 45,23 44,26 42,28 40,30 38,33 35,35 33,37 31,39 29,41 26,43 24,45 22,47 19,48 17,50 14,52|53,16 55,18 57,20 59,21 61,23 63,25 65,26 68,28 70,29 72,31 74,33 76,34 79,36 81,37 83,39 85,40 87,42 90,43 92,44 95,44|52,29 53,30 53,30 53,30 53,31 54,31 54,32 54,32 54,33 54,33 54,34 54,34 54,35 54,35 54,36 54,36 54,37 54,37 54,38 54,38|38,40 41,41 44,41 47,40 50,40 52,40 55,39 58,39 61,38 64,38 67,38 68,41 68,44 68,47 67,50 67,53 67,56 67,59 66,61 66,64|41,52 42,52 43,52 45,51 46,51 47,51 49,51 50,51 51,51 53,51 54,51 55,50 57,50 58,50 59,50 61,50 62,50 63,50 65,50 66,50|41,64 42,64 43,64 45,64 46,63 47,63 48,63 50,63 51,63 52,63 54,63 55,63 56,63 58,62 59,62 60,62 61,62 63,62 64,62 65,62|38,40 40,44 40,48 40,51 40,55 40,59 40,63 40,67 40,71 40,74 40,78 40,82 40,86 40,90 40,93 42,95 46,93 49,91 52,88 55,86|74,64 74,65 74,65 74,66 74,67 73,68 73,68 72,69 72,69 71,70 71,70 70,71 70,71 69,72 69,72 68,73 68,73 67,74 67,74 66,75|52,71 54,72 56,73 58,74 60,76 62,77 63,79 65,80 67,82 69,83 71,85 73,86 75,88 76,89 78,91 80,92 82,93 84,95 86,95 88,96',
  '飲:32,14 32,17 31,18 30,20 29,22 28,24 27,26 26,27 25,29 24,31 23,32 22,34 20,35 19,37 18,39 16,40 15,41 13,43 12,44 10,45|34,20 34,20 35,20 36,21 37,21 38,22 39,22 40,23 41,23 41,24 42,24 43,25 44,25 44,26 45,27 46,27 47,28 47,29 48,29 48,30|33,32 33,33 33,33 34,34 34,34 34,35 34,36 34,36 34,37 34,38 34,38 34,39 34,39 34,40 34,41 34,41 34,42 34,43 34,43 34,44|20,46 22,47 25,46 27,46 30,45 32,45 35,44 37,44 40,44 42,43 44,45 43,48 43,50 43,53 42,55 42,58 42,60 41,63 41,65 40,68|23,58 24,57 25,57 26,57 27,57 28,57 29,56 30,56 30,56 31,56 32,56 33,56 34,55 35,55 36,55 37,55 38,55 39,55 40,55 41,54|22,69 23,69 24,69 25,68 26,68 27,68 28,68 29,68 30,68 31,68 31,67 32,67 33,67 34,67 35,67 36,67 37,67 38,67 39,66 40,66|20,47 21,50 21,54 21,57 21,61 21,64 21,67 21,71 21,74 21,78 21,81 21,85 21,88 21,92 24,92 27,90 30,88 33,86 36,84 38,82|37,74 38,75 38,75 38,76 39,77 39,77 39,78 40,78 40,79 40,80 40,80 41,81 41,81 41,82 41,83 42,83 42,84 42,85 42,85 42,86|62,14 62,16 62,18 61,20 61,22 60,24 60,26 59,28 58,30 58,32 57,34 56,35 56,37 55,39 54,41 53,43 52,44 51,46 50,48 49,50|58,38 61,38 63,38 65,37 67,36 70,36 72,35 74,35 77,34 79,34 81,33 83,32 86,32 88,32 89,34 88,36 87,38 86,40 84,42 82,43|65,48 66,50 65,53 65,56 64,59 64,62 63,65 62,67 61,70 60,73 59,76 57,78 56,81 54,83 53,86 51,88 49,90 47,92 45,94 42,96|65,60 67,63 68,65 69,67 71,69 72,71 74,73 75,74 77,76 78,78 80,80 81,82 83,84 84,86 86,88 87,89 89,91 91,93 93,94 95,96',
  '白:55,13 55,15 55,16 54,18 53,20 52,21 51,23 50,24 49,25 48,27 47,28 46,30 45,31 44,32 43,34 42,35 40,36 39,38 38,39 37,40|26,40 27,43 27,46 27,49 27,52 27,55 27,58 28,61 28,65 28,68 28,71 28,74 28,77 28,80 28,83 28,86 28,89 28,92 29,95 29,98|28,44 34,43 40,43 46,42 52,41 58,41 64,40 70,39 76,39 82,39 85,43 85,49 84,55 84,61 83,67 83,73 83,79 82,85 82,91 81,97|29,67 32,67 35,67 38,67 40,66 43,66 46,66 49,66 52,65 54,65 57,65 60,65 63,65 66,64 68,64 71,64 74,64 77,64 80,63 83,63|30,94 32,94 35,94 38,94 40,94 43,94 46,93 48,93 51,93 54,93 56,93 59,93 62,92 64,92 67,92 70,92 72,92 75,92 78,92 80,91',
  '赤:30,29 33,30 35,30 38,30 40,29 42,29 45,29 47,28 50,28 52,27 55,27 57,27 60,26 62,26 65,26 67,25 69,25 72,25 74,25 77,25|52,12 53,14 54,15 54,17 54,19 54,20 54,22 54,24 54,25 54,27 54,29 54,30 54,32 54,34 54,35 54,37 54,39 54,40 54,42 54,44|14,49 18,50 23,50 27,49 31,48 35,48 39,47 43,47 47,46 51,45 56,45 60,44 64,44 68,43 72,43 76,42 80,42 85,42 89,41 93,42|43,50 44,52 44,54 44,57 44,59 44,61 44,64 44,66 44,68 43,71 43,73 43,75 42,78 42,80 41,82 40,84 39,86 38,88 37,90 35,92|61,47 63,49 63,52 63,55 63,58 63,61 63,64 63,67 63,70 63,73 63,75 63,78 63,81 63,84 63,87 63,90 62,93 60,94 58,92 56,90|29,64 29,65 29,66 28,67 28,68 28,69 27,71 27,72 26,73 26,74 25,75 25,76 24,77 23,78 23,78 22,79 21,80 21,81 20,82 19,83|79,64 80,65 80,66 81,67 82,67 82,68 83,69 84,70 84,71 85,72 85,73 86,74 87,75 87,76 88,78 88,79 89,80 89,81 89,82 90,83',
  '青:32,21 35,22 37,22 39,22 42,21 44,21 47,21 49,21 51,20 54,20 56,20 59,20 61,20 63,19 66,19 68,19 71,19 73,19 75,19 78,19|53,9 54,10 54,12 55,14 55,16 55,17 55,19 55,21 55,23 55,25 55,27 55,28 55,30 55,32 55,34 55,36 55,38 54,40 54,41 54,43|34,33 36,34 38,34 40,34 43,33 45,33 47,33 49,32 51,32 53,32 55,32 58,31 60,31 62,31 64,31 66,30 68,30 71,30 73,30 75,30|14,47 18,48 22,48 27,47 31,47 36,46 40,46 44,45 49,45 53,45 58,44 62,44 66,43 71,43 75,43 80,42 84,42 89,42 93,42 97,42|36,54 37,56 38,58 38,61 38,63 38,66 38,68 38,70 38,73 38,75 38,77 38,80 38,82 38,84 38,87 38,89 38,91 38,94 38,96 38,99|38,56 43,55 47,55 52,54 57,54 61,54 66,53 70,53 73,57 73,61 73,66 73,71 73,75 73,80 73,84 73,89 73,94 72,98 68,98 65,95|39,68 41,68 43,67 44,67 46,67 48,67 49,67 51,67 53,67 54,66 56,66 58,66 60,66 61,66 63,66 65,66 66,65 68,65 70,65 71,65|39,79 41,79 43,79 44,79 46,79 48,79 49,78 51,78 53,78 54,78 56,78 58,78 59,78 61,78 63,77 64,77 66,77 68,77 70,77 71,77',
  '花:17,30 21,30 25,30 29,30 32,29 36,29 40,29 44,28 48,28 52,27 56,27 59,27 63,26 67,26 71,26 75,26 79,25 83,25 86,25 90,26|32,16 33,17 34,18 35,19 35,20 35,21 36,23 36,24 36,25 37,27 37,28 37,29 38,30 38,32 38,33 39,34 39,36 39,37 39,38 40,40|71,12 72,14 72,15 71,17 71,18 71,19 70,21 70,22 69,23 69,25 68,26 68,27 68,29 67,30 67,31 66,32 66,34 65,35 65,36 64,38|38,48 38,50 38,52 37,53 36,55 35,56 34,58 33,59 32,60 31,62 30,63 29,64 28,66 27,67 26,68 24,70 23,71 22,72 21,73 20,74|31,66 32,67 32,69 32,70 32,72 32,74 32,76 32,77 32,79 32,81 32,82 32,84 32,86 32,88 32,89 32,91 32,93 32,95 32,96 32,98|84,50 84,52 83,53 82,54 81,55 80,55 79,56 78,57 77,58 76,58 74,59 73,59 72,60 71,61 70,61 68,62 67,62 66,63 65,63 63,64|58,44 60,48 60,53 60,57 60,62 60,67 60,71 60,76 60,81 60,85 61,90 65,93 69,94 74,94 79,94 83,94 88,93 92,92 95,88 95,83',
  '雨:26,22 29,23 32,23 34,22 37,22 40,22 43,21 46,21 49,21 52,20 55,20 57,20 60,19 63,19 66,19 69,18 72,18 75,18 78,18 80,18|16,41 17,43 17,46 18,48 18,51 18,53 18,56 19,58 19,61 19,64 19,66 19,69 19,71 20,74 20,76 20,79 20,81 20,84 20,86 20,89|18,44 25,44 32,43 39,42 46,42 53,41 61,41 68,40 75,39 82,39 89,38 92,43 92,50 91,57 90,64 89,71 88,78 87,85 83,90 78,86|52,24 54,26 54,30 54,33 54,37 54,40 54,43 54,47 54,50 54,53 54,57 54,60 54,64 54,67 54,70 54,74 54,77 54,80 54,84 54,87|31,54 32,54 32,54 33,54 34,54 34,55 35,55 35,55 36,56 37,56 37,56 38,56 38,57 39,57 40,57 40,58 41,58 41,59 42,59 42,60|30,69 31,69 32,69 33,70 33,70 34,70 35,71 35,71 36,72 36,72 37,72 38,73 38,73 39,74 39,74 40,75 41,75 41,76 42,76 42,77|67,49 68,49 68,49 69,50 70,50 70,51 71,51 72,51 72,52 73,52 74,52 74,53 75,53 76,54 76,54 77,55 78,55 78,56 79,56 80,56|67,66 68,67 69,67 69,67 70,68 70,68 71,69 72,69 72,69 73,70 73,70 74,71 74,71 75,71 76,72 76,72 77,73 77,73 78,74 78,74',
  '天:22,25 25,25 28,25 32,25 35,24 38,24 42,24 45,23 48,23 52,22 55,22 58,22 62,21 65,21 68,21 72,20 75,20 78,20 82,20 85,20|25,52 28,52 31,52 34,51 37,51 41,51 44,50 47,50 50,50 53,49 56,49 59,49 62,48 65,48 68,48 71,47 74,47 77,47 80,47 83,47|50,26 52,30 51,34 51,38 51,42 50,46 49,50 48,54 47,58 45,62 44,66 42,69 39,73 37,76 34,79 31,82 28,85 25,87 21,90 18,92|50,51 52,54 55,56 57,58 59,61 61,63 63,65 65,67 68,70 70,72 72,74 74,76 77,78 79,81 81,83 84,85 86,87 89,89 92,90 94,91',
  '気:38,9 38,11 38,12 37,13 36,14 36,15 35,16 34,17 33,18 33,19 32,20 31,21 30,22 29,23 28,24 28,25 27,26 26,27 25,28 24,29|36,21 38,21 40,21 42,21 44,20 46,20 48,20 50,19 52,19 54,19 56,18 58,18 60,17 62,17 64,17 66,16 68,16 70,15 72,15 73,15|31,33 33,33 35,33 37,33 39,32 42,32 44,32 46,32 48,31 50,31 52,31 54,30 56,30 58,30 60,29 62,29 64,29 66,28 68,28 70,28|18,47 25,47 32,46 39,45 46,44 53,43 60,42 67,41 74,39 78,43 77,50 76,57 76,64 77,71 79,78 81,85 85,91 89,96 95,97 95,90|57,52 57,55 56,57 54,60 53,62 52,64 50,67 49,69 47,72 46,74 44,76 42,78 40,80 38,82 36,84 34,86 32,88 30,90 28,92 26,93|30,64 32,65 34,66 36,66 38,68 40,69 42,70 44,71 46,73 47,74 49,75 51,77 52,78 54,80 55,82 57,83 58,85 60,87 61,89 62,90',
  '犬:18,46 22,47 25,47 29,47 32,46 36,46 39,45 43,45 47,44 50,44 54,44 57,43 61,43 64,42 68,42 71,42 75,41 78,41 82,41 85,42|50,16 52,20 52,25 52,30 52,34 52,39 51,44 50,49 49,53 48,58 46,62 44,67 42,71 39,75 36,78 33,82 29,85 25,88 21,90 17,92|52,45 53,48 55,51 57,53 60,56 62,59 64,61 66,64 68,67 70,69 72,72 75,74 77,77 79,79 82,82 84,84 86,87 89,89 92,91 95,92|67,20 68,21 69,21 69,21 70,22 71,22 71,23 72,23 73,24 73,24 74,25 74,26 75,26 76,27 76,27 77,28 77,29 77,29 78,30 78,31',
  '魚:48,13 48,15 47,16 47,18 46,19 45,21 44,22 42,23 41,25 40,26 39,27 38,28 36,29 35,30 34,31 32,32 31,33 29,34 28,35 26,36|49,19 51,19 54,19 56,19 59,19 61,18 63,18 66,17 68,17 70,19 69,21 67,23 66,25 64,27 62,29 61,30 59,32 58,34 56,36 55,38|27,41 29,42 29,44 30,45 30,47 30,49 30,50 31,52 31,53 31,55 32,57 32,58 32,60 32,62 32,63 33,65 33,67 33,68 33,70 33,71|30,43 35,42 39,42 43,41 48,40 52,40 56,39 61,39 65,38 70,38 74,38 78,37 83,38 84,42 83,47 83,51 82,55 82,60 81,64 80,68|54,42 55,43 55,44 55,45 55,46 55,48 55,49 55,50 55,52 55,53 55,54 55,56 55,57 55,58 55,60 55,61 55,62 55,64 55,65 55,66|32,56 35,55 38,55 40,55 43,55 45,54 48,54 50,54 53,54 56,53 58,53 61,53 63,53 66,53 68,52 71,52 73,52 76,52 79,52 81,52|34,70 37,69 39,69 41,69 44,69 46,68 49,68 51,68 53,68 56,67 58,67 61,67 63,67 66,67 68,66 70,66 73,66 75,66 78,66 80,66|26,81 26,82 26,83 26,84 26,84 25,85 25,86 25,87 24,88 24,88 23,89 23,90 23,91 22,91 22,92 21,93 21,93 20,94 20,95 19,96|43,79 43,80 44,80 44,81 45,82 45,83 46,83 46,84 46,85 47,86 47,87 47,87 48,88 48,89 48,90 49,91 49,92 49,92 49,93 49,94|62,78 63,78 64,79 64,80 65,81 65,81 66,82 67,83 67,84 68,85 68,86 68,86 69,87 69,88 70,89 70,90 70,91 71,92 71,93 71,93|84,79 85,79 86,80 87,80 87,81 88,82 89,83 90,83 90,84 91,85 91,86 92,86 93,87 93,88 94,89 94,90 95,91 95,92 96,93 96,93',
  '車:26,26 29,26 32,26 35,26 38,26 41,25 44,25 47,25 49,25 52,24 55,24 58,24 61,23 64,23 67,23 70,23 73,22 76,22 79,22 82,23|28,38 28,39 29,40 30,42 30,43 30,45 30,46 31,47 31,49 31,50 31,52 31,53 32,55 32,56 32,58 32,59 33,60 33,62 33,63 33,65|30,39 34,39 38,39 42,38 47,38 51,37 55,37 59,36 63,36 67,36 71,35 75,35 79,35 82,37 82,41 81,45 80,49 80,53 79,57 78,61|32,51 35,51 37,51 40,50 42,50 45,50 47,50 50,49 52,49 55,49 57,49 60,48 62,48 65,48 67,48 70,48 72,47 75,47 77,47 80,47|34,63 36,63 39,63 41,62 43,62 45,62 48,62 50,61 52,61 54,61 57,61 59,61 61,60 63,60 66,60 68,60 70,60 72,59 75,59 77,59|16,78 20,78 24,78 28,78 32,78 36,77 40,77 44,76 48,76 53,75 57,75 61,75 65,74 69,74 73,74 77,73 81,73 85,73 89,73 93,73|52,12 54,15 55,20 55,25 55,29 55,34 55,38 55,43 55,47 55,52 55,56 55,61 55,65 55,70 55,74 54,79 54,83 54,88 54,92 54,97',
  '電:35,16 37,17 39,17 40,16 42,16 44,16 46,16 48,15 50,15 52,15 54,15 56,14 58,14 60,14 62,14 64,14 65,13 67,13 69,13 71,13|20,29 19,30 19,31 19,32 19,33 19,34 19,35 19,36 19,36 18,37 18,38 18,39 18,40 18,41 17,42 17,43 17,44 17,45 17,46 16,46|21,32 25,32 29,31 34,31 38,30 42,30 46,29 50,29 55,28 59,28 63,27 67,27 72,26 76,26 80,26 84,25 89,25 91,28 88,32 86,35|51,17 52,19 53,20 53,22 53,23 53,25 53,27 53,28 53,30 53,32 53,34 53,35 53,37 53,39 53,40 53,42 53,44 53,45 52,47 52,49|33,36 33,37 34,37 34,37 35,37 35,37 36,37 36,37 37,37 38,38 38,38 39,38 39,38 40,38 40,38 41,39 41,39 42,39 42,39 43,39|31,45 32,45 32,45 33,45 33,46 34,46 34,46 35,46 35,46 36,46 37,47 37,47 38,47 38,47 39,47 39,48 40,48 40,48 41,48 41,49|66,33 66,34 67,34 67,34 67,34 68,34 68,34 69,34 69,35 70,35 70,35 71,35 71,35 72,35 72,36 73,36 73,36 74,36 74,36 75,36|66,42 66,42 66,42 67,42 67,43 68,43 68,43 69,43 69,43 70,44 70,44 70,44 71,44 71,45 72,45 72,45 73,45 73,46 73,46 74,46|26,56 27,57 27,59 27,60 27,62 28,63 28,64 28,66 28,67 28,69 28,70 29,72 29,73 29,75 29,76 29,78 29,79 30,81 30,82 30,84|28,57 32,57 36,56 40,56 43,56 47,55 51,55 55,54 59,54 63,54 67,53 70,53 74,53 77,56 76,59 75,63 74,67 74,71 73,75 72,78|29,68 32,68 34,68 36,68 39,67 41,67 43,67 46,67 48,66 50,66 53,66 55,66 57,66 60,66 62,65 64,65 67,65 69,65 71,65 74,65|31,80 33,80 35,80 37,80 39,79 42,79 44,79 46,79 48,79 50,78 52,78 54,78 56,78 59,78 61,78 63,77 65,77 67,77 69,77 71,77|48,58 50,62 50,66 50,70 50,74 50,79 50,83 50,87 51,91 54,94 59,95 63,96 67,96 71,96 76,96 80,95 84,95 88,93 90,89 90,85',
  '語:26,15 27,16 27,16 28,16 28,17 29,17 29,17 29,18 30,18 30,19 31,19 31,19 32,20 32,20 32,21 33,21 33,22 33,22 34,23 34,23|12,33 14,33 16,34 18,33 20,33 22,33 24,33 25,33 27,32 29,32 31,32 33,32 35,32 37,31 39,31 40,31 42,31 44,30 46,30 48,31|19,46 20,46 21,46 22,46 23,46 24,46 26,46 27,45 28,45 29,45 30,45 31,45 32,44 33,44 35,44 36,44 37,44 38,43 39,43 40,44|19,59 20,59 21,59 22,59 23,59 24,59 25,59 26,58 28,58 29,58 30,58 31,58 32,58 33,57 34,57 35,57 36,57 37,57 38,57 40,57|17,72 18,73 18,74 18,75 19,76 19,77 19,78 19,79 19,81 19,82 20,83 20,84 20,85 20,86 20,87 20,88 21,90 21,91 21,92 21,93|19,74 21,73 23,73 25,73 27,72 29,72 31,72 33,71 35,71 37,71 39,70 41,70 42,72 41,74 41,76 41,78 40,80 40,82 39,84 39,86|21,89 23,89 24,89 25,89 26,89 27,88 28,88 29,88 30,88 31,88 32,88 33,88 34,88 35,88 36,88 37,87 38,87 39,87 40,87 41,87|52,17 54,18 55,18 57,18 59,17 60,17 62,17 64,17 66,17 67,16 69,16 71,16 73,16 74,16 76,16 78,15 80,15 81,15 83,15 85,15|68,20 68,22 68,24 68,26 67,28 67,30 66,31 66,33 65,35 65,37 64,39 64,41 63,43 63,44 62,46 62,48 61,50 61,52 60,54 60,56|52,37 55,38 58,38 60,37 63,37 66,36 69,36 71,35 74,35 77,34 80,34 82,34 84,35 84,38 84,41 83,43 82,46 82,49 81,52 81,54|46,58 49,59 52,59 54,58 57,58 60,58 62,57 65,57 68,57 70,56 73,56 76,56 78,56 81,55 84,55 86,55 89,55 92,55 94,54 97,55|52,70 53,71 54,72 54,74 54,75 54,77 55,78 55,79 55,81 55,82 55,84 55,85 55,86 56,88 56,89 56,91 56,92 56,93 56,95 56,96|55,72 58,71 60,71 63,70 66,70 69,70 71,69 74,69 77,69 79,68 82,68 85,68 87,70 86,72 86,75 85,78 84,80 84,83 83,86 82,88|57,91 59,91 60,91 62,91 63,91 64,91 66,91 67,91 69,91 70,90 72,90 73,90 75,90 76,90 77,90 79,90 80,90 82,90 83,90 85,90',
  '言:48,11 49,12 50,12 50,13 51,13 52,14 52,14 53,15 54,15 54,16 55,17 55,17 56,18 56,18 57,19 57,20 58,21 58,21 58,22 59,23|15,34 19,34 23,35 27,34 31,34 35,34 40,33 44,33 48,32 52,32 56,32 60,31 64,31 68,31 73,30 77,30 81,30 85,30 89,30 93,30|39,47 40,47 42,47 44,47 45,47 47,46 49,46 50,46 52,46 53,46 55,45 57,45 58,45 60,45 62,45 63,44 65,44 67,44 68,44 70,44|38,61 40,62 41,62 43,62 45,61 47,61 49,61 50,61 52,61 54,60 56,60 58,60 59,60 61,59 63,59 65,59 67,59 68,59 70,59 72,59|37,75 38,76 38,77 39,78 39,80 39,81 39,82 39,84 40,85 40,86 40,88 40,89 41,90 41,92 41,93 41,94 41,96 42,97 42,98 42,100|40,77 42,76 45,76 48,75 51,75 53,75 56,74 59,74 62,73 64,73 67,73 70,72 72,73 73,76 72,78 71,81 70,84 70,86 69,89 68,92|42,95 44,95 45,95 47,95 48,95 50,95 51,94 53,94 55,94 56,94 58,94 59,94 61,94 62,93 64,93 65,93 67,93 68,93 70,93 71,93',
  '読:22,15 23,15 23,16 24,16 24,16 25,17 25,17 25,18 26,18 26,19 26,19 27,20 27,20 27,21 28,21 28,22 28,22 28,23 29,23 29,24|10,33 12,33 14,33 15,33 17,33 18,33 20,33 21,33 23,32 25,32 26,32 28,32 29,32 31,31 32,31 34,31 36,31 37,31 39,31 40,31|16,46 17,46 18,47 19,46 20,46 22,46 23,46 24,46 25,46 26,45 27,45 28,45 29,45 30,45 31,44 32,44 33,44 34,44 35,44 36,44|17,59 18,59 19,59 20,59 21,59 22,58 23,58 24,58 25,58 26,58 27,58 29,58 30,57 31,57 32,57 33,57 34,57 35,57 36,57 37,57|16,70 16,71 17,72 17,73 17,74 17,76 17,77 18,78 18,79 18,80 18,81 18,82 19,83 19,84 19,85 19,86 19,87 19,89 20,90 20,91|18,72 20,72 21,72 23,71 25,71 27,71 29,70 30,70 32,70 34,70 36,69 37,70 38,72 37,74 37,76 36,78 36,79 36,81 35,83 35,85|20,88 21,88 22,88 23,88 24,88 25,88 25,88 26,87 27,87 28,87 29,87 30,87 30,87 31,87 32,87 33,86 34,86 35,86 35,86 36,86|46,27 49,27 51,27 53,27 56,27 58,26 60,26 62,26 65,26 67,25 69,25 72,25 74,25 76,25 78,24 81,24 83,24 85,24 88,24 90,24|66,13 67,14 67,15 67,17 67,18 67,19 67,20 67,22 67,23 67,24 67,26 67,27 67,28 67,29 67,31 67,32 67,33 67,34 67,36 67,37|53,39 54,39 56,39 57,39 59,39 61,38 62,38 64,38 65,38 67,38 69,37 70,37 72,37 74,37 75,37 77,37 78,36 80,36 82,36 83,37|46,48 46,49 46,50 46,50 46,51 46,52 46,53 46,53 45,54 45,55 45,56 45,56 45,57 45,58 45,59 44,59 44,60 44,61 44,62 44,62|47,50 50,50 53,49 56,49 58,49 61,48 64,48 67,48 70,47 73,47 76,47 79,46 81,46 84,46 87,46 90,46 92,47 91,50 90,52 88,54|59,59 60,61 60,63 59,65 59,67 58,69 58,71 57,73 57,75 56,77 55,79 54,81 53,83 52,85 51,87 50,88 49,90 47,92 46,93 45,95|72,56 73,59 73,63 73,66 73,70 73,73 73,76 73,80 73,83 73,87 73,90 74,93 77,95 80,96 84,96 87,96 91,96 94,95 96,92 96,88',
  '書:31,21 34,21 38,21 41,21 45,20 48,20 52,20 55,19 59,19 62,18 66,18 69,18 73,17 76,18 78,20 77,24 76,27 75,31 75,34 74,37|12,32 16,33 21,33 26,32 30,32 35,32 39,31 44,31 48,30 53,30 57,30 62,29 66,29 71,29 76,29 80,28 85,28 89,28 94,28 98,28|30,41 32,42 35,42 37,42 40,41 42,41 45,41 47,41 50,41 52,41 55,40 57,40 59,40 62,40 64,40 67,39 69,39 72,39 74,39 77,39|30,52 33,52 35,52 38,52 40,52 43,52 45,52 48,51 50,51 53,51 55,51 58,51 60,50 63,50 65,50 68,50 70,49 73,49 75,49 78,49|17,63 21,64 25,64 29,63 33,63 37,63 41,62 45,62 49,62 53,61 57,61 61,61 65,61 69,60 73,60 77,60 81,60 85,59 89,59 93,60|53,10 54,12 55,14 55,17 55,20 55,22 55,25 55,28 55,30 55,33 55,36 55,39 55,41 55,44 55,47 55,49 55,52 55,55 55,57 55,60|31,72 32,73 33,74 33,76 33,77 33,79 34,80 34,81 34,83 34,84 34,86 35,87 35,89 35,90 35,92 36,93 36,94 36,96 36,97 36,99|34,74 38,73 42,73 46,72 50,72 54,72 58,71 62,71 65,70 69,70 73,70 77,70 81,70 83,74 82,77 81,81 81,85 80,89 79,93 78,97|36,84 38,84 40,83 43,83 45,83 47,83 50,83 52,83 54,82 57,82 59,82 61,82 64,82 66,82 68,82 71,81 73,81 76,81 78,81 80,81|37,95 39,95 42,95 44,95 46,95 48,95 50,95 52,94 54,94 56,94 59,94 61,94 63,94 65,94 67,94 69,94 71,94 73,93 76,93 78,93',
  '話:25,14 25,14 26,15 26,15 27,15 27,16 28,16 28,17 28,17 29,18 29,18 29,19 30,19 30,19 30,20 31,20 31,21 31,21 32,22 32,22|11,33 13,33 15,33 16,33 18,33 20,33 21,32 23,32 25,32 27,32 28,32 30,31 32,31 33,31 35,31 37,31 38,30 40,30 42,30 43,30|18,47 19,47 20,47 21,47 22,47 23,47 25,47 26,47 27,47 28,46 29,46 30,46 31,46 33,46 34,46 35,45 36,45 37,45 38,45 39,45|19,59 20,60 21,60 22,59 23,59 24,59 25,59 26,59 28,59 29,59 30,59 31,59 32,58 33,58 34,58 35,58 36,58 38,58 39,58 40,58|17,72 18,73 19,74 19,75 19,76 19,77 19,78 20,79 20,80 20,81 20,82 20,83 20,84 21,85 21,86 21,87 21,89 21,90 22,91 22,92|20,74 22,73 24,73 26,72 28,72 30,72 32,71 34,71 36,70 38,70 40,70 41,71 42,73 41,75 41,77 40,79 39,81 39,83 38,84 38,86|22,90 23,89 24,89 25,89 26,89 27,89 28,89 29,89 30,89 31,89 31,88 32,88 33,88 34,88 35,88 36,88 37,88 38,88 39,88 39,88|82,14 81,16 80,17 78,18 77,19 75,20 73,21 72,22 70,23 68,24 67,25 65,26 63,27 61,27 60,28 58,29 56,30 54,30 53,31 51,32|45,46 48,46 51,46 54,46 56,46 59,45 62,45 65,45 67,44 70,44 73,44 76,43 78,43 81,43 84,43 87,43 89,42 92,42 95,42 98,43|69,27 70,29 71,31 71,33 71,35 71,37 71,40 71,42 71,44 71,46 71,48 71,50 71,52 71,54 71,57 71,59 71,61 71,63 71,65 71,67|52,68 53,69 53,70 54,72 54,73 54,74 55,76 55,77 55,79 55,80 55,81 56,83 56,84 56,86 56,87 56,88 56,90 57,91 57,93 57,94|55,69 58,69 61,69 64,68 67,68 70,68 73,67 76,67 79,67 82,66 85,66 88,66 90,68 90,71 90,73 89,76 88,79 87,82 86,85 86,88|57,92 58,92 60,91 62,91 63,91 65,91 67,91 68,91 70,91 71,91 73,91 75,90 76,90 78,90 80,90 81,90 83,90 85,90 86,90 88,89',
  '友:18,37 22,38 25,38 29,37 33,37 36,36 40,36 44,35 47,35 51,34 55,34 58,34 62,33 66,33 69,33 73,33 77,32 80,32 84,32 88,32|48,14 49,18 48,23 48,27 47,31 46,35 44,39 43,43 41,47 40,51 38,55 36,59 34,62 32,66 30,70 27,73 25,76 22,80 19,83 16,85|43,55 48,55 53,54 58,53 63,52 68,50 72,52 71,57 68,61 65,65 62,69 58,73 54,77 51,80 47,84 42,87 38,90 33,92 29,95 24,96|41,64 44,65 47,66 50,68 52,70 55,71 57,73 60,75 63,77 65,79 68,80 70,82 73,84 76,86 78,88 81,89 84,91 87,92 89,93 92,94',
  '父:38,18 39,20 38,22 37,23 36,25 36,27 35,28 34,30 33,31 32,33 30,34 29,36 28,37 27,38 26,40 24,41 23,42 22,43 20,44 19,46|69,20 71,20 72,21 73,21 74,22 75,23 76,24 77,24 78,25 79,26 80,27 81,28 82,28 83,29 84,30 85,31 86,32 87,33 87,34 88,35|68,40 68,43 67,47 65,50 64,54 62,57 60,60 58,64 56,67 54,69 51,72 48,75 46,77 43,80 40,82 36,84 33,85 30,87 26,89 23,90|34,47 38,49 41,51 44,53 47,56 49,58 52,61 55,63 58,66 61,68 64,71 67,73 69,76 72,78 75,80 78,83 82,85 85,87 88,88 92,90',
  '母:35,19 36,25 35,31 34,37 32,43 31,49 29,55 27,61 24,67 23,73 28,75 34,75 40,75 46,76 52,78 58,79 64,81 70,83 76,86 81,89|37,22 44,22 51,21 58,19 65,18 72,17 79,16 82,21 81,28 80,35 79,42 78,49 76,56 75,63 73,70 71,76 69,83 66,90 60,93 55,89|49,28 50,29 50,29 51,30 52,30 52,31 53,31 54,32 54,33 55,33 56,34 56,34 57,35 57,36 58,36 58,37 59,38 59,38 60,39 60,40|45,58 46,58 47,58 47,59 48,59 49,60 49,60 50,61 50,62 51,62 52,63 52,63 53,64 53,65 54,65 54,66 55,67 55,67 56,68 56,69|10,51 15,52 19,52 24,51 28,51 33,51 38,50 42,50 47,49 52,49 56,48 61,48 66,48 70,47 75,47 80,47 84,46 89,46 94,46 98,47',
  '子:33,19 37,20 40,19 44,19 47,18 50,18 54,17 57,17 61,16 64,16 68,15 71,15 71,18 69,21 66,23 64,26 62,28 59,31 57,33 54,36|52,38 55,40 57,44 58,47 59,51 59,54 60,58 60,61 61,65 61,69 61,72 60,76 60,80 59,83 59,87 58,90 56,94 53,95 50,94 47,91|12,51 17,52 21,52 26,52 30,51 34,51 39,50 43,49 48,49 52,48 56,48 61,47 65,47 70,46 74,46 79,46 83,45 88,45 92,45 96,46',
  '男:26,14 28,16 28,17 29,19 29,21 29,23 29,24 30,26 30,28 30,30 30,31 30,33 31,35 31,37 31,39 31,40 31,42 32,44 32,46 32,48|29,16 33,15 38,15 42,14 47,14 51,13 56,13 60,13 65,12 69,12 74,11 78,11 83,12 83,17 83,21 82,26 81,30 80,34 79,39 77,43|54,16 55,17 55,18 55,20 55,21 55,23 55,24 55,25 55,27 55,28 55,29 55,31 55,32 55,33 55,35 55,36 55,37 55,39 55,40 55,42|31,31 34,31 36,30 39,30 41,30 44,29 47,29 49,29 52,29 54,28 57,28 60,28 62,28 65,28 67,27 70,27 73,27 75,27 78,27 81,26|33,45 35,44 38,44 40,44 42,44 44,44 47,43 49,43 51,43 54,43 56,42 58,42 61,42 63,42 65,42 68,42 70,41 72,41 75,41 77,41|20,61 26,62 32,61 39,60 45,59 51,58 57,58 63,57 70,56 76,55 82,55 85,60 83,66 81,72 79,77 76,83 73,89 69,94 64,97 59,93|53,46 53,50 52,53 51,56 50,58 49,61 47,64 45,67 43,69 41,72 39,74 37,77 35,79 33,81 30,83 28,85 25,87 23,89 20,90 17,92',
  '女:53,18 53,24 51,29 49,34 47,40 45,45 43,50 41,55 38,60 35,65 38,68 44,68 49,70 55,72 60,74 65,76 70,79 74,83 78,86 82,91|70,42 70,46 69,49 68,53 67,56 65,60 63,63 61,66 59,69 57,72 55,74 52,77 49,79 46,81 43,84 40,85 37,87 34,89 30,90 27,92|14,50 18,51 22,51 27,51 31,50 35,50 40,50 44,49 48,49 53,48 57,48 61,48 66,47 70,47 74,47 79,47 83,46 87,46 92,47 96,48',
  '名:54,13 54,15 53,17 52,19 51,21 50,23 49,25 47,26 46,28 44,30 43,31 41,33 40,35 38,36 36,38 35,39 33,40 31,42 29,43 28,44|53,24 59,24 65,23 71,21 77,20 78,24 76,30 72,35 69,39 65,44 61,48 56,53 52,57 47,60 43,64 38,67 32,70 27,73 22,76 16,78|44,41 44,41 45,42 45,42 46,42 47,43 47,43 48,44 48,44 49,45 49,45 50,46 50,46 51,47 51,47 52,48 52,49 53,49 53,50 53,50|42,68 43,69 44,70 44,72 44,73 44,75 45,76 45,78 45,79 45,81 46,83 46,84 46,86 46,87 46,89 47,90 47,92 47,93 47,95 47,96|45,70 48,69 51,69 55,68 58,68 62,67 65,67 69,66 72,66 76,66 79,65 83,65 86,66 86,70 85,73 84,76 83,80 83,83 82,87 81,90|48,94 50,94 52,94 54,94 55,93 57,93 59,93 61,93 63,93 65,93 67,92 69,92 70,92 72,92 74,92 76,92 78,92 80,91 82,91 84,91',
  '国:19,17 21,21 21,25 21,29 21,34 21,38 21,42 21,47 21,51 20,55 20,60 20,64 20,68 20,73 20,77 20,81 20,86 20,90 20,94 20,99|22,19 29,18 37,17 45,16 52,16 60,15 68,14 76,14 83,14 90,17 90,24 90,32 90,40 90,48 90,55 90,63 90,71 90,79 90,86 90,94|35,34 37,34 39,34 41,34 43,34 46,34 48,33 50,33 52,33 54,33 56,32 58,32 60,32 62,32 64,31 66,31 69,31 71,31 73,31 75,31|53,35 54,37 54,38 54,40 54,42 54,44 54,46 54,48 54,50 54,52 54,54 54,56 54,58 54,60 54,62 54,64 54,66 54,68 54,70 54,72|38,52 40,52 41,52 43,52 45,52 47,52 49,51 51,51 53,51 55,51 57,51 59,50 61,50 63,50 65,50 66,49 68,49 70,49 72,49 74,49|31,75 34,75 36,75 39,75 41,75 44,75 46,74 49,74 51,74 54,74 57,73 59,73 62,73 64,73 67,72 69,72 72,72 74,72 77,72 79,72|68,57 68,57 69,57 69,58 70,58 70,58 71,59 71,59 72,60 72,60 72,61 73,61 73,61 74,62 74,62 74,63 75,63 75,64 75,64 76,65|22,93 25,93 29,93 32,93 36,92 39,92 43,92 46,92 50,92 53,92 57,92 60,92 64,91 67,91 71,91 74,91 78,91 81,91 85,91 88,90',
  '外:35,16 36,18 36,20 35,23 34,25 34,27 33,29 32,31 31,34 30,36 29,38 28,40 26,42 25,44 24,46 23,48 21,50 20,52 18,53 16,55|37,29 42,29 46,28 51,26 55,29 53,33 52,38 50,42 48,47 45,51 43,55 41,60 38,64 35,68 33,72 30,76 26,80 23,83 19,86 15,89|28,47 28,47 29,48 29,48 30,49 31,49 31,49 32,50 33,50 33,51 34,51 34,52 35,52 35,53 36,53 36,54 37,55 37,55 38,56 38,56|66,12 67,16 67,21 67,25 67,30 67,34 67,39 67,43 67,48 67,52 67,57 67,61 67,66 67,70 67,75 67,79 67,84 67,88 67,93 67,97|72,42 73,43 74,44 76,45 77,46 78,47 80,48 81,49 82,50 83,51 85,52 86,53 87,55 88,56 89,57 90,58 91,59 92,61 93,62 94,64',
  '入:55,49 54,52 52,54 50,57 49,59 47,61 45,64 43,66 41,68 38,70 36,72 34,74 32,76 29,78 27,80 25,82 22,83 20,85 17,87 14,88|36,20 40,23 43,27 46,31 48,35 50,39 53,43 55,47 58,51 61,55 63,59 66,63 70,67 73,70 76,74 80,77 83,80 87,83 91,86 95,88',
  '出:53,13 54,17 55,21 55,25 55,28 55,32 55,36 55,40 55,44 55,48 55,52 55,56 55,60 55,64 55,67 55,71 55,75 55,79 55,83 55,87|29,36 30,40 30,44 29,48 28,52 28,56 32,55 36,54 40,54 44,53 48,52 52,52 56,52 60,51 64,51 68,51 73,50 77,50 81,50 85,50|86,31 87,32 87,33 87,34 87,35 87,36 87,37 87,39 87,40 87,41 86,42 86,43 86,44 86,45 86,47 86,48 86,49 85,50 85,51 85,52|25,71 27,75 26,80 25,84 24,88 24,92 28,92 33,91 37,90 41,90 46,89 50,88 54,88 59,87 63,87 67,87 72,86 76,86 81,86 85,86|85,67 86,68 86,69 86,70 87,72 86,73 86,74 86,75 86,77 86,78 86,79 86,81 86,82 86,83 86,84 86,86 86,87 86,88 86,89 86,91',
].join('\n')

export const STROKES: Record<string, number[][][]> = (() => {
  const m: Record<string, number[][][]> = {}
  for (const line of STROKE_DATA.split('\n')) {
    const c = line.slice(0, 1)
    m[c] = line.slice(2).split('|').map((st) => st.split(' ').map((p) => p.split(',').map(Number)))
  }
  return m
})()

// char|on'yomi|kun'yomi|meaning|example word|reading|romaji|example meaning
export const KANJI_SPEC = [
  '一|いち|ひと(つ)|one|一人|ひとり|hitori|one person',
  '二|に|ふた(つ)|two|二人|ふたり|futari|two people',
  '三|さん|み(っつ)|three|三月|さんがつ|sangatsu|March',
  '四|し|よ(っつ), よん|four|四つ|よっつ|yottsu|four things',
  '五|ご|いつ(つ)|five|五日|いつか|itsuka|fifth day of the month',
  '六|ろく|む(っつ)|six|六月|ろくがつ|rokugatsu|June',
  '七|しち|なな(つ)|seven|七つ|ななつ|nanatsu|seven things',
  '八|はち|や(っつ)|eight|八月|はちがつ|hachigatsu|August',
  '九|きゅう, く|ここの(つ)|nine|九月|くがつ|kugatsu|September',
  '十|じゅう|とお|ten|十月|じゅうがつ|juugatsu|October',
  '百|ひゃく||hundred|三百|さんびゃく|sanbyaku|three hundred',
  '千|せん|ち|thousand|千円|せんえん|sen-en|1000 yen',
  '円|えん|まる(い)|yen, circle|百円|ひゃくえん|hyaku-en|100 yen',
  '日|にち, じつ|ひ, か|sun, day|日曜日|にちようび|nichiyoubi|Sunday',
  '月|げつ, がつ|つき|moon, month|月曜日|げつようび|getsuyoubi|Monday',
  '火|か|ひ|fire|火曜日|かようび|kayoubi|Tuesday',
  '水|すい|みず|water|水曜日|すいようび|suiyoubi|Wednesday',
  '木|もく|き|tree, wood|木曜日|もくようび|mokuyoubi|Thursday',
  '金|きん|かね|gold, money|金曜日|きんようび|kinyoubi|Friday',
  '土|ど|つち|earth, soil|土曜日|どようび|doyoubi|Saturday',
  '人|じん, にん|ひと|person|日本人|にほんじん|nihonjin|Japanese person',
  '口|こう|くち|mouth|入口|いりぐち|iriguchi|entrance',
  '目|もく|め|eye|目|め|me|eye',
  '耳|じ|みみ|ear|耳|みみ|mimi|ear',
  '手|しゅ|て|hand|手紙|てがみ|tegami|letter',
  '足|そく|あし|foot, leg|足|あし|ashi|foot',
  '山|さん|やま|mountain|富士山|ふじさん|fujisan|Mount Fuji',
  '川|せん|かわ|river|川|かわ|kawa|river',
  '田|でん|た|rice field|田んぼ|たんぼ|tanbo|rice paddy',
  '大|だい, たい|おお(きい)|big|大学|だいがく|daigaku|university',
  '小|しょう|ちい(さい), こ|small|小学校|しょうがっこう|shougakkou|elementary school',
  '中|ちゅう|なか|middle, inside|中国|ちゅうごく|chuugoku|China',
  '上|じょう|うえ, あ(がる)|up, above|上|うえ|ue|above',
  '下|か, げ|した, さ(がる)|down, below|下|した|shita|below',
  '本|ほん|もと|book, origin|日本|にほん|nihon|Japan',
  '学|がく|まな(ぶ)|study|学生|がくせい|gakusei|student',
  '校|こう||school|学校|がっこう|gakkou|school',
  '先|せん|さき|previous, ahead|先生|せんせい|sensei|teacher',
  '生|せい, しょう|い(きる), う(まれる), なま|life, birth, raw|生まれる|うまれる|umareru|to be born',
  '年|ねん|とし|year|今年|ことし|kotoshi|this year',
  '今|こん, きん|いま|now|今|いま|ima|now',
  '前|ぜん|まえ|before, front|前|まえ|mae|front, before',
  '後|ご, こう|あと, うし(ろ)|after, behind|午後|ごご|gogo|afternoon',
  '午|ご||noon|午前|ごぜん|gozen|morning (AM)',
  '時|じ|とき|time, hour|時間|じかん|jikan|time',
  '間|かん|あいだ, ま|interval, between|人間|にんげん|ningen|human being',
  '分|ふん, ぶん|わ(かる), わ(ける)|minute, understand|分かる|わかる|wakaru|to understand',
  '来|らい|く(る)|come|来年|らいねん|rainen|next year',
  '行|こう, ぎょう|い(く), おこな(う)|go|行く|いく|iku|to go',
  '見|けん|み(る)|see|見る|みる|miru|to see',
  '食|しょく|た(べる)|eat|食べる|たべる|taberu|to eat',
  '飲|いん|の(む)|drink|飲む|のむ|nomu|to drink',
  '白|はく|しろ(い)|white|白い|しろい|shiroi|white',
  '赤|せき|あか(い)|red|赤い|あかい|akai|red',
  '青|せい|あお(い)|blue|青い|あおい|aoi|blue',
  '花|か|はな|flower|花|はな|hana|flower',
  '雨|う|あめ|rain|雨|あめ|ame|rain',
  '天|てん|あめ|heaven, sky|天気|てんき|tenki|weather',
  '気|き, け||spirit, mood|元気|げんき|genki|healthy, well',
  '犬|けん|いぬ|dog|犬|いぬ|inu|dog',
  '魚|ぎょ|さかな|fish|魚|さかな|sakana|fish',
  '車|しゃ|くるま|car|電車|でんしゃ|densha|train',
  '電|でん||electricity|電話|でんわ|denwa|telephone',
  '語|ご|かた(る)|language|日本語|にほんご|nihongo|Japanese language',
  '言|げん, ごん|い(う), こと|say|言う|いう|iu|to say',
  '読|どく|よ(む)|read|読む|よむ|yomu|to read',
  '書|しょ|か(く)|write|書く|かく|kaku|to write',
  '話|わ|はな(す)|talk|話す|はなす|hanasu|to speak',
  '友|ゆう|とも|friend|友達|ともだち|tomodachi|friend',
  '父|ふ|ちち|father|父|ちち|chichi|my father',
  '母|ぼ|はは|mother|母|はは|haha|my mother',
  '子|し, す|こ|child|子供|こども|kodomo|child',
  '男|だん, なん|おとこ|man, male|男|おとこ|otoko|man',
  '女|じょ|おんな|woman, female|女|おんな|onna|woman',
  '名|めい, みょう|な|name|名前|なまえ|namae|name',
  '国|こく|くに|country|外国|がいこく|gaikoku|foreign country',
  '外|がい, げ|そと|outside|外|そと|soto|outside',
  '入|にゅう|い(る), はい(る)|enter|入る|はいる|hairu|to enter',
  '出|しゅつ|で(る), だ(す)|exit, go out|出る|でる|deru|to go out',
].join('\n')


// ─── Kanji, grammar, sentences, reading (written for this app) ───
export const KANJI: KanjiItem[] = KANJI_SPEC.split('\n').map((l) => {
  const p = l.split('|')
  return { g: p[0], on: p[1], kun: p[2], meaning: p[3], ex: [p[4], p[5], p[6], p[7]] as [string, string, string, string] }
})
export const KANJI_MAP: Map<string, KanjiItem> = new Map(KANJI.map((k): [string, KanjiItem] => [k.g, k]))

export const GRAMMAR: GrammarLesson[] = [
  { id: 'desu', short: 'です', title: 'X は Y です', gist: 'Say what something is.', explain: 'は marks the topic and is read "wa". です makes a polite "is" or "am". Put か at the end to ask a question.',
    examples: [['わたしはがくせいです。', 'watashi wa gakusei desu', 'I am a student.'], ['これはほんです。', 'kore wa hon desu', 'This is a book.'], ['あなたはがくせいですか。', 'anata wa gakusei desu ka', 'Are you a student?']],
    exercises: [{ s: 'わたし＿＿がくせいです。', choices: ['は', 'を', 'に', 'で'], answer: 'は', en: 'I am a student.' }, { s: 'これはほん＿＿。', choices: ['です', 'ます', 'か', 'の'], answer: 'です', en: 'This is a book.' }, { s: 'あなたはがくせい＿＿。', choices: ['か', 'を', 'が', 'と'], answer: 'か', en: 'Are you a student?' }] },
  { id: 'wa-ga', short: 'は・が', title: 'は and が', gist: 'Topic and subject.', explain: 'は sets what you are talking about. が marks the subject of a feeling, a liking, or of existence, so it appears with すき and with います or あります.',
    examples: [['わたしはねこがすきです。', 'watashi wa neko ga suki desu', 'I like cats.'], ['あそこにいぬがいます。', 'asoko ni inu ga imasu', 'There is a dog over there.']],
    exercises: [{ s: 'ねこ＿＿すきです。', choices: ['が', 'を', 'に', 'へ'], answer: 'が', en: 'I like cats.' }, { s: 'あそこにいぬ＿＿います。', choices: ['が', 'を', 'で', 'と'], answer: 'が', en: 'There is a dog over there.' }, { s: 'わたし＿＿にほんじんです。', choices: ['は', 'を', 'に', 'で'], answer: 'は', en: 'I am Japanese.' }] },
  { id: 'wo', short: 'を', title: 'を, the object', gist: 'Mark what you act on.', explain: 'を marks the thing a verb acts on. It is read "o".',
    examples: [['みずをのみます。', 'mizu o nomimasu', 'I drink water.'], ['ほんをよみます。', 'hon o yomimasu', 'I read a book.']],
    exercises: [{ s: 'パン＿＿たべます。', choices: ['を', 'に', 'で', 'の'], answer: 'を', en: 'I eat bread.' }, { s: 'えいが＿＿みます。', choices: ['を', 'で', 'と', 'の'], answer: 'を', en: 'I watch a movie.' }, { s: 'おちゃ＿＿のみます。', choices: ['を', 'に', 'で', 'と'], answer: 'を', en: 'I drink tea.' }] },
  { id: 'ni', short: 'に', title: 'に, to, at, in', gist: 'Point to a place, a time or a person.', explain: 'に marks a destination, a point in time, a person you meet, and the place where something exists.',
    examples: [['がっこうにいきます。', 'gakkou ni ikimasu', 'I go to school.'], ['しちじにおきます。', 'shichiji ni okimasu', 'I get up at seven.'], ['ともだちにあいます。', 'tomodachi ni aimasu', 'I meet a friend.']],
    exercises: [{ s: 'がっこう＿＿いきます。', choices: ['に', 'を', 'の', 'か'], answer: 'に', en: 'I go to school.' }, { s: 'しちじ＿＿おきます。', choices: ['に', 'を', 'が', 'の'], answer: 'に', en: 'I get up at seven.' }, { s: 'ともだち＿＿あいます。', choices: ['に', 'を', 'で', 'の'], answer: 'に', en: 'I meet a friend.' }] },
  { id: 'de', short: 'で', title: 'で, place of action', gist: 'Where you do it, or what you use.', explain: 'で marks the place where an action happens and the tool or vehicle you use.',
    examples: [['がっこうでべんきょうします。', 'gakkou de benkyou shimasu', 'I study at school.'], ['バスでいきます。', 'basu de ikimasu', 'I go by bus.']],
    exercises: [{ s: 'うち＿＿ごはんをたべます。', choices: ['で', 'に', 'を', 'の'], answer: 'で', en: 'I eat a meal at home.' }, { s: 'バス＿＿いきます。', choices: ['で', 'を', 'が', 'の'], answer: 'で', en: 'I go by bus.' }, { s: 'としょかん＿＿ほんをよみます。', choices: ['で', 'を', 'の', 'が'], answer: 'で', en: 'I read a book at the library.' }] },
  { id: 'no', short: 'の', title: 'の, linking nouns', gist: 'Belonging and description.', explain: 'の joins two nouns. The first one describes or owns the second.',
    examples: [['わたしのほんです。', 'watashi no hon desu', 'It is my book.'], ['せんせいのくるまです。', 'sensei no kuruma desu', "It is the teacher's car."]],
    exercises: [{ s: 'わたし＿＿ほんです。', choices: ['の', 'を', 'に', 'で'], answer: 'の', en: 'It is my book.' }, { s: 'せんせい＿＿くるまです。', choices: ['の', 'を', 'が', 'に'], answer: 'の', en: "It is the teacher's car." }, { s: 'にほんご＿＿ほんです。', choices: ['の', 'を', 'で', 'に'], answer: 'の', en: 'It is a Japanese book.' }] },
  { id: 'to', short: 'と', title: 'と, and and with', gist: 'Join nouns or do it together.', explain: 'と means "and" between nouns, and "with" before a person you do something with.',
    examples: [['ねこといぬがいます。', 'neko to inu ga imasu', 'There are a cat and a dog.'], ['ともだちとたべます。', 'tomodachi to tabemasu', 'I eat with a friend.']],
    exercises: [{ s: 'ねこ＿＿いぬがいます。', choices: ['と', 'を', 'で', 'に'], answer: 'と', en: 'There are a cat and a dog.' }, { s: 'ともだち＿＿えいがをみます。', choices: ['と', 'を', 'の', 'に'], answer: 'と', en: 'I watch a movie with a friend.' }, { s: 'せんせい＿＿はなします。', choices: ['と', 'を', 'で', 'が'], answer: 'と', en: 'I talk with the teacher.' }] },
  { id: 'mo', short: 'も', title: 'も, also', gist: 'Say "too".', explain: 'も replaces は, が or を when the same thing is also true of something else.',
    examples: [['わたしもがくせいです。', 'watashi mo gakusei desu', 'I am a student too.'], ['みずもすきです。', 'mizu mo suki desu', 'I like water too.']],
    exercises: [{ s: 'わたし＿＿がくせいです。', choices: ['も', 'を', 'に', 'で'], answer: 'も', en: 'I am a student too.' }, { s: 'ともだち＿＿きます。', choices: ['も', 'を', 'で', 'に'], answer: 'も', en: 'A friend comes too.' }, { s: 'これ＿＿ほんです。', choices: ['も', 'を', 'に', 'で'], answer: 'も', en: 'This is a book too.' }] },
  { id: 'ka', short: 'か', title: 'か, asking', gist: 'Turn a sentence into a question.', explain: 'Add か to the end of a polite sentence to ask. No question mark is needed.',
    examples: [['おちゃをのみますか。', 'ocha o nomimasu ka', 'Will you drink tea?'], ['にほんじんですか。', 'nihonjin desu ka', 'Are you Japanese?']],
    exercises: [{ s: 'なにをたべます＿＿。', choices: ['か', 'を', 'は', 'の'], answer: 'か', en: 'What will you eat?' }, { s: 'にほんじんです＿＿。', choices: ['か', 'を', 'が', 'に'], answer: 'か', en: 'Are you Japanese?' }, { s: 'おちゃをのみます＿＿。', choices: ['か', 'に', 'で', 'の'], answer: 'か', en: 'Will you drink tea?' }] },
  { id: 'masu', short: 'ます', title: 'ます forms', gist: 'Polite verbs in four shapes.', explain: 'Polite verbs end in ます. Change it to ません for no, ました for past, and ませんでした for past no.',
    examples: [['たべます。', 'tabemasu', 'I eat.'], ['たべません。', 'tabemasen', 'I do not eat.'], ['たべました。', 'tabemashita', 'I ate.'], ['たべませんでした。', 'tabemasen deshita', 'I did not eat.']],
    exercises: [{ s: 'きのうさかなを＿＿。', choices: ['たべます', 'たべません', 'たべました', 'たべませんでした'], answer: 'たべました', en: 'I ate fish yesterday.' }, { s: 'まいにちみずを＿＿。', choices: ['のみます', 'のみません', 'のみました', 'のみませんでした'], answer: 'のみます', en: 'I drink water every day.' }, { s: 'あしたがっこうに＿＿。', choices: ['いきます', 'いきません', 'いきました', 'いきませんでした'], answer: 'いきません', en: 'I will not go to school tomorrow.' }] },
  { id: 'i-adj', short: 'い形容詞', title: 'い-adjectives', gist: 'Adjectives that end in い.', explain: 'Drop the final い and add くない for not, かった for was. Add です to stay polite.',
    examples: [['このほんはおもしろいです。', 'kono hon wa omoshiroi desu', 'This book is interesting.'], ['おもしろくないです。', 'omoshirokunai desu', 'It is not interesting.'], ['たかかったです。', 'takakatta desu', 'It was expensive.']],
    exercises: [{ s: 'このくるまは＿＿です。', choices: ['たかい', 'たかく', 'たかかった', 'たかくない'], answer: 'たかい', en: 'This car is expensive.' }, { s: 'あのえいがは＿＿です。', choices: ['おもしろい', 'おもしろくない', 'おもしろかった', 'おもしろく'], answer: 'おもしろくない', en: 'That movie is not interesting.' }, { s: 'きのうはさむ＿＿です。', choices: ['かった', 'くない', 'い', 'く'], answer: 'かった', en: 'Yesterday was cold.' }] },
  { id: 'na-adj', short: 'な形容詞', title: 'な-adjectives', gist: 'Adjectives that need な before a noun.', explain: 'Words like しずか and きれい stand alone with です. Before a noun they take な.',
    examples: [['ここはしずかです。', 'koko wa shizuka desu', 'It is quiet here.'], ['しずかなまちです。', 'shizuka na machi desu', 'It is a quiet town.']],
    exercises: [{ s: 'ここはしずか＿＿。', choices: ['です', 'な', 'い', 'に'], answer: 'です', en: 'It is quiet here.' }, { s: 'しずか＿＿まちです。', choices: ['な', 'の', 'に', 'で'], answer: 'な', en: 'It is a quiet town.' }, { s: 'きれい＿＿はなです。', choices: ['な', 'の', 'に', 'で'], answer: 'な', en: 'It is a beautiful flower.' }] },
  { id: 'aru-iru', short: 'ある・いる', title: 'あります and います', gist: 'There is, there are.', explain: 'あります is for things. います is for people and animals. The place goes before に and the thing takes が.',
    examples: [['つくえのうえにほんがあります。', 'tsukue no ue ni hon ga arimasu', 'There is a book on the desk.'], ['にわにねこがいます。', 'niwa ni neko ga imasu', 'There is a cat in the garden.']],
    exercises: [{ s: 'つくえのうえにほんが＿＿。', choices: ['あります', 'います', 'します', 'きます'], answer: 'あります', en: 'There is a book on the desk.' }, { s: 'にわにいぬが＿＿。', choices: ['います', 'あります', 'します', 'ありません'], answer: 'います', en: 'There is a dog in the garden.' }, { s: 'へやにともだちが＿＿。', choices: ['います', 'あります', 'します', 'ありません'], answer: 'います', en: 'A friend is in the room.' }] },
  { id: 'tai', short: 'たい', title: 'たい, want to', gist: 'Say what you want to do.', explain: 'Take the verb stem (たべます becomes たべ) and add たい. Add です to stay polite.',
    examples: [['さかなをたべたいです。', 'sakana o tabetai desu', 'I want to eat fish.'], ['にほんにいきたいです。', 'nihon ni ikitai desu', 'I want to go to Japan.']],
    exercises: [{ s: 'すしをたべ＿＿です。', choices: ['たい', 'ます', 'ない', 'て'], answer: 'たい', en: 'I want to eat sushi.' }, { s: 'にほんにいき＿＿です。', choices: ['たい', 'ます', 'ない', 'て'], answer: 'たい', en: 'I want to go to Japan.' }, { s: 'ほんをよみ＿＿です。', choices: ['たい', 'ます', 'ない', 'て'], answer: 'たい', en: 'I want to read a book.' }] },
  { id: 'te', short: 'て・ください', title: 'て form and ください', gist: 'Ask someone to do something.', explain: 'The て form links actions and makes requests. たべる becomes たべて, のむ becomes のんで, みる becomes みて, いく becomes いって. Add ください for "please".',
    examples: [['これをみてください。', 'kore o mite kudasai', 'Please look at this.'], ['ゆっくりはなしてください。', 'yukkuri hanashite kudasai', 'Please speak slowly.'], ['みずをください。', 'mizu o kudasai', 'Water, please.']],
    exercises: [{ s: 'これをみて＿＿。', choices: ['ください', 'ます', 'です', 'たい'], answer: 'ください', en: 'Please look at this.' }, { s: 'ゆっくりはなし＿＿ください。', choices: ['て', 'ます', 'たい', 'ない'], answer: 'て', en: 'Please speak slowly.' }, { s: 'みずを＿＿。', choices: ['ください', 'ます', 'です', 'ない'], answer: 'ください', en: 'Water, please.' }] },
]
export const GRAMMAR_ITEMS: Map<string, { lesson: GrammarLesson; ex: GrammarEx; n: number }> = (() => {
  const m = new Map<string, { lesson: GrammarLesson; ex: GrammarEx; n: number }>()
  for (const l of GRAMMAR) l.exercises.forEach((ex, n) => m.set('g:' + l.id + ':' + n, { lesson: l, ex, n }))
  return m
})()

// 'piece/piece' chunks, romaji, English
export const SENTENCE_LIST: SentenceItem[] = [
  ['s1', 'わたしは/がくせいです', 'watashi wa gakusei desu', 'I am a student.'], ['s2', 'これは/ほんです', 'kore wa hon desu', 'This is a book.'],
  ['s3', 'ねこが/います', 'neko ga imasu', 'There is a cat.'], ['s4', 'みずを/のみます', 'mizu o nomimasu', 'I drink water.'],
  ['s5', 'がっこうに/いきます', 'gakkou ni ikimasu', 'I go to school.'], ['s6', 'ともだちと/たべます', 'tomodachi to tabemasu', 'I eat with a friend.'],
  ['s7', 'わたしの/ほんです', 'watashi no hon desu', 'It is my book.'], ['s8', 'わたしも/がくせいです', 'watashi mo gakusei desu', 'I am a student too.'],
  ['s9', 'あなたは/がくせいですか', 'anata wa gakusei desu ka', 'Are you a student?'], ['s10', 'がっこうで/べんきょうします', 'gakkou de benkyou shimasu', 'I study at school.'],
  ['s11', 'さかなを/たべたいです', 'sakana o tabetai desu', 'I want to eat fish.'], ['s12', 'みずを/ください', 'mizu o kudasai', 'Water, please.'],
  ['s13', 'つくえの/うえに/ほんが/あります', 'tsukue no ue ni hon ga arimasu', 'There is a book on the desk.'], ['s14', 'あさ/はやく/おきます', 'asa hayaku okimasu', 'I get up early in the morning.'],
  ['s15', 'きのう/ともだちに/あいました', 'kinou tomodachi ni aimashita', 'I met a friend yesterday.'], ['s16', 'これを/みてください', 'kore o mite kudasai', 'Please look at this.'],
  ['s17', 'ゆっくり/はなしてください', 'yukkuri hanashite kudasai', 'Please speak slowly.'], ['s18', 'おちゃを/のみますか', 'ocha o nomimasu ka', 'Will you drink tea?'],
  ['s19', 'ここは/しずかです', 'koko wa shizuka desu', 'It is quiet here.'], ['s20', 'にわに/いぬが/います', 'niwa ni inu ga imasu', 'There is a dog in the garden.'],
].map((r) => ({ id: r[0] as string, chunks: (r[1] as string).split('/'), romaji: r[2] as string, en: r[3] as string }))
export const SENTENCE_MAP: Map<string, SentenceItem> = new Map(SENTENCE_LIST.map((s): [string, SentenceItem] => ['s:' + s.id, s]))

export const PASSAGES: Passage[] = [
  { id: 'p1', title: 'Meet Tanaka', text: 'わたしは たなかです。がくせいです。まいあさ、おちゃを のみます。そして、がっこうに いきます。',
    gloss: [['たなか', 'tanaka', 'Tanaka, a surname'], ['まいあさ', 'maiasa', 'every morning'], ['そして', 'soshite', 'and then'], ['おちゃ', 'ocha', 'tea']],
    questions: [{ q: 'What does Tanaka drink every morning?', choices: ['Tea', 'Water', 'Coffee', 'Milk'], answer: 'Tea' }, { q: 'What is Tanaka?', choices: ['A teacher', 'A student', 'A doctor', 'A cook'], answer: 'A student' }] },
  { id: 'p2', title: 'The white cat', text: 'うちに ねこが います。ねこは しろいです。ねこは さかなが すきです。',
    gloss: [['うち', 'uchi', 'home, house'], ['しろい', 'shiroi', 'white'], ['すき', 'suki', 'liked, a favourite']],
    questions: [{ q: 'What colour is the cat?', choices: ['White', 'Black', 'Red', 'Blue'], answer: 'White' }, { q: 'What does the cat like?', choices: ['Fish', 'Milk', 'Rice', 'Birds'], answer: 'Fish' }] },
  { id: 'p3', title: 'The weekend', text: 'どようびに ともだちと えいがを みます。にちようびは うちで ほんを よみます。',
    gloss: [['どようび', 'doyoubi', 'Saturday'], ['にちようび', 'nichiyoubi', 'Sunday'], ['えいが', 'eiga', 'movie'], ['うち', 'uchi', 'home']],
    questions: [{ q: 'What happens on Saturday?', choices: ['Watching a movie with a friend', 'Reading at home', 'Going to school', 'Drinking tea'], answer: 'Watching a movie with a friend' }, { q: 'Where does the writer read on Sunday?', choices: ['At home', 'At school', 'At a library', 'In a park'], answer: 'At home' }] },
]


// ─── Quiz logic (pure functions, no UI) ───────────────────────
// Everything lives inside one ALL_CAPS object on purpose: the engine writes ALL_CAPS exports to
// constants.tsx, which the generated hooks file can import. Plain functions would land in utils.tsx,
// which hooks cannot import.
export const LOGIC = (() => {
  const DAY = 86400000
  const shuffle = (a: any[]): any[] => {
    const b = a.slice()
    for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = b[i]; b[i] = b[j]; b[j] = t }
    return b
  }
  const PAIRS: [string, string][] = [['shi', 'si'], ['chi', 'ti'], ['tsu', 'tu'], ['sha', 'sya'], ['shu', 'syu'], ['sho', 'syo'], ['cha', 'tya'], ['chu', 'tyu'], ['cho', 'tyo'], ['ja', 'zya'], ['ju', 'zyu'], ['jo', 'zyo'], ['ji', 'zi'], ['fu', 'hu']]
  // Typed answers: agreed romaji variants (shi/si, tsu/tu, ji/zi ...) and, for words, long vowel spellings.
  const norm = (s: string, loose?: boolean) => {
    let t = (s || '').toLowerCase().normalize('NFC').replace(/[\s'\u2019\-.,]/g, '')
    t = t.replace(/ā/g, 'a').replace(/ī/g, 'i').replace(/ū/g, 'u').replace(/ē/g, 'e').replace(/ō/g, 'o')
    t = t.replace(/jya/g, 'zya').replace(/jyu/g, 'zyu').replace(/jyo/g, 'zyo')
    for (const p of PAIRS) t = t.split(p[0]).join(p[1])
    if (loose) t = t.replace(/ou/g, 'o').replace(/oo/g, 'o').replace(/uu/g, 'u')
    return t
  }
  const matches = (input: string, accepted: string[], loose?: boolean) => {
    const raw = (input || '').trim()
    if (!raw) return false
    if (accepted.includes(raw)) return true
    const n = norm(raw, loose)
    return accepted.some((a) => norm(a, loose) === n)
  }

  const schedule = (prev: Review | undefined, key: string, skill: Skill, item: string, ok: boolean, now: number): Review => {
    const r: Review = prev ?? { key, skill, item, due: now, interval: 0, ease: 2.3, reps: 0, lapses: 0, last: 0, seen: 0 }
    if (ok) {
      const reps = r.reps + 1
      const interval = reps === 1 ? 1 : reps === 2 ? 3 : Math.max(r.interval + 1, Math.round(r.interval * r.ease))
      return { ...r, reps, interval, ease: Math.min(2.8, r.ease + 0.05), due: now + interval * DAY, last: now, seen: r.seen + 1 }
    }
    // A wrong answer comes back in ten minutes and the interval starts over.
    return { ...r, reps: 0, interval: 0, lapses: r.lapses + 1, ease: Math.max(1.4, r.ease - 0.2), due: now + 10 * 60 * 1000, last: now, seen: r.seen + 1 }
  }

  const toRomaji = (input: string) => {
    const s = (input || '').replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
    const table = new Map<string, string>()
    for (const k of KANA) if (k.script === 'hiragana') table.set(k.g, k.r)
    let out = ''
    let i = 0
    let small = false
    while (i < s.length) {
      const c = s[i]
      if (c === 'っ') { small = true; i++; continue }
      if (c === 'ー') { const last = out[out.length - 1]; if (last) out += last; i++; continue }
      let r = table.get(s.slice(i, i + 2))
      let step = 2
      if (!r) { r = table.get(c); step = 1 }
      if (!r) { i++; continue }
      if (small) { out += r.startsWith('ch') ? 't' : r[0]; small = false }
      out += r
      i += step
    }
    return out
  }

  const kanaChoices = (item: KanaItem, label: (k: KanaItem) => string, skipSameSound: boolean) => {
    const want = label(item)
    const used = new Set<string>([want])
    const out: string[] = [want]
    const conf = CONFUSABLES.filter((p) => p.includes(item.g)).map((p) => (p[0] === item.g ? p[1] : p[0]))
    const confItems = conf.map((g) => KANA_MAP.get(g)).filter((k) => !!k) as KanaItem[]
    const near = KANA.filter((k) => k.script === item.script && k.group === item.group && k.g !== item.g)
    const rest = KANA.filter((k) => k.script === item.script && k.kind === item.kind && k.g !== item.g)
    for (const k of [...confItems, ...shuffle(near), ...shuffle(rest)]) {
      if (skipSameSound && k.r === item.r) continue
      const l = label(k)
      if (used.has(l)) continue
      used.add(l)
      out.push(l)
      if (out.length >= 4) break
    }
    return shuffle(out) as string[]
  }

  const kanaQ = (item: KanaItem, skill0: Skill, n: number): Question | null => {
    const skill: Skill = skill0 === 'reading' || skill0 === 'writing' ? 'recognition' : skill0
    if ((skill === 'recall' || skill === 'listening') && AMBIG.has(item.g)) return null
    const base = { id: item.g + ':' + skill + ':' + n, item: item.g, skill, kind: 'kana' as const }
    if (skill === 'recognition') return { ...base, prompt: item.g, promptKind: 'glyph', choices: kanaChoices(item, (k) => k.r, false), answer: item.r, accepted: [item.r, ...item.alt] }
    if (skill === 'recall') return { ...base, prompt: item.r, promptKind: 'romaji', choices: kanaChoices(item, (k) => k.g, true), answer: item.g, accepted: [item.g] }
    if (skill === 'listening') return { ...base, prompt: '', promptKind: 'audio', speak: item.g, choices: kanaChoices(item, (k) => k.g, true), answer: item.g, accepted: [item.g] }
    return { ...base, prompt: item.g, promptKind: 'glyph', answer: item.r, accepted: [item.r, ...item.alt] }
  }

  const wordChoices = (w: WordItem, words: WordItem[], pick: (x: WordItem) => string) => {
    const want = pick(w)
    const used = new Set<string>([want])
    const out = [want]
    for (const x of shuffle(words.filter((y) => y.id !== w.id))) {
      const l = pick(x)
      if (!l || used.has(l)) continue
      used.add(l)
      out.push(l)
      if (out.length >= 4) break
    }
    return out.length >= 3 ? (shuffle(out) as string[]) : null
  }

  const wordQ = (w: WordItem, skill0: Skill, words: WordItem[], n: number): Question | null => {
    const item = 'w:' + w.id
    const skill: Skill = skill0 === 'writing' ? 'typing' : skill0
    const base = { id: item + ':' + skill + ':' + n, item, skill, kind: 'word' as const }
    if (skill === 'recognition') {
      const c = wordChoices(w, words, (x) => x.meaning)
      return c ? { ...base, prompt: w.kanji || w.kana, promptKind: 'word', choices: c, answer: w.meaning, accepted: [w.meaning] } : null
    }
    if (skill === 'recall') {
      const c = wordChoices(w, words, (x) => x.kana)
      return c ? { ...base, prompt: w.meaning, promptKind: 'meaning', choices: c, answer: w.kana, accepted: [w.kana] } : null
    }
    if (skill === 'listening') {
      const c = wordChoices(w, words, (x) => x.meaning)
      return c ? { ...base, prompt: '', promptKind: 'audio', speak: w.kana, choices: c, answer: w.meaning, accepted: [w.meaning] } : null
    }
    if (skill === 'reading') {
      if (!w.kanji) return null
      const c = wordChoices(w, words, (x) => x.kana)
      return c ? { ...base, prompt: w.kanji, promptKind: 'word', choices: c, answer: w.kana, accepted: [w.kana] } : null
    }
    return { ...base, skill: 'typing', prompt: w.meaning, promptKind: 'meaning', answer: w.kana + ' (' + w.romaji + ')', accepted: [w.romaji, w.kana, w.kanji].filter((x) => !!x), loose: true }
  }

  const dueList = (reviews: Record<string, Review>, now: number): Review[] =>
    Object.values(reviews).filter((r) => r.due <= now && r.skill !== 'writing' && !r.item.startsWith('r:')).sort((a, b) => a.due - b.due)

  const weak = (attempts: Attempt[], limit?: number) => {
    const m = new Map<string, { item: string; miss: number; tot: number }>()
    for (const a of attempts.slice(-600)) {
      const e = m.get(a.item) ?? { item: a.item, miss: 0, tot: 0 }
      e.tot += 1
      if (!a.ok) e.miss += 1
      m.set(a.item, e)
    }
    return [...m.values()].filter((e) => e.miss >= 2 && e.miss / e.tot >= 0.3).sort((a, b) => b.miss - a.miss || b.miss / b.tot - a.miss / a.tot).slice(0, limit ?? 8)
  }

  const pickFrom = (want: string, list: string[]) => {
    const used = new Set<string>([want])
    const out = [want]
    for (const l of shuffle(list)) { if (!l || used.has(l)) continue; used.add(l); out.push(l); if (out.length >= 4) break }
    return out.length >= 3 ? (shuffle(out) as string[]) : null
  }

  const kanjiQ = (k: KanjiItem, skill0: Skill, n: number): Question | null => {
    const ok: Skill[] = ['recognition', 'recall', 'reading', 'typing', 'listening']
    const skill: Skill = ok.includes(skill0) ? skill0 : 'recognition'
    const others = KANJI.filter((x) => x.g !== k.g)
    const base = { id: k.g + ':' + skill + ':' + n, item: k.g, skill, kind: 'kanji' as const }
    if (skill === 'recognition') { const c = pickFrom(k.meaning, others.map((x) => x.meaning)); return c ? { ...base, prompt: k.g, promptKind: 'glyph', choices: c, answer: k.meaning, accepted: [k.meaning] } : null }
    if (skill === 'recall') { const c = pickFrom(k.g, others.map((x) => x.g)); return c ? { ...base, prompt: k.meaning, promptKind: 'meaning', choices: c, answer: k.g, accepted: [k.g] } : null }
    if (skill === 'reading') { const c = pickFrom(k.ex[1], others.map((x) => x.ex[1])); return c ? { ...base, prompt: k.ex[0], promptKind: 'word', choices: c, answer: k.ex[1], accepted: [k.ex[1]] } : null }
    if (skill === 'listening') { const c = pickFrom(k.ex[0], others.map((x) => x.ex[0])); return c ? { ...base, prompt: '', promptKind: 'audio', speak: k.ex[1], choices: c, answer: k.ex[0], accepted: [k.ex[0]] } : null }
    return { ...base, prompt: k.ex[0], promptKind: 'word', answer: k.ex[1] + ' (' + k.ex[2] + ')', accepted: [k.ex[2], k.ex[1]], loose: true }
  }

  const grammarQ = (key: string, n: number): Question | null => {
    const e = GRAMMAR_ITEMS.get(key)
    if (!e) return null
    return { id: key + ':' + n, item: key, skill: 'recognition', kind: 'grammar', prompt: e.ex.s, promptKind: 'sentence', sub: e.ex.en, choices: shuffle(e.ex.choices) as string[], answer: e.ex.answer, accepted: [e.ex.answer] }
  }

  const sentenceQ = (key: string, skill0: Skill, n: number): Question | null => {
    const s = SENTENCE_MAP.get(key)
    if (!s) return null
    const joined = s.chunks.join('')
    const skill: Skill = skill0 === 'dictation' || skill0 === 'listening' ? skill0 : 'sentence'
    const base = { id: key + ':' + skill + ':' + n, item: key, skill, kind: 'sentence' as const, speak: joined }
    if (skill === 'listening') {
      const c = pickFrom(s.en, SENTENCE_LIST.filter((x) => x.id !== s.id).map((x) => x.en))
      return c ? { ...base, prompt: '', promptKind: 'audio', choices: c, answer: s.en, accepted: [s.en] } : null
    }
    let bank = shuffle(s.chunks) as string[]
    for (let t = 0; t < 5 && bank.join('') === joined && bank.length > 1; t++) bank = shuffle(s.chunks) as string[]
    return { ...base, prompt: skill === 'dictation' ? '' : s.en, promptKind: skill === 'dictation' ? 'audio' : 'meaning', sub: s.romaji, chunks: s.chunks, bank, answer: joined, accepted: [joined] }
  }

  const kindOf = (item: string, wordMap: Map<string, WordItem>) =>
    item.startsWith('w:') ? (wordMap.has(item) ? 'word' : '') : item.startsWith('g:') ? (GRAMMAR_ITEMS.has(item) ? 'grammar' : '') : item.startsWith('s:') ? (SENTENCE_MAP.has(item) ? 'sentence' : '') : KANJI_MAP.has(item) ? 'kanji' : KANA_MAP.has(item) ? 'kana' : ''

  const rotFor = (kind: string): Skill[] =>
    kind === 'word' ? ['reading', 'recognition', 'recall', 'typing', 'listening'] : kind === 'kanji' ? ['recognition', 'recall', 'reading', 'typing', 'listening'] : kind === 'sentence' ? ['sentence', 'dictation', 'listening'] : kind === 'grammar' ? ['recognition'] : ['recognition', 'recall', 'typing', 'listening']

  const build = (cfg: QuizConfig, st: { reviews: Record<string, Review>; attempts: Attempt[]; words: WordItem[] }, now: number): Question[] => {
    const wordMap = new Map<string, WordItem>(st.words.map((w): [string, WordItem] => ['w:' + w.id, w]))
    const src = cfg.source
    let tasks: { item: string; skill?: Skill }[] = []
    if (src === 'due') tasks = dueList(st.reviews, now).map((r) => ({ item: r.item, skill: r.skill }))
    else {
      let ids: string[] = []
      if (src === 'hiragana' || src === 'katakana') ids = KANA.filter((k) => k.script === src && k.kind !== 'youon').map((k) => k.g)
      else if (src === 'both') ids = KANA.filter((k) => k.kind !== 'youon').map((k) => k.g)
      else if (src === 'youon') ids = KANA.filter((k) => k.kind === 'youon').map((k) => k.g)
      else if (src.startsWith('group:')) ids = (GROUPS.find((g) => g.id === src.slice(6)) ?? { items: [] as string[] }).items
      else if (src === 'keys') ids = cfg.keys ?? []
      else if (src === 'weak') ids = weak(st.attempts, 20).map((e) => e.item)
      else if (src === 'words') ids = st.words.map((w) => 'w:' + w.id)
      else if (src === 'kanji') ids = KANJI.map((k) => k.g)
      else if (src === 'grammar') ids = [...GRAMMAR_ITEMS.keys()]
      else if (src.startsWith('lesson:')) ids = [...GRAMMAR_ITEMS.keys()].filter((k) => k.startsWith('g:' + src.slice(7) + ':'))
      else if (src === 'sentences') ids = SENTENCE_LIST.map((x) => 's:' + x.id)
      else if (src.startsWith('tag:')) ids = st.words.filter((w) => w.tags.split(',').map((t) => t.trim()).includes(src.slice(4))).map((w) => 'w:' + w.id)
      tasks = ids.map((item) => ({ item }))
    }
    tasks = tasks.filter((t) => kindOf(t.item, wordMap) !== '')
    const revs = Object.values(st.reviews)
    const dueSet = new Set(revs.filter((r) => r.due <= now).map((r) => r.item))
    const seen = new Set(revs.map((r) => r.item))
    const sorted = [
      ...shuffle(tasks.filter((t) => dueSet.has(t.item))),
      ...shuffle(tasks.filter((t) => !dueSet.has(t.item) && !seen.has(t.item))),
      ...shuffle(tasks.filter((t) => !dueSet.has(t.item) && seen.has(t.item))),
    ] as { item: string; skill?: Skill }[]
    const picks: { item: string; skill?: Skill }[] = []
    let pass = 0
    while (sorted.length > 0 && picks.length < cfg.count && pass < 4) {
      for (const t of sorted) { if (picks.length < cfg.count) picks.push(t) }
      pass++
    }
    const out: Question[] = []
    let n = 0
    picks.forEach((t, i) => {
      const kind = kindOf(t.item, wordMap)
      const rot = rotFor(kind)
      let skill: Skill = t.skill ?? rot[0]
      if (!t.skill || t.skill === 'writing') {
        if (cfg.mode === 'mixed' || cfg.mode === 'exam') { skill = rot[n % rot.length]; n++ }
        else if (cfg.mode === 'speed') skill = rot.includes('recognition') ? 'recognition' : rot[0]
        else skill = rot.includes(cfg.mode as Skill) ? (cfg.mode as Skill) : rot[0]
      }
      let q: Question | null = null
      if (kind === 'word') { const w = wordMap.get(t.item) as WordItem; q = wordQ(w, skill, st.words, i) ?? wordQ(w, 'typing', st.words, i) }
      else if (kind === 'kana') { const k = KANA_MAP.get(t.item) as KanaItem; q = kanaQ(k, skill, i) ?? kanaQ(k, 'recognition', i) }
      else if (kind === 'kanji') { const k = KANJI_MAP.get(t.item) as KanjiItem; q = kanjiQ(k, skill, i) ?? kanjiQ(k, 'typing', i) }
      else if (kind === 'grammar') q = grammarQ(t.item, i)
      else if (kind === 'sentence') q = sentenceQ(t.item, skill, i) ?? sentenceQ(t.item, 'sentence', i)
      if (q) out.push(q)
    })
    return out
  }

  // Handwriting check. Both the strokes and the reference are shifted and scaled to the same box, so size and position do not matter.
  // It compares stroke count, direction and the shape of each stroke in order. It is a guide, and the learner can overrule it.
  const resample = (p: number[][], n: number): number[][] => {
    const L = [0]
    for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]))
    const T = L[L.length - 1]
    if (T < 1e-6 || p.length < 2) return Array.from({ length: n }, () => p[0])
    const out: number[][] = []
    let j = 0
    for (let k = 0; k < n; k++) {
      const d = (T * k) / (n - 1)
      while (j < L.length - 2 && L[j + 1] < d) j++
      const seg = L[j + 1] - L[j] || 1
      const f = (d - L[j]) / seg
      out.push([p[j][0] + (p[j + 1][0] - p[j][0]) * f, p[j][1] + (p[j + 1][1] - p[j][1]) * f])
    }
    return out
  }
  const fit = (strokes: number[][][]) => {
    let a = 1e9, b = 1e9, c = -1e9, d = -1e9
    for (const s of strokes) for (const p of s) { a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]) }
    const sc = Math.max(c - a, d - b, 12)
    const cx = (a + c) / 2, cy = (b + d) / 2
    return strokes.map((s) => s.map((p) => [(p[0] - cx) / sc, (p[1] - cy) / sc]))
  }
  const gradeStrokes = (user: number[][][], ref: number[][][]) => {
    if (!ref || ref.length === 0) return { pass: false, score: 0, hints: ['No stroke data for this character. Grade yourself.'], unknown: true }
    if (user.length === 0) return { pass: false, score: 0, hints: ['Draw the character first.'], unknown: false }
    const N = 16
    const u = fit(user.map((s) => resample(s.length ? s : [[0, 0]], N)))
    const r = fit(ref.map((s) => resample(s, N)))
    const hints: string[] = []
    const n = Math.min(u.length, r.length)
    let total = 0
    for (let i = 0; i < n; i++) {
      let dist = 0
      for (let k = 0; k < N; k++) dist += Math.hypot(u[i][k][0] - r[i][k][0], u[i][k][1] - r[i][k][1])
      dist /= N
      const fwd = Math.hypot(u[i][0][0] - r[i][0][0], u[i][0][1] - r[i][0][1]) + Math.hypot(u[i][N - 1][0] - r[i][N - 1][0], u[i][N - 1][1] - r[i][N - 1][1])
      const rev = Math.hypot(u[i][0][0] - r[i][N - 1][0], u[i][0][1] - r[i][N - 1][1]) + Math.hypot(u[i][N - 1][0] - r[i][0][0], u[i][N - 1][1] - r[i][0][1])
      if (rev < fwd * 0.7 && rev < 0.5) hints.push('Stroke ' + (i + 1) + ' runs the other way.')
      total += Math.max(0, 1 - dist / 0.22)
    }
    const score = total / Math.max(u.length, r.length)
    if (u.length !== r.length) hints.unshift('Expected ' + r.length + ' strokes, you drew ' + u.length + '.')
    else if (score < 0.6) hints.push('The strokes are in the right count but the shapes drift from the model.')
    return { pass: u.length === r.length && score >= 0.6 && hints.length === 0, score, hints, unknown: false }
  }

  // Which kana a wrong answer pointed at: choice questions store a reading or a glyph.
  const glyphOf = (a: Attempt): string | null => {
    if (!a.ans) return null
    if (KANA_MAP.has(a.ans)) return a.ans
    const base = KANA_MAP.get(a.item)
    if (!base) return null
    const hit = KANA.find((k) => k.script === base.script && k.r === a.ans && k.g !== base.g)
    return hit ? hit.g : null
  }
  const confused = (attempts: Attempt[], limit?: number) => {
    const m = new Map<string, { a: string; b: string; n: number }>()
    for (const t of attempts.slice(-800)) {
      if (t.ok || !KANA_MAP.has(t.item)) continue
      const g = glyphOf(t)
      if (!g || g === t.item) continue
      const pair = [t.item, g].sort()
      const key = pair[0] + pair[1]
      const e = m.get(key) ?? { a: pair[0], b: pair[1], n: 0 }
      e.n += 1
      m.set(key, e)
    }
    return [...m.values()].sort((x, y) => y.n - x.n).slice(0, limit ?? 5)
  }

  const skillStats = (attempts: Attempt[]) => {
    const skills: Skill[] = ['recognition', 'recall', 'typing', 'listening', 'reading', 'writing', 'sentence', 'dictation']
    return skills.map((skill) => {
      const list = attempts.filter((a) => a.skill === skill)
      const good = list.filter((a) => a.ok)
      const avgMs = good.length ? Math.round(good.reduce((s, a) => s + a.ms, 0) / good.length) : 0
      return { skill, n: list.length, ok: good.length, avgMs }
    })
  }

  const startOfToday = (now: number) => { const d = new Date(now); d.setHours(0, 0, 0, 0); return d.getTime() }
  const forecast = (reviews: Record<string, Review>, now: number) => {
    const start = startOfToday(now)
    const days = [0, 0, 0, 0, 0, 0, 0]
    for (const r of Object.values(reviews)) {
      if (r.skill === 'writing') continue
      const idx = r.due <= now ? 0 : Math.min(6, Math.floor((r.due - start) / DAY))
      days[Math.max(0, idx)] += 1
    }
    return days
  }
  const minutesToday = (sessions: Session[], now: number) => {
    const start = startOfToday(now)
    return sessions.filter((s) => s.t >= start).reduce((sum, s) => sum + s.ms, 0) / 60000
  }
  // 0 new, 1 seen, 2 getting there, 3 solid
  const mastery = (reviews: Record<string, Review>, g: string) => {
    let best = -1
    for (const r of Object.values(reviews)) if (r.item === g) best = Math.max(best, r.interval)
    return best < 0 ? 0 : best >= 14 ? 3 : best >= 3 ? 2 : 1
  }
  const nextGroup = (lessons: Record<string, number>): GroupItem | null => {
    const open = GROUPS.find((g) => (lessons[g.id] ?? -1) < 80)
    return open ?? null
  }
  const label = (item: string, words: WordItem[]) => {
    if (item.startsWith('g:')) { const e = GRAMMAR_ITEMS.get(item); return e ? e.lesson.short : item }
    if (item.startsWith('s:')) { const x = SENTENCE_MAP.get(item); return x ? x.en : item }
    if (item.startsWith('w:')) { const w = words.find((x) => 'w:' + x.id === item); return w ? w.kana : item }
    return item
  }

  const sanitize = (d: any) => {
    const num = (v: any, f: number) => (typeof v === 'number' && isFinite(v) ? v : f)
    const s = d && typeof d === 'object' ? d : {}
    const set = s.settings && typeof s.settings === 'object' ? s.settings : {}
    const settings: Settings = {
      onboarded: !!set.onboarded, level: typeof set.level === 'string' ? set.level : 'zero',
      dailyMinutes: [5, 10, 20, 30].includes(set.dailyMinutes) ? set.dailyMinutes : 10, romaji: set.romaji !== false,
      theme: set.theme === 'light' || set.theme === 'dark' ? set.theme : 'system', speak: set.speak !== false,
      timerSeconds: [0, 5, 10].includes(set.timerSeconds) ? set.timerSeconds : 0, slow: !!set.slow,
    }
    const reviews: Record<string, Review> = {}
    if (s.reviews && typeof s.reviews === 'object') for (const k of Object.keys(s.reviews)) { const r = s.reviews[k]; if (r && typeof r.item === 'string' && typeof r.skill === 'string') reviews[k] = { key: k, skill: r.skill, item: r.item, due: num(r.due, 0), interval: num(r.interval, 0), ease: num(r.ease, 2.3), reps: num(r.reps, 0), lapses: num(r.lapses, 0), last: num(r.last, 0), seen: num(r.seen, 0) } }
    const attempts: Attempt[] = Array.isArray(s.attempts) ? s.attempts.filter((a: any) => a && typeof a.item === 'string').slice(-1500) : []
    const sessions: Session[] = Array.isArray(s.sessions) ? s.sessions.filter((a: any) => a && typeof a.id === 'string').slice(-200) : []
    const words: WordItem[] = Array.isArray(s.words) ? s.words.filter((w: any) => w && typeof w.id === 'string' && typeof w.kana === 'string' && typeof w.meaning === 'string') : []
    const lessons: Record<string, number> = {}
    if (s.lessons && typeof s.lessons === 'object') for (const k of Object.keys(s.lessons)) lessons[k] = num(s.lessons[k], 0)
    const recordings: Record<string, string> = {}
    if (s.recordings && typeof s.recordings === 'object') for (const k of Object.keys(s.recordings)) if (typeof s.recordings[k] === 'string') recordings[k] = s.recordings[k]
    return { settings, reviews, attempts, sessions, words, lessons, recordings, updatedAt: num(s.updatedAt, 0), syncedAt: num(s.syncedAt, 0), deviceId: typeof s.deviceId === 'string' ? s.deviceId : '' }
  }

  return { gradeStrokes, shuffle, norm, matches, schedule, toRomaji, build, dueList, weak, confused, skillStats, forecast, minutesToday, mastery, nextGroup, label, sanitize, startOfToday }
})()


// ─── Local first store ────────────────────────────────────────
// The phone is the source of truth. It is saved to AsyncStorage after every change.
// Signing in only copies one snapshot to the server (see the sync screen).
export const useStudy = create<StudyState>((set, get) => {
  const pick = (s: StudyState) => ({ v: 1, settings: s.settings, reviews: s.reviews, attempts: s.attempts, sessions: s.sessions, words: s.words, lessons: s.lessons, recordings: s.recordings, updatedAt: s.updatedAt, syncedAt: s.syncedAt, deviceId: s.deviceId })
  const save = () => {
    if (PERSIST.timer) clearTimeout(PERSIST.timer)
    PERSIST.timer = setTimeout(async () => {
      const s = get()
      // If the saved copy could not be read, writing would replace data that may still exist. Wait for the learner to decide.
      if (s.readFailed) return
      try {
        await AsyncStorage.setItem(STORE_KEY, JSON.stringify(pick(s)))
        if (s.saveError) set({ saveError: false })
      } catch {
        set({ saveError: true })
      }
    }, 250)
  }
  const touch = (patch: Partial<StudyState>) => { set({ ...patch, updatedAt: Date.now() }); save() }
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6)

  return {
    ready: false, loading: false, readFailed: false, saveError: false,
    settings: DEFAULT_SETTINGS, reviews: {}, attempts: [], sessions: [], words: [], lessons: {}, recordings: {}, updatedAt: 0, syncedAt: 0, deviceId: '',

    load: async () => {
      if (get().ready || get().loading) return
      set({ loading: true })
      let readFailed = false
      try {
        const raw = await AsyncStorage.getItem(STORE_KEY)
        if (raw) set({ ...LOGIC.sanitize(JSON.parse(raw)) })
      } catch {
        readFailed = true
      }
      set({ ready: true, loading: false, readFailed, deviceId: get().deviceId || Math.random().toString(36).slice(2, 10) })
      if (!readFailed) save()
    },

    updateSettings: (p) => touch({ settings: { ...get().settings, ...p } }),

    answer: (q, ans, ok, ms) => {
      const s = get()
      const t = Date.now()
      const key = q.skill + ':' + q.item
      const rev = LOGIC.schedule(s.reviews[key], key, q.skill, q.item, ok, t)
      const attempts = [...s.attempts, { t, item: q.item, skill: q.skill, ok, ms, ans, exp: q.answer }].slice(-1500)
      touch({ reviews: { ...s.reviews, [key]: rev }, attempts })
    },

    finishSession: (sess) => {
      const s = get()
      const lessons = { ...s.lessons }
      if (sess.source.startsWith('group:') && !sess.stopped && sess.total > 0) {
        const id = sess.source.slice(6)
        lessons[id] = Math.max(lessons[id] ?? 0, Math.round((sess.correct / sess.total) * 100))
      }
      touch({ sessions: [...s.sessions, sess].slice(-200), lessons })
    },

    addWord: (w) => {
      const id = newId()
      touch({ words: [{ ...w, id, added: Date.now() }, ...get().words] })
      return id
    },
    updateWord: (id, w) => touch({ words: get().words.map((x) => (x.id === id ? { ...x, ...w } : x)) }),
    removeWord: (id) => {
      const s = get()
      const item = 'w:' + id
      const reviews: Record<string, Review> = {}
      for (const k of Object.keys(s.reviews)) if (s.reviews[k].item !== item) reviews[k] = s.reviews[k]
      touch({ words: s.words.filter((x) => x.id !== id), reviews })
    },
    addStarterWords: () => {
      const s = get()
      const have = new Set(s.words.map((w) => w.kana))
      const fresh: WordItem[] = STARTER_WORDS.filter((w) => !have.has(w[1])).map((w) => ({ id: 's-' + w[0], kana: w[1], kanji: w[2], romaji: w[3], meaning: w[4], sentence: w[5], sentenceMeaning: w[6], tags: w[7], difficulty: w[8], notes: '', added: Date.now() }))
      if (fresh.length > 0) touch({ words: [...fresh, ...s.words] })
      return fresh.length
    },

    exportData: () => JSON.stringify({ app: 'kakitori', ...pick(get()), recordings: {} }),
    importData: (json) => {
      try {
        const d = JSON.parse(json)
        if (!d || typeof d !== 'object' || d.app !== 'kakitori') return { ok: false, message: 'This is not a Kakitori backup.' }
        const clean = LOGIC.sanitize(d)
        touch({ ...clean, recordings: get().recordings, settings: { ...clean.settings, onboarded: true }, readFailed: false })
        return { ok: true, message: 'Backup restored. ' + Object.keys(clean.reviews).length + ' review states and ' + clean.words.length + ' words.' }
      } catch {
        return { ok: false, message: 'The pasted text could not be read as a backup.' }
      }
    },
    replaceFromCloud: (json, at) => {
      try {
        const d = JSON.parse(json)
        if (!d || typeof d !== 'object' || d.app !== 'kakitori') return false
        const clean = LOGIC.sanitize(d)
        set({ ...clean, recordings: get().recordings, updatedAt: at, syncedAt: at, deviceId: get().deviceId, readFailed: false })
        save()
        return true
      } catch {
        return false
      }
    },
    markSynced: (at) => { set({ syncedAt: at }); save() },

    resetAll: () => {
      const id = get().deviceId
      set({ settings: { ...DEFAULT_SETTINGS, onboarded: true }, reviews: {}, attempts: [], sessions: [], words: [], lessons: {}, recordings: {}, updatedAt: Date.now(), syncedAt: 0, deviceId: id, readFailed: false })
      save()
    },
    startFresh: () => { set({ readFailed: false }); save() },
    setRecording: (item, uri) => { set({ recordings: { ...get().recordings, [item]: uri } }); save() },
  }
})

export const useTheme = () => {
  const mode = useStudy((s) => s.settings.theme)
  const sys = useColorScheme()
  const dark = mode === 'dark' || (mode === 'system' && sys === 'dark')
  return dark ? THEMES.dark : THEMES.light
}

export const useNav = () => {
  const r = useRouter()
  const to = (p: string) => (p ? '/kakitori/' + p : '/kakitori') as any
  return {
    go: (p: string) => r.push(to(p)),
    replace: (p: string) => r.replace(to(p)),
    back: () => { if (r.canGoBack()) r.back(); else r.replace(to('')) },
  }
}

export const useReducedMotion = () => {
  const [on, setOn] = useState(false)
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setOn).catch(() => setOn(false))
  }, [])
  return on
}

export const useSpeak = () => {
  const [failed, setFailed] = useState(false)
  const slow = useStudy((s) => s.settings.slow)
  const speak = useCallback((text: string) => {
    try { Speech.stop(); Speech.speak(text, { language: 'ja-JP', rate: slow ? 0.55 : 0.9, onError: () => setFailed(true) }); setFailed(false) } catch { setFailed(true) }
  }, [slow])
  return { speak, failed }
}


// ─── Interface pieces (soft pink desk: blush, cream cards, a rose sun) ───
const KANA_RE = /[\u3040-\u30ff]/

export const Seal = ({ ch, size, tone, label }: { ch: string; size?: number; tone?: 'red' | 'ink'; label?: string }) => {
  const T = useTheme()
  const s = size ?? 56
  const filled = (tone ?? 'red') === 'red'
  return (
    <View accessible={!!label} accessibilityLabel={label} style={{ width: s, height: s, borderRadius: s / 2, backgroundColor: filled ? T.seal : 'transparent', borderWidth: filled ? 0 : 2, borderColor: T.ink, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: SERIF, fontSize: s * 0.42, fontWeight: '700', color: filled ? T.onSeal : T.ink, includeFontPadding: false }}>{ch}</Text>
    </View>
  )
}

// The sun stamp lands once per answer. With reduced motion it simply appears.
export const Stamp = ({ ok }: { ok: boolean }) => {
  const reduce = useReducedMotion()
  const sc = useRef(new Animated.Value(1.5)).current
  const op = useRef(new Animated.Value(0)).current
  useEffect(() => {
    if (reduce) { sc.setValue(1); op.setValue(1); return }
    Animated.parallel([
      Animated.timing(sc, { toValue: 1, duration: 160, useNativeDriver: true }),
      Animated.timing(op, { toValue: 1, duration: 160, useNativeDriver: true }),
    ]).start()
  }, [reduce])
  return (
    <Animated.View style={{ opacity: op, transform: [{ scale: sc }] }}>
      <Seal ch={ok ? '合' : '再'} tone={ok ? 'red' : 'ink'} size={68} label={ok ? 'Correct' : 'Not yet'} />
    </Animated.View>
  )
}

// Dot matrix wordmark, drawn from a 5 by 7 grid.
export const DOT_FONT: Record<string, string[]> = {
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
}
export const DotWord = ({ text, pitch, color }: { text: string; pitch?: number; color?: string }) => {
  const T = useTheme()
  const d = pitch ?? 5
  const letters = Array.from(text.toUpperCase()).filter((c) => !!DOT_FONT[c])
  const w = letters.length * 7 * d
  const dots: React.ReactNode[] = []
  letters.forEach((c, li) => {
    DOT_FONT[c].forEach((row, y) => {
      Array.from(row).forEach((v, x) => {
        if (v === '1') dots.push(<Circle key={li + '-' + x + '-' + y} cx={(li * 7 + x) * d + d / 2} cy={y * d + d / 2} r={d * 0.34} fill={color ?? T.ink} />)
      })
    })
  })
  return <Svg accessible accessibilityLabel={text} width={w} height={7 * d}>{dots}</Svg>
}

export const Btn = ({ label, onPress, kind, disabled, icon, a11y }: { label: string; onPress: () => void; kind?: 'ink' | 'seal' | 'line' | 'quiet' | 'danger'; disabled?: boolean; icon?: any; a11y?: string }) => {
  const T = useTheme()
  const k = kind ?? 'ink'
  const bg = k === 'ink' ? T.ink : k === 'seal' ? T.sealText : 'transparent'
  const fg = k === 'ink' ? T.onInk : k === 'seal' ? (T.dark ? '#1D1418' : '#FFF9F6') : k === 'danger' ? T.sealText : T.ink
  const border = k === 'line' ? T.ink : k === 'danger' ? T.sealText : 'transparent'
  const Icon = icon
  return (
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={a11y ?? label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} activeOpacity={0.8}
      style={{ minHeight: 52, borderRadius: 26, paddingHorizontal: 22, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, backgroundColor: bg, borderWidth: 1.5, borderColor: border, opacity: disabled ? 0.4 : 1 }}>
      {Icon ? <Icon size={18} color={fg} strokeWidth={2} /> : null}
      <Text style={{ fontSize: 16, fontWeight: '600', color: fg }}>{label}</Text>
    </TouchableOpacity>
  )
}

export const IconBtn = ({ icon, label, onPress }: { icon: any; label: string; onPress: () => void }) => {
  const T = useTheme()
  const Icon = icon
  return (
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' }}>
      <Icon size={24} color={T.ink} strokeWidth={1.8} />
    </TouchableOpacity>
  )
}

export const Section = ({ title, right, children }: { title: string; right?: React.ReactNode; children?: React.ReactNode }) => {
  const T = useTheme()
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text accessibilityRole="header" style={{ fontSize: 18, fontWeight: '700', color: T.ink }}>{title}</Text>
        {right}
      </View>
      {children}
    </View>
  )
}

export const Row = ({ title, sub, onPress, right, lead }: { title: string; sub?: string; onPress?: () => void; right?: React.ReactNode; lead?: React.ReactNode }) => {
  const T = useTheme()
  const inner = (
    <View style={{ minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, paddingHorizontal: 18 }}>
      {lead}
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 16, fontWeight: '600', color: T.ink }}>{title}</Text>
        {sub ? <Text style={{ fontSize: 14, color: T.sub, marginTop: 2, lineHeight: 20 }}>{sub}</Text> : null}
      </View>
      {right ?? (onPress ? <ChevronRight size={20} color={T.sub} /> : null)}
    </View>
  )
  const box = { backgroundColor: T.card, borderRadius: 24, ...LIFT(T) }
  return onPress
    ? <Pressable accessibilityRole="button" accessibilityLabel={title + (sub ? '. ' + sub : '')} onPress={onPress} style={box}>{inner}</Pressable>
    : <View style={box}>{inner}</View>
}

export const Segmented = ({ options, value, onChange, label }: { options: { key: string; label: string }[]; value: string; onChange: (k: string) => void; label?: string }) => {
  const T = useTheme()
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map((o) => {
        const on = o.key === value
        return (
          <Pressable key={o.key} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={o.label} onPress={() => onChange(o.key)}
            style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: on ? T.ink : T.card, flexDirection: 'row', alignItems: 'center', gap: 6, ...(on ? {} : LIFT(T)) }}>
            {on ? <Check size={16} color={T.onInk} strokeWidth={2.5} /> : null}
            <Text style={{ fontSize: 15, fontWeight: on ? '700' : '500', color: on ? T.onInk : T.ink }}>{o.label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

export const Field = ({ label, value, onChangeText, placeholder, multiline, keyboard, secure, error, hint, autoCap }: { label: string; value: string; onChangeText: (t: string) => void; placeholder?: string; multiline?: boolean; keyboard?: any; secure?: boolean; error?: string | null; hint?: string; autoCap?: any }) => {
  const T = useTheme()
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontSize: 14, fontWeight: '600', color: T.ink }}>{label}</Text>
      <TextInput accessibilityLabel={label} value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={T.sub} multiline={multiline} keyboardType={keyboard} secureTextEntry={secure} autoCapitalize={autoCap ?? 'none'} autoCorrect={false}
        style={{ minHeight: multiline ? 110 : 52, borderWidth: error ? 2 : 0, borderColor: T.sealText, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 12, fontSize: 17, color: T.ink, backgroundColor: T.card, textAlignVertical: multiline ? 'top' : 'center', ...LIFT(T) }} />
      {error ? <Text accessibilityRole="alert" style={{ fontSize: 14, color: T.sealText }}>{error}</Text> : hint ? <Text style={{ fontSize: 13, color: T.sub }}>{hint}</Text> : null}
    </View>
  )
}

export const Note = ({ children, icon, tone }: { children?: React.ReactNode; icon?: any; tone?: 'plain' | 'warn' }) => {
  const T = useTheme()
  const Icon = icon
  const warn = tone === 'warn'
  return (
    <View accessibilityRole={warn ? 'alert' : undefined} style={{ flexDirection: 'row', gap: 10, padding: 14, borderRadius: 20, borderWidth: warn ? 1.5 : 0, borderColor: T.sealText, backgroundColor: T.fill }}>
      {Icon ? <Icon size={20} color={warn ? T.sealText : T.sub} /> : null}
      <View style={{ flex: 1, gap: 8 }}>{typeof children === 'string' ? <Text style={{ fontSize: 14, lineHeight: 21, color: T.ink }}>{children}</Text> : children}</View>
    </View>
  )
}

export const Empty = ({ title, text, children }: { title: string; text?: string; children?: React.ReactNode }) => {
  const T = useTheme()
  return (
    <View style={{ alignItems: 'flex-start', gap: 12, paddingVertical: 12 }}>
      <Text accessibilityRole="header" style={{ fontSize: 22, fontWeight: '700', color: T.ink }}>{title}</Text>
      {text ? <Text style={{ fontSize: 16, lineHeight: 24, color: T.sub, maxWidth: 420 }}>{text}</Text> : null}
      {children}
    </View>
  )
}

export const Bar = ({ pct, label }: { pct: number; label?: string }) => {
  const T = useTheme()
  const p = Math.max(0, Math.min(100, pct))
  return (
    <View accessible accessibilityLabel={label ?? Math.round(p) + ' percent'} style={{ height: 10, borderRadius: 5, backgroundColor: T.fill, overflow: 'hidden' }}>
      <View style={{ width: p + '%', height: '100%', borderRadius: 5, backgroundColor: T.seal }} />
    </View>
  )
}

export const Choice = ({ label, onPress, state, disabled }: { label: string; onPress: () => void; state?: 'idle' | 'right' | 'wrong' | 'dim'; disabled?: boolean }) => {
  const T = useTheme()
  const st = state ?? 'idle'
  const kana = KANA_RE.test(label)
  const border = st === 'right' ? T.mossText : st === 'wrong' ? T.sealText : 'transparent'
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label + (st === 'right' ? ', correct answer' : st === 'wrong' ? ', your answer, not correct' : '')} disabled={disabled} onPress={onPress}
      style={{ minHeight: 62, borderRadius: 24, borderWidth: 3, borderColor: border, backgroundColor: T.card, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', opacity: st === 'dim' ? 0.55 : 1, ...LIFT(T) }}>
      <Text style={{ fontSize: kana && label.length <= 3 ? 32 : kana ? 22 : 19, fontFamily: kana ? SERIF : undefined, fontWeight: kana ? '500' : '600', color: T.ink, flexShrink: 1 }}>{label}</Text>
      {st === 'right' ? <Check size={24} color={T.mossText} strokeWidth={3} /> : st === 'wrong' ? <X size={24} color={T.sealText} strokeWidth={3} /> : null}
    </Pressable>
  )
}

export const GlyphCell = ({ item, level, showRomaji, onPress }: { item: KanaItem; level: number; showRomaji: boolean; onPress: () => void }) => {
  const T = useTheme()
  const names = ['not started', 'seen', 'getting there', 'solid']
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={item.g + ', ' + item.r + ', ' + names[level]} onPress={onPress}
      style={{ width: '18%', minHeight: 76, borderRadius: 20, backgroundColor: T.card, alignItems: 'center', justifyContent: 'center', paddingVertical: 6, gap: 2, ...LIFT(T) }}>
      <Text style={{ fontFamily: SERIF, fontSize: item.kind === 'youon' ? 24 : 30, color: T.ink, includeFontPadding: false }}>{item.g}</Text>
      {showRomaji ? <Text style={{ fontSize: 12, color: T.sub }}>{item.r}</Text> : null}
      <View style={{ flexDirection: 'row', gap: 3 }}>
        {[1, 2, 3].map((n) => <View key={n} style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: n <= level ? T.seal : T.line }} />)}
      </View>
    </Pressable>
  )
}

export const KanjiCell = ({ item, level, onPress }: { item: KanjiItem; level: number; onPress: () => void }) => {
  const T = useTheme()
  const names = ['not started', 'seen', 'getting there', 'solid']
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={item.g + ', ' + item.meaning + ', ' + names[level]} onPress={onPress}
      style={{ width: '22%', minHeight: 84, borderRadius: 20, backgroundColor: T.card, alignItems: 'center', justifyContent: 'center', paddingVertical: 6, gap: 2, ...LIFT(T) }}>
      <Text style={{ fontFamily: SERIF, fontSize: 34, color: T.ink, includeFontPadding: false }}>{item.g}</Text>
      <Text numberOfLines={1} style={{ fontSize: 11, color: T.sub, paddingHorizontal: 4 }}>{item.meaning.split(',')[0]}</Text>
      <View style={{ flexDirection: 'row', gap: 3 }}>
        {[1, 2, 3].map((n) => <View key={n} style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: n <= level ? T.seal : T.line }} />)}
      </View>
    </Pressable>
  )
}

export const StoreAlerts = () => {
  const T = useTheme()
  const { readFailed, saveError, startFresh } = useStudy()
  if (!readFailed && !saveError) return null
  return (
    <View style={{ gap: 10 }}>
      {readFailed ? (
        <Note tone="warn" icon={WifiOff}>
          <Text style={{ fontSize: 14, lineHeight: 21, color: T.ink }}>Your saved study data could not be read, so nothing will be saved until you decide. Close and reopen the app to try again, or start with an empty desk.</Text>
          <Btn kind="line" label="Start fresh" onPress={() => Alert.alert('Start fresh?', 'The unreadable saved copy will be replaced by new progress.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Start fresh', style: 'destructive', onPress: startFresh }])} />
        </Note>
      ) : null}
      {saveError ? <Note tone="warn" icon={WifiOff}>The last change could not be saved to this phone. Storage may be full. Copy a backup from Settings.</Note> : null}
    </View>
  )
}

export const TabBar = () => {
  const T = useTheme()
  const insets = useSafeAreaInsets()
  const nav = useNav()
  const path = usePathname() ?? ''
  const seg = path.split('/').filter(Boolean).pop() ?? ''
  const active = TAB_OF[seg] ?? (seg === 'kakitori' || seg === '' ? 'index' : '')
  return (
    <View style={{ paddingHorizontal: 14, paddingBottom: Math.max(insets.bottom, 10), paddingTop: 6 }}>
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: T.card, borderRadius: 32, paddingVertical: 8, paddingHorizontal: 6, ...LIFT(T) }}>
        {TABS.map((t) => {
          const on = active === t.key
          const Icon = t.Icon
          return (
            <Pressable key={t.key} accessibilityRole="tab" accessibilityLabel={t.label} accessibilityState={{ selected: on }} onPress={() => nav.replace(t.key === 'index' ? '' : t.key)} style={{ flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 3 }}>
              <View style={{ width: 44, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? T.seal : 'transparent' }}>
                <Icon size={20} color={on ? T.onSeal : T.sub} strokeWidth={on ? 2.4 : 1.7} />
              </View>
              <Text style={{ fontSize: 11, fontWeight: on ? '700' : '500', color: on ? T.ink : T.sub }}>{t.label}</Text>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

export const Screen = ({ title, subtitle, back, right, tabs, scroll, scrollEnabled, children }: { title: string; subtitle?: string; back?: boolean; right?: React.ReactNode; tabs?: boolean; scroll?: boolean; scrollEnabled?: boolean; children?: React.ReactNode }) => {
  const T = useTheme()
  const insets = useSafeAreaInsets()
  const nav = useNav()
  const showTabs = tabs !== false
  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <View pointerEvents="none" style={{ position: 'absolute', top: -90, left: -70, width: 260, height: 260, borderRadius: 130, backgroundColor: T.seal, opacity: T.dark ? 0.12 : 0.22 }} />
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: back ? 8 : 22, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        {back ? <IconBtn icon={ArrowLeft} label="Go back" onPress={nav.back} /> : null}
        <View style={{ flex: 1 }}>
          <Text accessibilityRole="header" style={{ fontSize: 28, fontWeight: '700', color: T.ink, letterSpacing: -0.3 }}>{title}</Text>
          {subtitle ? <Text style={{ fontSize: 15, color: T.sub, marginTop: 2 }}>{subtitle}</Text> : null}
        </View>
        {right}
      </View>
      {scroll === false
        ? <View style={{ flex: 1, paddingHorizontal: 22, paddingTop: 8, paddingBottom: 16, gap: 16 }}>{children}</View>
        : <ScrollView scrollEnabled={scrollEnabled !== false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 22, paddingTop: 14, paddingBottom: 36, gap: 26 }}>{children}</ScrollView>}
      {showTabs ? <TabBar /> : <View style={{ height: Math.max(insets.bottom, 8) }} />}
    </View>
  )
}

// A big calligraphy card with a rose sun behind the glyph.
export const Hero = ({ glyph, tag, counter, caption }: { glyph: string; tag?: string; counter?: string; caption?: string }) => {
  const T = useTheme()
  const long = Array.from(glyph).length > 1
  return (
    <View style={{ borderRadius: 36, backgroundColor: T.card, minHeight: 300, padding: 20, overflow: 'hidden', ...LIFT(T) }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ fontSize: 13, color: T.sub }}>{counter ?? ''}</Text>
        <Text style={{ fontSize: 13, color: T.sub }}>{caption ?? ''}</Text>
      </View>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 220 }}>
        <View style={{ position: 'absolute', width: 168, height: 168, borderRadius: 84, backgroundColor: T.seal, opacity: 0.85, left: '50%', marginLeft: -64, top: 4 }} />
        <Text style={{ fontFamily: SERIF, fontSize: long ? 96 : 150, color: T.ink, includeFontPadding: false }}>{glyph}</Text>
        {tag ? <Text style={{ position: 'absolute', top: 6, left: 6, fontSize: 18, fontWeight: '700', color: T.ink }}>{tag}</Text> : null}
      </View>
    </View>
  )
}

// Vertical timeline with sun dots, used for the facts about a character.
export const Timeline = ({ items }: { items: { title: string; body: string }[] }) => {
  const T = useTheme()
  return (
    <View>
      {items.map((it, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 14 }}>
          <View style={{ alignItems: 'center', width: 14 }}>
            <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: T.seal, marginTop: 4 }} />
            {i < items.length - 1 ? <View style={{ flex: 1, width: 2, backgroundColor: T.seal, opacity: 0.35, marginTop: 4 }} /> : null}
          </View>
          <View style={{ flex: 1, paddingBottom: 20 }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: T.ink }}>{it.title}</Text>
            <Text style={{ fontSize: 15, lineHeight: 23, color: T.sub, marginTop: 2 }}>{it.body}</Text>
          </View>
        </View>
      ))}
    </View>
  )
}

// A row of neighbours with the current one circled, like a dial.
export const CharStrip = ({ items, current, onPick }: { items: string[]; current: string; onPick: (g: string) => void }) => {
  const T = useTheme()
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 4, paddingHorizontal: 4 }}>
      {items.map((g) => {
        const on = g === current
        return (
          <Pressable key={g} accessibilityRole="button" accessibilityLabel={g} accessibilityState={{ selected: on }} onPress={() => onPick(g)} style={{ alignItems: 'center', gap: 4 }}>
            <View style={{ width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? T.card : 'transparent', borderWidth: on ? 2 : 0, borderColor: T.seal }}>
              <Text style={{ fontFamily: SERIF, fontSize: on ? 28 : 22, color: on ? T.ink : T.sub, includeFontPadding: false }}>{g}</Text>
            </View>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: on ? T.seal : 'transparent' }} />
          </Pressable>
        )
      })}
    </ScrollView>
  )
}

// Stroke order, drawn one stroke at a time from KanjiVG data.
export const StrokeAnim = ({ glyph, size }: { glyph: string; size: number }) => {
  const T = useTheme()
  const reduce = useReducedMotion()
  const chars = Array.from(glyph).filter((c) => !!STROKES[c])
  const per = 28
  const frames = chars.map((c) => STROKES[c].length * per)
  const total = frames.reduce((a, b) => a + b, 0)
  const [t, setT] = useState(0)
  const [run, setRun] = useState(0)
  useEffect(() => {
    if (reduce) { setT(total + 100); return }
    setT(0)
    const id = setInterval(() => setT((x) => (x >= total + 10 ? x : x + 1)), 40)
    return () => clearInterval(id)
  }, [glyph, run, reduce])
  const poly = (pts: number[][], n: number) => pts.slice(0, n).map((p, i) => (i ? 'L' : 'M') + p[0] + ' ' + p[1]).join(' ')
  if (chars.length === 0) return <Note>No stroke data for this character.</Note>
  let off = 0
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'center' }}>
        {chars.map((c, ci) => {
          const local = t - off
          off += frames[ci]
          const strokes = STROKES[c]
          return (
            <View key={ci} accessible accessibilityLabel={'Stroke order of ' + c + ', ' + strokes.length + ' strokes'} style={{ width: size, height: size, borderRadius: 24, backgroundColor: T.card, overflow: 'hidden', ...LIFT(T) }}>
              <Svg width={size} height={size} viewBox="0 0 109 109">
                {strokes.map((st, i) => <Path key={'g' + i} d={poly(st, 20)} stroke={T.line} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fill="none" />)}
                {strokes.map((st, i) => {
                  const n = Math.max(0, Math.min(20, local - i * per + 1))
                  if (n < 2) return null
                  return <Path key={'s' + i} d={poly(st, n)} stroke={n < 20 ? T.sealText : T.ink} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                })}
                {strokes.map((st, i) => (local - i * per + 1 >= 1 ? <SvgText key={'n' + i} x={st[0][0] - 3} y={st[0][1] - 3} fontSize={9} fontWeight="700" fill={T.sealText}>{i + 1}</SvgText> : null))}
              </Svg>
            </View>
          )
        })}
      </View>
      <Btn kind="line" icon={RotateCcw} label="Replay stroke order" onPress={() => setRun(run + 1)} />
    </View>
  )
}

// Record yourself and play it back. The recording stays on this phone only.
export const Recorder = ({ item }: { item: string }) => {
  const T = useTheme()
  const uri = useStudy((s) => s.recordings[item])
  const setRecording = useStudy((s) => s.setRecording)
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY)
  const player = useAudioPlayer(uri ? { uri } : null)
  const [state, setState] = useState<'idle' | 'recording' | 'denied' | 'error'>('idle')
  const timer = useRef<any>(null)
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])
  const stop = async () => {
    if (timer.current) clearTimeout(timer.current)
    try {
      await recorder.stop()
      if (recorder.uri) setRecording(item, recorder.uri)
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true })
      setState('idle')
    } catch { setState('error') }
  }
  const start = async () => {
    try {
      const perm = await requestRecordingPermissionsAsync()
      if (!perm.granted) { setState('denied'); return }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true })
      await recorder.prepareToRecordAsync()
      recorder.record()
      setState('recording')
      timer.current = setTimeout(stop, 6000)
    } catch { setState('error') }
  }
  const play = async () => {
    try { await player.seekTo(0); player.play() } catch { setState('error') }
  }
  return (
    <View style={{ gap: 10 }}>
      {state === 'denied' ? <Note tone="warn" icon={Mic}>The microphone is off for this app. Allow it in your phone's settings, then try again.</Note> : null}
      {state === 'error' ? <Note tone="warn" icon={Mic}>Recording or playback did not work on this device. Your earlier take, if any, is untouched.</Note> : null}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}>
          {state === 'recording'
            ? <Btn kind="seal" icon={Square} label="Stop" onPress={stop} />
            : <Btn kind="line" icon={Mic} label={uri ? 'Record again' : 'Record yourself'} onPress={start} />}
        </View>
        {uri && state !== 'recording' ? <View style={{ flex: 1 }}><Btn kind="line" icon={Play} label="Play yours" onPress={play} /></View> : null}
      </View>
      {state === 'recording' ? <Text style={{ fontSize: 14, color: T.sub }}>Recording, up to 6 seconds.</Text> : null}
    </View>
  )
}

// Freehand writing surface. A ruled square, an optional faint guide to trace, and finger strokes.
export const WriteCanvas = ({ size, guide, answer, reveal, strokes, onChange, onDrawing }: { size: number; guide: string | null; answer: string; reveal: boolean; strokes: number[][][]; onChange: (s: number[][][]) => void; onDrawing: (d: boolean) => void }) => {
  const T = useTheme()
  const cur = useRef(strokes)
  cur.current = strokes
  const cb = useRef({ onChange, onDrawing })
  cb.current = { onChange, onDrawing }
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => {
      cb.current.onDrawing(true)
      const next = [...cur.current, [[e.nativeEvent.locationX, e.nativeEvent.locationY]]]
      cur.current = next
      cb.current.onChange(next)
    },
    onPanResponderMove: (e) => {
      const list = cur.current.slice()
      const last = list[list.length - 1]
      if (!last) return
      list[list.length - 1] = [...last, [e.nativeEvent.locationX, e.nativeEvent.locationY]]
      cur.current = list
      cb.current.onChange(list)
    },
    onPanResponderRelease: () => cb.current.onDrawing(false),
    onPanResponderTerminate: () => cb.current.onDrawing(false),
  })).current
  const d = (pts: number[][]) => (pts.length === 1 ? 'M' + pts[0][0] + ' ' + pts[0][1] + ' L' + (pts[0][0] + 0.1) + ' ' + pts[0][1] : 'M' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L'))
  const glyphStyle = { position: 'absolute' as const, width: size, height: size, textAlign: 'center' as const, fontFamily: SERIF, fontSize: size * 0.72, lineHeight: size, includeFontPadding: false }
  return (
    <View accessible accessibilityLabel="Writing area. Draw the character with your finger." {...pan.panHandlers}
      style={{ width: size, height: size, borderRadius: 28, overflow: 'hidden', backgroundColor: T.card, ...LIFT(T) }}>
      <View pointerEvents="none" style={{ position: 'absolute', left: size / 2 - 0.5, top: 0, width: 1, height: size, backgroundColor: T.line }} />
      <View pointerEvents="none" style={{ position: 'absolute', top: size / 2 - 0.5, left: 0, height: 1, width: size, backgroundColor: T.line }} />
      {guide ? <Text pointerEvents="none" style={{ ...glyphStyle, color: T.ink, opacity: 0.14 }}>{guide}</Text> : null}
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0 }}>
        <Svg width={size} height={size}>
          {strokes.map((s, i) => <Path key={i} d={d(s)} stroke={T.ink} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none" />)}
        </Svg>
      </View>
      {reveal ? <Text pointerEvents="none" style={{ ...glyphStyle, color: T.seal, opacity: 0.55 }}>{answer}</Text> : null}
    </View>
  )
}

/* @arkzen:native:components:shared:end */


/* @arkzen:native:layout:bare */

/* @arkzen:import:expo */
import React from 'react'
import { View } from 'react-native'
/* @arkzen:import:expo:end */

export const BareLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <View style={{ flex: 1 }}>{children}</View>
)

/* @arkzen:native:layout:bare:end */

/* @arkzen:native:page:index */
/* @arkzen:native:page:layout:bare */

const IndexScreen = () => {
  const T = useTheme()
  const nav = useNav()
  const st = useStudy()
  useEffect(() => { st.load() }, [])
  useEffect(() => { if (st.ready && !st.settings.onboarded) nav.replace('welcome') }, [st.ready, st.settings.onboarded])
  if (!st.ready) return <Screen title="Today" tabs={false}><View style={{ paddingTop: 40, alignItems: 'center', gap: 12 }}><ActivityIndicator color={T.ink} /><Text style={{ color: T.sub, fontSize: 15 }}>Opening your desk</Text></View></Screen>
  const now = Date.now()
  const due = LOGIC.dueList(st.reviews, now)
  const weak = LOGIC.weak(st.attempts, 6)
  const next = LOGIC.nextGroup(st.lessons)
  const mins = LOGIC.minutesToday(st.sessions, now)
  const goal = st.settings.dailyMinutes
  const writingDue = Object.values(st.reviews).filter((r) => r.skill === 'writing' && r.due <= now).length
  let date = ''
  try { date = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) } catch { date = '' }
  const start = () => {
    if (due.length > 0) { NAV.quiz = { mode: 'mixed', source: 'due', count: Math.min(due.length, 20), timer: st.settings.timerSeconds, exam: false }; nav.go('quiz') }
    else if (next) { NAV.group = next.id; nav.go('lesson') }
    else nav.go('quizsetup')
  }
  return (
    <Screen title="Today" subtitle={date} right={<IconBtn icon={Settings} label="Settings" onPress={() => nav.go('settings')} />}>
      <StoreAlerts />
      <DotWord text="KAKITORI" pitch={5} />
      <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
        <Seal ch={String(due.length)} size={84} label={due.length + ' reviews due'} tone={due.length > 0 ? 'red' : 'ink'} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ fontSize: 22, fontWeight: '700', color: T.ink }}>{due.length > 0 ? (due.length === 1 ? '1 review is ready' : due.length + ' reviews are ready') : 'Nothing is due'}</Text>
          <Text style={{ fontSize: 15, color: T.sub, lineHeight: 21 }}>{due.length > 0 ? 'Answers you missed come back sooner.' : next ? 'Learn something new, or take a quiz whenever you like.' : 'You have covered every lesson. Quiz yourself.'}</Text>
        </View>
      </View>
      <Btn kind="seal" label={due.length > 0 ? 'Start review' : next ? 'Start next lesson' : 'Choose a quiz'} onPress={start} />
      <Section title="Time at the desk">
        <Bar pct={(mins / goal) * 100} label={Math.round(mins) + ' of ' + goal + ' minutes today'} />
        <Text style={{ fontSize: 15, color: T.sub }}>{Math.round(mins)} of {goal} min today. No streaks, just a target.</Text>
      </Section>
      {next ? (
        <Section title="Continue">
          <Row title={(next.script === 'hiragana' ? 'Hiragana' : 'Katakana') + ', ' + next.label} sub={next.items.join(' ')} onPress={() => { NAV.group = next.id; nav.go('lesson') }} />
        </Section>
      ) : null}
      <Section title="Weak items">
        {weak.length === 0 ? <Text style={{ fontSize: 15, color: T.sub, lineHeight: 22 }}>{st.attempts.length === 0 ? 'None yet. Items you miss more than once collect here.' : 'No weak items right now.'}</Text> : (
          <View style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {weak.map((w) => (
                <Pressable key={w.item} accessibilityRole="button" accessibilityLabel={LOGIC.label(w.item, st.words) + ', missed ' + w.miss + ' times'} onPress={() => { if (KANA_MAP.has(w.item)) { NAV.char = w.item; nav.go('character') } }}
                  style={{ minWidth: 56, minHeight: 56, paddingHorizontal: 8, borderWidth: 1, borderColor: T.line, backgroundColor: T.card, borderRadius: 18, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontFamily: SERIF, fontSize: 26, color: T.ink }}>{LOGIC.label(w.item, st.words)}</Text>
                  <Text style={{ fontSize: 12, color: T.sub }}>missed {w.miss}</Text>
                </Pressable>
              ))}
            </View>
            <Btn kind="line" label="Practice weak items" onPress={() => { NAV.quiz = { mode: 'mixed', source: 'weak', count: 10, timer: st.settings.timerSeconds, exam: false }; nav.go('quiz') }} />
          </View>
        )}
      </Section>
      {writingDue > 0 ? <Row title={writingDue + ' to write again'} sub="Open the writing canvas for a character you missed." onPress={() => { NAV.char = Object.values(st.reviews).filter((r) => r.skill === 'writing' && r.due <= now)[0].item; nav.go('write') }} /> : null}
    </Screen>
  )
}

/* @arkzen:native:page:index:end */

/* @arkzen:native:page:welcome */
/* @arkzen:native:page:layout:bare */

const WelcomeScreen = () => {
  const T = useTheme()
  const nav = useNav()
  useEffect(() => { useStudy.getState().load() }, [])
  return (
    <Screen title="Kakitori" tabs={false}>
      <DotWord text="KAKITORI" pitch={7} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <Seal ch="書" size={96} />
        <Text style={{ flex: 1, fontSize: 18, lineHeight: 26, color: T.ink }}>A quiet desk for learning Japanese. You recall, type, write and listen, and every answer is stamped.</Text>
      </View>
      <Text style={{ fontSize: 16, lineHeight: 24, color: T.sub }}>Your progress stays on this phone. Sign in only if you want one copy to follow you to another device.</Text>
      <View style={{ gap: 10 }}>
        <Btn label="Start offline" onPress={() => nav.replace('setup')} />
        <Btn kind="line" label="Sign in to sync" onPress={() => nav.go('signin')} />
      </View>
    </Screen>
  )
}

/* @arkzen:native:page:welcome:end */

/* @arkzen:native:page:setup */
/* @arkzen:native:page:layout:bare */

const SetupScreen = () => {
  const T = useTheme()
  const nav = useNav()
  const st = useStudy()
  const [level, setLevel] = useState(st.settings.level)
  const [mins, setMins] = useState(String(st.settings.dailyMinutes))
  const [romaji, setRomaji] = useState(st.settings.romaji ? 'on' : 'off')
  const done = () => {
    st.updateSettings({ level, dailyMinutes: parseInt(mins, 10) || 10, romaji: romaji === 'on', onboarded: true })
    nav.replace('')
  }
  return (
    <Screen title="Set up your desk" subtitle="Three quick choices. You can change them later." tabs={false}>
      <Section title="Where are you starting?">
        <Segmented label="Starting point" value={level} onChange={setLevel} options={[{ key: 'zero', label: 'From zero' }, { key: 'some', label: 'I know some kana' }, { key: 'all', label: 'I know all kana' }]} />
      </Section>
      <Section title="Minutes at the desk each day">
        <Segmented label="Daily minutes" value={mins} onChange={setMins} options={[{ key: '5', label: '5' }, { key: '10', label: '10' }, { key: '20', label: '20' }, { key: '30', label: '30' }]} />
      </Section>
      <Section title="Romaji hints">
        <Segmented label="Romaji hints" value={romaji} onChange={setRomaji} options={[{ key: 'on', label: 'Show romaji' }, { key: 'off', label: 'Hide until I tap' }]} />
        <Text style={{ fontSize: 14, color: T.sub }}>Quiz answers use romaji either way.</Text>
      </Section>
      <Btn label="Done" onPress={done} />
    </Screen>
  )
}

/* @arkzen:native:page:setup:end */

/* @arkzen:native:page:learn */
/* @arkzen:native:page:layout:bare */

const LearnScreen = () => {
  const T = useTheme()
  const nav = useNav()
  const st = useStudy()
  const [script, setScript] = useState<'hiragana' | 'katakana'>('hiragana')
  const next = LOGIC.nextGroup(st.lessons)
  const suggested = next ? (next.script === 'hiragana' ? 'hiragana' : 'katakana') : 'words'
  const kinds = [['basic', 'Basic'], ['dakuten', 'Voiced and p-sounds'], ['youon', 'Combinations']]
  return (
    <Screen title="Learn" subtitle="Stages suggest. They never lock.">
      <Section title="Path">
        <View style={{ gap: 8 }}>
          {STAGES.map((s, i) => {
            const onPress = () => { if (s.key === 'hiragana' || s.key === 'katakana') setScript(s.key); else nav.go(s.route) }
            return <Row key={s.key} title={(i + 1) + '. ' + s.label} sub={s.key === suggested ? 'Suggested next' : 'Open'} onPress={onPress} />
          })}
        </View>
      </Section>
      <Section title={script === 'hiragana' ? 'Hiragana' : 'Katakana'} right={<Btn kind="quiet" label="Character grid" onPress={() => nav.go('grid')} />}>
        <Segmented label="Script" value={script} onChange={(k) => setScript(k as any)} options={[{ key: 'hiragana', label: 'Hiragana' }, { key: 'katakana', label: 'Katakana' }]} />
        {kinds.map((k) => (
          <View key={k[0]} style={{ gap: 8 }}>
            <Text style={{ fontSize: 14, fontWeight: '600', color: T.sub }}>{k[1]}</Text>
            {GROUPS.filter((g) => g.script === script && g.kind === k[0]).map((g) => {
              const best = st.lessons[g.id]
              return <Row key={g.id} title={g.label} sub={g.items.join(' ') + (best !== undefined ? '   Best ' + best + '%' : '   Not tried')} onPress={() => { NAV.group = g.id; nav.go('lesson') }} />
            })}
          </View>
        ))}
      </Section>
    </Screen>
  )
}

/* @arkzen:native:page:learn:end */

/* @arkzen:native:page:lesson */
/* @arkzen:native:page:layout:bare */

const LessonScreen = () => {
  const T = useTheme()
  const nav = useNav()
  const st = useStudy()
  const { speak, failed } = useSpeak()
  const [shown, setShown] = useState<string[]>([])
  const g = GROUPS.find((x) => x.id === NAV.group)
  if (!g) return <Screen title="Lesson" back><Empty title="No lesson chosen" text="Pick a row from Learn."><Btn label="Open Learn" onPress={() => nav.replace('learn')} /></Empty></Screen>
  const items = g.items.map((k) => KANA_MAP.get(k) as KanaItem)
  const check = () => { NAV.quiz = { mode: 'mixed', source: 'group:' + g.id, count: Math.min(12, Math.max(8, items.length * 2)), timer: 0, exam: false }; nav.go('quiz') }
  return (
    <Screen title={g.label} subtitle={(g.script === 'hiragana' ? 'Hiragana' : 'Katakana') + ', ' + items.length + ' characters'} back>
      {failed ? <Note icon={WifiOff}>Audio is not available on this device.</Note> : null}
      {items.map((k) => {
        const show = st.settings.romaji || shown.includes(k.g)
        return (
          <View key={k.g} style={{ borderWidth: 1, borderColor: T.line, borderRadius: 18, backgroundColor: T.card, padding: 14, gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
              <Pressable accessibilityRole="button" accessibilityLabel={'Open ' + k.g} onPress={() => { NAV.char = k.g; nav.go('character') }}><Text style={{ fontFamily: SERIF, fontSize: 64, color: T.ink, includeFontPadding: false }}>{k.g}</Text></Pressable>
              <View style={{ flex: 1 }}>
                {show ? <Text style={{ fontSize: 24, fontWeight: '700', color: T.ink }}>{k.r}</Text> : <Btn kind="line" label="Show reading" onPress={() => setShown([...shown, k.g])} />}
                {k.ex ? <Text style={{ fontSize: 15, color: T.sub, marginTop: 4 }}>{k.ex[0]}{show ? ', ' + k.ex[1] + ', ' + k.ex[2] : ''}</Text> : null}
              </View>
              <IconBtn icon={Volume2} label={'Hear ' + k.r} onPress={() => speak(k.g)} />
            </View>
          </View>
        )
      })}
      <Btn label="Check yourself" onPress={check} />
      <Btn kind="line" label="Practice writing" onPress={() => { NAV.char = items[0].g; nav.go('write') }} />
    </Screen>
  )
}

/* @arkzen:native:page:lesson:end */

/* @arkzen:native:page:grid */
/* @arkzen:native:page:layout:bare */

const GridScreen = () => {
  const nav = useNav()
  const st = useStudy()
  const [script, setScript] = useState('hiragana')
  const [kind, setKind] = useState('basic')
  const list = KANA.filter((k) => k.script === script && (kind === 'all' || k.kind === kind))
  return (
    <Screen title="Character grid" back>
      <Segmented label="Script" value={script} onChange={setScript} options={[{ key: 'hiragana', label: 'Hiragana' }, { key: 'katakana', label: 'Katakana' }]} />
      <Segmented label="Kind" value={kind} onChange={setKind} options={[{ key: 'basic', label: 'Basic' }, { key: 'dakuten', label: 'Voiced' }, { key: 'youon', label: 'Combinations' }, { key: 'all', label: 'All' }]} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {list.map((k) => <GlyphCell key={k.g} item={k} level={LOGIC.mastery(st.reviews, k.g)} showRomaji={st.settings.romaji} onPress={() => { NAV.char = k.g; nav.go('character') }} />)}
      </View>
      <Text style={{ fontSize: 14, lineHeight: 20, color: useTheme().sub }}>The three marks under each character grow as you remember it for longer. Kanji are planned for a later phase.</Text>
    </Screen>
  )
}

/* @arkzen:native:page:grid:end */

/* @arkzen:native:page:character */
/* @arkzen:native:page:layout:bare */

const CharacterScreen = () => {
  const T = useTheme()
  const nav = useNav()
  const st = useStudy()
  const { speak, failed } = useSpeak()
  const [cur, setCur] = useState(NAV.char)
  const kana = KANA_MAP.get(cur)
  const kanji = KANJI_MAP.get(cur)
  if (!kana && !kanji) return <Screen title="Character" back><Empty title="No character chosen" text="Pick one from the grid or the kanji list."><Btn label="Open the grid" onPress={() => nav.replace('grid')} /></Empty></Screen>
  const strip = kana ? KANA.filter((x) => x.group === kana.group).map((x) => x.g) : KANJI.map((x) => x.g)
  const idx = strip.indexOf(cur)
  const mates = kana ? CONFUSABLES.filter((p) => p.includes(cur)).map((p) => (p[0] === cur ? p[1] : p[0])) : []
  const stats = LOGIC.skillStats(st.attempts.filter((a) => a.item === cur)).filter((s) => s.n > 0)
  const facts = kana
    ? [
        { title: 'Sound', body: kana.r + (kana.alt.length ? '. Also accepted when typing: ' + kana.alt.join(', ') + '.' : '.') },
        { title: 'Example word', body: kana.ex ? kana.ex[0] + ', ' + kana.ex[1] + ', ' + kana.ex[2] : 'No example word for this one yet.' },
        { title: 'Often mixed up with', body: mates.length ? mates.join('   ') : 'Nothing common. It is easy to tell apart.' },
      ]
    : [
        { title: 'Meaning', body: (kanji as KanjiItem).meaning },
        { title: 'Readings', body: 'On: ' + ((kanji as KanjiItem).on || 'none') + '.  Kun: ' + ((kanji as KanjiItem).kun || 'none') + '.' },
        { title: 'In a word', body: (kanji as KanjiItem).ex[0] + ', ' + (kanji as KanjiItem).ex[1] + ', ' + (kanji as KanjiItem).ex[3] },
      ]
  const hear = () => speak(kana ? cur : (kanji as KanjiItem).ex[1])
  return (
    <Screen title={cur} subtitle={kana ? (kana.script === 'hiragana' ? 'Hiragana' : 'Katakana') + ', ' + (kana.kind === 'basic' ? 'basic' : kana.kind === 'dakuten' ? 'voiced or p-sound' : 'combination') : 'Kanji'} back>
      <Hero glyph={cur} tag={kana ? kana.r : (kanji as KanjiItem).meaning.split(',')[0]} counter={(idx + 1) + '/' + strip.length} caption={kana ? '' : 'kanji'} />
      <CharStrip items={strip} current={cur} onPick={(g) => { NAV.char = g; setCur(g) }} />
      {failed ? <Note icon={WifiOff}>Audio is not available on this device.</Note> : null}
      <Btn kind="line" icon={Volume2} label="Hear it" onPress={hear} />
      <Timeline items={facts} />
      <Section title="Stroke order"><StrokeAnim glyph={cur} size={kana && Array.from(cur).length > 1 ? 150 : 200} /></Section>
      <Section title="Your voice"><Recorder key={cur} item={cur} /></Section>
      <Section title="Your record">
        {stats.length === 0 ? <Text style={{ fontSize: 15, color: T.sub }}>No answers yet.</Text> : stats.map((s) => <Text key={s.skill} style={{ fontSize: 15, color: T.ink }}>{s.skill}: {s.ok} of {s.n} correct{s.avgMs ? ', ' + (s.avgMs / 1000).toFixed(1) + ' s' : ''}</Text>)}
      </Section>
      <Btn label="Practice writing" icon={Pencil} onPress={() => { NAV.char = cur; nav.go('write') }} />
      <Btn kind="line" label="Quiz this character" onPress={() => { NAV.quiz = { mode: 'mixed', source: 'keys', keys: [cur], count: 5, timer: 0, exam: false }; nav.go('quiz') }} />
    </Screen>
  )
}

/* @arkzen:native:page:character:end */

/* @arkzen:native:page:write */
/* @arkzen:native:page:layout:bare */

const WriteScreen = () => {
  const T = useTheme()
  const nav = useNav()
  const st = useStudy()
  const first = Array.from(NAV.char)[0] ?? ''
  const [char, setChar] = useState(first)
  const [strokes, setStrokes] = useState<number[][][]>([])
  const [mode, setMode] = useState('trace')
  const [reveal, setReveal] = useState(false)
  const [drawing, setDrawing] = useState(false)
  const [began, setBegan] = useState(Date.now())
  const [check, setCheck] = useState<{ pass: boolean; score: number; hints: string[]; unknown: boolean } | null>(null)
  const ref = STROKES[char]
  const kana = KANA_MAP.get(char)
  const kanji = KANJI_MAP.get(char)
  if (!ref) return <Screen title="Write" back><Empty title="No character chosen" text="Pick one from the grid, a lesson or the kanji list."><Btn label="Open the grid" onPress={() => nav.replace('grid')} /></Empty></Screen>
  const home = KANA_MAP.get(NAV.char) ?? KANA_MAP.get(first)
  const mates: string[] = kanji
    ? KANJI.map((x) => x.g)
    : Array.from(new Set((home ? KANA.filter((x) => x.group === home.group) : KANA.filter((x) => x.script === (kana ? kana.script : 'hiragana') && x.kind === 'basic')).flatMap((x) => Array.from(x.g))))
  const idx = Math.max(0, mates.indexOf(char))
  const size = 300
  const label = kana ? kana.r : kanji ? kanji.meaning.split(',')[0] : 'small kana'
  const run = () => {
    setCheck(LOGIC.gradeStrokes(strokes.map((s) => s.map((p) => [p[0], p[1]])), ref))
    setReveal(true)
  }
  const grade = (ok: boolean) => {
    st.answer({ item: char, skill: 'writing', answer: char }, ok ? char : '', ok, Date.now() - began)
    const nxt = mates[(idx + 1) % mates.length]
    setChar(nxt); NAV.char = nxt; setStrokes([]); setReveal(false); setCheck(null); setBegan(Date.now())
  }
  return (
    <Screen title={'Write ' + label} subtitle={(idx + 1) + ' of ' + mates.length} back scrollEnabled={!drawing}>
      <View style={{ alignItems: 'center' }}>
        <WriteCanvas size={size} guide={mode === 'trace' ? char : null} answer={char} reveal={reveal} strokes={strokes} onChange={(x) => { setStrokes(x); setCheck(null) }} onDrawing={setDrawing} />
      </View>
      <Segmented label="Mode" value={mode} onChange={setMode} options={[{ key: 'trace', label: 'Trace' }, { key: 'free', label: 'Freehand' }]} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><Btn kind="line" icon={Undo2} label="Undo" disabled={strokes.length === 0} onPress={() => setStrokes(strokes.slice(0, -1))} /></View>
        <View style={{ flex: 1 }}><Btn kind="line" icon={Trash2} label="Clear" disabled={strokes.length === 0} onPress={() => { setStrokes([]); setCheck(null) }} /></View>
      </View>
      <Btn icon={Check} label="Check my writing" disabled={strokes.length === 0} onPress={run} />
      <Btn kind="line" icon={Eye} label={reveal ? 'Hide answer' : 'Show answer'} onPress={() => setReveal(!reveal)} />
      {check ? (
        <Note tone={check.pass ? 'plain' : 'warn'}>
          <Text style={{ fontSize: 16, fontWeight: '700', color: T.ink }}>{check.unknown ? 'No model for this one' : check.pass ? 'Looks right' : 'Needs another go'}{check.unknown ? '' : '  (' + Math.round(check.score * 100) + '%)'}</Text>
          {check.hints.map((h, i) => <Text key={i} style={{ fontSize: 14, lineHeight: 20, color: T.ink }}>{h}</Text>)}
          <Text style={{ fontSize: 13, color: T.sub }}>This is a guide. It compares stroke count, direction and shape. You decide below.</Text>
        </Note>
      ) : null}
      {reveal ? (
        <Section title="Record it">
          <Text style={{ fontSize: 14, color: T.sub, lineHeight: 20 }}>The model sits over your strokes in pink.</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}><Btn kind={check && check.pass ? 'ink' : 'line'} icon={Check} label="Got it" onPress={() => grade(true)} /></View>
            <View style={{ flex: 1 }}><Btn kind={check && !check.pass ? 'ink' : 'line'} icon={X} label="Not yet" onPress={() => grade(false)} /></View>
          </View>
        </Section>
      ) : null}
    </Screen>
  )
}

/* @arkzen:native:page:write:end */

/* @arkzen:native:page:quizsetup */
/* @arkzen:native:page:layout:bare */

const QuizSetupScreen = () => {
  const T = useTheme()
  const nav = useNav()
  const st = useStudy()
  const [mode, setMode] = useState('mixed')
  const [source, setSource] = useState('hiragana')
  const [count, setCount] = useState('10')
  const [timer, setTimer] = useState(String(st.settings.timerSeconds))
  const [err, setErr] = useState('')
  const [tag, setTag] = useState('')
  useEffect(() => { if (NAV.preset) { setMode(NAV.preset.mode); setSource(NAV.preset.source); NAV.preset = null } }, [])
  const tags = Array.from(new Set(st.words.flatMap((w) => w.tags.split(',').map((t) => t.trim()).filter((t) => !!t))))
  const now = Date.now()
  const dueN = LOGIC.dueList(st.reviews, now).length
  const weakN = LOGIC.weak(st.attempts, 20).length
  const start = () => {
    const src = mode === 'reading' ? 'words' : mode === 'sentence' || mode === 'dictation' ? 'sentences' : source === 'words' && tag ? 'tag:' + tag : source
    const cfg: QuizConfig = { mode, source: src, count: parseInt(count, 10) || 10, timer: mode === 'speed' ? 4 : mode === 'exam' ? 0 : parseInt(timer, 10) || 0, exam: mode === 'exam' }
    const qs = LOGIC.build(cfg, { reviews: st.reviews, attempts: st.attempts, words: st.words }, now)
    if (qs.length === 0) { setErr(src === 'due' ? 'Nothing is due right now.' : src === 'weak' ? 'No weak items yet. They appear after a few quizzes.' : src === 'words' ? 'Add some words first, then quiz them.' : 'No questions could be built from this source.'); return }
    setErr('')
    NAV.quiz = cfg
    nav.go('quiz')
  }
  return (
    <Screen title="Quiz" subtitle="Pick how, then what.">
      <Section title="Mode">
        <View style={{ gap: 8 }}>
          {MODES.map((m) => <Row key={m.key} title={m.label} sub={m.sub} onPress={() => setMode(m.key)} right={mode === m.key ? <Check size={22} color={T.ink} strokeWidth={3} /> : <View style={{ width: 22 }} />} />)}
        </View>
      </Section>
      {mode !== 'reading' && mode !== 'sentence' && mode !== 'dictation' ? (
        <Section title="Source">
          <Segmented label="Source" value={source} onChange={setSource} options={SOURCES.map((s) => ({ key: s.key, label: s.key === 'due' ? s.label + ' (' + dueN + ')' : s.key === 'weak' ? s.label + ' (' + weakN + ')' : s.key === 'words' ? s.label + ' (' + st.words.length + ')' : s.label }))} />
        </Section>
      ) : <Note>{mode === 'reading' ? 'Reading quizzes use your own words list.' : 'Sentence modes use the built in sentences.'}</Note>}
      {source === 'words' && tags.length > 0 && mode !== 'reading' && mode !== 'sentence' && mode !== 'dictation' ? (
        <Section title="Word tag"><Segmented label="Word tag" value={tag} onChange={setTag} options={[{ key: '', label: 'All' }, ...tags.map((t) => ({ key: t, label: t }))]} /></Section>
      ) : null}
      <Section title="Questions">
        <Segmented label="Number of questions" value={count} onChange={setCount} options={[{ key: '10', label: '10' }, { key: '20', label: '20' }, { key: '30', label: '30' }]} />
      </Section>
      {mode !== 'speed' && mode !== 'exam' ? (
        <Section title="Time per question">
          <Segmented label="Timer" value={timer} onChange={setTimer} options={[{ key: '0', label: 'No timer' }, { key: '5', label: '5 s' }, { key: '10', label: '10 s' }]} />
        </Section>
      ) : null}
      {err ? <Note tone="warn">{err}</Note> : null}
      <Btn label="Start" onPress={start} />
    </Screen>
  )
}

/* @arkzen:native:page:quizsetup:end */

/* @arkzen:native:page:quiz */
/* @arkzen:native:page:layout:bare */

const QuizScreen = () => {
  const T = useTheme()
  const nav = useNav()
  const st = useStudy()
  const { speak, failed } = useSpeak()
  const cfg = NAV.quiz
  const questions = useMemo(() => (cfg ? LOGIC.build(cfg, { reviews: st.reviews, attempts: st.attempts, words: st.words }, Date.now()) : []), [])
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<'ask' | 'feedback'>('ask')
  const [picked, setPicked] = useState('')
  const [typed, setTyped] = useState('')
  const [used, setUsed] = useState<number[]>([])
  const [log, setLog] = useState<{ q: Question; ans: string; ok: boolean; ms: number }[]>([])
  const [left, setLeft] = useState(cfg ? cfg.timer : 0)
  const began = useRef(Date.now())
  const startAll = useRef(Date.now())
  const q = questions[idx]

  useEffect(() => {
    began.current = Date.now()
    setLeft(cfg ? cfg.timer : 0)
    if (q && q.promptKind === 'audio' && q.speak) speak(q.speak)
  }, [idx])
  useEffect(() => {
    if (!cfg || cfg.timer <= 0 || phase !== 'ask' || !q) return
    const t = setInterval(() => {
      const remain = cfg.timer - (Date.now() - began.current) / 1000
      if (remain <= 0) { clearInterval(t); submit('') } else setLeft(remain)
    }, 200)
    return () => clearInterval(t)
  }, [idx, phase])

  const finish = (list: { q: Question; ans: string; ok: boolean; ms: number }[], stopped: boolean) => {
    const correct = list.filter((x) => x.ok).length
    const session: Session = { id: Date.now().toString(36), t: Date.now(), mode: cfg ? cfg.mode : '', source: cfg ? cfg.source : '', total: list.length, correct, ms: Date.now() - startAll.current, exam: !!(cfg && cfg.exam), stopped }
    if (list.length > 0) st.finishSession(session)
    NAV.result = { session, cfg: cfg as QuizConfig, misses: list.filter((x) => !x.ok).map((x) => ({ q: x.q, ans: x.ans })), answered: list }
    nav.replace('results')
  }
  const advance = (list: { q: Question; ans: string; ok: boolean; ms: number }[]) => {
    if (idx + 1 >= questions.length) finish(list, false)
    else { setIdx(idx + 1); setPhase('ask'); setPicked(''); setTyped(''); setUsed([]) }
  }
  const submit = (ans: string) => {
    if (!q || phase !== 'ask') return
    const ok = q.choices ? ans === q.answer : LOGIC.matches(ans, q.accepted, q.loose)
    const ms = Date.now() - began.current
    st.answer(q, ans, ok, ms)
    const list = [...log, { q, ans, ok, ms }]
    setLog(list); setPicked(ans)
    if (cfg && cfg.exam) advance(list)
    else {
      setPhase('feedback')
      if (st.settings.speak) speak(q.kind === 'kana' ? q.item : (q.speak ?? q.item.replace('w:', '')))
    }
  }
  const quit = () => Alert.alert('Stop this quiz?', 'Answers so far are kept.', [{ text: 'Keep going', style: 'cancel' }, { text: 'Stop', style: 'destructive', onPress: () => (log.length > 0 ? finish(log, true) : nav.replace('quizsetup')) }])

  if (!cfg || questions.length === 0) return <Screen title="Quiz" tabs={false} back><Empty title="This quiz did not start" text="It may have been interrupted, or there was nothing to ask. Choose a quiz again."><Btn label="Back to quizzes" onPress={() => nav.replace('quizsetup')} /></Empty></Screen>
  const last = log[log.length - 1]
  return (
    <Screen title={(idx + 1) + ' of ' + questions.length} subtitle={MODES.find((m) => m.key === cfg.mode)?.label} tabs={false} right={<IconBtn icon={X} label="Stop quiz" onPress={quit} />} scrollEnabled>
      {cfg.timer > 0 && phase === 'ask' ? <Bar pct={(left / cfg.timer) * 100} label={Math.ceil(left) + ' seconds left'} /> : null}
      <View style={{ alignItems: 'center', gap: 8, paddingVertical: 10, minHeight: q.chunks ? 100 : 170, justifyContent: 'center' }}>
        {q.promptKind === 'audio'
          ? <Btn kind="line" icon={Volume2} label="Play again" onPress={() => speak(q.speak ?? '')} />
          : <Text accessibilityRole="header" style={{ fontFamily: q.promptKind === 'glyph' || q.promptKind === 'word' || q.promptKind === 'sentence' ? SERIF : undefined, fontSize: q.promptKind === 'glyph' ? 110 : q.promptKind === 'word' ? 64 : q.promptKind === 'sentence' ? 30 : q.chunks ? 26 : 44, fontWeight: q.promptKind === 'romaji' || q.promptKind === 'meaning' ? '700' : '400', color: T.ink, textAlign: 'center', includeFontPadding: false }}>{q.prompt}</Text>}
        {q.promptKind === 'sentence' && q.sub ? <Text style={{ fontSize: 16, color: T.sub, textAlign: 'center' }}>{q.sub}</Text> : null}
        <Text style={{ fontSize: 14, color: T.sub }}>{q.chunks ? 'Tap the pieces in order' : q.skill === 'typing' ? (q.kind === 'kana' ? 'Type the reading in romaji' : 'Type the reading in romaji or kana') : q.promptKind === 'audio' ? 'Listen, then choose' : q.promptKind === 'sentence' ? 'Pick the missing piece' : q.skill === 'recall' ? 'Choose the answer' : q.skill === 'reading' ? 'Choose the kana' : 'Choose the answer'}</Text>
      </View>
      {failed && q.promptKind === 'audio' ? <Note icon={WifiOff}>Audio is not available on this device. Skip this one.</Note> : null}
      {q.chunks && q.bank ? (
        <View style={{ gap: 14 }}>
          <View style={{ minHeight: 68, flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 12, borderRadius: 22, backgroundColor: T.fill, alignItems: 'center' }}>
            {used.length === 0 ? <Text style={{ fontSize: 15, color: T.sub }}>Your sentence appears here</Text> : null}
            {used.map((bi, i) => (
              <Pressable key={i} accessibilityRole="button" accessibilityLabel={'Remove ' + (q.bank as string[])[bi]} disabled={phase !== 'ask'} onPress={() => setUsed(used.filter((_, j) => j !== i))} style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: T.card, justifyContent: 'center' }}>
                <Text style={{ fontFamily: SERIF, fontSize: 22, color: T.ink }}>{(q.bank as string[])[bi]}</Text>
              </Pressable>
            ))}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {q.bank.map((c, bi) => (
              <Pressable key={bi} accessibilityRole="button" accessibilityLabel={c} disabled={phase !== 'ask' || used.includes(bi)} onPress={() => setUsed([...used, bi])} style={{ minHeight: 48, paddingHorizontal: 16, borderRadius: 24, backgroundColor: T.card, justifyContent: 'center', opacity: used.includes(bi) ? 0.3 : 1 }}>
                <Text style={{ fontFamily: SERIF, fontSize: 24, color: T.ink }}>{c}</Text>
              </Pressable>
            ))}
          </View>
          {phase === 'ask' ? <Btn label="Check" disabled={used.length !== q.bank.length} onPress={() => submit(used.map((bi) => (q.bank as string[])[bi]).join(''))} /> : null}
        </View>
      ) : q.choices ? (
        <View style={{ gap: 10 }}>
          {q.choices.map((c) => {
            let s: 'idle' | 'right' | 'wrong' | 'dim' = 'idle'
            if (phase === 'feedback') s = c === q.answer ? 'right' : c === picked ? 'wrong' : 'dim'
            return <Choice key={c} label={c} state={s} disabled={phase !== 'ask'} onPress={() => submit(c)} />
          })}
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          <TextInput accessibilityLabel="Your answer" value={typed} onChangeText={setTyped} editable={phase === 'ask'} autoFocus autoCapitalize="none" autoCorrect={false} returnKeyType="done" onSubmitEditing={() => typed.trim() && submit(typed)}
            placeholder="romaji" placeholderTextColor={T.sub} style={{ minHeight: 60, borderWidth: 1.5, borderColor: T.line, borderRadius: 18, paddingHorizontal: 14, fontSize: 26, color: T.ink, backgroundColor: T.card }} />
          {phase === 'ask' ? <Btn label="Check" disabled={!typed.trim()} onPress={() => submit(typed)} /> : null}
        </View>
      )}
      {q.promptKind === 'audio' && phase === 'ask' ? <Btn kind="quiet" label="Can't hear it? Skip" onPress={() => advance(log)} /> : null}
      {phase === 'feedback' && last ? (
        <View style={{ gap: 12, borderTopWidth: 1, borderTopColor: T.line, paddingTop: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <Stamp ok={last.ok} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 20, fontWeight: '700', color: last.ok ? T.mossText : T.sealText }}>{last.ok ? 'Correct' : last.ans ? 'Not yet' : 'Time is up'}</Text>
              {!last.ok ? <Text style={{ fontSize: 16, color: T.ink, marginTop: 2 }}>Answer: {q.answer}{q.kind === 'kana' && q.skill !== 'recognition' && q.skill !== 'typing' ? '' : ''}</Text> : null}
              {!last.ok && last.ans ? <Text style={{ fontSize: 14, color: T.sub }}>You chose {last.ans}</Text> : null}
              {q.kind === 'kana' ? <Text style={{ fontSize: 14, color: T.sub }}>{q.item} is read {KANA_MAP.get(q.item)?.r}</Text> : null}
            </View>
          </View>
          <Btn kind="seal" label={idx + 1 >= questions.length ? 'See results' : 'Next'} onPress={() => advance(log)} />
        </View>
      ) : null}
    </Screen>
  )
}

/* @arkzen:native:page:quiz:end */

/* @arkzen:native:page:results */
/* @arkzen:native:page:layout:bare */

const ResultsScreen = () => {
  const T = useTheme()
  const nav = useNav()
  const r = NAV.result
  if (!r) return <Screen title="Results"><Empty title="No results to show" text="Finish or stop a quiz and its results appear here."><Btn label="Choose a quiz" onPress={() => nav.replace('quizsetup')} /></Empty></Screen>
  const s = r.session
  const pct = s.total ? Math.round((s.correct / s.total) * 100) : 0
  const good = r.answered.filter((a) => a.ok)
  const avg = good.length ? (good.reduce((x, a) => x + a.ms, 0) / good.length / 1000).toFixed(1) : '0'
  const show = (q: Question) => (q.promptKind === 'audio' ? 'Audio ' + (q.speak ?? '') : q.prompt)
  const retry = () => { NAV.quiz = { mode: r.cfg.mode === 'exam' ? 'mixed' : r.cfg.mode, source: 'keys', keys: r.misses.map((m) => m.q.item), count: Math.max(5, r.misses.length), timer: 0, exam: false }; nav.replace('quiz') }
  return (
    <Screen title="Results" subtitle={s.stopped ? 'Stopped early. Answers so far are kept.' : s.exam ? 'Exam' : undefined}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <Seal ch={pct + '%'} size={92} tone={pct >= 80 ? 'red' : 'ink'} label={pct + ' percent correct'} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontSize: 22, fontWeight: '700', color: T.ink }}>{s.correct} of {s.total} correct</Text>
          <Text style={{ fontSize: 15, color: T.sub }}>Accuracy {pct}%. Speed {avg} s per correct answer. {Math.max(1, Math.round(s.ms / 60000))} min.</Text>
        </View>
      </View>
      {s.source.startsWith('group:') && !s.stopped ? <Note>{pct >= 80 ? 'Lesson passed. It now shows as done on Learn.' : 'Lesson needs 80% to count as done. Try once more.'}</Note> : null}
      {r.misses.length > 0 ? (
        <Section title={s.exam ? 'Answers to review' : 'Missed'}>
          {r.misses.map((m, i) => <Row key={i} title={show(m.q) + '  →  ' + m.q.answer} sub={m.ans ? 'You answered ' + m.ans : 'No answer'} />)}
        </Section>
      ) : <Text style={{ fontSize: 16, color: T.sub }}>Nothing missed.</Text>}
      {r.misses.length > 0 ? <Btn label="Retry the misses" onPress={retry} /> : null}
      <Btn kind="line" label="New quiz" onPress={() => nav.replace('quizsetup')} />
      <Btn kind="quiet" label="Back to Today" onPress={() => nav.replace('')} />
    </Screen>
  )
}

/* @arkzen:native:page:results:end */

/* @arkzen:native:page:progress */
/* @arkzen:native:page:layout:bare */

const ProgressScreen = () => {
  const T = useTheme()
  const nav = useNav()
  const st = useStudy()
  const now = Date.now()
  if (st.attempts.length === 0 && st.sessions.length === 0) return <Screen title="Progress"><Empty title="Nothing to show yet" text="Take a lesson check or a quiz and your accuracy, speed and weak spots appear here."><Btn label="Choose a quiz" onPress={() => nav.go('quizsetup')} /></Empty></Screen>
  const stats = LOGIC.skillStats(st.attempts).filter((s) => s.n > 0)
  const fc = LOGIC.forecast(st.reviews, now)
  const max = Math.max(1, ...fc)
  const weak = LOGIC.weak(st.attempts, 8)
  const pairs = LOGIC.confused(st.attempts, 5)
  const dayName = (i: number) => (i === 0 ? 'Now' : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(now + i * 86400000).getDay()])
  return (
    <Screen title="Progress">
      <Section title="Accuracy and speed">
        {stats.map((s) => (
          <View key={s.skill} style={{ gap: 4 }}>
            <Text style={{ fontSize: 15, color: T.ink, fontWeight: '600' }}>{s.skill}</Text>
            <Bar pct={(s.ok / s.n) * 100} label={Math.round((s.ok / s.n) * 100) + ' percent correct'} />
            <Text style={{ fontSize: 14, color: T.sub }}>{Math.round((s.ok / s.n) * 100)}% of {s.n}{s.avgMs ? ', ' + (s.avgMs / 1000).toFixed(1) + ' s on correct answers' : ''}</Text>
          </View>
        ))}
      </Section>
      <Section title="Reviews coming up">
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 110 }}>
          {fc.map((n, i) => (
            <View key={i} accessible accessibilityLabel={dayName(i) + ': ' + n + ' reviews'} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 4 }}>
              <Text style={{ fontSize: 12, color: T.sub }}>{n}</Text>
              <View style={{ width: '100%', height: Math.max(3, (n / max) * 64), backgroundColor: i === 0 ? T.seal : T.ink }} />
              <Text style={{ fontSize: 12, color: T.sub }}>{dayName(i)}</Text>
            </View>
          ))}
        </View>
      </Section>
      <Section title="Weak items">
        {weak.length === 0 ? <Text style={{ fontSize: 15, color: T.sub }}>None right now.</Text> : weak.map((w) => <Row key={w.item} title={LOGIC.label(w.item, st.words)} sub={'Missed ' + w.miss + ' of ' + w.tot} onPress={KANA_MAP.has(w.item) ? () => { NAV.char = w.item; nav.go('character') } : undefined} />)}
      </Section>
      {pairs.length > 0 ? (
        <Section title="Mixed up most">
          {pairs.map((p) => <Row key={p.a + p.b} title={p.a + '  and  ' + p.b} sub={p.n + (p.n === 1 ? ' time' : ' times')} />)}
        </Section>
      ) : null}
      <Section title="Recent sessions">
        {st.sessions.slice(-5).reverse().map((s) => <Row key={s.id} title={s.correct + ' of ' + s.total + (s.exam ? ', exam' : '')} sub={new Date(s.t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ', ' + s.mode + ', ' + s.source.replace('group:', '')} />)}
      </Section>
    </Screen>
  )
}

/* @arkzen:native:page:progress:end */

/* @arkzen:native:page:words */
/* @arkzen:native:page:layout:bare */

const WordsScreen = () => {
  const T = useTheme()
  const nav = useNav()
  const st = useStudy()
  const [q, setQ] = useState('')
  const [sort, setSort] = useState('new')
  const [tag, setTag] = useState('')
  const [note, setNote] = useState('')
  const [paste, setPaste] = useState('')
  const [tools, setTools] = useState(false)
  const miss = (w: WordItem) => st.attempts.filter((a) => a.item === 'w:' + w.id && !a.ok).length
  const tags = Array.from(new Set(st.words.flatMap((w) => w.tags.split(',').map((t) => t.trim()).filter((t) => !!t))))
  const list = st.words
    .filter((w) => !tag || w.tags.split(',').map((t) => t.trim()).includes(tag))
    .filter((w) => !q.trim() || [w.kana, w.kanji, w.romaji, w.meaning, w.tags].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => (sort === 'az' ? a.romaji.localeCompare(b.romaji) : sort === 'hard' ? miss(b) - miss(a) : b.added - a.added))
  const quote = (v: string) => '"' + String(v).replace(/"/g, '""') + '"'
  const exportCsv = async () => {
    const head = 'kana,kanji,romaji,meaning,sentence,sentence_meaning,tags,difficulty,notes'
    const rows = st.words.map((w) => [w.kana, w.kanji, w.romaji, w.meaning, w.sentence, w.sentenceMeaning, w.tags, w.difficulty, w.notes].map(quote).join(','))
    try { await Clipboard.setStringAsync([head, ...rows].join('\n')); setNote('Copied ' + st.words.length + ' words as CSV. Paste them into a spreadsheet or a note.') } catch { setNote('Could not copy the list.') }
  }
  const parseCsv = (text: string) => {
    const rows: string[][] = []
    let row: string[] = []
    let cell = ''
    let inq = false
    for (let i = 0; i < text.length; i++) {
      const c = text[i]
      if (inq) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++ } else inq = false } else cell += c }
      else if (c === '"') inq = true
      else if (c === ',') { row.push(cell); cell = '' }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some((x) => x.trim())) rows.push(row); row = [] }
      else cell += c
    }
    row.push(cell)
    if (row.some((x) => x.trim())) rows.push(row)
    return rows
  }
  const importCsv = () => {
    const rows = parseCsv(paste)
    if (rows.length === 0) { setNote('Nothing to import. Paste CSV rows first.'); return }
    const body = rows[0][0].trim().toLowerCase() === 'kana' ? rows.slice(1) : rows
    const have = new Set(st.words.map((w) => w.kana + '|' + w.meaning))
    let added = 0
    let skipped = 0
    for (const r of body) {
      const kana = (r[0] || '').trim()
      const meaning = (r[3] || '').trim()
      if (!/^[\u3040-\u30ff]+$/.test(kana) || !meaning) { skipped++; continue }
      if (have.has(kana + '|' + meaning)) { skipped++; continue }
      have.add(kana + '|' + meaning)
      st.addWord({ kana, kanji: (r[1] || '').trim(), romaji: (r[2] || '').trim() || LOGIC.toRomaji(kana), meaning, sentence: (r[4] || '').trim(), sentenceMeaning: (r[5] || '').trim(), tags: (r[6] || '').trim(), difficulty: Math.min(3, Math.max(1, parseInt(r[7], 10) || 1)), notes: (r[8] || '').trim() })
      added++
    }
    setNote(added + ' added, ' + skipped + ' skipped (needs kana and a meaning, or already in your list).')
    if (added > 0) setPaste('')
  }
  return (
    <Screen title="Words" subtitle={st.words.length + (st.words.length === 1 ? ' word' : ' words')} right={<IconBtn icon={Plus} label="Add a word" onPress={() => { NAV.wordId = ''; nav.go('wordedit') }} />}>
      {st.words.length === 0 ? (
        <Empty title="No words yet" text="Add your own, or take the starter set of 24 everyday words with readings and short sentences.">
          <Btn label="Add the starter words" onPress={() => setNote(st.addStarterWords() + ' words added to your list.')} />
          <Btn kind="line" label="Add a word" onPress={() => { NAV.wordId = ''; nav.go('wordedit') }} />
        </Empty>
      ) : (
        <>
          {note ? <Note>{note}</Note> : null}
          <Field label="Search" value={q} onChangeText={setQ} placeholder="Reading, meaning or tag" />
          {tags.length > 0 ? <Segmented label="Tag" value={tag} onChange={setTag} options={[{ key: '', label: 'All' }, ...tags.map((t) => ({ key: t, label: t }))]} /> : null}
          <Segmented label="Sort" value={sort} onChange={setSort} options={[{ key: 'new', label: 'Newest' }, { key: 'az', label: 'A to Z' }, { key: 'hard', label: 'Hardest' }]} />
          {list.length === 0 ? <Text style={{ fontSize: 16, color: T.sub }}>No word matches.</Text> : (
            <View style={{ gap: 10 }}>
              {list.map((w) => <Row key={w.id} title={(w.kanji || w.kana) + (w.kanji ? '  ' + w.kana : '')} sub={(st.settings.romaji ? w.romaji + ', ' : '') + w.meaning} onPress={() => { NAV.wordId = w.id; nav.go('word') }} />)}
            </View>
          )}
          <Btn kind="line" label={tag ? 'Quiz the "' + tag + '" words' : 'Quiz my words'} onPress={() => { NAV.quiz = { mode: 'mixed', source: tag ? 'tag:' + tag : 'words', count: 10, timer: st.settings.timerSeconds, exam: false }; nav.go('quiz') }} />
        </>
      )}
      <Section title="Import and export" right={<Btn kind="quiet" label={tools ? 'Hide' : 'Show'} onPress={() => setTools(!tools)} />}>
        {tools ? (
          <View style={{ gap: 10 }}>
            <Btn kind="line" icon={Copy} label="Copy my words as CSV" disabled={st.words.length === 0} onPress={exportCsv} />
            <Field label="Import CSV" value={paste} onChangeText={setPaste} multiline placeholder={'kana,kanji,romaji,meaning,sentence,sentence_meaning,tags,difficulty,notes'} />
            <Btn kind="line" label="Import" disabled={!paste.trim()} onPress={importCsv} />
            {st.words.length === 0 && note ? <Note>{note}</Note> : null}
          </View>
        ) : <Text style={{ fontSize: 14, color: T.sub }}>Back up or share a list, or bring one in from a spreadsheet.</Text>}
      </Section>
    </Screen>
  )
}

/* @arkzen:native:page:words:end */

/* @arkzen:native:page:word */
/* @arkzen:native:page:layout:bare */

const WordScreen = () => {
  const T = useTheme()
  const nav = useNav()
  const st = useStudy()
  const { speak } = useSpeak()
  const w = st.words.find((x) => x.id === NAV.wordId)
  if (!w) return <Screen title="Word" back><Empty title="This word is gone" text="It may have been deleted."><Btn label="Back to words" onPress={() => nav.replace('words')} /></Empty></Screen>
  const remove = () => Alert.alert('Delete this word?', 'Its review history goes too.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => { st.removeWord(w.id); nav.replace('words') } }])
  return (
    <Screen title={w.kana} subtitle={w.meaning} back>
      <View style={{ borderWidth: 1, borderColor: T.line, backgroundColor: T.card, borderRadius: 18, padding: 16, gap: 6, alignItems: 'center' }}>
        <Text style={{ fontFamily: SERIF, fontSize: 56, color: T.ink }}>{w.kanji || w.kana}</Text>
        {w.kanji ? <Text style={{ fontFamily: SERIF, fontSize: 24, color: T.ink }}>{w.kana}</Text> : null}
        {st.settings.romaji ? <Text style={{ fontSize: 18, color: T.sub }}>{w.romaji}</Text> : null}
      </View>
      <Btn kind="line" icon={Volume2} label="Hear it" onPress={() => speak(w.kana)} />
      {w.sentence ? <Section title="Example sentence"><Row title={w.sentence} sub={w.sentenceMeaning} right={<IconBtn icon={Volume2} label="Hear the sentence" onPress={() => speak(w.sentence)} />} /></Section> : null}
      <Section title="Details">
        <Text style={{ fontSize: 15, color: T.ink }}>Level {w.difficulty} of 3{w.tags ? '. Tags: ' + w.tags : ''}</Text>
        {w.notes ? <Text style={{ fontSize: 15, color: T.sub, lineHeight: 22 }}>{w.notes}</Text> : null}
      </Section>
      <Btn label="Quiz this word" onPress={() => { NAV.quiz = { mode: 'mixed', source: 'keys', keys: ['w:' + w.id], count: 4, timer: 0, exam: false }; nav.go('quiz') }} />
      <Btn kind="line" icon={Pencil} label="Edit" onPress={() => nav.go('wordedit')} />
      <Btn kind="danger" icon={Trash2} label="Delete" onPress={remove} />
    </Screen>
  )
}

/* @arkzen:native:page:word:end */

/* @arkzen:native:page:wordedit */
/* @arkzen:native:page:layout:bare */

const WordEditScreen = () => {
  const nav = useNav()
  const st = useStudy()
  const old = st.words.find((x) => x.id === NAV.wordId)
  const [kana, setKana] = useState(old ? old.kana : '')
  const [kanji, setKanji] = useState(old ? old.kanji : '')
  const [romaji, setRomaji] = useState(old ? old.romaji : '')
  const [meaning, setMeaning] = useState(old ? old.meaning : '')
  const [sentence, setSentence] = useState(old ? old.sentence : '')
  const [sm, setSm] = useState(old ? old.sentenceMeaning : '')
  const [tags, setTags] = useState(old ? old.tags : '')
  const [diff, setDiff] = useState(String(old ? old.difficulty : 1))
  const [notes, setNotes] = useState(old ? old.notes : '')
  const [errs, setErrs] = useState<Record<string, string>>({})
  const save = () => {
    const e: Record<string, string> = {}
    const k = kana.trim()
    if (!k) e.kana = 'Enter the word in kana.'
    else if (!/^[\u3040-\u30ff]+$/.test(k)) e.kana = 'Use hiragana or katakana only.'
    if (!meaning.trim()) e.meaning = 'Enter a meaning.'
    setErrs(e)
    if (Object.keys(e).length > 0) return
    const data = { kana: k, kanji: kanji.trim(), romaji: (romaji.trim() || LOGIC.toRomaji(k)), meaning: meaning.trim(), sentence: sentence.trim(), sentenceMeaning: sm.trim(), tags: tags.trim(), difficulty: parseInt(diff, 10) || 1, notes: notes.trim() }
    if (old) st.updateWord(old.id, data)
    else NAV.wordId = st.addWord(data)
    nav.replace(old ? 'word' : 'words')
  }
  return (
    <Screen title={old ? 'Edit word' : 'Add a word'} back tabs={false}>
      <Field label="Kana" value={kana} onChangeText={setKana} error={errs.kana} placeholder="ねこ" />
      <Field label="Kanji (optional)" value={kanji} onChangeText={setKanji} placeholder="猫" />
      <Field label="Romaji" value={romaji} onChangeText={setRomaji} hint={kana.trim() && !romaji.trim() ? 'Left empty, it will be ' + LOGIC.toRomaji(kana.trim()) : 'Left empty, it is filled in from the kana.'} />
      <Field label="Meaning" value={meaning} onChangeText={setMeaning} error={errs.meaning} autoCap="sentences" />
      <Field label="Example sentence (optional)" value={sentence} onChangeText={setSentence} />
      <Field label="Sentence meaning (optional)" value={sm} onChangeText={setSm} autoCap="sentences" />
      <Field label="Tags, separated by commas" value={tags} onChangeText={setTags} />
      <Segmented label="Difficulty" value={diff} onChange={setDiff} options={[{ key: '1', label: 'Level 1' }, { key: '2', label: 'Level 2' }, { key: '3', label: 'Level 3' }]} />
      <Field label="Notes" value={notes} onChangeText={setNotes} multiline autoCap="sentences" />
      <Btn label="Save" onPress={save} />
    </Screen>
  )
}

/* @arkzen:native:page:wordedit:end */

/* @arkzen:native:page:settings */
/* @arkzen:native:page:layout:bare */

const SettingsScreen = () => {
  const T = useTheme()
  const nav = useNav()
  const st = useStudy()
  const s = st.settings
  const [msg, setMsg] = useState('')
  const [paste, setPaste] = useState('')
  const copy = async () => { try { await Clipboard.setStringAsync(st.exportData()); setMsg('Backup copied. Paste it somewhere safe.') } catch { setMsg('Could not copy the backup.') } }
  const restore = () => { const r = st.importData(paste.trim()); setMsg(r.message); if (r.ok) setPaste('') }
  const wipe = () => Alert.alert('Delete all study data?', 'Progress, words and lessons on this phone are erased. A cloud copy, if any, is not touched.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete everything', style: 'destructive', onPress: () => { st.resetAll(); setMsg('All study data deleted.') } }])
  return (
    <Screen title="Settings" back>
      <StoreAlerts />
      <Section title="Theme"><Segmented label="Theme" value={s.theme} onChange={(k) => st.updateSettings({ theme: k as any })} options={[{ key: 'system', label: 'Match phone' }, { key: 'light', label: 'Light' }, { key: 'dark', label: 'Dark' }]} /></Section>
      <Section title="Romaji hints"><Segmented label="Romaji hints" value={s.romaji ? 'on' : 'off'} onChange={(k) => st.updateSettings({ romaji: k === 'on' })} options={[{ key: 'on', label: 'Show' }, { key: 'off', label: 'Hide until tapped' }]} /></Section>
      <Section title="Daily minutes"><Segmented label="Daily minutes" value={String(s.dailyMinutes)} onChange={(k) => st.updateSettings({ dailyMinutes: parseInt(k, 10) })} options={[{ key: '5', label: '5' }, { key: '10', label: '10' }, { key: '20', label: '20' }, { key: '30', label: '30' }]} /></Section>
      <Section title="Default quiz timer"><Segmented label="Quiz timer" value={String(s.timerSeconds)} onChange={(k) => st.updateSettings({ timerSeconds: parseInt(k, 10) })} options={[{ key: '0', label: 'Off' }, { key: '5', label: '5 s' }, { key: '10', label: '10 s' }]} /></Section>
      <Section title="Speak the answer after each question"><Segmented label="Speak answers" value={s.speak ? 'on' : 'off'} onChange={(k) => st.updateSettings({ speak: k === 'on' })} options={[{ key: 'on', label: 'On' }, { key: 'off', label: 'Off' }]} /></Section>
      <Section title="Speech speed"><Segmented label="Speech speed" value={s.slow ? 'slow' : 'normal'} onChange={(k) => st.updateSettings({ slow: k === 'slow' })} options={[{ key: 'normal', label: 'Normal' }, { key: 'slow', label: 'Slow' }]} /></Section>
      <Section title="Account and sync"><Row title="Sync between devices" sub="Optional. Everything works without an account." onPress={() => nav.go('signin')} /></Section>
      <Section title="Backup">
        <Btn kind="line" label="Copy a backup" onPress={copy} />
        <Field label="Restore from a pasted backup" value={paste} onChangeText={setPaste} multiline placeholder="Paste the backup text here" />
        <Btn kind="line" label="Restore" disabled={!paste.trim()} onPress={restore} />
        {msg ? <Note>{msg}</Note> : null}
      </Section>
      <Section title="About">
        <Row title="Credits and sources" onPress={() => nav.go('credits')} />
        <Btn kind="danger" label="Delete all study data" onPress={wipe} />
        <Text style={{ fontSize: 13, color: T.sub }}>Kakitori 1.0.0</Text>
      </Section>
    </Screen>
  )
}

/* @arkzen:native:page:settings:end */

/* @arkzen:native:page:signin */
/* @arkzen:native:page:layout:bare */

const SignInScreen = () => {
  const T = useTheme()
  const nav = useNav()
  const st = useStudy()
  const auth = useAuthStore()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [offline, setOffline] = useState(false)
  const [conflict, setConflict] = useState<{ row: any } | null>(null)
  useEffect(() => { st.load(); auth.fetchMe().catch(() => {}) }, [])

  const submit = async () => {
    setBusy(true); setMsg('')
    try {
      if (mode === 'login') await auth.login(email.trim(), pw)
      else await auth.register(name.trim(), email.trim(), pw, pw)
    } catch (e: any) {
      setMsg(e && e.message ? String(e.message) : 'Could not sign in. Check your details and connection.')
    }
    setBusy(false)
  }
  const mine = async () => {
    const res = await arkzenFetch('/api/kakitori/snapshots')
    const d = await res.json()
    const rows = Array.isArray(d) ? d : (d && d.data) || []
    return rows.find((r: any) => auth.user && r.user_id === auth.user.id) || null
  }
  const upload = async (row: any) => {
    const body = JSON.stringify({ user_id: auth.user ? auth.user.id : 0, device_name: 'Device ' + st.deviceId, payload: st.exportData(), client_updated_at: st.updatedAt || Date.now(), version: 1 })
    const res = row
      ? await arkzenFetch('/api/kakitori/snapshots/' + row.id, { method: 'PUT', body })
      : await arkzenFetch('/api/kakitori/snapshots', { method: 'POST', body })
    if (!res.ok) throw new Error('The server refused the upload.')
    st.markSynced(st.updatedAt || Date.now())
  }
  const download = (row: any) => {
    if (!st.replaceFromCloud(String(row.payload), Number(row.client_updated_at))) throw new Error('The cloud copy could not be read.')
  }
  const sync = async () => {
    setBusy(true); setMsg(''); setOffline(false); setConflict(null)
    try {
      const row = await mine()
      if (!row) { await upload(null); setMsg('Uploaded. Your cloud copy now matches this phone.') }
      else {
        const remoteAt = Number(row.client_updated_at)
        const localChanged = st.updatedAt > st.syncedAt
        const remoteChanged = remoteAt !== st.syncedAt
        if (!localChanged && !remoteChanged) setMsg('Already in sync.')
        else if (localChanged && !remoteChanged) { await upload(row); setMsg('Uploaded this phone.') }
        else if (!localChanged && remoteChanged) { download(row); setMsg('Downloaded the cloud copy.') }
        else setConflict({ row })
      }
    } catch (e: any) {
      setOffline(true); setMsg(e && e.message ? String(e.message) : 'Could not reach the server.')
    }
    setBusy(false)
  }
  const resolve = async (useCloud: boolean) => {
    if (!conflict) return
    setBusy(true)
    try { if (useCloud) download(conflict.row); else await upload(conflict.row); setConflict(null); setMsg(useCloud ? 'Replaced this phone with the cloud copy.' : 'Replaced the cloud copy with this phone.') } catch (e: any) { setOffline(true); setMsg(e && e.message ? String(e.message) : 'Could not finish.') }
    setBusy(false)
  }
  const when = (t: number) => (t ? new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'never')

  if (auth.user) {
    return (
      <Screen title="Sync" subtitle={auth.user.email} back tabs={false}>
        <Note>Your progress lives on this phone. Sync keeps one copy in the cloud so another device can pick it up. Last synced: {when(st.syncedAt)}.</Note>
        {offline ? <Note tone="warn" icon={WifiOff}>You may be offline or the server is unreachable. Nothing is lost. Your progress is safe on this phone.</Note> : null}
        {msg ? <Note>{msg}</Note> : null}
        {conflict ? (
          <Note tone="warn">
            <Text style={{ fontSize: 14, lineHeight: 20, color: T.ink }}>Both this phone and the cloud copy changed since the last sync. The cloud copy is from {when(Number(conflict.row.client_updated_at))}. This phone changed {when(st.updatedAt)}. Choose which one to keep. The other is replaced.</Text>
            <Btn label="Keep this phone" onPress={() => resolve(false)} disabled={busy} />
            <Btn kind="line" label="Use the cloud copy" onPress={() => resolve(true)} disabled={busy} />
          </Note>
        ) : null}
        <Btn label={busy ? 'Working' : 'Sync now'} icon={Cloud} onPress={sync} disabled={busy} />
        <Btn kind="line" label="Sign out" onPress={async () => { await auth.logout(); setMsg('') }} />
        <Text style={{ fontSize: 13, color: T.sub, lineHeight: 19 }}>This version is built for one owner. The snapshot list is not filtered by account on the server, so share the server only with people you trust.</Text>
      </Screen>
    )
  }
  return (
    <Screen title={mode === 'login' ? 'Sign in' : 'Create account'} subtitle="Optional. Only needed to sync devices." back tabs={false}>
      {mode === 'register' ? <Field label="Name" value={name} onChangeText={setName} autoCap="words" /> : null}
      <Field label="Email" value={email} onChangeText={setEmail} keyboard="email-address" />
      <Field label="Password" value={pw} onChangeText={setPw} secure />
      {msg ? <Note tone="warn" icon={WifiOff}>{msg}</Note> : null}
      <Btn label={busy ? 'Working' : mode === 'login' ? 'Sign in' : 'Create account'} onPress={submit} disabled={busy || !email.trim() || !pw} />
      <Btn kind="quiet" label={mode === 'login' ? 'Create an account instead' : 'I already have an account'} onPress={() => { setMode(mode === 'login' ? 'register' : 'login'); setMsg('') }} />
      <Btn kind="quiet" label="Keep using it offline" onPress={() => nav.back()} />
    </Screen>
  )
}

/* @arkzen:native:page:signin:end */

/* @arkzen:native:page:credits */
/* @arkzen:native:page:layout:bare */

const CreditsScreen = () => {
  const T = useTheme()
  const p = { fontSize: 15, lineHeight: 23, color: T.ink }
  return (
    <Screen title="Credits and sources" back>
      <Section title="Stroke order">
        <Text style={p}>Stroke order and the handwriting model come from KanjiVG, copyright Ulrich Apel, licensed CC BY-SA 3.0 (kanjivg.tagaini.net). The strokes here are sampled into short point lists from the original paths. That derived data is shared under the same licence.</Text>
      </Section>
      <Section title="Written for this app">
        <Text style={p}>The kana tables, example words, starter words, the 79 kanji entries with their readings and meanings, the grammar lessons, sentences and reading passages were written for this app. They were not copied from a dictionary and have not been proofread by a Japanese teacher. Check anything important before relying on it.</Text>
      </Section>
      <Section title="Not used yet">
        <Text style={p}>Larger word lists (JMdict) and kanji details (KANJIDIC) come from the Electronic Dictionary Research and Development Group and are licensed CC BY-SA. If they are added, they are credited here first.</Text>
      </Section>
      <Section title="Speech and recording">
        <Text style={p}>Spoken audio uses your phone's own Japanese voice, so quality depends on the voices installed. Recordings of your voice stay on this phone. They are not part of backups or sync.</Text>
      </Section>
    </Screen>
  )
}

/* @arkzen:native:page:credits:end */

/* @arkzen:native:page:kanji */
/* @arkzen:native:page:layout:bare */

const KanjiScreen = () => {
  const T = useTheme()
  const nav = useNav()
  const st = useStudy()
  const [q, setQ] = useState('')
  const list = KANJI.filter((k) => !q.trim() || [k.g, k.meaning, k.on, k.kun, k.ex[1], k.ex[2]].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
  const seen = KANJI.filter((k) => LOGIC.mastery(st.reviews, k.g) > 0).length
  return (
    <Screen title="Kanji" subtitle={seen + ' of ' + KANJI.length + ' started'} back>
      <Field label="Search" value={q} onChangeText={setQ} placeholder="Kanji, meaning or reading" />
      {list.length === 0 ? <Text style={{ fontSize: 16, color: T.sub }}>No kanji matches that search.</Text> : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {list.map((k) => <KanjiCell key={k.g} item={k} level={LOGIC.mastery(st.reviews, k.g)} onPress={() => { NAV.char = k.g; nav.go('character') }} />)}
        </View>
      )}
      <Btn label="Quiz kanji" onPress={() => { NAV.quiz = { mode: 'mixed', source: 'kanji', count: 10, timer: st.settings.timerSeconds, exam: false }; nav.go('quiz') }} />
      <Btn kind="line" label="Kanji reading drill" onPress={() => { NAV.quiz = { mode: 'reading', source: 'kanji', count: 10, timer: 0, exam: false }; nav.go('quiz') }} />
    </Screen>
  )
}

/* @arkzen:native:page:kanji:end */

/* @arkzen:native:page:grammar */
/* @arkzen:native:page:layout:bare */

const GrammarScreen = () => {
  const nav = useNav()
  const st = useStudy()
  const done = (l: GrammarLesson) => l.exercises.filter((_, n) => (st.reviews['recognition:g:' + l.id + ':' + n]?.reps ?? 0) > 0).length
  return (
    <Screen title="Grammar" subtitle={GRAMMAR.length + ' short lessons'} back>
      {GRAMMAR.map((l) => <Row key={l.id} title={l.title} sub={l.gist + '  ' + done(l) + ' of ' + l.exercises.length + ' practised'} onPress={() => { NAV.lesson = l.id; nav.go('grammarlesson') }} />)}
      <Btn label="Mixed grammar quiz" onPress={() => { NAV.quiz = { mode: 'mixed', source: 'grammar', count: 10, timer: 0, exam: false }; nav.go('quiz') }} />
    </Screen>
  )
}

/* @arkzen:native:page:grammar:end */

/* @arkzen:native:page:grammarlesson */
/* @arkzen:native:page:layout:bare */

const GrammarLessonScreen = () => {
  const T = useTheme()
  const nav = useNav()
  const st = useStudy()
  const { speak, failed } = useSpeak()
  const l = GRAMMAR.find((x) => x.id === NAV.lesson)
  if (!l) return <Screen title="Grammar" back><Empty title="No lesson chosen" text="Pick one from the grammar list."><Btn label="Open grammar" onPress={() => nav.replace('grammar')} /></Empty></Screen>
  return (
    <Screen title={l.title} subtitle={l.gist} back>
      {failed ? <Note icon={WifiOff}>Audio is not available on this device.</Note> : null}
      <Text style={{ fontSize: 17, lineHeight: 26, color: T.ink }}>{l.explain}</Text>
      <Section title="Examples">
        {l.examples.map((e, i) => <Row key={i} title={e[0]} sub={(st.settings.romaji ? e[1] + '. ' : '') + e[2]} right={<IconBtn icon={Volume2} label={'Hear ' + e[1]} onPress={() => speak(e[0])} />} />)}
      </Section>
      <Btn label="Practise this lesson" onPress={() => { NAV.quiz = { mode: 'recognition', source: 'lesson:' + l.id, count: l.exercises.length * 2, timer: 0, exam: false }; nav.go('quiz') }} />
    </Screen>
  )
}

/* @arkzen:native:page:grammarlesson:end */

/* @arkzen:native:page:sentences */
/* @arkzen:native:page:layout:bare */

const SentencesScreen = () => {
  const nav = useNav()
  const st = useStudy()
  const { speak, failed } = useSpeak()
  const go = (mode: string) => { NAV.quiz = { mode, source: 'sentences', count: 10, timer: 0, exam: false }; nav.go('quiz') }
  return (
    <Screen title="Sentences" subtitle={SENTENCE_LIST.length + ' short sentences'} back>
      {failed ? <Note icon={WifiOff}>Audio is not available on this device.</Note> : null}
      <Btn label="Build sentences" onPress={() => go('sentence')} />
      <Btn kind="line" label="Dictation" onPress={() => go('dictation')} />
      <Btn kind="line" label="Listening" onPress={() => go('listening')} />
      <Section title="All sentences">
        {SENTENCE_LIST.map((s) => <Row key={s.id} title={s.chunks.join('')} sub={(st.settings.romaji ? s.romaji + '. ' : '') + s.en} right={<IconBtn icon={Volume2} label={'Hear ' + s.romaji} onPress={() => speak(s.chunks.join(''))} />} />)}
      </Section>
    </Screen>
  )
}

/* @arkzen:native:page:sentences:end */

/* @arkzen:native:page:read */
/* @arkzen:native:page:layout:bare */

const ReadScreen = () => {
  const nav = useNav()
  const st = useStudy()
  const score = (p: Passage) => {
    const list = p.questions.map((_, i) => st.attempts.filter((a) => a.item === 'r:' + p.id + ':' + i))
    const last = list.map((l) => (l.length ? l[l.length - 1].ok : null))
    const got = last.filter((x) => x === true).length
    return last.every((x) => x === null) ? 'Not read yet' : 'Last time ' + got + ' of ' + p.questions.length
  }
  return (
    <Screen title="Reading" subtitle="Short passages with questions" back>
      {PASSAGES.map((p) => <Row key={p.id} title={p.title} sub={score(p)} onPress={() => { NAV.passage = p.id; nav.go('passage') }} />)}
    </Screen>
  )
}

/* @arkzen:native:page:read:end */

/* @arkzen:native:page:passage */
/* @arkzen:native:page:layout:bare */

const PassageScreen = () => {
  const T = useTheme()
  const nav = useNav()
  const st = useStudy()
  const { speak, failed } = useSpeak()
  const p = PASSAGES.find((x) => x.id === NAV.passage)
  const [gloss, setGloss] = useState<string[] | null>(null)
  const [ans, setAns] = useState<Record<number, string>>({})
  const [began] = useState(Date.now())
  if (!p) return <Screen title="Reading" back><Empty title="No passage chosen" text="Pick one from the reading list."><Btn label="Open reading" onPress={() => nav.replace('read')} /></Empty></Screen>
  const pick = (i: number, c: string) => {
    if (ans[i] !== undefined) return
    const ok = c === p.questions[i].answer
    st.answer({ item: 'r:' + p.id + ':' + i, skill: 'reading', answer: p.questions[i].answer }, c, ok, Date.now() - began)
    setAns({ ...ans, [i]: c })
  }
  const done = Object.keys(ans).length === p.questions.length
  const right = p.questions.filter((q, i) => ans[i] === q.answer).length
  return (
    <Screen title={p.title} back>
      {failed ? <Note icon={WifiOff}>Audio is not available on this device.</Note> : null}
      <View style={{ backgroundColor: T.card, borderRadius: 28, padding: 20, gap: 12, ...LIFT(T) }}>
        <Text style={{ fontFamily: SERIF, fontSize: 24, lineHeight: 40, color: T.ink }}>{p.text}</Text>
        <Btn kind="line" icon={Volume2} label="Hear the passage" onPress={() => speak(p.text.replace(/\s/g, ''))} />
      </View>
      <Section title="Words in this passage">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {p.gloss.map((g) => (
            <Pressable key={g[0]} accessibilityRole="button" accessibilityLabel={g[0] + ', tap for meaning'} onPress={() => setGloss(gloss && gloss[0] === g[0] ? null : g)} style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: gloss && gloss[0] === g[0] ? T.seal : T.card, justifyContent: 'center', ...LIFT(T) }}>
              <Text style={{ fontFamily: SERIF, fontSize: 20, color: gloss && gloss[0] === g[0] ? T.onSeal : T.ink }}>{g[0]}</Text>
            </Pressable>
          ))}
        </View>
        {gloss ? <Note><Text style={{ fontSize: 16, color: T.ink }}>{gloss[0]}, {gloss[1]}: {gloss[2]}</Text></Note> : <Text style={{ fontSize: 14, color: T.sub }}>Tap a word to see its meaning.</Text>}
      </Section>
      {p.questions.map((q, i) => (
        <Section key={i} title={(i + 1) + '. ' + q.q}>
          <View style={{ gap: 8 }}>
            {q.choices.map((c) => {
              const answered = ans[i] !== undefined
              const s = !answered ? 'idle' : c === q.answer ? 'right' : c === ans[i] ? 'wrong' : 'dim'
              return <Choice key={c} label={c} state={s} disabled={answered} onPress={() => pick(i, c)} />
            })}
          </View>
        </Section>
      ))}
      {done ? <Note><Text style={{ fontSize: 16, fontWeight: '700', color: T.ink }}>{right} of {p.questions.length} correct</Text></Note> : null}
      {done ? <Btn kind="line" label="Back to reading" onPress={() => nav.replace('read')} /> : null}
    </Screen>
  )
}

/* @arkzen:native:page:passage:end */

/* @arkzen:native:page:listen */
/* @arkzen:native:page:layout:bare */

const ListenScreen = () => {
  const T = useTheme()
  const nav = useNav()
  const st = useStudy()
  const { speak, failed } = useSpeak()
  const go = (mode: string, source: string) => { NAV.quiz = { mode, source, count: 10, timer: 0, exam: false }; nav.go('quiz') }
  const sample = SENTENCE_LIST.slice(0, 5)
  return (
    <Screen title="Listening" subtitle="Train your ear with your phone's Japanese voice" back>
      {failed ? <Note icon={WifiOff}>Audio is not available on this device. Install a Japanese text to speech voice in your phone's settings.</Note> : null}
      <Section title="Speech speed">
        <Segmented label="Speech speed" value={st.settings.slow ? 'slow' : 'normal'} onChange={(k) => st.updateSettings({ slow: k === 'slow' })} options={[{ key: 'normal', label: 'Normal' }, { key: 'slow', label: 'Slow' }]} />
      </Section>
      <Section title="Drills">
        <Row title="Hear a sentence, pick the meaning" sub="Ten sentences" onPress={() => go('listening', 'sentences')} />
        <Row title="Dictation" sub="Hear a sentence, build it from pieces" onPress={() => go('dictation', 'sentences')} />
        <Row title="Hear a word, pick it" sub="Uses your words list" onPress={() => go('listening', 'words')} />
        <Row title="Hear a kana, pick it" sub="Hiragana and katakana" onPress={() => go('listening', 'both')} />
      </Section>
      <Section title="Just listen">
        {sample.map((s) => <Row key={s.id} title={s.chunks.join('')} sub={s.en} right={<IconBtn icon={Volume2} label={'Hear ' + s.romaji} onPress={() => speak(s.chunks.join(''))} />} />)}
      </Section>
    </Screen>
  )
}

/* @arkzen:native:page:listen:end */

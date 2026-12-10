/* @arkzen:meta
name: kakitori
version: 2.0.0
description: A quiet desk for learning Japanese by recall. Kana first, then words. Local first on the phone (Expo), with optional sign in to sync one snapshot between devices.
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
  version: 2.0.0
  orientation: portrait
  status_bar_style: default
*/

/* @arkzen:native:frame:expo */
import React from 'react'
import { Stack, usePathname } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { View } from 'react-native'
import { TabBar } from '../../src/screens/kakitori/components/TabBar'
import { useStudy } from '../../src/screens/kakitori/components/hooks'

const TAB_HIDDEN_ROUTES = new Set(['welcome', 'setup', 'quiz', 'wordedit', 'signin'])

export default function KakitoriFrame() {
  const pathname = usePathname() ?? ''
  const route = pathname.split('/').filter(Boolean).pop() ?? ''
  const ready = useStudy((state) => state.ready)
  const onboarded = useStudy((state) => state.settings.onboarded)
  const home = route === '' || route === 'kakitori' || route === 'index'
  const showTabs = !TAB_HIDDEN_ROUTES.has(route) && (!home || (ready && onboarded))

  return (
    <View style={{ flex: 1 }}>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right', freezeOnBlur: true }} />
      {showTabs ? (
        <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 10 }}>
          <TabBar />
        </View>
      ) : null}
    </View>
  )
}
/* @arkzen:native:frame:expo:end */

/* @arkzen:native:config
theme:
  primary: "#1F1D1A"
  background: "#F7F3EA"
  surface: "#FBF8F1"
  text: "#1F1D1A"
  muted: "#5E5850"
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
import { View, Text, TextInput, TouchableOpacity, BackHandler, Pressable, ScrollView, ActivityIndicator, Platform, Alert, Animated, PanResponder, AccessibilityInfo, useColorScheme, KeyboardAvoidingView } from 'react-native'
import { useRouter, usePathname } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Path, Circle, Text as SvgText } from 'react-native-svg'
import { useAudioRecorder, RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioPlayer } from 'expo-audio'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Speech from 'expo-speech'
import * as Clipboard from 'expo-clipboard'
import * as Haptics from 'expo-haptics'
import * as Notifications from 'expo-notifications'
import { Home, GraduationCap, Brain, Book, TrendingUp, Settings, ChevronRight, ArrowLeft, Volume2, Plus, Trash2, Undo2, Eye, Cloud, WifiOff, Check, X, Pencil, Mic, Square, Play, RotateCcw, Copy, Star, Flame, Timer, Search, Zap, Target, Bell, Trophy } from 'lucide-react-native'
import { arkzenFetch, useAuthStore, setActiveTatemono } from '@/arkzen/core/stores/authStore'

setActiveTatemono('kakitori')
/* @arkzen:import:expo:end */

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
export const THEMES = {
  light: { dark: false, bg: '#F6E3E1', card: '#FFF9F6', fill: '#F9ECE9', ink: '#2B1D21', sub: '#6F565C', line: 'rgba(43,29,33,0.12)', seal: '#EE7B8E', sealText: '#B83656', onSeal: '#2B1D21', indigo: '#5B4B8A', moss: '#5F8F6B', mossText: '#3F6B4C', onInk: '#FFF9F6', shadow: '#7A3B4A' },
  dark: { dark: true, bg: '#1D1418', card: '#291D22', fill: '#33252B', ink: '#F7E8EA', sub: '#C9AEB4', line: 'rgba(247,232,234,0.16)', seal: '#F08CA0', sealText: '#F5A3B3', onSeal: '#1D1418', indigo: '#B7A8E6', moss: '#86B58A', mossText: '#9CC7A0', onInk: '#1D1418', shadow: '#000000' },
}
// Soft lift used by cards. Both themes share it so every surface sits at the same height.
export const LIFT = (T: any) => ({ shadowColor: T.shadow, shadowOpacity: T.dark ? 0.35 : 0.1, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 3 })
export const SERIF = Platform.OS === 'ios' ? 'Hiragino Mincho ProN' : 'serif'
export const STORE_KEY = 'kakitori:v1'
export const PERSIST: { timer: any } = { timer: null }

export const DEFAULT_SETTINGS: StudySettings = { onboarded: false, level: 'zero', dailyMinutes: 10, romaji: true, theme: 'system', speak: true, timerSeconds: 10, slow: false, forceMode: true, haptics: true, reminder: '' }

// Cross-screen state. React Native has no URL params here, so screens hand values over in this object.
export const NAV: { char: string; group: string; wordId: string; lesson: string; passage: string; vocab: string; vocabLevel: string; quiz: QuizConfig | null; result: ResultData | null; preset: { mode: string; source: string } | null } = { char: '', group: '', wordId: '', lesson: '', passage: '', vocab: '', vocabLevel: 'n5', quiz: null, result: null, preset: null }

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
  { key: 'sprint', label: 'Sprint', sub: 'A countdown for the whole session. Questions keep coming from what is due, weak, and new until the clock ends.' },
  { key: 'survival', label: 'Survival', sub: 'Three lives. A wrong answer or a timeout costs one. How far can you get?' },
  { key: 'mock', label: 'Mock test', sub: 'Kanji, vocabulary, grammar and listening against one clock. Answers are shown at the end.' },
  { key: 'mixed', label: 'Mixed', sub: 'A rotation of recognition, recall, typing and listening.' },
  { key: 'exam', label: 'Exam', sub: 'Mixed, no hints, and answers are shown only at the end.' },
]
export const SOURCES: { key: string; label: string }[] = [
  { key: 'hiragana', label: 'Hiragana' }, { key: 'katakana', label: 'Katakana' }, { key: 'both', label: 'Both scripts' }, { key: 'youon', label: 'Combinations' },
  { key: 'due', label: 'Due now' }, { key: 'weak', label: 'Weak items' }, { key: 'starred', label: 'Starred' }, { key: 'words', label: 'My words' },
  { key: 'vocab:n5', label: 'Vocab N5' }, { key: 'vocab:n4', label: 'Vocab N4' }, { key: 'vocab:n3', label: 'Vocab N3' }, { key: 'vocab:phrase', label: 'Phrases' },
  { key: 'kanji:n5', label: 'Kanji N5' }, { key: 'kanji:n4', label: 'Kanji N4' }, { key: 'kanji:n3', label: 'Kanji N3' },
  { key: 'grammar', label: 'Grammar' }, { key: 'sentences', label: 'Sentences' },
]
export const STAGES: { key: string; label: string; route: string }[] = [
  { key: 'hiragana', label: 'Hiragana', route: '' }, { key: 'katakana', label: 'Katakana', route: '' },
  { key: 'phrases', label: 'Everyday phrases', route: 'vocab' }, { key: 'vocab', label: 'Vocabulary N5 to N3', route: 'vocab' },
  { key: 'grammar', label: 'Grammar', route: 'grammar' }, { key: 'kanji', label: 'Kanji N5 to N3', route: 'kanji' },
  { key: 'sentences', label: 'Sentences', route: 'sentences' }, { key: 'reading', label: 'Reading', route: 'read' },
  { key: 'listening', label: 'Listening', route: 'listen' }, { key: 'words', label: 'My words', route: 'words' },
]
export const TABS = [
  { key: 'index', label: 'Today', Icon: Home }, { key: 'learn', label: 'Learn', Icon: GraduationCap },
  { key: 'quizsetup', label: 'Quiz', Icon: Brain }, { key: 'words', label: 'Words', Icon: Book }, { key: 'progress', label: 'Progress', Icon: TrendingUp },
]
export const TAB_OF: Record<string, string> = {
  index: 'index', learn: 'learn', lesson: 'learn', grid: 'learn', character: 'learn', write: 'learn',
  vocab: 'learn', vocabword: 'learn', search: 'learn', kanji: 'learn', grammar: 'learn', grammarlesson: 'learn', read: 'learn', passage: 'learn', listen: 'learn', sentences: 'learn',
  quizsetup: 'quizsetup', results: 'quizsetup', words: 'words', word: 'words', wordedit: 'words', progress: 'progress',
}

// ─── Stroke order data ────────────────────────────────────────
// Derived from KanjiVG (c) Ulrich Apel, CC BY-SA 3.0, https://kanjivg.tagaini.net. Each stroke is sampled to 20 points on a 109 unit grid.
// Format: 'char:' then strokes separated by |, each stroke 20 points of two characters, one entry per line. Credited on the Credits screen.
export const STROKE_ALPHA = '!"#$%&()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]^_`abcdefghijklmnopqrstuvwxyz{}~'
export const STROKE_DATA = [
  'あ:<==>??A?B?E>F>H>J>K=N=O=Q<S<T<W<X;Z;];^;|K1L3L7K:J=J@JCIFIJIMHPHTHVHYH^HaHdIhJkJm|XFXOTVO^IeCk;l7e8]=UEPMMUK^LgOkWl`hhbmYq',
  'い:4;5=6@5C5F5I4K4O5Q5T6W7Z7^9`;c<d?gAeAcB_|_AaAbBcDdEeFgGhIhJiLjMkOlPlRmTmUnWnXnZn]',
  'う:E/F/G/H0J0J1K1M1N1O1P2R2S2T2T3T3R4Q5P5O6|=EAFFFJDNBRAVAYD[H]L]P]UZYY^WcTfRiOlKpHr',
  'え:D-E.F.G.H.J.J/L/M/O/O/Q/R/T0T1S2R3Q3P3O4|=GEGLDT@YBTINOIUC]=c7h;h@cF]NXPbQjWo`ohn',
  'お:5?6@7A9A;A<A=@?@A?A?C>E>F=G=I<J<L<M<O;P:|E/F8FBEKEUE`Fj?l7g6^=WFSOOXNcOlTn^jgblWn|_4`5a5b6c6c7c7d7e8f8g9g:h;h;h<i<i=h>h?g?',
  'か:7B:C?BCAG@K?O?TAUEVIVNURTVTZR_PcOhLkHkEh|J1J3J7J:H<G@FCEFCIAKAO?Q=T<W;Z9^7a6c4f3i|c<c=e>f?g@hAhAiCjDjEkFlGlHlJmJnLnMoNoOoP',
  'き:;;<<><@<A<C;E;F;H:J:K9M9O8P8R7T7U7W7X6Z5|@JAJCKFKGJIJJJLJNJOIRITHUHWGXFZF]F^E`EbD|E.G0I3J6K9M<O?PARETGVJXMZO]R_TbWcY`Y]XXW|>h?iAjBkDlFlGlImJmLnNnOnQnSnUnWmXmZl]l^l',
  'く:T.T3R6P9N<K@ICFFDIAMBPETGWIZK_NcOfRiTlUq',
  'け:7385887<7?6B6F5I4L4O4R4U4X4]4`5c7c7a8^:Y|OBOCQCSCTCVCWCXBZB]B^A`AaAcAdAf@h@h?j?l?|^.`1a4a7a<a?aBaFaJaMaP`T`X`[_`^c]gZiXlUo',
  'こ:?8A9C9F9H8J8L8O7Q7T7U7X7Z7^8]:Z;X<V=T>Q?|;Z<^<`=b?dAfCgFhHhJiMiOiRiTiWiYh]h_hbhdg',
  'さ:8B;C<C?CACCBFAHAJAL@N?P?R>T=W<X<[;^:_8b7|E.F0H3J6K8M<O>PARDTFVIXKZN^P_SbUcX`X]VYU|?e@hAhBjDkFlGlImJmLnOnPnRnTnVmXmYm[l^l`l',
  'し:B1C5B:A?ADAIANASAXA^AbCgFkJmOnTnXm^lckgh',
  'す:/A2A5A8A<A@@C?F?J>M=P=T<W<Z<^<b<e;h;l<p<|R-T3T9T@TFTLTSSXO^I[GUIOOMTPUVV^TdQiMnIs',
  'せ:/K3L6L:L=KAJDJGJJINHQHTGXF[F_FcFgEjEmEqE|]1^3^5^7^;^=^@^B^E^H^J^M^O^R^U^X[YX[VZTX|@7A;A?ADAHALAPATAXB^CbEeHhLiPjTjXj^ibifh',
  'そ:A4L3W0Y6Q<HC@J7P@OJMUJbIjH_JTOLVIaMkXncm',
  'た:6?7@9A;A=@?@A@B?D?F>G>I>J=L=N<O<Q<S<T;V:|G0H3G7F:E<D@CCAFAJ?L>O<S<V;Y9]8`7c6g4i3l|PNSNTMVMXLYL[L^K`KbKcKeKgKiLjMhMgNeNcObO|OgOhQiRjTkUlWlXlYl[l^l_lalcldlflhlilklll',
  'ち:6=8=:><>==?=A<C<E<F<H;J;K:N:O9Q9S8T8V7X7|H/G6F<ECCJAP@WAYFULRSPYObOgThZgbch]kUmOo',
  'つ:.G3H:F@CFAL@S?X>`?fAkFmLlSjXf^`bYdTgMhGj',
  'て:37;9B7J6S5Z3c3l1e3]5U9O?JFHMHUJ^OdUh^lel',
  'と:@1A2A3B4C6C7C9D;D<D=E?EAFBFDFFFFFHFJGKGM|c7b<]?XBSEOHJKFOBS?W<]<c?gDjIkOlTlYl_kek',
  'な:5:7;7;9;;;<;>;?:A:B:D:F9F9H8J8K7L7N7O6P5|F.F0F3E5D7D:C<B>AAAC?F>G=J<L;N:P8S7T6W5X|^5`6a6b7c7d7e8g9h9h:i;j<k<l>l?l@lAjAiAhA|[GYLYQZVZ]ZbXgUjPlKmFlDhFcJaPaUaZc`ddghj',
  'に:75787<6?6B5F4I3L3O2T1W1Z1^1b2e3i4i6f7c8_|N<P<R<T<V<X<Z;^;`:b:d:f:h:j;h<g<d=c>`?^@|NZN]O_OaPcRdTeUfWgYh[h^h`hbhdhfghgjglfnf',
  'ぬ:798<:=:@;B;E<G<J<L=O=Q>T?V@XAZA^B`DbEdFg|Q2O>LJGVAb7g2[7O@GJAW?dAlKmXic^jRgY`gcqj',
  'ね:=.?1?4?7>:>=>A>D>G=J=N=Q=T=W=Z=^=b=e<h<l|0A<@BA;J4T1^:TBLKEU>a:j@lKlXhc^hSc[^h`qh',
  'の:O:NDKNGXBb:e3]1R4H<@D:N7X7c:kAoJnUj`cgXk',
  'は:7174777<6?5B5F4J4M3Q3T3X3]3`4d5h6j7g7c9_|KALBNCPCRCTBUBWBXAZA]A^A`Ab@c@e?g?h>k>l>|]/_5_<_B_I`O`U`]_cZhTlOlHjFdLbSbXc`dehjl',
  'ひ:37<7F3A<<D7N5X7c=jGlQjXc^XaObEb:c7hAlIsQ',
  'ふ:F/F0G1H1I2J3K3L3N3O4P4Q4S4T5T6S7Q7P8O8N9|FIGKINKOMROTQVSXT[U^UaUdTgRiOkMlJlGlEkBj|/_0a0b1c1d2e2g3h4h5h6f7e7d8d9c:c<b<b=a?`|eUfVhWhWiXjXkYlZm[n]o^p^p_qaqbpcncmclckc',
  'へ:.J3K6H9F<B@@C>G@JBNFQHTJXN[P_ScVgXj[m_qb',
  'ほ:7275787<6@5C5G4J4O3R3V3Y3^3b4e5i6l7h7d9a|N3O4P4R5S5T4V4W4X3Z3[3^3^3`3b2c2d1e1g1h1|OFPGQHSHTHVHXGYG[G^F_FaFbFcFeEgEhEjDlDmD|_5`;aAaGaMbTbYba`gZjTlNlIhJcPaVa]ccehhll',
  'ま:;<<=?>A=C=F=G=J<K<N<P<R<T<V;X;Z:^:`9b9d9|>M@NANCNFNGNIMKMMLOLQLSKTKVJXJZJ]J^IaIcI|P.R4R<RCRJRQRXRaPhLlFo>n9j=dDcKcRdYg`jfn',
  'み:<7E8M6O<MCJKFSB[>c7h/h.`5Y<WFWNXVZ_]h`od|dOeQeTdUcXcYc[b^a``b_c^f]hZiYkXlVmToSpQq',
  'む:3<3=5=7=8=:<<<=<?<A<B;D;F;G:I:J9L9N8O8Q8|A/B7A@AH?Q<X4]0V3N;JAO?X;`8h>lGmOmXmbkbc|d@eAfAhAhBjCkDlEmFnFoGpHqIqJrKqLqLoLmLlL',
  'め:8<:>;@;B;E<F<I<K<M<O=R>T?V@XAZA]C^DaFcFd|T2S<OFKOGXAc9i3c2X7O?IHDRA]AgFlOmXicaiWl',
  'も:J.K4J:JAHFGMFSFYE`FgGlLpRqXq_odlhfh`gXeS|8?9@<A=A?@A@C@E@F@I?J?L?N>P>R>T=U=X<Y<[<|7N7P8R:S<T=T?TATCTETFTITJSLSNSPRRRTRUQXP',
  'や:1J6L;J?HDFICMAR?W=]<b<h<l>oApGnKjOfRaT[T|I/J/J/K0L0M0N1O1O2P3Q3R3R4S5S6S7S7R7Q7P7|;6=8>;?>@AADAGBJCMDPESFVFXG]H`IcJfJhKlMo',
  'ゆ:374@3I3S3]5^7T<KCEJ@S<^<f>lFmOjWc^ZaP`IZ|R0T3U6U9V<VAVDVGVJWNWRVUVXU]T`TcRgPjOlLo',
  'よ:R?T?T?U?V>X>X>Y>[=]=^=_<`<a<b<c<d<e;g;h;|O.Q4Q<QCQJRRRYSbPhJmDo<n6k9dAcHcOeVh^jco',
  'ら:?.A/A0B0D1E1F2G2I2J2K2L2N2O2P2P3O3N3M4L5|@@=F=L<S<Y;`?^DXJUPTWS^TcVh]gcdh_lXpRqKr',
  'り:B7C9C<C?BBAEAHAJ@N@P@T@W@Y@^@`AcAcBaC^EZ|[2^4^7^;^?^B^F^I^L^P^T^W^Z^^]b[eYhXlUnTq',
  'る:>3I3S0T5O=HFAN9U@SJOTM^QcZceYlOoFmCeMcUh',
  'れ:>-A/A3A7@:@=@A@E?H?K?O?R?U>Y>^>a>d>h>l>o|0D9BB?AF<N6V0^5^<VCOJIQBX<b=bGaQ`Zaeihqc',
  'ろ:A4I6Q3W4R<LBGJAP<W?WFSOOWNaOhTi^ff_lVpNq',
  'わ:B.C1C5C8C<C?BBBFBJBMAPATAWAZA_AcAfAiAlAq|1D:CC?FB@J:R4Y1a8YATHNPJZFdFlJqTo^jfbkXn',
  'を::9;:<:?:A:B9D9F8G8I8J7L7N7O7Q7S6T6V6X5Z6|K.K3J7H;F?CCAF>J<O8R;Q>OBKFJJJOLPPRTRYR_|hCfGbJ]LXOTQOTKVGYD^Ab?gAkEmJoOoToXo^ncm',
  'ん:P/O8J@FGAO<W7_3h0m5f;^AWITOYPcSlZockhcm[',
  'が:7B:C?BCAG@K?O?TAUEVIVNURTVTZR_PcOhLkHkEh|J1J3J7J:H<G@FCEFCIAKAO?Q=T<W;Z9^7a6c4f3i|c<c=e>f?g@hAhAiCjDjEkFlGlHlJmJnLnMoNoOoP|e1f2f2g2g3h3h3h3h3i4i4i5j5j6k6k7k7l7l7l8|k-k.l.l.l.l.m.m/n/n0o0o0p1p1q2q2q3q3q3q3',
  'ぎ:;;<<><@<A<C<E;F;H:J:K:M9O9P8R8T7U7W7X6Z5|@JAKCKFKGKIJJJLJNJOIRITHUHWGXGZF]F^F`EbD|E.G0I3J7K9M<O?PBRETGVJXMZO]R_TbWcY`Y]XXW|>h?iAjBkDlFlGmImJnLnNnOnQnSnUnWmXmZm]l^l|c2c2c3d3d3e3e3f4f4f5g5g6h6h6h7h7h7h7i8i9|h.h.i.i.j.j/k/k/l0l0l1l1m2m2m2n3n3o3o3o4',
  'ぐ:T.T3R6O9N<K@ICFFDIAMBPETGWIZK_NcOfRiTlUq|`;`;a<a<a<b<b<c=c=c>c>c?d?d?e@e@eAfAfAfA|e7e7f7f7g7g8h8h8h9h9i:i:j;j;k;k<k<l<l<l=',
  'げ:7386897<7?6B6F5I4L4O4S4V4Y4^4a5d7d7a8^:Z|OBOCQDSDTDVCWCXCZB]B^B`AaAcAdAfAh@h@j@l@|^.`1a4a8a<a?aCaFaJaNaQ`T`X`]_`^c]gZjXlUo|j-k-k.l.l.l.l.l/m/m0n0n1n1o1o2p2p3p3q3q4|p)p)q)q)q)q*r*r*s+s+s,t,t-u-u-v.v.v.v.v/',
  'ご:?8A9C:F9H9J8L8O7Q7T7U7X7Z7^8]:Z<X<V=T>Q?|;Z<^<`=c?dAfCgFhHhJiMiOiRiTiWiYi]h_hbhdg|e/f0f0g0g1h1h2h2h2h3i3i3j3j4j4k5k5k6l6l7|k+k,l,l,l-l-m-m.n.n.o.o.p/p/p0q0q1q1q2q2',
  'ざ:8B;C<C?CACCBFBHAJAL@N@P?R>T=W<X<[;^:_8b7|E.F0H3J6K8M<O>PARDTFVIXKZN^P_SbUcX`X]WYU|?f@hAiBjDlFlGmImJnLnOnPnRnTnVnXmYm[l^l`l|e.e.f.f.g/g/h0h0h0h1h1i2i2j3j3j3k3k4k4l5|j)k*k*l*l+l+l+m,m,n-n-o-o.p.p.p.q/q/q0q0',
  'じ:B0C5B:A?ADAIANARAWA]AbCgFjJmOnTnXm^lcjgh|W8X8X9X9X9Y:Y:Z;Z;Z<[<[<]<]<]=^=^>^>^?^@|^4^4^5^5_5_6`6`6a7a7b7b7b8c8c8c9c9d:d:d;',
  'ず:/A2A5A8A<A@@C?F?J>M=P=T<W<Z<^<b<e;h;l<p<|R-T3T9T@TFTLTSSXO^I[GUIOOMTPUVV^TdQiMnIs|c-c-c.c.d.d.e.e/f/f0g0g1g1h1h2h2h3h3h3i4|h)h)h)i)i)j*j*k*k+l+l,l,l-m-m-m.n.n.o.o/',
  'ぜ:/K3L6L:L=KAJDJGJJINHQHTGXG[F`FcFgEjEmEqE|]1^3^5^7^;^=^@^B^E^H^J^M^O^R^U^X[YX[VZTX|@7A;A?ADAHALAPATAXB^CbEeHhLiPjTjXj^ibifh|h0i1i1j1j2k2k3l3l3l3l3l4m4m5n5n6n6o7o7o7|n,n-o-o-p.p.q.q.q.q/r/r/s0s0t1t1t2u2u3u3',
  'ぞ:A4L3W0Y6Q<HC@J7P@OJMUJbIjH_JTOLVIaMkXncm|g8g8h8h9h9h:i:i:i;j;j<k<k<k<l=l=l>l>l?m?|l4l4l4m5m5n6n6o6o7p7p7q7q7q8q8q9r9r:r:s;',
  'だ:6?7@9A;A=@?@A@B?D?F>G>I>J=L=N<O<Q<S<T;V:|G0H3G7F:E<D@CCAFAJ?L>O<S<V;Y9]8`7c6g4i3l|PNSNTMVMXLYL[L^K`KbKcKeKgKiLjMhMgNeNcObO|OgOhQiRjTkUlWlXlYl[l^l_lalcldlflhlilklll|b4c5c5c6c6c6d7d7e7e7f8f8f8g9g9g:h:h;h;h<|g1h1h1h2h2i2i3j3j3k3k3l4l4l4l5l5m6m6n7n7',
  'ぢ:6=8>:><>=>?=A=C<E<F<H<J;K;N:O:Q9S9T8V7X7|H/G6F<ECCJAP@WAYFULSSPYObPgTh[gbch]kUmOo|a4a4b4b5c5c6c6c6c7d7d7e7e8e8f9f9f:g:g;g;|f0g0g0h1h1h2h2i2i3i3j3j3k3k4l4l5l5l6l6m6',
  'づ:.G3H:F@CFAL@S?X>`?fAkFmLlSjXf^`bYdTgMhGj|f1g1g2g2h2h3h3h3i3i4j4j5j5k5k6k6l7l7l7l7|k-l-l.l.l.m.m.n.n/o/o0p0p1q1q1q2q2q3r3r3',
  'で:37;9B7J6S5Z3c3l1e3]5U9O?JFHMHUJ^OdUh^lel|aEbEbEbFcFcFcFcFdGdGeHeHeIfIfJfJgJgJgKhK|fAgAgAhAhAhBhBiBiCjCjCkDkDlElElFlFlFmFmF',
  'ど:@1A2A3B4C6C7C9D;D<D=E?EAFBFDFFFFFHFJGKGM|c7b<]?XBSEOHJKFOBS?W<]<c?gDjIkOlTlYl_kek|h.i.i.j/j/k/k0l0l1l1l2l2m2m3m3n3n3n4o4o5|n*n*o*o+p+p+q,q,q,q-r-r.r.s.s.t.t/u/u0u0',
  'ば:7174777<6?5B5F4J4M3Q3T3X3]3`4d5h6j7g7c9_|KAMBOCPCRCTCUBWBXAZA]A^A`Ab@c@e?g?h>k>l>|]/_5_<_B_I`O`U`]_cZhTlOlHjFdLbSbXc`dehjl|i.i/j/j/k0k0l1l1l1l2l2m3m3m3n3n4o4o5o5o6|n*o+o+p+p,q,q,q-q-r.r.s.s.s.t/t/u0u0u1v1',
  'び:37<7F3A<<D7N5X7c=jGlQjXc^XaObEb:c7hAlIsQ|j.k.k.l.l.l.l/m/m0n0n1n1o1o2p2p3p3q3q3q4|p)p)q)q*q*q*r+r+s+s,t,t-u-u-v.v.v.v.v/v/',
  'ぶ:E/F0F1H1I2J3K3L3M3O4O4Q4R4T5T6R7Q7P8O8N9|FIGKINJOMROTPVRXT[T^UaTdTgRiOkMlJlGlEkAj|/`0a0c1c1e2f2g3h4h5h6g7f7e8d9c:c<c<b=b?a|eUfVgVhWiXjXkYlZl[m]n^o^p_qaqbocnclclcjc|`/`0a0a0b1b1b2c2c2c3c3d3d3d4e4e5e5f6f6f7|e+f,f,g,g-h-h-h.h.h.i.i.j/j/k0k0l1l1l2l2',
  'べ:.J3J6H9F<B@@D>G@JBNFQHTJXN[P_ScVgXj[m_qb|Y8Y8Z8Z9[9[:]:]:];^;^<^<^<^<_=_=`>`>`?a?|_4`4`4a5a5b6b6c6c7c7c7d7d7d8e8e9f9f:f:g;',
  'ぼ:7275787<6@5C5G4J4O3R3V3Y3^3b4e5i6l7h7d9a|N3O4P4R5S5T4V4W4X3Z3[3^3^3`3b2c2d1e1g1h1|OFPGQHSHTHVHXGYG[G^F_FaFbFcFeEgEhEjDlDmD|_5`;aAaGaMbTbYba`gZjTlNlIhJcPaVa]ccehhll|l7l7l8l8l8m9m9n:n:o;o;o<p<p<q<q<q=q=q>q>|q3q3q4q4r4r5s5s5t6t6u7u7v7v7v7v8v8w9w9w:',
  'ぱ:7174777<6?5B5F4J4M3Q3T3X3]3`4d5h6j7g7c9_|KALBNCPCRCTBUBWBXAZA]A^A`Ab@c@e?g?h>k>l>|]/_5_<_B_I`O`U`]_cZhTlOlHjFdLbSbXc`dehjl|n6l6k5i3h2h0i.j,l+m*o*q+r,t.t0t2s3q5p6n6',
  'ぴ:37<7F3A<<D7N5X7c=jGlQjXc^XaObEb:c7hAlIsQ|q4o4l3l2k0k.k,l*n)p)q)s)u*v,v.v0v2t3r4q4',
  'ぷ:E/F0F1H1I2J3K3L3M3O4O4Q4R4T5T6R7Q7P8O8N9|FIGKINJOMROTPVRXT[T^UaTdTgRiOkMlJlGlEkAj|/`0a0c1c1e2f2g3h4h5h6g7f7e8d9c:c<c<b=b?a|eUfVgVhWiXjXkYlZl[m]n^o^p_qaqbocnclclcjc|f8d7b7a5`3`2`0b.c-e-g-h-j.l0l2l3k5i7h7f8',
  'ぺ:.J3K6H9F<B@@C>G@JBNFQHTJXN[P_ScVgXj[m_qb|`A^@[?Z>Y<Y:Y8Z7]5_5a5c5d7e8f:f<e>c?b@`A',
  'ぽ:7275787<6@5D5G4J4O3R3V3Y3^3b4f5i6l7h7d9a|N3O4P5R5S5T4V4W4X4Z3[3^3^3`3b3c2d2e1g1h1|OGPGQHSHTHVHXHYG[G^G_FaFbFcFeFgEhEjDlDmD|_5`;aAaGaNbTbZba`gZjTlNlIhJcPaVb]ccehhll|q>p>n=l<l:l8l6m4o3q3r3u3v4w7w8w:v<v=s>q>',
  'ゃ:7T<U?TCRFPJONMRKUJYI^IcIgJiMjQhUeXbZ^]X]|J>K?L?M?M?N@O@O@OAPAQAQBRBRCSDSEREREQEPE|@DAFBHBJCMDOEQFTFVFXG[H^IaIcJeJhKjLlMoNq',
  'ゅ:9D9J8R8Y9b:c<Z@TFOKJRHYGbJgOhVe^`cXfPdJa|R>T@TCTFTHTKTNUPUTUVUYU]T_TcTeShRjPlOoMq',
  'ょ:RKSKTKTKUJVJWJXJXJYJZJ[J]I^I^I_I`HaHbHcH|O=QBQIQOQTQZRaRgPlLpFq@q<n>iDhJhOiUkZn`q',
  'っ:5T:U?TCQHOMOSNXN^OcPfThXh^ecbh^jXlTnOpJq',
  'ア:6798=8B7F7J7O6S5W4[4`3d3h3i7f9c<^>ZAWBTE|NDOFOINKMMLOLRKTJWJXI[H^F`FcEeCgBiAk?l>o',
  'イ:]0[3Y5X7V:T<R?PANCLFJGHJFKCMAO>Q<S:T7V4X|PFQHRJRMRORQRTRVRXRZR^R_RbRdRfRhRkRlRoRq',
  'ウ:N.O.O/O0O1O2O3O3O4O5O6O7O7O7O8O9O:O;O<O<|7<8=9>9?9A9A9C9D9F9F9H9I9J9K9L9N9O9P9Q9S|:@@?F>K>Q=W<^<c;i<hAgFdLaQ^VZ[WaSeOiJmFq',
  'エ:<@>@A@B@E@F?I?J?M>O>Q>T=U=X=Y=]<^<a<c<e<|NAOCODOFOGOIOJOKOMOOOPOROSOTOVOXOYO[O]O^|2a5b8b;b>aAaE`H`J`N_Q_T_X^Z^^^b^e^h^k_n`',
  'オ:3A5B8B<B?AAAEAHAK@O@Q?T?X?[>_>b>e>h=l>o?|T/U3U7U;U>UBUFUJUMUQUTUXU^UaUeUhTlSoPmNk|T@SBRDPFOHMJKKJMHOFPERCTAU?W=X<Z:]8^6`4a',
  'カ:7D<EADGCMBRBXA^Ac@hAhGgLeQcWb]_b]gYkTlOi|P0Q3P7P:O<O@MCLFKIJLIOGRFTDWBZA^>`<c:e7h',
  'キ:8C;D=D@DACDBFAIAKAM@O?R?T>W=X<[<^<a;c;f;|3X5Y8X<X>WAVEUGTJTNSPRTQWPYP^OaOdNgMjMmM|J0M3N6N9O<O@OCPFPJQMRPRTSXS[T_TcTfTiUlUp',
  'ク:K3K3K5J7J8J9I;H<G=F>F@EADBCDBEAFAG@H?J=J|L:Q9V8[7`6e6d;b?_C]HYLWPTTPXN[J`FcCg?j<l',
  'ケ:D1D3D4C6B8A:A<@=??>A=B<C<E;F9H8J7K6M5N3O|AADAFAHAJALAO@Q@T?U?X>Z>]=_=b<d<f<h<k<m<|WBXEWGWJVLUOTQTSSURXPZO^N_MbKcJfHhFiEkCl',
  'コ:;??AC@G?K?O>T=X<]<a<e<h>gBfFeJcOcScWb[a`|9c;c=d@cAcDcFcHcJcMbObQbTbVaXaZa^a`abadb',
  'サ:/F3H7H:G=FAFDFGFJENEQDTDXD]D`CcCgCjCmCqD|A5A7A9A;A<A>AAABADAFAHAJAKANBOBQBSBUBWBX|]0^3^7^:^>^A^E^I]L[OZSYWXZW^UaTdQhOjLlJo',
  'シ:C3D3D3E3F3F3F4G4G5H5I5I6J6J7J7J7K8K8L9L9|7F8F8F9F:F;F;G<G<G<H=H>I>I?J?J@JAJAKAKAL|=iAiDiFhJfLdOcQ`T^V]XY[W^UaScPeNgKiIkFmD',
  'ス:;:A<F:K9Q7W6]5a7_=]BXGUKRPOTJYF^Bb=e8h3j|TQVRWTXTZU]W^X_X`Zb[c^d^e`gbhchdifkglhlj',
  'セ:0J4L8K<JAJEIIHMGQFUEXD^CbBfAjAkEhHeKcO_Q|E3F6F;F?FCFHFLFPFUFYF^GcJgMhRhVh[h`hdhhh',
  'ソ:676778797:8;9<9<:<:=;><?<@<A<A=B=C=D>E>F|h3h7h;g>eAcEbI`L^O[RYUWXT[R_ObMdJgGiElAn',
  'タ:J3J4J6J7I9H;G<F=F?EADBCCBEAF@G?I>J<K<M;N|K;P;U:Z8`7d7d<bA`F^JZNXSTWQZN_JcFfBi>l:n|FHFHGIHIIJJJJJKKLLMMMMNNOOOOOPPQPRQSRTRT',
  'チ:].[0Z2X3W4U5S6Q7O7N8L9J:H:F;E<C<A<?===;>|1M4N7N;M>MALELHLKKOKRJUJXJ]J`JcJgJjJmJpJ|O<P>QAQDQFQJQMQOPSPUPXO[O_MbLdJgIiGlFnCp',
  'ツ:4<4<4=5=5>5?6?6@6A7A7A7B7C7D7D7E7F7F7F7G|H6H6I7I7J7J8J9J:K:K;K<L<L=L=M>M?M@MANANB|i9i<h@gCeFcIbL`O^R]UYXWZU^S`OcMeJgGhEjAl',
  'テ:@4A4D5F5G5I4J4L4N4O3Q3T3U3W3X3Z3]2^2`2b2|3F6G9G<F?FBFFFHEKEODRDUCXC[B_BcBfBhBlBoB|RFSHSJSMROQQPTOVOXNZM^K_JaIcGeFgDhBjAl>m',
  'ト:F/H3H6H9H<H@HCHFHJHMHPHTHWH[H_HcHfHiHlHp|JFLFMFOGOHQHRITJTJUKWLXMXNYOZP]Q^R^S_T`U',
  'ナ:1F4G7G;F>FAFEFGEJENDQDTCXC[C^CbBeBhBlBoB|N.P1P5P8P<P@PCPGPJPOOROVNYM^KbJeHhFkDnAq',
  'ニ:=??@A@B@E@F@H?J?L?N?O>Q>T>U=W=X=[=^=_=b=|3a6b9b<a?aB`F`I_L_O_R^U^X^]^`^c^f^i^l_p`',
  'ヌ:=9C:H8N7T7X6_5c7`<^AZFXKTOQTNXJ]FaAd=h8k|GHIIJJLKMLOMPOROSPTRVSWTXUYW[X]Y^[_^`_b`',
  'ネ:L,M-N-N.O.O.O.P/Q/Q0R0R1S2S2T3T3T3T4U5U5|8@=AAAF?K>P<U<Z;_<[@XDTGPJMNIPETAV<X8]4^|OOOPPRPTPVPXPYP[P^P`PbPcPfPhPiPkPmPoPqPr|XOYOZO]P^Q_Q`RbScTcTeUfVgWhXiXjYk[l]l^m^',
  'ノ:^7_:^>^A[EZGXJWNUQSTQVOYL]J_GbEdBg@h<k:l',
  'ハ:BACBBDAFAG@J?K>M=O<O;Q:S9T7V7X5Y4Z3]2^0_|X@YA[B^D_E`FbGcIdJfKgMhOiPkRlTlUmWnXoZq]',
  'ヒ:?FAHBHDHFHHHJHKGMGOFQFSFTFVFXEYE[E^D`DbD|<1=5=:=?=D<I<N<R<W<]<b?fCiGjLjQjVj[jaifh',
  'フ:6;<<B<H:O9T8Z7b7g8g>cC`I]NXSTXP^LbGeAh<l',
  'ヘ:/J3J7H9F<B@@D>H@KBOERHUJXM]P`ScVgXj[l_pb',
  'ホ:5C7D:E=E@DCDFCICKCOCQBTBWBYA^A`AcAfAiAlA|O0O3O7O;O>OBOFOIOMOPOTOXO[O_OcOgOjMmJlGj|8S8T8U8V8W8X8Y8Z8[8]7^7_7`7a7b6c5c5d4e3f|_N`ObOcPcQdReTfTgUhVhXiXjYk[k]l^l_l`mbmc',
  'マ:4>8?=?B>G=L=Q<V<[;a;f:j<hAeDbH^KYOVSSWOZ|FSGTHTIUJVKXLXMYO[O]P^Q_R`SbTcTdUeUgVhWi',
  'ミ:E3F3G3H3I3J4K4M5N5O6P6Q7R7T7T8U8V9X:X:Y;|EIFIGJHJJJJJLJMKNKOLPLRMSMTNUOVOWOXPYQZR|@aBbDbFcGcIcJdLeNfOgQgShThViXkYl[l^m_o`p',
  'ム:O4O:L?JCGHEMBR?V<[:`7e<gAfFeKdQcVc[bbag_|^T_TaUbVcXcXdYeZf]g^h^h`haibjcjdkfkglhlj',
  'メ:_2`6^9^<[@YCXFVJTMSPPTOWLYJ^G`EcBf?h<j9l|CCEDFEIFJFLHOIPJRKTLUNWOXPZR]T^U`WaXcZc]',
  'モ:97;8=9?9A8D8F8H8J7L7N7P7S7T7W6X6[6^5`5c5|1O3O7O:O=O@OCNFMJMLLOLSKVKYK]J`JcJgJjJlK|J;K>KBKFKJKMKQKTKXK]KaLdOgShVhZh_hchghjg',
  'ヤ:1H5I9I<HAGEFIFMDQCUBXA^Ab?f>j?jBhFfJcL`O|A2D4E7F;F>GAHEHHIKJOJRKTLXM[N_OcOfOiPlQp',
  'ユ:;?>AAAF@I@L?P>T>X=[=_>_B^F^I]M]P[TZXY[X`|0c3c7d9c<c@cCcFbJbMbPaTaWaZa^abaeahakanb',
  'ヨ::;><B<G<K;O;T:X9^9b8f:f>fBfFeKeOeTdXd^cb|:N<O>OAOBOEOFOINJNMNONQMTMUMXMYM]L^LaLcM|6d7e;e=e@eBeEdGdJdMcOcRcTcWcZc^c`cccechc',
  'ラ:B3C4E5F5H5J5K5M5O4O4Q4S4T3V3X3Y3[3^3_3a3|7E<FBFHENDTCYB_AeAhEeJcO_T[XX^TbOfJiFlAo',
  'リ:?1@3A4A6A7A:A<A=A?AAABADAFAGAIAKAMAOAPAR|^._2_6_9_=_A_E_I_L_P_T^X^[[`YcXgUiSlOnMq',
  'ル:><@?@A@D?F?I?K>N=P=S<U<X;Z9^8_7b6d4f3h2j|Q3S7S<SASFSJSOSTSXS^ScShWg[d`ac^gYjUnRqO',
  'レ:>3A7A=ACAIAOATAYA`AfBjHhMeRbV^[Z`WdSiOlK',
  'ロ:7=8?8A9D9F9H9J:L:O:P:S:U;W;Y;];^<a<c<e<h|9@=@A?F?J>N>R=V=Z=_<c<g>gBfFeJdOcScWbZa_|<c?cAcCcEcGcIcKcMbObQbTbUbXaYa]a^aaacaea',
  'ワ:767788899;9<9>9@9A9B:D:F:G:I:J:K;M;O;P;R|97?7F7K7R6X6^5e4j7i<hCfIcO`T]XX^TcOgJkEn',
  'ヲ:;7<7?8A8C8F8G7J7K7N7O7R7T6V6X6Z5]5_5b5c4|:I<J=J@JAJCJFIGIIIJHMHOHPHSGTGVGXFZF]F^F|c5d8c<c@aC_F^J[MYPXSUVTYQ]O_LcJeGhDiAl>n',
  'ン:7797:7;7<8<9<9=:>;?;@<A<A=A>B>C?C@DAEAEB|:h<i@hBfEdHcJaM_O^RZTXWVYT]R_PaNcKfJhGjE',
  'ガ:7D<EADGCMBRBXA^Ac@hAhGgLeQcWb]_b]gYkTlOi|P0Q3P7P:O<O@MCLFKIJLIOGRFTDWBZA^>`<c:e7h|h3h3h3h3i3i4j4j4k5k5l6l6l7l7l7l7m8m8m9n9|l.m.m.n/n/o0o0p0p1q1q1q2q2r3r3r3s3s4t4t4',
  'ギ:8C;D=D@DACDBFAIAKAM@O?R?T>W=X<[<^<a;c;f;|3X5Y8X<X>WAVEUGTJTNSPRTQWPYP^OaOdNgMjMmM|J0M3N6N9O<O@OCPFPJQMRPRTSXS[T_TcTfTiUlUp|g.g/h/h/h0h0i1i1j2j2j3k3k3l3l4l4l5l5l6m6|l*l*l+m+m+n,n,n-o-o.p.p.p.q.q/q/q0q0r1r1',
  'グ:K3K3K5J7J8J9I;H<G=F>F@EADBCDBEAFAG@H?J=J|L:Q9V8[7`6e6d;b?_C]HYLWPTTPXN[J`FcCg?j<l|h.h.i.i.j.j.k/k/k0l0l1l1l1l2m2m3n3n3n3o4|m)n)n)o*o*p*p+q+q+q,q,r-r-r-s.s.t.t.t/u/',
  'ゲ:D1D3D4C6B8A:A<@=??>A=B<C<E;F9H8J7K6M5N3O|AADAFAHAJALAO@Q@T?U?X>Z>]=_=b<d<f<h<k<m<|WBXEWGWJVLUOTQTSSURXPZO^N_MbKcJfHhFiEkCl|h.h.i.i.j.j/k/k0l0l1l1l2l2m3m3n3n3n4o4o5|m)n)n*o*o*p+p+q,q,q,q-q-r.r.s.s.t/t/t0u0',
  'ゴ:;??AC@G?K?O>T=X<]<a<e<h>gBfFeJcOcScWb[a`|9c;c=d@cAcDcFcHcJcMbObQbTbVaXaZa^a`abadb|i/i/j/j0k0k0l1l1l2l2l3m3m3m3n3n4o4o5o5o6|n*n+o+o+p,p,q,q-q-q.r.r.s.s.t/t/t0u0u1u1',
  'ザ:/F3H7H:G=FAFDFGFJENEQDTDXD]D`CcCgCjCmCqD|A5A7A9A;A<A>AAABADAFAHAJAKANBOBQBSBUBWBX|]0^3^7^:^>^A^E^I]L[OZSYWXZW^UaTdQhOjLlJo|h2h2h2h3i3i3j3j3k4k4k5l5l6l6l7l7m7m7m8n8|m.m.n.n.o.o/o/p0p0q0q1q1q2r2r2r3s3s3s3t4',
  'ジ:C3D3D3E3F3F3F4G4G5H5I5I6J6J7J7J7K8K8L9L9|7F8F8F9F:F;F;G<G<G<H=H>I>I?J?J@JAJAKAKAL|=iAjDiFhIfLdOcQaT^V]XY[W^UaScPeNgKiIkFmD|c2d2e3e3f3f3f3g4g4h5h5h6h6h7i7i7j7j8j8k9|i.j.j.k.k/l/l/l0l0m1m1m1n2n2o3o3o3p3p4q4',
  'ズ:;:A<F:K9Q7W6]5a7_=]BXGUKRPOTJYF^Bb=e8h3j|TQVRWTXTZU]W^X_X`Zb[c^d^e`gbhchdifkglhlj|i/j0j0k1k1l1l2l2l3m3m3m3n3n4n4o5o5o6p6p7|o,o,p,p-q-q-q.q.r.r.s.s/t/t/t0u0u1v1v2v2',
  'ゼ:0J4L8K<JAJEIIHMGQFUEXD^CbBfAjAkEhHeKcO_Q|E3F6F;F?FCFHFLFPFUFYF^GcJgMhRhVh[h`hdhhh|h3h3h3i3i4j4j5k5k5l6l6l7l7l7l7m8m8m9n9n:|m.m/n/n/o0o0p0p1q1q2q2q2r3r3r3s3s4t4t5t5',
  'ゾ:6868797:7;8<9<9=:=:>;?;@<A<A<B<C=D=E>F>F|h4h7h<g?eBcFbI`L^O[SXVWXT]R_OcMeJhGjDlAn|j+k+k+l,l,l-l-m-m.m.n.n.o/o/o0p0p1p1q2q2|p&p&q&q(q(q(r)r)s)s)t)t*t*u+u+v+v,v,v-v-',
  'ダ:J3J4J6J7I9H;G<F=F?EADBCCBEAF@G?I>J<K<M;N|K;P;U:Z8`7d7d<bA`F^JZNXSTWQZN_JcFfBi>l:n|FHFHGIHIIJJJJJKKLLMMMMNNOOOOOPPQPRQSRTRT|h.h.i.i.j/j/k0k0l0l1l1l2l2m3m3n3n3n4o4o5|m)n*n*o*o+p+p+q,q,q-q-q.r.r.s.s.t/t/t0u0',
  'ヂ:].[0Z2X3W4U5S6Q7O7N8L9J:H:F;E<C<A<?===;>|1M4N7N;M>MALELHLKKOKRJUJXJ]J`JcJgJjJmJpJ|O<P>QAQDQFQJQMQOPSPUPXO[O_MbLdJgIiGlFnCp|e7e7f7f8g8g9h9h9h:h:i;i;i<j<j<k<k=k=l>l>|k3k3l4l4l4l5m5m6n6n6n7o7o7p7p7p8q8q9q9q:',
  'ヅ:4<4<4<5=5=6>6?6?7@7A7A7A7B7C7D7D8E8F8F8F|H5H6I6J7J7J7J8K9K:K:L;L<L<M=M>M>M?N@NANA|i9i<h@gCeFcIbL`O^R]UYXWZU^S`OcMeJgGhEjAl|j.k.k.l/l/l0l0m1m1m2n2n3o3o3o3p4p4p5q5q6|p*p*q*q+q+q,r,r,r-s-s.t.t.t.u/u/u0v0v1v1',
  'デ:@4A4D5F5G5I4J4L4N4O3Q3T3U3W3X3Z3]2^2`2b2|3F6G9G<F?FBFFFHEKEODRDUCXC[B_BcBfBhBlBoB|RFSHSJSMROQQPTOVOXNZM^K_JaIcGeFgDhBjAl>m|h0i0i1j1j1k2k2l3l3l3l3l4m4m5n5n6n6o7o7o7|n,o-o-p-p.p.q.q.q.q/r/r/s0s0s1t1t2u2u3u3',
  'ド:F/H3H6H9H<H@HCHFHJHMHPHTHWH[H_HcHfHiHlHp|JFLFMFOGOHQHRITJTJUKWLXMXNYOZP]Q^R^S_T`U|Y8Y8Z8Z9[9[:]:]:^;^;^<^<^<_<_=_=`>`>`?a?|_4`4`4a5a5b6b6c6c7c7c7d7d7e8e8e9f9f:f:g;',
  'バ:BABBBDAFAG@I?K>M=O<P;Q:S9T7V7X5Y4Z3]2^0_|X@YA[B^D_E`FbGcIdJfKgMhOiPkRlTlUmWnXoZq]|f3g3g4h4h4h5h5h6i6i7j7j7j7k7k8l8l9l9l:l;|l/l/l0l0m0m1n1n1o2o2o3p3p3q3q3q4q4q5r5r6',
  'ビ:?FAHBHDHFHHHJHKGMGOFQFSFTFVFXEYE[E^D`DbD|<1=5=:=?=D<I<N<R<W<]<b?fCiGjLjQjVj[jaifh|c7d8d8e8e9f9f:f:g:g;h;h<h<h<h<i=i=i>j>j?|h3i4j4j4k5k5l5l6l6l7l7m7m7n7n8o8o9o9p:p:',
  'ブ:6;<<B<H:O9T8Z7b7g8g>cC`I]NXSTXP^LbGeAh<l|j/j/k/k0l0l1l1l2m2m3m3n3n3n4o4o5o5p6p6p7|o*p+p+q,q,q,q-q-r.r.s.s.t/t/t0u0u1u1v2v2',
  'ベ:/J3J7H9E<B@?D>H@KBOFRHUJXN]P`TcVgXj]m_qb|Y8Y8Z9Z9[9[:]:];^;^<^<^<^<_<_=_=`>`>`?a@|_4`4`5a5a5b6b6c6c7c7c7d7d8e8e8e9f9f:g:g;',
  'ボ:5C7D:E=E@DCDFCICKCOCQBTBWBYA^A`AcAfAiAlA|O0O3O7O;O>OBOFOIOMOPOTOXO[O_OcOgOjMmJlGj|8S8T8U8V8W8X8Y8Z8[8]7^7_7`7a7b6c5c5d4e3f|`NaObOcPcQdSeTfTgUhVhXiXjYk[l]l^l_lambmc|_1_1`1`2a2a2a3b3b3c3c4c4c4c5d5d6d6e7e7e7|d-e-e-f.f.g.g.h.h.h/h/h0i0i0j1j1k2k2k3l3',
  'パ:BABBBDAFAG@I?K>M=O<P;Q:S9T7V7X5Y4Z3]2^0_|X@YA[B^D_E`FbGcIdJfKgMhOiPkRlTlUmWnXoZq]|j;h;g:e8d7d4e3f1h0i/k/m0n1p3p4p7o8m:l;j;',
  'ピ:?FAHBHDHFHHHJHKGMGOFQFSFTFVFXEYE[E^D`DbD|<1=5=:=?=D<I<N<R<W<]<b?fCiGjLjQjVj[jaifh|h=f=d<c;b9b7c5c3e2g2h2k2l3m5m7m9l;k<i=h=',
  'プ:6;<<B<H:O9T8Z7b7g8g>cC`I]NXSTXP^LbGeAh<l|p6m6l4k3j2j/j.k,l*o*q*r*t,u.v/v2u3s4q6p6',
  'ペ:/J3K7H9F<B@?D>H@KBOERHUJXN]P`ScVgXj[m_qb|_@]@Z?Y=X<X9X7Z6[5^4`4b5c6d7e9e<d=c?a@_@',
  'ポ:5C7D:E=E@DCDFCICKCOCQBTBWBYA^A`AcAfAiAlA|O0O3O7O;O>OBOFOIOMOPOTOXO[O_OcOgOjMmJlGj|8S8T8U8V8W8X8Y8Z8[8]7^7_7`7a7b6c5c5d4e3f|`NaObOcPcQdSeTfTgUhVhXiXjYk[l]l^l_lambmc|e7c7a6`4_3_1_/a.b,d,f,h,i.j/k1k3j4h6g7e7',
  'ャ:7P:R=Q@PCPFOJOMNOMSLVKYJ^JaIcJdLcO`R^T[W|D@FAFDGFGIHKINIPJSJUJXK[L^MaMcNfOhOkOmPp',
  'ュ:?NAOEOGOJNMNPMSMVLXL[M[P[SZVYXX]X_XcXeWh|6j8k<l>kAkCjFjHjJiNiPiSiUhXhZh^hahchfihi',
  'ョ:>LAMEMHLKLOKSKVJYJ^JaKaOaRaU`Y`^`a_d_h_l|>[?]A]B]E]F]H]J]K[M[O[P[R[TZUZWZXZZZ]Z^Z|:m<n>n@nBnDnFmImJmMmOmQlSlUlWlYl[l^l`lcl',
  'ッ::M:M;N;N;O<O<O<P<P<Q<R<R<S<S<T=T=T=U=U=V|JHJHJIKIKJKJLJLKMKMLMMMMNNNONONOOPOPOQOR|dKeNdPcSbU`X_Z^^[`YcXdVgThSkPlNnLpJqGrEt',
  '一:+O.O3O7O:O>OANFNIMMMPMTLXL]K`KdKhKlKoKsK',
  '二:7<9=<=>=A<B<E<G<J<L<O;P;S;U;X:Z:^:`:b:d:|,f/f3f7f;f>eBeFdJdMdQcTcXc]cacdchclcocsc',
  '三:96<6>6A6C5F5H5J5M4O4R4T3W3Y3]3_3b3d3g3i3|:O<P>PAOCOFOGOJOLOOOPOSNUNXNYN]M_MbMcMfN|-l0l4l7l<l?lBlFkJkNkQjTjXj]iaidihilhoisi',
  '四:.</>0@0B1E1G1J2K2N2P2S3T3W3Y3]3_3a3c4f4h|1>6=<=A<F<K<Q<V<];b;h;l;o@nEmJlOlUkZi`hf|C@DACBCCBEBFAGAHAJ@J?K?M>N=O<O<Q;R:S9T8T|T>T@TATCTETFTHTJTLUNVOXOYO[P^P_PaOcOdOfO|5d7d:d<d@dBdEdGcJcMcOcRcTcXcZc^c`cccfchc',
  '五:<5>6A6C5E5G5J4K4N4O4R3T3V3X3[3^3`3b3d3g3|P7P:P<O@OBNEMHLJJMJPISHVGXF[F_DbCdBhAj@l|7O;P?PBOFOJONOROUNYN^MbMcPcTbX`[_`^c^h]k|+m/n3n7n;m>mBmFlJlNlQlUlYl^lblekikmkqkul',
  '六:M1N1N2O3O3O4O6O7O7O8O9O:O;O<O=O>O?O@OAOA|.E1F4F8E<E?ECDFDJCNCQBTBXA]A`AdAhAkAoArA|ASATAVAW@X?Z>]=^<_;`:b8c7d7f5g4h3i2j0k.l|]T^T_VaWbXcYdZe]f^h^h`ibjckdlemgnhoiokpl',
  '七:/M3M6M9L<L@KCKFJJJMJPITIXH[G_GcFfFiFlFpF|F3G7G<G@GEGIGNGRGWG[GaGeIiNkRlWl[lalekij',
  '八:AGAIAK@M?O=P<R<T;U9W8X7Z6]4^3`2b0c/d.f,g|J8L:O<Q>SATCVFXHZK]N^P`SbUcXfZh^j`lbocqe',
  '九:E.F1F5F8F<F@EDEGDJCOBRAU@X>]<`:c7e4h2j.l|.H3G:FADFCMAT@YAXGWMVTTZTbThWm^oeoloqltg',
  '十:,L/M3L7L;L>KAKFJIJMJPJTJXI[I`HcHhHkGoHrH|M,O/O3O7O;O>OBOFOJONOROUOYO^ObOfOiOmOqOu',
  '百:/3336393<3@3C2F2J1M1P1T0W0Z0^/b/e/h/l/o/|M4M5M6M7M7L8L9K:K;J<J<J=J>I?H@HAGAGBFBFC|<F<G=J=L=O=P=S=U=X=Y=]=_=b=d=f>h>k>m>o>q|>GBFFFJFOESEWD[D`CcFcJcOcScWc[c`cdbhblbq|>Y@YAYDXFXGXIXJXMXOXPXRXTWUWXWYW[W^W_VbV|?pApBpDoFoGoJoKoMoOnPnRnTnUnWnYn[n^n_nam',
  '千:]*[-Z.X/V0T1S2P3O4L5J6I7F7E7B8A9>:<::;8<|,L0L3L7L;L?KBKFJJJNJQJUJXI^IaIeIiIlHqHtI|O7P:Q=QAQDQGQJQMQPQTPWPZP^PbPePhPlPoPrPv',
  '円:4355585<5?5B5F5I5L5O5S5U5X5]5`5c5g5j5m5q|64<3C3I2O1V0^/c/j0k6k<kCkJkOkVk^kdkkhpcl|M3N4O6O7O9O;O<O=O?OAOBODOFOFOHOJOKOMOOOP|7T9S<S>SARDRFRIQKQNQQQTPVPXP[P^ObOdOgOiO',
  '日:<6=9=<=>=A=D=G=J=M=O=S=U=X=[=^=b=d=h=j=m|=7B7G7L7Q6U6Z5`5d7d<dAdFdJdOdTdXd^dcdhdl|>OAOBODOFOHOJOKONOOOQOTOUNWNYN[N^N`NbNcM|>jAjBjDjFjHjJjKiNiOiQiTiUiWiYi[i^h_hbhch',
  '月:>/@3@6@:@=@A@D@G@K@O@R@U?X?^>a=d<h;k8m7q|@2F1K0P/V.].a0a6a;aAaFaLaQaWa^acah`n^qXm|AABADAFAGAIAJ@L@M@O@P?R?T?U?W>X>Z>]>^>`>|ARBRDRFRGQIQJQKQMPOPPPRPTOUOWOXOZO[O^O_O',
  '火:6>7?7@7@8A8A9B:C:D;E;F<F<G<H<I<J=J=K=L>M|h8h:h;h<g<f>f?e@dAcAcBcCbEaF`F_G_H^I^J]J|M.O2O5O9O=NANEMILLKPJTIXG[E_Bc@e=h:j7l3o|NKOMQOSQTSVUXWYX[[^^`_bacceegghhkjllomqn',
  '水:N.O2O6O9O=OAOEOIOLOPOTOXO]O`OdOhOlMoJmGj|1H3H7G9F<F?EACDCEFDICKAN@P>S<U;X8Z7]4_2a|f9f:e;d<c<b=a>`?_@^A]A[BYCXCWDVEUETFSFQF|QHSJTKUMWOXOYQ[S]T^V`WbXcZe[g^h^j`lamboc',
  '木:3C5C8C;C>CACDBFBJALAOASAUAXA[A_@b@e@h@kA|M*O.O2O6O:O=OAOFOIOMOQOTOXO^OaOeOiOlOqOt|LCKEJGIIHKFMEODQBSAT?V=X<Y:]8^7_5a3c1d/e|OBPDRFTHUJWKXMZO]Q^S`TbVcXeZg]i^k`lbncqd',
  '金:M,M.K1J3I6G7F:E<C>AA@B>D<F:H8J7K4N3O0P.R|M1O3Q4S6T7V9X;Z<]>^@`AbCdEfFhHiIkJmLoNqO|>I@IAICIEIFIGIIIJHLHNHOHQGRGTGUGWGXFZF]G|;X=X?XAXCXEXFWIWJWLWOWPVRVTVVVXVZV]U_UaV|LJMLMNMPMRMTMVMXMYM]M^M`NcNdNfNhNjNlNnNp|<a<a<b=b=c>c>c?d?d@e@f@fAgAhAhAhAiBiBjCk|_^___`_a^b^b^c^c]d]d[eZfZgYgXhXhXhWiWiVj|1q4q7q;q=qAqDqFqJqMpOpSpVpYp]o`ocofoiolp',
  '土:8L:L<L?LALDKFKIKKJNJOJRJTJWJYJ]I_IbIdIfI|M0O3O6O9O<O?OAOEOHOJONOQOTOWOYO^OaOcOgOi|.l3l6l9l=kAkDkHjKjOjSiViYi^ibhehihlhphth',
  '人:O3O6O9N<L@KCJFIJGMFODSBV@X>[<_:b7d5g3i/k|HOJPLRNTOVRXTYU[X^Y_]a^c`ccedgghhjklmlpm',
  '口:4=6?7A7D7F7H7J7L8O8P8S9U9W9Y:]:^:a:c;e;h|7@<?@>E>I=N<R<W<[<a;e;i<j@iEhIgMfReVdZc`|;c=c@cAcDcFcHcJbMbObQbTbUbXaZa]a_abacaf`',
  '目:;2<5<7<;<><A<E<H<K<O<R<U<X<]<_<c<f<i<l<p|=3B3G3L2R2W1]0c0d4d:d?dDdJdOdTdYd_dddjdo|=F?FAFCFFFGEIEKEMEODQDSDUDWDXC[C^C_CbCcC|=X?XAXCXEXGXIXJXMWOWPWSWTWWVXVZV^V_VaVcV|=m?mAmCmEmGmImJlMlOlQlSlTlWlXlZl^l_lalcl',
  '耳:336383<3>3A2D2G1J1M1P0S0V/X/]/_.c.e.h.l/|A4A7A8A:A<A>AAABAEAFAIAJAMAOAPASATAWAXA[|C@D?F?G?H?J>K>L>N>O>P>R=T=U=V=X=Y=Z<]<^<|BLDLFLFLHLJKJKLKNKOKPKRJTJTJVJXJXJZJ]J^J|0^3_5^8^;^=]A]C[FZIZKYNYQXTXVXXW]W_VbUeU|^1_4_7_;_>_A_F_I_L_O_S_V_Y_^_a_d_h_l_o_r',
  '手:T,T-T.R/Q0O1O1M2K3J3I3G4F5E5C6A6A7?7=7<7|7F:F<F?FAFCEFEHDJDLCOCQCSBUBXAZA]A_AbAdA|-V1V4V7V<U?UBTFTJTMTQSTSXR]R`QcQhQkPnPrQ|J6M8O;P>QBRFSITMTPTTTXT[T`ScShRkQnOqLqJn',
  '足:;2<3<3<4<6<7=7=8=:>;><>=?>???A@A@B@C@EAF|<3?2A2E1G1J0M0O/R/U.X.[.^.a/a2a5`7_:^<^@|ADBDDCFCGCICJCLBNBOBPBRATAUAWAXAZA]A^A`A|NDOFOGOIOJOLONOOOQOSOTOVOXOYO[O^O_OaOcOc|PSQSRSSSTSURVRWRXRXRYRZQ]Q^Q^Q_Q`PaPcPcP|@OAQ@S@T?V>X=Y=[<^<_;a:c9d7e7g6h5j3k3l1m|=^@^C_F`HbJcMcOeRfThWhYj]k_lbmdngoiplqoq',
  '山:M/O1O4O7O:O<O@OBOFOHOJONOPOTOVOYO]O`OcOe|3O5S4X4]3a3e3i7i<h@hDhHgMgQfUfYe^ecehdld|lJmLnNnOmQmSmTmVmXmYl[l^l_lalcldlflhlilk',
  '川:879:9<9?9A9D9G9J9L8O8Q7T7W7Y6]5_4b3d2f0h|O6O7O:O<O>OAOCOFOGOJOLOOOPOSOUOXOZO]O_Ob|j/k2k6k9k<k@kCkFkJkNkQkTkXk]k`kckgkjkmkq',
  '田:183;3=3@3B4E4G4J5M5O5R5T6W6Y6]6`7c7e7h7j|3:8:>9D9I9O8T8Y7`7e7k7l<lAlGlLkRkXj^icih|N:O<O>OAOBOEOGOJOKONOPOROTOWOXO[O^O`OcOe|6P8O<O>OAOCOFOIOKOOOQOTNVNYN]N_NcMeMhMjM|7h:h<h?hAgDgFgIgKgOgQfTfVfXf[f^fafcefehe',
  '大:2J5J7J;J=J@ICIFHIHKGOGQFTFWFYF^F`FcEfEhF|K1K4K8K<K@JCJGJJHNGQFUEXC]A`?c<f:h7k4l1o|KHMJOLPORQTSVUXXYY[]^_`abcceehhiillmnoqp',
  '小:O1Q4Q7Q<Q?QBQFQJQMQPQTQXQ[Q_QcQgQjOlLkJh|<J<J<L<M;O;O:Q9R8S8T7U7V6X5X4Y3Z3]2^1^0_|fIgJhJhKiMjNkOlOlQmRnSoTpUpVqXqXqZr[s]s^',
  '中:3A3A4C4E4F5G5I5J6K6M6O7P7Q7S7T7V7W7X8Z8]|5C9B=AAAFAIAM@Q@U?Y?^>c>f=j=l@lDkHjKhOhT|9X<X>WAWCWFWHVJVMVOVSUUUXUZU^T`TcTeThTjT|M,O/O3O7O;O>OBOFOJONOROUOYO^ObOfOjOmOqOv',
  '上:M/O2O5O7O;O>OAODOGOJOMOPOTOVOYO^OaOcOgOj|RGSGTFUFVFWFXFXFYF[F]F^F^E_EaEbEcEcEdEeE|-l1l4l7l<l?lBlFkJkMkQkTjXj]j`jcjhjkjnjrk',
  '下:-4154575;4?4B4F3J3M3P3T3X2[2`2c2g2k2n2q3|N5O8O;O>OAOEOGOJONOQOTOWOZO^OaOdOhOkOmOq|ZA[A]A^B^C^C_D`EaFaFbFcGcHcIdJeJeJfKfLgM',
  '本:3>6>9><>?>A=E=H=J<N<P<T<W<Y<^<`;c;g;i;l;|M+O.O3O7O:O>OBOFOJONOQOUOYO^ObOfOiOmOqOu|M>L@JBJEHFGIFJDMBOAP?R=T;V9X7Y5[3]1^/`-b|O@QASCTEVFXHYJ[K^M_ObPcReTgUhWjXlZn[p^r^|>`@`AaC`E`F`H`J`K`M_O_Q_S_T^V^X^Y^[^^^_^',
  '学:;0;1;1<2<2<3<3=3=3>4>4>5?5?6@6@7@7A7A7A8|J,J-K-K.K.L.L.L/M0M0M1M1N2N3N3O3O4O4O5O6|a+a,a-a.a.`.`/`0_0_1^2^3^3^3]4]4[5[6Z6Z7|3>3?3@3@3A3A3B3C3D3E3E3F3F2G2H2I1J1J1J1K|6@8@<@??B?F>I>L=O=S<V<Y<^<a<d<h<k<l>jAhC|AHCIEHFHIGJGLFNFPFRFTFVEXFVGUITJRKPMONNO|LPMRNTNWOXO[O^O`OcOeOhOiOlOnNpLrJsHrFqFo|/Z3[6[9Z<Z?YBYFXIXLXOXSWVWYW^VaVdVhVkVnW',
  '校:,D-D.D/D1D3D3C5C7C7B9B:B<A=A>A@AAABADAEA|:0<3<7<:<=<A<D<G<J<N<Q<T<X<[<`<c<g<j<m;q|;D;E:F:H9I8J8L7M7O6O5Q5R4T3T3V2W1X0Y/[.]|>L>M?M?M@N@N@NAOAOAOAOAOBPBPBQCQCRCRDSDS|X/Y/Y0Z0Z1Z2Z3Z3Z3Z4Z5Z5Z6Z7Z7Z7Z8Z9Z:Z;|J<K<N<O<Q<T<U<W<Y;[;^;`;b:c:e:h:i:k9m9o:|SBSCSDSESERFRFQGQGPHPIOIOJOJNJNKMLLLLMKM|dAeBfCfCgDhDhEhFhFiFjGjGkHkIlIlJlJlJmKmL|dJdMcOcQaT`V^X]YZ]X^X`VcTdRfPhOiLjJlImFn|PPRQTSUTXVXXZY][^^`_baccedgfhhjilknlpmrn',
  '先:A3A4A6A7@8@9?:><><==<><@<A;A:B9D8E7F7F6G|A<C<E<F<H<J<K<M<O<P<R;T;U;W;X;Z:]:^:`:b:|N,O.O/O1O3O4O6O7O9O;O<O>O@OAOCOEOFOHOJOK|/N3O6O9N<N@NDMGMJMNLQLTLXK[K`KcJgJjJmJqK|GPGRGTFVFXEZD^C_BaAc@e?g=h<j;l9m7o6p4q3r|TOUQUUUXU]U`UcUgUjUnWqZr^rbserhrlropplpi',
  '生:<7<9<:<<;<:>:@9A8B8C7E7F6G5H4I3J3K2L0N/O|<D>D@DBCDCFCHBJBMAOAQASAUAW@Y@[?^?`>c>e>|M-O/O3O6O9O<O@OCOFOJOMOPOTOWOZO^ObOeOhOl|:W<W?WAWCWFVGVJVLUNUPUSTTTWTYT[T^TaTcSeT|/m3n6n9n<m@mCmFlJlNlQlTlXk[k_jcjfjijljpj',
  '年:C,C-C.B/A1A2A3@4?5>6=7<8<9;::;9<8=7>6?5@|B6D6F6H6J5L5N5O4R4T4U3X3Y3[3^3`3b3d3f3h3|;F=F?FAFDFFFHFJELEOEQESDUDXDZC]C_CbCcCfC|>F>G?I?J?J?K?L?M?O?O?P?Q?R?S?T?U?V?W?X?X|.Z1Z4Z8Z<Y?YBXFXJXMXQXTWXW[W`VcVgVjVnVqV|Q7R:R=RARCRFRJRMRPRTRWRZR^RaRdRhRkRnRqRt',
  '今:J.J0J3I5G7F:D<C?AA?C=E<G:I8J6L4O2P0R.T+U|L2N3O6Q7T9U<W=Y?[A^B`EbFdHfJhKjMlOnPqRsR|BKDKELFKFKHKIKJKKKLJMJOJOJPJQJSJTJTJVJWJ|=ZAZDZFYJYMXOXSXUWXV[XZ[X^WaUdTgSiQlOnNq',
  '前:>.>.?.?/@0A0A1A1A2B2B3C3C3D4D5E5E6E7F7F7|_,_-_.^.^/^/^0]1]2[2[3Z3Z4Y4Y5X6X6X7W7W7|-=1>4>7><=?=B=F<J<M<P<T<X<[;`;c;g;k:n:q;|7G7J7K7N7P7S7T7W7Y7[7^7a7c7e7h7i7l7n7q7r|8I<H?GBGFFIGJJJMJQJTJXJ[J_JcJfJiJlIpGqEo|9T:T;T<T<S=S>S>S?S@SASASBRCRDRERFRFRGRHR|9_:_;_;_<_<_=_>_?_@^A^A^B^C^D^E^F^F^G^H^|UJVJWKWLWNWOWPWQWSWTWUWVWXWXWZW[W]W^W_Wa|dBfEfHfJfNfPfSfVfXf]f_fcfefhfkfmfqdrbq_o',
  '後:>1>3>3=4<5<6;7:79798897:7;6;5<4<3=2=1>0?|BABAACAE@F>G=H<J<J:K9M8N7O6P5Q3R3T1T0U.V|9O;P;S;T;V;X;Z;];^;`;c;d;f;h;j;l;m;p;q;s|T-T.T/T1S2R3Q4P5O7O7M8L:K;L<M<O=O>Q?R@TA|b3a6^8[;Y<W?TARDOFMHJJLKOJSJVIYH^GaGdFgF|c@dAdAeAfAfBgCgChDhDhEiFiFjFjGkHkHlIlJlJ|RNROQPQRPSOTOUOVNWMXLYKZJ[J^I^H_G`FaFbEc|STVTYS^RaRdRcTcXaZ^^]`ZcXeUhSjPlNmKpHqFr|OZQ[S]T^V_XaYb[c^e_fahcidjflhlinkolqnqqr',
  '午:A)A+A-@.?/>1=3<3<5;6:7998:7;6<5=4?3@2A1B|<8?8A8B8E8F7H7J7L7N7P7R6T6V6X5Z5]5^4a4c4|.O1O4O8O<O?OCNFNJMNMQLTLXL]K`KcJhJkJnJrJ|N9O<O?OBOFOIOKOOOROUOXO[O_OcOfOhOlOoOrOu',
  '時:/;0<0?0A0C0E0G0I0K0M0O0Q0T0V0X0Z0]0_0a0c|1<3;7;9:<:?9A;A>AAADAFAJAMAOASAUAXA[A_Ab|2M3M3M4M5L6L6L7L7L8L9L:K;K<K<K=K>K?K@KAK|1a2`3`3`4`5`6`7_7_8_9_:_;_<_<^=^>^?^@^A^|L:N:O:Q:S:T:V9X9X9Z9]8^8`8b8c8e7f7h7i7k7|Z+[-[.[/[1[2[3[5[6[7[9[:[<[=[>[@[A[B[D[F|GGJHLHNHPGSGTGWFXF[F^F`FcFeFgEiElEmEpErE|HTJTLTOTQTSTUTWTYT]T^SaScSeRhRjRlRnRqRrR|cHdJeMeOeReTeWeYe]e_ebedegeielendqbq`o^m|Q]Q^R^R^S^S^T_T_T`T`TaUaUbUbVcVcVcWcWdWe',
  '間:2.3236393<3@3D3G3J3N3R3U3X3^3a3d3h3l3o3r|30607/:/<.>.@.B.D.F.F0F2F4F6F8F:F<F>FAFB|38485868788897:7;7<7<7>7?7@7A7A7B7D7E7F7|3B4B5B6B7A8A9A:A;A<A<A=A>A@AAAAABACAD@E@|V-W.W.X0X1X3X3X4X6W7W7W9W:W;W<W=W>W@WAXB|X.^.c-h,m,n1m7m<mAmFmKmPmUm[mamfmkmqkshp|X7Y7Z7[6^6^6_6`6a6c6c6d6e5g5h5h5i5k5l5l5|X@X@Z@[@]@^@_@`?a?b?c?d?e?f?h?h?i?j>k>l>|DLDNEOEPERETEUEWEXEYE[E^E_EaEcEdEeEgEhEj|EMGMJMLLOLRLTKWKXMXOXRXTXWXYX]X_XbXdXgXi|FYFXGXHXIXJXKXLXMXNXOXOXPXRXSXTXTXUXVXXX|EhFhGhHhIgJgJgKgMgNgOgOgPgQfSfTfTfUfVfXf',
  '来:799:<:>9A9C9F9H8J8M8O7R7T7V7X7[7^7a7c7f7|;A<A<B<B<C=C=D>D>E?E?F?F@F@GAGAHAIAIAJAJ|a=a>`?`@`@_A_A^B^C^C^D]E]E[FZFZFYGXHXHXI|0Q3R6R9Q<Q@QCPFPJPMOPOTOWOZO^ObOeNhNlNoO|M+O.O2O6O:O=OAOFOIOMOQOTOXO^OaOeOiOlOqOu|KPJSJTHVGXFYE[C^A_@a?c=d<e:g8h7i4k3l1l/m|OPQRSTTUVWXXYY[[^^__a`cbdcfehfihkhmjokql',
  '行:<,<-<.</;/:081727363544435361707/7.8.8,9|@<@>@@>A=C<D<F:G9H8J7K6L4N3O2P1Q/S.T-T+V|7M8O8P8R8T8V8X8Z8]8^8`8c8d8f8h8j8l8n8p8q|K1M2O2P2R2T1T1V1X1Y0[0^0^0`/b/c/e/g/h/i/|FDHEJELDODQDTCVCXCZB^B`AcAdAgAiAlAm@p@rA|^D_F_I_L_O_Q_T_W_Y_]_`_c_e_h_k_m^p[pYnWl',
  '見:<.>1>3>5>7>9><>=>@>A>D>F>H>J>L>O>P>S>T>W|?0B0F/I/M.P.T.X.[.]1]4]7]<]?]B]F]J]M]Q]T|?<A<A<C<E;F;H;I;J;L:N:O:P:R:T9U9V9X9Y9[9|?GAFAFCFEFFFHFIFJFLFNFOFPFRETETEVEXEYE[E|?T@TASCSESFSGSISJRLRMRORPRRRTRTQVQXQYQZQ|EYE[D^C_BaAc@d?f=h<i;j9l8m7n5o3q2q0r.t-u|OTPXP[P_PcPfPiPlRpTqXq[q_rcrfqiqlqopqlqi',
  '食:N*M-L/J2I3G5F7E9C;A=??=A<B:D7F6G4I2J0K.M|N/O1Q3S3T5V7X7Z9]:^<`=b>d@fAhBiCkEmFoFqF|M:N;N;N;N<O<O<O<O=O=O>O>O?O?O@O@OAOAOAOA|ACDDFDICKCMCOBRBTAWAYAZDZFZIYKYNYPYSXTXW|DMEMFMGLHLILJLKLLLNLOLOKQKRKSKTKUKVKXKXK|DWEWFWGWHVIVJVKVLVMVOVOVPVRUSUTUTUVUWUXU|ACCFCJCLCOCSCVCYC^C`CcCgCjCmCpEqHpJnMlOj|`W`X`X`X`Y_Z_Z^[^[^]^]]^]^[^[^Z_Z_Y`Y`Xa|M^O^P_R`TbUcVdXeYg[h^i_jalblcneogphqjqlr',
  '飲:<.<0<1;3:49687787:6<5<4>3?2A1B/C.D-F,F*G|>3>3?3@3A3A4B4C5D5D6E6F7F7F7G8H8I9I:J:J;|=<====>>>>>?>@>@>A>A>A>B>B>C>D>D>E>F>F>F|3H4I7H8H;G<G?FAFCFEFFGFJFKFNEOERETDVDXCZ|5R6Q7Q7Q8Q9Q:P;P;P<P<P=P>O?O@OAOAOBOCODO|4[5[6[7Z7Z8Z9Z:Z;Z<Z<Y<Y=Y>Y?Y@YAYAYBXCX|3I3K3O3Q3T3W3Y3^3`3c3f3i3l3o6o8m;l=j@hAg|A`AaAaAbBcBcBcCcCdCeCeDfDfDgDhEhEhEiEiEj|U.U/U1T3T4T6T7S9R;R<Q>P?PAOBODNFMFLHKJJK|RATAVAXAY@]@^?`?c>d>f=h<j<l<l>l@kAjChEgF|XJXKXNXPWSWUVXUYT]T_SbQcPfOhNjLlJmIoGqEr|XTYVZX[Y^[^^`_a`cbcceefghhhjjlkllnnppqqr',
  '白:O-O.O/O1N3M3L5K6J7J8I9H;G<F<F>E?C@BAABAC|7C8F8H8J8M8O8R9T9X9Z9^9`9c9e9h9j9l9o:q:t|9F>FCFHEMDRDWC]BbBgBiFiJhOhThYh_hdgignfs|:Y<Y?YAYCXFXHXJXMXOXQXTXVXXWZW^W`WcWeVhV|;q<q?qAqCqFqHpJpLpOpPpSpUoWoYo]o^oaocoen',
  '赤:;:=;?;A;C:E:G:I9K9M8O8Q8T7U7X7Y7[7^7`7c7|M,N.O.O0O2O3O4O6O7O8O:O;O<O>O?OAOBOCOEOF|.J1K5K8J<J?JBIFIIHLGPGTFWFZF^FbEeEiElDpE|FKFMFOFQFSFTFWFXFZF^F_FaEcEeDgChBjAlAm?o|TIVJVMVOVRVTVWVYV]V_VaVcVfVhVkVmUpTqRoPm|:W:X:X9Y9Z9[8^8^7_7`7a7b6c5c5c4d3e3f3g2h|dWeXeXfYgYgZh[h]h^i^i_j`kakblcldlelflgmh',
  '青:<3?4A4B4E3F3I3J3L3O3P3S3T3V2X2Z2^2_2a2c2|N)O*O,O.O/O0O2O3O5O7O8O9O;O<O>O@OAOCODOF|>=@>A>C>F=G=I=J<L<N<O<R<T<U<W<X;Z;^;_;a;|.I1J4J8I<I@HCHFGJGNGRFUFXF^FaFeEhElEpEsE|@OAPARATAVAXAZA]A_AaAcAeAgAhAkAlAnAqArAu|APFOIOMOQOTOXN]N_Q_T_X_^_a_e_h_l_q^tZtXq|BZDZFYFYHYJYJYLYNYOXPXRXTXTXVXXXXXZX]X^X|BdDdFdFdHdJdJcLcNcOcPcRcScTcVcWcXcZc]c^c',
  '花:0;3;7;:;<:@:C:F9J9M8P8S8V7Y7^7a7d7h7j7m7|</=0>1?2?3?3@5@6@7A8A9A:A;A<A=B>B@BABACC|^,^.^.^0^1^2]3]4[5[7Z7Z8Z:Y;Y<X<X>X?X@WA|AJAKAMAN@O?P>R=S<T<U;V:W9X8Y7Z6]5^4^3_3`|<X<Y<[<]<^<`<b<c<d<f<g<h<j<l<l<n<p<q<r<t|hKhMhNgOfOeOdPcQcRbR`S_S^T^T]TZUYUXVXVVW|RFTJTNTQTUTYT^TbTfTiTmXp[q`qdqhqlpooqlqh',
  '雨:74:5<5>4A4C4F3H3J3M3O3Q3T2V2X2[1^1a1c1e1|/D0F0H1J1L1N1P2R2T2W2X2[2^3`3b3d3f3h3j3l|1F7F<FBEHENDTDZCaBgBlAoFoKnQmWl^lckihmcj|M6O7O;O=OAOCOFOIOKONOQOTOWOYO]O`OcOeOhOk|<O<O<O=O>O>O?O?O@PAPAPAPAQBQCQCRDRDSESET|;[<[<[=]=]>]?^?^@^@^A^A_A_B`B`CaDaDbEbEc|YJZJZJ[K]K]L^L^L^M_M`M`NaNbObOcOcOcPdPeP|YXZY[Y[Y]Z]Z^[^[^[_]_]`^`^a^b^b^c_c_c`c`',
  '天:477797<7?6A6E6G5J5M4O4R4U3X3Z3^3a3c3g3i3|7M9M<M>LALDLFKIKKKNJPJSJUJXJZJ^I`IcIeIhI|K7M;L>LALEKHJKJOIRGUFXE[B_Ab>d<g9i7k3m1o|KLMOOPQRSTTVVXXYZ]]^^``bccdffhhijkllomqn',
  '気:A)A+A,A-@.@.?/>0=1=2<3<3;4:596978778796:|@3A3C3E3F3H3J3K2M2O2P1R1T0U0W0X/Z/].^._.|<===?=A=B<E<F<H<J<K<M<O;P;R;T:U:W:X9Z9]9|1I7I<HBGHFNFTEYD`BcFcKbQbWc^dcfiinlrqsqm|QMQOPQOTNUMWKYJ[I^H`FbEcCeAg@h>j<l;m9o7p|;W<X>X@XAZC[E]F^H_I`JaLcMcOeOgQhRiTkTlUm',
  '犬:1H4I7I:I<H@HBGFGIFKFOFQFTFWEZE^EaDcDgDiE|K/M3M7M;M>MBLFKJJNJRHUFYE^Ba@c=g:i7l3m0o|MGNJOLQNTPUSWTXWZY][^^a`ccddgghhjkllonqo|Y3Z3[3[3]4^4^5^5_6_6`7`7a7b8b8c9c:c:c;c<',
  '魚:J-J.I/I1H2G3F4E5D7C7B8A9@:?;><<<<=:>9?7@|J2L2O2P2S2T1V1X0Z0]2[3Y5X7W8U:T;S<R>P@OA|8D:E:F;G;I;J;K<M<N<O<Q<R<T<U<V=X=Y=Z=]=^|;F?EBEFDJCMCPBTBXA]A`AcAhAhEhIhLgOgTfWeZ|OEOFOFOGOHOJOJOKOMONOOOPOQOROTOTOUOWOXOX|<P?OAOCOFOGOJOKONOPNRNTNVNXNZM^M_MbMdMfM|>]A[B[D[F[HZJZLZNZPYRYTYVYXYZX]X_XaXcXeX|7f7g7h7h7h7i7j7k6l6l5l5m5n4n4o3p3p3q3q2r|FdFeFeFfGgGhHhHhHiIjIkIkJlJlJmJnJoJoJpJq|UcVcWdWeXfXfXgYhYhZiZjZj[k[l]l]m]n^o^p^p|hdidjekekflglhmhmhninjojpkplqlqmqnqorprp',
  '車:77:7<7?7A7D7F7I7J7M6O6R6T5W5Y5]5_4b4d4g5|9A9B:C;E;F;G;H<I<J<K<M<N<O<P<R<S=T=U=V=X|;B>BABEAIALAOAS@V@Y@^?a?d?gAgDfGeJeNdQcT|<L?LALCKEKGKIKKJMJOJQJTJUJXJYJ]J^IaIcIeI|>V@VBVDUFUGUJUKTMTOTQTSTTTVTXTZT]T^SaScS|/c3c6c9c<c@cCcFbJbNaQaTaX`[`_`c_f_i_l_p_|M,O.O3O7O:O>OAOFOIOMOPOTOXO]O`OdOhOlOoOs',
  '電:?/A0B0C/E/F/H/J.K.M.O.P.R.T.U.W.X-Y-[-^-|3:2;2<2<2=2>2?2@2@1A1A1B1C1D0E0F0F0G0H/H|3<7<:<><A;E;H:K:O9S9V8Y8^7b7e7h7l7n9l<j?|L0M2N3N4N5N7N8N9N;N<N>N?NANBNCNENFNGMIMJ|=@=A>A>A?A?A@A@AAAAAAABABACACADBDBEBEBFB|<G<G<G=G=H>H>H?H?H@HAIAIAIAIBIBJCJCJDJDJ|X=X>Y>Y>Y>Z>Z>[>[?]?]?^?^?^?^@_@_@`@`@a@|XEXEXEYEYFZFZF[F[F]F]F]F^F^G^G^G_G_H_H`H|7P8Q8S8T8U9V9W9X9Y9[9]:^:_:a:b:c:d;f;g;h|9Q<Q@PCPFPIOLOOOSOVOYN]N`NcPbSaV`Y`^_a^c|:Z<Z>Z@ZBYDYFYHYJXKXNXOXQXTXUXWXYX[X^X`X|<e=e?eAeBdEdFdHdJdKcMcOcPcScTcVcXcYc[c^c|JRKUKXK]K`KdKhKkLnOqSqVrYr^rbreqhqlpmlmi',
  '語:7.8/8/9/90:0:0:1;1;2<2<2<3<3<3=3=4=4>5>5|,=.=/>1=3=4=6=7=8<:<<<=<?<A<B<C<E<F;H;J<|2H3H3H4H5H6H7H8G9G:G;G<G<F=F?F@FAFAFBFCF|2S3S3S4S5S6S7S7R9R:R;R<R<R=Q>Q?Q@QAQAQCQ|0^1_1`1a2b2c2c2d2f2g3h3h3i3j3k3l3m3n3o3p|2`3_5_7_8^:^<^=^?^A^B]D]E^D`DbDcCeCgBhBj|3l5l6l7l7l8l9l:l;l<l<l=l>l?l@lAkAkBkCkDk|M0O1O1Q1S0T0U0W0X0Y/[/^/_/`/b/c.e.f.h.i.|Z3Z4Z6Z7Y9Y;X<X=X?XAWBWDVFVFUHUJTKTMTOTP|MAOARATAVAX@[@^?`?c>e>g>h?hAhDhFgHgJfMfO|HRJSMSORQRTRUQXQZQ]P_PbPcPfOhOjOlOoOqOsO|M]N^O^O`OaOcOcOdOfOgOhOiOjPlPlPnPoPpPqPr|O^R^T^V]X][]^[`[c[dZgZiZk]j^jaichehhhjgl|QnSnTnUnVnWnXnYn[n]m^m_mambmcmdmemgmhmim',
  '言:J+J,K,K-L-M.M.N.O.O/O0O0P1P1Q2Q3R3R3R4S5|.>2>5?8><>?>C=F=J<M<P<T<W<Z<_;c;f;i;l;p;|BICIEIFIGIIHJHKHMHNHOGQGRGTGUGVFXFYFZF]F|ATCUDUFUGTITJTKTMTOTPTRTSTTSVSXSYSZS]S^S|AaAbAcBcBeBfBgBhCiCjClClDmDoDpDqDrEsEtEv|CcEbGbJaLaNaP`S`U_W_Y_]^^__b^c^f]h]j[lZo|EqFqGqIqJqKqLqNqOqPqRqSqTqUpWpXpYpZp]p^p',
  '読:4.5.5/6/6/70707171727283838393949495:5:6|*=,=.=.=0=1=3=3=5<7<7<9<:<<<<<><@<A<B<C<|/H0H1I2H3H4H5H6H7H7G8G9G:G;G<F<F=F>F?F@F|0S1S2S3S3S4R5R6R7R7R8R:R;Q<Q<Q=Q>Q?Q@QAQ|/]/^0^0_0`0b0c1c1d1e1f1g2h2h2i2j2k2l3m3n|1^3^3^5^7^8^:];]<]>]@[A]A^A`Ab@c@d@f?h?i|3l3l4l5l6l7l7l7k8k9k:k;k;k<k<k=j>j?j?j@j|H8J8L8N8P8R7T7U7X7Y7[7^7`7b7c6f6h6i6l6m6|X-Y.Y.Y0Y1Y2Y3Y4Y5Y6Y7Y8Y9Y:Y<Y<Y=Y>Y@YA|NBOBPBQBSBTAUAWAXAYA[A]A^A`AaAcAc@e@g@hA|HJHJHKHKHLHMHNHNGOGOGPGPGQGRGSFSFTFTFUFU|IKKKNJPJRJTJWJYJ]I_IbIdHfHhHkHmHoInKmMlO|SSTTTVSXSYR[R^Q_QaPcOdOfNhMiLkKlJmIoHpGq|^P_S_V_X_]___b_e_h_k_m`pcqerhrkrnrqqrorl',
  '書:<3>3A3D3G3J3M3O2S2U1X1[1_0b1c3c6b8a<a>`A|,</=3=7<;<?<B<F<J;N;Q;U:X:^:b:e9i9l9q9t9|;D<E?EAECDEDGDIDKDMDOCQCSCUCWCYB[B^B`BcB|;M=M?MAMCMFMGMJLKLNLOLRLTKVKXKZK]J_JaJcJ|0V3W7W:V=VAVDUGUJUNTQTTTXT[T_TcTfTiSlSpT|N*O,O.O0O3O4O7O9O;O=O@OBODOFOIOJOMOOOQOT|<^<_=`=b=c=d>e>f>h>h>j?k?l?m?o@p@q@r@s@u|>`A_E_H^K^O^R^U^X][]_]c]f]h`gcfffieldpcs|@hAhChFhGhIhKhMhOgQgSgTgWgXgZg^f_fbfcfef|AqBqEqFqHqJqKqMqOqPqSqTqVqXqYq[q^q_pbpcp',
  '話:7.7.7.7.8.8/9/9090:1:1:2;2;2;3<3<3<3<4<4|+=-=.=/=1=3=3<5<7<8<9<;<<<=<?<A<A;C;E;F;|1I2I3I3I4I5I7I7I8I9H:H;H<H=H>H?G@GAGAGBG|2S3T3T4S5S6S7S7S9S:S;S<S<R=R>R?R@RARBRCR|0^1_2`2a2b2c2c3d3e3f3g3h3h3i3j3k3l3m4n4o|3`4_6_7^9^;^<^>^@]A]C]D^E_DaDcCdBfBhAhAj|4m5l6l7l7l8l9l:l;l<l<l<l=l>l?l@lAlAlBlBl|g.f/e0c1c2a3_3^4]5Z6Y7X7V8T8T9R:P;O;N<L<|GHJHLHOHPHSGUGXGYF]F_FbFcFfFhFkFlEoEqEtF|[8]:^<^=^?^A^C^E^F^H^J^K^M^O^Q^S^T^V^X^Y|MZN[N]O^O_O`ObOcOdOeOfPhPhPjPkPlPmQnQpQq|O[R[T[WZYZ]Z_YbYdYgXiXlXmZm^m_lbldkgjijl|QoRoTnUnVnXnYnZn]n^n_nambmcmemfmhmimjmll',
  '友:1A4A7A:A=A@@C@F?I?L>O>R>U=X=[=_=c<e<h<l<|J.J1J5J8I<H?FBFFDICLAO@S>U<X;]8_7b4e2h/i|FOJONORNVMZK^M^QZTXXU[R_OcLeIhEkAm=o:q6r|DWFXIXKZM]O^Q_TaVcXdZe]g_hbjclflhnkolpoq',
  '父:A1B3A4A5@7@8?9>;=<<=;>:@9A8A7C6D5E4F3F2H|[3^3^3_3`4a5b6c6c7d7e8f9g9h:h;i<j<k=k>l?|ZCZFYIXKWOUQTTRWPYO[L^JaHcFeCg@h=i;k7l5m|>IAJDLFNIPJRMTOVRXTZW^Y_[b^caechgiikllom',
  '母:?2@7?<>A<F<J:O8T6Y5_9a>aCaHbMcRdWf]hbjfl|A4F4L3R2X1^0d/g3f9e?dEcJbPaV_]^b[hXmTpOl|J9K:K:L;M;M<N<O<O=O=P>P>Q?Q@R@RASASATBTC|GRHRIRISJSJTJTKTKULUMVMVNWNXOXOXOYOYPZP[|*L.M2M6L9L=LAKEKIJMJPJTJXJ]IaIeIhHlHqHtI',
  '子:=2A3C2F2I1K1O0Q0T/W/Z.^.^1[3X5W7U9S<Q=O@|MAOCQFRISLSOTRTTTXT[T^TbTeShSkRmPqNqKqIn|,L0M3M7M;L>LBKFJJJMJPJTIXI]H`HdHhGlGoGrH',
  '男:7.9/90:2:3:5:6;7;9;;;<;=<?<A<B<C<E<F<H<J|:/=.A.E.I.L-P-T-X,[,`+c+h,h0h3g7f;e>dBcF|O/O0O1O3O3O5O6O7O8O9O:O<O<O=O?O@OAOBOCOE|<<><@;B;D;F:I:J:M:O9Q9T9U9X9Y8]8_8a8c8f7|=G?FAFCFEFFFIFJFLFOFPERETEVEXEZE]D^DaDcD|3T7U<TBTGSLRQRVQ]PbOgOiThXf^dcbh_l[qWsSp|NHNKMNLPKRJTIWGYF[D^B`Ac?d=f;h9i7k5l3m0o',
  '女:N1N6L:J>ICGGFKDOAT?XAZFZJ]O^T`Xb]d`hcjgn|]E]H[JZNYPXTVVTXS[Q^O`McJdHfFhCiAk>l;m8o|.K1L4L8L<K?KCKFJJJNJQJTJXI]I`IdIhHkHoIrJ',
  '名:O-O.N0M2L3K5J7I7H9F;F<D=C?A@@A?B=C<E:F9F|N6S6X5^3c3c6b;^?[BXFTJPNMQITFWAY<]8_4b/c|FDFDGEGEHEIFIFJFJFJGJGKHKHLILIMJMJNJNKNK|EZF[F]F^F_FaGbGcGdGfHhHhHjHkHlImIoIpIqIr|G]J[L[OZRZUYXY[X^XbXdXhXjXj]i_hbhehhgkfm|JqKqMqOqOpQpSpTpVpXpYo[o]o^o`obocoengnhn',
  '国:2033373:3>3A3E3I3L3O3T3W3Z3_3c3f3j3m3q3u|42:1A0G/M/T.Z.b.h.m0m6m<mCmJmOmVm^mdmjmq|?>A>B>D>F>H>J=K=M=O=P<R<T<U<W<X<[<^<_<a<|N?OAOAOCOEOFOHOJOKOMOOOPOROTOUOWOXOZO]O^|AMCMDMFMGMIMJLLLNLOLQLSKTKVKXKXJZJ]J^J`J|<a>a@aBaDaFaH`J`L`O`Q_S_U_W_Y^[^^^`^c^d^|ZQZQ[Q[R]R]R^S^S^T^T^T_T_T`U`U`VaVaWaWbX|4p7p:p<p@oBoFoHoKoNoQoToWnYn^n`ncnfninlm',
  '外:?/@1@3?5>7>8=:<<<>;@:A9C7E7F6H5J3K3M1N/O|A:E:H9L7O:N=MAKEJIGLFODTAW?Z=^;b7e5h2j.l|9I9I:J:J;J<J<J<K=K=L>L>M?M?N@N@OAOAOAPAP|X,Y/Y3Y7Y;Y>YBYFYJYMYQYTYXY]YaYdYhYlYpYs|^E_F`FbGcHcIeJfJgKhLiMjNkOlPlQmRnSoTpUqW',
  '入:OJOMMOKQJSITGWFXDZA]@^>`<b:c8e7g4h3i0k.l|@3C5F8H<J?KBNFOIRLTOVSXV]Y_]b`echekhnjql',
  '出:N-O0O3O7O9O<O@OCOFOJOMOPOTOWOYO^OaOdOhOk|:@;C;F:J9M9P<O@OCOFNJMMMPMTLWLZL_KcKfKiK|j<k<k=k>k?k@kAkBkCkDjEjFjFjGjIjJjJiKiLiM|7^8a7e7h6l6o9o=nAmDmHlKlOlSkVkYk^jbjfjij|iYjZj[j]k^j_j`jajcjcjdjfjgjhjhjjjkjljljn',
  '力:4A:BAAFAM@S>Y=a<g<l=lDjJhPgVd]bc^hZmUqPl|Q.Q1P5O9O<MAKDJGHKFOERBUAX>]<`9c6e3h0k-m',
  '工:9<<<>=A<C<F<H<J<M;O;Q;T:V:X:[9^9a9c9f9h9|N=O?OAOCOEOGOIOKOMOOOQOTOUOXOYO]O^OaOcOe|/h3h6h9h<hAhDgGgJfNfRfUeXe]d`dddhdkdndqe',
  '夕:N-N/M1M3K4J6J7I9H;F<F>D@CAACAD?F=G<H:J9J|O6T5Y4`3e2e7c<`A^FYJVOSSOWK[G`Cc?h:j6m1p|GFHFIFJFJGJGKHLIMIMJNJOJOKOLPLPMQNRORORP',
  '才:2A4B7B;A>AAAEAHAKAO@R@U@X?[?_?c>f>i>l>p>|T.V1V5V8V<VAVEVIVLVPVTVXV^VaVeViVmUqRpOm|_H^JZLXNVPTRRTPUNWLXJZG]F^C`Ab?c<e:g7h6i',
  '文:M-M-N.N.N/N0N1N1N2N3N3N4N5N6N7N7N7N8N9N:|0=3=7=:=<<@<C<F<J<M;P;T:W:Y9^9a9d8h8k8n9|]<]AZDXGWJUMTPQSOVMXJ]H_FbCdAg=h;k7l4o2q|<F?GAJDLFOIPKSNUPXSZU^X_Zb^d`fchfjhllmoo',
  '王:;3<4?3A3C3F3H3J3L2O2P2S1U1W1Y1]0^0a0c0e1|M4O7O9O<O?OBOEOHOJONOPOTOVOYO]O`OcOfOhOl|:O<O?OAOCOFOGOJOLOONPNSNUMWMYM]M^LaLcLfM|.n1n4n8n<m?mClFlJlNlQlTlXk]k`kcjhjkjnjrk',
  '右:O4O7N9M<L>KAJCJFHHGJFLDOCQAT@U>X<Y;]9^7`|-E0F4E7E<D?DCDFCJCNBRBUAXA^AaAeAh@l@p@tA|EXFZF[F^F^F`FaFcGdGeGgGhGiHjHlHlHnHpIqIr|FZIZKYOYQYTXWXYX^X`XcWfWhYh]g_fcfeehdkdm|IpJpLpMpOpPpRoToToVoXoYoZo]n^n`nbncndnfn',
  '左:3C6C9C<C>CABDBGAJALAOAR@T@X?Z?^?a>c>g>i>|O,O0O4N8L<J@JCHGFJDNBR@U>X<]9`7c4f1i.l+n|FXGXIXJXLWNWOWQWSVTVVVXVXUZU]U^T`TbTcTeT|SYSZT[T]T^T^T`TaTbTcTcTeTfTgThTiTjTkTlTm|9o<p?pBoEoHoJoNnPnTnVnYm]m`mcmfmhlllnlqm',
  '正:86;6=6@6B6E5G5J5L5O4Q4T4V4X3[3^3a3c3f3h3|N7O9O<O?OAOEOGOJOMOOOROUOXOZO^OaOcOgOiOl|PNRNSNTNUNVNWNXNYNZM]M^M^M`MaMcMcMdMfMgM|9P:R:S;T;V;X;X;Z;];^;`;a;c;d;f;g;h;j;l;m|.m1n5n8n<n?mBmFmJmMmPlTlWl[l_lclflilmlqm',
  '石:386888<8?8A7E7H7J7N7Q6T6W6Z5^5a5d5h4j4m5|E:F<E?DACCBFAGAJ?K>N<O<Q:T8U7W5X3Z2]0^.`|>P@R@SATAVAWAXAZA]A^A_AaBbBcBeBgBhCiCkCl|?PBPFPIOLOOOSOVOYN^NaMdMhNhQhTgWgZf^ebee|DhFhGhIhJhMhOhPhRhThUhWhYh[g^g_gagcgdggg',
  '立:M.M/N0N1O2O3O3O4O5O6O7O7O8O9O:O;O<O<O=O>|4A7A:A<A@ABAEAHAJ@N@P@S?V?X?]>_>b>e>h>k>|<J=L=M>O?O?Q@SATAUAWAXBYB[B]C^C`DaDcDdEe|`BaD`F`H_J^L^O^P]S]T[WZXY[Y^X_XbWcVfVhUj|.l3l6l9l<lAlDlGlJlOlRkUkYk^kakdkhkljokrk',
  '万:.7275787<6@6C5F5J4N4Q3U3X3]3a3d3h2l2o2r3|LEPFTFXF^GcGgGhJgOfSdWc[`_^c[hXkVnSqOqLn|M7M:L=KAJDIFGJFMEOCSAU?X=Z<^9a7c5e3h0j.l',
  '元::3<4=4@4A3C3F3G3J3K3M3O3Q2S2U2W2Y2[2^2`2|/F3G6G8F<F?FBFFFHFKEOERDUDXD[D_CcCfChClC|DIEJDMDOCRBTAVAX@Z>^=_<b;c9e7h6i5k3l1n/o|QFSJSNSRSUSYS^ScSfSjTmXp[p`pdphplpompipf',
  '公:A4A6A7@8?:><=<<><@;A:B9D7E7F6G4I3J2J1L/M|P/S0T2V3X5Y7Z8]:^<`=b?cAeBfDhFiGkImJoKqK|LKKOJRGUFXC]A`>c<g:j<l@kDjGiKhOhSfWe[d_c|XZY[Z][^]^^_^a_b`cadaebfchchdidkelemfnfp',
  '内:5=6@6B6E6H6J6M6O6R6T6X6Z6^6`6c6e6h6k6m6p|6?<?B>H=N=T<Z<a<g;l=lClIlOlUl[lblhlnhrcn|O,O.O2O4O7O;O=NAMDLFKJJLIOGQFTDVAX?Z=^;_|PHQHRITJTJUKWLXMXNYOZO]P^R^S_T`TaUbWcXcY',
  '切:,F-F.F/F1F3F3F5F7F7E9E;D<D=C>C@BABBADAEA|8194:7::9=9A9D9F9J9M9P9T9W9Y<]>^A^E^H]K[|N;S;X;^9c8i7n7s7t=sBrHqMqSoXn^lckhhlcn_j|ZA[CZFZHYJXMXOWRVTUVTXS[Q^P`ObMdKfJhHiFl',
  '太:2J5J7J;J=JAICIFHIHKGOGQFTFWFZF^F`EcEfFiF|J1K4K8K<K@JCJFJJHNGQFUEXC]A_?c<f:h7k4m1o|LJNKONQOSRTTVVXXZZ]^^_`bbcdefhhiillmnoqp|FgGgHgIhIhJhJiJiKjKkLkMlMlNlNmOnOnOoOpOq',
  '少:N.O0O3O5O7O:O<O?OAODOFOIOKOOOQOTOVMWJUIT|A:A<@<?>>?>@=A<B<C:E9F8F7G7I6J5J3K3L2M0N|c;c;d<f<g<h=h=i>j?k@l@lAmAnBoCpCqDqErFrF|cDbGaJ_N]PZTXVVYT]R_ObMdJgGiEkBm?o<q9r6t',
  '引:30517191;0=0?/A/C/F.G.J.K.K0K3J4J7J8I;H<|6?7?8?9?:?;?<?=?>?@>A>A>B>D>E=F=G=H=I=J=|7@6D3H2L4O9N=MBLFKKKLPJTJXH^FcEgCkAo<p8m|g,h/h3h7h;h>hBhFhJhMhQhUhXh^hahehihlhqht',
  '心:0N0O0O0P0R0S/T/T/V/W/X/X.Y.[.].^.^._.a-b|<J=N?QATCWEZH^J_MbPcTdWf[f_gcgggjfmembl^|K7L8L8L9M:M;M;N<N<O<O=O>O>P?P?Q@R@R?S?S>|j;j<k<l<l<l=m>m>n?n@oApApAqBqCqDqDqErFrF',
  '方:N,N-O-O.O.O/O0O1O1O2O3O3O4O5O6O7O7O7O8O9|/<3<6<9<<<@<D<G;J;N;Q:U:X9]9`9c9h8k8n8q9|NIRJUJYJ^JaJcMbQ`T_X^[]_ZcYfXiVlTpQrNqKn|O=O@OBNELGKJJLIOGQFTEVCXAZ?^=_<b:c7e5g3h',
  '牛:?4?5?7>7=9=:<<<<<>;?:@9A8B7C7E7F6F4G3I3J|<B>B@BBAEAFAIAKAMAO@Q@T?V?X>Z>]>_=b=c<f<|.V1W4W7V<V?UBUFTITMTPTTSWS[R_RcRfQjQmQqQ|N,O/O3O7O;O>OBOFOJONOQOUOYO^ObOeOiOmOqOu',
  '止:N/O2P5P8P<P>PAPEPHPJPNPQPTPWPZP^PbPdPhPk|PKQKSJTJUJVJXJXJZJ[J^J^J`JaIcIcIeIfIhIhI|<J=J=L=O=P=R=T=U=W=Y=[=^=_=a=c=e=g=h=j=l|.m1n4n7m<m?mBlFlIlLlPlTlWkZk^kckfkijlkpk',
  '兄:93:4;5;7;7<9<:<<<<<><?<A<B=C=E=F=G=H>J>J|<4?4A3E3H3J3N2Q2T1W1Y1^0`1c3b6a9`<_?^A^E|>HAHBHDGFGGGIGJGLFNFOFQFSFTFVFXFYF[F^F_F|FNFPFRETDVCXBZA]A_?a>c=d<f:h9i7k6l4n3o1q|PJRMRQRTRXR]R`RdRhRlTnXp[p`pcphpkonmojof',
  '冬:G.G0F2F3E4D6C7B8A9@;?<==<><@:A9A7B7C5E4F|H4L4P3T3X3X7V:T=RAODLGIJFMCO@R<T8W5X1[.^|A<D>F@IAKCMEOFRHTJWJYL]N^OaQcSfThUkVnWqX|IXJXJXKXLXMXNYNYOZOZPZQ[R[R]S]T^T^U^U^V_|CgEgFhGhHhJhJiLjMjNkOlPlQlSmTnToVpWqXqXr',
  '北:-J.J/J0J1J3J3J4J5J7J7J8I9I;I<I<H=H>H@GAG|A4B6B8B;B=B@BBBEBGBJBKBNBPBSBUBXBZB^B`Cc|-l.l/l1l3l3l5k6j7i9h:h<h<g>f@eAeBdCcEcFb|m=m?l@lAkAiBhChDfEeFcFcFaG`H_I^I]JZJYJXK|T3U7U;U@UEUIUNUSUWU]UbVfXj^lblglllpjqfrb',
  '半:75859696:7;7;7<8<9<9=:=;><><?<?=@>@>A?A@|h2h3g3g4f5e6e7d7c7c8c9b:a;`;_<_<^=^=]>[?|9J<J>J@JBJEJGJIIKINIOIRHTHWHXH[G^G`GcGeG|.Y1Z4Z7Z;Y?YBXFXIXLXPXTXWXZW_WcWfWiWmWqW|N,O/O3O7O:O>OAOFOIOMOQOTOXO]OaOdOhOlOpOt',
  '古:+F/F3F7F:F>FAEFEIEMDPDTDXC]CaCdBhBlBpBsC|M,O.O1O3O5O7O:O<O?OAODOFOHOJOMOOOROTOWOX|<Z<[=]=^=_>a>c>c>e?f?h?h?j@l@l@n@oAqAqAs|>[A[D[GZJZNZPYTYWYZX^XaXdXfZf^ebddchckbm|AqCqEqFqHqJqLqNpOpQpSpTpVpXoZo]o^o`obocn',
  '台:K.J2G5E8A<??<B8F6I7K;J?ICHHGLFPFTEYD^CcA|[;]<^<^<`=a>b?c@cAdAdBeCfDgFhFhGhHiIjJjK|:W;X<Y<[<^<^<`<b=c=d=f>g>h>j?k?l?n?o@q@r|<X?XBXFWIWLWOVSVVVYU^UbTeUfXe[d_cccfcibl|@pBpDpFoGoIoJoLoOoPoRoTnUnWnXn[n^n_nancn',
  '市:N,N-O-O.O.O.O/O0O0O1O2O3O3O3O4O5O5O6O7O7|/:3;6;9:<:@9C9F8J8N8Q7T7X7[7_7c6g6j6m6q6|8H9J:K:M:O:P:R:T:U:W:X:Z:]:^:`:b:c:e:g:h|;J?JDIHILHPHUHYG^GcFgGhJhOhThXh]hbgfcgac|O=O@OBOFOHOKONOPOTOVOYO]O`OcOeOhOkOnOqOt',
  '広:O.P/P/P0Q1Q2Q2Q3Q3Q3Q4Q5Q6Q6Q7Q7Q8Q8Q9Q:|7<:<<<@<B<E<H<J;M;P;S:V:X:[:_9b9d9h9j9m:|9<9?9A9D8F8I7L7O7Q6S6U5X4Z3^3`1c0e.g.i,k|SGSKPOOSLWJ[H_FcDgAk@nCoGnKmPlTkXj^ibhfh|_[`]a^b_c`cadbdcedfegfhhhhhiikjljlknkolq',
  '用:7/83878:8=8A8E8H8K7O7S7V7Y6^5b4e3h2l/o.q|92@1F0M/T.Z.b.h.l3l9l@lFkMkTkZkbkhkohscn|9D<D>CACCCFBHBJBMBPASAUAXAZA^A`AcAeAh@j@|8U;U=TATCTFTHTJTMTOTRTTSXSZS^S`ScReRhRjR|O3O5P8P<P>PAPEPHPKPOPRPUPXP[P_OcOfOiOlOp',
  '世:+J/J3J7J;I>IBIFHJHNHRGUGYF^FbFfFjFmFqFvF|N1O3O5O7O9O<O>OAOCOFOGOJOLOOPQPTPUPXPZP^|c/d1d3d5c7c9c<c=c@cBcDcFcHcJcMcOcQcTcUbX|PYQYSYTYTYUYWYXXXXYXZX]X^X^X_X`XbXcXcXdX|;6<;<A<F<K<Q;W;];c;h<mAlGlLlRkXk^kckikol',
  '主:E.F.F.G.H/H/I0J0J1J1K2L2M3M3N3O3O4O5O5P6|7B9C<C>CABCBFAHAJALAOAQ@T@V@X?[?^?a?c?f?|NCOEOGOIOKOMOOOROTOVOXOZO^O_ObOcOfOhOjOl|9X;X=X@XBWDWFWIVJVMVOURUTUVTXTZT^T`TcTdT|/p3p6p9p<o@oCoFnJnMmPmTlWlZl_lclflilllpl',
  '他:;3;4;6:89:8<7=7?6A5C4E3F2H1J0K/M.O-P+R*T|5F6G6J6L6O6Q6S6U6X6Z6^6_6b6d6g6i6k6m6p6r|>KBKFJJJMHQGTFXE^DaBdAh@l@lDlGjKiOhSdTbR|W.X0X3X5X7X:X<X?XAXDXFXIXKXNXPXSXUXXXZX^|GBHFHKHOHTHXH^HcIgKkOlTmXm^mcmgmllpkqhrc',
  '代:;4;7:8::9<8>7@7A6C5E4F3H3J1K0M/O.P-R,T+U|6G7I7K7N7O7R7T7V7X7Z7^7`7b7d7g7h7k7m7o7q|BFEFGFIFKFMFOEQDTDVCXBZB]A_AaAc@e@h?j?l?|N.P1Q6Q:R?TCTGULWPXT[X^^`bcefhilmnqqtosj|^.^/_/`/`0a0a0b1c1c1c2c2d2d3e3e3f3f4g4g5',
  '写:2021222323141516171708090:0;/</</=/>.?.@|3272:2=1A1E1H0K0O0S/V/Y/^.b.e.h.l.m1k4h7|CAEAFAG@H@J@J@L@N?O?P?Q?S>T>U>V>X=Y=Z=]>|C7C<BAAF@KCMILNKSJXJ]M]R[XY^XcVhTlPqKqGm|-Z0[4[7[;Z>ZBYFYIXLXPXTXWWZW_VcVfViVmVqW',
  '去:9B<B>BABBBEAGAJAKANAP@S@T@W?Y?]?^>a>c>f?|N.O/O1O3O4O6O8O:O<O=O@OAOCOEOGOIOJOLONOP|,T0T3T7T;T>SBSFRJRMQPQTPXP]O`OdOhOkOoOrO|LTJXH[F_CbAe=h;j8m;o?nBmFlJlNkRjViYh^hcg|Y^Z^[_^`^a_b`cadcecgdhehfjgkhlhmhnipjqkr',
  '号:<.<.=/=1=2=3>4>5>6>7?8?9?:?;@<@=@>A?AAAA|>0A0C/F/H.J.M.O.R.T-W-Y-],^.^/^2^4]7[9Z<|A?B?D?F>G>H>J>K>M>N=O=Q=S=T=U<W<X<Y<[<^<|,I0J3J7I;I>HBHFGIGMGPFTFXF[F`FcFgEkEnErF|HIGMEQBUEXJWNVSTWT[S_T^Y^^[cXgWkTnQqLqIn',
  '平::1<2?1A1C1F1G0J0L0N/P/S/U/W.Y.].^.a.c.e.|8;9<9<:=;><><?<@=A=A>B>C?D@E@F@FAGAHAIAJ|f7f7f8e:d;d<c<c=c?b@aAaA`B_C^D^E]F[F[GZH|.T2U5U9T<T@TDTGTJSOSRSURXR^RaQdQhQlQoQsQ|N2O5O8O<O?OCOFOJOMOQOTOXO[O`OcOgOjOnOqOu',
  '打:-?.@0@2?3?4?6?7?9?;><>=>?>A>B=D=E=F=H=J=|=-?0?4?8?<?@?D?H?L?O?T?X?]?a?d?h?l>q;p7l|.Z/Z1Z2Y3X4X5W7V7U9T:T<S<R>Q?PAOAOCNDLEK|O<P<S<T<V<X<Z<];^;a;c;d;g:h:j:l:n9p9q9t:|b=cAcCcFcJcMcPcScVcYc^cacdcgcjcmcqbr_q]n',
  '申:4;5<6=6@6A7C7E7F7I7J7L7N8O8R8T8U9W9X9[9^|7<;<?;D;H:M:Q9U9Z9_8c8h8l;k?jDiHhLhQgUfY|8J;J=J@JBJEJGJJILIOIQITIVHXH[H^HaHcHfHhH|:Z<Y?YAYCYFYHXJXLXOXPXSXUXXXYX]X_XaXcXfX|M*O.O2O6O9O=OAOFOIOMOQOUOXO^ObOfOiOmOqOv',
  '礼::.;.;.<.</</=0>0>1?1@2@3A3A3A3A4B4C5C6D6|.B3C6B9B<A@AD@G?GBFECGAJ?M<P;S8U6X3Z1^.`|?O@QASATAVAXAYA]A^A`AbAcAeAhAiAkAl@n@p@r|BPCQDQDRERESFSFTFTGTGTHUHVIVJWJWJXJXKXKY|Y0[4[9[=[A[F[J[O[S[X[][a[f]ialelilnlqhqd',
  '休:?/?2?4>6=8<:;<:>9@7B7D5F4G3J2K0M/O.P,R*T|7E8G9J9K9N9P9S9T9W8Y8[8^8a8c8e8h8j8l8n8q|ABCBFCHBJBMBOAQATAVAXAZA^@`@c@e@g?i?l?n@|T.V1V4V7V<V?VBVFVJVMVQVTVXV]V`VcVhVkVnVr|UAUDTFTHSJRKPNOOOQMSLUJWJXHZG]F^D`BaAc?d|WAXCYFZG]I^J_M`ObPcRdTfUgWhXjZl]m^o_qarb',
  '字:N*N*O+O+O,O,O-O.O.O.O/O0O0O1O2O2O3O3O4O4|46474738393:3:3;3<3<3=2>2?2?1@1A1A0B0C/C|6897<7@7D7G6J6N5Q5T5X4]4`4c3g3j3m3p5n8l:|?@AADAFAIAK@O@Q?T?V>X>[=^>]AZBXEVFTHRJPK|NLOOPPQSRURXSZS^S`ScSeShRkRmQpPqOtLtJsHq|.W2W5W8W<V@VCVGUJUNTRTUTXT^TaSeShSlSpSsT',
  '早:9/:0;2;3<5<6<7<9<;<<===?=A=B>C>E>F?H?J?J|<0?0B/F/I/M.P.T.W.[._-c-e/d3c7c:b=aA`D_H|><@<A<C<E<G<I;J;L;O;P;R;T:U:X:Y:[:^:`9b9|@HAHCHEHFHHHJHKGMGOGOGQGSGTGVFXFYF[F^F_F|.X1Y5Y8X<X@XCXFXJXNWQWUWXW]VaVdVhVlVoVrV|NJOKONOOOROTOVOXO[O^O`OcOdOgOiOkOmOpOqOt',
  '町:+;-<-?-A-C-E.F.I.J.L.O.P.S.T.V.X.Z.]._.a|.<0<3<7<:;<;@:C:E<E@DCDFDIDLCOCRCUCXC]B_|7<7=8?8A8C8E8F8H8J8K8M8O8P8R8T8U8W8X8Z8]|.M/M0M1L3L3L4L6L7L7L9K:K;K<K=K>K@KAJAJCJ|.^/^1^2^3^3^5^6^7^8^9^:^;^<]=]>]?]A]A]B]|J9M9O9Q9S9U8W8Y8[8^7`7c7d7g7h7k7l7o6q6s7|^:`=`A`D`G`J`N`Q`U`X`]```c`g`j`m_q^rYqXn',
  '不:164676;6>6A5E5H5K4O4R3U3X3]3_3c3f3i2l3p3|T7T9R<P>OAMCKFIGGJEKCNAO>Q<S9T7V5X3Y/[-]|M@OAOEOGOJOLOOOROTOWOZO^O`OcOfOhOkOmOqOs|_J`KbLcLcMeNfOhOhPiQjRlSlTmUnVoWqXqYqZr]',
  '仕:>.>0=2<4<6;8::9<8>7@6B5D3F3G1J0K.M-O,P*R|6E7F7I7K7N7P7S7U7X7Z7^7`7c7e7h7j7l7o7q7t|?IAJEJGJJJMJOIRIUIXHZH^HaHcGgGiGlGoGqGuH|X/Y2Y5Z7Z;Z=ZAZDYFZJZMZOZSZVZXZ]Z`ZcZfZh|AjCkFkHkKjNjPjSjUjXiZi^iaicifihikhmhphsi',
  '交:M,M,N-N.N.N/N0N0N1N2N3N3N4N5N6N6N7N7N8N9|4<7<9<<<?<B;E;H;J:N:P:S9V9X9]8_8c8e8h8k9|BBBDBEAFAG@H?I?J>J=K<L<M;N:O9O8P7Q6R5S4T|ZA[A]B^C^C_D`EaEbFcFcFdGeHfIgJgJhJhKiLjM|YLYOXRWTUWTYQ]O^NaKcIeFgDhAj?l<m:n7p4q2q|?SATDUFWIYK[N^P_SaUcXeZg^h`jclemhojqlrps',
  '会:M.M0K3J5I7G9F<D=B@@A>D<F;H8J7K4M2O0P.R+T|O2Q3S6T7V9X;Y<[>^@_AaCcEeFgHhJjKlMnOqOrP|AKBKCKEKFKGKIKJKKJLJNJOJPJQJSJTJUJWJXJYJ|5X7X:X<X@XBXEXGXJWLWOWRVTVWVYV]V_VbVeVhV|IXI]F`EcCeAh>j<l;p>pAoEoHnKmOlRlUlXk[j_i|YcZcZd[e]f^g^h^h_i`jakalblcmcncocpdqdqer',
  '光:M.N0N1O3O4O5O7O8O:O;O<O>O?OAOBOCOEOFOHOI|778898:9;:;;<;<<<<====>>???@@A@AAAABACAD|c3c4c5c6c7b7b9a:`;`<_<_=^>^?]@]A[AZBYCXD|/L3M6M9L<L@LCKFKJJMJOJSJVJYI^IaIdHhHkHnI|HOHPGRFTFVFXEZD]C^B`Ab@c?e=g<h;j9k7l6m4o|SLTOTSTVTYT^TaTdThTkWmYn^naodohnknnmpkqh',
  '同:4053575:5=5A5D5H5K5O5R5U5X5^5a5d5h5k5n5r|62<1C1J0P/W/_.f.l/l6l<lClJlQlXl_lflljseo|A>B>D>F>G>I>J>K=M=O=P=R=T<U<W<X<Y<[<^<_<|BJCJCKDMDNDOEOEQERESETFTFVFWFXFYFZF[F]F^|DKFJHJJJMJOJQJSJUIWIYI[I^J^L]O[P[RZTZVYX|G[H[J[J[K[L[N[OZOZPZRZSZTZTYVYWYXYYYZY[Y',
  '回:172:3<3?3B3E3G3J3M4O4R4U4X5Z5^5a5c6f6h6l|3:99?8D7J7O7U6[5b4h4n4p9o?nEnJmPlVl]kcjh|AGBHBIBJCJCLCMDNDODODPERESETETEUFVFXFXFY|CHEHGHIGKGMFOFQFTFUFXFYF[F[HZJYLYOXPXSXT|FWGWIWJWJWKWLVNVOVOVPVQVSVTUTUUUVUXUXUYU|7i9h<h?hAhDhFhJhLhOgQgTgWgYg]f_fbfefheje',
  '多:H,H-G.G/F0F1E2D3C3B4A5A6@7?7>8=9<:<;;<9<|J0N0Q/U.X.].^1Z4X7V:T=Q@NBKEHGFIBK?M<O8O|C9D:D:E:E;E;F<F<F<F<G<G=G=H>H>I?I@I@JAJA|RESFRHQJPJOLONMOLPKQJRITGTFUEVCWBXAX?Y>Z|TJXJ^JbIfIgLdPbT_W[ZX^UbRdOhKjHlDoAq<s8u|JVJVJWKWKXLXLXMXMYNYNZOZO[O[O]O^P^P^Q^Q_',
  '当:M-O.O/O1O3O4O6O7O9O:O<O=O?OAOBODOFOGOIOJ|677777888999:::;;<<<<<<=<>=?=@>A>A?B?B@C|h2h3h4h5g6g7f7e8d9d:c;c<b=b>a?`@_A^A^A]B|6K;L?KDKHKMJRJVJ[J`JeIiJjOiShXh]hbhggkfp|7]9]<]>]A]C]F[I[K[N[PZSZUZXZZZ^Z`YcYeYhY|6o8p;p=p@oBoEoGoJoKnNnPnSnUnXmZm^m`mcmem',
  '毎:F+F,F.F/E0E2D3C3B5A6A7@8?9>;=<<<<=:?9@8A|F5H5J5K5M5O4P4R4T3U3W3X3Z3]3^2`2b2c1e1g1|E?FCEGCKAO@T=X<]:a=cAcFcJdOeTfXg]haielin|FAKAO@T?X?^>c?dCcHcLcQbUaZ`__d^h]mZqWsTp|SCSESFSHRJRKQMQOPPPROTOUOWNXNZM]L^L`KbJc|+S.S3S7S:S>RARFRJQMQQQTQXP^PaPePhPlOqOtP',
  '米:878798:8;9;9<:<;<;=<=<><?=?>@?@?A@AAAAAB|d3c3c4c5c6c6b7a7a8`9_:_:^;^<^<]<[=Z>Y?Y?|1J4K7K:J=J@JCJFJIJLIOIRHUHXH[G_GcGeFhFlG|M-O0O3O7O;O?OBOFOJOMOPOTOXO]O`OcOhOkOnOr|JJJLJNHPGRFTDVBXAY@[>^<_;a8b7c5e3f1h/h.j|PJRKSMTOVPXRYT[U^W_XaZc]c^e`gbhcjdlfnhph',
  '考:?7A7B7D7E7F6H6J6K6M6N5O5Q5S5T5V4X4X4Z4]5|M+N,O-O.O/O1O2O3O4O6O7O8O9O:O<O<O>O?OAOA|-E1F4F7E<E?ECDFDJCNCQBTBXB]AaAdAhAlAoAsA|g.e2c4`7^;Z=X@TCRFOHKJIMFOBR?T<V8X5Z2]._|bJbKaL`M_M^N]N[OZOYOXOWOVPUPTQSQRQQRPROR|NKMOJSHVIYMYQYUXYX^XcWfYe^cbbf`j^m[qXrTp',
  '肉:2;3=3A3C3F3I3K3O3Q3T3W3Y3]3`3c3f3h3k3n3q|3<:<@<F;M;S:Y:a9g8l;mAmGmNmTmZmbnhnnkrfn|N-O.O1O3O6N8M:M<L?JAJCIEGFFHDJBKAM?N<O;P|OAPAQBSBTCUDVEWEXFYFZG]H^I^J`JaKbLcNcOdO|MLMNLOLQKRJTJTIVHWFXFYEZD]B^A^@_?`=a<b;c|MUNVOVPWRXSXTXUYVYWZX[Y]Z^[^^_^`_a`bacbc',
  '自:K,L-L.K.K/K0J1J2J3J3J4I5I6H7H7G7F8F9F:F;|9<:?:A:E:G:J:M:O:S:U:X:[:^:b:d:h:j:l:p:r|;=@=E<J<O<T;X:^:c:d?dDdIdNdSdXd^dcdhdldq|;L=L?LALCKFKGKJKKJNJOJRJTJVJXJZJ]J_JaJcI|;]=]?]A[C[F[G[J[KZNZOZRZTZVYXYZY]Y_YaXcX|;o<n?nAnCnEnGnImKmMmOmQmTmUlXlYl]l^lalcl',
  '色:G-G.G0F1F3E3C4B6A7A7?8>9=;<<;<:=8>7?7@5A|G2J2K2N1O1R1T0V0X0Y2X3W5U7T8S:Q<P=O?NALB|8E;F>FAEDEGDJDMCPCTBVBYA^A`AcCcFbIbLaOaR|LELFMFMGMGMHMIMJMJMKMKMLLMLNLOLOLOLPLQLR|;T<T?TATBTETFTHTJSLSNSORRRTRURWQYQ[Q^Q`P|9F:J:O:T:Y:_:d:i<nAqFqJqOqTqYq_qdqiplllg',
  '西:366696<6?6A5E5G5J4M4P4S4V3X3]3_3c3e3h3k3|1J3L3N3O3Q4T4U4W5Y5[5^6_6b6c7e7h7i7k7m7o|3K8K=JBJFJKJPIUIZH`HeGjGnJmOlTlXk^jcihhl|F8F:F<F?FAFCFFFGFJFLENEPDRCTBVAX@Z>]=^<`|T6U8U<U>UAUDUFUIULUOUQUTUWWXYY^Z`ZcZfYhX|8l;l=l@lBlElGlJkLkOkQkTkUkXkZj^j`jcjejhj',
  '何:<.</<2<3;6:7998<7=7?6A5C3E3F2H0J/L.N-O+Q|8@9B9E9G9J9L9O9Q9T9V9X9[9^9a9c9f9h9k9m9q|B8E8G8J8L7O7Q7T7W7Y6]6_6b5d5g4i4l4n3q3t4|DFEGEHEIFJFKFLFMFNFOFPFQFRFSFTFTGVGWGXGX|FHGGJGKFMFOFPFRFTEUEXEYFYGXIXJXLXNWOWQVT|HVIVJVJVKVLVMUNUOUOUPUQURUSTTTUTVTWTXTXT|h7i:i=iAiEiHiKiOiSiViZi^ibifiiiliqgrcpbm',
  '体:</<2<3;6:79:8<7=7@6A4C3F3G1I0J.M.O,P+R)T|6F7G7J7L7N7P7S7T7W7Y7]7^7a7c7e7h7j7l7n6q|AACAFAHAJAM@O@Q@T?V?X?[>^>a>c=e=h=j=l=o=|U,V/V3V7V:V>VAVFVIVMVPVTVXV]V`VcVhVkVoVr|U@TBTDSFRGPIOJOMMOLOJQISHTFVEXCXAZA]?^<^|WAXBYDZF]G^I_J`LbNcOdQeSgThUiWkXlZm[o^q^|IaJaKaMaOaOaQ`S`T`V`W`X_Z_]_^___a_c^c_e_',
  '作:@.@0?2>4=6<8<:;<:>8@7A7D6F4G3J2K1M/O.P-R|9D:F:H:J:M:O:Q:T:V:X:[:^:`:c:e:h:j:l:n:q|T,T.T/T1S3S4R6Q7P9O;O<O=N?MAKBJCJEIFHGFI|Q<S<T<V<X<Y<[<^<_<a<c;d;f:h:j:l9m9o9q9r9|Z>]A]D]F]J]L]O]R]T]X]Z]^]a]d]g]i]l]o]r]u|_N`NaNbMcMcMdMeMfMgMhLhLiLjLkLlKmKnKoKpL|__`^a^c^c^d^e^f^h^h^i^j^l^l^m]n]o]q]q]r]',
  '図:2134373;3>3A3E3H3L3O3S3V3Y3^3a3e3h3l3o3r|43:2A1F1M0T0Y/a/h.l1l7l=lDlJlPlWl^ldlklq|=A>A>A?A?B@B@B@CACADADAEBEBFBFCFCFCGDGDH|I;J<J<J<K<K=L=L>M>M?M?N@NAOAOAOAOBOCPCPD|^<^?^B]EZGYJXLVOTPSSQUOWNYK[J^G_FaCcAd>f|COEOFPHQIRJSLTMTOUPVQWSXTYUZW[X]Y^Z_[`]b|4o7o:o<o@nBnFnHnKnNnQnTmVmYm]m`mcmfmhlkl',
  '声:5677;7=6@6B6F5H5J5M4P4S3U3X3[3^3a3c3g3i3|N*O+O,O.O.O0O1O3O3O4O6O7O8O9O;O<O<O>O?OA|;B=C@CBBDBFBIAKAMAOARATAV@X@[@^?`?c?e?h?|<K?LBKEKGKJJMJPJSJUIXI[I^HbHdIeKdOcQcTbV|OJOKPKPLPMPNPNPOPOPPPPPQPRPSPSPTPTPUPUPV|>Y@YAXCXEXFXIXJXLXNWOWRWTWUVWVXVZV^U_UaU|=L>N>P=R=T=V<X<[<^;`;b:d9f8h7j7l5m4p3q2s',
  '売::6<7>7@7B7E7F6I6J6M6O5Q5T5U5X4Y4]4_4a4c4|M)N*O,O-O.O/O1O2O3O4O6O7O8O9O;O<O=O>O@OA|<B>BACBCDBFBHBJBLANAPARATAVAXAY@]@^@`@c@|2M2N1O1O1P1Q1R0S0T0T0T/U/V/W.X.X.Y.Z.Z.[|3O6O:O=NANEMIMLLPLTKXK[J`JcJhJlJoKoOlQjT|DUEXDYD[D^C_CaBcAdAfAh@i?j>l=m<o;p:q8r7t|SSTUTXT[T_TcTeThTlTnVqXs[s_tbseshskqloll',
  '弟:>.>.?/?/@0@0A1A1A2B2B3C3C3D4D4D5E5E6F7F7|Z,Z,Z-Y.Y.X/X0X1X1W2W3V3V3U4T5T6T6S7S7R7|6<8=<=?<A<E<H<K;N;Q:T:W9Z9^8a8d9e<c?cAbE|6J8J;J=J@IAIDIFIIHKHNHPGSGTGWFYF]F_FbFdF|7J6O3T6V;VAUFTKTPTVS[SbRgQlQpTnXl^icfgbc|N<O?OBOFOHOKONOQOTOWOZO^OaOcOgOjOlOpOrOv|NTNVLXKYJ[I^G_FaDbBcAd@f>g<h:i8j7l5l3m1n',
  '形:3536567686:5<5<5>4@4A4C4E3F3G3I3J3L3N3O3|+M.M/M2M4L7L8K;K=J?JAJDJFJHIJIMHOHQHTHVH|:A;B;E;G;J;L;N;P:S:U:X9Z9]8_7b7c6f4h3j2l|H8I;I>IAIDIGIJIMIPISIVIXI]I_IcIfIhIlInIq|j1i2i3h3h5g6f7f7e8d9c:c;a<`<_=^>^>]?[@YA|nEmFmGlHlJjJiKhMhNfOeOdPcQbR`S_T^T]UZVYW|sXsYq[q^o_n`lbkcjdhfggehcibj`l^l]mZnXoWp',
  '社:;.;/</</<0<0=1>1>2?2?2@3@3A3A3A4A4B5B5C6|/B2C5B7A;A=@@?C>EADCAF@H>J<L:O8Q6S4U2W0Y|<O<Q<S<T<W<X<Z<]<^<`<c<d<f<h<i<k<m<o<q<r|@OAOAOAPBPBQCQDRDRESESFTFTFTGUGUHVHWIWIX|MMOMPMRMTMUMWLXL[L^L_LaKcKdKfKhKiKkJlJnK|[1^3^7^9^<^?^B^F^H^K^O^Q^T^W^Z^^^a^d^g^j|ElGlJmLlOlQlTlVlXl[k^kakcjfjhjkjmjpiqjtj',
  '走:;:=:?:A:C:E:G9I9J9M8O8Q8S7T7W7X7[7^7_7b7|M,N.O.O0O2O3O4O6O7O8O:O;O<O>O?OAOBOCOEOF|.J2J5J8J<J@ICIFHJHMHPGTGWFZF_FcFfFiElEpF|NJOKOMOOOOOQOSOTOUOWOXOYO[O^O^O`ObOcOdOf|PWRVSVTVTVUVVVWUXUXUZU[U]U^U^U_T`TaTcUcU|ATAU@W@X?Z>]=^<`<b;c:d8f7g7h5j4k3l2m0n/o|>`A`CbFcHcJdMeOgShUhXiZk^l`lcmenhojpmqpq',
  '近:c-c.b/a0_1^1^2[3Z3X3X4W4U5T5S6R7P7O7N7M8|J7K9K<K=K@KBKDKFKIJJJMJOJQJTIUHXGYF]E^D`|NDODQDSDTDVCXCZC]B^B`BbBcAeAgAiAkAlAnApA|_E`FaHaJaLaNaOaQaTaUaWaYa[a^a``b`c`f`h`i|32434353636374747575869697:7:7;8;8<9<9<:|-K/L3K5J7J:I<J;L9O8Q7T7V9X<Z<^;_8b7c4e2g|.h2g6g9g<h@hCiFjJkMlPlTmWoZp_qcqfqiqlqqq',
  '空:M,N-N-O.O.O.O/O0O1O2O2O3O3O4O4O5O6O7O7O7|898:8:8;8<7<7=7>7>7?7@7A7A6A6B6C5D5D5E4F|9;<:?:A:E9H9J8N8P7T7W7Y7^7`7c6g6i7i9h<e=|EBECDEDFCGBHAIAJAK@L?M>N=O<P<Q;R:S8T7T7T|T=T?TATBTETFTHTJUKVMXNYO]O^O`ObOcNfNhNiM|<[>[A]B[D[F[H[JZKZNZOZQYSYUYWYXYZX^X_XaY|N]O^O^O_O`ObOcOcOdOeOfOgOhOhOiOjOkOlOlOm|3p5p8p<p?pBoFoHoKnOnRnUmXm[m_lclflilllom',
  '草:365786<6>6A5E5H5J5N4Q4T4W3Z3^3a3d3h3k3m3|C.D.D/E0E1E2E2E3E3E4F5F6F7F7F8F9F:F;F<F<|Y+Z,Z-Z.Z.Y/Y0Y1Y2Y3X3X4X5X6X7X7X8X9W:W;|<A<B=D=E=F>G>I>J>K?L?N?O?O@Q@R@T@TAVAWAX|=BABDBFAJAMAPAS@V@Y@^?`?c@cCcFbJbLaO`S_U|@LAKCKEKFKHKJJKJMJOJPJRJTJVJXJYJ[J^J_IaI|AVBVDVFUGUIUJULUMUOTPTRTTTUTWTXTYT[T^T_T|1c4c7c;c>cAcEbHbKbOaRaUaX`]```c`g_j_m_q`|OWOXPZP]P^P_PaPcPdPfPhPiPjPlPmPoPqPrPtPv',
  '音:N,N-O.O.O.O/O/O0O1O1O2O3O3O3O4O5O5O6O7O7|:9<:>9A9C9E8G8J8L7N7P7S7T7W7Y6[6^6a5c5e6|A?A@A@AABABACACBCBDCDCDDDDEEEEEFEFEFFGFG|Z9Z9Z:Z;Z<Z<Y=Y>Y>Y?X@XAXAXBXBXCWDWEWFVF|-K0L4L7K<K?JBJFJJJNIQIUIXH^HaHeGhGlGpGsH|?S?T@V@X@X@Z@]@^@`@b@c@e@g@h@i@k@l@n@p@q|@TCTFTISLSOSSRVRXQ]Q^T^W^Y^^^a^d^h^k^m^q|AaBaC`E`F`H`J`J`L_N_O_Q_S_T_U_W^X^Z^]^^^|AmBmDmEmFmHmJmKlLlNlOlQlSlTlUlWlXlYl[l^l',
  '化:A3A5A7@8?;><<><@;A:C8F7G6I5J4L3N1O0P.R.T|:F;I;J;M;O;R;T;V;X;[;^;`;c;e;g;i;l;n;p;r|l:l<l=k>i?hAhAfBeCcDbEaF_F^G]HZIYJXJVJUK|Q.S3S8S>SCSHSMSSSXS^ScShTmXp^qcqhqmpqlqg',
  '地:,K-K.K/K1K2J3J4J6J7J8I9I;I<H=H>H@GAGBGDG|77898<8=8@8A8D8F8H8J8L8O8P8S8T8W8X8[8^8`|+g,h.h/g0f2f3e4d5c7c7b8a:`;_<^=^?]@[AZBY|DNGOJNOLRKUJXI]H`GcFgEjDmEmHlKlOjRhUeVcT|X1Z3Z5Z7Z:Z<Z?ZAZCZFZHZJZMZOZQZTZVZXZ[Z^|JAMELJLNLRLVLZL`LdNhPlTlYl^lclglklojqgqb',
  '両:5575;5=5@5C4F4H4J3M3P3S3U3X3[2^2a2c2g2i2|3E3F4I4K4N4O4R4T4W4X4[4^4a5c5e5h5j5l5n5q|4G:G@FEFJFPEVD]DcChBnDoInOnTmZlalfjlgpcl|N6O7O:O<O>OAOBOEOFOIOKOMOOOROTOVOXOZO^O`|BRCTCVCXC[B^B`BbEcFbIbKaMaOaQ`T`V`X_Z_]^|^O^O_P_Q_S_T_T_U^V^W^X^Y^Z^[^]^^^_^`^a^b',
  '全:L,L.K1J3I6G8F;E<C?AA@C=E<G:I8J6L4N2O0Q.S|L0N2P3R5T7U8W:X<Z>^@_AaCcEdFfHhJjKlLnNqO|<O>O@OAOCOEOFNHNJNLNNMOMQMSMTMVLXLYL[L^M|LOMQMRMTMUMWMXMZM[M^M_MaMcMdMfMgMhMjMlMm|=^?^A^B^D^F^G^I^J^L^N^O^Q^S]T]V]W]X]Z]]]|3p6p8p<p>pAoDoGoJoMnOnSnUnXm[m_mbmemhmkm',
  '向:K1K3J3J5J6I7H8G9G;F<F<E=D?C@BAAAAB@D?E>F|2E3F3I3J3M3O3P3S3T3W4X4Z4^4_4b4c4f4h4i4l|3G9F?FEFJEODUC[BbBhAlBnHmMlSlXk_jdhjenbj|BPBPCQCRCSCTDUDVDWDXDXDYDZE[E]E^E^E_E`Eb|DQFQHQJPKPMPOOQOSOUOWOXOZO[PZSZTYVXXXZX]|F_G_H_I_J_K_L^N^O^O^Q^R^S^T^U^V^X^X^Y^[^',
  '安:N.O.O.O/O/O0O1O2O2O3O3O4O4O5O6O7O7O7O8O9|8:8;7<7<7<7=7>7?7@7A7A6A6B6C6D5E5E5F4F4G|9<<<?;B;E:H:K:N9Q9T9W8Z8^8b7d7h7j9i<g=e@|KAKEJHILGPFTDXA[@_AbFcJcMdQfUhXi]kamcpfs|]K]O[QZTXWXYV]T_SbPcOfLhJjHlFmCo@q=q;r7t|.T2T6T9T<TASDSGRKRORRQVQYQ^PaPePhPlPpPsQ',
  '曲:0C2E2G2J3L3N3P3S3U3X3Y3]4_4b4c4f4h5k5l5o|3F7E=DBDHCMBRBXA^AcAh@mAnFmLlQlVl]kbjhil|C3D6D9D<E?EAEDEGEJEMEOESEUEXE[E_FbFeFhFj|Y/Z3Z5Z8Z<Y>YAYDYGXJXMXPXSXVXYX]X`WcWfWi|4X7W:W<W@VBVFUHUKUNTQTTTWTYT^T`TcSfSiSlS|6l8l;l>lAlClFkHkJkNkPjSjUjXjZj^iaicifihi',
  '有:M.M0M3L5J7J:I<G?FAECCFAH@J>K<N:O8Q6S4T2V|.;2<5<8;<;@:C:G:J9O9R8U8Y8^7b7e7h7l7p7t7|EGFIFKFNFPFSFUFXFZF^F`FcFdFgFiFlFnFqFsFv|GIKHOHSGWF[F`FaJaNaRaVaZa_acagakao`s^tYq|GTHTJTJTLTMTOTOSQSSSTSUSVSXSXRZR[R^R^R`R|G`I`J`K`L_N_O_P_Q_S_T_U^V^X^X^Z^[^^^^^`^',
  '次:071818283939394:5:5;6;6<7<7<7<8=8=9>9>:?|,j.j.i/h/h0f1e2d2c3b3a4`4_5^6]7[7Z7Y8X9W|O/O1O3N4N6M7L8K:J<J=I>H@GAFBFDEECFBHAI@J|ICKCNCOBRBTAVAXAZ@^@_?b>d>f=h>gAfBdDcFbG|QJQMQOQQPTOVOXNZM]L_JaJcHeGgFhDjBl@m>n<o|QQSSTTVVWXXYZ[]]^^_`abccdeegghhijkllmmon',
  '死:345484;4=3A3C3F3I3K3N2Q2T2V1Y1]1_0c0e0h0|<;<<<><?<A;A:C:D9F8F7H7I6J5K4L3N2O1O0P/Q|>CACEBIAKBJFJIHLFOESCVAY?^=a;c8f6i3l0m-p|7O8O9O9O:P:P;Q<Q<R<S<S=T=T>T>T>U?V?V@W@X|lAlCkDjEiFhFhGgHfIeJcJcJbKaL_M^M^N[OZOYO|U:V>VBVFVKVOVTVXV^VbVfWkXn^pbpgpkponqjqe',
  '京:L+M+M,N-N-N.N.N/N0N0N1N2N3N3N3N4N5N6N6N7|/;3;6;9;<:@9C9F8J8M7P7T7W7Z7^6b6e6h5l5o6|;E<E<F<F<H=I=J=J=K>L>N>O>O>P?Q?R?T?T?U@V|=F@FBEEEGDJDMCOCRBTBWBYA]A_AaCaF`H_J^M^O|@TATCTETFSHSJSKSMSORPRRRTRUQVQXQYQ[P^P_P|OXOYO[O^O_OaOcOeOgOhOjOlOmOoOqNrLqKqJpIn|<_<`<b<c;c;d:e9f8g8h7h7i6j5j4k3l3l2m1n1n|b`c`cadbdbecfcgdhehfhfigihjhkikjlkllllmm',
  '夜:M*N+N,O,O-O.O.O.O/O/O0O1O2O2O3O3O3O4O5O6|386989<8>8A8E7G7J7N7P7T6V6Y6^5`5c5g4i4l5|>@>A>C=E<F<H;J:K9M8N7O6Q5S4T3U2W1X/Y.[-]|9P:R:T:U:X:Y:[:^:_:b:c:e:g:i:k:l:n:q:r:t|T<T>T?TASARBRDQEPFOGOHNJNJMKLLKNJOIOHPGQ|UBYB^AbAf@fDdGcJ`N^R[UYXW[T_QbOdKgHiElAm|QJQJRKRKSKSLTLTLTMTMTMUNUNVOVOVOWOWOWPWP|GVJWLXNYPZR]T^V_XaZc^d_fbhchejhljmlnnoqp',
  '妹:8284877:7=7A7C6F6J5L4O4R3U4X7X:Z<]?^AaBc|C?CACDBGAJALAO@Q?T=W<Y;]:_8a7c5f3h1j/l-m|*J,J.J/J1J3J4J6I7I9H;H<G>G@GAFCFEFFFHEJE|M>N?O?Q>R>T>U>V>X=X=Z=]=^<_<a<b<c<d<f<h<|FLIMJMMLOLQLSKUKWKYK[J^J`JcJdJgJiJkJmJoJ|X-Y0Y4Y7Y;Y?YBYFYJYNYQYUYXY]YaYdYhYlYpYs|XLWNVPURTTTURWQXPZO]N^L`JbJcHeFgEhCiAj@l|ZL[N]O^Q_S`TaVcXcXeZf]g^h`iakcldmeogqhrh',
  '姉:93:6998<8@7C7F6J5M4P3S2V3X7Y:Z<^?_AbCdFg|CBDECGCJBLAOAQ@T?V=X<Z;^:_8b7c5e3h1h.j-l|*J,K.K/J0J2J3J5I7I8H9H;G<G>G@FAFBFDFFEGE|[-].].].^.^/^0^1^1^2^3^3^3^4^5^5^6^7^7^7|F:I;K;N:P:S:U:X9Z9^9`8b8d8g7i7l7n7q7s7v7|NHOIOJOLOMOOOOOQOROTOUOVOXOXOZO[O^O_O`Ob|PJSIVIYH^HaGdGhFkFnFoIpLoOoSoVoYo^nalaj^|^>^A^C^F^I^K^O^Q^T^W^Y^]^_^c^e^h^k^m^p^s',
  '店:Q+Q,R,R-R.S.S.S/S0S0S1S2S3S3S3S4S5S5S6S7|78:9<9@8B8F8H8J7N7P7T7V7X7]6_6c6e5h5k5m6|:9;<;?;B;E;H:J:N:P9T8V8X7]7_6b4e3h2j0l.n|R=S?S@SASCSESFSHSJSKSMSOSPSRSTSUSWSXSZS]|TLULVLWKXKYKZK]K^K_J`JaJcJcJdJfJgJhJiJjJ|B^C_D`DbEcEcEeEfFhFhFjFkFlFmFnFpFqFrGsGt|E_G_J^M^P^S^V^X][]_]b[e[h[j^iaichfhiglfo|HrJqKqMqOqPqRqTqUqVqXqYq[q^p_papcpdpfpho',
  '明:07181;1<1>1A1B1E1F1H1J1L1O1P1R1T1V1X1Z1]|295878;7=7@7C7F7F;F=FAFCFFFIFKFOFQFTFWFZ|2I3I4I5I6H7H7H8H:H;H<H<H=H?G@GAGAGBGDGEG|2Y3X3X5X6X7X7X8X9X;X<X<X=X>X@XAXAXBXCXDW|R/S3S7S:S=SASERIRLRPQTQWP[O_OcMfKiIlFoDq|T1X0^/c.h.l1l6l;l@lElJlOlTlYl_ldlilniqeo|TBTBVBWAXAYAZA]A^A_A`AaAcAcAeAfAgAh@i@k@|SRTRUQWQXQXQZQ[Q^Q^Q`QaQcPcPdPfPgPhPiPkP',
  '東:<7=7@7A7C7F7G7J6K6N6O5R5T5U5X4Y4]4^4a4c4|8A9B:C:E:F;G;I;J<K<L<N<O<P<Q=S=T>U>V>X?Y|;B>BAAEAHALAO@S@V?Z?^>b>e>fAeEdIcLcObS`V|<L?LALBKEKFKIKJJLJOJPJSJTJVJXJZI^I_IaIcI|@WAWCWEVFVHVJVKVMUOUPURUTUUUWTXTZT]T^T`T|L,N/O3O7O;O?OBOFOJONNRNVNYN^NbNfNjNmNqNv|MWLXKZJ]I^G`FbEcCdAeAg?h=i<j:l8l7m5o3p2q|OWQXSZT[V^X_X`Zb]c_daecfdhfhhiikklllomqn',
  '歩:O+O,P-Q.Q/Q0Q2Q3Q4Q5Q7Q7Q9Q:Q<Q<Q=Q?Q@QA|R6S6T6T6V6W5X5X5Z5[5]4^4_4`4a4b3c3d3e3f3|<4=5>5>6>7>7>8>9>:?;?<?<?=?>???@?A?A?B?C|1E4E7E;E>DADDCGCJCNBQBTAXAZA^AbAeAh@l@o@|PEQFQHQIQJQLQNQOQQQSQTQVQXQYQ[P]O]N[MZKX|BLBMANAOAP@Q?R>S=S<T<T;U:V9W8X7X7X6Y5Z4[|cHcHdHeIfIfJgJhJhJiKjKjLkMlMlNlOmOmOnPoQ|cPbS`U^X]ZZ]X_UaTcQeOgLhJjGlEmBn@p<q:r7s',
  '画:75:6<6?6A5D5F5I4K4N4P3S3U3X3Y3]3_2b2d2g3|<B<D=F=G=I=J>K>M>O>P?R?T?U?W?X@Z@[@^@_@a|=DADDCHBKBOARAUAXA]AaAcCcFbJbMaPaT`W_Z^^|N6O7O:O<O=O@OAODOFOHOJOLONOOOROTOVOXOZO]|@PAPCPEOFOHOJOKOMOOOPORNTNUNWNXNZN]M^M`M|A_B_D^F^G^H^J^K^M^O^O^Q^S]T]V]X]X]Z]]]^]|1H3M3R2W2[2a2f2k6l;l@lEkJkOkTjXj^jcihili|oApBpEpGpJpKpNpPoSoUoWoYo]n_nancnfnhnjml',
  '直:7999<9?9A9D8F8I8L7O7Q7T7V7X7]7_7b7d6g6i7|O-O.O.P/P0P2P3P3P5P6P7P7P9P:P;P<P=P>P@PA|AAACAEAFAIAJAMAOAQASAUAWAYA[A^A`AcAdAgAh|CCFBJBMBPATAWAZA^AaCaFaJaNaQaTaXa[a_ac`g|CNDMFMGMIMJMKMMLOLPLQLSLTLVLWKXKZK]K^K_K|CXDXFXGXIXJXKXMXOXPXQWSWTWVWXWXWZW]W^V`V|CeEeFeGeIeJeKeMdOdPdQdSdTdVdXdXcZc]c^c_c|3K3P3V3[3a3f3l3q7q<qAqFpLoQoVo[obngnlnqo',
  '知:;/<1<2;3;5:6:7988:8;7<7=6?6@5A4B3C3E2F1F|:>;><>=>>=?=@=A=B=C<D<E<F<G<H<I<J<K<L<M<|,Q.Q0R2Q3Q5Q7Q9P;P<P>OAOBODOFOHOJOKNMOOO|A@BBAFAHAKANAP@T@V?X=[<^;a:c8f6h4j2l0m.o|BXCXDYEZF[F[G]G^H^I_J`JaJbKbLcLcMdMeNfOg|SGTHTJTJULUNUOUPVRVSVTVVVWWXWZW]W^W_XaXb|UHXHZH^G`GcFeFhFjFlFoFpHoJoMnOnRmTmWlYl]|X`X_Z_[_]_^___`^b^c^c^e^f^g^h^i^j^l^l^m^',
  '長:>.?0@2@3@5@7@8@:@<@>@@@A@C@E@F@I@J@L@N@O|A/B/D/F/G.H.J.K.M.N.O.Q-R-T-U,V,X,Y,[,],|A;B:D:E:F:H9I9J9L9M9O8P8Q8S8T7V7W7X7Z7[7|AEBEDEFEFEHEJDJDLDNDOCPCRCTCTBVBXBYBZB]B|+R.S3S6R9R=QAPEPHOKOOOSOVNZN^McMfLiLmLqL|<T=V=Y=]=_<c<e<h<k<m<p=r@rBqDoFmIlKkNiPh|cOcPbQbRaSaT`T_T_U^U^V^W]W[XZXZXYYXZXZX[|HUKVMWOXRZT]V^X_Za]c_dafcheihkillmnoqpsq',
  '南:89;:=:@9B9E9G8I8K8N8P7S7U7X7Z7]7_7b7d7g7|M+N,O.O/O0O2O3O4O6O7O9O:O<O=O?O@OAOCOEOF|3H4J4K4N4P5R5T5V5X5[5^5`5c5d5g5h5k5m5o6q|5J;I@HFGKGQFWF^FcEhDmFmLmRmXm^mdmjmojreo|AJBKCKCLCLDMDMENENFOFOFOFOFPFPGQGQGRHSHS|XHXHXIXJXJXJXKXKXLWMWMWNWOVOVOUOUPUQTQTR|?UAUBUDUFUGUJUKTMTOTPTRTTTUTWTYT[T^T_SaT|=`?aAaCaEaGaI`J`M`O`P`R_T_V_X_Z_]^^^a^c^|OUOWOXOZO[O^O_OaObOcOeOgOhOiOkOlOmOoOqOr',
  '室:M)N*N*O+O,O-O.O.O.O/O0O0O1O2O3O3O3O4O5O6|373738392:2;2<2<2=1>1?1@1A0A0B0C0D/E/F/F|4878;8?7B7F7J7M7P7T6X6[6`5c5g5k5n5q7n:k<|=B?CACCCEBFBHBJBKBMAOAQASATAVAXAYA[A^A_A|KDJFJIHJFMEOCQASATETGSJSLROQQPTPVOXO[O^N|XIYIZJZJ[J]J^K^L^L^M_M`N`OaOaObPbQcQcRcS|<c>c@cAcDcFcGcJcKcMcOcQbSbUbWbYa[a^a`aba|MVNWOXOZO[O^O_O`ObOcOdOfOhOhOjOlOlOnOpOq|3s5s8s<s?sArErHrJrNqQqTqWqZq^qaqdqhqkqmq',
  '思:728394:6:7:9:;;<;>;?;A<B<D<F<G<I<J<K<M<O|:3=3A3E2I2L1P1T1X0]0`0d0g3f6f:e=eAdEcIcL|N3O3O4O6O7O8O9O;O<O=O>O@OAOBOCOEOFOGOHOJ|<@>?@?B?D?F>H>J>L>O>P=S=T=W=X<[<^<`<b<d<|=L@LALCKFKGKIKJKMJOJPJSJTJVJXJZJ]J_JaJcJ|5]5^5^5_5`5a4b4c4c4d4e3f3g3h3h3i3j3k2k2l|>W@ZA^CaEcGfJhLjOlRlTnXo[o_pcpfpholnkkih|OUPUPVPVQWQWQXRXRXRXSYSYTZTZTZTZUZUYUYUX|hThThUiUjVjVkWkWlXlXlXmYmZnZn[o]o]o^p^p^',
  '活:4152526263737373838494:5:5;5;6<6<7<7<7<8|.H/H0H1H1I2I3I3J3J4J4J5J6K6K7L7L7M8M8N9N|/l0l2l3k3j4i4h5h6g6e7d7c7c8b8`9_:^:^;[;Z|c.c0b2`3^3]3Z4Y5X6V7T7S7Q7O8N9L9J:I:G;F;|AJCJFJHJJJMJOJRJTIWIYI]H`HcHeHhHjGlGoGqH|W8X:X<X=X?XAXBXDXFXGXIXJXMXOXPXRXTXUXWXX|IYJZJ[J^J_J`JbJcJdJeKgKhKiKkKlKmKoLpLqLr|JZMZOZSZUYXY[Y^YaXdXgXiXlYk^j`jciehhhkhm|MpOpOpQpSpTpUpWpXoYo[o^o^o`obocodofnhnhn',
  '海:3.3.4.4/5/5/60607171727282839393:3:4:4;5|.C.C/C0C0C1D1D2D3E3E3E3F4F5F5F6F6G7G7G7H|.l.m/m0l1l2k2j3i3h3h3g4e5d5c6c6b7a7`7_7^|N+N-N.M/L0L2K3J3J5I6I7H8G9F:F<E<D=C?B@AA|L6N6O6Q6S6T6U5W5X5Z4]4^4_3a3c3d3f3g2h2j2|J@KDJHJLHPGTFXD]BaFcJcNcRdVeZf_gchhjklon|LAPAUAY@^?c?h>iBhFhJhOgTfXe^cbcgbk`o^rYo|XCXEXFXHXJXKWMWOVPVRUTUUTWTXTZT]S^S`RbRc|<S>SASESGSJRMRPRTQVQYQ^Q`PcPgPiPlOpOrOvP',
  '点:N+O,O.O/O1O3O4O5O7O8O:O<O=O?OAOAOCOEOFOH|P;Q:R:T:T:U:V9W9X9X9Y9Z8[8]8^8_8`7a7b7c8|<J=K=L>M>O?O?P?Q?S@T@T@UAWAXAXAZA[A]A^A_|?LAKDJFJJJLJOIRITHWHYG^G`GcGdJcLcOcQbTaW|A[D[F[G[I[JZLZNZOZQYSYTYVYXXYX[X^X_XaXcX|5h5h5i5j4k4l4l3l3m3n3o2p2q1q1q0r0s/t.t.u|CgDhDhDhEiEjEjFkFlFlFlFmFnFoFpGpGqGqGrGs|UeUfVgVhVhWhWiXjXjXkXlXlXmXmYnYoYpYqZqZq|gdheheifigjhkhkhliljlkmlmlnmnnooopoppqpq',
  '科:E.D.D0C1A2A3@3?4>4<5<6;797877869594:3:2;|+D-E.E0E2E3D5D7D8D:C<C=C?BABBBDBFAGAIAJA|?7@:@=@@@C@F@I@L@O@R@U@X@[@_@c@e@h@l@o@q|@E?F>H=J<K<N;O:Q8S7T7V5X4Y3[2^1^/`.b-c+e|AIBICICJDJDJEJEKFKFLFLGMGMHNHNIOIOIOJPJP|T4T4T4T4U5U5V6V6W6W7X7X7X7X8Y8Y9Z9Z:Z:Z;|PDQDQERESESFTFTFTFUFUFVGVGWGWHXHXIXIXJXJ|HWJXLXOWQWTWVVXVZU^U`UcTeTgTiTlTnSqSrSuS|c-e0e4e7e<e?eCeFeJeNeReUeYe^ebeeeieleqet',
  '茶:184978;8>8A7D7G7J7N7P7T6W6Z6^6a5d5h5k5m6|A/A/A0A1B2B3B3B4B6B7B7C8C9C:C;C<C<C=D>D?|Z,Z-Z.Z/Z0Y1Y2Y3Y4X5X6X7X7X9X:X;X<W<W>W?|M?LAKCJEIFHHFJELCNBOAP?R=T<U:V7X6X4Z3[0]|MAOCQDSFTGVHXJYJ]L^M`ObOcQeRgTiTkVlWoXqX|?ZAZB[DZFZGZIZJYMYOYPYRXTXUXWXXX[X^X_XaX|MOOPOROTOVOXOYO]O^O`OcOdOfOhOjOlOnOpOqOt|BdBeAfAgAhAh@i?j?k>k=l<l<m<m;n:o9o8p7q7q|Zd[d]e^e^f_g`g`hahbicicjckdldlelfmfngogp',
  '首:?1@1@1A2A2A3A3B3B3C4C4D5D6E6E7E7F7F8F8F9|].].]/]/]0[1[2Z3Z3Z4Y4Y5X6X7X7W7W8V9V:U:|/@3A6@9@<@@?C?F>J>M=P=T<X<[<_<c<f<i;l;p<|N@N@NANAMBMCMCMDLELEKFKFKFJGJHJHJIIJIJHJ|@KAMAOAQASATAWAXAZA^A_AaAcAeAgAiAkAmAoAq|ALELHKKKOJSJVJYJ^J`L`O`S`V`Z`^`b`e`i`l`p|AWCWEWFWGWIVJVLVNVOVPVRUTUUUVUXUYU[U^T_T|AcCcEcFcGcIcJcLcNbObPbRbTbUaVaXaYa[a^a^a|AoCoEoFoGnInJnLnNnOnPnRmTmTmVmXmYm[m]l^l',
  '欠:D.D0C2C3B5A7A8A:@<?==?<A<B;C:E8F7H7I5J4K|A?C?F?H?J>N>P=S<U<X<Z<^;`;c:e<d=c@aA_D]F|LHMJLMKOJRJTHWGYF]D^BaAc?e=g;h9k7l5m3o1q|MSNTOVQXSXTZV]X^Y`[b^c_eafchdigkhljmlnno',
  '由:3H3J4L5N5P5S5T6W6X6[6^7`7c7e7g7i7k7m7p7q|5J:J?IDHIHNGSGXF^FcFhFlGlLkQkVj[iahfhkfp|M-O0O3O7O:O=OAODOGOJONOQOTOXO]O`OcOgOjOm|7Z9Z<Z?YAYDYFYJXLXOXQXTXVXYX]X_XbXdXgWjW|8o;o=o@nAnDnFnInKmNmOmRmTmWmYl]l_lalclfl',
  '民:4172:2=2A1C1F0J0L/O/S/U.X.]._.b/b3a6`8^<|7@9@<@=?@?B?E?F>I>K>M=O=R=T<V<X<[<^<`<c<|5265696=6A6F6J6N6R6V6Z6_6c6h6l7n;l=iAgDc|9P<O>OAOCOFOHNJNMNOMRMTLWLYL^K`KcJeJhJjJ|N@OCPFQJRNSQTTUXW[X_[c^e`hcjflinlqpqqnqk',
  '付:A.A0A3@4?7>8=;<<;?:A8B7E6F5H3J3L1N/O.Q-S|:D;F<H<J<M;O;R;T;V;X;[;^;a;c;e;h;j;l;o;q|DEFFIFKENEPDSDUDXCZC^B`BcBeAhAjAlAoAqAtA|`-b0b4b8b<bAbEbHbLbPbTbXb^babebibmaq^qYn|KQLQLRMRNSNTOTOTOUOUPVPWQXQXRXRYSZSZS[S]',
  '以:395:5<6=6@6A6C7F7G7I7K7M7O7Q8S8T8W9X9Z9]|.c0c2c3c4b5a7`7_9^:^;]<[=Z?Y@XAXBWCVETFT|F5G6G7H7I9J:J;J<K<L>L?M@NANBOCODOFOFOGPI|h3h7h:g=fAdDcGbJ`M^P]SZUXXV[T^RaOcMfJhHj|^T_UaVbWcXdXeZf[h]h^i_j`lalbmcndofpgqhqi',
  '失:A5A7@7@9?:>;=<==<><?;A:A9B8C7D7E6F5G4H3I|=A?BABCAFAGAIAKAMAOAQ@T@U@X@Y?[?^?`?c?d?|3T5T8T<T>TASDSGRJRMQPQSQVPYP]P`OcOfOiOlO|O.O2O6O:O>OBNFMJLOKSJWHZF_DcAf>i;l7n4p1r|ORPTRUTWUXW[X^Z_]a^c`dbfchejglhljnlpnqqq',
  '必:C6D7D7D8E8E9E:F;F;F<F<F<G=G=H>I>I>J=J=J<|]7[:Z=XAXEVHTKSNPQOTMXJZH^FaCcAf=h;j7l5n|<F=J?NAQBTDWFZH^JaMcPfShViZj^kblflijhggd|1M1N1O0O0P0R0S0T0T0U/V/W/X/Y.Z.[.].^.^.`|hGiHjHkIlJlJlKmLmLnMoNoOpOpPqQqRqSqTqTrU',
  '未:;<=<?<A<C;F;G;J:L:N:P9R9T9V9X8Z8^8`8b7d8|0L3M7M:L=LAKCKFJJJMJPJTJWIZI^IbHeHhHlHoH|N+O.O3O7O:O>OBOFOJONOROUOYO^ObOfOjOnOqOv|MJLMJOIQHSFTEWCXAZ@]>^<`:b8c7e5f3h1i.j-l|PKRMTOUPWRXTZT]V^X_Ya[c^e_g`hbjclemfohqh',
  '末:1<4<7<:<=<A<D;G;J:N:Q:T9W9Z9^8b8e8h8l8o8|8M;M=M@MBLDLFLIKKKNKPJSJUJXJYJ]J_JbJdJgJ|M+O.O3O6O:O>OAOFOJOMOQOUOYO^ObOfOiOmOqOv|NKMNLPJRITGVFXEYB[A^?_=a<c:d7f6h3i2j/l.l|PMQOSPTRVTXTYVZX]Y^[`^b^c`ebgchejflhmioj',
  '夏:315181;1>0A0D0F0J/L/O/R.U.X.[.^.b.d.h.j.|L2L2L3L3L3L4L4L5K5K6K6J7J7J7J7J7J8I8I9H9|?;@<A<A>A@AAABACAEAFAGAIAJAKAMANAOAQARAT|A<D<F<J;L;O:R:T:W9Z9^9_;`=`A`C`F`I`K`O`Q|ACCBEBFBGBIBJBLANAOAPARATAUAWAXAYA[A^A_@|AJCJEIFIGIIIJILIMHOHPHRHTHTHVGXGYG[G]G^G|AQCQEQFQGPIPJPLPMPOPPOROTOTOVOXOYOZO]O^O|ISITHVGXFXFYD[C]B^A_@`?b=c<c;d9e8f7g5h4h|JXMXQXTWXVYXW]U_RbOdMfJhGjDlAn=p:q7r3s0t|D`F`HaJcLcOdPfSgThWiXj[l^l`mbodpfqhqkrms',
  '家:M+N+N,O-O-O.O.O.O/O/O0O1O1O2O3O3O3O3O4O5|8586878788897:7:7;7<7<7=7>7?7@6@6A6A5B5C|98<8?7B7E7H7J6N6P5T5V5Y4^4`4c3f3i4i7g9d;|=C?DADADCCECFCHBJBKBMBNAOAQASATAVAXAYAZA|LELFKGJHJIIJHKFLFMENCOBOAO@P>Q=R<R;S9T7T|JJKLMOOPOSPUQXRZR^R`RcReRhQjPlOoOqLqJqHp|JPJRJSITHTGUFVEWDXCXBYAZ@[>[=]<^;^:^8_7_|MXMZL[K^J_I`GaFcEcCdBeAf?g=h<h:i9j7k6l4l|cGcIbJaJ`K_L^M^M]N[OZOYPXPXQWRVRTSTSSTRT|SVTWUXWYXZY][^]^^``aacccddefgghhiikjlknk',
  '紙:717373656758493;3<2=1?0A/A/C0D2E3E4F6F7G|A8A;?==@<B:E8G7J5L3O2Q/S/U2V4T7T:S=R@QBP|@JAJAKAKALAMBMBNCNCODODODPEPEQERFRFSFTFT|9U:V:X:Y:[:^:_:a:b:c:e:g:h:j:l:m:n:p:q:s|1^2_2`2a1b1c1c1d0e0f/g/h.h.i.j.k-l-l,m,m|A[B]B]B^C^C^C_D_D`D`DaEbEbEcEcFcFdFdFeFf|e.d0c1c2a3`3^4^5[5Z6X7X7V8U8T9S:Q;P;O<M<|K<M@MCMFMJMNMQMTMXM]M`McMgMjMnPlSjVhXf[c|OLQLSLTLVLXKYK[J^J_JaJcJdJfIhIiIkHlHnHpH|Z9]<]@^C^G^J_N`QaUcXc]e`gcifkimlpnsotlth',
  '記:7.7.8.8.9/9/:0:0;0;1<1<2<2<3<3=3=3=4>5>5|->.>0>1>3>4>6=7=8=:=;=<<><?<A<B<C<E<F<H<|3I4I5I6I7I8I9I:I;I<H<H=H>H?H@GAGAGCGDGEG|4T5T6T7T7T8T9S:S<S<S=S>S?R@RARARBRCQDQFQ|3_3_3`3a3b4c4d4e4f4g4h4h5i5j5k5l5l5m6n6p|4`6_7_9_;^<^>^@^A^C^E^F^F_FaFcEdEfDhDiCk|6m7m7m8m9m:m;m<m<l=l>l?l@lAlAlAlBlClDlEl|N8P8S8U8X8Z7]7_7b7d7g6i6k7k:j<i?iAhChFhH|OKPKRKSKTKVKWKXJYJ[J^J^J`JaJcJcJeIgIhIiI|PLQOQSQWQZQ^QbQfQiSlUnYn^nandnhnlmolpipf',
  '通:E/G0J0L0O/Q/S.U.X.Z.^.`-c-b/_1^3[3Y5X7U8|N6O7O7O7P7P7Q7Q7R8R8S8S9T9T9T:U:U:U;V;V<|F>F@FAFCFFFGFIFKFMFOFPFSFTFVFXFZF]F_FaFc|G?K?O>S>W=[<_<c<g>gAgFgJgMgQgUgYg^gbddab|GJIJJJLJNJOJPIRITIUIWHXHYH[H^H_GaGcGcGeG|GUIUJTLTNTOTPTRTTTUTWTXTYS[S^S_SaScSdReR|T?UAUCUEUFUIUJULUNUPURUTUVUXUYU]U^U`UbUd|.2/2020313132333333434445555666677777777|+M.N0L3K5J7H8J7M6O4R4T6W8X:Z:^7_5a3c0d.f|+h.h2h5h9h<h@hCiFjJkNlQmTnXo[p_pcqgqjqmp',
  '高:M,N,N-N-O.O.O.O.O/O/O0O0O1O1O2O2O3O3O3O3|5777;7=7@7C7F6H6K5N5P5T4V4X4]3_3b3e3h3j3|@?A?A@AAAAABACBDBEBFBFBGBHCICJCJCKCLCMDM|B@D@F@H?J?L>O>P>R=T=V=X=Z<^<^>^@^B]D[FZH|DKFKFKHKJJJJLJMJOJOJQJRJTJUJVJXIXIZI[I^I|3T4U5W5X5Y6[6^6_6a7c7d7f7h7i7j7l7m7o8q8r|6W;V@VDUIUNTSTXT]SbRgRlRmVlZl`kejjhnfqbo|E^E^F_F`FaFbFcFcFdFeFeFfGgGhGhGiGjGkHlHl|F_H_J^K^M^O^P^R^T]U]W]X]Y^Z^Z`YbYcXeXgXh|HkIkJkKkLkMjNjOjOjPjQjRjSjTjTiUiViWiXiXi',
  '強:1333436383:3<2=2@1A0C0F0F1F3F5E7D8D;C<B>|1A3A3A4A5A6A7A8A9A:@<@<@=@>@??A?A?B?C?E?|2A2E1I/L1O4N8M<MALAPATAX@]?`>d<h<l:o7p4l|Z-Y/X2W4T6S8Q:O<M>O@R?T?W>Z=^=`<c<f<h;l;|e3f3g4g4h5h6i6i7j7k8l8l9l:l;m<n<n<o=o>o?|JMJMKNKOKOLPLQLRLSLTMTMUMVMWMXNYNZN[N]N^|LNOMQMTLULXKZK^K`JcJeJgJiJlJnJoLnOmQlTlU|O[O[QZSZTZVYXYYY[Y^X^X`XbXcXeXgXhXjWlWlW|YA[B[E[F[I[K[M[O[Q[T[V[X[Z[^[_[b[d[f[h[j|HnJoKoNnOnRmTmUlXlYl[l^k`kbjdjfihhjhlhnh|kblblclcmdmenfogohphphqiqjqkqlrlrmrnsosq',
  '教:/;0;2<3;4;5;7;7;9:::<:<:>9?9A9A9C9D8F9F9|;-<.</<0<2<3<4<6<7<8<9<;<<<=<><@<A<B<C<E|,G.G/G1G3G5G7F8F:F<F>F@EAECEEDGDIDJDLDOD|L3K6J8H;G<F?DABCAF?G<J;K9N7O5Q3S1U/W-X+Z|;O<O=O?O@OAOCODNFNGNHNHOGPFRESDTCTBUAW@X|=X>Z?[@^A_AaAcBdBfBhBiAkAlAn@p?q>q<q;p:o|2c3d5d6c7c9c:c<b<a>a@`A`B_C^E^F^G]I]J[KZ|].]1]3[4Z6Y7Y:X<X=W?VAUBTDTFRGQIPJOLNNMO|XCXCZC[C^C^C`BaBcBcAeAfAhAhAjAkAl@m@o@p@|fFfIfLeOdQcTbVaX_[^^]aZcXeWgTiSkPlOnLpJq|ROTPURWTXVYX[Y^[_^a`cbdcfehhhikkllnnporq',
  '理:,9-9.9/91929384868788797;7<7=7>7@7A7A7C7|7;9<9?9A9C9E9G9I9K9M9O9Q9T9U9X9Y9]9^9a9c|.M0M1M2M3M4M5M6L7L8L9K:K;K<J=J>J?JAJAJBJ|-h.h/h0h1h3g3f5f6e7d8d9c:c<c<b>a?a@`A_B_|H1I3J4J6J7J9J;J<K=K?KAKBLDLFLGLILJLLMNMO|J3N3Q2T2X1]1`0c/g/j.n.p1p5o8o<n?nBmFlJlM|L@N?O?Q?S?T>W>X>Z>]>^=`=b=c=e=g<h<j<l<m<|NMOMPMRMTMULWLXLYL[L^L_KaKcKdKeKgKhJjJlJ|Z3[6[8[<[?[A[E[G[J[M[P[S[V[X[][`[c[f[h[l|M[O]P]R]T[U[V[X[Y[[Z^Z_ZaZcYdYeYgXhXjXlX|CnFoHoJnNnPmSmUmXlZl^l`lclelhlkkmkpkrkul',
  '組::.;/:19283756758493;2<1=/?/A1A3B4C6D7E9F|D6D8B;A=?@<B;D9F7I5J3M1O/R2R4R7Q:P=O@OBN|AHAIBJBJCJCJCKDLDLEMEMENFOFOFOFPFPFQFRFR|;S<T<V<X<Y<[<^<_<a<c<d<e<g<h<j<l<m<o<q<r|3]3^3^3_2`2a2a1b1c0c0d/e/f/f.g.h.h.i-j-k|CZCZC[D]D]E^E^E_E`F`FaFbFcFcFdFdFeGfGgGh|O4P7P9P<P?PBPFPHPKPNPQPTPWPZP^PaPcPgPiPl|Q6U5X4^4b3f3i5i8i<iAiEiIiMiQiUiXi^ibifij|QGRGTGTGVFWFXFYFZF]F^F_F`FbFcFcFeFfFhFhF|QXSXTXTXVXWWXWYWZW]W^W_W`WaWcVcVeVfVgVhV|FmImKmNmPmRmTmWlYl]l_lbldlglilllnlqlslvl',
  '船:=.=.>.=/=0=0=1=2<2<3<3<4<4<5<6;6;7:7:7:8|2;3=3@3C3F3I3L3O3R3T3X3Z3^2a1d1g/j.l.o,q|4<8;<:A:E9F<FAFEFIFMFQFUFYF^FcFgFkFoDqAo|;C<C<C<D<D<D<E<E<E<F<F=F=F=F=G=G=G=H=H>H|<Q<R<S<T<U<V<W<X<Y<Z<]<^<^<`<a<c<c<d<f<g|*P,R.Q/Q1P3P4O6O7O9O<N=N?MAMBLDLFKGKIJJJ|X7X7X9X:W<W<V>U?UATATBTDSESFRGQHPJPJOKOM|^3`3b4c6c7e8f:g;h<h>i@jAkBlDmEnFoHqIrJsJ|QWRXSXSZS[S^T^T_TaTbTcTdTfTgThUiUjUlUlUm|SXUXXWZW]W_VbVdVgViUkUmVmXm[l^l`lckejgji|VlXkXkYk[k]k^k^k`kakbkckdkekgjhjhjijkjlj',
  '週:H1I3J6J9J<J>JAJDJGJJJMIOIRIUHXGZF^FaDcCf|J2O1T0X0^/c.h.k2k7k<kAkFkJkOkTkYk_kdhgdc|O<Q<R<S<T<U<V<W<X<Y<Z<[<]<^;_;`;a;b;c;d;|X4Y5Y6Y7Y7Y8Y9Y:Y<Y<Y=Y>Y?Y@YAYAYBYCYDYE|OGOGQGRGTGTFVFWFXFYFZF]F^F_F`FbFcEdEeEgE|POQOQORPRQRRRSRSRTRTSUSVSWSXSXSXSYSZT[T]|SOTOUOVOXOXOZN]N^N_N`MbMcOcOcQcRbTbTaVaX|TZUYUYVYWYXYXYYYZY[Y[X]X^X^X_X`XaXbXbXcX|32324343535363637474757585869697:7:7:7;8|-O/P3O4O7M9L<L;O9Q7S7U7X9Z;]:_8a6c4d2f0h|.j1i4i7i<i?jBkFlIlMlPmTnWnZo^pcqfqiqlqqq',
  '雪:;1=1@1A0D0F0H0J/M/O/Q.S.U.X.Y.]._.a.c.f.|2;2<2<2=2>2?1?1@1A1A1B1C0D0D0E0F/F/G/H/I|3=6<:<=<A<E;H:L:O:T9W9[8_8c7g7j7n7q9o<l>|N2O3O4O6O7O9O;O<O=O?OAOBOCOEOFOHOJOKOLON|=B=B>B>B?C@C@CACACADADBDCDCDDEDEEEEEFFFF|:I;I<I<J<J=J=J>J>J?J@J@JAKAKAKBLBLCLCMDM|Y>Y>Z>Z?[?[?]?^@^@^@^@_A_A`A`AaAaAbAbAcB|XGYGYGZG[G[H]H]H^H^I^I_I_I`J`JaJaJbJbJcK|:U>VAVEUIULTOTSTWTZS^ScSfTgWfZf^ebdfdicl|;b<c?cAcCcFcHbJbLbOaPaSaTaW`Y`[`^`a`c_e_|9p<q=q@qBqEqGpJpLpNoPoSoUoXnZn]n_mbmdmgm',
  '鳥:K+K,J,J-J.J.I.I/H/H0G1F1F2F2E3E3D3C3B4B4|=5>7>9>;><>?>A>C>E>F>I>J>M>O>P>S>T>V>X>Z|@7B7E7F6I6K5N5P4S4U3W3Y3[5[7[:Z<Y?YAXCXF|@?A?B?D?E>F>H>I>J=K=M=O=O<Q<S<T<U<V<X<Y<|?HAGBGCGEGFFGFHFJFJFLFMFOFOEQESETEUEVDXD|@PAPDOFOHOJOLONOPORNTNVNXMZM^L_LbLcKfKhK|?ZCYGYKXOXTXXW^VbVfUkUmXm]lakeiihmeqar^p|3e3f3g3h3h3i3j3k3k3l3l3m3n3o3p3q3q3r2r2s|>c?d?d@e@eAfAfAgAgAhBhBhBiCiCjCjCkDlDlDl|JaJaKbKbLcLcLcMcMcNdNdNeOeOfOfOgOgOhOhPh|V^V^W_W_X`X`XaXaYbYbZcZcZc[c[d[d]e]e]f]g',
  '黒::1;3;3<5<6<7<8<:<;<<<>=?=A=A=C>D>F>F>H>J|<3?3C2F2J1M1P0T0W0[/_/c/f/h3g6f9e<d@cCcF|><@<B<D<F<H<J<L<N;O;R;T;V;X:Y:]:^:a:c9d9|?FAFCFEFFFHFJFLENEOEQESDTDWDXDZD]C^C`CcC|N3O4O6O8O:O<O>OAOCOEOGOIOKOMOOOROTOVOXOZ|>Q@QAQDQFQGQIQKPMPOPQPSOTOVOXOZO]O^OaOcO|3]6^9^<^?]B]E]H]J[N[P[TZWZYZ^Z`ZcZfZiZlZ|7g7h6h6h6i5j5k4l4l3l3m3n3o2o2p1q1q0q/r/r|EeEeFfFgFhFhFhFiFjGjGkGlGlGmHnHnHoHpHqHq|VcVdWeWfXfXgXhXhYhYiYjZkZlZlZl[m[n[o[p[q|hdieiejfkglglhlhmiminjokolplqlqmqnqoqprq',
  '支:2>4>7>:>==@=B<F<H<K<N;Q:T:W9Y9^9`8c8f8i8|M,N-O.O0O2O3O5O7O8O:O<O=O?OAOBODOFOGOIOJ|;NANFMJLOKTJYI^J]OYSVWT[O`LcHgEj@l<o7q2s|?UAVDXFYI[J^M_OaRcTdWfXh[i^kalcmfohqkqms',
  '住:<3<4<7;8::9<8=7@7A6C5E4F3H3J2K0M/O.P-R,T|7D8F8H8J8M8O8R8T8W8Y8]8_8a8c8f8h8k8m8p8r|O/P/Q0R0R1S1T2T2T3U3V3V4W4X5X6X7X7Y7Y8Z9|FDGEJDKDNDODRDTCVCXCZC]C_BaBcBeBgBiBkBmB|WFXGXIXJXMXOXQXSXTXWXXX[X^X_XbXcXfXhXiXl|GWIWKWMWOWPVSVTVVVXUZU]U^U`UcUdTfThTjTlU|@mBnEnGmJmMmOmSlUlXl[l^lalclglilllolqltl',
  '助:57686;6=6@6B6E6G6J6L6O6Q6T6V6X6Z6^6`6c6e|77:7<7@6B6F5H7H:H<H@HBHFHIHKHOHRHTHXHZH^|7F7F8F9F:F;F<F<F>F?E@EAEAEBECEDDEDFDFDGD|7T7T8T9T:T;T<T<S>S?S@SASASBSCSDRERFRFRGR|.g0h2h3g5g6f7f9e;e<d=d?cAcAcCbEbFaGaI`J`|OGTHXG^FbEfCkBoBqFqJpOoTnXl]kbifhjemao^l|`3b6a9a<`@`D_G^J^N[QZTXXW[U_TbQeOhLjJlGo',
  '医:134373:3=3A3D3F2J2M2P2T1V1Y1^1a1d0g0j0m1|J8J9J:I;I<I=H>G?G@FAFAFBECEDDECFBFAGAH@H|IAJAKAMAOAOAQASATAUAVAX@Y@Z@]@^?_?a?c?c?|<Q?QAQDQFQIPKPMPOOROTOWOYO[O^OaNcNfNhNkN|RCSFSHSJRLRNQPQSPTOWOXMZL]J^I`GbFcDdAe@f|TTUUVVWWXXYYZZ][^]^^`_a`cacbdcfcgdhdjekf|435:5@5F5L5R4X4_4e3l7n=nDmJmPlVl]lclilpm',
  '君::3=3A3E3H3K3O3R2U2X1]1`1c2c5c8b<a?`B`F_I|.A2A5A8A<A@@C@F@J?N?Q>T>X>]=`=c<g<k<n<q<|8M:M<M>MAMBMELFLILKKMKOKQJTJUJXJYJ]J^JaJ|M4M7L;K>JAIEHHFKFNDQBTAW?Z=^;`8c7e4h2j/l|CYCZD[D^D^E`EaEcEcEeEfFhFhFjFkFlFmFnFpFq|EZGZJYMYOYRXUXXX[X^WaWdWgXf[f^eaddcgcicl|FoHoJoKoLoNnOnQnSnTnVnXmXmZm]m^m`mbmcmem',
  '対:>/>0?1?1@2@3@3@4@5@6@7@7@8@9@:@;@<@<@=@>|-A.A0A2A3A6A7@9@;@<?>?@?A>C>E>F=H=J=K=M=|EDEFDICKBNAOAR@T>V=X<Z;^9_7a6c5e3g1h/j.l|3N5O7O7P9R;S<T=U>V@XAXAZC[D^E_F`GbHcIdJf|OFQFSFTFVFXFZE]E^DaDcDdCfChCjBlBmBpBqBsB|d-e0f4f8f<f@fDfHfKfOfTfXf[f`fdfhflepcq_m|PSQSQTRTRTSTSTTUTUTVTVUWUWVXVXWXWXWYXYXZ',
  '局:;0>1A1D0F0J0L/O/R.U.X.[.^.b-e-f/e2d5c7c;|=?@?A?D>F>G>J>K=N=O=R=T<U<X<Y<]<^<a<c<d;|<2=4=7=;=><A<D<G<J;N:P:T8W7Y7^5`4c3f1h/k|>JCJIJNITHXG_FdFjFoGoLnQmWl]kcihhlfqar]n|AVBWBXBXBYCZC[C]C^C^D_D_D`DaDbDcEcEdEeEf|CWEWFWIVJVLVOVPURUTUVTXTYT[VZXZYY[Y^X`Xb|EdFdGdHdJdJdKcLcNcOcOcQcRcScTcUcVcXcXcYc',
  '役:<.</<0;1:293848576776758493:3;2<1<0</=.>|?>?@>A=C<E<F;G:I9J7K7M6O5O3Q3R1T0T.U.W,X|8N9O:Q:T:U:W:Y:[:^:`:b:d:f:h:j:l:n:p:q:t|M/M1N3N4N6M7M8M:M<L=L?K@KAJCJEIFHGGHFJEJ|O1R0T0X/Z.^.`/_3_5^8^<^>`AbCeChCkCmAn?o<|JOOORNVMZL^KcKcOaR^U]XY]W`TcRfOhLkImFpBq|IVKWNXPYR[T^V^X`Yb]c^e`gchdjfkhlknloopqq',
  '投:.A/A0A2A3A4@6@7@8@:@;?<?=???A>A>C>D>F>G>|<.=2=6=9===A=E=H=L=O=T=W=[=_=c=g=k=n:n7l|.Z.[0Z2Y3X3X5W6U7T8T9S;R<P=O>O?NAMAKCJDJ|O2P3P4P5P7P7P9P;O<O=O>O@OANBNDMELFKGJHJI|Q2T2W1Y1^0`/c1b3b7b9a<a?bBcDgEiElEoDqAq>|MPQPTOXO]NaMdMfPcTbW_Z^^ZaXcTfRhOkKmHoEq|LUNVPXRYT[U^W^X`[b^c_eagcheigkhlkmloopqq',
  '決:141424253536364647576767787879798:8;8;9<|,F-F.F.F.G/G/H0H0H1I1I2J2J3J3J3K3K4L4L5M|+n,n.m.m.l/l0k0j1i1h2g2f3e3d3c3c4b4a5`5^|AAEAGAJAL@O@R?T?W>Z>^=`=c<e>eAdCdFcIcKbN|<R>RARDRFQJQLQOPRPTPWOZO^O`OcOfOhOlOnOqO|Q-S0S4S8S<SASDSHRLQPPTOXO]M`JcIgFjCl@o<q|TQUSVTXVYX[Y][^^`_aaccddffhhhijjllmmonqp',
  '究:M+N+N,N,O-O.O.O.O.O/O0O0O1O1O2O3O3O3O3O4|8687878888797:7;7;7<7<7=7=6>6?6?6@5A5A4A|97<7?7B7E6H6J6N5P5T4V4Y4]4`3c3f3h3i6h8e:|E<D=D>C?CABAABACAD@E?F>F=G<G<H;I:J9J8J7K|T:T<T=T?TATBTDUFVFXGYG[G^G_GaGcGdGfGhGiF|JIJKJNJQJTIVHYH]F_FbEdCgAi@k>m<o9q7q5s3u|8X=XAWFVKTOSTRYRYVX[XaWfWkXo]rbrgrlrppqk',
  '者:;7<7>7@7A7C7E7F7H7J7K7M6O6Q6S6T6V5X5Y5[6|L*M,N-N.N0N1N3N4N5N7N8N:N;N<N>N?NANBNDNE|,H0I3I7H;H?GBGFFJFNFQFUEXE^EaDdDhDlDpDsD|h.g3d6a8^<[>XAUDSFOIMKJNFPCS@U<W9Y6[3^/`|DTEUFWFXFZF^F_FaFcFdFfFhFiFkFlFoFqFrFtFv|FUJTLTOTSTVSYR^RaRcTcWcZc^cbcechckcncqcu|FcHcIcJcLcMcOcPcQcSbTbUbWbXbYa[a^a^a`aba|FqHqIqJqLqMqOqPqQqSqTqUqWqXqYp[p^p^p`pbp',
  '研:.90919393958787898:8<7<7>7@7A7B7C7E7F7G7|7;7<7>7@7A6D6F5G5I4J3L3N3O2Q1S0T/U.W.X-Z|4O5O5Q5R6T6T6V6W6X6Y6Z6]7^7_7`7b7c7c7e7f|6P7P9O;O<O>O@NANDNFNFOFQFSFTEVEXEYE[D^D_|7b8b9b:b;a<a<a=a>a?a?`@`A`A`B`C`D`E_F_F_|M3O3P3R3T3U3X3Y3[3^3_3a2c2d2f2h1i1l1m1o2|JJLJOJQJSJUIXIYI]H_HaHcHfGhGjGlGnGqFsFuG|U6V8V<V>VAVEVHVJVNUQUTTWTZT^RaQdOgNiLlJn|f3g7g:g=gAgDgFgJgMgPgTgWgZg^gbgeghgkgngq',
  '馬:90;2;4;6;8;:;<;?;A;C;E;G;I;K;M;O;R;T;V:X|<2>2@2B1D1F1H0J0L0O/P/S/T.W.X.[.^.`.b-d-|N1O3O4O6O8O:O<O=O@OAOCOEOGOIOJOLOOOPOROT|<>=>@=A=C=F<G<J<K<M<O<Q<T;U;X;Y;[:^:`:c:|<J=J@IAICIFIGHJHKHNGOGQGTGUFXFYF]F^F`FcF|<WAVEUJTOTTTXS^ScRhQlQpUoZn_ldliimhqcq`n|0b0c0c0d0e0f0g0h0h0h0i0j0k0l0l0m/n/o/o/p|>`>a?b?b@c@c@cAdAeAfAfAgAhAhAhBiBjBkBlBl|L^L^M^M_N_N`NaOaObOcOcOcOdPdPePfPfPgQhQh|ZZ[Z[[][]]^^^^^^^^___`_``a`babacacbcbdbe',
  '場:.D/E0E2D3D4D5D6D7C8C9C;C<B<B>B?BAAAABADA|92:3:6:7:9:;:=:?:A:B:E:F:H:J:L:N:O:Q:T:U|.[.[/]1[2Z3Z4Y6X7X7X9W:V<V<U>T?T@TASBRCQ|L.M.M/N0N2N3N3N5N6O7O8O9O;O<O<O>O?OAOAOB|O.P.S.U.W-Y-]-_,a,c,f,g.g0g3g5f7f9f<e>e@|O7P7Q7S7T7T7V7W7X6Y6Z6[6^6^6`6a6b6c5d5e5|PAQ@S@T@T@U@V@W@X?Y?Z?[?]?^?_?`?a>b>c>d>|FJHJJJMJOJQITIVIXHZH^H`GcGdGgGiFlFmFpFrF|OKOMONOONOMPMQLRKSJTJTIUHVGWFXFXEXDYCZBZ|ORSRWRZQ_PcPgOjOmOoRoUnYl^lajdhhglencq`m|UTUVTWTXTYSZR[Q]P^O_O`NaMbKcJcJdIdGeFfFg|bSbUaW`X_Z^]^^]`ZbYcXeWfUhTiSjQlPlOnMoKq',
  '朝:08283858787897;7<7>7@7A7C7E6F6G6I6J6L6N6|>,?-?.@.@/@1@2@3@4@5@6@7@8@9@:@<@<@=@?@@|1A2B3C3E3F3F3H3I3J3K4L4M4O4O4Q5R5S5T5U5V|3B6B8A;A=A@ABAD@F@I@K?NANCMFMHMJLMLOKRKT|5K6K7K8K:K;J<J=J?J@JAJBJCJEJFJGIHIJIJILI|7T7T8T9T;T<T<T=T?T@TASASCSDSESFSGRHRIRJR|*a-b.b1b3a5a7`9`;_=_?_A^C^F^G^J^K^N]P]R^|?U@V@X@Y@[@]@^@`@b@c@d@f@h@i@j@l@m@o@p@q|X3Y6Y9Z<Z@ZCZFYJYMYPYTXWXZX^WaUdThSjQmOp|Z4`3e3i2n1p5p:p?pDpIpNpSpXp^pcphplpqlrin|[D]D^C_C`CaCbCcCdBeBfBgBhBiBjBkAlAlAnAoA|ZT[T]T^T_T`TaTcTcTdTeTgShShSjSkSlSlSnSoS',
  '番:X*W,U-T.S.Q.O/N0L0J1I1G2F2E3C3A3@3>3<4;4|<7<7<7<8=8=9>9>9?:?:@;@;@<A<A<A<A=A=B>B>|`1_2_3_3_4^5^6^7^7]7]8[9[:Z;Z;Y<Y<X=X=X>|2D4D7D:D=CACCCFBIBLBOARAUAXA[A_Ab@e@h@kA|M3N4O6O7O9O;O<O>O@OBODOFOGNINJNLNNNONQNS|JBJDIFHGFHFJEJCLBMAN@O>P=Q<S:T9T7U6V4W3X|PBRCTDTFVFXGYI[J^J_LaMcNcOePgQhRjSlTmToU|:X;Y<[<^<^<`<b<c<e<g<h<i<k<l=n=o=q=r=t=v|<Y@YCXFXJXNXQXTWXW]V`VcXc[c_ccbgajam`q_u|NYNZN]N^N_N`NaNcNcNeNfNhNhNjNkNlNmNoNpNq|=f?fAfCfEfFeIeJeLeNeOdRdTdUdWdYd[d^c_cbc|>s@sAsCsErFrHrJrKrMrOrPrRqTqUqWqXqZq]q^q',
  '答::,:.:.9/908283737475666758493:3;2<1<0=/>|:5;5<5<5=5>5?4@4A4A4B4D4E3F3F3G3H3I3J3J3|<7=7=8>8>9>9?:?:@;@;@<A<A<A<A=A=A>A?B?B@|X+X,X-X.X.W/W0V0V1U2U3T3T3T4S5S6R6Q7Q7P7|W4X4Y4Z4]4^4^3`3a3c3c3d3f3g3h3i3j3l3l3m3|a6a7a7a7a8`8`9`9_:_;_;^<^<^<^<^=]=]>[>[?|L<L>KAJBIEHFFHEJDKBMAO?P=R<T9T7V6X4X3Z0[|M>O@QASBTDVFXFZH]J^K`LcNdOfPhRjSlTmUpVrW|BTDTETFTGTITJTKTMTNTOTPTRSSSTSUSWSXSYSZS|?a?b@c@c@eAfAgAhAiAjAlAlAmAoApBqBrBsBtBu|AbCbFaHaJaM`O`R`T_X_Z_^_`_baacaf`h_k^m^p|CrErFrHrIrJrLqMqOqPqRqSqTqVqWqXqZq]q^q_q',
  '絵:;.;/:193847677685:4<3<2>1?0A1B3B4C6D7E8F|B:A<A>?A=C<E:F7I6J4L3O1P/S1T3S6R8R;Q=Q@P|?J?K@K@LAMAMANANAOBOBOBPCQCQCRDSDTDTDTEU|7T8U9W9X9Z9[9^9_9a9c9d9f9h9i9k9l9n8o8q8r|1]1^1^1_0`0a0b/c/c.c.d.e.f.g-g-h,h,i+j+j|@[@[A]A^A^A^A_B`B`BaCbCbCcCcDdDdDeDfDgEg|Y.Y/Y1X3X5W7V8U:T<T=S?QAPBODNEMFLHJJJJHL|Z3[4^5^7`8a9b;c<d>f?gAhAiCkElFmGoHqJqJtK|QMRMSMTMTMVMWMXMXMYL[L]L^L^L_KaKbKcKcKdK|JYKZMZOYQYTYUYWXYX[X^X`XbXcXfXhXiWlWmWpX|X]X^WaUcTeRgPhOkNlOnQmTmVlXl[k^k`jcieihh|cbdcecfdfdgegfhghhhhihiijjjkklklkmlnlolp',
  '買:3.3.4/404152535354556667676868697:7;7<7<|5/9/<.A.D.H.K.O.S.V-Z-^-c-f,j,m-m0l3k7j:|F/F0F1F1F2F2F3F3G3G4G4G5G6G6G7G7G7G8G8H9|X.Y.Y/Y/Y0Y1X1X2X3X3X3X4X4X5X6X6X7X7X7X8|7<:;=;@;B;E;G:J:L:O:Q:T9W9Y9]9_9b8d8g8i8|?B@D@F@G@I@J@M@O@P@R@T@U@X@Y@[@^@_@b@c@e|ADDCGCJCOBRBUBXA]A`AbEbHbKbObRbUbXb^babd|AMBMDMFMGMIMJMLLNLOLQLSLTLVLXKYK[K^K_KaK|AXBXDWFWGWIWJWLWNVOVQVSVTVVVXVYV[U^U_UaU|AcCcEcFcHbIbJbLbNbObQbSbTaVaXaYa[a^a_aaa|FhFhFjEkDlClBmAn@n?o>p<q<q;q9r8s7s6t5t3u|]h^i^i^j_k`k`lalbmcmcncocpdpeqeqfrfsgtgt',
  '道:J.K.K/L/L0M0M1N1N2O2O3O3O3O3O4P4P5P6Q6Q7|c,c-c.c.c.b/b0b1a1a2`3`3`3_4_4^5^5^6^7]7|E=G=I=K=N<O<R<T<V<X<Z<^<_;b;d;f;h;j;l;o;|W>W>W?W?W@W@VAVAVAVAUBUBUCTCTDTDTDTETESF|LFMGMIMJMLMNMOMQMTMUMWMXMZM]M^M`MbMcMeMg|NGPGTFVFYF]F`FcEeFfHfKfNfQfTfVeYe]e`ecef|NPOPPPQPSOTOTOVOWOXOYOZO]O^O_O`OaOcOcOeO|NZOZPYQYSYTYTYVYWYXYYYZX]X^X^X`XaXbXcXdX|NdOdPdQdSdTdTdVdWdXdYdZd[d^c^c_cacbcccdc|333333434354546565767677778787989899:9::|-M/M2L4K7J:J<J;L:O8Q7T8V;X<Y<]9^7`5a3c1d|,g0f3f7f:f>gAhEhHjKkOlRlUmXn]p`qcqhqkrnr',
  '数:04141425252536363737374747485859595:6:6;|J1J1J2J3J3I3I3I4H5H5H6G6G7F7F7F7F8E8E9D9|-@.A0A2@3@5@7@8?:?<?=???@>A>C>E>F>H=J=K=|<.=/=1=3=4=7=8=:=<===?=A=C=E=F=H=J=K=M=O|<?<@<A<B;C;D:E9F8G7H7I7J6J5K4L3M3M1N0O/O|@DADAEBEBECFCFDFEFEFFGFGFHGHGIHIHJIJIJJJ|;R<T;W:X9[8^7_6b5c4e6g7g:h<h>hAiBjDkFlHn|FVGXFZF]F_DaCcBdAf@h?i=j<l:m8n7o5p3q2r/r|.].^0^2^3^5^7]8]9];[<[>[@ZAZCZEYFYGYIXJX|X/X1X3X4X6W7W9V;U<U>T@TASBSDRFQGPHOJOKNM|WAXAYAZA]A^A_A`@a@c@c?e?f?h?h>j>k>l>m>n>|dCeFdIcKcNbQaT`V_X^[]_ZbXcWfUhTjQlOnMoJq|POSPTRVTWVXXZY][^^__abccdefgghhjjllmnopo',
  '楽:N+N,N,N-M.M.M.L/L/K0K0K1J1J2J2J3I3I3H3H4|C5D6E7E8E:E;E<E=E?E@EAEBEDFEFFFGFIFJFKFL|E6G5I5K5N5P4R4T4W4X6X7X:X<X?XAXCWFWGWJWL|F@G@H@I@J@J@K@L@M?N?O?O?P?R?S?T?T?U>V>W>|FKGKHKIKJJJJKJLJMJNJOJOJPJQJRJSJTJTJUJVJ|3333434354646475757686879797:8:8;9;9<:<;|0O1O2O3O3O4N4M5L6L7K7J7J8J9I:H:G;F<F<F<E|k0k1k2k3j3j3i4h4h5h6h6g7g7f7e8e8d9c9c:c:|cCcDdDeEfEfFgFhFhFiGiHjHkIlJlJlJmKmKnLoM|0Z3Z7Z:Z=ZAYDYGYJXNXQXTXWXZX^XbWeWhWlWoX|MOOQOSOTOWOXOZO]O_OaOcOeOgOhOjOlOnOpOrOt|JYJ[I^H^F`FbDcCdAeAg?h=i<j;k9l7m6n4o3p1q|QYS[T]U^W_X`Zb]c^c`ebfchehgihjjlllmmonqo',
  '所:/6163646567585:5<5<4>4@4A4C3D3F3G3I3J3K3|1D3D5D7C9C;C<B?BAACAEAGAHCHEGGGIFJFMFOFP|3T5T6T7T8S9S:S;S<S=R>R?RARARBRCQEQFQFQGQ|3D3F3H3J3L3O3P3S3T3W3Y3[3^2`2c1d0f/h.j.l|e,d-d.c/c0b1a1`2_3^3]4[5Z6Y6X7W7V8U8T9T:|P;R=R@RBRERGRJRLRNRPQSQUPXPZO^O_MbLdJfIh|TFUFWEXEZE]D^D`DbCcCeCgBhBjBlAmAoAqArAtA|cFcHdJdMdOdRdTdWdYd]d_dbdcdfdhdkdmdpdrdu',
  '事:.7175787<7?6C6F6J5M5Q5T4X4[4`4c3g3j3n3q4|<><?<?<@<A<A<A=B=C=C=D=E=E>F>F>G>G>H>I>I|=?@?B>E>F>I>K=N=P=S=U<W<Y<]<_<b<c>bAbCaE|?HAGCGEGFGHGJGLFNFOFQFSFUFWFXFZF]F^FaFcF|9P<Q?QBPFPHPKPOOROUOXO[O_OcOdQcTcWbZa^`a|.Z2[5Z8Z<Z@YCYFYJYMXQXTXXX[X_XcXgXjWmWqX|9e;e=e?eAeCeFdGdJdLdNcPcRcTcVcXc[c^c`cbc|N*O.O3O7O;O?OCOGOLOPOTOXO^ObOfOjOoOsKrHp',
  '使:=1=3<5<7;8::9<8>7@7A5C4E3F2H1I0J.L.N,O*P|7F7G7J7L7O7Q7T7U7X7Z7^7`7c7e7h7i7l7n7q7s|F<H<J<L<N;O;Q;S;U:W:X:Z9^9_9a9c9d8g8h8j9|EFFFFGGHGIGJGJGKHLHMHNHOHOIPIQIRISITITJU|HGJFMFOFRFTFWEYE[E^DaDcDfChDkEkGjJhLhOgP|JTKSMSOSPSRSTSURWRXRZR]R^R`RbRcQeQgQhQiQ|V-X1X5X9X=XAXFXJXNXRWUVYU^TcQfOiKlHmDpAq|FZI[J]M^O^Q`TaUcXcYe[f^h`hcjdkglhmkompoq',
  '具:=1>3?4?6?8?:?<?>?@?A?D?F?H?J?K?N?O?Q?T?U|?3C2F2J1M1P0T0X/[/_0`3`7`:`=`A`E`H`K`O`S|@=A=C=E=F<H<J<K<M<N<O<Q<S<T<V<X;Y;[;^;_;|@HAHCHEHFHHHJGKGLGNGOGQFSFTFVFXFYF[F^F_F|@SASCRERFRHRJRJRLQNQOQQQSQTQVPXPYP[P^P^P|/^3^6^9^<^@^C^G]J]N]Q[T[X[[[_ZcZgZjZmZq[|DcDdDeCfBgAh@h?i>j=k<l;l:m9n7o7o6p5q3q3q|YcZd]d^e^f_f`gahbhcicjdjekflglhmhnhoipjq',
  '受:V,U.T.S/Q/P0O1M2K2J3I3G3F3D4C4A5@5>6<6;6|8;8;9<9<:<:<;=;=;><><?<?<@<@<A=A=A=B=B>C|J7J8J8J9K9K9L:L:L;M;M<M<N<N<N=N=O>O>O?O?|c3c4b5b6a7a7`8_9^9^:^;]<[<Z=Y=Y>X?X@W@VA|3H3I3J3J2K2L2M2N2O2O1O1P1Q1R0S0T0T0T/U/V|3H7H;G>GAFEFIFLEOESDWDZD^CbCfBiBlBnElHiJ|?SCSHRLQQPUOZN^O]TYWV[S_PcLfIhFlAn=q9r5t|=Y@ZB[E^F_IaKbNcOeRgThVjXl[m^napcqeshtku',
  '和:J/J0I1H2F3F3D4C5A5A6?7>7<7;7:88879694:3:|-G.H0H3H4G6G7G9F<F=F?FAFBFEEFEHEJDLDNDOE|A8B;B>BABDBGBJBMBOBSBVBXB]B_BcBfBhBlBnBq|AFAHAJ@L?N>O=Q<S<T:V9X8Y7[6^4^3`2b1c/d.e|DOEOFOFOFOGPGPHQIQIRJSJSJTKTKTLUMUMVNWNW|TITJUKUMUNUOVQVRVTVUWVWXWYWZW]X^X_XaXcXc|UJXJZJ^JaIcIfHhHkHmGpHpJpLoOoQnTnVmXl[l^|XbYaZa]a^a^a`aaab`c`d`e`f`h`h`i_k_l_l_n_',
  '始:<3<6<9;<;@:C9F8I7L7O6S4V6X9X<Z?]A_DbFdGg|FBFEFGFJELDOCQBTAVAX?Z=^<_;b9c7e5g3h1j/l|-J.J0K1J3J4J6J7J9I;I<H=H?GAGBFDFFFGFHEJE|_.^2^5[7Y;X>VATDSFQJOLPOTNWMZL^KbJeJhIlG|fAgAgAhBhCiDjEjFkFlFlGlHmImJnJnKoLoMpNpO|OXPXQYQ[R]R^R_RaRbScSdSeSgShShTjTkTlTmTo|RYTXWXYX]X^WaWcVfVhUkUmVnXnZm^l`lclekhki|TlVlWlXlYl[l]l^l_l`lbkckdkekfkhkhkjkkklj',
  '定:N*N+N+O,O-O-O.O.O/O/O0O1O2O2O3O3O4O4O5O6|3738393:3:3;3<3<3=3=3>3?2@2A2A2A2B1C1D1E|4:8:<9?8B8F7J7M7P7T6W6[5_5c4f4i4m4n7l:i<|>F@FAFDFFFGEJEKEMEODQDSDTDWCXCZC^C_CaCcC|NFOGOIOJOLONOOOQOSOTOWOXOZO]O^O`ObOcOeOh|OVPVQVRUTUTUUUVUXUXUYTZT]T^T^T_T`TbTcTcT|@R@T@U?W?X>Z=]<^<`;b:c9e7f7h6i4j3l3m1n/p|<`?aAbDcFdIeKgNhPhSjUkXlZm^n`ocqfqhrksms',
  '実:N+N,N,O-O.O.O.O/O0O0O1O2O3O3O3O4O5O5O6O7|8889797:7;7<7<7=7=7>6?6@6A6A5A5B5C4D4D4E|89<9>9A8E8H7J7N7Q7T7W7Z6^6a6d5h5k5l7i:g<|?FAFBFDFFFGEIEJELENEODQDSDTDVDXCYC[C^C_C|=O?OAOCOEOFOHOJOLONOPOROTNVNXNYN[N^M`NbN|6[8];]>[A[C[FZIZKZNZPYTYVYXX[X_XbXdXgXjX|M<O?OBOFOJOMOPNTNWM[K_JbIeFhEkAl?o<q9r6t|O]O^Q_SaTbVcXeXfZh]h^j`lblcneogqhqjrlsmt',
  '服:3335383<3?3B3E3H3K3O3R3U3X2[2_1c0f/h.l,o|5393=2A2C5C9C=CACFCJCNCRCVC[C`CdChBl?m<j|5C5C6B7B7B8B9B:B;B;B<B<A=A>A?A@AAAAAAABA|4Q5Q6Q7Q7Q7Q8P9P:P;P<P<P<P=P>O?O@OAOAOBO|J0M1P1S0V0X0]/_/b.e.h/h2h4f7e:d<c?`A^@[>|M1N4N7N;N>NANENHNKNONSNVNYN^NaNdNhNkNnNq|PKTLWK[J^IbHeGhIhLgOfSdVcXa]_`^c[fXhVkTm|SSTTVUXWYXZZ]]^^``abccddefghhijkllmmooqp',
  '泳:343434444555656676767777879797:7:8;8;9;9|/F/G0G1G1G2H3H3H3I4I4I5J5J6J7J7J7K7K8K8L|/n0n1n2n3m3l3l4k4i5h5h6g6f7e7d7c7c8b8a9`|O.O.P.P.Q.Q.R/S/S0T0T1T1T2U2U3V3V3W3W4W5|G?J@O?R=V=XAXEXHXLXPXTXXX]X`XdXhXlWpToPl|>QAQCQFPHOJOLONPMSLTKWJYI[G^F`EbCdAf@h>i|iCiDhEhFhFgGfHeHdIcJcJbJaK`L_L^M^N]N[OZO|YOZP[R^T^T_VaWbXcZd[e^g^h`iajclcmdnfpgqg',
  '物:6767696:5<5<4>4?3A3A3C2D2F1F0H/I/J.K.L-M|6B7B8B9A:A<A<A=A>A@AAAAAB@D@E@F@F?H?I?J@|?.A1A4A7A<A?ABAFAJANAQATAXA]A`AdAhAkAoAr|.]0^1]3[3Z5Y6X7X8W:V;U<T=T?SARAQCPDOFOFN|Y/Y1Y2X3X5X6W7V8U:T;T<S=R?Q@PAOBOCMDLFKF|SBXB]AbAf@j?o>rAqFqJpOoSmWl]kaiegidl`o]l|XEXFXGXIWJVKUMTNTOSPRRPSOTOUNVLWKXJYIZH[|eCeEdGcIcKbM`O_Q^T]UZWYYX[W^U_TaRcPdOfMh',
  '苦:3;5;8;<;?;B:E:H9K9O9R9U8X8[8_8c7f7i7l7o8|A.A/B0B2B3B3B5B6B7C7C9C:C;C<C=C>D?D@DADB|^.^.^/^0^2^3^3^4]6]7]7]8[:[;[<Z<Z>Z?Z@YA|/P3Q6Q9P<P@OCOGOJONOQNTNXN]M`McMgMjMmMqM|NAOAOCOEOFOGOIOJOKOMOOOPOQOSOTOVOWOXOZO]|=^>^>_?a?b?c?d@e@g@h@h@jAkAlAmAnAoAqAqAs|?^A^E^G^J^M^O]R]U]X]Z[^[a[c^cabcaf`h_k^n|CqDqFqGpIpJpKpMpOpPpQoSoToVoXoXoZo]o^n`n',
  '表:;6=6?6A6C5F5G5J5L4N4P4R3T3W3X3[3^3`3b3d3|M*O+O-O.O0O2O3O5O7O8O:O<O=O?OAOBODOFOGOH|<@?@A@C@E?G?I?J>M>O>Q>S=U=W=X<[<^<`<b<d<|/K3K6K9K<J@JCJFJJIMIPITHWHZG^GbGeFhFlFoG|GMFOFPERCSBTAV?W>X<Z;[:]8^7_5a3b2c0c.d-e|AXBZB^B_BbBdBfBhBkBlBoDpFnGlIkJjLhNgOeQd|cMcNcOcObPbQaQ`R`S_T^T^T^U]U[VZWZWYXXXXX|LTNUPVRXTXUZX]Y^[_^a_cacceegghhijkllnmqn',
  '部:@-@.@.A.A/A/A0A1A1A2A3A3A3A4A4A5A6A6A7A7|092939597989:9<8=8?8A8B7D7F7G7I7J6L6O6P6|6<6=6=7>7>7?7@7@8A8A8A8B9B9C9D9D9E:F:F:F|J9J:J;J<J<I=I>I>H?H@HAGAGBFCFDFEFEFFEFEG|-K.L1L3K5K7K9J;J<J?JAJCJEJGJIIKIMIOIQITI|4V5W5X6X6Y6[6]7^7^7_7`7b7c7c7d7e7f7h8h8i|6W7W:W<V>V@VAUDUFUGUJTKULWLXK[K^J_JbJcJe|9h:h<h<h=h>h?h@hAhBhChDgEgFgFgGgIgJgJgKg|X2Z3^3`2c2e2g1i1l0n0p1p3o6m7l:k<j=h@gAfC|fDhEiFkGlImJnLpNqOqRqTqVqXqZq]q^o`mak`i^|Y3Z6Z9Z<Z@ZCZFZJZMZPZTZXZ[Z_ZcZfZiZlZpZs',
  '乗:Z*Y,X-V.U.T.R/P/O0M1K1J2H2F3E3C3A3A3?4=4|6=8=;===A<C<F<H<J<M<O;S;U;X;Z:^:`:c:f:h:|.J2J5J8J<J?IBIFIIHLHOHSGVGYG^FbFeFhFlFoF|?A@A@BACADAFAFAGAIAJAJALAMANAOAPAQBSBTBT|_=`>`?`A`A_B_D_E_F_G_H^J^J^L^M^N^O^P^R]S|6U8U<U>UAUDUGTJTLTOTRTUTXTZS^SaSdSgSjSlS|N3O6O9O<O@OCOFOJONOQOTOXO[O_OcOfOjOmOqOt|LTKVJXIYG[F^E^C`BbAc?d=e<g:h8i7j5k3l2l0m|PURVTXUXWZX[Y^[_^`_b`cbdceegghhijjlkmlol',
  '客:M*M+M+N,N,N-N-N.N.N.N/N/N0N1N1N2N2N3N3N3|8485868787777879797:7;7<7<6<6=6=6>5?5@5@|97<7?6A6E5G5J4M4P4S3V3X3]3_3c3e3h3i4h7e8|H:H<G=G>F@FAEBDCCEBFAG@H?J>J=K<M;N:O9O7P|GBKBOARAV@XBVETHRKONMPJSHUEXBZ?]<_8a5b2c|BFEHFJIKKMNOPPRQTSWTYV]W_XbYd[g]i^l_n`qa|?b@c@c@eAfAgAhAhAjAkAlAlAmAoApAqAqArBtBu|AcCcEcGcJbLbNbPaSaTaW`Y`]`]c]e[gZiZlYmXp|CrErFrGrHrJqJqLqMqOqOqQqRqTqTqVqWqXqYq[q',
  '屋:83;3>3A3D3G3J2M2P2S1V1X0]0`0c/e1e3d7c9c<|<@>@@?B?D?F?H?J>M>O>Q>S>U=X=Y=]=^<a<c<e<|:3<7;:;=;A;D;G:J:N9P8T8W7Z6^5b4d3h1j/m-p|AHCIEHGHIHJHMHOGQGSGUGWFXF[F^F`FbFdFfFhF|QJPLONMOKQJSHTFVFXIXKWMWOVRVTUWUYT[T^TaS|]N^N^O_O_O`OaPbPbQcRcRcSdTdTeTeUfVfVgWgX|BcDdFdHcJcKcNcOcQcScUcWcXbZb]b_babcbdbgb|RWSXSYTZT[T^T^T`TaTcTcTdTfTgThTiTkTlTlTn|:p<q@qBqFpHpKpNpQoToVoYo]o`ncnfnhnlnnnqo',
  '度:O,O,P-P-P.P.P.P/P/P0P1P1P2P3P3P3P4P4P5P5|4878:8<8@7B7F7I7K7O7Q6T6W6Z5^5a5c4g4j4l4|798<8?8B8F8H7K7O7R7T6X5[4_3b3e1h0k.m-p+r|=D@EBEEDGDJDLCOCQCTCVBXB[B^AaAcAfAhAkAmA|H<I<J>J?J@JAJBJCJDJFJFJGJIJJJJJLJMJNJOJP|]:];^<^<^=]?]@]A]A]B]C[D[F[F[G[H[I[JZJZK|KNLNMNNNONPNQNRNSMTMTMUMVMWMXMXMYMZM[L]L|EWIWMWPVTTXT]T]WZYX^UaRcOgLiJlFmCp?q<s8u|D]F^H^J_LaOcPcSeTgWhXi[k^l_mbodpfqhrksmt',
  '待:?.?0>1=2=3<3<4:596877778695:4:3;2<1<0=/=|@=@??A>B<C<E;F:H8I7J7L5M4O3O2Q1R/T.T-V,W|7M8O8P8S8T8W8X8Z8^8_8b8c8e8h8i8k8m8o8q8s|J9K9M9O9P9R8T8T8V7X7Y7[7^7_7a7c7d7f7g7h7|W,X-X.X/X1X2X3X4X6X7X8X:X;X<X=X?XAXAXCXD|CFFFHFJFMFOFRFTFWEYE]E_EbDdDhDjClCoCqCtC|CTFTHTJTMTOTRTTTVTXS[S^SaRcRfRhRkQmQpQrR|bJcKcNcPcScVcXc[c^cacccfchckcmcpcras^q]p|O]O^O^P^P^Q_Q_R`R`SaSaSbTbTcTcTcTdUdUeUf',
  '持:/A0A2A3A3A5A6A7A8@9@;@<@=?>?@?A?A?C>D>F>|<.<1=5=8=<=@=D=H=K=O=S=W=[=_=c=g=k<n9n7l|.X/X0X2X3W3V4U6T7T7S8R9Q;P<O<O=O?N@MALAK|L:N:O:P:R:T:U9W9X9Y9[8^8_8a8c8d7e7g7h7j7|Y,Z-Z.Z/Z1Z3Z4Z5Z7Z8Z9Z;Z<Z=Z?ZAZBZCZEZF|GGIHKHNHOGRGTGVFXFZF^F`FbFdFgEhEkEmEoEqE|GTITKUNTOTRTTTVTXT[T^S`ScSdRgRiRkRmRpRqR|cHcJdMdOdRdTdWdYd]d_dbdddgdidldncpbq_o^m|P]Q^Q^R^R^S^S_S_T`T`TaTaTbUbUcUcVcVcVdWe',
  '界:9/:0;2;3;4;5<7<7<9<:<<<<<><?=A=A=C=D=F>F|;1>0B0F/I/L.O.S.V.Y.^.a-d.e1d4d7c;c>bAaE|N0N1O2O3O3O5O6O7O7O9O:O;O<O=O>O?OAOAOBOC|=;?;A:C:E:F:I9J9L9O9P9S8T8V8X8Z8]8_7a7c7|>FAFBFDEFEGEIEJELDNDPDRDTDUDWCXCZC]C^CaC|IFHHGJFKFLDNCOAP@R?T=T<V;W9X7Y6Z4]3^2^0_|TFUGVHXJYJ[L^N_O`PbQcSeTgUhWjXlYmZo[q]s^|EUEWFXFZF]F^EaEcEdEfDhDiCkBlAnAp@q>r<s<u|XSXTYVYXYYY[Y^Y_YaYcYeYgYhYjYlYmYoYqYrYu',
  '発:93<3?3B2F0I0J3H6F8E<C>AA?C=F;H8J6L3N0O.Q|4<5<5<6<6=7=7=7>8>8>9?:?:?;@;@<A<A<A<A=B|Z-Z.Z.Z.Y/Y/X0X1X1X2X2W3W3V3V3U4T4T5T5T6|J3M4O6Q7S9T;W<X>ZA^B_DbFcGeIhJiLlMnOpPrQ|d7d7d7d8d8c9c9c:c:c;b;b<a<a<`<`<_=^=^>^>|>K@KAKCKDKFKGJIJJJKJMJOJPJRJSJTIVIXIYIZI|2[5]7]:[<[@[BZEZGYJYMYOXSXUXXXZX^XaXcXgX|EOFPFSFUFXEZE^D`CbBdAg@h>j<l;n9o7q5q3s1t|RLTOTRTUTXT]T`TcTgTjTmUpXq]q`qcqfqipjlki',
  '相:,A.A/A1A3A4A6A7A9A;A<A>@@@A@C@E?F?H?J?K?|=.?1?4?7?<???C?F?J?N?R?U?X?^?a?e?h?l?p?s|>A>C=E<G<I;J:L9N8P7R6T5U4W3X2Z1]/^.`-b+c|AJBJBJCJDKDKELFLFMFMGNGNHOHOIOIPJQJQJRJS|Q:S<S@SBSFSHSKSNSQSTSVSYS]S`ScSfShSkSnSq|T<X;];a:e:i9m9q<q@qDpHpLpPpUpYp^pcpgpkpo|TKUKWKXKYK[K]K^J`JaJcJdJeJgJhJiJkJlJmJoJ|T[U[W[X[Y[[[]Z^Z`ZaZcZdZeZgYhYiYkYlYmYoY|TnUmWmXmYm[m]m^m`malcldlelglhlilklllmlol',
  '美:@.@/A/A0A0B1B2C2C3D3D3E4E4F5F6F6F7F7G7G8|],]-]-[.[.[/Z0Z0Y1Y2X2X3X3X3W4V4V5U6U6T7|;;<;?;A;C;E;G:J:K:N:O9R9T9V9X8Z8^8_8b8d8|M;N<O<O=O>O@OAOAOBODOEOFOFOHOIOJOKOLOMON|<F>F@FBFDEFEHEJEKDNDODQCTCUCWCXB[B^B_BbB|7P:P<P?PAODOFOIOKOMOOORNTNWNYM]M_MbMdMgM|-^1_4_7^;^?^B^F]J]M[P[T[XZ[Z_YcYgYjYnXqY|NRNTMWMYL]K_JaIcGfFhDjBlAm?o<q;q8s6t3u1v|O]P^R_T`UbWcXdZe]g^h`icjdlflhmiokplqoqqr',
  '負:F,F.E.D0C1B3A3A5?6>7=8<9;::<8<7=6>5?3@3A|F1G1J1K1N1P0R0T0V/X/Y1X3X4V6T7T9R;Q<O>O@|=A>B?E?F?H?J?L?N?O?Q?T?U?W?X?[?^?_?b?c?e|?BCBFAJANAQAT@X@]?`@bBbFbJbMbQbTbXb[b`bc|@MAMCLELFLHLJLKKMKOKPKRKTKUJXJYJ[J^J_JaJ|@WAWCVEVFVHVJVKVMUOUPURUTUUUWUXTZT^T_TaT|@cAcCcEcFbHbJbKbMbObPaRaTaVaXaYa[a^a_aaa|EhEhDiCjBkAlAl@m>m=n<o<p:p9q8q7r6r5s4t3t|YhZh[h]i^j^j_k`lalalbmcncodpdpeqfqgrgsht',
  '送:J1J1K2L2L3M3M3N4N5O5O6O7O7P7P8Q9Q9Q:R;R<|c.c.c/c0c1c2b3b3a4a5`6`7_7^8^9^:^;]<[<[<|JAKAMAOAPARATAT@V@X@Y@[?^?_?a?c>d>f>h>h?|DOFOIOKOMOOOROTOVNXN[N^N`McMdMgMiMlMmMpM|XAXDXFXHXJXMXOWQVSUUTWTYR[P^O_NaLcJcHeFf|YTZT[U^V^W_X`XaYbZc[d]e^f_g`hahbhcidjekg|31324243536363747475858697:7:7;7;8<9<9<:|-K/L2K5J7J:I<J;L:O8Q7T7V9X;Z<^;_9b7c5e3g|/h3h6g9g<h?hBiFjIkLlOlRmUnXo]p`qcqfqiqlq',
  '重:Y+X-W.U.T/R/P0O0M1K2J2G3F3D3B3A3?4=4;495|->0>3>7>;=>=A=F<I<L<O<T<W;Z;_;c:f:i:m:q:|:F:H;I;J;K<L<N<O<P<Q<S<T<U<V=X=X=Y=[=]>^|;H>HAGEGHFKFOFRFUFXE]E_EcDfFfIeLdOcScUbX|<Q?QAPCPEPGOIOJOMOOOQOSOTOWOXN[N^N`NbNcN|>Z@ZAZCYFYGYIYJXMXOXPXRXTXVXXXYW[W^W`WbW|M3O7O9O<O@OCOFOIOLOOOSOVOXO]O`OcOgOiOlOp|<f>f@fBfDeFeHeJeLdOdPdRdTcVcXcZc^c_cbccc|0r3r7r9r<r@rCqFqIqLqOqSqUpXp]p`pcofoiolp',
  '談:5.6/6/7/707071718182929393:3:3:4;4;5;5;6|*>,>.>.>0>2>3=4=6=7=8=:<;<<<><?<A<B<C<E<|0I1I2I3I4I5I6H7H7H8H9H:H;H<G<G=G>G?G@GAG|0S2S3S3S4S5S6S7S7S8S9R:R;R<R<R=R?Q@QAQAQ|/^0_1`1a1b1c2c2d2e2f2g2h3h3i3j3k3l3l3m3o|2_3_4_6^7^9^;^<^>^?^A]B^B_BaAcAdAfAg@h@j|3l4l5l6l7l7l8l8l9l:l;l<l<l<l=k>k?k@kAkAk|J7J7J7K7K8K8K9L9L:L:M;M;M<M<M<N<N=N=N>O?|h2h3h3h3g4g4f5f5e6e6d7d7c7c7c8c8b8b9a9`:|W+X.X/X2W3W6W7V:V<U>T@TATDRFQGOIOJMLKMJO|W<X<Y=Z?]@^A_B`CbDcEdFeGgHhIiJjJlKmLnMpN|JXJXJXJYKYKYKZKZL[L[L]L]L^M^M^M^M_M_M`N`|hShThThUhUhVgVgWfXfXeXdXdYcYcYcZbZb[a[a]|WLXOXQXTXVWXW[V^UaTcSeQgOiNkLlJnHpFqDqAr|W^X_Y`Zb]c^c_e`fbgchdifjglhljmknlpnqpqqq',
  '要:306191<1>1A0D0F0J/L/O/R/T.W.Z.^.`.c.f.h.|5<5<6=6>7?7@7A7A7B7C7D7E7F7F7G7H8I8J8J8K|7=:==<A<E<H<K;O;R;U:X:]9`9c9g9h<h?gBfFdI|E3F3F4F6F7F7F9G:G<G<G=G?G@GAGBGCHEHFHGHH|V1W2W3W4W6W7W7W9V:V<V<V>V?U@UAUBUDTETFTG|9J<J=J@JBJDIFIIIJIMIOHQHTHVHXHZH^H_GbGdG|INIQHTFWEZC^Aa@cBdFeIfLgOhShVjXl]m_obqdt|]R]T[WYZX^W`UbTdRgPhNkLlJnGpEqBr@s=t;u7v|-Y1Y4Y7Y<X?XCXFXJXNXQWUWXW^WaVeVhVlVpVsW',
  '勝:.306090<0@0C0F0I0L0O/S/V/Y.^.`.c-g,j*l)o|155493=3@6@:@>@C@G@K@O@T@X@^@c@g@k?o<n8k|1C2C3B3B4B5B5B6B7B7B8B9A:A;A;A<A<A=A>A?A|1P2P3P3P4P4P5P6P7P7P8P9P:P:O;O<O<O=O>O?O|J2J3K3K3L3L4M4M5N5N6O7O7O7O7O8P9P9P:Q;Q;|j1j2i2i3i3h4h4h5h6g6g7f7f7e8d8d9c9c:c:b;|JAKAMAOAPAQASATAVAW@X@Z@]@^?_?a?c?d?e?g?|FKHKJKLKNKPJRJTJVJXJ[J^J`IbIdIfIhHjHlHoI|X,Y.Y2Y4Y7X:X<W?VAUDTGTJRLQNOPNSKTJWHXFZ|[E^F^G_HaIbJcKdLeNgOhOiQjRkSlTmUoVpWqXsX|K^N^Q^T]W]Y[^Z`ZcYfYh[h_gbfeehdjclao^q]o|YPYRYTXVXXXZW]W^VaUcTdSfRhQiOkOlMmKoJpHq',
  '起:1<3<4<5<7<8<9<;<<<=<?;A;A;C;D:F:G:H:J:K:|>.?/?0?2?3?4?6?7?8?:?;?<?>???A?A?C?E?F?G|-J.J0J2J4J6J7I9I;I<H>H@HAHCGEGFGHFJFKFMG|?J?K@M@N@O@P@R@T@T@V@W@X@Y@[@]@^@_@a@b@c|AWAVBVCVCVDVEVFVFVFUGUHUIUIUJUJUKUKULUMU|7V7X7Y6Z6]5^4_4a3c3c2e2g1h0i/j.l.l-n,o*p|6a8b<c>cAdDeGfJgLhOiRjUkXl[l^mbndohokpmp|T7U7W7Y7[7^7`6c6d6f5h5j5l6l8k:k<j>j@iBiD|TGUGVGWGXGYGZF]F^F^F`FaFcFcFdFfFgEhEiEjE|TGVJVLVOVRVTVWVYW]Y^]___b_e_h_j_l^o]oYoW',
  '速:F7H7J7L7N7P6R6T6V5X5Z5]5_4a4c4e3g3i3k3l3|IAJAJBJCJCJDJEJFJFKGKHKIKJKJLJLKLLLMLNLO|JALAOAQASAU@X@Y@]?_?a?c>f>h>j?jAiChEhGhJ|MMOMPLQLSLTLVLWKXKZK[K^K_J`JbJcJeJfJhJiJ|X*Y.Y1Y3Y7Y:Y=YAYDYGYJYNYQYTYWYZY^YbYeYh|XLWNVOUPTRTSSTQUPWOXNYMZL[J^J^H_G`FaDbCc|]R^S_T`TaTbUcVdWeWfXgXhYhZi[j]k^l^l_m`na|32324353536364747575868697:7:7;8;8<9<:<:|-L/L2L4J7J9I<J;L:O8P7S7V9X;Z<];_9a7c5d3f|/g2g5f8f<g?hBhFiIjLkOlRlUmXn]o`pcqfqiqlr',
  '配:,5.6/6163545657595;4<4>4@4A4C3E3F3G3I3J3|.C.E.G.J.L.O.Q.S.U.X.Z.^._.b.d.g.i.l.m.p|/D3D7C:B=BAAEAIAJEJHJLJOJTJWJ[J_JcJgJkJn|77797;7<7>7?7A7B7D7F7G6I6J6L5N4O4Q3R3T2U|>6?8?:?<?=???A?C>E>F>H>J>L?N?OAPBQDQFQHP|0b1b3b3a5a6a7a9a:a<a<`>`@`A`B`C`E`F_G_I_|/m1m3m3m5m6m7m9m:l<l<l>l@lAlBlClElFlGlIl|Q3T4V4X3[3^3a3c3f2h2k1m2m4m7l9l<l>kAkCjF|QHSITIUIWHXHYH[H^H^G`GbGcGdGfGhGhFjFlFlF|RITLTOTTTWSZS_ScTgTjXl[l_lclglklnlqjrgrc',
  '酒:303030415151627272737383839494:4:5;5;6<7|/B/C0C1C1C2D3D3D3E3E4F5F5F6F6F7G7G7H7H7I|.h.h0h1h1h2g3f3e3d4c4c5b6a6`7`7_7^8^8]9[|B4D4F4I4K3N3P3S3U3X3Z2^2`2b1d1g1i1l1n1q1|FBFEFFFIFKFNFOFRFTFWFXF[F^FaFcFeFhFjFlFn|GDLCPCTBXA^AcAg@l@oApFpJpOpSpWp]papepjpn|Q5R7R8R:R<R>R@RARCQFQGQIPJOLONOONQLSKTJU|^3_5_7_:_<_>_@_B_D_F_I_J_MaOcOeOgOiOkOlN|H_J_L^N^P^R^T^V^X^Y^]^^^a^c]d]g]h]j]l[n[|HlJlLlNkPkRkTkVkXkYj]j^jajcjdjgjhjkilini',
  '院:,4.4042333637392;2=2>3=5<7<8;::<9>7@7A6C|6C7D8E9F;G<I<J<L=N=O>Q>S>T>V=X<Y<Z:[9[7Z|-4.7.:.=.A.D.G.J.N.P.T.W.Z.^.b.e.h.k.n.q|U.V.V.V/W/W0W1W1W2W3W3W3W4W4W5W6W6W7W7W7|F9F:F;F;F<F<F=F>F>F?E@EAEAEAEBDBDCDDDECE|G:J:K9N9P9S8T8W7Y7]7^7a7c7f7h7j7l7k:j<h=|MENEOEOEQERESDTDTDUDWDXDXCYCZC[C^C^C_C`C|EQFQIQJQMQOPPPSPTOVOXOZO]O_OaOcNeNgNhNkN|QTRUQWQXPZP]O^O`NbMcLeKgJhIiHkFlFmDnBpAq|YR[T[W[Z[^[`[c[f[i[l^n`pcpfphpkpnpqnqlri',
  '終:9.909283747667594:3<3=2?0@/A0C2C3D4E6F7G|B6B9A<?==@<B:E8G6I4K3N1O/R1S3R7Q9P<O>OAN|>H?H?I@I@JAJAJAKAKALBLBMBNBNCOCOCOCPDQDQ|9S:T;V;X;Y;Z;];^;`;b;c;e;g;h;j:k:l:n:p:q|3Z3[3^2^2_2`1a1b1c0c0d/e/f.g.h.h.i-j-k,l|@XAYAYAZA[A[B]B^B^B^C_C`CaDbDbDcDcDdEeEe|U/U1T2T3T4S6R7Q8P9O:O<N<M=L?J@JAIAHBFDFE|W3Z3^3b1e1f3d6c9a<_?^A[DXFVITKQNOOLQISFT|O=P>S?T@VAXBYC[E^F_GaHcJdJfLhMiOkOlPnQpR|TTTTUTVTWUXUXUXVYVZV[W]W^X^X^X_X`XaYaZbZ|QdRdTeTeUfVgXgXhYhZh[i]j^k_l`lalbmcncodp',
  '習:134373:3=2@1C1F1G3G7G:G<G@GCGFGIGLFOCNAL|3:3:4:4:5:6;6;7;7;7<7<8<8<9<9<:<:<;=;=<=|0L1L2L3L3K4K5J5J6J7I7I7H8H9G:G:F;F<F<E<E|P1T2X1[1_0c/f.i.j2j5j8j<j?jBjFjIjLiOgPdN|T8T8T9U9U9V9W9W:X:X:X:Y;Y;Z;Z<[<[<]<]<^<|SJTJTJUJUJVJWJWIXIXHYHYGZG[F[F]F^F^F^E_D|OLOMONNNNONOMOMPMPLQLRLRKSKSJTJTJTJUJUIV|<X=X>Z>]>^>_>`?b?c?d?f?h@h@j@l@lAnAoAqAr|?YBYFXIXLXOXSWVWYV^VaUdUfXf]e`dcdfciclcp|@dAdDdFdGdIcJcMcOcPcRcTcVcXcYc[c^c`bbbcb|ApCpEpFpHpJpKpMoOoPoRoToUoWnXnZn]n^n`nbn',
  '転:/818283858787897;7<7=7?7A7A7C6E6F6G5I5J5|.C/D0E0F0G0H0I1J1K1L1N1O1O1Q2R2S2T2U2V2W|0D3C5C7B:B<A>AAAC@F@H?J?LALCLFKHKJJMJOJR|2L3K4K6K7J8J9J;J<J=J?J@IAIBIDIEIFHHHIHJH|3T4T5T7T7T8T:T;T<S=S?S@SARBRCRERFQGQHQJQ|-b.c0c2b3b5a7a8`:`<`=_@_A^C^E^F^H^J^K^M^|<-=0=3=7=;=>=B=F=J=M=Q=T=X=]=`=d=h=l=o=s|R7T7T7V7X7Y7Z7]7^7`6a6c6d6f5g5h5j5l5l5n5|PKSKTKVKXKYK[J^J_JaJcJeJgJhJjIlImIoIqIrI|`M`P^T^W[YY^X`WcUfThRlTmWlZl^kajdihhkhnh|h^h^h_i_j`kalblclcmdnengohohpiqjqkqlqmqn',
  '進:O.O/O1O2N3M5M6L7K8J:J<I<H>G?FAFAEBDDCEBF|J<J>J@JBJDJFJIJJJMJOJQJSJUJWJYJ[J^J`JcJe|a.a.a/a/`0`1`2_2_3_3_4^4^5^6^6^7]7]7[8[9|K=M=O=P=R<T<U<W<X<Z<]<^;`;b;c;e;g:h:j:l:|[>]?]A]B]D]F]G]I]J]L]N]O]Q]S]T]V]X]X]Z]]|KHMHOHOGQGSGTGVGXFYFZF]F^F`FbFcFeFgEhEiE|LSMRORPRRRTRUQWQXQYQ[Q^P_PaPcPdPfPgOhOjO|K_N_O_Q^S^T^V^X^Z^]^^^`^b^d^f]h]i]k]l]o]|32324343536363747575868697:7:7;8;8<9<:<:|-K/L3K5J7J:I<J;L:O8Q7T7V9X;Z<^;_8a7c5e3g|.h2h5h8h<h?hBiFjIkLlOlSmUoXp]q`qcqgqjqmq',
  '落:/7376797<7@7C7F6J6M6O5S5V5Y5^4a4d4h4k4m5|>.?/@/@0@1A3A3A4A5A6A7A7B8B9B:B<C<C=C>C?|^,^-^.^.^0^1^2]3]3]4]6[7[7[8Z9Z:Z<Y<Y=Y>|6B6C7C7C7D7D8D8E9E9E:F:F;F;F;F<G<G<H<H<I|0P0P1P2Q2Q3Q3R3R3R4S4S5S5T6T6T7T7T7U7U7V|.p/p1p2o2n3m3l4l4k5j6i6h7h7g7f8e9c9c:b:a|PAPAOBODOEOFNFMGLHLJKJJKJLIMHNGOFOFOEPDQ|PFTFWEZD^CaD`G^J]LYOXQUTTVQXOZL]J^F`DbAc|KJMLOMPOROTPVRXSYT[U^V_XbXcZe[g]h^k_l`o`|HdIeJfJgJhJhJiJjJkJlJlJmJnJoKpKqKqKrKsKt|JeLeNeOdRdTdUdXcYc[c^c`cbccdcfchbjalam`o|LqMqOqOqPqRqSqTqUqVqWqXqYqZq]q^q^q`qapbp',
  '葉:4575:5=4@4C4F4I3K3O3Q3T3W3Z2^2a2c2g2i2l2|B,C-D.D.D/D0E1E2E3E3E3E4E5F6F7F7F8F9F:F;|[+[,]-].[.[.[/Z0Z1Z2Z3Y3Y4Y5X6X6X7X7X8X9|.F1F4F8F<F?ECEFEJDNDQDTCXC]C`BdBhBkBoBrB|N<O<O=O>O?O@OAOBOCODOEOFOFOGOIOJOJOKOLOM|_;`<`<`=`>`>`?`@`A`A`B_C_D_E_F_F_G_H^I^J|OLPLQLRKSKTKTKUKVKWKXKXKYKZK[K]J^J^J_J`J|>=@@@C@F@J@M@OASDSGSJSMSPRTRWRYR^RaQdQhR|6_8_;_>_A_C_F^I^K^N^Q^T^V^Y^]]_]b]e]h]j^|NUOVOXOYO[O^O_OaOcOeOgOhOjOlOmOoOqOrOtOv|M^LaJbJcHeFfEhDhBjAk?l=l<n:o8p7q5q3r2s0t|O^Q_SaTbUcWcXeYf[g^h_i`jbkcldmfnhoipkqlq',
  '運:F/F/F0F1F1E2E3E3E3E4D4D5D5D6D7C7C7C8C8C9|F1H1J0M0O/R/T/V.X.[.^.a.c.e.h.j.l.l0j3h3|J9K9M9N9O9Q9R9T9U8V8X8Y8[8]7^7`7a7c7d7e7|HAIBICJDJFJFJGJHJJJJJKJMJNKOKOKQKRKSLTLU|JBMBOARATAWAYA]@_@b?d?g@hAhDgFgIfKeNePdS|KJMJNJOJQJRJTJTJVIXIXIZI[I^H_H`HbHcHdHfH|MTNSOSPSQSSSTSTRVRWRXRYRZR]R^Q_Q`QbQcQcQ|C]F^H^J^L^O]P]S]U]W[Y[][^[a[cZeZhZjZlZnZ|V1W3W7W9W<W@WBWFWHWKWOWQWTWWWZW^WaWdWgWj|232333333344445555666677777777888899999:|-K0L3K5J7J:I<J;L9O7Q7T7V:X<Z=]<_:a7c5e3g|/h3g7g:g=hAhDiGjJkNlQlTnXo[p_qcqfqiqmqqq',
  '開:2.3235383<3@3C3G3J3N3R3U3X3^3a3d3h3l3o3r|30507/9/</=.@.A.D.F.F0F3F4F7F8F;F<F?FAFC|39495969788898:8;8<8=7>7?7@7A7A7C7D7E7F7|3B4B5B6B7B7B9B:A;A<A<A=A?A@AAAAABACADAFA|V-W.W/W0W1W3W3W4W6W7W7W9W:W;W<W=W>W@WAWB|X.^.c-h,l-m2m7m<mAmFmJmPmUmZm`memklpjsgp|X7X7Z7[6]6^6_6`6a6b6c6d6e5f5g5h5i5j5k5l5|X@X@Z@[@]@^?^?`?a?b?c?d?e?f?g?h>i>j>k>l>|@MAMBMDMFLGLILJLLLMKOKPKRKTKUJWJXJYJ[J^J|;Y<Z?ZAYCYFYGYJXKXNXOXRXTXVXXXZX]X_WaXcX|GOHPHRHTHVHXHYG[G^G_FaFcFdEeDgChAiAk?l=l|TMTOUPURUTUUUWUXUZU]U^U`UbUcUeUgUhUjUlUm',
  '集:A*A,A-A.@/@1?2>3=4<5<7;7:8998;7<7<6=4?3@|=7>7>9>;><>>>@>A>C>E>F>H>J>K>M>O>P>R>T>U|S)S*R*R+R,R-R-Q.Q.Q/P/P0P1O2O2O3O3O4N4N5|>7A7B7E7F6I6J6L6O6P5S5T5W5X4Z4^4_4b3c3f3|N7O7O9O;O<O=O>O@OAOBODOEOFOHOIOJOKOMOOOO|?@A@B@D@F?H?J?K?M?O?Q>S>T>V>X>Z=]=^=`=b=|?IAIBHDHFHHHJHKHMGOGQGSGTGVFXFZF]F^F`FbF|?RAQCQFQGQJQLPNPPPRPTPWOXO[O^O`OcOdOgOhO|.^1^5^8^<^?^C]F]J]M[P[T[X[[Z_ZcZgZjZmZqZ|NROTOUOXOYO[O^O`ObOcOfOhOiOkOmOoOqOrOuOv|M^L_JaJbHcFdEfDgBhAi?j=l<l:m8n7o5p3q2q0r|P^R_T`UaWcXcYd[f^g_hahcjckelglhmjnlompoq',
  '業:G-H-H.I.I/I0I1I2I3I3I4I5I5I6I7I7I8I9I:I;|T+U,U-V.V.U/U/U0U1U2U3U3U4U5U6U7U7U8U9U:|92:3:3;3;3<4<4<5<5<6<6=7=7>7>8>8>9?9?:?;|d.d.d/d0d0c1c1c2c3c3c3c3b4b5b5a6a6a7`7`7|,>/?3?7>;>>=A=F<I<M<P<T;X;[;`:c:h:k9o:r:|A@AAAAAAAAAABABBBBCCCCCDCDDDDEDEDFDFEFEF|X=X>X>X?X?X@X@XAXAWAWAVBVBVCUCUCTDTDTETE|;J=J?JAJCIEIGIIIKHMHOHQGSGUGWGYF[F^F`FcF|<S=S@SASCSFSGRIRJRMQOQPQSQTPVPXPZP]O^OaP|3]6^8^<^?]A]E[G[J[MZPZTZVYYY]Y`XcXfXiXlX|MINKOMOOOROTNVNXNZN^N`NbNdNgNiNkNmNpNqNt|J[I^H_GaFcEcCeBfAh?h>j<k;l9m7n7o5p3q2q0r|O[Q^S^T_VaWbXcZd]e^g`hahcjdkflhminkolpnq',
  '漢:333333435353646474757586869797:7:7:8;8;9|.F/F0G0G1G2H2H3H3I3I4J5J5J6J7J7K7K7L8M8M|.l0l1l2l2k3j3i3h4h4g5f5e6d6c7c7b7a7`8_8^|@5B6E6G5I5K5N4P4S4U3X3Z3]3_3b3d3g3i3l3m3|J-K.L.L.L/M0M1M1M2M3M3N4N5N6N6N7N7N8O9O:|^*^+^+^,^-^.^.^/^0^1^2^3^3]3]4]5]6]7]7[8|E>F>F?F@FAFAFBFCGDGEGFGFGFGGHHHIHJHJHKHL|G?I?K?N>P>R>T=W=X=[<^<a<c<e<g<g?fAfCeFdG|JKJJLJNJOJPJRJTJUJVJXJYJ[I]I^I`IbIcIdHfH|FSHTJTKTMTOSPSRSTSUSWRXRZR]R^R`QbQcQeQgR|A^C_F_H^J^L^O^Q^T^U^X^Z]^]`]b]d[g[i[l[m[|U?VBUEUHUKUOURTUTXT]S_RcPfOhMkJlGnEpAq?r|T^V_W`XbYc[c^e^f`gahcidjekglhlinkolpnppq',
  '路:.2.3.3/4/5/7/708090:0;0<1<1>1?1@1A2A2B2C|/31333537282:2<1>1@1A1C1C3C5C7B8B:A<A=A?|2A3A3A4A6A7A7A8A9A:A;A<A<A=A>A?A@@A@A@B@|9C:E;F;H;J;K;M;O;P;R;T;U;W;X;Y;[;^;_;a;c|;O<O<O=O=O>O?O?O@OAOAOAOBOCOCODOEOFOFOFO|/R/S0T0U0V0X0X0Y0[0]0^0_0`0b0c0c0e0f0h0h|,j.j.j0i1h3h3h4g6f7e8e9d:c<c<c>b?aA`A_B_|T-T.S/S1R3R3Q5P6O7O9O:N<M<L>K?J@IAHBGCFD|T3W3Z3_2c2c4c7a:_=^AZCXFVITKRNOPMSJTGWDX|N<O>R?TAUBWDXEZF]H_JaKcLdNfOhQjRlTmUpVqW|J]K^K^K`LaLbLcMdMeMgMhNhNiNkNlNlOnOoOpOq|L^O^P^S]U]W]Y[][^[aZcZfZg]g_gafcffehejdl|OoPoQoSoTnTnVnWnXnYnZn]m^m^m`mamcmcmdlfl',
  '歌:-4.5052534547484:3<3>3@3A3C3E3F3H3J2K3M3|0=0=0>1?1?1@1A1A2A2B2B2C2D2E2E2F3F3F3G3H|2>3>3>5=6=7=7=9<:<;<<<=<><>=>>>@>A=A=B=D|3F4F4F5F6F6F7F7F7F8E9E9E:E;E;E<E<E<E=E>E|F3G5G6G7G8G9G;G<G=G>G@GAGBGCGEGFGGGHGIGJ|*O,O.O/O2O3O5O7O9N;N<N?NAMBMDMFLHLJLLLNL|.X.X.X.Y.Y.Z/[/]/]/^/^/_/_0`0a0b0b0c0c0c|/X1X2X3X4X5X7X7W9W:W<W<W=W=X=Y=Z<]<^<^<`|1b2b3b3b3b4b5b6b6b7b7a8a8a9a:a;a;a<a<a=a|FOGQGSGUGWGXG[G^G`GbGdGfGhGjGlGnFpEpCnAm|X-Y.Y/X1X3X3X5W7W7V9V;U<U=T?T@TASBRDQEPF|VAXAYA[A^A_@a@c?d?f>h>j=l=l>l@lAkCjEiFhG|ZFZIZKZMZOYRYTXVXXXZW^V_UbTcSeRhQiOkNlLn|ZT]V^W^X`Za[b^c_d`fbgchdiejglhlinkolqlrm',
  '聞:/114171;1>1A1E1H1K1O1R1U1X1]1`1c1g0j0m0q|23426281:1<0>0A0B/E/F1F3F6F7E:E<E>E@EBED|2;3;3;4;6;7;7:8:9:::<:<9=9>9?9@9A9B9C9D9|1F2E3E3E5E6E7D7D8D:D;D<D<C=C>C@CACACBCCB|X.Y.Y0Y1Y2Y3Y4Y5Y7Y7Y8Y:Y;Z<Z=Z>Z?ZAZAZB|[/`.e.j-o.p2p7p<pApFpKpPpUpZp`pepjpolqim|[7]7^7^7_7a7b7c7c7d7f6g6h6h6j6k6l6l5m5o5|[A]A^@_@`@a@b@c@c@e?f?g?h?h?i?k?l?l>m>n>|>L@LALCLELGLIKJKLKOJPJRJTJUJXJYJ[I^I`IbI|FNFOFPFRFSFTFVFWFXFYF[F^F^F`FbFcFdFfFgFh|GTHTITJTJTKTLTMTNTOTPTQTRTSTTTTSUSVSWSXS|G^H^I^J^J^K^L^M^N]O]O]P]R]S]T[T[U[V[W[X[|=i>j@jAiCiEhFhHhJhKgMfOfPeReTdUdWcXc[c^c|XKXMXOXQXSXUXWXYX[X^X`XbXdXfXhXjXlXnXqXr',
  '鳴:-B.C.D.E.F.F/H/I/J/J/K/M0N0O0O0Q0R0S1T1U|.C0C2B4B6B7A9A;A<A>A@AAAADAF@G@I@J?L?N>O|1S2S3S3S4R5R6R7R7R8R9Q:Q;Q<Q<Q=Q>Q?P@PAP|W*W*W+W,V-V-V.U.U.T/T/T0T1S1S2R2R3Q3P3P3|J3K5K7K9K<K>KAKBKEKGKIKKKNKOKRKTKVKXJ[J^|M6O5Q5T5U4X4Z4]3_3a3c3d6d7d:d<c>cAcBcEcG|L>N>O>O>Q=R=T=T=U=W=X<X<Z<[<^<^<_<a<b<c<|LHMGOGOGPGRGSGTGUFVFWFXFYFZF[F^F^F_FaFbF|LQOQPQRQTPUPWPYP[O^O_OaOcOdOgOhNjNlNmNoN|J^O^R]V]Y[^ZcZfYjYmXqYq^qboenillkphserbq|=g=h=h=h<i<j<j<k<l<l<l<m<n<n;o;p;q:q:q:q|GeGeGfHfHgHhIhIhIiIiJjJjJkJlJlJlJmJmJnJo|ScSdTdTeTeTfTfUgUgUhUhVhVhViWiWjWjWkWkWl|^a_a_b`b`cacacacbcbdbdcececfcfcgchdhdhdh',
  '横:-B.C/C1C2C3C5B6B7B8B:B<A<A>A@AAABACAEAFA|;.<1<4<7<<<?<C<F<J<N<Q<U<X<^<a<d<h<l<p<s|<C<E<F;H:J9K9M8O7P7Q6S5T4V3X3X2Z1]0^/_.a|?K@L@LALAMAMANBNBOBOCOCODPDPEQERFRFSFSFT|I8K8M8O8Q8S8T7W7X7Z7^7_7a7c7e6g6i6k6l6o6|P.Q/R0R1R3R3R5R6R7R8S9S;S<S=S>S@SASASCTD|c,d-d.d/d0d2d3c4c5c7c7c9c:c<c<c>c?cAcAcB|FFHFJFMFOFQETEVEXD[D^DaDcCeChCjClCoCqCtC|JMKOLOLPLRLSLTMUMWMXMYMZM]N^N^N`NaNcNcOe|LNONRNTMWMZM^LaLcLfKiKlKmNmPlSlVlXl[k_kb|YFZF[H[I[J[L[M[O[P[Q[S[T[U[W[X[Y[[[^[^[`|OWOWQWSWTVVVWVXVZV]V^U_UaUcUdUeUgThTjTlT|ObPbRbSbTbVbWaXaZa[a^a^a`abac`d`f`g`h`i`|TfTgThSiSjRjQkPlOlOmOnNoMpLpKqJqJqIrHsGt|bhchdiejejfkgkhlhliljmknlololpmqnqnrospt',
  '調:5/6/6/6070707171828282939393:3:4:4;5;5;6|+=-=.=/=0=2=3=4=6=7<8<:<;<<<=<?<A<A<C<D<|0I1I2I3I3I4I6I7H7H8H9H:H;G<G<G=G>G?G@GAG|0S2T3T3S4S5S6S7S7S8S9S:R;R<R<R=R>Q?Q@QAQ|0^0_1`1a1b1c2c2d2e2f2g2h2h3i3k3l3l3m3n3o|1_3_4_6^7^9^;^<^=^?]A]B^B_AaAcAdAfAg@h@j|3l4l5l6l7l7l7l8l9l:l;l;l<l<l=l>k?k?k@kAk|K3M7M:M=MAMCMFMJMMLPLTKWKZJ^JbIdHhFkEmCp|N5S4X3_3d2j2o2p7p<pBpHpMpSpXp^pdpjppmsio|TBTBUBWBXBXBZB[B]A^A_A`AaAbAcAdAeAgAhAhA|^7^8^:^;^<^=^>^?^A^A^B^D^E^F^G^H^I^J^K^L|QNSNTNUNWNXNYMZM]M^M_LaLbLcLdLfKgKhKjKkK|TUTUUVUWUXVXVYVZV[V]W^W^W_W_W`WaXbXcXcXd|UVWUXUZU[T^T_TaTcTcTeTgTgUgWgXgZf[f^e_ea|XcXcYcZc[c]b]b^b^b_b`babbbbbcbcbdbebfbgb',
  '親:<.<.<.<.=/=/=0=1=1=2=3=3=3=4=5=5=6=7=7=7|0:1:3:4:5:7:7999:9<9=8>8@8A8B7C7E7F7G7I7|4=4>5>5?5?5@6@6A6A7A7B7B7C7D7D7E7E7F7F7F|D<D<D<D=D=D>D?D?D@CACACACBCBBCBCBDBEBEBF|-J.J0J2J3J5J7I8I:I<H=H?HAGBGDGFFGFIFJFLF|.V/V0V2V3V5V7U8U9U;T<T>T@TATBTDSFSGSISJS|=L>N>P>R>T>V>X>Z>]>_>a>c>e>h>i>l>m>p>q>t|<U<W<X;Y:[9]8^7_7`6b5c4c3d3f1g0h/h.i-j+k|AYAYAZBZBZC[C[D]D]E]E^F^F^F^F_F_G`G`GaHa|P2Q3Q5Q7Q9Q;Q=Q?QAQCQEQGQIQKQMQOQQQSQUQW|R3U2X2[1_1c0f0h1i3i7i:i=iAiCiFiJiMiPhThV|R=T=T=U<W<X<X<Z<[<]<^<_<`<b;c;c;e;f;g;h;|RITITIUIWIXIXIZH[H]H^H_H`HaGcGcGdGeGgGhG|STTTTTUTWTXTXTZT[T]T^T_T`TaTcTcTdTfSgShS|WWWYW[V]U^T`TbTcSeRfPhOiOjNlLlKnJoIqHqFr|_VaXaZa^a`acafahakambocqfqhqkqmqpqqprmrk',
  '頭:.50515354555757494;4<4=3>3@3A3B3D3F3F3H3|/?0@0A0A1B1C1D1E1F2F2G2H2I2J3J3K3L3M3N3O|1@3@5@7?8?:?<>>>@>A=D=F=G=H>HAHBGDGFFGFJ|3L4L5L7L7L8L:K;K<K<K>K?J@JAJBJCJDJFJFJGJ|4T5U5V5V6W6W6X7X7X7Y7Z7Z7[7]8]8^8^8^8_9`|EOFPFQFRESETETDUDVDWDXCXCYCYBZB[A]A^A^A_|.i/j1j2i3h5h7g7g9f;e<d=c?c@bAbCaD`F_G^H^|O2P2R2T2V2X2Y2[1^1`1b1c0e0h0i0k0l0o0q0r0|_3_3_4_4^5^6^6^7^7^7^7^8]9]9]:[:[;[;Z<Z<|S=T?TATBTDTFTHTJTKTMTOTQTSTTTVTXTZT]T^T`|T>W>Z=^=b=d<h<k<m=mAmDmFmJmMmOmSmVmYm]m`|TIUIWIXIYHZH]H^H_H`HbHcGdGeGgGhGiGjGlGlF|TSVSWSXSYS[S]S^R_R`RbRcRdReRgRhQiQjQkQlQ|T^V^W^X^Y^[^]^^^_^`^b]c]d]e]g]h]i]j]l]l]|YdYeXfXgXhWhVhUiUjTkTkSlRlQmPmOnOoOoNpMq|hfhfigjhkhkhlililjmknlnlolpmpnqnqoqprqrq',
  '顔:>-?.?.?.?.?/?0?0?1?1?2?2?3?3?3?4?4?5?5?6|273747677787:7<7<7>7@6A6B6D6E5F5H5I5J5L5|7;7<7<7<8=8=8>9?9?9@9A:A:A:B:B;C;D;E;E;F|G8G9G:G:G;G<F<F=F=F>F?F@E@EAEADBDBCCCDCE|1H3H4I5H7H8H:H<H=G?G@GAGCFEFFFHFJFJFLFNF|3I3J3M3O3Q3S3U3W3Y2[2^1`1c0d/f/h.j.l,n+o|FLFMFOFOEOEPDQCQBRASAS@T?T?T>U=U<V<V;W:W|HWHXHXGYFZF[E]D]C^B^A_A_@`?a>a=b<b<c:c9c|JbJcJdIeHfFgFhEhDiBjAkAk?l>l=m<n;n:o8p7p|R3T3U3V3X3Y3[3^3_2a2c2c2e1g1h1j1l1m1o1p1|`4`4`5`6`6`7`7_7_7_8^9^9^:^:^;^;]<]<]<[<|U>V@VAVCVEVGVIVJVLVNVOVRVTVUVWVXV[V^V_Va|W?Y?]>`>c=f=h<k<l?lAlDlGlJlMlOlSlUlXl[l^|WIXHYHZH[H^H^H_H`GbGcGcGdGfGgGhFhFjFkFlF|WRXRYRZR[R]R^R_Q`QaQcQcQdQeQgQhQhQiPkPlP|W^X^Y^Z^[^]^^^_^`^a^c^c^d]e]g]h]h]i]k]l]|[c[d[eZfYgYhXhXiWjVjVkUlTlTlSmRnQnPoOpOq|gchdheieifjgjhkhlhliljljmkmlnlnmomonpopp',
  '病:R+R,R,S-S.S.S.S/S0S0S1S2S3S3S3S4S5S5S6S7|:8<9@9B8F8H8J7N7P7S7V7X7[6_6b6d6h5j5m5p6|<9<<<?<B<F<H<K<O<Q<T;X;Z:^9b7d7g5j3l2o/q|.A/A/B0B0C1C1C1D2D2E3E3F3F3F3F4G4G4H5I5I|*Z+Z,[-[.Z.Z/Y0X1X2X3X3W4V5V6U6U7T7T8T9S|FEGFJFKENEOERETDUDXDYD]D^CaCcCeCgChCkClC|DTEUFWFXFZF]F^F`FbFcFeFgFhFjFlFmFoFqFrFt|FUJUNURTVTZT_TcShSlRnUnYn^ncngnjnnmrjrgp|VFWHWJWLWNWPWRVTVVUXTZT]T^S`QbPcOeNgLhJi|X[Y]Y]Z^[^]^^_^_^`_a`a`bacbcbccdcecfdgdh',
  '最::.:.;0;1;3<3<5<6<7<8<:<;<<<=<>=@=A=B=C=E|</?/B/E.H.K.O.R.T.X.[-_-c-d/d3c6c8c<b?aB|<8?8A7C7E7F7I7J7L7O7P7R7T7V7X7Z6]6^6a6c6|>A@AAACAEAGAIAJALANAOAR@T@U@W@X@Z@^@_?a?|,J/K3K6K:J=JAJDJHJKJOIRIVIYI^HaHeHhHlHoI|7M8O8P8R8T8U8W8X8Z8]8^8`8b8c8d8f8h8i8k8l|9T:T;T<T<T=T>T>T?T@TATATBTBTCTDTETFTFTGT|9`:`;_<_<_<_=_>_?_@_A_A^B^B^C^D^E^F^F^G^|/p1q3p3p5o6n7n8m:l;l<l>k?jAjAiChDhFhFgHf|FLHNHPHRHTHWHXH[H^H`HcHdHgHhHkHmHoHqHsHv|RTUTXT[S^SbRdReTdWcZa^``^c[eYhXiUlSmPpNq|OZQ[S]T^V_XaYc[c^e_g`hbjckelgnhojqlqnrps',
  '争:J*J+I-H.G/F0F2E3D3C5B6A7@7?8>9<:<;:<9<7=|F3H3J2M2O1Q1T0V0X/Z/]1Z3X5X7V8T:S<Q>P@OA|:E=EAEDEGDKCOCRBUAXA]A`@cAcDcGbJaN`Q_T^X|.Q2R6Q9Q<P@PDOGOJONORNUNXM^MaLdLhLlKoKrK|:]<^>^A]B]E]F[I[J[M[OZQZSZUYWYYY[Y^X`XcX|OFOHOKONOPOTOVOYO]O_OcOeOhOkOmOqOsLsJqHp',
  '伝:<3<4<7;8::9<8=7@7A6C5E4F3H2J1K0M/O.P-R,T|7E8F9I9J9M9O9Q9T9V9X9Z9^9`9b9d9g9i8k9m9p|H7J7K7N7O7Q7S7T7V7X6Y6[6^6_6a5c5d5f5h5i5|AJDJFJIJKJNJPJSJVIXI[I^HaHcHfHhGkGmGpGrG|WLWOUSTVRYP^O`McJgIiJlMlPjTiXh[h_gcefdjc|eZf[g]h^h^h_i`jbjckcldlelgmhmhninjololom',
  '共:6B9C<B>BAADAFAIALAO@Q@T?W?Y>]>`>c=e=h=k=|B1C3D4D7D8D:D<D=E@EAECEEEGEIEJELENFPFRFT|Y-Z.Z0Z3Z4Z6Z8Y:Y<Y>Y@YBYDYFYHYJYLXNXPXR|.V1W4W8V<V?UCUFTJTNTQTTSXS]R`RdRhQkQoQrR|E^E`EaDcCcBdAfAg@h?h>j=k<l;l:m9n8o7p7q5q|Z_]`^a^b`cacbdcecfdhfhgihkhlilinjokqlqls',
  '好::.;1;4:8:<9?8B7F7J6M5P4T3W7X:Z<]@_BbDdFh|D@EBDECGCJBMAOAR@T?W>Y<]<_:b8d7f6h3j2l0n|*I+J-J.J0I2I3I5H7H8G:G<F=F?FAFBFDEFEGDID|N3P3R3T3W3Y2]1_1a0c0f/h0h2f4d6c7b9`<^=]?|ZA]B^E_H`JaMaPbSbVbXb]b_bcae`h`k^m]oXnWl|HNJNLNONQNTMUMXLZL^K_KbKdJfJhJkJmJoJqJtK',
  '成:7<8?8A8D8G8J7L7O7R7T6X6Z5^4a3c2f1h/k.m,o|9><>>>A=C=F=H<K<N<P<S<U<X;[;^;a:c:f:h:l:|9P<P>OAOCOFOHNJOKQJTJVJXI[I^HaGcFfEhBh@g|P*R.S3T8T<UAVFWJXOYS]W^[a`cdghikmnqqsnri|hGhJgLgNfPdScTcWaX`[^^^_[bYcXeVgThSjQlOl|a,b,b,c-c-c-c.d.d.e.e.f/f/g0g0h1h1h2h2h3',
  '老:<<=<?<A<B;D;F;G;I:K:M:O9P9R9T9U8W8X8Z8]8|K,L.L.L0L2L3L4L6L7L9L:L<L=L?L@LALCLELFLG|0J3K7K:J=JAJDIGIJHNHQGTGXG]F`FcFgFjFmFqF|e0d4b7_;]>YAWDTGRJOMLPISFVCX@[=^:a7c3f0h|eSeTdTcVcVaW`X_X^Y]Z[[Y[X]X^V^U^T_S`R`Pa|LUMXM]M`McMgMjMmOpQqTrXr[r_rcrfriqlolllh',
  '位:<1<3<4<7;8::9<8>7@7A6C4E3F3H1J0K/M.O-P+R|7E8F8I8K8N8O8R8T8W8X8[8^8a8c8e8h8j8l8n7q|V/W/W0W2W3X3W4W5W6W7W8W9W:W;W<W=W>W?W@WA|CCFCGCJBLBNBPARATAWAXA[A^@`@c@e@g?i?l?m?|JIJJJKKMKNLOLQMRMTMTNVNWOXOZO[O^O_O`ObPc|eDeFeGeIeJdLdNcOcQcScTcVbXbXaZa]`^```b_c|?jAjEjGjJiLiOiRhThXhZh^hahchfhiglgngqgth',
  '初:8+8,9,:,:-;-;.<.<.<.</=/=0=1>1>2?2?3?3@3|.<1<5<8;<:@9C7F7F;E>BA@D>G<J9M7P4S2U/X,Z|<K=M=O=Q=S=U=W=Y=[=^=`=c=d=g=h=k=l=o=q=s|HEIFHFHFHGHGGHGHFIFIFJFJEJEJDKDKCLCLBMBM|AOAOAOBPBPCQCQDRDRESESFTFTFTGUGUGVHVHWIW|NASAXA^@c?g>l=q>qBqGpLoQmUlZj`hdgidm`o[l|]C]F[H[JYLXOXQWTVUTXTYS]Q^OaOcMeKgJhHjFl',
  '別:33333445464747595:5;5<6<6>6?6@6A7A7C7D7E|447383;3=3@2A2D2F1H1J0M0O1O3O5O7N9N<M=L@|7C9B:B<B<B>B?B@BAABADAEAFAGAIAJAKALANAOA|@KCLFLIMKNNONQMTLWKYJ^I`HcFeFhDjBl@o=n<l|@EAF@H?J>L=N<O<Q;S:T9V7X7Y6[4^3_2a1c/c.e|[7]9^;^<^>^@^A^C^E^F^H^J^L^N^O^Q^S^T^V^X|n.o1p5p8p<pApEpHpLpPpTpXp]papdphplnpkohl',
  '利:I-H.G/F0E1D3B3A4@4>5<6;7:78778594:3:1;/;|,G.G/G2G3G5F7F9F;F<F?EAEBDDDFDHCJCLCNCOC|@7A:A=A@ACAFAJAMAPATAVAYA^AaAdAhAjAmAqAt|@F@G?J>K=M<O<P;R:T9U7W7X6Z5]3^3_1a0c.d.e|DLDLEMFMFNFNGOGOHOIOIPJPJQJQJRKSKSLTMTMT|Y8Z:Z<Z=Z?ZAZCZEZFZHZJZKZNZOZQZSZTZVZXZZ|m+o/o3o7o<o@oDoHoLoPoUoYo^ocogokoonskrho',
  '努:=+=.=0<3<4<7;9:<9>8@7B6E7F9G<H=I@JBKDMFO|G4G6G8F:F<F=E@DACCAEAF?H>J<J;L9M7O6O4P3Q|,=.=/=1=3<4<6<7<9;;;<;>:@:A9C9D8F8G7I7J7|P1T1W0Z0^/b.e.h.j0h3g6e9c<a>_A]CYFWGTIQJ|R9T:T;V<X<Y>[?]A^A`BbDcEeFfFhHiIkJlJnKpL|<X?YCXGXJXOXRWVWZV^VbXa]_`^c]hZkXnUqRrOq|OOOPOSNUMXLYK]J^IaGcFeEgChAj@l>m<n:p7q6q',
  '労::3:4;4;5<5<6<6<7=7=7>7>8?9?9@:@:@;A;A<A<|J/J0J0K1K1L2L3M3M3M4N4N5O5O6O7O7O7O8O9P9|d.e.e/d0d1c2c2c3c3b4b5a6a6`7_7_8^9^9^:^;|3B3C3D2E2F2F2G2H1I1J1J1K0L0M0N/N/O/O.P.Q|3F7E:E>DADECICLCPBTBWB[A_AcAgAjAnApDmFkI|:T>TBTFTJSOSSRWR[QaQcTcXa]_a^d[hYlWpSqPn|MHMJLMKOJRJTIWGYF]E_CbAc@f>h<j:l8m6o3p2q',
  '命:M*L-K/J2I3G6F8D:B<A>?@<A;C9E7F5H3J1J.L,N|O.O0Q2S3T4V6X7Z9]:^<`=b?c@eAgChEjFlGnHpI|ADCDDDFDFDHDJCJCLCMCOCOBQBRBTBUBVAXAXAZB|3O4O5P5R5S5T6T6V6W6X6X7Z7[7]7^7_7`7a7b7c|6Q7P9P;P<O?OAOBODOFOGOIOHRHTGUGWGXFZF]F^|7a8a9a:a;a<a<`=`>`?`@`A`A`B`C_D_E_F_F_G_|OOQOTOWOYN]M`McLeLgNfQfTeVdXc]c_bbad^e[c|QOSQSTSUSWSYS[S^S`SbScSfShSiSlSmSoSqSsSv',
  '放:=.>.>/?0?1?1?2?3?3?4?5?6?6?7?7?8?9?:?:?;|-=.=0>2=3=6=7=9=;<<<><@<A<C<E<F;H;J;K;M;|=H@HCIFIHJIMHPGSFVFXE[D_BbAd@g?i=l;m8l6k|=?=A=C<E<G<I;K:M9O8Q7S6T5V3X3Y1[/^._,a*b|Z.Z0Z3Y4Y6X7X9X;W<V>U@TATBTDSFRGPIOJOKNM|VCWCXCZC]C^C_BaBbBcAeAfAhAiAjAl@m@n@p?q@|eEfGeJdMcOcRbT`X_Z^^[_YbXdVfThRjOlMmJoHq|SNTOVQXSYTZV]X^Z`]a^c`dbfcheigjhljnlpmqn',
  '昔::<<<?<A<C<F<G;J;L;N;P:S:T:W:Y9[9^9a9c9e9|D2E3E3E5E6F7F8F:F;F<F=F?F@FAFBFDFEFFFGFI|Z.Z.Z0Z2Z3Z4Y6Y7Y8Y:X;X<X>X@XAXBXDXEWFWH|.K1K4L7K<K?JBJFJJJMJQITIXH]H`HcHhGkGnGrH|ATAVAWAXAZA]A^A`AbAcAeAgAhAjAlAmAnApAqAs|BUFUHTKTNTQTTTWTZT^T_W_Y_^^`^c^f^i^l^o^r|CcEcFcGcHcJcKcLcNcOcPbRbTbTbVbXbXbZb[b^b|CqDqFqGqHqJqKqLpNpOpPpRpSpTpVpWpXpZp[p^o',
  '注:3/4/50506061717272828393:3:3;4;4<5<5<6<7|,C-C.D.D.D.E/E0F0F1F1F2F2G3G3H3H4I4J4J5J|.n/n0n1m2l3k3j3h3h4g5e5d6c6b7a7`7_8^8]9Z|P.Q.R.S.T.T/T/U0V0V1W2X2X3X3Y3Z4Z4[5[6]7|ECFCICJCMBOBQBSBUAWAYA[A^A`AcAdAgAhAkAlA|XEXFXHXJXLXNXOXRXTXUXXXYX[X^X`XbXdXfXhXj|IUJVLVNUOUQUSUTTVTXTZT]T^T`TbTcSeSgShSjT|=l@lClFlIlKlOlQlTkWkYk^k`jcjfjijljoiqjuj',
  '育:N+N,N,O-O-O.O.O.O/O0O0O1O2O2O3O3O3O4O4O5|-8093978;8>7B7F7I7M6P6T6X5[5`5c4g4k4n4q5|K9J<I=F@EABC@F>G?JAIEHGHJGMFOFSEUDXD[C^B|X<X=Y=Z>[?[?]@^A^A^A_B`B`CaDbEbFcFcFcGcH|BOCPDRDTDVDXDZD]D^DaDcDeDgDhDkDlDnDqDrDt|DOGOKOOOSNVMZM^N_Q_T_X_]_a_d_h_l_p^sZrXo|EYFYGYIYJXKXLXNXOXPXRXSXTXVXWXXXYX[X]X^X|EcFcGcIcJcKcMcNcOcPcRcScTcUcWbXbYb[b]b^b',
  '指:.B/B1B3B4B6B7A8A:A<A=A>A@AA@C@E@F@G?I?J?|>+?.@3@7@;@?@C@G@K@O@S@W@[@`@d@h@l?q<q9o|.Z0Z2Z3Y4X5X7W7V8U:T;T<S=R?Q@PAOBOCNEMFL|j/i0h1h2f3e3c4c5a5`6^7^7[7Y8X9W9V:T:T;R<|O-P/P3P6P9P<P?QBRFUFXG[G_GcGfGiGlFoFqCq@|RRSTSUSWSXSZS]S^S`SbScSfShSiSkSlSnSpSqSs|TTWTYS]S`RcReRhQjSkUkXk[k^kakdkgkiklkokq|TbUbVbXbXbYb[a]a^a_a`aaabac`d`e`g`h`h`j`|TqUqVpXpXpYp[p]p^p^p`oaobocodoeogohohojo',
  '洋:3/3/4050506171727282839393:3;4;4<5<5<6<7|.B.B/B0C1C1C2D3D3D3E4E5F5F6F7F7G7G7H8H8I|,m.m.l/l0k1j2h3h3g4f5d5c6c7a7`8_9^:];[;Y|J.J.J.K/K/K0L0L1M1M2N3N3O3O3O4O5O5O6P7P7|h,h-h.h.g/g0f0f1e2e3d3c4c4c5b6b7a7`7_8_9|F=H=J=K=N=O<R<T<V<X<Z<]<_<a;c;e;g;i;k;m;|JLKLMLOLPLRLTLULWKXKZK]K^J`JbJcJeJgJhJjJ|A^D_F_I^K^N^P^T^V^X][]^]a[c[f[h[kZmZpZr[|X>YAYDYFYJYLYOYRYTYXYZY^YaYcYgYiYlYoYrYu',
  '神:9/90:0:0;1;1<1<2<2<2=3=3>3>3?3?4?4@5@5A6|.B1C4B7A:A=@A?C@BCAF?H<J;M8O7R4T2V/X-Z*]|<M=O=P=R=T=V=X=Y=[=^=`=b=c=e=g=i=k=l=n=q|>L?L?M@MANANBOBOCODPEPEQFQFRGSGSHTITIUJU|M;N<N=O?OAOBODOFOGOHOJPKPMPOPPPRPTQTQVQX|O<R<U;X;]:`9c9g8j8m7q7s:r=rAqDqGqJpNpPoT|PHRHTGUGWGXGZG]F^F`FbFcFeFgFhFjFlFmFoEqE|RUTUTTVTXTYTZT]T^T`TaTcTdTeTgThTjSkSlSnS|_*a.a2a6a:a=aAaF`J`M`Q`U`X`^`b`f`i`m`q`v',
  '追:Y+X,X-X.X.W.V/U0U1T1T2S3R3R3Q4P4O5O5N6M6|J7K8K;K=K@KBKEKGKIKKKNKPKSKUKXKZK]K_KbKd|M;O;P:R:T:U9W9X9Z8]8_8a7c7c9c;c<c>c@bAaC|MFNFOFPFQFSFTFUFVFWEXEYEZE]D^D_D`DaDcDcD|LROQPQRQTPVPXPZP]O_OaOcOeOfPfRfTeVeXdZd]|L`N`O`P`R_S_T_U_W_X^Y^Z^]^^^_^a^b^c^d^f^|0213132333333333445454656576767677878797|.O1O3M5L7J:J;K:N8P7S6T6W8Y:[;^8`7b4c3e0g|.h1h5g8h<h?hBiFjIkLlOlSmVnZo^pbpeqhqlpoo',
  '戦:.5.5.6.6/7/70707081819292:2:3;3<3<3<3<3=|717282939393:4:4;5;5<6<7<7<7<8=9=9=:=;><|K/K0K1K1K2J3J3J3J4J5I5I6H7H7G7G8F8F9F:F:|0B1C1D2E2F2G3H3I3J3K3L3N3O3O3P4R4S4T4U4V|2C4C7B8B;A=A@ABADAF@I@KAKBKEKGJJJLJOJPIS|4K5K7K7J8J:J;J<J=J>J@JAJBICIDIFIFIHHIHJH|5T6T7T8T9T:S;S<S=S>S?RARARBRCRERFRFQGQIQ|-_.`1`3`4_6_7_9^;^<^>^@^A]C]E[F[H[J[KZM[|=C>E>G>J>L>O>Q>T>V>X>[>^>a>c>f>h>k>m>p>r|OFQFRFTFUFWFXFYE[E]D^D`CbCcBdBfAgAhAjAkA|V.X2X6X:Y>YBZF[J^O^S`Wb[c_echgjjmmqprmqi|hIhKhNgOfQdTcUbWaX_[^^]_ZaXcWcUeTgQhOiNj|b1c1c2c3d3d3e3e4f4f5g6g6h7h7h7h8i8i9i:j;',
  '良:L*M*M+M,N,N-N.N.N.N/N0N1N1N2N3N3N3N4N5N6|<7?8B8E7H7K7O6R6U5X5[5_5a7a:`=`A_D^G^J^M|?CACBBDBFBGBIAJALANAOAQASATAVAXAY@[@^@_@|?NANBNDNFNFMHMJMKMMMOMOLQLSLTLVLXLXLZK]K|=8><>@>D>H>K>O>T>W>[>`>c>h>l>oAqEnGlJiNg|gNgOgOfPeQdRcScTbTaTaU`V_W^X^X]X[YZZYZX[|FUIVKWNXOZR[T^V_XaZc]d_fahchejglimlnnpqq',
  '特:47494:4<3<3>3?3@3A2B2D1E0F0G/H/I.J.K.L-M|3E5E6D7D8D9D:D;C<C=C>C@CABABCBDBEAFAGAHA|<.=2=5=9=<=@=D=G=J=O=R=U=Y=^=a=e=h=l=p=s|-^.^/^1]2[3Z4Y6Y7X8X9W;V<U=T>T@SARBQCPEP|M9O9P9R9T8U8W8X8Z7]7^7_7a7c7d7f7h7i6k7l7|Z,[-[.[/[1[2[3[5[6[7[8[:[<[<[>[@[A[B[C[E|HGJGMGOGQGTFVFXFZF^F`FbEdEgEiEkDmDpDrDtD|JTMTOUQTSTUTWTYT[T^S`ScSdSgRhRkRlQoQqQsR|eGgJgLgOgRgTgWgYg^g`gcgeghgkgmgpfrdsbq`p|T]T^U^U^U^V^V_V_W_W`W`XaXaXbXbXcXcXcXcXc',
  '便:<.<0<2;4:697897;6=5?4A3B3D1F0G.I.J-L+N*O|6A7D7F7I7K7N7P7T7V7X7[7^7a7c7g7i7l7n7q7s|G2I2K2M2O2P2S2T1V1X1Z1]0^0a0c0d/g/h/j/l/|F=F>F@FAGBGCGDGFGFGHGIGJHKHLHNHOHPHQHRIT|G?J>M>P>T=W=Y<^<a<d<g<j<m<n?mBlElHlKkNjQ|HHJHLGNGOGQGSFUFWFXFZF]F_FaFcFdFfFhEjElE|IQJQLPNPOPQPSPTPVOXOZO]O^O`ObOcOeOgOhOjO|X3Y6Y:Y>YBYFYJXNXRXVWYV^TbSfQiOlKoHqEsAu|GXJYL[N]P^R_TaVcXcZe]g_hajckelgniokqmqpr',
  '働:;0;3:496887:7<6>5@4A3D3F2G0I/K.M-O,P*R)T|4F5H5J5L5O5Q5S5U5X5Y5]5^5a5c5e5h5j5l5n5q|S-S.R/Q0P1O1N2M3L3J3J4I4G5F6F6D7C7B7A7@8|;?<?>?@?B?D?F?G>I>J>L>N=O=Q=S=T=V<X<Y<[=|>G?H?I@J@J@K@L@MANAOAPAQARASATATAUAVAWAX|@HBHDGFGHGJFLFOFPFSFUFWFXGXJXKWNWOVRUTUV|AOCODOEOFOGOHOIOJNKNLNMNONONPNRNSMTMUMVM|BWDWEWFWFWGVHVIVJVKVLVMVNVOUOUPUQUSUTUTU|J6K8K;K=K@KBKEKHKJKMKOKRKTKWKYK]K_KbKdKg|?`@`A`B`D`E_F_G_I_J^K^L^N^O^P^Q^R^T^T]V]|<l>l?lAlBlCkEkFjFjHiIhJhKhMhNgOfPfReSeTd|^FcFfFiFlEpDsEsIsLrOqSqWpZo^nbmelhklhmel|g3h7h:h=gAgEfHeKdOcRcUaX`]^`]cZfXhVlTnRq',
  '意:L*M*M+M+N,N,N-N-N.N.N.N.N/N/N0N0N1N1N2N2|74:5<4>4A4C4F3G3J3L3O3Q3S3U3X2Z2^2_2b2d2|@7@7A7A8A9A9A:B:B;B;B<C<C<C=D=D>D>D?D@D@|Y4Y5Y6Y7Y7Y7X8X8X9X:X:X;W<W<W<V=V>V>U?U@|-C0D3D7C;C?CBBFBJBMAPATAXA[A`AcAgAk@nArA|;J<K<L<M<O<O<P<R<S=T=T=V=W=X=Y=Z>[>]>^>_|<K@KBJEJHJJJNJPJSJVIXI]I_I`K_N_Q^T^W^Y]]|>T@TATCTESFSHSJSKSMSORPRRRTRURWRXRZQ]Q^Q|?]A]B]C]E[F[H[J[J[L[N[O[QZSZTZUZWZXZZZ]Z|3h3i3j3k2k2l2l2m1m1n0o0o0p/q/q.q.q.r.s-s|=g?hAkClEnGpIqKrNsPtTtVuXu[u^ubudugseqco|LcLdLdMeMeMeNfNfOgOgOgOhPhPhQhQhRgRgRgSf|hchchcididjdjekekflglglhlhmhmhninjojokok',
  '味:*@+A,A,C,D,F,F-G-I-J-K-L-N.O.P.Q.R.T.T.V|-A.A0A3@4@6@7?:?<?=??@@A?D?F>G>I=K=M<O<Q|.S.S/S0S1S2S3R4R5R6R7R7R8R9R:R;Q<Q<Q=Q>Q|G=I=J=L=N=O=Q=S=T<V<X<Y<Z<]<^<`;b;c;e;g;|CMFMHMJMLLOLPLSKUKWKYJ]J^JaJcJfJhJjIlInJ|U,W/W3W7W;W>WBWFWJWNWRWUWYW^WbWfWjWmWqWv|TLTOSPRRPTOUNWMXKZJ[H^G_FaDbBcAd?f=g<h9i|XLXNYO[P]R^T_TaVbXcYdZf]h^h_jakclcnepfqg',
  '勉:<,<.<.</;1:2:39485767767594:3;3<2<0=/>.?|;3<3>3A3B3D2F2G1I1J1K3J4I6H7G8F:E<D<B>A@|3A3B3C4D4E4F4F4G4I5J5J5K5L5M5N5O5O6P6Q6R|5B7B9A<A=A@AAADAF@H@J@M?O@OBODOFNHNJMMLO|ABABACADADAEAFAFAFAGAHAIAIAJAJAKAKALAMAN|6O7O8O:O;O<O=O>O?OAOANCNDNENFNGNHNJNJMLM|<R<T;U;W:X:Z9]8^7_7a6c5c4e3g3h1i0j.l.l,m|CPETEXE]DaDeDiElGpJqOqSrWr[r_rcqhqlqnnoj|UHXH]H`GcFgFjEmEpFpJoMnPmTlWkZi^hafcce`c|c5c7c:c=b@bBaF`H_J^M^P[SZUXXXZV^T_SbQdOf',
  '庭:N+O+O,O-O-O.O.O.O/O0O0O1O2O2O3O3O3O4O5O5|387899<8?8B8E7H7J7N7P7T6V6Y6]6`5c5f5h5l5|697<7?7A7E7H7J7N7P6T6V5Y4^3`3c2f0h.k-m+o|d<d=c>c?b@aA`A_A^B]B[CZDYDXEWEVEUFTFSFRF|OPPPRPTPUPWPXPZO[O^O_OaOcOdOfOhOiNkNlNmO|]F^F^H^I^J^K^M^N^O^P^R^T^T^V^W^X^Y^[^^^^|Q`S`TaU`W`X`Y`[`^`^_`_a_c_d_e_g^h^i^k^l^|<E=F?FAEBECDECFBGCGEGFFGFIEJDKDMCOBPAQAS|ATCSERGQJQJSJUIXHZG]F_EbDcBfAh@i>k<l;n8p|:[=]@^B_EaGbJcLdOfRhThWjYk]l_nbodphqjrls',
  '息:O*O+O,O-N.N.M.M/L0L1K1J2J3J3I3I4H5G5G6F7|A7A9A;A<A?AAABADAFAHAJAKAMAOAQASATAWAXAZ|B9F8I8K7O7R7U6X6]5^7_;_>_A^D^G^J^N^Q^T^X|BCCCECFBHBIBJBLAMAOAPARASATAVAW@X@Z@]@^@|BNDNEMFMHMILJLLLNLOKPKRKSKTJVJWJXJZJ]J^J|BXDXEXFWHWIWJWLVMVOVPVRVSUTUVUWUXUZT[T^T|6e6f6g5h5h5i4j4j4k3l3l3m3m2n2o1p1p0q/q/q|<c?fAhCkFmHoKqNqQrTsXt[t_ucufuiultmqkohm|O`O`OaOaObObOcPcPcQcQdQdReReSeSeTeTeTdTd|h^h^i^j^j_k_k`l`lalambmcncncocodpepepfqg',
  '旅::0;1;1;2<3<3<3<4<5<6<7<7<7<8<9<:<;<;<<<<|,?.?/@1?2?3?5?6>7>9>:=<===><@<A<B<D<F;F<|;J=J@KBLENEPETDVCXB[A^Aa@c?f>h=k<m:o7p6m|;A;C;E;G:I9K8M8O7Q7S6U5W4X3Z2^1_/a.c-d,f|R.R/R1Q3Q3P5P6O7O8O:N;N<M=L?K@KAJBJDIEHF|Q<S<T<U<W<X;Y;[;^:^:`9b9c8d8e8g7h7i7k7l7|Z=[?ZAYBXDXFXGWIUJTLTNSORQPROTNUMVKXJXIZ|UOVPWRWTWVWXWYW]W^W`WcWdWfWhWjWlWnWpWqWt|kDkEkFjFjGiHiIhJhJhJgKgLfMeMdNdOcOcOcPbQ|[P^Q^S`TaUcVcXdXeZg]h^h_i`kblcldmfogphqi',
  '流:1122323232334343535364647575767686878797|,B-C-C.C.D.D/E/E0E1F1F2F2F3G3G3H3H4I4J4J|-l.l.l/l0k0j1i2h2g3f3e3d4c4c5b5`6_6^7^7]|S-S-S.T.T.T.T/T/T0T1T1T2T2T3T3T3T3T4T5T5|@7B7E7F7I7K7N7O7R6T6W6X5[5^5a5c4e4h4j4l4|P9O<N>MAKBJEHFFIFJIJKJOIQHTGVGXF[F^FaEcD|]<^=^=_>`?`@a@bAcAcBcBdCdDeEfFfFgGgHhIhJ|GQHSHTGVGXGYG[F^F`FbFcEeDgChBiAkAl?m=o<p|ROSPSQSSSTSVSXSYS[S^S_SaScSdSfShSiSkSlSn|_L`O`Q`T`W`Y`^```c`fahbkclgmimlmolqlrirf',
  '消:5/6070707171819292:2:3;3;3<3<4<4<5=5=6>6|0B1B2B2C3C3C3D4D4E5E6F6F7F7F7F7G8H9H9I9I|0n1n3m3l3l4k4j5i6h6g7f7e7d8c8b9a9`:^:^;]|X,Y-Y.Z/Z0Z2Z3Z4Z6Z7Z8Z9Z;Z<Z=Z?Z@ZAZBZD|F5F5G5G6H6H7I7I7J7J8J8J9J9K:K:L;L<L<L<M=|m/m0m1m1l2l3l3l4l4k5k6j7i7i7h8h8h9g:g:f;|MDNFNINKNNNPNSNTNWNYN]N_NbNdNgNiNlNnNpNr|OFSEWD[D`CdBhCiFiJiOiSiWi[i`idihiliqfqcn|OPPPQPSOTOUOWOXOYOZO]O^O_OaObOcOdOfNgNhN|O]P]R]S]T]U]W[X[Y[Z[][^[_ZaZbZcZdZfZgZhZ',
  '員::.;.</<0<1<2<3<3<4<5<6=7=7=9=:=;=<><>=>>|<.?.A.D.F.J-L-O-R,T,W,Y+^+`+c+c.c1b3a6`8|><@<B<D<F<G<I<K<M;O;P;R;T;V:X:Y:[:^:`9b9|=D>F>G>J>K>M>O>P>S>T>V>X>Y>[>^>`>b>c>e>g|?EBEFEJDMDPDTCXC[B_BbEbHbKbObSbVbZb^bbbf|?OAOBODOFOHOJOKNMNONPNRNTNUNXMYM[M^M_MaM|?YAYCXEXFXHXJXKXMXOXPXRXTXUXWXXXZX^W_WaW|?eAeBeDdFdGdJdKdMdOdPcRcTcUcWcXcZc]c^c`c|EiEjDlClBlAmAn@o?o>p=q<q<q:r9s8s7t7u6u5v|Zi[i]j^k^k_l`lambmcncodpeqfqgqhrhsitjukv',
  '都:394969797999:9<9<8>8?8@8A8B8D8E7F7G7I7J7|?,@-@.@/@0@2@3@4@5@7@7@9@:@<@<@>@?@A@A@C|*F-F/F1F3F5F7E:E<E>EADBDEDFCICKCMCOCRCTC|O0O3N6L8J:I<G?FADDAF@H>J<M:O8Q6S4U2W/X-[|9Q:R:T:U:W:X:Y:[:]:^:`:a:c:d:e:g:h:i:k:l|;P=O@OBOEOGOJOKNMOMRMTMWMYM]M_MbMdMgMiMl|;]<]<[=[>[?[@[A[B[C[DZEZFZFZGZHZJZJZKZLZ|;i<h<h=h>h@hAhAhBhChDhEhFhFhHhIhJhJhKhLh|Y4[5^5`4b4d3f3h3j3l3m4m6l8l:j<i=h@hAgCfE|fEhFhHjIlJlLmNoOpRpTqUqXqYq[p^o`malbiaha|Z6[8[<[?[B[F[I[L[O[S[V[Y[^[a[d[h[k[n[q[u',
  '動:I.H/G0F1E2C3A3A3?3=4<4;59586765747371707|,?.?/?2?3>5>7>8=;=<=><@<A<D<F<G<I<J;M;O<|.G/H/I0J0J0K0M1N1O1O1P2Q2S2T2T3U3V3W3X3Y|0H3G5G7G9F<F>FAFCEFEHEJDLENGMJMLLOKPKSJU|2O3O5O6O7O8N:N<N<N>N@MAMBMDMEMFMGLILJLKL|3W5W6W7V8V9V;V<V=U>U@UAUAUCUDTFTFTHTITJT|=7>9?<?>?A?D?F?I?K?O?Q?T?V?Y?]?_?b?e?h?j|3c3c5c6c7b8b:b<b<b>a?aAaA`C`D`F`G_H_J_J_|.n/o1o3o3n5n7m8m9l;l<l>l?kAkBjDjEiFiHhIh|TFXF]FaEfDjCnBqDqHqMqQpUoYn^lckgikhocq`m|b1c4c7c;c>bAaEaH`K_O^R]U[XZ]X`WcUfThQkOm',
  '商:N,N-O-O.O.O.O/O/O0O1O2O2O3O3O3O4O5O5O6O7|194979;9>8A8E8G7J7N7Q7T7X7[7_6c6f6i6l6p7|?<@<@=A=A>A?A?B@BABACACBDCDDDDEEEFEFEFFG|^9^:^;^<]<]<]=[>[?[@ZAZAZAYBYCYDXEXEXFXF|5J6K6M6O6R6T6V6X6Z6^6`6b6d6f6h6k6l6o6q6s|7J<JAJFJLIQIVH[HbGgGkJlOlTlYl_ldljloireo|HLHNGOGOFPFPEQERDSCTBTATAU@V?V?W>X=X<X<Y|TJULUMUOUOUQUSUTVTXUXUZU[U^U^U`UaUcUcTeT|B^C^C_D`DaDbDcDcDdDeEfEgEhEhEiEjEkFlFlFl|E_F_I_J^L^N^P^R^T^U^X]Y][^]_]a[cZdZgYhXj|FlGlHlIlJlKkLkNkOkOkQkRkSkTkUkVkXkXkYj[j',
  '悪:83;3=3?3A3D2F2I2J2M1O1R1T0V0X0[0^/a/c/e/|8?9?:@:A;A;A;B;C;D<E<F<F<G<H<I<J<J<J<K<L|;@>?A?D>F>J>L=O=R<T<X<Z<^<a<c<e=eAdCcFcI|=J@JAJCJFJGJIJKJMIOIPISITIVHXHZH]H_HaGcG|F3G5G7G8G:G<G>G@HAHCHEHFHHHJHLHNHOHQHSHT|U2V3V5V7V9V;V<U>U@UAUDUFUGUIUJULTOTPTRTT|5W7W;W=WAVCVFVIUKUOUQTTTWTYT^T`TcTfThTlT|6c6c6d6e5e5f5g5h5h4i4i4j3k3l3l3l3m3n2o2o|?]A`BcEeFhIjKlOmQnTpXq[q_qbqeqhqlqlnilgj|O]P]P^P^Q^Q^R_R_R`S`SaTaTbTbTbUbUbVbVbVa|gZh[h[i]j]j^k^l^l_l_m`mananbocpcpcqdqeqe',
  '族::/;0;1<2<2<3<3<4<5<6<7<7<7<8<9<:<;<<<<<=|,?.@/@1?3?4?5?7>8>:><>==>=@=A<C<E<F<G<I<|<I>IAJCJEKENDQCTBVAXA[@^?a>c=f<h;k9m7n5l|:A;B:E:F9H8J8L7O7P6R5T4V3X3Y2]0^/`.b-c,e|T.T0T1S3S3S4R6R7Q7P8P:O;O<O<N>M?M@LAKAJB|S;T;U;V;X:X:Z:[:^:^9_9a9b9c8d8f8g8h7i7j8|TBTCTETFSFSGRHRIQJPJPKOLOMONNOMOLPKQKRJS|RKTKTKUJWJXJYJZJ[J^J^J_JaJbIcIdIeIgHhHhH|IZJ[M[OZQZSZUYWYXX[X^X`XbXdXfXhWjWlWnWqX|YMZOZQZTZVYXXZX^X`VbUdTfShQiOkNlKnJoGpFq|Z[[]^^^_``aabcccdeefgghhiijkklllmnooppqq',
  '深:////0/0010102121313232324343535354646565|,C-C-C.C.D.D.D/E0E0E1F1F2F2F3F3G3G3G3H4H|,m-m.m.l/l0k0j1i1h2h3g3f3d3c4c4b5a5`6_6^|A3A3A3A4A5A6A7A7A7A8A9@:@;@;@<@<?=?>?>??|A4E3G3J3M3O3R2U2X1Z1^1a1c0f0i0l0m2l4j6h8|L7L9K:K;K<J=J>J?JAIAHBHCGDFEFFEFDGCHBIAJ|Y5Z7Z7Z9Z;Z<Z>Z?ZA[B]C^D`DbDcDdDfDhCiCjB|CSESGSISJSLRORPRRRTQVQXQYQ[P^P`PbPcOfOhO|TDUFUIUKUNUOURUTUWUYU]U_UbUdUgUiUlUmUpUr|SRSTRUQWPXOZN]M^K_JaIbHcFdFfDgChAi@j>k<l|USWTXUYW[X^X^Z`[b^c^d_fahbhcjdlelgnhphqi',
  '球:-:.;/;1;2:3:4:6:7:7999:9<9<9>8?8A8A8C8D8|8<9>9@9B9D9F9H9J9L9N9O9R9T9V9X9Y9]9^9a9c|,O.O/O0O2O3O4O5O7O7O9N:N<N<N>M?MAMALCLDL|-h.h/h0h1h3g3g4f6f7e7d9d:c;c<b=b>a?`@`A_|H?J?L?N?P?R>T>V>X=Z=]=_=a<c<e<g<i<k<m<o<|X.Z1Z4Z8Z<Z@ZDZGZKZOZSZWZZZ_ZcZgZkYnVnSl|JHJHJIKILILJMJMJNJNJOKOKOLPLPMPMQNQNRORO|EgFhFgGgHfIeJdJcKcLbMaM`N^O^O]P[QZQYRXSX|kEkFkFkFkGjHjHiIiJhJhJhKhKgLfLfMeMeNdOdO|`TaUbWcXcYdZe]f^g^h`iajckcldlengohphqirj|e.f.f.g.h/h/h/h0h0i1i1j2j2k3k3k3l3l4l4l5',
  '陽:/11232417181:0<0=0?0@2@3?5>7=8<:<<;=:?9A|9A:B<C<E=F>G?I?J@L@N@O@Q@S@T?V>W=X<X:X8W|0214181<1?1B1F1I1L1O1S1V1Y1^1a1d1h1k1n1r|L/M/M1M2N3N4N5N6N7N8O9O:O<O<O=O>O@OAOAOC|N0O/R/T.W.Y.].^.a.c-f-h.h1g3g6f7f:e<d?cA|O8P8Q8S7T7T7V7W7X7Y7Z7]7^7^7`7a7b6c6d6f6|PAQARASATAUAVAWAXAXAY@[@]@^@^@_@`@b@c?c?|FKHKJKLKOJQJSJUJXJZJ]I_IbIdHgHhHkHmHpHqH|QMQOPOOPOQORNTMTLUKVJWJXIXHYFZF[E[D]C^A^|QTUTXT]TaSdShRlRoSoVnYm^lakeihhkfndqar^p|UWTXTYTZS[R]Q^P_O`NaMbLcKcJdIeHeFfFgEhCh|cUcXbY`[_^^_]a[cYcXeWgUhTiRjPlOlMmKoJpHq',
  '寒:N*N*N*O+O+O,O,O-O.O.O.O.O/O/O0O1O1O2O2O3|838474757677777778797:6:6;6<6<5=5=5>4?4@|86<5>5A4D4G4J3M3P3S3V3X2]2_2c1e1h1j3h6f7|<A=A@AAADAFAGAJAKAN@O@Q@T?U?W?Y>[>^>`>b>|E:F<F<F>F?FAFAFCFDFFGFGHGIGJGKGMGNGOGPHR|U7V8V:V<V<V>V?VAVBVCUEUFUGUIUJUKTLTNTOTP|<J>J@JBJDJFJHJJJLJNIOIRITHUHXHYH[G^G`GbG|3T6T8T<T?TATESHSJSNRQRTQWQZQ^PaPdPhPjPmP|ETDUDWCXAYAZ@]?^=^<`;a:b9c7c6d5e3f2g1h/h|TRVTWTXUZW]X^X_Za[c]c^e_g`haibkcldnepeqf|K]L^M^N^O^O^O^P_Q_Q`R`SaSaTbTbTcUcVcVdWd|GlHlIlJlKmLmMmOnOnPoQpRpSqTqTqUrVsWtXuXv',
  '悲:F,F.F2F4F7F9F<F?FAFDFGFJELDOCQAT@U=W<X9Z|38496978788898:8;8<8<7=7?7@7A7A7B7C7D7E7|3D4D5D6D7D7D9C:C;C<C<C=C>B@BABABBBCBDAEA|3O3P4P5P6O7O7O8O9O;O<O<N=N>N?M@MAMAMBLCL|V+W-W/W2W3W6W8W:W<W?WAWCWFWGWJWLWNWPWSWT|Y5Z5[5]5^4^4_4`4a4a4b3c3c3d3e3f3g3h3h3i3|Y@Z@[@]@^@^@_?`?a?b?c?c>d>e>g>h>h=i=j=k=|YKZK]K^K^K_K`JaJcJcJdJeJfJhJhJiJjJkJlJmJ|7e7f7g7g6h6h6i6j5k5l5l4m4n4n3o3p3q3q3r2s|C`EcFeHhJjKlNnPoSqUqXr[r^rbrdrhrjqlpkmil|Q[Q[R]R]R^R^S^S^S_T_T_T`T`U`U`V`V`V_W_W^|iZj[j[k[k]l]l^l^m^m^n_n`o`oapapbpcqcqcqd',
  '期:/=1=3=4<7<8<:<<<=<?;A;C;E:F:H:J9K9N9O9Q9|719395979:9<9>9A9C9F9G9J9L9O9P9S9U9X9Y9]|G,H.H1H3H6H8H;H=H?HAHDHFHIHKHNHPHSHUHXHZ|:F;F<F<F<F=F>F?F@FAFAFAFBFCFDFEEEEFEFEGE|:P;P<P<P<P=P>P?O@OAOAOAOBOCODODOEOFOFOGO|,^._0_3^4^7^8^;^=^?]A]C[F[G[J[KZNZOZRZTZ|:c:e:f9g9h8h7h7i7j6k5l4l4l3m3n2o1p0p0q/q|FcFcGcHdHdIeIfJfJgJgKhKhLhLiMjMjMkNlNlNl|Y4[7[:[=[A[D[F[J[MZPZTZVYYX^XaWcVgTiSlQo|]5a5f4j3n3p7p<pApEpJpNpSpWp]papfpjpolqim|]E^E^E_EaEbEcDcDdDeDfDhDhCiCjCkClClCnCoC|[T]T^T_T`TaTbTcTdTeTfTgShSiSjSkSlSlSmSoS',
  '歯:M,N-O.O/O0O2O3O4O5O7O7O8O:O;O<O=O?O@OAOB|O7Q7R7S7T7U7V7W7X7Y6Z6[6^6^6_6`5b5c5c5d5|;4;4<5<6<7<7<8<9<:<;<<<<<=<><?<@<A<A<B<C|.E2E5F8E<E?DBDFDJCMCPBTBWBZA^AbAeAiAlApA|AJAKAKAKBLBLBMCMCNDNDNDOEOEOEOFPFPFQFQFR|]I]I]J]J[J[KZKZLZLYMYMXNXNXOXOXOWOWOVPVP|=W?WAWCWEVFVHVJVLUNUPURUTTVTXTYT[T^T`TbT|NHOJOKOMOOOPOROTOVOXOYO[O^O`ObOcOeOgOiOk|LVLXLXKYJZJ[I]H^G^F_F`EaDbCcBcAcAd@e?f=f|R[S[T[T]U]V^V^W^X^X_Y`Y`Za[b]b]c^c^c^d_e|6L7P7U7Y6_6c5h5l5q9r>qBqGqKpPpToYo^ocnhn|hGiIjKjNiPiRiTiWiYi[i^iaicieihijiliniqis',
  '港:2132323243536363737374848595:6:6;7;7<7<8|-F.F.G.G/G0H0H1H2I2I3I3J4J4J5J5K6K7L7L7M|.l.l/l0k1j1i2h3h3g3e3d4c4c5b5a6`6_7^7^7]|E<F<H<J<L;N;O;Q:S:U:W9X9Z9]9_8a8c8d8f8h8|K/L0M2M3M4M5M7M7M9M:M<N<N>N?N@NANBNDNEOF|^.^/^0^2^3^4^5^7^7^9^:]<]<]>]?]A]A]C[D[F|<I?IBIEIGIJHLHOHRGTGWGYF]F_FcFeFhFjFlFpF|NJNKMLLNKOJOJQIRHSGTFUEVDXCXBYAZ@[?]=^<_|ZG[H^I^J`KaMbNcOdPeQgShTiUjVkWlXnYoZq[r[|JUKVMVOVPURUTUUTWTXTZT]T_T`T`V_X^Y^[^^^_|JaJbKbLbNbObObQbRbSaTaUaVaXaX`Y`[`]`^`_`|JbJcJfJhJkKmLpOqQqTqVqXqZq^q`qcqepgnhlhi',
  '登:83<3?3B2F1I0L1K4J7H:F<D?AA?D<F:I7J4L2N.O|4;5;6;6<7<7<7<8<8=9=9>:>;>;?<?<@<@<A<A=A|]1]2]2]3]3[3[3[3Z4Z4Z5Y5Y5Y6X6X7X7X7X7W7|N4O5Q6T7U9W:X<Z<]>^@`AbBdCfEhFiGkIlJoKqK|h6h6h7g7g7g8f8f9e9e:d:d;c;c<c<c<b<b<a=`=|AGBGDGEGFGGGIFJFKFMFOFOFQFRFTFUFVEXEYEZF|>O?P@Q@R@R@S@TATAUAVAWAXAXAYAZA[A]B^B^B_|@PBPDPFOHOJOLOOOPOSOTNWNXN[N]O]R[T[VZXYY|C^E^F^G]H]J]J]L]M]O]P[Q[S[T[U[V[X[YZZZ]Z|AcAdAdAeBeBfCfCgCgDhDhDhEhEiEiFjFjFkFlFl|Z`ZaZbYcYcYcYdXeXfXfXgWhWhVhViUiUjTjTkTl|3n6o9o<o?oBoEnHnKnNnQmTmWmZm^mamdmgmjmlm',
  '着:@,@-A-A-A.B.B.C.C/D/D0D0E1E1F2F3F3F3F3F4|^*^+^,^-^-].].].[/[0Z0Z1Y2Y2Y3X3X3X4X4W5|<9=:@:A:D9F9H9J9L8O8P8S8T7W7Y7[7^7`7c7d7|N:O;O<O<O=O>O?O@OAOAOBOCOEOFOFOGOHOIOJOJ|<B>CACBCDCFBHBJBLBNAOARATAVAXAYA]A^@`@c@|1N4N7N;M>MAMELHLKLOKSKVJYJ^JaJdJhJkInIqJ|DOCPBQASAT@U?W=X<Y<Z:]9^8^7`6a4b3c2c0e/f|ETFUFWFXF[F^F_FaFcFdFfFhFjFlFmFoFqFrFtFv|FUJULTOTSTUTXT]S_SaUaXa]a_acafaialaoarau|F`H`I`J_K_M_N_O_Q_R_T_T^V^W^X^Y^[^^^^^`^|FiHiIiJiLiMiOiOhQhRhThThVhWhXhYh[h^h^h`h|FsHsIsJsKsMsOsOsQsRsTsTrVrWrXrZr[r^r^r`r',
  '野:,2.3.3.5.7.8.9.;/</=/?/A0A0C0E0F0G0I1J1K|.3134272:1<1@0B0F/H/J/K3J5J8J;J>IAICHFGI|0>1>3>4>5>7=8=9=;=<<=<?<A<A<C<E<F<G<I<J;|1J2J3J4J6J7J7I9I:I<I<I>H?HAHAHCHDGFGFGGG|<3<5<7<:<<<?<A<D<F<I<K<N<P<T<V<X<[<^<a<c|/V1V2V3V5V7U7U9U;T<T=T?TATBTCSESFSHSISJS|,g.h/h1h3g4g6f7f8e:d<d=c?cAcBbDbFaG`I`J_|R0T0V0X0[/^/a.c.f.h.k-l.k1i3h4f6d7c:a<_=|W9X:X:X;Y;Y;Z<[<[<]<^=^=^=^>_>`?`@a@aAbA|OFQFTFVFXEZE^D`DbCdCgBiBkAmApAqBpEoFmHlJ|`JaLaOaQaTaVaXa[a^abadagaialan`q_r]qZpXn',
  '亡:N.O.O/O0O1O3O3O4O5O6O7O8O9O:O;O<O<O=O?O@|-B1C4C8B<B@BCAFAJANARAU@Y@^@a?e?h?l?p?t?|;F<J<O<S<W<]<a<e=iAlElImNmRmVm[m`mdlhlmk',
  '合:J*J.I0H3F5E7D:B<A>?A=C<E:G7I6J3M2O/P.R+T|K.M0O3Q4S6T8W:X<[>^@_AbCcFeGhIiJlLmNpOrP|<O=O?OAOBODOFOGNINJNLNNNOMPMRMTMUMWMXMZM|9^:_:`;b;c;d<e<g<h<i<j<l<l<n=o=q=q=s>t>v|;`>`A_D_G^J^M^O^S]U]X[[[_[`^`b_d^g^j]l[p|>r@rArCrErFqHqJqKqMqNqOqQqSqTqVqXqYq[q^q',
  '風:74777:7=7A7C7F7J7M7O7S7V7X6]5`4c3f3h1k.m|86>4D3J3P2V1^0c1d7c<cBcIdOeUg[hblgoltmtg|W7V7U8T9S:Q;P<O<N<M=K=J>I?G?F@E@DABAAA@A|=J>K>L?L?M?N?O?O@P@Q@Q@R@S@TATAUAUAVAWAX|@LAKCKFKGJIJKJMJOJQJSITIWIXIZI[JZMZOYPXR|AVCVDUFUGUHUJUJTLTMTOTPTQTSTTTUTVTXSYSZS|K@LALDLFLGLILJLMLOLPLRLTLVLXLYL[L^L`LbLc|=g?h@hAgCgEfFfGeIeJdLdMcOcPcRbTbTaVaX`Y`|WZW[X[X]X^Y^Y^Z_Z`[a[a]b]c^c^d^e^f^f_g_h',
  '予:9/<0@/C/F.J.M.P.S-V-Y,^,`.^0Z2X4U6S8P:N<|F7F8G8H9I9I:J:J;K;L<L<M<N<N=O>O>O?P@Q@QA|.F2F6F:F>EBEFDJDOCSCXB]BaAeAiAmAlDjGgJdM|NFOIOKONOQOTOWOYO]O`OcOfOhOkOnOqNsKrJpGn',
  '反:94<5>5A5C4F4H4J3M3O3R3T3W2Y2]2_2b1d1g1j1|<5=7=;<><A<D<G<J<M;P:S:V9Y7]7`6c4e3h1k/l|?FDFIFNFSDXC^BaE_I]NYRWVTZP_McIgEiAl<n7q|ANDOFQHSJTMVOXQZT]U_XaZc^d_gbhdjglimlnoo',
  '新:>->-?.?.?.?/?0?0?1?2?3?3?3?4?5?5?6?7?7?7|1:3:4:6:7989:9<9<8>8@8A8C7D7F7G7I7J7K7M7|6>6?6?7@7A7A7A7A7B7B8C8D8D8E8F9F9F9F9G9H|H;H;H<H<H=G>G?F@FAFAFAFBFCEDEEDFDFDFCGCH|.L/L1L3L5L7K8K:K<K=J?JAJCJEJFJHJJJKJMJOJ|0V2W3W4W6V7V9V;V<U>U?UAUBTDTFTGTITJTKTMT|>L@N@O@R@T@U@X@Y@[@^@`@b@d@f@h@j@l@m@p@q|>V>X=X=Z<[<];^:_9a7b7c6c5e4f3g2h1h0i.j.k|BZC[C[D]D]E]F^F^F^F^G^G_H_H`I`IaJaJbJbJc|h0g2g3f3e4d6c7c7a8`8_9^:^;[<Z<Y=X=W>V?U@|S?TATCTFTHTJTMTOTRTTTVSXS[R^RaQcPeOhNiMl|VIXIYIZI]H^H`HbHcHdGfGhGiGkFlFmFoFqFrFtF|eJgLgNgPgSgTgWgXg[g^g`gcgdgggigkgmgpgqgt',
  '返:I3J4L4N4O3Q3S3T3V3X3X2Z2]2^1`1b1c1e1g1h1|K4L6L8L;L=K@KAKDJFJIJKIMIOHRGTFVEXDZB]A_|OARAVAY@^?a>d?cBbF`I^L]OZRXUUXSZP^N_JbGc|OIPJRKTMUOWOXQZS[T^U_WaXcYd[f]h^i_kalbnc|242535353646465767677777787889899:9::;:;|.M1M3L6K9J<J<K:N8P7R6T7W9X;[:^7`6b3c1e/g|,h/h3h7h:h=iAjDkGkJlNlQmTnXn[o_pcpgqjqmq',
  '問:1.3235393<3A3D3H3K3O3S3V3Z3^3c3f3i3m3q3u|305/7/:.<.>.A.B-E-F.F1F3F5F7F:F<F>FAFCFE|3:4:5:7:7:8:99:9;9<9<9>9?8@8A8A8B8C8D8F8|3E4E5E6E7D8D9D:D;D<D<D=C>C?C@CACACBCDCEC|W,X-X.X/X1X2X3X4X6X7X8X9X;X<X<X>X?XAXAXC|Y._-d,i+n-n2n7n<nAnFnLnQnVn[nbngnlnqjqfn|Y7Z7]7^7^7_7`6a6c6c6d6e6f6g6h6i5j5k5l5l5|YAZA[A^@^@_@`@a@c@c@d@e@f?g?h?i?j?k?l?m?|@QARASATAUBVBWBXBYBZC[C]C^C_C`DaDcDcDdDf|BTDSFSISJSMRORQRTQUQXQYQ]R]T]V[X[ZZ]Y_Xa|EdFcGcHcJcJcKcMcNcOcPcQcScTcUcVcWcXbYb[b',
  '宿:N*O+O,O,O-O-O.O.O/O/O0O1O1O2O3O3O3O4O4O5|474748393:3;3;3<3<3=3>3?2@2A2A2B1C1D1E0E|5988<8?7C7F7J7M6P6T6X5[5_5c4g4j4m4o7l:i<|=A=C<E<F<H;J:K9M8O7O6Q5S4T3V3W1X0Z/].^-_|7S8T8V8X8Y8[8^8`8b8c8e8g8h8j8l8m8o8q8s8u|FGHGJGLGNFOFRFTFUFXFYE[E^E`EcDdDfDhDjDlD|WGWHWIWIWJWJWKVKVLVMVMUNUOUOTOTPTPTQTQTR|JSJTKVKXKYK[K^K_KaKcKdKfKhKiKkKlKnKpKqKs|LTOTRTUTXT[S^SbSdRhShVhXh]h_hcgeghglgngq|LbNbObPbRbSaTaUaWaXaYa[`]`^```a`c`d`e`g`|LqNqOqPpQpSpTpUpVpXpYpZo]o^o_o`obocodofo',
  '想:0:1:3:4:6:7989:9<9=9>9@8A8C8D8F8G8I7J7K7|?,A.A0A3A5A7A9A<A>AAABAEAGAJAKANAPARATAW|@9@;?<>>=?<A<B;C:E9F8G7H6J5J4K3M2N0O/O.P|C?C?D@D@E@FAFAFAFAGBGBHCHDIDIEJEJFJFJFKG|R/S1S3S5S7S9S;S=S?SASCSESGSISKSMSOSQSSSU|T1W0Z0^/a/d/h.j/k3k5k8k<k?kAkEkHkKkOkQkT|T<U<V<W<X<Y<Z<]<^;^;`;a;b;c;d;e;g;h:h:j:|TFUFVFWFXFYFZF[F^F^F_FaFbFcFdFeFfFhFhFiF|TSUSVSWSXSYSZS[R^R^R_RaRbRcRdReRfRhRhRiQ|6c6c6d6e5f5g5h5h4h4i4j3j3k3l3l3m3m2n2o1p|@`AcCeEhGiIlKmNoPpTqVqYr]r`rcsfrirlqloim|O^O^O^O_P_P`Q`QaQbRbRcScScTcTcTcUcUbUbUa|h]h^i^i^j^k_k_l`l`lamambncncococpdpeqeqf',
  '感:697<7=7@7B7D7F6I6J6M5O5Q4T3U3X2Y1[/^._,a|7:9:;:=:@:B9E9G8J8K8N7P7S7U7X6Z6]5_5b5d5|<F<F=F>F?F@FAFBECEDEEEFEFDGDIDJDJDKCLCMD|;N<O<O<O<P<Q<R=R=S=T=T=U=U=V>W>X>X>X>Y>Z|=O>O@OANCNDNFMGMIMJMKLMLNMONOONQNRMTMULW|?X?X@XAXAXBXCXDXEXFXFXGXHXIXJXJXKXLXMXMX|N+O.P1Q4R8S<T?VBWFXI[L^O`RcTfVhXlZoZoWoS|dAdBcDcFcGcHbJaK`M_N^O^Q]S[TZUYVXXWYVZT[|^*_*_+`+a+a,b,b,c-c-c-d.d.e.e.f/f/g0g0g1|4h4i4j4k3l3l3l3m3n3o2p2q2q1q1r0s0t/u/u.v|@fAhCkElFoIqKqNsPtSuUvXv[v^vbvdvgvhthqep|OcOcOcPdPdPePeQeQfQfQgRgRgRhShShTgTgTgTf|jckcldldldlememfnfngngohohphphpiqiqjqjqk',
  '暗:.<.>.@.B.D.F.H.J.L.O.P.S.U.W.Y.[.^.`.c.d|/=3<5<7<;<=<?=?A?C?F?I?K?O?Q?T?W?Z?^>`>c|/O0O1O2N3N3N4N5N6N7N7N7N8M9M:M;M<M<M=M>M|/b0b1b2b3b3b4b4a5a6a7a7a8a9a:a;a;a<`<`=`|X,X,X-X-Y.Y.Y.Y/Y0Y1Y1Y2Y3Y3Y3Y4Y5Y5Y6Y7|H9J9L9N9O8R8T8U8W7Y7[7^7`7b7c7e6h6i6k6m6|O>O?O?O@OAPAPAPBQBQCQDRDRERFRFRFSGSHSHSI|d:d;d;d<d<c=c>c?c@cAcAcBbCbCbDaEaFaF`G`H|DLFMIMKLNLPLSKUKXKZK^J`JcJeJhJjJlJoJqJtJ|MUMVNXNYN[N^N_NaNcNdNfNhNiNkMlMnMpMqMsMu|NVQVTUWUYT]T`TcTfThUhXh[g_gbgdghgjgmgpgs|OcOcQcRcTcTcUcWcXcYcZb]b^b_b`bbbcbdbeaga|OrOqPqRqSqTqUqWqXqXqZq[q^q^q_qaqbqcpdpfp',
  '様:)C+C-C.C/C1C3C4B6B7B8B:B<A<A>A@AAABADAFA|9/;3;6;9;=;A;E;H;L;O;S;W;Z;_;c;g;j;m;q;u|:C:E9F9H8J7K7M7O6P5R4T3U3W2X1Z0].^._-a,c|=J>J>K?K?L@L@LAMAMANANAOBOBOCOCPCPDQDQER|O.O.P.P.Q.Q/R/R0S0S1T1T2T2T3U3U3U3V4V5V5|h+h,h-h.h.g.g/f0f1f1e2e3d3c3c4c4c5b6a6a7|K;M;O;P;R;T;U;X:Y:[:^:_9a9c9e9g9h8j8l8m9|MEOEPERETEUEWEXDYD[D^D_DaCcCdCfChBhBjBlB|JOKONOOOROTOVOXNZN^N_NbMcMfMhMjMlLnLqLrM|Z<]?]B]F]I]L]O]S]U]X]]]`]c]g]j]m]qZrWqTo|JUJUKVKVLVLWMWMWNXNXNXOXOXOYOYPYPZPZQ[Q[|FkGkHkIkJjJiJiKhLhMhNgOfOfOePdQcRcScSbTb|mSmTmTlTlTlUlUlVkVkWjWjXiXiXhXhXhYhYgZgZ|c`d`eafbgchchcidiejfkglhlhminjokplqlqlrm',
  '福:7.7/7/8/809091:1:1:2;2;3<3<3<3<4<4=5=5>6|.A1A4A7A:@=?A>C=D@BCAF?H<J;M9O7R5T3V1X/[|<N<O=Q=S=T=V=X=Z=]=^=`=b=c=f=h=i=k=l=o=q|?M?M@N@NAOAOAOAOBPBPCQCQDRDRESESFTFTFTFU|L1N1O1Q1S1T1W0X0Z0]0^0`/b/c/f/h/i/k.l.n/|O<O<O<O=P>P?P@PAPAQBQCQDQEQFQFRGRHRIRJRJ|P<S<T<V<X<Z<^;_;a;c:e:h:i:k;l<k>kAjBiEiF|SITIUIVHXHXHZH[H^H^H`HaGcGcGeGfGhGhGjFkF|LTMUMVMXNYN[N^N^N`ObOcOdOfOhOiOkOlOmOoOq|MUPUTTWTZT^TbSeShSlRoRqTqXqZp^pboenhnlmo|^U^V^X^X^Z^[^]^^^_^a^b^c^d^e^g^h_i_j_k_l|ObQbSbTbVaXaYa[a^`_`a`c`d`f`h_i_k_l_n_p_|PnQnSnTnVmWmXmZm]m^m_malcldlelglhljlllll',
  '銀:<0<2<3<4;6:7998:7<7=6>4@3A3B2C1E/F.G.H,J|>5?5?6@6A7A7A7B7C8C9D9E:E;F;F<F<F<G=G>H?|3F3F4F5F7F7F8F9F:F;F<E<E=E?E@EAEADBDCEDE|.S.S0S2S3S4S6R7R8R:R<Q<Q>Q@QAPBPDPEPFPHP|;G<I<J<L<N<O<Q<S<T<V<X<Y<[<^<_<a<c<d<g<h|.[/[/]0]0^0^1^1^2_2_2`3`3a3a3b3c3c4c4c4d|FVFWFWFXFXFXFYEYEZEZD[D[D]C]C^B^B^B_A_A`|.n0o1n3n4m5l7l7k9j;j<i=h>h@gAfBeDdEdFcGc|N4P4S5U4X4Y3]3_3b3d3e4e7e9d<d>d@dBcEcGcJ|P@Q@R@T@T?U?V?W?X?X>Z>[>]>^>^>_=a=b=c=c=|PJQJRJSJTJUJVJWJXIXIYIZI[I]I^I^H_H`HaHbH|N4O8O<O@OCOGOJOOOROVOZO^OcOfOjOmSlUjXgZd|iJiKiLhMhNgOgOfOePdPcQcRbRaSaT`T_T^T^U]U|QRTSUTWUXWYX[Y^[_^a_cadbecgehgjhlinjpkrl',
  '題:2/30313333353637384:4;4<4=4>5@5A5B5C5E5F|30607/:/</>.@.B.D.F.G0G3G4F7F8F;F=F?FAFC|5:6:79798999:9;9<9=8>8?8@8A8A8B8C7D7E7F7|6C7C7C8C9C:C;B<B<B=B>B?B?B@BAAAABACADAEA|+M-M.M0M2M3L5L7L8L:K<K=K?JAJCJEJFJHJJJKJ|=M=N>O>P>Q>S>T>U>V>X>X>Y>[>]>^>_>a>b>c>d|>X?W@WAWAWAWBWCWDWEWEWFWFWGWHVHVIVJVJVKV|3T3U3W3X3Y3[3]2^2_1a1b0c/d/f.g.h-i-j,l+l|3b6c9c<d?eAgEhGiJjMkPlSmVnYo]p`qcqfrisls|O1P1R1T1U0W0X0Z0]0^/`/b/c/e/g.h.j.l.m.o.|^3^3^3^3]4]4]5]6[6[7[7[7Z7Z8Z8Y9Y9Y:X:X;|R<S=S?SASBSDSFSHSJSKSMSOSPSRSTSUSWSYS[S^|T<V<Y<]<`<c;f;h;k<l?lAkEkGkJkMkPkSkVkXk]|TFUFVFWFXFYFZF]F^E^E`EaEbEcEdEeEgDhDiDjD|TOUOVOWOXOYOZO]O^O^O`OaObOcOdOeOgOhNhNjN|TZUZVZXZXYYY[Y]Y^Y_Y`YaYcYcXdXfXgXhXiXjX|Z^Z^Z_Y_X`XaXaWbWcVcUcUcTdTeSeSfRfQgPgPh|d^e_e`f`gahahbhbicicjckdkelelflgmgmhnhni',
  '館:>->.=0<2<3;4:697897:7<5<4>3@2A1B0C.D-F,F|@3A3A3A3B4C4C5D5E6E7F7F7F7G8H9H9I:I;J<J<|=<=<><><>=>=>>>>>?>@>@>A>A>A>A>B>B>C>C>D|4E6F8F;E<E?DADDDFCGFGGFJFLFNFPFSFUFWFYE]|6O7O7O8O9O:O;O<O<O=O>O?O@OAOANBNCNDNENFN|6[7[7[7[8[9Z:Z;Z<Z<Z=Z>Z?Z@YAYAYAYBYCYDY|3F5H5K5O5R5U5X5]5`5c5g5j5m5p7q9o<l?kAiDg|A`BaBbCcDcDdEeEfFgFgFhFhFiGjGkGlHlHmHnHo|]-^-^.^.^.^/^0^1^1^2^3^3^4^4^5^6^7^7^7^8|O:O;O<O<O<O=O>O?O@O@OAOAOBNCNCNDNENFNFMF|P<R;T;V;X:Z:]:_9a9c9e9h8i8k8m8o8q9p;o<m>|TETGTJTLTOTPTSTUTXTZT^T`TcTeThTiTlTnTqTs|UFWFXFZF]F^F`EbEcDeDgDhDiFiGiIhJhLhNhOgQ|UTVTXTXTYTZT[T]T^T_T`TaSbScSdSeSfSgRhRhR|UaW`Y`[`^_`_b_c^e^h^i^k^l_lalclekgkhjjjl|UoVoXnXnYn[n]n^n_m`mbmcmcmemflhlhlilklll',
  '駅:/012131617191;1=0?0A0C0E0F0H0J0L0N0P0R0T|1131315160708090;0</=/>/?/A/A/C.D.F.F.H.|;1<3<4<6<7<9<;<<<><@<A<C<E<F<H<J<K<M<O<P|1<3<3<4<6<7<8<9<:<<<<;=;?;@;A;B:C:D:F:F:|2G3G3G5F6F7F7F9F:F;F<F=F>F@FAFAECEDEEEFE|1T4S7R:Q=QAPDOFPGSGVGYF^FaFcEgDjCmAp?o=l|*`*`*a*b*b*c*c*c*d*e*f*f*g*h)h)h)i)i)j)k|1^1^1^1_1_1`2`2a2a2a2b2b2c2c2c3c3d3d3e3e|7Z7[7[7[7]7]8^8^8^8^8^8_9_9_9`9`9a9a9b9b|=X=X=X=X>Y>Y>Y>Z?Z?Z?[?[?[@]@]@]@^@^@^@^|O3R3T3V3X3[3^3`2c2e1g1i2j4i6i8h;h<h?hAgC|SFTFTFVFWFXFYFZF[F^F^F_FaEbEcEdEeEfEhEhE|Q3R7R9R<R@RCRFRIQLQOQSPUPXO]O_OcMfLhKlJn|WGXIYK[N]P^R_TaWbXc[d^f`hbidjflhmjolqmto',
  '料:.7.7/7/808091:1:2;2<3<3<3=3>3?4@4@4A5A5B|J2J3J3J4I5I6I7H7H8G9G:F;F<F<E<E=D>D?C@BA|,J.J/J1J3J4I6I7I9I;H<H=H?GAGBGDFFFGFIFJF|<-=0=3=7=;=>=B=F=I=M=P=T=X=[=_=c=g=j=n=q|<I<J<L;N:O9P8R8T7U6W5X4Y3[3^2^1`/a.c-d,e|@OAOAOAOAPBPCQCQDRDRESESFTFTFTFUGUGVGWHW|T6T6T7U7U7V7V7W7W8X8X8X9X9Y9Y:Z:Z;[;[<[<|QERERESFTFTFTFTFUFUGVGVGWHWHXIXIXJXJXJYJ|OWPWRWTWVVXVZU]U^T`TcTdSfShRjRlQmQpQqQsQ|e,f/f3f7f;f>fBfFfJfMfQfTfXf]fafdfhflfpfs',
  '殺:F.F1F2E3D5C7A7A9?;><<=<>:@8A7A6C4D3E1F/F|3555757696:6<7<7>7?8A8A9C:D:F;F<G<I=J>J?|0L2M3M4L6L7L8L:K<K<K>J@JAJBJDJFJFIHIJIJI|@BAEAGAJALAOAQATAVAXA[A^AaAcAfAhAkAmApAr|@K@M?O>P>R=T<U<V;X:Y9[8^7_7`5b4c3e3f1h0h|DSDSETETFTFTFUFUGVGVHWHWIXIXIXJXJYJYJZJZ|T3U4U6U7U8U:T<T<T>T@TASBSDRFQFPHOIOJNKML|V4X4[3^3a3c3d5d7c:c<c?cAdDfFhFkFmFoDpAp?|SPVPYO^ObMeMgOeScVbX`]^`[cXfWhTkQmOpKqHs|OWRXTXUZW[X^Z_[a^c_caecgdhfjhkilkmlonpqq',
  '然:=.=/=1<2<3;4;6:7988:7;7<7=6>5@4A3B3C1D0F|>3A3E3G3J3K5J8I<G>FADDBFAI>K<N:P8S6U3W0X|;<;<<<<<<=<===>=>>?>?>@?@?A?A?A@A@A@BABA|4F4F5F5F6F6F7G7G7G7H8H8H9I9I:I:J:J;J;J<K|KAMAOAPARATAUAVAX@Y@[@^@_@a?b?c?e?g?h?j?|X.Z0Z3Y6Y8Y;X=XAXCWFVHUJTMROQROTMVKXIYFZ|YCZE[F^G^I_JaKbLcNdOePgRhSiTjUlWlXnXoZqZ|c.c.d/d/e0e0f1f1g2g2h3h3h3h4i4i5i5j6j7j7|3e3f3g3h3h3h3i3j2k2l2l1l1m0n0o0o/p/q.q.q|CcDcDdEeEfEgFgFhFhFiFjFkFlFlFmFnFoFoFpFq|TcUcUcVdVeWfWgWhXhXhXiXjXkXlYlYmYnYnYoYp|hchcidjejekflglhlhlilimjmknlnlnmonooopoq',
  '熱:374767777797:7<7<7=6?6@6A6B6C6E5F5G5H5J6|>,?-?.?.?/?0?2?3?3?4?6?7?7?8?:?;?<?<?=??|.A0A2A3A5A7A8A:A<A=@?@A@B?D?F?G?H>J>K>M>|7E7F7F6G6H5I5J4J3J3K3L2M2M1N0O/O.O.P.Q-Q|CADAEBECEEDFDFDHEIEJFJGJHJIJJJKJLJMJOJOJ|4S5S6T7T8S9S;S<S=S>R?RARARBRDREQFQGQHQIQ|>J?J?K?L?M?N?O?O?Q?R?S?T?T?U?W?X?X?Y?Z?]|2`3`4`5`7`7_9_:^<^<^>^?^A]A]C[D[FZFZHZIY|],^.]2]5]7];[>[AZDYGXJXMWOUSTUSXPZO^L_Jb|S@V@Z?^>b=e<h?gBfFeIeMdPcTdWeZh^l^o^q[rW|RNSNTOTOTOUOVPVPWQWRXRXSXSYTYTZT[U[V[V]W|2h2i2j2k1l1l1l1m0n0o0p/p/q.q.r.r.s.t-t,u|CfCgDhDhDhEiEjEkFkFlFlFmFmFnFoFpGqGqGqGr|VfVgWgWhXhXiXiXjXkXlYlYlYmZnZnZoZpZq[q[q|hfifigjgkhkhlililjmkmlnlolompnpoppqqqqqq',
  '選:D0E1F0G0H0J0J0L0M/O/O/P/R/S0S1S2R3R4R6Q7|E7F8F8F8G8H8I8J8J8K8L8M8N8N7O7O7P7Q7R7S7|F8F:F;F<F>F?FAGAHBJBKBLBNBOBPBRBSBTAUAU?|[.]/^/_.`.b.c.c.e.f.h-h-i-j.j/j0i2i3h3h5|[7]7]7^7^7_7`7a7b7c7c7c7d6e6f6g6h6h6i6j6|]7]8]:]<]<^>^?_@`AbAcAdAfAhAhAjAlAl@m?n=|GNJNKNMNONQNSMTMVMXMZM]L^L`LcLdLfLhLjLlL|OHOIPJPJPKQLQMQNQOQOQPQQQRQSQTQTRURVRWRX|`FaGaHaIaJaJaKaLaMaNaO`P`Q`R`S`T`T`U`V`X|DYFZHZJYMYOYRYTYVXXX[X^XaXcXeXhXjXlXnXqX|R^R_Q`Q`PaPbObOcOcNcNdMdLeKeKfJfJgJgIhHh|c_c`c`daeaebfbgcgchchdheieifjgjgkhkhlilj|32324343536363747475858697:7:7;7;8<9<9<:|-K/L2K5J7J:I<J;L:O8Q7T8V:X<Z<^;`8b6c4e2g|/h3h6g9h<h@iDjGkJlNlQmTnXo[p_qcqfqjqmqqq',
  '願:133343637393:3<3=3?3A3B3D3F3G2H2J2K2M2O2|3437393<3?3A3D3F3J2L2O1Q1T0W/Y/]._-b,d*g|B5B6B6B7B7B7B8A9A9A:A;A;A<A<A<A=@>@>@???|8A9A9B9D:E:F:F:H:I:J;K;L;M;N;O;P;Q<R<T<T|:B<A>A@ABADAFAH@J@L@NANCNENGNIMJMMMOLQLS|<J<J=J>J?J@JAJAJBJCJEJFIFIGIHIIIJIJIKILI|<S=S>S?S@SASASBSCRDRERFRFRGRHRHRIRJRJRKQ|BTCVCXCYC[C^C`CbCcCeCgCiCkClCnCpAqAp?o>m|8]9^8^8_7`7a7b7c6c6d5e5f4g3h3h3i2j1k1l0l|J[J]K^K^K^L_L_M`MaMbNbNcNcNdOdOeOfOgOgOh|S2T2V2X2Y2[1^1_1a1c1d0f0h0i0k0l/m/o/q/r0|a3a4a4a5a6a6`7`7`7_8_8_9_:^:^;^;^<^<^<]=|U?VAVBVDVFVHVJVKVMVOVQVSVTVWVXVZV^V_VaVc|W@Z?^?a>d>g=j=m=o@oBoFoIoKoOoRoToXo[o_ob|WJXJYJZJ]J^J_J`JaJcJcIdIfIgIhIiIjIlIlHnH|WUXTYTZT]T^T^T`TaTcTcTdTfTgThTiTjTlTlSnS|XaXaYa[a]a^a_a`ab`c`d`e`f`h`h`i`k`l_m_n_|]f]g]h[hZiZjYkXkXlWlWmVmUnToToSpSqRqQqPr|hgigjhjhkhlhliljmjnknlolplpmqnqnqorprqrq',
  '情:1A1B1C1D1E1F0F0F0G0H/I/J/J.K.L.M.N.O-O-O|<:<;<;<<=<=<><><?=?>@>@?A?A@A@AABABABBCB|7.8285888<8@8C8F8J8N8Q8T8X8]8`8c8g8k8n8q|J4K5N5O5Q4S4T4V4X3Z3]3^3`3b3d3f3h3i3k3m3|X,Y-Z.Z/Z1Z3Z3Z5Z7Z7Z9Z;Z<Z=Z?Z@ZAZCZDZF|J>L>N>O>Q=S=T=V=W=X<Z<]<^<`<b<c<e<f<h<i<|EGGHJHKHNGPGSGUFXFYF]F_FbFdFgEiEkEmEpErE|OOOQOSOTOVOXOZO]O^O`ObOcOeOhOiOkOlOnOpOr|PPTOVOYO^OaNdNhOhRhUhXh]h`hchghjhmhqfrcp|PYQXSXTXUXVXWXXXYXZX]X^X_X`XaXcXcXeXfXgX|PcRcScTcUcVcWcXcYcZc]c^c_c`cacccccdbfbgb',
  '映:-9.<.=.@.A.D.F.H.J.L.O.P.S.T.W.X.[.^.`.b|.;1:3:7998<8=;===A=C=F=I=L=O=R=T=X=Z=^=a|.L/L0L1L2L3K3K3K4K5K6K7K7K8J9J:J;J;J<J<J|.`/`0_1_2_3_3_3_4_5_6_7^7^8^9^:^;^;^<^<^|G@HAHAIBICIEIFIFIGJHJJJJJKJLJMJOJOJPJQJR|IAKAOAQ@T@V?X?[>^>a>c=f=h=i@iBhEhGhJgLgO|BSETGTJSLSOSQRTRVRXQ[Q^QaPcPfPhOjOlOoOqO|W.X1X5X9X<XAXEWHWLVPUTTXS[Q_OcMfJhGkDmAp|WRXTXUZW[X]Y^[_^a_baccdcfegghhjikkllnmpo',
  '疑:D0D1C1C2B3A3A3A3@4?5>5=6<6<7;7;7:7978878|5.6/61636567696;6=6?7A9A;A=B?BAACAEAF@F=|7G7H7I7J7J7K6L5L5M4N4O3O3P3Q2R1R1S0T/T.U|6O7O7O8N9N:N;N<N<N<N=M>M?M@MAMALALBLCLDL|-].]0]2]3[4[6[7Z8Z:Z<Y=Y?Y@XAXCXEXFXGXIX|<P<S<T<V;X;Z:]:^9`8b7c7e6g5h4j3l2m1n/p.q|<^=^=^>_>_?`?`@a@aAbAbAcAcBcBdCdCeCfDfDg|O3P3S3U2X2Y1]1_0b/c/f.h/h1f3d5c7a8`:^<]=|U;U;V<V<W<W<X<X=X=X=Y>Y>Z?Z?[@[@[A]A]A]A|MGOHQGSGTFWFXFZF^E_EaDcDeCgCiBkBlCkEjFhH|ZH[I[J[L[N[O[P[R[S[T[V[X[X[Z[][^[_[a[c[d|]T^T^T_T`T`TaTbScScSdSeSeSfRgRhRhRiRjRkR|PSPTPVPWOXOZO]O^N_MaLcLcKeJfJhHhGjFkElDm|O]Q^S_T`VaXcYc[d^f_gahcidjflhlimkolpnqpq',
  '皆:9<:<;<<;<;=;>;@;A;A:B:C:D:F:F9G9H9I9J9K9|7.717376787;7=7@7B7E7G7J7L9N;M=K@JAIDGFF|k2k3j3i4h5h6g7f7e7c8c9b9a:`;^;^<]<[<Y<X=|T,V/V2V5V8V<V>VAVEVHXJ[K_KbKeKhKlKnJpHqE|NKNKNLNMMMMNLOLOLOKPKPJQJRJRJSITITHTHTHU|?V?X@Y@[@]@^@`@b@c@d@f@hAiAjAlAmAoApAqAs|@XCWFWJWMVOVSVVUYU^UaUbXb[b_ac`f`h_l_o^r|AdBdDdFcGcIcJcLcNcOcQcScTcUcWcXcZc]c^c`c|AqCqEqFqGqIqJqKqMqOqPqQqSqTqVqWqXqZp]p^p',
  '例:;1;3:4:7988:7<7>6@5A4C3E2G1I0J.L.N-O+Q*S|5F6H6J6L6N6P6R6T6V6X6Z6^6_6b6c6f6h6j6l6n|A4B4C4E4F4G4H4J4J3L3M3O3O3Q3R3T3T3V3W3X3|K7K8K:J<J=J?IAHBGDFFFGEHDJCKBMAN@O?Q>R<T|JDMDPCSBUDTGTJSMQPPTOVMYK]J_HcFeDhAi?l<m|DPEQEQFQFRFRGRGSHSHTHTITITJTJUJUJVJWKWKX|_8`:a<a=a?aAaCaEaFaHaJaLaNaOaQaSaTaWaXaZ|m.o1o5o8o<oAoDoHoLoOoToWo[o`ocohoknokmhk',
  '参:L)K,I.F0E3B4@7=8;:=<@;C:F:I9L8O8R7U7X6[6|V1W1W2X2X3X3Y3Z3Z4[4]5]6^6^7^7_7_8`9`9`:|.H1H4H7H;G>GAGEFHFKFOFRFTEXE[E_EcDfDiDlE|J<J?JAHCGFFHEJDLBNAO?R=T<U9W7X6Z3[2^/_.`|OFQGSITJVKWMXNZO]Q^R`TaUcVdXfYhZi]k^l^o_|OOOONPMRLSKTJTJUIVHWGWFXEXDYCZBZA[@[?]=^|TXTZT[R]Q^P^O_N`MaLaJbJcIcGcFdEdDeBeAf@f|[bZcYeXgVhTiSjPkOlMmKnJoGpFqDqAr@r=s<t:u',
  '完:M,M,N,N-O.O.O.O/O0O0O1O2O3O3O3O4O5O6O6O7|88898:8;8<7<7<7=7>7?7@7A7A6A6B6C6D5E5E5F|9:<:?9A9E8H8J8N7P7T7W7Y7^6a6c6g6i7h9g<d=|@EAFCFDFFEFEHEJEJDLDMDODPCQCSCTCUCWBXCYC|5S7S:S<S?SBRERGRJQLQOPQPTPVPXO[O^OaOcOfO|EUEWDXC[C^B_Aa@c?d>g=h<j;l:l8n7p6q4r3t1u|PTRVRZR^RbReRhRlRpTrXs[t_tctgtjtmrpqqmqi',
  '念:M*M-K/J1I3G5F7D8B;A<?>=@<A:C7E6F4G2I0J.K|M-O.Q0S2T3V4X6Z7]9^:a<c=d?f@hAjClDnFpFrG|EAFAGAHAIAJAKALAMANAOAPAQARAS@T@U@V@W@X@|<K?KBKEKGKJJLJOJRJTJWIYI]J[LXNWPURTTQUOW|4e4e4f4g4h3h3i3j3k3k3l2l2m2n1n1o0p0q/q/q|>b@dAgCiFkHlJnMpOqSqUrXr[s_sbseshrjqhofl|L^M_M_M`N`NaNaNbObOcOcOcOcPcPcQcQcRcRbRb|fZg[g[h]h]h^h^i^i^j_j_j`kakalblblclclcld',
  '折:.A.A0A1A3A4A5@7@7@9?:?<?=>>>@>A=B=C=E<F<|<,>/>3>7>;>?>C>G>K>O>T>W>[>`>d>h>l=p:o7l|-V.W/V1V2U3T4T6S7S8R9Q;P<O=O>O@NAMBLCKEJ|c.b.b/a1`2_3^3^4]5[6Z7Y7X8W9V:U;T<T<R<Q=|O?PAPDPFPIPLOOOQOTOVOXN[M_LbKcJfIhGkFlDn|RITIUHWHXHZH]G_GaGcFdFfFhFiFkFlEnEpEqDsE|bIcKcMcOcRcTcVcXc[c^c`cccdcgcickcmcpcrct',
  '望:=.>.>.?/?/?0?1?2?2?3?3?3?4?5?6?6?7?7?7?8|+;.;/;1;3;5;7:8:::<:>:@9A9D9F9G9J8K8M8O9|4;5=5?5A5C5E5G5I6J7L8M;M<M>MAMBMEMFMHMJL|X0X2X3X6X7X9X;W=W?VAVBUDTFTHSJRKQMONOOMQ|Y2^1a1d0h/j/m/o2o5n8n;m>lAlEkHjJiNhQeScP|X;Y;[;];^;^;`;a:b:c:d:e:f:g:h:i9j9k9l9m9|VEWEXEYDZD]D^D^D_DaDbDcCdCeCfChChCiCjClC|;W<X?XAWBWEWFWIVJVMVOVPVSUTUWUXUZU^U_TbU|NWOXOYOZO]O^O_O`ObOcOdOeOgOhOiOjOlOlOnOo|>d@eAeCdEdGdIdJcLcNcOcQcScTcWcXcZc]c^c`c|2q5q8q<q?qBqEqHqKqOqRpUpXp[p_pcofoiolopp',
  '束:6788;8=7@7C7F7H7J6M6O6R5T5W5Y4]4_4b4d3g4|8E9E:F:G:H:I;J;J;L;M;N<O<O<Q<R<S<T<T<V<W|;F=FAFCEFEIDLDODRCTCXCZB^BaBdBfEeGcJcMbO|=T?TATCTFTGTISKSMSOSQRSRURWRYQ[Q^Q`QbPdP|M+O/O3O7O:N>NBNFOJONOQNUNYO^ObOeOiOmOqOu|KTKUJXIYH[F^E_D`BbAc?e=f<h:i8j7l5l3m2n/o|PTRUTWUXWYXZZ][^^__`abccddfehgihkiljnkpl',
  '残:.4.404243343637393:3<3=3?2@2A2C1D1F1G1I1|;6<7;9:;:<9>8@7A7C6E5F4H3J3K2L0N/O.P-R,T|;C>BABEAGCFFEJDNBQAT@X>[<_;c8e7h4k2m/p-r|3O4O4O5O6O7P7P7Q8Q8R9S9S:T;T;T<U<U<V<W=W|M<O<O<Q<S<T<U<V;X;Y:Z:]:^9_9a8b8c7d7f7g7|LGNGOGPGRGTFUFVFXFYEZE]D^D_CaCcBcBeAgAhA|JRKRMRORQQSQTPVPXOZO]O^N`NbMdLfLhKiKkJmJ|U+W/W3X8X<YAZE[J]N^R_VaZc_echgjjmmqprlrh|kQkTiUhXgYe[c^b_`a^b]cYeXfVhThRiPkNlLlJm|d-e-f.g.g.h.h/i/j0j1k1l2l2l3m3n3n4o5p6p6',
  '求:3?5@8@;?=?A?C>F>I=K=O=Q<T<W<Y<^<`<c<f;h<|M+O/O3O7O<O@ODOHOLOPOTOXO^ObOfOjOnOrJsGp|7J8J9K9K:K;L;L<M<M<M=N=N>O?O?O@O@PAPAQAQ|1h3h4h6g7f7d9c:c;b<`=_?^@]A[BZCXDXFWFVHT|fEfFfGeHdHcIcJcJbKaL`L_M^N^O]O[OZOYPXQXQ|TUUWWXXXYZ[[]]^^`_aacbccedgehgihkhlinjpk|],],^,^-^-_-`.`.a.b.b/c/c0c0d1d1e2e2f3f3',
  '約:;.<0;1:3948677786:5<4=3>2@2A3B4C6C7D9E;F|D7D;B=A??A=D<F:H8J7M5O3Q2T4T7S:R<Q?QBPEO|AJBJBJCKCKDLDLEMENENFOFOFOFPFQFQGRGSGSGT|<T<U<W<X<Z<]<^<`<a<c<d<f<h<i<j<l<m<o<q<r|4]4^4^4_3`3a3b3c2c2d1e1f0g0h/h/i.i.j.k-l|C]C^D^D^E_E_E`FaFaFbFcFcFcFdGeGeGfGgHhHh|W.W/W1V3V4U6T7T9T:S<R=Q?PAOAOCNEMFLGKIJJ|SAWA]Aa@e>i=n=pApEpJoNnRmWl[k`jehigmcp`l|UOUOVOVPWPXQXRXRXSYTYTZTZU[U[V[W]X]X]X^Y',
  '性:/B/C/D/E/F/F.F.G.H.I.J.J.K.L-M-N-N,O,O,P|<<<<<<=<==>>?>??@?@@AAAAAABBBBCCCDCEDEDF|7.8285888<8@8C8F8J8N8Q8T8X8]8`8d8h8k8n8r|O9O;O<N=N?MALALCKDJFJGJHIJHJHLGMFOFOEQDR|OEPERETEUEWEXDZD]D^D`DbCcCeCgChBjBlBmBoB|Z.]0]3]7]:]=]A]D]G]J]N]Q]T]X][]_]c]f]i]l|LWNWOWQWSVTVVVXVYV[V^U_UbUcUeUgUhUjTlUmU|BnEnGnJnMnOnRnTmWmYm^m`mcmemhlklmlplrlum',
  '格:.A.A0B1A3A3A5A6A7A8A:A;A<A=A?@@@A@B@D?E@|;0<3<6<:<=<A<D<G<J<N<Q<T<X<[<_<c<f<i<l<q|;B;D:F:G9I8J7K7M6O5O4Q3S3T2U1W0X/Y.[-],^|>F?G?G@H@HAHAIAIAJAJBJBJCKCLCLDMDMENENEO|S.S0R2R3Q4Q5P7O8O9O;N<M=L>K?JAJAICHDGEFF|S6V6Y5^4b3c6c8a<^?]AZDXGUJTLQONPKSITFVBX|O<P=R?T@VAXCYE[F^G_IaJcKdMfOhOjQlSmTpUqV|KZK[L]L^L_M`MbMcMcNeNfNgNhNiNjOlOlOnOoOp|M[O[Q[TZVZXZZY]Y_YbXcXfXgZg^f`fbedegdhdk|OmQmRmSmTmUlVlXlXlYl[l]l^l_l`lalclcldlfl',
  '能:=-=/<2:396786:4<3>2@3A5A7A:@<???A>D>F=I<|E7F7F7F8F8G9H:H:I;I<I<J<J=J>J?K@K@KALALB|4I5J5M5O5Q5S5U5X5Y5]5^5a5c5e5h5i5l5n5p5r|6J9J<J@ICHFHIJIMIPITIWIZI^IcIfIiIlIpFqDo|6T7T8T9T:T;T<T<T>T?T@TATATBTCTESFSFSGSHS|6`7`7_9_:_;_<_<_=_?_@^A^A^B^C^D^F^F^G^H^|j3i3h4h5g6f6d7c7c8a8`9_9^:]:[;Y<X<X<V<U=|S.T0T3T6T9T<T?TATETGWIZJ^JaJcJgJiIlHmFmC|lVlWkXiXhYhYgZe[d[c]b^a^`^^^^_]_Z`Y`XaWa|TPUTUVUYU^U`UcUgUiUlWoYq^qaqcqgqjqlponok',
  '術:8.8/707172635344453536271708/9.9.:.;-<,<|9<9>8@8A7B7C6E5F4G3I3J2K1L0N/O.O.Q,R+T*T|5J6L6O6P6R6T6V6X6Z6]6_6a6c6e6g6i6k6m6o6q|@@AABADAEAFAG@I@J@J@L?M?O?O?Q>R>S>T>U>W>|J.K1K4K7K;K?KBKFKIKLKOKSKVKYK^KaKdKhKlKo|CIDJDKCMCOCPCQBSBTAVAXAXAZA]@^?_?a>b=c<e|SJSKSMTNTOTPTQTRUTUTUUUWVXVXVZV[W]W^W_W`|R.R/S/S0T0T1T1T1T2U2U3U3V3V4V4W5W5W6W6X7|_5`5a5b5c5c5d5e5f4g4h4h4i3j3k3l3l3m3n3o3|ZD[D^D_D`DbCcCdCfBhBhBjAkAlAnAoAqArAsAuA|hDjFjIjKjOjQjTjVjXj]j_jbjdjgjjjliohpencl',
  '私:G.G.F/F0D1C2A3A3?4>4<5<6:79777775849392:|,G.G/G1G3F5F7F8F:F<F>E@EAEDEFDGDIDKDMDOD|@8A;A=AAACAFAIALAOARAUAXA[A^AbAdAhAjAmAp|@F?H?J=K<M<O;P:R8S7T7V5X4Y3Z2]0^/_.a,b*c|DKEKELFLFMFMGNGNHOHOIOJOJPJQJQKRKSLSLTMT|_<_A^D[HYLXOVTTWRZO_NcLgOgTeXd[c`ad_h^l]|hThUiVjWjXkXlZl[l]m^n_n`obpcpcqeqfqgqhqi',
  '帰:/?0@1A1B1D1E1F1G1H1J1J1L1M1O1O1Q1R1T1T1V|719397999<9@9B9F9I9K9O8Q8T8X7Z7^6a4c3f1h|H/J/M/O.R.T.W.Y.^-`-c,e,f.e1e3d6d8c;c>cA|G7I8J8K8M7O7P7Q7S7T7V7X7X7Z7]7^7_7a7c6d6|FAGAIAJALAMAOAPARASATAV@X@X@Z@]@^?_?a?c?|DJDJDKDLDLCMCNCNCOCOCOBPBPBQBRBRASATATAT|DLGLJKLKOJQJTJVJYI]I_IbHdHgHjGlGnImJlMjO|HTHTIUIVIWIXIXIYIZI]I^I^I_I`IaIbIcIcIdIe|JULTOTRTTTWTYS^S`RcReRfTfWfYf^f`fceeceac|ULVNVPVRVTVVVXVZV]V_VaVcVeVhViVkVmVoVqVs',
  '春:97<7=7@7A7D7F7H6J6L6O6P5S5T5W5X4[4^4`4b4|9B<B=B@BAADAFAHAJALAN@P@R@T?V?X?Z?]>_>a?|.N2O5O8N<N?MAMELHLKKOJQJTJXJ[I_IcHeHhHlH|N+O/N3M6K9J=JAHDFGEJCNAQ?T=W;Y8^6`3b/d,f|NDPFRGTIUJXLYN[O^Q_SaTcVeXgYh]j^l_naqbsc|AXBYBZB]B^B`BbBcBeBgBhBiBkBlBnBpBqBsBuBv|CYFYHXKXNXPXTWVWXW[X[[[^[b[d[g[j[l[oZrZu|CfEfFfFfHfIeJeKeMeNeOePeQeSdTdUdVdWdXdYd|CsEsFsFsHsIrJrKrMrNrOrPrQrSrTrUqVqXqXqZq',
  '昼:;0=1@1B0E0G0J/L/O.R.T.W.Y.]._-b.b1a3`6_8|=<?<A<C<E<F<I<J<L<N;P;R;T;U:X:Y:[:^9`9b9|<1=3=6=8=;<=<@<B<E;G:J9L8O7P7S5U3W3Y0[.^|U<V>X@XAZC[E^F^H`IbJcLdMfOgOhQjRlTmToUqV|>O?P?Q@S@T@U@V@X@XAZA[A^A_A`AbAcAdAeAgAh|@PBOEOHOJOMOONSNUNXMZM]O]R[T[W[ZZ^Z`ZcZf|AYBYDYEYFYHYIXJXKXMXNXOXQXRXTXTXVXWXXXYX|BeCeEeFdGdHdJdJdLdMdOdOdPcRcScTcUcWcXcYc|3o5p8p<p>oAoEoGnJnNnPnTmWmYm^mamclgljmln',
  '晴:.8.:.<.=.?.A.C.E.G.I.J.L.O.P.R.T.V.X.Y.[|/9294878:8<7@7A:A<A@ABAEAHAJAMAPASAUAXA[|/I0I1I2H3H4H5H6H7H7H8H9H:H;G<G<G=G>G?G@G|/Y0Y1Y2Y3Y3X4X5X6X7X7X8X9X;X<X<X=X>X?X@X|K5M6O6P6R5T5V5X5Y4[4^4_3a3c3d3f3h3i3k3l3|Y*Z+[-[.[/[1[3[4[6[7[8[:[<[=[?[A[A[C[E[F|M?O?P?R>T>U>W>X=Y=[=^=_<a<c<d<f<h<i<k<l<|GIIIKINIPHSHUHXGYG]G_FbFdFgFiFkFmFpFrFuF|OOPQPSPUPWPXP[P^P_PaPcPePgPiPkPlPoPqPrPu|QPTPXO]O`OcNgNkOkRkUkXk^kakdkhklkojrhtfq|QYSYTYUYVXXXXXZX[X^X^X`XaXcXcXeXfXhXhXjX|RdSdTdUdWdXcYcZc[c^c^c`cacccccecfchchcic',
  '秋:C.B0A1A2@3>3=4<5;6:7977778594:3:2;0</<.<|)F+F-F.F0F1F3F4F6F7F9E;E<E>D@DADCDECFCGC|:9;<;?;A;D;G;J;M;O;S;U;X;[;^;b;d;g;j;l;p|:F:G:I9J8K7M7O7P6R5S4T3V3W2X1Z0[/^.^-`,a|>M?M?N?N@N@OAOAOAOAPBPBPBQCQCRCRDSDSETET|LDLEMEMFMFNFNGNHOIOIOJOJOJOKOLOMPMPNPOPO|k@kAkAkBjCjDiEhFhFhGhGgHfIfJeJdKdLcLcMbN|X0Z3Z7Z;Z>ZAZFYIYMXPXTWWU[T_RbOeMhJjGlEo|YPZR]T^U^W`XaZb]c^d`fbgcheifkhlimkolqmrn',
  '計:;/;/<0<0<1<1<1=2=2=3>3>3?3?4?4@5@5@6@6@7|,@.@/@1@3@4@6?7?8?:?<>=>?>A=B=D=F=G<H<J=|3I4I5I6I7I8I9I:I;I<H<H>H?H@HAGAGBGCGDGFG|3R5S6S7S7S8R9R;R<R<R=R>R?Q@QAQBQCQDQEQFQ|4^4_5`5a6b6c6c6d6e7f7h7h7i7j7k7l7l7m8n8o|6_7_9^;^<^>^@^A]C]E]F[H[I^H_HaHcGdGfFhFi|8l9l:l;l<l<l=l>l?k@kAkAkBkCkDjEjFjFjGjHj|MJOJQJSJUJWIYI[I^H`HbHdGfGhGjFlFnFpFrFtF|`,b0b3b7b;b?bBbFbJbNbRbUbYb^bbbebibmbqbu',
  '列:/71737577787:6<6>6@5A5C5E4F4H4J4L3N3O3Q4|A7A9A;@<?>>@=A<C<E;F9H8J7K6M5N3O3P1R/S.T|@BCBGAJALCKGJJINGRFUCXA[?_<c:e7h5k3m/p,r|7O8O9O9O:P;P;Q<Q<R<R=S>S>T?T?T@T@UAVAVAW|[:];]<^>^@^A^B^D^F^G^I^J^L^M^O^P^R^T^U^V|k0l3l7l;l>lBlFlJlMlQlTlXl]laldlhlllohnel',
  '式:1B3C7C:C=BABDAGAJANAQAT@X@[@_?c?f?i>l>p?|4T6T7T8T:T;T<T=T?TATASCSDSFSFSHRJRJRLRMR|AUAVAWAXAXAYAZA[A]A^A^A_AaAbAcAcAdAeAfAg|1l3l4l6l7k9k;j<i>h@hAhCgEfFfHeJdKcMcOcPb|P*R.S3T8T=UAVFWKXOYT]X^^accggjjmnprqrmqh|c+d,d,e-f-f-g.h.h.h.i/i0j0j1k1k2l2l3l3l4',
  '信:>1>3=5<7<9;<:=9?8A7C6E5G4I3J2M0O/P.R-T,V|8D9F:H:J:M:O:R:T:W:Y:]:_:b:d:g:i:l:n9q9r|T-T-U.U.V.W.W.X/X/X0X0Y1Y1Z2Z2[3[3]3]3]4|E=G>J>L=N=P=S<U<X<Z<]<_<b<d<g<i;k;m;p;r;|NHOIPHRHSHTHUHWHXHYH[G]G^G_GaGbGcFeFfFhF|OSOTQTRTTSTSVSWSXSYS[S]S^R_RaRbRcRdRfRgR|L^M_M`NbNcNcNeNfOgOhOiOjOlOlOmOoOpOqOqOs|N`P`S_T_W_Y^[^^^a^c^e^h^i^iahchehggiglfm|PpRpSpTpUpVoXoXoYo[o]o^o_oaobocodnengnhn',
  '単:9.9.:/:/;0;0<1<2<2=3=3>3>4?5?5?6@7@7A7A8|K,K,K-L-L.M.M.M/N/N0O0O1O2O2O3O3P3P4P5P5|c+c,c-c.c.c.c/b0b0a1a2`2_3_3^3^4^5]5]6[7|9>:@;A;B;D;E<F<H<I<J<L<M<O=P=Q=S=T>U>W>X|;@>?A?E>I>L=O=S<V<Y<^<b<e<f@eCdFcJcMbPaT|=J?JAJCJEIFIIIJILHOHPHSHTGVGXGZG]G_FaFcF|?TATBTDTFTGTITJTLTNSPSRSTSUSWRXRZR]R^R`R|,c0c3c7c;c?bBbFbJaNaQaU`X`^`a`e_h_l_p_t`|N@OBOEOHOJOMOPOSOUOXO[O_ObOdOhOjOlOpOrOv',
  '変:N*N*N+O+O,O,O-O.O.O.O/O/O0O1O1O2O3O3O3O4|377797<7@6B6F5I5L5O4R4U4X4[3_3b3e3h3l3n3|G8H:H<G<G>F@FAFCFEEFDGCIBJAKAM@N?O=P<Q;R|T6U7U8U:U;U<U>U@UAUBUDUFUGUHUJTKSKRJPJOI|<><@<A;A;B:C9D9E8F7F7G6H6I5I4J3J3K2L1M0M|a>a?b?c@c@cAdAeAeBfCgDgDhEhFhFhFiGiHjIjJ|INIOHQGSFTFVDXCXBZA]@^>_<`<b:c8c7e6f4g3h|ITMTPTTSXR[RZUXXW]T_QbOdLgIiFlCm@o<q9r6t|CYFZH]J^K_NaObRcTdUfXhYh[j^l`lcndogqhqkr',
  '夫:;@=@?@A@C@F@G?J?L?N?P>R>T>V=X=Z=^=`=b=d=|3R6R8R<R?QAQEQGPJPMPPOTOVOYO]O`OcOfOiOlO|N.O2O6O:O>NBNFMJLOKSJWH[F_DcAf>i;l7n4q0r|OPPRRTTVUXWYX[Z^^`_baccedgghhjjllmnoqprq',
  '建:J4M5O4R4T4W3Y3]3_3b3d3g3i3k4j7j9i<h>hAhC|E>G?J>L>O>Q>T=U=X=Z<^<`<c<e<h;j;l;o;q:t;|JGLGNGOGQFSFTFVFXFYF[F^F_F`EbEcEeDgDhDjD|KPMQOQPPRPTPUPWPXOZO]O^O`ObOcOeOgOhOjOlO|G[I]K]N[O[R[T[VZXZZZ^Y_YbYdYfYhXjXlXoXqX|Y+Z.Z1Z4Z7Z;Z=ZAZDZGZJZNZPZTZWZZZ^ZbZeZh|.</<2<3;6:7::9<8=7?9=;<<<?;A:B9E8F7H7J6L|6M8L<K>JAKANAQ@T?V>X=]<_;b9d7g6h3k2l/n-p|-X0X3Z7]:^=aAcDdGfJhNiQkTlXm]o`pcqhqkror',
  '昨:.<.>.@.A.D.F.H.J.L.N.O.R.T.V.X.Z.]._.a.c|/=3<5<8<;<=;A;A=AAACAFAIALAOARATAWAZA^Aa|/M1M2M3M3M4M5L6L7L7L8L:L;L<L<K=K>K?K@KAK|/`0_1_2_3_4_5_6^7^7^8^9^:^<^<^=^>^?^@^A^|T-T.T0T2S3R5Q7Q8P:O;O<N>M@LAKCJDJFHGGHFJ|O>Q>T>U>W=X=Z=]<^<a<c<d<f<h;i;k:l:n:q:r:|Y?ZAZDZGZJZLZOZRZTZXZZZ^ZaZcZgZiZlZoZqZt|^M^L_L`LaLbLcLdKeKfKgKhKhJjJkJlJlJmJnJoJ|][^[_[`[a[b[cZdZeZgZhZhZiYkYlYlYnYoYpYqY',
  '法:41425262637373838393:4:4;5;5<6<6<7=7=7>8|/E0E1E1E2F3F3F3F4F4F5G6G6G7H7H7I8I8J9J9J|.o/o0o1n1m2l3k3j3i4h4h5g5f6e6c7c7b7a7`8_|G>J>K>M>O>Q>S>U>W=X=[=^=_=b<c<e<h<i<k<m<|W.X0X2X3X5X7X8X:X<X=X?XAXBXDXFXGXIXJXLXN|APDPFPJPLPOOQOTOVOXO[O_NbNdNgNiNlMnMqMtN|VSVVTXR]P_OcLeJhHkFnJnMmPlTlXl[k_jcifhih|d_e`fagbhchchdieifjgkhlhljlkllmlmmnnnooq',
  '英:377797<7?7B7E7H7J6N6Q6T6W6Y5^5`5c5f5i5l5|A.B.C/C0C1C2C3D4D5D6D7D7D8E:E;E<E<E=E>E@|Z,Z-Z.Z.Z/Z1Z2Y3Y3Y4Y6X7X7X8X9X;X<X<X=W>|<G=G=H=I>J>J>K>M>N>O?O?P?Q?R?S?T?T@U@V@W|>HAHCGFGIGKFOFQFTFWFYE]E`EcFcHcJbNaPaS`U|1X4X7X;X>XAXEXHXKWOWRWUWXV]V`VcVfUiUlUpV|N>OAODOGOJONNQMTLXKZJ^IbGdEgBi@k=l;n7p5q|OXPYQZS]T^V_WaXbZc]e^f_hahcjdkflhmiokplq',
  '飯:<.<0;2;3:49687787:6<4<3>3?2A0A/B.D-E,F*F|<3=3>3?3?4@4A5A5B6B6C7D7E7E8F8F9F:G:H;H<|<<<<<=<=<><?<?<@<@<A<A<A<B<B<C<C<D<D<E<F|2G4H6G8G:F<F>F@FBEDEFFFIEJEMEODPDSDTCWCX|4Q5P6P7P7P8P9O:O;O<O<O=O>O?O@OAOAOBOBOCN|4Z5Y5Y6Y7Y7Y8Y9X:X;X<X<X<X=X>X?X@XAXAXBW|2G3J3M3P3S3V3X3]3_3c3e3h3l3n6m8l;i=h@fBe|@_@`A`AaAbAbAcBcBcBcCdCeCeDfDgDgEhEhEhEi|M7N7O7Q7S7T7V7X6Y6[6^6_5a5b5c4e4g4h3j3l4|O7O:O=OAODOGOJOMOPOTOWNZM^MaKdJgIjHlFoDr|SHWH[G_FcEhDjFhJhNfQdUcX`^^a[dXhUjRlOoKq|TOVQXSYTZV]X^Y_[a^c`cbecgehgihkjllnmpnro',
  '晩:.7.8.;.<.?.A.C.E.G.J.K.N.O.R.T.V.X.Z.^._|/8375786;6>5?8?;?>?A?D?F?J?L?O?R?U?X?[?^|/I0I1H2H3H3H4H5H6H7H7G7G8G9G:G;G<G<G=G>G|/Z0Z1Z2Z3Z3Z4Z5Z6Z6Y7Y7Y8Y9Y:Y;Y<Y<Y=X>X|R.R/R0Q1Q3P3O4O5O6N7M8M9L:K;J<J<I=H>G?F?|Q4S4T3V3X3Z3]3^2a2c3c4a6`7^9^:[<Z=X>X@VA|IDIDJEJFJGJHJIJJJJJKKLKMKNKOKOKPKQLSLTLT|JEMDODRCTCWBYB]A_AbAdAg@iAjBjEiGhJhLhOgQ|WDWEXEXFXFXFXGXHXIXJXJXJXKXLXLXMXNXOXOXO|LRNRORPRRQSQTQUQWQXPYP[P]P^P_PaObOcOeOfO|QUQWPXOZO]M^L`KbJcIeGfFhEiCjAl@l?m=o<p:q|[S]U]X][]^]b]d]g]j^l_obpdpgpjplpopqnslsi',
  '猫:@3@3?5=6<7<8;::;8<7=7>5@4A3A2B0D/E.F-F+G|2244779:;=<A=E>H?K@OASAVAZA^@c?f>i<l:o7n|<I<J;K;M:N9O8P7R7S6T5U4V3X2X1Y0Z.].^-^,_|E<G<J<L<O<P<S<U<X;Z;^;_;b:d:g:i:l:n9p9r:|O1P2Q3Q4Q5Q7Q7R9R:R;R<R=R?S@SASBSDSESFSG|e/f1f2e3e4e6e7d8d9d;d<d<c>c?cAcAcCcDcFbF|IMJOJPJRJTKVKXKYK[L^L_LbLcLeLgMhMjMlMnMp|KOOORNVNYM^MbMeLiLlLoOoRoUnYn^malelhllkp|ZO[O[Q[S[T[V[X[X[Z[][^[`[b[c[d[f[h[i[k[l|L]N]O]Q]T]U]W[X[Z[][^[`[b[c[eZgZhZjZlZmZ|NmOmQmSmTmUmWmXmYm[m^m_m`mblclelglhlilkl',
  '園:1234383<3?3B3F3I3L3O3S3V3Y3^3a3d3h3l3o3r|3393@3F3L2R2X1_1f0l1m7m=lClJlOlVl]lcljlp|A<B<D<E<F<H<J;J;L;N;O;P:R:T:T:V:X:Y9Z9]9|N4O5O5O6O7O7O8O9O:O;O;O<O<O=O>O?O@OAOAOB|:D<D?DADCCFCHCJCLBOBPBSBUAWAYA]A^AaAcAeA|AJBJBJCKCLCMCMCNCOCODPDPDQDRDSDSDTETEUEV|DJFJGJIJJJLJNJOIQISITIVIXIYH[I[JZLYNYOXQ|FTFTGTITJTJTLTMSOSOSPSRSSSTSUSVRWRXRYRZR|JUJWJXJXIZH[G]F^E^D_C_B`AaAb?c>c=c<d;e:e|LYMYMZM[N]N^N^N_N`NaNbNcNcNdNeNfNgNhNhNi|^V^W^W^X]X]X[X[YZYZZYZYZX[X[X[W]W]V]V^U^|OZQZR[S]T]T^U^W^X_X_Y`Za[b]b^c^c_d_e`fag|3p7p9p<p?pBoEoHoJoNoPoTnVnYn]n`ncnfnhnlm',
  '曜:/;0<0>0A0B0E0F0I0J0M0O0Q0T0U0X0Y0]0^0a0c|1<3<7;9:<:?:@<@?@B@E@G@J@M@O@S@U@X@[@^@b|1M2L3L3L4L5L5L6L7L7L8K9K:K:K;K<K<K=K>K>K|1`2`3`3`4`4`5`6_7_7_8_8_9_:_;_<_<^=^=^>^|E/F0H0J0L/N/O/R.T/T1T3T4T7T8T:T<T>T@TBTD|F9G9G9H9I9J9J9K9L9L9M8N8O8O8P8P8Q7R7S7T7|GBHBIBIBJBJBKALALAMANAOAOAOAPAQARARASAT@|^._/b/c.e.h.i.l.m-o.p0p2p4p6p8p:p<p>pApB|`6a7b7c7c7d7e6f6g6h6h6h6i5j5k5l5l5m5n5o4|`@a@b@c@c@d@e?f?f?g?h?h?i>j>k>l>l>m>n>o>|OGOIOJNKNLMMLOLOKPJRJSITHUHVGWFXFYEZD[C]|LRLTLULWLXLZL]L^L`LcLdLfLhLiLkLlLnLpLqLt|`F`F`F`G`G`H_H_I_I_J^J^J^K^K^L^L]M]M]N]N|LQNPOPQPSPTPVOXOYO[O^O_ObOcOeOgOhNjNlNmN|]P^R^S^T^V^X^Y^Z^]^^^`^b^c^d^f^h^i^k^l^m|NZOZPZRZTZUYVYXYYY[Y^Y^X`XbXcXeXfXhXiXkX|MeOePdRdTdUdVdXdYc[c^c_cacccccecgchcjclc|MpOpQpSoToVoXoZo]o^n`ncndnfnhnjmlmmmomqm',
  '遠:H5I6J6L6M5O5O5Q5S5T4U4V4X4Y3Z3]3^3_3a3b3|S+T,T-T.T.T/T0T1T3T3T4T5T6T7T8T9T:T;T<T<|A?C@E@G?J?K?N>P>S>T>W=Y=[=^<a<c<e<h<j<l<|IFIFIGJGJHJIJJJJJJJKJLJLKMKNKOKOKOKPLQLR|JFLFNFOFQFSFTEVEXEYD[D^D_DaDcEcFbHaJ`K`M|MONOOOOOQOROSOTOUOVOWOXOYOZN[N]N^N_N`NaN|TPSRSSRTQTPVOWOXNXLYKZJ[J]I^H^F_F`E`DaBb|TVTWTXTXTYTZT[T^T^T_T`TaTcTcTdTeTfThThTi|cRcScTcTcTcTbUbUaVaV`W`W_X_X^X^X^X]Y]Y[Y|XYXYYZZZ[[^[^]_^`^a^b_c`cadaebfcgchdhehf|3233435353637474757586869797:7:8;8;9<9<:|-K/L3K5J7J:I<J;L:O8Q7T7V9X;Z<^;_8b7c4e3g|.h2g6g9g<h@hCiFjJkMlPlTmWoZp_qcqfqiqlqqq',
  '係:>/>2>4=6<8<:;<:>9A8B7D6F4H3J2K1M/O.P-R+T|8F9G9J9L9N9P9S9U9W9Y9]9^9a9c9f9h9j9l9o8q|g.g/e0c1b2`3^3]3Z4X4W5U6T6R7P7O7M7K7J7H8|W7W9V;T<T=R?Q@OAOBMDLEJFJGLHNIOJPJRJTKUL|f<d?bB_E[GXJVMTOPRNTJWLXOXTWWV[U_TcTgSjR|eKfLgLhMhNhOiOjOjPkQkRlSlTlTmUmVnWnXnXoY|YXZY[[[][^[`[a[c[c[e[g[h[i[k[l[m[o[p[q[s|MbMcMcMeLfKgKhJhJiJiIjHkGlGlFmFnEoDpCpBq|hahbibjcjckdlelflgmgmhnhoiojpkplqlqmqnro',
  '取:*3,3.3032333627292;2=1?1A1B1E0F0H0J0L0N0|3537393<3>3@3B3E3F3I3K3N3O3R3T3V3X3[3^3`|5A6A7A7A8A9A:A;@<@<@=@>@?@@@A?A?B?C?D?E?|4O5O6O7O7O8N9N:N;N<N=N>N?M@MAMAMBMCMDMEM|+c-c.c0c1b3b4a6a7`9_;_<^>^@^A]C[E[FZGYIY|D3F6F9F<F@FCFFFJFMFPFTFWFZF^FbFeFhFlFoFr|O@T@X?^=b<e<i<hAhEfIdMcP`T^X[[X_UcReOhKj|MGOIQJSLTNWPXRZT]V^X`Yb]c^e`hbidkfmhoiqj',
  '品:<2<3=3>5>6>7?8?:?;@<@>@?@AAAACADAFAGAHAJ|>3A3D2G2J1M1O1S0U0X/[/_/b0b3a6`9_<_?^A^D|BGDGFGGGHGJFKFMFNFOFQFSFTFUFWFXFZF[E^E_E|.W.X/Y/Z/]0^0_0a0c1c1e1f1h2i2j2l2m2n2p3q|0X2X4X7W9W<V=V@VBUEUGVHXGZG^F`FbFdFgEiDk|3n3n5n6m7m7m9m:m;m<l=l>l@lAlAlClDlElFlGl|SUTVTXTXTZT[T^U_U`UbUcUdVfVgVhVjVkWlWmWo|UXXWZW^V`VcUeUhTjTlToTpVpXo[o^nancmfmhlk|WlXlYl[l]l^l_lalblcldlflglhlilklllllnlol',
  '守:M)N*N*N+N,O,O-O.O.O.O/O0O1O1O2O3O3O3O4O5|36373738393:3;2<2=2>2?1@1A1A0B0C/D/E/F.F|4978;8>7A7F7I7L6O6S5W5Z5^4b4f4i4l4n7l9h<|/Q3Q6R9Q<Q@PCPFOJOMOPOTNWNZM^MbLeLhLlLoL|X>ZAZEZGZJZNZQZTZXZ[Z^ZbZeZhZlZoZrXsUqTo|@YAZAZA[B[C]C^D^D^E_E_F`FaFaFbFcGcGcGdHe',
  '幸:<7>7A7B7D7F7H7J7L7O7P6R6T6V6X5Z5]5_5a5c5|O+O,O.O.O0O1O2O3O4O6O7O8O9O;O<O=O>O@OAOB|,E0E3E7E;D>DBCFCICMBPBTBXA[A`AcAhAkAnArA|@F@GAGAHAHAIBJBJCJCKDKDLDMEMENFOFOFOFPFQ|^D^E^F^F]F]G[H[I[IZJZJZKYKYLXMXMXNXOWOWO|5T7T;T=T@TBTFTHSJSNSPSSRVRXR[R_RbQdQhQjR|<a=b@bAbDaFaHaJaL`N`P`R`T`V`X_Z_^___b_c_|OTOUPWPXPZP]P^PaPcPdPfPhPiOkOlOnOpOqOsOu',
  '急:H-H.G0F1F3E3C5B6A7@8?9=:<;;<:=8>7?6@4A3A|F3H3J3L3N3P3R2T2V2X1Y2Z3Y5X7W7U9T;S<R>P@|<B?BABEBHAKAOARAT@X@[?_?c?cAcEbHbKaO`Q`T|:L<L>L@LBLDLFKHKJKKJNJOJRJTJUJXJYI[I^I`H|;W<W>W@WBWDWFVGVIVJUMUOUPTRTTTUTXTYT[S^S|7c7c7d6e6f6g5h5i5j4k4l3l3m3n3o3o2p2q1q1r|@`AcCeEhGjIlKmNoQqTqWrZr^sasdsgsjrlqjnhl|O^O_O_O`P`PaPaQbQbRbRcScScTcTcTbTbTbUaU`|fZfZg[h[h]h]h^i^j^j_k_k`lalalblclcmcmdme',
  '真:6686;6=6@6C5F5H5J4N4P4S4U3X3[3^3a3c3f3i3|M)N*N+N,N.N.N/N0N2M3M3M4M6M7M7L8L:L;L<L<|<>=@=A=C=E=F>H>J>K>M>O>P?R?T?U?W?X@Z@]@^|>@A?E?H>K>O=R=V=Y<^<`=aAaD`H`K`O`R_U_X_]|?IAHBHDHFHGHIGJGLGNGOGQGSFTFVFXFZF]F^F`F|@RARCQEQFQGQIQJQLPNPOPQPSPTPVPXPYP[P^O_O|A[B[C[E[F[H[JZKZMZNZOZQZSZTYVYXYXYZY]Y^Y|/e3f6f:e=eAeDeGdJdNdRcUcXc]c`cccgckcncqc|EhEhDjDkClBlAmAn@o?p>q<q<q;r:s9t8u7u6v5v|Zh[h]i^i^j_k`lalblcmcndneofpgqhqhrhsitju',
  '箱:;.:/:0:193938475777768695:4<3<3=3>2?1@0A|99:8;8<8=8>8?8@8A7B7C7D7E7F7G7H7I7J7K7L7|@;@;@<A<A<A<A<A=A=B>B>B?B?C@C@C@CADADADA|T,T.T.T/T0T1T2S3S3R5R6Q7Q7P8P9O:O;O<N<N=|T5V5W5X5Y5[4]4^4_4a3c3c3e3f3h3h3j2k2l2n2|_7_8_8^9^:^:^;^<^<^<]=]=]>[?[?[@Z@ZAYAYA|0P2P3P4P6P7P8O:O<O<O>O@OAOBNDNFNGMHMJMKM|?E@G@J@L@O@Q@S@U@X@Z@^@`@c@e@h@i@l@n@q@s|@O?Q>S>T=U<W<X;Z:[9^7_7`6b5c4d3f2g0h/i.j|BWCWCWDXDXEXEXFXFYFYFZGZG[H[H]I]I^I^J^J^|RITJTMTOTQTTTUTXTZT]T_TbTcTfThTjTlTnTqTs|TJWJ[J_IcHfHiGlHlKlOlRlUlXl^laldlhlklnlq|TVVVWVXVYUZU]U^U^U`TaTcTcTeTfTgThTiTkTlT|TcUcWcXcYcZb[b^b^b`aaacacadafag`h`i`k`l`|ToVoWoXnYnZn[n^n^n`nambmcmdmfmgmhmiljlkl',
  '面:4373:3<3@3B3E2H2J2N1P1T1V1Y0]0`0c0f0h0l0|M4M5M6L7L7L8K9K9J:J;J<J<J<I=I>H?H?G@FAFA|.C0E1G1J1L1N1P2S2U2W2Y3]3_3a3c3f3h3j3l3o|1F7E<DADFCLCRBWA^AcAhAnApFpJoPnVm[lblgjl|BECFCICJCLCOCPDRDTDVDXDYD]D^D`DcDdDfDhDj|WCXEXFXIXJXLXOXPXSXTXVXXXZX]X_XaXcWeWgWh|EOFOFOGOHOJOJOKOLOMOOOOOPOQOROTOTNUNVNWN|E^F^F^G]I]J]J]K]L]M]N]O]P]Q[R[S[T[T[U[W[|4l7l9l<k?kBkEkGkJkMjOjSjUjXj[j^jaidigiji',
  '喜:;3<3?3A3C3F3G3J3L3N2P2S2T2W1Y1[1^1a1c1e1|N)N)O*O+O,O-O.O/O0O1O2O3O3O5O6O7O7O8O9O;|A<B<D<E<F<H<J<K<M<O<P;R;T;U;W;X;Z:]:^:_:|?C?D@D@E@FAFAGAGAHAIAJAJAKAKBLBMBNBOBOBO|ADCDEDGCICJCMCOBQBSBUBWBYA[A^B^D^F]H[JZL|COEOFNGNHNJNKNLNNNOMPMRMSMTMVMWLXLYL[L^L|>R>S>S?T?T@T@TATAUAUAVAWBWBXBXCXCXCYCYDZ|^O^P^P^Q^R^R]S]S]T[T[T[UZUZVZVYWYWXXXXXX|-^1_4_7^<^?^B^F^J]M]Q[T[X[]Z`ZdZhYkYoYrZ|>e?f?g@h@h@i@k@lAlAmAnAoApAqAqArAsAtAuAv|AgBgEfGfJeKeNePdSdUdWcYc]c^d_f_h^j^l]o[q|BtDtFtFsHsJsKsLsNsOsPrRrTrUrVrXrYrZq]q^q',
  '治:828292:3;3;3<3<3<3=4>4>5?5?5@6A6A7A7A7B8|1F2F3F3F3G4G5G5H6H7H7I7I8I9J9J:J;J;K<K<L|2n3n4m4l5l6k6j7i7h7h7g8f9d9c:c:b;a;`<_<^|X1X4U7T;R>OANDKGIJGMINMMPLTKXJ[J_IcHgGjF|e?f?g@gAhAhBiCiDjEkEkFlFlGlHmImJnKnLoMoN|JXJYKZK]K^K_L`LbLcLdLfMgMhMiMkMlNmNnNpNq|KYOYQXTXVXXX]X_WbWdWgVjWkXk]j_ibidhghihl|OoPoRoToToVnXnXnZn[n^n_n`nbmcmdmfmgmhmjm',
  '笑:<.<.<0;1;3:3:495878778796;5<4<4=3>3?2@1A|;7<7=7>7?7@7A7B7C7D7E6F6F6G6H5J5J5K5L5M5|A:A:A;A;A<B<B<C<C=C=D>D>D?D?E@EAEAEAFAFB|X.X.X/X0W1W3V3U4U5T6T7T7S7S8R9Q:P;P<O<O=|X7X7Y7[7]6^6_6`6b6c5c5e5f5h4h4i4k4l4l4n4|b8b8b9b:b:a;a;a<`<`<_<_=_=^=^>^>^?]?]@[@|VBUCTESFQFPFOGMHKIJIIJGJFJDKBKAL@L>M<M;N|1V4W7W:W=VAVDUFUJUMTPTSTVTYT^T`TcTgSjSlT|NJOMOPOSNUMXL[K^JaIcGfFhCjAl?m<o:p7q5r3s|OVPXRXTZU]V^X`Ya[c]d^f`hbhcjdlfmhnipkqmq',
  '辞:B/A1A2@3?3>3=4<5;5:68777675748382909/9.:|,G.G/G1G3G3G5F7F8F:F<F=F?FAFAECEEEFEHEJE|;7<9<;<<<><?<A<B<D<F<G<I<J<K<M<O<P<R<T<U|1W2X2X3Y3Z3]3^3^3_3`3b3c3c3d4f4g4h4h4j4k|3X4W6W8W:V<V=V@UAUCUETFUGXGYF[F^F_FbEcDe|5h6h7h7h9h:h;h<g<g=g>g?g@gAgAfCfDfEfFfFf|Z-[-[.[.].]/]/]0]1]1]2]3]3]3]4]5]5]6]7]7|N9O9Q9S9T9V8X8Y8[8^7_7a7c7d7f7h7i7k7l7n7|R>R?S?S@S@TATATATBTBTCUCUDUEUEVFVFVFVGVG|h;h<h<h<h=h>g?g@gAfAfBfBeCeDeEdFdFcGcGcH|JLLMNMPLRLTLVKXK[K^K`JbJdJfJhJjJlJnJqJrJ|NZOZQZSZTZWZXYZY]Y^Y`XbXcXeXhXiXkXlXnXpX|]M^O^P^R^T^V^X^Z^]^_^a^c^e^g^i^k^m^o^q^s',
  '関:1.3235393<3@3C3G3J3N3Q3U3X3]3`3d3h3k3n3r|30507/9/;/=.?.A.C.F.G/G2G3G6F8F:F<F>FAFB|38485868788897:7;7<7=7>7?7@7A7B7C7D7E7F7|3B4B5B6A7A8A9A:A;A<A<A>A?A@AAAAABADAEAF@|W-W.X.X0X1X2X3X4X6X7X7X9X:X;X<X=X>X@XAXA|X.^.c-h,m-n2n7n<nAnFnLnQnVn[nbngnlnqksgp|X7Y7Z7]6^6^6_6`6b6c6c6d5e5g5h5h5i5j5l5l5|X@Y@Z@]@^@^@_?a?b?c?c?d?f?g?h?h>i>k>l>l>|EGEGFGFHFHFHFIFIFJGJGJGJGJGKHKHKHLHLHMIM|UEUFUFTFTGTGTHTHTITJSJSJRJRKRKQLQLQMPMPM|AQBQCQEQFQHQIQJPLPMPOPPOQOSOTOUOWOXOZO[O|=]?]A]C[E[F[H[J[LZNZOZQZSYTYVYXYZY]Y^X`Y|NRNTNVMXMYL[L^K_JaJcIdGfFgEhDiBkAl?l=m<n|O[O]P^Q_R`SaTbTcUcVdWeXfXgYhZh[i]j^k^l_l',
  '政:0717374757778797;6<6=6?6A5A5C5D5F4G4H4J4|<8=;=<=?=A=D=F=H=J=L=O=Q=T=U=X=Z=]=_=b=c|>J?J@J@JAJAJAJBJCJDJDJEJFJFIFIGIHIHIIIJI|/N0O0P1Q1S1T1U1W1X2Y2[2]2^2`2a2c3d3e3g3h|+j-k.k0j2i3h5h7h8g9f;f<e>d@cAcCcEbFaGaI`|X/X1W3W3V5V7U8U9T;T<T>S?SARBQCPEOFOGNINJ|UAWAXAYA[A]A^A`Aa@c@d@e?g?h?i>k>l>m>o>q>|dDdGcJcLbOaR`T_W^Y]]Z_XbWcUfShQjOlLmJoHp|ONPPRRTTUUWWXXZ[]^^_`abccdefghhjjkllnnpp',
  '留:D,D-C.C.B.A/A/@0?0>1=1=2<2<3;3:393847475|3547494<5>5@5B5E5F5I6J7J9I<H=F?FADCCEAFA|D:D;E<F<F<F=F>G?H?H@IAIAJBJBJCJDKEKFKFLG|R1U1X0]/_/c.f.i-l.n0m3m7l9l<k@jChFhIdJcG|[3]4[6[7Z8Z:Y<Y<X>X@XAWBVDUETFTGSIRJQKPL|7T7V8X8Y8[9^9_9a9c:d:f:h:h:j;l;m;o;q;r<t|8V<VAUEUITMTQTUTYS^SbSfSiUiYh^hbhfgjfner|NUOWOXOYOZO]O^O_OaOcOcOeOfOhOiOjOlOmOnOp|;c=c?cAcDcFcIcJcMbObRbTbVaXa[a^a`acaeah`|<r>qAqBqEqFqIqJqMqOqQqSqUqWqYp[p^p`pcpep',
  '険:-3.3133242617190</=/>1>3=4<6<7;9:;9<8>7@|7@8A:A;B<D<E=F>H?J?J?L?N?O?Q>S=T<U;U9U7U|.3/6/9/</@/C/F/J/M/P/T/W/Z/^/b/e/h/l/o/r|V+V-U.T0T2S3R5Q6P7O9N;M<L=K?JAIAGCFEEFDG|U/V1X2Y3Z4]5^7_7a8c:c;e<f=h>i@jAlBmCnDpE|JFLFMFOFOFQFRFTFUFVEXEXEZE[D^D^D`DaDcDdD|FPFQGQGRGTGTHUHVHWHXHXIYIZI[I]I^I^J_J`Ja|HQJQLPOPQPSOUOXOZO^O_ObOdNgOhPhRgTfWeXd[|J_L^M^O^P^R^S^T^V^X^X^Z^]^^]_]a]c]d]e]g]|UGVJVLVOVRVUUXUZT^TaScRfPhOkMlJnIpFqDsAu|U_W`XaYcZc]d^f_g`hbicjdkelgmhnhpjqlqlrns',
  '危:H*G,F.F.E0D1B2A3A4@5>7=7<8;9::9<7<7=5>4?|E1G0J0K0N0P/R/T/V.X0X2V3T5T7R9Q;O<N>L@KA|6D8E;E=E@DBDFCHCJBMBOARATAXAZA^A`@c@e@h@|7E8G8J8K8N7P7S7U7W7Y6]6_5b4c3f3h2j1l/n.q|AMDNFNJMLMOLRLUKXK[K^M^O^S^U]XZ[Y^XaUaS_|CODRDVDZD_DcDhDlFpIrMsQsUsYs^scsgrkqmnmj',
  '存:5;7;;;=;A:C:F:I9K9O9Q8T8W8Z8^7a7c7g7i7l7|O+O.N1L4K7J:I<G@FBDFBHAJ?M=O;R9T7W4X2[/^|<O<P=R=T=V=X=Y=[=^=`=b=c=f=h=i=k=m=o=q=r|OFQFSFUFWFYF[F^E`EbDdDeFcGbH`J^K]LZNYOXP|WPXRZT[V]X^Z^]___a_c_f_h_j^l^n]q[qXrWqUo|FZH[J[M[OZQZTZVYXYZY^Y_XbXdXgXhXkXmXoXqX',
  '原:7191<1?1A1E0G0J0M0O/S/U/X.[.^.a.d.g.j.l.|9294979;9=9A8C8F7I7L7O6R5T4X3Z2^0`.c-e+h|T2T3T3T3T3T4T5S5S6S6S7R7R7R8Q8Q9Q9P:P:P;|A=B>C@CACBDCDEDFDGEHEJEKELENFOFPFQFSFTFU|D?F>J>M=P<S<V<Y<^<a;c;g;i<h@hChFgIfLeOdR|FIGHIHJHLGNGOGQGSFTFVFXFYF[F^F_FbFcFeEgE|GSHRJRKRMRNRORQQSQTQUQWQXQZQ]P^P_PaPcPdP|TTUUUWUYU[U^U`UbUcUfUhUiUlUmUoTqSqQqPpOn|E^E^E`DaCbBcAcAd@e?f>g=h<h<i;j:k9l7l7m6m|e^f_f_g`hahbicicjckdkelflglhmhminjnkolol',
  '薬:/5356594<4?4B3F3I3L3O3R3U3X2]2_2c2f2i2l2|?,@-A-A.A.A/A0A1A2A3B3B4B5B6B7C7C8C9C:C;|Z*[+[,[-Z.Z.Z/Y0Y1Y2Y3X3X4X5X6X7X7W8W9W:|K9K9K:K:K:K;K;K<J<J<J<J<J=J=J=J>J>I?I?I?|AABBCCCDCEDFDGDHDIDJDJDLDMENEOEOEPERESET|DBFBGAJAKAMAOAQ@T@U@WAXBXEXFXIWJWMWOWPWS|EJFJFJHJIJJJJJKJLIMINIOIPIQIRISHTHTHUHWH|FRGRHRIRJRJRKQLQMQNQOQOQPQQQRQSQTPTPUPVP|3A3A3B4B4B5B5C6C7D7D7D7E8E8F9F9F:F:F;G;H|/V0V1V2V3V3U4U5T5T6T7T7S8S8R9Q:Q;P<P<O<O|h<h<h=g>g>f?f@f@eAdAdAcAcBcBcCbCaDaD`E_E|`KaLaLbLcMcMcNdNeNfOfOgOhOhPhPiQiRjRjSkT|0a3a7a:a=aA`D`G_J_M_P^T^W^Z^^^b]e]h]l]o]|NVOXOYO[O^O_OaOcOdOfOhOhOjOlOmOoOqOrOtOv|M_LaJcJcHeGfFhDhBiAj@l>l<m;n9o7p6q4q3r1s|P`RaTcUcWdXeYf[g^h_iajckdlelgmhojplqmqoq',
  '側:91939587787:7<6>5@4A3C3E2F1I0J/L.N.O,Q+S|6C7F7H7J7M7O7R7T7V7X7[7^7a7c7f7h7k7l7o7q|C3D4D7D9D;D=D?DADCDFDGDJDLDNDPDRDTDVDXD[|E3G3J3N3P2T2V3V6V9V<V?VBVEVHVKVNVQVTVWVZ|E@F?F?G?H?I?J?J?L?M>N>O>O>P>Q>R>S>T=T=U=|EKFKFKGKHKIJJJJJKJLJMJNJOJOJPJQJRJSJTJTJ|EXFXFXGXHXIXJXJXKXLXMXNXOXOWPWQWRWSWTWUW|HaHbHcHcGcFdFeFfFgEhDhDhCiBjBkAkAl@l@m?m|Q`RaSaSbTcTcTcUdUdVeVfWfWgXhXhXhXiXjYkYl|c5c7c8c:c<c=c?cAcBcDcFcHcJcKcMcOcPcRcTcU|o.q1q5q9q<qAqEqHqLqOqTqXq[q`qdqhqlpoloil',
  '堂:M-N.O.O/O0O1O2O3O4O5O6O7O7O8O:O;O<O<O=O?|;2;3<3<3<3=4=4>5>5?6?6@7@7A7A7A8A9A9B:B;|b.b/b0a0a1a2`3`3_3_4^4^5^6^6]7]7[7Z7Z8Y9|2@2A1A1B1C1D1E1F1F0F0G0H0I/J/J/K/L.M.N.O|2B6A9A<AAADAG@J@O?R?U?Y>^>a>d>h=l=m@lCiF|=J>J?K?L?M?N@O@O@O@P@QARASATATAUAVAWAXAX|@KAKDKFKGJJJKJNJOJRJTJUJXJYJ[J[MZOZPYSYT|BWDWFWFWHWIWJVKVMVNVOVPVRVSVTVUVWUXUYU[U|>d@dAdCdEcFcHcJcKcMcOcPcRcTbVbXbYb[b^b_b|NXOYO[O]O^O_O`ObOcOcOeOfOhOhOiOkOlOmOnOo|3q7q9q<q?qBqEqHqJqNpPpTpVpYp]o`ocofoholp',
  '席:O*O*P+P+P,P,P-P-P.P.P.P/P/P0P1P1P2P3P3P3|5677;7=6A6C6F5I5L5O4R4U4X3[3^3b3d3h3j3m3|77898<8?7B7E7H7J7N6P5T5V4Y3]2_1c/e.h,j*l|<C>DADCCFCHCJBMBOBRATAWAYA]A_Ab@d@g@i@l@|F<G<G=G?G@HAHBHCHDHFHFHHHIIJIKILINIOIOIQ|Z8[9[:[<[<[=[?Z@ZAZBZCZEYFYFYHYIYJXKXLXM|JPJPKPLPNOOOOOPOQOROSOTOTOUOVOWOXOXNYNZO|>Z?[@^@^@_AaAbAcAdAeAfAhAhAiAkAlBmBnBoBq|@]D[G[JZNZQYTYXY[X_XcXfXiYi^hahdhhgkdlbk|QRRTSUSWSYS[S^S`SbScSeShSiSkSmSoSqSrSuSv',
  '敗:2537393;3=3?3A3D3F3H3J3L3O3Q3S3U3W3Y3]3^|377696<5?4A4E5E7E;E=EAECEFEIELEOERETEXEZ|3B4B5A6A7A7A8A9A:A;A<A=A>A?A@@A@A@B@C@D@|3O4N5N6N7N7N8N9M:M;M<M=M>M?M@LALALBLCLDL|3[4[5[6[7[8[9[:Z;Z<Z<Z=Z>Z?Z@YAYAYBYCYDY|7c8c7d7e7f6g5g5h4h3i3i2j2k1l0l/l.m.m-n,o|AaAaAbAbBcBcCcCdDeDeEfEgFhFhFhFiFiGjGkGl|W1W3W4V6V7U8T:T<T=S>R@QAPCODOFNGMHLJKKJL|TBUCVCXBXBZB]B^A_A`AbAcAd@e@g@h?i?k>l>m>|cDcFcIcKbNaP`S_U^W]YZ]Y_XaVcTeSgQiOkMlJm|OLRNTOUQVSXTYW[X^Z_]`_baccedgghhjjllnmpn',
  '果:90:1;3;3;5<7<7<9<;<<<=<?=A=A=C=E>F>G>I?J|;1?1B1F0I0L/O/S.W.Z.^.b.d0d3c7c:b=aA`D_G|=<?<A<C<E<F<H<J<L;N;O;R;T;U:W:Y:[:^:_9b9|?HAHBHDHFHGGIGJGLGNGOFQFSFTFVFXFXFZF]F^F|1T3T7T:T=TASDSGSJRMRPRTQWQZQ^PbPdPhPkPnP|N2O4O7O<O?OBOFOIOLOOOSOVOYO^OaOdOhOkOnOr|KSKTJWHXGZF[D^B_Aa?c>c<e:g8h7i5j3k2l/m.n|PTRTTVUWVXXYY[[]^^__aacbdcfdhfigkhlinjpk',
  '因:2/33363:3=3A3E3H3K3O3S3V3Y3^3b3e3h3l3p3s|31:1A0F0M0T/Z/b.h.l2l8l>lElKlRlXl_lflllr|<H?HAHCGEGFGIGJFMFOFQFSFUFWFYF[F^E`EcEdE|O6O9O<O?OANENGMJLMKPJSJUHXG[F^C`Ac?d=f;h|OOQORQSRTSUTWTXVXWZX[Y]Z^]_^`_a`bbcccdcf|4q7q:q<q@qBqFqHqKpNpQpTpWpYp^p`ocofoiolo',
  '常:N)O)O*O+O,O-O.O.O/O0O1O2O3O4O5O6O7O7O8O9|<.<.=/=/>/>0?0?1@1@2A2A3A3A3B3B4C5C5D6D6|_+_,_-_.^.^.^/^/]0]0[1[2Z2Y3Y3X3X3X4W4W5|4;4<4<4=3>3?3@3A3A3A3B3C3D2E2F2F1F1G1H0I|5=8<<<?<B<F;I;L:P:T9W9Z8^8b8e7h7l7m:l<i?|@DAEAFAFAFAGAHAIBJBJBKBLBMCNCOCOCPCQCRDR|AFDEFEGEJDKDNDOCRCTCVCXBYB]B]E[F[HZJYLXN|DPEPFPGPIOJOKOLOMOOOOOQOROTOTOVOWOXOYOZO|:Z;[;]<^<_<`<a<c<c<d<f<g<h<h<j<k<l<m<n<o|<]?]B[F[J[MZPZTYWYZX^XbXdZe^ebdediclal^j|NQOSOTOWOXOZO^O_OaOcOeOgOiOkOlOoOqOrOuOv',
  '識:41425252636373737374748485959696:7:7:7;7|-?.?.?0?1?3?3?4>6>7>7>9>:=<=<===?<@<A<B<|0I1I2I3I3I4I5I6I7I7H8H9H:H;H<H<G=G>G?G@G|/T0T1T2T3T3T4T5T6T7T7S8S9S:S;S<S<R=R>R?R|._/`/a0b0c0c0d0e1f1g1h1h1i1j1k1l2l2m2n2p|1a2a3`5`6_7_8_:_<^<^>^?`>a>c>c=e=g=h<i<j|3l3l3l4l5l5l6l7l7l7l8l9l:l:l;l<l<l<l=l>k|O/O/P/P0P1P1P2P3P3P3P4P4P5P5P6P7P7P7P8P8|F;G;H;J;J;K;L:M:O:O:P:Q9S9T9T9U9W9X8X8Y8|J@J@JAJAJAJAJAKBKBKCKCLCLDLDLELELFMFMFMF|W=X>X?X?W@WAWAWAVBVBVCVDUDUEUFTFTFTGTGTH|AKCKFKHKJKMJOJQJTJVJXJ[I^IaIcHeHhHjHlGoH|ITJTJVJWJXJZJ[J^J^J`JaJcJdJeJgJhJiJjJlJm|JTLTNTPTRSTSVRXSXTXVXXXYX]X^X`XcXdXfXhXj|J_K_L_L_M^N^O^O^P^P^Q^R^S^T^T^T^U^V^W^X^|JiKiLiMiNiNiOiOiPhQhRhRhShThThUhVhVhWhXh|^+`/`3`8`<aAaEbJcNcRdVe[f`hdihllnpqsrprl|lNlPlRkTjVjXiYh]g^f`ebdccebg`h_j^l[mYnXp|g7h7h7h8h8h8i9i9i:j:j;k;k<k<l<l<l=l>l>l?',
  '非:E.F2F6F9F=FAFEFIFLFPFTFXF]E`DdBhAk?n<q;u|3@4@5@6@7@7@8@9@:@;?<?<?=?>???@>A>A>B>C>|3M3N4N6N7N7M8M9M:M;M<L<L=L?L@KAKAKBKCJDJ|._._0`1_3_3^4^6^7^7]9]:[;[<Z=Z>Y@YAXAXCX|W,X/X3X7X;X?XBXFXJXNXQXUXXX^XaXeXhXlXpXt|[;];^;_;`:a:b:c:d:e9f9g9h9i8j8k8l8l7n7o8|[I]I^I_I`IaHbHcHcHeHfGgGhGhGiGjFlFlFmFnF|[Z]Z^Z_Y`YbYcYdYeXfXhXhXiXkXlXmXnXoWqWqX',
  '官:N,N,O-O.O.O.O/O/O0O1O2O2O3O3O3O4O5O6O6O7|89898:8;8<7<7=7=7>7?7@7A7A7A6B6C6D5E5E5F|9:<:?9B9E9H8K8N7Q7T7W7Z7^7a6d6g6j7i9g<e=|ACAFAHAJAMAOARAUAXAZA^A`AcAfAhAkAmApArAv|BEEDFDIDJCMCOCQBTBUBXAYA]A^C^E^G]I[K[MZO|CRDRFRFRHRJRJQLQMQOQPQQPSPTPUPVPXPYOZO]O|BbEaGaJ`L`N`P_S_U_X^Z^^^`^a``c`e_h^j^l^o|CrDqFqGqIqJqKqMqOqOqQqSqTpUpWpXpZp[p^o_o',
  '察:O)O)O*O*O+O+O,O-O-O.O.O.O/O/O0O1O1O2O2O3|34353637373738392:2;2<1<1=1=0>0?0@/A/A.A|4676;6>5B5F4I4L4O3T3W3Z3^3c3f3i3l3n5l7i9|===>=?<@<A<A;B:C9D8E7F7F7G6H5I4J3J3K2L1M|??A>E=G<J=I@GBFEEGCJAK?N=O<R9T7U5W3X0Z.[|<F<F<F<F=F=F=F=F>G>G>G>G?G?H?H?H@H@I@I@I|6K6K7K7L7L7L7M7M7M7N8N8N8O8O9O9O9O9P9P9P|R<T<U<W<Y<[<^;_:a:c:c<b=`?_A^B]CZEXFXGVI|OAQASBTCVEXFYG[H^J_JaLbMcOeOgPhRjSlTnTpU|ATCTDTFTGTHTJTJTLSNSOSPSQSSSTRURWRXRYR[R|7_:`<_?_A_C_F^H^J^L^O^Q^T^V]X]Z]^]`]b]d]|N`OaOcOdOfOgOhOjOkOlOnOpOqOrOtOuMuLtJsJq|?g?h?h>i=j<k<l;l;l:m9m8n7o6o5p4q3q3q2q1r|[g]g^h^h_h`haiajbjckcldldlemfnfogohphqhq',
  '愛:S)S*R+P,O-O-N.L.K.J/I/H0F0F0E1C1B2A2@3?3|<5=6=6>6>7?7?7@7@7A8A8A8A9A9B:B:C;C;C<C<|J4J5J5K5K5L6L6L7M7M7N7N7N7O8O8O9O9O:P:P;|b1b2a3a3`4_5_5^6^7]7]7[8Z8Y9X:X:X;W;V<U<|1A1B1C1D1D1E0F0F0F0G0H0H0I/J/J/J/K/L/M.M|1C5B9B<AAADAH@K@O?T?W>[>_>c=g=k=o=p@mBjE|;I;I:J:J:J:K:K:L:L9M9N9N9O9O8O8O8P8P7Q7Q|CGDIFJGLIMJOLONPPPRQTQVQXQZQ^Q_QbQcPdOcN|NFNFOFOFOFOFOGOGOGOHPHPHPHQIQIRIRIRISHSH|_D_D`D`EaEaEbFbFcFcFcFcFdGdGdHeHeIeIfJfJ|ETEUDWDXCXBZA[A]A^@^?_>a<b<c;c:d9e8f7f6g|FZIZMYQXTXXW[XY^W`TcQfNhJjGlDnAq=r:s6u3v|B_E`FaIbJcMdOeQgShTiWjXl[l^n_obpcqfrhrjs',
  '警:.2/21232527191;1<0?0A0B0D/F/H/J/L.N.O.R/|8)8)9*9+9,9,9-9.9.9.9/909191929393949495|H)H)H)H*H+H,H,G-G.G.G.G/F0F1F2F2F3F3F4F4|3738393:3;2<2<1=0>0?/?.@.A.A-B,C,C+D*E)F|4:7:::<9?9A8E8G8J7L8L;L>KAJCJFIHHJFMDNBM|4A5A5A5A5B5C5C5D6E6E6F6F6F6G6H6H6I6J6J6J|6A7A7A9A:A;A<@<@>@?@@@A@A@AAABACADAEAFAF|7I7I8I8I9H:H:H;H<H<H<H=H=H>G?G?G@GAGAGAG|[)[)[*Z+Z,Y-Y.X.X/X0X1W2V3V3U4U5T6T7S7S8|X5Y5Z5[4]4^4_4`3b3c3c3d3f3g3h2h2j2k2l2m2|e6e7d8c9c;c<b<a>`?_@^A^B]CZDYEXFXFVGUHTI|T<V<W=X>Z?]@^A_AaBbDcEeFfFhGiHkIlJmJoKqK|MJMJNJNKOKOKOKOLOLPLPMPMQMQMRNRNROROSOSO|0U3V7V:V=UAUDTGTJTNTQTTTXS[S^SbReRhRlRoS|A[A]C]E]F]H[J[K[M[O[OZQZSZTZVZXYYY[Y]Y^Y|AcBcDcFcGcIcJcKcMcOcOcQcScTbVbWbXbZb]a^b|AjAkAlAlAlBmBnBoBoBpBqCqCrCrCsCtCuDvDvDv|BlDkFkHkJkLjOjPjSjTiWiXi[h^h`i`k_m_o^q^s|EuFuGuIuJuKuMuOuOuQuSuTtUtWtXtYt[t^t_t`t',
  '覚:;/<0<0<1<1=2=3>3>3?3?4?4@5@5A6A7A7A7A7A8|J-K.K.K.L.L/M/M0M0N1N1N2O2O3O3O3O4O4O5P6|c*c+c,c-c.c.b.b/a/a0`1`2_2_3^3^3^4]5]5[6|5=5>5?4@4A4A4B4C4D3E3F3F3F3G3H3I2J2J1K1K|6@9?<?@>C>F=J=M<P<T<W<Z<_<c;f;i;l;o<m?kA|@FAGAHAJAKAMAOAPARASATAVAXAYA[A^A^A`AbAc|AFEFGFJFMFPESEVDXD[D]G]J]M]O]S]U]X][]_]b|BODOEOFOGOIOJNKNMNONONQNSMTMUMVMXMYMZL]L|BWDWEWFWHVIVJVKVMVOVOUQURUTUUUVUXTXTZT]T|BaDaEaF`G`I`J`K`M`N_O_P_R_T_T_V_W_X^Z^[^|IcIeHgGhFiEjDkBlAmAn?o>p<q<q:r9s7t6u5v3v|SbTdTgTiTlTnTqUrXsZt^t`tctethtjtlsnqoool',
  '説:7.7.7/7/80809191:2:2;3;3<3<4<4<5<5=6=7=7|-?.?/?0?2?3?4>6>7>8>:>;><>==?=@=A=C=D=F=|0I2J3J3J4J5I7I7I8I9I:I<I<H=H>H?HAHAHBHCH|1T3T3T4T5T6T7T7T8T:T;S<S<S=S>S?S@RARBRCR|0^0_1`1a1b2c2d2e2f2g2h3i3j3k3l3m3n3o3p3q|2`3`5`7_8_:_<^>^@^A^C^C`CbCcBeBgBhAjAlAm|4p5o6o7o7o8o8o9o:o;o<n<n=n>n?n@nAnAnAnBn|M0N1O1O2O3P3P3Q4Q4R5R6S7S7T7T8T9T9T:U;U<|j-j.j.i/i1h2h3h3h4g5g6f7e7e8d8c9c:c;b<a<|MBNCNDNEOFOFOHOIOJOJOKOMONOOPOPQPRPSPTPT|OCQCTBUBXBZA]A_AbAcAfAhAjAlCkEkGjJiKiNhO|QSSSTSUSVSXRYRZR]R^R_R`RbRcQdQeQgQhQiQjQ|VXVYV[U^T^T`SbRcQePfOhOiNjLlKlJnIoHqFqFr|_T`V`X`[`_`b`d`g`i`lancqeqhqkqmqpqrpsmsk',
  '試:60707071718282939393:3:3;4;4;5<6<6<7<7<7|+@-@.@/@0@2@3@4@6?7?8?9?;><>=>?>@=A=B=D=|2J3J3J4J6J7J7J8I9I:I;I<I<I=H>H?H@HAHAHBH|2T3T3T4T5T6T7T7T8T:T;S<S<S=S>R?R@RARARBR|1_1`2a2b3c3c3d3e3f3g3h3h4i4j4k4l5l5m5n5o|3a4`6`7`9_:_<^=^?^A^B^C^C`CbCcBdAfAhAiAk|6l7l7l7l8l9l:l;l;l<l<l=l>l>l?l@lAlAkAkBk|GAJAKANAOARATAV@X@Y@]?^?a?c>e>g>i>k=m=o>|IOJPJPKPLPNOOOOOPOQOROTOTOUOVOWNXNXNZN[O|RQRRRSSTSTSUSVSWSXSXSYSZS[S]S^R^R_R`RaRb|HgJgJgKgMfNeOePdQcRcScTbUaVaW`X_Y_Z^[^^]|[,^0^4^9_=`A`FaJcOcSdWf[h`idkhmlposqtlth|d-e-e.f.f.g.g.h/h/h0h0h1i1i1j2j2j3k3k3k4',
  '告:?3?4?5>7=7=9<:<;<<;=:>9@9A8A7B7D6E5F4F3G|=>?>A>C>E>F>I>J=L=N=P=R<T<U<X<Y<[<^<`<b<|N*O,O.O0O2O4O6O7O:O<O=O@OAOCOFOGOIOKOMOO|-S0S3S7S;R>RAQFQIQLPOPSOWOZO^ObOfNiNlNpO|;^<_<`<b<c<d<e=g=h=i=j=l>l>n>o>q>q?s?t?v|=`@`C_F^J^L^O^S]U]X[][`[c[d^cbcebhak`m_q|@sAsCsEsFsIsJsLrNrOrQrSrTrVrXrZq]q^q`qbq',
  '種:A.A/A0@1?2>3<3<3;4:48576765747372718/8.9|+E-E.E/E1E3E3D5D7D8D9D;C<C>C?CABBBDBEBFB|;6<9<<<?<B<F<I<L<O<R<U<X<]<`<c<f<i<l<p<r|;D;F:H9I8J8L7N7O5Q4S3T3U2W1X0Y.[.^-^+`*b|>H?I?I@J@JAJAKAKBLBLCMCNCNDODOEOEPFPFQFR|e.e.c/c0a1`2_2^3[3Z3X4X4V5U5T6R6Q6O7O7M7|H>J>M>O>Q>S=U=W=Y<]<^<a<c<e<g<i<l;m;p;q;|KFLGLHMIMJMKMMMNNONPNQNRNTNTOVOWOXOYOZO[|MGPGSGUFXF[F^FaFcEfEiElEmFmHmKlNlPlSlUkX|OPOPQOSOTOVOXOXOZO]O^O`OaOcOdNfNhNiNjNlN|OYQYSXTXUXWXXXYXZX]X^X_XaXcXcXeXfXhWiWjW|[5]8];]>]A]D]G]J]M]O]S]V]X]]]_]c]f]h]l]n|LdNdOdQdSdTdVcXcYc[c^c_cacccdcfchcibkblc|FqHqJqMqOqRqTpVpXp[p^oaocofohojnlnonqnto',
  '達:J3K4L4N3O3P3R3S3T3U3W3X2Y2Z2]2^1_1a1b1c1|U*V+V,W-W.W.W/W0W2W3W3W4W5W6W7W8W9W:W;W<|A?C?F?H?J>L>O=Q=T=V<X<Z<^<`<c<e;g;i;l;n;|NANANAOAOAOAOBOBOBOCPCPDPDPDQEQEQFQFQFQF|a=a=a>a?a?a@a@`A`A`A`B_B_C_C^D^D^E^E^F^F|GJIJJJLJNJOIQISITHVHXHYH[G^G^G`GbFcFeFgF|ITJTKTMTOTOSQSSSTRURWRXRZQ[Q^Q_PaPbPcPeP|C^E^G^J^L^N^P^S]T]W[Y[[[^ZaZcZeZhYiYlYnY|VJWLXMXOXPXRXTXUXWXXXYX[X^X_XaXcXdXfXgXh|.3/3031314243435354646575767777878798:8:|,Q.R1Q3P5O7M:N9P7R6T5W6X7Z:]:_9b7c5e3g1h|.i2i5h8h<i?iBjFkIkLlOlSmVmYn^o`pcqgqkqnq',
  '類:03031314242435353636374747475859596:6:6;|J1J2J2J3I3I3I4H4H5G6G6G7F7F7F7F8E8E9D:D:|.A/A1A3A4A6A7A9A;@<@>@@@A?C?E?F>H>J>K>M>|<-=.>0>3>4>6>8>:><>>>@>A>D>F>H>J>K>N>O>Q|<A<A<C;D;F:F9G8H7J7J5K4L3M3O2O1P/Q.R.R,S|ADAEAEBFCFDFEFEGFGFHGHHIHIIJJJJJJKKKLLLM|-^._0_3_4^6^7^9^;^<^>^@^A]C]E]F]H[J[K[M[|=U=W=X=[<^<_<b;c:e9g8h7j6l5m3o3p1q/r.t,u|>c?d@dAeAeAfBfCgDgDhEhFhFiFjGjGkHlIlIlJm|P0R1T1U1W0X0Z0^0_0a/c/d/f/h/j/l.m.o.q.r.|_3_3_4_4_5^6^6^7^7^7^8^9]9]:[:[;[<Z<Z<Z=|T=U?UAUCUEUGUIUKUMUOUQUTUUUXUYU]U^UaUcUe|V>Y>^>a=c=g<j<m<o?oBoFoIoLoOoSoVoYo]o`oc|VJWJXJYJ[J]J^I_IaIbIcIdIfIgIhHiHkHlHmHnH|VUXUXUZU[U]U^U_UaUbUcTdTfTgThTiTkTlTmTnT|VcXcXcYc[c]c^c_cacbcccdcfcgchcibkblblbnb|[g[hZhZiYjXkXlXlWmVmUnToTpTqSqRqQrPsOtOt|ihjhkikjlklkmlmlnmomonpoqpqqqqrqrrsssttu',
  '報:0717373757677787:7;7<7=7?7@6A6B6D6F6F6H6|<,<-<.<.<0<1<3<3<5<6<7<8<9<;<<<<<><?<A<A|*D,E.E/D2D3D5C7C8C:B<B>B@AAACAEAFAIAJALA|3H3H3I3I4J4J4J5J5J5K5K6K6L6L6M7M7N7N7O7O|FDFEFFFFFFFGFHFHEIEJDJDJDKCKCLCLBMBNANAO|/S1S3S3S5S7S7S9S:R<R=R>Q@QAQBQDPFPFPHPJP|*a,b.b/a1a3a4`7`8`:_<_=_?^A^B^D^F^G^J^K^|<T<V<X<Y<[<^<_<a<c<d<f<h<i<k<l<n<q<r<t<v|P/S/U/X/[.^.a.d.g-i-k/j2j4i7h:g<f?cAaA_>|Q/R3R7R:R>RARERIRLRORTRWRZR_RcRgRjRmRqRu|UOXO]O`NcMgLjKlLlOlSjVhYh]f`dcbf`h^k[mXp|XUYVZX]X^Z_]`^b`cadcedgfhgihjjllllnnpoqq',
  '等:<+<-<.<.;/;0:1929384757677675848393:2;1<|:4;4<4<4>4?3@3A3A3B3C3D3E3F3F3G3H3I3J3K3|A6A6A7A7B7B7B8B8C9C9C:C:D;D;D<D<E<E=E=E>|X*X+X,X-X.X.W.W/V0V1U1T2T3T3T3S4R5R5Q6P6|X3X3Z3[3]2^2_2`2a2b2c2d1e1f1h1h1i1j0l0l1|^4_4^5^6^6^7^7^7^7]8]8]9[9[:[:Z;Z;Y<Y<X<|:F<F>FAFCFEFGEJEKENDODRDTDVCXC[C^C`BcBdC|M;N<O<O=O?O@OAOBOCODOEOFOGOHOJOJOKOMONOO|0R3R7R:R=QAQDPGPJPNOQOTOXO[O_NcNfNiNlNpN|6^9^<^?^A^D^G^J]L]O]R[U[X[Z[^ZaZcZgZiZlZ|XQYSZUZWZYZ]Z^ZaZcYeYhYiYlYnYpYrXtWsUqTq|EcEcFcFcFcFdFdGdGeGeHfHfHgIgIhIhJhJhJiJi',
  '借:=1=3<5<7;9:<9=8@7A7C6F5G3J3K2M0O/Q.S-T+V|7F7I8K8M7O7R7T7V7X7Z7^7`7c7d7g7i7k7m7p7r|G>I>J>M>O>P>S=T=V=X<Z<]<^<a<c<d<g<h<j<l<|O3O4P5P7P7P9P:P<Q=Q>Q@QAQBQDQEQFQGQIQJRK|c.c/c1c2c3c5c7c8c9c;c<b>b@bAbBbDaFaGaHaJ|ANCNFNHNKMNMPMSLULXLZK^K`KcJeJhJjJlJpJrJ|LUMVNXNYN[N^N^N`NbNcNeNfNhNiNkNlNmNoNqNr|NVQVTUVUXT[T_TbTdTfUfXf[f^fafcfgfiflfnfq|OcOcPcRcScTcUbWbXbXbZb[b^b^a_aaabacadaea|OpOpQpRoSoToUoWoXoXoZn[n^n^n_nanbncndnem',
  '座:O.O.O.O/O/O0O0O1O2O2O3O3O3O4O5O5O6O7O7O7|3:7:9:<:?:B9E9H9J9N8Q8T8W8Y8^7`7c7f7i7l7|6;7=7@7C7F7I6K6O5Q5T4W4Y3^3`1c0f/h.k,m*p|FDFEFFEGEHDJDJCKBLANAO@O@P?Q>R=S<T<T;U:V|FLFLFMGMGNHNHOIOIOJOJPJQJQKRKRLSLTLTMTMU|dBdDdEcFcFcGbIbJaJ`K`L_M^N^O^O]P[QZRYSYT|dKdKeLeLfMgMgNhNhOhOhOiPiPjQjQjRkSkSlTlT|R?SASDSFSHSJSMSOSRSTSWSYS]S_SbSdSgSiSlSn|AaCaEaFaHaJ`L`N`O`Q_T_U_W_X_[^^^_^a^c^e_|7p:q=q@qCpFpIpKpOpQoToWoZo^oaocngninlnoo',
  '忘:M,M,N-N.N.N/N0N0N1N2N3N3N4N5N5N6N7N7N8N9|1<3<7<:<<<@;B;F;I:K:O:R9T9X8Z8^8b8d7h7k8|=>>A>C>F>H?JALDMFMJMLMOMQMTMVMYM]M_MbLdK|3`3a2b2c2c2d1e1f1g0h0h0i/j/k.l.l.m.n.o-o|;[<_>b@eBhEjGlJmMoPqTqWrZr^rbseshrlqlnil|NZN[N[O]O^O^O^O^O_P`P`QaQaRaSaSaT`T`T_T^|hVhWiWjXjXkXlYlZl[m[m]n^o^o_p_p`qaqbqcqc',
  '洗:435354646475757586869697:7;7;7<7<8<8<9<9|.F/F/F0F1G1G2G3H3H3I3I4J5J5J6J6K7K7L7L7M|.l.l0l1l1k2j3i3h3h4g4f5e5d6c6c7b7a7`8^8^|J9J:J;J<J=I>I@HAHAGBGDFEFFFFFGEIDJDJCKBL|KALANAOAPARATATAVAXAX@Z@]@^?_?a?b>c>e>g?|U.V0V2V3V5V7V8V;V<V>V@VAVCVEVFVHVJVKVMVO|AQCRFRHQJQMQOQQPTPVPXO[O^OaOcOeOhOjOlOoO|OTOUOXNYM[L^K_JaJcIeHgFhFiDkClAnAp?q=r<s|YR[T[X[Z[^[a[c[g[i[l]o_qcqeqhqkqmqpoqlqi',
  '験:/1131416181:1<1>1@1A1C1F1G1I1K1M1O1Q0S0T|1322324252717191:1;1<0=0>0@0A0B/C/D/F/F/|:3;4;6;7;9;;;<;>;@;A;C;E;F;H;J;K;M;O;P;R|1=2=3=4=5=6=7<7<9<:<;<<<<<><?<@;A;A;B;D;|1H2H3G4G5G6G7G7G8F9F;F<F<F=F>F?F@FAFBFCF|1T3T7S:R<Q@QCPFQFTFWFZF^FaEdDhCjBmAp>p<m|+a+a+b+c+c+c+d+e+e*f*g*g*h*h*h*i*j*j*k)l|0^0^0^0_1_1`1`1a1a1b2c2c2c2c2d2d2e2e2f3g|6Z6[6[7]7]7]7^7^7^7^7_7_7_7`8`8a8a8b8b8b|;W<X<X<X<X<X<X=Y=Y=Z>Z>Z>[>[?[?]?]?^?^?^|X,Y-X.X0W2V3U4T6T7S8R:Q<P<O>N?MALAJBJDHE|Y.Z/[0^2^3_3a5b6c7d8e9g;h<h<j>k?l@mAoBqB|PCRDSDTDTCVCWCXCXBZB[B]B^B_B`AaAbAcAdAeA|KNLOMOMPMQMRNSNTNTNUNVOWOXOXOZO[O]O^O^O_|NOOORNTNVNXN[M^M`MbMdLgLhLkMkOjQiSiUhXhY|O]Q]S]T]U[V[X[Y[Z[][^Z_ZaZbZcZeZfZhYiYjY|YEZHZJZMZPZSYUYXX[X^WaVcUfThQkOlNnKpIqFs|Z][^^_^`_bacbdcedfehghhiikjlkllnmooppqqq',
  '許:7/7/7/70708181819292:3:3:3;3;4;4;5<5<6<6|+>-?.?/>1>3>3>5>7>7=9=;=<===?<A<A<C<E<F<|1J2J3J4J5J6J7J7J8I9I:I;I<I=H>H?H@HAHAHBH|2T3T3T4T5T6T7T7T9T:T;T<T<T=S>S?S@SASASCS|0_1`1a2b2c2c2d2e3f3g3h3i3j3k3l3l3m3n3o4p|2a3`5`7`8_:_<_=^?^A^B^D^D`DbCcCeBgBhAjAl|4n5n6n7n7n8n9m:m;m<m<m<m=m>m?m@lAlAlBlCl|V-V.V0U2U3T5T6S7R9Q;Q<P=O?OANALCKEJFJGIH|R?S?T?V?X>X>Z>]>^=_=a=b=c<e<f<h<h<j<l;m<|GQJRLRNQPQSQUQXPZP]P_ObOdOgOiOkOmOpOrOuO|^A^B^F^H^J^M^O^R^U^X^Z^^^`^c^f^h^k^m^p^s',
  '静:17373757777797;7<7=7?7@7A7C7D6F6G6H6J6K6|=->.>/>1>2>3>4>6>7>8>:><><>>>?>A>B>C?E?F|3@3@4@6@7@8?9?;?<?=?>?@>A>B>C>E>F>G=H=J=|+I-I.I0I3H4H6H7H9G;G<G>GAFBFDFFFGFIFJFMF|5O6P6R6T6U6W6X6[6^6_6a6c6e6g6h6j6l6m6p6q|7O9O<O@OBNFNHOHRHUHXH[H_HbHeHhHkHnGqEqCo|7X7X8X9X:X;X<X<X=X>X?X@XAWBWCWDWEWFWFWGW|7c7c8c9c:c;c<c<b=b>b?b@bAbBbCbDbEbFaFaGa|X-X.X/X0X1W3W3V4V5U6T7T8T9S:S;R<Q<P=P>O?|W5X5Z5]5^4`4b3c3e3g3h5g7f8d:c;c<b>a@`A_B|PESEUEXEZD^DaCcCfChBkBmCmFmHlKlNlPlSkUkX|NOPPROTOVOXOZO]O_OaNcNeNhNiMlMmMpMqMsMvM|PZRZSZTZVZXZYZZZ]Y^Y`YbYcYdYfXhXiXjXlXmX|^F_H_J_M_O_R_T_W_Z_^_`_c_e_h_j_m_p^qZoXm',
  '煙:.A.B.B.C.D/E/F/F/G0H0H0I0J1J1K1L1M1N1O2O|E<E<E=E>D?D?C@CABAAAABACAC@D?E?F>F=F=G<G|90:3:7:::>:A:E:H9L9O9S8W7Z7^6b4e3h1k.n,q|;X<Y<Y<Z=Z>[>]?]@^@^A_A_A`BaBbCcCcDcDdEe|G5J6K6N5O5Q5T4U4X4Y4[3^3`3c3d3g3h3j3l3n3|GAHBHCHDHEIFIFIGIHIIJJJJJKJLJMJNJOJOJPJQ|ICKBOBQATAWAYA]@`@c@e?h?k?m?oAoDnFmImKlO|S7T7T9T:T<T<T>T?TATATCTDTETFTGTITJTKTLTN|`5a7a7a9a:a<a<a>a?aAaAaCaDaFaFaHaIaJaKaM|KOMOOOPOROTOUOWOXOZN]N^N`NbNcMeMgMhMjMlM|M^O^O^Q^S^T^V^X^Y][]]]^]`]b[c[e[g[h[i[k[|ZSZT[T[V[W[X[Y[[[][^[_[a[b[c[d[e[g[h[i[j|FlHlJlMlOlRlTlVlXk[k^kakckfkhjjjljojqjtk',
  '加:.F3F7F;E?DCCGBKANDNHMLLPKTJXI^HbFeDiAk=h|@0A3@7@:?=>A=D=G<J;N:P9T7W6Z4^3a1c.f-i*l|VEWFXHXJXLXNXOXQXSXTXWYXYZY]Y^Y`YcZdZfZh|XFZF^FaFcEgEiDlDoDqFqHqKqNqQpToVoYo]n`nc|[e]e^e_e`eaececdddedgdhdhdidkdldldmcncpc',
  '容:O+O+O,O,O-O.O.O.O.O/O0O0O1O2O2O3O3O3O4O4|3637373839393:2;2<2<2<1=1>1?0@0@0A/A/B/B|4777;7>7B7F7I6L6P5T5W5[4_4c4f4j3m4o6m9j;|C>C?BABAABAB@C?D>E=F<F<F;G:H9H8I7J7J6J5K|X>Y?Z?[@[A]A^A^A_B`CaCaDbEcEcFdFdGeGfHfI|MFMHLJJKIMHOFPEQCSAT@U>W<X;Y9[7]6^4_3`1b|MIOJPKRMTNUOWPXR[S^T_UaVcXdXfZh[i^k^l_o`|>`?a?c@c@d@e@gAhAhAiAkAlAlAmAoApAqBqBsBt|AbBbEbGaJaLaO`Q`T`V`X_Z_^__b_d^f^h]k[m[p|CrDrFrGqHqJqKqLqNqOqPqRqSqTqUqWqXqYq[q^q',
  '易:>.?.?0?1?3@4@5@7@7@9@;@<A=A>A@AAABADAEAF|@.C.F.I.L.O-R-U-X-[,_,b.c1b3b7a:a<`@_B_F|A:B:D:F9G9I9J9L9N9O8Q8S8T8V8X8Y8[8]7^7`7|BEDEEEFDHDJDJDLDNDODPDRCTCUCVCXCYC[C]C^C|GFGHFJFJDKCMBNAO?O>P<Q<R:S8T7T6U4V3V1W0X|BOFPKOOOTOXO^NcNgMkNkRjWh[h`edchal^pZqVo|KRKTJTJVIWGXFYFZE[C]B^A_@`>a=a<b:c9c7d7e|ZQZTYUXXWYU[T^R_PaOcLdJfIhFhEjCkAl?m<n:p',
  '財:2336373:3<3>3A3C3E3G3I3K3N3O3R3T3V3X3[3^|3473:3=3@3C2F2G5G8G<G?GBGEGHGKGOGRGUGXG]|3A5A6A7@7@8@9@;@<@<?=?>?@?A?A?B?C?D>F>F>|3M4M5M7M7L8L9L:L<L<L=L>K?KAKAKBKCKDKFJFJ|3[5[6[7Z7Z8Z9Z;Z<Z<Y=Y>Y@YAYAYBYCXEXFXFX|8b8c8c8d7e7e7f6g5h5h4h3i3j3j2k2l1l0l/m/m|DaDaEbFbFcFcFcGdHdHeIeIfJgJgJhJhKhKiKjLj|OAQASATAVAXAZA]@^@a@c?d?g?h?j>l>n>p>q>t>|f.g1h5h8h<hAhEhIhLhPhThXh]hahehihlgqcp`m|gFgHfJdKcMcOaP`Q^S]T[UYVXXVXTZS[R]P^O_M`',
  '若:2:5:7:;:>:A9D9G9J8N8Q8T7W7Z7^7b7d7h7k7n7|@.A/A0A2A3B3B5B6B7C7C9C:C;D<D=D>D?EAEAEB|],]-].]/]0]1[3[3[4[6Z7Z7Z9Y:Y;Y<Y=X>X?XA|KFKGJJJKJNIOGQFTFUEWCXBZA]@^>`<b;c9e7f6h|,Q/R3R7Q:Q>PAPFOIOLOPOTNWN[N_McMgMjMnMqM|B_C`DbDcDcDeDfEgEhEiEkElElFnFoFpFqFrFtFu|EaG`J`L`O_Q_T^V^Y^]^_^b^d^f`fceedhcjclbo|FqHqJqKqMqNqOqQqSqTqVqWqXqZq]p^p`papcpdp',
  '忙:/A/A/B/C/D/E/F/F.G.H.I.J.J.K.L.M.M.N-O-O|;9<:<:<:=;=;>;><?<?<@<@=A=A=A>A>B?B@B@CA|7,8/83878;8>8B8F8I8M8P8T8X8]8`8c8h8k8o8r|X.Y/Z1Z2Z3Z3Z5Z6Z7Z8Z9Z:Z;Z<Z=Z>Z@ZAZAZC|CFFFHFJFMFOFREUEXEZD^D`CcCeChBjBlBoBqBtB|NIOLOOOSOVOYO^OaOdOhQkTlXl[l_mclflilllpk',
  '徒:<.<.;/;1:29383747566473738291:0;/<.<.<,=|<<<?<A;A:C9E8F7H7J6J4L3N3O1P0R/S.T-V+W*X|6N7O7Q7T7U7W7Y7[7^7`7b7d7f7h7j7l7n7p7r7t|J:K:M:O:P:R:T9U9W9X8Z8]8^7`7b7c7e7g7h7j7|V+X,X.X/X0X2X3X5X7X8X9X;X<X>X@XAXBXDXFXG|AJDJFJIJKJNIPITIVHXH[H^GaGcGfFhFkFmFqFsF|XKXLXNXOXQXRXTXUXWXXXYX[X^X_X`XbXcXeXfXh|[X]X^X^X_X`XaWbWcWcWdWfWgVhVhViVjVkVlVlV|LXLYK[K^J_J`IbHcGdFfFhEhDjCkBlAm@n>o=q<q|JaLbOcPcReTfUgXhYi[j^l_lamcoepgqhqkrlros',
  '得:>->.=.</<1;2:393847576675748393:2;1</<.=|A=A?@A?B>D=F<F;H:J9K7L7N6O4P3R2T1T/V.W-X|9O:P:R:T:V:X:Z:]:_:a:c:e:g:h:k:l:n:q:r:t|M-N.O.O0O2O3O4O5O7O7O9O;O<O=P>P@PAPBPDPE|O.Q.T-W-Y-]-_,b,d,g,i,j.j1i3i6i8h<h>hAhC|P7Q7S7T7U7V7X7X7Z7[7^7^7`7a7c6c6e6f6h6h6|RBSBTBTBVBWBXBXBZB[A]A^A_A`AaAcAcAdAfAgA|DNFNINKNNNPMSMUMXLZL^L`LcKfKhKkJmJpJrJuJ|GZJZLZOZPZSYUYXYYX]X_XbXcXfXhXkXmWoWqWtX|fOhQhThVhXhZh^h_hbhdhfhhhjhlhohqgsdrcqao|RbRbScScTcTcTcTdUdUeUeVfVfWgWgWhXhXhXhXi',
  '続:9.9/9183747567483:3;2<0=/?/A1A3B3C5D7E8E|C7B9A<?>=A<C:E7G6J4K2N0O/R2R4Q7P:O=O@OBN|?H@I@IAJAJAJAJAKBKBLBLCMCNCNDODODOEPEPEQ|:S;T;U;W;X;Z;];^;`;b;c;e;g;h;j;l;m;o;q;r|2[3]3^2^2_2`1a1b1c0c0d/e/f.g.h.h.i-j-j,k|B[C]C]C^D^D_D_E`EaEbEbFcFcFdFeFeFfFgFhFh|K8M8O8P8R8T8U7W7X7Z7]7^7`7b7c6e6g6h6j6l6|Y+Z,Z.Z.Z0Z1Z2Z3Z4Z6Z7Z8Z9Z:Z<Z<Z>Z?ZAZA|OCPDRCSCTCUCWCXBYBZB]B^B_A`AbAcAdAeAgAhA|KMKMJNJOJOJOJPJQJQJRJSJSJTJTITIUIVIWHWHX|LNONPMSMUMWLYL[L^KaKcKeJgJiJlJmJpKoMmOlP|TVTXTYT[T^T_SaRcRdQePgOhOjNkMlLnKoJqIqHs|`TaUaXa[a^aaacafahakbmcpeqhqjqlqoqqprmrk',
  '連:G6I7J7L6O6P6R6T5U5X5Y5[5^4_4a4c4e4g3h3j4|F?G@HAHBICIEIFIGJHJJJJJLJMJNJOKPKRKSKTLU|I@K@O?Q?T>W>Z=^=a=d<g<j<l>lAkEkGjJiMhPhS|JJLINIOIQISITHVHXHYHZH]G^G`GbGcGeGgFhFjF|LTNSOSPSRSTSTSVRXRXRZR]R^R_RaQbQcQeQfQhQ|E^G^I^K^N^P^R^T]W]Y][]^[a[c[f[h[jZlZoZq[|W*X.X1X4X7X;X>XAXEXHXKXOXRXVXYX^XaXdXhXk|32324343536364747575868697:7:7;8;8<9<:<:|-L/L2K5J7J:I<J;L:O8Q7S7V9X;Z<];_9a7c5d3g|/h3h6g9h<h@hCiFjJkMlPmTnVoYp^qaqdqhrlror',
  '困:2033373:3>3A3E3H3L3O3S3W3Z3^3b3f3i3l3p3t|32:1A0F/M/T.Z.a.h.l0m7m=mCmJmPmWm^mdmkmq|;D=D?EADCDFDGDJCKCNCPCRBTBVBXBZA^A_AbAcA|N4O7O:O<O?OAOEOGOJOMOOOROUOXOZO^OaOcOgOi|NDMFMGLIKJJLJNIOGQFRFTEUCWBXAY@[?]=^<_;a|OFPFQHRJSJTLUMVOWOXQYRZT]T^V^W_XaYbZc]d^|4p7p:p<p@oBoFoHoKoNoQoTnWnYn^n`ncnfninlm',
  '機:*B,C-C.C/B1B2B3B4A5A7A7A9A:A<A<@>@?@A@A@|7.8285888<8@8C8G8J8N8R8U8X8]8a8d8h8l8o8r|7C7E7F7G6I5J5L4N3O3Q3S2T1V1W0X/Z.].^-`,a|;H;H<I<I<J<J=J=J>K>K>L?L?M@M@N@NAOAOAOAP|K.K0K1J2J3J4J5I7H7H8G:F;F<F=G>H>I?J@JAKA|O:O<N=M?LAKAJCJEIFHHFJFKFMHLJKKKMJOJPIRI|OFOFPFPFPFQGQGQGQHRHRIRIRISJSJSJSJSKTKTL|c,c-c.b/b0a2a3`3_4_6^7^7]8]:^;_<`<a<b=c>|j1j3i4h6h7f9e;d=c?bAaA_C^E`FbFcEfDhCiCkB|i>j?j?k@k@k@lAlAlAlAlBlBmBmCmCnDnDnEnEnF|CWFWHWJWMVOVRUTTWTYT]T_SbSdShRjRlQoQqQtQ|MXMZM]M^L_L`LbKcKdJeJgJhIiHjGkFlFmEnDoCq|OaObObPbPcQcQcRcRcScSdSdTeTeTeTfTfUgUgUh|S,T0U4U9V=WBXFYKZO]T^X`]badegijlmpqrsqsl|kWkXjZi]h^h`gaecddcfbgah_i^k]lZmXnWoUpTq|cIcIcJdJdJdJeJeJfJfKfKgKgLhLhLhMhMhMhNhN',
  '飛:;3?3C3F3J2O1S1W0Z1Z5Z9Z=]A_DbFfIiJmKqJqF|h0h0g1g1g2g2f3f3e3e3e4d4d4c5c5c6c6c6b7b7|b;b<c<c<c<d<d<e=e=f>f>g>g?h?h@h@hAiAiAiA|K7L:L=L@LCLFLJLLLOLSLULXL]L_LcLfLhLlLoLr|A<A<A=A>@?@@?A>A=A=B<C<D;D:E9F8F8F7G7H6H|>E?F?I?K?M?O>R>T>V=X=[<^<`;b:d9f8h7j6l4m|/S5S:R?QDOIONMSKXJYNYSYXZ^]c_hckhnlpqpqk|hPhQhQhRgRgSgSfTfTeTeTdUdUcUcVcVcWbWbWaW|b^c^c^c^c^d_d_e_e`f`fagagbhbhchchcicidid',
  '害:M*N*N+N+O,O,O-O.O.O.O.O/O0O0O1O1O2O3O3O3|858686878788797:7;7<7<7<7=7>6?6@6A5A5A5B|97<6?6B5E5H5K4N4Q3T3W3Z3^3a3d3h3j3k5h7f9|=C?CACBCDCFCHBJBKBMBOAQASATAVAXAZA]A^A`A|M9N;O<O=O?OAOBOCOEOFOHOJOJOLONOOOQOSOTOU|>M@MAMCMEMFMHLJLKLNLOLQKSKTKVKXJYJ[J^J_K|2X5X8X;X>XAXEXHWKWNVQVTVXU[U^UbTeThTlTnU|>b?c?c@d@e@g@hAhAiAkAlAlAmAoApAqAqArBtBu|@cBcEcGcJbLbObQaTaVaX`[`^`aaacae`h_j^l^o|BrDrFqGqIqJqKqMqOqPqRqTqUqVqXpYp[p^p_pap',
  '余:M+M.L0J2I4G6F8D:B<A=?@<A;C9E7F5G3I1J.L-N|N.O0Q2S3T4V6X7Z9]:^<`=b>d@fAhCiDkFmFoHqI|AGBGDGFGGGIGJGKFMFOFPFRFSFTFVFXEYEZE]E^E|7V:W<W?VAVDVFUIUKUNTPTSTUTXTZT^T`TcTeShT|NIOKONOPOSOUOXO[O^OaOcOfOhOkOmOqOsLsJqHp|@a@b?c>d=e<f<g;h:h9i7j7k6l5l3m3n2o0o/p.q|]_^`^a_a`bacbccccddeeffgghghhihjikiljlkm',
  '難:.:/:1:3:4:697999;8<8>8@8A7C7F7G7I7J7L7N7|6162637374757677777878797:7;7<7<7=7>7?8@|E.E/E0E1E2E3E3D4D5D6D7D7C8C9C:C;C<B<B=B>|/E0E0F0F1F1G1H1I1I2J2J2K2K2L2M3N3O3O3O3P|1F3E4E7D8D:D<C>C@CABCBFBGAIAJCJEJFIHHJHL|3O4O5O7O7N9N:N<N<N=N?M@MAMBMCMEMFMGLHLIL|3X3X5X6X7X8X:X;X<W=W>W@WAVBVCVEVFVGVHUJV|.c0c2c3c5c7c8c:c<b=b?bAbBaDaEaFaH`J`K`M`|<E=G=J=M=O=R=T<X<Z<^<`;c:e9h7j6l4n3q1r.t|=f>g>g?g@hAhAhBhCiCiDjEjFkFlFlGlGmHnInIo|X/X1X3X4W6W7V9U<T=T?TASBRDQFPGOIOJNKMMKO|SCTFTHTJTMTOTRTTTWTYT]T_TaTcTfThTkTmTpTr|f1f1f2e3e3e4d5d6d7d7c8c8c9c:c;b<b<a=a=a>|TBUAVAXAYA[A]A^A`AbAcAdAfAh@h@j@l@l@n?p?|bBcDcFcHcJcLcNcPcRcTcVcXcZc]c_cacccechci|TNVNWNXNZN[N^N^N`NaMcMcMeMfMhMhMjMkMlLmL|T]V[X[X[Z[[[^[^[`[aZcZcZeZfZhZiZjZlYlYnY|TkVkXkXkZk]j^j`jajcjdjfjgjhjjjlilinipiqi',
  '確:.<0<1<3<3<5<6<7<8<:;;;<;=;>:@:A:B:C:E:F:|7=7@7A7C7E6F5H5J4L3N3O2Q2S1T0V.X.Y-[,]*^|4P4Q5R5T5T5U5W6X6X6Z6[6]6^7_7`7b7c7c7e7f|6R7Q9Q;P<P>P?OAOBODOEQESETDVDXCYC[C^B^B`|7c8c9c:c:c;c<c<c=c=c>b?b@b@bAbAbBbBbCbDa|M9M9M:M;L<L<L=L=L>L?K@KAKAKAJBJCJDJDJEJF|N;P:S:T:W9Y9]9_8a8c8f7h7j7l7o7q7r9q<o=m?|^,^.^0]3[5Z7Y:X<X?WAVCTFTHRJQLOONPLRJTJV|POQPQSQTQVQXQZQ]Q_QaQcQeQgQhQkQlQnQqQrQt|dAdAdAdBdCdCcDcEcEcFcFcFcGbHbHaIaIaJ`J`J|RMSMTMVMXMYL[L]L^L`LbLcLdKfKhKiKkKlJmJoJ|`NaOaQaSaTaUaWaXaZa]a^a`abacaeagahajalam|SXTXUXWXXXYX[X]W^W`WaWcWdWeWgVhViVkVlVmV|ScTcUcWcXcYc[c]c^c`babcbdbebgbhbiakalama|RnTnUnWnXnZn]n^n`nbncnemhmimkmlmnmpmqmrl',
  '在:3?6@8?<?>?A>D>G>J=M=O=S<U<X<[<_<b<e;h;k<|O-O0N3M6L9J<J?HBFEEHCJAM?P=S;U8W6Y3]1^.`|8O:P:R:T:V:X:Z:]:^:a:c:d:g:h:j:l:n:q:r:t|FZHZJZKZMZOYQYSYTYVXXXZX]X^XaXcXdXfXhXjX|WFXHXJXLXOXPXSXTXWXXX[X^X_XbXcXfXhXjXlXn|ApCpFpHpJpMpOoRoToWoYn]n_nbndngmimlmonqn',
  '夢:6384<4>4A3D3F3I3K3O3Q2T2W2Y2]1_1c1e1h1j1|C,C,D-D.E.E.E/E0E1F2F3F3F3F4F5F6F7F7F8G9|[*]+],]-]-[.[.[/[0Z0Z1Z2Z3Y3Y4Y4X5X6X7X7|:=;>;>;?;@<A<A<A<B<C<C<D<E<F<F=F=G=H=I=I|<??>A>E>G=J=M<P<S<V<X<]<_<c;e;h<h>hAgDfF|I>J>J?J?J@J@JAJAJAJAJBJBJCJCJDKDKEKEKFKF|X=X>X>X?X?X@X@XAXAXAXAWBWBWCWCWDWDWEWEWF|>HAHBHDGFGHGJGLGOFPFRFTFVFXFZF]F_FaFcFeF|6O6O6O6P5Q5R5S5T4T4T4U3V3W3X3X3X2Y2Z1[1[|7P:P=OAOEOHOKOONSNVNYM^MbMeMhLlLpMpOmRkT|MQMRLTKTJVJWIXHXFYF[E]C^B^A_@`?a=b<b;c:c|KXOXSXVXYX^X[[Y_WbTdQgOhLkIlFnCp@q<s9u6v|F`GaHaHaIaIbJbJbJbJcKcKcKcLcLcMdMdNdNeNe',
  '産:O)O*O*O+O+O,O-O-O.O.O.O/O0O0O1O1O2O3O3O3|;6<6?6A6D5F5H5J5M4O4R4T3V3X3[3^3a3c3e3h3|C9C9D:D;E<E<F<F=F>F>F?G@GAGAHAHBHCIDIEIE|^6^7^7^8^9^:];]<]<[=[>[?Z@Z@ZAYAYBXCXDXE|6I8I<I>IAHEHGHJGMGPGTFVFYF]F`FcFfFiFlFoF|9J:L:O:Q:T9U9X8Z7^7`7b6d5g3h3k2m0o.q-s+u|GOGOGQGRGSFTFUFVEWEXDXCZC[B]A^A^A_@`?a>b|GXIXJXLXOXPWRWTWUWWWXVZV]V^V`UbUdUfUhUiU|TLUNVOVQVTVUVWVYV[V^V`VbVcVfVhViVlVmVoVq|EeFeHeJeKeMeOdQdSdTdVdXcYc[c^c`cbcccecgc|<s?sAsDsGsJsLrOrRrTrWqZq^q`qcqfqhqlqnqqq',
  '倒:;0;3:497887:7<6>5@4B3D3F2G1J0K.M.O-Q+S*T|5D6F6H6J6M6O6Q6T6V6X6Z6^6`6c6d6g6i6l6m6p|A6C6E6F6G5I5J5K5M4N4O4Q4R3T3U3V3X3Y3Z3]3|M7M9L;J<J>I@GAFDEFDGEHGGIFKFMFOEQETDUCWC|T<T<T=U>U>V?V?W@WAXAXAXBXBYCYDYDZEZFZF[F|BVCVEVFVGVHVJUJULUNTOTPTQTSTTTUTVTXTYTZT|NHOJOKOLONOOOPOROTOTOVOXOXOZO]O^O_OaOcOc|AjBjDjEiFiGhIhJgKgMfOeOdQcRcTcUbVbXaY`Z`|c;d<d>d@dAdCdEdGdIdJdLdNdOdRdTdUdWdXdZd]|o0q3q7q;q>qBqFqJqNqQqUqXq^qaqeqhqlppmpkm',
  '妻:<5>5A5B5E5F4I4J4M3O3Q3S3U3W3Y3[3^3`3c3d3|;>>?A>D>G>J=M=P=T<W<Y<^<a<c=c@bCaF`I_K^O|2H5I8I<H?HAHEGHGKGOFRFTFXF[F_FcFfFhFlFoF|<R>R@RARDRFRGQIQJQMQOPPPRPTPVPXOYO[O^O`O|N+O-O.O0O3O4O7O8O:O<O>O@OBODOFOHOJOLONOO|JTIWHYF^D`BcAeAhEhHhKhNiQjTkXlZm^napdqgt|YWYYX]X_VaTcSeQgOhNjKlJmGnEpCqAq>r<s9t7u|-`1a4`7`<`?_B_F^J^M^P^T^X][]`]c]g[j[n[q]',
  '議:6/6/7/707070718182829293:3:3:3;4;4;5;5;6|+>->.>/>1>2>3>5>6=7=9=:=<<<<><@<A<B<C<E<|1J2J3J3J4J5I6I7I7I8I9I:H;H<H<H=H?H@HAHAH|1T2T3T3T4T5T6T7T7T8T9S:S;S<S<S=S>S?R@RAR|0`1`1a1b2c2d2e2f2g2h3h3i3j3k3l3l3m3n3o3p|2`3`5`7_8_9_;^<^>^@^A^B_AaAbAcAeAg@h@i?k|4m5m5m6m7m7m8m9m9l:l;l<l<l<l=l>l?l@lAlAl|L.L.M.M.N.N/O/O0O0O1O1P1P2P2Q3Q3Q3R3R4R5|b)b*b+b,b,b-a.a.a.`/`/`0_1_1_2^3^3^3^4]4|J9L9N9O9P8R8T8U7W7X7Y7[7^7_7a6b6c6e6g6h6|X8X9X:X:X;X<X<X=X>X>X?X@XAXAXBXBXCXDXEXF|L@NAOAP@R@S@T@U@W?X?Y?Z?]>^>_>a>b>c=d=f>|HHJHLHNHOGRGTGUFXFYF]F^F`FcEdEfEhDjDlDnD|QKQLPMPNONOOOONOMPMPLQKQJRJRJRISHSGTGTFT|FXHXJXLXOXPXSXTWWWXV[V^U`UcTdTgThTkTmToT|OQPSPTPWPXPZP^P_PbPcPePhPiPlPmPoOqNqLqJo|GhHhIhJhJgKfLfMeNdOcOcPcPbQbRaS`T`T_U^V^|ZJ]L^O^R^T_W`Za^b`ccdffhgkilkolqosqtsqrn|iYiZh]h^h_gafbecddcfcgbh`i_j^k^l[lZmXnXo|cIcJdJdJeJeJeJfJfKgKgKgLhLhLhMhMhMhNiNiO',
  '犯:B1B2A3A4@6?7>7=9<:;;:<8=7>6?5@4A3A2B0C/D|336587;;==>A@DAHAKAOBSBVBZA^Ab@f?i=l:n7l|>I>J=K=M<N<O;P:Q9S7T7T6V5W4X3X2Y1[0].^.^|M8P8T7W7Z7^6c6f5i5k7j;j>iAhFhIfLeOcS`S^P|N8O=OAOFOKOOOTOYO_OcOhQlUoZo`pdoionnqlrh',
  '罪:3/40515253536465676768797:7;7<7<7=7>7?7@|5191<0A0D/H/K/O.S.V.Z.^.c-f-i-l.l3j6i9h<|E0F1F2F2F3F3F3F4F5F6F6F7F7F7F8F9F:F:F;G<|W/W/W0W1W1W2W3W3W3W4W5V5V6V7V7V7V8U9U9U:|8>;===@=B<E<G<J<L<O<Q<T<V;X;[;^;a;c:e:h:|FBFEFGFJFMFOFRFTFXFZF^F`FcEfDhBkAl?o=q;r|3L4L5L6L7L8L9L:L;L<L=L>K?K@KAKAKCKDKEKFJ|3X3X4X6X7X7X8X:X;X<X<X=X?X@WAWAWCWDWEWFW|.f/g0g2g3f4f5e6e7d8d:d;c<c=c?c@bAbBaDaEa|VAWCWFWIWKWNWQWTWVWYW]W_WcWeWhWkWmWpWsWv|XJXJYJ[J]J^J^J`JaJbJcIdIeIfIgIhIiHjHkHlH|XWXWZW[W]V^V_V`VaVbVcVdUeUgUhUhUiUkUlUlU|XdXdZc[c^c^c`cacccccecfchchcjckclbmbobqb',
  '論:4.4/5/5/506061717172727383838394949595:6|*>+>->.>/>1>2=3=4=6=7=8<:<;<<<><?<A<A<C<|/I0J1J2J3I3I4I5I6I7H8H9H:H;H<G<G=G>G?G@G|0S1T2T3S3S4S5S6S7S7S8S9R:R;R<R<R=R>Q?Q@Q|.^/_/`/a0b0c0c0d0e1f1g1h1h1i1k2l2l2m2n2o|0_2_3^5^7^7^9^;^<^>]@]A^A_Aa@c@d@f?g?h>j|3l3l4l5l5l6l7l7l8l9l9l:l;l<l<l=l=l>l?l@k|X.X/X2W3V5T7T9S;R<P>O@OAMCKEJFIHHIFJELCN|X1Z3[3^5^6`7a8c:c;e<f=h?h@jAlBlDnEoFqGrH|OHOIPIRHSHTHUHWHXGXGZG[G^G^F_FaFbFcFdFeF|IRITJUJWJXJZJ]J^J`JbJcJeJgJhJjJlJmJoJqJr|JTNTQSUSXR^RaQeQhPlQlTlXl]l`ldmhmllokqho|JaKaMaOaQaS`T`V`X`Y`[_^_`_b_c_e^g^h^j^l^|TTTVTWTXTZT]T^T_TaTcTcTeTgThTiTkTlTnToTq|^T_U_V_X_Y_Z_]_^_`_a_c_d_e_g_h_j_k_l_n_o',
  '経:9.9/8173746557483:3<1<0>/@/A0B2C3D5E6F7F|B7A:@<>?<A:C8F7H5J3L1O/Q.S2S4R7Q:P<O@OBN|>H?I?I@J@JAJAJAKAKALBMBMBNCNCOCODODPDQDQ|7T8T8V8X8Y8[8^8_8a8c8d8f8h8i8k8l8m8o8q8r|1Z1]1^0^0_0_/`/a/b.c.c.d.e-f-g-h,h,i+j+j|A[A[A]A]A^A^B^B_B`B`BaCaCbCcCcCcDdDdDeDf|K3O3S2V1Z0^/c.e0c4b7`;^>[AXEVGTJQLNOJQGT|L:N;P<R=T>U@XAYB[C^E_FbGcIeJgKhLjNlOnPqP|J^L_N_O_Q^S^T^V^X^Y^[^^^_^a]c]d]f]h]i]k]|XPYQYSYTYUYWYXYZY]Y^Y_YaYcYcYeYgYhYjYkYl|DnFoIoKoNnPnRnTnWnYm]m_mamcmfmhmkmmmomqm',
  '済:1.2/2/3/3/40405161617272838393:3:4;4;5<5|,A-A.A.B/B/B0C1C2C2D3D3E3E4F5F6F6F7G7G7H|.j.k/j0j0i1h2h2g3f3e3c3c4b4a5`5_6^6^7]7[|V+V,W,W-W-W.W.W.W/W/W0W1W1W2W2W3W3W3W4W4|B7E7G7I7K7N7P7S6U6X6Y5]5_5b4d4g4h4k3m3p4|a7a9_<^=]?ZAXBWDUFTFRHPJOJLLJMIOFOEPCQAR|J>K>N?O?R@TAVBXCYD]E^F`GcHdIfJhJjKlLnMqN|JTJUJWJXJZJ]J^JaJcJdJfIhIiHkGlGnFpFqDsCt|KYMYNYOXPXRXTXTXVXXXXXZX[X^X_X`WbWcWdWfW|JdLdMdOdPdQdScTcUcWcXcYc[c^c^c`cbcccdcfc|fPgRgTgVgXgYg]g^g`gcgdgfghgjglgmgogqgsgu',
  '判:262737373839494:5;5;5<6<6<6=7>7>7?7@7A7A|Q2Q3Q3P4P5O6O6O7O7N8N9M:M;L;K<K<J=J>J>I?|2J3J4J6J7J9J;J<I>I@IAHCHEHFGHGIGJGLFNFOG|.Z/Z2Z3Z6Y7Y9Y<X=X@XAXDWFWHWJVKVNUOURUTV|A.A1A5A8A<A@ADAGAKAOASAVAZA^AcAfAjAmAqAu|[7]9^;^<^>^A^B^D^F^H^J^K^N^O^Q^S^U^W^X^Z|m,o/o3o7o<o@oDoHoLoPoToXo]oaoeoiomnqkphm',
  '制:61636364565757493:3;3<3=2>1?1A0A/B.C.D.E|5<7<7<9<;<<<=<><@<A;B;D;E:F:H:I9J9K9M9O9|+J.K/J2J3J6J7J:J<I>I@IBHDHFHIGJGMGOFQFSF|3U3V3W3X3Y3[3]3^3_3a3b3c3d3e3g3h3i3j3l3l|4V7U:U<T@TBTFTHSKSNSOUOXO[O^ObOdOhOjMkJi|@+A.A3A7A:A>AAAFAJAMAQAUAXA^AbAeAiAlAqAu|]7^9^;^<^>^@^A^C^E^F^H^J^K^M^O^P^R^T^U^W|l-n0n4n8n<nAnEnHnLnPnTnXn^nbnfnjnmmqjpgm',
  '務:0232427281;1<0?0A/C/E.G/F1F3D5C7A8A:?<==|69797:7:8:8;9;:<:<;<;<<<<=<==>=>>?>??@?A|,F.F0F3F4E7E8D;D<C?CABCBEAGAIAICHEGFFHEJ|<F=H=J=N>P>S>V>X>[>_>b>d>h>j>l=o<q:q8o7l|<E<F;I:J:L9N8O7Q7S6T5V3X3Y2[1^/_.a.b,c*e|V+V-V.U.U0T1T2T3T4T5S6R7R7Q9Q:P;O<O<O=N>|U7V7X7X7Z6[6]6^5_5`5b4c4c4e3f3g3h3i3j3l3|c8c;b<a>`@_A^C]E[FYGXIWJUKTMSNQOOPNQLRJS|R@TAUAWBXCZD]E^F_FaHcIcJeJgKhMiNkOlOnPpQ|J]N^Q]T]X[[Z_ZcYeXhXj[i_ichfghelcnbq^r[q|[P[SZTZWYXX[X^W`VbUdTfShRjPlOmMoLqJqHsFt',
  '資:1,1-2-3.3.3.4.4.5/6/607071717282839393:4|.G/H0H1H2H3G3F4F5F6E6D7C7B8A9A:A:@;?<><=|O)O*N,N-M.L.L/K1J2J3I3H4G5F6F7E7D7C8B9A:|N1O1Q1S0T0V/X/Z/].^.`.b.c.d.d0c2b3`4_6^7|Q6Q7Q8P9P:O<O<N=M>L?K@JAJAIBHCFDFDEECEBF|R8T9U;V<X<Y=[>]?^@`AbAcBdBfChDiEkFlFnGoG|=H>J>K>M>O>P>R>T>V>X>Y>[>^>_>a>c>d>f>h>i|?JBJFJIIKIOIRHUHXH]H_J_M_P_T_W_Z_^_b_d_h|?SASBSDSFSGRIRJRKRMRORPQRQTQUQWQXQZQ]Q^Q|?]A]B]D]F[G[I[J[L[N[OZPZRZTZUZWZXZZZ]Y^Y|?gAfBfDfEfFfHfJfKeMeOePeReTeUeWeXdZd]d^d|EiEkDlClBmAmAn@o?p>p=q<q;q:r9r8s7t7t6u4v|WiXjXjZk[l]l^l^m_n`naobpcqcqdqerfsgtguhv',
  '権:*A+A-A.A/A0A2@3@4@5@7@7?9?:?<?<>>>?>A>B>|8-9093979;9?9B9F9J9M9Q9T9X9]9a9d9h9l9o9s|8@8A8C7E7F6H6J5K4M3O3P2Q1S0T/V.X.X-Z,]+^|;G<G<H<H=I=I>J>J?J?J@K@LALAMANANBOBOCOCP|R,R-R.Q/P0P1O3O3O4N5M6L7L7K9J:J;I<H<G=F>|Q4S4T4V4W4X4Z4]3^3`3a3c3d3f3g3h2j2l2m2o2|FBHCJCMBOBRATAWAXA[A^Aa@c@f?h?k?m?p>r>t?|W9W;V=U?TATCSEQFPIOJNLMNKPJRITGUFWEXCZA[|ONPOPRPTPUPXPYP]P^P`PcPdPgPhPjPlPnPpPrPt|cDcEcEcFcFcFcGbGbHbHbIaIaJaJ`J`J`K_K_L_L|QOSOTNUNWNXNZN[M^M_MaMcMdLeLgLhLjLlKlKnK|aNaObQbSbTbVbXbYb[a^a_aaacadafagahajalam|QYSXTXVXXXXXZX]X^X`XbXcWeWgWhWjVkVlVnVpV|QdSdTdVdXcYc[c^c_cacccdcfchcickblbnbpbqb|QoSoToVoXoZo]n^n`nbncnfnhnimkmlmnmpmrmtm',
  '件:<.<1;3:497887:7<6=5@4A3C2E1F0H/J.K-M+O*P|6A7C7F7H7J7M7O7R7T7W7Y7]7_7b7e7h7j7l7o7q|L3L4L6K7J8J9J;I<I=H>G?FAFAEBDDDECFBGAHAI|IAKAMAOAQASATAVAX@Z@]@^?a?c>d>f>h=j=l=m=|ATDTFTJTLTOTQTTSWSYS]R_RbReQhQjQlPoPrPuP|Y,[/[3[7[:[>[A[F[I[M[P[T[X[][`[d[h[l[o[s',
  '断:6777787879797:8;8;8<9<9<9=9=:>:?:?:@:A;A|M3M4M5M6L6L7L7K8K9K9J:J;J;J<J<I=I=H>H?G?|3G5H6H7G9G:G<G=G>F@FAFBFDFEFFFHFIFJEKEMF|A.A0A3A5A8A;A=AAACAFAIAKANAPATAVAXA]A_Ab|AGAI@J?K?M>O=O=Q<S<T;U:W9X8Y7Z7]6^5_4`3b|CLDMENFNFOFOGOGPHQHRIRJSJTJTJUKUKVLWLXMX|-7.<.A.E.I.M.Q.U.Z._.c.h/k3j7i<hAhEhIgMg|d,d-d.c/c0c1b3a3`4_5^6^7]7[8Z9Y:X;X<W<V=|T<U?UBUEUGUJUMUOURUTTXTZT^T`ScRfQhPkOmNp|WFXFZF]F^F_FaFcFdEfEhEhEjDlDmDoDqCqCsCuC|fHgJgLgOgQgTgVgXg[g^gagcgeghgjglgogqgtgv',
  '任:>/>2=3=6<7<::<9>8@7A7D6F4G3J2K1M/O.P-R,T|8C9F9H9J9L9O9Q9T9V9X9[9^9`9c9e9h9j9l9n9q|d/c1c3a3_4^5]6Z7Y7X8V8T9S:Q:O;N<M<K<J<H=|BOEPGPJPMOOOROTOWOYO]N_NbNdNgMiMlMoMqMtM|Y;[<[?[A[D[F[I[K[M[O[R[T[W[Y[][_[a[c[fZh|HjJjLjOjPjSjTjWiXi[i^i`ibhdhfhhhjhlhnhqh',
  '責:;3<3>3A3B3E3F3I2J2L2O1P1S1T0W0X0[/^/_/b/|N)O+O,O.O.O0O1O3O3O5O6O7O8O:O;O<O=O?O@OA|<<><@<A<D<F;G;I;K:M:O9P9S9T8V8X8Z7]7^7a7|0F3F7F:E<E@DCDFCJCMBPBTAWAZA^Ab@e@h@l@o@|AKAMBNBOBQBSATAUAWAXAYA[A^A_AaAbAcAeAgAh|BLFLHKJKNJPJSJVJXI]I^K^O^Q^T^W^Y^]^`^c^f|CTDTFTFTHTJTJTLSMSOSPSQRSRTRURWRXQYQZQ]Q|C^D^F^F]H]I]J]L[M[O[O[Q[SZTZUZVZXZXZZY]Y|CgDfFfFfHfJfJeLeMeOePeQdSdTdUdWdXdYcZc]c|FjFkFlElDlCmBnAnAo@p@p?q>q=q<r<r;s:s9t8t|YkZl[l]l^l^m_m`nanbocpcpcqdqeqfrgrhshthu',
  '増:,I.I.I/I1I2H3H4H5H6H7G8G9G;G<F<F>F?F@FAF|7496989:9<9?9A9C9F9G9J9L9N9P9S9T9W9Y9]9^|-e.f/e1d2d3c4c5b6a7`8_9^:^<]<[=Z?Y@XAXAW|J.K.K.L.L/M0N0N1O1O2O3O3O3P4P4Q5Q6Q6R7R7|g+g,g-f.f.e.e/d0d0c1c2c3b3b3a4`4`5_6^6^7|F<F=F?F@FAFBGCGDGFGFHHHIHJHKHLIMIOIOIPIR|G=J<M<P<T<W<Z;^;b:e:h:l9o9q<p?pBoFnImLlO|Y<Y=Z>Z?Z@ZAZBZCZDZEZFZFZHZIZJZJZKZMZNZO|IGJFLFOFPFRFTFVFXEZE]E^EaEcDdDgDhDjDlCnC|JPKPMPOOQOSOTOVOXOYO[O^O`NbNcNeNgNhNkMlM|MYMZN]N^N_NaNbNcNeNgNhNiNkNlNmNoNpNqNsNt|OZQZTYVYYY]X_XbXdXhXiZi^i`icifihikimiqhs|OfOfQfSfTfUeVeXeXeZe[e^d_d`dbdcdddedgdhd|OrPqQqSqTqUqVqXqXqZq[q^q^q`qaqcqcqepfphp',
  '解::+:,9.9.8/70727363544536373728190:/;.<.<|91;1<1>0@0A0C/E/F/G0F2F3E4C6B7A8A:@;?<>>|1@2B2E2G2J2M2O2R2T2W1Y1]1_0b/d.g.i-l+n*q|3A7A<@@?D>H>JAJFJJJOJSJWJ[J`JdJhJlIqFrCo|<A<A=C=D=F=F=H=I=J=L=M=O=O=Q=R=T=T=V=W=X|3N4M5M6M7M8M:L;L<L=L>L?LAKAKCKDKEKFKGKHK|3Z3Z4Z6Z7Z8Z9Y:Y<Y<Y>Y?YAXAXBXDXEXFXGXIX|S2V2X2]1_1b0e0h/k/m/p1p3o7n9l<l>jAhCfDdA|^3^5^6^7^7]8]9[;Z<Z<Y=X>X?X@WAVAUATBTCSD|VJVKVLVMUNUOUOTPTQTRTSSTSTRTQUQVPWOXOXOX|TTUTWTXTYS[S^S^S`SbScRdRfRgRhRjQkQlQnQoQ|P`R`T`U`W`Y_[_^___a^c^e^g^h^j^l^m^p^q^s^|aIbJbMbObQbTbVbXbZb^b`bbbdbgbibkbmbpbrbt',
  '際:-0.010304/6/7.9.;.=.=0<2<3;5:7988:7<7=6>|6>7@8A9B:C:E;F<H<I<J<L<N<O<Q;R:T8T7T6S4R|.1.3.7.;.>.A.E.H.K.O.R.U.X.].`.c.g.j.m.q|H-H.H/H0H1G2F3F3F4F5E6D7D7C8B9A:A;A;@<?<|J/M/O.R.T.U/U2T4S7R9P;O=N?LAJCIEGFFIDJAK|H6I6I6J7J7J7J7J7K7K7K8L8L8L8M9M9M9N:N:N;|B<C<C=D=D=D>E>E>E?F?F@F@F@FAGAGAGAHAHBHB|^0_0a0c/e/h/i.k.m/m2l3k5j7i8h:f;e<c>b@aA|W7X7Z8[:^;^<`=b>c@cAeAfChDhFjFkGlInJoJqK|KKMKNKOKOKQKRKSKTKUKVJWJXJYJZJ]J^J^J_JaJ|CVEWFWIVJVMVOVPVSUTUWUXUZT^T_TaTcTeThTiT|UWVXVZV]V^V`VbVcVeVgViVkVlVnVpVqTqSqRoPn|G_G`GaFbFcFdEeDfCfBgAhAhAi@j?k>l=l<l<m;n|c_c`d`eafbgchchchdiejfkglhlhlhmimjnknlol',
  '認:3.3.4/4/5/505061617172727373838394949595|+>,>.>.>0>1>3>4=5=7=7=9<:<<<=<><@<A<B<C<|/H0H1H3H3H4H5H6H7G7G8G9G;F<F<F=F>F?F@FAF|/R0S2S3S3S4R5R6R7R7R8R9Q;Q<Q<Q=Q>Q?P@PAP|._._.a/b/c/c/d0e0f0h0h0i1j1k1l1m1n2o2p2q|/`1`3_4_6_7^9^;^<^>^@^A^A`AbAc@e@g@h?j?l|2m3m3m4m5m6l7l7l8l9l:l:l;l<l<l=l>l?l@lAl|L1O2T2W1Z1^0b/f/i.l0l3k7k;j>iAhEgHeKbM_J|Z3Z6Y7Y9X;X<W>V@TATCSEQFPGOINJLKKMJNHOGQ|O;P<Q<R<S<T<T=T=U>V>W?W?X@X@YAYAZA[B[C]C|J`JaJbJcJcIdIeIfIgHhHhHiHjGkGlGlFlFmFnFo|OYP]Q_SaTcUeWhXiZk^l_mbndogpiplpnqqoqlok|YVZVZWZWZX[X[X[X[Y]Y]Y]Z^Z^Z^Z^Z_Y_Y_X_X|jTjUkUlVlVlWmWnXnXoXpXpYqZqZq[r]r]s^s^t^',
  '過:J/K0K2K3L4L5L7L7L9L:M<M<M>M?MAMBMCMEMFNG|K0N0Q/T/V/X.[.^.a.d.g.h0h3g5g7g;g=f@fBfE|W8X9X:X;X;X<X<X=X>X?X@X@XAXAXBXCXDXEXFXF|X:Y:Z:[:[:]9^9^9_9_9`9a9b9b9c9c8d8d8e8f8|EGFHFJFKFMFOFOFQFSGTGVGXGYG[H]H^H`HbHcIe|FIJHOHSGWG[F_FcFhFlFoHoLnPnTmXl]lajdhgec|PPQPQQQRQSQSQTRTRURVRVRWRXRXSYSYSZS[S]S^|RQTQTPVPWPXPYP[O]O^O_OaObOcQbRbTbTaVaW`X|TZTZUZVZWZWZXZXZYZZZZZ[Y]Y^Y^Y_Y_Y`YaYbY|3232434353636474757586869797:7;7;8<9<9<:|-L/L2K4J7J9I<J;L:O8P7S7V9X;Z<^;_9a7c5e3g|.h2h5g8h<h?hBiFjIkLlOlSmUnXo]p`qcqgqjrmr',
  '寝:L+L,M,M,N-N-N.N.N.N/N0N0N1N1N2N3N3N3N4N4|7677777878796:6;6<6<6<5=5>5>5?4@4A4A4A3B|77;7>7A7D6G6J5M5P5T4V4Y3^3`3c3g3i3k5i7g9|>>?A?D?F?J?L?O?R?T?X?Z?^?a?d?g?i?l?o?r?u|2J3J3J3J3J4K4K5L5M6M6N7N7O7O7O7O8P8Q8Q9R|/e0e1e2e3e3d4c4c5c6b6b7a7`8`8_9^:^:^;]<]|K>N>O>R>T>V=X=Z=]=_<b<c=c?cAcCcFcGcJbKbN|MFNFOFPFQFRFTFTFUFWFXEXEZE[E]E^E_E`DbDcD|LMMNONONPNRNSNTNTMVMWMXMYMZM[M]L^L_L`LaL|HTHTHUGUGVGWGWGXGXGXGYGYFZF[F[F]F^F^F^F_|HVJUMUOTQTTTUTXTZT]S_SbScSfRhRjRlSlTjVhX|M^O^S^U^X][]_[b]a`_c^dZgXiVkTlRnOpLqJsGt|KcNcOdQeSfTgVhXiYj[k^l_lancodpgqhqjrlsmt',
  '置:6/7071727373747586878788899:9;9<9<9=:>:?|71<1?0B0F0I/L/O.T.W.Z.^.b.e.i-l.l2k5j8h;|H1H1H2H3I3I3I4I4I5I6I6I7I7I7I8I9I9I:J;J;|X/X/X0X1X2X2X3X3X3X4X5X5X6X7X7X7W8W9W9W:|;=<=?<A<D<F<I<J<M<O<R;T;W;Y;[;^:a:c:f:h:|9F<F>FAFCFFFHFJFMFOERETEWDYD]D_DbDcCfChC|N?O?O@OAOAOBOCODOEOFOFOGNGNHNINJNJNKNLMM|ANBOCPCRCTCUCVCXCYC[C]C^C`CbCcCdCfChCiCk|DOFOJOLNONRMTMXMZL^L`NaPaSaVaXa]a_`c`e`h|DWFWFWHWJVJVLVNVOVPURUTUTUVUXUYTZT]T^T_T|D`F`G_H_J_K_L_N^O^Q^R^T^U^V^X^Y^Z^]^^^`^|DhFhFhHhJhKhLhNhOhPgRgTgTgVgXfYfZf]f^f_f|4X5]5a5f4j4n5r:r>qBqGqKqPpTpYp^pcoholoqp',
  '費:83<4>4A3D3F3J3L3O3R3T2X2Z2^2a1d1g1h3g6e8|7;9<<<><A<C<F<H;J;M;O;R;T:W:Y:]:_9b9d9g9|8<7@4D7F<EAEFDJDOCTCXB^BcAgAlAoBnGlKhNeJ|G-H.H0H2H3H5H7H7H9H;H<G>G@GAFCFEFFEGDIBJ|U*V,V.V/V1V3V3V5V7V8V:V<V=V?VAVBVDVFVGVI|?N@OAPARATAUAWAXAYA[A^A_AaAcAdAeAgAhAjAl|AODOGOJOMNPNSNVMYM]M_O_Q_T_X_Z_^_b_d_h_j|AXCXDWFWGWIWJWLWMWOVPVRVTVTVVVXVYU[U]U^U|AaCaEaFaG`I`J`L`M`O`P`R`T`T_V_X_Y_[_]_^_|AjCiEiFiGiIiJiLiMiOiPhRhShThVhXhYhZh]h^h|FlFmFnEoDoCpBqAqAq@r?r>s=s<t<t;u:u9v7v7v|XnYnZn[o]o^p^p^p_q`qaqbqbrcrcsdteteufugv',
  '示:;3<3>3A3B3E3F3I3J3M3O2P2S2T2W2X1[1^1`1b2|1G3H7H:G=GAFCFFFJFMFPFSEVEYE^EaDdDgDjDmD|OIOJPNPPPSPUPXPZP^P`PcPfPhPkPmOpOrLqJpIn|<U<W<X<Y;Z;]:^9^8`7a7b6c5c4e3f3g2h1h0i.j|gWhWhXiXjYjZk[l]l^l^m_m`naobocpcpdqeqfqg',
  '観:<,<.</;0:1:39384767767594:3;3<1<0=/>.?.@|8999:9<8<8=8>8@8A8A7B7D7E7F7F7H7I7J7J7K7|,F.F/F2F3F5F7F8F:E<E>E@DADCDFCGCIBJBLBOB|>;>==?=A<C<E;F:I9J8L7N6O5Q3S3T1V0X.Y-Z,]|7P7R7T7V7X7Y7[7^7_7b7c7e7g7h7j7l7n7p7q7s|FFFFFGFGFGFHFHEIEIEJEJEJDJDKDKDLCLCLCMCM|7O9O:O;O<O=O>O@OAOBNCNDNFNFNGMIMJMKMLMMM|BOCQDSDTDUDWDXDYD[D^D^D`DbCcCdCfChChCjCl|7X9X:X;X<X=X>X@XAXAXCWDWEWFWGWHWIVJVKVLV|8c9c:c<c<c=c?b@bAbBbCbDbFaFaGaIaJaJ`L`M`|8m9m:m<m<m=m?l@lAlBlClDlFlFlGlIlJlJlLlMl|S2T3T5T7T9T;T=T?TATCTETGTITKTMTOTQTSTUTW|T3X3Z2^1a1d0h0j1k3j7j:j<j@jBjFjIjKjOjRjT|T>V>W>X>X>Z=[=]=^=_=`<a<b<c<d<e<f<h<h<i<|TJUIWIXIXIYI[H]H^H^H`HaHbGcGdGeGfGgGhGiF|UTVTWTXTYTZT[T]T^T_S`SaSbScSdSeSfRhRhRiR|YXYYY[Y^X_XaXcWdVeUgThTjSkRlPmOoOpMqLrJs|bVcXc[c^c`cccechcjclcndqgqhqkqmqpqqqsosl',
  '値:?/?1>3=5<7<9;;:<9>7A7B6D4F3G2I1J/L.N-O+Q|7E8F8I8K8N8P8S8T8W8Y8]8_8b8d8g8i8k8m8p8r|I;K<M<O;Q;T;U:X:Y:]9^9a9c8e8g8i8k7m7o7q7|].^/^0^2^3^3^5^6^7^8^9];]<]=]>]?]A[A[C[D|OEOFOHOJOKONOOOQOSOTOVOXOYO[O^O`ObOcOeOg|PFTFWFYE^EaDcCgCjClElHlKlOlQlTlXl[l_lble|POROSOTOVOWOXOYO[O^O^O`OaNcNdNeNgNhNiMkM|PYRYTYTYVXWXXXZX[X^X^X`XaXcXdXeXgWhWiWkW|PdRdSdTdVdWcXcZc[c^c^c`cbcccdcfcgchcjbkb|DNFRFVFZF_FcFhFlFpJpOoSoWo[n`ndnhnlmqmum',
  '吸:,>-@-A.A.B.D.E.F.G.H.I.J.K.L.M.O.O/P/R/S|.@0@2?3?5>7>9=;=<=?<A<A>A@ABADAF@G?J?K>M|0P1O2O3O3O4O5O6O7O7O8O9O:O;O<N<N=N>N@NAN|M<N>MAMDLFKJJLIOHQFTEWDYB]A^>a<c;e8g6h3j|E8J8Q7W5^3c3a9^>ZDXI_GeHcN`T^XX^TcOhJkEn|JNMOOQPSRUTWUXWZY][^^`_bacceegghiikkmlom',
  '状:=/?3?7?:?=?A?D?G?K?O?R?U?X?^?a?d?h?k?n?r|.;.</<0<0<1=2=2>3>3?3?3@4A4A5A5A6B6C6C7D|+_,`-`._._/^0^1]2[2Z3Y3Y4X4X5W6V7U7T7T8T|FIHJJJLINIPIRHTHVHXGYG]G^F`FcFdFgFhFjFlF|V/W3X7X:X>WAWFWIVLVPUTTWTZR_PcOeMhJlHnFq|WHXJYLZO[P]S^T_WaXbZc^d_fagchejgkhlknlpm|c3d3d3e3e3f4f4g5g5h6h6h7h7h7i8i8i9j9j:j;',
  '収:=/?2?6?9?=?A?D?H?K?O?S?V?Y?^?b?f?i?l?q?t|/<0?0A0D0F0I0K0N0P0S0U/X0Z2[4Z6X8X:V<T>T|N;R;V:[9`7d7f:e>cBcFaJ_O]SZVXZU^RbOeKhHj|KENFOHQJSLUNWPXRZT]V^X`Zb^c_ebgchfkhliok',
  '職:*7+7-7.7/717263646657585:4;4<3=3?3@3A3C3|192;3<3>3A3B3D3F3G3J3K3M3O3P2S2T2V2X2Z2]|3C3C4C5B5B6B7B7B7B8B9B9A:A;A;A<A<A<A=A>A|3O3O4O5O5O6O7N7N7N8N9N9N:N;M;M<M<M=M=M>M|+_,`-`._/_0^1^2^3^4]5]6[7[7Z9Y:Y;X<X<X>X|>6?8?<???B?E?H?K?O?Q?T?X?[?^?b?e?h?k?n?q|N0N0O1O1O2O3O3O3O3O4O5O5O6O7O7O7O8O8O9O:|F;G;H;I;J;J;L;M;N;O;O:Q:R:S:T:T9U9W9X9X9|GAGBHBHCICIDIDJEJFJFJFJFJGJGJHKIKIKJKJKJ|U=V>V?V?U@UAUAUBTCTDTDTETFTFTGTHSISJSJSJ|DMFMIMKMNMPLRLTKWKYJ]J_JbJdJgJiIlInIqHsI|GUHVHXHXHZH[H^H^H`HaHcHcHeHfHhHhHjHkHlHm|IWKVMVOUQUSUTTWTXUXWXYX[X^X`XbXdXfXhXjXl|IaJaJaKaL`M`N`O`O`O`P`Q`R`S_T_T_U_V_W_X_|JkJkJkKkLkMjNjOjOjPjPjQjRjSjTjTiUiViWiWi|_-a1a5a9b>bBcFcJdOeTfXg]haielhmlppssuqul|pPpRoToUnWmXlYl[l^k_j`ibhcgdffehchcjbk`l|j4j5k5l6l6l7l7l7m7m8n9n9o:o:o;p;p<p<q<q=',
  '規:/>0>2>3>4>5>7>7=9=:=<=<<><?<A<A<C<D<F<F<|-L.M/L1L3L3L5L7K8K:K;K<K>J@JAJBJDJFJFJHJ|;.<2<5<8<<<?<B<F;I;L:O9S8V7Y7]5`3c1f/h-j|<T=T=U>V?V?W@XAXAXAYAZB[B]C]C^D^D_E`EaEb|O0P2P3P6P7P:P<P>P@PAPDPFPHPJPLPNPPPRPTPV|Q2T1X1[0^0b0e/h/j2j4j7j;j>jAjEjHjKjNjQjT|Q<S<T<U<V<X<X<Y<[<]<^<_<a;b;c;d;f;g;h;i;|QHSHTGUGVGXGXGYG[G]F^F_FaFbFcFdFfFgFhFiF|QTSTTTUTVSXSXSYS[S]S^S_RaRbRcRdRfRgRhQiQ|VXVYV[U^T^T`SbRcQdPeOfOhNhMjKkJlJlHmGnFo|^U_X_Z_^_`_c_f_h_k_mapcqfqhqkqmqpqrprmsj',
  '割:@/@/A0A0A1A2A2A3A3A3A4A5A5A6A6A7A7A7A8A9|090:0;0<0<0<0=/>/?/?/@/A/A/A.B.C.D.E.E.F|1<3<5<7;:;<;>:A:C9F9G9J9L8O8P8S8U8U:T<S=|4F6F7F8F:F;F<F=F?EAEAECEDDFDFDHDJCJCLCMC|A>A?AAAAACADAFAGAHAJAJALANAOAPAQASATAUAW|4O6O7O8O:O;O<O=N?NANANCNDMFMGMHMJMJLLLML|.Y0Z2Z4Y6Y8X:X<X>XAXBXEWFWIVJVMVOVQUSUUV|5b6c6c6d7e7f7g7h7h7j7k7l7l7m8n8o8p8q8q8r|7c8c;c<c>b@bBbDaFaHaJ`K`N`ObNdNfMhMjLlKm|9p:p<p<p=p>p@oAoAoBoCoEoFoFnGnInJnJnKnMn|_:a<a=a?aAaCaEaGaIaJaMaOaPaSaTaWaXaZa^a_|l.n2n6n:n>nBnFnJnNnRnUnYn^ncngnjnnlqipgm',
  '演:2030313141425252637373737384849595:5:6:7|.C.C/D/D0D1D1E2E2E3F3F3F4F4G5G6H6H7I7I7J|-l.l.l/l/k0j1i1h2h2g3f3e3d3c4c5b5a6`6_6^|V,V-W-W.W.W.W/W/W0W1W1W2W2W3W3W3W4W5W5W6|E6E7D7D7D8D9D:D:D;C<C<C=C=C>B?B@B@BAAAAB|E8G7J7L7O7Q7T7V6X6[6^5a5c5g5i5l4n5n7l9j;|KALANAO@P@Q@S@T@U?V?X?Y?Z?]>^>_>`>b>c>d>|FJGJGKHMHNHOHPHRHSITIUIVIXIXIZJ[J]J^J_Ja|HJJJNJPJTIVIYI]H_HcHeGhHjJiMiOhShUhXg[g^|VAWCWDWFWGWHWJWKWLWNWOWPWRWTWTWVWXWXWZW]|JTKTMTNTOSQSSSTSVSXRYRZR]R^R`RbQcQeQfQhQ|J^L^M^O^P^Q^S^T]U]W]X]Z][]^]_]`]b[c[e[f[|OeOfOgNhMhLiLjKkJlJlImHnGnGoFpFqEqDqCrBr|`fafbgcgchdhehfigjgkhkhliljmjnkolplqlqmq',
  '師:=,=.=.</<0<1;2:3938475757667574839392:1;|.</>/A/C/F/H/J/M/O/R/T/W/Y/]/_/b/d/g/i/l|0?2?3>5>7>8>;=<=>=@<A<C<E=E?DACCCEBFBHAJ|0L1L2L3L4L5L6K7K8K9K:K;K<K=J>J?JAJAJBJCJ|0X2X3X5X7X9W;W<W>V@VAVCVEWDXD[D^C_CaBcBd|0h1h2g3g4g5g6g7g8g9f:f<f<f=f>f@eAeAeBeDe|J3M3O3Q3S3U3W3Y2[2^2`2c1d1g1h1k0l0o0q0s0|MDNFOGOHOJOKOMOOOPOROTOUOVOXOYO[O^O_OaOc|OFSFVFYE^EbDeCiClBpBqFqIqMqPqTqXq[q_n`l^|^4_7_;_>_A_E_H_K_O_S_V_Y_^_a_d_h_k_o_r_v',
  '備:?.?0>3=4<6<8;::<9=8?7A6C5E3F3H1J0K.M.O,P|8B9E9G9J9L9O9Q9S9U9X9Z9^9`9c9e9h9j9l9o9q|F7G7J7K7N7O6R6T6V6X5Z5]5_5a4c4e4h4i4l4n4|O,O-O.O/P0P1P3P3P4P6P7P8Q9Q:Q<Q<Q=Q?R@RA|a*b,b-b.b/b0a2a3a3a5a6`7`8`9`;`<_<_>_?_@|CCFCHCJCMBOBQBTBVBXAZA^A`AcAeAgAiAl@n@qA|OENFNHMJLJKLKNJOJPIQHSGTFUFVEXDXBZA[A]@^|KOKQKSKTKVKXKZK]K^K`KbKdKfKhKiKkKmKoKqKr|LMPLTLXK]KaJeJiJlJlOlSlWlZm_mcmhmlmpkqho|MXNXOWQWSWTWVWXVYV[V^V_VaVcUdUeUgUhUjUlU|McOcPcQcScTcVcXcYc[c^b_babcbdbebgbhajala|ZM[O[P[S[T[V[X[Y[[[^[`[b[c[e[g[i[k[l[n[p',
  '優:;/;1;3:597887;7<6>5A4B3D3F2G1J/K.M.O,P+R|5E6G6J6L6O6Q6T6V6X6[6^6a6c6f6h6k6m6p6r6u|E.F.I.J.L.O.P.R.T-V-X-Z-],_,a,c,e,g,i,k,|U/U0U0U0U1U1U2U2T2T3T3T3T3T3T4T4T4S5S5S5|J6K7K7K8K:K;K<K=K>K?K@KAKBKCKEKFKFKHKIKJ|L7N7P7S6T6W6X5[5^5`4b4c5c7c:c<c>c@cBcDcF|L=N=O=O=Q=R=S<T<U<V<X<X<Y<[<]<^<_<`<b<c<|LDNDODODQCRCTCTCUCWCXCXBZB[B^B^B_BaBbBcB|AJAKALALAMAN@N@O@O@O@P?Q?Q?R?S?T>T>T>U>U|AKEKGKJJMJPJSJVJXJ]I_IcIeHhHkHnHqHrJpLnN|GTGTGTFTFUFVFVFWFWFXFXFXFYFYEZEZE[E[D]D]|NROTPTRUSWTXVXXYYY[Z^Z`ZbZcZeZgZhYhXfWdV|UOVOVOVOVPWPWPWPWQXQXQXQXRXRXRYRYQYQYQYP|dOdOeOeOeOfOfOfOgOgPgPhPhQhQhQhRhRiRiSiS|P[P^P^O`OaNbMcLdKeJfJhIhHiGjFkFlDlCnBoAp|PcTcVbYb]a``cabc`f^h[jXlVmToQqOrLsJuFvDv|LgNgOhQhShTiVjXkYl[l^m_naobpcqeqgrhsjslt',
  '宅:M,M-M.N.N.N.N/N0N0N1N2N2N3N3N3N4N5N5N6N6|5758595:5;4<4<4=4>3?3@3A3A3A3B2C2D2E1F1F|6:99<9@9C8F8J7M7P7T7W6Z6^6b6e5h5l5l7k;h<|Z>Y@XAVAUBTCRDPEOFMFKGJGHHGIFJDJBJAK?K=L|2Z4[7[:Z=Z@YCXFXIXKWOWQVTUWUZT^TaTcTgTiT|KJLNLRLVLZL_LcLgLkMoPqTrXr^rbrfrjqmpoloh',
  '現:,6-6.6/616353555757595:4<4=4>4@3A3B3D3E3|77889:9<9>9@9B9D9F9H9J9L9N9O9R9T9U9X9Y9]|.I.J/J1J2I3I4I6I7H8H9H:H<G<G>G?GAFAFCFDF|,c.c.c0c1b2a3a4`6_7^7^9^:];]<[=Z>Y@YAXAX|J0L2L3L6L7L:L<L=L@LALDLFLHLJLLLNLPLRLTLV|L1O1S0V0Y/^/a/d.g0g3g7g:g=gAgDgGgJgNgQgT|M=O<O<Q<R<T<T<V<W<X<Y<[<]<^;_;a;b;c;d;f;|MHOHOHQHRHTHTHVGWGXGYG[G]G^G_GaFbFcFeFfF|MTOTOTQTRSTSTSVSWSXSYS[S]S^R_RaRbRcRdRfR|RXRZQ[Q^P_OaOcNdMeLgJhJiIkGlFlFnDoCpAq@r|[T]W]Z]^]`]c]f]h]l^n_pbqdqhqjqlqpqqorlri',
  '呼:,?-@.A.B.C.D.F.F.G.I.J/J/L/M/N/O0P0Q0S0T|.A0@2@3?5?7?9>;>=>?=A=B?BAABADAFAH@J@K?N|0P1P2P3P3O4O6O7O7O8O9O:O;O<O<O=O>O?O@OAO|a,`._.^/]0Z0X1X2V3T3T3R4P5O5N6L6J7I7G7F8|J?J@J@JAKAKAKBLCLCMDMEMENFNFNFNGOHOIOIOJ|l7l8l9l:l;k<k<j=j>i?i@hAhAhBgCfDfDeEdFcF|@TBTETHTJTMTPSSRURXQ[Q^PaPdOgOiOlOoOqOuO|W5X8Y<[?[C]F]J^N^Q^U^X]]]a[d[hZlYoWqTpQm',
  '違:T*U+U,U-U.T.T/T0T1T3T3S4S5S6R7R7R8Q9Q:Q;|I3J3M3O3P3R3T3U2X2Y2[2^2_1a1c2d3c5c7c8b:|C<F=G=J<L<N<P<S<T<W<Y<[;^;`;c;e:g:i:l:m;|JCJCJDJDJEKFKFKFKGKHKHKILJLJLJLKLLLLLMLN|KCMCOCPCRBTBUBWBXBZA]A^A`AcAcAdCcEcFcHbJ|MLOLOLQLRLSLTKUKVKXKXKYK[K]J^J_J`JbJcJcJ|ITJTLTNTOTQTTTUTWTXTZS]S^S`SbScReRgRhRjR|KTKUKUKVKWKWKXKXKXKYKYKZK[K[K]K]K^K^K^K_|C`F`H`J`L`O`Q_T_V_X_Z_^^`^c^e^g^i^l^n^q^|ZM[O[O[Q[S[T[V[W[X[Z[][^[`[a[c[d[f[h[i[j|32434353636374747575869697:7:7;8;8<9<9<:|-K/L2K5J7J:I<J;L9O8Q7T7V9X;Z<^;_8b7c4e3g|.h2g5g8g<h?hBiFjIkLlOlRmUnXp]q`qcqgrjrmr',
  '差:@.A.A.A/B/B0C1C1D2D2E3E3F3F4F4F5G6G6G7H7|],]-].[.[/[/Z0Z1Z2Y3Y3X4X4X5W6W7V7V7U8T9|<===@=A=D=F=H<J<L<N<O<R<T<V<X;Z;];_;a;c;|O=O>O?O@OAOBOCODOEOFOFOHOIOJOJOKOLOMOOOO|=G?HAHBGEGFGHFJFKFMFOFQFSFTFVEXEYE]E^E`E|2Q5R8R<R>QAQEQHPJPNPQOTOWOZO^ObOdOhOkOmO|CTCUBWAYA[@^?^=`<b<c:e9g7h6i5k3l2m0n.o.q|F^H^J^K^L^N^O^Q^S^T]U]W]X]Z][[^[_[a[c[c[|T_T`TaTbTcTcTdTeTfTgThTiTjTkTlTlTmTnToTp|=q@rBrErGrJqLqOqQqTqVqXq[q^qbpdpgpiplpnq',
  '質:F,F-E.E.D.C/B/B0A1A1@2?2>2=3=3<3<3;4:494|74858787898:8<8=8>8@7A7B7D7E6F5G4H3J3J2K|:;;;<:=:>:?:@:A:B9C9D9E9F9G9H8I8J8J8L8M8|B:C:C;D<D<D=D>D?D@DADADBDBDCDDDEDFDFDGDH|c+c,b-b.a.`.`/_/^0^1]1]2[2Z3Y3X3X3X3W4V4|T4T5T6U7U8U9U:T<T<T=T?T@TATBTCSDRERFQFPG|V9X9X9Z8[8^8^8`8a7c7c7e7f7h7h7j7k7l7m7o6|b8c8c9c:c;c<c<c=c>c?c@cAcAcAcBcCcDcEcFcF|?L@N@O@P@R@T@U@W@X@Y@[@^@_@a@b@c@e@g@h@j|ANDNFMJMMMOLSLVLXL]K_L`O`R`U`X`[`_`c`e`h|AVBVDVFVGVIUJUKUMUOUPURTTTUTVTXTYT[T^T_T|A_B_D^F^G^I^J^K^M^O^P^R^T^T^V^X^Y][]^]^]|AhChDhFhGhIhJgKgMgOgPgRgTgUfVfXfYf[f^f_f|DlDlCmBnAoAo@p?p>q=q<q<r;r9s8s7t7u6u5v4v|XlZl[l]l^l^m_m`nanbococpdqeqfqgrhrhsitjt',
  '供:=2=3<5<7<9;;:<9?7A7B6D5F4G3I2J1L/N.O.Q,S|7E8G8J8K8N8P8S8T8W8Y8]8^8a8c8f8h8j8l8o8q|DAFBHBJALAOAPASAUAW@Y@[@^?a?c?e?h>i>l>m>|N3O4O7O8O:O<O=O?OAOCOEOFOHOJOLONOOPQPTPU|c/c1c3c4c7c8c:c<b>b@bBbDaFaHaJaL`N`O`R_T|AVCWFWHWKVNVPVSUVUXU[T^TbTdTgTiTlToTqTtT|P_P`OaOcOcNdMeLfKgJhJhIjHkGlFlEmDmCnBoAp|a^b^c_d`e`gahbhcicjdkflglhmhniojplqlqmqo',
  '限:.1113050709/</=.@.B.D/C1B3A5@7?8>;<<<>;@|;@<A<B=D>E?F@HAIAJALBNBOBQBRATAU@V>W<V<U|1124272;2>2A2E2I2L2O2S2V2Y2^2a2d2h2k2n2q|K0N1P1S0V0X/[/^.a.c.f/f2f4f7e:e<e?dAdDcG|N<O<P<Q<R<T<T<U<W;X;Y;Z;[;^:^:`:a:b:c:d9|NHOHOGQGRGSGTFUFVFWFXFYFZF]F^F^F`FaEbEcE|K0M4M8M<MAMEMIMMMQMUMYM^McMgMkNoQlTjXh[e|lFlGlHlIkJjJiJiKhKhLgMfMeNeOdOcOcPbPaQ`Q|TNVOXPYQ[S]T^V`XbYcZd]f^g`hbjclelgnhpiqj',
  '与:F9H9J9K9L9N8O8P8R8T7T7V7X7X7Z7]7^7_7a7b7|H*H0G6F<EACGIGOFTFZE_H^N^T]YZ`XfVkSqNqIn|+X/X3X7X:X>WBWFVJVMUQUTUXT]TaTeThTlTpTtT',
  '渡:2/303030414152526273737373849495:5:6;6;7|-D-D.D.E.E/E0F0F1F2F2F3G3G3H4H4H5I5J6J6J|-l.l.l/l0k0j1h2h2g3f3e3d4c4c5b5`6_7^7^7]|W,W-W-X.X.X.X/X0X0X1X1X2X3X3X3X4X4X5X6X6|B8E9G9J8K8N8P7S7T7W7Y7]7^7a6c6f6h6j5l5o6|E9F<F?FBFFEHEKEODQCTCXBZA^Aa?d>g<i;l9o7q|HDJDLDNDODRDTCVCXCYC]B^B`BcBdAgAhAjAlAnA|P=Q>R?R@RARARCRDRERFRFRHRISJSJSKSLSNSOSO|b:c;c<c<c=c?c@cAbAbBbCbDbEbFbFbGaIaJaJaK|TNTMUMVMWMXMXMXMYMZM[L]L^L^L_L_L`LaLbLcL|LVPWTVXU]T`TdTgUdXc]`_^cZeWhTjQlNnJpFqCr|N[O]Q^S_U`WaXcZc]e^g`hbicjelglhnjolpnqpr',
  '景:;.</<0<1<3<3=4=5=7=7>8>9>:><><?=?>?@?A?A|=/@/C.F.I.K.O.R.T-X-Z-^,a,c.c1c3c7b9a<`?|?7A7B7D7F7G7J7K7M7O6P6R6T6V6X5Y5[5^5`5b5|A@B@D@F@G?I?J?L?N?O?P>R>T>U>W>X>Z>]>^=`=|NANAOAOBOBOBOCOCODODOEOEOEOFOFOFOFOGOGOH|.J2J5J9J<J@JCJFJJINIQITHXH]H`GcGgGkGnGqG|@QAQARASATATAUBVBWBXBXBXBYCZC[C]C^C^C_D`|ARCRFRGRJQKQNQOQQPTPUPXPYO]O^Q^S^T]V]X[Z|D^F^F^H^I^J^L^M^O]O]Q]R]T]U]V]X[X[Z[[[^[|O_O`PbPcPePfPhPiPkPlPmPoOqOrOsNtLsKqJqIp|<e<f<g<h<h;i;j:j9k9l8l7l7m7n6n5o4p3p3q3q|aebfcfcgcgdhdhehfifjgkgkhlhlhmhniniojpjq',
  '抜:+A,A.A.A0A1A3A3A5A6@7@8@9@;?<?=?>?@>A>B>|8.:2:5:9:<:A:D:G:K:O:S:V:Y:^:b:f:i9m7n4l|+[-[.[/Z0Y2X3X4W5U7T7T9S:R<Q<P>O?OANALCK|G@IAKAMAO@Q@S?T?V>X>Z>]=_=a=c<d<g<h<j<l<|T/U3T6T9T<T@SCRFQJPMOPNTMWKYJ^HaFcEfBi@l|TMWMZK_JcJfIgLeOcSbV_Y^^Z`XcUfShOkMmJoFq|QSSTTUVWWXXYZ[]^^__aabccdefghhhijkllnlpn',
  '候:;/;1:39587797;7<6>5A3B3D2F1G0J/K.M-O,P+R|4E6F6I6K6N6P6S6T6W6Y6]6_6a6c6f6h6k6m6o6q|@<A?AAACAFAHAJALAOAQASAUAXAZA]A_AbAdAfAh|K0N1O1R1T0U0X0Y/]/^/`.c.d.f/f1f3e5d7d9c;|F>I>J>M>O>Q=T=V=X=Z<^<_<b<d<f<h<k;l;o;q;|PCPDPEPFPGOHOIOJOJNLNMMNLOLOKPJQJRJSITHT|QJSJTJUJVJXJXJZJ[J^J^I`IaIcIcHeHfHhHhHjH|GYJYKYNYPYRXTXVXXXZX^X`WbWdWfWhVkVlVoVqV|[L[O[PZSYUYXXYX]W^VaTcTeRgQiOkNlLnJoHqFq|ZX[Y^[^]_^a_baccdceeffhghhjikkllmlonpoqo',
  '構:+A,A.A.A0A2A3@4@5@7@7?9?:?<><>>>@>A=B=C=|:/;2;6;9;<;@;C;F;J;N;Q;T;X;[;_;c;g;j;m;q|:A:B9D9F8G7I7J6L6N5O4Q3R3T2U0W/X.Y.[-^,_|=H=H>I>I?J?J@J@K@KALAMAMANAOBOBOBPCPCQCR|H5J5L5N5P4R4T4U4X3Y3[3^3`3b3c3e3h3i2k2l3|Q,R.S.S0S1S3S4S5S7S7S9T;T<T=T?T@TATBTDTF|b)c+c-c.c/c1c2b3b5b6b7a9a:a<a=`?`@`A`C_D|H=J>L=N=O=Q=S=U<W<X<Z<]<^<`<c<d<f;h;i;k<|EFGFJGLFOFPFSFUFXFZF^E`EcEeEhDiDlDnDqDsD|KNLOLQLSLULWLXL[L^L_LaLcLeLgLiLkLlLoLqLr|MOQOTOXN]N`MdMhLkNkRkUkYk^kbkekiklkqhqeo|YGZHZJZJZLZNZOZPZQZSZTZUZWZXZYZZZ]Z^Z_Za|MXOXPXRXSXTXVXXXXXZX]W^W_WaWcWdVfVgVhVjV|BcEcGcJcLcOcRcTbWbYb]b_abaeah`j`l`o`q`u`',
  '捕:.A0A1A3A3A5A6A7A8A:A;@<@=@?@@@A?C?D?F?F?|<.=1=5=8=<=A=E=H=L=P=T=X=]=`=d=h=l<p:p7m|.Y.Z0Y2X3X4W5V7U7T9T:S;R<Q=P?O@OANBMDLEK|J:K:N:O:Q:S:U9W9X9Z9^8_8a8c7e7g7h7k7l7n7|KELGLJLKLNLPLSLULXLYL]L_LbLdLgLhLkLmLpLr|MFQFUFYE_DcDhClCmFnJmOnTnXn]nbnfnjmnkqhn|MROQPQRQTQUQWPXPZP]P^P`PbOcOdOfOhOiOkOlO|M^O^P^R^T^U^W^X^Z^]]^]`]b]c]d]f[h[i[k[l[|Z-[0[3[7[;[>[A[F[I[L[O[T[W[Z[_[c[f[j[m[q|j,k,k-l-l.l.l.m.m.n/n/o0o0p1p1q2q2q3q3q3',
  '慣:/A/B/C/D/E/E/F.F.G.H.I.J.J.J.K.L-M-N-N,O|:?;?;@<@<A<A<A=A=B=B>C>C?D?E@E@F@FAFAGAG|5.6265686<6@6C6G6J6O6R6U6Y6^6a6e6h6l6p6s|M.N1M3M6M8L;L=K@JBMBOBRATAWAYA]A_AbAd@g@|O0Q0T0V/X/[.^.a.c.e.h.j/i2i4h6h8h;h=h@gB|Y/Y0Y1Y2Y3Y3Y4Y5Y6Y7Y8Y9X:X;X<X<X=X>X?X@|A:C:F:H9K9N9P8S8U8X7[7^7a7c7g7i7l7n6q6t7|MINJNKNMNONPNRNTNUNWNXNZN]N^N`NbNcNdNfNh|OJQJTJWIZI^IaHcHgHhJiLiOiRiUiXi[i^ibidih|OTPTQSSSTSUSVSXSXSZR[R^R_R`RbRcRdReRgQhQ|O]P]Q]S]T]U]V[X[X[Z[][^[_[`ZbZcZdZeZgZhZ|OgPfQfSfTfUfVfXfXfZf[e^e^e`eaececeeegehe|PjPkOlOlOmNnMnLoKpJpJqIqHqGrFrFsEsDtCtBu|cjcjdkekflglhlhliminjnkololpmqmqnqorpspt',
  '満:30303141415262637373737384849595:6:6;7;7|/B/B0B0C1C2C2D3D3D3E4E4F5F5F6F6G7G7H7H7I|-m.n.m/l0l0k1j2h2h3g3f3e4c4c5b5a6`7^7^7]|A:D:F:I:J:M9O9R9T8W8Y8]8_7a7c7f7h7k7m7p7|M/N0N1O2O3O4O5O7O7O8O:O;O<O=O>O?OAOAPCPD|b.c.c/c0c2c3c4b5b6b7b8b:b;a<a=a>a?aA`A`C|@FBFEFGFJFMFOFRETEWEYE]D_DcDeDhDjClCoCqC|CPDRDTDUDWDXDZD]D^D`DbDcDeDgDhDjDlDmDoDq|EQIQMPRPVOZO`OdNhMmMqOqTqXq^pcpgpkpplqjn|XFXGXIXJXLXNXOXPXRXTXUXWXXXYX[X^X_X`XbXc|NYO[O^O_OaOcOdOfPfReTeUeWdXdZd]d^c`cbccc|cXdXdYdYdZd[d]d^d^d_d`dadbdcdcdcdddedfdg',
  '掛:.C/C0C1C3C3C4B5B7B7B8A:A;A<A<A>A?A@AAABA|9/;3;7;:;>;A;F;I;M;P;T;X;[;`;c;h;k:o7m4k|.Y.Z/Z1Y2X3X3W4U6T7T7S8R9Q:P;O<O=N>L?K@J|F>G?H?J>J>K>L>N>O>O=P=R=S=T=U=V<W<X<Y<Z<|O0P2P3P4P5P7P8P9P;P<P=P>P@PAPBPDPEPFPHPI|EJFKGKHKJKJJLJNJOJPJQJSJTJUJWJXIYIZI]I^J|FZF[H[I[JZKZLZNZOYOYQYRYTXTXUXWXXXYXZX]X|POPPQQQSQTQUQVQWQXQYQ[Q]Q^Q_Q`QbQcQcQeQf|EkFkGkIjJjKiLiNhOhPhQgSgTfUeVeXdXdZc[c^c|c.d2d5d9d<dAdDdGdKdOdRdVdYd^dbdedidldpdt|hIhJiJiJjKkKlLlMmMmNnOoOpPpPqQqRqSrTrTsU',
  '居:;0>1A1D0F0I0L/O/R.T.X.Z.^.a.d.f/e3d5c7c;|>?@?B?D>F>H>J>L=N=P=R=T<V<X<Z<]<^<a<c<e<|<1=4=7=;=><A<D<G<J;N:Q9T8X7[7^5b3d2h/j.l|?OAPDPFPIOKONOPOSOUOXNZN^N`McMeMhMjMlMoM|SATCTETFTGTITJTLTMTOTPTRTTTTTVTXTYTZT]T^|C`DaDbEcEdEeEfFgFhFiFjFkFlFmFnFoFqGqGrGs|EaHaJaM`O`R`T_W_Y_]^_^b^d^f_gafcefehdkcm|HqIqJqLqNqOqQpRpTpUpWpXpZo[o^o_oaocodnen',
  '突:M-N-N.N.N.O.O/O/O0O0O1O1O2O2O3O3O3O4O4O5|36373738393:3;3<3<3=2>2?2@2A2A1B1C1D1E0F|4978;7>7A7E7H7L6O6S5V5Y5^5b4e4h4l4m7k9h<|B@AAAAABAD@E?F>F>G=H<J<J;K:L9M8M7N7O6O4P|T<T>U?UAUBUDUFUGWHXIYI[I^I_IaIcIdIfIhHhH|7Y9Z<Z>YAYDYFXIXKXNXPXSXUXXWZW^W`VcVfVhW|LJMMMPLSLVKXJ[J^IaGcFfDhBjAl>n<p9q7r5t3u|MYO[P^R^T`TbVcXdYf[g^h^i`kblcmengphqjqls',
  '招:.A.A0A2A3A4A6A7A8@9@;@<@=@??A?A?C?D>F>G>|<,<0=4=7=<=@=C=G=K=O=S=W=[=`=c=h<l<o9o7l|,Z.[/Z1Y2X3X4W6V7U8T9T;S<R=P?O@OANBMDLEK|M5P6T5X4]3`3c2h2k1o1q3q7p;n>mAlFjIhKeKcH|[6Z8Z:Y<X=X?W@VAUCTETFSHRIPJOLNMMOKOJQIR|MXMYN[N]O^O_OaObOcOdOfOgPhPiPkPlPmPnQpQq|OZRZTYWYYX]X`XcXeXhWkWmWnYn]m_lclelhkjjl|RoSoTnVnWnXnYn[n^n^n`nancmdmemgmhmimkmlm',
  '段:B-B.B.A/A0A1@2?3>3=4<5<6;7:79889797:6;5<|3<4>4A4D4F4J4L4O4R4U4X4Z4^4a4d4g4i4l4o4r|5F6F7F7F8F9F;F<F<F=F>E?E@EAEBECEDDEDFDFE|4T6T7T7T8T9T;T<T<T=T>S@SASASBSCRDRFRFRGR|*h,h.h.h0g1g3f3e5e7d7d9c:c<c<b>b@aA`B`C_|Q3Q3Q5Q7Q7Q9Q;Q<Q=P?PAOAOCOEOFNGMILJKKJL|R3T3X3Z2^2`1c3c5b7b;b=b@bCcFfFhFkFmFoCoA|OPSPVOYO^MbLcObRaU_X^]Z`XcVeShPjNlJnGqDr|LWOXPYSZT]V^X`Ya[c^d`fbgchejglhmknlpnqqq',
  '腹:05282;2>2A2E1H1K1N1Q1T0X0[/^.b.e-h,k*n)q|2665;4?3A6A:A>ABAFAKAOATAXA]AbAfAjAn>p;l|3E3E3E4E5E6D7D7D8D9D:D;D<C<C=C>C?C?C@CAC|2T3T3T4T4T5T6T7T7T8T9S:S;S<S<S=S>S?S@RAR|P,P.P.P/O0O2O3O3N4M5M6L7K7K8J9J:I;I<H<G=|Q4S4T4U4W3X3Y3[3^3^3`3b3c3d2f2h2h2j1l1l1|O>O?P@PAPAPBPCPDPFPFQGQHQIQJQJQLQMRNRORO|P?S?U>W>Y=]=^=a<c<e<h<i=h@hBhDhFhHgJgMgO|RFSFTFUFVFWFXFYFZF[F^F^E_EaEbEcEdEeEfDhD|SOTOTOUNVNXNXNYNZN[N]N^N_M`MaMbMcMdMeMfM|STSUSVSWRXQXQYP[O]O^O^N_M`LaLbKcJcJdIeHe|TXXXZW^WbVdUfXdZc^a`^c]eYhWiTlRmOoMqJqGs|Q_S`TbUcWcXeZf[g^h_iajclclemgohpjqlqmros',
  '痛:O+O,P,P-P.P.P.P.P/P0P0P1P1P2P3P3P3P4P4P5|77;7=7@7C7F7I7K7N6Q6T5W5Y5^4`4c4f4h3l3n4|:8<;<><A<D<G;J;M;P;S:V:Y9]8`7c6f5h3k2m0p|.A.B/B/C0C0D1E1E1F2F2F3G3G3H3H3I3J4J4J4K|,Y-Z.Z.Z.Y/Y0X1X1X2W3W3V3U4U5T5T6T7S7S7R|F@H@J@M?O?R?T>W>Y=]=_<b<d<d?bA`B^D]FYGXI|QEQERFRFSFTFTFTFTGUGUGVHVHWIWIXIXJXJXJYK|FNGOGRGTGUGXGYG[G^G`GbGdGfGhGjGlGmGpGqGs|HOLOONTNXM]MaLdKhLjOjTjWj[j`jdjhjliqgqdo|HYJYKXMXOXPXRXTXUXWXXWZW]W^WaWcVdVfVhViV|HeJeKeMdOdPdRdTdUcWcXcZc]c^c`cbcccfchbib|VOWQWSWTWWWXWZW]W^W`WbWdWfWhWiWkWlWoWqWr',
  '退:M1O0Q0T/V/X/Z.^.`.b.c0c3c5c7b9b<a>aAaC`E|M;N;O;O:Q:R:S:T:U:V9W9X9Y9Z9[9]9^8_8`8a8|MFNFOFOEPEQERETETEUDVDWDXDXDZD[D]D^C^C_C|J0K3K6K9K<K@KDKGKJKNKQKTKXK[K_NbP_S^UZXX|hFhFhGgGgHfIeIdJdJcKcKcLbLaM`N`N_O^O^O]P|WNXOYOZP]Q^R^S_TaTbUcVcWdXeYfZg[h^h^i_ja|3232334353536474757586869797:7:8;8;9<:<:|-K/L3K5J7J:I<J<L:O8Q7T7V9X;Z<];_9a7c5e3g|/h2h5h8h<h?hBiFjHkKlOlRmTnXo[p_qcqeqhrlr',
  '貸:=+=-=.</<1;3:49687787:6<5<4>3@2A1B0C/E.F|7:8;9<9=9?9@9A9B9D9E9F9G9H9J9J9L9M9O9O9Q|H9J9K9M9O9P8R8T7T7V7X7Y7[6^6_5a5c5d4f4h5|Q)S*T-U0V3X5X7Z:]<^?`AcCdEgGiIlJnKqKqHpF|e)f*g*g*h+h+h,i,i,j-k-k.l.l.l.m/m/n0n0n1|@JALANAOAQASATAVAXAYA[A^A_AaAcAcAeAgAhAj|ALELGKJKNKPJTJVJYJ^J^M^P^S^V^Y^]^`^c^f^i|ATCTETFTGTITJTKTMTOTOTQTSTTSUSWSXSYS[S^S|A^C^E^F^G^I^J^K^M^O^O]Q]S]T]U]W]X]Y][[^[|AhChEhFhGhIhJhKgMgOgOgQgSgTgUgWfXfYf[f^f|GlGlFmFnEoDpCpBqAqAr?r>s=t<t<u;u:v9v7v7w|WlXlXlXmYmZn[n]o^p^p_q`q`qarbscsctcudvev',
  '迷:F6G7H7H7I8I8J9J:J:J;K<K<L<L=M=M>M?N@N@NA|j3j4j5i6i7h7h7h8h9g:g:f;f<e<e<d=c=c>c?c?|CIFJHIJILIOHPHSHUGWGYG]F_FaFcFfFhFjFlFnF|X,X.X2X5X8X<X?XBXEXHXKXOXRXUXXX[X_XcXfXi|UIUJTKTMSOROQQPROTNTMVLWKXJYI[G]F^E^D_B`|^L^M_N`ObOcPcQdReSfTgThUhViXjXkYlZl]m^n^|13233333343445555666677777777889899:9:9;|,P/Q2P3O6N8M;M:O9R7T7V7X8Z:^;_9b7c5e3g1h|.i0i3i7i:i=jAkDlGlJmNnPoTpWqZq^rbreshslt',
  '訪:3.4.4.5.6/6/7/70707181829393:3:3:4;4;5;6|*>,>.>.>0>2>3>4=6=7=8=:<<<=<><@<A<B;D;F<|/H1I2I3H3H4H6H7H7G8G9G;G<G<F=F>F?FAFAFBF|/S0T1T2S3S4S5S6S7S8R9R:R;R<R=Q>Q?Q@QAQBQ|._/`/a/b0c0c0d0e0g1h1h1i1j1k1l2l2m2o2p2q|0`2`3`5_7_8_:^<^=^?^A^B_BaBcAdAfAhAi@k@l|3n3n4n5n6n7n7n8n9m9m:m;m<m<m=m>m?m@mAlAl|],^-^.^.^/^0^1^2^3^3^4^5^6^7^7^8^9^:^;^<|K>M>O>Q>T>V=X=Z=]<_<b<c<f<h<j;l;n;q;r;u<|]G`HcJgJjKlLnOmRlUkXj]i`hcffeiclbo^q[pXm|^@^B]E[FZIYKXNXOVRUTTVSXRZP^O_NaLcJeIgFh',
  '怒:>.?0>3=5<7<;;=:@9B8E7G7J:J<J?KAMDNFOIQJS|H7H8H;G<G?FAFBEDDFCHBJAK@M?O=P<Q;S9T7U6V|-A.B0A1A3A4A6@7@9@;?<?>>@>A=B=D<F<G<I<J;|Q4T4X4[3_3c2f2i2i5h7f;d=cA`C^F[HXJVLSOPO|Q<S<T=V?X@XAZB]D^E_FaGcHdJfJhLhMjNlOmPoQ|3a3b3c3c3d3e2f2g2h2h1i1j1k1l0l0l0m/n/o.p|<]>_@cAeCgFiHkJlNmPoToWpYq^qaqcqgphmfkch|O[O]O]O^P^P^P^Q_Q_Q`R`RaSaSaTaTaT`T`T_T^|h[h]i]j]j^k^l^l^l_m_m`nanaobpbpcqcqcqdqe',
  '眠:.7.9.<.?.A.E.G.J.L.O.R.T.X.Z.^.`.c.f.h.l|/8376797<6?7@;@>@B@F@I@L@O@S@W@Z@^@b@e@h|/G0G1G2G3G3G4G5F6F7F7F8F9F:F:F;F<F<F=F>F|0V1V1V2V3U3U4U5U6U7U7U8U9U:T;T<T<T<T=T>T|/h0h1h2h3h3h4h5h6h7h7h8h9h:h;h<g<g=g>g?g|I3K3N3O3R3T3V3X2[2^1`1c1e0g0i2i3h6h8h:g<|KAMAOAP@R@S@T@V?X?X?Z?]?^>_>a>c>d=f=g=h=|J4J7J<J?JCJGJJJOJSJVJZJ^JcJgJjMlOiRfTcWa|NNOOQNSNTNVMXMYM[L^L`KbKcKeJgJhJjJlJmJoJ|ZA]D]G^J^M^P_S`VaXc]d_echeihkimlpmrotlsj',
  '靴:*:,:.:/:193949697898;8<8>7@7A7C7E7F7H7J7|203132333435363738393:4<4<4=4?4@4A4A4C4D|A.A.B/B0A1A2A3A4A5A6A7A7A9A:A;@<@<@=@?@@|6B6B7B7B7A8A9A:A:A;A<A<A<A=A>A?A?A@AAAAA|.J.J.K.L/M/N/O/O/P/P0Q0R0S0T0T0U1V1W1X1X|/K1K3J4J6J7J9J;J<J>J@IAICIEIEJELENDOCQCS|2V3V3U4U6U7U7U8U9T;T<T<T=T>T?TATATBTCTDT|+a-a.b/a1a3a4a5`7`8`:_<_<_>_@^A^C^D^F^G^|9C:F:H:J:M:O:R:T:W:X:[:^:a:c:f:h:k:m:p:r|T5T7T8S:R<Q=Q@PAOCOENFMHMJLKKMJOJPHRGTFU|NJOLONOPOROTOVOXOZO]O_OaOcOeOgOiOkOmOoOq|o@oAoAnCmDlElFlFkGjHiIhJhJgJfKeLdMcNbNaO|^3^6^;^?^C^H^L^P^U^Y^^^c^h_lcngolopmqjqe',
  '途:T-T.T0R2Q3P5O7N8M:L;J<J>H@GAFBDCCEAF@G>H|T0V2W3X4Y5[6^7_8`9b;c<d<f=h?h@jAlAmBoDqD|KCLCNCOCOCQCRCTCTBUBWBXBXBZB[B^B^A_AaAbA|FOGOIOKOMOOOPNRNTNVNXMYM[M^M`LbLcLeLgLiL|UEWGWIWKWMWOWQWTWUWXWYW]W^WaWcWeVgUhTfRd|KVJWJXJXJYIZI[H]G^G^F^F_F`EaDaCbCcBcAcAd|aVaVbWcXcXcXdXeYfZfZg[h]h^h^h^i_i`j`jakb|152536363647475767687879797:8:9;9;9<:<:<|,P.Q1Q3P5O7O:O:Q8S7U6W6Y7[9^9`8b7d5f3h2i|.j2i5i8i<j?jBkFkIlLlOmSnVoYp^qaqdqhqkqnq',
  '給:8.908273756758493;3<1=0?/A.B0C2D3E4F6G7H|A7A;@=>@<A;D9F7I5J3M2O0Q.T1T4S7R9Q<Q?PAO|?J?J@J@JAKALALAMAMANBOBOBOCPCPCQCRDRDSDT|8T9U9W9X9Z9[9^9_9a9c9d9f9h9h9j9l9m9o9q9r|1]1^1^1_0`0a0b/c/c.d.d.e.f.g-h-h,h,i+j*k|@ZA[A]A]A^A^B_B_B`BaCbCbCcCcDdDeDeDfDgEh|X-X.W1W3V5U7T9T;S=R?QAPCOENFMILJJLJNHOFQ|X0Y2Z3]5^7_8`:b<c=d?fAgBhDiFkGlImJoLqNrO|OMPMQMSMTMTMULVLXLXLYLZL[K^K^K_K`KaKcKcK|KYLZM]M^M_N`NbNcNdOeOgOhOiOjOlOlOnOoPqPq|NZPZSZUYXYZX]X_XbXdXgXhYh]h_hbhdggfhfkem|QpRpTpTpUpWpXoXoZo[o]o^o_o`obocncnenfngn',
  '冷:.7.7.7/7070818292:3:3;3;4<4<5<5=6>6>7?7@|-i.i/i0h1g1f2d3c3b4a5`5^6^7]7Z8Y8X9W:V;T|T,T.T0S3R4Q7P8O:N<L>K@JAICGFFGEICJAL@M>O|T/V1W3X4Z6]7^8_:a<c=c?eAgAhCjEkFlHnIpJqK|RDRESETFTFTFUFUGVHVHWIXJXJXJXKYKYLZMZNZN|DVGVJVNUQUTTXT[T_ScSfRiShVeXc[a^^a[cXfWi|NcOcOdPeReSfTgThUhViWjWkXlXlYmZn[o[p]q^r',
  '処:<1<3<4<6;8::9<9=7?7A6B5D4F3G2I1J0L.N.O,Q|<<A;E:H9J<J?HCFFEJCMAQ@T=X<[9_7b4e2h.j+l|4J7L;N=OARDTFVJXMZO]S^VaYc^d`gchgjjlmlqn|U7V9V;V<V>V@VAVCVEVFVHUJUKTMTOSPRRQTPTOU|W9Z8^7a7d7e:e<e@eCeFeIeLeOeSfUhWlWoWqUqR',
  '婦:6376696<5@5C4F3I3L2O2R1U1X3Y7Z9]<_>aAcBf|ABAEAGAJ@L@O?Q>T=U<X;Z:^8_7b6c4f3h1i/k-l|*J,K.K.J0J2J3J4J6I7I9H;H<H=G?GAFAFCFEFFE|M/O/R/T/W/Y.]._.b.d.g.i.l.k0k3j5i7h:h<h?|K8M8O8P8Q8S8T8V7X7X7Z7]7^7`7a7c7d7f7h6h6|MBNBOBQBSATAUAWAXAYA[A^A_A`Ab@c@e@f@h@i@|HIHJHJHKHLHLGMGNGOGOFOFPFQFRFSFSETETEUDU|IKKKNJPJSJVJXJ[I^IaIcHfHhHlHnGqGsHsJqLoN|NTOUOVOXOXOYO[O]O^O_O`OaOcOcOdOfOgOhOhOj|PVSUUUXT[T^TbTdTgSjSlUlXlZl^laldlgjihhff|[K]N]O]R]T]V]X]Z]^]_]b]c]f]h]j]l]n]q]r]u',
  '程:A,A.A.@/?0>1=2<3;3:495857667574738291:0:|*F,F.F/F1F3F4F6F7F9E;E<E>E@DADCDEDFCHCJC|<6>9><>?>B>F>I>L>O>S=V=Y=]=`=c=g=j=m=q=t|<F<G<I;J;L:N9O8Q7S6T5V4X3Y3[1]0^/`.b-c+d|ALALAMBMCNCNDODOEOEOFPFQFQFRGSGSGTHTHTIU|M2N3O4O5O6O7O8O9O;O<P<P=P?P@PAPBQCQDQFQF|O3R3T3V3X3[3^2`2c2e1h1j1l1m3l6l7l:k<k?jA|RDTCTCVCWCXCZC[C^B^B`BbBcBdBeBgBhAiAkAlA|OPQPSPTPVOWOXOZO]O^O`OaOcOdOfNhNiNkNlNmN|^Q^R_T_U_V_X_Y_[_^_^_`_b_c_e_f_h_i_k_l_m|O_P_R_T_U_W_X_Z^]^^^`^b^c^d^f^h]i]k]l]n]|HpJpMpOpQpToVoXo[o^nancnenhnjnlnomqmtnvn',
  '精:/80809191:2:2;2;3<3<3<3<3=4>4>5?5@5@5A6A|G3G4G5G6G6G7F7F7F8F9F:F:E;E<D<D<D<C=C>B>|+G-H.H/H1G3G3G5G7G8F9F;F<F=F?FAFAFCFEFFF|<.<2<5<8<<<@<C<G<J<N<Q<U<X<]<a<d<h<k<o<r|;G;I;J:L9N8O7Q7S7T6U5W4X3Z3]1^0_/a.b-c,d|?L@LAMAMANANBOBOCOCODPDPEQERFRFSFSFTFTGT|N5O5P5R5T5T5V4X4Y4Z4]3^3`3a3c3d3f3g3h3j3|Y,Z.[.[0[1[3[3[5[7[7[9[:[<[<[>[?[A[B[C[E|O=O=Q=S=T=U<V<X<Y<Z<]<^<_<a<c<c;e;g;h;i;|JFLGNGPFSFTFWFXF[F^E`EbEdEfDhDkDlDoDqDsD|OMPOPPPSPTPWPXPZP^P_PbPcPePhPiPlPmPoPqPs|QNTNXM[M_LcLfKhNhQhThXh]h`hchghjhmhqfrcp|QWRWTWTWVWWWXWYVZV[V^V^V_VaVbVcVdUeUgUhU|QbRbTbTbUbWbXbYbZb[b^a^a_aaabacadaeagaha',
  '絶:;-;.:09283757667493:3<1=0>0@2A3A4B6C7D9E|D5D8B:A<??=A<C9F7H6J3L2N0P3Q5Q8P;O=OANCM|AHAHAIBIBJCJCJCKDKDLDLEMENFNFOFOFOFPFQFR|;R<T<U<W<X<Z<]<^<`<b<c<e<g<h<j<l<m<o<q<r|3[3]3^3^3_3`2a2a2b1c1c0d0e/f/f/g.h.h.i.j|CZCZD[D]D]E^E^E_F`F`FaFbFcFcFdFdGeGfGgGh|X.X/W0W2V3U4T6T7S8R9Q;P<O<O>N?MALAKBJDIE|V6X5Z5]5_5a4c4e4g4g6f7e9c:c<b=`?_A^B]D[F|MGOHRGTGWGYF]F_FbFdFgFiElEmFlIlLlOlQkTkV|[G]H]H^I^J^J^K^L^M^N^O^O^O^P^Q^R^S^T^T^T|OWQWRWTVTVVVXVXVZV[U^U_U`UbUcUdTfTgThTiT|NHOLOOOTOXO]O`OdOhPlSoWpZp_qcqhpkpoorlrh',
  '杯:,@.@/A1@2@3@5@7?7?9?;?<>=>?>A=B=C=E<F<H<|;-<0<3<7<;<><B<F<I<M<P<T<X<[<`<c<g<k<n<q|<A;B;D:E9F8H7J7K7M6N4O3Q3S2T1U0W/X.Y-[,]|>F?F?F@FAFAGAHBHBICICJDJDJEKELFLFMFNFNGO|J7L7N7P7S6T6W6Y5[5^5`4c4e4g4i3l3m3p3r3t3|a7a:`<_>^@]AZCYFXGVIUJTLRMPOOPNRLTJTHVFX|ZB[E]G]J]L]O]Q]T]V]X][]^]`]c]e]h]j]l]o]q|eJfKhLhMiNjOkOlPlQmSnToTpUqVqXrXsYs[t]t^',
  '積:B.B0A1A1@2>3=3<3<4:4958576665737372708/8|*F,F-F.F0F1F3F4F6F7F8E:E;E<E>D@DADBCDCEC|;7<:<<<@<C<F<I<L<O<S<U<X<]<`<c<f<i<l<o<r|;F;G:I:J9L8N7O7P6R5T5U4V3X2Y1[0]/^._.a,c|>J?J@J@KAKALALBMBMCNCNDODOEOEOEPFPFQFRFR|O3Q3R3T3U3W3X3Y3[3]3^3`2b2c2d2f2g1h1j1l1|]+^-^.^/^0^2^3^4^5^7^7^9^:^<^<^>^?^A^A^C|P<Q<S<T<U<W<X<Z<[<^;_;`;b;c;d:f:h:h:j:l:|JELEOEPESETEWDYD[D^D`DcCdCgCiCkCmCoCqCtC|QKRLRNRORQRRRTRURWRXRZR[R^R_RaRcRcReRgRh|SLULXK[K^KaJcJgJiJlJlMlPlSlUlXl[l^lalclg|TTTTUTWTXTYTZT]S^S^S`SaScScSeSfRhRhRiRkR|S]T]U]W]X]Y]Z][]^[^[`[a[c[c[e[f[h[h[jZkZ|TfTfVeWeXeYeZe]e^e_e`eaecdcdedfdhdhdidkd|WkWlVlVmUmTnToToSpRqQqPqPqOrOrNsMsLtLtKu|gkhkhlhlililjmkmlnlolompmpnqoqoqprprqsqt',
  '寄:M+N+N,N,O-O-O.O.O.O.O/O0O0O1O1O2O2O3O3O3|85868787877879797:7;7;7<7<7<6=6>6>5?5@5@|97<7?6A6D5G5J4M4O4S3U3X3[3_3b3d2h3h4g7e8|=@?@A@B@D?F?G?I?J>L>N>O=Q=S=T=V<X<Y<[<^<|L7M8L:L<L<K>K@JAJBJCIEHFGFFHEIDJBJAK@K?L|NAOAOAPBQBRCRCSCTDTDUEVEWFXFXFXFYGZH[H]I|.P2Q5Q8P<P@OCOFOJONNQNTMXM]M`LdLhKkKnKrL|9Y:Z:[;];^;^;_;`;a<b<c<c<d<e<f<g<h<h<i=j|;Z<Z>Z@YBYDYFXGXIXJXLXNXOXPYO[O^O_OaNcMd|>h?h@hAhAgBgCgDgEgFgGfHfIfJfJfKfLfNeOeOe|^O^Q_T_V_X_Z_^_`_b_d_g_i_l_m_p_r^tZtXrWq',
  '娘:9395988<8?7B7E6H5K4O3Q3T2W5X8Y;[=^@_BbDd|EAEDDFDICKBNAPAT?V>X=Z<^:`8c7d5g3h2k/l.m|,J-J.J0J1J3J4I6I7I8H:H<G=G?F@FAFCFEFFEHE|X,Y,Y-Z.Z.Z.Z/Z0Z0Z1Z2Z3Z3Z3Z4Z4Z5Z6Z7Z7|N9P9S9U9X8Z8^8`7c7e7h7h9h<h>hAhChFgIgKfN|PCRCSCTCUCVCXCXBYB[B]B^B_B`BbAcAcAeAfAgA|PNQNSNTNTNUMWMXMXMZM[M]M^M_L`LaLbLcLdLeL|O9O<O@OCOGOJONOQOTOXO]O`OcOgOkPmSlUiXgZd|oOoOnOnPmQmRlRlSlTkTkTjUiUiVhWhWhXgXfXfY|VOXPYRZT]U^W_XaZb[c^e_fahchdjflhminjplrl',
  '怖:/A/B/C/D/E/F.F.G.H.I.J.J.K.L.M-N-O-O-P,P|<?<?=@=@>A>A?A?A?B@C@C@DADAEAFAFAFAGAGBH|6.7174787<7@7C7F7J7N7R7U7Y7^7a7e7h7l7p7t|X,X.X1W3V6U8T;T=S@QBPEOGNJLKKNJPHRFTEVCX|A<D<F<I<K<N;Q;T:V:X9[9^9b8d8g7i7l7n7q7t7|ONOOOPOROTOUOVOXOYO[O]O^O`ObOcOdOfOhOiOj|POSOVOYN^N`McMgLiLlNlQlTlXlZl^lbkekhhhff|[A^D^F^J^L^O^Q^T^W^Y^]^_^b^e^h^j^l^p^r]u',
  '恐:.4.50525344454747393:3;3<3=3?2@2A2B1D1E2|95:6:7:8:9:::<:<:=:>:@:A:A:C:D:E:F:G:H:I|.O/O1O2N3N5M6L7K8J:J;J<I=H?G@GAFBFDEEDFC|O/O1O3O5O7O8O;N<N>N@MAMCLFKGJIJJIKGMFOEO|O1S1V0Y/^/a.b2b5a8a<`>`A`EaHcJfKiKlKoJpG|T:T;T;T<U<U<V<V=W>W>X?X?X@XAXAXAYAYBYCZC|4_4`4a4b3c3d3e3f3g2h2h2i1j1k0l/l/m.n.o.o|<Y>]@`AcDfFhIjLlOnRoUpYq^qaqdqhqkqlnjlhj|OWOWOXOXOXOYPYPZPZQ[Q[Q]R]R^S^S^T^T]T]T[|dUeVfVgWhWhXiXiXjYkZl[l[l]m^n^n_o`papaqb',
  '婚:8185887<7?6B6F5J4M3P2T1W2Y5[8];_>aAcCgEi|CACCCFBHAKANAP@S?U>X=Z<^;`9c7e6g4i3k0l.o|*J+J-K.J/J1J3J4J6I7I8H:H<H=G>G@FAFCFEFFE|c,c-c.b.a/_0^1^1[2Z3Y3X3W3V4T4T5S5Q6P6O7|L6M7M:M<M>MAMCMEMGMJMLMNNPOPQOSNUMWKXJ[J|O?Q?S?T>V>X>Y=[=^<_<a<c<d<f<h;i;l:m:o:q:|]4^7^9_;`=b@cBcDeFfIhJiLkOlPoQqSsTtQtOtL|PVQXQYQZQ]Q^Q`QbQcQdQfQhQhQjQlQmQoQpQqQs|RXTXWWYW]V`VcUeUhUiWiYi]i_ibieihijilioiq|RcTcTcUcWcXcXcZc[c]c^c_c`cbccbcbebfbgbhb|RqTqTqUqWqXpXpZp[p]p^p_p`papcpcodofogoho',
  '遊:I,I-I-J.J.J.J/J0J1J2J2J3J3J4J4J5J6J7J7J7|=:?:@:A:B:C:E9F9F9H9I8J8K8L8N7O7O7Q7R7S7|ICKDNDOERFSGRJRLQNPPOSOTNWMXL[K^J`IaG`F^|H<I=I?HAHCGEGFFHFJEKDMDOCPBRAT@U?W>X<Z<[|^+^-^.^.^0]1]2[3[4Z5Z6Y7X8X9X:W;W<V<U=T>|^6^6_6a6b6c5c5d5e5f5g4h4h4i4k4l3l3m3n3o3|ZA]A^A`AbAc@e@g?h?j>l>l?kAjAiChDgFfFdHcI|cIcJdLeNfOgQgShThVhXhYh[g^g_faecddcdac`c|UQWQXQZQ]Q^P`PaPcPdOfOhOiOkOlOnOpOqOrOtO|.2/2020313132334343535464657576767687979|+I.J0I3H6G8F:G8J7K5N3P3R3T5V7X7[5^3_1a/c|,d/c3c6c9d<eAfDgGhJiNjQkTlXl[m`ncogpjqmq',
  '貧:C.C/B1A2@3?3>4=5<6;7:788796:5;4<3<2<0=/>|Q*S*T+V,X-Y.Z/]0^2_3a4c5c6e7g8h:i;k<l<n=|A:D;F;I:J:M:O9R9T8V8X8[8]:[<[?YAXCWEUFTD|J=J?I@HAGBFCEDDFCFAGAH@I>J=J<K;L9M8N7O5O|?L@N@O@P@R@T@U@V@X@Y@[@^@^@`@b@c@e@f@h@i|ANDMFMJMMLOLSLUKXK]K_L_O_R_U_X_[___c_e_h|AVBVDVFUGUIUJUKUMUOUPURTTTUTVTXTYT[T^T_T|A_B_D^F^G^I^J^K^M^O^P^Q^S^T^V^X^Y^Z^]]^]|AhBhDhFgGgIgJgKgMgOgPgQgSgTfVfXfYfZf]f^f|FlFmEnDoCoBpAqAq@q?q>r=r<s<t;t:u9u8v7v7v|WlWlXlXmYmZn[n]o^o^p_p_q`qaqbrcrcsctdueu',
  '適:W*W+W+X,X,X-X-X.X.X.X/X/X0X0X1X1X2X3X3X3|F6H6J6L6N5P5R5T5V4X4Z4]3_3a3c3e3g3i3k3m3|N8O8O9O9O:O:O;O;P<P<P<P=Q=Q>Q>Q?Q?Q@RARA|c6c6c7c7b7b8b9a9a:a;`;`<`<_<_=_>^>^?^@^@|GDHFHGHIHJHLHNHOHQHTHUHWHXHZH]H^H`HcHdHf|IEMDQCUCYB^AcAgAkAlDlIlMlQlUlYl^lclgihge|NMOMPMQMSMTMTLVLWLXLYK[K]K^K_K`JbJcJdJeJ|WEXFXFXGXHXIXJXJXJXKXLXMXNXOXOXPXQXRXSXT|OTPUPUPVPWQXQXQXQYQZQZR[R]R^R^R^R_S`S`Sa|QUSUTUUTWTXTYTZT]T^T_TaTbTbUbWaXaY`Z`]`^|T_T_T_U_V_W_X_X_X_Y_Z^[^]^]^^^^^_^`^`^a^|112132323343536364747576869797:7;8;9<:<:|+L.L1K3J7J9I<J:M8O7R6T7W9X<[;_9a7c4d2g/h|.h1h4h7h;h>iAjEkHlKlOmRnUoXp]q`qcrhrksns',
  '押:-B.C/C1C2C3B4B6B7B8A9A;A<A=A>A@AAAB@C@E@|:/;3;7;:;>;A;F;I;M;P;T;X;];`;d;h;k:o7m4k|-Y.Y/Y1X2X3W4V5U7T7T8S:R;Q<P=O>O@NAMALCK|H5I7I8J:J<J=J?JAJBKDKFKGKJLKLMLOMPMRMTMU|J7M6Q6T5X5]4`4c3h3k3n3p6p9o=oAnDnHmKlOlS|LENDODQDSDTCVCXCYC]B^B`BbBcAeAgAhAjAlAnA|NRORQRSRTRUQWQXQZQ]P^P_PaPcPdPfOhOhOjOlO|Z7[:[=[@[C[F[J[M[O[S[V[Y[^[a[c[g[j[m[q[s',
  '更:;1=1?1A1C0F0H0J/L/N/P.R.T.W.X.[.^.`.c.d.|9<9=:>:@;A;B;C;E<F<G<H<J<K<L<N<O=P=Q=S=T|;=>=A<F<I<L;O;T:W:Z9_9c8f9g<f@eCdGcJcNaQ|<H?HAGCGEGFFIFJFMFOFQFSFUEWEYE[E^E`DbDdD|>R@QBQDQFQGPIPJPLPOPPOROTOUOWOYO[O^O_OaO|P1Q5Q9Q=QAQFPJPNOROVMZK^JcFfDhAk=m9o6q2s|9X<Y?ZA]D^F_I`KbOcQdTeVgXh[i^kbldlgminlo',
  '浮:41515162727273838393:4:4;4;5<5<6<6<7=7=7|/C0C0D1D2D2D3E3E3E4F5F5F6F6F7G7G7H8H8I9I|-l.l.l/k0j1i1h2g3f3e3d4c5b6a6`7^7^7]8[9Z|`,_-^.].[.Z/Y/X0W0V1T1T2S2Q3P3O3N3M3K4J4|F;G;G<H<H<H<I<I=J=J>J>J?J?K@K@KALALALBLB|S7T7T8T8T8T9U9U:U:V;V;V<W<W<W<W=X=X>X?X?|k3k4k5j6i7i7h8h8h9g:f;e<e<d<c=c>c>b?a@`@|HIJIMIOISHUGXGZF^F`FcEfEgFeHcJ`J^L[NXOWQ|VQXSXTYW[X][]^^`^c^d^g^i^l]m[pYqXrUrTqRo|@]C]F]H]J[N[P[SZUZXY[Y^YaXdXgXiXlXoXqXtX',
  '越:2;3<3<5<6<7;8;9;;;<;=;>:?:A:A:B:D:E9F9G9|=.>.>0>1>3>3>5>6>7>8>:><><>>>?>A>A>C>D>F|.H/I1I3H3H5H7H8G9G;G<G>F?FAFBFDFEFFFHFJF|=I>J>K>L>N>O>P>R>S>T>V>W>X>Z>[>^>_>`>b>c|@T@TATATATBTBTCTDTDTETFTFTFTFTGTHTHTITJT|4Q4S4T4V4X3Y3[3^3_2a1c1d0f/h.i.k-l,n+p*q|3a6b9c<c@dBfFgHhKiOjQkTlXmZn^obpdqhqkrns|O@OBOEOGOJOLOOOQOTOVOXO[O^P_R^T[VYXXYV[T|M@O@O@Q@S@T?V?X?Y?[>^>_>a=c=d=f<h<i<k<l<|V+X.X3X7Y:Z>[A]F^I^L`PbTcWeZh^jbldogqdq`|kDkFkHjJiKhNhOgQfSeTdVcXbYa[`^^_]`[bYcXd|c,c-d-d.e.e.f.f.g/g/h0h0h1h1h2i3i3j3j3j4',
  '背:48586878788897:7;7<7<7<7=7>7?7@6A6A6B6C6|C,D-E.E/E0E1E3E3E4E6E7E8E9E:E<E<E>E?E@EA|3G3G5H7G7G9F;F<F=E?D@DACCBDBFAGAHAJ@J?L?|l-l.l.k/j0i1h2h2g3f3d3c4c4b5a5`6^6^7]7[7|X)Y,Y.Y1Y4Y7Y9Y<Y>[A^AaBcBfBhBkBmAp@q=q;|CIDJDMDODQDTDVDXDZD^D_DbDdDgDhDkDmDoDqDt|EJIJMIPITHXH^G`JaNaQ`U`Y`^`c`g`j`n`r]sYq|EVFVHVIVJVLUMUOUPUQUSUTTUTWTXTYT[T]T^T_T|EcFcHcIcJcLbMbObObQbSbTbUbWaXaYaZa]a^a_a',
  '盗:526273737383849495:6;6;7<7<7<8<8=9=:>:>;|1S2S3S3S4R5Q5Q6P7O7O8O9N9M:L;K<K<J=J=I>H|P-P.P/O0O1O2O3N4N5M7L7L8K9J:J<J<I=H>G?F@|N9O9Q9S9T9V8X8Y8[7^7_7`7b7c7e7e8d:c;b<a=|TATBTDTFTGSHRJQKPLONOONPMQLRJSJTHUGVFVDW|TGUHWIXJYJ[K]L^M`NaOcOdPeRgShTjTkUlVnVpW|9_9`:a:b:c:d;e;f;g;h;h;i<j<k<l<m<n<o<p<q|;a>`A`D_G_J^N^Q^T^W^Z]^]b]e]e`ecdgciclbp|H`HaIbIcIcIdIeIfIgIhIiIjIkIlIlImInIoIpIq|T_T`TaTbTcTcTdTeTfTgThThTiTjTlTlTmTnToTp|.q3r6r9r=qAqDqGqKqOqRqVqYq^pbpephplpppsq',
  '除:-4.4043443637392<1=2>3>5=7<8<:;<:=8?7A7B|7B7C9D:F;G<H<J<K=M=O=P=R=S=T<V<X:X9Y7X6X|.5.7.;.>.A.D.G.J.N.P.T.W.Y.^.a.d.g.j.m.q|V-U.U0T3T4S6R7Q:P<O=N?MALBJDJFHGGIFJDKBM|V/X1X3Z4]5^7_8`9b;c<d>f?hAhBjClElFnGpHqJ|NIOIPIQIRITITIVIWIXHYHZH]H^H_H`GaGcGcGeG|HVJWKWMWOVQVSVTVVVXUYU[U^U`UbTcTeTgThTjT|XJXMXOXQXTXVXXX[X^X`XcXeXhXjXlXoXqVqToSm|L_L`LbKcJcJdJeIeHfGgFhFhFiEiDjCkBlAlAl@m|c`c`daebfbgcgchdhdieifjgkhlhlhliljmkmlnl',
  '幾:=/=0=2<3<3;5:69788797:7<6<6=7>8?:?;@<A=A|E7E9C;B=A??A>B<D;F9G7I6J6L8L;K<J?JAICIFH|DCDDEDEEFEFFFFFFFFFGGGGHGIHIHJHJHJIJIKIL|^.^/^0]1[2[3Z4Y5Y6X7X7W8W:X:X;Y<[<]<^=^>|f4e6d7c9b;`<_>^@[AZCXEWFXGZG]F^FaEcEeDgC|e?f@f@fAgAgAhAhBhBhCiCiDiDjEjEjFkFkFkGkG|/U3V7V:V=UAUDTGTJTNTQSTSXR[R_QcQfQiPlQpQ|>X=Y=[<^<_<`;b:c:d9f8h7h7j6k4l3m3n2p0q/q|>b?b?b@cAcAcAcBcBdCdCeDfDfEgEgFhFhFhFiGi|K,M0N4N9O>OBPGQLSPTUVYX^Zc^gajdnhqlsnqnl|dVcXcZb]`^_`^b[cZeXgWhUiTjRlPlNnLoJpIqFr|_J_J`J`JaJaJaJbJbJbJcKcKcKcKcLdLdLdLdMeM',
  '散:1;3;4;6;7;8;:;<:=:>:@:A9C9D9F9G8I8J8K8M8|6172737475767788898;8<8<8>8?8@8A9B9C9D9F|F.F/F1F2F3F4F6F7F8F9F;E<E=E>E?DADADCDDCF|,G.H/H1G3G5G7G8F:F<F>F@FAFCFEFGEIEJELENE|4O5P5R5T5U5X5Y5[5^5_5b5c5e5g5h5k5l5n5p5q|6O8O<O>OANDNFOGQGTGWGZG^GaGdGgGjGlFpDpBm|6X7X7X8X9X:X;X<X<W=W>W?W@WAWAWBWCWDVEVFV|6c7c7c8c9c:b;b<b<b=b>b?bAbAbBaCaDaEaFaFa|[1[3Z4Z6Y7X9X<X=W?WAVBUDTFTGSIRJQLONOONP|YBZB]B^B^B`AaAcAcAdAfAgAh@i@j@l@l?m?o?p?|eDeGeJdLcOcRbTaW_Y^]]_[bYdXfVhTjRlOnNpKq|RMTOUPWRXTYV[X^Z_]`_bacceegghhijklmnooqq',
  '似:<2<3<6;7:99;8=7?7A6B5D3F3G2J1K/M.O-P,R*T|7D7F8H8J8M8O8R8T8W8X8[8^8a8c8f8h8j8l8o7q|F?GAGBGDGFGGGIGJGLGNGOGQGTGUGWGXGZG]G^G`|AbBbCbEbFbFaG`H_I_J^K^L]M]N[OZOYPYRXSXTW|PDQDRERESFTFTFTFTGUHUHVIVJWJWJXJXKXLXMXM|i7j9i<h@hBgFfIeKcOcQaT`W^Z]^Y`XcUeSgPhNk|eVfWgXhXhYiZk[l]l^m_n`oaocpcqdqfrgrhsitj',
  '富:N,N,O-O-O.O.O.O/O/O0O1O1O2O2O3O3O3O4O4O5|4647474748493:3;3<3<3=3=2>2?2@1A1A1A0B0C|5888<7@7C7F7J7M6Q6T6X5[5_5c4g4j4m4o7l9j<|@@A@C@E@F@H@J@J?L?N?O?Q>S>T>V>X=Y=[=^=^=|AHAHAIAIAJBJBKBLBLBMBNCOCOCOCPCQCRDRDSDT|BIDIFHHHJHKHNGOGQGSGUGWFXFZF]G^H^J]L[NZO|ERFRGRHRJRJRLRMQOQOQQQRQTQTQVPWPXPYP[P]P|:Z;[<^<^<`<b<c<d<e<g=h=i=k=l=m=o>p>q>r>t|<]@]C[F[J[MZQZTZXY[Y_YcYe[e_dcdfciclbqas|N]O^O_O`OaOcOcOdOeOgOhOhOjOkOlOlOnOoOpOq|>g@gAgCgFgGgIgKfMfOfQfSfTfVfXfZe]e_eaece|?rArBrDrFrGqIqJqLqNqPqRqTqUqWqXqZq]q^qaq',
  '探:,A-B.B/B0A2A3A4A5A7A7A8A:A;A<@=@?@@@A@B@|9.;2;6;9;=;A;E;I;L;P;T;X;];`;d;h;l:p7n4l|,[.].[0Z1Y2X3X4W5V6U7T8T9S:R<Q<P=O>O@NAM|I2I3I3I3I4H5H5H6H7H7H7G8G9G9G:G;F;F<F<F=|J3K3N3P3S3T3W2Y2]2^2a1c1f1h1j0l0n1n3l5k6|R8R9Q:Q;P<P<O=O>O?N@NAMALBKCJCJDJEIFHFGF|]6^7^8^9^;^<^=^?^A_AaAcAcAeBgBhBiAkAlAmA|FPHPJPLPNOOOROTOUOXOYO]O^O`NcNdNfNhNjNlN|XEXGXJXLXNXPXSXUXXXZX^X_XbXdXgXiXlXnXpXr|WOWQVSUTTUTWRXQYP[O]N^M`LaJbJcHdGfFgDhCh|YOZQ]S^T_U`VbXcYdZe]g^h_iajblcldnfpgqhri',
  '迎:S/S0R1R1Q2P3P3O3O4O4N5M5L6L6K7J7J7I7I8H8|D9F<F>FAFCFFFHFJFMFOFRFTGTISKQMOONPLSJTI|Z6^7`6c6f5i5l5m7m:m<l?lBlElHlJkMkPjShSeQ|Z7[8[;[=[@[B[E[G[J[L[O[Q[T[U[X[Z[^[`[c[e|34343444455566667677777787889899:9::::;;|.M0N2M4L7K8J;K:N9O8R7T7V8X:Z:^8_7a5b3c1e|.g1f4f7f;f>gAhEhHiKiOjRkUlXl]m`ncogojomp',
  '祖:7/7/8/9090:0:1;1;2<2<3<3<3=3=3>4>4>5?5?6|,A/B3A6A9@<??>B=D@BBAE>G<J:M8O6R4T2W/Y.]|:O;P<R<T<V<X<Y<[<^<_<b<c<e<g<h<k<l<n<p<q|>L>L?M@N@NAOAOAOBOBPCPCQDRERESFTFTFTFUGU|O7P9P<P?PAPEPGPJPMPOPRPUPXPZP^PaPcPgPiPl|Q8U7X7^7b6e6h7i:i>iBiFiJiNiQiUiXi^ibieii|QISITHTHVHWHXHYH[G]G^G_G`GbGcFcFeFfFhFhF|QXSXTXUXVXWXXXYX[X]X^X_X`XbWcWcWeWfWgWhW|FmHmJmMmOmRmTlWlYl]l_lbldlglilllnkqkskvl',
  '雑:;.<0;2;3;6:7999;8=7?7A7B6D4F3G3I1J0L.N.O|.<1<4;7:99<8?7A7D7D:C<B?BAAEAGCJFJIJKHKF|,V.V/V1V3V4V6U7U9U;U<U>T@TATCTETFTHTJTKT|<K=M=O=Q=T=V=X=Z=]=_=a=c=e=h=i=l=m=p=q=t|<V<X<Y;[:]9^8_7a7b6c4d3e3g1h0h/i.k-l,l*m|A[A]B]B]C^C^D^E_E_F`F`FaFaGbGcHcIcIcJdJe|X0X2X3X4W6W7V8U9U;T<T<S>S?RAQAPCODOENFMG|RASDSFSISKSNSQSTSVSXS[S^SaScSgSiSlSnSqSs|h0h1h2g3g3g4f5f6f7e7e8e9d:d;c<c<c<c=b>b?|SATAUAWAXAZA]A^A`@b@c@d@f@h?i?k?l?m?o>q>|bBcDcFcIcJcMcOcQcTcUcXcZc]c_cbcccfchcjcl|TOUOVOXOYOZO]O^O_OaOcOcOeOgNhNiNkNlNmNoN|T^U^W^X^Y^[^^^^^`^b]c]d]f]h]h]j[l[m[n[p[|ToUnWnXnZn]n^n`mbmcmemgmhmjmlmmlolqlrltl',
  '賛:4454747494:4;4<3=3>3@3A3A3C3D3F3F3G3I3J3|1>3?4?6>7>8>:>;=<=>=?=A<B<C<E<F<G<I<J<K<|@-A.A1A3@5@7@8?;?<>>=A<B<D;F:G8I7J6L4M3N|A@A@A@BACACADAEAEBFBFCFCFDGDGEHEHFIFIFJF|S3T3U3V3X3X3Z3[3]3^3_3a2b2c2d2e2g1h1i1j1|P<R=T=U<W<X<Y<[<^<_<`<b;c;e;g;h:i:k:l:n:|^,_-_._0^3^4^6^7^9^;]<[>Z?YAXBXCVETFTFRG|^<_<`=a>b?c@cAdAeBfCgDhEiFjFkGlHlHmIoJpJ|BKBLCNCOCQCSCTCUCWCXCZC]C^C`CaCcCdCfChCi|CLFLIKLKOKRJTJXJZJ^J_M_O_S_U_X_[___b_e_h|DTETFTHTITJTLTMTOTPTQTSTTTUTWSXSYS[S^S^S|D^E^F^H^I^J^L^M]O]P]Q]S]T]U]W]X]Y[[[][^[|DgEgFgHgIfJfLfMfOfPfQfSfTfUfWeXeYe[e]e^e|GkGlGmFmFnEoCoBpAqAq@q?q>r=r<s;t:t9u8u7v|XkXkYkZl[l]l^m^m_n`naobpcpcqdqeqfrgshsht',
  '込:V?VAUCTETFRHQJPLONNOMQKSJTIVHWFXEZD]B^A_|J0M1O3Q6S8T;V=X@YCZF]H^J`MbOcReThWiYl[n^|1324343434454556566677777777889899:9::;:|-M/N2M4L7K9J<J<L:O8P7S7U9W;Y<[:^7`6b3c2d|.f1e4e8e<e?fBfFgIhLhOiSiVjYk^laldlhmkmom',
  '欲:76776768595:4;3;3<3<2=2>1>0?/@/A.A.A-B,B|C6D6E7E7F7F7F7G8G8H9H9I:I:J;J;J<J<K<K=L=|>A>C=E<F<G;H9J8J7L7M5N4O3P2Q1R/T.T-U+V*W|?F@GAGAGAHBHCICIDJEJFJFJFKGKGLHLHMINJNJO|0Y1Z2[2]2^2^3_3`3b3c3c3d3e3f3h3h3i3j4k4l|2Z4Z6Z7Y:Y<X=X@XAXCWFWGWHXH[G^F_FbFcFeEh|4j6i7i7i8i9i:i<i<i=i>h?h@hAhBhChDhEhFhGh|X3X4X5X7X7W9W;V<U<U>T?TATASCRDQFQFPGOIOJ|UDWDXCZC]B^B`AbAcAe@g?h?j>l>l@lAkBjDiFhF|XKYMYOXQXTXUWXWYV]U^T`ScRdQfOhNiLjJlImGn|YSZT]U^W^X`Za[c^c_d`fbgcheifjhlimjnlplqm',
  '閉:0215181<1?1B1F1I1L1O1S1W1Z1^1b1e1h1l1o1r|23336282:1<1>0A0B0D2D3D6D7D:D<D>DADBDEDG|2=3=3=4=6<7<7<8<9<:<;<<<<<=;>;?;@;A;B;C;|2H3H3G5G6G7G7G8F9F:F;F<F<F=F>F?F@FAFAFBF|V.W/W0X2X3X4X5X7X7X9X:X<X<X>X?XAXAXCXDXE|X/^.c.h-m.m3m8m=mBmGmLmRmWm]mbmgmlmqjtgp|X9Y9Z8[8^8^8_8`7a7c7c7d7e7g7h7h7i7j7l7l7|XCYBZB[B^B^B_B`AaAcAcAdAeAgAhAhAiAjAlAlA|=Q?RAQCQEQFQHPJPLPNPOOROTOUOWOYO[O^O_ObO|QFSISKSNSOSRSTSWSYS]S^SaScSfShSkSmQoOnNl|QPQRPTOUOVMXLYK[J]I^G_FaEbDcBdAf@g>h=i<j',
  '窓:N*N+O+O,O,O-O-O.O.O.O/O/O0O1O1O2O2O3O3O3|646566676768696:6;6<5<5=5>5?5@5A4A4B4C4C|77:7=7@6C6F5I5L4O4S3U3X3]3`3c3f3i3j5h7f9|C<C=C>B?B@AAAAAB@C?D?E>F=F<F<G<H;I:I9J8J|U8V9V;V<V=V?VAVBWCXCZD]D^D_DaDcDcDeCgChC|MELGJJIKGNFODQAS@U@WBVEUGTJTMTOSRRTQWQYP|ULVLVMWMXNXNXOYOYOZPZP[Q[R]R]S^T^T^T^U^V|7c7d7e6f6g6h6h5i5j5k4l4l4m3m3n3o3p3q2q2r|<b>d@gBiDlFmIoKqNqQrTsWtYt^u`uctgthrhpfn|K]K^K^L^L^L_L_M`M`M`NaNaNbObObObObPbPaPa|b^c^c^c^d^d_e_f_f`g`gahahahbibicjcjckckd',
  '否:6181;1>1A1D0F0I0L/O/R/T/X.Z.^.a.c.g.i.l.|N3N4L7K8J:H<F=E?CAAB@D=F<F:H7J6J4L2M0O.O|N<O<O>O?OAOAOCOEOFOGOHOJOKOLONOOOPOROSOT|Y>[>]?^@_AaAbAcBdCfDgEhFiFjGkHlImJnJoKqM|;[<^<^<_<a=b=c=d>f>g>h>i?j?l?l?n@o@q@q@s|<^@^B]F]I]K[O[RZTZXZ[Y^YbYdZe^dbcdchcjbm|@qApDpFpGpIpJpMpOoPoRoToVoXoYo[n^n`nbncn',
  '暮:5575;5=5@4C4F4I4K3N3Q3T3V3Y3]3`2c2e2h2k3|C-D.D.D/E0E0E1E2E3E3E4E5E6F6F7F7F8F9F:F;|Z,Z-Z.Z.Y/Y0Y0Y1X2X3X3X4X4X5X6W7W7W8V8V9|=?>@>A>A?A?B?C?D?E?F?F@G@H@I@J@J@K@LAMAN|?@A@D?F?I?K?N>P>S>U>X=Z=^=_>`A_C^F^G^J]L|@FAFCFEFFFHFIFJELENEOEQESETEUDWDXDZD]D^D|ALBLDLFLFLHKJKJKLKNKOKPKRKTJTJVJXJXJZJ]J|2W5W7W;W>VAVEVHUKUOURTUTXT[T_TcTfTiSlSpT|JNJPIRHTFUFWDXBYA[@^>^<`;a9c7c6d4f3g1h/h|TPUQWRXSYT[U^W_X`YbZc]d^f_h`ibkcldmeofqg|A`BaBbBcCdCeCfChChCiCkDlDlDnDoDqDqErEtEu|CaFaH`J`M`O_R_T_W^Y^]^^`^c^e^g^i^l]n]q[s|DiFiFiHiIhJhKhMhNhOhPhRhShThVhWhXgYg[g]g|ErFrGrIrJqJqLqMqNqOqPqQqSqTqTqVqWqXqYqZq',
  '誤:5,5,6,7-7-7.7.8.8.9/9/:0:1;1;2;2<3<3<3<4|,<-<.<0<1<3<4<5<7<8<9<;;<;=;?;@:A:C:D:F:|/G0G1G2G3G4G5G6G7F7F8F9F;F<F<F=F>F?FAFAF|/R0R2R3R3R4R5R6R7Q7Q9Q:Q;Q<P<P=P>P?P@PAP|.^/_/`0a0b0c0d0e0f1h1h1i1j1k1l1m1n2o2q2q|0`2_3_5_7^9^;^<^>^@^A^B_AaAcAdAfAh@i@k?l|3o3o4o5o6o7o7n8n9n9n:n;n<n<n=n>n?n@mAmAm|R/S0S1S3T3T4T5T6T7T8T9T:T;T<T=U>U?U@UAUA|T1V0X0Z0]/^/a/c/e.g.i.k.l0l2l4k6k7j:i<i=|U@W@X@Y@Z?[?^?^?_?a?b?c?d?e?f?h?h?i?k>l>|L<M@MCMFMIMLONRMTMXL[L_KbKeKhJkKkNjQiThW|FZHZJZMZOZRYTYWYYY]Y_XbXcXfXhXkXmXpXrXuX|UcUcTdTeTfShRhQiPjOkOlNlNmMmLnKoJpJqIqHr|ebfbgchchdiejfkglhlhmhnjnkolplqmqnqorprq',
  '降:,3.30333436382:2<1>1?3>5=7<8<:;<9>8@7A7C|7C8D9F:F;H<J<K=L=N>O>Q>S>T>V=X<Y;Z:[8[7Z|.4.7.:.=.A.D.F.J.M.P.T.W.Y.^.a.d.h.k.m.q|P-P.O/O0O2N3N3M5L6K7J7J8I9H:G;F<F<E=D>B?|R/U/X.]._-b.a1`3^7[9Y<X>UASBQEOFLHJJFKDM|N7O8R9T:U;W<X=Z?]@^A`BbCdEfFhFiHkIlJnJqK|IQJQLQMQOQPQRQTPUPWPXPZO[O^O_OaOcOdOfOhO|KRLSLSLTLTLULVLWLXLXLXLYLZL[L]L^L^L_L_L`|BbEbGbJbKaNaPaS`U`W`Y_]___b^c^f^h^k^m^o^|YHZJZLZOZPZSZUZXZYZ]Z_ZaZcZfZhZjZlZoZqZs',
  '勤:-7.70737476787:7<7>6@6A6D6F6G5J5K5M5O5Q5|7.7.7/70717273737485868788898:8;9<9<9=9>|F,G-G.G/G0F1F2F3F3F5F6F7F7F8E9E:E<E<D=D>|/C0C0D0E1F1F1G1H1I1J2J2K2L2M2N2O3O3P3Q3Q|1D3D5D7C9C;C=C?BABCBEBGAIAKAMCMELFKIJJJL|3O4O6O7O8O:O;O<O=O?O@NANCNDNFNFNHMIMJMLM|=E?F?H?J?L?N?O?Q?T?U?W?X?[?^?_?a?c?e?g?h|3X4X5X7X7X9X:X<X<W>W?WAWAWCVDVFVFVHVIUJU|3b3b5b6b7b8b:a;a<a=a?`@`A`B`D_E_F_G_I^J^|/l0m2m3m4m6l7l8l:l<k<k>j?jAiBiChEhFhGhIg|TCXC]CaBeAiAmAqDpHoLnPmTlXl^jbifhjembo^l|b0b3a7a;`>_A^E^H]L[OZSYVXYV^TaScQgOiLlJo',
  '刻:A,A-A-B.B.B.B/B0B1B1B2B3B3B3B4B5B5B6B7B7|/:1:3:5:7:99;9=9?8A8C8F7G7J7K7N7O7R7T6U7|?;?<?>>?=A<B;C:E9F8G7H7J7J8K:L;M<M>N@OAO|J>JAJBIEHFGHFJELCNBOAQ?S>T<V;X9X7Z6]4^3_|LPLRJTJVHXGZF^D_BaAc?d=f<h:i7k6l4n2o0q.q|GaGaHbIcJcJcKdLeLeMfNgOhOhOiPjPkQkRlRlSm|^8_:_<`=`?`A`B`D`F`G`I`K`M`O`P`R`T`U`W`X|n.o2p6p9p=pApFpIpMpQpTpXp^papepiomnqkohl',
  '遅:H/J0L0O0Q/T/V/X/Z.^.`.c.d.g.i.k/j2i3h6h8|L;M;O;P;R;T;T;V:X:Y:[:^:^:`:b9c9e9f9h9i9|J0K3K6K8J;J>JAJCJFJIIKINHQGTFVFXE[C^BaAc|T@T@T@T@TATAUAUAUAUBVBVBVCVCWCWDWDWEWEWE|e<e=e>e>d?d@d@cAcAcAcBcBcCbCbDbDaEaE`F`F|OIPJQJSITIVIXIYH[H^H_H`HbGcGeGgGhGjFlFmG|ORQSSSTRURWRXRYR[R]Q^Q`QaQcQdQfPgPhPjPkP|K^N^O^Q^T^U]W]Y][[^[_[b[cZeZhZiZkZmZoZqZ|^J^K^M^O^P^R^T^U^W^X^Z^]^^^`^b^c^e^g^h^j|3232434353636374757586869797:7;8;8<9<:<:|-L/L2K4J7J9I<J;L:O8Q7T7V9X;Z<^:_8a7c4e3g|.h2h5h8h<h?hBiFjIkLlOlSmVnYo^p`qcqgqjrmr',
  '破:/=0=1=3=3=5=6=7<8<9<;<<<=<><@<A<A;C;D;F;|7?7A7C7E6F6H5J4K4M3O3P2R1T0U/W.X.Y-[,^*_|3T4T4U5V5W5X5Y5Z5[5]6^6_6`6a6b6c6c7e7f7g|5T7T8T:T<T=T?S@SASCSESFTFUFWFXEZE]D^D_Da|7c7c8c9c:c;c<c<c=c=c>c?c@cAcAcBbCbCbDbEb|M=N@NBNFNHNJNMNOMSMUMXLZK^K`JcIeHhFjElCn|O?P?S>T>W=X=[<^<`<b<d<f;h;j;l;n;o=n?mAlB|],^.^/^2^3^5^7^8^:^<^>^@^A^C^E^G^I^J^L^N|SPVPZO^ObNeMhMiPhTfWdYc^`a^c[fXhUkSlOoLp|SUTWVXXYY[Z^]^^``bbccddffhhiijklllnnpoqq',
  '互:6384;4=4@3B3E3G3J3M3O2R2T2W1Y1]1`0c0e0h1|F6F9F<E@DCBFAJAM?Q>T<X>ZAYEYHXLXOXSWVWZV|FEJFMFPETDWCZB_B_F^I^L]P[TZWZZY^XbXeWiVl|/o3o6o9o<o@oCnFnJnMnQmTmXm[m_mclflilllpm',
  '彼:<0<1<2;3:49586777768593:3;2<1<0</=.>-?,@|=@<A<B<D;F9F8H7J7J6L5M4O3O2Q1R0T.T.U-W+X|7M8O8P8R8T8V8X8Y8[8^8_8b8c8e8g8h8k8l8n8p|I@JBJEIGIJILIOIQHTHVGXG[F^FaEcDfChBjAl@n|JALAO@P@S?U>X>Y=]=_=a<c<f<h<k<l<n=l@kAjC|X.Y0Z2Z3Z5Z7Z8Z:Z<Z=Z?ZAZBZDZFZGZIZJZLZM|POTOWO[N_McLfLgOeScVaX_]]_YbWeTgRiOlKmIo|OWRXTXUZW]X^Z_[`^b_cadcfdgfhhiikklllnnqo',
  '恥:*6,7.7/61636567585:5<4>4@4A4C3E3F3I3J3L3|383;3<3>3A3B3D3F3H3J3L3N3P3R3T3V3X3Z3]3_|4C5C6B7B7B8B9B:B;B<A<A=A>A?A@AAAAAAABACA|4O5O6O7O7O8O9O:O;O<N<N<N=N>N?N@NANANBMCM|+c,c.c/c0b1a3`3`5_6^7^8^:];[<[=Z>Y@YAXBX|C7D9D<D@DBDFDHDKDODQDTDXDZD^DbDdDhDkDmDq|LNLOLPLQLRLSLTKUKVKWKXKYKZK[J]J^J_J`JaJb|QHRKSNTQUTVVXYY][_^aacceffhglhohqgseqco`|[H[H[I]I]J]J^J^J^K^K^L^L_M_M`MaMaMaMbLbK|kFlFlGlGlHmHmInInJoJoJoKpLpLpMqNqNqOqOqO',
  '払:.A/B1B3B4B5A7A8A:A<A<A>@@@A@B?D?F?G>I>J>|>.@2@6@:@=@A@E@I@M@P@T@X@]@`@d@h?l>p<n9l|._/`1_3^3]5[7Z7Y9X:W<V=U>T@SARBQDPEOFNHM|_7_<^A[EYIXMVQTUSYQ^OcMgNjShWh[f`decibma|hThTiVjWkXlYlZl]m^n_o`obpcqdqeqgqhrirjrl',
  '舞:A+A,A.A.@/?0>1=3<3<4;5:6978778796:5;4<3<|>3A3B3E3G3I3K3N3O3R2T2V2X2[1^1`1c1d0g0i1|.A2A5A9A<A@ACAG@J@N@Q?T?X?]>`>c>h>k=n=q>|?7?8@9@:@;@<@=@>@?A@AAABACADAFAFAGAHAIAJ|J6J7K8K9K:K;K<K=K>K?KAKAKBKCKEKFKFKGKIKJ|U4V5V7V7V8V:V;V<V=V>U?UAUAUBUCUEUFUFUHUI|a3b5b6b7b8a9a:a<a<a=a?`@`A`B`C`D_F_F_G_H|3K6L8K<K>KAKEJGJJJMJPJSJVJYJ]J`IcIfIiIlI|<P<R<S<T<T;U:V9W9X8X7Y7Z6[5]4^3^3_2`2a1b|>TATDSGRJRJTIWGYF^D`BcAd>g<i:k7m5o3q0r.t|9]:]:]:^;^;^<^<^<^<_<_<_=`=`>`>a>a>b?b?b|UTWTXTXTYT[T]T^T^T`TaSbScSdSeSfSgRhRiRjR|TSTTTTUTUUUVUWUXUXUXUYUZU[U]U^U^U^U_U`Ua|JcMcOcPcScTbWbXbZb^a_aaacaeah`i`k`m`o`qa|_K`N`O`R`T`V`X`Z`^`_`b`d`f`h`j`l`n`q`s`u',
  '頼:/707273757677797;7<7=7?7A6A6C6E6F6G6I5J6|/C/D0E0E0F0F0G0H1I1J1J1K1L1M2N2N2O2O2P2Q|1D3D4D7C8C;C<B>BABBBDAFAHAJAKCJEJGJIJJIM|3O4O5O7O7O9O:O<O<O>O?OAOAOCNDNFNGNHNJNJN|<,=/=3=7=;=>=B=F=J=M=Q=T=X=]=a=d=h=l=p=s|<O<Q<S;T:U9W8X7Y7[6]5^3_3`2b0c/c.e-f,g*h|@UAUAUBVBVCWDWDXEXFXFYFYGZGZH[H]I^J^J^J_|O1P1R1T1U1X1Y1[1^0_0a0c0e0g/h/j/l/m/p/q/|^3^4^4^5^6^6^7^7^7^8]8]9]9[:[;[;Z<Z<Z<Y<|R>T@TBTDTFTGTJTKTMTOTQTSTUTWTXTZT^T_TaTc|T?W?Z?^>a>d>g=j=l@lClFlIlLlOlRlUlXl[l_lb|TJUJWJXJXJZJ[J]J^J_JaIbIcIdIeIfIhIhIiIkI|TTUTWTXTXTZT[T]T^T_T`TbTcTdTeTfThShSiSkS|TaUaWaXaXaZa[a]`^`_```b`c`c`e`f`h`h_i_k_|YdXeXfXgXhWhVhViUjTkTlTlSlRmQnPnPoOpOpNq|gghhhhhhihiijjkjkkllllllmmmmnnnooooppqpq',
  '戻:5/70:0=0@/B/F/H/J.M.P.S.U.X.[.^.a-c-g-i-|9<<<><A<D<F;J;L:O:R:T9X9Z8^8a8c9c<c?cAbE|=I?IAHCHFHGHIGKGMGOGQFTFUFXFYF]F^FaFcFeF|;<<@<B<F<H<K;N:Q:T9W8Y7^7`5c4e3h1j/l-o+q|>XAYCYEXGXJXKXNXPXSXTWWWYW]V^VaVcVeUhUjV|QLRORRQTQXPZO^O`McKeJhHiFlDmAo?q<q:s7t5u|SXTYU[V^X_XaZb[c^e_g`hbickelgmhnipkqlqor',
  '抱:.@.@0@2@3@4@6?7?8?:?;><>>>?=A=B=C=E<F<G<|<->0>4>8><>@>D>H>L>P>T>X>]>a>d>h>l=q;q8o|.Z/[0[2Z3Y3X5X6W7V8V9U:T;T<S=R>Q?PAOAOBN|T-T.T0S2S3R4Q6P7P8O:O;N<M=L?K@JAJBIDHEFF|P=T=W=[<_<c<f;i:m:p<p@oCoGnJmNlQlTkXhZeX|KJMJOJPJRJTJVIXIYH[H^H_I_J_L^N^O^Q^S]T]V|JXLXMXNXOXPXQXRXTXTXUXVWXWXWYWZW]W^W^V_V|LXM]M`McMgMjMmOpRqUrXr]r`rcrhrkqmqpnqkqh',
  '緒:;.;0;2:3958677796:5<4=3>3@2A2B3C5D7E7F9F|C7C;A=??=A<D:F8I7K4M3O1R.T1T4T7S:R<R@QBP|@KAKALALAMBMBNCOCOCODODPEQEQERFSFSFTFTFT|:T;V;X;Y;[;];^;`;b;c;e;g;h;j;l;m;o;q;r;t|3^3^3_3a3b3c3c2d2e1f1g0h0h/i/j.k.l.l.m-n|A]A^A^B^B_C`C`CaDbDcDcEcEdEeEfFfFgFhFhFh|M:N;O;P;Q;S;T;U:V:X:X:Y:[:]9^9_9a9b9c9d9|X.Y.Y0Y1Y3Y4Y5Y7Y7Y9Y;Y<Y=Y>Y@YAYBYDYEYF|FIIJJJMIOIRITHWHYG[G^FaFcFfFhFkFmEoEqEtF|l3l6j8h;g=e@cBbE`G^I[KYNXOURTTQVOXMYJ]H^|TTTUTWTXTZT[T^T_TaTcTcTeTgThTjTkTlTnTpTq|UTXTZT^T`ScSeShShTiWiYi]i_ibidigiiiliniq|UaWaXaXaYaZa[a]a^a^a_a`abacac`d`e`f`g`h`|VnWnXnXnYnZn[n]n^n^n`nanbncncndnenfngnhn',
  '逃:O3P6P8P;P=P@PCPFPHPJPMPOOROTNWMYL]J^IaGc|C=C>D>D>E?F?F@F@FAGAGAHAHAHBICICJDJDJEJE|ATBTCTDTETFSFSFRGQHQHPIOJOJOJNKNLMMLMLNK|]0^3^7^;^>^A^E^H^L^O^S^V^Y^^a`e`h`l_n^oY|i7i8i8h9h9h:g:g;f;e<e<d<d<c=c=c>b>a>a?`?|aHaIbIcJcJcJdKdLeLfMfNgOgOhOhPhQiRiSiSjT|151526363637474757576778787979899:9::;:<|,O.O1N3M6K8J:L9O8Q7T7V9X;Z<];_9a7b4c2e0g|.h1h4g7g;h?hBhFiIjLkOlSlVmYn^oapdqhqlqoq',
  '御:717263535445353637271809/9.:.;-<,<+<*=)=|7A7B6D6E5F4G4H3I3J2K1L0N0O/O.P.R-S,T+T*U|4J5L5O5P5R5T5V5X5Z5]5^5a5c5e5g5h5k5l5n5q|F-F.F/F1F2E3D4D5C6B7B8A9A:@;?<?=>>=?<@<A|E8F8F8G8H7I7J7J7K7L7M7N7O7O7P6Q6R6S6T6T6|=F?FAFAFCFEEFEGEIDJDKDMCNCOBQBSBTAUAWAXA|K9L;L<L?LALBLDLFLHLJLKLNLOLQLSLULWLXLZL]|MNNNNNOMOMPMPMQMRMSMSMTLTLTLULVLWLWLXLXL|@OAPAQARASATATAUAVAWAXAYAZA[A]A^A^A_A`Ab|>c@cAcBcDbEaF`H`I_J^K^M^N]O[Q[RZTYTYVXXX|^8a8d8h7k7n6q6s8s<s?sBrFrIqLqOqSpUnXlYiW|^9`<`?`A`E`H`J`N`P`T`W`Y`^```c`f`i`l`o`r',
  '吹:-<.<.>.?.@.A.B.D.E.F.G.I.J.K/L/M/O/O/Q/R|.<0<3<4;6;8:::<:>9@:A<A=A@@A@C?F?G?J>K>N|0P1P2P3O3O4O5O6O7O7O8O9O:O;O<O<O=N>N?N?N|R.R0R2Q3P5P7O8O:O<N<M>L@KAJCJDIFHGGIFJFK|P?R?T?U>X>Y>[=^=`<b<d<f<h<j<j=i?hAgBfDdE|RJRLROQQPTOUOXNZL]K_JaIcGeFgDhBjAl>m<n:p|QSSTTVVXWYX[Z^]_^a_baccedgehgjhljllnmopq',
  '到:.3042434537393;3<3>3@3A3C2E2G2I2J2L2N2O2|=6=8<::<8>7@5A3C2F2G4G7F9F<F>EADCCFCHBJA|F;G;H<H<I=J=J>J?J@KALALAMBMCNDNENFOFOGOH|1U3V4V6V7V8U:U<U<U>T@TATBTDTFTGTHTJSKSLS|?H@J@J@L@N@O@P@R@T@T@V@X@Y@Z@]@^@_@a@c@d|.i/j1j3i4h7h8h:g<f=f?eAdBcDcFcGbIaKaM`O_|X:Y;Y<Y>Y@YAYCYEYFYGYIYJYLYNYOYQYSYTYVYW|i/k3k6k:k>kBkFkJkNkQkUkYk^kbkfkikmiqfocl',
  '髪:8/90929394959797989:9;9<9=9?9@9A9B9C9E9F|:1;1<1=0>0?0@0A0B0C/D/F/F/G/H.I.J.K.L.M.|;8<8<8=8>8?7@7A7A7B7C7D7E7F7F7G7H7I7J7J7|;@<@<?=?>???@?A?A?B>C>D>E>F>G>H>I=J=J=K=|.G0G2G3G5G7G9F;F<F>FAFBFDFFEGEJEKEMEOEPE|<H;J:K8M7N6O5P5R7R8Q:Q<P=P?OAOCOENFNHMJM|GIGIHJHJHJIJIJJJJKJKJKJLKLKLKMLMLNLNMOMO|h-h.g.f/e/d0c1c1a2`2_3^3^3]3Z4Y4X4X5W5V6|j7j8i9h:g;f<d<c=b=a>`?^?^@[@ZAXAXAVAUBTB|mDlFlFjFiGhHgIeIdJcJbJ`K_K^L[LZMXMXNVNTO|4X7Y:Y<X@XBXFXHWKWOVQVTVWUZU^UaTcTgTjTlU|LSLTKVJXJZH]G^F`EbDcBeAg?h>i<k;l9m7n5o3q|J_L_O^S^U^X][]Z`XcWdTgRhOkMlJnHpEqBr@s<u|FcHdJeKfMhOhQiSjTkVlXmZn]o^paqcqdrfshtjt',
  '疲:Q.R.R/R/R0R1R2R2R3R3R3R4R5R5R6R7R7R7R8R9|8;;<><A;D;F;I:L:O:R9T9W9Z8^8a8c8f7i7l7o8|;<<?<A<E<G<J<M;P;S;V:X9]8_7b7e5h3i2l/n.p|.A.A.B.B/C/C0D0D1E1E1F2F2F3G3G3H3I3I3J4J|*Y+Z,Z-Y.Y.X/X0X0X1W2W3V3V4U5U5T6T7T7T8S|GGHJHKGNGPGRGTFWFXF[F^E`DcCeBgAh@k>l=n<p|IIJIMHOHQHSGTGWFXF[F^F`FbFdFfFhFiGhIgJeL|V>W?WAWAWBWDWEWFWGWIWJWKWLWMWOWOWQWRWTWT|KWOWSVVUYT^TbTdTcX`[^^[aXdVgThPkNlJoGqEr|M]O^P_R`TbUcWdXeZg]h^i`jbkdlfmhnipkqlqor',
  '歳:N)O*O+O,O-O.O/O0O1O2O3O3O4O6O7O7O8O9O:O;|P3Q3R3S3T2T2U2V2W2X1X1Y1Z1[1]1^1^0_0`0a1|=1=1>2>3>3>3>4?5?6?7?7?7?8?9?:?;?<?<?<?=|6>8>;>>>A>C=F=I<K<O<Q<T<W;Y;];`:c:f:h:k:|5K6N6O6R6T5W5Y4]4_3a3c3f2h1j1l/o.q.s,u*v|3J6J8J;J=J@JBJEIGIJILHOHQGTGWGYF]F_FbFdF|<T>T?TATATBTDTETFTGTHTJTJTLSMSOSOSPRRRSS|GVHXIYI[I^I_IaIcIdIfIgIhIjIlImHoGpFoEnCl|@^@_?`?a?b>c>c=d=e<f<g<h;h;i:j9j9k8l7l7m|O[O]O^O^P^P_P_Q`QaRaRbRcScScSdSeTeTfTgTh|T@UBVFVJWMXQXTZX[[^__cafcielhnkqmsqtqqqm|hOhRhTgVfXeZc]c_ba`c_e^g]hZjXlWmUoTqRqPs|gAgAhAhAhBiBiCjCjDkDkElElFlFlFmFmGnHnHnI',
  '偶:;.;0:39486777:6<5=4?3A3B2D1F0G.I.J-L+N*O|5A7C7F7H7J7N7P7S7U7X7Z7^7`7c7f7h7k7m7p7r|F2F3G3H5H6H7H8I:I;I<J=J?J@JAJBJDJEJFKGKI|G3J3M2P1T1V0Y0]0`/c/f/i/l1k4k7j:j<i@hChF|J<K<M<O<P<R<T<U;W;X;Z;];^:`:b:c:e:g9h9j9|LFNFOFPFRFSFTFVFWFXEZE[E^E_EaEbDcDeDfDhD|AOCQCSDTDVDXDZE]E^E`EbEcFfFhFiFkFlFnFpFr|DRHRMQQPUPZO_OcOhOlNqOqSqWq]paoenimnkqhm|W2X4X7X9X<X>XAXCXFXGXJXLXOXQXTXVXXX[X^Xa|McNdOdPdRcScTcUcVbXbXaZa[`^`^___a^b^c^d^|bWbXcXcXcYdYdZe[e[f]f^g^g^g_h`hahbhbhchc',
  '偉:?-?.>1=3<4<7:89:8<7>7@5A4C3E2F0H/J.K-M+O|8@9A9D9F9J9L9O9Q9T9V9X9[9^9b9d9g9i9l9n9q|X+X,X-X.X/X0X1W2W3W3W5W6V7V7V8V9U:U<U<T=|L4O4P4R4T4V3X3Y3[3^3`3b3c3f2h3h4h6h7g9g;|D?F@I?K?M?O>R>T>W=Y=]=_<b<d<g<i<l<n<q<s<|KFLFLFLGMHMIMJMJMJNKNLNMNNNNNONONPOQOQOR|MFOFQFSFUFWFYF[E^E`EbDdDfDhCjDkFjGiIiKhM|OPQPRPTOTOVOXOXOZO]O^O_OaObOcOeNfNhNhNjN|HZJZKZNZOYQYTYUXWXXX[X^X_XbXcWeWhWiVkVmW|M[M[M]M]M^M^M^M_M`M`MaMaMbMcMcMcMdMdMeMf|CgFhHhJgMgOfRfTeWeYe]d_dbddcgciclcncqcsc|]Q^S^T^V^X^Y^[^^^`^b^c^e^g^h^j^l^n^p^q^s',
  '頂:*9,:.:/:1:3949697999;8<8>8@8A8B7D7F7G7I7|<;<=<A<D<G<J<M<P<T<W<Y<^<a<d<g<j<m:o7m6k|K2M2O3Q2T2U2W1Y1[1^1`0b0d0f0h/j/l/n/p/r/|]3]4]4]5[6[6[7Z7Z7Y8Y8X9X9X:X;X;W<W<V<V<|O>O@OAODOFOGOJOKOMOOOQOTOUOWOYO[O^O`ObOc|P?T?W>Z>^=b=f<i<l<m@mCmFmJmNmQmTmXm[m_mc|PJRJTJTIVIXIYIZI]I^H_HaHcHdHeGgGhGiGkGlG|QTRTTTUTVTXTYTZT]T^T_SaScScSeSgShSiSkRlR|QaRaTaUaV`X`Y`Z`]`^`_`a_c_d_e_g_h_i_k_l_|WeWfVhVhUhTiTjSkRlRlQlPmOnOoNoMpLqKqJqJr|deefffgghhhhihjijjkkllllmlmmnnoopppqqqqr',
].join('\n')

// Each point is two characters from STROKE_ALPHA (x then y, 0 to 90), scaled back to the 109 unit grid.
export const STROKES: Record<string, number[][][]> = (() => {
  const m: Record<string, number[][][]> = {}
  for (const line of STROKE_DATA.split('\n')) {
    const c = line.slice(0, 1)
    m[c] = line.slice(2).split('|').map((st) => {
      const pts: number[][] = []
      for (let i = 0; i + 1 < st.length; i += 2) pts.push([(STROKE_ALPHA.indexOf(st[i]) * 109) / 90, (STROKE_ALPHA.indexOf(st[i + 1]) * 109) / 90])
      return pts
    })
  }
  return m
})()

// Kanji: JLPT N5 to N3. char|on|kun|meanings|example word|reading|romaji|example meaning|level
// From KANJIDIC (EDRDG, CC BY-SA 4.0) through the kanji-data project. Example words come from the vocabulary lists below.
export const KANJI_SPEC = [
  '日|にち, じつ|ひ, び, か|Day, Sun, Japan|明日|あした|ashita|tomorrow|n5',
  '一|いち, いつ|ひと, ひと(つ)|One|一|いち|ichi|one|n5',
  '国|こく|くに|Country|国|くに|kuni|country|n5',
  '人|じん, にん|ひと, り, と|Person|人|ひと|hito|man|n5',
  '年|ねん|とし|Year, Counter For Years|年|とし|toshi|year|n5',
  '大|だい, たい|おお, おお(きい), おお(いに)|Large, Big|大人|おとな|otona|adult|n5',
  '十|じゅう, じっ, じゅっ|とお, と|Ten|十|じゅう|juu|ten|n5',
  '二|に, じ|ふた, ふた(つ), ふたたび|Two|二|に|ni|two|n5',
  '本|ほん|もと|Book, Present, Main|本|ほん|hon|book|n5',
  '中|ちゅう|なか, うち, あた(る)|In, Inside, Middle|中|なか|naka|inside|n5',
  '長|ちょう|なが(い), おさ|Long, Leader, Superior|長い|ながい|nagai|long|n5',
  '出|しゅつ, すい|で(る), で, だ(す)|Exit, Leave, Go Out|出口|でぐち|deguchi|an exit|n5',
  '三|さん, ぞう|み, み(つ), みっ(つ)|Three|三|さん|san|three|n5',
  '時|じ|とき, どき|Time, Hour|時間|じかん|jikan|time|n5',
  '行|こう, ぎょう, あん|い(く), ゆ(く), ゆ(き)|Going, Journey, Carry Out|銀行|ぎんこう|ginkou|bank|n5',
  '見|けん|み(る), み(える), み(せる)|See, Hopes, Chances|見る|みる|miru|to see|n5',
  '月|げつ, がつ|つき|Month, Moon|一月|ひとつき|hitotsuki|one month|n5',
  '後|ご, こう|のち, うし(ろ), うしろ|Behind, Back, Later|後|あと|ato|afterwards (later)|n5',
  '前|ぜん|まえ, まえ|In Front, Before|前|まえ|mae|before|n5',
  '生|せい, しょう|い(きる), い(かす), い(ける)|Life, Genuine, Birth|学生|がくせい|gakusei|student|n5',
  '五|ご|いつ, いつ(つ)|Five|五|ご|go|five|n5',
  '間|かん, けん|あいだ, ま, あい|Interval, Space|時間|じかん|jikan|time|n5',
  '上|じょう, しょう, しゃん|うえ, うえ, うわ|Above, Up|上|うえ|ue|above (up|n5',
  '東|とう|ひがし|East|東|ひがし|higashi|east|n5',
  '四|し|よ, よ(つ), よっ(つ)|Four|四|し|shi|four|n5',
  '今|こん, きん|いま|Now|今|いま|ima|now|n5',
  '金|きん, こん, ごん|かね, かな, がね|Gold|お金|おかね|okane|money|n5',
  '九|きゅう, く|ここの, ここの(つ)|Nine|九|きゅう|kyuu|nine|n5',
  '入|にゅう, じゅ|い(る), い(る), い(り)|Enter, Insert|入口|いりぐち|iriguchi|entrance|n5',
  '学|がく|まな(ぶ)|Study, Learning, Science|学生|がくせい|gakusei|student|n5',
  '高|こう|たか(い), たか, だか|Tall, High, Expensive|高い|たかい|takai|tall|n5',
  '円|えん|まる(い), まる, まど|Circle, Yen, Round|丸い; 円い|まるい|marui|round|n5',
  '子|し, す, つ|こ, こ, ね|Child, Sign Of The Rat, 11pm-1am|椅子|いす|isu|chair|n5',
  '外|がい, げ|そと, ほか, はず(す)|Outside|外|ほか|hoka|other|n5',
  '八|はち|や, や(つ), やっ(つ)|Eight|八|はち|hachi|eight|n5',
  '六|ろく, りく|む, む(つ), むっ(つ)|Six|六|ろく|roku|six|n5',
  '下|か, げ|した, しも, もと|Below, Down, Descend|下|した|shita|under|n5',
  '来|らい, たい|く(る), きた(る), きた(す)|Come, Due, Next|来る|くる|kuru|to come|n5',
  '気|き, け|いき|Spirit, Mind, Air|天気|てんき|tenki|weather|n5',
  '小|しょう|ちい(さい), こ, お|Little, Small|小さい|ちいさい|chiisai|small|n5',
  '七|しち|なな, なな(つ), なの|Seven|七|しち|shichi|seven|n5',
  '山|さん, せん|やま|Mountain|山|やま|yama|mountain|n5',
  '話|わ|はな(す), はなし|Tale, Talk|話|はなし|hanashi|talk (chat)|n5',
  '女|じょ, にょ, にょう|おんな, め|Woman, Female|女|おんな|onna|woman|n5',
  '北|ほく|きた|North|北|きた|kita|north|n5',
  '午|ご|うま|Noon, Sign Of The Horse, 11am-1pm|午前|ごぜん|gozen|morning|n5',
  '百|ひゃく, びゃく|もも|Hundred|百|ひゃく|hyaku|hundred|n5',
  '書|しょ|か(く), が(き), がき|Write|書く|かく|kaku|to write|n5',
  '先|せん|さき, ま(ず)|Before, Ahead, Previous|先|さき|saki|future|n5',
  '名|めい, みょう|な, な|Name, Noted, Distinguished|名前|なまえ|namae|name|n5',
  '川|せん|かわ|Stream, River|川; 河|かわ|kawa|river|n5',
  '千|せん|ち|Thousand|千|せん|sen|thousand|n5',
  '水|すい|みず, みず|Water|水|みず|mizu|water|n5',
  '半|はん|なか(ば)|Half, Middle, Odd Number|半|はん|han|half (e.g.|n5',
  '男|だん, なん|おとこ, お|Male|男|おとこ|otoko|man|n5',
  '西|せい, さい, す|にし|West, Spain|西|にし|nishi|west|n5',
  '電|でん||Electricity|電話|でんわ|denwa|a telephone|n5',
  '校|こう, きょう||Exam, School, Printing|学校|がっこう|gakkou|a school|n5',
  '語|ご|かた(る), かた(らう)|Word, Speech, Language|英語|えいご|eigo|English (language)|n5',
  '土|ど, と|つち|Soil, Earth, Ground|土曜日|どようび|doyoubi|Saturday|n5',
  '木|ぼく, もく|き, こ|Tree, Wood|木|き|ki|tree|n5',
  '聞|ぶん, もん|き(く), き(こえる)|Hear, Ask, Listen|新聞|しんぶん|shinbun|newspaper|n5',
  '食|しょく, じき|く(う), く(らう), た(べる)|Eat, Food|食堂|しょくどう|shokudou|cafeteria|n5',
  '車|しゃ|くるま|Car|車|くるま|kuruma|car|n5',
  '何|か|なに, なん, なに|What|何か|なにか|nanika|something|n5',
  '南|なん, な|みなみ|South|南|みなみ|minami|South|n5',
  '万|まん, ばん|よろず|Ten Thousand, 10,000|万|まん|man|ten thousand|n5',
  '毎|まい|ごと, ごと(に)|Every|毎日|まいにち|mainichi|every day|n5',
  '白|はく, びゃく|しろ, しら, しろ(い)|White|白|しろ|shiro|white|n5',
  '天|てん|あまつ, あめ, あま|Heavens, Sky, Imperial|天気|てんき|tenki|weather|n5',
  '母|ぼ|はは, も|Mother|母|はは|haha|(my) mother|n5',
  '火|か|ひ, び, ほ|Fire|火曜日|かようび|kayoubi|Tuesday|n5',
  '右|う, ゆう|みぎ|Right|右|みぎ|migi|right hand side|n5',
  '読|どく, とく, とう|よ(む), よ(み)|Read|読む|よむ|yomu|to read|n5',
  '友|ゆう|とも|Friend|友達|ともだち|tomodachi|friend|n5',
  '左|さ, しゃ|ひだり|Left|左|ひだり|hidari|left hand side|n5',
  '休|きゅう|やす(む), やす(まる), やす(める)|Rest, Day Off, Retire|休み|やすみ|yasumi|holiday|n5',
  '父|ふ|ちち|Father|父|ちち|chichi|(my) father|n5',
  '雨|う|あめ, あま, さめ|Rain|雨|あめ|ame|rain|n5',
  '会|かい, え|あ(う), あ(わせる), あつ(まる)|Meeting, Meet, Party|会う|あう|au|to meet|n4',
  '同|どう|おな(じ)|Same, Agree, Equal|同じ|おなじ|onaji|same|n4',
  '事|じ, ず|こと, つか(う), つか(える)|Matter, Thing, Fact|仕事|しごと|shigoto|work|n4',
  '自|じ, し|みずか(ら), おの(ずから), おの(ずと)|Oneself|自分|じぶん|jibun|myself|n4',
  '社|しゃ|やしろ|Company, Firm, Office|会社|かいしゃ|kaisha|company|n4',
  '発|はつ, ほつ|た(つ), あば(く), おこ(る)|Departure, Discharge, Publish|出発|しゅっぱつする|shuppatsusuru|departure|n4',
  '者|しゃ|もの|Someone, Person|医者|いしゃ|isha|doctor|n4',
  '地|ち, じ||Ground, Earth|地図|ちず|chizu|a map|n4',
  '業|ぎょう, ごう|わざ|Business, Vocation, Arts|授業|じゅぎょう|jugyou|a class (of school)|n4',
  '方|ほう|かた, かた, がた|Direction, Person, Alternative|方|かた|kata|-- honorific form for 人 (ひと) --|n4',
  '新|しん|あたら(しい), あら(た), あら|New|新聞|しんぶん|shinbun|newspaper|n4',
  '場|じょう, ちょう|ば|Location, Place|工場|こうじょう|koujou|factory|n4',
  '員|いん||Employee, Member, Number|店員|てんいん|tenin|clerk|n4',
  '立|りつ, りゅう, りっとる|た(つ), た(つ), た(ち)|Stand Up, Rise, Set Up|立つ|たつ|tatsu|to stand up|n4',
  '開|かい|ひら(く), ひら(き), びら(き)|Open, Unfold, Unseal|開く|あく|aku|to open|n4',
  '手|しゅ, ず|て, て, て|Hand|手|て|te|hand|n4',
  '力|りょく, りき, りい|ちから|Power, Strength, Strong|力|ちから|chikara|strength|n4',
  '問|もん|と(う), と(い), とん|Question, Ask, Problem|問題|もんだい|mondai|a problem|n4',
  '代|だい, たい|か(わる), かわ(る), かわ(り)|Substitute, Change, Convert|時代|じだい|jidai|age|n4',
  '明|めい, みょう, みん|あ(かり), あか(るい), あか(るむ)|Bright, Light|明日|あした|ashita|tomorrow|n4',
  '動|どう|うご(く), うご(かす)|Move, Motion, Change|動物|どうぶつ|doubutsu|animal|n4',
  '京|きょう, けい, きん|みやこ|Capital, 10**16|上京|じょうきょう|joukyou|proceeding to the capital (Tokyo)|n4',
  '目|もく, ぼく|め, め, ま|Eye, Class, Look|目|め|me|eye(s)|n4',
  '通|つう, つ|とお(る), とお(り), とお(り)|Traffic, Pass Through, Avenue|普通|ふつう|futsuu|common|n4',
  '言|げん, ごん|い(う), こと|Say, Word|言う|いう|iu|to say|n4',
  '理|り|ことわり|Logic, Arrangement, Reason|料理|りょうり|ryouri|cooking|n4',
  '体|たい, てい|からだ, かたち|Body, Substance, Object|体|からだ|karada|body|n4',
  '田|でん|た|Rice Field, Rice Paddy|田舎|いなか|inaka|rural|n4',
  '主|しゅ, す, しゅう|ぬし, おも, あるじ|Lord, Chief, Master|ご主人|ごしゅじん|goshujin|(your|n4',
  '題|だい||Topic, Subject|宿題|しゅくだい|shukudai|homework|n4',
  '意|い||Idea, Mind, Heart|意味|いみ|imi|meaning|n4',
  '不|ふ, ぶ||Negative, Non-, Bad|不便|ふべん|fuben|inconvenience|n4',
  '作|さく, さ|つく(る), つく(り), づく(り)|Make, Production, Prepare|作文|さくぶん|sakubun|essay|n4',
  '用|よう|もち(いる)|Utilize, Business, Service|用|よう|you|errand|n4',
  '度|ど, と, たく|たび, た(い)|Degrees, Occurrence, Time|丁度|ちょうど|choudo|just|n4',
  '強|きょう, ごう|つよ(い), つよ(まる), つよ(める)|Strong|強い|つよい|tsuyoi|strong|n4',
  '公|こう, く|おおやけ|Public, Prince, Official|公園|こうえん|kouen|a park|n4',
  '持|じ|も(つ), も(ち), も(てる)|Hold, Have|持つ|もつ|motsu|to hold|n4',
  '野|や, しょ|の, の|Plains, Field, Rustic|野菜|やさい|yasai|vegetable|n4',
  '以|い|もっ(て)|By Means Of, Because, In View Of|以下|いか|ika|less than|n4',
  '思|し|おも(う), おもえら(く), おぼ(す)|Think|思う|おもう|omou|to think|n4',
  '家|か, け|いえ, や, うち|House, Home, Family|家|いえ|ie|house|n4',
  '世|せい, せ, そう|よ|Generation, World, Society|世界|せかい|sekai|world|n4',
  '多|た|おお(い), まさ(に), まさ(る)|Many, Frequent, Much|多い|おおい|ooi|many|n4',
  '正|せい, しょう|ただ(しい), ただ(す), まさ|Correct, Justice, Righteous|正月|しょうがつ|shougatsu|New Year|n4',
  '安|あん|やす(い), やす(まる), やす|Relax, Cheap, Low|安い|やすい|yasui|inexpensive|n4',
  '院|いん||Inst., Institution, Temple|病院|びょういん|byouin|hospital|n4',
  '心|しん|こころ, ごころ|Heart, Mind, Spirit|心|こころ|kokoro|heart|n4',
  '界|かい||World, Boundary|世界|せかい|sekai|world|n4',
  '教|きょう|おし(える), おそ(わる)|Teach, Faith, Doctrine|教室|きょうしつ|kyoushitsu|classroom|n4',
  '文|ぶん, もん|ふみ, あや|Sentence, Literature, Style|文章|ぶんしょう|bunshou|sentence|n4',
  '元|げん, がん|もと|Beginning, Former Time, Origin|元気|げんき|genki|health(y)|n4',
  '重|じゅう, ちょう|え, おも(い), おも(り)|Heavy, Important, Esteem|重い|おもい|omoi|heavy|n4',
  '近|きん, こん|ちか(い)|Near, Early, Akin|近い|ちかい|chikai|near|n4',
  '考|こう|かんが(える), かんが(え)|Consider, Think Over|考える|かんがえる|kangaeru|to think (about)|n4',
  '画|が, かく, え|えが(く), かく(する), かぎ(る)|Brush-stroke, Picture|映画|えいが|eiga|movie|n4',
  '海|かい|うみ|Sea, Ocean|海|うみ|umi|sea|n4',
  '売|ばい|う(る), う(れる)|Sell|売る|うる|uru|to sell (v.t.)|n4',
  '知|ち|し(る), し(らせる)|Know, Wisdom|知る|しる|shiru|to know|n4',
  '道|どう, とう|みち, いう|Road-way, Street, District|道|みち|michi|road|n4',
  '集|しゅう|あつ(まる), あつ(める), つど(う)|Gather, Meet, Congregate|集まる|あつまる|atsumaru|to gather (v.i.)|n4',
  '別|べつ|わか(れる), わ(ける)|Separate, Branch Off, Diverge|別|べつ|betsu|distinction|n4',
  '物|ぶつ, もつ|もの, もの|Thing, Object, Matter|物|もの|mono|thing (concrete object)|n4',
  '使|し|つか(う), つか(い), つか(い)|Use, Send On A Mission, Order|使う|つかう|tsukau|to use|n4',
  '品|ひん, ほん|しな|Goods, Refinement, Dignity|品物|しなもの|shinamono|goods|n4',
  '計|けい|はか(る), はか(らう)|Plot, Plan, Scheme|時計|とけい|tokei|a watch|n4',
  '死|し|し(ぬ), し(に)|Death, Die|死ぬ|しぬ|shinu|to die|n4',
  '特|とく||Special|特別|とくべつ|tokubetsu|special|n4',
  '私|し|わたくし, わたし|Private, I, Me|私|わたし|watashi|I|n4',
  '始|し|はじ(める), はじ(める), はじ(まる)|Commence, Begin|始まる|はじまる|hajimaru|(something) begins|n4',
  '朝|ちょう|あさ|Morning, Dynasty, Regime|朝|あさ|asa|morning|n4',
  '運|うん|はこ(ぶ)|Carry, Luck, Destiny|運転|うんてんする|untensuru|driving|n4',
  '終|しゅう|お(わる), お(わる), おわ(る)|End, Finish|終る|おわる|owaru|to finish|n4',
  '台|だい, たい|うてな, われ, つかさ|Pedestal, A Stand, Counter For Machines And Vehicles|台所|だいどころ|daidokoro|kitchen|n4',
  '広|こう|ひろ(い), ひろ(まる), ひろ(める)|Wide, Broad, Spacious|背広|せびろ|sebiro|men\'s suit|n4',
  '住|じゅう, ぢゅう, ちゅう|す(む), す(まう), ず(まい)|Dwell, Reside, Live|住む|すむ|sumu|to reside|n4',
  '真|しん|ま, ま, まこと|True, Reality, Buddhist Sect|写真|しゃしん|shashin|a picture|n4',
  '有|ゆう, う|あ(る)|Possess, Have, Exist|有名|ゆうめい|yuumei|famous|n4',
  '口|こう, く|くち|Mouth|口|くち|kuchi|job opening|n4',
  '少|しょう|すく(ない), すこ(し)|Few, Little|少し|すこし|sukoshi|little|n4',
  '町|ちょう|まち|Town, Village, Block|町|まち|machi|town|n4',
  '料|りょう||Fee, Materials|料理|りょうり|ryouri|cooking|n4',
  '工|こう, く, ぐ||Craft, Construction|工場|こうじょう|koujou|factory|n4',
  '建|けん, こん|た(てる), た(て), だ(て)|Build|建物|たてもの|tatemono|building|n4',
  '空|くう|そら, あ(く), あ(き)|Empty, Sky, Void|空|そら|sora|sky|n4',
  '急|きゅう|いそ(ぐ), いそ(ぎ), せ(く)|Hurry, Emergency, Sudden|急|きゅう|kyuu|urgent|n4',
  '止|し|と(まる), ど(まり), と(める)|Stop, Halt|止まる|とまる|tomaru|to come to a halt|n4',
  '送|そう|おく(る)|Escort, Send|放送|ほうそうする|housousuru|broadcasting|n4',
  '切|せつ, さい|き(る), き(る), き(り)|Cut, Cutoff, Be Sharp|切符|きっぷ|kippu|a ticket|n4',
  '転|てん|ころ(がる), ころ(げる), ころ(がす)|Revolve, Turn Around, Change|自転車|じてんしゃ|jitensha|bicycle|n4',
  '研|けん|と(ぐ)|Polish, Study Of, Sharpen|研究|けんきゅう|kenkyuu|study|n4',
  '足|そく|あし, た(りる), た(る)|Leg, Foot, Be Sufficient|足; 脚|あし|ashi|foot|n4',
  '究|きゅう, く|きわ(める)|Research, Study|研究|けんきゅう|kenkyuu|study|n4',
  '楽|がく, らく, ごう|たの(しい), たの(しむ), この(む)|Music, Comfort, Ease|音楽|おんがく|ongaku|Music|n4',
  '起|き|お(きる), お(こる), お(こす)|Rouse, Wake Up, Get Up|起きる|おきる|okiru|to get up (e.g.|n4',
  '着|ちゃく, じゃく|き(る), ぎ, き(せる)|Don, Arrive, Wear|上着|うわぎ|uwagi|coat|n4',
  '店|てん|みせ, たな|Store, Shop|店|みせ|mise|store|n4',
  '病|びょう, へい|や(む), や(み), やまい|Ill, Sick|病院|びょういん|byouin|hospital|n4',
  '質|しつ, しち, ち|たち, ただ(す), もと|Substance, Quality, Matter|質問|しつもん|shitsumon|question|n4',
  '待|たい|ま(つ), ま(ち)|Wait, Depend On|待つ|まつ|matsu|to wait|n4',
  '試|し|こころ(みる), ため(す)|Test, Try, Attempt|試験|しけん|shiken|an exam|n4',
  '族|ぞく||Tribe, Family|家族|かぞく|kazoku|family|n4',
  '銀|ぎん|しろがね|Silver|銀行|ぎんこう|ginkou|bank|n4',
  '早|そう, さっ|はや(い), はや, はや|Early, Fast|早い|はやい|hayai|early|n4',
  '映|えい|うつ(る), うつ(す), は(える)|Reflect, Reflection, Projection|映画|えいが|eiga|movie|n4',
  '親|しん|おや, おや, した(しい)|Parent, Intimacy, Relative|両親|りょうしん|ryoushin|parents (lit.|n4',
  '験|けん, げん|あかし, しるし, ため(す)|Verification, Effect, Testing|試験|しけん|shiken|an exam|n4',
  '英|えい|はなぶさ|England, English, Hero|英語|えいご|eigo|English (language)|n4',
  '医|い|い(やす), い(する), くすし|Doctor, Medicine|医者|いしゃ|isha|doctor|n4',
  '仕|し, じ|つか(える)|Attend, Doing, Official|仕事|しごと|shigoto|work|n4',
  '去|きょ, こ|さ(る), さ(る)|Gone, Past, Quit|去年|きょねん|kyonen|last year|n4',
  '味|み|あじ, あじ(わう)|Flavor, Taste|意味|いみ|imi|meaning|n4',
  '写|しゃ, じゃ|うつ(す), うつ(る), うつ|Copy, Be Photographed, Describe|写真|しゃしん|shashin|a picture|n4',
  '字|じ|あざ, あざな, な|Character, Letter, Word|字引|じびき|jibiki|dictionary|n4',
  '答|とう|こた(える), こた(え)|Solution, Answer|答える|こたえる|kotaeru|to answer|n4',
  '夜|や|よ, よる|Night, Evening|夜|よる|yoru|evening|n4',
  '音|おん, いん, -のん|おと, ね|Sound, Noise|音楽|おんがく|ongaku|Music|n4',
  '注|ちゅう|そそ(ぐ), さ(す), つ(ぐ)|Pour, Irrigate, Shed (tears)|注射|ちゅうしゃ|chuusha|injection|n4',
  '帰|き|かえ(る), かえ(す), おく(る)|Homecoming, Arrive At, Lead To|帰る|かえる|kaeru|to go back|n4',
  '古|こ|ふる(い), ふる, ふる(す)|Old|古い|ふるい|furui|old (in reference to objects|n4',
  '歌|か|うた, うた(う)|Song, Sing|歌|うた|uta|a song|n4',
  '買|ばい|か(う)|Buy|買う|かう|kau|to buy|n4',
  '悪|あく, お|わる(い), わる, あ(し)|Bad, Vice, Rascal|悪い|わるい|warui|bad|n4',
  '図|ず, と|え, はか(る)|Map, Drawing, Plan|地図|ちず|chizu|a map|n4',
  '週|しゅう||Week|今週|こんしゅう|konshuu|this week|n4',
  '室|しつ|むろ|Room, Apartment, Chamber|教室|きょうしつ|kyoushitsu|classroom|n4',
  '歩|ほ, ぶ, ふ|ある(く), あゆ(む)|Walk, Counter For Steps|歩く|あるく|aruku|to walk|n4',
  '風|ふう, ふ|かぜ, かざ, かぜ|Wind, Air, Style|風|かぜ|kaze|wind|n4',
  '紙|し|かみ|Paper|紙|かみ|kami|paper|n4',
  '黒|こく|くろ, くろ(ずむ), くろ(い)|Black|黒|くろ|kuro|black|n4',
  '花|か, け|はな|Flower|花|はな|hana|flower|n4',
  '春|しゅん|はる|Springtime, Spring (season)|春|はる|haru|spring|n4',
  '赤|せき, しゃく|あか, あか, あか(い)|Red|赤|あか|aka|red|n4',
  '青|せい, しょう|あお, あお, あお(い)|Blue, Green|青|あお|ao|blue|n4',
  '館|かん|やかた, たて|Building, Mansion, Large Building|大使館|たいしかん|taishikan|embassy|n4',
  '屋|おく|や|Roof, House, Shop|部屋|へや|heya|a room|n4',
  '色|しょく, しき|いろ|Color|色|いろ|iro|color|n4',
  '走|そう|はし(る)|Run|走る|はしる|hashiru|to run|n4',
  '秋|しゅう|あき, とき|Autumn|秋|あき|aki|fall (season)|n4',
  '夏|か, が, げ|なつ|Summer|夏|なつ|natsu|summer|n4',
  '習|しゅう, じゅ|なら(う), なら(い)|Learn|習う|ならう|narau|to learn|n4',
  '駅|えき||Station|駅|えき|eki|station|n4',
  '洋|よう||Ocean, Sea, Foreign|洋服|ようふく|youfuku|Western-style clothes|n4',
  '旅|りょ|たび|Trip, Travel|旅行|りょこう|ryokou|travel|n4',
  '服|ふく||Clothing, Admit, Obey|服|ふく|fuku|clothes|n4',
  '夕|せき|ゆう|Evening|夕飯|ゆうはん|yuuhan|dinner|n4',
  '借|しゃく|か(りる)|Borrow, Rent|借りる|かりる|kariru|to borrow|n4',
  '曜|よう||Weekday|金曜日|きんようび|kinyoubi|Friday|n4',
  '飲|いん, おん|の(む), の(み)|Drink, Smoke, Take|飲む|のむ|nomu|to drink|n4',
  '肉|にく|しし|Meat|肉|にく|niku|meat|n4',
  '貸|たい|か(す), か(し), かし|Lend|貸す|かす|kasu|to lend|n4',
  '堂|どう||Public Chamber, Hall|食堂|しょくどう|shokudou|cafeteria|n4',
  '鳥|ちょう|とり|Bird, Chicken|鳥|とり|tori|chicken (lit.|n4',
  '飯|はん|めし|Meal, Boiled Rice|御飯|ごはん|gohan|rice (cooked)|n4',
  '勉|べん|つと(める)|Exertion, Endeavour, Encourage|||||n4',
  '冬|とう|ふゆ|Winter|冬|ふゆ|fuyu|winter|n4',
  '昼|ちゅう|ひる|Daytime, Noon|昼|ひる|hiru|noon|n4',
  '茶|ちゃ, さ||Tea|茶色|ちゃいろ|chairo|brown|n4',
  '弟|てい, だい, で|おとうと|Younger Brother, Faithful Service To Elders|弟|おとうと|otouto|younger brother|n4',
  '牛|ぎゅう|うし|Cow|牛肉|ぎゅうにく|gyuuniku|beef|n4',
  '魚|ぎょ|うお, さかな, ざかな|Fish|魚|さかな|sakana|fish|n4',
  '兄|けい, きょう|あに|Elder Brother, Big Brother|兄|あに|ani|(my) older brother (humble)|n4',
  '犬|けん|いぬ, いぬ|Dog|犬|いぬ|inu|dog|n4',
  '妹|まい|いもうと|Younger Sister|妹|いもうと|imouto|younger sister (humble)|n4',
  '姉|し|あね, はは|Elder Sister|姉|あね|ane|(my) older sister (humble)|n4',
  '漢|かん||Sino-, China|漢字|かんじ|kanji|kanji|n4',
  '政|せい, しょう|まつりごと, まん|Politics, Government|政治|せいじ|seiji|politics|n3',
  '議|ぎ||Deliberation, Consultation, Debate|会議|かいぎ|kaigi|business meeting|n3',
  '民|みん|たみ|People, Nation, Subjects|市民|しみん|shimin|citizen|n3',
  '連|れん|つら(なる), つら(ねる), つ(れる)|Take Along, Lead, Join|連絡|れんらく|renraku|communication|n3',
  '対|たい, つい|あいて, こた(える), そろ(い)|Vis-a-vis, Opposite, Even|反対|はんたい|hantai|oppose|n3',
  '部|ぶ|べ|Section, Bureau, Dept|部屋|へや|heya|a room|n3',
  '合|ごう, がっ, かっ|あ(う), あ(う), あ(い)|Fit, Suit, Join|場合|ばあい|baai|case|n3',
  '市|し|いち|Market, City, Town|市|し|shi|city|n3',
  '内|ない, だい|うち|Inside, Within, Between|内|うち|uchi|within|n3',
  '相|そう, しょう|あい|Inter-, Mutual, Together|相談|そうだんする|soudansuru|consultation|n3',
  '定|てい, じょう|さだ(める), さだ(まる), さだ(か)|Determine, Fix, Establish|予定|よてい|yotei|plans|n3',
  '回|かい, え|まわ(る), まわ(る), まわ(り)|-times, Round, Game|今回|こんかい|konkai|now|n3',
  '選|せん|えら(ぶ)|Elect, Select, Choose|選ぶ|えらぶ|erabu|to choose|n3',
  '米|べい, まい, めえとる|こめ, よね|Rice, Usa, Metre|米|こめ|kome|uncooked rice|n3',
  '実|じつ, しつ|み, みの(る), まこと|Reality, Truth|実|み|mi|fruit|n3',
  '関|かん|せき, ぜき, かか(わる)|Connection, Barrier, Gateway|玄関|げんかん|genkan|entrance (to a house or a building)|n3',
  '決|けつ|き(める), ぎ(め), き(まる)|Decide, Fix, Agree Upon|決して|けっして|kesshite|never|n3',
  '全|ぜん|まった(く), すべ(て)|Whole, Entire, All|全部|ぜんぶ|zenbu|all|n3',
  '表|ひょう|おもて, おもて, あらわ(す)|Surface, Table, Chart|表|おもて|omote|surface|n3',
  '戦|せん|いくさ, たたか(う), おのの(く)|War, Battle, Match|戦争|せんそう|sensou|war|n3',
  '経|けい, きょう, きん|へ(る), た(つ), たていと|Sutra, Longitude, Pass Thru|経験|けいけんする|keikensuru|experience|n3',
  '最|さい, しゅ|もっと(も), つま|Utmost, Most, Extreme|最も|もっとも|mottomo|most|n3',
  '現|げん|あらわ(れる), あらわ(す), うつつ|Present, Existing, Actual|現金|げんきん|genkin|cash|n3',
  '調|ちょう|しら(べる), しら(べ), ととの(う)|Tune, Tone, Meter|調べる|しらべる|shiraberu|to check|n3',
  '化|か, け|ば(ける), ば(かす), ふ(ける)|Change, Take The Form Of, Influence|文化|ぶんか|bunka|culture|n3',
  '当|とう|あ(たる), あ(たり), あ(てる)|Hit, Right, Appropriate|本当|ほんとう|hontou|real|n3',
  '約|やく|つづ(まる), つづ(める), つづま(やか)|Promise, Approximately, Shrink|予約|よやく|yoyaku|reservation|n3',
  '首|しゅ|くび|Neck, Counter For Songs And Poems|首|くび|kubi|neck|n3',
  '法|ほう, はっ, ほっ|のり|Method, Law, Rule|法律|ほうりつ|houritsu|law|n3',
  '性|せい, しょう|さが|Sex, Gender, Nature|女性|じょせい|josei|woman|n3',
  '要|よう|い(る), かなめ|Need, Main Point, Essence|要る|いる|iru|to need|n3',
  '制|せい||System, Law, Rule|規制|きせい|kisei|regulation|n3',
  '治|じ, ち|おさ(める), おさ(まる), なお(る)|Reign, Be At Peace, Calm Down|政治|せいじ|seiji|politics|n3',
  '務|む|つと(める)|Task, Duties|事務所|じむしょ|jimusho|office|n3',
  '成|せい, じょう|な(る), な(す), な(す)|Turn Into, Become, Get|成人|せいじん|seijin|adult|n3',
  '期|き, ご||Period, Time, Date|定期|ていき|teiki|fixed term|n3',
  '取|しゅ|と(る), と(り), と(り)|Take, Fetch, Take Up|取る|とる|toru|to take (a class)|n3',
  '都|と, つ|みやこ|Metropolis, Capital, All|都|と|to|metropolitan|n3',
  '和|わ, お, か|やわ(らぐ), やわ(らげる), なご(む)|Harmony, Japanese Style, Peace|平和|へいわ|heiwa|peace|n3',
  '機|き|はた|Loom, Mechanism, Machine|飛行機|ひこうき|hikouki|airplane|n3',
  '平|へい, びょう, ひょう|たい(ら), だいら, ひら|Even, Flat, Peace|平仮名|ひらがな|hiragana|hiragana|n3',
  '加|か|くわ(える), くわ(わる)|Add, Addition, Increase|参加|さんか|sanka|participation|n3',
  '受|じゅ|う(ける), う(け), う(かる)|Accept, Undergo, Answer (phone)|受付|うけつけ|uketsuke|reception(ist) desk|n3',
  '続|ぞく, しょく, こう|つづ(く), つづ(ける), つぐ(ない)|Continue, Series, Sequel|続く|つづく|tsuzuku|to be continued|n3',
  '進|しん|すす(む), すす(める)|Advance, Proceed, Progress|進む|すすむ|susumu|to advance|n3',
  '数|すう, す, さく|かず, かぞ(える), しばしば|Number, Strength, Fate|数学|すうがく|suugaku|mathematics|n3',
  '記|き|しる(す)|Scribe, Account, Narrative|日記|にっき|nikki|diary|n3',
  '初|しょ|はじ(め), はじ(めて), はつ|First Time, Beginning|初めて|はじめて|hajimete|for the first time|n3',
  '指|し|ゆび, さ(す), さ(し)|Finger, Point To, Indicate|指|ゆび|yubi|finger|n3',
  '権|けん, ごん|おもり, かり, はか(る)|Authority, Power, Rights|権利|けんり|kenri|right|n3',
  '支|し|ささ(える), つか(える), か(う)|Branch, Support, Sustain|支度|したくする|shitakusuru|preparation|n3',
  '産|さん|う(む), う(まれる), うぶ|Products, Bear, Give Birth|産業|さんぎょう|sangyou|industry|n3',
  '点|てん|つ(ける), つ(く), た(てる)|Spot, Point, Mark|交差点|こうさてん|kousaten|intersection|n3',
  '報|ほう|むく(いる)|Report, News, Reward|電報|でんぽう|denpou|telegram|n3',
  '済|さい, せい|す(む), ず(み), ずみ|Settle (debt, Etc.), Relieve (burden), Finish|済む|すむ|sumu|to finish|n3',
  '活|かつ|い(きる), い(かす), い(ける)|Lively, Resuscitation, Being Helped|生活|せいかつする|seikatsusuru|living|n3',
  '原|げん|はら|Meadow, Original, Primitive|原因|げんいん|genin|cause|n3',
  '共|きょう|とも, とも(に), ども|Together, Both, Neither|共通|きょうつう|kyoutsuu|commonness|n3',
  '得|とく|え(る), う(る)|Gain, Get, Find|得る|うる|uru|to get|n3',
  '解|かい, げ|と(く), と(かす), と(ける)|Unravel, Notes, Key|誤解|ごかい|gokai|misunderstanding|n3',
  '交|こう|まじ(わる), まじ(える), ま(じる)|Mingle, Mixing, Association|交番|こうばん|kouban|police box|n3',
  '資|し||Assets, Resources, Capital|資源|しげん|shigen|resources|n3',
  '予|よ, しゃ|あらかじ(め)|Beforehand, Previous, Myself|予約|よやく|yoyaku|reservation|n3',
  '向|こう|む(く), む(い), む(き)|Yonder, Facing, Beyond|向こう|むこう|mukou|beyond|n3',
  '際|さい|きわ, ぎわ|Occasion, Side, Edge|国際|こくさい|kokusai|international|n3',
  '勝|しょう|か(つ), が(ち), まさ(る)|Victory, Win, Prevail|勝つ|かつ|katsu|to win|n3',
  '面|めん, べん|おも, おもて, つら|Mask, Face, Features|面白い|おもしろい|omoshiroi|interesting|n3',
  '告|こく|つ(げる)|Revelation, Tell, Inform|警告|けいこく|keikoku|warning|n3',
  '反|はん, ほん, たん|そ(る), そ(らす), かえ(す)|Anti-|反対|はんたい|hantai|oppose|n3',
  '判|はん, ばん|わか(る)|Judgement, Signature, Stamp|判|はん|han|size (of paper or books)|n3',
  '認|にん|みと(める), したた(める)|Acknowledge, Witness, Discern|承認|しょうにん|shounin|recognition|n3',
  '参|さん, しん|まい(る), まい, まじわる|Nonplussed, Three (in Documents), Going|参る|まいる|mairu|humble expression for 行く and 来る|n3',
  '利|り|き(く)|Profit, Advantage, Benefit|便利|べんり|benri|convenient|n3',
  '組|そ|く(む), くみ, ぐみ|Association, Braid, Plait|番組|ばんぐみ|bangumi|broadcast program|n3',
  '信|しん||Faith, Truth, Fidelity|信用|しんよう|shinyou|confidence|n3',
  '在|ざい|あ(る)|Exist, Outskirts, Suburbs|在る|ある|aru|to be|n3',
  '件|けん|くだん|Affair, Case, Matter|件|けん|ken|matter|n3',
  '側|そく|かわ, がわ, そば|Side, Lean, Oppose|||||n3',
  '任|にん|まか(せる), まか(す)|Responsibility, Duty, Term|責任|せきにん|sekinin|duty|n3',
  '引|いん|ひ(く), ひ(き), ひ(き)|Pull, Tug, Jerk|字引|じびき|jibiki|dictionary|n3',
  '求|きゅう, ぐ|もと(める)|Request, Want, Wish For|要求|ようきゅう|youkyuu|request|n3',
  '所|しょ|ところ, ところ, どころ|Place, Extent|所|ところ|tokoro|place|n3',
  '次|じ, し|つ(ぐ), つぎ|Next, Order, Sequence|次|つぎ|tsugi|next|n3',
  '昨|さく||Yesterday, Previous|昨日|きのう|kinou|yesterday|n3',
  '論|ろん||Argument, Discourse|結論|けつろん|ketsuron|conclusion|n3',
  '官|かん||Bureaucrat, The Government, Organ|警官|けいかん|keikan|police officer|n3',
  '増|ぞう|ま(す), ま(し), ふ(える)|Increase, Add, Augment|増える|ふえる|fueru|to increase|n3',
  '係|けい|かか(る), かかり, がかり|Person In Charge, Connection, Duty|関係|かんけい|kankei|relation(ship)|n3',
  '感|かん||Emotion, Feeling, Sensation|感心|かんしん|kanshin|admiration|n3',
  '情|じょう, せい|なさ(け)|Feelings, Emotion, Passion|情|じょう|jou|feelings|n3',
  '投|とう|な(げる), な(げ)|Throw, Discard, Abandon|投げる|なげる|nageru|to pitch|n3',
  '示|じ, し|しめ(す)|Show, Indicate, Point Out|掲示|けいじ|keiji|notice|n3',
  '変|へん|か(わる), か(わり), か(える)|Unusual, Change, Strange|大変|たいへん|taihen|very|n3',
  '打|だ, だあす|う(つ), う(ち), ぶ(つ)|Strike, Hit, Knock|打つ|うつ|utsu|to hit|n3',
  '直|ちょく, じき, じか|ただ(ちに), なお(す), なお(す)|Straightaway, Honesty, Frankness|直る|なおる|naoru|to be fixed|n3',
  '両|りょう|てる, ふたつ|Both, Old Japanese Coin, Counter For Carriages (e.g., In A Train)|両親|りょうしん|ryoushin|parents (lit.|n3',
  '式|しき||Style, Ceremony, Rite|正式|せいしき|seishiki|official|n3',
  '確|かく, こう|たし(か), たし(かめる)|Assurance, Firm, Tight|確か|たしか|tashika|if I remember correctly|n3',
  '果|か|は(たす), はた(す), は(たす)|Fruit, Reward, Carry Out|果物|くだもの|kudamono|fruit|n3',
  '容|よう|い(れる)|Contain, Form, Looks|容器|ようき|youki|container|n3',
  '必|ひつ|かなら(ず)|Invariably, Certain, Inevitable|必要|ひつよう|hitsuyou|necessary|n3',
  '演|えん||Performance, Act, Play|講演|こうえん|kouen|lecture|n3',
  '歳|さい, せい|とし, とせ, よわい|Year-end, Age, Occasion|二十歳|はたち|hatachi|20 years old|n3',
  '争|そう|あらそ(う), いか(でか)|Contend, Dispute, Argue|戦争|せんそう|sensou|war|n3',
  '談|だん||Discuss, Talk|相談|そうだんする|soudansuru|consultation|n3',
  '能|のう|よ(く)|Ability, Talent, Skill|能|のう|nou|being skilled in|n3',
  '位|い|くらい, ぐらい|Rank, Grade, Throne|位|くらい|kurai|grade|n3',
  '置|ち|お(く), お(き)|Placement, Put, Set|置く|おく|oku|to put|n3',
  '流|りゅう, る|なが(れる), なが(れ), なが(す)|Current, A Sink, Flow|流れ|ながれ|nagare|stream|n3',
  '格|かく, こう, きゃく||Status, Rank, Capacity|格好|かっこう|kakkou|appearance|n3',
  '疑|ぎ|うたが(う)|Doubt, Distrust, Be Suspicious|疑う|うたがう|utagau|to doubt|n3',
  '過|か|す(ぎる), す(ぎる), す(ぎ)|Overdo, Exceed, Go Beyond|過ぎる|すぎる|sugiru|to exceed|n3',
  '局|きょく|つぼね|Bureau, Board, Office|郵便局|ゆうびんきょく|yuubinkyoku|post office|n3',
  '放|ほう|はな(す), っぱな(し), はな(つ)|Set Free, Release, Fire|放送|ほうそうする|housousuru|broadcasting|n3',
  '常|じょう|つね, とこ|Usual, Ordinary, Normal|非常に|ひじょうに|hijouni|extremely|n3',
  '状|じょう||Status Quo, Conditions, Circumstances|症状|しょうじょう|shoujou|symptoms|n3',
  '球|きゅう|たま|Ball, Sphere|球|きゅう|kyuu|globe|n3',
  '職|しょく, そく||Post, Employment, Work|職|しょく|shoku|employment|n3',
  '与|よ|あた(える), あずか(る), くみ(する)|Bestow, Participate In, Give|与える|あたえる|ataeru|to give|n3',
  '供|きょう, く, くう|そな(える), とも, ども|Submit, Offer, Present|子供|こども|kodomo|child(ren)|n3',
  '役|やく, えき||Duty, War, Campaign|役に立つ|やくにたつ|yakunitatsu|to be helpful|n3',
  '構|こう|かま(える), かま(う)|Posture, Build, Pretend|結構|けっこう|kekkou|splendid|n3',
  '割|かつ|わ(る), わり, わ(り)|Proportion, Comparatively, Divide|割合|わりあい|wariai|rate|n3',
  '費|ひ|つい(やす), つい(える)|Expense, Cost, Spend|費用|ひよう|hiyou|cost|n3',
  '付|ふ|つ(ける), つ(ける), づ(ける)|Adhere, Attach, Refer To|受付|うけつけ|uketsuke|reception(ist) desk|n3',
  '由|ゆ, ゆう, ゆい|よし, よ(る)|Wherefore, A Reason|理由|りゆう|riyuu|reason|n3',
  '説|せつ, ぜい|と(く)|Opinion, Theory, Explanation|小説|しょうせつ|shousetsu|novel|n3',
  '難|なん|かた(い), がた(い), むずか(しい)|Difficult, Impossible, Trouble|難しい|むずかしい|muzukashii|difficult|n3',
  '優|ゆう, う|やさ(しい), すぐ(れる), まさ(る)|Tenderness, Excel, Surpass|優しい|やさしい|yasashii|kind (person)|n3',
  '夫|ふ, ふう, ぶ|おっと, それ|Husband, Man|丈夫|じょうぶ|joubu|strong|n3',
  '収|しゅう|おさ(める), おさ(まる)|Income, Obtain, Reap|収入|しゅうにゅう|shuunyuu|income|n3',
  '断|だん|た(つ), ことわ(る), さだ(める)|Severance, Decline, Refuse|横断|おうだん|oudan|crossing|n3',
  '石|せき, しゃく, こく|いし|Stone|石鹸|せっけん|sekken|soap|n3',
  '違|い|ちが(う), ちが(い), ちが(える)|Difference, Differ|違う|ちがう|chigau|to be different|n3',
  '消|しょう|き(える), け(す)|Extinguish, Blow Out, Turn Off|消す|けす|kesu|to erase|n3',
  '神|しん, じん|かみ, かん, こう|Gods, Mind, Soul|神社|じんじゃ|jinja|Shinto shrine|n3',
  '番|ばん|つが(い)|Turn, Number In A Series|交番|こうばん|kouban|police box|n3',
  '規|き||Standard, Measure|規則|きそく|kisoku|rule|n3',
  '術|じゅつ|すべ|Art, Technique, Skill|技術|ぎじゅつ|gijutsu|technique|n3',
  '備|び|そな(える), そな(わる), つぶさ(に)|Equip, Provision, Preparation|準備|じゅんびする|junbisuru|prepare|n3',
  '宅|たく||Home, House, Residence|お宅|おたく|otaku|(someone else\'s) house|n3',
  '害|がい||Harm, Injury|害|がい|gai|harm|n3',
  '配|はい|くば(る)|Distribute, Spouse, Exile|心配|しんぱいする|shinpaisuru|worry|n3',
  '警|けい|いまし(める)|Admonish, Commandment|警官|けいかん|keikan|police officer|n3',
  '育|いく|そだ(つ), そだ(ち), そだ(てる)|Bring Up, Grow Up, Raise|教育|きょういく|kyouiku|education|n3',
  '席|せき|むしろ|Seat, Mat, Occasion|席|せき|seki|a seat|n3',
  '訪|ほう|おとず(れる), たず(ねる), と(う)|Call On, Visit, Look Up|訪ねる|たずねる|tazuneru|to visit|n3',
  '乗|じょう, しょう|の(る), の(り), の(せる)|Ride, Power, Multiplication|乗る|のる|noru|to get on|n3',
  '残|ざん, さん|のこ(る), のこ(す), そこな(う)|Remainder, Leftover, Balance|残念|ざんねん|zannen|regret|n3',
  '想|そう, そ|おも(う)|Concept, Think, Idea|理想|りそう|risou|ideal|n3',
  '声|せい, しょう|こえ, こわ|Voice|声|こえ|koe|voice|n3',
  '念|ねん||Wish, Sense, Idea|残念|ざんねん|zannen|regret|n3',
  '助|じょ|たす(ける), たす(かる), す(ける)|Help, Rescue, Assist|助手|じょしゅ|joshu|helper|n3',
  '労|ろう|ろう(する), いたわ(る), いた(ずき)|Labor, Thank For, Reward For|労働|ろうどう|roudou|labor|n3',
  '例|れい|たと(える)|Example, Custom, Usage|例えば|たとえば|tatoeba|for example|n3',
  '然|ぜん, ねん|しか, しか(り), しか(し)|Sort Of Thing, So, If So|全然|ぜんぜん|zenzen|not at all|n3',
  '限|げん|かぎ(る), かぎ(り), かぎ(り)|Limit, Restrict, To Best Of Ability|限界|げんかい|genkai|limit|n3',
  '追|つい|お(う)|Chase, Drive Away, Follow|追う|おう|ou|to chase|n3',
  '商|しょう|あきな(う)|Make A Deal, Selling, Dealing In|商品|しょうひん|shouhin|commodity|n3',
  '葉|よう|は|Leaf, Plane, Lobe|葉書|はがき|hagaki|postcard|n3',
  '伝|でん, てん|つた(わる), つた(える), つた(う)|Transmit, Go Along, Walk Along|手伝う|てつだう|tetsudau|to help|n3',
  '働|どう|はたら(く)|Work, (kokuji)|働く|はたらく|hataraku|to work|n3',
  '形|けい, ぎょう|かた, がた, かたち|Shape, Form, Style|形|かたち|katachi|shape|n3',
  '景|けい||Scenery, View|景色|けしき|keshiki|scenery|n3',
  '落|らく|お(ちる), お(ち), お(とす)|Fall, Drop, Come Down|落る|おちる|ochiru|to fall|n3',
  '好|こう|この(む), す(く), よ(い)|Fond, Pleasing, Like Something|好き|すき|suki|liking|n3',
  '退|たい|しりぞ(く), しりぞ(ける), ひ(く)|Retreat, Withdraw, Retire|退院|たいいんする|taiinsuru|leaving hospital|n3',
  '頭|とう, ず, と|あたま, かしら, がしら|Head, Counter For Large Animals|頭|あたま|atama|head|n3',
  '負|ふ|ま(ける), ま(かす), お(う)|Defeat, Negative, -|負ける|まける|makeru|to lose (a game) (v.i.)|n3',
  '渡|と|わた(る), わた(る), わた(す)|Transit, Ford, Ferry|渡る|わたる|wataru|to cross over|n3',
  '失|しつ|うしな(う), う(せる)|Lose, Error, Fault|失敗|しっぱい|shippai|failure|n3',
  '差|さ|さ(す), さ(し)|Distinction, Difference, Variation|差す|さす|sasu|to raise (stretch out) hands|n3',
  '末|まつ, ばつ|すえ|End, Close, Tip|末|まつ|matsu|the end of|n3',
  '守|しゅ, す|まも(る), まも(り), もり|Guard, Protect, Defend|留守|るす|rusu|absence|n3',
  '若|じゃく, にゃく, にゃ|わか(い), わか, も(しくわ)|Young, If, Perhaps|若い|わかい|wakai|young|n3',
  '種|しゅ|たね, ぐさ|Species, Kind, Class|種|たね|tane|seed|n3',
  '美|び, み|うつく(しい)|Beauty, Beautiful|美味しい|おいしい|oishii|delicious|n3',
  '命|めい, みょう|いのち|Fate, Command, Decree|一生懸命|いっしょうけんめい|isshoukenmei|very hard (as in "to work hard")|n3',
  '福|ふく||Blessing, Fortune, Luck|福|ふく|fuku|good fortune|n3',
  '望|ぼう, もう|のぞ(む), もち|Ambition, Full Moon, Hope|希望|きぼう|kibou|hope|n3',
  '非|ひ|あら(ず)|Un-, Mistake, Negative|是非|ぜひ|zehi|certainly|n3',
  '観|かん|み(る), しめ(す)|Outlook, Look, Appearance|観光|かんこう|kankou|sightseeing|n3',
  '察|さつ||Guess, Presume, Surmise|警察|けいさつ|keisatsu|police|n3',
  '段|だん, たん||Grade, Steps, Stairs|階段|かいだん|kaidan|stairs|n3',
  '横|おう|よこ|Sideways, Side, Horizontal|横|よこ|yoko|beside|n3',
  '深|しん|ふか(い), ぶか(い), ふか(まる)|Deep, Heighten, Intensify|深い|ふかい|fukai|deep|n3',
  '申|しん|もう(す), もう(し), さる|Have The Honor To, Sign Of The Monkey, 3-5pm|申す|もうす|mousu|-- extra-modest (humble) expression for 言う (いう) --|n3',
  '様|よう, しょう|さま, さん|Esq., Way, Manner|様|よう|you|way|n3',
  '財|ざい, さい, ぞく|たから|Property, Money, Wealth|財布|さいふ|saifu|wallet|n3',
  '港|こう|みなと|Harbor|港|みなと|minato|harbor|n3',
  '識|しき|し(る), しる(す)|Discriminating, Know, Write|常識|じょうしき|joushiki|common sense|n3',
  '呼|こ|よ(ぶ)|Call, Call Out To, Invite|呼ぶ|よぶ|yobu|to call (one\'s name)|n3',
  '達|たつ, だ|たち|Accomplished, Reach, Arrive|友達|ともだち|tomodachi|friend|n3',
  '良|りょう|よ(い), よ(い), い(い)|Good, Pleasing, Skilled|良い|よい|yoi|good|n3',
  '候|こう|そうろう|Climate, Season, Weather|気候|きこう|kikou|climate|n3',
  '程|てい|ほど, ほど|Extent, Degree, Law|程|ほど|hodo|degree|n3',
  '満|まん, ばん|み(ちる), み(つ), み(たす)|Full, Fullness, Enough|満足|まんぞく|manzoku|satisfaction|n3',
  '敗|はい|やぶ(れる)|Failure, Defeat, Reversal|失敗|しっぱい|shippai|failure|n3',
  '値|ち|ね, あたい|Price, Cost, Value|値段|ねだん|nedan|price|n3',
  '突|とつ, か|つ(く)|Stab, Protruding, Thrust|衝突|しょうとつ|shoutotsu|collision|n3',
  '光|こう|ひか(る), ひかり|Ray, Light|光|ひかり|hikari|light|n3',
  '路|ろ, る|じ, みち|Path, Route, Road|道路|どうろ|douro|road|n3',
  '科|か||Department, Course, Section|科学|かがく|kagaku|science|n3',
  '積|せき|つ(む), づ(み), つ(もる)|Volume, Product (x*y), Acreage|積む|つむ|tsumu|to pile up|n3',
  '他|た|ほか|Other, Another, The Others|他|た|ta|other (esp. places and things)|n3',
  '処|しょ|ところ, こ, お(る)|Dispose, Manage, Deal With|処理|しょり|shori|processing|n3',
  '太|たい, た|ふと(い), ふと(る)|Plump, Thick, Big Around|太い|ふとい|futoi|fat|n3',
  '客|きゃく, かく||Guest, Visitor, Customer|客|きゃく|kyaku|guest|n3',
  '否|ひ|いな, いや|Negate, No, Noes|否|いや|iya|no|n3',
  '師|し|いくさ|Expert, Teacher, Master|医師|いし|ishi|doctor|n3',
  '登|とう, と, どう|のぼ(る), あ(がる)|Ascend, Climb Up|登る|のぼる|noboru|to climb|n3',
  '易|えき, い|やさ(しい), やす(い)|Easy, Ready To, Simple|易しい|やさしい|yasashii|easy|n3',
  '速|そく|はや(い), はや, はや(める)|Quick, Fast|速い|はやい|hayai|fast|n3',
  '存|そん, ぞん|ながら(える), あ(る), たも(つ)|Exist, Suppose, Be Aware Of|ご存じ|ごぞんじ|gozonji|knowing|n3',
  '飛|ひ|と(ぶ), と(ばす), と(ばす)|Fly, Skip (pages), Scatter|飛ぶ|とぶ|tobu|to fly|n3',
  '殺|さつ, さい, せつ|ころ(す), ごろ(し), そ(ぐ)|Kill, Murder, Butcher|自殺|じさつ|jisatsu|suicide|n3',
  '号|ごう|さけ(ぶ), よびな|Nickname, Number, Item|番号|ばんごう|bangou|number|n3',
  '単|たん|ひとえ|Simple, One, Single|簡単|かんたん|kantan|simple|n3',
  '座|ざ|すわ(る)|Squat, Seat, Cushion|座る|すわる|suwaru|to sit|n3',
  '破|は|やぶ(る), やぶ(れる), わ(れる)|Rend, Rip, Tear|破産|はさん|hasan|(personal) bankruptcy|n3',
  '除|じょ, じ|のぞ(く), よ(け)|Exclude, Division (x/3), Remove|除く|のぞく|nozoku|to remove|n3',
  '完|かん||Perfect, Completion, End|完了|かんりょう|kanryou|completion|n3',
  '降|こう, ご|お(りる), お(ろす), ふ(る)|Descend, Precipitate, Fall|降る|ふる|furu|to precipitate|n3',
  '責|せき|せ(める)|Blame, Condemn, Censure|責任|せきにん|sekinin|duty|n3',
  '捕|ほ|と(らえる), と(らわれる), と(る)|Catch, Capture|捕まえる|つかまえる|tsukamaeru|to catch|n3',
  '危|き|あぶ(ない), あや(うい), あや(ぶむ)|Dangerous, Fear, Uneasy|危ない|あぶない|abunai|dangerous|n3',
  '給|きゅう|たま(う), たも(う), たま(え)|Salary, Wage, Gift|給料|きゅうりょう|kyuuryou|salary|n3',
  '苦|く|くる(しい), ぐる(しい), くる(しむ)|Suffering, Trial, Worry|苦い|にがい|nigai|bitter|n3',
  '迎|げい|むか(える)|Welcome, Meet, Greet|迎える|むかえる|mukaeru|to welcome|n3',
  '園|えん|その|Park, Garden, Yard|公園|こうえん|kouen|a park|n3',
  '具|ぐ|そな(える), つぶさ(に)|Tool, Utensil, Means|道具|どうぐ|dougu|tool|n3',
  '辞|じ|や(める), いな(む)|Resign, Word, Term|辞書|じしょ|jisho|dictionary|n3',
  '因|いん|よ(る), ちな(む)|Cause, Factor, Be Associated With|原因|げんいん|genin|cause|n3',
  '馬|ば|うま, うま, ま|Horse|馬|うま|uma|horse|n3',
  '愛|あい|いと(しい), かな(しい), め(でる)|Love, Affection, Favourite|可愛い|かわいい|kawaii|cute|n3',
  '富|ふ, ふう|と(む), とみ|Wealth, Enrich, Abundant|豊富|ほうふ|houfu|abundance|n3',
  '彼|ひ|かれ, かの, か(の)|He, That, The|彼|かれ|kare|he|n3',
  '未|み, び|いま(だ), ま(だ), ひつじ|Un-, Not Yet, Hitherto|未来|みらい|mirai|future (life tense)|n3',
  '舞|ぶ|ま(う), ま(う), まい|Dance, Flit, Circle|お見舞い|おみまい|omimai|calling on someone who is ill|n3',
  '亡|ぼう, もう|な(い), な(き), ほろ(びる)|Deceased, The Late, Dying|亡くなる|なくなる|nakunaru|to pass away|n3',
  '冷|れい|つめ(たい), ひ(える), ひ(や)|Cool, Cold (beer, Person), Chill|冷蔵庫|れいぞうこ|reizouko|refrigerator|n3',
  '適|てき|かな(う)|Suitable, Occasional, Rare|適当|てきとう|tekitou|fitness|n3',
  '婦|ふ|よめ|Lady, Woman, Wife|看護婦|かんごふ|kangofu|(female) nurse|n3',
  '寄|き|よ(る), よ(り), よ(せる)|Draw Near, Stop In, Bring Near|寄る|よる|yoru|to stop by|n3',
  '込||こ(む), こ(む), こ(み)|Crowded, Mixture, In Bulk|込む|こむ|komu|to be crowded|n3',
  '顔|がん|かお|Face, Expression|顔|かお|kao|face (body part)|n3',
  '類|るい|たぐ(い)|Sort, Kind, Variety|種類|しゅるい|shurui|variety|n3',
  '余|よ|あま(る), あま(り), あま(す)|Too Much, Myself, Surplus|余り|あまり|amari|not very|n3',
  '王|おう, -のう||King, Rule, Magnate|王|おう|ou|king|n3',
  '返|へん|かえ(す), かえ(す), かえ(る)|Return, Answer, Fade|返す|かえす|kaesu|to return something|n3',
  '妻|さい|つま|Wife, Spouse|妻|つま|tsuma|wife (humble)|n3',
  '背|はい|せ, せい, そむ(く)|Stature, Height, Back|背|せい|sei|(one\'s) height|n3',
  '熱|ねつ|あつ(い)|Heat, Temperature, Fever|熱い|あつい|atsui|hot (objects)|n3',
  '宿|しゅく|やど, やど(る), やど(す)|Inn, Lodging, Relay Station|宿題|しゅくだい|shukudai|homework|n3',
  '薬|やく|くすり|Medicine, Chemical, Enamel|薬|くすり|kusuri|medicine|n3',
  '険|けん|けわ(しい)|Precipitous, Inaccessible Place, Impregnable Position|危険|きけん|kiken|danger|n3',
  '頼|らい|たの(む), たの(もしい), たよ(る)|Trust, Request|頼む|たのむ|tanomu|to request|n3',
  '覚|かく|おぼ(える), さ(ます), さ(める)|Memorize, Learn, Remember|覚える|おぼえる|oboeru|to learn|n3',
  '船|せん|ふね, ふな|Ship, Boat|||||n3',
  '途|と|みち|Route, Way, Road|途中|とちゅう|tochuu|on the way|n3',
  '許|きょ|ゆる(す), もと|Permit, Approve|許可|きょか|kyoka|permission|n3',
  '抜|ばつ, はつ, はい|ぬ(く), ぬ(く), ぬ(き)|Slip Out, Extract, Pull Out|抜く|ぬく|nuku|to extract|n3',
  '便|べん, びん|たよ(り)|Convenience, Facility, Excrement|便利|べんり|benri|convenient|n3',
  '留|りゅう, る|と(める), と(まる), とど(める)|Detain, Fasten, Halt|留学生|りゅうがくせい|ryuugakusei|international student|n3',
  '罪|ざい|つみ|Guilt, Sin, Crime|罪|つみ|tsumi|crime|n3',
  '努|ど|つと(める)|Toil, Diligent, As Much As Possible|努力|どりょく|doryoku|great effort|n3',
  '精|せい, しょう|しら(げる), くわ(しい)|Refined, Ghost, Fairy|精神|せいしん|seishin|mind|n3',
  '散|さん|ち(る), ち(らす), ち(らす)|Scatter, Disperse, Spend|散る|ちる|chiru|to fall|n3',
  '静|せい, じょう|しず, しず(か), しず(まる)|Quiet|静か|しずか|shizuka|quiet|n3',
  '婚|こん||Marriage|離婚|りこん|rikon|divorce|n3',
  '喜|き|よろこ(ぶ), よろこ(ばす)|Rejoice, Take Pleasure In|喜ぶ|よろこぶ|yorokobu|to rejoice|n3',
  '浮|ふ|う(く), う(かれる), う(かぶ)|Floating, Float, Rise To Surface|||||n3',
  '絶|ぜつ|た(える), た(やす), た(つ)|Discontinue, Sever, Cut Off|絶滅|ぜつめつ|zetsumetsu|destruction|n3',
  '幸|こう|さいわ(い), さち, しあわ(せ)|Happiness, Blessing, Fortune|幸運|こううん|kouun|good luck|n3',
  '押|おう|お(す), お(し), お(っ)|Push, Stop, Check|押す|おす|osu|to push|n3',
  '倒|とう|たお(れる), だお(れ), たお(す)|Overthrow, Fall, Collapse|倒れる|たおれる|taoreru|to collapse|n3',
  '等|とう|ひと(しい), など, ら|Etc., And So Forth, Class (first)|上等|じょうとう|joutou|first class|n3',
  '老|ろう|お(いる), ふ(ける)|Old Man, Old Age, Grow Old|老い|おい|oi|old age|n3',
  '曲|きょく|ま(がる), ま(げる), くま|Bend, Music, Melody|曲る|まがる|magaru|to turn|n3',
  '払|ふつ, ひつ, ほつ|はら(う), はら(い), ばら(い)|Pay, Clear Out, Prune|払う|はらう|harau|to pay|n3',
  '庭|てい|にわ|Courtyard, Garden, Yard|庭|にわ|niwa|garden|n3',
  '徒|と|いたずら, あだ|On Foot, Junior, Emptiness|生徒|せいと|seito|student|n3',
  '勤|きん, ごん|つと(める), づと(め), つと(まる)|Diligence, Become Employed, Serve|勤める|つとめる|tsutomeru|to work (for)|n3',
  '遅|ち|おく(れる), おく(らす), おそ(い)|Slow, Late, Back|遅い|おそい|osoi|slow|n3',
  '居|きょ, こ|い(る), い, お(る)|Reside, To Be, Exist|居る|いる|iru|(humble) to be (animate)|n3',
  '雑|ざつ, ぞう|まじ(える), まじ(る)|Miscellaneous|雑誌|ざっし|zasshi|magazine|n3',
  '招|しょう|まね(く)|Beckon, Invite, Summon|招待|しょうたいする|shoutaisuru|invitation|n3',
  '困|こん|こま(る)|Quandary, Become Distressed, Annoyed|困る|こまる|komaru|to be bothered|n3',
  '欠|けつ, けん|か(ける), か(く)|Lack, Gap, Fail|欠く|かく|kaku|to lack|n3',
  '更|こう|さら, さら(に), ふ(ける)|Grow Late, Night Watch, Sit Up Late|更に|さらに|sarani|furthermore|n3',
  '刻|こく|きざ(む), きざ(み)|Engrave, Cut Fine, Chop|深刻|しんこく|shinkoku|serious|n3',
  '賛|さん|たす(ける), たた(える)|Approve, Praise, Title Or Inscription On Picture|賛成|さんせい|sansei|approval|n3',
  '抱|ほう|だ(く), いだ(く), かか(える)|Embrace, Hug, Hold In Arms|抱く|だく|daku|to embrace|n3',
  '犯|はん, ぼん|おか(す)|Crime, Sin, Offense|犯罪|はんざい|hanzai|crime|n3',
  '恐|きょう|おそ(れる), おそ(る), おそ(ろしい)|Fear, Dread, Awe|恐怖|きょうふ|kyoufu|fear|n3',
  '息|そく|いき|Breath, Respiration, Son|息子|むすこ|musuko|(humble) son|n3',
  '遠|えん, おん|とお(い)|Distant, Far|遠い|とおい|tooi|far (away)|n3',
  '戻|れい|もど(す), もど(る)|Re-, Return, Revert|戻る|もどる|modoru|to return (v.i.)|n3',
  '願|がん|ねが(う), ねがい|Petition, Request, Vow|願い|ねがい|negai|desire|n3',
  '絵|かい, え||Picture, Drawing, Painting|絵|え|e|a painting|n3',
  '越|えつ, おつ|こ(す), こ(す), ご(し)|Surpass, Cross Over, Move To|引っ越す|ひっこす|hikkosu|to move to a new place of residence|n3',
  '欲|よく|ほっ(する), ほ(しい)|Longing, Covetousness, Greed|欲しい|ほしい|hoshii|to want|n3',
  '痛|つう|いた(い), いた(む), いた(ましい)|Pain, Hurt, Damage|痛い|いたい|itai|hurt|n3',
  '笑|しょう|わら(う), え(む)|Laugh|笑う|わらう|warau|to laugh|n3',
  '互|ご|たが(い), かたみ(に)|Mutually, Reciprocally, Together|互い|たがい|tagai|mutual|n3',
  '束|そく|たば, たば(ねる), つか|Bundle, Sheaf, Ream|約束|やくそく|yakusoku|arrangement|n3',
  '似|じ|に(る), ひ(る)|Becoming, Resemble, Counterfeit|似る|にる|niru|to resemble|n3',
  '列|れつ, れ||File, Row, Rank|列|れつ|retsu|queue|n3',
  '探|たん|さぐ(る), さが(す)|Grope, Search, Look For|探す|さがす|sagasu|to search|n3',
  '逃|とう|に(げる), に(がす), のが(す)|Escape, Flee, Shirk|逃げる|にげる|nigeru|to escape|n3',
  '遊|ゆう, ゆ|あそ(ぶ), あそ(ばす)|Play|遊ぶ|あそぶ|asobu|to play|n3',
  '迷|めい|まよ(う)|Astray, Be Perplexed, In Doubt|迷子|まいご|maigo|lost (stray) child|n3',
  '夢|む, ぼう|ゆめ, ゆめ(みる), くら(い)|Dream, Vision, Illusion|夢|ゆめ|yume|a dream|n3',
  '君|くん|きみ, ぎみ|Mister, You, Ruler|君|きみ|kimi|you (informal for men)|n3',
  '閉|へい|と(じる), と(ざす), し(める)|Closed, Shut|閉める|しめる|shimeru|to close|n3',
  '緒|しょ, ちょ|お, いとぐち|Thong, Beginning, Inception|一緒|いっしょ|issho|together|n3',
  '折|せつ, しゃく|お(る), おり, お(り)|Fold, Break, Fracture|折る|おる|oru|to snap|n3',
  '草|そう|くさ, くさ, ぐさ|Grass, Weeds, Herbs|草|くさ|kusa|grass|n3',
  '暮|ぼ|く(れる), く(らす)|Evening, Twilight, Season\'s End|暮れる|くれる|kureru|to get dark|n3',
  '酒|しゅ|さけ, さか|Sake, Alcohol|お酒|おさけ|osake|sake|n3',
  '悲|ひ|かな(しい), かな(しむ)|Grieve, Sad, Deplore|悲しい|かなしい|kanashii|sad|n3',
  '晴|せい|は(れる), は(れ), は(れ)|Clear Up|晴れ|はれ|hare|clear (sunny) weather|n3',
  '掛|かい, けい|か(ける), か(ける), か(け)|Hang, Suspend, Depend|掛ける|かける|kakeru|to put on (e.g.|n3',
  '到|とう|いた(る)|Arrival, Proceed, Reach|到着|とうちゃく|touchaku|arrival|n3',
  '寝|しん|ね(る), ね(かす), い(ぬ)|Lie Down, Sleep, Rest|寝る|ねる|neru|to sleep|n3',
  '暗|あん|くら(い), くら(む), くれ(る)|Darkness, Disappear, Shade|暗い|くらい|kurai|dark|n3',
  '盗|とう|ぬす(む), ぬす(み)|Steal, Rob, Pilfer|盗む|ぬすむ|nusumu|to steal|n3',
  '吸|きゅう|す(う)|Suck, Imbibe, Inhale|吸う|すう|suu|to breathe in|n3',
  '陽|よう|ひ|Sunshine, Yang Principle, Positive|太陽|たいよう|taiyou|sun|n3',
  '御|ぎょ, ご|おん, お, み|Honorable, Manipulate, Govern|御飯|ごはん|gohan|rice (cooked)|n3',
  '歯|し|よわい, は, よわ(い)|Tooth, Cog|歯|は|ha|tooth|n3',
  '忘|ぼう|わす(れる)|Forget|忘れる|わすれる|wasureru|to forget|n3',
  '雪|せつ|ゆき|Snow|雪|ゆき|yuki|snow|n3',
  '吹|すい|ふ(く)|Blow, Breathe, Puff|吹く|ふく|fuku|to blow (wind|n3',
  '娘|じょう|むすめ, こ|Daughter, Girl|娘|むすめ|musume|daughter (humble)|n3',
  '誤|ご|あやま(る), あやま(る)|Mistake, Err, Do Wrong|誤り|あやまり|ayamari|error|n3',
  '洗|せん|あら(う)|Wash, Inquire Into, Probe|洗う|あらう|arau|to wash|n3',
  '慣|かん|な(れる), な(らす)|Accustomed, Get Used To, Become Experienced|習慣|しゅうかん|shuukan|custom (in reference to culture)|n3',
  '礼|れい, らい||Salute, Bow, Ceremony|失礼|しつれい|shitsurei|discourtesy|n3',
  '窓|そう, す|まど, てんまど, けむだし|Window, Pane|窓|まど|mado|window|n3',
  '昔|せき, しゃく|むかし|Once Upon A Time, Antiquity, Old Times|昔|むかし|mukashi|old days|n3',
  '貧|ひん, びん|まず(しい)|Poverty, Poor|貧しい|まずしい|mazushii|poor|n3',
  '怒|ど, ぬ|いか(る), おこ(る)|Angry, Be Offended|怒る|おこる|okoru|to get angry|n3',
  '泳|えい|およ(ぐ)|Swim|泳ぐ|およぐ|oyogu|to swim|n3',
  '祖|そ||Ancestor, Pioneer, Founder|祖母|そぼ|sobo|grandmother|n3',
  '杯|はい|さかずき|Counter For Cupfuls, Wine Glass, Glass|一杯|いっぱい|ippai|full|n3',
  '疲|ひ|つか(れる), づか(れ), つか(らす)|Exhausted, Tire, Weary|疲れる|つかれる|tsukareru|to get (become) tired|n3',
  '皆|かい|みな, みんな|All, Everything|皆さん|みなさん|minasan|all of you|n3',
  '鳴|めい|な(く), な(る), な(らす)|Chirp, Cry, Bark|鳴く|なく|naku|to make sound (animal)|n3',
  '腹|ふく|はら|Abdomen, Belly, Stomach|お腹|おなか|onaka|stomach|n3',
  '煙|えん|けむ(る), けむり, けむ(い)|Smoke|煙|けむり|kemuri|smoke|n3',
  '眠|みん|ねむ(る), ねむ(い)|Sleep, Die, Sleepy|眠る|ねむる|nemuru|to sleep|n3',
  '怖|ふ, ほ|こわ(い), こわ(がる), お(じる)|Dreadful, Be Frightened, Fearful|怖い|こわい|kowai|scary|n3',
  '耳|じ|みみ|Ear|耳|みみ|mimi|ear|n3',
  '頂|ちょう|いただ(く), いただき|Place On The Head, Receive, Top Of Head|頂上|ちょうじょう|choujou|top|n3',
  '箱|そう|はこ|Box, Chest, Case|箱|はこ|hako|box|n3',
  '晩|ばん||Nightfall, Night|晩|ばん|ban|evening|n3',
  '寒|かん|さむ(い)|Cold|寒い|さむい|samui|cold (in reference to weather)|n3',
  '髪|はつ|かみ|Hair Of The Head|髪|かみ|kami|hair|n3',
  '忙|ぼう, もう|いそが(しい), せわ(しい), おそ(れる)|Busy, Occupied, Restless|忙しい|いそがしい|isogashii|busy (people|n3',
  '才|さい||Genius, Years Old, Cubic Shaku|才能|さいのう|sainou|talent|n3',
  '靴|か|くつ|Shoes|靴|くつ|kutsu|shoes|n3',
  '恥|ち|は(じる), はじ, は(じらう)|Shame, Dishonor|恥ずかしい|はずかしい|hazukashii|ashamed|n3',
  '偶|ぐう|たま|Accidentally, Even Number, Couple|偶|たま|tama|even number|n3',
  '偉|い|えら(い)|Admirable, Greatness, Remarkable|偉大|いだい|idai|greatness|n3',
  '猫|びょう|ねこ|Cat|猫|ねこ|neko|cat|n3',
  '幾|き|いく, いく(つ), いく(ら)|How Many, How Much, How Far|||||n3',
].join('\n')

// Vocabulary: JLPT N5 to N3. level|kanji|reading|meaning
// Open JLPT decks (MIT), from Jonathan Waller's JLPT lists (tanos.co.uk, CC BY) and JMdict (EDRDG, CC BY-SA).
export const VOCAB_DATA = [
  'n5||ああ|Ah!, Oh!',
  'n5|会う|あう|to meet, to see',
  'n5|青|あお|blue',
  'n5|青い|あおい|blue',
  'n5|赤|あか|red',
  'n5|赤い|あかい|red',
  'n5|明るい|あかるい|bright (in reference to personality or weather); cheerful',
  'n5|秋|あき|fall (season)',
  'n5|開く|あく|to open, to become open',
  'n5|開ける|あける|to open (v.t.)',
  'n5|上げる|あげる|to raise, to lift',
  'n5|朝|あさ|morning',
  'n5|朝御飯|あさごはん|breakfast',
  'n5|明後日|あさって|day after tomorrow',
  'n5|足; 脚|あし|foot; leg',
  'n5|明日|あした|tomorrow',
  'n5||あそこ|there, over there, that place',
  'n5|遊ぶ|あそぶ|to play; to spend time pleasantly; to hang out',
  'n5|暖かい|あたたかい|warm',
  'n5|頭|あたま|head',
  'n5|新しい|あたらしい|new',
  'n5||あちら|this way (polite)',
  'n5|暑い|あつい|hot (in reference to weather), warm',
  'n5|熱い|あつい|hot (objects)',
  'n5|厚い|あつい|kind, warm(hearted), thick, deep',
  'n5||あっち|over there',
  'n5|後|あと|afterwards (later); in the future; the rest; since then',
  'n5||あなた|you',
  'n5|兄|あに|(my) older brother (humble)',
  'n5|姉|あね|(my) older sister (humble)',
  'n5||アパート|apartment (abbr.)',
  'n5||あの|that over there; like that, that way; um...',
  'n5|浴びる|あびる|to bathe, to shower',
  'n5|危ない|あぶない|dangerous, critical',
  'n5|甘い|あまい|generous, sweet',
  'n5|余り|あまり|not very; surplus',
  'n5|雨|あめ|rain',
  'n5|飴|あめ|(hard) candy',
  'n5|洗う|あらう|to wash',
  'n5|在る|ある|to be, to have',
  'n5|有る|ある|to be, to have',
  'n5|歩く|あるく|to walk',
  'n5||あれ|that one (over there)',
  'n5||いいえ|no, not at all',
  'n5|言う|いう|to say',
  'n5|家|いえ|house, home',
  'n5||いかが|how, in what way',
  'n5||いくつ|how many, how old',
  'n5||いくら|how much, how many',
  'n5|池|いけ|pond',
  'n5|医者|いしゃ|doctor; physician',
  'n5|椅子|いす|chair',
  'n5|忙しい|いそがしい|busy (people, days)',
  'n5|痛い|いたい|hurt; painful; sore',
  'n5|一|いち|one',
  'n5|一日|いちにち|one day (duration)',
  'n5|一番|いちばん|best (most), first, number one',
  'n5||いつ|when',
  'n5|五日|いつか|five days; fifth day of the month',
  'n5|一緒|いっしょ|together',
  'n5|五つ|いつつ|five things',
  'n5||いつも|always, usually, every time, never (with neg. verb)',
  'n5|犬|いぬ|dog',
  'n5|今|いま|now',
  'n5|意味|いみ|meaning, significance',
  'n5|妹|いもうと|younger sister (humble)',
  'n5|嫌|いや|disagreeable, detestable, unpleasant',
  'n5|入口|いりぐち|entrance',
  'n5|居る|いる|(humble) to be (animate), to exist',
  'n5|要る|いる|to need',
  'n5|入れる|いれる|to put in',
  'n5|色|いろ|color',
  'n5|色々|いろいろ|various',
  'n5|上|うえ|above (up, top, etc.), over, on top of',
  'n5|後ろ|うしろ|back, behind, rear',
  'n5|薄い|うすい|thin, weak',
  'n5|歌|うた|a song',
  'n5|歌う|うたう|to sing',
  'n5||うち|home; house; my place',
  'n5|生まれる|うまれる|to be born',
  'n5|海|うみ|sea, beach',
  'n5|売る|うる|to sell (v.t.)',
  'n5||うるさい|noisy; annoying',
  'n5|上着|うわぎ|coat, jacket',
  'n5|絵|え|a painting; a picture; a drawing',
  'n5|映画|えいが|movie, film',
  'n5|映画館|えいがかん|movie theater, cinema',
  'n5|英語|えいご|English (language)',
  'n5||ええ|yes',
  'n5|駅|えき|station',
  'n5||エレベーター|elevator',
  'n5|鉛筆|えんぴつ|pencil',
  'n5|美味しい|おいしい|delicious, tasty',
  'n5|多い|おおい|many; there are a lot',
  'n5|大きい|おおきい|big, large',
  'n5|大きな|おおきな|big',
  'n5|大勢|おおぜい|great number of people',
  'n5|お母さん|おかあさん|mother (formal)',
  'n5|お菓子|おかし|confections, sweets, snack',
  'n5|お金|おかね|money',
  'n5|起きる|おきる|to get up (e.g., from sleeping); to happen',
  'n5|置く|おく|to put; to lay; to place',
  'n5|奥さん|おくさん|(someone else\'s) wife (hon.)',
  'n5|お酒|おさけ|sake; alcohol',
  'n5|お皿|おさら|plate, dish',
  'n5|伯父; 叔父さん|おじさん|uncle, middle-aged man',
  'n5||おじいさん|grandfather, male senior citizen',
  'n5|教える|おしえる|to teach, to inform, to instruct',
  'n5|押す|おす|to push, to press, to stamp (e.g., a passport)',
  'n5|遅い|おそい|slow; (to be) late',
  'n5|お茶|おちゃ|(green) tea',
  'n5|お手洗い|おてあらい|toilet, restroom, bathroom (lit., a place to wash one\'s hands)',
  'n5|お父さん|おとうさん|father (formal)',
  'n5|弟|おとうと|younger brother',
  'n5|男|おとこ|man, male',
  'n5|男の子|おとこのこ|boy',
  'n5|一昨日|おととい|the day before yesterday',
  'n5||おととし|year before last',
  'n5|大人|おとな|adult',
  'n5|お腹|おなか|stomach',
  'n5|同じ|おなじ|same, identical',
  'n5|お兄さん|おにいさん|(someone else\'s) older brother (formal)',
  'n5|お姉さん|おねえさん|older sister (formal)',
  'n5|伯母さん; 叔母さん|おばさん|aunt',
  'n5||おばあさん|grandmother, female senior-citizen',
  'n5|お風呂|おふろ|a bath',
  'n5|お弁当|おべんとう|a boxed lunch',
  'n5|覚える|おぼえる|to learn, to commit to memory, to remember, to memorize',
  'n5||おまわりさん|policeman (friendly term)',
  'n5|重い|おもい|heavy; serious',
  'n5|面白い|おもしろい|interesting, amusing',
  'n5|泳ぐ|およぐ|to swim',
  'n5|降りる|おりる|to get off',
  'n5|終る|おわる|to finish, to close',
  'n5|音楽|おんがく|Music',
  'n5|女|おんな|woman, female',
  'n5|女の子|おんなのこ|girl',
  'n5|外国|がいこく|foreign country; abroad',
  'n5|外国人|がいこくじん|foreigner',
  'n5|会社|かいしゃ|company, corporation',
  'n5|階段|かいだん|stairs',
  'n5|買い物|かいもの|shopping',
  'n5|買う|かう|to buy',
  'n5|返す|かえす|to return something',
  'n5|帰る|かえる|to go back, to go home, to return',
  'n5|顔|かお|face (body part)',
  'n5||かかる|it takes (amount of time, money) (v.i.)',
  'n5|鍵|かぎ|a lock; a key',
  'n5|書く|かく|to write',
  'n5|学生|がくせい|student',
  'n5|掛ける|かける|to put on (e.g., glasses); to hang (e.g., on a wall)',
  'n5||かける|to dial/call (e.g., phone); to sit down',
  'n5|傘|かさ|umbrella, parasol',
  'n5|貸す|かす|to lend',
  'n5|風|かぜ|wind, breeze',
  'n5|風邪|かぜ|cold, flu',
  'n5|方|かた|-- honorific form for 人 (ひと) --; way of doing',
  'n5|家族|かぞく|family, members of a family',
  'n5|片仮名|かたかな|katakana',
  'n5|学校|がっこう|a school',
  'n5||カップ|cup',
  'n5|家庭|かてい|home; family',
  'n5|角|かど|corner (e.g., desk, pavement)',
  'n5||かばん|bag, basket',
  'n5|花瓶|かびん|(flower) vase',
  'n5||かぶる|to wear, to put on (e.g., a hat on the head)',
  'n5|紙|かみ|paper',
  'n5||カメラ|camera',
  'n5|火曜日|かようび|Tuesday',
  'n5|辛い|からい|hot and spicy; salty',
  'n5|体|からだ|body; health',
  'n5|借りる|かりる|to borrow, to owe',
  'n5|軽い|かるい|light, non-serious, minor',
  'n5||カレー|curry (abbr. for curry and rice)',
  'n5||カレンダー|calendar',
  'n5|川; 河|かわ|river',
  'n5|可愛い|かわいい|cute, adorable',
  'n5|漢字|かんじ|kanji; Chinese character',
  'n5|木|き|tree, wood, timber',
  'n5|黄色|きいろ|yellow',
  'n5|黄色い|きいろい|yellow',
  'n5|消える|きえる|to vanish, to disappear',
  'n5|聞く|きく|to hear, to listen, to ask',
  'n5|北|きた|north',
  'n5||ギター|guitar',
  'n5|汚い|きたない|dirty, unclean, filthy',
  'n5|喫茶店|きっさてん|café',
  'n5|切手|きって|postal (postage) stamps',
  'n5|切符|きっぷ|a ticket',
  'n5|昨日|きのう|yesterday',
  'n5|九|きゅう|nine',
  'n5|牛肉|ぎゅうにく|beef',
  'n5|牛乳|ぎゅうにゅう|milk',
  'n5|今日|きょう|today, this day',
  'n5|教室|きょうしつ|classroom',
  'n5|兄弟|きょうだい|siblings (humble), brothers and sisters',
  'n5|去年|きょねん|last year',
  'n5|嫌い|きらい|dislike',
  'n5|切る|きる|to cut; to hang up (a phone)',
  'n5|着る|きる|to put on (clothes above your waist); to wear',
  'n5|綺麗|きれい|pretty, clean, tidy',
  'n5|銀行|ぎんこう|bank',
  'n5|金曜日|きんようび|Friday',
  'n5|九|く|nine',
  'n5|薬|くすり|medicine',
  'n5|下さい|ください|(with te-form verb) please do for me',
  'n5|果物|くだもの|fruit',
  'n5|口|くち|job opening; mouth',
  'n5|靴|くつ|shoes, footwear',
  'n5|靴下|くつした|socks',
  'n5|国|くに|country; place of origin',
  'n5|曇り|くもり|cloudiness, cloudy weather',
  'n5|曇る|くもる|to become cloudy, to become dim',
  'n5|暗い|くらい|dark, gloomy',
  'n5||クラス|a class',
  'n5||グラム|gram',
  'n5|来る|くる|to come',
  'n5|車|くるま|car, vehicle',
  'n5|黒|くろ|black',
  'n5|黒い|くろい|black; dark',
  'n5|警官|けいかん|police officer',
  'n5|今朝|けさ|this morning',
  'n5|消す|けす|to erase, to delete, to turn off power',
  'n5|結構|けっこう|splendid; enough, tolerably',
  'n5|月曜日|げつようび|Monday',
  'n5|玄関|げんかん|entrance (to a house or a building)',
  'n5|元気|げんき|health(y), energetic',
  'n5|五|ご|five',
  'n5|公園|こうえん|a park',
  'n5|交差点|こうさてん|intersection',
  'n5|紅茶|こうちゃ|black tea',
  'n5|交番|こうばん|police box',
  'n5|声|こえ|voice',
  'n5||コート|coat; court (e.g., tennis)',
  'n5||コーヒー|coffee',
  'n5||ここ|here, this place',
  'n5|午後|ごご|afternoon, P.M.',
  'n5|九日|ここのか|nine days; ninth day of the month',
  'n5|九つ|ここのつ|nine things',
  'n5|午前|ごぜん|morning, A.M.',
  'n5|答える|こたえる|to answer, to reply',
  'n5||こちら|this person (polite); this way (polite)',
  'n5||こっち|this person; this direction; this side',
  'n5||コップ|a tumbler; a glass',
  'n5|今年|ことし|this year',
  'n5|言葉|ことば|language; word(s); expression(s)',
  'n5|子供|こども|child(ren)',
  'n5||この|this',
  'n5|御飯|ごはん|rice (cooked); meal',
  'n5||コピーする|to copy',
  'n5|困る|こまる|to be bothered, to have difficulty',
  'n5||これ|this one',
  'n5|今月|こんげつ|this month',
  'n5|今週|こんしゅう|this week',
  'n5||こんな|such, like this',
  'n5|今晩|こんばん|tonight, this evening',
  'n5||さあ|come now, well',
  'n5|財布|さいふ|wallet',
  'n5|魚|さかな|fish',
  'n5|先|さき|future; recent, previous',
  'n5|咲く|さく|to bloom',
  'n5|作文|さくぶん|essay; composition',
  'n5|差す|さす|to raise (stretch out) hands, to raise (e.g., umbrella)',
  'n5|雑誌|ざっし|magazine, journal',
  'n5|砂糖|さとう|sugar',
  'n5|寒い|さむい|cold (in reference to weather)',
  'n5|さ来年|さらいねん|year after next',
  'n5|三|さん|three',
  'n5|四|し|four',
  'n5|塩|しお|salt',
  'n5||しかし|however; but',
  'n5|時間|じかん|time',
  'n5|仕事|しごと|work, job, occupation, employment',
  'n5|辞書|じしょ|dictionary',
  'n5|静か|しずか|quiet, calm',
  'n5|下|した|under, below, beneath',
  'n5|七|しち|seven',
  'n5|質問|しつもん|question, inquiry',
  'n5|自転車|じてんしゃ|bicycle',
  'n5|自動車|じどうしゃ|automobile',
  'n5|死ぬ|しぬ|to die',
  'n5|字引|じびき|dictionary',
  'n5|自分|じぶん|myself, oneself',
  'n5|閉まる|しまる|to close, to be closed',
  'n5|閉める|しめる|to close, to shut',
  'n5|締める|しめる|to tie, to fasten, to tighten',
  'n5|写真|しゃしん|a picture; a photograph',
  'n5||シャツ|shirt',
  'n5||シャワー|shower',
  'n5|十|じゅう|ten',
  'n5|授業|じゅぎょう|a class (of school)',
  'n5|宿題|しゅくだい|homework',
  'n5|上手|じょうず|be good at, skillful',
  'n5|丈夫|じょうぶ|strong, solid, durable',
  'n5|醤油|しょうゆ|soy sauce',
  'n5|食堂|しょくどう|cafeteria, dining hall',
  'n5|知る|しる|to know, to understand',
  'n5|白|しろ|white',
  'n5|白い|しろい|white',
  'n5|新聞|しんぶん|newspaper',
  'n5|水曜日|すいようび|Wednesday',
  'n5|吸う|すう|to breathe in, to suck',
  'n5||スカート|skirt',
  'n5|好き|すき|liking, fondness, love',
  'n5|少ない|すくない|a little; a few',
  'n5||すぐに|immediately, soon',
  'n5|少し|すこし|little, few',
  'n5|涼しい|すずしい|cool, refreshing (in reference to weather)',
  'n5||ストーブ|heater (lit: stove)',
  'n5||スプーン|spoon',
  'n5||スポーツ|sport(s)',
  'n5||ズボン|trousers',
  'n5|住む|すむ|to reside, to live in',
  'n5||する|to do, to try; to wear small items (e.g., necktie, watch, etc.)',
  'n5|座る|すわる|to sit',
  'n5|背|せい|(one\'s) height, stature',
  'n5|生徒|せいと|student; pupil',
  'n5||セーター|sweater',
  'n5|石鹸|せっけん|soap',
  'n5|背広|せびろ|men\'s suit',
  'n5|狭い|せまい|narrow; not spacious',
  'n5||ゼロ|zero',
  'n5|千|せん|thousand',
  'n5|先月|せんげつ|last month',
  'n5|先週|せんしゅう|last week',
  'n5|先生|せんせい|teacher, professor; master; doctor',
  'n5|洗濯|せんたく|washing, laundry',
  'n5|全部|ぜんぶ|all, entire, whole',
  'n5||そこ|that place, there; bottom, sole',
  'n5||そちら|over there',
  'n5||そっち|over there',
  'n5|外|そと|outside, exterior',
  'n5||その|that',
  'n5||そば|near, close, beside; Japanese traditional buckwheat noodle',
  'n5|空|そら|sky',
  'n5||それ|that one',
  'n5||それから|and then, after that',
  'n5||それでは|in that situation, well then...',
  'n5|大学|だいがく|college; university',
  'n5|大使館|たいしかん|embassy',
  'n5|大丈夫|だいじょうぶ|It\'s ok (all right); No need to worry; Everything is under...',
  'n5|大好き|だいすき|very like-able, like very much',
  'n5|大切|たいせつ|important',
  'n5|台所|だいどころ|kitchen',
  'n5|大変|たいへん|very; difficult, hard',
  'n5|高い|たかい|tall, high; expensive',
  'n5|沢山|たくさん|many, much',
  'n5||タクシー|taxi',
  'n5|出す|だす|to take (something) out; to hand in (something)',
  'n5|立つ|たつ|to stand up',
  'n5||たて|length, height',
  'n5|建物|たてもの|building',
  'n5|楽しい|たのしい|enjoyable, fun',
  'n5|頼む|たのむ|to request, to ask (a favor)',
  'n5||たばこ|tobacco, cigarettes',
  'n5|多分|たぶん|perhaps, probably, maybe',
  'n5|食べ物|たべもの|food',
  'n5|食べる|たべる|to eat',
  'n5|卵|たまご|egg',
  'n5|誰|だれ|who',
  'n5|誰か|だれか|someone',
  'n5|誕生日|たんじょうび|birthday',
  'n5|段々|だんだん|gradually, by degrees',
  'n5|小さい|ちいさい|small, little',
  'n5|小さな|ちいさな|small, little',
  'n5|近い|ちかい|near, close by, short',
  'n5|違う|ちがう|to be different; to differ; wrong',
  'n5|近く|ちかく|nearby; in the neighborhood',
  'n5|地下鉄|ちかてつ|underground train, subway',
  'n5|地図|ちず|a map',
  'n5|父|ちち|(my) father',
  'n5|茶色|ちゃいろ|brown',
  'n5|茶碗|ちゃわん|rice bowl',
  'n5|丁度|ちょうど|just, right, exactly',
  'n5||ちょっと|a little, somewhat; just a little, somewhat',
  'n5|一日|ついたち|one day; first day of the month',
  'n5|使う|つかう|to use',
  'n5|疲れる|つかれる|to get (become) tired; to become fatigued',
  'n5|次|つぎ|next',
  'n5|着く|つく|to arrive at, to reach',
  'n5|机|つくえ|desk',
  'n5|作る|つくる|to make, to create',
  'n5||つける|to turn on (e.g., a light); to take',
  'n5|勤める|つとめる|to work (for)',
  'n5||つまらない|boring, dull; insignificant',
  'n5|冷たい|つめたい|cold (things, people)',
  'n5|強い|つよい|strong, powerful',
  'n5|手|て|hand',
  'n5||テープ|tape',
  'n5||テープレコーダー|tape recorder',
  'n5||テーブル|table',
  'n5|出かける|でかける|to go out; to depart',
  'n5|手紙|てがみ|letter',
  'n5||できる|to be able to (to accomplish)',
  'n5|出口|でぐち|an exit',
  'n5||テスト|test',
  'n5||では|then, well, so',
  'n5||デパート|(abbr.) department store',
  'n5||でも|but, however',
  'n5|出る|でる|to appear, to leave',
  'n5||テレビ|television, TV',
  'n5|天気|てんき|weather',
  'n5|電気|でんき|electricity, (electric) light',
  'n5|電車|でんしゃ|electric train',
  'n5|電話|でんわ|a telephone',
  'n5|戸|と|door (Japanese style)',
  'n5||ドア|door (Western style)',
  'n5||トイレ|bathroom; toilet',
  'n5||どう|how, in what way',
  'n5||どうして|why, for what reason',
  'n5||どうぞ|please, kindly, by all means',
  'n5|動物|どうぶつ|animal',
  'n5||どうも|Thank you; somehow; no matter how hard one may try',
  'n5|遠い|とおい|far (away), distant',
  'n5|十日|とおか|ten days; tenth day of the month',
  'n5|時々|ときどき|sometimes',
  'n5|時計|とけい|a watch; a clock',
  'n5||どこ|where, what place',
  'n5|所|ところ|place',
  'n5|年|とし|year, age',
  'n5|図書館|としょかん|library',
  'n5||どちら|which (one) (way); where (polite)',
  'n5||どっち|which one, which way',
  'n5||とても|very (much), greatly, exceedingly',
  'n5||どなた|who',
  'n5|隣|となり|next to, next door to',
  'n5||どの|which',
  'n5|飛ぶ|とぶ|to fly, to hop',
  'n5|止まる|とまる|to come to a halt',
  'n5|友達|ともだち|friend',
  'n5|土曜日|どようび|Saturday',
  'n5|鳥|とり|chicken (lit., bird)',
  'n5|鶏肉|とりにく|chicken meat',
  'n5|取る|とる|to take (a class); to get (a grade)',
  'n5|撮る|とる|to take (a photo), to make (a film)',
  'n5||どれ|which one',
  'n5||どんな|what, what kind of',
  'n5||ない|there isn\'t, doesn\'t have',
  'n5||ナイフ|knife',
  'n5|中|なか|inside, middle, among',
  'n5|長い|ながい|long, lengthy',
  'n5|鳴く|なく|to make sound (animal)',
  'n5|無くす|なくす|to lose something',
  'n5||なぜ|why (same as どうして)',
  'n5|夏|なつ|summer',
  'n5|夏休み|なつやすみ|summer vacation',
  'n5|七つ|ななつ|seven things',
  'n5|七日|なのか|seven days; seventh day (of the month)',
  'n5|名前|なまえ|name',
  'n5|習う|ならう|to learn',
  'n5|並ぶ|ならぶ|to line up, to stand in a line (v.i.)',
  'n5|並べる|ならべる|to put (things) side by side; to line up',
  'n5||なる|to become',
  'n5|二|に|two',
  'n5||にぎやか|bustling, busy',
  'n5|肉|にく|meat',
  'n5|西|にし|west',
  'n5|日曜日|にちようび|Sunday',
  'n5|荷物|にもつ|luggage; baggage',
  'n5||ニュース|news',
  'n5|庭|にわ|garden',
  'n5|脱ぐ|ぬぐ|to take off (clothes)',
  'n5|温い|ぬるい|lukewarm',
  'n5||ネクタイ|tie, necktie',
  'n5|猫|ねこ|cat',
  'n5|寝る|ねる|to sleep; to go to sleep; to go to bed',
  'n5||ノート|notebook',
  'n5|登る|のぼる|to climb',
  'n5|飲み物|のみもの|drink, beverage',
  'n5|飲む|のむ|to drink',
  'n5|乗る|のる|to get on, to ride in, to board',
  'n5|歯|は|tooth',
  'n5||パーティー|a party',
  'n5||はい|yes',
  'n5|灰皿|はいざら|ashtray',
  'n5|入る|はいる|to enter, to contain, to hold',
  'n5|葉書|はがき|postcard',
  'n5||はく|to put on (items below your waist)',
  'n5|箱|はこ|box',
  'n5|橋|はし|bridge',
  'n5|箸|はし|chopsticks',
  'n5|始まる|はじまる|(something) begins',
  'n5|初め; 始め|はじめ|beginning, start',
  'n5|初めて|はじめて|for the first time',
  'n5|走る|はしる|to run',
  'n5||バス|bus; bath; bass',
  'n5||バター|butter',
  'n5|二十歳|はたち|20 years old',
  'n5|働く|はたらく|to work',
  'n5|八|はち|eight',
  'n5|二十日|はつか|twenty days, twentieth (day of the month)',
  'n5|花|はな|flower',
  'n5|鼻|はな|nose',
  'n5|話|はなし|talk (chat), story',
  'n5|話す|はなす|to speak',
  'n5|母|はは|(my) mother',
  'n5|早い|はやい|early',
  'n5|速い|はやい|fast, quick',
  'n5|春|はる|spring',
  'n5|貼る|はる|to post; to paste; to attach',
  'n5|晴れ|はれ|clear (sunny) weather',
  'n5|晴れる|はれる|to be sunny',
  'n5|半|はん|half (e.g., にじはん / half-past two)',
  'n5|晩|ばん|evening',
  'n5||パン|bread',
  'n5||ハンカチ|handkerchief',
  'n5|番号|ばんごう|number, series of digits',
  'n5|晩御飯|ばんごはん|dinner, evening meal',
  'n5|半分|はんぶん|half',
  'n5|東|ひがし|east',
  'n5|引く|ひく|to pull, to draw; subtract',
  'n5|弾く|ひく|to play (a string instrument or piano)',
  'n5|低い|ひくい|short, low',
  'n5|飛行機|ひこうき|airplane',
  'n5|左|ひだり|left hand side',
  'n5|人|ひと|man, person',
  'n5|一つ|ひとつ|one thing',
  'n5|一月|ひとつき|one month',
  'n5|一人|ひとり|one person',
  'n5|暇|ひま|free time, leisure',
  'n5|百|ひゃく|hundred',
  'n5|病院|びょういん|hospital',
  'n5|病気|びょうき|illness; sickness',
  'n5|平仮名|ひらがな|hiragana',
  'n5|昼|ひる|noon, daytime',
  'n5|昼御飯|ひるごはん|lunch, midday meal',
  'n5|広い|ひろい|spacious; wide; broad',
  'n5||フィルム|film (roll of)',
  'n5|封筒|ふうとう|envelope',
  'n5||プール|swimming pool',
  'n5||フォーク|fork',
  'n5|吹く|ふく|to blow (wind, etc.)',
  'n5|服|ふく|clothes',
  'n5|二つ|ふたつ|two things',
  'n5|豚肉|ぶたにく|pork',
  'n5|二人|ふたり|two people',
  'n5|二日|ふつか|two days; second day of the month',
  'n5|太い|ふとい|fat, thick',
  'n5|冬|ふゆ|winter',
  'n5|降る|ふる|to precipitate, to fall (e.g., rain, snow, etc.)',
  'n5|古い|ふるい|old (in reference to objects, not people), aged, ancient',
  'n5|文章|ぶんしょう|sentence, text',
  'n5||ページ|a page',
  'n5|下手|へた|unskillful, poor',
  'n5||ベッド|bed',
  'n5||ペット|pet',
  'n5|部屋|へや|a room',
  'n5|辺|へん|area, vicinity',
  'n5||ペン|pen',
  'n5|便利|べんり|convenient, handy',
  'n5|帽子|ぼうし|hat; cap',
  'n5||ボールペン|ball-point pen',
  'n5|外|ほか|other, the rest',
  'n5||ポケット|pocket',
  'n5|欲しい|ほしい|to want, in need of',
  'n5||ポスト|mailbox; post, position',
  'n5|細い|ほそい|thin, slender, fine',
  'n5||ボタン|button',
  'n5||ホテル|hotel',
  'n5|本|ほん|book',
  'n5|本棚|ほんだな|bookshelf',
  'n5|本当|ほんとう|real, true',
  'n5|毎朝|まいあさ|every morning',
  'n5|毎週|まいしゅう|every week',
  'n5|毎日|まいにち|every day',
  'n5|毎晩|まいばん|every night',
  'n5|前|まえ|before, in front',
  'n5|曲る|まがる|to turn, to bend',
  'n5||まずい|terrible (in reference to food), unappetizing, unpleasant...',
  'n5||また|and; furthermore',
  'n5||まだ|yet, still, besides',
  'n5|町|まち|town; city',
  'n5|待つ|まつ|to wait',
  'n5||まっすぐ|straight (ahead), direct',
  'n5||マッチ|match',
  'n5|窓|まど|window',
  'n5|丸い; 円い|まるい|round, circular',
  'n5|万|まん|ten thousand',
  'n5|万年筆|まんねんひつ|fountain pen',
  'n5|磨く|みがく|to brush (teeth); to polish',
  'n5|右|みぎ|right hand side',
  'n5|短い|みじかい|short (length)',
  'n5|水|みず|water',
  'n5|店|みせ|store, shop',
  'n5|見せる|みせる|to show, to display',
  'n5|道|みち|road, street; way, directions',
  'n5|三日|みっか|three days, third day of the month',
  'n5|三つ|みっつ|three things',
  'n5|緑|みどり|green',
  'n5|皆さん|みなさん|all of you, everyone',
  'n5|南|みなみ|South',
  'n5|耳|みみ|ear',
  'n5|見る|みる|to see, to look',
  'n5||みんな|all, everyone, everybody',
  'n5|六日|むいか|six days; sixth day of month',
  'n5|向こう|むこう|beyond, over there',
  'n5|難しい|むずかしい|difficult',
  'n5|六つ|むっつ|six things',
  'n5|村|むら|village',
  'n5|目|め|eye(s)',
  'n5||メートル|meter',
  'n5|眼鏡|めがね|eye glasses',
  'n5||もう|already; again; more',
  'n5|木曜日|もくようび|Thursday',
  'n5||もしもし|Hello? (used on the phone)',
  'n5|持つ|もつ|to hold, to carry; to possess',
  'n5||もっと|more',
  'n5|物|もの|thing (concrete object)',
  'n5|門|もん|gate',
  'n5|問題|もんだい|a problem',
  'n5|八百屋|やおや|greengrocer',
  'n5|野菜|やさい|vegetable',
  'n5|易しい|やさしい|easy, plain, simple',
  'n5|安い|やすい|inexpensive; cheap (things)',
  'n5|休み|やすみ|holiday; day off; absence',
  'n5|休む|やすむ|to rest, to have a break, to get time off',
  'n5|八つ|やっつ|eight things',
  'n5|山|やま|mountain',
  'n5||やる|to do; to give (to pets, parents, siblings, etc.)',
  'n5|夕方|ゆうがた|late afternoon (typically just before dinner time), evening',
  'n5|夕飯|ゆうはん|dinner, supper, evening meal',
  'n5|郵便局|ゆうびんきょく|post office',
  'n5|昨夜|ゆうべ|last night',
  'n5|有名|ゆうめい|famous',
  'n5|雪|ゆき|snow',
  'n5||ゆっくりと|slowly, at ease',
  'n5|八日|ようか|eight days; eighth day of the month',
  'n5|洋服|ようふく|Western-style clothes',
  'n5||よく|frequently, often (much); well, skillfully',
  'n5|横|よこ|beside; side; width',
  'n5|四日|よっか|four days; fourth day of the month',
  'n5|四つ|よっつ|four things',
  'n5|呼ぶ|よぶ|to call (one\'s name); to invite',
  'n5|読む|よむ|to read',
  'n5|夜|よる|evening, night',
  'n5|弱い|よわい|weak',
  'n5|来月|らいげつ|next month',
  'n5|来週|らいしゅう|next week',
  'n5|来年|らいねん|next year',
  'n5||ラジオ|radio',
  'n5||ラジオカセ|radio cassette player',
  'n5||りっぱ|splendid, fine',
  'n5|留学生|りゅうがくせい|international student',
  'n5|両親|りょうしん|parents (lit., both parents)',
  'n5|料理|りょうり|cooking; cuisine',
  'n5|旅行|りょこう|travel, trip',
  'n5|零|れい|zero, nought',
  'n5|冷蔵庫|れいぞうこ|refrigerator',
  'n5||レコード|record',
  'n5||レストラン|restaurant',
  'n5|廊下|ろうか|corridor',
  'n5|六|ろく|six',
  'n5||ワイシャツ|shirt (lit: white shirt), business shirt',
  'n5|若い|わかい|young',
  'n5|分かる|わかる|to understand',
  'n5|忘れる|わすれる|to forget',
  'n5|私|わたし|I, myself',
  'n5|私|わたくし|I (formal), myself, private affairs',
  'n5|渡す|わたす|to hand (something) over (v.t.); to get across',
  'n5|渡る|わたる|to cross over, to go across',
  'n5|悪い|わるい|bad, sinful; inferior',
  'n4|踏む|ふむ|to step on, to tread on',
  'n4||すっと|straight, quickly',
  'n4|盗む|ぬすむ|to steal; to rob',
  'n4|大抵|たいてい|generally, usually',
  'n4||とうとう|finally, at last',
  'n4||ガソリン|gasoline, petrol',
  'n4|鳴る|なる|to sound, to ring (v.i.)',
  'n4||しっかり|firmly, steady',
  'n4|生きる|いきる|to live',
  'n4|苦い|にがい|bitter',
  'n4|沸く|わく|to boil, to grow hot',
  'n4|意見|いけん|opinion, view, idea',
  'n4|漫画|まんが|comic (book), cartoon',
  'n4||ステレオ|stereo',
  'n4|医学|いがく|medical science',
  'n4||テキスト|text; text book',
  'n4|折る|おる|to snap, to break; to bend',
  'n4||うかがう|to ask',
  'n4|聞こえる|きこえる|to be heard, to be audible',
  'n4|僕|ぼく|I (used by men towards those of equal or lower status)',
  'n4|必ず|かならず|surely, certainly',
  'n4|壊す|こわす|to break, to break down',
  'n4|怒る|おこる|to get angry; to scold angrily',
  'n4|床屋|とこや|barber\'s (shop)',
  'n4||オートバイ|motorcycle (lit: auto-bi(ke))',
  'n4|運動|うんどうする|exercise',
  'n4|止む|やむ|to cease, to stop',
  'n4||もし|if',
  'n4|表|おもて|surface; front; outside',
  'n4|大学生|だいがくせい|college student, university student',
  'n4|運転手|うんてんしゅ|driver (by occupation)',
  'n4|予習|よしゅう|preparation of lessons (for class)',
  'n4|心配|しんぱいする|worry, concern',
  'n4|別|べつ|distinction, different',
  'n4|非常に|ひじょうに|extremely; very',
  'n4|お宅|おたく|(someone else\'s) house; home -- polite word for 家 (いえ) --',
  'n4|柔らかい|やわらかい|soft (in reference to texture), tender',
  'n4|拾う|ひろう|to pick up (something), to find',
  'n4|気|き|spirit, mood',
  'n4|比べる|くらべる|to compare',
  'n4||ほとんど|mostly, almost',
  'n4||つもり|intention, plan',
  'n4|郊外|こうがい|suburb, outskirts',
  'n4||だめ|useless, no good, hopeless',
  'n4|売り場|うりば|place where things are sold',
  'n4|正月|しょうがつ|New Year, New Year\'s Day',
  'n4|規則|きそく|rule, regulation',
  'n4||うん|yes (informal), all right (ok)',
  'n4|発音|はつおん|pronunciation',
  'n4|焼く|やく|to bake, to grill',
  'n4|屋上|おくじょう|rooftop',
  'n4|失礼|しつれい|discourtesy, impoliteness; Excuse me',
  'n4||ごみ|trash, garbage',
  'n4||アフリカ|Africa',
  'n4|点|てん|mark, score, grade; point, dot',
  'n4|一生懸命|いっしょうけんめい|very hard (as in "to work hard"), with utmost effort',
  'n4|今度|こんど|now, this time, near future, one of these days, next time',
  'n4|機会|きかい|chance, opportunity',
  'n4|建てる|たてる|to build',
  'n4|複雑|ふくざつ|complexity, complication',
  'n4|彼|かれ|he, boyfriend',
  'n4||いらっしゃる|-- honorific expression for いく, くる, and いる --',
  'n4|布団|ふとん|futon',
  'n4|大事|だいじ|important, valuable, serious matter',
  'n4|贈り物|おくりもの|a gift; a present',
  'n4|泥棒|どろぼう|thief; burglar',
  'n4|注意|ちゅうい|caution, attention',
  'n4|台風|たいふう|typhoon',
  'n4|日|ひ|sun, sunshine, day',
  'n4||そう|really, (is that) so; yes, right',
  'n4|通る|とおる|to pass (by), to go through',
  'n4|過ぎる|すぎる|to exceed, to go beyond',
  'n4|葉|は|leaf',
  'n4|必要|ひつよう|necessary',
  'n4|課長|かちょう|section manager',
  'n4|地震|じしん|earthquake',
  'n4||すると|and, then',
  'n4|止める|やめる|to end, to stop',
  'n4||ガラス|glass, pane',
  'n4|厳しい|きびしい|hard; rigorous; strict',
  'n4||エスカレーター|escalator',
  'n4|人口|じんこう|population',
  'n4|月|つき|moon',
  'n4|絹|きぬ|silk',
  'n4||ちっとも|not at all (neg. verb)',
  'n4|深い|ふかい|deep, profound',
  'n4|壊れる|こわれる|to be broken, to break',
  'n4|揺れる|ゆれる|to shake, to sway',
  'n4|落る|おちる|to fall, to drop',
  'n4||できるだけ|if at all possible, as much as possible',
  'n4|悲しい|かなしい|sad, sorrowful',
  'n4|中学校|ちゅうがっこう|junior high school pupil',
  'n4||ガス|gas',
  'n4|祈る|いのる|to pray; to wish',
  'n4|盛ん|さかん|prosperous, active, thriving',
  'n4||アルバイト|part-time job',
  'n4|起こす|おこす|to wake (someone) up',
  'n4|致す|いたす|-- extra-modest expression for する --',
  'n4|噛む|かむ|to bite, to chew',
  'n4|赤ちゃん|あかちゃん|baby, infant',
  'n4|浅い|あさい|shallow, superficial',
  'n4|嘘|うそ|lie',
  'n4|小説|しょうせつ|novel',
  'n4|親|おや|a parent',
  'n4||それに|moreover; besides',
  'n4|西洋|せいよう|the West, Western countries',
  'n4|思う|おもう|to think, to feel',
  'n4|時代|じだい|age, period, epoch, era',
  'n4|申し上げる|もうしあげる|(humble)to say, to tell',
  'n4|出席|しゅっせきする|attendance',
  'n4|迎える|むかえる|to welcome; to meet; to greet',
  'n4|触る|さわる|to touch, to feel',
  'n4|社長|しゃちょう|president of a company',
  'n4|動物園|どうぶつえん|zoo',
  'n4|捕まえる|つかまえる|to catch, to arrest',
  'n4|季節|きせつ|season (in reference to weather)',
  'n4|寄る|よる|to stop by',
  'n4|決まる|きまる|to be set; fixed (v.i.)',
  'n4|開く|ひらく|to open; to hold (an event)',
  'n4|逃げる|にげる|to escape, to run away',
  'n4||だから|so; therefore',
  'n4|残念|ざんねん|regret; regrettable',
  'n4|畳|たたみ|tatami mat (Japanese straw mat)',
  'n4|丁寧|ていねい|polite, courteous, careful',
  'n4|地理|ちり|geography',
  'n4||さっき|a little while ago',
  'n4|怖い|こわい|scary, frightening',
  'n4|包む|つつむ|to wrap, to cover',
  'n4||なるべく|if possible, as much as possible',
  'n4|無理|むり|unreasonable, impossible',
  'n4||サンドイッチ|sandwich',
  'n4|会議室|かいぎしつ|conference room',
  'n4|品物|しなもの|goods',
  'n4|人形|にんぎょう|doll, figure',
  'n4|利用|りよう|use, utilization',
  'n4|飾る|かざる|to decorate, to adorn',
  'n4|止める|とめる|to stop (something)',
  'n4|恥ずかしい|はずかしい|ashamed, embarrassed',
  'n4|用事|ようじ|business to take care of; tasks; errands',
  'n4||ビル|(abbr.) building',
  'n4||けんかする|quarrel',
  'n4|頑張る|がんばる|to try one\'s best, to try hard, to persist',
  'n4|投げる|なげる|to pitch, to cast away',
  'n4|故障|こしょうする|breakdown',
  'n4|力|ちから|strength, power',
  'n4|受ける|うける|to take (an examination, interview, etc.); to receive',
  'n4|気分|きぶん|feeling, mood',
  'n4|間違える|まちがえる|to make a mistake',
  'n4||そんな|such, like that, that sort of',
  'n4|星|ほし|star',
  'n4|場合|ばあい|case, situation',
  'n4||やっと|at last, finally',
  'n4|足りる|たりる|to be sufficient; to be enough',
  'n4|行う|おこなう|to carry out; to conduct (typically used in written language)',
  'n4||ぶどう|grapes',
  'n4|無くなる|なくなる|to disappear, to get lost',
  'n4|準備|じゅんびする|prepare',
  'n4|世界|せかい|world',
  'n4|住所|じゅうしょ|address; place of residence',
  'n4|再来月|さらいげつ|the month after next',
  'n4|林|はやし|woods, forest',
  'n4|倍|ばい|double',
  'n4|痩せる|やせる|to lose weight',
  'n4|線|せん|line, wire',
  'n4|戦争|せんそう|war',
  'n4|決める|きめる|to decide (v.t.)',
  'n4|調べる|しらべる|to check; to look up; to inquire; to search',
  'n4|寝坊|ねぼう|sleeping in late',
  'n4||パパ|papa, daddy',
  'n4|光る|ひかる|to shine, to glitter',
  'n4|夫|おっと|husband',
  'n4|雲|くも|cloud',
  'n4|坂|さか|slope, hill',
  'n4|飛行場|ひこうじょう|airport',
  'n4|柔道|じゅうどう|judo',
  'n4|決して|けっして|never',
  'n4|事務所|じむしょ|office',
  'n4|連絡|れんらく|communication, contact, connection',
  'n4|小学校|しょうがっこう|elementary school',
  'n4|客|きゃく|guest, customer',
  'n4|昔|むかし|old days; past',
  'n4|美しい|うつくしい|beautiful, lovely',
  'n4|捨てる|すてる|throw away (trash), dump, discard',
  'n4||なさる|-- honorific expression for する --',
  'n4|事|こと|thing(s), matter(s), fact',
  'n4||どんどん|quickly and steadily; at a rapid pace',
  'n4|試合|しあい|match, game, competition',
  'n4|適当|てきとう|fitness, suitability',
  'n4|素晴らしい|すばらしい|wonderful; terrific',
  'n4|美術館|びじゅつかん|art gallery, art museum',
  'n4|文法|ぶんぽう|grammar',
  'n4|終わり|おわり|end',
  'n4|壁|かべ|wall',
  'n4|一度|いちど|once, one time',
  'n4|お礼|おれい|expression of gratitude; thanking; gift of appreciation; bow',
  'n4|親切|しんせつ|kindness',
  'n4|知らせる|しらせる|to notify',
  'n4|歯医者|はいしゃ|dentist',
  'n4|熱心|ねっしん|enthusiasm',
  'n4|始める|はじめる|to start, to begin',
  'n4||もらう|to receive',
  'n4|泣く|なく|to cry',
  'n4|治る|なおる|to get better; to recover from illness (v.i.)',
  'n4|熱|ねつ|fever, temperature',
  'n4|お祭り|おまつり|festival',
  'n4|水道|すいどう|water service, water line',
  'n4|匂い|におい|odor, smell',
  'n4||ベル|bell',
  'n4|赤ん坊|あかんぼう|baby',
  'n4||おかしい|strange; odd; funny',
  'n4|事故|じこ|accident',
  'n4|変|へん|strange, odd',
  'n4|辞典|じてん|encyclopedia, reference book',
  'n4|残る|のこる|to remain (v.i.), to be left',
  'n4|立てる|たてる|to stand (something) up, to erect (something)',
  'n4||くれる|to give, to do for',
  'n4|原因|げんいん|cause, origin, source',
  'n4|驚く|おどろく|to be surprised, to be astonished',
  'n4|祖母|そぼ|grandmother',
  'n4|場所|ばしょ|place, location',
  'n4|答|こたえ|answer, response',
  'n4||もちろん|certainly, of course',
  'n4|漬ける|つける|to soak, to moisten, to pickle',
  'n4|受付|うけつけ|reception(ist) desk',
  'n4|内|うち|within, inside',
  'n4||スクリーン|screen',
  'n4|増える|ふえる|to increase, to multiply',
  'n4||または|or, otherwise',
  'n4||けがする|injury (to animate object), hurt',
  'n4|以下|いか|less than, below',
  'n4|選ぶ|えらぶ|to choose; to select',
  'n4|心|こころ|heart, mind',
  'n4||サラダ|salad',
  'n4|届ける|とどける|to deliver (v.t.)',
  'n4|挨拶|あいさつする|greet(ing)',
  'n4|景色|けしき|scenery, landscape',
  'n4|確か|たしか|if I remember correctly; certain, definite',
  'n4||ステーキ|steak',
  'n4|食料品|しょくりょうひん|foodstuff, groceries',
  'n4|森|もり|forest',
  'n4|以内|いない|within, less (no more) than',
  'n4|予定|よてい|plans, arrangement, schedule',
  'n4||オーバー|overcoat; over, exceeding, exaggeration',
  'n4|乾く|かわく|to get dry',
  'n4|石|いし|stone',
  'n4|思い出す|おもいだす|to recall, to remember',
  'n4|踊る|おどる|to dance',
  'n4|細かい|こまかい|small; fine, minute',
  'n4|塗る|ぬる|to paint, to plaster',
  'n4|ご主人|ごしゅじん|(your, her) husband',
  'n4|珍しい|めずらしい|unusual, rare',
  'n4|用|よう|errand, task, business (to take care of)',
  'n4|公務員|こうむいん|government worker, public servant',
  'n4|お嬢さん|おじょうさん|(someone\'s) daughter (polite)',
  'n4|用意|ようい|preparation',
  'n4|探す|さがす|to search, to seek, to look for',
  'n4|形|かたち|shape',
  'n4|運転|うんてんする|driving',
  'n4||すっかり|all, completely',
  'n4||アナウンサー|announcer',
  'n4|お土産|おみやげ|souvenir',
  'n4|消しゴム|けしゴム|eraser',
  'n4|旅館|りょかん|a Japanese inn',
  'n4|海岸|かいがん|coast, seashore',
  'n4|寂しい|さびしい|lonely, lonesome',
  'n4|火|ひ|fire',
  'n4|育てる|そだてる|to raise (v.t.); to bring up',
  'n4|味噌|みそ|miso, bean paste',
  'n4|お祝い|おいわい|congratulation, celebration',
  'n4|乗り物|のりもの|vehicle',
  'n4|案内|あんないする|information, guidance',
  'n4|通う|かよう|to go back and forth; to commute',
  'n4|連れる|つれる|to lead, to take (a person)',
  'n4|技術|ぎじゅつ|technique, technology, skill',
  'n4|小鳥|ことり|small bird',
  'n4|下宿|げしゅく|lodging, boarding house',
  'n4||ジャム|jam',
  'n4|招待|しょうたいする|invitation',
  'n4|鏡|かがみ|mirror',
  'n4||はず|it should be so',
  'n4|法律|ほうりつ|law',
  'n4|進む|すすむ|to advance, to proceed',
  'n4|楽む|たのしむ|to enjoy',
  'n4|貿易|ぼうえき|trade',
  'n4|反対|はんたい|oppose, opposition, resistance',
  'n4||おる|-- extra-modest expression for いる --',
  'n4|申す|もうす|-- extra-modest (humble) expression for 言う (いう) --',
  'n4|試験|しけん|an exam',
  'n4|真面目|まじめ|diligent, serious',
  'n4|店員|てんいん|clerk; shop-employee',
  'n4|泊まる|とまる|to stay (over night) (v.i.)',
  'n4||よろしい|(hon.) good, OK, all right',
  'n4|今夜|こんや|this evening, tonight',
  'n4||おつり|change; balance of money returned to the purchaser',
  'n4||チェックする|check',
  'n4|会話|かいわ|conversation',
  'n4|空気|くうき|air, atmosphere',
  'n4|交通|こうつう|traffic, transportation',
  'n4||ワープロ|word processor',
  'n4|喜ぶ|よろこぶ|to rejoice, to be delighted, to be glad',
  'n4|急行|きゅうこう|express train or bus',
  'n4|皆|みな|everyone',
  'n4|味|あじ|flavor, taste',
  'n4|空港|くうこう|airport',
  'n4|手袋|てぶくろ|glove(s)',
  'n4|校長|こうちょう|principal, headmaster',
  'n4||ごちそう|feast, treating (someone)',
  'n4|踊り|おどり|dance',
  'n4|興味|きょうみ|interest (in something)',
  'n4|引っ越す|ひっこす|to move to a new place of residence',
  'n4|冷房|れいぼう|cooling, air conditioning',
  'n4|都合|つごう|circumstances, convenience',
  'n4|遠慮|えんりょする|restraint, reserve, hesitate',
  'n4|亡くなる|なくなる|to pass away',
  'n4|科学|かがく|science',
  'n4||はっきり|clearly, distinctly',
  'n4|差し上げる|さしあげる|-- humble expression for あげる --',
  'n4|気持ち|きもち|feeling, sensation, mood',
  'n4|祖父|そふ|grandfather',
  'n4|港|みなと|harbor, port',
  'n4|予約|よやく|reservation',
  'n4|凄い|すごい|terrific, great',
  'n4|入学|にゅうがくする|entry to school or university',
  'n4|片付ける|かたづける|to (clean) tidy up (v.t.), to put away',
  'n4|写す|うつす|to copy (v.t.); to photograph',
  'n4||パソコン|(personal) computer',
  'n4|部長|ぶちょう|department (division) manager',
  'n4|火事|かじ|fire',
  'n4|足す|たす|to add (numbers)',
  'n4|教会|きょうかい|church',
  'n4|彼ら|かれら|they (usually male)',
  'n4|一杯|いっぱい|full, to the utmost',
  'n4||アメリカ|America, U.S.A.',
  'n4|男性|だんせい|man; male',
  'n4|理由|りゆう|reason',
  'n4|生産|せいさんする|production; to produce',
  'n4|着物|きもの|kimono; Japanese traditional dress',
  'n4||おもちゃ|a toy',
  'n4|暮れる|くれる|to get dark, to come to an end',
  'n4|釣る|つる|to fish',
  'n4|打つ|うつ|to hit, to strike',
  'n4||あんな|such, like that',
  'n4|謝る|あやまる|to apologize',
  'n4|昼間|ひるま|daytime, during the day',
  'n4|教育|きょういく|education',
  'n4|女性|じょせい|woman',
  'n4|米|こめ|uncooked rice',
  'n4|邪魔|じゃま|hindrance, intrusion',
  'n4|国際|こくさい|international',
  'n4|隅|すみ|corner',
  'n4|伺う|うかがう|humble form of 行く (いく), 聞く (きく) and 来る (くる)',
  'n4|再来週|さらいしゅう|the week after next',
  'n4|夢|ゆめ|a dream',
  'n4|喉|のど|throat',
  'n4|最近|さいきん|recently, nowadays, in recent years, most recent, latest',
  'n4|周り|まわり|surroundings',
  'n4|歴史|れきし|history',
  'n4|不便|ふべん|inconvenience',
  'n4|血|ち|blood',
  'n4|毛|け|hair, fur',
  'n4||ひどい|terrible, awful, unfair, cruel',
  'n4|例えば|たとえば|for example, e.g.',
  'n4|中々|なかなか|very, considerably, quite',
  'n4|随分|ずいぶん|extremely',
  'n4|押し入れ|おしいれ|closet',
  'n4|電灯|でんとう|electric light',
  'n4|叱る|しかる|to scold',
  'n4||サンダル|sandal',
  'n4||びっくりする|to be surprised',
  'n4||うまい|delicious; skillful; fortunate',
  'n4|変える|かえる|to change, to alter, to vary',
  'n4|講堂|こうどう|auditorium',
  'n4|子|こ|child',
  'n4|沸かす|わかす|to boil',
  'n4||レジ|register',
  'n4||しばらく|little while',
  'n4|特に|とくに|particularly',
  'n4|空く|あく|to open, to become empty (vacant)',
  'n4|計画|けいかくする|plan, project, schedule',
  'n4|通り|とおり|~ Street, ~ Avenue',
  'n4|下着|したぎ|underwear',
  'n4|経済|けいざい|economics, finance, economy',
  'n4||こう|like this, this way',
  'n4|是非|ぜひ|certainly, by all means; without fail',
  'n4|裏|うら|reverse side, back',
  'n4|為|ため|good, advantage, in order to',
  'n4||おいでになる|(hon.) to be',
  'n4|変わる|かわる|to change (v.i.), to be transformed, to vary',
  'n4|以外|いがい|other than, with the exception of, excepting',
  'n4|済む|すむ|to finish, to end',
  'n4||ハンバーグ|hamburger steak',
  'n4|市|し|city',
  'n4|引き出し|ひきだし|drawer',
  'n4|遊び|あそび|play',
  'n4|支度|したくする|preparation',
  'n4|見える|みえる|to be visible; -- polite verb meaning 来る (くる) --',
  'n4|十分|じゅうぶん|enough',
  'n4|音|おと|sound, note',
  'n4||きっと|surely, definitely, undoubtedly, certainly',
  'n4||まず|first (of all), to start with',
  'n4|遠く|とおく|far away, distant',
  'n4|大体|だいたい|approximately; in most cases; in general; to begin with...',
  'n4|折れる|おれる|to break, to be folded, to give in; to turn (a corner)',
  'n4|正しい|ただしい|correct',
  'n4|輸入|ゆにゅう|import',
  'n4|返事|へんじ|reply, answer',
  'n4|都|と|metropolitan',
  'n4|産業|さんぎょう|industry',
  'n4|伝える|つたえる|to convey (a message); to tell, to report',
  'n4|説明|せつめい|explanation',
  'n4|島|しま|island',
  'n4|道具|どうぐ|tool',
  'n4|滑る|すべる|to slide, to slip',
  'n4||それほど|to that degree; extent',
  'n4|以上|いじょう|more than; this is all',
  'n4|特急|とっきゅう|limited express (train faster than an express)',
  'n4||プレゼント|present, gift',
  'n4|妻|つま|wife (humble)',
  'n4|帰り|かえり|return, coming back',
  'n4|具合|ぐあい|condition, state, health',
  'n4|堅; 硬; 固い|かたい|solid, hard, firm',
  'n4|駐車場|ちゅうしゃじょう|parking lot',
  'n4||スーツ|suit',
  'n4|危険|きけん|danger, risk, hazard',
  'n4|髪|かみ|hair',
  'n4|天気予報|てんきよほう|weather forecast',
  'n4|彼女|かのじょ|girlfriend; she',
  'n4|間|あいだ|space, interval',
  'n4|卒業|そつぎょう|graduation',
  'n4||それで|and (conj.), thereupon, because of that',
  'n4|枝|えだ|branch, twig',
  'n4|専門|せんもん|major; speciality',
  'n4||そろそろ|gradually, soon',
  'n4|送る|おくる|to send, to dispatch',
  'n4||あげる|to give',
  'n4|騒ぐ|さわぐ|to make noise, to clamor',
  'n4|尋ねる|たずねる|to inquire (same as 質問する)',
  'n4|放送|ほうそうする|broadcasting',
  'n4|政治|せいじ|politics',
  'n4|市民|しみん|citizen',
  'n4||ファックス|fax',
  'n4|負ける|まける|to lose (a game) (v.i.), to be defeated',
  'n4|指輪|ゆびわ|(finger) ring',
  'n4|田舎|いなか|rural, countryside',
  'n4|見つける|みつける|to discover, to find (v.t.)',
  'n4|高校生|こうこうせい|high school student',
  'n4|講義|こうぎ|a lecture',
  'n4||そんなに|so much, like that',
  'n4|昼休み|ひるやすみ|lunch break, noon recess',
  'n4|忘れ物|わすれもの|lost article, something forgotten',
  'n4|下りる|おりる|to get down, to go; come down',
  'n4|腕|うで|arm (in reference to body)',
  'n4|訳|わけ|reason; explanation',
  'n4|承知|しょうちする|consent, acceptance',
  'n4|日記|にっき|diary, journal',
  'n4|似る|にる|to resemble, to be similar',
  'n4|暖房|だんぼう|heating',
  'n4|留守|るす|absence; not at home',
  'n4|割合|わりあい|rate, ratio, percentage',
  'n4|寺|てら|Buddhist temple',
  'n4|慣れる|なれる|to grow accustomed to',
  'n4|普通|ふつう|common; usual',
  'n4|手伝う|てつだう|to help',
  'n4||なるほど|I see; I now understand',
  'n4||くださる|(hon.) to give, to confer',
  'n4|息子|むすこ|(humble) son',
  'n4|お子さん|おこさん|(someone else\'s) child (polite)',
  'n4|会場|かいじょう|venue, meeting place',
  'n4|笑う|わらう|to laugh, to smile',
  'n4|運ぶ|はこぶ|to transport, to carry',
  'n4|文学|ぶんがく|literature',
  'n4|光|ひかり|light',
  'n4|お見舞い|おみまい|calling on someone who is ill, visit',
  'n4|席|せき|a seat',
  'n4|ご存じ|ごぞんじ|knowing, acquaintance',
  'n4|下る|さがる|to descend, to drop, to fall',
  'n4|字|じ|letter; character',
  'n4||アジア|Asia',
  'n4|褒める|ほめる|to praise; to say nice things',
  'n4|空く|すく|to be empty (in reference to people), to be less crowded',
  'n4||あ|Ah',
  'n4|最も|もっとも|most',
  'n4|合う|あう|to fit, to match',
  'n4|最後|さいご|last, end',
  'n4|値段|ねだん|price',
  'n4|退院|たいいんする|leaving hospital',
  'n4|展覧会|てんらんかい|exhibition',
  'n4|久しぶり|ひさしぶり|it has been a long time; for the first time in a long time',
  'n4||カーテン|curtain',
  'n4|汽車|きしゃ|train (steam)',
  'n4|遅れる|おくれる|to (be) become late',
  'n4|見つかる|みつかる|to be found (v.i.), to be discovered',
  'n4|召し上がる|めしあがる|-- honorific form of 食べる (たべる) and 飲む (のむ) --',
  'n4|太る|ふとる|to gain weight',
  'n4|注射|ちゅうしゃ|injection',
  'n4|様|よう|way, manner, kind',
  'n4|最初|さいしょ|beginning, first',
  'n4|安心|あんしん|peace of mind, relief',
  'n4|直る|なおる|to be fixed',
  'n4|集める|あつめる|to collect, to gather (v.t.), to assemble',
  'n4|直す|なおす|to correct (v.t.); to fix',
  'n4|続く|つづく|to be continued',
  'n4|先輩|せんぱい|senior members of a group',
  'n4|約束|やくそく|arrangement, appointment, promise',
  'n4|世話|せわする|looking after; to look after',
  'n4|近所|きんじょ|neighborhood',
  'n4|将来|しょうらい|(in the) future; prospects',
  'n4|億|おく|hundred million',
  'n4|数学|すうがく|mathematics',
  'n4|文化|ぶんか|culture',
  'n4|払う|はらう|to pay',
  'n4|習慣|しゅうかん|custom (in reference to culture)',
  'n4|焼ける|やける|to burn, to be roasted',
  'n4|君|きみ|you (informal for men)',
  'n4|冷える|ひえる|to grow cold, to cool down',
  'n4|点く|つく|to be started, to be switched on',
  'n4|この間|このあいだ|the other day, recently',
  'n4|格好|かっこう|appearance, manner, shape, form, posture',
  'n4|続ける|つづける|to continue, to keep up',
  'n4|落す|おとす|to drop, to lose',
  'n4|明日|あす|tomorrow',
  'n4|出発|しゅっぱつする|departure',
  'n4|拝見|はいけんする|(humble) (polite) seeing, look at',
  'n4|割れる|われる|to break',
  'n4|背中|せなか|back (of body)',
  'n4|新聞社|しんぶんしゃ|newspaper company',
  'n4||いじめる|to bully, to torment',
  'n4||おっしゃる|-- honorific expression for いう --',
  'n4|眠い|ねむい|sleepy, drowsy',
  'n4|濡れる|ぬれる|to get wet',
  'n4|倒れる|たおれる|to collapse, to break down',
  'n4||アクセサリー|accessory',
  'n4|考える|かんがえる|to think (about); to consider',
  'n4|向かう|むかう|to face, to go towards',
  'n4|自由|じゆう|freedom',
  'n4|仕方|しかた|way (of doing something)',
  'n4|首|くび|neck',
  'n4|程|ほど|degree, extent',
  'n4|代わり|かわり|substitute, replacement',
  'n4|失敗|しっぱい|failure, mistake',
  'n4|工業|こうぎょう|(manufacturing) industry',
  'n4|移る|うつる|to move (from a house); to transfer (from a department); to...',
  'n4||スーツケース|suitcase',
  'n4||ひげ|beard',
  'n4|研究室|けんきゅうしつ|the professor\'s office; laboratory',
  'n4|工場|こうじょう|factory',
  'n4|紹介|しょうかい|an introduction',
  'n4|舟|ふね|ship, boat',
  'n4|動く|うごく|to move',
  'n4||コンサート|concert',
  'n4|虫|むし|insect',
  'n4|優しい|やさしい|kind (person), gentle (person), easy (problem)',
  'n4|植える|うえる|to plant',
  'n4|両方|りょうほう|both sides, both parties',
  'n4|汚れる|よごれる|to become dirty',
  'n4|水泳|すいえい|swimming',
  'n4|経験|けいけんする|experience',
  'n4|勝つ|かつ|to win',
  'n4|砂|すな|sand',
  'n4|警察|けいさつ|police; police station',
  'n4|取り替える|とりかえる|to exchange, to replace',
  'n4|急ぐ|いそぐ|to hurry, to be in a hurry, to rush',
  'n4|簡単|かんたん|simple',
  'n4|参る|まいる|humble expression for 行く and 来る',
  'n4|全然|ぜんぜん|not at all; wholly, entirely',
  'n4|特別|とくべつ|special',
  'n4|復習|ふくしゅう|review (of lessons), revision',
  'n4|間に合う|まにあう|to be in time for',
  'n4|役に立つ|やくにたつ|to be helpful, to be useful',
  'n4||もうすぐ|very soon; in a few moments; days',
  'n4|真中|まんなか|middle, center',
  'n4|戻る|もどる|to return (v.i.); to come back',
  'n4|研究|けんきゅう|study, research, investigation',
  'n4||ケーキ|cake',
  'n4|草|くさ|grass',
  'n4|込む|こむ|to be crowded',
  'n4|この頃|このごろ|these days, nowadays',
  'n4|訪ねる|たずねる|to visit',
  'n4|下げる|さげる|to lower (v.t.); to hang',
  'n4|花見|はなみ|cherry-blossom viewing',
  'n4|途中|とちゅう|on the way, midway',
  'n4|入院|にゅういんする|hospitalization',
  'n4|乗り換える|のりかえる|to transfer (trains), to change (bus, train, etc.)',
  'n4|別れる|わかれる|to part from, to separate',
  'n4|安全|あんぜん|safety, security',
  'n4|看護婦|かんごふ|(female) nurse',
  'n4|見物|けんぶつ|sightseeing',
  'n4|相談|そうだんする|consultation',
  'n4||ガソリンスタンド|gas station, service station',
  'n4||テニス|tennis',
  'n4|眠る|ねむる|to sleep',
  'n4|上がる|あがる|to rise, to go up',
  'n4|翻訳|ほんやく|translation',
  'n4|食事|しょくじする|meal',
  'n4|お陰|おかげ|thanks or owing to',
  'n4|娘|むすめ|daughter (humble)',
  'n4|湯|ゆ|hot water',
  'n4|競争|きょうそう|competition, contest',
  'n4|会議|かいぎ|business meeting; conference',
  'n4|湖|みずうみ|lake',
  'n4|集まる|あつまる|to gather (v.i.), to collect',
  'n4|生活|せいかつする|living, life; to live',
  'n4|糸|いと|thread',
  'n4|関係|かんけい|relation(ship), connection',
  'n4||ピアノ|piano',
  'n4|番組|ばんぐみ|broadcast program',
  'n4|急|きゅう|urgent, sudden; steep',
  'n4|棚|たな|shelves, rack',
  'n4|木綿|もめん|cotton',
  'n4|輸出|ゆしゅつする|export',
  'n4||タイプ|type, style',
  'n4||すり|pickpocket',
  'n4|嬉しい|うれしい|to be happy; to be glad',
  'n4||アルコール|alcohol',
  'n4||ソフト|soft; soft hat; software',
  'n4|神社|じんじゃ|Shinto shrine',
  'n4|大分|だいぶ|fairly well, to a large extent, considerably, pretty much',
  'n4|楽しみ|たのしみ|pleasure, joy',
  'n4|趣味|しゅみ|hobby; pastime',
  'n4|電報|でんぽう|telegram',
  'n4|家内|かない|(one\'s own) wife',
  'n4|指|ゆび|finger',
  'n4||これから|from now on, after this',
  'n4||たまに|occasionally',
  'n4|社会|しゃかい|society',
  'n3|作法|さほう|manners, etiquette, propriety',
  'n3|様々|さまざま|varied, various',
  'n3|冷ます|さます|to cool, to let cool',
  'n3|覚ます|さます|to awaken',
  'n3|冷める|さめる|to become cool, to wear off',
  'n3|覚める|さめる|to wake, to wake up',
  'n3|左右|さゆう|left and right; influence',
  'n3|皿|さら|plate, dish',
  'n3|更に|さらに|furthermore, moreover',
  'n3|去る|さる|to leave, to go away',
  'n3|猿|さる|monkey',
  'n3|騒ぎ|さわぎ|uproar, disturbance',
  'n3|参加|さんか|participation',
  'n3|参考|さんこう|reference, consultation',
  'n3|賛成|さんせい|approval, agreement',
  'n3|酸性|さんせい|acidity',
  'n3|酸素|さんそ|oxygen',
  'n3|氏|し|family name, lineage',
  'n3|詩|し|poem; poetry',
  'n3|幸せ|しあわせ|happiness, blessing',
  'n3||ジーンズ|jeans',
  'n3|ジェット機|ジェットき|jet plane',
  'n3|四角|しかく|square',
  'n3|直に|じかに|immediately, readily, directly',
  'n3||しかも|moreover, furthermore, besides, plus',
  'n3|四季|しき|four seasons',
  'n3|直|じき|immediately, soon, shortly',
  'n3|時期|じき|time, season, period',
  'n3|支給|しきゅう|payment, allowance',
  'n3|至急|しきゅう|urgent, pressing',
  'n3||しきりに|frequently, repeatedly, eagerly',
  'n3|刺激|しげき|stimulus, impetus, incentive',
  'n3|資源|しげん|resources',
  'n3|事件|じけん|event, affair, incident',
  'n3|時刻|じこく|time, hour',
  'n3|自殺|じさつ|suicide',
  'n3|事実|じじつ|fact, truth, reality',
  'n3|支出|ししゅつ|expenditure, expenses',
  'n3|事情|じじょう|circumstances, situation, reasons',
  'n3|詩人|しじん|poet',
  'n3|自身|じしん|oneself',
  'n3|沈む|しずむ|to sink; to feel depressed',
  'n3|自然|しぜん|nature, spontaneous',
  'n3|思想|しそう|thought, idea',
  'n3|舌|した|tongue',
  'n3|次第|しだい|order; circumstances; immediate(ly)',
  'n3|従う|したがう|to abide (by the rules), to obey',
  'n3||したがって|therefore, consequently',
  'n3|親しい|したしい|intimate, close (e.g., friend)',
  'n3|質|しつ|quality, nature (of person)',
  'n3|失業|しつぎょう|unemployment',
  'n3|湿気|しっけ|moisture, humidity, dampness',
  'n3|実験|じっけん|lab work; experiment',
  'n3|実現|じつげん|implementation, materialization, realization',
  'n3|実行|じっこう|practice, execution (e.g., program), realization',
  'n3|実際|じっさい|in fact; in actuality',
  'n3|実施|じっし|enforcement, carry out, operation',
  'n3|湿度|しつど|humidity',
  'n3||じっと|patiently, quietly',
  'n3|実に|じつに|indeed, truly, surely',
  'n3|実は|じつは|actually; in fact',
  'n3|失望|しつぼう|disappointment, despair',
  'n3|実力|じつりょく|ability; force',
  'n3|支店|してん|branch store (office)',
  'n3|指導|しどう|leadership, guidance, coaching',
  'n3|自動|じどう|automatic, self-motion',
  'n3|児童|じどう|children, juvenile',
  'n3|品|しな|thing, article, goods',
  'n3|支配|しはい|rule, control, direction',
  'n3|芝居|しばい|play, drama',
  'n3||しばしば|often, again and again, frequently',
  'n3|芝生|しばふ|lawn',
  'n3|支払|しはらい|payment',
  'n3|支払う|しはらう|to pay',
  'n3|死亡|しぼう|death',
  'n3|資本|しほん|funds, capital',
  'n3|姉妹|しまい|sisters',
  'n3|自慢|じまん|pride, boast',
  'n3|地味|じみ|quiet, plain, conservative',
  'n3|示す|しめす|to show, to indicate',
  'n3|占める|しめる|to take up; to account for',
  'n3|湿る|しめる|to be wet, to be damp',
  'n3|下|しも|under, below, beneath',
  'n3|霜|しも|frost',
  'n3|借金|しゃっきん|debt, loan, liabilities',
  'n3||しゃべる|to talk, to chat, to chatter (same as 話す (はなす))',
  'n3|週|しゅう|week',
  'n3|州|しゅう|state, province',
  'n3|銃|じゅう|gun',
  'n3|周囲|しゅうい|surroundings, circumference, environs',
  'n3|収穫|しゅうかく|harvest, crop, ingathering',
  'n3|宗教|しゅうきょう|religion',
  'n3|重視|じゅうし|importance, stress',
  'n3|就職|しゅうしょく|finding employment',
  'n3||ジュース|juice, soft drink; deuce',
  'n3|修正|しゅうせい|amendment, correction',
  'n3|重体|じゅうたい|seriously ill, critical state',
  'n3|渋滞|じゅうたい|congestion (e.g., traffic), delay',
  'n3|重大|じゅうだい|serious, important',
  'n3|住宅|じゅうたく|resident, housing',
  'n3|集団|しゅうだん|group, mass',
  'n3|集中|しゅうちゅう|concentration, focusing the mind',
  'n3|収入|しゅうにゅう|income, revenue',
  'n3|住民|じゅうみん|inhabitants, residents',
  'n3|重要|じゅうよう|important, essential',
  'n3|修理|しゅうり|repairing, mending',
  'n3|主義|しゅぎ|doctrine, cause, principle',
  'n3|宿泊|しゅくはく|lodging',
  'n3|手術|しゅじゅつ|surgical operation',
  'n3|首相|しゅしょう|Prime Minister',
  'n3|手段|しゅだん|means, way, measure',
  'n3|主張|しゅちょう|claim, insistence, assertion',
  'n3|出場|しゅつじょう|participation',
  'n3|出身|しゅっしん|come from',
  'n3|出版|しゅっぱん|publication',
  'n3|首都|しゅと|capital city',
  'n3|主婦|しゅふ|housewife',
  'n3|主要|しゅよう|chief, main',
  'n3|需要|じゅよう|demand',
  'n3|種類|しゅるい|variety, kind',
  'n3|順|じゅん|order, turn',
  'n3|瞬間|しゅんかん|moment, second',
  'n3|順調|じゅんちょう|doing well',
  'n3|順番|じゅんばん|turn (in line), order of things',
  'n3|使用|しよう|use (same as 使うこと (つかうこと)), application, employment, utilization',
  'n3|小|しょう|small',
  'n3|章|しょう|chapter, section; medal',
  'n3|賞|しょう|prize, award',
  'n3|上|じょう|first volume; superior quality; governmental',
  'n3|障害|しょうがい|obstacle, impediment',
  'n3|奨学金|しょうがくきん|scholarship',
  'n3|乗客|じょうきゃく|passenger',
  'n3|上京|じょうきょう|proceeding to the capital (Tokyo)',
  'n3|状況|じょうきょう|state of affairs, situation',
  'n3|条件|じょうけん|conditions, terms',
  'n3|正午|しょうご|noon, mid-day',
  'n3|正直|しょうじき|honesty, integrity, frankness',
  'n3|常識|じょうしき|common sense',
  'n3|少女|しょうじょ|young girl',
  'n3|少々|しょうしょう|a little; short (time) (formal for 少し (すこし))',
  'n3|症状|しょうじょう|symptoms, condition',
  'n3|生じる|しょうじる|to occur, to arise, to be generated',
  'n3|状態|じょうたい|condition, situation',
  'n3|上達|じょうたつ|improvement, advance',
  'n3|冗談|じょうだん|a joke',
  'n3|上等|じょうとう|first class, very good',
  'n3|衝突|しょうとつ|collision, conflict',
  'n3|商人|しょうにん|trader, shopkeeper, merchant',
  'n3|承認|しょうにん|recognition, approval',
  'n3|少年|しょうねん|boys, juveniles',
  'n3|商売|しょうばい|trade, business, commerce',
  'n3|消費|しょうひ|consumption, expenditure',
  'n3|商品|しょうひん|commodity, merchandise',
  'n3|賞品|しょうひん|prize, trophy',
  'n3|消防|しょうぼう|fire fighting, fire department',
  'n3|情報|じょうほう|information, (military) intelligence',
  'n3|証明|しょうめい|proof, verification',
  'n3|省略|しょうりゃく|omission, abbreviation, abridgment',
  'n3|女王|じょおう|queen',
  'n3|職|しょく|employment',
  'n3|職業|しょくぎょう|occupation, business',
  'n3|食卓|しょくたく|dining table',
  'n3|食品|しょくひん|foodstuff',
  'n3|植物|しょくぶつ|plant, vegetation',
  'n3|食物|しょくもつ|food, foodstuff',
  'n3|食欲|しょくよく|appetite (for food)',
  'n3|食料|しょくりょう|food',
  'n3|食糧|しょくりょう|provisions, rations',
  'n3|書斎|しょさい|study, den',
  'n3|女子|じょし|woman, girl',
  'n3|助手|じょしゅ|helper, assistant',
  'n3|徐々に|じょじょに|slowly, little by little',
  'n3|署名|しょめい|signature',
  'n3|書物|しょもつ|books',
  'n3|女優|じょゆう|actress',
  'n3|処理|しょり|processing, treatment, disposition',
  'n3|書類|しょるい|documents, official papers',
  'n3|知らせ|しらせ|notice',
  'n3|尻|しり|buttocks, bottom',
  'n3|知合い|しりあい|acquaintance',
  'n3|印|しるし|mark; symbol; evidence',
  'n3|城|しろ|castle',
  'n3|進学|しんがく|going on to university',
  'n3|神経|しんけい|nerve, sensitivity',
  'n3|真剣|しんけん|seriousness, earnestness',
  'n3|信仰|しんこう|(religious) faith, belief',
  'n3|信号|しんごう|traffic lights, signal, semaphore',
  'n3|人工|じんこう|artificial, man made, human work,',
  'n3|深刻|しんこく|serious',
  'n3|診察|しんさつ|medical examination (of a patient)',
  'n3|人種|じんしゅ|race (of people)',
  'n3|信じる|しんじる|to believe',
  'n3|人生|じんせい|(human) life (e.g., conception to death)',
  'n3|親戚|しんせき|relative(s)',
  'n3|新鮮|しんせん|fresh',
  'n3|心臓|しんぞう|heart',
  'n3|身体|しんたい|the body',
  'n3|身長|しんちょう|height (of body), stature',
  'n3|慎重|しんちょう|careful, prudent, cautious',
  'n3|審判|しんぱん|umpire, referee, judgment',
  'n3|人物|じんぶつ|character, personality, talented man',
  'n3|進歩|しんぽ|improvement, progress, development',
  'n3|親友|しんゆう|close friend, buddy',
  'n3|信用|しんよう|confidence, dependence',
  'n3|信頼|しんらい|reliance, trust, confidence',
  'n3|心理|しんり|mentality',
  'n3|人類|じんるい|mankind, humanity',
  'n3|巣|す|nest, breeding place',
  'n3|酢|す|vinegar',
  'n3|図|ず|figure, drawing, illustration',
  'n3|水準|すいじゅん|level, standard',
  'n3|推薦|すいせん|recommendation',
  'n3||スイッチ|switch',
  'n3|睡眠|すいみん|sleep',
  'n3|数|すう|number, figure',
  'n3|数字|すうじ|numeral, figure',
  'n3||スープ|(Western) soup',
  'n3|末|すえ|the end of, powder',
  'n3|姿|すがた|figure, shape, appearance',
  'n3||スキー|ski',
  'n3|救う|すくう|to rescue from, to help out of',
  'n3||すくなくとも|at least',
  'n3|優れる|すぐれる|to surpass, to outstrip, to excel',
  'n3||スケート|skate(s), skating',
  'n3||スケジュール|schedule',
  'n3|少しも|すこしも|anything of, not one bit',
  'n3|過ごす|すごす|to pass, to spend (time)',
  'n3|筋|すじ|muscle, string, line',
  'n3|進める|すすめる|to advance, to promote, to hasten',
  'n3|勧める|すすめる|to urge (someone) to do (something), to recommend',
  'n3||スター|star',
  'n3||スタイル|style',
  'n3||スタンド|stand',
  'n3|頭痛|ずつう|headache',
  'n3||ずっと|for a long time; all the time; consecutively',
  'n3||すっぱい|sour, acid',
  'n3||すてき|lovely, great',
  'n3|既に|すでに|already (same as もう)',
  'n3||すなわち|that is, namely, e.g.',
  'n3||スピーチ|speech',
  'n3|全て|すべて|all, the whole, entirely',
  'n3|済ませる|すませる|to be finished',
  'n3|角|すみ|corner',
  'n3|墨|すみ|ink',
  'n3|澄む|すむ|to clear (e.g., weather), to become transparent',
  'n3|清む|すむ|to clear (e.g., weather), to become transparent',
  'n3|刷る|する|to print',
  'n3|為る|する|to do, to attempt',
  'n3|鋭い|するどい|pointed, sharp',
  'n3|すれ違う|すれちがう|to pass by one another',
  'n3||ずれる|move, off the point',
  'n3|正|せい|(logical) true, regular',
  'n3|生|せい|birth',
  'n3|性|せい|sex, gender',
  'n3|姓|せい|surname, family name',
  'n3|所為|せい|cause, reason, fault',
  'n3|税|ぜい|tax',
  'n3|性格|せいかく|character, personality',
  'n3|正確|せいかく|accurate, punctuality, exact',
  'n3|世紀|せいき|century',
  'n3|請求|せいきゅう|claim, demand, request',
  'n3|税金|ぜいきん|tax, duty',
  'n3|清潔|せいけつ|clean',
  'n3|制限|せいげん|restriction, restraint, limitation',
  'n3|成功|せいこう|success, hit',
  'n3|正式|せいしき|official, formal',
  'n3|性質|せいしつ|nature, property, disposition',
  'n3|精神|せいしん|mind, soul, spirit',
  'n3|成人|せいじん|adult',
  'n3|精々|せいぜい|at the most, at best',
  'n3|成績|せいせき|grade (i.e., on a test), academic record',
  'n3|製造|せいぞう|manufacture, production',
  'n3|贅沢|ぜいたく|luxury, extravagance',
  'n3|成長|せいちょう|growth',
  'n3|生長|せいちょう|growth',
  'n3|制度|せいど|system, institution',
  'n3|青年|せいねん|youth, young man',
  'n3|生年月日|せいねんがっぴ|birth date',
  'n3|製品|せいひん|manufactured goods, finished goods',
  'n3|政府|せいふ|government, administration',
  'n3|生物|せいぶつ|living thing, organism',
  'n3|生命|せいめい|life',
  'n3|整理|せいり|sorting, arrangement',
  'n3|咳|せき|cough',
  'n3|石炭|せきたん|coal',
  'n3|責任|せきにん|duty, responsibility',
  'n3|石油|せきゆ|oil, petroleum, kerosene',
  'n3|世間|せけん|world, society',
  'n3|説|せつ|theory',
  'n3|積極的|せっきょくてき|positive, active, proactive',
  'n3|設計|せっけい|plan, design',
  'n3|絶対|ぜったい|definitely, without fail, absoluteness',
  'n3||セット|set',
  'n3|愛|あい|love',
  'n3|相変わらず|あいかわらず|as ever, as usual',
  'n3|愛情|あいじょう|love, affection',
  'n3|合図|あいず|sign, signal',
  'n3||アイスクリーム|ice cream',
  'n3|愛する|あいする|to love',
  'n3|相手|あいて|partner; addressee; the person you are talking to',
  'n3||あいにく|unfortunately',
  'n3|遭う|あう|to meet, to encounter (undesirable nuance)',
  'n3||アウト|out',
  'n3|明かり|あかり|lamplight, light (in general)',
  'n3|空き|あき|vacancy, opening, space',
  'n3|明らか|あきらか|obvious, clear',
  'n3|諦める|あきらめる|to give up, to abandon',
  'n3|飽きる|あきる|to get tired of, to lose interest in',
  'n3|握手|あくしゅ|handshake',
  'n3|悪魔|あくま|devil, demon, evil spirit',
  'n3|明ける|あける|to dawn, to become daylight',
  'n3|揚げる|あげる|to lift, to fry',
  'n3|挙げる|あげる|to raise; to list, to cite',
  'n3|預かる|あずかる|to keep (something) for (someone)',
  'n3|預ける|あずける|to give into custody, to deposit',
  'n3|汗|あせ|sweat, perspiration',
  'n3|与える|あたえる|to give',
  'n3|温かい|あたたかい|warm',
  'n3|暖まる|あたたまる|to warm up',
  'n3|温まる|あたたまる|to warm oneself, to get warm',
  'n3|暖める|あたためる|to warm (up to someone/something), to heat (up to...',
  'n3|温める|あたためる|to warm, to heat',
  'n3|辺り|あたり|vicinity, nearby',
  'n3|当たり前|あたりまえ|usual, common, obvious',
  'n3|当たる|あたる|to be hit, to be successful',
  'n3||あちこち|here and there',
  'n3|扱う|あつかう|to treat, to handle, to deal with',
  'n3|集まり|あつまり|gathering, meeting, collection',
  'n3|当てる|あてる|to hit; to apply to',
  'n3|跡|あと|trace; remains; scar',
  'n3|穴|あな|hole',
  'n3|油|あぶら|oil',
  'n3|脂|あぶら|fat',
  'n3|誤り|あやまり|error',
  'n3|粗|あら|defect, flaw, fault',
  'n3|嵐|あらし|storm',
  'n3|争う|あらそう|to dispute, to argue, to fight',
  'n3|新た|あらた|new, fresh',
  'n3||あらゆる|all, every',
  'n3|表す|あらわす|to express, to show',
  'n3|現す|あらわす|to show, to appear, to reveal',
  'n3|著す|あらわす|to write, to publish',
  'n3|現れ|あらわれ|expression, indication, sign',
  'n3|現れる|あらわれる|to appear (v.i.), to become visible; to express',
  'n3||ありがとう|Thank you',
  'n3|在る; 有る|ある|to live, to be, to exist',
  'n3|或|ある|a certain..., some...',
  'n3||あるいは|or, perhaps',
  'n3||アルバム|album',
  'n3|泡|あわ|bubble, foam',
  'n3|合わせる|あわせる|to combine',
  'n3|慌てる|あわてる|to become confused、to panic',
  'n3|哀れ|あわれ|helpless, pity, pathetic',
  'n3|案|あん|plan, scheme, proposal',
  'n3|案外|あんがい|unexpectedly',
  'n3|暗記|あんき|memorization, learning by heart',
  'n3|安定|あんてい|stability, equilibrium',
  'n3||あんなに|to that extent, to that degree',
  'n3||あんまり|not very, not much',
  'n3|胃|い|stomach',
  'n3|委員|いいん|committee member',
  'n3|意外|いがい|unexpected, surprising',
  'n3|行き|いき|going',
  'n3|行き|ゆき|going',
  'n3|息|いき|breath',
  'n3|勢い|いきおい|force, vigor, momentum',
  'n3|生き物|いきもの|living thing, creature',
  'n3||いけない|must not do, bad, wrong',
  'n3|医師|いし|doctor, physician',
  'n3|意思|いし|intention, purpose',
  'n3|意志|いし|will, volition',
  'n3|維持|いじ|maintenance, preservation',
  'n3|意識|いしき|consciousness, senses',
  'n3|異常|いじょう|strangeness, abnormality, disorder',
  'n3|意地悪|いじわる|malicious, mean, unkind',
  'n3|泉|いずみ|spring, fountain',
  'n3||いずれ|where, which, who',
  'n3|以前|いぜん|in the past; before',
  'n3|板|いた|board, plank',
  'n3|偉大|いだい|greatness',
  'n3|抱く|いだく|to hold (v.t.) (written expression), to embrace, to harbor',
  'n3||いたずら|trick, practical joke',
  'n3||いただきます|expression of gratitude before meals',
  'n3|痛み|いたみ|pain, ache, sore',
  'n3|至る|いたる|to come, to arrive',
  'n3|市|いち|market, fair',
  'n3|位置|いち|place, position',
  'n3|一時|いちじ|for a time, temporarily',
  'n3|一度に|いちどに|all at once',
  'n3|市場|いちば|market, bazaar',
  'n3||いつか|sometime, one day',
  'n3|一家|いっか|family, clan',
  'n3|一種|いっしゅ|a species, a kind, a variety',
  'n3|一瞬|いっしゅん|a moment, an instant',
  'n3|一生|いっしょう|throughout (one\'s) life',
  'n3|一層|いっそう|much more, still more',
  'n3|一体|いったい|one object; body; what on earth?; generally',
  'n3|一致|いっち|agreement; conformity',
  'n3||いつでも|(at) any time, always',
  'n3||いつのまにか|before one knows',
  'n3|一般|いっぱん|general, average',
  'n3|一方|いっぽう|on the other hand; meanwhile',
  'n3||いつまでも|forever, for good, eternally',
  'n3|移動|いどう|migration, movement',
  'n3|従兄弟|いとこ|cousin (male)',
  'n3|従姉妹|いとこ|cousin (female)',
  'n3|稲|いね|rice-plant',
  'n3|居眠り|いねむり|dozing, nodding off',
  'n3|命|いのち|life',
  'n3|違反|いはん|violation (of law), infringement',
  'n3|衣服|いふく|clothes',
  'n3|居間|いま|living room',
  'n3|今に|いまに|before long, soon',
  'n3|今にも|いまにも|at any time, soon',
  'n3||イメージ|one\'s image',
  'n3|否|いや|no, the noes',
  'n3|以来|いらい|since, henceforth',
  'n3|依頼|いらい|request; dependence',
  'n3||いらいら|getting nervous, irritation',
  'n3||いらっしゃい|welcome',
  'n3|医療|いりょう|medical care, medical treatment',
  'n3|岩|いわ|rock',
  'n3|祝い|いわい|celebration, festival',
  'n3|祝う|いわう|to congratulate, to celebrate',
  'n3|言わば|いわば|so to speak',
  'n3||いわゆる|the so-called, so-to-speak',
  'n3||インク|ink',
  'n3|印刷|いんさつ|printing',
  'n3|印象|いんしょう|impression',
  'n3|引退|いんたい|retirement',
  'n3||インタビュー|interview',
  'n3|引用|いんよう|quotation, citation',
  'n3||ウイスキー|whiskey',
  'n3|上|うわ|upper, outer, surface',
  'n3|魚|うお|fish',
  'n3||うがい|gargling',
  'n3|受け取る|うけとる|to receive, to get, to accept',
  'n3|動かす|うごかす|to move, to shift',
  'n3|兎|うさぎ|rabbit, hare',
  'n3|牛|うし|cattle, cow',
  'n3|失う|うしなう|to lose, to part with',
  'n3|疑う|うたがう|to doubt, to distrust',
  'n3|宇宙|うちゅう|universe, cosmos, space',
  'n3|討つ|うつ|to attack, to avenge',
  'n3|撃つ|うつ|to attack, to shoot',
  'n3||うっかり|carelessly; inadvertently',
  'n3|映す|うつす|to project, to reflect, to cast (shadow)',
  'n3|訴える|うったえる|to complain, to appeal, to sue (a person)',
  'n3|写る|うつる|to be photographed, to be projected',
  'n3|映る|うつる|to be reflected, to come out (photo)',
  'n3||うなる|to groan, to moan',
  'n3|奪う|うばう|to rob, to deprive',
  'n3|馬|うま|horse; promoted bishop (in Japanese chess known as shogi)',
  'n3|生まれ|うまれ|birth, birth-place',
  'n3|有無|うむ|yes or no, presence or absence',
  'n3|梅|うめ|plum, lowest (of a three-tier ranking system)',
  'n3|埋める|うめる|to bury, to fill up, to fill (a seat, a vacant position)',
  'n3|裏切る|うらぎる|to betray, to turn traitor',
  'n3|羨ましい|うらやましい|envious, enviable',
  'n3|売れる|うれる|to be sold',
  'n3|噂|うわさ|rumor, gossip',
  'n3|運|うん|fortune, luck',
  'n3|運転|うんてん|operation, driving',
  'n3|柄|え|handle (of a sword, dagger, etc.), grip',
  'n3|永遠|えいえん|eternity, perpetuity, immortality',
  'n3|永久|えいきゅう|eternity, perpetuity, immortality',
  'n3|影響|えいきょう|influence, effect',
  'n3|営業|えいぎょう|business, trade, management',
  'n3|衛星|えいせい|satellite',
  'n3|栄養|えいよう|nutrition, nourishment',
  'n3|笑顔|えがお|smile (on one\'s face)',
  'n3|描く|えがく|to draw, to depict, to describe',
  'n3|餌|えさ|feed, bait',
  'n3||エネルギー|energy (GER: energie)',
  'n3|得る|える|to get, to gain, to win, to learn',
  'n3|得る|うる|to get, to gain, to win',
  'n3|円|えん|circle, yen',
  'n3|延期|えんき|postponement, adjournment',
  'n3|演技|えんぎ|acting, performance',
  'n3|援助|えんじょ|assistance, aid, support',
  'n3||エンジン|engine',
  'n3|演説|えんぜつ|speech, address',
  'n3|演奏|えんそう|musical performance',
  'n3|老い|おい|old age, the aged',
  'n3|追い付く|おいつく|to overtake, to catch up (with)',
  'n3|王|おう|king',
  'n3|追う|おう|to chase, to run after',
  'n3|応援|おうえん|aid, assistance, help',
  'n3|王様|おうさま|king',
  'n3|王子|おうじ|prince',
  'n3|応じる|おうじる|to adapt, to respond, to comply with',
  'n3|横断|おうだん|crossing',
  'n3|終える|おえる|to finish',
  'n3|大いに|おおいに|much, considerably (same as 大変 (たいへん)), greatly',
  'n3|覆う|おおう|to cover, to hide, to conceal',
  'n3|大家|おおや|landlord',
  'n3|丘|おか|hill, height',
  'n3|沖|おき|open sea',
  'n3|奥|おく|interior, inner part',
  'n3|贈る|おくる|to present, to give to, to award to',
  'n3|起こる|おこる|to occur, to happen',
  'n3|押える|おさえる|to stop, to restrain, to press down',
  'n3|幼い|おさない|very young, childish',
  'n3|収める|おさめる|to store to pay, to supply',
  'n3|納める|おさめる|to store to pay, to supply',
  'n3|治める|おさめる|to govern, to manage; to subdue',
  'n3|お辞儀|おじぎ|bow',
  'n3|お洒落|おしゃれ|smartly dressed, fashion-conscious',
  'n3|お喋り|おしゃべり|chattering, talk',
  'n3|汚染|おせん|pollution, contamination',
  'n3|恐らく|おそらく|perhaps',
  'n3|恐れる|おそれる|to fear, to be afraid of',
  'n3|恐ろしい|おそろしい|terrible, dreadful',
  'n3|教わる|おそわる|to be taught',
  'n3|お互い|おたがい|mutual, reciprocal, each other',
  'n3|穏やか|おだやか|calm, gentle, quiet',
  'n3|男の人|おとこのひと|man',
  'n3|大人しい|おとなしい|obedient, docile, quiet',
  'n3|劣る|おとる|to fall behind, to be inferior to',
  'n3|鬼|おに|ogre, demon, \'it\' (e.g.,in a game of tag)',
  'n3|帯|おび|band, sash',
  'n3|お昼|おひる|lunch, noon',
  'n3||オフィス|office',
  'n3|溺れる|おぼれる|to be drowned, to indulge in',
  'n3|お前|おまえ|you (sing), presence (of a high personage)',
  'n3||おめでとう|Congratulations!, an auspicious occasion!',
  'n3|お目に掛かる|おめにかかる|meet ~, see ~',
  'n3|思い付く|おもいつく|to think of, to hit upon',
  'n3|思い出|おもいで|memories, recollections, reminiscence',
  'n3|主に|おもに|mainly, primarily',
  'n3|思わず|おもわず|unintentional, spontaneous',
  'n3|泳ぎ|およぎ|swimming',
  'n3||およそ|about, roughly, approximately',
  'n3|及ぼす|およぼす|to exert, to cause, to exercise',
  'n3|下す|おろす|to lower, to let go down',
  'n3|降ろす|おろす|to take down, to launch, to drop',
  'n3|卸す|おろす|to sell wholesale, grated (vegetables)',
  'n3|音|おん|sound, note',
  'n3|恩|おん|favor, obligation, debt of gratitude',
  'n3|温暖|おんだん|warmth',
  'n3|温度|おんど|temperature',
  'n3|可|か|passable',
  'n3|蚊|か|mosquito',
  'n3|課|か|department, division',
  'n3||カー|car',
  'n3||カード|card, curd',
  'n3|貝|かい|shell, shellfish',
  'n3|害|がい|harm, damage',
  'n3|会員|かいいん|member, the membership',
  'n3|絵画|かいが|picture, painting',
  'n3|海外|かいがい|foreign, abroad, overseas',
  'n3|会計|かいけい|account, finance',
  'n3|解決|かいけつ|settlement, solution, resolution',
  'n3|会合|かいごう|meeting, assembly',
  'n3|外交|がいこう|diplomacy',
  'n3|開始|かいし|start, commencement, beginning',
  'n3|解釈|かいしゃく|explanation, interpretation',
  'n3|外出|がいしゅつ|outing, going out',
  'n3|改善|かいぜん|betterment, improvement',
  'n3|快適|かいてき|pleasant, agreeable',
  'n3|回復|かいふく|recovery (from illness), rehabilitation, restoration',
  'n3|飼う|かう|to keep; to own (a pet); to raise; to feed',
  'n3|帰す|かえす|to send back',
  'n3|代える|かえる|to exchange, to interchange, to substitute',
  'n3|替える|かえる|to exchange, to interchange, to substitute',
  'n3|換える|かえる|to exchange, to interchange, to substitute',
  'n3|反る|かえる|to warp, to be warped, to curve',
  'n3|香り|かおり|aroma, fragrance',
  'n3|画家|がか|painter',
  'n3|抱える|かかえる|to hold or carry under or in the arms',
  'n3|価格|かかく|price, value',
  'n3|化学|かがく|chemistry',
  'n3|輝く|かがやく|to shine, to glitter, to sparkle',
  'n3|係|かかり|person in charge',
  'n3|罹る|かかる|to suffer from',
  'n3|限る|かぎる|to restrict, to limit, to confine',
  'n3|掻く|かく|to scratch',
  'n3|描く|かく|to draw, to depict, to describe',
  'n3|嗅ぐ|かぐ|to sniff, to smell',
  'n3|家具|かぐ|furniture',
  'n3|学|がく|learning, knowledge',
  'n3|額|がく|amount; frame',
  'n3|覚悟|かくご|resolution, resignation, readiness',
  'n3|確実|かくじつ|certainty, reliability, soundness',
  'n3|学者|がくしゃ|scholar',
  'n3|学習|がくしゅう|study, learning',
  'n3|隠す|かくす|to hide, to conceal',
  'n3|拡大|かくだい|magnification, enlargement',
  'n3|確認|かくにん|affirmation, confirmation',
  'n3|学問|がくもん|scholarship, study, learning',
  'n3|隠れる|かくれる|to hide, to be hidden',
  'n3|影|かげ|shade, shadow, other side',
  'n3|陰|かげ|shade, shadow, other side',
  'n3|欠ける|かける|to be lacking',
  'n3|加減|かげん|adjustment; addition and subtraction',
  'n3|過去|かこ|past',
  'n3|籠|かご|basket, cage',
  'n3|囲む|かこむ|to surround, to encircle',
  'n3|火災|かさい|conflagration, fire',
  'n3|重なる|かさなる|to be piled up, lie on top of one another',
  'n3|重ねる|かさねる|to pile up, to put something on another, to heap up',
  'n3|飾り|かざり|decoration',
  'n3|貸し|かし|loan, lending',
  'n3|菓子|かし|confectionery, sweet',
  'n3|家事|かじ|household matters; housework (same as 家の仕事 (いえのしごと))',
  'n3|賢い|かしこい|wise, clever, smart',
  'n3|歌手|かしゅ|singer',
  'n3|数|かず|number, figure, amount',
  'n3|稼ぐ|かせぐ|to earn income, to labor',
  'n3|数える|かぞえる|to count',
  'n3|型|かた|mold, model, style',
  'n3|肩|かた|shoulder',
  'n3|堅い|かたい|hard, firm, solid',
  'n3|硬い|かたい|hard, firm, solid',
  'n3|方々|かたがた|persons',
  'n3|片付く|かたづく|to put in order, to solve',
  'n3|刀|かたな|sword, saber',
  'n3|語る|かたる|to talk, to tell, to recite',
  'n3|勝ち|かち|win, victory',
  'n3|価値|かち|value, worth, merit',
  'n3||がっかり|feel disappointed, be dejected, lose heart',
  'n3|活気|かっき|vigor; liveliness; vitality; energy',
  'n3|楽器|がっき|musical instrument',
  'n3|学期|がっき|term (school)',
  'n3|活動|かつどう|action, activity',
  'n3|活躍|かつやく|activity',
  'n3|活用|かつよう|conjugation; practical use',
  'n3|仮定|かてい|assumption, supposition, hypothesis',
  'n3|過程|かてい|process',
  'n3|課程|かてい|course, curriculum',
  'n3|悲しむ|かなしむ|to be sad, to mourn for, to regret',
  'n3|必ずしも|かならずしも|(not) always, (not) necessarily',
  'n3||かなり|considerably, fairly, quite',
  'n3|金|かね|gold, metal; money',
  'n3|鐘|かね|bell, chime',
  'n3|可能|かのう|possible, practicable, feasible',
  'n3|株|かぶ|stock; stump (of tree)',
  'n3|被る|かぶる|to wear; to be covered with',
  'n3|我慢|がまん|patience, endurance, perseverance',
  'n3|上|かみ|first volume; superior quality; governmental',
  'n3|神|かみ|god',
  'n3|雷|かみなり|thunder',
  'n3|髪の毛|かみのけ|hair (head)',
  'n3|科目|かもく|(school) subject, curriculum, course',
  'n3||かもしれない|maybe, perhaps',
  'n3||かゆい|itchy, itching',
  'n3|歌謡|かよう|song, ballad',
  'n3|空|から|empty',
  'n3|殻|から|shell, husk, hull',
  'n3|柄|がら|pattern; build; character',
  'n3|刈る|かる|to cut (hair), to mow (grass), to harvest',
  'n3|河|かわ|river, stream',
  'n3|皮|かわ|skin, hide, leather',
  'n3|革|かわ|leather',
  'n3|可愛そう|かわいそう|poor, pitiable, pathetic',
  'n3|可愛らしい|かわいらしい|lovely, sweet',
  'n3|乾かす|かわかす|to dry',
  'n3|渇く|かわく|to be thirsty',
  'n3|代る|かわる|to take the place of, to relieve, to be substituted for',
  'n3|缶|かん|can, tin',
  'n3|勘|かん|perception, intuition, the sixth sense',
  'n3|考え|かんがえ|thinking, thought, ideas',
  'n3|感覚|かんかく|sense, sensation',
  'n3|間隔|かんかく|space, interval, SPC',
  'n3|観客|かんきゃく|audience, spectator(s)',
  'n3|環境|かんきょう|environment, circumstance',
  'n3|歓迎|かんげい|welcome, reception',
  'n3|観光|かんこう|sightseeing',
  'n3|観察|かんさつ|observation, survey',
  'n3|感じ|かんじ|feeling, sense, impression',
  'n3|感謝|かんしゃ|thanks, gratitude',
  'n3|患者|かんじゃ|patient',
  'n3|勘定|かんじょう|calculation, counting, consideration',
  'n3|感情|かんじょう|emotion(s), feeling(s), sentiment',
  'n3|感じる|かんじる|to feel, to sense',
  'n3|感心|かんしん|admiration',
  'n3|関心|かんしん|concern, interest',
  'n3|関する|かんする|to concern, to be related',
  'n3|完成|かんせい|complete, completion; perfection',
  'n3|完全|かんぜん|perfection, completeness',
  'n3|乾燥|かんそう|dry, arid, dehydrated',
  'n3|感想|かんそう|(one\'s) impressions, (one\'s) thoughts',
  'n3|感動|かんどう|being deeply moved, excitement',
  'n3|監督|かんとく|supervision, control, (movie) director',
  'n3|管理|かんり|control, management (e.g., of a business)',
  'n3|完了|かんりょう|completion, conclusion',
  'n3|関連|かんれん|relation, connection, relevance',
  'n3|議員|ぎいん|member of the Diet, congress, or parliament',
  'n3|記憶|きおく|memory, recollection, remembrance',
  'n3|気温|きおん|temperature (weather - not used for things)',
  'n3|機械|きかい|machine, machinery',
  'n3|器械|きかい|instrument',
  'n3|議会|ぎかい|Diet, congress, parliament',
  'n3|期間|きかん|period, term',
  'n3|機関|きかん|engine; institution, organization',
  'n3|企業|きぎょう|industry, business, undertaking',
  'n3|効く|きく|to be effective',
  'n3|期限|きげん|deadline, term',
  'n3|機嫌|きげん|humor, temper, mood',
  'n3|気候|きこう|climate',
  'n3|岸|きし|bank, coast, shore',
  'n3|生地|きじ|fabric; dough',
  'n3|記事|きじ|article, news story',
  'n3|技師|ぎし|engineer, technician',
  'n3|記者|きしゃ|reporter',
  'n3|傷|きず|wound, injury, hurt',
  'n3|期待|きたい|expectation, anticipation, hope',
  'n3|気体|きたい|vapor, gas',
  'n3|帰宅|きたく|returning home',
  'n3|貴重|きちょう|precious, valuable',
  'n3|議長|ぎちょう|chairman',
  'n3||きちんと|precisely, accurately',
  'n3||きつい|tight, close, intense',
  'n3|気付く|きづく|to notice, to recognize, to become aware of',
  'n3|気に入る|きにいる|to like, to be please',
  'n3|記入|きにゅう|entry, filling in of forms',
  'n3|記念|きねん|commemoration, memory',
  'n3|機能|きのう|function, faculty',
  'n3|気の毒|きのどく|pitiful, a pity',
  'n3|寄付|きふ|contribution, donation',
  'n3|希望|きぼう|hope, wish, aspiration',
  'n3|基本|きほん|basic, basis',
  'n3|決まり|きまり|settlement, conclusion, rule',
  'n3|気味|きみ|-like, -looking, -looked',
  'n3|奇妙|きみょう|strange, queer, curious',
  'n3|義務|ぎむ|duty, obligation, responsibility',
  'n3|疑問|ぎもん|question, problem, doubt',
  'n3|逆|ぎゃく|reverse, opposite',
  'n3||キャプテン|captain',
  'n3||キャンプ|camp',
  'n3|旧|きゅう|ex-',
  'n3|級|きゅう|class, grade, rank',
  'n3|球|きゅう|globe, sphere, ball',
  'n3|休暇|きゅうか|vacation, holiday, day off',
  'n3|休憩|きゅうけい|rest, break, intermission',
  'n3|急激|きゅうげき|sudden, precipitous, radical',
  'n3|吸収|きゅうしゅう|absorption, suction',
  'n3|救助|きゅうじょ|relief, aid, rescue',
  'n3|急速|きゅうそく|rapid (e.g., progress)',
  'n3|休息|きゅうそく|rest, relief, relaxation',
  'n3|急に|きゅうに|suddenly',
  'n3|給料|きゅうりょう|salary, wages',
  'n3|器用|きよう|skillful, handy',
  'n3|教科書|きょうかしょ|textbook',
  'n3|競技|きょうぎ|game, match, contest',
  'n3|行儀|ぎょうぎ|manners',
  'n3|供給|きょうきゅう|supply, provision',
  'n3|教授|きょうじゅ|teaching, instruction; professor',
  'n3|強調|きょうちょう|emphasis, stress, stressed point',
  'n3|共通|きょうつう|commonness, mutual',
  'n3|共同|きょうどう|cooperation, association, collaboration',
  'n3|恐怖|きょうふ|fear, terror',
  'n3|協力|きょうりょく|cooperation, collaboration',
  'n3|強力|きょうりょく|powerful, strong',
  'n3|許可|きょか|permission, approval',
  'n3|局|きょく|office, bureau, station(TV, radio)',
  'n3|巨大|きょだい|huge, gigantic, enormous',
  'n3|嫌う|きらう|to hate, to dislike, to loathe',
  'n3|霧|きり|fog, mist',
  'n3|切れ|きれ|cloth, piece, cut',
  'n3|切れる|きれる|to cut well, to be sharp; to break (off)',
  'n3|記録|きろく|record, minutes, document',
  'n3|議論|ぎろん|argument, discussion, dispute',
  'n3|金|きん|gold, metal; money',
  'n3|銀|ぎん|silver',
  'n3|禁煙|きんえん|No Smoking',
  'n3|金額|きんがく|amount of money',
  'n3|金庫|きんこ|safe, vault',
  'n3|禁止|きんし|prohibition, ban',
  'n3|金銭|きんせん|money, cash',
  'n3|金属|きんぞく|metal',
  'n3|近代|きんだい|modern times',
  'n3|緊張|きんちょう|tension, mental strain, nervousness',
  'n3|筋肉|きんにく|muscle, sinews',
  'n3|金融|きんゆう|finance, money and banking',
  'n3|句|く|phrase',
  'n3|食う|くう|(male) (vulg.) to eat',
  'n3|偶然|ぐうぜん|(by) chance, unexpectedly',
  'n3|臭い|くさい|stinky, smelly, bad-smelling',
  'n3|鎖|くさり|chain',
  'n3|腐る|くさる|to rot, to go bad',
  'n3|癖|くせ|a habit (often a bad habit), peculiarity',
  'n3|管|くだ|pipe, tube',
  'n3|具体|ぐたい|concrete, tangible, material',
  'n3|下り|くだり|down-train (going away from Tokyo)',
  'n3|下る|くだる|to get down, to descend',
  'n3|苦痛|くつう|pain, agony',
  'n3||ぐっすり|sound asleep, fast asleep',
  'n3|区別|くべつ|distinction, differentiation, classification',
  'n3|組|くみ|class, team, set',
  'n3|組合|くみあい|association, union',
  'n3|組む|くむ|to put together',
  'n3|汲む|くむ|to draw, to scoop, to pump',
  'n3|酌む|くむ|to serve sake',
  'n3|悔しい|くやしい|regrettable, mortifying, vexing',
  'n3|位|くらい|grade, rank, about',
  'n3|暮らし|くらし|living; life style',
  'n3||クラシック|classic(s)',
  'n3|暮らす|くらす|to live, to get along',
  'n3||グラス|glass; grass',
  'n3||グランド|gland, grand, (electrical) ground',
  'n3||クリーム|cream',
  'n3|繰り返す|くりかえす|to repeat, to do something over again',
  'n3||クリスマス|Christmas',
  'n3|狂う|くるう|to go mad, to get out of order',
  'n3||グループ|group',
  'n3|苦しい|くるしい|tough; physically strenuous',
  'n3|苦しむ|くるしむ|to suffer, to groan, to be worried',
  'n3|暮れ|くれ|year end,',
  'n3|苦労|くろう|hardship; suffering',
  'n3|加える|くわえる|to append, to sum up, to add (up)',
  'n3|咥える|くわえる|to hold something in the mouth',
  'n3|詳しい|くわしい|detailed; full; accurate',
  'n3|加わる|くわわる|to join in, to accede to',
  'n3|訓|くん|native Japanese reading of a Chinese character',
  'n3|軍|ぐん|army, force, troops',
  'n3|郡|ぐん|country, district',
  'n3|軍隊|ぐんたい|army, troops',
  'n3|訓練|くんれん|practice, training',
  'n3|下|げ|under, below, beneath',
  'n3|計|けい|plan; sum, total',
  'n3|敬意|けいい|respect, honor',
  'n3|経営|けいえい|management, administration',
  'n3|景気|けいき|condition, state, business (condition)',
  'n3|傾向|けいこう|tendency, trend, inclination',
  'n3|警告|けいこく|warning',
  'n3|計算|けいさん|calculation, reckoning',
  'n3|掲示|けいじ|notice, bulletin',
  'n3|刑事|けいじ|criminal case, (police) detective',
  'n3|芸術|げいじゅつ|(fine) art, the arts',
  'n3|契約|けいやく|contract, compact, agreement',
  'n3|経由|けいゆ|go by the way, via',
  'n3||ケース|case',
  'n3||ゲーム|game',
  'n3|劇|げき|drama, play',
  'n3|劇場|げきじょう|theater, playhouse',
  'n3|化粧|けしょう|make-up (cosmetic)',
  'n3||けち|stinginess, miser',
  'n3|血液|けつえき|blood',
  'n3|結果|けっか|result, consequence',
  'n3|欠陥|けっかん|defect, fault, deficiency',
  'n3|結局|けっきょく|after all, eventually',
  'n3|決心|けっしん|determination, resolution',
  'n3|欠席|けっせき|absence, non-attendance',
  'n3|決定|けってい|decision, determination',
  'n3|欠点|けってん|faults, defect, weakness',
  'n3|結論|けつろん|conclusion',
  'n3|煙|けむり|smoke, fumes',
  'n3|蹴る|ける|to kick',
  'n3|券|けん|ticket, certificate',
  'n3|県|けん|prefecture',
  'n3|見解|けんかい|opinion, point of view',
  'n3|限界|げんかい|limit, bound',
  'n3|現金|げんきん|cash',
  'n3|言語|げんご|language',
  'n3|健康|けんこう|health(y)',
  'n3|検査|けんさ|inspection, examination',
  'n3|現在|げんざい|now (same as 今 (いま)), present, current',
  'n3|現実|げんじつ|reality',
  'n3|現象|げんしょう|phenomenon',
  'n3|現状|げんじょう|present condition, status quo',
  'n3|建設|けんせつ|construction, foundation',
  'n3|現代|げんだい|today, present-day',
  'n3|建築|けんちく|construction, architecture',
  'n3|見当|けんとう|estimate, guess',
  'n3|検討|けんとう|consideration, examination, investigation',
  'n3|現場|げんば|actual spot, scene, field',
  'n3|憲法|けんぽう|constitution',
  'n3|権利|けんり|right, privilege',
  'n3|後|ご|afterwards, since then',
  'n3|碁|ご|Go (board game of capturing territory)',
  'n3|恋|こい|love, tender passion',
  'n3|濃い|こい|thick (as of color, liquid), dense, strong',
  'n3|恋人|こいびと|lover; sweetheart; girlfriend',
  'n3|幸運|こううん|good luck, fortune',
  'n3|講演|こうえん|lecture, talk',
  'n3|効果|こうか|effect, result',
  'n3|硬貨|こうか|coin',
  'n3|高価|こうか|high price',
  'n3|豪華|ごうか|luxurious, gorgeous, extravagance',
  'n3|合格|ごうかく|success, passing (e.g., exam)',
  'n3|交換|こうかん|exchange, swap',
  'n3|航空|こうくう|aviation, flying',
  'n3|光景|こうけい|scene, spectacle',
  'n3|合計|ごうけい|sum total, total amount',
  'n3|攻撃|こうげき|attack, strike, offensive',
  'n3|貢献|こうけん|contribution, services',
  'n3|広告|こうこく|advertisement',
  'n3|交際|こうさい|friendship, association, acquaintance',
  'n3|校舎|こうしゃ|school building',
  'n3|後者|こうしゃ|the latter',
  'n3|工場|こうば|factory, plant',
  'n3|公正|こうせい|justice, fairness, impartiality',
  'n3|構成|こうせい|organization, composition',
  'n3|高速|こうそく|high speed, high gear',
  'n3|行動|こうどう|action, conduct, behavior',
  'n3|強盗|ごうとう|robbery, burglary',
  'n3|後輩|こうはい|junior members of a group',
  'n3|幸福|こうふく|happiness, blessedness',
  'n3|公平|こうへい|fairness, impartial, justice',
  'n3|候補|こうほ|candidacy',
  'n3|考慮|こうりょ|consideration, taking into account',
  'n3|越える|こえる|to exceed, to cross over, to cross',
  'n3|超える|こえる|to exceed, to cross over, to cross',
  'n3||コーチ|coach',
  'n3||コード|code; cord; chord',
  'n3|氷|こおり|ice, hail',
  'n3|凍る|こおる|to freeze, to be frozen over, to congeal',
  'n3||ゴール|goal',
  'n3|誤解|ごかい|misunderstanding',
  'n3|語学|ごがく|language study',
  'n3|呼吸|こきゅう|breath, respiration',
  'n3|故郷|こきょう|hometown',
  'n3|極|ごく|quite, very',
  'n3|国語|こくご|national language',
  'n3|国籍|こくせき|nationality',
  'n3|黒板|こくばん|blackboard',
  'n3|克服|こくふく|conquest, overcome',
  'n3|国民|こくみん|national, people, citizen',
  'n3|穀物|こくもつ|grain, cereal, corn',
  'n3|腰|こし|hip, waist',
  'n3|胡椒|こしょう|pepper',
  'n3|個人|こじん|individual, private person',
  'n3|越す|こす|to go over (e.g., with audience)',
  'n3|超す|こす|to cross, to pass, to tide over',
  'n3|国家|こっか|state, country, nation',
  'n3|国会|こっかい|National Diet, parliament, congress',
  'n3|国境|こっきょう|national or state border',
  'n3|骨折|こっせつ|bone fracture',
  'n3|小包|こづつみ|parcel, package',
  'n3|琴|こと|Japanese harp',
  'n3|異なる|ことなる|to differ, to vary',
  'n3|諺|ことわざ|proverb, saying',
  'n3|断る|ことわる|to refuse, to decline, to dismiss',
  'n3|粉|こな|flour, powder',
  'n3|好み|このみ|liking, taste, choice',
  'n3|好む|このむ|to like, to prefer',
  'n3||こぼす|to spill',
  'n3||こぼれる|to overflow, to spill',
  'n3|塵|ごみ|garbage, litter',
  'n3|小麦|こむぎ|wheat',
  'n3||ごめんなさい|I beg your pardon, excuse me, I\'m sorry',
  'n3|小屋|こや|hut, cabin, shed',
  'n3||これら|these',
  'n3|殺す|ころす|to kill',
  'n3|転ぶ|ころぶ|to fall down, to fall over',
  'n3|今回|こんかい|now, this time, lately',
  'n3|今後|こんご|from now on, hereafter',
  'n3|混雑|こんざつ|confusion, congestion',
  'n3||こんなに|so, like this, in this way',
  'n3|困難|こんなん|difficulty, distress',
  'n3|今日|こんにち|today, this day',
  'n3||こんにちは|hello, good day (daytime greeting)',
  'n3|婚約|こんやく|engagement, betrothal',
  'n3|混乱|こんらん|chaos, confusion, mayhem',
  'n3|差|さ|difference, variation',
  'n3||サービス|service, support system; goods or services without charge',
  'n3|際|さい|on the occasion of, circumstances',
  'n3|最高|さいこう|highest, supreme, the most',
  'n3|財産|ざいさん|property, fortune, assets',
  'n3|最終|さいしゅう|last, closing',
  'n3|最中|さいちゅう|in the middle of',
  'n3|最低|さいてい|least, lowest, worst',
  'n3|才能|さいのう|talent, ability',
  'n3|裁判|さいばん|trial, judgment',
  'n3|材料|ざいりょう|ingredients, material',
  'n3|幸い|さいわい|fortunately; luckily',
  'n3||サイン|autograph; sign; sine',
  'n3|境|さかい|border, boundary, mental state',
  'n3|逆らう|さからう|to go against, to oppose, to disobey',
  'n3|盛り|さかり|helping, serving',
  'n3|作業|さぎょう|work, operation, manufacturing',
  'n3|裂く|さく|to tear, to split',
  'n3|昨|さく|last (year), yesterday',
  'n3|作品|さくひん|work, opus, production',
  'n3|作物|さくもつ|produce (e.g., agricultural), crops',
  'n3|桜|さくら|cherry blossom, cherry tree',
  'n3|酒|さけ|alcohol, sake',
  'n3|叫ぶ|さけぶ|to shout, to cry',
  'n3|避ける|さける|to avoid (physical contact); to ward off, to avert',
  'n3|支える|ささえる|support, hold, sustain',
  'n3|刺さる|ささる|to stick, to be stuck',
  'n3|刺す|さす|to sting, to bite (e.g., bug), to prick, to stab',
  'n3|指す|さす|to point,',
  'n3|挿す|さす|to insert, to put in, to graft',
  'n3|注す|さす|to pour (drink), to serve (drinks)',
  'n3|射す|さす|to shine, to strike',
  'n3|座席|ざせき|seat',
  'n3|誘う|さそう|to invite (someone to do something with you); to tempt, to lure',
  'n3|札|さつ|bill, note',
  'n3|作家|さっか|author, writer, novelist',
  'n3|作曲|さっきょく|composition (of music)',
  'n3||ざっと|roughly, in round numbers',
  'n3||さっぱり|feeling refreshed, neat',
  'n3||さて|well; now (typically used when switching to a new, usually...',
  'n3|砂漠|さばく|desert',
  'n3|差別|さべつ|discrimination, differentiation',
  'n3||ママ|Mama',
  'n3|豆|まめ|beans, peas',
  'n3|守る|まもる|to protect; to abide (by the rules)',
  'n3|迷う|まよう|to be puzzled, to be perplexed, to lose one\'s way',
  'n3|丸|まる|circle, full (month)',
  'n3|円|まる|circle',
  'n3||まるで|just like',
  'n3|万一|まんいち|by some chance, if by any chance',
  'n3|満足|まんぞく|satisfaction',
  'n3|身|み|body, main part',
  'n3|実|み|fruit, seed, good result',
  'n3|見送り|みおくり|seeing one off',
  'n3|味方|みかた|ally, supporter',
  'n3|見事|みごと|splendid, magnificent',
  'n3||ミス|miss (mistake, error, failure), Miss',
  'n3|満ちる|みちる|to be full, to mature',
  'n3|密|みつ|thick, close',
  'n3|認める|みとめる|to recognize, to notice; to approve',
  'n3|見舞い|みまい|expression of sympathy, expression of concern',
  'n3|土産|みやげ|souvenir',
  'n3|都|みやこ|city; capital',
  'n3|妙|みょう|strange, unusual',
  'n3|明後日|みょうごにち|day after tomorrow',
  'n3|未来|みらい|future (life tense)',
  'n3|魅力|みりょく|charm, fascination, appeal',
  'n3|診る|みる|to examine (a patient)',
  'n3||ミルク|milk',
  'n3|無|む|nothing, naught, zero',
  'n3|向かい|むかい|facing, opposite, across',
  'n3|迎え|むかえ|meeting, person sent to pick up an arrival',
  'n3|向く|むく|to face',
  'n3|剥く|むく|to peel, to skin',
  'n3|向ける|むける|to turn towards, to point',
  'n3|無視|むし|disregard, ignore',
  'n3|蒸し暑い|むしあつい|humid, sultry',
  'n3|虫歯|むしば|cavity, tooth decay',
  'n3|寧ろ|むしろ|rather, better, instead',
  'n3|蒸す|むす|to steam, to poultice, to be sultry',
  'n3|結ぶ|むすぶ|to tie, to bind, to link',
  'n3|無駄|むだ|futility, uselessness',
  'n3|夢中|むちゅう|crush, crazy, be hooked on',
  'n3|胸|むね|breast, chest',
  'n3|無料|むりょう|free, no charge',
  'n3|芽|め|sprout',
  'n3|明確|めいかく|clear, definite',
  'n3|名刺|めいし|(name) card; business card',
  'n3|名詞|めいし|noun',
  'n3|命じる|めいじる|to order, to command, to appoint',
  'n3|名人|めいじん|master, expert',
  'n3|命令|めいれい|order, command, decree',
  'n3|迷惑|めいわく|trouble, bother, annoyance',
  'n3|目上|めうえ|person of higher status; one\'s senior',
  'n3|飯|めし|meals, food',
  'n3|滅多に|めったに|rarely (with neg. verb), seldom',
  'n3||メモ|memorandum, note',
  'n3|面|めん|face, mug, surface, side or facet, corner, page',
  'n3|綿|めん|cotton',
  'n3|免許|めんきょ|license, permit, certificate',
  'n3|面接|めんせつ|interview',
  'n3|面倒|めんどう|trouble, attention',
  'n3||メンバー|member',
  'n3|申し込む|もうしこむ|to apply for, to make an application',
  'n3|申し訳|もうしわけ|apology, excuse',
  'n3|毛布|もうふ|blanket',
  'n3|燃える|もえる|to burn',
  'n3|目的|もくてき|purpose, goal, aim',
  'n3|目標|もくひょう|mark, objective, target',
  'n3|文字|もじ|letter (of alphabet), character',
  'n3|文字|もんじ|letter (of alphabet), character',
  'n3||もしかすると|perhaps, maybe, by some chance',
  'n3||もしも|if',
  'n3|持ち上げる|もちあげる|to raise, to lift up, to flatter',
  'n3|用いる|もちいる|to use, to make use of',
  'n3||もったいない|wasteful; more than one deserves, unworthy of',
  'n3|尤も|もっとも|quite right, plausible, natural',
  'n3|元|もと|origin, original; former',
  'n3|基|もと|basis',
  'n3|素|もと|prime',
  'n3|戻す|もどす|to restore, to put back, to return',
  'n3|基づく|もとづく|to be grounded on, to be based on',
  'n3|求める|もとめる|to request, to ask for; to seek, to search for',
  'n3|者|もの|person (same as 人 (ひと))',
  'n3|物音|ものおと|sounds',
  'n3|物語|ものがたり|tale, story, legend',
  'n3|物事|ものごと|things, everything',
  'n3|燃やす|もやす|to burn',
  'n3|模様|もよう|pattern, figure, design',
  'n3|文句|もんく|a complaint',
  'n3||やがて|before long, soon, at length',
  'n3|役|やく|role, position',
  'n3|約|やく|approximately, about, some',
  'n3|訳|やく|translation',
  'n3|訳す|やくす|to translate',
  'n3|役割|やくわり|assigning (allotment of) parts, role, duties',
  'n3|家賃|やちん|rent',
  'n3|厄介|やっかい|trouble, burden, care',
  'n3|宿|やど|inn, lodging',
  'n3|雇う|やとう|to employ, to hire',
  'n3|屋根|やね|roof',
  'n3|破る|やぶる|to tear; to violate; to defeat',
  'n3|破れる|やぶれる|to get torn, to wear out',
  'n3|辞める|やめる|to retire',
  'n3||やや|a little, partially, somewhat',
  'n3|唯一|ゆいいつ|only, sole, unique',
  'n3|勇気|ゆうき|courage, bravery, boldness',
  'n3|友好|ゆうこう|friendship',
  'n3|有効|ゆうこう|valid, effectual',
  'n3|優秀|ゆうしゅう|superiority, excellence',
  'n3|優勝|ゆうしょう|overall victory, championship',
  'n3|友情|ゆうじょう|friendship, fellowship',
  'n3|友人|ゆうじん|friend (formal)',
  'n3|有能|ゆうのう|able, capable, efficient',
  'n3|郵便|ゆうびん|mail, postal service',
  'n3||ユーモア|humor',
  'n3|有利|ゆうり|advantageous, better',
  'n3|床|ゆか|floor',
  'n3|愉快|ゆかい|pleasant, happy',
  'n3|譲る|ゆずる|to turn over, to assign, to hand over',
  'n3|豊か|ゆたか|abundant, wealthy, plentiful, rich',
  'n3|茹でる|ゆでる|to boil',
  'n3|許す|ゆるす|to permit, to allow, to approve',
  'n3|夜|よ|evening, night',
  'n3|夜明け|よあけ|dawn, daybreak',
  'n3|酔う|よう|to get drunk',
  'n3|容易|ようい|easy, simple, plain',
  'n3|容器|ようき|container, vessel',
  'n3|陽気|ようき|season, weather, cheerfulness',
  'n3|要求|ようきゅう|request, demand',
  'n3|用心|ようじん|care, precaution, caution',
  'n3|様子|ようす|aspect, state, appearance',
  'n3|要するに|ようするに|in a word, after all, in short …',
  'n3|要素|ようそ|element',
  'n3|要点|ようてん|gist, main point',
  'n3|曜日|ようび|day of the week',
  'n3||ヨーロッパ|Europe',
  'n3|予期|よき|expectation, forecast',
  'n3|横切る|よこぎる|to cross (e.g., arms), to traverse',
  'n3|汚す|よごす|to pollute, to make dirty',
  'n3|予算|よさん|estimate, budget',
  'n3|止す|よす|to cease, to give up',
  'n3|寄せる|よせる|to collect, to gather, to put aside',
  'n3|予測|よそく|prediction, estimation',
  'n3||ヨット|yacht',
  'n3|夜中|よなか|midnight, dead of night',
  'n3|世の中|よのなか|society, the world',
  'n3|余分|よぶん|extra, excess, surplus',
  'n3|予報|よほう|forecast, prediction',
  'n3|予防|よぼう|prevention, protection against',
  'n3|読み|よみ|reading',
  'n3|嫁|よめ|bride, daughter-in-law',
  'n3|余裕|よゆう|excess; surplus',
  'n3||より|twist, ply',
  'n3|因る|よる|to come from',
  'n3|喜び|よろこび|joy, pleasure, rejoicing',
  'n3|四|よん|four',
  'n3||ライター|lighter; writer',
  'n3|楽|らく|comfort, ease',
  'n3||ラケット|racket',
  'n3|利益|りえき|profits, gains',
  'n3|理解|りかい|understanding, comprehension',
  'n3|陸|りく|land, shore',
  'n3|利口|りこう|clever, shrewd, bright',
  'n3|離婚|りこん|divorce',
  'n3|理想|りそう|ideal',
  'n3|率|りつ|rate, ratio, percentage',
  'n3|留学|りゅうがく|studying abroad',
  'n3|流行|りゅうこう|fashionable, fad, prevailing',
  'n3|量|りょう|quantity, amount',
  'n3|寮|りょう|hostel, dormitory',
  'n3|両替|りょうがえ|change, money exchange',
  'n3|料金|りょうきん|fee, charge, fare',
  'n3|例|れい|instance, example, case',
  'n3|礼|れい|expression of gratitude; bow',
  'n3|例外|れいがい|exception',
  'n3|礼儀|れいぎ|manners, courtesy, etiquette',
  'n3|冷静|れいせい|calm, coolness',
  'n3|列|れつ|queue, line, row',
  'n3|列車|れっしゃ|train (ordinary)',
  'n3||レベル|level',
  'n3|連想|れんそう|association (of ideas), suggestion',
  'n3|連続|れんぞく|consecutive, continuity, continuing',
  'n3|老人|ろうじん|the aged, old person',
  'n3|労働|ろうどう|labor, work',
  'n3||ロケット|locket, rocket',
  'n3|論じる|ろんじる|to argue, to discuss',
  'n3|論争|ろんそう|controversy, dispute',
  'n3|論文|ろんぶん|thesis, paper',
  'n3|輪|わ|ring, hoop, circle',
  'n3||ワイン|wine',
  'n3||わがまま|selfishness, egoism, willfulness',
  'n3|別れ|わかれ|parting, separation, farewell',
  'n3|分かれる|わかれる|to branch off, to diverge from',
  'n3|脇|わき|side',
  'n3|湧く|わく|to boil, to grow hot',
  'n3|分ける|わける|to divide, to separate',
  'n3||わざと|on purpose',
  'n3|僅か|わずか|only, merely, a little',
  'n3|綿|わた|cotton',
  'n3|話題|わだい|topic, subject',
  'n3|笑い|わらい|laugh, laughter, smile',
  'n3|割る|わる|to divide, to break',
  'n3|悪口|わるくち|abuse, insult',
  'n3|我々|われわれ|we',
  'n3|湾|わん|bay, gulf, inlet',
  'n3|椀|わん|bowl',
  'n3|碗|わん|bowl',
  'n3|悪|あく|evil, vice',
  'n3|当り|あたり|hit, success, reaching the mark',
  'n3||アップ|up',
  'n3|宛てる|あてる|to address, to put',
  'n3||アンケート|questionnaire (FRE: enquete), survey',
  'n3|異|い|difference (of opinion)',
  'n3|意|い|will',
  'n3|医院|いいん|doctor\'s office (surgery), clinic',
  'n3|怒り|いかり|anger',
  'n3|粋|いき|chic, style, purity',
  'n3|意地|いじ|disposition, spirit, obstinacy, appetite',
  'n3|依然|いぜん|still, as yet',
  'n3|傷める|いためる|to damage, to impair, to spoil',
  'n3|炒める|いためる|to stir-fry',
  'n3|一帯|いったい|a region, the whole place',
  'n3|異動|いどう|a change, transfer',
  'n3|衣料|いりょう|clothing',
  'n3|渦|うず|swirl',
  'n3|埋まる|うまる|to be buried, to be filled',
  'n3|産む|うむ|to give birth (v.t.), to deliver, to produce',
  'n3|縁|えん|chance, tie, relationship',
  'n3|尾|お|tail, ridge',
  'n3|負う|おう|to bear, to owe',
  'n3|遅れ|おくれ|delay, lag',
  'n3|教え|おしえ|teachings, doctrine',
  'n3|驚き|おどろき|surprise, astonishment, wonder',
  'n3|織る|おる|to weave',
  'n3|欠く|かく|to lack, to crack',
  'n3|角|かく|angle',
  'n3|核|かく|nucleus, kernel',
  'n3|格|かく|status, character, case',
  'n3|学歴|がくれき|academic background',
  'n3|駆ける|かける|to run',
  'n3|賭ける|かける|to bet, to risk, to gamble',
  'n3|課題|かだい|subject, theme, task',
  'n3|片付け|かたづけ|tidying up, finishing',
  'n3|加味|かみ|seasoning, flavoring',
  'n3|借り|かり|borrowing, debt, loan',
  'n3|狩り|かり|hunting',
  'n3|管|かん|pipe, tube',
  'n3|～観|かん|feeling, view',
  'n3|癌|がん|cancer',
  'n3|刊行|かんこう|publication, issue',
  'n3|慣行|かんこう|customary practice, habit, traditional event',
  'n3|歓声|かんせい|cheer, shout of joy',
  'n3|官僚|かんりょう|bureaucrat, bureaucracy',
  'n3|器官|きかん|organ (of body, instrument)',
  'n3|季刊|きかん|quarterly (e.g., magazine)',
  'n3|起源|きげん|origin, beginning, rise',
  'n3|機構|きこう|mechanism, organization',
  'n3|築く|きずく|to build, to establish',
  'n3|規制|きせい|regulation',
  'n3|丘陵|きゅうりょう|hill',
  'n3|協議|きょうぎ|conference, discussion, negotiation',
  'n3|享受|きょうじゅ|enjoyment, being given',
  'n3|協調|きょうちょう|co-operation, conciliation, harmony',
  'n3|切り|きり|limits, place to leave off',
  'n3|菌|きん|germ, bacterium',
  'n3|近視|きんし|nearsightedness',
  'n3|苦|く|trouble, worry, difficulty',
  'n3|群|ぐん|group',
  'n3|刑|けい|penalty, sentence, punishment',
  'n3|経緯|けいい|sequence of events, course',
  'n3|計器|けいき|meter, gauge',
  'n3|契機|けいき|opportunity, chance',
  'n3|携帯|けいたい|carrying something; mobile telephone',
  'n3|形態|けいたい|form, shape, figure',
  'n3|血管|けっかん|blood vessel',
  'n3|決行|けっこう|doing (with resolve), carrying out (e.g., a plan)',
  'n3|件|けん|matter, case, item',
  'n3|減少|げんしょう|decrease, reduction, decline',
  'n3|公演|こうえん|public performance',
  'n3|後悔|こうかい|regret, repentance',
  'n3|航海|こうかい|sail, voyage',
  'n3|拘束|こうそく|restriction, restraint',
  'n3|荒廃|こうはい|ruin',
  'n3|降伏|こうふく|capitulation, surrender, submission',
  'n3|興奮|こうふん|excitement, stimulation',
  'n3|語句|ごく|words, phrases',
  'n3|個々|ここ|individual, one by one',
  'n3|故人|こじん|the deceased',
  'n3|小銭|こぜに|coins, small change',
  'n3||ことによると|(depending on the circumstances)',
  'n3||コンテスト|contest',
  'n3|採集|さいしゅう|collecting, gathering',
  'n3|作|さく|a work, a harvest',
  'n3|策|さく|plan, policy',
  'n3|設備|せつび|equipment, device, facilities',
  'n3|絶滅|ぜつめつ|destruction, extinction',
  'n3|節約|せつやく|economizing, saving',
  'n3|攻める|せめる|to attack, to assault',
  'n3|責める|せめる|to condemn, to blame, to criticize',
  'n3|善|ぜん|good, virtue',
  'n3|全|ぜん|all, whole, entire',
  'n3|全員|ぜんいん|all members',
  'n3|専攻|せんこう|major subject, special study',
  'n3|全国|ぜんこく|the entire nation, country-wide, nation-wide',
  'n3|洗剤|せんざい|detergent',
  'n3|先日|せんじつ|the other day, a few days ago',
  'n3|前者|ぜんしゃ|the former',
  'n3|選手|せんしゅ|player selected for a team (usually athletic)',
  'n3|全身|ぜんしん|the whole body, full-length (portrait)',
  'n3|前進|ぜんしん|advance, drive, progress',
  'n3||センター|center',
  'n3|全体|ぜんたい|whole, entirety, whatever (is the matter)',
  'n3|選択|せんたく|selection, choice',
  'n3|宣伝|せんでん|advertisement, publicity',
  'n3|象|ぞう|elephant',
  'n3|騒音|そうおん|noise',
  'n3|増加|ぞうか|increase, addition',
  'n3|操作|そうさ|operation, management, processing',
  'n3|想像|そうぞう|imagination, guess',
  'n3|相続|そうぞく|succession, inheritance',
  'n3|装置|そうち|equipment, installation, apparatus',
  'n3|相当|そうとう|considerably, fairly; worth ~',
  'n3|速度|そくど|speed, velocity, rate',
  'n3|底|そこ|bottom, sole',
  'n3||そこで|so (conj.), accordingly',
  'n3|組織|そしき|organization; structure; tissue',
  'n3||そして|and then',
  'n3|注ぐ|そそぐ|to pour (into)',
  'n3|育つ|そだつ|to be brought up, to grow (up)',
  'n3||そっくり|the splitting image of; entirely',
  'n3||そっと|softly, gently',
  'n3|袖|そで|sleeve',
  'n3|備える|そなえる|to prepare, to furnish, to store',
  'n3|具える|そなえる|to be furnished with',
  'n3||そのうえ|in addition, furthermore',
  'n3||そのうち|before long, eventually, sooner or later',
  'n3||そのまま|without change, as it is (e.g., now)',
  'n3|蕎麦|そば|soba (buckwheat noodles)',
  'n3||ソファー|sofa, couch',
  'n3|粗末|そまつ|humble, miserable, crude',
  'n3||それぞれ|each, every, respectively',
  'n3||それでも|but (still), and yet, nevertheless',
  'n3||それと|and',
  'n3||それとも|or, or else',
  'n3|揃う|そろう|to become complete, to be equal',
  'n3|揃える|そろえる|to put things in order, to arrange',
  'n3|損|そん|loss, disadvantage',
  'n3|損害|そんがい|damage, loss',
  'n3|尊敬|そんけい|respect, reverence, honor',
  'n3|存在|そんざい|existence, being',
  'n3|尊重|そんちょう|respect, esteem, regard',
  'n3|田|た|rice field',
  'n3|他|た|other (esp. places and things)',
  'n3|対|たい|pair, couple, set',
  'n3|大|だい|big, great',
  'n3|題|だい|title, subject, theme',
  'n3|体育|たいいく|physical education, gymnastics, athletics',
  'n3|体温|たいおん|temperature (body)',
  'n3|大会|たいかい|convention, (big) tournament, mass meeting',
  'n3|大気|たいき|atmosphere',
  'n3|代金|だいきん|price, cost',
  'n3|退屈|たいくつ|tedium, boring',
  'n3|滞在|たいざい|stay, sojourn',
  'n3|大使|たいし|ambassador',
  'n3|大した|たいした|significant, great, considerable',
  'n3|体重|たいじゅう|(body) weight',
  'n3|対象|たいしょう|target; object (of worship, study, etc.); subject (i.e., of...',
  'n3|対照|たいしょう|contrast, antithesis, comparison',
  'n3|大臣|だいじん|cabinet minister',
  'n3|対する|たいする|to face, to confront, to oppose',
  'n3|大戦|たいせん|great war, great battle',
  'n3|態度|たいど|attitude, manner',
  'n3|大統領|だいとうりょう|president',
  'n3|大半|たいはん|most of, majority, mostly',
  'n3|代表|だいひょう|representative, delegation',
  'n3|大部分|だいぶぶん|most part, majority',
  'n3||タイプライター|typewriter',
  'n3|逮捕|たいほ|arrest, apprehension, capture',
  'n3|題名|だいめい|title',
  'n3||ダイヤ|(railway) schedule; diamond',
  'n3|太陽|たいよう|sun',
  'n3|平ら|たいら|flatness, level, smooth',
  'n3|代理|だいり|representation, proxy, deputy',
  'n3|大陸|たいりく|continent',
  'n3|倒す|たおす|to throw down, to beat',
  'n3||タオル|(hand) towel',
  'n3||だが|but, however',
  'n3|互い|たがい|mutual, each other',
  'n3|高める|たかめる|to raise, to lift, to boost',
  'n3|宝|たから|treasure',
  'n3|宅|たく|house, home',
  'n3|炊く|たく|to boil, to cook',
  'n3|焚く|たく|to burn, to kindle, to build a fire',
  'n3|抱く|だく|to embrace, to hug',
  'n3||だけど|however',
  'n3||たしか|certain, sure, if I remember correctly',
  'n3|確かめる|たしかめる|to ascertain, to make sure',
  'n3|多少|たしょう|a little (same as 少し (すこし))',
  'n3|助かる|たすかる|to be saved; (something) helps (v.i.)',
  'n3|助ける|たすける|to help (v.t.), to save, to rescue',
  'n3||ただ|free of charge; just (~); only (~)',
  'n3|只|ただ|free of charge, mere, only',
  'n3|唯|ただ|mere, sole, plain',
  'n3|戦い|たたかい|battle, fight',
  'n3|戦う|たたかう|to fight, to compete, to battle',
  'n3|叩く|たたく|to strike, to beat',
  'n3|直ちに|ただちに|at once, immediately',
  'n3|畳む|たたむ|to fold (clothes)',
  'n3|立ち上がる|たちあがる|to stand up',
  'n3|立場|たちば|standpoint, position, situation',
  'n3|建つ|たつ|to stand; to be built (v.i.), to erect, to be erected',
  'n3|経つ|たつ|(time) passes',
  'n3|達する|たっする|to reach, to get to',
  'n3|唯|たった|only, just',
  'n3||だって|but, because, even',
  'n3||たっぷり|full, in plenty, ample',
  'n3||たとえ|even if, no matter, though',
  'n3|谷|たに|valley',
  'n3|他人|たにん|unrelated person, stranger',
  'n3|種|たね|seed; material; cause',
  'n3|束|たば|bunch, bundle',
  'n3|足袋|たび|Japanese socks (with split toe)',
  'n3|度|たび|counter for occurrences',
  'n3|旅|たび|travel, trip, journey',
  'n3||たびたび|often, repeatedly, frequently',
  'n3|玉|たま|ball, sphere, coin',
  'n3|球|たま|globe, sphere, ball',
  'n3|弾|たま|bullet, shot',
  'n3|偶|たま|even number, couple, friend',
  'n3|騙す|だます|to trick, to cheat, to deceive',
  'n3|偶々|たまたま|unexpectedly, accidentally, by chance',
  'n3||たまらない|intolerable, unbearable, unendurable',
  'n3|溜まる|たまる|to collect, to gather, to accumulate',
  'n3|黙る|だまる|to be silent',
  'n3|試し|ためし|trial, test',
  'n3|試す|ためす|to attempt, to test',
  'n3|溜める|ためる|to accumulate, to collect',
  'n3|便り|たより|news, correspondence, letter',
  'n3|頼る|たよる|to rely on, to have recourse to, to depend on',
  'n3|段|だん|step, stair, grade',
  'n3|単位|たんい|credit (for a course in school); unit, denomination',
  'n3|単語|たんご|word; vocabulary',
  'n3|男子|だんし|young man',
  'n3|単純|たんじゅん|simplicity',
  'n3|誕生|たんじょう|birth',
  'n3||ダンス|dance',
  'n3|団体|だんたい|organization, association',
  'n3|担当|たんとう|(in) charge',
  'n3|単なる|たんなる|mere, simple, sheer',
  'n3|単に|たんに|simply, merely',
  'n3|地|ち|earth',
  'n3|地位|ちい|(social) position, status',
  'n3|地域|ちいき|area, region',
  'n3||チーズ|cheese',
  'n3||チーム|team',
  'n3|知恵|ちえ|wisdom, wit, intelligence',
  'n3|地下|ちか|basement, underground',
  'n3|違い|ちがい|difference, discrepancy',
  'n3|違いない|ちがいない|(phrase) sure, no mistaking it, for certain',
  'n3|近頃|ちかごろ|lately, recently, nowadays',
  'n3|地球|ちきゅう|the earth',
  'n3|地区|ちく|district, section',
  'n3|遅刻|ちこく|lateness, late coming',
  'n3|知事|ちじ|prefectural governor',
  'n3|知識|ちしき|knowledge, information',
  'n3|父親|ちちおや|father',
  'n3|知能|ちのう|intelligence, brains',
  'n3|地平線|ちへいせん|horizon',
  'n3|地方|ちほう|area, locality, region',
  'n3|茶|ちゃ|tea',
  'n3||チャンス|chance, opportunity',
  'n3||ちゃんと|perfectly, properly, exactly',
  'n3|中|ちゅう|inside, middle, among',
  'n3|注|ちゅう|annotation, explanatory note',
  'n3|中央|ちゅうおう|central, center, middle',
  'n3|中学|ちゅうがく|middle school, junior high school',
  'n3|中古|ちゅうこ|used, second-hand',
  'n3|中止|ちゅうし|suspension, stoppage, discontinuance',
  'n3|駐車|ちゅうしゃ|parking (e.g., car)',
  'n3|昼食|ちゅうしょく|lunch (same as 昼ご飯 (ひるごはん))',
  'n3|中心|ちゅうしん|center, core',
  'n3|注目|ちゅうもく|notice, attention, observation',
  'n3|注文|ちゅうもん|order, request',
  'n3|長期|ちょうき|long time period',
  'n3|調査|ちょうさ|survey; investigation',
  'n3|調子|ちょうし|condition, state, tune, tone',
  'n3|頂上|ちょうじょう|top, summit, peak',
  'n3||ちょうだい|-- colloquial form of ください; typically used by children or...',
  'n3|貯金|ちょきん|(bank) savings',
  'n3|直接|ちょくせつ|direct, immediate, firsthand',
  'n3|著者|ちょしゃ|author, writer',
  'n3|散らす|ちらす|to scatter, to disperse, to distribute',
  'n3|散る|ちる|to fall, to scatter (e.g., blossoms)',
  'n3|遂に|ついに|finally, at last',
  'n3|通過|つうか|passage through, passing',
  'n3|通貨|つうか|currency',
  'n3|通学|つうがく|commuting to school',
  'n3|通勤|つうきん|commuting to work',
  'n3|通行|つうこう|passage, passing',
  'n3|通じる|つうじる|to run to, to lead to, to communicate',
  'n3|通信|つうしん|correspondence, communications',
  'n3|通訳|つうやく|interpretation; interpreter',
  'n3|捕まる|つかまる|to be arrested; to be caught',
  'n3|掴む|つかむ|to seize, to catch, to grasp',
  'n3|疲れ|つかれ|tiredness, fatigue',
  'n3|付き合い|つきあい|socialization; friendship; association',
  'n3|付合う|つきあう|to associate with, to keep company with, to get on with',
  'n3|次々|つぎつぎ|in succession, one by one',
  'n3|付く|つく|to adjoin, to be attached, to adhere',
  'n3|就く|つく|to settle in (place), to take (seat position), to study...',
  'n3|突く|つく|to thrust, to strike; to poke',
  'n3|次ぐ|つぐ|to rank next to, to come after',
  'n3|注ぐ|つぐ|to pour (into)',
  'n3|付ける|つける|to attach, to join, to add',
  'n3|着ける|つける|to put on, to wear; to draw up',
  'n3|伝わる|つたわる|to be handed down, to be transmitted',
  'n3|土|つち|earth, soil',
  'n3|続き|つづき|sequel, continuation',
  'n3|包み|つつみ|bundle, package',
  'n3|勤め|つとめ|work, employment',
  'n3|務め|つとめ|duty',
  'n3|繋がる|つながる|to be connected to, to be related to',
  'n3|繋ぐ|つなぐ|to tie, to fasten, to connect',
  'n3|繋げる|つなげる|to connect',
  'n3|常に|つねに|always (same as いつも) (written expression)',
  'n3|翼|つばさ|wings',
  'n3||つまり|namely; in other words; in short',
  'n3|罪|つみ|crime, fault, indiscretion',
  'n3|積む|つむ|to pile up, to stack',
  'n3|詰める|つめる|to pack, to shorten, to work out (details)',
  'n3|積もる|つもる|to pile up',
  'n3|梅雨|つゆ|rainy season',
  'n3|辛い|つらい|painful, heart-breaking',
  'n3|釣|つり|fishing',
  'n3|連れ|つれ|companion, company',
  'n3|出|で|outflow, coming (going) out, graduate (of)',
  'n3|出会い|であい|meeting, rendezvous, encounter',
  'n3|出合い|であい|an encounter',
  'n3|出会う|であう|to meet by chance, to come across, to happen to encounter',
  'n3|提案|ていあん|proposal, proposition, suggestion',
  'n3|定期|ていき|fixed term',
  'n3|抵抗|ていこう|resistance, opposition',
  'n3|提出|ていしゅつ|presentation, submission, filing',
  'n3|停電|ていでん|failure of electricity',
  'n3|程度|ていど|degree, amount, level',
  'n3|停留所|ていりゅうじょ|bus or tram stop',
  'n3||デート|date (in the sense of \'social engagement\' only)',
  'n3|敵|てき|enemy, rival',
  'n3|出来事|できごと|incident happening, event',
  'n3|適する|てきする|to fit, to suit',
  'n3|適切|てきせつ|appropriate, adequate, relevance',
  'n3|適度|てきど|moderate',
  'n3|適用|てきよう|applying',
  'n3||できれば|if possible…',
  'n3|手品|てじな|conjuring trick, magic',
  'n3||ですから|therefore',
  'n3|鉄|てつ|iron',
  'n3|哲学|てつがく|philosophy',
  'n3|手伝い|てつだい|help, helper, assistant',
  'n3|徹底|てってい|thoroughness, completeness',
  'n3|鉄道|てつどう|railway; railroad',
  'n3|徹夜|てつや|staying up all night, sleepless night',
  'n3|手間|てま|time, labor',
  'n3||デモ|demo, demonstration',
  'n3|典型|てんけい|type, pattern, archetypal',
  'n3|天候|てんこう|weather',
  'n3|電子|でんし|electron; electronic',
  'n3||テント|tent',
  'n3|伝統|でんとう|tradition, convention',
  'n3|天然|てんねん|nature, spontaneity',
  'n3|問い|とい|question, query',
  'n3|党|とう|party (political)',
  'n3|塔|とう|tower, pagoda',
  'n3|答案|とうあん|examination paper, examination script',
  'n3|同一|どういつ|identity, sameness, similarity',
  'n3|銅貨|どうか|copper coin',
  'n3|当時|とうじ|at that time, in those days (same as そのころ)',
  'n3|動詞|どうし|verb',
  'n3|同時|どうじ|simultaneous(ly), same time',
  'n3||どうしても|at any cost, no matter what, no matter how hard one tries',
  'n3||どうぞよろしく|pleased to meet you',
  'n3|到着|とうちゃく|arrival',
  'n3|道徳|どうとく|morals',
  'n3|投票|とうひょう|voting, poll',
  'n3|東洋|とうよう|Orient',
  'n3|同様|どうよう|identical, same (kind), like',
  'n3|童謡|どうよう|children\'s song, nursery rhyme',
  'n3|同僚|どうりょう|colleague; co-worker',
  'n3|道路|どうろ|road',
  'n3|通す|とおす|to let pass, to overlook, to continue',
  'n3|通り過ぎる|とおりすぎる|to pass, to pass through',
  'n3|都会|とかい|city',
  'n3|溶く|とく|to dissolve (paint)',
  'n3|解く|とく|to unfasten; answer, solve',
  'n3|退く|どく|to retreat, to recede, to withdraw',
  'n3|毒|どく|poison, toxicant',
  'n3|得意|とくい|pride, triumph, prosperity',
  'n3|読書|どくしょ|reading',
  'n3|独身|どくしん|single, unmarried',
  'n3|特徴|とくちょう|characteristic(s); feature(s); trait(s)',
  'n3|特長|とくちょう|forte, merit',
  'n3|独特|どくとく|peculiarity, uniqueness, characteristic',
  'n3|独立|どくりつ|independence (e.g., Ind. Day), self-support',
  'n3|溶ける|とける|to melt, to thaw, to dissolve',
  'n3|解ける|とける|to come untied, to come apart',
  'n3||どこか|somewhere, anywhere',
  'n3||ところが|however, while, even if',
  'n3||ところで|by the way; even if',
  'n3|登山|とざん|mountain-climbing',
  'n3|都市|とし|town, city, urban',
  'n3|年月|としつき|months and years',
  'n3|図書|としょ|books',
  'n3|年寄|としより|old people, the aged',
  'n3|閉じる|とじる|to close (e.g., book, eyes), to shut',
  'n3|途端|とたん|just (now, at the moment, etc.)',
  'n3|土地|とち|plot of land, lot, soil',
  'n3|突然|とつぜん|abruptly, suddenly, unexpectedly',
  'n3||トップ|top',
  'n3|届く|とどく|to reach',
  'n3||とにかく|anyhow, at any rate, anyway',
  'n3|飛ばす|とばす|to skip over, to omit',
  'n3|飛び出す|とびだす|to jump out, to rush out, to fly out',
  'n3|留める|とめる|to fasten, to turn off, to detain',
  'n3|泊める|とめる|to have someone stay (over night) (v.t.)',
  'n3|友|とも|friend, companion, pal',
  'n3|共に|ともに|sharing with, participate in',
  'n3|虎|とら|tiger',
  'n3||ドライブ|drive, driving',
  'n3||トラック|truck; (running) track',
  'n3||ドラマ|drama',
  'n3||トランプ|playing cards (lit: trump)',
  'n3|取り上げる|とりあげる|to take up, to pick up; to confiscate',
  'n3|努力|どりょく|great effort, exertion, endeavor',
  'n3||トレーニング|training',
  'n3||ドレス|dress',
  'n3|取れる|とれる|to come off, to be taken off',
  'n3|泥|どろ|mud',
  'n3||トン|ton (1000 lbs.)',
  'n3||とんでもない|outrageous, No way!',
  'n3||どんなに|how, how much',
  'n3||トンネル|tunnel',
  'n3|名|な|name, reputation',
  'n3|内容|ないよう|subject, contents, detail',
  'n3||なお|still, yet',
  'n3|仲|なか|relation, relationship',
  'n3|流す|ながす|to drain, to float, to shed (e.g., blood, tears)',
  'n3|半ば|なかば|middle, halfway',
  'n3|仲間|なかま|company, fellow, colleague, associate',
  'n3|中身|なかみ|content(s); substance',
  'n3|中味|なかみ|contents, interior, filling',
  'n3|眺め|ながめ|scene; view; prospect; outlook',
  'n3|眺める|ながめる|to view, to gaze at',
  'n3|流れ|ながれ|stream, current',
  'n3|流れる|ながれる|to flow, to be washed away',
  'n3|亡くす|なくす|to lose someone',
  'n3|殴る|なぐる|to strike; to hit; to punch',
  'n3|無し|なし|without',
  'n3||なぜなら|because',
  'n3|謎|なぞ|riddle, puzzle, enigma',
  'n3|納得|なっとく|consent, assent, understanding',
  'n3|何か|なにか|something',
  'n3||なにも|nothing',
  'n3|鍋|なべ|saucepan, pot',
  'n3|生|なま|raw, unprocessed',
  'n3|怠ける|なまける|to be idle, to neglect',
  'n3|波|なみ|wave',
  'n3|涙|なみだ|tear',
  'n3|悩む|なやむ|to agonize, to be troubled',
  'n3|鳴らす|ならす|to ring, to sound',
  'n3|為る|なる|to change, to be of use, to reach to',
  'n3|生る|なる|to bear fruit',
  'n3|馴れる|なれる|to become domesticated, to become tame',
  'n3|縄|なわ|rope',
  'n3|何で|なんで|Why, What for',
  'n3|何でも|なんでも|by all means, everything',
  'n3|何とか|なんとか|somehow, anyhow, one way or another',
  'n3|似合う|にあう|to suit (a person), to match (clothing), (something) becomes...',
  'n3|煮える|にえる|to boil, to cook, to be cooked',
  'n3|苦手|にがて|poor (at), weak (in), dislike (of)',
  'n3|握る|にぎる|to grasp, to seize, to mold sushi',
  'n3|日|にち|day',
  'n3|日常|にちじょう|ordinary, regular, everyday',
  'n3|日光|にっこう|sunlight',
  'n3|日中|にっちゅう|daytime, broad daylight',
  'n3||にっこり|smile sweetly, smile, grin',
  'n3|日本|にっぽん|Japan',
  'n3|日本|にほん|Japan',
  'n3|入場|にゅうじょう|entrance, admission, entering',
  'n3|煮る|にる|to boil, to cook',
  'n3|人気|にんき|popularity',
  'n3|人間|にんげん|human being, person',
  'n3|抜く|ぬく|to extract, to omit, to unplug',
  'n3|抜ける|ぬける|to come out, to fall out, to be omitted',
  'n3|布|ぬの|cloth',
  'n3|濡らす|ぬらす|to wet, to soak',
  'n3|根|ね|root',
  'n3|値|ね|value, price, cost',
  'n3|願い|ねがい|desire, wish, request',
  'n3|願う|ねがう|to desire, to wish, to request',
  'n3|鼠|ねずみ|mouse, rat',
  'n3|熱帯|ねったい|tropics',
  'n3|熱中|ねっちゅう|enthusiasm, zeal, mania',
  'n3|年間|ねんかん|year',
  'n3|年月|ねんげつ|months and years',
  'n3|年中|ねんじゅう|whole year, always, everyday',
  'n3|年代|ねんだい|age, era, period',
  'n3|年齢|ねんれい|age, years',
  'n3|野|の|field',
  'n3|能|のう|being skilled in, nicely, properly',
  'n3|農家|のうか|farmer, farm family',
  'n3|農業|のうぎょう|agriculture',
  'n3|農民|のうみん|farmers, peasants',
  'n3|能力|のうりょく|ability, faculty',
  'n3||ノー|no',
  'n3|軒|のき|eaves',
  'n3|残す|のこす|to leave (behind, over), to save, to reserve',
  'n3|残り|のこり|remaining, left-over',
  'n3|乗せる|のせる|to place on (something), to take on board',
  'n3|載せる|のせる|to place on (something); to publish',
  'n3|覗く|のぞく|to peek in, to look in',
  'n3|除く|のぞく|to remove, to exclude, to except',
  'n3|望み|のぞみ|wish, desire, (a) hope',
  'n3|望む|のぞむ|to desire, to wish for; to view',
  'n3|後|のち|afterwards, since then',
  'n3||ノック|knock; fungo (baseball)',
  'n3|伸ばす|のばす|to extend, to stretch, to reach out',
  'n3|延ばす|のばす|to extend, to stretch, to reach out',
  'n3|伸びる|のびる|to extend, to make progress, to grow',
  'n3|延びる|のびる|to be prolonged',
  'n3|述べる|のべる|to state, to express, to mention',
  'n3|上る|のぼる|to ascend, to go up, to climb',
  'n3|昇る|のぼる|to arise, to ascend, to go up',
  'n3|載る|のる|to appear (in print), to be recorded',
  'n3||のんびり|carefree, at leisure',
  'n3|場|ば|place, field (physics)',
  'n3||パーセント|percent',
  'n3|灰|はい|ash',
  'n3|梅雨|ばいう|rainy season',
  'n3||バイオリン|violin',
  'n3||ハイキング|hiking',
  'n3|配達|はいたつ|delivery, distribution',
  'n3||パイプ|pipe; channels official or otherwise',
  'n3|俳優|はいゆう|actor, actress, performer',
  'n3||パイロット|pilot',
  'n3|生える|はえる|to grow, to spring up; to cut (teeth)',
  'n3|墓|はか|grave, tomb',
  'n3|馬鹿|ばか|fool, idiot',
  'n3|博士|はかせ|doctorate, PhD., doctor',
  'n3|計る|はかる|to measure, to weigh, to survey',
  'n3|量る|はかる|to measure, to weigh, to survey',
  'n3|測る|はかる|to measure, to weigh, to survey',
  'n3|掃く|はく|to sweep, to brush, to gather up',
  'n3|吐く|はく|to throw up, to vomit',
  'n3|拍手|はくしゅ|clapping hands, applause',
  'n3|莫大|ばくだい|enormous, vast',
  'n3|爆発|ばくはつ|explosion, detonation, eruption',
  'n3|博物館|はくぶつかん|museum',
  'n3|激しい|はげしい|violent, vehement, intense',
  'n3||はさみ|scissors',
  'n3|破産|はさん|(personal) bankruptcy',
  'n3|端|はし|end (e.g., of street), edge, margin',
  'n3|始まり|はじまり|origin, beginning',
  'n3||パス|path, pass (in games)',
  'n3|外す|はずす|to unfasten, to remove',
  'n3||パスポート|passport',
  'n3|外れる|はずれる|to be disconnected, to be out (e.g., of gear)',
  'n3|旗|はた|flag',
  'n3|肌|はだ|skin',
  'n3|裸|はだか|naked, nude',
  'n3|畑|はたけ|field, patch',
  'n3|働き|はたらき|work, labor',
  'n3||バッグ|bag',
  'n3|発見|はっけん|discovery, detection, finding',
  'n3|発行|はっこう|issue (publications)',
  'n3|発車|はっしゃ|departure of a vehicle',
  'n3|発射|はっしゃ|firing, shooting, discharge',
  'n3|罰する|ばっする|to punish, to penalize',
  'n3|発達|はったつ|development, growth',
  'n3||ばったり|(to meet) by chance',
  'n3|発展|はってん|development, growth, progress',
  'n3|発表|はっぴょう|announcement; publication; presentation',
  'n3|発明|はつめい|invention',
  'n3|派手|はで|showy, flashy, gaudy',
  'n3|話し合う|はなしあう|to discuss, to talk together',
  'n3|離す|はなす|to part, to separate',
  'n3|放す|はなす|to separate, to set free',
  'n3|離れる|はなれる|(something, someone) separates; parts from; to be apart',
  'n3|放れる|はなれる|to leave, to get free, to cut oneself off',
  'n3|羽|はね|wing',
  'n3|羽根|はね|feather',
  'n3|幅|はば|width, breadth',
  'n3|母親|ははおや|mother',
  'n3|省く|はぶく|to omit, to eliminate',
  'n3|場面|ばめん|scene, setting (e.g., of novel)',
  'n3|流行る|はやる|to be popular, to come into fashion',
  'n3|腹|はら|abdomen, belly, stomach',
  'n3|原|はら|field, plain',
  'n3||バランス|balance',
  'n3|針|はり|needle, hand (e.g., clock)',
  'n3|範囲|はんい|extent, scope, range',
  'n3|反抗|はんこう|opposition, resistance',
  'n3|犯罪|はんざい|crime',
  'n3||ハンサム|handsome',
  'n3|反省|はんせい|reflection, reconsideration, regret',
  'n3|判断|はんだん|judgment, decision',
  'n3|犯人|はんにん|offender, criminal',
  'n3|販売|はんばい|sale, selling, marketing',
  'n3|灯|ひ|light',
  'n3||ビール|beer',
  'n3|被害|ひがい|damage',
  'n3|比較|ひかく|comparison',
  'n3||ピクニック|picnic',
  'n3|悲劇|ひげき|tragedy',
  'n3|飛行|ひこう|aviation, flight',
  'n3|膝|ひざ|knee, lap',
  'n3|非常|ひじょう|emergency, extraordinary, unusual',
  'n3|美人|びじん|beautiful person (woman)',
  'n3|額|ひたい|forehead, brow',
  'n3|日付|ひづけ|date, dating',
  'n3|引越し|ひっこし|moving, changing residence',
  'n3|必死|ひっし|desperation, frantic, inevitable result',
  'n3||ぴったり|exactly, neatly, sharp',
  'n3|引っ張る|ひっぱる|to pull, to stretch, to drag',
  'n3|否定|ひてい|negation, denial',
  'n3||ビデオ|video tape; VCR',
  'n3|一言|ひとこと|one word',
  'n3|人込み|ひとごみ|crowd of people',
  'n3|等しい|ひとしい|equal',
  'n3|独り|ひとり|alone, unmarried',
  'n3|一人一人|ひとりひとり|one by one, each',
  'n3|批判|ひはん|criticism',
  'n3|批評|ひひょう|criticism, review, commentary',
  'n3|秘密|ひみつ|secret, secrecy',
  'n3|微妙|びみょう|delicate, subtle',
  'n3|紐|ひも|string, cord',
  'n3|冷やす|ひやす|to cool, to refrigerate',
  'n3|費用|ひよう|cost, expense',
  'n3|表|ひょう|table (e.g., Tab 1), chart, list',
  'n3|秒|びょう|second (60th min)',
  'n3|評価|ひょうか|assessment, evaluation',
  'n3|表現|ひょうげん|expression, presentation',
  'n3|表情|ひょうじょう|facial expression',
  'n3|平等|びょうどう|equality, impartiality, evenness',
  'n3|評判|ひょうばん|fame, reputation',
  'n3|表面|ひょうめん|surface, outside, face',
  'n3|広がる|ひろがる|to spread (out), to extend, to stretch, to reach to, to get...',
  'n3|広げる|ひろげる|to spread, to extend, to expand, to enlarge',
  'n3|広める|ひろめる|to broaden, to propagate',
  'n3|品|ひん|goods; taste, elegance',
  'n3|瓶|びん|bottle',
  'n3|便|びん|way, means; flight',
  'n3||ピン|pin',
  'n3|不|ふ|un(~), non(~), negative prefix',
  'n3|不|ぶ|un(~), non(~), negative prefix',
  'n3|無|ぶ|nothing, naught, nil, zero',
  'n3|分|ぶ|dividing, part',
  'n3|不安|ふあん|anxiety, uneasiness',
  'n3|風景|ふうけい|scenery',
  'n3|夫婦|ふうふ|married couple, husband and wife',
  'n3|笛|ふえ|flute, whistle',
  'n3|不可|ふか|wrong, bad, impossible',
  'n3|深まる|ふかまる|to deepen',
  'n3|武器|ぶき|weapon, arms',
  'n3|拭く|ふく|to wipe, to dry',
  'n3|服装|ふくそう|clothes, attire',
  'n3|含む|ふくむ|to contain, to include',
  'n3|含める|ふくめる|to include',
  'n3|袋|ふくろ|bag, sack',
  'n3|不幸|ふこう|unhappiness, sorrow, misfortune',
  'n3|節|ふし|tune, tone, knob',
  'n3|無事|ぶじ|safety, peace',
  'n3|不思議|ふしぎ|mystery, curiosity',
  'n3|不自由|ふじゆう|discomfort, disability, inconvenience',
  'n3|夫人|ふじん|wife, Mrs, madam',
  'n3|婦人|ふじん|woman (same as 女性 (じょせい)、女の人 (おんなのひと))',
  'n3|不正|ふせい|injustice, unfairness',
  'n3|防ぐ|ふせぐ|to defend (against), to protect, to prevent',
  'n3|不足|ふそく|insufficiency, shortage',
  'n3|舞台|ぶたい|stage (theater)',
  'n3|双子|ふたご|twins, a twin',
  'n3|再び|ふたたび|again, once more, a second time',
  'n3|普段|ふだん|in everyday situations, usually, ordinarily',
  'n3|縁|ふち|edge, rim',
  'n3|打つ|ぶつ|to hit, to strike',
  'n3|不通|ふつう|blockade, interruption, stoppage',
  'n3|物価|ぶっか|(commodity/consumer) prices',
  'n3||ぶつかる|to strike, to collide with',
  'n3||ぶつける|to knock, to strike hard, to hit and attack',
  'n3|物質|ぶっしつ|material, substance',
  'n3|物理|ぶつり|physics',
  'n3|筆|ふで|writing brush',
  'n3||ふと|suddenly, accidentally, incidentally',
  'n3|部分|ぶぶん|portion, section, part',
  'n3|不平|ふへい|complaint, discontent, dissatisfaction',
  'n3|不満|ふまん|dissatisfaction, discontent, complaints',
  'n3|増やす|ふやす|to increase (v.t.), to add to',
  'n3|殖やす|ふやす|to increase, to add to',
  'n3||プラス|plus',
  'n3||プラスチック|plastic',
  'n3||プラン|plan',
  'n3|不利|ふり|disadvantage, drawback',
  'n3|振る|ふる|to wave, to shake; to sprinkle; to cast (actor)',
  'n3|震える|ふるえる|to shiver, to shake, to quake',
  'n3||ブレーキ|a brake',
  'n3|触れる|ふれる|to touch, to feel, to violate',
  'n3||プロ|professional',
  'n3|分|ぶん|dividing, part, segment',
  'n3|文|ぶん|sentence',
  'n3|雰囲気|ふんいき|atmosphere (e.g., musical), mood, ambiance',
  'n3|分析|ぶんせき|analysis',
  'n3|文明|ぶんめい|civilization',
  'n3|分野|ぶんや|field, sphere',
  'n3|塀|へい|wall, fence',
  'n3|平均|へいきん|equilibrium, balance, average',
  'n3|平和|へいわ|peace',
  'n3|別に|べつに|(not) particularly, nothing',
  'n3|減らす|へらす|to decrease, to diminish',
  'n3|減る|へる|to decrease (in size or number), to diminish',
  'n3||ベルト|Belt for western clothes',
  'n3|変化|へんか|change, variation, shift',
  'n3||ペンキ|paint',
  'n3|変更|へんこう|change, modification, alteration',
  'n3||ベンチ|bench',
  'n3|弁当|べんとう|box lunch',
  'n3|方|ほう|side',
  'n3|法|ほう|Act (law: the X Act)',
  'n3|棒|ぼう|pole, rod, stick',
  'n3|冒険|ぼうけん|risk, venture, adventure',
  'n3|方向|ほうこう|direction, course, way',
  'n3|報告|ほうこく|report, information',
  'n3|宝石|ほうせき|gem, jewel',
  'n3|包装|ほうそう|packing, wrapping',
  'n3|豊富|ほうふ|abundance, plenty',
  'n3|方法|ほうほう|method, means, technique',
  'n3|方々|ほうぼう|here and there, everywhere',
  'n3|訪問|ほうもん|call, visit',
  'n3|吠える|ほえる|to bark, to howl',
  'n3||ボーイ|porter; boy',
  'n3||ボート|rowing boat',
  'n3||ホーム|platform; home',
  'n3||ボール|ball; bowl',
  'n3|他|ほか|other (esp. places and things)',
  'n3|誇り|ほこり|pride',
  'n3|埃|ほこり|dust',
  'n3|保証|ほしょう|guarantee, assurance, warranty',
  'n3|保存|ほぞん|preservation, conservation',
  'n3|歩道|ほどう|walkway',
  'n3|仏|ほとけ|Buddha',
  'n3|骨|ほね|bone',
  'n3|炎|ほのお|flame',
  'n3|頬|ほほ|cheek (of face)',
  'n3|頬|ほお|cheek (of face)',
  'n3||ほぼ|almost, roughly',
  'n3|微笑む|ほほえむ|to smile',
  'n3|堀|ほり|moat, canal',
  'n3|濠|ほり|moat',
  'n3|本当|ほんと|truth, reality',
  'n3|本人|ほんにん|the person himself',
  'n3|本物|ほんもの|genuine article',
  'n3||ぼんやり|dim, faint, vague',
  'n3|間|ま|space, room, pause',
  'n3||まあ|well (used when making a modest or hesitant statement)',
  'n3||マーケット|market',
  'n3||マイク|mic',
  'n3|迷子|まいご|lost (stray) child',
  'n3||マイナス|minus',
  'n3|任せる|まかせる|to entrust to another, to leave to',
  'n3|巻く|まく|to wind, to coil, to roll',
  'n3|蒔く|まく|to sow (seeds)',
  'n3|撒く|まく|to scatter, to sprinkle, to sow',
  'n3|幕|まく|curtain, act (in play)',
  'n3|負け|まけ|defeat, loss',
  'n3|孫|まご|grandchild',
  'n3||まさか|by no means',
  'n3||まさに|correctly, surely',
  'n3|混ざる|まざる|to be mixed, to mingle with',
  'n3|交ざる|まざる|to be mixed, to mingle with',
  'n3|混じる|まじる|to be mixed, to mingle with',
  'n3|交じる|まじる|to be mixed, to mingle with',
  'n3|増す|ます|to increase, to gain',
  'n3|貧しい|まずしい|poor, needy',
  'n3||マスター|bar owner, master (e.g., arts, science)',
  'n3||ますます|increasingly (same as もっと), more and more',
  'n3|混ぜる|まぜる|to mix, to stir',
  'n3|交ぜる|まぜる|to be mixed, to be blended with',
  'n3|街|まち|town; street, road',
  'n3|間違い|まちがい|mistake',
  'n3|松|まつ|pine tree',
  'n3|真っ赤|まっか|deep red, flushed (of face)',
  'n3|全く|まったく|really, completely',
  'n3|祭|まつり|festival, feast',
  'n3||まとまる|to be collected, to be settled, to be in order',
  'n3||まとめる|to put in order, to collect, to bring to a conclusion',
  'n3|学ぶ|まなぶ|to learn; to study',
  'n3|真似|まね|mimicry, imitation, behavior',
  'n3|招く|まねく|to invite',
  'n3||まぶしい|dazzling, radiant',
  'n3|柵|さく|fence, paling',
  'n3|裂ける|さける|to split, to tear, to burst',
  'n3|裁く|さばく|to judge',
  'n3|酸化|さんか|oxidation',
  'n3|死|し|death, decease',
  'n3|資格|しかく|qualifications, requirements, capabilities',
  'n3|視覚|しかく|sense of sight, vision',
  'n3|指揮|しき|command, direction',
  'n3|磁気|じき|magnetism',
  'n3|磁器|じき|porcelain, china',
  'n3|自己|じこ|self, oneself',
  'n3|字体|じたい|font, lettering',
  'n3|辞退|じたい|refusal',
  'n3|視点|してん|opinion, point of view, visual point',
  'n3|脂肪|しぼう|fat, grease',
  'n3|志望|しぼう|wish, desire, ambition',
  'n3|衆|しゅう|masses, people',
  'n3|住|じゅう|dwelling, living',
  'n3|修飾|しゅうしょく|ornamentation; modification (gram)',
  'n3|私用|しよう|personal use, private business',
  'n3|仕様|しよう|way, method, specification',
  'n3|情|じょう|feelings, emotion, passion',
  'n3|生涯|しょうがい|one\'s lifetime',
  'n3|上司|じょうし|one\'s superior',
  'n3|正体|しょうたい|natural shape, one\'s true colors, true character',
  'n3|照明|しょうめい|illumination',
  'n3|女史|じょし|Ms.',
  'n3|助詞|じょし|(gram) particle(s), postposition',
  'n3||ショック|shock',
  'n3|進行|しんこう|advance',
  'n3|新興|しんこう|rising, developing, emergent',
  'n3|振興|しんこう|promotion, encouragement',
  'n3|申告|しんこく|report, statement',
  'n3|真理|しんり|truth',
  'n3|水洗|すいせん|flushing',
  'n3||ストレス|stress',
  'n3|擦る|する|to rub, to chafe',
  'n3|正規|せいき|regular, legitimate',
  'n3|精巧|せいこう|elaborate, delicate, exquisite',
  'n3|精算|せいさん|exact calculation, adjustment',
  'n3|成年|せいねん|majority, adult age',
  'n3|声明|せいめい|declaration, statement, proclamation',
  'n3|姓名|せいめい|full name',
  'n3|生理|せいり|physiology, menses',
  'n3|節|せつ|when, if; section; clause',
  'n3|膳|ぜん|(small) table, tray, meal',
  'n3|禅|ぜん|Zen (Buddhism)',
  'n3|選挙|せんきょ|election',
  'n3|先行|せんこう|preceding, going first',
  'n3|選考|せんこう|selection, screening',
  'n3|相|そう|aspect, phase, countenance',
  'n3|沿う|そう|to run along, to follow',
  'n3|添う|そう|to accompany, to comply with',
  'n3|僧|そう|monk, priest',
  'n3|像|ぞう|statue, image',
  'n3|捜査|そうさ|search (esp. in criminal investigations, investigation)',
  'n3|操縦|そうじゅう|management, control, manipulation',
  'n3|創造|そうぞう|creation',
  'n3|隊|たい|party, troops',
  'n3|退学|たいがく|dropping out of school',
  'n3||タイトル|title',
  'n3||ダウン|down',
  'n3|高まる|たかまる|to rise; to grow; to mount (v.i.)',
  'n3|断つ|たつ|to sever, to cut off',
  'n3|盾|たて|shield',
  'n3|例え|たとえ|example; even though',
  'n3||チャイム|chime',
  'n3|挑戦|ちょうせん|challenge, defiance',
  'n3|治療|ちりょう|medical treatment',
  'n3|対|つい|pair, couple, set',
  'n3|接ぐ|つぐ|to join; to piece together; to set (bones); to graft (trees)',
  'n3|継ぐ|つぐ|to succeed (someone in a business or inheritance',
  'n3|摘む|つむ|to pluck, to pick, to trim',
  'n3|露|つゆ|dew',
  'n3|強まる|つよまる|to get strong, to gain strength',
  'n3|強める|つよめる|to strengthen, to emphasize',
  'n3||データ|data',
  'n3||デザイン|design',
  'n3||デザート|dessert',
  'n3|転校|てんこう|change schools',
  'n3|伝言|でんごん|verbal message',
  'n3||と|and',
  'n3|問う|とう|to ask, to question',
  'n3|棟|とう|ridge (of roof',
  'n3|倒産|とうさん|(corporate) bankruptcy, insolvency',
  'n3|同士|どうし|one another, companion, comrade',
  'n3|同志|どうし|same mind, comrade, kindred soul',
  'n3|当然|とうぜん|obvious; natural',
  'n3|動揺|どうよう|disturbance, flutter shock',
  'n3|説く|とく|to explain, to advocate',
  'n3|綴じる|とじる|to bind, to file',
  'n3|供|とも|accompanying, attendant, companion, retinue',
  'n3|並|なみ|medium (e.g., food serving size, quality, price, etc.), ordinary',
  'n3|慣らす|ならす|to accustom',
  'n3|馴らす|ならす|to domesticate, to tame',
  'n3|難|なん|difficulty, hardships, defect',
  'n3|音|ね|sound, note',
  'n3|年鑑|ねんかん|yearbook',
  'n3|脳|のう|brain, memory',
  'n3|臨む|のぞむ|to look out on, to face, to attend (function)',
  'n3|肺|はい|lung',
  'n3|～敗|はい|counter for loss, defeat',
  'n3|映える|はえる|to shine, to look attractive, to look pretty',
  'n3|諮る|はかる|to consult with, to confer',
  'n3|図る|はかる|to plot, to attempt, to devise, to design, to refer A to B',
  'n3|生やす|はやす|to grow, to cultivate, to wear beard',
  'n3|班|はん|group, party, section (mil)',
  'n3|判|はん|size (of paper or books)',
  'n3|版|はん|edition',
  'n3|碑|ひ|stone monument bearing an inscription',
  'n3|非行|ひこう|delinquency, misconduct',
  'n3|票|ひょう|label, ballot, sign',
  'n3|広まる|ひろまる|to spread, to be propagated',
  'n3|深める|ふかめる|to deepen, to heighten, to intensify',
  'n3|福|ふく|good fortune',
  'n3|振り|ふり|style, manner',
  'n3|経る|へる|to pass, to elapse, to experience',
  'n3|保護|ほご|care, protection, shelter',
  'n3|保障|ほしょう|guarantee, security, warranty',
  'n3|補償|ほしょう|compensation, reparation',
  'n3||ほっと|feel relieved',
  'n3|前もって|まえもって|in advance, beforehand, previously',
  'n3|膜|まく|membrane, film',
  'n3||マスコミ|mass communication',
  'n3|股|また|thigh, crotch',
  'n3|末|まつ|the end of',
  'n3||マッサージ|massage',
  'n3|見掛ける|みかける|to (happen to see), to notice, to catch sight of',
  'n3|捲る|めくる|to turn over, to turn pages of a book',
  'n3||メッセージ|message',
  'n3|野党|やとう|opposition party',
  'n3|優|ゆう|superiority, high grade',
  'n3|有機|ゆうき|organic',
  'n3|世|よ|world, society, generation',
  'n3|良い|よい|good, nice',
  'n3|予想|よそう|expectation, anticipation, prediction',
  'n3|弱まる|よわまる|to weaken, to be emaciated, to be dejected',
  'n3|弱める|よわめる|to weaken',
  'n3||ラベル|label',
  'n3||ルール|rule',
  'n3|枠|わく|frame, slide',
  'n3|表示|ひょうじ|display, indication',
].join('\n')

// ─── Kanji, grammar, sentences, reading (written for this app) ───
export const KANJI: KanjiItem[] = KANJI_SPEC.split('\n').map((l) => {
  const p = l.split('|')
  return { g: p[0], on: p[1], kun: p[2], meaning: p[3], ex: [p[4], p[5], p[6], p[7]] as [string, string, string, string], lv: p[8] }
})
export const KANJI_MAP: Map<string, KanjiItem> = new Map(KANJI.map((k): [string, KanjiItem] => [k.g, k]))

// Everyday phrases: kana|romaji|meaning
export const PHRASE_DATA = [
  'おはようございます|ohayou gozaimasu|Good morning (polite)', 'こんにちは|konnichiwa|Hello, good afternoon', 'こんばんは|konbanwa|Good evening',
  'おやすみなさい|oyasumi nasai|Good night', 'さようなら|sayounara|Goodbye', 'じゃあ、また|jaa mata|See you later',
  'ありがとうございます|arigatou gozaimasu|Thank you (polite)', 'どういたしまして|dou itashimashite|You are welcome', 'すみません|sumimasen|Excuse me, I am sorry',
  'ごめんなさい|gomen nasai|I am sorry', 'はじめまして|hajimemashite|Nice to meet you (first meeting)', 'よろしくおねがいします|yoroshiku onegaishimasu|Please treat me kindly',
  'おげんきですか|ogenki desu ka|How are you?', 'げんきです|genki desu|I am fine', 'いただきます|itadakimasu|Said before eating',
  'ごちそうさまでした|gochisousama deshita|Said after eating, thank you for the meal', 'いってきます|ittekimasu|I am leaving and will be back', 'いってらっしゃい|itterasshai|Have a good day (reply to ittekimasu)',
  'ただいま|tadaima|I am home', 'おかえりなさい|okaeri nasai|Welcome home', 'おねがいします|onegaishimasu|Please',
  'はい|hai|Yes', 'いいえ|iie|No', 'わかりました|wakarimashita|I understand', 'わかりません|wakarimasen|I do not understand',
  'もういちどおねがいします|mou ichido onegaishimasu|One more time, please', 'ゆっくりおねがいします|yukkuri onegaishimasu|Slowly, please',
  'いくらですか|ikura desu ka|How much is it?', 'これをください|kore o kudasai|This one, please', 'トイレはどこですか|toire wa doko desu ka|Where is the toilet?',
  'えいごをはなせますか|eigo o hanasemasu ka|Can you speak English?', 'にほんごがすこしわかります|nihongo ga sukoshi wakarimasu|I understand a little Japanese',
  'おなまえはなんですか|onamae wa nan desu ka|What is your name?', 'おたんじょうびおめでとう|otanjoubi omedetou|Happy birthday', 'おめでとうございます|omedetou gozaimasu|Congratulations',
  'おつかれさまでした|otsukaresama deshita|Thank you for your hard work', 'しつれいします|shitsurei shimasu|Excuse me (entering or leaving)', 'だいじょうぶです|daijoubu desu|It is okay',
  'ちょっとまってください|chotto matte kudasai|Please wait a moment', 'たすけて|tasukete|Help!', 'おいしいです|oishii desu|It is delicious', 'かんぱい|kanpai|Cheers!',
  'おだいじに|odaijini|Take care (get well soon)', 'いらっしゃいませ|irasshaimase|Welcome (said in shops)', 'おひさしぶりです|ohisashiburi desu|Long time no see', 'きをつけて|ki o tsukete|Take care',
].join('\n')

export const VOCAB: VocabItem[] = (() => {
  const out: VocabItem[] = []
  for (const l of VOCAB_DATA.split('\n')) { const p = l.split('|'); out.push({ key: 'v:' + p[2] + '|' + p[1], kanji: p[1], kana: p[2], romaji: '', meaning: p[3], level: p[0] }) }
  for (const l of PHRASE_DATA.split('\n')) { const p = l.split('|'); out.push({ key: 'v:' + p[0] + '|', kanji: '', kana: p[0], romaji: p[1], meaning: p[2], level: 'phrase' }) }
  return out
})()
export const VOCAB_MAP: Map<string, VocabItem> = new Map(VOCAB.map((v): [string, VocabItem] => [v.key, v]))
export const LEVEL_NAMES: Record<string, string> = { n5: 'N5', n4: 'N4', n3: 'N3', phrase: 'Phrases' }

export const GRAMMAR_BASE: GrammarLesson[] = [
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
export const GRAMMAR_MORE: GrammarLesson[] = [
  { id: 'kore', short: 'これ・それ', title: 'これ, それ, あれ', gist: 'This, that, that over there.', explain: 'これ is near me, それ is near you, あれ is far from both. Before a noun they become この, その, あの. The question word is どれ and どの.',
    examples: [['これはなんですか。', 'kore wa nan desu ka', 'What is this?'], ['それはわたしのかばんです。', 'sore wa watashi no kaban desu', 'That is my bag.'], ['あれはえきです。', 'are wa eki desu', 'That over there is a station.']],
    exercises: [{ s: '＿＿はなんですか。', choices: ['これ', 'それ', 'あれ', 'どれ'], answer: 'これ', en: 'What is this?' }, { s: '＿＿ほんはおもしろいです。', choices: ['この', 'その', 'あの', 'どの'], answer: 'その', en: 'That book (near you) is interesting.' }, { s: '＿＿はえきです。', choices: ['これ', 'それ', 'あれ', 'どれ'], answer: 'あれ', en: 'That over there is a station.' }] },
  { id: 'kara-made', short: 'から・まで', title: 'から and まで', gist: 'From and until.', explain: 'から marks a starting point in time or place. まで marks where it ends.',
    examples: [['くじからはじまります。', 'kuji kara hajimarimasu', 'It starts from nine o\'clock.'], ['ごじまではたらきます。', 'goji made hatarakimasu', 'I work until five.']],
    exercises: [{ s: 'くじ＿＿べんきょうします。', choices: ['から', 'まで', 'に', 'で'], answer: 'から', en: 'I study from nine.' }, { s: 'ごじ＿＿はたらきます。', choices: ['まで', 'から', 'に', 'を'], answer: 'まで', en: 'I work until five.' }, { s: 'とうきょう＿＿きました。', choices: ['から', 'まで', 'に', 'を'], answer: 'から', en: 'I came from Tokyo.' }] },
  { id: 'yori', short: 'より', title: 'より, comparing', gist: 'A is more than B.', explain: 'Say A は B より adjective for "A is more adjective than B".',
    examples: [['でんしゃはバスよりはやいです。', 'densha wa basu yori hayai desu', 'The train is faster than the bus.'], ['ねこはいぬよりしずかです。', 'neko wa inu yori shizuka desu', 'Cats are quieter than dogs.']],
    exercises: [{ s: 'でんしゃはバス＿＿はやいです。', choices: ['より', 'から', 'まで', 'と'], answer: 'より', en: 'The train is faster than the bus.' }, { s: 'ねこはいぬ＿＿しずかです。', choices: ['より', 'が', 'を', 'に'], answer: 'より', en: 'Cats are quieter than dogs.' }, { s: 'みかんはりんご＿＿やすいです。', choices: ['より', 'で', 'を', 'と'], answer: 'より', en: 'Tangerines are cheaper than apples.' }] },
  { id: 'ga-kedo', short: 'が・けど', title: 'が and けど, but', gist: 'Join two opposing ideas.', explain: 'が or けど at the end of the first part means "but". けど is more casual.',
    examples: [['たかいですが、おいしいです。', 'takai desu ga, oishii desu', 'It is expensive, but delicious.'], ['すきですけど、じょうずじゃありません。', 'suki desu kedo, jouzu ja arimasen', 'I like it, but I am not good at it.']],
    exercises: [{ s: 'たかいです＿＿、おいしいです。', choices: ['が', 'を', 'に', 'で'], answer: 'が', en: 'It is expensive, but delicious.' }, { s: 'ふるいです＿＿、きれいです。', choices: ['けど', 'から', 'まで', 'より'], answer: 'けど', en: 'It is old, but pretty.' }, { s: 'あめです＿＿、でかけます。', choices: ['が', 'を', 'に', 'と'], answer: 'が', en: 'It is raining, but I will go out.' }] },
  { id: 'nai', short: 'ない', title: 'ない form', gist: 'Plain negative.', explain: 'Group 2 verbs drop る and add ない (たべる becomes たべない). Group 1 verbs change the final sound to the あ row and add ない (のむ becomes のまない, かく becomes かかない). する becomes しない and くる becomes こない.',
    examples: [['おさけをのまない。', 'osake o nomanai', 'I do not drink alcohol.'], ['にくをたべない。', 'niku o tabenai', 'I do not eat meat.'], ['あした、がっこうにいかない。', 'ashita, gakkou ni ikanai', 'I will not go to school tomorrow.']],
    exercises: [{ s: 'さかなを＿＿。', choices: ['たべない', 'たべる', 'たべた', 'たべて'], answer: 'たべない', en: 'I do not eat fish.' }, { s: 'テレビを＿＿。', choices: ['みない', 'みる', 'みた', 'みて'], answer: 'みない', en: 'I do not watch TV.' }, { s: 'ほんを＿＿。', choices: ['よまない', 'よむ', 'よんだ', 'よんで'], answer: 'よまない', en: 'I do not read books.' }] },
  { id: 'ta', short: 'た', title: 'た form', gist: 'Plain past.', explain: 'The た form is the plain past. たべる becomes たべた, のむ becomes のんだ, いく becomes いった, する becomes した, くる becomes きた.',
    examples: [['きのうさかなをたべた。', 'kinou sakana o tabeta', 'I ate fish yesterday.'], ['ほんをよんだ。', 'hon o yonda', 'I read a book.'], ['がっこうにいった。', 'gakkou ni itta', 'I went to school.']],
    exercises: [{ s: 'きのうえいがを＿＿。', choices: ['みた', 'みる', 'みない', 'みて'], answer: 'みた', en: 'I watched a movie yesterday.' }, { s: 'みずを＿＿。', choices: ['のんだ', 'のむ', 'のまない', 'のんで'], answer: 'のんだ', en: 'I drank water.' }, { s: 'ともだちに＿＿。', choices: ['あった', 'あう', 'あわない', 'あって'], answer: 'あった', en: 'I met a friend.' }] },
  { id: 'te-iru', short: 'ている', title: 'ている', gist: 'Doing now, or a state.', explain: 'Verb て form plus いる shows something in progress or a continuing state.',
    examples: [['いまごはんをたべています。', 'ima gohan o tabete imasu', 'I am eating a meal now.'], ['にほんにすんでいます。', 'nihon ni sunde imasu', 'I live in Japan.']],
    exercises: [{ s: 'いまテレビを＿＿います。', choices: ['みて', 'みる', 'みた', 'みない'], answer: 'みて', en: 'I am watching TV now.' }, { s: 'とうきょうに＿＿います。', choices: ['すんで', 'すむ', 'すんだ', 'すまない'], answer: 'すんで', en: 'I live in Tokyo.' }, { s: 'いまべんきょうして＿＿。', choices: ['います', 'あります', 'です', 'ます'], answer: 'います', en: 'I am studying now.' }] },
  { id: 'masenka', short: 'ませんか', title: 'ませんか and ましょう', gist: 'Invite and suggest.', explain: 'ませんか is a gentle invitation, "won\'t you". ましょう means "let us".',
    examples: [['いっしょにたべませんか。', 'issho ni tabemasen ka', 'Won\'t you eat together?'], ['いっしょにいきましょう。', 'issho ni ikimashou', 'Let us go together.']],
    exercises: [{ s: 'いっしょにえいがをみ＿＿。', choices: ['ませんか', 'ました', 'ません', 'ます'], answer: 'ませんか', en: 'Shall we watch a movie together?' }, { s: 'いっしょにいき＿＿。', choices: ['ましょう', 'ません', 'ました', 'ます'], answer: 'ましょう', en: 'Let us go together.' }, { s: 'コーヒーをのみ＿＿。', choices: ['ませんか', 'ましょう', 'ました', 'ません'], answer: 'ませんか', en: 'Won\'t you have coffee?' }] },
  { id: 'groups', short: '動詞', title: 'Verb groups', gist: 'Three kinds of verbs.', explain: 'Group 1 verbs end in a u sound and change their last kana (かく, のむ, いく). Group 2 verbs end in いる or える and drop る (たべる, みる). Group 3 is irregular: する and くる. Knowing the group tells you how to build the ない, た and て forms.',
    examples: [['かく', 'kaku', 'to write, group 1'], ['たべる', 'taberu', 'to eat, group 2'], ['する', 'suru', 'to do, group 3']],
    exercises: [{ s: 'みる is a ＿＿ verb.', choices: ['group 1', 'group 2', 'group 3', 'adjective'], answer: 'group 2', en: 'みる (to see) is group 2.' }, { s: 'のむ is a ＿＿ verb.', choices: ['group 1', 'group 2', 'group 3', 'adjective'], answer: 'group 1', en: 'のむ (to drink) is group 1.' }, { s: 'くる is a ＿＿ verb.', choices: ['group 1', 'group 2', 'group 3', 'adjective'], answer: 'group 3', en: 'くる (to come) is irregular.' }] },
  { id: 'temo-ii', short: 'てもいい', title: 'てもいい, may I', gist: 'Ask for and give permission.', explain: 'て form plus もいいです means "it is fine to". Add か to ask "may I".',
    examples: [['ここですわってもいいですか。', 'koko de suwatte mo ii desu ka', 'May I sit here?'], ['はい、いいですよ。', 'hai, ii desu yo', 'Yes, that is fine.']],
    exercises: [{ s: 'ここでたべて＿＿いいですか。', choices: ['も', 'を', 'が', 'に'], answer: 'も', en: 'May I eat here?' }, { s: 'しゃしんをとって＿＿いいですか。', choices: ['も', 'を', 'に', 'で'], answer: 'も', en: 'May I take a photo?' }, { s: 'はい、＿＿です。', choices: ['いい', 'わるい', 'ない', 'たかい'], answer: 'いい', en: 'Yes, that is fine.' }] },
  { id: 'te-wa', short: 'てはいけない', title: 'てはいけません', gist: 'Must not.', explain: 'て form plus はいけません is a prohibition.',
    examples: [['ここでたべてはいけません。', 'koko de tabete wa ikemasen', 'You must not eat here.'], ['あそこにはいってはいけません。', 'asoko ni haitte wa ikemasen', 'You must not go in there.']],
    exercises: [{ s: 'ここでたばこをすって＿＿いけません。', choices: ['は', 'も', 'を', 'に'], answer: 'は', en: 'You must not smoke here.' }, { s: 'あそこにはいって＿＿いけません。', choices: ['は', 'も', 'が', 'で'], answer: 'は', en: 'You must not enter there.' }, { s: 'ここでしゃしんをとっては＿＿。', choices: ['いけません', 'いいです', 'ありません', 'きません'], answer: 'いけません', en: 'You must not take photos here.' }] },
  { id: 'nakereba', short: 'なければ', title: 'なければなりません', gist: 'Must do.', explain: 'Take the ない form, change い to ければ and add なりません. It says something is necessary.',
    examples: [['べんきょうしなければなりません。', 'benkyou shinakereba narimasen', 'I must study.'], ['はやくおきなければなりません。', 'hayaku okinakereba narimasen', 'I must get up early.']],
    exercises: [{ s: 'いかなければ＿＿。', choices: ['なりません', 'ありません', 'できません', 'わかりません'], answer: 'なりません', en: 'I must go.' }, { s: 'はやくねなけれ＿＿なりません。', choices: ['ば', 'を', 'に', 'も'], answer: 'ば', en: 'I must sleep early.' }, { s: 'しゅくだいをし＿＿ばなりません。', choices: ['なけれ', 'ない', 'たい', 'て'], answer: 'なけれ', en: 'I must do my homework.' }] },
  { id: 'koto-ga', short: 'ことができる', title: 'ことができる', gist: 'Can do.', explain: 'Dictionary form plus ことができます says you are able to do something.',
    examples: [['にほんごをはなすことができます。', 'nihongo o hanasu koto ga dekimasu', 'I can speak Japanese.'], ['およぐことができません。', 'oyogu koto ga dekimasen', 'I cannot swim.']],
    exercises: [{ s: 'ピアノをひく＿＿ができます。', choices: ['こと', 'もの', 'とき', 'ところ'], answer: 'こと', en: 'I can play the piano.' }, { s: 'およぐことが＿＿。', choices: ['できません', 'ありません', 'いません', 'きません'], answer: 'できません', en: 'I cannot swim.' }, { s: 'えいごをよむことが＿＿。', choices: ['できます', 'あります', 'います', 'します'], answer: 'できます', en: 'I can read English.' }] },
  { id: 'koto-ga-aru', short: 'たことがある', title: 'たことがある', gist: 'Have done before.', explain: 'た form plus ことがあります says you have the experience of doing something.',
    examples: [['にほんにいったことがあります。', 'nihon ni itta koto ga arimasu', 'I have been to Japan.'], ['すしをたべたことがありません。', 'sushi o tabeta koto ga arimasen', 'I have never eaten sushi.']],
    exercises: [{ s: 'ふじさんにのぼった＿＿があります。', choices: ['こと', 'とき', 'もの', 'ところ'], answer: 'こと', en: 'I have climbed Mount Fuji.' }, { s: 'にほんに＿＿ことがあります。', choices: ['いった', 'いく', 'いかない', 'いって'], answer: 'いった', en: 'I have been to Japan.' }, { s: 'さしみをたべたことが＿＿。', choices: ['ありません', 'あります', 'います', 'できます'], answer: 'ありません', en: 'I have never eaten sashimi.' }] },
  { id: 'tsumori', short: 'つもり', title: 'つもり, intending', gist: 'Say your plan.', explain: 'Dictionary form plus つもりです means "I intend to". Use the ない form for "I intend not to".',
    examples: [['らいねんにほんへいくつもりです。', 'rainen nihon e iku tsumori desu', 'I intend to go to Japan next year.'], ['あしたはいかないつもりです。', 'ashita wa ikanai tsumori desu', 'I do not intend to go tomorrow.']],
    exercises: [{ s: 'なつにうみへいく＿＿です。', choices: ['つもり', 'ところ', 'とき', 'こと'], answer: 'つもり', en: 'I intend to go to the sea in summer.' }, { s: 'らいげつにほんへ＿＿つもりです。', choices: ['いく', 'いった', 'いって', 'いき'], answer: 'いく', en: 'I intend to go to Japan next month.' }, { s: 'ケーキをたべない＿＿です。', choices: ['つもり', 'とき', 'こと', 'ため'], answer: 'つもり', en: 'I intend not to eat cake.' }] },
  { id: 'nagara', short: 'ながら', title: 'ながら, while', gist: 'Two actions at once.', explain: 'Verb stem plus ながら means doing one thing while doing another.',
    examples: [['おんがくをききながらべんきょうします。', 'ongaku o kikinagara benkyou shimasu', 'I study while listening to music.'], ['あるきながらはなします。', 'aruki nagara hanashimasu', 'I talk while walking.']],
    exercises: [{ s: 'テレビをみ＿＿ごはんをたべます。', choices: ['ながら', 'たり', 'たい', 'ない'], answer: 'ながら', en: 'I eat while watching TV.' }, { s: 'あるき＿＿はなします。', choices: ['ながら', 'たら', 'たり', 'ても'], answer: 'ながら', en: 'I talk while walking.' }, { s: 'コーヒーをのみ＿＿しんぶんをよみます。', choices: ['ながら', 'たら', 'たい', 'ない'], answer: 'ながら', en: 'I read the paper while drinking coffee.' }] },
  { id: 'tekara', short: 'てから', title: 'てから, after', gist: 'Do this, then that.', explain: 'て form plus から means "after doing". The second action follows the first.',
    examples: [['ごはんをたべてからべんきょうします。', 'gohan o tabete kara benkyou shimasu', 'I study after eating.'], ['シャワーをあびてからねます。', 'shawaa o abite kara nemasu', 'I sleep after showering.']],
    exercises: [{ s: 'たべて＿＿いきます。', choices: ['から', 'まで', 'より', 'だけ'], answer: 'から', en: 'I will go after eating.' }, { s: 'てをあらって＿＿たべます。', choices: ['から', 'まで', 'より', 'でも'], answer: 'から', en: 'I eat after washing my hands.' }, { s: 'おふろにはいって＿＿ねます。', choices: ['から', 'まで', 'より', 'ので'], answer: 'から', en: 'I sleep after taking a bath.' }] },
  { id: 'mae-ato', short: 'まえに・あとで', title: 'まえに and あとで', gist: 'Before and after.', explain: 'Dictionary form plus まえに is "before doing". A noun plus のあとで, or た form plus あとで, is "after".',
    examples: [['ねるまえにはをみがきます。', 'neru mae ni ha o migakimasu', 'I brush my teeth before sleeping.'], ['しょくじのあとでさんぽします。', 'shokuji no ato de sanpo shimasu', 'I take a walk after the meal.']],
    exercises: [{ s: 'ねる＿＿にはをみがきます。', choices: ['まえ', 'あと', 'とき', 'うち'], answer: 'まえ', en: 'I brush my teeth before sleeping.' }, { s: 'しょくじの＿＿でさんぽします。', choices: ['あと', 'まえ', 'とき', 'うえ'], answer: 'あと', en: 'I walk after the meal.' }, { s: 'ごはんをたべる＿＿にてをあらいます。', choices: ['まえ', 'あと', 'から', 'まで'], answer: 'まえ', en: 'I wash my hands before eating.' }] },
  { id: 'tara', short: 'たら', title: 'たら, if or when', gist: 'Conditions.', explain: 'Add ら to the た form for "if" or "when". The result comes after.',
    examples: [['あめがふったら、いきません。', 'ame ga futtara, ikimasen', 'If it rains, I will not go.'], ['おかねがあったら、かいます。', 'okane ga attara, kaimasu', 'If I have money, I will buy it.']],
    exercises: [{ s: 'あめがふっ＿＿、いきません。', choices: ['たら', 'ても', 'ながら', 'たり'], answer: 'たら', en: 'If it rains, I will not go.' }, { s: 'ひまだっ＿＿あそびましょう。', choices: ['たら', 'ても', 'ながら', 'から'], answer: 'たら', en: 'If you are free, let us play.' }, { s: 'やすかっ＿＿かいます。', choices: ['たら', 'ても', 'から', 'ので'], answer: 'たら', en: 'If it is cheap, I will buy it.' }] },
  { id: 'node', short: 'から・ので', title: 'から and ので, because', gist: 'Give a reason.', explain: 'から and ので both give a reason. ので is softer and often used in polite explanations. A noun or な-adjective takes な before ので.',
    examples: [['あついですから、まどをあけます。', 'atsui desu kara, mado o akemasu', 'It is hot, so I will open the window.'], ['ねつがあるので、やすみます。', 'netsu ga aru node, yasumimasu', 'I have a fever, so I will rest.']],
    exercises: [{ s: 'ねつがある＿＿、やすみます。', choices: ['ので', 'のに', 'けど', 'より'], answer: 'ので', en: 'I have a fever, so I will rest.' }, { s: 'あついです＿＿、まどをあけます。', choices: ['から', 'まで', 'より', 'でも'], answer: 'から', en: 'It is hot, so I will open the window.' }, { s: 'ひまな＿＿、あそびにいきます。', choices: ['ので', 'のに', 'けど', 'より'], answer: 'ので', en: 'I am free, so I will go out to play.' }] },
  { id: 'hou-ga-ii', short: 'ほうがいい', title: 'ほうがいい, you should', gist: 'Give advice.', explain: 'た form plus ほうがいいです means "it is better to". Use the ない form plus ほうがいいです for "better not to".',
    examples: [['はやくねたほうがいいです。', 'hayaku neta hou ga ii desu', 'You should sleep early.'], ['くすりをのんだほうがいいです。', 'kusuri o nonda hou ga ii desu', 'You should take the medicine.']],
    exercises: [{ s: 'はやくねた＿＿がいいです。', choices: ['ほう', 'こと', 'もの', 'ところ'], answer: 'ほう', en: 'You should sleep early.' }, { s: 'やすんだほう＿＿いいです。', choices: ['が', 'を', 'に', 'で'], answer: 'が', en: 'You should rest.' }, { s: 'きょうはうちにいた＿＿いいです。', choices: ['ほうが', 'ことが', 'ものが', 'ところが'], answer: 'ほうが', en: 'You should stay home today.' }] },
  { id: 'sou-hearsay', short: 'そうです', title: 'そうです, I heard', gist: 'Pass on what you heard.', explain: 'Plain form plus そうです reports what you heard. It is different from the "looks like" そう that attaches to a stem.',
    examples: [['あしたはあめがふるそうです。', 'ashita wa ame ga furu sou desu', 'I hear it will rain tomorrow.'], ['かれはがくせいだそうです。', 'kare wa gakusei da sou desu', 'I hear he is a student.']],
    exercises: [{ s: 'あしたはあめがふる＿＿です。', choices: ['そう', 'よう', 'こと', 'ため'], answer: 'そう', en: 'I hear it will rain tomorrow.' }, { s: 'かれはせんせいだ＿＿です。', choices: ['そう', 'から', 'ので', 'けど'], answer: 'そう', en: 'I hear he is a teacher.' }, { s: 'ニュースによるとあついそう＿＿。', choices: ['です', 'ます', 'ない', 'たい'], answer: 'です', en: 'According to the news it is hot.' }] },
  { id: 'potential', short: '可能形', title: 'Potential form', gist: 'Can do, as a verb.', explain: 'Group 2 verbs add られる (たべる becomes たべられる). Group 1 verbs change the last kana to the え row and add る (のむ becomes のめる, いく becomes いける). する becomes できる and くる becomes こられる. The object often takes が.',
    examples: [['にほんごがはなせます。', 'nihongo ga hanasemasu', 'I can speak Japanese.'], ['さしみがたべられます。', 'sashimi ga taberaremasu', 'I can eat sashimi.']],
    exercises: [{ s: 'ひらがなが＿＿。', choices: ['よめます', 'よみます', 'よみたい', 'よんで'], answer: 'よめます', en: 'I can read hiragana.' }, { s: 'さかなが＿＿。', choices: ['たべられます', 'たべます', 'たべたい', 'たべて'], answer: 'たべられます', en: 'I can eat fish.' }, { s: 'じてんしゃにの＿＿ます。', choices: ['れ', 'る', 'って', 'った'], answer: 'れ', en: 'I can ride a bicycle.' }] },
  { id: 'counters', short: '助数詞', title: 'Counting things', gist: 'The right counter for each thing.', explain: 'Small things use つ (ひとつ, ふたつ, みっつ). People use にん (ひとり, ふたり, さんにん). Thin flat things use まい, long things ほん, books さつ, small animals ひき. Sounds change (さんびき, いっぽん).',
    examples: [['りんごをみっつください。', 'ringo o mittsu kudasai', 'Three apples, please.'], ['ともだちがさんにんいます。', 'tomodachi ga sannin imasu', 'I have three friends.'], ['ほんをにさつかいました。', 'hon o nisatsu kaimashita', 'I bought two books.']],
    exercises: [{ s: 'ほんを＿＿かいました。', choices: ['にさつ', 'にまい', 'にほん', 'にひき'], answer: 'にさつ', en: 'I bought two books.' }, { s: 'ねこがさん＿＿います。', choices: ['びき', 'にん', 'さつ', 'まい'], answer: 'びき', en: 'There are three cats.' }, { s: 'ともだちが＿＿います。', choices: ['さんにん', 'さんびき', 'さんまい', 'さんさつ'], answer: 'さんにん', en: 'I have three friends.' }] },
  { id: 'time', short: '時間', title: 'Telling the time', gist: 'Hours and half hours.', explain: 'Hours use じ: いちじ, にじ, さんじ, よじ (not よんじ), しちじ, くじ. Half past is はん. Add に to say "at".',
    examples: [['いまはさんじです。', 'ima wa sanji desu', 'It is three o\'clock now.'], ['はちじはんにおきます。', 'hachijihan ni okimasu', 'I get up at half past eight.']],
    exercises: [{ s: 'いまは＿＿です。(4:00)', choices: ['よじ', 'しじ', 'よんじ', 'ようじ'], answer: 'よじ', en: 'It is four o\'clock.' }, { s: 'はちじ＿＿におきます。(8:30)', choices: ['はん', 'ぷん', 'ふん', 'じ'], answer: 'はん', en: 'I get up at 8:30.' }, { s: 'いまは＿＿です。(7:00)', choices: ['しちじ', 'ななじ', 'しじ', 'ひちじ'], answer: 'しちじ', en: 'It is seven o\'clock.' }] },
  { id: 'deshou', short: 'でしょう', title: 'でしょう, probably', gist: 'Guess politely.', explain: 'でしょう after a noun or plain form says "probably". It is common in weather forecasts.',
    examples: [['あしたははれでしょう。', 'ashita wa hare deshou', 'It will probably be sunny tomorrow.'], ['かれはこないでしょう。', 'kare wa konai deshou', 'He probably will not come.']],
    exercises: [{ s: 'あしたはあめ＿＿。', choices: ['でしょう', 'ましょう', 'たい', 'ません'], answer: 'でしょう', en: 'It will probably rain tomorrow.' }, { s: 'たぶんかれはこない＿＿。', choices: ['でしょう', 'ましょう', 'たい', 'ませんか'], answer: 'でしょう', en: 'He probably will not come.' }, { s: 'きっとおいしい＿＿。', choices: ['でしょう', 'ましょう', 'たい', 'から'], answer: 'でしょう', en: 'It is surely delicious.' }] },
  { id: 'casual', short: 'だ', title: 'Casual speech, だ', gist: 'How friends talk.', explain: 'Among friends です becomes だ, じゃありません becomes じゃない, and い-adjectives lose です (おいしかった). Questions often keep only a rising tone.',
    examples: [['これはほんだ。', 'kore wa hon da', 'This is a book.'], ['これはほんじゃない。', 'kore wa hon janai', 'This is not a book.'], ['おいしかった。', 'oishikatta', 'It was delicious.']],
    exercises: [{ s: 'わたしはがくせい＿＿。', choices: ['だ', 'です', 'ます', 'でした'], answer: 'だ', en: 'I am a student (casual).' }, { s: 'これはほん＿＿。', choices: ['じゃない', 'じゃありません', 'ません', 'ない'], answer: 'じゃない', en: 'This is not a book (casual).' }, { s: 'おいしい＿＿。(was delicious)', choices: ['かった', 'だった', 'でした', 'くない'], answer: 'かった', en: 'It was delicious (casual).' }] },
]
export const GRAMMAR: GrammarLesson[] = [...GRAMMAR_BASE, ...GRAMMAR_MORE]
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
  ['s21', 'これは/なんですか', 'kore wa nan desu ka', 'What is this?'], ['s22', 'それは/わたしの/かばんです', 'sore wa watashi no kaban desu', 'That is my bag.'],
  ['s23', 'くじから/はじまります', 'kuji kara hajimarimasu', 'It starts from nine o\'clock.'], ['s24', 'ごじまで/はたらきます', 'goji made hatarakimasu', 'I work until five o\'clock.'],
  ['s25', 'でんしゃは/バスより/はやいです', 'densha wa basu yori hayai desu', 'The train is faster than the bus.'], ['s26', 'たかいですが/おいしいです', 'takai desu ga oishii desu', 'It is expensive, but delicious.'],
  ['s27', 'おさけを/のまない', 'osake o nomanai', 'I do not drink alcohol.'], ['s28', 'きのう/さかなを/たべた', 'kinou sakana o tabeta', 'I ate fish yesterday.'],
  ['s29', 'いま/ごはんを/たべています', 'ima gohan o tabete imasu', 'I am eating a meal now.'], ['s30', 'いっしょに/たべませんか', 'issho ni tabemasen ka', 'Won\'t you eat together?'],
  ['s31', 'いっしょに/いきましょう', 'issho ni ikimashou', 'Let us go together.'], ['s32', 'ここで/すわっても/いいですか', 'koko de suwatte mo ii desu ka', 'May I sit here?'],
  ['s33', 'ここで/たべては/いけません', 'koko de tabete wa ikemasen', 'You must not eat here.'], ['s34', 'べんきょうしなければ/なりません', 'benkyou shinakereba narimasen', 'I must study.'],
  ['s35', 'にほんごを/はなすことが/できます', 'nihongo o hanasu koto ga dekimasu', 'I can speak Japanese.'], ['s36', 'にほんに/いったことが/あります', 'nihon ni itta koto ga arimasu', 'I have been to Japan.'],
  ['s37', 'らいねん/にほんへ/いくつもりです', 'rainen nihon e iku tsumori desu', 'I intend to go to Japan next year.'], ['s38', 'おんがくを/ききながら/べんきょうします', 'ongaku o kikinagara benkyou shimasu', 'I study while listening to music.'],
  ['s39', 'ごはんを/たべてから/べんきょうします', 'gohan o tabete kara benkyou shimasu', 'I study after eating.'], ['s40', 'ねるまえに/はを/みがきます', 'neru mae ni ha o migakimasu', 'I brush my teeth before sleeping.'],
  ['s41', 'あめが/ふったら/いきません', 'ame ga futtara ikimasen', 'If it rains, I will not go.'], ['s42', 'ねつが/あるので/やすみます', 'netsu ga aru node yasumimasu', 'I have a fever, so I will rest.'],
  ['s43', 'はやく/ねたほうが/いいです', 'hayaku neta hou ga ii desu', 'You should sleep early.'], ['s44', 'あしたは/あめが/ふるそうです', 'ashita wa ame ga furu sou desu', 'I hear it will rain tomorrow.'],
  ['s45', 'さしみが/たべられます', 'sashimi ga taberaremasu', 'I can eat sashimi.'], ['s46', 'ともだちが/さんにん/います', 'tomodachi ga sannin imasu', 'I have three friends.'],
  ['s47', 'いまは/さんじです', 'ima wa sanji desu', 'It is three o\'clock now.'], ['s48', 'あしたは/はれでしょう', 'ashita wa hare deshou', 'It will probably be sunny tomorrow.'],
  ['s49', 'わたしは/まいあさ/おちゃを/のみます', 'watashi wa maiasa ocha o nomimasu', 'I drink tea every morning.'], ['s50', 'としょかんで/ほんを/よみます', 'toshokan de hon o yomimasu', 'I read books at the library.'],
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
  { id: 'p4', title: 'A day in the city', text: 'あさ、わたしは でんしゃで かいしゃに いきます。ひるごはんは ともだちと たべます。よる、うちで テレビを みます。',
    gloss: [['でんしゃ', 'densha', 'train'], ['かいしゃ', 'kaisha', 'company, office'], ['ひるごはん', 'hirugohan', 'lunch'], ['よる', 'yoru', 'night']],
    questions: [{ q: 'How does the writer go to work?', choices: ['By train', 'By bus', 'On foot', 'By car'], answer: 'By train' }, { q: 'Who eats lunch with the writer?', choices: ['A friend', 'A teacher', 'Nobody', 'A cat'], answer: 'A friend' }, { q: 'What does the writer do at night?', choices: ['Watches TV at home', 'Reads at the library', 'Goes to a movie', 'Studies at school'], answer: 'Watches TV at home' }] },
  { id: 'p5', title: 'At the shop', text: 'いらっしゃいませ。すみません、これを ください。はい、ひゃくごじゅうえんです。はい、どうぞ。ありがとうございました。',
    gloss: [['いらっしゃいませ', 'irasshaimase', 'welcome (shop greeting)'], ['ひゃくごじゅうえん', 'hyakugojuu-en', '150 yen'], ['どうぞ', 'douzo', 'here you are'], ['ください', 'kudasai', 'please give me']],
    questions: [{ q: 'Where does this happen?', choices: ['In a shop', 'At school', 'At a station', 'At home'], answer: 'In a shop' }, { q: 'How much does it cost?', choices: ['150 yen', '500 yen', '105 yen', '1,500 yen'], answer: '150 yen' }] },
  { id: 'p6', title: 'My family', text: 'わたしの かぞくは よにんです。ちちと ははと いもうとが います。ちちは せんせいです。ははは いしゃです。',
    gloss: [['かぞく', 'kazoku', 'family'], ['よにん', 'yonin', 'four people'], ['いもうと', 'imouto', 'younger sister'], ['いしゃ', 'isha', 'doctor'], ['ちち', 'chichi', 'my father'], ['はは', 'haha', 'my mother']],
    questions: [{ q: 'How many people are in the family?', choices: ['Four', 'Three', 'Five', 'Two'], answer: 'Four' }, { q: 'What is the mother\'s job?', choices: ['Doctor', 'Teacher', 'Student', 'Cook'], answer: 'Doctor' }, { q: 'Who is a teacher?', choices: ['Father', 'Mother', 'Sister', 'Grandfather'], answer: 'Father' }] },
  { id: 'p7', title: 'Weather and plans', text: 'きょうは あめですから、いえで ほんを よみます。あしたは はれる そうです。あしたは こうえんに いきたいです。',
    gloss: [['きょう', 'kyou', 'today'], ['いえ', 'ie', 'house, home'], ['はれる', 'hareru', 'to clear up'], ['こうえん', 'kouen', 'park']],
    questions: [{ q: 'What is the weather today?', choices: ['Rain', 'Sun', 'Snow', 'Wind'], answer: 'Rain' }, { q: 'What is the forecast for tomorrow?', choices: ['Clear', 'Rain', 'Snow', 'Storm'], answer: 'Clear' }, { q: 'What does the writer want to do tomorrow?', choices: ['Go to the park', 'Read at home', 'Go to school', 'Meet a teacher'], answer: 'Go to the park' }] },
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
    const item = w.id.startsWith('v:') ? w.id : 'w:' + w.id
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
    if (!k.ex[0] && skill !== 'recognition' && skill !== 'recall') return null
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

  const byLevel: Record<string, VocabItem[]> = {}
  for (const v of VOCAB) { (byLevel[v.level] = byLevel[v.level] ?? []).push(v) }
  const vocabWord = (v: VocabItem): WordItem => {
    if (!v.romaji) v.romaji = toRomaji(v.kana)
    return { id: v.key, kana: v.kana, kanji: v.kanji, romaji: v.romaji, meaning: v.meaning, sentence: '', sentenceMeaning: '', tags: v.level, difficulty: 1, notes: '', added: 0 }
  }
  const vocabPool = (level: string): WordItem[] => (shuffle(byLevel[level] ?? []).slice(0, 40) as VocabItem[]).map(vocabWord)

  const kindOf = (item: string, wordMap: Map<string, WordItem>) =>
    item.startsWith('v:') ? (VOCAB_MAP.has(item) ? 'vocab' : '') : item.startsWith('w:') ? (wordMap.has(item) ? 'word' : '') : item.startsWith('g:') ? (GRAMMAR_ITEMS.has(item) ? 'grammar' : '') : item.startsWith('s:') ? (SENTENCE_MAP.has(item) ? 'sentence' : '') : KANJI_MAP.has(item) ? 'kanji' : KANA_MAP.has(item) ? 'kana' : ''

  const rotFor = (kind: string): Skill[] =>
    kind === 'word' || kind === 'vocab' ? ['reading', 'recognition', 'recall', 'typing', 'listening'] : kind === 'kanji' ? ['recognition', 'recall', 'reading', 'typing', 'listening'] : kind === 'sentence' ? ['sentence', 'dictation', 'listening'] : kind === 'grammar' ? ['recognition'] : ['recognition', 'recall', 'typing', 'listening']

  const build = (cfg: QuizConfig, st: { reviews: Record<string, Review>; attempts: Attempt[]; words: WordItem[]; stars?: Record<string, boolean> }, now: number): Question[] => {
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
      else if (src.startsWith('kanji:')) ids = KANJI.filter((k) => k.lv === src.slice(6)).map((k) => k.g)
      else if (src.startsWith('vocab:')) ids = (byLevel[src.slice(6)] ?? []).map((v) => v.key)
      else if (src === 'starred') ids = Object.keys(st.stars ?? {}).filter((k) => (st.stars as Record<string, boolean>)[k])
      else if (src === 'sprint') ids = [...KANA.filter((k) => k.kind !== 'youon').map((k) => k.g), ...KANJI.filter((k) => k.lv === 'n5').map((k) => k.g), ...(byLevel['n5'] ?? []).map((v) => v.key), ...(byLevel['phrase'] ?? []).map((v) => v.key), ...GRAMMAR_ITEMS.keys(), ...st.words.map((w) => 'w:' + w.id)]
      else if (src === 'grammar') ids = [...GRAMMAR_ITEMS.keys()]
      else if (src.startsWith('lesson:')) ids = [...GRAMMAR_ITEMS.keys()].filter((k) => k.startsWith('g:' + src.slice(7) + ':'))
      else if (src === 'sentences') ids = SENTENCE_LIST.map((x) => 's:' + x.id)
      else if (src.startsWith('tag:')) ids = st.words.filter((w) => w.tags.split(',').map((t) => t.trim()).includes(src.slice(4))).map((w) => 'w:' + w.id)
      tasks = ids.map((item) => ({ item }))
    }
    if (src === 'mock') {
      const pickN = (a: any[], n: number) => shuffle(a).slice(0, n)
      const kj = pickN(KANJI.filter((k) => (k.lv === 'n5' || k.lv === 'n4') && k.ex[0]), 10).map((k: KanjiItem, i: number) => ({ item: k.g, skill: (i % 2 ? 'recognition' : 'reading') as Skill }))
      const vc = pickN([...(byLevel['n5'] ?? []), ...(byLevel['n4'] ?? [])], 10).map((v: VocabItem, i: number) => ({ item: v.key, skill: (i % 2 && v.kanji ? 'reading' : 'recognition') as Skill }))
      const gr = pickN([...GRAMMAR_ITEMS.keys()], 8).map((k: string) => ({ item: k, skill: 'recognition' as Skill }))
      const ls = pickN(SENTENCE_LIST, 4).map((x: SentenceItem) => ({ item: 's:' + x.id, skill: 'listening' as Skill }))
      tasks = [...kj, ...vc, ...gr, ...ls]
    }
    tasks = tasks.filter((t) => kindOf(t.item, wordMap) !== '')
    const revs = Object.values(st.reviews)
    const dueSet = new Set(revs.filter((r) => r.due <= now).map((r) => r.item))
    const seen = new Set(revs.map((r) => r.item))
    const sorted = src === 'mock' ? tasks : [
      ...shuffle(tasks.filter((t) => dueSet.has(t.item))),
      ...shuffle(tasks.filter((t) => !dueSet.has(t.item) && !seen.has(t.item))),
      ...shuffle(tasks.filter((t) => !dueSet.has(t.item) && seen.has(t.item))),
    ] as { item: string; skill?: Skill }[]
    const picks: { item: string; skill?: Skill }[] = []
    let pass = 0
    while (sorted.length > 0 && picks.length < cfg.count && pass < (src === 'mock' ? 1 : 4)) {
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
      else if (kind === 'vocab') { const v = VOCAB_MAP.get(t.item) as VocabItem; const w = vocabWord(v); const pool = vocabPool(v.level); q = wordQ(w, skill, pool, i) ?? wordQ(w, 'typing', pool, i) }
      else if (kind === 'kana') { const k = KANA_MAP.get(t.item) as KanaItem; q = kanaQ(k, skill, i) ?? kanaQ(k, 'recognition', i) }
      else if (kind === 'kanji') { const k = KANJI_MAP.get(t.item) as KanjiItem; q = kanjiQ(k, skill, i) ?? kanjiQ(k, 'recognition', i) }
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
    if (item.startsWith('v:')) { const v = VOCAB_MAP.get(item); return v ? v.kana : item }
    if (item.startsWith('g:')) { const e = GRAMMAR_ITEMS.get(item); return e ? e.lesson.short : item }
    if (item.startsWith('s:')) { const x = SENTENCE_MAP.get(item); return x ? x.en : item }
    if (item.startsWith('w:')) { const w = words.find((x) => 'w:' + x.id === item); return w ? w.kana : item }
    return item
  }

  const dayIdx = (t: number) => { const d = new Date(t); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY) }
  const streak = (sessions: Session[], now: number) => {
    const days = Array.from(new Set(sessions.filter((s) => s.total > 0).map((s) => dayIdx(s.t)))).sort((a, b) => a - b)
    const set = new Set(days)
    let cur = 0
    let d = dayIdx(now)
    if (!set.has(d)) d -= 1
    while (set.has(d)) { cur++; d-- }
    let best = 0
    let run = 0
    for (let i = 0; i < days.length; i++) { run = i > 0 && days[i] === days[i - 1] + 1 ? run + 1 : 1; best = Math.max(best, run) }
    return { cur, best, today: set.has(dayIdx(now)) }
  }
  const heat = (sessions: Session[], now: number, n: number) => {
    const today = dayIdx(now)
    const out = Array.from({ length: n }, () => 0)
    for (const s of sessions) { const k = today - dayIdx(s.t); if (k >= 0 && k < n) out[n - 1 - k] += s.ms / 60000 }
    return out
  }
  const plan = (st: { reviews: Record<string, Review>; attempts: Attempt[]; sessions: Session[]; settings: StudySettings }, now: number) => {
    const start = startOfToday(now)
    const today = st.sessions.filter((s) => s.t >= start && s.total > 0)
    const att = st.attempts.filter((a) => a.t >= start)
    const due = dueList(st.reviews, now).length
    return [
      { key: 'review', label: 'Clear what is due', done: due === 0 && today.length > 0 },
      { key: 'new', label: 'Learn something new', done: today.some((s) => /^(group|lesson|kanji|vocab)/.test(s.source)) },
      { key: 'write', label: 'Write 5 characters', done: att.filter((a) => a.skill === 'writing').length >= 5 },
      { key: 'listen', label: 'Listening drill, 5 answers', done: att.filter((a) => a.skill === 'listening' || a.skill === 'dictation').length >= 5 },
      { key: 'read', label: 'Read a passage', done: att.filter((a) => a.item.startsWith('r:')).length >= 2 },
      { key: 'minutes', label: 'Reach ' + st.settings.dailyMinutes + ' minutes', done: minutesToday(st.sessions, now) >= st.settings.dailyMinutes },
    ]
  }
  const coverage = (reviews: Record<string, Review>) => {
    const best: Record<string, number> = {}
    for (const r of Object.values(reviews)) best[r.item] = Math.max(best[r.item] ?? 0, r.interval)
    const rows: { label: string; seen: number; solid: number; total: number }[] = []
    const add = (label: string, items: string[]) => { let seen = 0, solid = 0; for (const i of items) { if (best[i] !== undefined) { seen++; if (best[i] >= 3) solid++ } } rows.push({ label, seen, solid, total: items.length }) }
    add('Hiragana', KANA.filter((k) => k.script === 'hiragana').map((k) => k.g))
    add('Katakana', KANA.filter((k) => k.script === 'katakana').map((k) => k.g))
    for (const lv of ['n5', 'n4', 'n3']) add('Kanji ' + LEVEL_NAMES[lv], KANJI.filter((k) => k.lv === lv).map((k) => k.g))
    for (const lv of ['n5', 'n4', 'n3']) add('Vocabulary ' + LEVEL_NAMES[lv], (byLevel[lv] ?? []).map((v) => v.key))
    add('Phrases', (byLevel['phrase'] ?? []).map((v) => v.key))
    add('Grammar', [...GRAMMAR_ITEMS.keys()])
    add('Sentences', SENTENCE_LIST.map((x) => 's:' + x.id))
    return rows
  }

  const sanitize = (d: any) => {
    const num = (v: any, f: number) => (typeof v === 'number' && isFinite(v) ? v : f)
    const s = d && typeof d === 'object' ? d : {}
    const set = s.settings && typeof s.settings === 'object' ? s.settings : {}
    const settings: StudySettings = {
      onboarded: !!set.onboarded, level: typeof set.level === 'string' ? set.level : 'zero',
      dailyMinutes: [5, 10, 20, 30].includes(set.dailyMinutes) ? set.dailyMinutes : 10, romaji: set.romaji !== false,
      theme: set.theme === 'light' || set.theme === 'dark' ? set.theme : 'system', speak: set.speak !== false,
      timerSeconds: [0, 3, 5, 8, 10, 15, 20].includes(set.timerSeconds) ? set.timerSeconds : 10, slow: !!set.slow, forceMode: set.forceMode !== false, haptics: set.haptics !== false, reminder: typeof set.reminder === 'string' ? set.reminder : '',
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
    const notes: Record<string, string> = {}
    if (s.notes && typeof s.notes === 'object') for (const k of Object.keys(s.notes)) if (typeof s.notes[k] === 'string') notes[k] = s.notes[k]
    const stars: Record<string, boolean> = {}
    if (s.stars && typeof s.stars === 'object') for (const k of Object.keys(s.stars)) if (s.stars[k]) stars[k] = true
    return { settings, reviews, attempts, sessions, words, lessons, recordings, notes, stars, updatedAt: num(s.updatedAt, 0), syncedAt: num(s.syncedAt, 0), deviceId: typeof s.deviceId === 'string' ? s.deviceId : '' }
  }

  return { streak, heat, plan, coverage, vocabWord, gradeStrokes, shuffle, norm, matches, schedule, toRomaji, build, dueList, weak, confused, skillStats, forecast, minutesToday, mastery, nextGroup, label, sanitize, startOfToday }
})()


// ─── Local first store ────────────────────────────────────────
// The phone is the source of truth. It is saved to AsyncStorage after every change.
// Signing in only copies one snapshot to the server (see the sync screen).
export const useStudy = create<StudyState>((set, get) => {
  const pick = (s: StudyState) => ({ v: 1, settings: s.settings, reviews: s.reviews, attempts: s.attempts, sessions: s.sessions, words: s.words, lessons: s.lessons, recordings: s.recordings, notes: s.notes, stars: s.stars, updatedAt: s.updatedAt, syncedAt: s.syncedAt, deviceId: s.deviceId })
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
    settings: DEFAULT_SETTINGS, reviews: {}, attempts: [], sessions: [], words: [], lessons: {}, recordings: {}, notes: {}, stars: {}, updatedAt: 0, syncedAt: 0, deviceId: '',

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
      set({ settings: { ...DEFAULT_SETTINGS, onboarded: true }, reviews: {}, attempts: [], sessions: [], words: [], lessons: {}, recordings: {}, notes: {}, stars: {}, updatedAt: Date.now(), syncedAt: 0, deviceId: id, readFailed: false })
      save()
    },
    startFresh: () => { set({ readFailed: false }); save() },
    setNote: (item, text) => { const n = { ...get().notes }; if (text.trim()) n[item] = text; else delete n[item]; touch({ notes: n }) },
    toggleStar: (item) => { const s = { ...get().stars }; if (s[item]) delete s[item]; else s[item] = true; touch({ stars: s }) },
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

// Counts down while active and calls onEnd once at zero. Resets whenever key changes.
export const useCountdown = (seconds: number, active: boolean, key: any, onEnd: () => void) => {
  const [left, setLeft] = useState(seconds)
  const end = useRef(onEnd)
  end.current = onEnd
  useEffect(() => {
    setLeft(seconds)
    if (!active || seconds <= 0) return
    const t0 = Date.now()
    const id = setInterval(() => {
      const r = seconds - (Date.now() - t0) / 1000
      if (r <= 0) { clearInterval(id); setLeft(0); end.current() } else setLeft(r)
    }, 200)
    return () => clearInterval(id)
  }, [key, active, seconds])
  return left
}

export const useBuzz = () => {
  const on = useStudy((s) => s.settings.haptics)
  return useCallback((kind: boolean | 'tap') => {
    if (!on) return
    try {
      if (kind === 'tap') Haptics.selectionAsync()
      else Haptics.notificationAsync(kind ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error)
    } catch {}
  }, [on])
}

export const fmtTime = (sec: number) => {
  const s = Math.max(0, Math.ceil(sec))
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
}

// Daily reminders. mode is '' (off), 'HH:MM', or 'nag' for four a day.
export const scheduleReminders = async (mode: string) => {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync()
    if (!mode) return 'Reminders are off.'
    const perm = await Notifications.requestPermissionsAsync()
    if (!perm.granted) return 'Notifications are off for this app. Allow them in your phone settings.'
    const times = mode === 'nag' ? ['08:00', '12:30', '18:00', '21:00'] : [mode]
    const lines = ['Your reviews are waiting. Five minutes now saves an hour later.', 'Quick sprint? The clock is yours.', 'Do not break the chain. Open Kakitori.', 'Last call for today. One sprint before bed.']
    for (let i = 0; i < times.length; i++) {
      const p = times[i].split(':').map(Number)
      await Notifications.scheduleNotificationAsync({ content: { title: 'Kakitori', body: lines[i % lines.length] }, trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: p[0], minute: p[1] } as any })
    }
    return 'Reminders set for ' + times.join(', ') + '.'
  } catch {
    return 'Could not set reminders on this device.'
  }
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

export const StarBtn = ({ item }: { item: string }) => {
  const T = useTheme()
  const on = useStudy((s) => !!s.stars[item])
  const toggle = useStudy((s) => s.toggleStar)
  return (
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={on ? 'Remove star' : 'Star for later'} accessibilityState={{ selected: on }} onPress={() => toggle(item)} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
      <Star size={24} color={on ? T.sealText : T.ink} fill={on ? T.seal : 'none'} strokeWidth={1.8} />
    </TouchableOpacity>
  )
}

// Clock bar for any timed task. The bar turns solid ink in the last three seconds so it never relies on colour alone.
export const CountBar = ({ left, total, label }: { left: number; total: number; label?: string }) => {
  const T = useTheme()
  const pct = total > 0 ? (left / total) * 100 : 0
  const low = left <= 3
  return (
    <View accessible accessibilityLabel={(label ?? 'Time left') + ' ' + Math.ceil(left) + ' seconds'} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ flex: 1, height: 12, borderRadius: 6, backgroundColor: T.fill, overflow: 'hidden' }}>
        <View style={{ width: pct + '%', height: '100%', borderRadius: 6, backgroundColor: low ? T.ink : T.seal }} />
      </View>
      <Text style={{ minWidth: 44, textAlign: 'right', fontSize: 15, fontWeight: '700', color: low ? T.sealText : T.ink }}>{total >= 60 ? fmtTime(left) : Math.ceil(left) + ' s'}</Text>
    </View>
  )
}

export const HeatGrid = ({ values }: { values: number[] }) => {
  const T = useTheme()
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {values.map((m, i) => (
        <View key={i} accessible accessibilityLabel={Math.round(m) + ' minutes, ' + (values.length - 1 - i) + ' days ago'} style={{ width: '12.4%', aspectRatio: 1, borderRadius: 8, backgroundColor: m <= 0 ? T.fill : T.seal, opacity: m <= 0 ? 1 : m < 5 ? 0.4 : m < 15 ? 0.7 : 1 }} />
      ))}
    </View>
  )
}

export const Tile = ({ big, small }: { big: string; small: string }) => {
  const T = useTheme()
  return (
    <View style={{ flex: 1, minWidth: 100, backgroundColor: T.card, borderRadius: 22, padding: 14, gap: 2, ...LIFT(T) }}>
      <Text style={{ fontSize: 26, fontWeight: '700', color: T.ink }}>{big}</Text>
      <Text style={{ fontSize: 13, color: T.sub }}>{small}</Text>
    </View>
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
              <View style={{ width: 46, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? T.seal : 'transparent' }}>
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
        ? <View style={{ flex: 1, paddingHorizontal: 22, paddingTop: 8, paddingBottom: tabs === false ? 16 : 96 + insets.bottom, gap: 16 }}>{children}</View>
        : <ScrollView scrollEnabled={scrollEnabled !== false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 22, paddingTop: 14, paddingBottom: tabs === false ? 36 : 96 + insets.bottom, gap: 26 }}>{children}</ScrollView>}
      {tabs === false ? <View style={{ height: Math.max(insets.bottom, 8) }} /> : null}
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
  const [sprintMin, setSprintMin] = useState(String(st.settings.dailyMinutes))
  useEffect(() => { st.load() }, [])
  useEffect(() => { if (st.ready && !st.settings.onboarded) nav.replace('welcome') }, [st.ready, st.settings.onboarded])
  if (!st.ready) return <Screen title="Today" tabs={false}><View style={{ paddingTop: 40, alignItems: 'center', gap: 12 }}><ActivityIndicator color={T.ink} /><Text style={{ color: T.sub, fontSize: 15 }}>Opening your desk</Text></View></Screen>
  const now = Date.now()
  const due = LOGIC.dueList(st.reviews, now)
  const weak = LOGIC.weak(st.attempts, 6)
  const next = LOGIC.nextGroup(st.lessons)
  const mins = LOGIC.minutesToday(st.sessions, now)
  const goal = st.settings.dailyMinutes
  const streak = LOGIC.streak(st.sessions, now)
  const plan = LOGIC.plan(st, now)
  const doneN = plan.filter((p) => p.done).length
  const t = st.settings.timerSeconds || 10
  const writingDue = Object.values(st.reviews).filter((r) => r.skill === 'writing' && r.due <= now)
  let date = ''
  try { date = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) } catch { date = '' }
  const run = (cfg: QuizConfig) => { NAV.quiz = cfg; nav.go('quiz') }
  const sprint = () => run({ mode: 'sprint', source: 'sprint', count: 300, timer: t, exam: false, total: (parseInt(sprintMin, 10) || 5) * 60, squeeze: true })
  const start = () => {
    if (due.length > 0) run({ mode: 'mixed', source: 'due', count: Math.min(due.length, 30), timer: t, exam: false })
    else if (next) { NAV.group = next.id; nav.go('lesson') }
    else sprint()
  }
  const act = (key: string) => {
    if (key === 'review') start()
    else if (key === 'new') { if (next) { NAV.group = next.id; nav.go('lesson') } else nav.go('kanji') }
    else if (key === 'write') { NAV.char = writingDue.length ? writingDue[0].item : (next ? next.items[0] : 'あ'); nav.go('write') }
    else if (key === 'listen') run({ mode: 'listening', source: 'sentences', count: 10, timer: t, exam: false })
    else if (key === 'read') nav.go('read')
    else sprint()
  }
  return (
    <Screen title="Today" subtitle={date} right={<View style={{ flexDirection: 'row' }}><IconBtn icon={Search} label="Search" onPress={() => nav.go('search')} /><IconBtn icon={Settings} label="Settings" onPress={() => nav.go('settings')} /></View>}>
      <StoreAlerts />
      <DotWord text="KAKITORI" pitch={5} />
      <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
        <Seal ch={String(due.length)} size={88} label={due.length + ' reviews due'} tone={due.length > 0 ? 'red' : 'ink'} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ fontSize: 22, fontWeight: '700', color: T.ink }}>{due.length > 0 ? (due.length === 1 ? '1 review is ready' : due.length + ' reviews are ready') : 'Nothing is due'}</Text>
          <Text style={{ fontSize: 15, color: T.sub, lineHeight: 21 }}>{due.length > 0 ? 'Every answer is on the clock. Misses come back in ten minutes.' : 'Start a sprint, or learn something new.'}</Text>
        </View>
      </View>
      <Btn kind="seal" icon={Timer} label={due.length > 0 ? 'Start timed review' : next ? 'Start next lesson' : 'Start a sprint'} onPress={start} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Tile big={streak.cur + (streak.cur === 1 ? ' day' : ' days')} small={'Streak, best ' + streak.best} />
        <Tile big={Math.round(mins) + '/' + goal} small="Minutes today" />
      </View>
      <Section title="Sprint">
        <Text style={{ fontSize: 15, color: T.sub, lineHeight: 22 }}>One clock for the whole session. Questions keep coming, the per-question timer shrinks as you get things right, and the clock does not wait.</Text>
        <Segmented label="Sprint length" value={sprintMin} onChange={setSprintMin} options={[{ key: '3', label: '3 min' }, { key: '5', label: '5 min' }, { key: '10', label: '10 min' }, { key: '15', label: '15 min' }]} />
        <Btn icon={Zap} label={'Start ' + sprintMin + ' minute sprint'} onPress={sprint} />
      </Section>
      <Section title={'Today\'s plan, ' + doneN + ' of ' + plan.length}>
        <Bar pct={(doneN / plan.length) * 100} label={doneN + ' of ' + plan.length + ' plan items done'} />
        <View style={{ gap: 8 }}>
          {plan.map((p) => <Row key={p.key} title={p.label} sub={p.done ? 'Done' : 'Tap to start'} onPress={p.done ? undefined : () => act(p.key)} right={p.done ? <Check size={22} color={T.mossText} strokeWidth={3} /> : undefined} />)}
        </View>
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
                <Pressable key={w.item} accessibilityRole="button" accessibilityLabel={LOGIC.label(w.item, st.words) + ', missed ' + w.miss + ' times'} onPress={() => { if (KANA_MAP.has(w.item) || KANJI_MAP.has(w.item)) { NAV.char = w.item; nav.go('character') } }}
                  style={{ minWidth: 60, minHeight: 60, paddingHorizontal: 10, borderRadius: 20, backgroundColor: T.card, alignItems: 'center', justifyContent: 'center', ...LIFT(T) }}>
                  <Text style={{ fontFamily: SERIF, fontSize: 24, color: T.ink }}>{LOGIC.label(w.item, st.words).slice(0, 6)}</Text>
                  <Text style={{ fontSize: 12, color: T.sub }}>missed {w.miss}</Text>
                </Pressable>
              ))}
            </View>
            <Btn kind="line" label="Practice weak items, timed" onPress={() => run({ mode: 'mixed', source: 'weak', count: 12, timer: t, exam: false })} />
          </View>
        )}
      </Section>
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
            const onPress = () => { if (s.key === 'hiragana' || s.key === 'katakana') setScript(s.key); else { if (s.key === 'phrases') NAV.vocabLevel = 'phrase'; else if (s.key === 'vocab') NAV.vocabLevel = 'n5'; nav.go(s.route) } }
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
  const [memo, setMemo] = useState(st.settings.forceMode ? '60' : '0')
  const [running, setRunning] = useState(false)
  const g = GROUPS.find((x) => x.id === NAV.group)
  const items = g ? g.items.map((k) => KANA_MAP.get(k) as KanaItem) : []
  const check = () => { if (!g) return; NAV.quiz = { mode: 'mixed', source: 'group:' + g.id, count: Math.min(12, Math.max(8, items.length * 2)), timer: st.settings.timerSeconds || 10, exam: false }; nav.go('quiz') }
  const memoSec = parseInt(memo, 10) || 0
  const left = useCountdown(memoSec, running, 'lesson', () => { setRunning(false); check() })
  if (!g) return <Screen title="Lesson" back><Empty title="No lesson chosen" text="Pick a row from Learn."><Btn label="Open Learn" onPress={() => nav.replace('learn')} /></Empty></Screen>
  return (
    <Screen title={g.label} subtitle={(g.script === 'hiragana' ? 'Hiragana' : 'Katakana') + ', ' + items.length + ' characters'} back>
      {failed ? <Note icon={WifiOff}>Audio is not available on this device.</Note> : null}
      {running ? <Note><Text style={{ fontSize: 15, color: T.ink }}>Memorise these. The check starts when the clock ends.</Text><CountBar left={left} total={memoSec} label="Memorise time" /></Note> : null}
      {items.map((k) => {
        const show = st.settings.romaji || shown.includes(k.g) || running
        return (
          <View key={k.g} style={{ borderRadius: 24, backgroundColor: T.card, padding: 16, ...LIFT(T) }}>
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
      {!running ? (
        <Section title="Timed lesson">
          <Text style={{ fontSize: 14, color: T.sub, lineHeight: 20 }}>Study against a clock. When it ends, the check starts on its own.</Text>
          <Segmented label="Memorise time" value={memo} onChange={setMemo} options={[{ key: '0', label: 'Off' }, { key: '30', label: '30 s' }, { key: '60', label: '60 s' }, { key: '90', label: '90 s' }]} />
          {memoSec > 0 ? <Btn kind="seal" icon={Timer} label={'Start ' + memoSec + ' second lesson'} onPress={() => setRunning(true)} /> : null}
        </Section>
      ) : <Btn kind="line" label="Skip to the check" onPress={() => { setRunning(false); check() }} />}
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
  const [note, setNote] = useState(st.notes[NAV.char] ?? '')
  const [saved, setSaved] = useState(false)
  useEffect(() => { setNote(st.notes[cur] ?? ''); setSaved(false) }, [cur])
  const kana = KANA_MAP.get(cur)
  const kanji = KANJI_MAP.get(cur)
  if (!kana && !kanji) return <Screen title="Character" back><Empty title="No character chosen" text="Pick one from the grid or the kanji list."><Btn label="Open the grid" onPress={() => nav.replace('grid')} /></Empty></Screen>
  const strip = kana ? KANA.filter((x) => x.group === kana.group).map((x) => x.g) : KANJI.filter((x) => x.lv === (kanji as KanjiItem).lv).map((x) => x.g)
  const idx = strip.indexOf(cur)
  const mates = kana ? CONFUSABLES.filter((p) => p.includes(cur)).map((p) => (p[0] === cur ? p[1] : p[0])) : []
  const stats = LOGIC.skillStats(st.attempts.filter((a) => a.item === cur)).filter((s) => s.n > 0)
  const k = kanji as KanjiItem
  const facts = kana
    ? [
        { title: 'Sound', body: kana.r + (kana.alt.length ? '. Also accepted when typing: ' + kana.alt.join(', ') + '.' : '.') },
        { title: 'Example word', body: kana.ex ? kana.ex[0] + ', ' + kana.ex[1] + ', ' + kana.ex[2] : 'No example word for this one yet.' },
        { title: 'Often mixed up with', body: mates.length ? mates.join('   ') : 'Nothing common. It is easy to tell apart.' },
      ]
    : [
        { title: 'Meaning', body: k.meaning },
        { title: 'Readings', body: 'On: ' + (k.on || 'none') + '.  Kun: ' + (k.kun || 'none') + '.' },
        { title: 'In a word', body: k.ex[0] ? k.ex[0] + ', ' + k.ex[1] + ', ' + k.ex[3] : 'No example word for this one yet.' },
        { title: 'Level', body: 'JLPT ' + k.lv.toUpperCase() + '. Stroke order below comes from KanjiVG.' },
      ]
  const hear = () => speak(kana ? cur : (k.ex[1] || cur))
  return (
    <Screen title={cur} subtitle={kana ? (kana.script === 'hiragana' ? 'Hiragana' : 'Katakana') + ', ' + (kana.kind === 'basic' ? 'basic' : kana.kind === 'dakuten' ? 'voiced or p-sound' : 'combination') : 'Kanji ' + k.lv.toUpperCase()} back right={<StarBtn item={cur} />}>
      <Hero glyph={cur} tag={kana ? kana.r : k.meaning.split(',')[0]} counter={(idx + 1) + '/' + strip.length} caption={kana ? '' : 'kanji'} />
      <CharStrip items={strip} current={cur} onPick={(g) => { NAV.char = g; setCur(g) }} />
      {failed ? <Note icon={WifiOff}>Audio is not available on this device.</Note> : null}
      <Btn kind="line" icon={Volume2} label="Hear it" onPress={hear} />
      <Timeline items={facts} />
      <Section title="Stroke order"><StrokeAnim glyph={cur} size={kana && Array.from(cur).length > 1 ? 150 : 200} /></Section>
      <Section title="Your mnemonic">
        <Field label="A picture or story that helps you remember it" value={note} onChangeText={(t) => { setNote(t); setSaved(false) }} multiline autoCap="sentences" />
        <Btn kind="line" label={saved ? 'Saved' : 'Save mnemonic'} onPress={() => { st.setNote(cur, note); setSaved(true) }} />
      </Section>
      <Section title="Your voice"><Recorder key={cur} item={cur} /></Section>
      <Section title="Your record">
        {stats.length === 0 ? <Text style={{ fontSize: 15, color: T.sub }}>No answers yet.</Text> : stats.map((s) => <Text key={s.skill} style={{ fontSize: 15, color: T.ink }}>{s.skill}: {s.ok} of {s.n} correct{s.avgMs ? ', ' + (s.avgMs / 1000).toFixed(1) + ' s' : ''}</Text>)}
      </Section>
      <Btn label="Practice writing" icon={Pencil} onPress={() => { NAV.char = cur; nav.go('write') }} />
      <Btn kind="line" label="Quiz this character, timed" onPress={() => { NAV.quiz = { mode: 'mixed', source: 'keys', keys: [cur], count: 5, timer: st.settings.timerSeconds || 10, exam: false }; nav.go('quiz') }} />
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
  const [wt, setWt] = useState(st.settings.forceMode ? '20' : '0')
  const [check, setCheck] = useState<{ pass: boolean; score: number; hints: string[]; unknown: boolean } | null>(null)
  const ref = STROKES[char]
  const kana = KANA_MAP.get(char)
  const kanji = KANJI_MAP.get(char)
  const home = KANA_MAP.get(NAV.char) ?? KANA_MAP.get(first)
  const mates: string[] = kanji
    ? KANJI.filter((x) => x.lv === kanji.lv).map((x) => x.g)
    : Array.from(new Set((home ? KANA.filter((x) => x.group === home.group) : KANA.filter((x) => x.script === (kana ? kana.script : 'hiragana') && x.kind === 'basic')).flatMap((x) => Array.from(x.g))))
  const idx = Math.max(0, mates.indexOf(char))
  const run = () => {
    setCheck(LOGIC.gradeStrokes(strokes.map((s) => s.map((p) => [p[0], p[1]])), ref))
    setReveal(true)
  }
  const grade = (ok: boolean) => {
    st.answer({ item: char, skill: 'writing', answer: char }, ok ? char : '', ok, Date.now() - began)
    const nxt = mates[(idx + 1) % mates.length]
    setChar(nxt); NAV.char = nxt; setStrokes([]); setReveal(false); setCheck(null); setBegan(Date.now())
  }
  const wtSec = parseInt(wt, 10) || 0
  const left = useCountdown(wtSec, !reveal && !check && !!ref, char, () => { if (strokes.length > 0) run(); else grade(false) })
  if (!ref) return <Screen title="Write" back><Empty title="No character chosen" text="Pick one from the grid, a lesson or the kanji list."><Btn label="Open the grid" onPress={() => nav.replace('grid')} /></Empty></Screen>
  const size = 300
  const label = kana ? kana.r : kanji ? kanji.meaning.split(',')[0] : 'small kana'
  return (
    <Screen title={'Write ' + label} subtitle={(idx + 1) + ' of ' + mates.length} back scrollEnabled={!drawing}>
      {wtSec > 0 && !reveal ? <CountBar left={left} total={wtSec} label="Writing time" /> : null}
      <View style={{ alignItems: 'center' }}>
        <WriteCanvas size={size} guide={mode === 'trace' ? char : null} answer={char} reveal={reveal} strokes={strokes} onChange={(x) => { setStrokes(x); setCheck(null) }} onDrawing={setDrawing} />
      </View>
      <Segmented label="Mode" value={mode} onChange={setMode} options={[{ key: 'trace', label: 'Trace' }, { key: 'free', label: 'Freehand' }]} />
      <Segmented label="Writing timer" value={wt} onChange={setWt} options={(st.settings.forceMode ? [] : [{ key: '0', label: 'No timer' }]).concat([{ key: '10', label: '10 s' }, { key: '20', label: '20 s' }, { key: '30', label: '30 s' }])} />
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
  const force = st.settings.forceMode
  const [mode, setMode] = useState('mixed')
  const [source, setSource] = useState('hiragana')
  const [count, setCount] = useState('10')
  const [timer, setTimer] = useState(String(st.settings.timerSeconds || 10))
  const [total, setTotal] = useState('10')
  const [squeeze, setSqueeze] = useState('off')
  const [err, setErr] = useState('')
  const [tag, setTag] = useState('')
  useEffect(() => { if (NAV.preset) { setMode(NAV.preset.mode); setSource(NAV.preset.source); NAV.preset = null } }, [])
  const tags = Array.from(new Set(st.words.flatMap((w) => w.tags.split(',').map((t) => t.trim()).filter((t) => !!t))))
  const now = Date.now()
  const dueN = LOGIC.dueList(st.reviews, now).length
  const weakN = LOGIC.weak(st.attempts, 20).length
  const starN = Object.keys(st.stars).length
  const fixed = mode === 'sentence' || mode === 'dictation' ? 'sentences' : mode === 'sprint' ? 'sprint' : mode === 'mock' ? 'mock' : ''
  const noPerQ = mode === 'speed' || mode === 'exam' || mode === 'mock'
  const start = () => {
    const src = fixed || (source === 'words' && tag ? 'tag:' + tag : source)
    const sec = mode === 'speed' ? 4 : mode === 'exam' || mode === 'mock' ? 0 : parseInt(timer, 10) || 0
    const cfg: QuizConfig = {
      mode, source: src, exam: mode === 'exam' || mode === 'mock', timer: sec,
      count: mode === 'sprint' ? 300 : mode === 'survival' ? 100 : mode === 'mock' ? 32 : parseInt(count, 10) || 10,
      total: mode === 'sprint' || mode === 'mock' ? (parseInt(total, 10) || 10) * 60 : undefined,
      lives: mode === 'survival' ? 3 : undefined,
      squeeze: squeeze === 'on' || mode === 'sprint' || mode === 'survival',
    }
    const qs = LOGIC.build({ ...cfg, count: Math.min(cfg.count, 5) }, { reviews: st.reviews, attempts: st.attempts, words: st.words, stars: st.stars }, now)
    if (qs.length === 0) { setErr(src === 'due' ? 'Nothing is due right now.' : src === 'weak' ? 'No weak items yet. They appear after a few quizzes.' : src === 'starred' ? 'Nothing is starred yet. Tap the star on a character or word.' : src === 'words' ? 'Add some words first, then quiz them.' : 'No questions could be built from this source.'); return }
    setErr('')
    NAV.quiz = cfg
    nav.go('quiz')
  }
  const timerOpts = (force ? [] : [{ key: '0', label: 'No timer' }]).concat([3, 5, 8, 10, 15, 20].map((n) => ({ key: String(n), label: n + ' s' })))
  return (
    <Screen title="Quiz" subtitle={force ? 'Force mode is on. Everything is timed.' : 'Pick how, then what.'}>
      <Section title="Mode">
        <View style={{ gap: 8 }}>
          {MODES.map((m) => <Row key={m.key} title={m.label} sub={m.sub} onPress={() => setMode(m.key)} right={mode === m.key ? <Check size={22} color={T.ink} strokeWidth={3} /> : <View style={{ width: 22 }} />} />)}
        </View>
      </Section>
      {!fixed ? (
        <Section title="Source">
          <Segmented label="Source" value={source} onChange={setSource} options={SOURCES.map((s) => ({ key: s.key, label: s.key === 'due' ? s.label + ' (' + dueN + ')' : s.key === 'weak' ? s.label + ' (' + weakN + ')' : s.key === 'starred' ? s.label + ' (' + starN + ')' : s.key === 'words' ? s.label + ' (' + st.words.length + ')' : s.label }))} />
        </Section>
      ) : <Note>{mode === 'sprint' ? 'Sprint draws from what is due, weak and new.' : mode === 'mock' ? 'The mock test mixes kanji, vocabulary, grammar and listening from N5 and N4.' : 'Sentence modes use the built in sentences.'}</Note>}
      {source === 'words' && !fixed && tags.length > 0 ? <Section title="Word tag"><Segmented label="Word tag" value={tag} onChange={setTag} options={[{ key: '', label: 'All' }, ...tags.map((t) => ({ key: t, label: t }))]} /></Section> : null}
      {mode === 'sprint' || mode === 'mock' ? (
        <Section title={mode === 'sprint' ? 'Sprint clock' : 'Test clock'}>
          <Segmented label="Total time" value={total} onChange={setTotal} options={(mode === 'sprint' ? [3, 5, 10, 15] : [10, 15, 20]).map((n) => ({ key: String(n), label: n + ' min' }))} />
        </Section>
      ) : mode !== 'survival' ? (
        <Section title="Questions"><Segmented label="Number of questions" value={count} onChange={setCount} options={[{ key: '10', label: '10' }, { key: '20', label: '20' }, { key: '30', label: '30' }, { key: '50', label: '50' }]} /></Section>
      ) : null}
      {!noPerQ && mode !== 'mock' ? (
        <Section title="Time per question">
          <Segmented label="Timer" value={timer} onChange={setTimer} options={timerOpts} />
          {mode !== 'sprint' && mode !== 'survival' ? (
            <View style={{ gap: 8 }}>
              <Text style={{ fontSize: 14, color: T.sub }}>Shrinking timer: every correct answer takes 0.4 seconds off, down to 3.</Text>
              <Segmented label="Shrinking timer" value={squeeze} onChange={setSqueeze} options={[{ key: 'off', label: 'Off' }, { key: 'on', label: 'On' }]} />
            </View>
          ) : <Text style={{ fontSize: 14, color: T.sub }}>This mode always shrinks the timer as you get things right.</Text>}
        </Section>
      ) : null}
      {err ? <Note tone="warn">{err}</Note> : null}
      <Btn icon={Timer} label="Start" onPress={start} />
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
  const buzz = useBuzz()
  const cfg = NAV.quiz
  const fresh = () => LOGIC.build(cfg as QuizConfig, { reviews: useStudy.getState().reviews, attempts: useStudy.getState().attempts, words: useStudy.getState().words, stars: useStudy.getState().stars }, Date.now())
  const [questions, setQuestions] = useState<Question[]>(() => (cfg ? fresh() : []))
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<'ask' | 'feedback'>('ask')
  const [picked, setPicked] = useState('')
  const [typed, setTyped] = useState('')
  const [used, setUsed] = useState<number[]>([])
  const [log, setLog] = useState<{ q: Question; ans: string; ok: boolean; ms: number }[]>([])
  const [lives, setLives] = useState(cfg && cfg.lives ? cfg.lives : 0)
  const began = useRef(Date.now())
  const startAll = useRef(Date.now())
  const done = useRef(false)
  const logRef = useRef(log)
  logRef.current = log
  const q = questions[idx]
  const okCount = log.filter((x) => x.ok).length
  const base = cfg ? (st.settings.forceMode && cfg.timer > 0 && cfg.timer < 3 ? 3 : cfg.timer) : 0
  const perQ0 = cfg && base > 0 && cfg.squeeze ? Math.max(3, base - 0.4 * okCount) : base
  const perQ = q && q.chunks && perQ0 > 0 ? Math.max(perQ0, 25) : perQ0

  const finish = (list: { q: Question; ans: string; ok: boolean; ms: number }[], stopped: boolean) => {
    if (done.current) return
    done.current = true
    const correct = list.filter((x) => x.ok).length
    const session: Session = { id: Date.now().toString(36), t: Date.now(), mode: cfg ? cfg.mode : '', source: cfg ? cfg.source : '', total: list.length, correct, ms: Date.now() - startAll.current, exam: !!(cfg && cfg.exam), stopped }
    if (list.length > 0) st.finishSession(session)
    NAV.result = { session, cfg: cfg as QuizConfig, misses: list.filter((x) => !x.ok).map((x) => ({ q: x.q, ans: x.ans })), answered: list }
    nav.replace('results')
  }
  const totalSec = cfg && cfg.total ? cfg.total : 0
  const totalLeft = useCountdown(totalSec, !!cfg && totalSec > 0, 'total', () => finish(logRef.current, false))
  const advance = (list: { q: Question; ans: string; ok: boolean; ms: number }[]) => {
    if (cfg && cfg.lives && lives <= 0) { finish(list, false); return }
    if (idx + 1 >= questions.length) {
      if (cfg && (cfg.total || cfg.lives)) {
        const more = fresh()
        if (more.length > 0) { setQuestions([...questions, ...more]); setIdx(idx + 1); setPhase('ask'); setPicked(''); setTyped(''); setUsed([]); return }
      }
      finish(list, false)
    } else { setIdx(idx + 1); setPhase('ask'); setPicked(''); setTyped(''); setUsed([]) }
  }
  const submit = (ans: string) => {
    if (!q || phase !== 'ask' || done.current) return
    const ok = q.choices ? ans === q.answer : LOGIC.matches(ans, q.accepted, q.loose)
    const ms = Date.now() - began.current
    st.answer(q, ans, ok, ms)
    buzz(ok)
    const list = [...log, { q, ans, ok, ms }]
    setLog(list); setPicked(ans)
    const left = cfg && cfg.lives ? (ok ? lives : lives - 1) : lives
    if (cfg && cfg.lives && !ok) setLives(left)
    if (cfg && cfg.exam && !(cfg.lives && left <= 0)) advance(list)
    else {
      setPhase('feedback')
      if (st.settings.speak) speak(q.kind === 'kana' ? q.item : (q.speak ?? ''))
    }
  }
  const qLeft = useCountdown(perQ, phase === 'ask' && !!q, idx + ':' + questions.length, () => submit(''))
  useEffect(() => {
    began.current = Date.now()
    if (q && q.promptKind === 'audio' && q.speak) speak(q.speak)
  }, [idx])
  const quit = () => Alert.alert('Stop this quiz?', 'Answers so far are kept. Stopping now breaks your focus.', [{ text: 'Keep going', style: 'cancel' }, { text: 'Stop', style: 'destructive', onPress: () => (log.length > 0 ? finish(log, true) : nav.replace('quizsetup')) }])
  useEffect(() => {
    const h = BackHandler.addEventListener('hardwareBackPress', () => { quit(); return true })
    return () => h.remove()
  }, [log])

  if (!cfg || questions.length === 0) return <Screen title="Quiz" tabs={false} back><Empty title="This quiz did not start" text="It may have been interrupted, or there was nothing to ask. Choose a quiz again."><Btn label="Back to quizzes" onPress={() => nav.replace('quizsetup')} /></Empty></Screen>
  const last = log[log.length - 1]
  const dead = !!cfg.lives && lives <= 0
  return (
    <Screen title={cfg.total ? (idx + 1) + ' answered ' + okCount + ' right' : cfg.lives ? 'Round ' + (idx + 1) : (idx + 1) + ' of ' + questions.length} subtitle={MODES.find((m) => m.key === cfg.mode)?.label} tabs={false} right={<IconBtn icon={X} label="Stop quiz" onPress={quit} />} scrollEnabled>
      {totalSec > 0 ? <CountBar left={totalLeft} total={totalSec} label="Session clock" /> : null}
      {cfg.lives ? (
        <View accessible accessibilityLabel={lives + ' lives left'} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Text style={{ fontSize: 14, color: T.sub }}>Lives</Text>
          {Array.from({ length: cfg.lives }).map((_, i) => <View key={i} style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: i < lives ? T.seal : 'transparent', borderWidth: 2, borderColor: T.seal }} />)}
        </View>
      ) : null}
      {perQ > 0 && phase === 'ask' ? <CountBar left={qLeft} total={perQ} label="Question time" /> : null}
      <View style={{ alignItems: 'center', gap: 8, paddingVertical: 10, minHeight: q.chunks ? 100 : 170, justifyContent: 'center' }}>
        {q.promptKind === 'audio'
          ? <Btn kind="line" icon={Volume2} label="Play again" onPress={() => speak(q.speak ?? '')} />
          : <Text accessibilityRole="header" style={{ fontFamily: q.promptKind === 'glyph' || q.promptKind === 'word' || q.promptKind === 'sentence' ? SERIF : undefined, fontSize: q.promptKind === 'glyph' ? 110 : q.promptKind === 'word' ? (q.prompt.length > 4 ? 44 : 64) : q.promptKind === 'sentence' ? 30 : q.chunks ? 26 : q.prompt.length > 14 ? 28 : 44, fontWeight: q.promptKind === 'romaji' || q.promptKind === 'meaning' ? '700' : '400', color: T.ink, textAlign: 'center', includeFontPadding: false }}>{q.prompt}</Text>}
        {q.promptKind === 'sentence' && q.sub ? <Text style={{ fontSize: 16, color: T.sub, textAlign: 'center' }}>{q.sub}</Text> : null}
        <Text style={{ fontSize: 14, color: T.sub }}>{q.chunks ? 'Tap the pieces in order' : q.skill === 'typing' ? (q.kind === 'kana' ? 'Type the reading in romaji' : 'Type the reading in romaji or kana') : q.promptKind === 'audio' ? 'Listen, then choose' : q.promptKind === 'sentence' ? 'Pick the missing piece' : q.skill === 'reading' ? 'Choose the kana' : 'Choose the answer'}</Text>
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
              <Pressable key={bi} accessibilityRole="button" accessibilityLabel={c} disabled={phase !== 'ask' || used.includes(bi)} onPress={() => { buzz('tap'); setUsed([...used, bi]) }} style={{ minHeight: 48, paddingHorizontal: 16, borderRadius: 24, backgroundColor: T.card, justifyContent: 'center', opacity: used.includes(bi) ? 0.3 : 1 }}>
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
            placeholder="romaji" placeholderTextColor={T.sub} style={{ minHeight: 62, borderRadius: 22, paddingHorizontal: 18, fontSize: 26, color: T.ink, backgroundColor: T.card, ...LIFT(T) }} />
          {phase === 'ask' ? <Btn label="Check" disabled={!typed.trim()} onPress={() => submit(typed)} /> : null}
        </View>
      )}
      {q.promptKind === 'audio' && phase === 'ask' ? <Btn kind="quiet" label="Can't hear it? Skip" onPress={() => advance(log)} /> : null}
      {phase === 'feedback' && last ? (
        <View style={{ gap: 12, paddingTop: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <Stamp ok={last.ok} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 20, fontWeight: '700', color: last.ok ? T.mossText : T.sealText }}>{last.ok ? 'Correct' : last.ans ? 'Not yet' : 'Time is up'}</Text>
              {!last.ok ? <Text style={{ fontSize: 16, color: T.ink, marginTop: 2 }}>Answer: {q.answer}</Text> : null}
              {!last.ok && last.ans ? <Text style={{ fontSize: 14, color: T.sub }}>You chose {last.ans}</Text> : null}
              {q.kind === 'kana' ? <Text style={{ fontSize: 14, color: T.sub }}>{q.item} is read {KANA_MAP.get(q.item)?.r}</Text> : null}
              {q.kind === 'sentence' && q.sub ? <Text style={{ fontSize: 14, color: T.sub }}>{q.sub}</Text> : null}
            </View>
          </View>
          <Btn kind="seal" label={dead ? 'See results' : idx + 1 >= questions.length && !cfg.total && !cfg.lives ? 'See results' : 'Next'} onPress={() => advance(log)} />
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
  const slow = [...good].sort((a, b) => b.ms - a.ms).slice(0, 3)
  const timedOut = r.answered.filter((a) => !a.ans).length
  const retry = () => { NAV.quiz = { mode: r.cfg.mode === 'exam' || r.cfg.mode === 'mock' ? 'mixed' : r.cfg.mode, source: 'keys', keys: Array.from(new Set(r.misses.map((m) => m.q.item))), count: Math.max(5, r.misses.length), timer: r.cfg.timer || 10, exam: false }; nav.replace('quiz') }
  return (
    <Screen title="Results" subtitle={s.stopped ? 'Stopped early. Answers so far are kept.' : s.exam ? 'Exam' : undefined}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <Seal ch={pct + '%'} size={96} tone={pct >= 80 ? 'red' : 'ink'} label={pct + ' percent correct'} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontSize: 22, fontWeight: '700', color: T.ink }}>{s.correct} of {s.total} correct</Text>
          <Text style={{ fontSize: 15, color: T.sub }}>Accuracy {pct}%. Speed {avg} s per correct answer. {Math.max(1, Math.round(s.ms / 60000))} min.{timedOut > 0 ? ' ' + timedOut + ' ran out of time.' : ''}</Text>
        </View>
      </View>
      {s.source.startsWith('group:') && !s.stopped ? <Note>{pct >= 80 ? 'Lesson passed. It now shows as done on Learn.' : 'Lesson needs 80% to count as done. Try once more.'}</Note> : null}
      {slow.length > 0 ? <Section title="Slowest correct answers">{slow.map((a, i) => <Row key={i} title={show(a.q) + '  →  ' + a.q.answer} sub={(a.ms / 1000).toFixed(1) + ' s. Drill these next.'} />)}</Section> : null}
      {r.misses.length > 0 ? (
        <Section title={s.exam ? 'Answers to review' : 'Missed'}>
          {r.misses.map((m, i) => <Row key={i} title={show(m.q) + '  →  ' + m.q.answer} sub={m.ans ? 'You answered ' + m.ans : 'No answer'} />)}
        </Section>
      ) : <Text style={{ fontSize: 16, color: T.sub }}>Nothing missed.</Text>}
      {r.misses.length > 0 ? <Btn kind="seal" icon={Timer} label="Retry the misses, timed" onPress={retry} /> : null}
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
  if (st.attempts.length === 0 && st.sessions.length === 0) return <Screen title="Progress"><Empty title="Nothing to show yet" text="Take a lesson check, a quiz or a sprint and your streak, accuracy, speed and weak spots appear here."><Btn label="Choose a quiz" onPress={() => nav.go('quizsetup')} /></Empty></Screen>
  const stats = LOGIC.skillStats(st.attempts).filter((s) => s.n > 0)
  const fc = LOGIC.forecast(st.reviews, now)
  const max = Math.max(1, ...fc)
  const weak = LOGIC.weak(st.attempts, 8)
  const pairs = LOGIC.confused(st.attempts, 5)
  const streak = LOGIC.streak(st.sessions, now)
  const heat = LOGIC.heat(st.sessions, now, 28)
  const cover = LOGIC.coverage(st.reviews)
  const totalMin = st.sessions.reduce((s, x) => s + x.ms, 0) / 60000
  const week = heat.slice(-7).reduce((a, b) => a + b, 0)
  const dayName = (i: number) => (i === 0 ? 'Now' : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(now + i * 86400000).getDay()])
  return (
    <Screen title="Progress">
      <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
        <Tile big={streak.cur + (streak.cur === 1 ? ' day' : ' days')} small={'Streak, best ' + streak.best} />
        <Tile big={Math.round(week) + ' min'} small="Last 7 days" />
        <Tile big={Math.round(totalMin) + ' min'} small="All time" />
      </View>
      <Section title="Last 28 days"><HeatGrid values={heat} /><Text style={{ fontSize: 13, color: T.sub }}>Darker means more minutes at the desk. Oldest day first, today is the last square.</Text></Section>
      <Section title="What you have covered">
        {cover.map((c) => (
          <View key={c.label} style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ fontSize: 15, fontWeight: '600', color: T.ink }}>{c.label}</Text><Text style={{ fontSize: 14, color: T.sub }}>{c.solid} solid, {c.seen} seen, {c.total} total</Text></View>
            <Bar pct={(c.solid / Math.max(1, c.total)) * 100} label={c.label + ' ' + c.solid + ' of ' + c.total + ' solid'} />
          </View>
        ))}
      </Section>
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
              <View style={{ width: '100%', height: Math.max(4, (n / max) * 64), borderRadius: 6, backgroundColor: i === 0 ? T.seal : T.ink }} />
              <Text style={{ fontSize: 12, color: T.sub }}>{dayName(i)}</Text>
            </View>
          ))}
        </View>
      </Section>
      <Section title="Weak items">
        {weak.length === 0 ? <Text style={{ fontSize: 15, color: T.sub }}>None right now.</Text> : weak.map((w) => <Row key={w.item} title={LOGIC.label(w.item, st.words)} sub={'Missed ' + w.miss + ' of ' + w.tot} onPress={KANA_MAP.has(w.item) || KANJI_MAP.has(w.item) ? () => { NAV.char = w.item; nav.go('character') } : undefined} />)}
        {weak.length > 0 ? <Btn kind="line" label="Drill them, timed" onPress={() => { NAV.quiz = { mode: 'mixed', source: 'weak', count: 12, timer: st.settings.timerSeconds || 10, exam: false }; nav.go('quiz') }} /> : null}
      </Section>
      {pairs.length > 0 ? (
        <Section title="Mixed up most">
          {pairs.map((p) => <Row key={p.a + p.b} title={p.a + '  and  ' + p.b} sub={p.n + (p.n === 1 ? ' time' : ' times')} />)}
        </Section>
      ) : null}
      <Section title="Recent sessions">
        {st.sessions.slice(-6).reverse().map((s) => <Row key={s.id} title={s.correct + ' of ' + s.total + (s.exam ? ', exam' : '') + ', ' + Math.max(1, Math.round(s.ms / 60000)) + ' min'} sub={new Date(s.t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ', ' + s.mode + ', ' + s.source.replace('group:', '')} />)}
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
  const quote = (v: unknown) => '"' + String(v).replace(/"/g, '""') + '"'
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
    <Screen title={w.kana} subtitle={w.meaning} back right={<StarBtn item={'w:' + w.id} />}>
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
      <Btn label="Quiz this word" onPress={() => { NAV.quiz = { mode: 'mixed', source: 'keys', keys: ['w:' + w.id], count: 4, timer: st.settings.timerSeconds || 10, exam: false }; nav.go('quiz') }} />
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
  const remind = async (k: string) => { st.updateSettings({ reminder: k }); setMsg(await scheduleReminders(k)) }
  return (
    <Screen title="Settings" back>
      <StoreAlerts />
      <Section title="Force mode">
        <Text style={{ fontSize: 14, color: T.sub, lineHeight: 20 }}>When on, every quiz, writing round and passage runs on a clock, and the timer cannot be switched off. Leaving a quiz asks you to confirm.</Text>
        <Segmented label="Force mode" value={s.forceMode ? 'on' : 'off'} onChange={(k) => st.updateSettings({ forceMode: k === 'on', timerSeconds: k === 'on' && !s.timerSeconds ? 10 : s.timerSeconds })} options={[{ key: 'on', label: 'On' }, { key: 'off', label: 'Off' }]} />
      </Section>
      <Section title="Default time per question"><Segmented label="Default timer" value={String(s.timerSeconds)} onChange={(k) => st.updateSettings({ timerSeconds: parseInt(k, 10) })} options={(s.forceMode ? [] : [{ key: '0', label: 'Off' }]).concat([3, 5, 8, 10, 15, 20].map((n) => ({ key: String(n), label: n + ' s' })))} /></Section>
      <Section title="Daily minutes"><Segmented label="Daily minutes" value={String(s.dailyMinutes)} onChange={(k) => st.updateSettings({ dailyMinutes: parseInt(k, 10) })} options={[{ key: '5', label: '5' }, { key: '10', label: '10' }, { key: '20', label: '20' }, { key: '30', label: '30' }]} /></Section>
      <Section title="Reminders">
        <Text style={{ fontSize: 14, color: T.sub, lineHeight: 20 }}>A daily nudge from your phone. Nag mode sends four a day.</Text>
        <Segmented label="Reminders" value={s.reminder} onChange={remind} options={[{ key: '', label: 'Off' }, { key: '07:30', label: '7:30' }, { key: '12:30', label: '12:30' }, { key: '18:00', label: '18:00' }, { key: '21:00', label: '21:00' }, { key: 'nag', label: 'Nag mode' }]} />
      </Section>
      <Section title="Theme"><Segmented label="Theme" value={s.theme} onChange={(k) => st.updateSettings({ theme: k as any })} options={[{ key: 'system', label: 'Match phone' }, { key: 'light', label: 'Light' }, { key: 'dark', label: 'Dark' }]} /></Section>
      <Section title="Romaji hints"><Segmented label="Romaji hints" value={s.romaji ? 'on' : 'off'} onChange={(k) => st.updateSettings({ romaji: k === 'on' })} options={[{ key: 'on', label: 'Show' }, { key: 'off', label: 'Hide until tapped' }]} /></Section>
      <Section title="Speak the answer after each question"><Segmented label="Speak answers" value={s.speak ? 'on' : 'off'} onChange={(k) => st.updateSettings({ speak: k === 'on' })} options={[{ key: 'on', label: 'On' }, { key: 'off', label: 'Off' }]} /></Section>
      <Section title="Speech speed"><Segmented label="Speech speed" value={s.slow ? 'slow' : 'normal'} onChange={(k) => st.updateSettings({ slow: k === 'slow' })} options={[{ key: 'normal', label: 'Normal' }, { key: 'slow', label: 'Slow' }]} /></Section>
      <Section title="Vibration on answers"><Segmented label="Vibration" value={s.haptics ? 'on' : 'off'} onChange={(k) => st.updateSettings({ haptics: k === 'on' })} options={[{ key: 'on', label: 'On' }, { key: 'off', label: 'Off' }]} /></Section>
      <Section title="Account and sync"><Row title="Sync between devices" sub="Optional. Everything works without an account." onPress={() => nav.go('signin')} /></Section>
      <Section title="Backup">
        <Btn kind="line" label="Copy a backup" onPress={copy} />
        <Field label="Restore from a pasted backup" value={paste} onChangeText={setPaste} multiline placeholder="Paste the backup text here" />
        <Btn kind="line" label="Restore" disabled={!paste.trim()} onPress={restore} />
      </Section>
      {msg ? <Note>{msg}</Note> : null}
      <Section title="About">
        <Row title="Credits and sources" onPress={() => nav.go('credits')} />
        <Btn kind="danger" label="Delete all study data" onPress={wipe} />
        <Text style={{ fontSize: 13, color: T.sub }}>Kakitori 2.0.0</Text>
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
      <Section title="Kanji">
        <Text style={p}>Kanji meanings, readings and JLPT levels (N5 to N3) come from KANJIDIC, copyright the Electronic Dictionary Research and Development Group, licensed CC BY-SA 4.0 (edrdg.org), through the kanji-data project by David Luz Gouveia. Only the KANJIDIC based fields are used.</Text>
      </Section>
      <Section title="Vocabulary">
        <Text style={p}>The N5 to N3 vocabulary comes from the Open Anki JLPT decks project (MIT licence), which builds on Jonathan Waller's JLPT lists (tanos.co.uk, CC BY) and on the JMdict dictionary (EDRDG, CC BY-SA). Lists like these are not an official JLPT syllabus.</Text>
      </Section>
      <Section title="Written for this app">
        <Text style={p}>The kana tables, example words, starter words, everyday phrases, grammar lessons, sentences and reading passages were written for this app. They have not been proofread by a Japanese teacher. Check anything important before relying on it.</Text>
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
  const [lv, setLv] = useState('n5')
  const t = st.settings.timerSeconds || 10
  const base = KANJI.filter((k) => lv === 'all' || k.lv === lv)
  const list = base.filter((k) => !q.trim() || [k.g, k.meaning, k.on, k.kun, k.ex[1], k.ex[2]].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
  const seen = base.filter((k) => LOGIC.mastery(st.reviews, k.g) > 0).length
  const src = lv === 'all' ? 'kanji' : 'kanji:' + lv
  return (
    <Screen title="Kanji" subtitle={seen + ' of ' + base.length + ' started'} back>
      <Segmented label="Level" value={lv} onChange={setLv} options={[{ key: 'n5', label: 'N5 (' + KANJI.filter((k) => k.lv === 'n5').length + ')' }, { key: 'n4', label: 'N4 (' + KANJI.filter((k) => k.lv === 'n4').length + ')' }, { key: 'n3', label: 'N3 (' + KANJI.filter((k) => k.lv === 'n3').length + ')' }, { key: 'all', label: 'All' }]} />
      <Field label="Search" value={q} onChangeText={setQ} placeholder="Kanji, meaning or reading" />
      {list.length === 0 ? <Text style={{ fontSize: 16, color: T.sub }}>No kanji matches that search.</Text> : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {list.map((k) => <KanjiCell key={k.g} item={k} level={LOGIC.mastery(st.reviews, k.g)} onPress={() => { NAV.char = k.g; nav.go('character') }} />)}
        </View>
      )}
      <Btn kind="seal" icon={Timer} label="Timed kanji quiz" onPress={() => { NAV.quiz = { mode: 'mixed', source: src, count: 15, timer: t, exam: false, squeeze: true }; nav.go('quiz') }} />
      <Btn kind="line" label="Kanji reading drill" onPress={() => { NAV.quiz = { mode: 'reading', source: src, count: 15, timer: t, exam: false }; nav.go('quiz') }} />
      <Btn kind="line" label="Survival, three lives" onPress={() => { NAV.quiz = { mode: 'survival', source: src, count: 100, timer: t, exam: false, lives: 3, squeeze: true }; nav.go('quiz') }} />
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
      <Btn label="Mixed grammar quiz" onPress={() => { NAV.quiz = { mode: 'mixed', source: 'grammar', count: 10, timer: st.settings.timerSeconds || 10, exam: false }; nav.go('quiz') }} />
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
      <Btn label="Practise this lesson" onPress={() => { NAV.quiz = { mode: 'recognition', source: 'lesson:' + l.id, count: l.exercises.length * 2, timer: st.settings.timerSeconds || 10, exam: false }; nav.go('quiz') }} />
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
  const go = (mode: string) => { NAV.quiz = { mode, source: 'sentences', count: 10, timer: st.settings.timerSeconds || 10, exam: false }; nav.go('quiz') }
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
  const nq = p ? p.questions.length : 0
  const total = st.settings.forceMode ? 25 * nq : 0
  const finished = nq > 0 && Object.keys(ans).length === nq
  const record = (i: number, c: string) => {
    if (!p) return
    const ok = c === p.questions[i].answer
    st.answer({ item: 'r:' + p.id + ':' + i, skill: 'reading', answer: p.questions[i].answer }, c, ok, Date.now() - began)
  }
  const left = useCountdown(total, !finished && !!p, p ? p.id : '', () => {
    if (!p) return
    const next = { ...ans }
    p.questions.forEach((_, i) => { if (next[i] === undefined) { record(i, ''); next[i] = '' } })
    setAns(next)
  })
  if (!p) return <Screen title="Reading" back><Empty title="No passage chosen" text="Pick one from the reading list."><Btn label="Open reading" onPress={() => nav.replace('read')} /></Empty></Screen>
  const pick = (i: number, c: string) => {
    if (ans[i] !== undefined) return
    record(i, c)
    setAns({ ...ans, [i]: c })
  }
  const right = p.questions.filter((q, i) => ans[i] === q.answer).length
  return (
    <Screen title={p.title} back>
      {total > 0 && !finished ? <CountBar left={left} total={total} label="Reading time" /> : null}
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
      {finished ? <Note><Text style={{ fontSize: 16, fontWeight: '700', color: T.ink }}>{right} of {nq} correct</Text></Note> : null}
      {finished ? <Btn kind="line" label="Back to reading" onPress={() => nav.replace('read')} /> : null}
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
  const go = (mode: string, source: string) => { NAV.quiz = { mode, source, count: 10, timer: st.settings.timerSeconds || 10, exam: false }; nav.go('quiz') }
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

/* @arkzen:native:page:vocab */
/* @arkzen:native:page:layout:bare */

const VocabScreen = () => {
  const T = useTheme()
  const nav = useNav()
  const st = useStudy()
  const [lv, setLv] = useState(NAV.vocabLevel || 'n5')
  const [q, setQ] = useState('')
  const [limit, setLimit] = useState(60)
  const t = st.settings.timerSeconds || 10
  const base = VOCAB.filter((v) => v.level === lv)
  const needle = q.trim().toLowerCase()
  const hits = needle ? base.filter((v) => (v.kana + ' ' + v.kanji + ' ' + v.meaning).toLowerCase().includes(needle)) : base
  const shown = hits.slice(0, limit)
  const seen = base.filter((v) => LOGIC.mastery(st.reviews, v.key) > 0).length
  return (
    <Screen title="Vocabulary" subtitle={seen + ' of ' + base.length + ' started'} back>
      <Segmented label="Level" value={lv} onChange={(k) => { setLv(k); setLimit(60) }} options={['n5', 'n4', 'n3', 'phrase'].map((k) => ({ key: k, label: LEVEL_NAMES[k] + ' (' + VOCAB.filter((v) => v.level === k).length + ')' }))} />
      <Field label="Search" value={q} onChangeText={(x) => { setQ(x); setLimit(60) }} placeholder="Kana, kanji or English" />
      <Btn kind="seal" icon={Timer} label={'Timed ' + LEVEL_NAMES[lv] + ' quiz'} onPress={() => { NAV.quiz = { mode: 'mixed', source: 'vocab:' + lv, count: 15, timer: t, exam: false, squeeze: true }; nav.go('quiz') }} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><Btn kind="line" label="Listening" onPress={() => { NAV.quiz = { mode: 'listening', source: 'vocab:' + lv, count: 15, timer: t, exam: false }; nav.go('quiz') }} /></View>
        <View style={{ flex: 1 }}><Btn kind="line" label="Survival" onPress={() => { NAV.quiz = { mode: 'survival', source: 'vocab:' + lv, count: 100, timer: t, exam: false, lives: 3, squeeze: true }; nav.go('quiz') }} /></View>
      </View>
      {shown.length === 0 ? <Text style={{ fontSize: 16, color: T.sub }}>No entry matches that search.</Text> : (
        <View style={{ gap: 10 }}>
          {shown.map((v) => <Row key={v.key} title={v.kanji ? v.kanji + '  ' + v.kana : v.kana} sub={(st.settings.romaji ? LOGIC.vocabWord(v).romaji + ', ' : '') + v.meaning} onPress={() => { NAV.vocab = v.key; nav.go('vocabword') }} right={LOGIC.mastery(st.reviews, v.key) > 0 ? <Check size={20} color={T.mossText} strokeWidth={3} /> : undefined} />)}
        </View>
      )}
      {hits.length > limit ? <Btn kind="line" label={'Show more (' + (hits.length - limit) + ' left)'} onPress={() => setLimit(limit + 60)} /> : null}
    </Screen>
  )
}

/* @arkzen:native:page:vocab:end */

/* @arkzen:native:page:vocabword */
/* @arkzen:native:page:layout:bare */

const VocabWordScreen = () => {
  const T = useTheme()
  const nav = useNav()
  const st = useStudy()
  const { speak, failed } = useSpeak()
  const v = VOCAB_MAP.get(NAV.vocab)
  const [note, setNote] = useState(st.notes[NAV.vocab] ?? '')
  const [msg, setMsg] = useState('')
  if (!v) return <Screen title="Word" back><Empty title="No word chosen" text="Pick one from the vocabulary list."><Btn label="Open vocabulary" onPress={() => nav.replace('vocab')} /></Empty></Screen>
  const w = LOGIC.vocabWord(v)
  const stats = LOGIC.skillStats(st.attempts.filter((a) => a.item === v.key)).filter((s) => s.n > 0)
  const add = () => { st.addWord({ kana: v.kana, kanji: v.kanji, romaji: w.romaji, meaning: v.meaning, sentence: '', sentenceMeaning: '', tags: LEVEL_NAMES[v.level].toLowerCase(), difficulty: 1, notes: '' }); setMsg('Added to your words.') }
  return (
    <Screen title={v.kana} subtitle={v.meaning} back right={<StarBtn item={v.key} />}>
      <Hero glyph={v.kanji || v.kana} tag={LEVEL_NAMES[v.level]} caption={st.settings.romaji ? w.romaji : ''} />
      {failed ? <Note icon={WifiOff}>Audio is not available on this device.</Note> : null}
      <Btn kind="line" icon={Volume2} label="Hear it" onPress={() => speak(v.kana)} />
      {v.kanji ? <Section title="Kanji in this word"><StrokeAnim glyph={Array.from(v.kanji).filter((c) => !!STROKES[c]).slice(0, 2).join('')} size={150} /></Section> : null}
      <Section title="Your mnemonic">
        <Field label="A picture or story that helps you remember it" value={note} onChangeText={setNote} multiline autoCap="sentences" />
        <Btn kind="line" label="Save mnemonic" onPress={() => { st.setNote(v.key, note); setMsg('Saved.') }} />
      </Section>
      <Section title="Your record">
        {stats.length === 0 ? <Text style={{ fontSize: 15, color: T.sub }}>No answers yet.</Text> : stats.map((s) => <Text key={s.skill} style={{ fontSize: 15, color: T.ink }}>{s.skill}: {s.ok} of {s.n} correct</Text>)}
      </Section>
      {msg ? <Note>{msg}</Note> : null}
      <Btn label="Quiz this word, timed" onPress={() => { NAV.quiz = { mode: 'mixed', source: 'keys', keys: [v.key], count: 5, timer: st.settings.timerSeconds || 10, exam: false }; nav.go('quiz') }} />
      <Btn kind="line" label="Add to my words" onPress={add} />
    </Screen>
  )
}

/* @arkzen:native:page:vocabword:end */

/* @arkzen:native:page:search */
/* @arkzen:native:page:layout:bare */

const SearchScreen = () => {
  const T = useTheme()
  const nav = useNav()
  const st = useStudy()
  const [q, setQ] = useState('')
  const needle = q.trim().toLowerCase()
  const jp = /[\u3040-\u9fff]/.test(needle)
  const ok = needle.length >= (jp ? 1 : 2)
  const kana = ok ? KANA.filter((k) => k.g.includes(needle) || k.r === needle || (k.ex ? (k.ex[0] + ' ' + k.ex[2]).toLowerCase().includes(needle) : false)).slice(0, 10) : []
  const kanji = ok ? KANJI.filter((k) => [k.g, k.meaning, k.on, k.kun, k.ex[0], k.ex[1], k.ex[2], k.ex[3]].join(' ').toLowerCase().includes(needle)).slice(0, 12) : []
  const vocab = ok ? VOCAB.filter((v) => (v.kana + ' ' + v.kanji + ' ' + v.meaning).toLowerCase().includes(needle)).slice(0, 25) : []
  const grammar = ok ? GRAMMAR.filter((l) => (l.title + ' ' + l.short + ' ' + l.gist + ' ' + l.explain).toLowerCase().includes(needle)).slice(0, 8) : []
  const mine = ok ? st.words.filter((w) => [w.kana, w.kanji, w.romaji, w.meaning].join(' ').toLowerCase().includes(needle)).slice(0, 10) : []
  const none = ok && kana.length + kanji.length + vocab.length + grammar.length + mine.length === 0
  return (
    <Screen title="Search" subtitle="Kana, kanji, words, phrases and grammar" back>
      <Field label="Search" value={q} onChangeText={setQ} placeholder="猫, neko, cat, ます" />
      {!ok ? <Text style={{ fontSize: 15, color: T.sub, lineHeight: 22 }}>Type Japanese, romaji or English. Everything built in is searched at once.</Text> : null}
      {none ? <Empty title="Nothing found" text="Try fewer letters, or the kana instead of the kanji." /> : null}
      {kana.length > 0 ? <Section title="Kana">{kana.map((k) => <Row key={k.g} title={k.g + '  ' + k.r} sub={k.script} onPress={() => { NAV.char = k.g; nav.go('character') }} />)}</Section> : null}
      {kanji.length > 0 ? <Section title="Kanji">{kanji.map((k) => <Row key={k.g} title={k.g + '  ' + k.meaning} sub={'On ' + (k.on || '-') + '. Kun ' + (k.kun || '-') + '. ' + k.lv.toUpperCase()} onPress={() => { NAV.char = k.g; nav.go('character') }} />)}</Section> : null}
      {vocab.length > 0 ? <Section title="Vocabulary and phrases">{vocab.map((v) => <Row key={v.key} title={v.kanji ? v.kanji + '  ' + v.kana : v.kana} sub={LEVEL_NAMES[v.level] + ', ' + v.meaning} onPress={() => { NAV.vocab = v.key; nav.go('vocabword') }} />)}</Section> : null}
      {grammar.length > 0 ? <Section title="Grammar">{grammar.map((l) => <Row key={l.id} title={l.title} sub={l.gist} onPress={() => { NAV.lesson = l.id; nav.go('grammarlesson') }} />)}</Section> : null}
      {mine.length > 0 ? <Section title="My words">{mine.map((w) => <Row key={w.id} title={(w.kanji || w.kana) + '  ' + w.kana} sub={w.meaning} onPress={() => { NAV.wordId = w.id; nav.go('word') }} />)}</Section> : null}
    </Screen>
  )
}

/* @arkzen:native:page:search:end */
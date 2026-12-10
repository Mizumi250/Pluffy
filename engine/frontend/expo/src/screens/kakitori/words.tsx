// ============================================================
// ARKZEN GENERATED SCREEN — kakitori/words
// ============================================================

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '../../../arkzen/core/stores/authStore'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioPlayer, useAudioRecorder } from 'expo-audio'
import * as Clipboard from 'expo-clipboard'
import * as Haptics from 'expo-haptics'
import * as Notifications from 'expo-notifications'
import { usePathname, useRouter } from 'expo-router'
import * as Speech from 'expo-speech'
import { ArrowLeft, Bell, Book, Brain, Check, ChevronRight, Cloud, Copy, Eye, Flame, GraduationCap, Home, Mic, Pencil, Play, Plus, RotateCcw, Search, Settings, Square, Star, Target, Timer, Trash2, TrendingUp, Trophy, Undo2, Volume2, WifiOff, X, Zap } from 'lucide-react-native'
import { AccessibilityInfo, ActivityIndicator, Alert, Animated, BackHandler, KeyboardAvoidingView, PanResponder, Platform, Pressable, ScrollView, Text, TextInput, TouchableOpacity, View, useColorScheme } from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle, Path, Text as SvgText } from 'react-native-svg'
import { BareLayout } from '../../../arkzen/core/layouts/custom/kakitori-bare'
import { StatusBar as ArkzenStatusBar } from 'expo-status-bar'
import { Bar } from './components/Bar'
import { Btn } from './components/Btn'
import { CharStrip } from './components/CharStrip'
import { Choice } from './components/Choice'
import { CountBar } from './components/CountBar'
import { DotWord } from './components/DotWord'
import { Empty } from './components/Empty'
import { Field } from './components/Field'
import { GlyphCell } from './components/GlyphCell'
import { HeatGrid } from './components/HeatGrid'
import { Hero } from './components/Hero'
import { IconBtn } from './components/IconBtn'
import { KanjiCell } from './components/KanjiCell'
import { Note } from './components/Note'
import { Recorder } from './components/Recorder'
import { Row } from './components/Row'
import { Screen } from './components/Screen'
import { Seal } from './components/Seal'
import { Section } from './components/Section'
import { Segmented } from './components/Segmented'
import { Stamp } from './components/Stamp'
import { StarBtn } from './components/StarBtn'
import { StoreAlerts } from './components/StoreAlerts'
import { StrokeAnim } from './components/StrokeAnim'
import { TabBar } from './components/TabBar'
import { Tile } from './components/Tile'
import { Timeline } from './components/Timeline'
import { WriteCanvas } from './components/WriteCanvas'
import { LOGIC, NAV } from './components/constants'
import { useNav, useStudy, useTheme } from './components/hooks'
import type { WordItem } from './components/types'

// User screen (from @arkzen:native:page:words)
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

// Engine wrapper
export function ArkzenScreen_Kakitori_Words() {
  // Set slug synchronously on every render — must be first line so
  // __ARKZEN_TATEMONO__ is correct before any child component or
  // store call (logout, arkzenFetch, fetchMe, getAuthBase) runs.
  setActiveTatemono('kakitori')
  const router = useRouter()
  return (
    <SafeAreaView className="flex-1 bg-neutral-50" edges={['left', 'right']}>
      
      <BareLayout>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <WordsScreen />
      </ScrollView>
      </BareLayout>
    </SafeAreaView>
  )
}

export default ArkzenScreen_Kakitori_Words

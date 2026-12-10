// ============================================================
// ARKZEN GENERATED SCREEN — kakitori/quizsetup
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
import { LOGIC, MODES, NAV, SOURCES } from './components/constants'
import { useNav, useStudy, useTheme } from './components/hooks'
import type { QuizConfig } from './components/types'

// User screen (from @arkzen:native:page:quizsetup)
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

// Engine wrapper
export function ArkzenScreen_Kakitori_Quizsetup() {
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
        <QuizSetupScreen />
      </ScrollView>
      </BareLayout>
    </SafeAreaView>
  )
}

export default ArkzenScreen_Kakitori_Quizsetup

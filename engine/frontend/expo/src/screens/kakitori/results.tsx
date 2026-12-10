// ============================================================
// ARKZEN GENERATED SCREEN — kakitori/results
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
import { NAV } from './components/constants'
import { useNav, useTheme } from './components/hooks'
import type { Question } from './components/types'

// User screen (from @arkzen:native:page:results)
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

// Engine wrapper
export function ArkzenScreen_Kakitori_Results() {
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
        <ResultsScreen />
      </ScrollView>
      </BareLayout>
    </SafeAreaView>
  )
}

export default ArkzenScreen_Kakitori_Results

// ============================================================
// ARKZEN GENERATED SCREEN — kakitori/progress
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
import { KANA_MAP, KANJI_MAP, LOGIC, NAV } from './components/constants'
import { useNav, useStudy, useTheme } from './components/hooks'

// User screen (from @arkzen:native:page:progress)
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

// Engine wrapper
export function ArkzenScreen_Kakitori_Progress() {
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
        <ProgressScreen />
      </ScrollView>
      </BareLayout>
    </SafeAreaView>
  )
}

export default ArkzenScreen_Kakitori_Progress

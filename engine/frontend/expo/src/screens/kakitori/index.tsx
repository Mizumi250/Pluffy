// ============================================================
// ARKZEN GENERATED SCREEN — kakitori/index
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
import { KANA_MAP, KANJI_MAP, LIFT, LOGIC, NAV, SERIF } from './components/constants'
import { useNav, useStudy, useTheme } from './components/hooks'
import type { QuizConfig } from './components/types'

// User screen (from @arkzen:native:page:index)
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

// Engine wrapper
export function ArkzenScreen_Kakitori_Index() {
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
        <IndexScreen />
      </ScrollView>
      </BareLayout>
    </SafeAreaView>
  )
}

export default ArkzenScreen_Kakitori_Index

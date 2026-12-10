// ============================================================
// ARKZEN GENERATED SCREEN — kakitori/passage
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
import { LIFT, NAV, PASSAGES, SERIF } from './components/constants'
import { useCountdown, useNav, useSpeak, useStudy, useTheme } from './components/hooks'

// User screen (from @arkzen:native:page:passage)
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

// Engine wrapper
export function ArkzenScreen_Kakitori_Passage() {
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
        <PassageScreen />
      </ScrollView>
      </BareLayout>
    </SafeAreaView>
  )
}

export default ArkzenScreen_Kakitori_Passage

// ============================================================
// ARKZEN GENERATED SCREEN — kakitori/lesson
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
import { GROUPS, KANA_MAP, LIFT, NAV, SERIF } from './components/constants'
import { useCountdown, useNav, useSpeak, useStudy, useTheme } from './components/hooks'
import type { KanaItem } from './components/types'

// User screen (from @arkzen:native:page:lesson)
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

// Engine wrapper
export function ArkzenScreen_Kakitori_Lesson() {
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
        <LessonScreen />
      </ScrollView>
      </BareLayout>
    </SafeAreaView>
  )
}

export default ArkzenScreen_Kakitori_Lesson

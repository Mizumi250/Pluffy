// ============================================================
// ARKZEN GENERATED SCREEN — kakitori/learn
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
import { GROUPS, LOGIC, NAV, STAGES } from './components/constants'
import { useNav, useStudy, useTheme } from './components/hooks'
import type { Script } from './components/types'

// User screen (from @arkzen:native:page:learn)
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

// Engine wrapper
export function ArkzenScreen_Kakitori_Learn() {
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
        <LearnScreen />
      </ScrollView>
      </BareLayout>
    </SafeAreaView>
  )
}

export default ArkzenScreen_Kakitori_Learn

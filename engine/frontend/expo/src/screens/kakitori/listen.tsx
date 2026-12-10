// ============================================================
// ARKZEN GENERATED SCREEN — kakitori/listen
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
import { NAV, SENTENCE_LIST } from './components/constants'
import { useNav, useSpeak, useStudy, useTheme } from './components/hooks'

// User screen (from @arkzen:native:page:listen)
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

// Engine wrapper
export function ArkzenScreen_Kakitori_Listen() {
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
        <ListenScreen />
      </ScrollView>
      </BareLayout>
    </SafeAreaView>
  )
}

export default ArkzenScreen_Kakitori_Listen

// ============================================================
// ARKZEN GENERATED SCREEN — kakitori/vocab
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
import { LEVEL_NAMES, LOGIC, NAV, VOCAB } from './components/constants'
import { useNav, useStudy, useTheme } from './components/hooks'

// User screen (from @arkzen:native:page:vocab)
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

// Engine wrapper
export function ArkzenScreen_Kakitori_Vocab() {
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
        <VocabScreen />
      </ScrollView>
      </BareLayout>
    </SafeAreaView>
  )
}

export default ArkzenScreen_Kakitori_Vocab

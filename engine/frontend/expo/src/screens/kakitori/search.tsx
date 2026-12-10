// ============================================================
// ARKZEN GENERATED SCREEN — kakitori/search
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
import { GRAMMAR, KANA, KANJI, LEVEL_NAMES, NAV, VOCAB } from './components/constants'
import { useNav, useStudy, useTheme } from './components/hooks'

// User screen (from @arkzen:native:page:search)
const SearchScreen = () => {
  const T = useTheme()
  const nav = useNav()
  const st = useStudy()
  const [q, setQ] = useState('')
  const needle = q.trim().toLowerCase()
  const jp = /[\u3040-\u9fff]/.test(needle)
  const ok = needle.length >= (jp ? 1 : 2)
  const kana = ok ? KANA.filter((k) => k.g.includes(needle) || k.r === needle || (k.ex ? (k.ex[0] + ' ' + k.ex[2]).toLowerCase().includes(needle) : false)).slice(0, 10) : []
  const kanji = ok ? KANJI.filter((k) => [k.g, k.meaning, k.on, k.kun, k.ex[0], k.ex[1], k.ex[2], k.ex[3]].join(' ').toLowerCase().includes(needle)).slice(0, 12) : []
  const vocab = ok ? VOCAB.filter((v) => (v.kana + ' ' + v.kanji + ' ' + v.meaning).toLowerCase().includes(needle)).slice(0, 25) : []
  const grammar = ok ? GRAMMAR.filter((l) => (l.title + ' ' + l.short + ' ' + l.gist + ' ' + l.explain).toLowerCase().includes(needle)).slice(0, 8) : []
  const mine = ok ? st.words.filter((w) => [w.kana, w.kanji, w.romaji, w.meaning].join(' ').toLowerCase().includes(needle)).slice(0, 10) : []
  const none = ok && kana.length + kanji.length + vocab.length + grammar.length + mine.length === 0
  return (
    <Screen title="Search" subtitle="Kana, kanji, words, phrases and grammar" back>
      <Field label="Search" value={q} onChangeText={setQ} placeholder="猫, neko, cat, ます" />
      {!ok ? <Text style={{ fontSize: 15, color: T.sub, lineHeight: 22 }}>Type Japanese, romaji or English. Everything built in is searched at once.</Text> : null}
      {none ? <Empty title="Nothing found" text="Try fewer letters, or the kana instead of the kanji." /> : null}
      {kana.length > 0 ? <Section title="Kana">{kana.map((k) => <Row key={k.g} title={k.g + '  ' + k.r} sub={k.script} onPress={() => { NAV.char = k.g; nav.go('character') }} />)}</Section> : null}
      {kanji.length > 0 ? <Section title="Kanji">{kanji.map((k) => <Row key={k.g} title={k.g + '  ' + k.meaning} sub={'On ' + (k.on || '-') + '. Kun ' + (k.kun || '-') + '. ' + k.lv.toUpperCase()} onPress={() => { NAV.char = k.g; nav.go('character') }} />)}</Section> : null}
      {vocab.length > 0 ? <Section title="Vocabulary and phrases">{vocab.map((v) => <Row key={v.key} title={v.kanji ? v.kanji + '  ' + v.kana : v.kana} sub={LEVEL_NAMES[v.level] + ', ' + v.meaning} onPress={() => { NAV.vocab = v.key; nav.go('vocabword') }} />)}</Section> : null}
      {grammar.length > 0 ? <Section title="Grammar">{grammar.map((l) => <Row key={l.id} title={l.title} sub={l.gist} onPress={() => { NAV.lesson = l.id; nav.go('grammarlesson') }} />)}</Section> : null}
      {mine.length > 0 ? <Section title="My words">{mine.map((w) => <Row key={w.id} title={(w.kanji || w.kana) + '  ' + w.kana} sub={w.meaning} onPress={() => { NAV.wordId = w.id; nav.go('word') }} />)}</Section> : null}
    </Screen>
  )
}

// Engine wrapper
export function ArkzenScreen_Kakitori_Search() {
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
        <SearchScreen />
      </ScrollView>
      </BareLayout>
    </SafeAreaView>
  )
}

export default ArkzenScreen_Kakitori_Search

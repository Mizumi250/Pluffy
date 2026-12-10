// ============================================================
// ARKZEN GENERATED SCREEN — kakitori/vocabword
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
import { LEVEL_NAMES, LOGIC, NAV, STROKES, VOCAB_MAP } from './components/constants'
import { useNav, useSpeak, useStudy, useTheme } from './components/hooks'

// User screen (from @arkzen:native:page:vocabword)
const VocabWordScreen = () => {
  const T = useTheme()
  const nav = useNav()
  const st = useStudy()
  const { speak, failed } = useSpeak()
  const v = VOCAB_MAP.get(NAV.vocab)
  const [note, setNote] = useState(st.notes[NAV.vocab] ?? '')
  const [msg, setMsg] = useState('')
  if (!v) return <Screen title="Word" back><Empty title="No word chosen" text="Pick one from the vocabulary list."><Btn label="Open vocabulary" onPress={() => nav.replace('vocab')} /></Empty></Screen>
  const w = LOGIC.vocabWord(v)
  const stats = LOGIC.skillStats(st.attempts.filter((a) => a.item === v.key)).filter((s) => s.n > 0)
  const add = () => { st.addWord({ kana: v.kana, kanji: v.kanji, romaji: w.romaji, meaning: v.meaning, sentence: '', sentenceMeaning: '', tags: LEVEL_NAMES[v.level].toLowerCase(), difficulty: 1, notes: '' }); setMsg('Added to your words.') }
  return (
    <Screen title={v.kana} subtitle={v.meaning} back right={<StarBtn item={v.key} />}>
      <Hero glyph={v.kanji || v.kana} tag={LEVEL_NAMES[v.level]} caption={st.settings.romaji ? w.romaji : ''} />
      {failed ? <Note icon={WifiOff}>Audio is not available on this device.</Note> : null}
      <Btn kind="line" icon={Volume2} label="Hear it" onPress={() => speak(v.kana)} />
      {v.kanji ? <Section title="Kanji in this word"><StrokeAnim glyph={Array.from(v.kanji).filter((c) => !!STROKES[c]).slice(0, 2).join('')} size={150} /></Section> : null}
      <Section title="Your mnemonic">
        <Field label="A picture or story that helps you remember it" value={note} onChangeText={setNote} multiline autoCap="sentences" />
        <Btn kind="line" label="Save mnemonic" onPress={() => { st.setNote(v.key, note); setMsg('Saved.') }} />
      </Section>
      <Section title="Your record">
        {stats.length === 0 ? <Text style={{ fontSize: 15, color: T.sub }}>No answers yet.</Text> : stats.map((s) => <Text key={s.skill} style={{ fontSize: 15, color: T.ink }}>{s.skill}: {s.ok} of {s.n} correct</Text>)}
      </Section>
      {msg ? <Note>{msg}</Note> : null}
      <Btn label="Quiz this word, timed" onPress={() => { NAV.quiz = { mode: 'mixed', source: 'keys', keys: [v.key], count: 5, timer: st.settings.timerSeconds || 10, exam: false }; nav.go('quiz') }} />
      <Btn kind="line" label="Add to my words" onPress={add} />
    </Screen>
  )
}

// Engine wrapper
export function ArkzenScreen_Kakitori_Vocabword() {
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
        <VocabWordScreen />
      </ScrollView>
      </BareLayout>
    </SafeAreaView>
  )
}

export default ArkzenScreen_Kakitori_Vocabword

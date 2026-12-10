// ============================================================
// ARKZEN GENERATED SCREEN — kakitori/character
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
import { CONFUSABLES, KANA, KANA_MAP, KANJI, KANJI_MAP, LOGIC, NAV } from './components/constants'
import { useNav, useSpeak, useStudy, useTheme } from './components/hooks'
import type { KanjiItem } from './components/types'

// User screen (from @arkzen:native:page:character)
const CharacterScreen = () => {
  const T = useTheme()
  const nav = useNav()
  const st = useStudy()
  const { speak, failed } = useSpeak()
  const [cur, setCur] = useState(NAV.char)
  const [note, setNote] = useState(st.notes[NAV.char] ?? '')
  const [saved, setSaved] = useState(false)
  useEffect(() => { setNote(st.notes[cur] ?? ''); setSaved(false) }, [cur])
  const kana = KANA_MAP.get(cur)
  const kanji = KANJI_MAP.get(cur)
  if (!kana && !kanji) return <Screen title="Character" back><Empty title="No character chosen" text="Pick one from the grid or the kanji list."><Btn label="Open the grid" onPress={() => nav.replace('grid')} /></Empty></Screen>
  const strip = kana ? KANA.filter((x) => x.group === kana.group).map((x) => x.g) : KANJI.filter((x) => x.lv === (kanji as KanjiItem).lv).map((x) => x.g)
  const idx = strip.indexOf(cur)
  const mates = kana ? CONFUSABLES.filter((p) => p.includes(cur)).map((p) => (p[0] === cur ? p[1] : p[0])) : []
  const stats = LOGIC.skillStats(st.attempts.filter((a) => a.item === cur)).filter((s) => s.n > 0)
  const k = kanji as KanjiItem
  const facts = kana
    ? [
        { title: 'Sound', body: kana.r + (kana.alt.length ? '. Also accepted when typing: ' + kana.alt.join(', ') + '.' : '.') },
        { title: 'Example word', body: kana.ex ? kana.ex[0] + ', ' + kana.ex[1] + ', ' + kana.ex[2] : 'No example word for this one yet.' },
        { title: 'Often mixed up with', body: mates.length ? mates.join('   ') : 'Nothing common. It is easy to tell apart.' },
      ]
    : [
        { title: 'Meaning', body: k.meaning },
        { title: 'Readings', body: 'On: ' + (k.on || 'none') + '.  Kun: ' + (k.kun || 'none') + '.' },
        { title: 'In a word', body: k.ex[0] ? k.ex[0] + ', ' + k.ex[1] + ', ' + k.ex[3] : 'No example word for this one yet.' },
        { title: 'Level', body: 'JLPT ' + k.lv.toUpperCase() + '. Stroke order below comes from KanjiVG.' },
      ]
  const hear = () => speak(kana ? cur : (k.ex[1] || cur))
  return (
    <Screen title={cur} subtitle={kana ? (kana.script === 'hiragana' ? 'Hiragana' : 'Katakana') + ', ' + (kana.kind === 'basic' ? 'basic' : kana.kind === 'dakuten' ? 'voiced or p-sound' : 'combination') : 'Kanji ' + k.lv.toUpperCase()} back right={<StarBtn item={cur} />}>
      <Hero glyph={cur} tag={kana ? kana.r : k.meaning.split(',')[0]} counter={(idx + 1) + '/' + strip.length} caption={kana ? '' : 'kanji'} />
      <CharStrip items={strip} current={cur} onPick={(g) => { NAV.char = g; setCur(g) }} />
      {failed ? <Note icon={WifiOff}>Audio is not available on this device.</Note> : null}
      <Btn kind="line" icon={Volume2} label="Hear it" onPress={hear} />
      <Timeline items={facts} />
      <Section title="Stroke order"><StrokeAnim glyph={cur} size={kana && Array.from(cur).length > 1 ? 150 : 200} /></Section>
      <Section title="Your mnemonic">
        <Field label="A picture or story that helps you remember it" value={note} onChangeText={(t) => { setNote(t); setSaved(false) }} multiline autoCap="sentences" />
        <Btn kind="line" label={saved ? 'Saved' : 'Save mnemonic'} onPress={() => { st.setNote(cur, note); setSaved(true) }} />
      </Section>
      <Section title="Your voice"><Recorder key={cur} item={cur} /></Section>
      <Section title="Your record">
        {stats.length === 0 ? <Text style={{ fontSize: 15, color: T.sub }}>No answers yet.</Text> : stats.map((s) => <Text key={s.skill} style={{ fontSize: 15, color: T.ink }}>{s.skill}: {s.ok} of {s.n} correct{s.avgMs ? ', ' + (s.avgMs / 1000).toFixed(1) + ' s' : ''}</Text>)}
      </Section>
      <Btn label="Practice writing" icon={Pencil} onPress={() => { NAV.char = cur; nav.go('write') }} />
      <Btn kind="line" label="Quiz this character, timed" onPress={() => { NAV.quiz = { mode: 'mixed', source: 'keys', keys: [cur], count: 5, timer: st.settings.timerSeconds || 10, exam: false }; nav.go('quiz') }} />
    </Screen>
  )
}

// Engine wrapper
export function ArkzenScreen_Kakitori_Character() {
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
        <CharacterScreen />
      </ScrollView>
      </BareLayout>
    </SafeAreaView>
  )
}

export default ArkzenScreen_Kakitori_Character

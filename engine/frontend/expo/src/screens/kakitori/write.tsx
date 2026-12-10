// ============================================================
// ARKZEN GENERATED SCREEN — kakitori/write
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
import { KANA, KANA_MAP, KANJI, KANJI_MAP, LOGIC, NAV, STROKES } from './components/constants'
import { useCountdown, useNav, useStudy, useTheme } from './components/hooks'

// User screen (from @arkzen:native:page:write)
const WriteScreen = () => {
  const T = useTheme()
  const nav = useNav()
  const st = useStudy()
  const first = Array.from(NAV.char)[0] ?? ''
  const [char, setChar] = useState(first)
  const [strokes, setStrokes] = useState<number[][][]>([])
  const [mode, setMode] = useState('trace')
  const [reveal, setReveal] = useState(false)
  const [drawing, setDrawing] = useState(false)
  const [began, setBegan] = useState(Date.now())
  const [wt, setWt] = useState(st.settings.forceMode ? '20' : '0')
  const [check, setCheck] = useState<{ pass: boolean; score: number; hints: string[]; unknown: boolean } | null>(null)
  const ref = STROKES[char]
  const kana = KANA_MAP.get(char)
  const kanji = KANJI_MAP.get(char)
  const home = KANA_MAP.get(NAV.char) ?? KANA_MAP.get(first)
  const mates: string[] = kanji
    ? KANJI.filter((x) => x.lv === kanji.lv).map((x) => x.g)
    : Array.from(new Set((home ? KANA.filter((x) => x.group === home.group) : KANA.filter((x) => x.script === (kana ? kana.script : 'hiragana') && x.kind === 'basic')).flatMap((x) => Array.from(x.g))))
  const idx = Math.max(0, mates.indexOf(char))
  const run = () => {
    setCheck(LOGIC.gradeStrokes(strokes.map((s) => s.map((p) => [p[0], p[1]])), ref))
    setReveal(true)
  }
  const grade = (ok: boolean) => {
    st.answer({ item: char, skill: 'writing', answer: char }, ok ? char : '', ok, Date.now() - began)
    const nxt = mates[(idx + 1) % mates.length]
    setChar(nxt); NAV.char = nxt; setStrokes([]); setReveal(false); setCheck(null); setBegan(Date.now())
  }
  const wtSec = parseInt(wt, 10) || 0
  const left = useCountdown(wtSec, !reveal && !check && !!ref, char, () => { if (strokes.length > 0) run(); else grade(false) })
  if (!ref) return <Screen title="Write" back><Empty title="No character chosen" text="Pick one from the grid, a lesson or the kanji list."><Btn label="Open the grid" onPress={() => nav.replace('grid')} /></Empty></Screen>
  const size = 300
  const label = kana ? kana.r : kanji ? kanji.meaning.split(',')[0] : 'small kana'
  return (
    <Screen title={'Write ' + label} subtitle={(idx + 1) + ' of ' + mates.length} back scrollEnabled={!drawing}>
      {wtSec > 0 && !reveal ? <CountBar left={left} total={wtSec} label="Writing time" /> : null}
      <View style={{ alignItems: 'center' }}>
        <WriteCanvas size={size} guide={mode === 'trace' ? char : null} answer={char} reveal={reveal} strokes={strokes} onChange={(x) => { setStrokes(x); setCheck(null) }} onDrawing={setDrawing} />
      </View>
      <Segmented label="Mode" value={mode} onChange={setMode} options={[{ key: 'trace', label: 'Trace' }, { key: 'free', label: 'Freehand' }]} />
      <Segmented label="Writing timer" value={wt} onChange={setWt} options={(st.settings.forceMode ? [] : [{ key: '0', label: 'No timer' }]).concat([{ key: '10', label: '10 s' }, { key: '20', label: '20 s' }, { key: '30', label: '30 s' }])} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><Btn kind="line" icon={Undo2} label="Undo" disabled={strokes.length === 0} onPress={() => setStrokes(strokes.slice(0, -1))} /></View>
        <View style={{ flex: 1 }}><Btn kind="line" icon={Trash2} label="Clear" disabled={strokes.length === 0} onPress={() => { setStrokes([]); setCheck(null) }} /></View>
      </View>
      <Btn icon={Check} label="Check my writing" disabled={strokes.length === 0} onPress={run} />
      <Btn kind="line" icon={Eye} label={reveal ? 'Hide answer' : 'Show answer'} onPress={() => setReveal(!reveal)} />
      {check ? (
        <Note tone={check.pass ? 'plain' : 'warn'}>
          <Text style={{ fontSize: 16, fontWeight: '700', color: T.ink }}>{check.unknown ? 'No model for this one' : check.pass ? 'Looks right' : 'Needs another go'}{check.unknown ? '' : '  (' + Math.round(check.score * 100) + '%)'}</Text>
          {check.hints.map((h, i) => <Text key={i} style={{ fontSize: 14, lineHeight: 20, color: T.ink }}>{h}</Text>)}
          <Text style={{ fontSize: 13, color: T.sub }}>This is a guide. It compares stroke count, direction and shape. You decide below.</Text>
        </Note>
      ) : null}
      {reveal ? (
        <Section title="Record it">
          <Text style={{ fontSize: 14, color: T.sub, lineHeight: 20 }}>The model sits over your strokes in pink.</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}><Btn kind={check && check.pass ? 'ink' : 'line'} icon={Check} label="Got it" onPress={() => grade(true)} /></View>
            <View style={{ flex: 1 }}><Btn kind={check && !check.pass ? 'ink' : 'line'} icon={X} label="Not yet" onPress={() => grade(false)} /></View>
          </View>
        </Section>
      ) : null}
    </Screen>
  )
}

// Engine wrapper
export function ArkzenScreen_Kakitori_Write() {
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
        <WriteScreen />
      </ScrollView>
      </BareLayout>
    </SafeAreaView>
  )
}

export default ArkzenScreen_Kakitori_Write

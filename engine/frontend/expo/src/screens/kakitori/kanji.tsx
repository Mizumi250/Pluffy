// ============================================================
// ARKZEN GENERATED SCREEN — kakitori/kanji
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
import { KANJI, LOGIC, NAV } from './components/constants'
import { useNav, useStudy, useTheme } from './components/hooks'

// User screen (from @arkzen:native:page:kanji)
const KanjiScreen = () => {
  const T = useTheme()
  const nav = useNav()
  const st = useStudy()
  const [q, setQ] = useState('')
  const [lv, setLv] = useState('n5')
  const t = st.settings.timerSeconds || 10
  const base = KANJI.filter((k) => lv === 'all' || k.lv === lv)
  const list = base.filter((k) => !q.trim() || [k.g, k.meaning, k.on, k.kun, k.ex[1], k.ex[2]].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
  const seen = base.filter((k) => LOGIC.mastery(st.reviews, k.g) > 0).length
  const src = lv === 'all' ? 'kanji' : 'kanji:' + lv
  return (
    <Screen title="Kanji" subtitle={seen + ' of ' + base.length + ' started'} back>
      <Segmented label="Level" value={lv} onChange={setLv} options={[{ key: 'n5', label: 'N5 (' + KANJI.filter((k) => k.lv === 'n5').length + ')' }, { key: 'n4', label: 'N4 (' + KANJI.filter((k) => k.lv === 'n4').length + ')' }, { key: 'n3', label: 'N3 (' + KANJI.filter((k) => k.lv === 'n3').length + ')' }, { key: 'all', label: 'All' }]} />
      <Field label="Search" value={q} onChangeText={setQ} placeholder="Kanji, meaning or reading" />
      {list.length === 0 ? <Text style={{ fontSize: 16, color: T.sub }}>No kanji matches that search.</Text> : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {list.map((k) => <KanjiCell key={k.g} item={k} level={LOGIC.mastery(st.reviews, k.g)} onPress={() => { NAV.char = k.g; nav.go('character') }} />)}
        </View>
      )}
      <Btn kind="seal" icon={Timer} label="Timed kanji quiz" onPress={() => { NAV.quiz = { mode: 'mixed', source: src, count: 15, timer: t, exam: false, squeeze: true }; nav.go('quiz') }} />
      <Btn kind="line" label="Kanji reading drill" onPress={() => { NAV.quiz = { mode: 'reading', source: src, count: 15, timer: t, exam: false }; nav.go('quiz') }} />
      <Btn kind="line" label="Survival, three lives" onPress={() => { NAV.quiz = { mode: 'survival', source: src, count: 100, timer: t, exam: false, lives: 3, squeeze: true }; nav.go('quiz') }} />
    </Screen>
  )
}

// Engine wrapper
export function ArkzenScreen_Kakitori_Kanji() {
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
        <KanjiScreen />
      </ScrollView>
      </BareLayout>
    </SafeAreaView>
  )
}

export default ArkzenScreen_Kakitori_Kanji

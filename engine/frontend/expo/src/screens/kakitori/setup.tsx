// ============================================================
// ARKZEN GENERATED SCREEN — kakitori/setup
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
import { useNav, useStudy, useTheme } from './components/hooks'

// User screen (from @arkzen:native:page:setup)
const SetupScreen = () => {
  const T = useTheme()
  const nav = useNav()
  const st = useStudy()
  const [level, setLevel] = useState(st.settings.level)
  const [mins, setMins] = useState(String(st.settings.dailyMinutes))
  const [romaji, setRomaji] = useState(st.settings.romaji ? 'on' : 'off')
  const done = () => {
    st.updateSettings({ level, dailyMinutes: parseInt(mins, 10) || 10, romaji: romaji === 'on', onboarded: true })
    nav.replace('')
  }
  return (
    <Screen title="Set up your desk" subtitle="Three quick choices. You can change them later." tabs={false}>
      <Section title="Where are you starting?">
        <Segmented label="Starting point" value={level} onChange={setLevel} options={[{ key: 'zero', label: 'From zero' }, { key: 'some', label: 'I know some kana' }, { key: 'all', label: 'I know all kana' }]} />
      </Section>
      <Section title="Minutes at the desk each day">
        <Segmented label="Daily minutes" value={mins} onChange={setMins} options={[{ key: '5', label: '5' }, { key: '10', label: '10' }, { key: '20', label: '20' }, { key: '30', label: '30' }]} />
      </Section>
      <Section title="Romaji hints">
        <Segmented label="Romaji hints" value={romaji} onChange={setRomaji} options={[{ key: 'on', label: 'Show romaji' }, { key: 'off', label: 'Hide until I tap' }]} />
        <Text style={{ fontSize: 14, color: T.sub }}>Quiz answers use romaji either way.</Text>
      </Section>
      <Btn label="Done" onPress={done} />
    </Screen>
  )
}

// Engine wrapper
export function ArkzenScreen_Kakitori_Setup() {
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
        <SetupScreen />
      </ScrollView>
      </BareLayout>
    </SafeAreaView>
  )
}

export default ArkzenScreen_Kakitori_Setup

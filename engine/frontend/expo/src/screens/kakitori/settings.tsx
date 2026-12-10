// ============================================================
// ARKZEN GENERATED SCREEN — kakitori/settings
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
import { scheduleReminders } from './components/utils'

// User screen (from @arkzen:native:page:settings)
const SettingsScreen = () => {
  const T = useTheme()
  const nav = useNav()
  const st = useStudy()
  const s = st.settings
  const [msg, setMsg] = useState('')
  const [paste, setPaste] = useState('')
  const copy = async () => { try { await Clipboard.setStringAsync(st.exportData()); setMsg('Backup copied. Paste it somewhere safe.') } catch { setMsg('Could not copy the backup.') } }
  const restore = () => { const r = st.importData(paste.trim()); setMsg(r.message); if (r.ok) setPaste('') }
  const wipe = () => Alert.alert('Delete all study data?', 'Progress, words and lessons on this phone are erased. A cloud copy, if any, is not touched.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete everything', style: 'destructive', onPress: () => { st.resetAll(); setMsg('All study data deleted.') } }])
  const remind = async (k: string) => { st.updateSettings({ reminder: k }); setMsg(await scheduleReminders(k)) }
  return (
    <Screen title="Settings" back>
      <StoreAlerts />
      <Section title="Force mode">
        <Text style={{ fontSize: 14, color: T.sub, lineHeight: 20 }}>When on, every quiz, writing round and passage runs on a clock, and the timer cannot be switched off. Leaving a quiz asks you to confirm.</Text>
        <Segmented label="Force mode" value={s.forceMode ? 'on' : 'off'} onChange={(k) => st.updateSettings({ forceMode: k === 'on', timerSeconds: k === 'on' && !s.timerSeconds ? 10 : s.timerSeconds })} options={[{ key: 'on', label: 'On' }, { key: 'off', label: 'Off' }]} />
      </Section>
      <Section title="Default time per question"><Segmented label="Default timer" value={String(s.timerSeconds)} onChange={(k) => st.updateSettings({ timerSeconds: parseInt(k, 10) })} options={(s.forceMode ? [] : [{ key: '0', label: 'Off' }]).concat([3, 5, 8, 10, 15, 20].map((n) => ({ key: String(n), label: n + ' s' })))} /></Section>
      <Section title="Daily minutes"><Segmented label="Daily minutes" value={String(s.dailyMinutes)} onChange={(k) => st.updateSettings({ dailyMinutes: parseInt(k, 10) })} options={[{ key: '5', label: '5' }, { key: '10', label: '10' }, { key: '20', label: '20' }, { key: '30', label: '30' }]} /></Section>
      <Section title="Reminders">
        <Text style={{ fontSize: 14, color: T.sub, lineHeight: 20 }}>A daily nudge from your phone. Nag mode sends four a day.</Text>
        <Segmented label="Reminders" value={s.reminder} onChange={remind} options={[{ key: '', label: 'Off' }, { key: '07:30', label: '7:30' }, { key: '12:30', label: '12:30' }, { key: '18:00', label: '18:00' }, { key: '21:00', label: '21:00' }, { key: 'nag', label: 'Nag mode' }]} />
      </Section>
      <Section title="Theme"><Segmented label="Theme" value={s.theme} onChange={(k) => st.updateSettings({ theme: k as any })} options={[{ key: 'system', label: 'Match phone' }, { key: 'light', label: 'Light' }, { key: 'dark', label: 'Dark' }]} /></Section>
      <Section title="Romaji hints"><Segmented label="Romaji hints" value={s.romaji ? 'on' : 'off'} onChange={(k) => st.updateSettings({ romaji: k === 'on' })} options={[{ key: 'on', label: 'Show' }, { key: 'off', label: 'Hide until tapped' }]} /></Section>
      <Section title="Speak the answer after each question"><Segmented label="Speak answers" value={s.speak ? 'on' : 'off'} onChange={(k) => st.updateSettings({ speak: k === 'on' })} options={[{ key: 'on', label: 'On' }, { key: 'off', label: 'Off' }]} /></Section>
      <Section title="Speech speed"><Segmented label="Speech speed" value={s.slow ? 'slow' : 'normal'} onChange={(k) => st.updateSettings({ slow: k === 'slow' })} options={[{ key: 'normal', label: 'Normal' }, { key: 'slow', label: 'Slow' }]} /></Section>
      <Section title="Vibration on answers"><Segmented label="Vibration" value={s.haptics ? 'on' : 'off'} onChange={(k) => st.updateSettings({ haptics: k === 'on' })} options={[{ key: 'on', label: 'On' }, { key: 'off', label: 'Off' }]} /></Section>
      <Section title="Account and sync"><Row title="Sync between devices" sub="Optional. Everything works without an account." onPress={() => nav.go('signin')} /></Section>
      <Section title="Backup">
        <Btn kind="line" label="Copy a backup" onPress={copy} />
        <Field label="Restore from a pasted backup" value={paste} onChangeText={setPaste} multiline placeholder="Paste the backup text here" />
        <Btn kind="line" label="Restore" disabled={!paste.trim()} onPress={restore} />
      </Section>
      {msg ? <Note>{msg}</Note> : null}
      <Section title="About">
        <Row title="Credits and sources" onPress={() => nav.go('credits')} />
        <Btn kind="danger" label="Delete all study data" onPress={wipe} />
        <Text style={{ fontSize: 13, color: T.sub }}>Kakitori 2.0.0</Text>
      </Section>
    </Screen>
  )
}

// Engine wrapper
export function ArkzenScreen_Kakitori_Settings() {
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
        <SettingsScreen />
      </ScrollView>
      </BareLayout>
    </SafeAreaView>
  )
}

export default ArkzenScreen_Kakitori_Settings

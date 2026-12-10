// ============================================================
// ARKZEN GENERATED SCREEN — kakitori/credits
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
import { useTheme } from './components/hooks'

// User screen (from @arkzen:native:page:credits)
const CreditsScreen = () => {
  const T = useTheme()
  const p = { fontSize: 15, lineHeight: 23, color: T.ink }
  return (
    <Screen title="Credits and sources" back>
      <Section title="Stroke order">
        <Text style={p}>Stroke order and the handwriting model come from KanjiVG, copyright Ulrich Apel, licensed CC BY-SA 3.0 (kanjivg.tagaini.net). The strokes here are sampled into short point lists from the original paths. That derived data is shared under the same licence.</Text>
      </Section>
      <Section title="Kanji">
        <Text style={p}>Kanji meanings, readings and JLPT levels (N5 to N3) come from KANJIDIC, copyright the Electronic Dictionary Research and Development Group, licensed CC BY-SA 4.0 (edrdg.org), through the kanji-data project by David Luz Gouveia. Only the KANJIDIC based fields are used.</Text>
      </Section>
      <Section title="Vocabulary">
        <Text style={p}>The N5 to N3 vocabulary comes from the Open Anki JLPT decks project (MIT licence), which builds on Jonathan Waller's JLPT lists (tanos.co.uk, CC BY) and on the JMdict dictionary (EDRDG, CC BY-SA). Lists like these are not an official JLPT syllabus.</Text>
      </Section>
      <Section title="Written for this app">
        <Text style={p}>The kana tables, example words, starter words, everyday phrases, grammar lessons, sentences and reading passages were written for this app. They have not been proofread by a Japanese teacher. Check anything important before relying on it.</Text>
      </Section>
      <Section title="Speech and recording">
        <Text style={p}>Spoken audio uses your phone's own Japanese voice, so quality depends on the voices installed. Recordings of your voice stay on this phone. They are not part of backups or sync.</Text>
      </Section>
    </Screen>
  )
}

// Engine wrapper
export function ArkzenScreen_Kakitori_Credits() {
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
        <CreditsScreen />
      </ScrollView>
      </BareLayout>
    </SafeAreaView>
  )
}

export default ArkzenScreen_Kakitori_Credits

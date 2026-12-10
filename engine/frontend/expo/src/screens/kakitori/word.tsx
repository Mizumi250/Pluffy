// ============================================================
// ARKZEN GENERATED SCREEN — kakitori/word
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
import { NAV, SERIF } from './components/constants'
import { useNav, useSpeak, useStudy, useTheme } from './components/hooks'

// User screen (from @arkzen:native:page:word)
const WordScreen = () => {
  const T = useTheme()
  const nav = useNav()
  const st = useStudy()
  const { speak } = useSpeak()
  const w = st.words.find((x) => x.id === NAV.wordId)
  if (!w) return <Screen title="Word" back><Empty title="This word is gone" text="It may have been deleted."><Btn label="Back to words" onPress={() => nav.replace('words')} /></Empty></Screen>
  const remove = () => Alert.alert('Delete this word?', 'Its review history goes too.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => { st.removeWord(w.id); nav.replace('words') } }])
  return (
    <Screen title={w.kana} subtitle={w.meaning} back right={<StarBtn item={'w:' + w.id} />}>
      <View style={{ borderWidth: 1, borderColor: T.line, backgroundColor: T.card, borderRadius: 18, padding: 16, gap: 6, alignItems: 'center' }}>
        <Text style={{ fontFamily: SERIF, fontSize: 56, color: T.ink }}>{w.kanji || w.kana}</Text>
        {w.kanji ? <Text style={{ fontFamily: SERIF, fontSize: 24, color: T.ink }}>{w.kana}</Text> : null}
        {st.settings.romaji ? <Text style={{ fontSize: 18, color: T.sub }}>{w.romaji}</Text> : null}
      </View>
      <Btn kind="line" icon={Volume2} label="Hear it" onPress={() => speak(w.kana)} />
      {w.sentence ? <Section title="Example sentence"><Row title={w.sentence} sub={w.sentenceMeaning} right={<IconBtn icon={Volume2} label="Hear the sentence" onPress={() => speak(w.sentence)} />} /></Section> : null}
      <Section title="Details">
        <Text style={{ fontSize: 15, color: T.ink }}>Level {w.difficulty} of 3{w.tags ? '. Tags: ' + w.tags : ''}</Text>
        {w.notes ? <Text style={{ fontSize: 15, color: T.sub, lineHeight: 22 }}>{w.notes}</Text> : null}
      </Section>
      <Btn label="Quiz this word" onPress={() => { NAV.quiz = { mode: 'mixed', source: 'keys', keys: ['w:' + w.id], count: 4, timer: st.settings.timerSeconds || 10, exam: false }; nav.go('quiz') }} />
      <Btn kind="line" icon={Pencil} label="Edit" onPress={() => nav.go('wordedit')} />
      <Btn kind="danger" icon={Trash2} label="Delete" onPress={remove} />
    </Screen>
  )
}

// Engine wrapper
export function ArkzenScreen_Kakitori_Word() {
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
        <WordScreen />
      </ScrollView>
      </BareLayout>
    </SafeAreaView>
  )
}

export default ArkzenScreen_Kakitori_Word

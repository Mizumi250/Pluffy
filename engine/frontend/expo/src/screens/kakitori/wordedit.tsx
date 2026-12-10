// ============================================================
// ARKZEN GENERATED SCREEN — kakitori/wordedit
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
import { LOGIC, NAV } from './components/constants'
import { useNav, useStudy } from './components/hooks'

// User screen (from @arkzen:native:page:wordedit)
const WordEditScreen = () => {
  const nav = useNav()
  const st = useStudy()
  const old = st.words.find((x) => x.id === NAV.wordId)
  const [kana, setKana] = useState(old ? old.kana : '')
  const [kanji, setKanji] = useState(old ? old.kanji : '')
  const [romaji, setRomaji] = useState(old ? old.romaji : '')
  const [meaning, setMeaning] = useState(old ? old.meaning : '')
  const [sentence, setSentence] = useState(old ? old.sentence : '')
  const [sm, setSm] = useState(old ? old.sentenceMeaning : '')
  const [tags, setTags] = useState(old ? old.tags : '')
  const [diff, setDiff] = useState(String(old ? old.difficulty : 1))
  const [notes, setNotes] = useState(old ? old.notes : '')
  const [errs, setErrs] = useState<Record<string, string>>({})
  const save = () => {
    const e: Record<string, string> = {}
    const k = kana.trim()
    if (!k) e.kana = 'Enter the word in kana.'
    else if (!/^[\u3040-\u30ff]+$/.test(k)) e.kana = 'Use hiragana or katakana only.'
    if (!meaning.trim()) e.meaning = 'Enter a meaning.'
    setErrs(e)
    if (Object.keys(e).length > 0) return
    const data = { kana: k, kanji: kanji.trim(), romaji: (romaji.trim() || LOGIC.toRomaji(k)), meaning: meaning.trim(), sentence: sentence.trim(), sentenceMeaning: sm.trim(), tags: tags.trim(), difficulty: parseInt(diff, 10) || 1, notes: notes.trim() }
    if (old) st.updateWord(old.id, data)
    else NAV.wordId = st.addWord(data)
    nav.replace(old ? 'word' : 'words')
  }
  return (
    <Screen title={old ? 'Edit word' : 'Add a word'} back tabs={false}>
      <Field label="Kana" value={kana} onChangeText={setKana} error={errs.kana} placeholder="ねこ" />
      <Field label="Kanji (optional)" value={kanji} onChangeText={setKanji} placeholder="猫" />
      <Field label="Romaji" value={romaji} onChangeText={setRomaji} hint={kana.trim() && !romaji.trim() ? 'Left empty, it will be ' + LOGIC.toRomaji(kana.trim()) : 'Left empty, it is filled in from the kana.'} />
      <Field label="Meaning" value={meaning} onChangeText={setMeaning} error={errs.meaning} autoCap="sentences" />
      <Field label="Example sentence (optional)" value={sentence} onChangeText={setSentence} />
      <Field label="Sentence meaning (optional)" value={sm} onChangeText={setSm} autoCap="sentences" />
      <Field label="Tags, separated by commas" value={tags} onChangeText={setTags} />
      <Segmented label="Difficulty" value={diff} onChange={setDiff} options={[{ key: '1', label: 'Level 1' }, { key: '2', label: 'Level 2' }, { key: '3', label: 'Level 3' }]} />
      <Field label="Notes" value={notes} onChangeText={setNotes} multiline autoCap="sentences" />
      <Btn label="Save" onPress={save} />
    </Screen>
  )
}

// Engine wrapper
export function ArkzenScreen_Kakitori_Wordedit() {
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
        <WordEditScreen />
      </ScrollView>
      </BareLayout>
    </SafeAreaView>
  )
}

export default ArkzenScreen_Kakitori_Wordedit

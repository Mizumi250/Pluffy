// ============================================================
// ARKZEN GENERATED SCREEN — kakitori/quiz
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
import { KANA_MAP, LIFT, LOGIC, MODES, NAV, SERIF } from './components/constants'
import { useBuzz, useCountdown, useNav, useSpeak, useStudy, useTheme } from './components/hooks'
import type { Question, QuizConfig, Session } from './components/types'

// User screen (from @arkzen:native:page:quiz)
const QuizScreen = () => {
  const T = useTheme()
  const nav = useNav()
  const st = useStudy()
  const { speak, failed } = useSpeak()
  const buzz = useBuzz()
  const cfg = NAV.quiz
  const fresh = () => LOGIC.build(cfg as QuizConfig, { reviews: useStudy.getState().reviews, attempts: useStudy.getState().attempts, words: useStudy.getState().words, stars: useStudy.getState().stars }, Date.now())
  const [questions, setQuestions] = useState<Question[]>(() => (cfg ? fresh() : []))
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<'ask' | 'feedback'>('ask')
  const [picked, setPicked] = useState('')
  const [typed, setTyped] = useState('')
  const [used, setUsed] = useState<number[]>([])
  const [log, setLog] = useState<{ q: Question; ans: string; ok: boolean; ms: number }[]>([])
  const [lives, setLives] = useState(cfg && cfg.lives ? cfg.lives : 0)
  const began = useRef(Date.now())
  const startAll = useRef(Date.now())
  const done = useRef(false)
  const logRef = useRef(log)
  logRef.current = log
  const q = questions[idx]
  const okCount = log.filter((x) => x.ok).length
  const base = cfg ? (st.settings.forceMode && cfg.timer > 0 && cfg.timer < 3 ? 3 : cfg.timer) : 0
  const perQ0 = cfg && base > 0 && cfg.squeeze ? Math.max(3, base - 0.4 * okCount) : base
  const perQ = q && q.chunks && perQ0 > 0 ? Math.max(perQ0, 25) : perQ0

  const finish = (list: { q: Question; ans: string; ok: boolean; ms: number }[], stopped: boolean) => {
    if (done.current) return
    done.current = true
    const correct = list.filter((x) => x.ok).length
    const session: Session = { id: Date.now().toString(36), t: Date.now(), mode: cfg ? cfg.mode : '', source: cfg ? cfg.source : '', total: list.length, correct, ms: Date.now() - startAll.current, exam: !!(cfg && cfg.exam), stopped }
    if (list.length > 0) st.finishSession(session)
    NAV.result = { session, cfg: cfg as QuizConfig, misses: list.filter((x) => !x.ok).map((x) => ({ q: x.q, ans: x.ans })), answered: list }
    nav.replace('results')
  }
  const totalSec = cfg && cfg.total ? cfg.total : 0
  const totalLeft = useCountdown(totalSec, !!cfg && totalSec > 0, 'total', () => finish(logRef.current, false))
  const advance = (list: { q: Question; ans: string; ok: boolean; ms: number }[]) => {
    if (cfg && cfg.lives && lives <= 0) { finish(list, false); return }
    if (idx + 1 >= questions.length) {
      if (cfg && (cfg.total || cfg.lives)) {
        const more = fresh()
        if (more.length > 0) { setQuestions([...questions, ...more]); setIdx(idx + 1); setPhase('ask'); setPicked(''); setTyped(''); setUsed([]); return }
      }
      finish(list, false)
    } else { setIdx(idx + 1); setPhase('ask'); setPicked(''); setTyped(''); setUsed([]) }
  }
  const submit = (ans: string) => {
    if (!q || phase !== 'ask' || done.current) return
    const ok = q.choices ? ans === q.answer : LOGIC.matches(ans, q.accepted, q.loose)
    const ms = Date.now() - began.current
    st.answer(q, ans, ok, ms)
    buzz(ok)
    const list = [...log, { q, ans, ok, ms }]
    setLog(list); setPicked(ans)
    const left = cfg && cfg.lives ? (ok ? lives : lives - 1) : lives
    if (cfg && cfg.lives && !ok) setLives(left)
    if (cfg && cfg.exam && !(cfg.lives && left <= 0)) advance(list)
    else {
      setPhase('feedback')
      if (st.settings.speak) speak(q.kind === 'kana' ? q.item : (q.speak ?? ''))
    }
  }
  const qLeft = useCountdown(perQ, phase === 'ask' && !!q, idx + ':' + questions.length, () => submit(''))
  useEffect(() => {
    began.current = Date.now()
    if (q && q.promptKind === 'audio' && q.speak) speak(q.speak)
  }, [idx])
  const quit = () => Alert.alert('Stop this quiz?', 'Answers so far are kept. Stopping now breaks your focus.', [{ text: 'Keep going', style: 'cancel' }, { text: 'Stop', style: 'destructive', onPress: () => (log.length > 0 ? finish(log, true) : nav.replace('quizsetup')) }])
  useEffect(() => {
    const h = BackHandler.addEventListener('hardwareBackPress', () => { quit(); return true })
    return () => h.remove()
  }, [log])

  if (!cfg || questions.length === 0) return <Screen title="Quiz" tabs={false} back><Empty title="This quiz did not start" text="It may have been interrupted, or there was nothing to ask. Choose a quiz again."><Btn label="Back to quizzes" onPress={() => nav.replace('quizsetup')} /></Empty></Screen>
  const last = log[log.length - 1]
  const dead = !!cfg.lives && lives <= 0
  return (
    <Screen title={cfg.total ? (idx + 1) + ' answered ' + okCount + ' right' : cfg.lives ? 'Round ' + (idx + 1) : (idx + 1) + ' of ' + questions.length} subtitle={MODES.find((m) => m.key === cfg.mode)?.label} tabs={false} right={<IconBtn icon={X} label="Stop quiz" onPress={quit} />} scrollEnabled>
      {totalSec > 0 ? <CountBar left={totalLeft} total={totalSec} label="Session clock" /> : null}
      {cfg.lives ? (
        <View accessible accessibilityLabel={lives + ' lives left'} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Text style={{ fontSize: 14, color: T.sub }}>Lives</Text>
          {Array.from({ length: cfg.lives }).map((_, i) => <View key={i} style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: i < lives ? T.seal : 'transparent', borderWidth: 2, borderColor: T.seal }} />)}
        </View>
      ) : null}
      {perQ > 0 && phase === 'ask' ? <CountBar left={qLeft} total={perQ} label="Question time" /> : null}
      <View style={{ alignItems: 'center', gap: 8, paddingVertical: 10, minHeight: q.chunks ? 100 : 170, justifyContent: 'center' }}>
        {q.promptKind === 'audio'
          ? <Btn kind="line" icon={Volume2} label="Play again" onPress={() => speak(q.speak ?? '')} />
          : <Text accessibilityRole="header" style={{ fontFamily: q.promptKind === 'glyph' || q.promptKind === 'word' || q.promptKind === 'sentence' ? SERIF : undefined, fontSize: q.promptKind === 'glyph' ? 110 : q.promptKind === 'word' ? (q.prompt.length > 4 ? 44 : 64) : q.promptKind === 'sentence' ? 30 : q.chunks ? 26 : q.prompt.length > 14 ? 28 : 44, fontWeight: q.promptKind === 'romaji' || q.promptKind === 'meaning' ? '700' : '400', color: T.ink, textAlign: 'center', includeFontPadding: false }}>{q.prompt}</Text>}
        {q.promptKind === 'sentence' && q.sub ? <Text style={{ fontSize: 16, color: T.sub, textAlign: 'center' }}>{q.sub}</Text> : null}
        <Text style={{ fontSize: 14, color: T.sub }}>{q.chunks ? 'Tap the pieces in order' : q.skill === 'typing' ? (q.kind === 'kana' ? 'Type the reading in romaji' : 'Type the reading in romaji or kana') : q.promptKind === 'audio' ? 'Listen, then choose' : q.promptKind === 'sentence' ? 'Pick the missing piece' : q.skill === 'reading' ? 'Choose the kana' : 'Choose the answer'}</Text>
      </View>
      {failed && q.promptKind === 'audio' ? <Note icon={WifiOff}>Audio is not available on this device. Skip this one.</Note> : null}
      {q.chunks && q.bank ? (
        <View style={{ gap: 14 }}>
          <View style={{ minHeight: 68, flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 12, borderRadius: 22, backgroundColor: T.fill, alignItems: 'center' }}>
            {used.length === 0 ? <Text style={{ fontSize: 15, color: T.sub }}>Your sentence appears here</Text> : null}
            {used.map((bi, i) => (
              <Pressable key={i} accessibilityRole="button" accessibilityLabel={'Remove ' + (q.bank as string[])[bi]} disabled={phase !== 'ask'} onPress={() => setUsed(used.filter((_, j) => j !== i))} style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: T.card, justifyContent: 'center' }}>
                <Text style={{ fontFamily: SERIF, fontSize: 22, color: T.ink }}>{(q.bank as string[])[bi]}</Text>
              </Pressable>
            ))}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {q.bank.map((c, bi) => (
              <Pressable key={bi} accessibilityRole="button" accessibilityLabel={c} disabled={phase !== 'ask' || used.includes(bi)} onPress={() => { buzz('tap'); setUsed([...used, bi]) }} style={{ minHeight: 48, paddingHorizontal: 16, borderRadius: 24, backgroundColor: T.card, justifyContent: 'center', opacity: used.includes(bi) ? 0.3 : 1 }}>
                <Text style={{ fontFamily: SERIF, fontSize: 24, color: T.ink }}>{c}</Text>
              </Pressable>
            ))}
          </View>
          {phase === 'ask' ? <Btn label="Check" disabled={used.length !== q.bank.length} onPress={() => submit(used.map((bi) => (q.bank as string[])[bi]).join(''))} /> : null}
        </View>
      ) : q.choices ? (
        <View style={{ gap: 10 }}>
          {q.choices.map((c) => {
            let s: 'idle' | 'right' | 'wrong' | 'dim' = 'idle'
            if (phase === 'feedback') s = c === q.answer ? 'right' : c === picked ? 'wrong' : 'dim'
            return <Choice key={c} label={c} state={s} disabled={phase !== 'ask'} onPress={() => submit(c)} />
          })}
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          <TextInput accessibilityLabel="Your answer" value={typed} onChangeText={setTyped} editable={phase === 'ask'} autoFocus autoCapitalize="none" autoCorrect={false} returnKeyType="done" onSubmitEditing={() => typed.trim() && submit(typed)}
            placeholder="romaji" placeholderTextColor={T.sub} style={{ minHeight: 62, borderRadius: 22, paddingHorizontal: 18, fontSize: 26, color: T.ink, backgroundColor: T.card, ...LIFT(T) }} />
          {phase === 'ask' ? <Btn label="Check" disabled={!typed.trim()} onPress={() => submit(typed)} /> : null}
        </View>
      )}
      {q.promptKind === 'audio' && phase === 'ask' ? <Btn kind="quiet" label="Can't hear it? Skip" onPress={() => advance(log)} /> : null}
      {phase === 'feedback' && last ? (
        <View style={{ gap: 12, paddingTop: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <Stamp ok={last.ok} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 20, fontWeight: '700', color: last.ok ? T.mossText : T.sealText }}>{last.ok ? 'Correct' : last.ans ? 'Not yet' : 'Time is up'}</Text>
              {!last.ok ? <Text style={{ fontSize: 16, color: T.ink, marginTop: 2 }}>Answer: {q.answer}</Text> : null}
              {!last.ok && last.ans ? <Text style={{ fontSize: 14, color: T.sub }}>You chose {last.ans}</Text> : null}
              {q.kind === 'kana' ? <Text style={{ fontSize: 14, color: T.sub }}>{q.item} is read {KANA_MAP.get(q.item)?.r}</Text> : null}
              {q.kind === 'sentence' && q.sub ? <Text style={{ fontSize: 14, color: T.sub }}>{q.sub}</Text> : null}
            </View>
          </View>
          <Btn kind="seal" label={dead ? 'See results' : idx + 1 >= questions.length && !cfg.total && !cfg.lives ? 'See results' : 'Next'} onPress={() => advance(log)} />
        </View>
      ) : null}
    </Screen>
  )
}

// Engine wrapper
export function ArkzenScreen_Kakitori_Quiz() {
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
        <QuizScreen />
      </ScrollView>
      </BareLayout>
    </SafeAreaView>
  )
}

export default ArkzenScreen_Kakitori_Quiz

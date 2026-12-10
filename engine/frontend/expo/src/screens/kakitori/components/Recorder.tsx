// ============================================================
// ARKZEN GENERATED NATIVE COMPONENT — Recorder [Expo]
// Source: @arkzen:native:components (kakitori)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T17:46:15.958Z
// ============================================================

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '../../../../arkzen/core/stores/authStore'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioPlayer, useAudioRecorder } from 'expo-audio'
import * as Clipboard from 'expo-clipboard'
import * as Haptics from 'expo-haptics'
import * as Notifications from 'expo-notifications'
import { usePathname, useRouter } from 'expo-router'
import * as Speech from 'expo-speech'
import { ArrowLeft, Bell, Book, Brain, Check, ChevronRight, Cloud, Copy, Eye, Flame, GraduationCap, Home, Mic, Pencil, Play, Plus, RotateCcw, Search, Settings, Square, Star, Target, Timer, Trash2, TrendingUp, Trophy, Undo2, Volume2, WifiOff, X, Zap } from 'lucide-react-native'
import { AccessibilityInfo, ActivityIndicator, Alert, Animated, BackHandler, KeyboardAvoidingView, PanResponder, Platform, Pressable, ScrollView, Text, TextInput, TouchableOpacity, View, useColorScheme } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle, Path, Text as SvgText } from 'react-native-svg'
import { useStudy, useTheme } from './hooks'
import { Btn } from './Btn'
import { Note } from './Note'

// Record yourself and play it back. The recording stays on this phone only.
export const Recorder = ({ item }: { item: string }) => {
  const T = useTheme()
  const uri = useStudy((s) => s.recordings[item])
  const setRecording = useStudy((s) => s.setRecording)
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY)
  const player = useAudioPlayer(uri ? { uri } : null)
  const [state, setState] = useState<'idle' | 'recording' | 'denied' | 'error'>('idle')
  const timer = useRef<any>(null)
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])
  const stop = async () => {
    if (timer.current) clearTimeout(timer.current)
    try {
      await recorder.stop()
      if (recorder.uri) setRecording(item, recorder.uri)
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true })
      setState('idle')
    } catch { setState('error') }
  }
  const start = async () => {
    try {
      const perm = await requestRecordingPermissionsAsync()
      if (!perm.granted) { setState('denied'); return }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true })
      await recorder.prepareToRecordAsync()
      recorder.record()
      setState('recording')
      timer.current = setTimeout(stop, 6000)
    } catch { setState('error') }
  }
  const play = async () => {
    try { await player.seekTo(0); player.play() } catch { setState('error') }
  }
  return (
    <View style={{ gap: 10 }}>
      {state === 'denied' ? <Note tone="warn" icon={Mic}>The microphone is off for this app. Allow it in your phone's settings, then try again.</Note> : null}
      {state === 'error' ? <Note tone="warn" icon={Mic}>Recording or playback did not work on this device. Your earlier take, if any, is untouched.</Note> : null}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}>
          {state === 'recording'
            ? <Btn kind="seal" icon={Square} label="Stop" onPress={stop} />
            : <Btn kind="line" icon={Mic} label={uri ? 'Record again' : 'Record yourself'} onPress={start} />}
        </View>
        {uri && state !== 'recording' ? <View style={{ flex: 1 }}><Btn kind="line" icon={Play} label="Play yours" onPress={play} /></View> : null}
      </View>
      {state === 'recording' ? <Text style={{ fontSize: 14, color: T.sub }}>Recording, up to 6 seconds.</Text> : null}
    </View>
  )
}

// Freehand writing surface. A ruled square, an optional faint guide to trace, and finger strokes.

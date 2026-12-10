// ============================================================
// ARKZEN GENERATED NATIVE COMPONENT — StrokeAnim [Expo]
// Source: @arkzen:native:components (kakitori)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:56:32.254Z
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
import { LIFT, STROKES } from './constants'
import { useReducedMotion, useTheme } from './hooks'
import { Btn } from './Btn'
import { Note } from './Note'

// Stroke order, drawn one stroke at a time from KanjiVG data.
export const StrokeAnim = ({ glyph, size }: { glyph: string; size: number }) => {
  const T = useTheme()
  const reduce = useReducedMotion()
  const chars = Array.from(glyph).filter((c) => !!STROKES[c])
  const per = 28
  const frames = chars.map((c) => STROKES[c].length * per)
  const total = frames.reduce((a, b) => a + b, 0)
  const [t, setT] = useState(0)
  const [run, setRun] = useState(0)
  useEffect(() => {
    if (reduce) { setT(total + 100); return }
    setT(0)
    const id = setInterval(() => setT((x) => (x >= total + 10 ? x : x + 1)), 40)
    return () => clearInterval(id)
  }, [glyph, run, reduce])
  const poly = (pts: number[][], n: number) => pts.slice(0, n).map((p, i) => (i ? 'L' : 'M') + p[0] + ' ' + p[1]).join(' ')
  if (chars.length === 0) return <Note>No stroke data for this character.</Note>
  let off = 0
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'center' }}>
        {chars.map((c, ci) => {
          const local = t - off
          off += frames[ci]
          const strokes = STROKES[c]
          return (
            <View key={ci} accessible accessibilityLabel={'Stroke order of ' + c + ', ' + strokes.length + ' strokes'} style={{ width: size, height: size, borderRadius: 24, backgroundColor: T.card, overflow: 'hidden', ...LIFT(T) }}>
              <Svg width={size} height={size} viewBox="0 0 109 109">
                {strokes.map((st, i) => <Path key={'g' + i} d={poly(st, 20)} stroke={T.line} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fill="none" />)}
                {strokes.map((st, i) => {
                  const n = Math.max(0, Math.min(20, local - i * per + 1))
                  if (n < 2) return null
                  return <Path key={'s' + i} d={poly(st, n)} stroke={n < 20 ? T.sealText : T.ink} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                })}
                {strokes.map((st, i) => (local - i * per + 1 >= 1 ? <SvgText key={'n' + i} x={st[0][0] - 3} y={st[0][1] - 3} fontSize={9} fontWeight="700" fill={T.sealText}>{i + 1}</SvgText> : null))}
              </Svg>
            </View>
          )
        })}
      </View>
      <Btn kind="line" icon={RotateCcw} label="Replay stroke order" onPress={() => setRun(run + 1)} />
    </View>
  )
}

// Record yourself and play it back. The recording stays on this phone only.

// ============================================================
// ARKZEN GENERATED NATIVE COMPONENT — WriteCanvas [Expo]
// Source: @arkzen:native:components (kakitori)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T17:46:15.960Z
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
import { LIFT, SERIF } from './constants'
import { useTheme } from './hooks'

// Freehand writing surface. A ruled square, an optional faint guide to trace, and finger strokes.
export const WriteCanvas = ({ size, guide, answer, reveal, strokes, onChange, onDrawing }: { size: number; guide: string | null; answer: string; reveal: boolean; strokes: number[][][]; onChange: (s: number[][][]) => void; onDrawing: (d: boolean) => void }) => {
  const T = useTheme()
  const cur = useRef(strokes)
  cur.current = strokes
  const cb = useRef({ onChange, onDrawing })
  cb.current = { onChange, onDrawing }
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => {
      cb.current.onDrawing(true)
      const next = [...cur.current, [[e.nativeEvent.locationX, e.nativeEvent.locationY]]]
      cur.current = next
      cb.current.onChange(next)
    },
    onPanResponderMove: (e) => {
      const list = cur.current.slice()
      const last = list[list.length - 1]
      if (!last) return
      list[list.length - 1] = [...last, [e.nativeEvent.locationX, e.nativeEvent.locationY]]
      cur.current = list
      cb.current.onChange(list)
    },
    onPanResponderRelease: () => cb.current.onDrawing(false),
    onPanResponderTerminate: () => cb.current.onDrawing(false),
  })).current
  const d = (pts: number[][]) => (pts.length === 1 ? 'M' + pts[0][0] + ' ' + pts[0][1] + ' L' + (pts[0][0] + 0.1) + ' ' + pts[0][1] : 'M' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L'))
  const glyphStyle = { position: 'absolute' as const, width: size, height: size, textAlign: 'center' as const, fontFamily: SERIF, fontSize: size * 0.72, lineHeight: size, includeFontPadding: false }
  return (
    <View accessible accessibilityLabel="Writing area. Draw the character with your finger." {...pan.panHandlers}
      style={{ width: size, height: size, borderRadius: 28, overflow: 'hidden', backgroundColor: T.card, ...LIFT(T) }}>
      <View pointerEvents="none" style={{ position: 'absolute', left: size / 2 - 0.5, top: 0, width: 1, height: size, backgroundColor: T.line }} />
      <View pointerEvents="none" style={{ position: 'absolute', top: size / 2 - 0.5, left: 0, height: 1, width: size, backgroundColor: T.line }} />
      {guide ? <Text pointerEvents="none" style={{ ...glyphStyle, color: T.ink, opacity: 0.14 }}>{guide}</Text> : null}
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0 }}>
        <Svg width={size} height={size}>
          {strokes.map((s, i) => <Path key={i} d={d(s)} stroke={T.ink} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none" />)}
        </Svg>
      </View>
      {reveal ? <Text pointerEvents="none" style={{ ...glyphStyle, color: T.seal, opacity: 0.55 }}>{answer}</Text> : null}
    </View>
  )
}

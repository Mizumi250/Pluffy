// ============================================================
// ARKZEN GENERATED NATIVE COMPONENT — DotWord [Expo]
// Source: @arkzen:native:components (kakitori)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:56:32.200Z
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
import { DOT_FONT } from './constants'
import { useTheme } from './hooks'

export const DotWord = ({ text, pitch, color }: { text: string; pitch?: number; color?: string }) => {
  const T = useTheme()
  const d = pitch ?? 5
  const letters = Array.from(text.toUpperCase()).filter((c) => !!DOT_FONT[c])
  const w = letters.length * 7 * d
  const dots: React.ReactNode[] = []
  letters.forEach((c, li) => {
    DOT_FONT[c].forEach((row, y) => {
      Array.from(row).forEach((v, x) => {
        if (v === '1') dots.push(<Circle key={li + '-' + x + '-' + y} cx={(li * 7 + x) * d + d / 2} cy={y * d + d / 2} r={d * 0.34} fill={color ?? T.ink} />)
      })
    })
  })
  return <Svg accessible accessibilityLabel={text} width={w} height={7 * d}>{dots}</Svg>
}

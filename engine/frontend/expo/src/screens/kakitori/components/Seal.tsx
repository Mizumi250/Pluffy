// ============================================================
// ARKZEN GENERATED NATIVE COMPONENT — Seal [Expo]
// Source: @arkzen:native:components (kakitori)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T17:46:15.917Z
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
import { SERIF } from './constants'
import { useTheme } from './hooks'

export const Seal = ({ ch, size, tone, label }: { ch: string; size?: number; tone?: 'red' | 'ink'; label?: string }) => {
  const T = useTheme()
  const s = size ?? 56
  const filled = (tone ?? 'red') === 'red'
  return (
    <View accessible={!!label} accessibilityLabel={label} style={{ width: s, height: s, borderRadius: s / 2, backgroundColor: filled ? T.seal : 'transparent', borderWidth: filled ? 0 : 2, borderColor: T.ink, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: SERIF, fontSize: s * 0.42, fontWeight: '700', color: filled ? T.onSeal : T.ink, includeFontPadding: false }}>{ch}</Text>
    </View>
  )
}

// The sun stamp lands once per answer. With reduced motion it simply appears.

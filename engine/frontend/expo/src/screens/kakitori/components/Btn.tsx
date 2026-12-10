// ============================================================
// ARKZEN GENERATED NATIVE COMPONENT — Btn [Expo]
// Source: @arkzen:native:components (kakitori)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:56:32.203Z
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
import { useTheme } from './hooks'

export const Btn = ({ label, onPress, kind, disabled, icon, a11y }: { label: string; onPress: () => void; kind?: 'ink' | 'seal' | 'line' | 'quiet' | 'danger'; disabled?: boolean; icon?: any; a11y?: string }) => {
  const T = useTheme()
  const k = kind ?? 'ink'
  const bg = k === 'ink' ? T.ink : k === 'seal' ? T.sealText : 'transparent'
  const fg = k === 'ink' ? T.onInk : k === 'seal' ? (T.dark ? '#1D1418' : '#FFF9F6') : k === 'danger' ? T.sealText : T.ink
  const border = k === 'line' ? T.ink : k === 'danger' ? T.sealText : 'transparent'
  const Icon = icon
  return (
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={a11y ?? label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} activeOpacity={0.8}
      style={{ minHeight: 52, borderRadius: 26, paddingHorizontal: 22, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, backgroundColor: bg, borderWidth: 1.5, borderColor: border, opacity: disabled ? 0.4 : 1 }}>
      {Icon ? <Icon size={18} color={fg} strokeWidth={2} /> : null}
      <Text style={{ fontSize: 16, fontWeight: '600', color: fg }}>{label}</Text>
    </TouchableOpacity>
  )
}

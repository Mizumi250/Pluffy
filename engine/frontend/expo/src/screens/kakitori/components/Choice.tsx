// ============================================================
// ARKZEN GENERATED NATIVE COMPONENT — Choice [Expo]
// Source: @arkzen:native:components (kakitori)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:56:32.228Z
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
import { KANA_RE, LIFT, SERIF } from './constants'
import { useTheme } from './hooks'

export const Choice = ({ label, onPress, state, disabled }: { label: string; onPress: () => void; state?: 'idle' | 'right' | 'wrong' | 'dim'; disabled?: boolean }) => {
  const T = useTheme()
  const st = state ?? 'idle'
  const kana = KANA_RE.test(label)
  const border = st === 'right' ? T.mossText : st === 'wrong' ? T.sealText : 'transparent'
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label + (st === 'right' ? ', correct answer' : st === 'wrong' ? ', your answer, not correct' : '')} disabled={disabled} onPress={onPress}
      style={{ minHeight: 62, borderRadius: 24, borderWidth: 3, borderColor: border, backgroundColor: T.card, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', opacity: st === 'dim' ? 0.55 : 1, ...LIFT(T) }}>
      <Text style={{ fontSize: kana && label.length <= 3 ? 32 : kana ? 22 : 19, fontFamily: kana ? SERIF : undefined, fontWeight: kana ? '500' : '600', color: T.ink, flexShrink: 1 }}>{label}</Text>
      {st === 'right' ? <Check size={24} color={T.mossText} strokeWidth={3} /> : st === 'wrong' ? <X size={24} color={T.sealText} strokeWidth={3} /> : null}
    </Pressable>
  )
}

// ============================================================
// ARKZEN GENERATED NATIVE COMPONENT — Row [Expo]
// Source: @arkzen:native:components (kakitori)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:56:32.211Z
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
import { LIFT } from './constants'
import { useTheme } from './hooks'

export const Row = ({ title, sub, onPress, right, lead }: { title: string; sub?: string; onPress?: () => void; right?: React.ReactNode; lead?: React.ReactNode }) => {
  const T = useTheme()
  const inner = (
    <View style={{ minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, paddingHorizontal: 18 }}>
      {lead}
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 16, fontWeight: '600', color: T.ink }}>{title}</Text>
        {sub ? <Text style={{ fontSize: 14, color: T.sub, marginTop: 2, lineHeight: 20 }}>{sub}</Text> : null}
      </View>
      {right ?? (onPress ? <ChevronRight size={20} color={T.sub} /> : null)}
    </View>
  )
  const box = { backgroundColor: T.card, borderRadius: 24, ...LIFT(T) }
  return onPress
    ? <Pressable accessibilityRole="button" accessibilityLabel={title + (sub ? '. ' + sub : '')} onPress={onPress} style={box}>{inner}</Pressable>
    : <View style={box}>{inner}</View>
}

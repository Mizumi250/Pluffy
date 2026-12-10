// ============================================================
// ARKZEN GENERATED NATIVE COMPONENT — CountBar [Expo]
// Source: @arkzen:native:components (kakitori)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:33:08.742Z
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
import { fmtTime } from './utils'

// Clock bar for any timed task. The bar turns solid ink in the last three seconds so it never relies on colour alone.
export const CountBar = ({ left, total, label }: { left: number; total: number; label?: string }) => {
  const T = useTheme()
  const pct = total > 0 ? (left / total) * 100 : 0
  const low = left <= 3
  return (
    <View accessible accessibilityLabel={(label ?? 'Time left') + ' ' + Math.ceil(left) + ' seconds'} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ flex: 1, height: 12, borderRadius: 6, backgroundColor: T.fill, overflow: 'hidden' }}>
        <View style={{ width: pct + '%', height: '100%', borderRadius: 6, backgroundColor: low ? T.ink : T.seal }} />
      </View>
      <Text style={{ minWidth: 44, textAlign: 'right', fontSize: 15, fontWeight: '700', color: low ? T.sealText : T.ink }}>{total >= 60 ? fmtTime(left) : Math.ceil(left) + ' s'}</Text>
    </View>
  )
}

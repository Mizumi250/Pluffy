// ============================================================
// ARKZEN GENERATED NATIVE COMPONENT — StarBtn [Expo]
// Source: @arkzen:native:components (kakitori)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T17:46:15.941Z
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

export const StarBtn = ({ item }: { item: string }) => {
  const T = useTheme()
  const on = useStudy((s) => !!s.stars[item])
  const toggle = useStudy((s) => s.toggleStar)
  return (
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={on ? 'Remove star' : 'Star for later'} accessibilityState={{ selected: on }} onPress={() => toggle(item)} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
      <Star size={24} color={on ? T.sealText : T.ink} fill={on ? T.seal : 'none'} strokeWidth={1.8} />
    </TouchableOpacity>
  )
}

// Clock bar for any timed task. The bar turns solid ink in the last three seconds so it never relies on colour alone.

// ============================================================
// ARKZEN GENERATED NATIVE COMPONENT — Stamp [Expo]
// Source: @arkzen:native:components (kakitori)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T17:46:15.919Z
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
import { useReducedMotion } from './hooks'
import { Seal } from './Seal'

// The sun stamp lands once per answer. With reduced motion it simply appears.
export const Stamp = ({ ok }: { ok: boolean }) => {
  const reduce = useReducedMotion()
  const sc = useRef(new Animated.Value(1.5)).current
  const op = useRef(new Animated.Value(0)).current
  useEffect(() => {
    if (reduce) { sc.setValue(1); op.setValue(1); return }
    Animated.parallel([
      Animated.timing(sc, { toValue: 1, duration: 160, useNativeDriver: true }),
      Animated.timing(op, { toValue: 1, duration: 160, useNativeDriver: true }),
    ]).start()
  }, [reduce])
  return (
    <Animated.View style={{ opacity: op, transform: [{ scale: sc }] }}>
      <Seal ch={ok ? '合' : '再'} tone={ok ? 'red' : 'ink'} size={68} label={ok ? 'Correct' : 'Not yet'} />
    </Animated.View>
  )
}

// Dot matrix wordmark, drawn from a 5 by 7 grid.

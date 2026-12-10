// ============================================================
// ARKZEN GENERATED NATIVE UTILITIES — kakitori [Expo]
// Source: @arkzen:native:components (kakitori)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:56:32.181Z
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

export const fmtTime = (sec: number) => {
  const s = Math.max(0, Math.ceil(sec))
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
}

// Daily reminders. mode is '' (off), 'HH:MM', or 'nag' for four a day.

// Daily reminders. mode is '' (off), 'HH:MM', or 'nag' for four a day.
export const scheduleReminders = async (mode: string) => {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync()
    if (!mode) return 'Reminders are off.'
    const perm = await Notifications.requestPermissionsAsync()
    if (!perm.granted) return 'Notifications are off for this app. Allow them in your phone settings.'
    const times = mode === 'nag' ? ['08:00', '12:30', '18:00', '21:00'] : [mode]
    const lines = ['Your reviews are waiting. Five minutes now saves an hour later.', 'Quick sprint? The clock is yours.', 'Do not break the chain. Open Kakitori.', 'Last call for today. One sprint before bed.']
    for (let i = 0; i < times.length; i++) {
      const p = times[i].split(':').map(Number)
      await Notifications.scheduleNotificationAsync({ content: { title: 'Kakitori', body: lines[i % lines.length] }, trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: p[0], minute: p[1] } as any })
    }
    return 'Reminders set for ' + times.join(', ') + '.'
  } catch {
    return 'Could not set reminders on this device.'
  }
}


// ─── Interface pieces (soft pink desk: blush, cream cards, a rose sun) ───

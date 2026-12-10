// ============================================================
// ARKZEN GENERATED NATIVE COMPONENT — StoreAlerts [Expo]
// Source: @arkzen:native:components (kakitori)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:56:32.241Z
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
import { Btn } from './Btn'
import { Note } from './Note'

export const StoreAlerts = () => {
  const T = useTheme()
  const { readFailed, saveError, startFresh } = useStudy()
  if (!readFailed && !saveError) return null
  return (
    <View style={{ gap: 10 }}>
      {readFailed ? (
        <Note tone="warn" icon={WifiOff}>
          <Text style={{ fontSize: 14, lineHeight: 21, color: T.ink }}>Your saved study data could not be read, so nothing will be saved until you decide. Close and reopen the app to try again, or start with an empty desk.</Text>
          <Btn kind="line" label="Start fresh" onPress={() => Alert.alert('Start fresh?', 'The unreadable saved copy will be replaced by new progress.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Start fresh', style: 'destructive', onPress: startFresh }])} />
        </Note>
      ) : null}
      {saveError ? <Note tone="warn" icon={WifiOff}>The last change could not be saved to this phone. Storage may be full. Copy a backup from Settings.</Note> : null}
    </View>
  )
}

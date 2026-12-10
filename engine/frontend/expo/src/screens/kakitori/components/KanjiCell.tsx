// ============================================================
// ARKZEN GENERATED NATIVE COMPONENT — KanjiCell [Expo]
// Source: @arkzen:native:components (kakitori)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T17:46:15.939Z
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
import { LIFT, SERIF } from './constants'
import { useTheme } from './hooks'
import type { KanjiItem } from './types'

export const KanjiCell = ({ item, level, onPress }: { item: KanjiItem; level: number; onPress: () => void }) => {
  const T = useTheme()
  const names = ['not started', 'seen', 'getting there', 'solid']
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={item.g + ', ' + item.meaning + ', ' + names[level]} onPress={onPress}
      style={{ width: '22%', minHeight: 84, borderRadius: 20, backgroundColor: T.card, alignItems: 'center', justifyContent: 'center', paddingVertical: 6, gap: 2, ...LIFT(T) }}>
      <Text style={{ fontFamily: SERIF, fontSize: 34, color: T.ink, includeFontPadding: false }}>{item.g}</Text>
      <Text numberOfLines={1} style={{ fontSize: 11, color: T.sub, paddingHorizontal: 4 }}>{item.meaning.split(',')[0]}</Text>
      <View style={{ flexDirection: 'row', gap: 3 }}>
        {[1, 2, 3].map((n) => <View key={n} style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: n <= level ? T.seal : T.line }} />)}
      </View>
    </Pressable>
  )
}

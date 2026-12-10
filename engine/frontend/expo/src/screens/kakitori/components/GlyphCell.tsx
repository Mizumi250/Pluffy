// ============================================================
// ARKZEN GENERATED NATIVE COMPONENT — GlyphCell [Expo]
// Source: @arkzen:native:components (kakitori)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:56:32.230Z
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
import type { KanaItem } from './types'

export const GlyphCell = ({ item, level, showRomaji, onPress }: { item: KanaItem; level: number; showRomaji: boolean; onPress: () => void }) => {
  const T = useTheme()
  const names = ['not started', 'seen', 'getting there', 'solid']
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={item.g + ', ' + item.r + ', ' + names[level]} onPress={onPress}
      style={{ width: '18%', minHeight: 76, borderRadius: 20, backgroundColor: T.card, alignItems: 'center', justifyContent: 'center', paddingVertical: 6, gap: 2, ...LIFT(T) }}>
      <Text style={{ fontFamily: SERIF, fontSize: item.kind === 'youon' ? 24 : 30, color: T.ink, includeFontPadding: false }}>{item.g}</Text>
      {showRomaji ? <Text style={{ fontSize: 12, color: T.sub }}>{item.r}</Text> : null}
      <View style={{ flexDirection: 'row', gap: 3 }}>
        {[1, 2, 3].map((n) => <View key={n} style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: n <= level ? T.seal : T.line }} />)}
      </View>
    </Pressable>
  )
}

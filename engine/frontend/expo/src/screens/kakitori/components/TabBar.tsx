// ============================================================
// ARKZEN GENERATED NATIVE COMPONENT — TabBar [Expo]
// Source: @arkzen:native:components (kakitori)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:33:08.754Z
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
import { LIFT, TABS, TAB_OF } from './constants'
import { useNav, useTheme } from './hooks'

export const TabBar = () => {
  const T = useTheme()
  const insets = useSafeAreaInsets()
  const nav = useNav()
  const path = usePathname() ?? ''
  const seg = path.split('/').filter(Boolean).pop() ?? ''
  const active = TAB_OF[seg] ?? (seg === 'kakitori' || seg === '' ? 'index' : '')
  return (
    <View style={{ paddingHorizontal: 14, paddingBottom: Math.max(insets.bottom, 10), paddingTop: 6 }}>
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: T.card, borderRadius: 32, paddingVertical: 8, paddingHorizontal: 6, ...LIFT(T) }}>
        {TABS.map((t) => {
          const on = active === t.key
          const Icon = t.Icon
          return (
            <Pressable key={t.key} accessibilityRole="tab" accessibilityLabel={t.label} accessibilityState={{ selected: on }} onPress={() => nav.replace(t.key === 'index' ? '' : t.key)} style={{ flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 3 }}>
              <View style={{ width: 46, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? T.seal : 'transparent' }}>
                <Icon size={20} color={on ? T.onSeal : T.sub} strokeWidth={on ? 2.4 : 1.7} />
              </View>
              <Text style={{ fontSize: 11, fontWeight: on ? '700' : '500', color: on ? T.ink : T.sub }}>{t.label}</Text>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

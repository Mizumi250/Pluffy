// ============================================================
// ARKZEN GENERATED NATIVE COMPONENT — Screen [Expo]
// Source: @arkzen:native:components (kakitori)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:56:32.246Z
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
import { useNav, useTheme } from './hooks'
import { IconBtn } from './IconBtn'

export const Screen = ({ title, subtitle, back, right, tabs, scroll, scrollEnabled, children }: { title: string; subtitle?: string; back?: boolean; right?: React.ReactNode; tabs?: boolean; scroll?: boolean; scrollEnabled?: boolean; children?: React.ReactNode }) => {
  const T = useTheme()
  const insets = useSafeAreaInsets()
  const nav = useNav()
  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <View pointerEvents="none" style={{ position: 'absolute', top: -90, left: -70, width: 260, height: 260, borderRadius: 130, backgroundColor: T.seal, opacity: T.dark ? 0.12 : 0.22 }} />
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: back ? 8 : 22, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        {back ? <IconBtn icon={ArrowLeft} label="Go back" onPress={nav.back} /> : null}
        <View style={{ flex: 1 }}>
          <Text accessibilityRole="header" style={{ fontSize: 28, fontWeight: '700', color: T.ink, letterSpacing: -0.3 }}>{title}</Text>
          {subtitle ? <Text style={{ fontSize: 15, color: T.sub, marginTop: 2 }}>{subtitle}</Text> : null}
        </View>
        {right}
      </View>
      {scroll === false
        ? <View style={{ flex: 1, paddingHorizontal: 22, paddingTop: 8, paddingBottom: tabs === false ? 16 : 96 + insets.bottom, gap: 16 }}>{children}</View>
        : <ScrollView scrollEnabled={scrollEnabled !== false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 22, paddingTop: 14, paddingBottom: tabs === false ? 36 : 96 + insets.bottom, gap: 26 }}>{children}</ScrollView>}
      {tabs === false ? <View style={{ height: Math.max(insets.bottom, 8) }} /> : null}
    </View>
  )
}

// A big calligraphy card with a rose sun behind the glyph.

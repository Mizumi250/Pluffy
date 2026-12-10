// ============================================================
// ARKZEN GENERATED NATIVE COMPONENT — Note [Expo]
// Source: @arkzen:native:components (kakitori)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:33:08.720Z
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

export const Note = ({ children, icon, tone }: { children?: React.ReactNode; icon?: any; tone?: 'plain' | 'warn' }) => {
  const T = useTheme()
  const Icon = icon
  const warn = tone === 'warn'
  return (
    <View accessibilityRole={warn ? 'alert' : undefined} style={{ flexDirection: 'row', gap: 10, padding: 14, borderRadius: 20, borderWidth: warn ? 1.5 : 0, borderColor: T.sealText, backgroundColor: T.fill }}>
      {Icon ? <Icon size={20} color={warn ? T.sealText : T.sub} /> : null}
      <View style={{ flex: 1, gap: 8 }}>{typeof children === 'string' ? <Text style={{ fontSize: 14, lineHeight: 21, color: T.ink }}>{children}</Text> : children}</View>
    </View>
  )
}

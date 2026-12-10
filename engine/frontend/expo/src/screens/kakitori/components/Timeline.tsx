// ============================================================
// ARKZEN GENERATED NATIVE COMPONENT — Timeline [Expo]
// Source: @arkzen:native:components (kakitori)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:33:08.768Z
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

// Vertical timeline with sun dots, used for the facts about a character.
export const Timeline = ({ items }: { items: { title: string; body: string }[] }) => {
  const T = useTheme()
  return (
    <View>
      {items.map((it, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 14 }}>
          <View style={{ alignItems: 'center', width: 14 }}>
            <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: T.seal, marginTop: 4 }} />
            {i < items.length - 1 ? <View style={{ flex: 1, width: 2, backgroundColor: T.seal, opacity: 0.35, marginTop: 4 }} /> : null}
          </View>
          <View style={{ flex: 1, paddingBottom: 20 }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: T.ink }}>{it.title}</Text>
            <Text style={{ fontSize: 15, lineHeight: 23, color: T.sub, marginTop: 2 }}>{it.body}</Text>
          </View>
        </View>
      ))}
    </View>
  )
}

// A row of neighbours with the current one circled, like a dial.

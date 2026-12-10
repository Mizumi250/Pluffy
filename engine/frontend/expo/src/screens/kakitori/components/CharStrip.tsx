// ============================================================
// ARKZEN GENERATED NATIVE COMPONENT — CharStrip [Expo]
// Source: @arkzen:native:components (kakitori)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:56:32.252Z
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
import { SERIF } from './constants'
import { useTheme } from './hooks'

// A row of neighbours with the current one circled, like a dial.
export const CharStrip = ({ items, current, onPick }: { items: string[]; current: string; onPick: (g: string) => void }) => {
  const T = useTheme()
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 4, paddingHorizontal: 4 }}>
      {items.map((g) => {
        const on = g === current
        return (
          <Pressable key={g} accessibilityRole="button" accessibilityLabel={g} accessibilityState={{ selected: on }} onPress={() => onPick(g)} style={{ alignItems: 'center', gap: 4 }}>
            <View style={{ width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? T.card : 'transparent', borderWidth: on ? 2 : 0, borderColor: T.seal }}>
              <Text style={{ fontFamily: SERIF, fontSize: on ? 28 : 22, color: on ? T.ink : T.sub, includeFontPadding: false }}>{g}</Text>
            </View>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: on ? T.seal : 'transparent' }} />
          </Pressable>
        )
      })}
    </ScrollView>
  )
}

// Stroke order, drawn one stroke at a time from KanjiVG data.

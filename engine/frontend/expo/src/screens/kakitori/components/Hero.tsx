// ============================================================
// ARKZEN GENERATED NATIVE COMPONENT — Hero [Expo]
// Source: @arkzen:native:components (kakitori)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:33:08.761Z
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

// A big calligraphy card with a rose sun behind the glyph.
export const Hero = ({ glyph, tag, counter, caption }: { glyph: string; tag?: string; counter?: string; caption?: string }) => {
  const T = useTheme()
  const long = Array.from(glyph).length > 1
  return (
    <View style={{ borderRadius: 36, backgroundColor: T.card, minHeight: 300, padding: 20, overflow: 'hidden', ...LIFT(T) }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ fontSize: 13, color: T.sub }}>{counter ?? ''}</Text>
        <Text style={{ fontSize: 13, color: T.sub }}>{caption ?? ''}</Text>
      </View>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 220 }}>
        <View style={{ position: 'absolute', width: 168, height: 168, borderRadius: 84, backgroundColor: T.seal, opacity: 0.85, left: '50%', marginLeft: -64, top: 4 }} />
        <Text style={{ fontFamily: SERIF, fontSize: long ? 96 : 150, color: T.ink, includeFontPadding: false }}>{glyph}</Text>
        {tag ? <Text style={{ position: 'absolute', top: 6, left: 6, fontSize: 18, fontWeight: '700', color: T.ink }}>{tag}</Text> : null}
      </View>
    </View>
  )
}

// Vertical timeline with sun dots, used for the facts about a character.

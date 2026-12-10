// ============================================================
// ARKZEN GENERATED NATIVE COMPONENT — Field [Expo]
// Source: @arkzen:native:components (kakitori)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T17:46:15.930Z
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
import { LIFT } from './constants'
import { useTheme } from './hooks'

export const Field = ({ label, value, onChangeText, placeholder, multiline, keyboard, secure, error, hint, autoCap }: { label: string; value: string; onChangeText: (t: string) => void; placeholder?: string; multiline?: boolean; keyboard?: any; secure?: boolean; error?: string | null; hint?: string; autoCap?: any }) => {
  const T = useTheme()
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontSize: 14, fontWeight: '600', color: T.ink }}>{label}</Text>
      <TextInput accessibilityLabel={label} value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={T.sub} multiline={multiline} keyboardType={keyboard} secureTextEntry={secure} autoCapitalize={autoCap ?? 'none'} autoCorrect={false}
        style={{ minHeight: multiline ? 110 : 52, borderWidth: error ? 2 : 0, borderColor: T.sealText, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 12, fontSize: 17, color: T.ink, backgroundColor: T.card, textAlignVertical: multiline ? 'top' : 'center', ...LIFT(T) }} />
      {error ? <Text accessibilityRole="alert" style={{ fontSize: 14, color: T.sealText }}>{error}</Text> : hint ? <Text style={{ fontSize: 13, color: T.sub }}>{hint}</Text> : null}
    </View>
  )
}

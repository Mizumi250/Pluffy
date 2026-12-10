// ============================================================
// ARKZEN GENERATED NATIVE HOOKS — kakitori [Expo]
// Source: @arkzen:native:components (kakitori)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:56:32.177Z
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
import { create } from 'zustand'

import { DEFAULT_SETTINGS, LOGIC, PERSIST, STARTER_WORDS, STORE_KEY, THEMES } from './constants'
import type { Review, StudyState, WordItem } from './types'

// ─── Local first store ────────────────────────────────────────
// The phone is the source of truth. It is saved to AsyncStorage after every change.
// Signing in only copies one snapshot to the server (see the sync screen).
export const useStudy = create<StudyState>((set, get) => {
  const pick = (s: StudyState) => ({ v: 1, settings: s.settings, reviews: s.reviews, attempts: s.attempts, sessions: s.sessions, words: s.words, lessons: s.lessons, recordings: s.recordings, notes: s.notes, stars: s.stars, updatedAt: s.updatedAt, syncedAt: s.syncedAt, deviceId: s.deviceId })
  const save = () => {
    if (PERSIST.timer) clearTimeout(PERSIST.timer)
    PERSIST.timer = setTimeout(async () => {
      const s = get()
      // If the saved copy could not be read, writing would replace data that may still exist. Wait for the learner to decide.
      if (s.readFailed) return
      try {
        await AsyncStorage.setItem(STORE_KEY, JSON.stringify(pick(s)))
        if (s.saveError) set({ saveError: false })
      } catch {
        set({ saveError: true })
      }
    }, 250)
  }
  const touch = (patch: Partial<StudyState>) => { set({ ...patch, updatedAt: Date.now() }); save() }
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6)

  return {
    ready: false, loading: false, readFailed: false, saveError: false,
    settings: DEFAULT_SETTINGS, reviews: {}, attempts: [], sessions: [], words: [], lessons: {}, recordings: {}, notes: {}, stars: {}, updatedAt: 0, syncedAt: 0, deviceId: '',

    load: async () => {
      if (get().ready || get().loading) return
      set({ loading: true })
      let readFailed = false
      try {
        const raw = await AsyncStorage.getItem(STORE_KEY)
        if (raw) set({ ...LOGIC.sanitize(JSON.parse(raw)) })
      } catch {
        readFailed = true
      }
      set({ ready: true, loading: false, readFailed, deviceId: get().deviceId || Math.random().toString(36).slice(2, 10) })
      if (!readFailed) save()
    },

    updateSettings: (p) => touch({ settings: { ...get().settings, ...p } }),

    answer: (q, ans, ok, ms) => {
      const s = get()
      const t = Date.now()
      const key = q.skill + ':' + q.item
      const rev = LOGIC.schedule(s.reviews[key], key, q.skill, q.item, ok, t)
      const attempts = [...s.attempts, { t, item: q.item, skill: q.skill, ok, ms, ans, exp: q.answer }].slice(-1500)
      touch({ reviews: { ...s.reviews, [key]: rev }, attempts })
    },

    finishSession: (sess) => {
      const s = get()
      const lessons = { ...s.lessons }
      if (sess.source.startsWith('group:') && !sess.stopped && sess.total > 0) {
        const id = sess.source.slice(6)
        lessons[id] = Math.max(lessons[id] ?? 0, Math.round((sess.correct / sess.total) * 100))
      }
      touch({ sessions: [...s.sessions, sess].slice(-200), lessons })
    },

    addWord: (w) => {
      const id = newId()
      touch({ words: [{ ...w, id, added: Date.now() }, ...get().words] })
      return id
    },
    updateWord: (id, w) => touch({ words: get().words.map((x) => (x.id === id ? { ...x, ...w } : x)) }),
    removeWord: (id) => {
      const s = get()
      const item = 'w:' + id
      const reviews: Record<string, Review> = {}
      for (const k of Object.keys(s.reviews)) if (s.reviews[k].item !== item) reviews[k] = s.reviews[k]
      touch({ words: s.words.filter((x) => x.id !== id), reviews })
    },
    addStarterWords: () => {
      const s = get()
      const have = new Set(s.words.map((w) => w.kana))
      const fresh: WordItem[] = STARTER_WORDS.filter((w) => !have.has(w[1])).map((w) => ({ id: 's-' + w[0], kana: w[1], kanji: w[2], romaji: w[3], meaning: w[4], sentence: w[5], sentenceMeaning: w[6], tags: w[7], difficulty: w[8], notes: '', added: Date.now() }))
      if (fresh.length > 0) touch({ words: [...fresh, ...s.words] })
      return fresh.length
    },

    exportData: () => JSON.stringify({ app: 'kakitori', ...pick(get()), recordings: {} }),
    importData: (json) => {
      try {
        const d = JSON.parse(json)
        if (!d || typeof d !== 'object' || d.app !== 'kakitori') return { ok: false, message: 'This is not a Kakitori backup.' }
        const clean = LOGIC.sanitize(d)
        touch({ ...clean, recordings: get().recordings, settings: { ...clean.settings, onboarded: true }, readFailed: false })
        return { ok: true, message: 'Backup restored. ' + Object.keys(clean.reviews).length + ' review states and ' + clean.words.length + ' words.' }
      } catch {
        return { ok: false, message: 'The pasted text could not be read as a backup.' }
      }
    },
    replaceFromCloud: (json, at) => {
      try {
        const d = JSON.parse(json)
        if (!d || typeof d !== 'object' || d.app !== 'kakitori') return false
        const clean = LOGIC.sanitize(d)
        set({ ...clean, recordings: get().recordings, updatedAt: at, syncedAt: at, deviceId: get().deviceId, readFailed: false })
        save()
        return true
      } catch {
        return false
      }
    },
    markSynced: (at) => { set({ syncedAt: at }); save() },

    resetAll: () => {
      const id = get().deviceId
      set({ settings: { ...DEFAULT_SETTINGS, onboarded: true }, reviews: {}, attempts: [], sessions: [], words: [], lessons: {}, recordings: {}, notes: {}, stars: {}, updatedAt: Date.now(), syncedAt: 0, deviceId: id, readFailed: false })
      save()
    },
    startFresh: () => { set({ readFailed: false }); save() },
    setNote: (item, text) => { const n = { ...get().notes }; if (text.trim()) n[item] = text; else delete n[item]; touch({ notes: n }) },
    toggleStar: (item) => { const s = { ...get().stars }; if (s[item]) delete s[item]; else s[item] = true; touch({ stars: s }) },
    setRecording: (item, uri) => { set({ recordings: { ...get().recordings, [item]: uri } }); save() },
  }
})

export const useTheme = () => {
  const mode = useStudy((s) => s.settings.theme)
  const sys = useColorScheme()
  const dark = mode === 'dark' || (mode === 'system' && sys === 'dark')
  return dark ? THEMES.dark : THEMES.light
}

export const useNav = () => {
  const r = useRouter()
  const to = (p: string) => (p ? '/kakitori/' + p : '/kakitori') as any
  return {
    go: (p: string) => r.push(to(p)),
    replace: (p: string) => r.replace(to(p)),
    back: () => { if (r.canGoBack()) r.back(); else r.replace(to('')) },
  }
}

export const useReducedMotion = () => {
  const [on, setOn] = useState(false)
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setOn).catch(() => setOn(false))
  }, [])
  return on
}

export const useSpeak = () => {
  const [failed, setFailed] = useState(false)
  const slow = useStudy((s) => s.settings.slow)
  const speak = useCallback((text: string) => {
    try { Speech.stop(); Speech.speak(text, { language: 'ja-JP', rate: slow ? 0.55 : 0.9, onError: () => setFailed(true) }); setFailed(false) } catch { setFailed(true) }
  }, [slow])
  return { speak, failed }
}

// Counts down while active and calls onEnd once at zero. Resets whenever key changes.

// Counts down while active and calls onEnd once at zero. Resets whenever key changes.
export const useCountdown = (seconds: number, active: boolean, key: any, onEnd: () => void) => {
  const [left, setLeft] = useState(seconds)
  const end = useRef(onEnd)
  end.current = onEnd
  useEffect(() => {
    setLeft(seconds)
    if (!active || seconds <= 0) return
    const t0 = Date.now()
    const id = setInterval(() => {
      const r = seconds - (Date.now() - t0) / 1000
      if (r <= 0) { clearInterval(id); setLeft(0); end.current() } else setLeft(r)
    }, 200)
    return () => clearInterval(id)
  }, [key, active, seconds])
  return left
}

export const useBuzz = () => {
  const on = useStudy((s) => s.settings.haptics)
  return useCallback((kind: boolean | 'tap') => {
    if (!on) return
    try {
      if (kind === 'tap') Haptics.selectionAsync()
      else Haptics.notificationAsync(kind ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error)
    } catch {}
  }, [on])
}

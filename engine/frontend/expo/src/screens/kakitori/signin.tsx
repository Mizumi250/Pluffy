// ============================================================
// ARKZEN GENERATED SCREEN — kakitori/signin
// ============================================================

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '../../../arkzen/core/stores/authStore'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioPlayer, useAudioRecorder } from 'expo-audio'
import * as Clipboard from 'expo-clipboard'
import * as Haptics from 'expo-haptics'
import * as Notifications from 'expo-notifications'
import { usePathname, useRouter } from 'expo-router'
import * as Speech from 'expo-speech'
import { ArrowLeft, Bell, Book, Brain, Check, ChevronRight, Cloud, Copy, Eye, Flame, GraduationCap, Home, Mic, Pencil, Play, Plus, RotateCcw, Search, Settings, Square, Star, Target, Timer, Trash2, TrendingUp, Trophy, Undo2, Volume2, WifiOff, X, Zap } from 'lucide-react-native'
import { AccessibilityInfo, ActivityIndicator, Alert, Animated, BackHandler, KeyboardAvoidingView, PanResponder, Platform, Pressable, ScrollView, Text, TextInput, TouchableOpacity, View, useColorScheme } from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle, Path, Text as SvgText } from 'react-native-svg'
import { BareLayout } from '../../../arkzen/core/layouts/custom/kakitori-bare'
import { StatusBar as ArkzenStatusBar } from 'expo-status-bar'
import { Bar } from './components/Bar'
import { Btn } from './components/Btn'
import { CharStrip } from './components/CharStrip'
import { Choice } from './components/Choice'
import { CountBar } from './components/CountBar'
import { DotWord } from './components/DotWord'
import { Empty } from './components/Empty'
import { Field } from './components/Field'
import { GlyphCell } from './components/GlyphCell'
import { HeatGrid } from './components/HeatGrid'
import { Hero } from './components/Hero'
import { IconBtn } from './components/IconBtn'
import { KanjiCell } from './components/KanjiCell'
import { Note } from './components/Note'
import { Recorder } from './components/Recorder'
import { Row } from './components/Row'
import { Screen } from './components/Screen'
import { Seal } from './components/Seal'
import { Section } from './components/Section'
import { Segmented } from './components/Segmented'
import { Stamp } from './components/Stamp'
import { StarBtn } from './components/StarBtn'
import { StoreAlerts } from './components/StoreAlerts'
import { StrokeAnim } from './components/StrokeAnim'
import { TabBar } from './components/TabBar'
import { Tile } from './components/Tile'
import { Timeline } from './components/Timeline'
import { WriteCanvas } from './components/WriteCanvas'
import { useNav, useStudy, useTheme } from './components/hooks'

// User screen (from @arkzen:native:page:signin)
const SignInScreen = () => {
  const T = useTheme()
  const nav = useNav()
  const st = useStudy()
  const auth = useAuthStore()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [offline, setOffline] = useState(false)
  const [conflict, setConflict] = useState<{ row: any } | null>(null)
  useEffect(() => { st.load(); auth.fetchMe().catch(() => {}) }, [])

  const submit = async () => {
    setBusy(true); setMsg('')
    try {
      if (mode === 'login') await auth.login(email.trim(), pw)
      else await auth.register(name.trim(), email.trim(), pw, pw)
    } catch (e: any) {
      setMsg(e && e.message ? String(e.message) : 'Could not sign in. Check your details and connection.')
    }
    setBusy(false)
  }
  const mine = async () => {
    const res = await arkzenFetch('/api/kakitori/snapshots')
    const d = await res.json()
    const rows = Array.isArray(d) ? d : (d && d.data) || []
    return rows.find((r: any) => auth.user && r.user_id === auth.user.id) || null
  }
  const upload = async (row: any) => {
    const body = JSON.stringify({ user_id: auth.user ? auth.user.id : 0, device_name: 'Device ' + st.deviceId, payload: st.exportData(), client_updated_at: st.updatedAt || Date.now(), version: 1 })
    const res = row
      ? await arkzenFetch('/api/kakitori/snapshots/' + row.id, { method: 'PUT', body })
      : await arkzenFetch('/api/kakitori/snapshots', { method: 'POST', body })
    if (!res.ok) throw new Error('The server refused the upload.')
    st.markSynced(st.updatedAt || Date.now())
  }
  const download = (row: any) => {
    if (!st.replaceFromCloud(String(row.payload), Number(row.client_updated_at))) throw new Error('The cloud copy could not be read.')
  }
  const sync = async () => {
    setBusy(true); setMsg(''); setOffline(false); setConflict(null)
    try {
      const row = await mine()
      if (!row) { await upload(null); setMsg('Uploaded. Your cloud copy now matches this phone.') }
      else {
        const remoteAt = Number(row.client_updated_at)
        const localChanged = st.updatedAt > st.syncedAt
        const remoteChanged = remoteAt !== st.syncedAt
        if (!localChanged && !remoteChanged) setMsg('Already in sync.')
        else if (localChanged && !remoteChanged) { await upload(row); setMsg('Uploaded this phone.') }
        else if (!localChanged && remoteChanged) { download(row); setMsg('Downloaded the cloud copy.') }
        else setConflict({ row })
      }
    } catch (e: any) {
      setOffline(true); setMsg(e && e.message ? String(e.message) : 'Could not reach the server.')
    }
    setBusy(false)
  }
  const resolve = async (useCloud: boolean) => {
    if (!conflict) return
    setBusy(true)
    try { if (useCloud) download(conflict.row); else await upload(conflict.row); setConflict(null); setMsg(useCloud ? 'Replaced this phone with the cloud copy.' : 'Replaced the cloud copy with this phone.') } catch (e: any) { setOffline(true); setMsg(e && e.message ? String(e.message) : 'Could not finish.') }
    setBusy(false)
  }
  const when = (t: number) => (t ? new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'never')

  if (auth.user) {
    return (
      <Screen title="Sync" subtitle={auth.user.email} back tabs={false}>
        <Note>Your progress lives on this phone. Sync keeps one copy in the cloud so another device can pick it up. Last synced: {when(st.syncedAt)}.</Note>
        {offline ? <Note tone="warn" icon={WifiOff}>You may be offline or the server is unreachable. Nothing is lost. Your progress is safe on this phone.</Note> : null}
        {msg ? <Note>{msg}</Note> : null}
        {conflict ? (
          <Note tone="warn">
            <Text style={{ fontSize: 14, lineHeight: 20, color: T.ink }}>Both this phone and the cloud copy changed since the last sync. The cloud copy is from {when(Number(conflict.row.client_updated_at))}. This phone changed {when(st.updatedAt)}. Choose which one to keep. The other is replaced.</Text>
            <Btn label="Keep this phone" onPress={() => resolve(false)} disabled={busy} />
            <Btn kind="line" label="Use the cloud copy" onPress={() => resolve(true)} disabled={busy} />
          </Note>
        ) : null}
        <Btn label={busy ? 'Working' : 'Sync now'} icon={Cloud} onPress={sync} disabled={busy} />
        <Btn kind="line" label="Sign out" onPress={async () => { await auth.logout(); setMsg('') }} />
        <Text style={{ fontSize: 13, color: T.sub, lineHeight: 19 }}>This version is built for one owner. The snapshot list is not filtered by account on the server, so share the server only with people you trust.</Text>
      </Screen>
    )
  }
  return (
    <Screen title={mode === 'login' ? 'Sign in' : 'Create account'} subtitle="Optional. Only needed to sync devices." back tabs={false}>
      {mode === 'register' ? <Field label="Name" value={name} onChangeText={setName} autoCap="words" /> : null}
      <Field label="Email" value={email} onChangeText={setEmail} keyboard="email-address" />
      <Field label="Password" value={pw} onChangeText={setPw} secure />
      {msg ? <Note tone="warn" icon={WifiOff}>{msg}</Note> : null}
      <Btn label={busy ? 'Working' : mode === 'login' ? 'Sign in' : 'Create account'} onPress={submit} disabled={busy || !email.trim() || !pw} />
      <Btn kind="quiet" label={mode === 'login' ? 'Create an account instead' : 'I already have an account'} onPress={() => { setMode(mode === 'login' ? 'register' : 'login'); setMsg('') }} />
      <Btn kind="quiet" label="Keep using it offline" onPress={() => nav.back()} />
    </Screen>
  )
}

// Engine wrapper
export function ArkzenScreen_Kakitori_Signin() {
  // Set slug synchronously on every render — must be first line so
  // __ARKZEN_TATEMONO__ is correct before any child component or
  // store call (logout, arkzenFetch, fetchMe, getAuthBase) runs.
  setActiveTatemono('kakitori')
  const router = useRouter()
  return (
    <SafeAreaView className="flex-1 bg-neutral-50" edges={['left', 'right']}>
      
      <BareLayout>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <SignInScreen />
      </ScrollView>
      </BareLayout>
    </SafeAreaView>
  )
}

export default ArkzenScreen_Kakitori_Signin

// ============================================================
// ARKZEN GENERATED NATIVE HOOKS — oauth-test [Expo]
// Source: @arkzen:native:components (oauth-test)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T14:34:23.080Z
// ============================================================

import React, { useCallback, useEffect, useState } from 'react'
import { consumeOAuthError, getOAuthProviders, oauthSignIn, setActiveTatemono, useAuthStore } from '../../../../arkzen/core/stores/authStore'
import * as Linking from 'expo-linking'
import { useRouter } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { CircleCheck, CircleDashed, KeyRound, LogOut, RefreshCw, ShieldCheck, TriangleAlert } from 'lucide-react-native'
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native'
import Svg, { Circle, Path, Rect } from 'react-native-svg'


export const useNav = () => {
  const r = useRouter()
  return {
    go: (p: string) => r.push(`/oauth-test/${p}` as any),
    replace: (p: string) => r.replace(`/oauth-test/${p}` as any),
  }
}

// Opens the system browser and resolves with the deep link the backend redirects to

export const useOAuthProviders = () => {
  const [enabled, setEnabled] = useState<string[]>([])
  const [loading, setLoading] = useState(true)

  const reload = useCallback(async () => {
    setLoading(true)
    const list = await getOAuthProviders()
    setEnabled(Array.isArray(list) ? list : [])
    setLoading(false)
  }, [])

  useEffect(() => { reload() }, [reload])

  return { enabled, loading, reload }
}

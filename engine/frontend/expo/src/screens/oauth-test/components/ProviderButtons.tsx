// ============================================================
// ARKZEN GENERATED NATIVE COMPONENT — ProviderButtons [Expo]
// Source: @arkzen:native:components (oauth-test)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:07:18.800Z
// ============================================================

import React, { useCallback, useEffect, useState } from 'react'
import { consumeOAuthError, getOAuthProviders, oauthSignIn, setActiveTatemono, useAuthStore } from '../../../../arkzen/core/stores/authStore'
import * as Linking from 'expo-linking'
import { useRouter } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { CircleCheck, CircleDashed, KeyRound, LogOut, RefreshCw, ShieldCheck, TriangleAlert } from 'lucide-react-native'
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native'
import Svg, { Circle, Path, Rect } from 'react-native-svg'
import { OAUTH_PROVIDER_LIST } from './constants'
import { useOAuthProviders } from './hooks'
import { openOAuthBrowser } from './utils'
import { BrandIcon } from './BrandIcon'

export const ProviderButtons = ({ onError }: { onError: (message: string | null) => void }) => {
  const { enabled, loading } = useOAuthProviders()
  const [busy, setBusy] = useState<string | null>(null)

  const start = async (id: string) => {
    setBusy(id)
    onError(null)
    try {
      const ok = await oauthSignIn(id, openOAuthBrowser)
      if (!ok) {
        const message = consumeOAuthError()
        if (message) onError(message)
      }
    } catch (e) {
      onError(e instanceof Error ? e.message : 'Sign-in failed')
    }
    setBusy(null)
  }

  return (
    <View className="gap-y-2">
      <View className="flex-row flex-wrap" style={{ gap: 8 }}>
        {OAUTH_PROVIDER_LIST.map(p => {
          const on = enabled.includes(p.id)
          return (
            <TouchableOpacity
              key={p.id}
              disabled={!on || loading || busy !== null}
              onPress={() => start(p.id)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={`Continue with ${p.label}`}
              className={`flex-row items-center gap-2 rounded-xl border px-3 py-2.5 ${on ? 'border-neutral-200 bg-white' : 'border-dashed border-neutral-200 bg-neutral-50'}`}
              style={{ width: '48%' }}
            >
              <View style={{ opacity: on ? 1 : 0.4 }}><BrandIcon provider={p} /></View>
              <Text numberOfLines={1} className={`flex-1 text-sm font-medium ${on ? 'text-neutral-900' : 'text-neutral-400'}`}>
                {busy === p.id ? 'Opening…' : p.label}
              </Text>
            </TouchableOpacity>
          )
        })}
      </View>
      <Text className="text-xs text-neutral-500">
        {loading
          ? 'Checking which providers the backend has keys for…'
          : enabled.length === 0
            ? 'No providers reported. The backend is unreachable or has no keys yet.'
            : `${enabled.length} of ${OAUTH_PROVIDER_LIST.length} providers have keys in the backend .env.`}
      </Text>
    </View>
  )
}

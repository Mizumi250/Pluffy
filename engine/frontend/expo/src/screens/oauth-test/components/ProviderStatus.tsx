// ============================================================
// ARKZEN GENERATED NATIVE COMPONENT — ProviderStatus [Expo]
// Source: @arkzen:native:components (oauth-test)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T13:54:37.644Z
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
import { BrandIcon } from './BrandIcon'

export const ProviderStatus = () => {
  const { enabled, loading, reload } = useOAuthProviders()
  return (
    <View className="mx-4 mt-4 rounded-2xl border border-neutral-200 bg-white p-5">
      <View className="mb-3 flex-row items-center justify-between">
        <Text className="text-sm font-semibold text-neutral-900">Provider status</Text>
        <TouchableOpacity onPress={reload} accessibilityRole="button" accessibilityLabel="Refresh provider status" hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          {loading ? <ActivityIndicator size="small" color="#1f3a34" /> : <RefreshCw size={16} color="#525252" />}
        </TouchableOpacity>
      </View>
      {OAUTH_PROVIDER_LIST.map(p => {
        const on = enabled.includes(p.id)
        return (
          <View key={p.id} className="flex-row items-center gap-3 border-t border-neutral-100 py-2.5">
            <BrandIcon provider={p} size={16} />
            <Text className="flex-1 text-sm text-neutral-800">{p.label}</Text>
            {on ? <CircleCheck size={16} color="#047857" /> : <CircleDashed size={16} color="#a3a3a3" />}
            <Text className={`text-xs ${on ? 'text-emerald-700' : 'text-neutral-400'}`}>{on ? 'Keys found' : 'No keys'}</Text>
          </View>
        )
      })}
    </View>
  )
}

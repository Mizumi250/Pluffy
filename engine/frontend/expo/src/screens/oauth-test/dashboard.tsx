// ============================================================
// ARKZEN GENERATED SCREEN — oauth-test/dashboard
// ============================================================

import React, { useCallback, useEffect, useState } from 'react'
import { consumeOAuthError, getOAuthProviders, oauthSignIn, setActiveTatemono, useAuthStore } from '../../../arkzen/core/stores/authStore'
import * as Linking from 'expo-linking'
import { useRouter } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { CircleCheck, CircleDashed, KeyRound, LogOut, RefreshCw, ShieldCheck, TriangleAlert } from 'lucide-react-native'
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import Svg, { Circle, Path, Rect } from 'react-native-svg'
import { AuthLayout }  from '@/layouts/AuthLayout'
import { StatusBar as ArkzenStatusBar } from 'expo-status-bar'
import { BrandIcon } from './components/BrandIcon'
import { BrandMark } from './components/BrandMark'
import { ErrorBox } from './components/ErrorBox'
import { Field } from './components/Field'
import { PrimaryBtn } from './components/PrimaryBtn'
import { ProviderButtons } from './components/ProviderButtons'
import { ProviderStatus } from './components/ProviderStatus'
import { useNav } from './components/hooks'

// User screen (from @arkzen:native:page:dashboard)
const DashboardScreen = () => {
  const { replace } = useNav()
  const { user, logout } = useAuthStore()

  const handleLogout = async () => {
    await logout()
    replace('login')
  }

  return (
    <View className="flex-1 bg-[#eef2f0]">
      <View className="flex-row items-center justify-between border-b border-neutral-200 bg-white px-5 py-4">
        <View className="flex-row items-center gap-3">
          <BrandMark size={32} />
          <View>
            <Text className="text-base font-semibold text-neutral-900">{user?.name ?? 'Signed in'}</Text>
            <Text className="text-xs text-neutral-500">{user?.email}</Text>
          </View>
        </View>
        <TouchableOpacity onPress={handleLogout} accessibilityRole="button" accessibilityLabel="Sign out" className="flex-row items-center gap-1.5">
          <LogOut size={15} color="#525252" />
          <Text className="text-xs text-neutral-600">Sign out</Text>
        </TouchableOpacity>
      </View>

      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
        <View className="mx-4 mt-4 flex-row items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <ShieldCheck size={22} color="#047857" />
          <View className="flex-1">
            <Text className="text-sm font-semibold text-emerald-900">The token reached the store</Text>
            <Text className="mt-1 text-xs leading-5 text-emerald-900">
              This screen sits behind the auth guard. A provider sign-in comes back through the deep link,
              the store saves the token, and fetchMe loads this profile.
            </Text>
          </View>
        </View>

        <ProviderStatus />

        <View className="mx-4 mt-4 rounded-2xl border border-neutral-200 bg-white p-5">
          <View className="mb-3 flex-row items-center gap-2">
            <KeyRound size={16} color="#171717" />
            <Text className="text-sm font-semibold text-neutral-900">Session user</Text>
          </View>
          <View className="rounded-xl bg-neutral-50 p-4">
            <Text className="font-mono text-xs leading-5 text-neutral-700">{JSON.stringify(user, null, 2)}</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  )
}

// Engine wrapper
export function ArkzenScreen_OauthTest_Dashboard() {
  // Set slug synchronously on every render — must be first line so
  // __ARKZEN_TATEMONO__ is correct before any child component or
  // store call (logout, arkzenFetch, fetchMe, getAuthBase) runs.
  setActiveTatemono('oauth-test')
  const router = useRouter()
  return (
    <SafeAreaView className="flex-1 bg-neutral-50">
      <ArkzenStatusBar style="dark" />
      <AuthLayout tatSlug="oauth-test" loginRoute="/oauth-test/login">
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <DashboardScreen />
      </ScrollView>
      </AuthLayout>
    </SafeAreaView>
  )
}

export default ArkzenScreen_OauthTest_Dashboard

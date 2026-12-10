// ============================================================
// ARKZEN GENERATED SCREEN — oauth-test/login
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
import { GuestLayout } from '@/layouts/GuestLayout'
import { StatusBar as ArkzenStatusBar } from 'expo-status-bar'
import { BrandIcon } from './components/BrandIcon'
import { BrandMark } from './components/BrandMark'
import { ErrorBox } from './components/ErrorBox'
import { Field } from './components/Field'
import { PrimaryBtn } from './components/PrimaryBtn'
import { ProviderButtons } from './components/ProviderButtons'
import { ProviderStatus } from './components/ProviderStatus'
import { useNav } from './components/hooks'
import { getDeepLinkBase } from './components/utils'

// User screen (from @arkzen:native:page:login)
const LoginScreen = () => {
  const { go } = useNav()
  const { login, isLoading } = useAuthStore()
  const [email, setEmail] = useState('haruka@oauth-test.local')
  const [password, setPassword] = useState('password123')
  const [error, setError] = useState<string | null>(null)

  const handleLogin = async () => {
    setError(null)
    try {
      await login(email, password)
      // GuestLayout redirects once isAuthenticated flips
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Login failed')
    }
  }

  return (
    <KeyboardAvoidingView className="flex-1 bg-[#eef2f0]" behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }} keyboardShouldPersistTaps="handled" className="px-6">
        <View className="mb-6 flex-row items-center gap-3">
          <BrandMark size={44} />
          <View>
            <Text className="text-2xl font-bold text-neutral-900">OAuth Test</Text>
            <Text className="text-sm text-neutral-500">Sign in with email or a provider</Text>
          </View>
        </View>

        <View className="gap-y-3">
          {error && <ErrorBox message={error} />}

          <ProviderButtons onError={setError} />

          <Text className="my-1 text-center text-xs uppercase text-neutral-400">or use the seeded account</Text>

          <Field placeholder="Email" value={email} onChangeText={setEmail} keyboardType="email-address" />
          <Field placeholder="Password" value={password} onChangeText={setPassword} secureTextEntry />
          <PrimaryBtn label="Sign in" onPress={handleLogin} loading={isLoading} />
        </View>

        <View className="mt-6 items-center gap-y-3">
          <TouchableOpacity onPress={() => go('register')} accessibilityRole="button">
            <Text className="text-xs text-neutral-500">
              No account? <Text className="font-medium text-neutral-800">Register</Text>
            </Text>
          </TouchableOpacity>
          <View className="rounded-xl bg-white px-4 py-2.5">
            <Text className="text-xs text-neutral-500">Backend .env for this app:</Text>
            <Text className="font-mono text-xs text-neutral-800">OAUTH_FRONTEND_URL={getDeepLinkBase()}</Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

// Engine wrapper
export function ArkzenScreen_OauthTest_Login() {
  // Set slug synchronously on every render — must be first line so
  // __ARKZEN_TATEMONO__ is correct before any child component or
  // store call (logout, arkzenFetch, fetchMe, getAuthBase) runs.
  setActiveTatemono('oauth-test')
  const router = useRouter()
  return (
    <SafeAreaView className="flex-1 bg-neutral-50">
      <ArkzenStatusBar style="dark" />
      <GuestLayout tatSlug="oauth-test" dashboardRoute="/oauth-test/dashboard">
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <LoginScreen />
      </ScrollView>
      </GuestLayout>
    </SafeAreaView>
  )
}

export default ArkzenScreen_OauthTest_Login

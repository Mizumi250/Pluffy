// ============================================================
// ARKZEN GENERATED SCREEN — oauth-test/register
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

// User screen (from @arkzen:native:page:register)
const RegisterScreen = () => {
  const { go } = useNav()
  const { register, isLoading } = useAuthStore()
  const [name, setName] = useState('Nikolai Volkov')
  const [email, setEmail] = useState('nikolai@oauth-test.local')
  const [password, setPassword] = useState('password123')
  const [confirm, setConfirm] = useState('password123')
  const [error, setError] = useState<string | null>(null)

  const handleRegister = async () => {
    setError(null)
    if (password !== confirm) { setError('Passwords do not match'); return }
    try {
      await register(name, email, password, confirm)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Registration failed')
    }
  }

  return (
    <KeyboardAvoidingView className="flex-1 bg-[#eef2f0]" behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }} keyboardShouldPersistTaps="handled" className="px-6">
        <View className="mb-6 flex-row items-center gap-3">
          <BrandMark size={44} />
          <View>
            <Text className="text-2xl font-bold text-neutral-900">Create an account</Text>
            <Text className="text-sm text-neutral-500">Email and password, no provider needed</Text>
          </View>
        </View>

        <View className="gap-y-3">
          {error && <ErrorBox message={error} />}
          <Field placeholder="Name" value={name} onChangeText={setName} />
          <Field placeholder="Email" value={email} onChangeText={setEmail} keyboardType="email-address" />
          <Field placeholder="Password" value={password} onChangeText={setPassword} secureTextEntry />
          <Field placeholder="Confirm password" value={confirm} onChangeText={setConfirm} secureTextEntry />
          <PrimaryBtn label="Create account" onPress={handleRegister} loading={isLoading} />
        </View>

        <View className="mt-6 items-center">
          <TouchableOpacity onPress={() => go('login')} accessibilityRole="button">
            <Text className="text-xs text-neutral-500">
              Already registered? <Text className="font-medium text-neutral-800">Sign in</Text>
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

// Engine wrapper
export function ArkzenScreen_OauthTest_Register() {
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
        <RegisterScreen />
      </ScrollView>
      </GuestLayout>
    </SafeAreaView>
  )
}

export default ArkzenScreen_OauthTest_Register

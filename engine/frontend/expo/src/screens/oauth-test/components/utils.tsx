// ============================================================
// ARKZEN GENERATED NATIVE UTILITIES — oauth-test [Expo]
// Source: @arkzen:native:components (oauth-test)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T13:54:37.628Z
// ============================================================

import React, { useCallback, useEffect, useState } from 'react'
import { consumeOAuthError, getOAuthProviders, oauthSignIn, setActiveTatemono, useAuthStore } from '../../../../arkzen/core/stores/authStore'
import * as Linking from 'expo-linking'
import { useRouter } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { CircleCheck, CircleDashed, KeyRound, LogOut, RefreshCw, ShieldCheck, TriangleAlert } from 'lucide-react-native'
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native'
import Svg, { Circle, Path, Rect } from 'react-native-svg'

// Opens the system browser and resolves with the deep link the backend redirects to
export const openOAuthBrowser = async (loginUrl: string): Promise<string | null> => {
  const result = await WebBrowser.openAuthSessionAsync(loginUrl, Linking.createURL('oauth'))
  return result.type === 'success' ? result.url : null
}

export const getDeepLinkBase = (): string => Linking.createURL('oauth')

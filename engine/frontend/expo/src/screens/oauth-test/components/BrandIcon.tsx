// ============================================================
// ARKZEN GENERATED NATIVE COMPONENT — BrandIcon [Expo]
// Source: @arkzen:native:components (oauth-test)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T13:54:37.630Z
// ============================================================

import React, { useCallback, useEffect, useState } from 'react'
import { consumeOAuthError, getOAuthProviders, oauthSignIn, setActiveTatemono, useAuthStore } from '../../../../arkzen/core/stores/authStore'
import * as Linking from 'expo-linking'
import { useRouter } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { CircleCheck, CircleDashed, KeyRound, LogOut, RefreshCw, ShieldCheck, TriangleAlert } from 'lucide-react-native'
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native'
import Svg, { Circle, Path, Rect } from 'react-native-svg'
import type { OAuthProviderInfo } from './types'

export const BrandIcon = ({ provider, size = 18 }: { provider: OAuthProviderInfo; size?: number }) => (
  <Svg width={size} height={size} viewBox={provider.vb}>
    <Path d={provider.d} fill={provider.color} />
  </Svg>
)

// Same key mark as the web favicon

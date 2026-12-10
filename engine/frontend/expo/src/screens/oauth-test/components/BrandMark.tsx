// ============================================================
// ARKZEN GENERATED NATIVE COMPONENT — BrandMark [Expo]
// Source: @arkzen:native:components (oauth-test)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:07:18.793Z
// ============================================================

import React, { useCallback, useEffect, useState } from 'react'
import { consumeOAuthError, getOAuthProviders, oauthSignIn, setActiveTatemono, useAuthStore } from '../../../../arkzen/core/stores/authStore'
import * as Linking from 'expo-linking'
import { useRouter } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { CircleCheck, CircleDashed, KeyRound, LogOut, RefreshCw, ShieldCheck, TriangleAlert } from 'lucide-react-native'
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native'
import Svg, { Circle, Path, Rect } from 'react-native-svg'

// Same key mark as the web favicon
export const BrandMark = ({ size = 40 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 32 32">
    <Rect width={32} height={32} rx={7} fill="#1f3a34" />
    <Circle cx={16} cy={12.5} r={5.4} fill="#f4c95d" />
    <Path d="M13.1 17.2h5.8l1.7 9.1h-9.2z" fill="#f4c95d" />
    <Circle cx={16} cy={12.5} r={1.9} fill="#1f3a34" />
  </Svg>
)

// ============================================================
// ARKZEN GENERATED UTILITIES — oauth-test
// Source: @arkzen:components (oauth-test)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-14T07:17:02.894Z
// ============================================================

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useArkzenRouter } from '@/arkzen/core/adapters/router'
import { consumeOAuthError, getOAuthProviders, oauthLoginUrl, setActiveTatemono, useAuthStore } from '@/arkzen/core/stores/authStore'
import { Check, CircleCheck, CircleDashed, Copy, KeyRound, LogOut, RefreshCw, Server, ShieldCheck, Smartphone, TriangleAlert } from 'lucide-react'
import type { OAuthProviderInfo } from './types'


export const envKeysFor = (p: OAuthProviderInfo): string[] => {
  if (p.id === 'apple') {
    return ['OAUTH_APPLE_CLIENT_ID', 'OAUTH_APPLE_TEAM_ID', 'OAUTH_APPLE_KEY_ID', 'OAUTH_APPLE_PRIVATE_KEY']
  }
  const keys = [`OAUTH_${p.env}_CLIENT_ID`, `OAUTH_${p.env}_CLIENT_SECRET`]
  if (p.id === 'microsoft') keys.push('OAUTH_MICROSOFT_TENANT')
  return keys
}

export const callbackUrlFor = (id: string): string =>
  `/api/oauth-test/auth/oauth/${encodeURIComponent(id)}/callback` // own slug, not oauthLoginUrl(): runs during server rendering, where the active tatemono is unknown

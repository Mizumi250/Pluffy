// ARKZEN GENERATED FRAME — @arkzen:native:frame:expo
// Source: tatemonos/kakitori/core.tsx — edit the DSL block, not this file.

import React from 'react'
import { Stack, usePathname } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { View } from 'react-native'
import { TabBar } from '../../src/screens/kakitori/components/TabBar'
import { useStudy } from '../../src/screens/kakitori/components/hooks'

const TAB_HIDDEN_ROUTES = new Set(['welcome', 'setup', 'quiz', 'wordedit', 'signin'])

export default function KakitoriFrame() {
  const pathname = usePathname() ?? ''
  const route = pathname.split('/').filter(Boolean).pop() ?? ''
  const ready = useStudy((state) => state.ready)
  const onboarded = useStudy((state) => state.settings.onboarded)
  const home = route === '' || route === 'kakitori' || route === 'index'
  const showTabs = !TAB_HIDDEN_ROUTES.has(route) && (!home || (ready && onboarded))

  return (
    <View style={{ flex: 1 }}>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right', freezeOnBlur: true }} />
      {showTabs ? (
        <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 10 }}>
          <TabBar />
        </View>
      ) : null}
    </View>
  )
}

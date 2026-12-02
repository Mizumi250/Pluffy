// ============================================================
// ARKZEN React Native — App Root v2.0
// src/App.tsx
//
// v2.0 — Full wire-up:
//   - GestureHandlerRootView wraps the whole tree (required for
//     react-native-gesture-handler in bare RN)
//   - SafeAreaProvider wraps NavigationContainer
//   - Auth guard: protected routes redirect to the tatemono's
//     login screen if no valid token is found in AsyncStorage
//   - ARKZEN_NATIVE_ROUTES carries layout metadata so the guard
//     knows which screens are auth-gated
//   - Native Tatemono hub is the initial route
//
// v1.0 — Foundation: basic NavigationContainer + Stack.Navigator.
// ============================================================

import React, { useEffect, useMemo, useRef, useState } from 'react'
import '../global.css'
import {
  StatusBar,
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  useColorScheme,
  useWindowDimensions,
} from 'react-native'
import { NavigationContainer, NavigationContainerRef } from '@react-navigation/native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider } from 'react-native-safe-area-context'

import { ARKZEN_NATIVE_ROUTES } from './arkzen/generated/routes'
import { applyArkzenFrame, getArkzenFrameOptions } from './arkzen/generated/frames'
import type { ArkzenRootStackParamList } from './arkzen/generated/routes'
import { getTokenForSlug } from '../arkzen/core/stores/authStore'

type AppStackParamList = ArkzenRootStackParamList & { ArkzenHub: undefined }
type HubScreenProps = NativeStackScreenProps<AppStackParamList, 'ArkzenHub'>

const Stack = createNativeStackNavigator<AppStackParamList>()

const BACKEND_URL = process.env.ARKZEN_BACKEND_URL ?? 'http://localhost:8000'

interface HubRegistry {
  activeStack?: string
  activeBackend?: string
  activeDatabase?: string
  modules?: Array<{ name: string; frontend?: string[]; backend?: string[] }>
}

function backendLabel(backend?: string): string | null {
  const labels: Record<string, string> = {
    laravel: 'Laravel',
    'laravel-inertia': 'Laravel',
    express: 'Express',
    fastapi: 'FastAPI / Django',
    django: 'FastAPI / Django',
    'spring-boot': 'Spring Boot',
    aspnet: 'ASP.NET',
    go: 'Go',
    rust: 'Rust',
  }
  return backend ? labels[backend] ?? null : null
}

const frontendLabels: Record<string, string> = {
  nextjs: 'Next.js',
  'react-vite': 'React + Vite',
  'react-inertia': 'React + Inertia',
  astro: 'Astro',
  'tanstack-start': 'TanStack Start',
  expo: 'Expo',
  'react-native': 'React Native',
  lynx: 'Lynx',
  tauri: 'Tauri',
  electron: 'Electron',
}
const databaseLabels: Record<string, string> = { sqlite: 'SQLite', pgsql: 'PostgreSQL' }

type NativeHubModule = {
  name: string
  routes: Array<(typeof ARKZEN_NATIVE_ROUTES)[number]>
  frontend: string[]
  backend: string[]
}

function FilterChip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      className={`min-h-[44px] justify-center rounded-xl border px-3.5 ${selected ? 'border-[#f99e9e] bg-[#f99e9e]' : 'border-[#ebe0dd] bg-[#fbfbfd] dark:border-[#382b31] dark:bg-[#2a2025]'}`}
    >
      <Text className={`text-sm font-medium ${selected ? 'text-[#212121]' : 'text-[#6c625f] dark:text-[#bfaab1]'}`}>{label}</Text>
    </TouchableOpacity>
  )
}

function CompatibilityRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-start gap-2">
      <Text className="w-[76px] text-[13px] text-[#6c625f] dark:text-[#bfaab1]">{label}</Text>
      <Text className="flex-1 text-sm text-[#212121] dark:text-[#f3e4e8]">{value}</Text>
    </View>
  )
}

function NativeHubCard({ module, index, cardWidth, onOpen }: {
  module: NativeHubModule
  index: number
  cardWidth: number
  onOpen: () => void
}) {
  const firstRoute = module.routes[0]
  const routeNames = module.routes.map(route => route.name)
  const authEnabled = module.routes.some(route => route.auth)
  return (
    <TouchableOpacity
      key={module.name}
      style={{ width: cardWidth }}
      onPress={onOpen}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={`Open ${module.name}`}
      className="mb-2 rounded-[18px] border border-[#ebe0dd] bg-[#fbfbfd] p-3.5 dark:border-[#382b31] dark:bg-[#2a2025]"
    >
      <View className="h-[158px] justify-between rounded-[14px] bg-[#f3ebe9] p-4 dark:bg-[#382b31]">
        <View className="flex-row items-center justify-between">
          <Text className="text-[40px] font-bold leading-[44px] text-[#212121] dark:text-[#f3e4e8]">{String(index + 1).padStart(2, '0')}</Text>
          <Text className="text-xs font-medium text-[#6c625f] dark:text-[#bfaab1]">MOBILE APP</Text>
        </View>
        <View>
          <Text className="mb-1 text-xs text-[#6c625f] dark:text-[#bfaab1]">{firstRoute ? 'FIRST SCREEN' : 'SCREENS'}</Text>
          <Text className="text-xl font-bold text-[#212121] dark:text-[#f3e4e8]" numberOfLines={1}>{firstRoute?.screenName ?? 'No screens registered'}</Text>
        </View>
        <View className="flex-row items-center justify-between border-t border-[#ebe0dd] pt-2 dark:border-[#45323a]">
          <Text className="flex-1 text-xs text-[#6c625f] dark:text-[#bfaab1]" numberOfLines={1}>{routeNames.slice(0, 3).join(' · ') || 'No page routes registered'}</Text>
          <Text className="ml-2 text-xs text-[#6c625f] dark:text-[#bfaab1]">{module.routes.length} {module.routes.length === 1 ? 'screen' : 'screens'}</Text>
        </View>
      </View>
      <View className="flex-row items-baseline justify-between gap-2 pt-3">
        <Text className="flex-1 text-lg font-bold text-[#212121] dark:text-[#f3e4e8]" numberOfLines={1}>{module.name}</Text>
        <Text className="text-xs text-[#6c625f] dark:text-[#bfaab1]">{authEnabled ? 'Auth enabled' : ''}</Text>
      </View>
      <View className="mt-3 gap-2">
        <CompatibilityRow label="Frontend" value={module.frontend.join(' · ') || 'Framework-neutral'} />
        <CompatibilityRow label="Backend" value={module.backend.join(' · ') || 'Backend-neutral'} />
        <CompatibilityRow label="start.js" value="app" />
      </View>
      <View className="mt-3 min-h-[44px] flex-row items-center justify-between border-t border-[#ebe0dd] pt-2 dark:border-[#382b31]">
        <Text className="flex-1 pr-2 font-mono text-xs text-[#6c625f] dark:text-[#bfaab1]" numberOfLines={1}>{firstRoute?.name ?? 'Route unavailable'}</Text>
        <View className="min-h-[40px] min-w-[72px] items-center justify-center rounded-xl bg-[#f99e9e] px-4">
          <Text className="text-sm font-semibold text-[#212121]">Open</Text>
        </View>
      </View>
    </TouchableOpacity>
  )
}

function EmptyState() {
  return (
    <View className="items-center justify-center rounded-[18px] bg-[#f3ebe9] px-8 py-12 dark:bg-[#382b31]">
      <View className="mb-4 h-14 w-14 items-center justify-center rounded-2xl bg-[#f99e9e]">
        <Text className="text-xl font-bold text-[#212121]">01</Text>
      </View>
      <Text className="mb-1 text-center text-base font-semibold text-[#212121] dark:text-[#f3e4e8]">No native Tatemono yet</Text>
      <Text className="text-center text-sm leading-5 text-[#6c625f] dark:text-[#bfaab1]">Add a native page Tatemono and run the watcher to see it here.</Text>
    </View>
  )
}

function HubScreen({ navigation }: HubScreenProps) {
  const { width } = useWindowDimensions()
  const cardWidth = Math.min(360, Math.max(260, width - 76))
  const [registry, setRegistry] = useState<HubRegistry | null>(null)
  const [metadataUnavailable, setMetadataUnavailable] = useState(false)
  const [registryError, setRegistryError] = useState('')
  const [query, setQuery] = useState('')
  const [frameworkFilter, setFrameworkFilter] = useState('All')
  const [backendFilter, setBackendFilter] = useState('active')
  const modules = useMemo(() => {
    const grouped = new Map<string, Array<(typeof ARKZEN_NATIVE_ROUTES)[number]>>()
    for (const route of ARKZEN_NATIVE_ROUTES) {
      const entries = grouped.get(route.tatemono) ?? []
      entries.push(route)
      grouped.set(route.tatemono, entries)
    }
    return [...grouped].map(([name, routes]) => {
      const shared = registry?.modules?.find(module => module.name === name)
      return {
        name,
        routes,
        frontend: shared?.frontend ?? ['React Native'],
        backend: shared?.backend ?? [],
      }
    })
  }, [registry])

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const response = await fetch(`${BACKEND_URL}/arkzen/registry`, {
          headers: { Accept: 'application/json' },
        })
        if (!response.ok) throw new Error(`Hub registry request failed (${response.status})`)
        const data = await response.json() as HubRegistry
        if (active) {
          setRegistry(data)
          setMetadataUnavailable(false)
          setRegistryError('')
        }
      } catch (reason) {
        if (active) {
          setMetadataUnavailable(true)
          setRegistryError(reason instanceof Error ? reason.message : 'Could not load the hub registry.')
        }
      }
    }
    void load()
    const interval = setInterval(load, 3000)
    return () => {
      active = false
      clearInterval(interval)
    }
  }, [])

  const frontendFrameworks = [...new Set(modules.flatMap(module => module.frontend))].sort()
  const backends = [...new Set(modules.flatMap(module => module.backend))].sort()
  const activeBackend = backendLabel(registry?.activeBackend)
  const activeStack = [
    frontendLabels[registry?.activeStack ?? ''] ?? registry?.activeStack,
    activeBackend,
    databaseLabels[registry?.activeDatabase ?? ''],
  ].filter(Boolean).join(' · ')
  const normalizedQuery = query.trim().toLowerCase()
  const filteredModules = modules.filter(module => {
    const compatible = [...module.frontend, ...module.backend]
    const matchesQuery = !normalizedQuery || [module.name, ...compatible, ...module.routes.map(route => route.name)].some(value => value.toLowerCase().includes(normalizedQuery))
    const matchesFramework = frameworkFilter === 'All' || module.frontend.includes(frameworkFilter)
    const matchesBackend = backendFilter === 'all' ||
      (backendFilter === 'active' ? module.backend.length === 0 || Boolean(activeBackend && module.backend.includes(activeBackend)) : module.backend.length === 0 || module.backend.includes(backendFilter))
    return matchesQuery && matchesFramework && matchesBackend
  })

  const activeStackLabel = [
    frontendLabels[registry?.activeStack ?? ''] ?? registry?.activeStack ?? 'React Native',
    activeBackend,
    databaseLabels[registry?.activeDatabase ?? ''],
  ].filter(Boolean).join(' · ')

  return (
    <ScrollView className="flex-1 bg-[#f3ebe9] dark:bg-[#1e171b]" contentContainerClassName="px-4 py-5 pb-12">
      <View className="mb-5 flex-row items-center justify-between">
        <View className="flex-row items-center gap-3">
          <View className="h-9 w-9 items-center justify-center rounded-xl bg-[#f99e9e]">
            <Text className="text-base font-bold text-[#212121]">P</Text>
          </View>
          <View>
            <Text className="text-sm font-semibold text-[#212121] dark:text-[#f3e4e8]">Pluffy Studio</Text>
            <Text className="text-[13px] text-[#6c625f] dark:text-[#bfaab1]">Arkzen Engine · React Native</Text>
          </View>
        </View>
        <View className="flex-row items-center gap-2">
          <View className={`h-2 w-2 rounded-full ${registry ? 'bg-[#25694b] dark:bg-[#7fd4a8]' : 'bg-[#a69a96] dark:bg-[#85727a]'}`} />
          <Text className="text-[13px] text-[#6c625f] dark:text-[#bfaab1]">{registry ? 'Online' : registryError ? 'Offline' : 'Connecting'}</Text>
        </View>
      </View>

      <View className="mb-4">
        <Text className="text-[28px] font-bold leading-9 text-[#212121] dark:text-[#f3e4e8]">Tatemono shelf</Text>
        <Text className="mt-1 text-sm text-[#6c625f] dark:text-[#bfaab1]">Choose a native project to open.</Text>
      </View>

      <View className="mb-4 rounded-[14px] bg-[#ebe0dd] px-4 py-3 dark:bg-[#382b31]">
        <Text className="text-[13px] text-[#6c625f] dark:text-[#bfaab1]">Active stack</Text>
        <Text className="mt-0.5 text-sm font-medium text-[#212121] dark:text-[#f3e4e8]">{activeStackLabel}</Text>
      </View>

      {registryError ? (
        <Text accessibilityRole="alert" className="mb-4 rounded-xl bg-[#fde6e6] px-4 py-3 text-sm text-[#212121] dark:bg-[#44292f] dark:text-[#f3e4e8]">{registryError}</Text>
      ) : metadataUnavailable ? (
        <Text className="mb-4 text-sm text-[#6c625f] dark:text-[#bfaab1]">Framework and backend compatibility details are unavailable.</Text>
      ) : null}

      <View className="mb-4 rounded-[14px] border border-[#ebe0dd] bg-[#fbfbfd] px-4 dark:border-[#382b31] dark:bg-[#2a2025]">
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search name, framework or screen"
          placeholderTextColor="#6c625f"
          autoCapitalize="none"
          className="h-12 text-sm text-[#212121] dark:text-[#f3e4e8]"
          accessibilityLabel="Search Tatemono, framework or screen"
        />
      </View>

      <Text className="mb-2 text-[13px] font-medium text-[#6c625f] dark:text-[#bfaab1]">Framework</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4">
        <View className="flex-row gap-2 pr-4">
          {['All', ...frontendFrameworks].map(framework => (
            <FilterChip
              key={framework}
              label={framework === 'All' ? 'Any framework' : framework}
              selected={frameworkFilter === framework}
              onPress={() => setFrameworkFilter(framework)}
            />
          ))}
        </View>
      </ScrollView>

      <Text className="mb-2 text-[13px] font-medium text-[#6c625f] dark:text-[#bfaab1]">Backend</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-5">
        <View className="flex-row gap-2 pr-4">
          {([
            ['active', `Active backend (${activeBackend ?? 'unknown'})`],
            ['all', 'Any backend'],
            ...backends.map(backend => [backend, backend]),
          ] as string[][]).map(([value, label]) => (
            <FilterChip key={value} label={label} selected={backendFilter === value} onPress={() => setBackendFilter(value)} />
          ))}
        </View>
      </ScrollView>

      <View className="mb-3 flex-row items-baseline justify-between">
        <Text className="text-xl font-bold text-[#212121] dark:text-[#f3e4e8]">Entries</Text>
        <Text className="text-sm text-[#6c625f] dark:text-[#bfaab1]">{filteredModules.length} shown</Text>
      </View>

      {modules.length === 0 ? (
        <EmptyState />
      ) : filteredModules.length === 0 ? (
        <View className="rounded-[18px] bg-[#ebe0dd] px-5 py-10 dark:bg-[#382b31]">
          <Text className="text-center text-sm text-[#6c625f] dark:text-[#bfaab1]">No Tatemono match those filters.</Text>
        </View>
      ) : (
        <ScrollView
          horizontal
          nestedScrollEnabled
          snapToInterval={cardWidth + 12}
          snapToAlignment="start"
          decelerationRate="fast"
          showsHorizontalScrollIndicator
          contentContainerClassName="gap-3 pr-4"
          accessibilityLabel="Tatemono entries"
        >
          {filteredModules.map((module, index) => {
            const firstRoute = module.routes[0]
            return (
              <NativeHubCard
                key={module.name}
                module={module}
                index={index}
                cardWidth={cardWidth}
                onOpen={() => firstRoute && navigation.navigate(firstRoute.name as keyof AppStackParamList)}
              />
            )
          })}
        </ScrollView>
      )}
    </ScrollView>
  )
}

// ─── Auth guard ───────────────────────────────────────────────────────────────
//
// On navigation state change, check whether the active screen requires auth.
// If it does and no token exists for that tatemono, navigate to the tatemono's
// login screen. Mirrors how Expo's AuthLayout works but at the navigator level.

function useAuthGuard(
  navRef: React.RefObject<NavigationContainerRef<AppStackParamList> | null>,
) {
  const handleNavigate = async (routeName: string | undefined) => {
    if (!routeName) return

    const route = ARKZEN_NATIVE_ROUTES.find(r => r.name === routeName)
    if (!route?.auth) return

    const token = await getTokenForSlug(route.tatemono)
    if (!token && navRef.current) {
      // Resolve the login route for this tatemono
      const loginRoute = ARKZEN_NATIVE_ROUTES.find(
        r => r.tatemono === route.tatemono && r.screenName === 'login'
      )
      if (loginRoute) {
        navRef.current.navigate(loginRoute.name as never)
      }
    }
  }

  return { handleNavigate }
}

// ─── App ──────────────────────────────────────────────────────────────────────

export default function App() {
  const navRef = useRef<NavigationContainerRef<AppStackParamList>>(null)
  const colorScheme = useColorScheme()
  const { handleNavigate } = useAuthGuard(navRef)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    // Small defer so the navigation container is mounted before we try to guard
    setReady(true)
  }, [])

  const initialRoute = 'ArkzenHub'
  if (!ready) {
    return (
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          <View style={{ flex: 1 }} />
        </SafeAreaProvider>
      </GestureHandlerRootView>
    )
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar barStyle={colorScheme === 'dark' ? 'light-content' : 'dark-content'} />
        <NavigationContainer
          ref={navRef}
          onStateChange={() => {
            const current = navRef.current?.getCurrentRoute()?.name
            handleNavigate(current)
          }}
        >
          <Stack.Navigator
            initialRouteName={initialRoute as Extract<keyof AppStackParamList, string>}
            screenOptions={{
              headerShown:  false,
              animation:    'slide_from_right',
              contentStyle: { backgroundColor: colorScheme === 'dark' ? '#1e171b' : '#f3ebe9' },
            }}
          >
            <Stack.Screen name="ArkzenHub" component={HubScreen} />
            {ARKZEN_NATIVE_ROUTES.map(route => (
              <Stack.Screen
                key={route.name}
                name={route.name as keyof AppStackParamList}
                component={applyArkzenFrame(route.tatemono, route.component)}
                options={getArkzenFrameOptions(route.tatemono) ?? { headerShown: false }}
              />
            ))}
          </Stack.Navigator>
        </NavigationContainer>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}

const styles = StyleSheet.create({
  loading: {
    flex:            1,
    alignItems:      'center',
    justifyContent:  'center',
    backgroundColor: '#f5f5f0',
  },
})

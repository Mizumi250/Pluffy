// ============================================================
// ARKZEN — Expo Root Index v3.0
// app/index.tsx
//
// Root entry point — mirrors the Next.js hub page.tsx exactly.
//   - Polls /arkzen/expo-registry every 3s
//   - Shows all registered native tatemonos as cards
//   - Entire card is tappable → navigates to tatemono index route
//   - Searches and filters by framework compatibility
// ============================================================

import React, { useEffect, useState, useCallback } from 'react'
import {
  View,
  Text,
  ScrollView,
  useWindowDimensions,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Clipboard,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'

// ─── Types ────────────────────────────────────────────────────────────────────

interface TatemonoEntry {
  name:        string
  version:     string
  status:      'active' | 'removed'
  filePath:    string
  screens:     string[]
  auth:        boolean
  registered:  string
  lastUpdated: string
  frontend?:   string[]
  backend?:    string[]
}

interface RegistryData {
  engine:  string
  project: string
  modules: TatemonoEntry[]
  activeStack?: string
  activeBackend?: string
  activeDatabase?: string
}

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

// ─── Config ───────────────────────────────────────────────────────────────────

const BACKEND_URL =
  process.env.EXPO_PUBLIC_ARKZEN_BACKEND_URL ?? 'http://localhost:8000'

// ─── Helpers ──────────────────────────────────────────────────────────────────

// ─── Route helper — mirrors Next.js routePath convention ─────────────────────
// index screen → /tatName (Expo Router file-system convention)
// other screens → /tatName/screenName

function getTatemonoRoute(tatemono: TatemonoEntry): string {
  const first = tatemono.screens[0]
  if (!first) return `/${tatemono.name}`
  return first === 'index' ? `/${tatemono.name}` : `/${tatemono.name}/${first}`
}

// ─── Tatemono shelf card ──────────────────────────────────────────────────────

function StatusBadge({ status }: { status: TatemonoEntry['status'] }) {
  const isActive = status === 'active'
  return (
    <View className="flex-row items-center gap-2">
      <View className={`w-2 h-2 rounded-full ${isActive ? 'bg-[#25694b] dark:bg-[#7fd4a8]' : 'bg-[#a69a96] dark:bg-[#85727a]'}`} />
      <Text className={`text-xs font-medium ${isActive ? 'text-[#25694b] dark:text-[#7fd4a8]' : 'text-[#6c625f] dark:text-[#bfaab1]'}`}>
        {status}
      </Text>
    </View>
  )
}

function TatemonoCard({ tatemono, index, cardWidth, onNavigate }: {
  tatemono: TatemonoEntry
  index: number
  cardWidth: number
  onNavigate: (route: string) => void
}) {
  const route = getTatemonoRoute(tatemono)
  const screens = tatemono.screens ?? []

  function handleCopy() {
    Clipboard.setString(tatemono.name)
    Alert.alert('Copied', `"${tatemono.name}" copied to clipboard`)
  }

  return (
    <TouchableOpacity
      style={{ width: cardWidth }}
      onPress={() => onNavigate(route)}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={`Open ${tatemono.name}`}
      className="mb-2 rounded-[18px] border border-[#ebe0dd] bg-[#fbfbfd] p-3.5 dark:border-[#382b31] dark:bg-[#2a2025]"
    >
      <View className="h-[158px] justify-between rounded-[14px] bg-[#f3ebe9] p-4 dark:bg-[#382b31]">
        <View className="flex-row items-center justify-between">
          <Text className="text-[40px] font-bold leading-[44px] text-[#212121] dark:text-[#f3e4e8]">{String(index + 1).padStart(2, '0')}</Text>
          <StatusBadge status={tatemono.status} />
        </View>
        <View>
          <Text className="mb-1 text-xs text-[#6c625f] dark:text-[#bfaab1]">{screens.length ? 'FIRST SCREEN' : 'MOBILE SCREENS'}</Text>
          <Text className="text-xl font-bold text-[#212121] dark:text-[#f3e4e8]" numberOfLines={1}>{screens[0] ?? 'No screens registered'}</Text>
        </View>
        <View className="flex-row items-center justify-between border-t border-[#ebe0dd] pt-2 dark:border-[#45323a]">
          <Text className="flex-1 text-xs text-[#6c625f] dark:text-[#bfaab1]" numberOfLines={1}>{screens.slice(0, 3).join(' · ') || 'No page routes registered'}</Text>
          <Text className="ml-2 text-xs text-[#6c625f] dark:text-[#bfaab1]">{screens.length} {screens.length === 1 ? 'screen' : 'screens'}</Text>
        </View>
      </View>

      <View className="flex-row items-baseline justify-between gap-2 pt-3">
        <Text className="flex-1 text-lg font-bold text-[#212121] dark:text-[#f3e4e8]" numberOfLines={1}>{tatemono.name}</Text>
        <Text className="text-xs text-[#6c625f] dark:text-[#bfaab1]">v{tatemono.version}</Text>
      </View>
      <View className="mt-3 gap-2">
        <CompatibilityRow label="Frontend" value={tatemono.frontend?.join(' · ') || 'Framework-neutral'} />
        <CompatibilityRow label="Backend" value={tatemono.backend?.join(' · ') || 'Backend-neutral'} />
        <CompatibilityRow label="start.js" value="app" />
        {tatemono.auth && <CompatibilityRow label="Auth" value="Enabled" />}
      </View>

      <View className="mt-3 min-h-[44px] flex-row items-center border-t border-[#ebe0dd] pt-2 dark:border-[#382b31]">
        <Text className="flex-1 pr-2 font-mono text-xs text-[#6c625f] dark:text-[#bfaab1]" numberOfLines={1}>{route}</Text>
        <TouchableOpacity
          onPress={event => { event.stopPropagation?.(); handleCopy() }}
          className="min-h-[44px] min-w-[64px] items-center justify-center rounded-xl bg-[#f3ebe9] px-3 dark:bg-[#382b31]"
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel={`Copy ${tatemono.name}`}
        >
          <Text className="text-sm font-medium text-[#212121] dark:text-[#f3e4e8]">Copy</Text>
        </TouchableOpacity>
      </View>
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

function EmptyState() {
  return (
    <View className="items-center justify-center rounded-[18px] bg-[#f3ebe9] px-8 py-12 dark:bg-[#382b31]">
      <View className="mb-4 h-14 w-14 items-center justify-center rounded-2xl bg-[#f99e9e]">
        <Text className="text-xl font-bold text-[#212121]">01</Text>
      </View>
      <Text className="mb-1 text-center text-base font-semibold text-[#212121] dark:text-[#f3e4e8]">No native Tatemono yet</Text>
      <Text className="text-center text-sm leading-5 text-[#6c625f] dark:text-[#bfaab1]">
        Add a native page Tatemono and run the watcher to see it here.
      </Text>
      <Text className="mt-4 rounded-xl bg-[#ebe0dd] px-4 py-2.5 font-mono text-xs text-[#6c625f] dark:bg-[#45323a] dark:text-[#bfaab1]">
        tsx watch arkzen.ts
      </Text>
    </View>
  )
}

// ─── Hub ──────────────────────────────────────────────────────────────────────

function ArkzenHub() {
  const router                              = useRouter()
  const { width }                          = useWindowDimensions()
  const cardWidth = Math.min(360, Math.max(260, width - 76))
  const [registry,    setRegistry]          = useState<RegistryData | null>(null)
  const [loading,     setLoading]           = useState(true)
  const [refreshing,  setRefreshing]        = useState(false)
  const [engineAlive, setEngineAlive]       = useState(false)
  const [registryError, setRegistryError]   = useState('')
  const [metadataUnavailable, setMetadataUnavailable] = useState(false)
  const [query, setQuery] = useState('')
  const [frameworkFilter, setFrameworkFilter] = useState('All')
  const [backendFilter, setBackendFilter] = useState('active')

  const fetchRegistry = useCallback(async (silent = false) => {
    try {
      const res = await fetch(`${BACKEND_URL}/arkzen/expo-registry`, {
        headers: { Accept: 'application/json' },
      })
      if (!res.ok) throw new Error(`Expo registry request failed (${res.status})`)
      const nativeRegistry = await res.json() as RegistryData
      let hubRegistry: HubRegistry | null = null
      try {
        const hubResponse = await fetch(`${BACKEND_URL}/arkzen/registry`, {
          headers: { Accept: 'application/json' },
        })
        if (!hubResponse.ok) throw new Error(`Hub registry request failed (${hubResponse.status})`)
        hubRegistry = await hubResponse.json() as HubRegistry
        setMetadataUnavailable(false)
      } catch {
        setMetadataUnavailable(true)
      }

      const modulesByName = new Map((hubRegistry?.modules ?? []).map(module => [module.name, module]))
      setRegistry({
        ...nativeRegistry,
        activeStack: hubRegistry?.activeStack ?? 'expo',
        activeBackend: hubRegistry?.activeBackend,
        activeDatabase: hubRegistry?.activeDatabase,
        modules: (nativeRegistry.modules ?? []).map(module => {
          const shared = modulesByName.get(module.name)
          return {
            ...module,
            frontend: shared?.frontend ?? ['Expo'],
            backend: shared?.backend ?? [],
          }
        }),
      })
      setEngineAlive(true)
      setRegistryError('')
    } catch (reason) {
      setEngineAlive(false)
      setRegistryError(reason instanceof Error ? reason.message : 'Could not load the Expo registry.')
    } finally {
      if (!silent) setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    fetchRegistry()
    const interval = setInterval(() => fetchRegistry(true), 3000)
    return () => clearInterval(interval)
  }, [fetchRegistry])

  function onRefresh() {
    setRefreshing(true)
    fetchRegistry()
  }

  function handleNavigate(route: string) {
    router.push(route as any)
  }

  const modules = registry?.modules ?? []
  const frameworks = [...new Set(modules.flatMap(module => module.frontend ?? []))].sort()
  const backends = [...new Set(modules.flatMap(module => module.backend ?? []))].sort()
  const activeBackend = backendLabel(registry?.activeBackend)
  const activeStack = [
    frontendLabels[registry?.activeStack ?? ''] ?? registry?.activeStack,
    activeBackend,
    databaseLabels[registry?.activeDatabase ?? ''],
  ].filter(Boolean).join(' · ')
  const normalizedQuery = query.trim().toLowerCase()
  const filteredModules = modules.filter(module => {
    const compatible = [...(module.frontend ?? []), ...(module.backend ?? [])]
    const matchesQuery = !normalizedQuery || [module.name, ...compatible, ...module.screens].some(value => value.toLowerCase().includes(normalizedQuery))
    const matchesFramework = frameworkFilter === 'All' || (module.frontend ?? []).includes(frameworkFilter)
    const supportedBackends = module.backend ?? []
    const matchesBackend = backendFilter === 'all' ||
      (backendFilter === 'active' ? supportedBackends.length === 0 || Boolean(activeBackend && supportedBackends.includes(activeBackend)) : supportedBackends.length === 0 || supportedBackends.includes(backendFilter))
    return matchesQuery && matchesFramework && matchesBackend
  })

  return (
    <SafeAreaView className="flex-1 bg-[#f3ebe9] dark:bg-[#1e171b]" edges={['top']}>
      <StatusBar style="auto" />
      <View className="border-b border-[#ebe0dd] bg-[#f3ebe9] px-5 py-3.5 dark:border-[#382b31] dark:bg-[#1e171b]">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-3">
            <View className="h-9 w-9 items-center justify-center rounded-xl bg-[#f99e9e]">
              <Text className="text-base font-bold text-[#212121]">P</Text>
            </View>
            <View>
              <Text className="text-sm font-semibold text-[#212121] dark:text-[#f3e4e8]">Pluffy Studio</Text>
              <Text className="text-[13px] text-[#6c625f] dark:text-[#bfaab1]">Arkzen Engine · Expo · v{registry?.engine ?? '1.0.0'}</Text>
            </View>
          </View>
          <View className="flex-row items-center gap-2">
            <View className={`h-2 w-2 rounded-full ${engineAlive ? 'bg-[#25694b] dark:bg-[#7fd4a8]' : 'bg-[#a69a96] dark:bg-[#85727a]'}`} />
            <Text className="text-[13px] text-[#6c625f] dark:text-[#bfaab1]">{engineAlive ? 'Online' : 'Offline'}</Text>
          </View>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName="px-4 py-5 pb-12"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#f99e9e" colors={['#f99e9e']} />
        }
      >
        <View className="mb-4">
          <Text className="text-[28px] font-bold leading-9 text-[#212121] dark:text-[#f3e4e8]">Tatemono shelf</Text>
          <Text className="mt-1 text-sm text-[#6c625f] dark:text-[#bfaab1]">Choose a native project to open.</Text>
        </View>

        <View className="mb-4 rounded-[14px] bg-[#ebe0dd] px-4 py-3 dark:bg-[#382b31]">
          <Text className="text-[13px] text-[#6c625f] dark:text-[#bfaab1]">Active stack</Text>
          <Text className="mt-0.5 text-sm font-medium text-[#212121] dark:text-[#f3e4e8]">{activeStack || 'Waiting for registry'}</Text>
        </View>

        {registryError ? (
          <Text accessibilityRole="alert" className="mb-4 rounded-xl bg-[#fde6e6] px-4 py-3 text-sm text-[#212121] dark:bg-[#44292f] dark:text-[#f3e4e8]">
            {registryError}
          </Text>
        ) : null}
        {metadataUnavailable && (
          <Text className="mb-4 text-sm text-[#6c625f] dark:text-[#bfaab1]">Framework and backend compatibility details are unavailable.</Text>
        )}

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
            {['All', ...frameworks].map(framework => {
              const selected = frameworkFilter === framework
              return (
                <TouchableOpacity
                  key={framework}
                  onPress={() => setFrameworkFilter(framework)}
                  activeOpacity={0.8}
                  className={`min-h-[44px] justify-center rounded-xl border px-3.5 ${selected ? 'border-[#f99e9e] bg-[#f99e9e]' : 'border-[#ebe0dd] bg-[#fbfbfd] dark:border-[#382b31] dark:bg-[#2a2025]'}`}
                >
                  <Text className={`text-sm font-medium ${selected ? 'text-[#212121]' : 'text-[#6c625f] dark:text-[#bfaab1]'}`}>{framework === 'All' ? 'Any framework' : framework}</Text>
                </TouchableOpacity>
              )
            })}
          </View>
        </ScrollView>

        <Text className="mb-2 text-[13px] font-medium text-[#6c625f] dark:text-[#bfaab1]">Backend</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-5">
          <View className="flex-row gap-2 pr-4">
            {([
              ['active', `Active backend (${activeBackend ?? 'unknown'})`],
              ['all', 'Any backend'],
              ...backends.map(backend => [backend, backend]),
            ] as string[][]).map(([value, label]) => {
              const selected = backendFilter === value
              return (
                <TouchableOpacity
                  key={value}
                  onPress={() => setBackendFilter(value)}
                  activeOpacity={0.8}
                  className={`min-h-[44px] justify-center rounded-xl border px-3.5 ${selected ? 'border-[#f99e9e] bg-[#f99e9e]' : 'border-[#ebe0dd] bg-[#fbfbfd] dark:border-[#382b31] dark:bg-[#2a2025]'}`}
                >
                  <Text className={`text-sm font-medium ${selected ? 'text-[#212121]' : 'text-[#6c625f] dark:text-[#bfaab1]'}`}>{label}</Text>
                </TouchableOpacity>
              )
            })}
          </View>
        </ScrollView>

        <View className="mb-3 flex-row items-baseline justify-between">
          <Text className="text-xl font-bold text-[#212121] dark:text-[#f3e4e8]">Entries</Text>
          <Text className="text-sm text-[#6c625f] dark:text-[#bfaab1]">{filteredModules.length} shown</Text>
        </View>

        {loading ? (
          <View className="items-center gap-3 py-12">
            <ActivityIndicator size="small" color="#f99e9e" />
            <Text className="text-sm text-[#6c625f] dark:text-[#bfaab1]">Checking the registry</Text>
          </View>
        ) : !registry ? (
          <View className="rounded-[18px] bg-[#ebe0dd] px-5 py-10 dark:bg-[#382b31]">
            <Text className="text-center text-base font-semibold text-[#212121] dark:text-[#f3e4e8]">Registry unavailable</Text>
          </View>
        ) : registry.modules.length === 0 ? (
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
            {filteredModules.map((tat, index) => (
              <TatemonoCard key={tat.name} tatemono={tat} index={index} cardWidth={cardWidth} onNavigate={handleNavigate} />
            ))}
          </ScrollView>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

// ─── Root ─────────────────────────────────────────────────────────────────────

export default function Index() {
  return <ArkzenHub />
}

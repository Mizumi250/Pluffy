import { useState, useEffect, useCallback } from '@lynx-js/react'
import { LYNX_ROUTES } from './arkzen/generated/app-routes.js'
import { getLynxFrame } from './arkzen/generated/frames.js'

const BACKEND_URL =
  (typeof process !== 'undefined' && process.env && process.env.ARKZEN_BACKEND_URL) ||
  'http://localhost:8000'

interface RegistryModule {
  name:        string
  version:     string
  status:      'active' | 'removed'
  pages:       string[]
  auth:        boolean
  registered:  string
  lastUpdated: string
  frontend?:   string[]
  backend?:    string[]
}

interface RegistryData {
  engine:  string
  project: string
  modules: RegistryModule[]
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

function TatemonoCard({ mod, index, onNavigate }: { mod: RegistryModule; index: number; onNavigate: (mod: string, page: string) => void }) {
  const isActive = mod.status === 'active'
  const pages = mod.pages ?? []
  const firstPage = pages[0] ?? 'index'
  const routeText = firstPage !== 'index' ? '/' + mod.name + '/' + firstPage : '/' + mod.name

  return (
    <view
      bindtap={() => onNavigate(mod.name, firstPage)}
      className="mb-2 w-[320px] flex-shrink-0 rounded-[18px] border border-[#ebe0dd] bg-[#fbfbfd] p-3.5 dark:border-[#382b31] dark:bg-[#2a2025]"
    >
      <view className="h-[158px] justify-between rounded-[14px] bg-[#f3ebe9] p-4 dark:bg-[#382b31]">
        <view className="flex-row items-center justify-between">
          <text className="text-[40px] font-bold leading-[44px] text-[#212121] dark:text-[#f3e4e8]">{String(index + 1).padStart(2, '0')}</text>
          <view className="flex-row items-center gap-2">
            <view className={'h-2 w-2 rounded-full ' + (isActive ? 'bg-[#25694b] dark:bg-[#7fd4a8]' : 'bg-[#a69a96] dark:bg-[#85727a]')} />
            <text className={'text-xs font-medium ' + (isActive ? 'text-[#25694b] dark:text-[#7fd4a8]' : 'text-[#6c625f] dark:text-[#bfaab1]')}>{mod.status}</text>
          </view>
        </view>
        <view>
          <text className="mb-1 text-xs text-[#6c625f] dark:text-[#bfaab1]">{pages.length ? 'FIRST PAGE' : 'PAGES'}</text>
          <text className="text-xl font-bold text-[#212121] dark:text-[#f3e4e8]">{pages[0] ?? 'No pages registered'}</text>
        </view>
        <view className="flex-row items-center justify-between border-t border-[#ebe0dd] pt-2 dark:border-[#45323a]">
          <text className="flex-1 text-xs text-[#6c625f] dark:text-[#bfaab1]">{pages.slice(0, 3).join(' · ') || 'No page routes registered'}</text>
          <text className="ml-2 text-xs text-[#6c625f] dark:text-[#bfaab1]">{pages.length} {pages.length === 1 ? 'page' : 'pages'}</text>
        </view>
      </view>

      <view className="flex-row items-baseline justify-between gap-2 pt-3">
        <text className="flex-1 text-lg font-bold text-[#212121] dark:text-[#f3e4e8]">{mod.name}</text>
        <text className="text-xs text-[#6c625f] dark:text-[#bfaab1]">v{mod.version}</text>
      </view>
      <view className="mt-3 flex-col gap-2">
        <CompatibilityRow label="Frontend" value={mod.frontend?.join(' · ') || 'Framework-neutral'} />
        <CompatibilityRow label="Backend" value={mod.backend?.join(' · ') || 'Backend-neutral'} />
        <CompatibilityRow label="start.js" value="app" />
        {mod.auth && <CompatibilityRow label="Auth" value="Enabled" />}
      </view>
      <view className="mt-3 min-h-[44px] flex-row items-center justify-between border-t border-[#ebe0dd] pt-2 dark:border-[#382b31]">
        <text className="flex-1 text-xs text-[#6c625f] dark:text-[#bfaab1]">{routeText}</text>
        <view className="min-h-[40px] min-w-[72px] items-center justify-center rounded-xl bg-[#f99e9e] px-4">
          <text className="text-sm font-semibold text-[#212121]">Open</text>
        </view>
      </view>
    </view>
  )
}

function CompatibilityRow({ label, value }: { label: string; value: string }) {
  return (
    <view className="flex-row items-start gap-2">
      <text className="w-[76px] text-[13px] text-[#6c625f] dark:text-[#bfaab1]">{label}</text>
      <text className="flex-1 text-sm text-[#212121] dark:text-[#f3e4e8]">{value}</text>
    </view>
  )
}

function EmptyState() {
  return (
    <view className="items-center justify-center rounded-[18px] bg-[#f3ebe9] px-8 py-12 dark:bg-[#382b31]">
      <view className="mb-4 h-14 w-14 items-center justify-center rounded-2xl bg-[#f99e9e]">
        <text className="text-xl font-bold text-[#212121]">01</text>
      </view>
      <text className="mb-1 text-center text-base font-semibold text-[#212121] dark:text-[#f3e4e8]">No native Tatemono yet</text>
      <text className="text-center text-sm leading-5 text-[#6c625f] dark:text-[#bfaab1]">Add a native page Tatemono and run the watcher to see it here.</text>
    </view>
  )
}

export function App() {
  const [registry, setRegistry]       = useState<RegistryData | null>(null)
  const [loading, setLoading]         = useState(true)
  const [engineAlive, setEngineAlive] = useState(false)
  const [registryError, setRegistryError] = useState('')
  const [metadataUnavailable, setMetadataUnavailable] = useState(false)
  const [query, setQuery] = useState('')
  const [frameworkFilter, setFrameworkFilter] = useState('All')
  const [backendFilter, setBackendFilter] = useState('active')
  const [active404, setActive404]     = useState<{ mod: string; page: string } | null>(null)
  const [currentRoute, setCurrentRoute] = useState<{ mod: string; page: string } | null>(null)

  const fetchRegistry = useCallback(() => {
    fetch(BACKEND_URL + '/arkzen/lynx-registry', { headers: { Accept: 'application/json' } })
      .then(res => {
        if (!res.ok) throw new Error(`Lynx registry request failed (${res.status})`)
        setEngineAlive(true)
        setRegistryError('')
        return res.json()
      })
      .then(async (data: RegistryData) => {
        let hubRegistry: HubRegistry | null = null
        try {
          const hubResponse = await fetch(BACKEND_URL + '/arkzen/registry', { headers: { Accept: 'application/json' } })
          if (!hubResponse.ok) throw new Error(`Hub registry request failed (${hubResponse.status})`)
          hubRegistry = await hubResponse.json() as HubRegistry
          setMetadataUnavailable(false)
        } catch {
          setMetadataUnavailable(true)
        }
        const modulesByName = new Map((hubRegistry?.modules ?? []).map(module => [module.name, module]))
        setRegistry({
          ...data,
          activeStack: hubRegistry?.activeStack ?? 'lynx',
          activeBackend: hubRegistry?.activeBackend,
          activeDatabase: hubRegistry?.activeDatabase,
          modules: (data.modules ?? []).map(module => {
            const shared = modulesByName.get(module.name)
            return { ...module, frontend: shared?.frontend ?? ['Lynx'], backend: shared?.backend ?? [] }
          }),
        })
      })
      .catch(reason => {
        setEngineAlive(false)
        setRegistryError(reason instanceof Error ? reason.message : 'Could not load the Lynx registry.')
      })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    fetchRegistry()
    const interval = setInterval(fetchRegistry, 3000)
    return () => clearInterval(interval)
  }, [fetchRegistry])

  const modules = registry?.modules ?? []
  const frameworks = [...new Set(modules.flatMap(module => module.frontend ?? []))].sort()
  const backends = [...new Set(modules.flatMap(module => module.backend ?? []))].sort()
  const activeBackend = backendLabel(registry?.activeBackend)
  const activeStack = [
    frontendLabels[registry?.activeStack ?? ''] ?? registry?.activeStack ?? 'Lynx',
    activeBackend,
    databaseLabels[registry?.activeDatabase ?? ''],
  ].filter(Boolean).join(' · ')
  const normalizedQuery = query.trim().toLowerCase()
  const filteredModules = modules.filter(module => {
    const compatible = [...(module.frontend ?? []), ...(module.backend ?? [])]
    const matchesQuery = !normalizedQuery || [module.name, ...compatible, ...module.pages].some(value => value.toLowerCase().includes(normalizedQuery))
    const matchesFramework = frameworkFilter === 'All' || (module.frontend ?? []).includes(frameworkFilter)
    const supportedBackends = module.backend ?? []
    const matchesBackend = backendFilter === 'all' ||
      (backendFilter === 'active' ? supportedBackends.length === 0 || Boolean(activeBackend && supportedBackends.includes(activeBackend)) : supportedBackends.length === 0 || supportedBackends.includes(backendFilter))
    return matchesQuery && matchesFramework && matchesBackend
  })

  function handleNavigate(mod: string, page: string) {
    const exists = LYNX_ROUTES.some(r => r.module === mod && r.page === page)
    if (exists) {
      setActive404(null)
      setCurrentRoute({ mod, page })
    } else {
      setActive404({ mod, page })
    }
  }

  if (currentRoute) {
    const route = LYNX_ROUTES.find(r => r.module === currentRoute.mod && r.page === currentRoute.page)
    const Page  = route?.component
    const Frame = getLynxFrame(currentRoute.mod)   // undefined unless the tatemono declares @arkzen:native:frame:lynx
    return (
      <page>
        <view style={{ height: '100%' }} className="bg-neutral-50">
          <view className="bg-white border-b border-neutral-100 px-5 py-3 flex-row items-center gap-3">
            <view bindtap={() => setCurrentRoute(null)} className="px-3 py-1.5 rounded-lg bg-neutral-100">
              <text className="text-xs font-medium text-neutral-700">← Hub</text>
            </view>
            <text className="text-xs text-neutral-400">{currentRoute.mod} / {currentRoute.page}</text>
          </view>
          {Page ? (Frame
            ? <Frame module={currentRoute.mod} page={currentRoute.page}><Page /></Frame>
            : <Page />
          ) : (
            <view className="items-center justify-center py-16">
              <text className="text-xs text-neutral-400">Page not found</text>
            </view>
          )}
        </view>
      </page>
    )
  }

  return (
    <page>
      <scroll-view style={{ height: '100%' }} className="bg-[#f3ebe9] dark:bg-[#1e171b]" scroll-orientation="vertical" show-scrollbar={false}>
        <view className="flex-row items-center justify-between border-b border-[#ebe0dd] bg-[#f3ebe9] px-5 py-3.5 dark:border-[#382b31] dark:bg-[#1e171b]">
          <view className="flex-row items-center gap-3">
            <view className="h-9 w-9 items-center justify-center rounded-xl bg-[#f99e9e]">
              <text className="text-base font-bold text-[#212121]">P</text>
            </view>
            <view>
              <text className="text-sm font-semibold text-[#212121] dark:text-[#f3e4e8]">Pluffy Studio</text>
              <text className="text-[13px] text-[#6c625f] dark:text-[#bfaab1]">Arkzen Engine · Lynx · v{registry?.engine ?? '1.0.0'}</text>
            </view>
          </view>
          <view className="flex-row items-center gap-2">
            <view className={'h-2 w-2 rounded-full ' + (engineAlive ? 'bg-[#25694b] dark:bg-[#7fd4a8]' : 'bg-[#a69a96] dark:bg-[#85727a]')} />
            <text className="text-[13px] text-[#6c625f] dark:text-[#bfaab1]">{engineAlive ? 'Online' : 'Offline'}</text>
          </view>
        </view>

        <view className="px-4 py-5 pb-12">
          <view className="mb-4">
            <text className="text-[28px] font-bold leading-9 text-[#212121] dark:text-[#f3e4e8]">Tatemono shelf</text>
            <text className="mt-1 text-sm text-[#6c625f] dark:text-[#bfaab1]">Choose a native project to open.</text>
          </view>

          <view className="mb-4 rounded-[14px] bg-[#ebe0dd] px-4 py-3 dark:bg-[#382b31]">
            <text className="text-[13px] text-[#6c625f] dark:text-[#bfaab1]">Active stack</text>
            <text className="mt-0.5 text-sm font-medium text-[#212121] dark:text-[#f3e4e8]">{activeStack}</text>
          </view>

          {registryError ? (
            <view className="mb-4 rounded-xl bg-[#fde6e6] px-4 py-3 dark:bg-[#44292f]">
              <text className="text-sm text-[#212121] dark:text-[#f3e4e8]">{registryError}</text>
            </view>
          ) : metadataUnavailable ? (
            <text className="mb-4 text-sm text-[#6c625f] dark:text-[#bfaab1]">Framework and backend compatibility details are unavailable.</text>
          ) : null}

          <input
            default-value={query}
            bindinput={event => setQuery(event.detail.value)}
            placeholder="Search name, framework or page"
            className="mb-4 h-12 rounded-[14px] border border-[#ebe0dd] bg-[#fbfbfd] px-4 text-sm text-[#212121] dark:border-[#382b31] dark:bg-[#2a2025] dark:text-[#f3e4e8]"
            accessibility-label="Search Tatemono, framework or page"
          />

          <text className="mb-2 text-[13px] font-medium text-[#6c625f] dark:text-[#bfaab1]">Framework</text>
          <scroll-view className="mb-4" scroll-orientation="horizontal" show-scrollbar={false}>
            <view className="flex-row gap-2">
              {['All', ...frameworks].map(framework => {
                const selected = frameworkFilter === framework
                return (
                  <view
                    key={framework}
                    bindtap={() => setFrameworkFilter(framework)}
                    className={'min-h-[44px] justify-center rounded-xl border px-3.5 ' + (selected ? 'border-[#f99e9e] bg-[#f99e9e]' : 'border-[#ebe0dd] bg-[#fbfbfd] dark:border-[#382b31] dark:bg-[#2a2025]')}
                  >
                    <text className={'text-sm font-medium ' + (selected ? 'text-[#212121]' : 'text-[#6c625f] dark:text-[#bfaab1]')}>{framework === 'All' ? 'Any framework' : framework}</text>
                  </view>
                )
              })}
            </view>
          </scroll-view>

          <text className="mb-2 text-[13px] font-medium text-[#6c625f] dark:text-[#bfaab1]">Backend</text>
          <scroll-view className="mb-5" scroll-orientation="horizontal" show-scrollbar={false}>
            <view className="flex-row gap-2">
              {([
                ['active', `Active backend (${activeBackend ?? 'unknown'})`],
                ['all', 'Any backend'],
                ...backends.map(backend => [backend, backend]),
              ] as string[][]).map(([value, label]) => {
                const selected = backendFilter === value
                return (
                  <view
                    key={value}
                    bindtap={() => setBackendFilter(value)}
                    className={'min-h-[44px] justify-center rounded-xl border px-3.5 ' + (selected ? 'border-[#f99e9e] bg-[#f99e9e]' : 'border-[#ebe0dd] bg-[#fbfbfd] dark:border-[#382b31] dark:bg-[#2a2025]')}
                  >
                    <text className={'text-sm font-medium ' + (selected ? 'text-[#212121]' : 'text-[#6c625f] dark:text-[#bfaab1]')}>{label}</text>
                  </view>
                )
              })}
            </view>
          </scroll-view>

          <view className="mb-3 flex-row items-baseline justify-between">
            <text className="text-xl font-bold text-[#212121] dark:text-[#f3e4e8]">Entries</text>
            <text className="text-sm text-[#6c625f] dark:text-[#bfaab1]">{filteredModules.length} shown</text>
          </view>

          {active404 && (
            <view className="mb-3 rounded-xl bg-[#fde6e6] px-4 py-3 dark:bg-[#44292f]">
              <text className="text-sm text-[#212121] dark:text-[#f3e4e8]">No registered page for {active404.mod}/{active404.page}</text>
            </view>
          )}

          {loading ? (
            <view className="items-center rounded-[18px] bg-[#ebe0dd] py-12 dark:bg-[#382b31]">
              <text className="text-sm text-[#6c625f] dark:text-[#bfaab1]">Checking the registry</text>
            </view>
          ) : registryError && modules.length === 0 ? (
            <view className="items-center rounded-[18px] bg-[#ebe0dd] px-5 py-12 dark:bg-[#382b31]">
              <text className="text-base font-semibold text-[#212121] dark:text-[#f3e4e8]">Registry unavailable</text>
            </view>
          ) : modules.length === 0 ? (
            <EmptyState />
          ) : filteredModules.length === 0 ? (
            <view className="items-center rounded-[18px] bg-[#ebe0dd] px-5 py-10 dark:bg-[#382b31]">
              <text className="text-sm text-[#6c625f] dark:text-[#bfaab1]">No Tatemono match those filters.</text>
            </view>
          ) : (
            <scroll-view className="mb-2" scroll-orientation="horizontal" show-scrollbar={true}>
              <view className="flex-row gap-3 pr-4">
                {filteredModules.map((mod, index) => <TatemonoCard key={mod.name} mod={mod} index={index} onNavigate={handleNavigate} />)}
              </view>
            </scroll-view>
          )}
        </view>
      </scroll-view>
    </page>
  )
}

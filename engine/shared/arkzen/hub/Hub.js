import {
  activeBackendLabel,
  frontendTarget,
  matchesHubFilters,
  startModesOf,
  TARGET_KIND_LABELS,
  TARGET_KIND_OPTIONS,
  targetKindsOf,
} from './filters.js'

const styles = `
.arkhub{--ink:#212121;--bg:#f3ebe9;--surface:#fbfbfd;--secondary:#f3ebe9;--secondary-2:#ebe0dd;--primary:#f99e9e;--primary-press:#f58a8a;--primary-soft:#fde6e6;--on-primary:#212121;--muted:#6c625f;--line:#ebe0dd;--ok:#25694b;--err:#b02f2f;--shadow:0 1px 2px rgba(74,48,42,.05),0 6px 18px rgba(74,48,42,.07);min-height:100vh;padding:24px;background:var(--bg);color:var(--ink);color-scheme:light;font:16px/1.5 system-ui,-apple-system,"Segoe UI Variable Text","Segoe UI",sans-serif}
.arkhub[data-theme=dark]{--ink:#f3e4e8;--bg:#1e171b;--surface:#2a2025;--secondary:#382b31;--secondary-2:#45323a;--primary:#f99e9e;--primary-press:#fbb3b3;--primary-soft:#44292f;--on-primary:#212121;--muted:#bfaab1;--line:#382b31;--ok:#7fd4a8;--err:#ff8a8a;--shadow:0 1px 2px rgba(0,0,0,.28),0 6px 18px rgba(0,0,0,.3);color-scheme:dark}
@media(prefers-color-scheme:dark){.arkhub[data-theme=auto]{--ink:#f3e4e8;--bg:#1e171b;--surface:#2a2025;--secondary:#382b31;--secondary-2:#45323a;--primary:#f99e9e;--primary-press:#fbb3b3;--primary-soft:#44292f;--on-primary:#212121;--muted:#bfaab1;--line:#382b31;--ok:#7fd4a8;--err:#ff8a8a;--shadow:0 1px 2px rgba(0,0,0,.28),0 6px 18px rgba(0,0,0,.3);color-scheme:dark}}
.arkhub *{box-sizing:border-box}.arkhub button,.arkhub input,.arkhub select{font:inherit;color:inherit}.arkhub button{cursor:pointer}
.arkhub-shell{max-width:1320px;min-height:calc(100vh - 48px);margin:auto;overflow:hidden;border-radius:22px;background:var(--surface);box-shadow:var(--shadow)}
.arkhub button:focus-visible,.arkhub input:focus-visible,.arkhub select:focus-visible,.arkhub-rail:focus-visible{outline:3px solid var(--primary);outline-offset:3px}
.arkhub-header{display:flex;align-items:center;justify-content:space-between;gap:20px;padding:16px 28px;border-bottom:1px solid var(--line)}
.arkhub-brand{display:flex;align-items:center;gap:10px;font-family:"Zen Maru Gothic","Hiragino Maru Gothic ProN","Yu Gothic UI",system-ui,sans-serif;font-size:17px;font-weight:700}
.arkhub-mark{width:24px;height:24px;color:var(--primary);flex:none}.arkhub-version{color:var(--muted);font-size:13px}
.arkhub-head-actions{display:flex;align-items:center;gap:16px}.arkhub-online{display:flex;align-items:center;gap:8px;color:var(--muted);font-size:14px}.arkhub-dot{width:9px;height:9px;border-radius:50%;background:var(--ok);flex:none}.arkhub-dot.is-offline{background:var(--err)}
.arkhub-theme{min-width:44px;min-height:44px;padding:0 12px;border:0;border-radius:12px;background:var(--secondary);font-size:14px}.arkhub-theme:hover{background:var(--secondary-2)}
.arkhub-main{padding:30px 32px 36px}.arkhub-intro{display:flex;align-items:flex-end;justify-content:space-between;gap:24px}.arkhub-title{margin:0;font:700 30px/1.2 "Zen Maru Gothic","Hiragino Maru Gothic ProN","Yu Gothic UI",system-ui,sans-serif;letter-spacing:-.02em}.arkhub-subtitle{margin:6px 0 0;color:var(--muted);font-size:15px}
.arkhub-current{max-width:430px;padding:10px 14px;border-radius:14px;background:var(--secondary);color:var(--muted);font-size:14px;text-align:right}.arkhub-current strong{color:var(--ink);font-weight:600}
.arkhub-controls{display:grid;grid-template-columns:minmax(220px,1fr) repeat(3,minmax(135px,190px));gap:12px;margin-top:24px}
.arkhub-control{display:grid;gap:5px;min-width:0}.arkhub-control-label{color:var(--muted);font-size:13px}
.arkhub-search,.arkhub-filter{width:100%;height:46px;border:1px solid var(--line);border-radius:14px;background:var(--surface);color:var(--ink);outline:none}
.arkhub-search{padding:0 14px}.arkhub-search::placeholder{color:var(--muted);opacity:1}.arkhub-filter{padding:0 12px}.arkhub-search:focus-visible,.arkhub-filter:focus-visible{border-color:var(--primary)}
.arkhub-rail-heading{display:flex;align-items:center;justify-content:space-between;gap:16px;margin:28px 0 12px}.arkhub-rail-title{display:flex;align-items:baseline;gap:10px}.arkhub-rail-title h2{margin:0;font:700 20px/1.3 "Zen Maru Gothic","Hiragino Maru Gothic ProN","Yu Gothic UI",system-ui,sans-serif}.arkhub-total{color:var(--muted);font-size:14px}
.arkhub-rail-actions{display:flex;gap:8px}.arkhub-rail-button{min-width:44px;min-height:44px;padding:0 12px;border:0;border-radius:12px;background:var(--secondary);color:var(--ink);font-size:14px}.arkhub-rail-button:hover{background:var(--secondary-2)}
.arkhub-rail{display:flex;gap:16px;overflow-x:auto;padding:2px 2px 14px;scroll-snap-type:x mandatory;scrollbar-color:var(--primary) var(--secondary);scrollbar-width:thin}
.arkhub-card{display:flex;flex:0 0 clamp(286px,29vw,360px);flex-direction:column;min-width:0;scroll-snap-align:start;padding:14px;border:1px solid var(--line);border-radius:18px;background:var(--surface)}
.arkhub-cover{display:flex;min-height:158px;flex-direction:column;justify-content:space-between;overflow:hidden;padding:15px;border-radius:14px;background:var(--secondary)}
.arkhub-cover-top,.arkhub-cover-bottom{display:flex;align-items:center;justify-content:space-between;gap:12px;color:var(--muted);font-size:12px}
.arkhub-cover-index{color:var(--ink);font:700 42px/1 "Zen Maru Gothic","Hiragino Maru Gothic ProN","Yu Gothic UI",system-ui,sans-serif}
.arkhub-cover-kicker{color:var(--muted);font-size:12px}.arkhub-cover-page{overflow:hidden;color:var(--ink);font:700 23px/1.2 "Zen Maru Gothic","Hiragino Maru Gothic ProN","Yu Gothic UI",system-ui,sans-serif;text-overflow:ellipsis;white-space:nowrap}
.arkhub-cover-bottom{padding-top:8px;border-top:1px solid var(--line)}.arkhub-cover-pages{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.arkhub-card-heading{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin-top:13px}.arkhub-name{overflow:hidden;margin:0;font:700 20px/1.25 "Zen Maru Gothic","Hiragino Maru Gothic ProN","Yu Gothic UI",system-ui,sans-serif;text-overflow:ellipsis;white-space:nowrap}.arkhub-ver{flex:none;color:var(--muted);font-size:13px}
.arkhub-status{color:var(--muted);font-size:13px}.arkhub-status.active{color:var(--ok)}.arkhub-status.removed,.arkhub-status.error{color:var(--err)}
.arkhub-compat{display:grid;gap:5px;margin-top:12px}.arkhub-compat-row{display:grid;grid-template-columns:76px minmax(0,1fr);gap:8px;color:var(--ink);font-size:14px}.arkhub-compat-label{color:var(--muted)}
.arkhub-runtime{margin-top:10px;padding:8px 10px;border-radius:10px;background:var(--primary-soft);color:var(--ink);font-size:13px}.arkhub-runtime strong{font-weight:600}
.arkhub-actions{display:flex;gap:8px;margin-top:auto;padding-top:14px}.arkhub-open,.arkhub-copy{display:flex;min-height:44px;align-items:center;justify-content:center;border:0;border-radius:12px;text-decoration:none;font-size:14px;font-weight:600}
.arkhub-open{flex:1;background:var(--primary);color:var(--on-primary)}.arkhub-open:hover{background:var(--primary-press)}.arkhub-copy{min-width:76px;padding:0 12px;background:var(--secondary);color:var(--ink)}.arkhub-copy:hover{background:var(--secondary-2)}
.arkhub-state{width:100%;padding:36px 20px;border-radius:14px;background:var(--secondary);color:var(--muted);text-align:center}.arkhub-state-title{margin:0;color:var(--ink);font:700 20px/1.3 "Zen Maru Gothic","Hiragino Maru Gothic ProN","Yu Gothic UI",system-ui,sans-serif}.arkhub-state-sub{margin:6px 0 0;font-size:14px}
.arkhub-error{margin-top:18px;padding:12px 14px;border-radius:12px;background:var(--primary-soft);color:var(--ink);font-size:14px}
@media(max-width:980px){.arkhub-main{padding:26px 24px 32px}.arkhub-controls{grid-template-columns:repeat(3,minmax(0,1fr))}.arkhub-control:first-child{grid-column:1/-1}.arkhub-card{flex-basis:320px}}
@media(max-width:640px){.arkhub{padding:0}.arkhub-shell{min-height:100vh;border-radius:0;box-shadow:none}.arkhub-header{padding:12px 16px}.arkhub-head-actions{gap:8px}.arkhub-online{font-size:13px}.arkhub-main{padding:24px 16px 28px}.arkhub-intro{align-items:flex-start;flex-direction:column;gap:12px}.arkhub-title{font-size:28px}.arkhub-current{width:100%;max-width:none;text-align:left}.arkhub-controls{grid-template-columns:1fr;gap:10px;margin-top:18px}.arkhub-control:first-child{grid-column:auto}.arkhub-rail-heading{margin-top:22px}.arkhub-card{flex-basis:min(84vw,340px)}.arkhub-rail-button{min-width:44px;padding:0 10px}}
@media(prefers-reduced-motion:reduce){.arkhub-rail{scroll-behavior:auto}}
`

const frontendLabels = {
  nextjs: 'Next.js',
  'react-vite': 'React + Vite',
  'react-inertia': 'React + Inertia',
  'vue-inertia': 'Vue + Inertia',
  astro: 'Astro',
  'tanstack-start': 'TanStack Start',
  vue: 'Vue + Vite',
  svelte: 'Svelte + Vite',
  angular: 'Angular',
  nuxt: 'Nuxt',
  sveltekit: 'SvelteKit',
  expo: 'Expo',
  'react-native': 'React Native',
  lynx: 'Lynx',
  tauri: 'Tauri',
  electron: 'Electron',
}
const databaseLabels = { sqlite: 'SQLite', pgsql: 'PostgreSQL' }

export function createArkzenHub(React, { registryPath = '/api/arkzen/registry', platform = '' } = {}) {
  const h = React.createElement
  const initialTarget = frontendTarget(platform)

  return function ArkzenHub() {
    const [registry, setRegistry] = React.useState(null)
    const [query, setQuery] = React.useState('')
    const [targetFilter, setTargetFilter] = React.useState(initialTarget)
    const [frontendFilter, setFrontendFilter] = React.useState('all')
    const [backendFilter, setBackendFilter] = React.useState('active')
    const [loading, setLoading] = React.useState(true)
    const [error, setError] = React.useState('')
    const [theme, setTheme] = React.useState('auto')
    const railRef = React.useRef(null)

    React.useEffect(() => {
      let mounted = true
      const load = async () => {
        try {
          const response = await fetch(registryPath)
          if (!response.ok) throw new Error(`Registry request failed (${response.status})`)
          const data = await response.json()
          if (mounted) {
            setRegistry(data)
            setError('')
          }
        } catch (reason) {
          if (mounted) setError(reason instanceof Error ? reason.message : 'Could not load registry')
        } finally {
          if (mounted) setLoading(false)
        }
      }
      void load()
      const timer = setInterval(load, 3000)
      return () => {
        mounted = false
        clearInterval(timer)
      }
    }, [])

    React.useEffect(() => {
      try {
        const savedTheme = window.localStorage.getItem('pluffy-theme')
        if (savedTheme === 'light' || savedTheme === 'dark') setTheme(savedTheme)
      } catch {
        // The system theme remains available when storage is disabled.
      }
    }, [])

    const modules = registry?.modules ?? []
    const targetModules = modules.filter(module => matchesHubFilters(module, { target: targetFilter }))
    const frontendNames = [...new Set(targetModules.flatMap(module => module.frontend ?? []))]
      .filter(name => targetFilter === 'all' || frontendTarget(name) === targetFilter)
      .sort()
    const backendNames = [...new Set(targetModules.flatMap(module => module.backend ?? []))].sort()
    const normalizedQuery = query.trim().toLowerCase()
    const filtered = modules.filter(module => {
      const names = [...(module.frontend ?? []), ...(module.backend ?? [])]
      const pages = module.pages ?? []
      const matchesQuery = !normalizedQuery || [module.name, ...names, ...pages].some(name => name.toLowerCase().includes(normalizedQuery))
      return matchesQuery && matchesHubFilters(module, {
        target: targetFilter,
        frontend: frontendFilter,
        backend: backendFilter,
        activeBackend: registry?.activeBackend,
      })
    })
    const activeStack = [
      frontendLabels[registry?.activeStack] ?? (registry?.activeStack || platform),
      activeBackendLabel(registry?.activeBackend),
      databaseLabels[registry?.activeDatabase],
    ].filter(Boolean).join(' · ')

    const cards = filtered.map((module, index) => {
      const frontend = module.frontend ?? []
      const backend = module.backend ?? []
      const targetKinds = targetKindsOf(module)
      const startModes = startModesOf(module)
      const pages = module.pages ?? []
      const status = module.status ?? 'active'
      const firstPage = pages[0] ?? 'No page routes'
      const formatList = values => values.length ? values.join(' · ') : 'Not declared'
      const compatibilityRow = (label, value) => h('div', { className: 'arkhub-compat-row', key: label },
        h('span', { className: 'arkhub-compat-label' }, label),
        h('span', null, value),
      )

      return h('article', { className: 'arkhub-card', key: module.name },
        h('div', { className: 'arkhub-cover' },
          h('div', { className: 'arkhub-cover-top' },
            h('span', { className: 'arkhub-cover-index' }, String(index + 1).padStart(2, '0')),
            h('span', null, 'ENTRY'),
          ),
          h('div', null,
            h('div', { className: 'arkhub-cover-kicker' }, pages.length ? 'FIRST PAGE' : 'PAGE ROUTES'),
            h('div', { className: 'arkhub-cover-page', title: firstPage }, firstPage),
          ),
          h('div', { className: 'arkhub-cover-bottom' },
            h('span', { className: 'arkhub-cover-pages', title: pages.join(' · ') }, pages.length ? pages.slice(0, 3).join(' · ') : 'No page routes registered'),
            h('span', null, `${pages.length} ${pages.length === 1 ? 'page' : 'pages'}`),
          ),
        ),
        h('div', { className: 'arkhub-card-heading' },
          h('h3', { className: 'arkhub-name', title: module.name }, module.name),
          h('span', { className: `arkhub-status ${status}` }, status),
        ),
        h('div', { className: 'arkhub-ver' }, module.version ? `v${module.version}` : 'Version not set'),
        h('div', { className: 'arkhub-compat' },
          compatibilityRow('Target', formatList(targetKinds.map(kind => TARGET_KIND_LABELS[kind] ?? kind))),
          compatibilityRow('Frontend', frontend.length ? frontend.join(' · ') : 'Framework-neutral'),
          compatibilityRow('Backend', backend.length ? backend.join(' · ') : 'Backend-neutral'),
        ),
        h('div', { className: 'arkhub-runtime' },
          h('strong', null, 'start.js'),
          ` · ${startModes.length ? startModes.join(' · ') : 'Not listed'}`,
        ),
        h('div', { className: 'arkhub-actions' },
          h('a', { className: 'arkhub-open', href: `/${module.name}`, target: '_blank', rel: 'noreferrer' }, 'Open'),
          h('button', { className: 'arkhub-copy', type: 'button', onClick: () => navigator.clipboard.writeText(module.name), 'aria-label': `Copy ${module.name}` }, 'Copy'),
        ),
      )
    })

    const connected = Boolean(registry) && !error
    const engineStatus = connected ? 'Engine online' : error ? 'Engine offline' : 'Connecting'
    const toggleTheme = () => {
      const systemDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
      const currentDark = theme === 'dark' || (theme === 'auto' && systemDark)
      const nextTheme = currentDark ? 'light' : 'dark'
      setTheme(nextTheme)
      try {
        window.localStorage.setItem('pluffy-theme', nextTheme)
      } catch {
        // The in-memory theme still applies when storage is disabled.
      }
    }
    const scrollRail = direction => {
      const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
      railRef.current?.scrollBy({ left: direction * 360, behavior: reducedMotion ? 'auto' : 'smooth' })
    }
    const state = loading
      ? h('div', { className: 'arkhub-state', role: 'status' },
        h('h2', { className: 'arkhub-state-title' }, 'Checking the registry'),
        h('p', { className: 'arkhub-state-sub' }, 'Tatemono will appear here when the engine responds.'),
      )
      : error && !registry
        ? h('div', { className: 'arkhub-state', role: 'status' },
          h('h2', { className: 'arkhub-state-title' }, 'Registry unavailable'),
          h('p', { className: 'arkhub-state-sub' }, error),
        )
        : filtered.length
          ? cards
          : h('div', { className: 'arkhub-state' },
            h('h2', { className: 'arkhub-state-title' }, modules.length ? 'No matching Tatemono' : 'No Tatemono registered'),
            h('p', { className: 'arkhub-state-sub' }, modules.length ? 'Change the search or filters to see other entries.' : 'Register a Tatemono to add it to this shelf.'),
          )

    return h('main', { className: 'arkhub', 'data-theme': theme },
      h('style', null, styles),
      h('div', { className: 'arkhub-shell' },
        h('header', { className: 'arkhub-header' },
          h('div', null,
            h('div', { className: 'arkhub-brand' },
              h('svg', { className: 'arkhub-mark', viewBox: '0 0 32 32', 'aria-hidden': true },
                [0, 72, 144, 216, 288].map(angle => h('path', {
                  key: angle,
                  d: 'M16 3C11 4 11 10 16 15C21 10 21 4 16 3Z',
                  fill: 'currentColor',
                  transform: `rotate(${angle} 16 16)`,
                })),
              ),
              h('span', null, 'Pluffy Studio'),
            ),
            h('div', { className: 'arkhub-version' }, `Tatemono index · engine v${registry?.engine ?? '—'}${platform ? ` · ${platform}` : ''}`),
          ),
          h('div', { className: 'arkhub-head-actions' },
            h('div', { className: 'arkhub-online', 'aria-live': 'polite' },
              h('span', { className: `arkhub-dot${connected ? '' : ' is-offline'}`, 'aria-hidden': true }),
              engineStatus,
            ),
            h('button', { className: 'arkhub-theme', type: 'button', onClick: toggleTheme, 'aria-label': 'Toggle color theme' }, 'Theme'),
          ),
        ),
        h('section', { className: 'arkhub-main' },
          h('div', { className: 'arkhub-intro' },
            h('div', null,
              h('h1', { className: 'arkhub-title' }, 'Tatemono shelf'),
              h('p', { className: 'arkhub-subtitle' }, 'Find a project to open.'),
            ),
            h('div', { className: 'arkhub-current' },
              h('strong', null, 'Active stack'),
              ` · ${activeStack || 'Waiting for registry'}`,
            ),
          ),
          h('div', { className: 'arkhub-controls' },
            h('label', { className: 'arkhub-control' },
              h('span', { className: 'arkhub-control-label' }, 'Search'),
              h('input', {
                className: 'arkhub-search',
                type: 'search',
                value: query,
                onChange: event => setQuery(event.target.value),
                placeholder: 'Name, framework or page',
                'aria-label': 'Search Tatemono, framework or page',
              }),
            ),
            h('label', { className: 'arkhub-control' },
              h('span', { className: 'arkhub-control-label' }, 'Target'),
              h('select', {
                className: 'arkhub-filter',
                value: targetFilter,
                onChange: event => {
                  setTargetFilter(event.target.value)
                  setFrontendFilter('all')
                },
                'aria-label': 'Filter by target',
              }, TARGET_KIND_OPTIONS.map(([value, label]) => h('option', { value, key: value }, label))),
            ),
            h('label', { className: 'arkhub-control' },
              h('span', { className: 'arkhub-control-label' }, 'Framework'),
              h('select', {
                className: 'arkhub-filter',
                value: frontendFilter,
                onChange: event => setFrontendFilter(event.target.value),
                'aria-label': 'Filter by frontend framework',
              }, [
                h('option', { value: 'all', key: 'all' }, 'Any framework'),
                ...frontendNames.map(name => h('option', { value: name, key: name }, name)),
              ]),
            ),
            h('label', { className: 'arkhub-control' },
              h('span', { className: 'arkhub-control-label' }, 'Backend'),
              h('select', {
                className: 'arkhub-filter',
                value: backendFilter,
                onChange: event => setBackendFilter(event.target.value),
                'aria-label': 'Filter by backend',
              }, [
                h('option', { value: 'active', key: 'active' }, `Active backend (${activeBackendLabel(registry?.activeBackend) ?? 'unknown'})`),
                h('option', { value: 'all', key: 'all' }, 'Any backend'),
                ...backendNames.map(name => h('option', { value: name, key: name }, name)),
              ]),
            ),
          ),
          error && registry ? h('div', { className: 'arkhub-error', role: 'status' }, error) : null,
          h('div', { className: 'arkhub-rail-heading' },
            h('div', { className: 'arkhub-rail-title' },
              h('h2', null, 'Entries'),
              h('span', { className: 'arkhub-total' }, `${filtered.length} shown`),
            ),
            h('div', { className: 'arkhub-rail-actions' },
              h('button', { className: 'arkhub-rail-button', type: 'button', onClick: () => scrollRail(-1), 'aria-label': 'Scroll to previous entries' }, 'Previous'),
              h('button', { className: 'arkhub-rail-button', type: 'button', onClick: () => scrollRail(1), 'aria-label': 'Scroll to next entries' }, 'Next'),
            ),
          ),
          h('div', { className: 'arkhub-rail', ref: railRef, tabIndex: 0, role: 'region', 'aria-label': 'Tatemono entries' }, state),
        ),
      ),
    )
  }
}

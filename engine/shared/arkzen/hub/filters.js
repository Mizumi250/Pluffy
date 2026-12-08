export const TARGET_KIND_OPTIONS = [
  ['all', 'All targets'],
  ['web', 'Web'],
  ['mobile', 'Mobile app'],
  ['desktop', 'Desktop app'],
  ['game', 'Games'],
  ['terminal', 'Terminal'],
  ['os', 'OS / firmware'],
  ['package', 'Packages'],
  ['extension', 'Extensions'],
  ['backend', 'Backend only'],
  ['unknown', 'Unclassified'],
]

export const FRONTEND_TARGETS = {
  web: ['Next.js', 'React + Vite', 'React + Inertia', 'Astro', 'TanStack Start', 'Vue + Vite', 'Vue + Inertia', 'Svelte + Vite', 'Angular', 'Nuxt', 'SvelteKit'],
  mobile: ['Expo', 'React Native', 'Lynx'],
  desktop: ['Tauri', 'Electron'],
}

export const TARGET_KIND_LABELS = Object.fromEntries(
  TARGET_KIND_OPTIONS.filter(([value]) => value !== 'all'),
)

const BACKEND_LABELS = {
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

export function classifyTatemonoTargets(source, frontend = [], backend = []) {
  const kinds = new Set()
  const startModes = new Set()

  if (frontend.some(name => FRONTEND_TARGETS.web.includes(name))) {
    kinds.add('web')
    startModes.add('web')
  }
  if (frontend.some(name => FRONTEND_TARGETS.mobile.includes(name))) {
    kinds.add('mobile')
    startModes.add('app')
  }
  if (frontend.some(name => FRONTEND_TARGETS.desktop.includes(name))) {
    kinds.add('desktop')
    startModes.add('desktop')
  }

  if (/@arkzen:(?:godot|unity|unreal):project\b/.test(source)) kinds.add('game')
  if (/@arkzen:term:project\b/.test(source)) kinds.add('terminal')
  if (/@arkzen:os:project\b/.test(source)) kinds.add('os')
  if (/@arkzen:pkg:project\b/.test(source)) kinds.add('package')
  if (/@arkzen:ext:project\b/.test(source)) kinds.add('extension')

  if (!kinds.size) kinds.add(backend.length ? 'backend' : 'unknown')

  return {
    targetKinds: [...kinds],
    startModes: [...startModes],
  }
}

export function targetKindsOf(module) {
  if (Array.isArray(module?.targetKinds) && module.targetKinds.length) return module.targetKinds
  const kinds = Object.entries(FRONTEND_TARGETS)
    .filter(([, labels]) => (module?.frontend ?? []).some(name => labels.includes(name)))
    .map(([kind]) => kind)
  if (!kinds.length) kinds.push((module?.backend ?? []).length ? 'backend' : 'unknown')
  return kinds
}

export function startModesOf(module) {
  if (Array.isArray(module?.startModes)) return module.startModes
  return Object.entries(FRONTEND_TARGETS)
    .filter(([, labels]) => (module?.frontend ?? []).some(name => labels.includes(name)))
    .map(([kind]) => kind === 'mobile' ? 'app' : kind)
}

export function matchesTargetKind(module, selected) {
  return selected === 'all' || targetKindsOf(module).includes(selected)
}

export function activeBackendLabel(activeBackend) {
  return BACKEND_LABELS[activeBackend] ?? null
}

export function matchesBackendFilter(module, selected, activeBackend) {
  if (selected === 'all') return true
  const backend = selected === 'active' ? activeBackendLabel(activeBackend) : selected
  const supported = module?.backend ?? []
  return supported.length === 0 || Boolean(backend && supported.includes(backend))
}

export function matchesHubFilters(module, { target = 'all', frontend = 'all', backend = 'active', activeBackend } = {}) {
  return matchesTargetKind(module, target) &&
    (frontend === 'all' || (module?.frontend ?? []).includes(frontend)) &&
    matchesBackendFilter(module, backend, activeBackend)
}

export function frontendTarget(framework) {
  for (const [kind, labels] of Object.entries(FRONTEND_TARGETS)) {
    if (labels.includes(framework)) return kind
  }
  return 'all'
}

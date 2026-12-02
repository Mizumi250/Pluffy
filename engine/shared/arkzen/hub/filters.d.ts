export interface HubFilterModule {
  targetKinds?: string[]
  frontend?: string[]
  backend?: string[]
}

export interface HubFilterOptions {
  target?: string
  frontend?: string
  backend?: string
  activeBackend?: string
}

export const TARGET_KIND_OPTIONS: [string, string][]
export const TARGET_KIND_LABELS: Record<string, string>
export const FRONTEND_TARGETS: Record<'web' | 'mobile' | 'desktop', string[]>

export function classifyTatemonoTargets(
  source: string,
  frontend?: string[],
  backend?: string[],
): { targetKinds: string[]; startModes: string[] }
export function targetKindsOf(module: HubFilterModule): string[]
export function startModesOf(module: HubFilterModule): string[]
export function matchesTargetKind(module: HubFilterModule, selected: string): boolean
export function activeBackendLabel(activeBackend?: string): string | null
export function matchesBackendFilter(module: HubFilterModule, selected: string, activeBackend?: string): boolean
export function matchesHubFilters(module: HubFilterModule, options?: HubFilterOptions): boolean
export function frontendTarget(framework: string): string

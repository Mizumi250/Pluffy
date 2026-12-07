// ============================================================
// ARKZEN ENGINE — RUNTIME CONFIG (Vue+Vite stack)
// arkzen/core/lib/config.ts
//
// Holds the active tatemono's @arkzen:web:config values. Each generated
// page wrapper calls setArkzenConfig(<web:config>) before it renders.
// Built-in components read their defaults from here, so web:config
// takes effect without passing props:
//   modal.borderRadius / backdrop / animation   → Modal
//   toast.position / duration                    → ToastProvider / useToast
//   table.striped / hoverable / border           → Table
//   breadcrumb.separator / style                 → Breadcrumb
//   dialog.size / animation                      → Dialog
//   layout.<name>.className / container          → applied by the page wrapper
// An explicit prop always wins over web:config.
// ============================================================

import { shallowRef } from 'vue'
import type { ArkzenConfigOverride } from '../../types'

const current = shallowRef<ArkzenConfigOverride>({})

export function setArkzenConfig(config: ArkzenConfigOverride | null | undefined): void {
  current.value = config ?? {}
}

export function getArkzenConfig(): ArkzenConfigOverride {
  return current.value
}

/** Reactive config (a shallow ref). */
export function useArkzenConfig() {
  return current
}

// ============================================================
// ARKZEN ENGINE — RUNTIME CONFIG (Angular stack)
// arkzen/core/lib/config.ts
//
// Holds the active tatemono's @arkzen:web:config values. Each generated
// page wrapper calls setArkzenConfig(<web:config>) before it renders.
// Built-in components read their defaults from here, so web:config
// takes effect without passing inputs:
//   modal.borderRadius / backdrop / animation   → Modal
//   toast.position / duration                    → ToastProvider / useToast
//   table.striped / hoverable / border           → Table
//   breadcrumb.separator / style                 → Breadcrumb
//   dialog.size / animation                      → Dialog
//   layout.<name>.className / container          → applied by the page wrapper
// An explicit input always wins over web:config.
//
// useArkzenConfig() returns a signal-backed holder; read `.value`
// (reactive inside templates, computed() and effect()).
// ============================================================

import { signal } from '@angular/core'
import type { ArkzenConfigOverride } from '../../types'

const current = signal<ArkzenConfigOverride>({})

export function setArkzenConfig(config: ArkzenConfigOverride | null | undefined): void {
  current.set(config ?? {})
}

export function getArkzenConfig(): ArkzenConfigOverride {
  return current()
}

/** Reactive config holder: useArkzenConfig().value.modal … */
export function useArkzenConfig(): { readonly value: ArkzenConfigOverride } {
  return { get value() { return current() } }
}

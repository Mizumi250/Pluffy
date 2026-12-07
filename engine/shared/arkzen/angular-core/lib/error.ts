// ============================================================
// ARKZEN ENGINE — error state (Angular stack)
// ArkzenErrorHandler replaces Angular's ErrorHandler: it logs the error and
// records it in a signal. The per-tatemono error boundary (generated from
// @arkzen:web:error:500:angular) swaps the page for ServerErrorPage while
// the signal is set; reset() or a navigation clears it.
// ============================================================

import { ErrorHandler, Injectable, signal } from '@angular/core'

export const arkzenError = signal<unknown | null>(null)

export function clearArkzenError(): void {
  arkzenError.set(null)
}

@Injectable()
export class ArkzenErrorHandler implements ErrorHandler {
  handleError(error: unknown): void {
    console.error('[Arkzen] unhandled error:', error)
    arkzenError.set(error ?? new Error('Unknown error'))
  }
}

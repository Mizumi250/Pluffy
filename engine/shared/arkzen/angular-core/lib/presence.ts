// ============================================================
// ARKZEN ENGINE — presence (Angular stack)
// Keeps an element rendered while its exit animation plays (the role of
// Svelte's out: transitions / framer-motion AnimatePresence).
//   readonly present = usePresence(() => this.open(), phase => this.animate(phase))
//   @if (present()) { … }
// `run('enter')` runs after the first render, `run('exit')` before the
// element is removed. Call it in an injection context.
// ============================================================

import { Injector, afterNextRender, effect, inject, signal, untracked, type Signal } from '@angular/core'

export function usePresence(open: () => boolean, run: (phase: 'enter' | 'exit') => Promise<void> | void): Signal<boolean> {
  const injector = inject(Injector)
  const present = signal(false)
  let token = 0
  effect(() => {
    const o = open()
    untracked(() => {
      const t = ++token
      if (o) {
        present.set(true)
        afterNextRender(() => { if (t === token) void run('enter') }, { injector })
      } else if (present()) {
        Promise.resolve(run('exit')).finally(() => { if (t === token) present.set(false) })
      }
    })
  })
  return present.asReadonly()
}

/** Lock page scroll and close on Escape while `open()` is true. */
export function useOverlayBehavior(open: () => boolean, close: () => void): void {
  let attached = false
  const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape') close() }
  const detach = (): void => {
    if (!attached) return
    attached = false
    document.body.style.overflow = ''
    document.removeEventListener('keydown', onKey)
  }
  effect((onCleanup) => {
    if (typeof document === 'undefined') return
    if (open()) {
      attached = true
      document.body.style.overflow = 'hidden'
      document.addEventListener('keydown', onKey)
    } else {
      detach()
    }
    onCleanup(detach)
  })
}

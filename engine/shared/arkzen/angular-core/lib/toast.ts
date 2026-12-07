// ============================================================
// ARKZEN ENGINE — TOAST STATE (Angular stack)
// One app-wide toast queue. <ark-toast-provider> (mounted once by the
// app shell) renders it; useToast() pushes to it from anywhere:
//   const { toast } = useToast(); toast.success('Saved')
// Default duration comes from the provider input, then web:config
// toast.duration, then 3000 ms.
// ============================================================

import { signal } from '@angular/core'
import { getArkzenConfig } from './config'

export type ToastType = 'success' | 'error' | 'warning' | 'info'
export type ToastPosition = 'top-right' | 'top-left' | 'top-center' | 'bottom-right' | 'bottom-left'

export interface ToastItem {
  id:       string
  type:     ToastType
  message:  string
  duration: number
}

export interface ToastApi {
  success: (message: string, duration?: number) => void
  error:   (message: string, duration?: number) => void
  warning: (message: string, duration?: number) => void
  info:    (message: string, duration?: number) => void
}

export const toastItems = signal<ToastItem[]>([])
export const toastProviderDuration = signal<number | undefined>(undefined)
/** Mounted providers; the most recently mounted one renders the stack. */
export const toastHosts = signal<number[]>([])

let nextHost = 1
export function registerToastHost(): number {
  const id = nextHost++
  toastHosts.update(h => [...h, id])
  return id
}
export function unregisterToastHost(id: number): void {
  toastHosts.update(h => h.filter(x => x !== id))
}

const timers = new Map<string, ReturnType<typeof setTimeout>>()

export function dismissToast(id: string): void {
  toastItems.update(list => list.filter(t => t.id !== id))
  const timer = timers.get(id)
  if (timer) { clearTimeout(timer); timers.delete(id) }
}

function add(type: ToastType, message: string, duration?: number): void {
  const id  = Math.random().toString(36).slice(2)
  const dur = duration ?? toastProviderDuration() ?? getArkzenConfig().toast?.duration ?? 3000
  toastItems.update(list => [...list, { id, type, message, duration: dur }])
  if (dur > 0) timers.set(id, setTimeout(() => dismissToast(id), dur))
}

const toast: ToastApi = {
  success: (m, d) => add('success', m, d),
  error:   (m, d) => add('error', m, d),
  warning: (m, d) => add('warning', m, d),
  info:    (m, d) => add('info', m, d),
}

export function useToast(): { toast: ToastApi } {
  return { toast }
}

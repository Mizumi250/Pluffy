// ============================================================
// ARKZEN ENGINE — TOAST STATE (Vue+Vite stack)
// One app-wide toast queue. <ToastProvider> (mounted once by App.vue)
// renders it; useToast() pushes to it from anywhere:
//   const { toast } = useToast(); toast.success('Saved')
// Default duration comes from the provider prop, then web:config
// toast.duration, then 3000 ms.
// ============================================================

import { reactive } from 'vue'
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

export const toastState = reactive({
  items: [] as ToastItem[],
  providerDuration: undefined as number | undefined,
  hosts: [] as number[],   // mounted providers; the most recently mounted one renders the stack
})

let nextHost = 1
export function registerToastHost(): number {
  const id = nextHost++
  toastState.hosts.push(id)
  return id
}
export function unregisterToastHost(id: number): void {
  const i = toastState.hosts.indexOf(id)
  if (i !== -1) toastState.hosts.splice(i, 1)
}

const timers = new Map<string, ReturnType<typeof setTimeout>>()

export function dismissToast(id: string): void {
  const i = toastState.items.findIndex(t => t.id === id)
  if (i !== -1) toastState.items.splice(i, 1)
  const timer = timers.get(id)
  if (timer) { clearTimeout(timer); timers.delete(id) }
}

function add(type: ToastType, message: string, duration?: number): void {
  const id  = Math.random().toString(36).slice(2)
  const dur = duration ?? toastState.providerDuration ?? getArkzenConfig().toast?.duration ?? 3000
  toastState.items.push({ id, type, message, duration: dur })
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

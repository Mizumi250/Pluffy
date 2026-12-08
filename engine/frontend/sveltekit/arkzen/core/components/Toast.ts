// ARKZEN ENGINE — Toast (Svelte). Same names as the React stacks:
//   import { ToastProvider, Toast, useToast } from '@/arkzen/core/components/Toast'
//   const { toast } = useToast(); toast.success('Saved')
import ToastProvider from './svelte/ToastProvider.svelte'
export { ToastProvider }
export const Toast = ToastProvider
export { useToast } from '../lib/toast.svelte'
export type { ToastType, ToastPosition, ToastItem, ToastApi } from '../lib/toast.svelte'

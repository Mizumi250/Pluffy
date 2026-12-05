// ARKZEN ENGINE — Toast (Vue). Same names as the React stacks:
//   import { ToastProvider, Toast, useToast } from '@/arkzen/core/components/Toast'
//   const { toast } = useToast(); toast.success('Saved')
import ToastProvider from './vue/ToastProvider.vue'
export { ToastProvider }
export const Toast = ToastProvider
export { useToast } from '../lib/toast'
export type { ToastType, ToastPosition, ToastItem, ToastApi } from '../lib/toast'

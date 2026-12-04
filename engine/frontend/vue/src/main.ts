// ============================================================
// ARKZEN Vue+Vite — Entry Point
// ============================================================
import { createApp } from 'vue'
import App from './App.vue'
import { router } from './router'
import { setActiveTatemono } from '@/arkzen/core/stores/authStore'
import './index.css'

// Initialize the tatemono slug for auth persistence from the URL
// (/tatemono-name/page → slug). Page wrappers set it again on mount.
if (typeof window !== 'undefined') {
  const segments = window.location.pathname.split('/').filter(Boolean)
  setActiveTatemono(segments[0] ?? 'default')
}

createApp(App).use(router).mount('#app')

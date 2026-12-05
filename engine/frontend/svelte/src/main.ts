// ============================================================
// ARKZEN Svelte+Vite — Entry Point
// ============================================================
import { mount } from 'svelte'
import App from './App.svelte'
import { setActiveTatemono } from '@/arkzen/core/stores/authStore'
import './index.css'

// Initialize the tatemono slug for auth persistence from the URL
// (/tatemono-name/page → slug). Page wrappers set it again on mount.
if (typeof window !== 'undefined') {
  const segments = window.location.pathname.split('/').filter(Boolean)
  setActiveTatemono(segments[0] ?? 'default')
}

// intro: true plays the first page's enter transition too (as Motion does)
mount(App, { target: document.getElementById('app')!, intro: true })

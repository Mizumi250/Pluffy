// ============================================================
// ARKZEN Angular — Entry Point
// ============================================================
import { bootstrapApplication } from '@angular/platform-browser'
import { App } from './app/app'
import { appConfig } from './app/app.config'
import { setActiveTatemono } from '@/arkzen/core/stores/authStore'

// Initialize the tatemono slug for auth persistence from the URL
// (/tatemono-name/page → slug). Page wrappers set it again on mount.
const segments = window.location.pathname.split('/').filter(Boolean)
setActiveTatemono(segments[0] ?? 'default')

bootstrapApplication(App, appConfig).catch(err => console.error(err))

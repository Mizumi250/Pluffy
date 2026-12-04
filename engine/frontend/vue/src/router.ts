// ============================================================
// ARKZEN Vue+Vite — Router
// Builds the Vue Router from the generated route registry
// (src/arkzen/generated/routes.ts), adds the hub at "/" and a 404.
// ============================================================
import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { ARKZEN_ROUTES } from '@/arkzen/generated/routes'
import { createVueHub } from './arkzen/hub'
import NotFoundScreen from './NotFoundScreen.vue'

const ArkzenHub = createVueHub({ platform: 'Vue + Vite' })

const routes: RouteRecordRaw[] = [
  ...ARKZEN_ROUTES.map(r => (r.redirect
    ? { path: r.path, redirect: r.redirect }
    : { path: r.path, name: r.name, component: r.component!, meta: { tatemono: r.tatemono, auth: r.auth } }) as RouteRecordRaw),
  { path: '/', component: ArkzenHub },
  { path: '/:pathMatch(.*)*', component: NotFoundScreen },
]

export const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})

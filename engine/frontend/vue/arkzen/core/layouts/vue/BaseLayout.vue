<!--
  ARKZEN ENGINE — BaseLayout (Vue). Port of web-core BaseLayout v1.0.
  Sidebar + topbar app shell.
    1. Default    — pass nothing
    2. Configured — brandName, brandLogo (slot), navItems, userName, userAvatar
    3. Custom     — slots: sidebar, topbar, mobile-drawer
  NavItem.icon is a component (e.g. LayoutDashboard from lucide-vue-next).
  auth: true checks the session and sends a signed-out user to /login.
-->
<script setup lang="ts">
import { ref, watch, type Component } from 'vue'
import { motion, AnimatePresence } from 'motion-v'
import { LayoutDashboard, Settings, Menu, X, ChevronRight, Bell, Search } from 'lucide-vue-next'
import { Link } from '../../adapters/Link'
import { useArkzenRouter, useArkzenPathname } from '../../adapters/router'
import Avatar from '../../components/vue/Avatar.vue'
import Tooltip from '../../components/vue/Tooltip.vue'
import { useAuthStore } from '../../stores/authStore'

export interface NavItem {
  label: string
  href:  string
  icon:  Component
}

const props = withDefaults(defineProps<{
  auth?:          boolean
  brandName?:     string
  navItems?:      NavItem[]
  userName?:      string
  userAvatar?:    string
  className?:     string
  mainClassName?: string
}>(), {
  auth: false, brandName: 'Arkzen',
  navItems: () => [
    { label: 'Dashboard', href: '/', icon: LayoutDashboard },
    { label: 'Settings', href: '/settings', icon: Settings },
  ],
  className: '', mainClassName: '',
})

const collapsed = ref(false)
const mobileOpen = ref(false)
const router = useArkzenRouter()
const pathname = useArkzenPathname()
const store = useAuthStore()

watch(() => [props.auth, store.token] as const, async ([auth, token]) => {
  if (!auth) return
  if (!token) { router.replace('/login'); return }
  await store.fetchMe()
  if (!store.isAuthenticated) router.replace('/login')
}, { immediate: true })

const linkClass = (href: string, isCollapsed: boolean) => [
  'relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200',
  pathname.value === href
    ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900'
    : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800',
  isCollapsed ? 'justify-center' : '',
]
const labelMotion = { initial: { opacity: 0, width: 0 }, animate: { opacity: 1, width: 'auto' }, exit: { opacity: 0, width: 0 }, transition: { duration: 0.2 } }
</script>

<template>
  <div :class="['flex h-screen bg-neutral-50 dark:bg-neutral-950 overflow-hidden', className]">
    <slot name="sidebar" :collapsed="collapsed" :on-collapse="() => (collapsed = !collapsed)">
      <motion.aside
        :animate="{ width: collapsed ? 72 : 240 }" :transition="{ type: 'spring', stiffness: 350, damping: 35 }"
        class="hidden md:flex flex-col h-full bg-white dark:bg-neutral-900 border-r border-neutral-100 dark:border-neutral-800 overflow-hidden flex-shrink-0"
      >
        <div :class="['flex items-center h-16 px-4 border-b border-neutral-100 dark:border-neutral-800', collapsed ? 'justify-center' : 'gap-3']">
          <div class="w-8 h-8 rounded-xl bg-neutral-900 dark:bg-white flex items-center justify-center flex-shrink-0">
            <slot name="brand-logo"><span class="text-white dark:text-neutral-900 text-xs font-bold">{{ brandName[0] }}</span></slot>
          </div>
          <AnimatePresence :initial="false">
            <motion.span v-if="!collapsed" v-bind="labelMotion" class="font-semibold text-neutral-900 dark:text-white overflow-hidden whitespace-nowrap">{{ brandName }}</motion.span>
          </AnimatePresence>
        </div>
        <nav class="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          <template v-for="item in navItems" :key="item.href">
            <Tooltip v-if="collapsed" :content="item.label" side="right">
              <Link :href="item.href" :class="linkClass(item.href, true)">
                <span class="flex-shrink-0"><component :is="item.icon" :size="18" /></span>
              </Link>
            </Tooltip>
            <Link v-else :href="item.href" :class="linkClass(item.href, false)">
              <span class="flex-shrink-0"><component :is="item.icon" :size="18" /></span>
              <span class="overflow-hidden whitespace-nowrap">{{ item.label }}</span>
              <ChevronRight v-if="pathname === item.href" :size="14" class="ml-auto opacity-60" />
            </Link>
          </template>
        </nav>
        <div class="px-3 py-4 border-t border-neutral-100 dark:border-neutral-800">
          <button type="button" :class="['flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors', collapsed ? 'justify-center' : '']" @click="collapsed = !collapsed">
            <motion.div :animate="{ rotate: collapsed ? 0 : 180 }" :transition="{ duration: 0.3 }"><ChevronRight :size="16" /></motion.div>
            <AnimatePresence :initial="false">
              <motion.span v-if="!collapsed" v-bind="labelMotion" class="overflow-hidden whitespace-nowrap">Collapse</motion.span>
            </AnimatePresence>
          </button>
        </div>
      </motion.aside>
    </slot>

    <AnimatePresence>
      <template v-if="mobileOpen">
        <motion.div
          key="backdrop" class="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm md:hidden"
          :initial="{ opacity: 0 }" :animate="{ opacity: 1 }" :exit="{ opacity: 0 }" @click="mobileOpen = false"
        />
        <slot name="mobile-drawer" :on-close="() => (mobileOpen = false)">
          <motion.aside
            key="drawer" class="fixed left-0 top-0 h-full w-64 z-50 bg-white dark:bg-neutral-900 flex flex-col md:hidden"
            :initial="{ x: '-100%' }" :animate="{ x: 0 }" :exit="{ x: '-100%' }" :transition="{ type: 'spring', stiffness: 350, damping: 35 }"
          >
            <div class="flex items-center justify-between h-16 px-4 border-b border-neutral-100 dark:border-neutral-800">
              <span class="font-semibold text-neutral-900 dark:text-white">{{ brandName }}</span>
              <button type="button" class="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800" @click="mobileOpen = false"><X :size="18" class="text-neutral-500" /></button>
            </div>
            <nav class="flex-1 px-3 py-4 space-y-1">
              <Link v-for="item in navItems" :key="item.href" :href="item.href" :class="linkClass(item.href, false)" @click="mobileOpen = false">
                <span class="flex-shrink-0"><component :is="item.icon" :size="18" /></span>
                <span class="overflow-hidden whitespace-nowrap">{{ item.label }}</span>
              </Link>
            </nav>
          </motion.aside>
        </slot>
      </template>
    </AnimatePresence>

    <div class="flex-1 flex flex-col min-w-0 overflow-hidden">
      <slot name="topbar" :on-mobile-menu-open="() => (mobileOpen = true)">
        <header class="h-16 flex items-center justify-between px-6 bg-white dark:bg-neutral-900 border-b border-neutral-100 dark:border-neutral-800 flex-shrink-0">
          <button type="button" class="md:hidden p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors" @click="mobileOpen = true">
            <Menu :size="20" class="text-neutral-600 dark:text-neutral-400" />
          </button>
          <div class="flex items-center gap-2 ml-auto">
            <button type="button" class="p-2 rounded-xl text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"><Search :size="18" /></button>
            <button type="button" class="p-2 rounded-xl text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"><Bell :size="18" /></button>
            <div class="w-px h-5 bg-neutral-200 dark:bg-neutral-700 mx-1" />
            <Avatar size="sm" :name="userName ?? 'User'" :src="userAvatar" />
          </div>
        </header>
      </slot>
      <main :class="['flex-1 overflow-y-auto', mainClassName]"><slot /></main>
    </div>
  </div>
</template>

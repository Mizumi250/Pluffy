<!--
  ARKZEN ENGINE — GuestLayout (Vue). Port of web-core GuestLayout v1.4.
  With guestOnly / redirectIfAuth: a signed-in user is sent to redirectTo
  (the dashboard) on mount, and again as soon as login() succeeds here.
  Props: guestOnly, redirectIfAuth, redirectTo, tatemono, className.
-->
<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { useArkzenRouter, useArkzenPathname } from '../../adapters/router'
import { useAuthStore, setActiveTatemono } from '../../stores/authStore'

const props = withDefaults(defineProps<{
  redirectIfAuth?: boolean
  guestOnly?:      boolean
  redirectTo?:     string
  tatemono?:       string
  className?:      string
}>(), { redirectIfAuth: false, guestOnly: false, className: '' })

const router   = useArkzenRouter()
const pathname = useArkzenPathname()
const tatemono = computed(() => props.tatemono ?? pathname.value.split('/').filter(Boolean)[0] ?? '')
if (tatemono.value) setActiveTatemono(tatemono.value)

const auth = useAuthStore()
const shouldGuard = computed(() => props.redirectIfAuth || props.guestOnly)
const checking = ref(shouldGuard.value)
const ready = ref(false)
const dashboard = () => props.redirectTo ?? (tatemono.value ? `/${tatemono.value}/dashboard` : '/dashboard')

onMounted(async () => {
  if (!shouldGuard.value) { checking.value = false; ready.value = true; return }
  if (auth.isAuthenticated) { router.replace(dashboard()); return }
  if (auth.token) {
    await auth.fetchMe()
    if (auth.isAuthenticated) { router.replace(dashboard()); return }
  }
  checking.value = false
  ready.value = true
})

// Redirect when login()/register() succeeds while on this page
watch(() => auth.isAuthenticated, (isAuth) => {
  if (ready.value && shouldGuard.value && isAuth) router.replace(dashboard())
})
</script>

<template>
  <div v-if="checking" class="min-h-screen flex items-center justify-center bg-neutral-50">
    <div class="w-5 h-5 border-2 border-neutral-300 border-t-neutral-700 rounded-full animate-spin" />
  </div>
  <div v-else :class="className"><slot /></div>
</template>

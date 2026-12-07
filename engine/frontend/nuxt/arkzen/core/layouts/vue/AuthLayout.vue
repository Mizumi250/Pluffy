<!--
  ARKZEN ENGINE — AuthLayout (Vue). Port of web-core AuthLayout v1.3.
  Guards a page: no token or a rejected token → redirect to the login page.
  Props: requireAuth (default true), redirectTo (login path), tatemono,
  className. Toasts are rendered by the app-level ToastProvider.
-->
<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useArkzenRouter, useArkzenPathname } from '../../adapters/router'
import { useAuthStore, setActiveTatemono } from '../../stores/authStore'

const props = withDefaults(defineProps<{
  requireAuth?: boolean
  redirectTo?:  string
  tatemono?:    string
  className?:   string
}>(), { requireAuth: true, className: '' })

const router   = useArkzenRouter()
const pathname = useArkzenPathname()
const tatemono = computed(() => props.tatemono ?? pathname.value.split('/').filter(Boolean)[0] ?? '')
if (tatemono.value) setActiveTatemono(tatemono.value)

const auth = useAuthStore()
const checking = ref(props.requireAuth)
const loginPage = () => props.redirectTo ?? (tatemono.value ? `/${tatemono.value}/login` : '/login')

onMounted(async () => {
  if (!props.requireAuth) { checking.value = false; return }
  if (!auth.token) { router.replace(loginPage()); return }
  if (!auth.isAuthenticated) await auth.fetchMe()
  if (!auth.isAuthenticated) { router.replace(loginPage()); return }
  checking.value = false
})
</script>

<template>
  <div v-if="checking" class="min-h-screen flex items-center justify-center bg-neutral-50">
    <div class="w-5 h-5 border-2 border-neutral-300 border-t-neutral-700 rounded-full animate-spin" />
  </div>
  <div v-else :class="className"><slot /></div>
</template>

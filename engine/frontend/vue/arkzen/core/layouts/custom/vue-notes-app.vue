<!--
  ARKZEN GENERATED — custom layout vue-notes/app [Vue+Vite]
  DO NOT EDIT — edit the tatemono instead
  Generated: 2026-12-05T06:27:44.300Z
-->
/*
parent: shell
*/
<script setup lang="ts">
import { Link } from '@/arkzen/core/adapters/Link'
import { useAuthStore } from '@/arkzen/core/stores/authStore'
import { useArkzenRouter } from '@/arkzen/core/adapters/router'

const auth = useAuthStore()
const router = useArkzenRouter()

async function signOut(): Promise<void> {
  await auth.logout()
  router.replace('/vue-notes/login')
}
</script>

<template>
  <div>
    <header class="border-b border-neutral-200 bg-white/70 backdrop-blur">
      <div class="max-w-4xl mx-auto px-6 h-14 flex items-center justify-between">
        <Link href="/vue-notes/dashboard" class="font-semibold tracking-tight">Vue Notes</Link>
        <div class="flex items-center gap-3 text-sm">
          <span class="text-neutral-500" data-testid="user-name">{{ auth.user?.name }}</span>
          <button type="button" class="px-3 py-1.5 rounded-lg border border-neutral-200 hover:bg-neutral-100" @click="signOut">Sign out</button>
        </div>
      </div>
    </header>
    <slot />
  </div>
</template>

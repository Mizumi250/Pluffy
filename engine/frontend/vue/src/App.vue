<!--
  ARKZEN Vue+Vite — App shell
  Renders the current route with exit/enter page transitions
  (AnimatePresence + each wrapper's motion.div) and mounts the
  app-wide ToastProvider so useToast() works on every page.
-->
<script setup lang="ts">
import { AnimatePresence } from 'motion-v'
import { ToastProvider } from '@/arkzen/core/components/Toast'
</script>

<template>
  <ToastProvider>
    <RouterView v-slot="{ Component, route }">
      <AnimatePresence mode="wait">
        <component :is="Component" :key="route.path" />
      </AnimatePresence>
    </RouterView>
  </ToastProvider>
</template>

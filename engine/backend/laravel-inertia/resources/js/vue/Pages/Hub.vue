<!--
  ARKZEN — Hub page [Vue+Inertia]
  Rendered by routes/modules/hub.pages.php (Inertia::render('Hub')).
  Same hub as every web stack (engine/shared/arkzen/hub/Hub.js).
-->
<script setup lang="ts">
import { createVueHub } from '../arkzen/hub'

const ArkzenHub = createVueHub({ registryPath: '/arkzen/registry', platform: 'Vue + Inertia' })
</script>

<template>
  <ArkzenHub />
</template>

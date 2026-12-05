<!-- ARKZEN ENGINE — PageTransition (Vue). Wraps its slot in the default enter/exit motion. -->
<script setup lang="ts">
import { motion } from 'motion-v'
</script>

<template>
  <motion.div :initial="{ opacity: 0, y: 12 }" :animate="{ opacity: 1, y: 0 }" :exit="{ opacity: 0, y: -8 }" :transition="{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }">
    <slot />
  </motion.div>
</template>

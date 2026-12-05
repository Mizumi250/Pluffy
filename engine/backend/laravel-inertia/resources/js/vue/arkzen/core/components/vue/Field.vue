<!-- ARKZEN ENGINE — Field (Vue). Slots: default (the input), label { label, required }, error { error }. -->
<script setup lang="ts">
export interface FieldProps {
  label:     string
  error?:    string
  required?: boolean
  hint?:     string
}
defineProps<FieldProps>()
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <slot name="label" :label="label" :required="required">
      <label class="text-sm font-medium text-neutral-700 dark:text-neutral-300">
        {{ label }}<span v-if="required" class="text-red-500 ml-0.5">*</span>
      </label>
    </slot>
    <slot />
    <p v-if="hint && !error" class="text-xs text-neutral-400">{{ hint }}</p>
    <slot v-if="error" name="error" :error="error"><p class="text-xs text-red-500">{{ error }}</p></slot>
  </div>
</template>

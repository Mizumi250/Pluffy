<!-- ARKZEN ENGINE — Form (Vue).
     Same behaviour as the React Form: Enter inside an <input> does not submit;
     submit through the "submit" slot { onSubmit } or by calling the submit event.
     Emits "submit" (or pass onSubmit). -->
<script setup lang="ts">
const emit = defineEmits<{ (e: 'submit', ev: Event): void }>()
const onSubmit = (ev?: Event) => emit('submit', ev ?? new Event('submit'))
function onKeydown(e: KeyboardEvent): void {
  if (e.key === 'Enter' && e.target instanceof HTMLInputElement) e.preventDefault()
}
</script>

<template>
  <div @keydown="onKeydown">
    <slot :on-submit="onSubmit" />
    <slot name="submit" :on-submit="onSubmit">
      <button type="button" class="hidden" @click="onSubmit($event)" />
    </slot>
  </div>
</template>

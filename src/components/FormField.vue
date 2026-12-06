<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  name: string
  label: string
  hint?: string
  error?: string
  wide?: boolean
}>()
const id = computed(() => `sb-field-${props.name}`)
const control = computed(() => ({
  id: id.value,
  name: props.name,
  'data-field': props.name,
  'aria-invalid': props.error ? (true as const) : undefined,
  'aria-describedby': props.error ? `${id.value}-error` : undefined,
}))
</script>

<template>
  <div class="sb-field" :class="{ 'sb-field-wide': wide }">
    <label :for="id"
      >{{ label }}<small v-if="hint">{{ hint }}</small></label
    >
    <slot :control="control" />
    <p v-if="error" :id="`${id}-error`" class="sb-field-error">{{ error }}</p>
  </div>
</template>

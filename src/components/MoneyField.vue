<script setup lang="ts">
import FormField from './FormField.vue'

defineProps<{ error?: string; label?: string }>()
const model = defineModel<string>({ required: true })
</script>

<template>
  <FormField name="amount" :label="label ?? '每期金额（¥）'" :error="error">
    <template #default="{ control }">
      <input
        v-bind="control"
        v-model="model"
        type="text"
        inputmode="decimal"
        placeholder="0.00"
        required
      />
    </template>
  </FormField>
</template>

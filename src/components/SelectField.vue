<script setup lang="ts" generic="T extends string">
import { ChevronDown } from 'lucide-vue-next'
import FormField from './FormField.vue'

defineProps<{
  name: string
  label: string
  options: readonly T[]
  labels: Record<T, string>
  hint?: string
  error?: string
  wide?: boolean
  optional?: boolean
}>()
const model = defineModel<T | ''>({ required: true })
</script>

<template>
  <FormField :name="name" :label="label" :hint="hint" :error="error" :wide="wide">
    <template #default="{ control }">
      <div class="sb-select">
        <select v-bind="control" v-model="model" :required="!optional">
          <option v-if="optional" value="">未设置</option>
          <option v-for="option in options" :key="option" :value="option">
            {{ labels[option] }}
          </option>
        </select>
        <ChevronDown aria-hidden="true" />
      </div>
    </template>
  </FormField>
</template>

<style scoped>
.sb-select {
  position: relative;
}

.sb-select select {
  appearance: none;
  padding-inline-end: 30px;
}

.sb-select svg {
  position: absolute;
  inset-inline-end: 9px;
  top: 50%;
  width: 14px;
  height: 14px;
  transform: translateY(-50%);
  color: var(--sb-muted);
  pointer-events: none;
}
</style>

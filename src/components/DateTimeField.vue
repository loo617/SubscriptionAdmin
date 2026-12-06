<script setup lang="ts">
import { computed } from 'vue'
import { fromInputValue } from '../domain/time'
import FormField from './FormField.vue'

const props = defineProps<{ name: string; label: string; error?: string; timeOptional?: boolean }>()
const model = defineModel<string>({ required: true })
const date = computed(() => model.value.split('T')[0] ?? '')
const time = computed(() => model.value.split('T')[1] ?? '')
const dateInvalid = computed(() => Boolean(props.error && !fromInputValue(`${date.value}T00:00`)))

function inputDate(event: Event) {
  model.value = `${(event.target as HTMLInputElement).value}T${time.value}`
}
function inputTime(event: Event) {
  model.value = `${date.value}T${(event.target as HTMLInputElement).value}`
}
</script>

<template>
  <FormField :name="name" :label="`${label}日期`" hint="UTC+8" :error="error" wide>
    <template #default="{ control }">
      <div class="sb-date-inputs">
        <input
          v-bind="control"
          :aria-label="`${label}日期`"
          :aria-invalid="dateInvalid || undefined"
          :aria-describedby="dateInvalid ? control['aria-describedby'] : undefined"
          type="date"
          min="1900-01-01"
          max="9999-12-31"
          :value="date"
          required
          @input="inputDate"
        />
        <input
          :data-field="name"
          :aria-label="`${label}时分`"
          :aria-invalid="(!!error && !dateInvalid) || undefined"
          :aria-describedby="
            [
              error && !dateInvalid ? control['aria-describedby'] : undefined,
              timeOptional ? `${control.id}-hint` : undefined,
            ]
              .filter(Boolean)
              .join(' ') || undefined
          "
          type="time"
          :value="time"
          :required="!timeOptional"
          @input="inputTime"
        />
      </div>
      <small v-if="timeOptional" :id="`${control.id}-hint`" class="sb-date-hint"
        >时分选填，默认 23:59</small
      >
    </template>
  </FormField>
</template>

<style scoped>
.sb-date-inputs {
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
  gap: 8px;
}

.sb-field .sb-date-hint {
  margin-left: 0;
}
</style>

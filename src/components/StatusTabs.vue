<script setup lang="ts">
import { statusLabels, subscriptionStatuses, type StatusView } from '../domain/types'

defineProps<{
  status: StatusView
  activeCount: number
  archivedCount: number
}>()
const emit = defineEmits<{ change: [status: StatusView] }>()
</script>

<template>
  <div class="sb-status-tabs" role="group" aria-label="订阅状态">
    <button
      v-for="option in subscriptionStatuses"
      :key="option"
      type="button"
      :aria-pressed="status === option"
      @click="emit('change', option)"
    >
      {{ statusLabels[option] }}
      <span class="sb-count-badge">{{ option === 'active' ? activeCount : archivedCount }}</span>
    </button>
  </div>
</template>

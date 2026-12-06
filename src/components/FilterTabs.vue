<script setup lang="ts">
import { kindLabels, kinds, type Filter } from '../domain/types'

defineProps<{ filter: Filter }>()
const emit = defineEmits<{ change: [filter: Filter] }>()
const options = ['all', ...kinds] as const
</script>

<template>
  <div class="sb-filters" role="group" aria-label="订阅类型">
    <button
      v-for="option in options"
      :key="option"
      type="button"
      :aria-pressed="filter === option"
      @click="emit('change', option)"
    >
      {{ option === 'all' ? '全部' : kindLabels[option] }}
    </button>
  </div>
</template>

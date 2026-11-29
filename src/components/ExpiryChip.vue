<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ days: number; includeAction?: boolean }>()
const text = computed(() => {
  if (props.days < 0) return '已到期'
  if (props.days === 0) return '今天到期'
  if (props.days <= 7) return `${props.days} 天后${props.includeAction ? '到期' : ''}`
  return ''
})
</script>

<template>
  <span v-if="text" class="sb-chip" data-tone="warm">{{ text }}</span>
</template>

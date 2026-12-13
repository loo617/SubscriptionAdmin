<script setup lang="ts">
import type { StatusView } from '../domain/types'

const props = defineProps<{
  hasSubscriptions: boolean
  statusView: StatusView
  hasArchived: boolean
}>()

const message = () => {
  if (props.statusView === 'archived') {
    return props.hasArchived
      ? '这个分类还没有已归档的订阅。'
      : '还没有已归档的订阅。退订或停用服务后，可在详情页归档。'
  }
  return props.hasSubscriptions
    ? '这个分类还没有在用订阅。'
    : '还没有在用订阅。添加第一条订阅，开始记录续费。'
}
</script>

<template>
  <p class="sb-empty">
    {{ message() }}
  </p>
</template>

<script setup lang="ts">
defineProps<{ hasSubscriptions: boolean }>()
</script>

<template>
  <p class="sb-empty">
    {{ hasSubscriptions ? '这个分类还没有订阅。' : '还没有订阅。添加第一条订阅，开始记录续费。' }}
  </p>
</template>

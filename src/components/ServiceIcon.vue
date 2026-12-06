<script setup lang="ts">
import { Server, Zap } from 'lucide-vue-next'
import type { Kind } from '../domain/types'

defineProps<{ kind: Kind }>()
</script>

<template>
  <span class="sb-service-icon" aria-hidden="true">
    <Server v-if="kind === 'server'" />
    <Zap v-else />
  </span>
</template>

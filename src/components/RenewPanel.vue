<script setup lang="ts">
import { renewLabels, renewTones, type RenewMode } from '../domain/types'
import ExpiryChip from './ExpiryChip.vue'

defineProps<{ renew: RenewMode; days: number }>()
</script>

<template>
  <section class="sb-panel" aria-labelledby="sb-renew-title">
    <div class="sb-panel-top">
      <h2 id="sb-renew-title">续费状态</h2>
      <ExpiryChip :days="days" include-action />
    </div>
    <div class="sb-renew-state" :data-tone="renewTones[renew]">
      {{ renew === 'manual' ? '待手动续费' : renewLabels[renew] }}
    </div>
    <p v-if="renew === 'manual' && days >= 0" class="sb-renew-note">
      如需继续使用，请在服务到期前续费。
    </p>
  </section>
</template>

<style scoped>
.sb-renew-state {
  font-size: 24px;
  font-weight: 690;
  letter-spacing: -0.025em;
  margin-top: 10px;
}
.sb-renew-state[data-tone='warm'] {
  color: var(--sb-warm);
}
.sb-renew-state[data-tone='green'] {
  color: var(--sb-green);
}
.sb-panel .sb-renew-note {
  margin-top: 4px;
  color: var(--sb-muted);
  font-size: 13px;
}
</style>

<script setup lang="ts">
import { RotateCcw } from 'lucide-vue-next'
import { computed } from 'vue'
import { formatQuantity, formatTime } from '../domain/format'
import { quotaPercent } from '../domain/summary'
import { resetLabels, type TokenQuota } from '../domain/types'

const props = defineProps<{ quota: TokenQuota }>()
const percent = computed(() => quotaPercent(props.quota))
</script>

<template>
  <section class="sb-panel" aria-labelledby="sb-quota-title">
    <div class="sb-panel-top">
      <h2 id="sb-quota-title">剩余额度</h2>
      <span class="sb-chip">剩余 {{ percent }}%</span>
    </div>
    <div class="sb-quota-value">
      <strong>{{ formatQuantity(quota.remaining) }}</strong><span>
        / {{ formatQuantity(quota.total) }} Credits</span
      >
    </div>
    <div
      class="sb-quota-meter"
      role="meter"
      aria-label="剩余额度"
      :aria-valuemin="0"
      :aria-valuemax="quota.total"
      :aria-valuenow="quota.remaining"
      :aria-valuetext="`剩余 ${formatQuantity(quota.remaining)} Credits，占总额度 ${percent}%`"
      :style="{ '--sb-quota': `${percent}%` }"
    />
    <div class="sb-reset">
      <RotateCcw aria-hidden="true" />
      <div class="sb-reset-text">
        <span
          >下次重置<template v-if="quota.period"> · {{ resetLabels[quota.period] }}</template></span
        >
        <time :datetime="quota.resetAt">{{ formatTime(quota.resetAt) }} (UTC+8)</time>
      </div>
    </div>
  </section>
</template>

<style scoped>
.sb-quota-value {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 7px;
  margin: 10px 0 12px;
}
.sb-quota-value strong {
  font-size: clamp(28px, 5vw, 43px);
  font-weight: 645;
  line-height: 1.05;
  letter-spacing: -0.045em;
  font-variant-numeric: tabular-nums;
}
.sb-quota-value span {
  color: var(--sb-muted);
  font-size: 12px;
}
.sb-quota-meter {
  height: 11px;
  margin-bottom: 15px;
  border-radius: 3px;
  background: linear-gradient(
    to right,
    var(--sb-accent) var(--sb-quota),
    var(--sb-soft) var(--sb-quota)
  );
  mask-image: repeating-linear-gradient(
    90deg,
    black 0 calc(5% - 2px),
    transparent calc(5% - 2px) 5%
  );
}
.sb-reset {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 10px;
  border-radius: 8px;
  color: var(--sb-ink);
  background: var(--sb-paper);
}
.sb-reset svg {
  width: 16px;
  height: 16px;
  color: var(--sb-accent);
}
.sb-reset-text {
  display: grid;
  gap: 2px;
}
.sb-reset-text span {
  color: var(--sb-muted);
  font-size: 12px;
}
.sb-reset-text time {
  font-size: 13px;
  font-weight: 630;
  font-variant-numeric: tabular-nums;
}
</style>

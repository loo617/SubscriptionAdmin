<script setup lang="ts">
import { formatCents, formatDate, formatTime } from '../domain/format'
import type { RenewalRecord } from '../domain/types'

defineProps<{ records: readonly RenewalRecord[] }>()
</script>

<template>
  <section class="sb-panel" aria-labelledby="sb-renewal-history-title">
    <div class="sb-panel-top">
      <h2 id="sb-renewal-history-title">续费记录</h2>
      <span class="sb-history-count">{{ records.length }} 条</span>
    </div>
    <ul v-if="records.length" class="sb-renewal-list">
      <li v-for="record in records" :key="record.id" class="sb-renewal-item">
        <div class="sb-renewal-main">
          <strong>{{ formatDate(record.renewedAt) }} 已续费</strong>
          <span class="sb-renewal-range">
            {{ formatTime(record.previousExpiresAt) }} → {{ formatTime(record.nextExpiresAt) }}
          </span>
          <p v-if="record.note" class="sb-renewal-note">{{ record.note }}</p>
        </div>
        <span class="sb-renewal-amount">¥{{ formatCents(record.amountCents) }}</span>
      </li>
    </ul>
    <p v-else class="sb-history-empty">
      暂无续费记录。完成付款后，可点击上方「确认已续费」顺延到期日并记录实付金额。
    </p>
  </section>
</template>

<style scoped>
.sb-history-count {
  color: var(--sb-muted);
  font-size: 12px;
}
.sb-history-empty {
  margin-top: 10px;
  color: var(--sb-muted);
  font-size: 13px;
}
.sb-renewal-list {
  margin-top: 11px;
  padding: 0;
  list-style: none;
}
.sb-renewal-item {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  padding: 10px 0;
  border-top: 1px solid var(--sb-line);
}
.sb-renewal-item:last-child {
  padding-bottom: 0;
}
.sb-renewal-main {
  display: grid;
  gap: 2px;
  min-width: 0;
}
.sb-renewal-main strong {
  font-size: 13px;
  font-weight: 640;
}
.sb-renewal-range {
  color: var(--sb-muted);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.sb-renewal-note {
  color: var(--sb-ink);
  font-size: 12px;
  margin-top: 2px;
}
.sb-renewal-amount {
  font-size: 14px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
</style>

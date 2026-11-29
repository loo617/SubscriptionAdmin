<script setup lang="ts">
import { formatCents, formatDate, formatTime } from '../domain/format'
import { cycleLabels, type Subscription } from '../domain/types'

defineProps<{ item: Subscription }>()
</script>

<template>
  <section class="sb-panel" aria-labelledby="sb-billing-title">
    <h2 id="sb-billing-title">订阅信息</h2>
    <dl class="sb-facts">
      <div class="sb-fact">
        <dt>订阅周期</dt>
        <dd>{{ cycleLabels[item.cycle] }}</dd>
      </div>
      <div class="sb-fact">
        <dt>每期金额</dt>
        <dd>¥{{ formatCents(item.amountCents) }}</dd>
      </div>
      <div class="sb-fact">
        <dt>服务到期</dt>
        <dd>
          <time :datetime="item.expiresAt">{{ formatTime(item.expiresAt) }}</time>
          <small>UTC+8</small>
        </dd>
      </div>
      <div v-if="item.charge" class="sb-fact">
        <dt>预计扣款</dt>
        <dd>
          <time :datetime="item.charge">{{ formatDate(item.charge) }}</time>
        </dd>
      </div>
    </dl>
  </section>
</template>

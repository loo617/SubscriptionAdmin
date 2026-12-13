<script setup lang="ts">
import { Bell, BellOff } from 'lucide-vue-next'
import { renewLabels, renewTones, type RenewMode, type SubscriptionStatus } from '../domain/types'
import ExpiryChip from './ExpiryChip.vue'

defineProps<{
  renew: RenewMode
  days: number
  status: SubscriptionStatus
  muteReminder: boolean
  saving?: boolean
}>()

const emit = defineEmits<{ toggleMute: [] }>()
</script>

<template>
  <section class="sb-panel" aria-labelledby="sb-renew-title">
    <div class="sb-panel-top">
      <h2 id="sb-renew-title">续费与提醒</h2>
      <ExpiryChip v-if="status === 'active'" :days="days" include-action />
      <span v-else class="sb-chip" data-tone="muted">已归档</span>
    </div>
    <template v-if="status === 'active'">
      <div class="sb-renew-state" :data-tone="renewTones[renew]">
        {{ renew === 'manual' ? '待手动续费' : renewLabels[renew] }}
      </div>
      <p v-if="renew === 'manual' && days >= 0" class="sb-renew-note">
        如需继续使用，请在服务到期前续费。
      </p>
      <p v-else-if="renew === 'off'" class="sb-renew-note">
        已设为到期停续，请确认是否备份数据或停服。
      </p>
      <p v-else-if="renew === 'auto'" class="sb-renew-note">
        到期后将按周期扣款延续服务，可随时调整续费方式。
      </p>
      <div class="sb-renew-reminder">
        <span class="sb-renew-reminder-text">
          <BellOff v-if="muteReminder" aria-hidden="true" />
          <Bell v-else aria-hidden="true" />
          {{ muteReminder ? '已静音此订阅的到期提醒' : '将按提醒设置发送到期通知' }}
        </span>
        <button
          class="sb-action sb-action-compact"
          type="button"
          :disabled="saving"
          @click="emit('toggleMute')"
        >
          {{ muteReminder ? '恢复提醒' : '静音提醒' }}
        </button>
      </div>
    </template>
    <template v-else>
      <div class="sb-renew-state" data-tone="muted">已归档（已退订）</div>
      <p class="sb-renew-note">
        原续费方式：{{ renewLabels[renew] }}。已归档订阅不会触发到期提醒，也不计入首页续费汇总。
      </p>
    </template>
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
.sb-renew-state[data-tone='muted'] {
  color: var(--sb-muted);
}
.sb-panel .sb-renew-note {
  margin-top: 4px;
  color: var(--sb-muted);
  font-size: 13px;
}
.sb-renew-reminder {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 12px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--sb-line);
}
.sb-renew-reminder-text {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--sb-muted);
  font-size: 12px;
}
.sb-renew-reminder-text svg {
  width: 14px;
  height: 14px;
}
.sb-action-compact {
  min-height: 34px;
  padding: 0 11px;
  font-size: 12px;
}
</style>

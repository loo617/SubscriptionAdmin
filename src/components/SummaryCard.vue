<script setup lang="ts">
import { AlarmClock } from 'lucide-vue-next'
import { computed } from 'vue'
import { formatCents, shortDate } from '../domain/format'
import type { summarize } from '../domain/summary'
import { dateAfter } from '../domain/time'

const props = defineProps<{ summary: ReturnType<typeof summarize>; today: string }>()
const amount = computed(() => formatCents(props.summary.amountCents))
</script>

<template>
  <section class="sb-summary" aria-label="近期续费总览">
    <div class="sb-summary-amount">
      <span class="sb-summary-label">未来 30 天预计续费</span>
      <div class="sb-summary-value">
        <span>¥</span><strong :data-long="amount.length > 7">{{ amount }}</strong>
      </div>
      <div
        class="sb-timeline"
        role="img"
        :aria-label="`未来 30 天有 ${summary.dueInMonth.length} 项订阅到期`"
      >
        <div class="sb-timeline-track" aria-hidden="true">
          <span
            v-for="item in summary.dueInMonth"
            :key="item.id"
            class="sb-timeline-mark"
            :data-near="item.days <= 7"
            :style="{ '--sb-position': `${(item.days / 30) * 100}%` }"
          />
        </div>
        <div class="sb-timeline-dates" aria-hidden="true">
          <span>{{ shortDate(today) }}</span><span>{{ shortDate(dateAfter(today, 30)) }}</span>
        </div>
      </div>
    </div>
    <div class="sb-summary-due">
      <span class="sb-summary-label"><AlarmClock aria-hidden="true" />7 天内到期</span>
      <div class="sb-summary-value">
        <strong>{{ summary.dueSoon }}</strong><span>项</span>
      </div>
      <p>其中 {{ summary.manual }} 项需手动续费</p>
    </div>
  </section>
</template>

<style scoped>
.sb-summary {
  display: grid;
  grid-template-columns: minmax(0, 1.8fr) minmax(0, 1fr);
  gap: 0;
  margin-bottom: 25px;
  border-radius: 15px;
  color: var(--sb-on-deep);
  background: radial-gradient(ellipse at 79% 110%, #7956ac66, transparent 54%), var(--sb-deep);
}
.sb-summary-amount {
  padding: 17px 24px 15px;
  display: grid;
  grid-template-columns: minmax(0, auto) minmax(0, 1fr);
  align-items: end;
  gap: 3px 25px;
}
.sb-summary-label {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--sb-on-deep-muted);
  font-size: 12px;
  font-weight: 550;
  white-space: nowrap;
}
.sb-summary-label svg {
  width: 15px;
  height: 15px;
}
.sb-summary-value {
  display: flex;
  gap: 4px;
  align-items: baseline;
  line-height: 1;
  letter-spacing: -0.045em;
  font-variant-numeric: tabular-nums;
}
.sb-summary-value strong {
  min-width: 0;
  overflow-wrap: anywhere;
  font-size: clamp(33px, 5.8cqi, 50px);
  font-weight: 620;
}
.sb-summary-value span {
  font-size: 17px;
}
.sb-summary-amount .sb-summary-value {
  min-width: 0;
  grid-column: 1;
}
.sb-summary-due {
  padding: 15px 24px;
  border-left: 1px solid #dec9ff4a;
  display: grid;
  justify-content: start;
  align-content: center;
  gap: 5px;
}
.sb-summary-due .sb-summary-value strong {
  min-width: 0;
  overflow-wrap: anywhere;
  color: #fdd9c7;
  font-size: clamp(29px, 4.6cqi, 42px);
}
.sb-summary-due p {
  color: var(--sb-on-deep-muted);
  font-size: 12px;
}
.sb-timeline {
  align-self: end;
  min-width: 0;
  grid-column: 2;
  grid-row: 1 / span 2;
  padding-bottom: 2px;
}
.sb-timeline-track {
  position: relative;
  height: 22px;
  background:
    repeating-linear-gradient(90deg, #e6d6ff56 0 1px, transparent 1px 10%) left bottom / 100% 5px
      no-repeat,
    linear-gradient(#e6d6ff6b, #e6d6ff6b) left 14px / 100% 1px no-repeat;
}
.sb-timeline-track::after {
  content: '';
  position: absolute;
  right: 0;
  bottom: 0;
  width: 1px;
  height: 5px;
  background: #e6d6ff56;
}
.sb-timeline-mark {
  position: absolute;
  top: 11px;
  left: var(--sb-position);
  width: 7px;
  height: 7px;
  border-radius: 50%;
  transform: translateX(-50%);
  background: #dfcafa;
}
.sb-timeline-mark[data-near='true'] {
  background: #ffcab4;
}
.sb-timeline-dates {
  display: flex;
  justify-content: space-between;
  gap: 2px;
  margin-top: 4px;
  color: var(--sb-on-deep-muted);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}
.sb-summary-value strong[data-long='true'] {
  font-size: clamp(22px, 4vw, 35px);
}
@media (max-width: 629.99px) {
  .sb-summary {
    margin-bottom: 17px;
    grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
  }
  .sb-summary-amount {
    padding: 13px 13px 12px;
    grid-template-columns: minmax(0, 1fr);
  }
  .sb-timeline {
    grid-column: 1;
    grid-row: auto;
    padding: 0;
  }
  .sb-summary-due {
    padding: 10px 11px;
  }
}
</style>

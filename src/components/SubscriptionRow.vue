<script setup lang="ts">
import { BellOff, ChevronRight } from 'lucide-vue-next'
import { RouterLink } from 'vue-router'
import { formatCents, formatTime } from '../domain/format'
import {
  cycleLabels,
  kindLabels,
  renewLabels,
  renewTones,
  type Filter,
  type StatusView,
  type Subscription,
} from '../domain/types'
import { overviewQuery } from '../router/navigation'
import ExpiryChip from './ExpiryChip.vue'
import ServiceIcon from './ServiceIcon.vue'

defineProps<{
  item: Subscription
  days: number
  today: string
  filter: Filter
  statusView: StatusView
}>()
</script>

<template>
  <li :data-kind="item.kind">
    <RouterLink
      class="sb-row-button"
      :to="{ name: 'detail', params: { id: item.id }, query: overviewQuery(filter, statusView) }"
    >
      <span class="sb-service">
        <ServiceIcon :kind="item.kind" />
        <span class="sb-service-copy">
          <span class="sb-service-name">{{ item.name }}</span>
          <span class="sb-service-meta"
            >{{ kindLabels[item.kind]
            }}<template v-if="item.context"> · {{ item.context }}</template></span
          >
        </span>
      </span>
      <span class="sb-expiry">
        <span
          ><time :datetime="item.expiresAt">{{
            formatTime(item.expiresAt, !item.expiresAt.startsWith(today.slice(0, 4)))
          }}</time
          ><span class="sb-inline-label"> 到期</span></span
        >
        <span class="sb-row-badges">
          <ExpiryChip v-if="item.status === 'active'" :days="days" />
          <span v-else class="sb-chip" data-tone="muted">已归档</span>
          <span class="sb-chip" :data-tone="renewTones[item.renew]">{{
            renewLabels[item.renew]
          }}</span>
          <span
            v-if="item.status === 'active' && item.muteReminder"
            class="sb-mute-badge"
            title="已静音提醒"
            aria-label="已静音提醒"
          >
            <BellOff aria-hidden="true" />
          </span>
        </span>
      </span>
      <span class="sb-cycle">{{ cycleLabels[item.cycle] }}</span>
      <span class="sb-amount"
        >¥{{ formatCents(item.amountCents)
        }}<span class="sb-mobile-cycle">{{ cycleLabels[item.cycle] }}</span></span
      >
      <span class="sb-row-chevron"><ChevronRight aria-hidden="true" /></span>
    </RouterLink>
  </li>
</template>

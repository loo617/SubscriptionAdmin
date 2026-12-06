<script setup lang="ts">
import { ChevronRight } from 'lucide-vue-next'
import { RouterLink } from 'vue-router'
import { formatCents, formatTime } from '../domain/format'
import { cycleLabels, kindLabels, type Filter, type Subscription } from '../domain/types'
import { filterQuery } from '../router/navigation'
import ExpiryChip from './ExpiryChip.vue'
import ServiceIcon from './ServiceIcon.vue'

defineProps<{ item: Subscription; days: number; today: string; filter: Filter }>()
</script>

<template>
  <li :data-kind="item.kind">
    <RouterLink
      class="sb-row-button"
      :to="{ name: 'detail', params: { id: item.id }, query: filterQuery(filter) }"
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
        <ExpiryChip :days="days" />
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

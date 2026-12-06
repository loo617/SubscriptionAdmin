<script setup lang="ts">
import { ArrowDown, Plus } from 'lucide-vue-next'
import { RouterLink, useRouter } from 'vue-router'
import EmptyState from '../components/EmptyState.vue'
import FilterTabs from '../components/FilterTabs.vue'
import SubscriptionRow from '../components/SubscriptionRow.vue'
import SummaryCard from '../components/SummaryCard.vue'
import { formatDate } from '../domain/format'
import { daysUntil } from '../domain/time'
import type { Filter } from '../domain/types'
import { filterQuery } from '../router/navigation'
import { useSubscriptionStore } from '../stores/subscriptions'

const router = useRouter()
const store = useSubscriptionStore()

function changeFilter(filter: Filter) {
  if (filter !== store.filter) void router.replace({ name: 'home', query: filterQuery(filter) })
}
</script>

<template>
  <section aria-labelledby="sb-home-title">
    <div class="sb-page-heading">
      <div class="sb-home-heading">
        <h1 id="sb-home-title" tabindex="-1">订阅总览</h1>
        <time class="sb-today" :datetime="store.today">{{ formatDate(store.today) }}</time>
      </div>
      <RouterLink
        class="sb-action sb-action-primary"
        :to="{ name: 'new', query: filterQuery(store.filter) }"
      >
        <Plus aria-hidden="true" />新增订阅
      </RouterLink>
    </div>
    <SummaryCard :summary="store.summary" :today="store.today" />
    <section class="sb-list" aria-labelledby="sb-list-title">
      <div class="sb-list-heading">
        <div class="sb-list-title">
          <h2 id="sb-list-title">我的订阅</h2>
          <span>{{ store.visible.length }} 项</span>
        </div>
        <FilterTabs :filter="store.filter" @change="changeFilter" />
      </div>
      <div class="sb-list-surface">
        <template v-if="store.visible.length">
          <div class="sb-list-labels" aria-hidden="true">
            <span>服务</span><span>到期日 <ArrowDown aria-hidden="true" /></span>
            <span>订阅周期</span><span>金额</span><span></span>
          </div>
          <ul class="sb-rows" aria-label="订阅，按到期日排序">
            <SubscriptionRow
              v-for="item in store.visible"
              :key="item.id"
              :item="item"
              :today="store.today"
              :days="daysUntil(item.expiresAt, store.dayClock)"
              :filter="store.filter"
            />
          </ul>
        </template>
        <EmptyState v-else :has-subscriptions="store.items.length > 0" />
      </div>
    </section>
  </section>
</template>

<script setup lang="ts">
import { ArrowLeft, Pencil } from 'lucide-vue-next'
import { computed } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import BillingPanel from '../components/BillingPanel.vue'
import QuotaPanel from '../components/QuotaPanel.vue'
import RenewPanel from '../components/RenewPanel.vue'
import ServiceIcon from '../components/ServiceIcon.vue'
import { daysUntil } from '../domain/time'
import { kindLabels } from '../domain/types'
import { hasCommand, useShortcuts } from '../platform/shortcuts'
import { filterQuery, goToOverview } from '../router/navigation'
import { useSubscriptionStore } from '../stores/subscriptions'
import MissingView from './MissingView.vue'

const props = defineProps<{ id: string }>()
const router = useRouter()
const store = useSubscriptionStore()
const item = computed(() => store.byId(props.id))
const editLink = computed(() => ({
  name: 'edit',
  params: { id: props.id },
  query: filterQuery(store.filter),
}))

useShortcuts((event) => {
  if (hasCommand(event, '[')) {
    event.preventDefault()
    const back = router.options.history.state.back
    const previous = typeof back === 'string' ? router.resolve(back) : undefined
    if (previous?.name === 'detail' && previous.params.id !== props.id) router.back()
    else goToOverview(router, store.filter)
  } else if (item.value && hasCommand(event, 'e')) {
    event.preventDefault()
    void router.push(editLink.value)
  }
})
</script>

<template>
  <section v-if="item" aria-labelledby="sb-detail-title">
    <div class="sb-detail-toolbar">
      <button class="sb-back" type="button" @click="goToOverview(router, store.filter)">
        <ArrowLeft aria-hidden="true" />订阅总览
      </button>
      <p v-if="store.savedNotice?.id === item.id" class="sb-notice" aria-hidden="true">
        {{ store.savedNotice.message }}
      </p>
    </div>
    <div class="sb-detail-headline">
      <div class="sb-detail-heading" :data-kind="item.kind">
        <ServiceIcon :kind="item.kind" />
        <div>
          <h1 id="sb-detail-title" tabindex="-1">{{ item.name }}</h1>
          <p>
            {{ kindLabels[item.kind]
            }}<template v-if="item.context"> · {{ item.context }}</template>
          </p>
        </div>
      </div>
      <RouterLink class="sb-action" :to="editLink"
        ><Pencil aria-hidden="true" />编辑订阅</RouterLink
      >
    </div>
    <div class="sb-detail-grid">
      <BillingPanel :item="item" />
      <QuotaPanel v-if="item.kind === 'token'" :quota="item.quota" />
      <RenewPanel v-else :renew="item.renew" :days="daysUntil(item.expiresAt, store.dayClock)" />
    </div>
  </section>
  <MissingView v-else />
</template>

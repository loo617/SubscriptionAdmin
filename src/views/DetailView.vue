<script setup lang="ts">
import { Archive, ArchiveRestore, ArrowLeft, CheckCircle2, Pencil, Trash2 } from 'lucide-vue-next'
import { computed, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import BillingPanel from '../components/BillingPanel.vue'
import ConfirmRenewalDialog from '../components/ConfirmRenewalDialog.vue'
import DeleteConfirmDialog from '../components/DeleteConfirmDialog.vue'
import RenewalHistoryPanel from '../components/RenewalHistoryPanel.vue'
import RenewPanel from '../components/RenewPanel.vue'
import ServiceIcon from '../components/ServiceIcon.vue'
import { daysUntil } from '../domain/time'
import { kindLabels } from '../domain/types'
import { hasCommand, useShortcuts } from '../platform/shortcuts'
import { goToOverview, overviewQuery } from '../router/navigation'
import { useSubscriptionStore } from '../stores/subscriptions'
import MissingView from './MissingView.vue'

const props = defineProps<{ id: string }>()
const router = useRouter()
const store = useSubscriptionStore()
const item = computed(() => store.byId(props.id))
const records = computed(() => store.renewalsFor(props.id))
const renewalOpen = ref(false)
const deleteOpen = ref(false)

const backStatus = computed(() => item.value?.status ?? store.statusView)
const editLink = computed(() => ({
  name: 'edit',
  params: { id: props.id },
  query: overviewQuery(store.filter, backStatus.value),
}))

async function handleDelete() {
  if (!item.value) return
  const ok = await store.remove(item.value.id)
  if (!ok) return
  deleteOpen.value = false
  await router.replace({ name: 'home', query: overviewQuery(store.filter, store.statusView) })
}

useShortcuts((event) => {
  if (renewalOpen.value || deleteOpen.value) return
  if (hasCommand(event, '[')) {
    event.preventDefault()
    const back = router.options.history.state.back
    const previous = typeof back === 'string' ? router.resolve(back) : undefined
    if (previous?.name === 'detail' && previous.params.id !== props.id) router.back()
    else goToOverview(router, store.filter, backStatus.value)
  } else if (item.value && hasCommand(event, 'e')) {
    event.preventDefault()
    void router.push(editLink.value)
  }
})
</script>

<template>
  <section v-if="item" aria-labelledby="sb-detail-title">
    <div class="sb-detail-toolbar">
      <button class="sb-back" type="button" @click="goToOverview(router, store.filter, backStatus)">
        <ArrowLeft aria-hidden="true" />订阅总览
      </button>
      <p
        v-if="store.savedNotice?.target === 'detail' && store.savedNotice.id === item.id"
        class="sb-notice"
        aria-hidden="true"
      >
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
      <div class="sb-detail-actions">
        <button
          v-if="item.status === 'active'"
          class="sb-action sb-action-primary"
          type="button"
          :disabled="store.saving"
          @click="renewalOpen = true"
        >
          <CheckCircle2 aria-hidden="true" />确认已续费
        </button>
        <button
          v-else
          class="sb-action sb-action-primary"
          type="button"
          :disabled="store.saving"
          @click="store.restore(item.id)"
        >
          <ArchiveRestore aria-hidden="true" />恢复为在用
        </button>
        <RouterLink class="sb-action" :to="editLink">
          <Pencil aria-hidden="true" />编辑订阅
        </RouterLink>
        <button
          v-if="item.status === 'active'"
          class="sb-action"
          type="button"
          :disabled="store.saving"
          @click="store.archive(item.id)"
        >
          <Archive aria-hidden="true" />归档（已退订）
        </button>
      </div>
    </div>

    <p v-if="store.actionError && !deleteOpen" class="sb-field-error" role="alert">
      {{ store.actionError }}
    </p>

    <div class="sb-detail-grid">
      <BillingPanel :item="item" />
      <RenewPanel
        :renew="item.renew"
        :days="daysUntil(item.expiresAt, store.dayClock)"
        :status="item.status"
        :mute-reminder="item.muteReminder"
        :saving="store.saving"
        @toggle-mute="store.toggleMuteReminder(item.id)"
      />
    </div>

    <div class="sb-detail-stack">
      <RenewalHistoryPanel :records="records" />

      <section class="sb-panel sb-danger-panel" aria-labelledby="sb-danger-title">
        <h2 id="sb-danger-title">危险操作</h2>
        <div class="sb-danger-panel-body">
          <p>
            如果不再使用该服务，推荐优先使用「归档（已退订）」保留历史账单；仅在需要彻底移除记录时执行删除。
          </p>
          <button
            class="sb-action sb-action-danger"
            type="button"
            :disabled="store.saving"
            @click="deleteOpen = true"
          >
            <Trash2 aria-hidden="true" />删除订阅
          </button>
        </div>
      </section>
    </div>

    <ConfirmRenewalDialog
      :open="renewalOpen"
      :subscription="item"
      :clock="store.dayClock"
      :saving="store.saving"
      :on-confirm="(input) => store.confirmRenewal(item!.id, input)"
      @close="renewalOpen = false"
    />
    <DeleteConfirmDialog
      :open="deleteOpen"
      :name="item.name"
      :saving="store.saving"
      :error="store.actionError"
      @close="deleteOpen = false"
      @confirm="handleDelete"
    />
  </section>
  <MissingView v-else />
</template>

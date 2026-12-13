<script setup lang="ts">
import { ArrowLeft, BellRing, ShieldAlert, ShieldCheck } from 'lucide-vue-next'
import { computed, reactive, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import FormField from '../components/FormField.vue'
import { type ReminderSettingsErrors } from '../domain/schema'
import { leadDayOptions } from '../domain/types'
import { hasCommand, useShortcuts } from '../platform/shortcuts'
import { goToOverview, overviewQuery } from '../router/navigation'
import { useSubscriptionStore } from '../stores/subscriptions'

const router = useRouter()
const store = useSubscriptionStore()

const draft = reactive({
  enabled: store.reminderSettings.enabled,
  leadDays: [...store.reminderSettings.leadDays],
  reminderTime: store.reminderSettings.reminderTime,
})
const errors = ref<ReminderSettingsErrors>({})
const saveError = ref('')
const testNotice = ref<{ ok: boolean; message: string } | null>(null)

watch(
  () => store.reminderSettings,
  (next) => {
    draft.enabled = next.enabled
    draft.leadDays = [...next.leadDays]
    draft.reminderTime = next.reminderTime
  },
  { deep: true },
)

const mutedSubscriptions = computed(() => store.activeSorted.filter((item) => item.muteReminder))

const permissionInfo = computed(() => {
  switch (store.notificationPermission) {
    case 'granted':
      return {
        tone: 'green' as const,
        label: '已授权',
        description: '系统通知权限已开启，到达提醒时间后将主动发送 macOS 系统通知。',
      }
    case 'denied':
      return {
        tone: 'danger' as const,
        label: '已拒绝',
        description: '请在 macOS「系统设置 → 通知 → 续订簿」中开启允许通知。',
      }
    case 'prompt':
      return {
        tone: 'warm' as const,
        label: '未授权',
        description: '需要授权系统通知权限后，才能在到期前收到提醒。',
      }
    default:
      return {
        tone: 'muted' as const,
        label: '当前环境不支持',
        description: '当前浏览器环境未开启系统通知，可在 macOS 桌面端使用原生通知。',
      }
  }
})

function leadDayLabel(day: number) {
  return day === 0 ? '当天' : `提前 ${day} 天`
}

function toggleLeadDay(day: number) {
  if (draft.leadDays.includes(day)) {
    draft.leadDays = draft.leadDays.filter((item) => item !== day)
  } else {
    draft.leadDays = [...draft.leadDays, day]
  }
  delete errors.value.leadDays
}

async function onToggleEnabled() {
  if (draft.enabled && store.notificationPermission === 'prompt') {
    await store.requestNotificationPermission()
  }
}

async function requestPermission() {
  await store.requestNotificationPermission()
}

async function sendTest() {
  testNotice.value = await store.sendTestNotification()
}

async function save() {
  saveError.value = ''
  errors.value = {}
  const result = await store.updateReminderSettings({
    enabled: draft.enabled,
    leadDays: [...draft.leadDays],
    reminderTime: draft.reminderTime,
  })
  if (result.ok) return
  errors.value = result.errors ?? {}
  saveError.value = result.error ?? ''
}

useShortcuts((event) => {
  if (hasCommand(event, '[')) {
    event.preventDefault()
    goToOverview(router, store.filter, store.statusView)
  }
})
</script>

<template>
  <section aria-labelledby="sb-settings-title">
    <button
      class="sb-back"
      type="button"
      @click="goToOverview(router, store.filter, store.statusView)"
    >
      <ArrowLeft aria-hidden="true" />订阅总览
    </button>

    <div class="sb-page-heading">
      <h1 id="sb-settings-title" tabindex="-1">提醒设置</h1>
    </div>

    <p
      v-if="store.savedNotice?.target === 'settings'"
      class="sb-inline-feedback"
      aria-hidden="true"
    >
      {{ store.savedNotice.message }}
    </p>

    <div class="sb-detail-stack">
      <section class="sb-panel" aria-labelledby="sb-permission-title">
        <div class="sb-panel-top">
          <h2 id="sb-permission-title">通知权限与测试</h2>
          <span class="sb-chip" :data-tone="permissionInfo.tone">
            <ShieldCheck v-if="store.notificationPermission === 'granted'" aria-hidden="true" />
            <ShieldAlert v-else aria-hidden="true" />
            {{ permissionInfo.label }}
          </span>
        </div>
        <p class="sb-settings-desc">{{ permissionInfo.description }}</p>
        <div class="sb-detail-actions sb-settings-actions">
          <button
            v-if="store.notificationPermission === 'prompt'"
            class="sb-action sb-action-primary"
            type="button"
            @click="requestPermission"
          >
            授权系统通知
          </button>
          <button class="sb-action" type="button" @click="sendTest">
            <BellRing aria-hidden="true" />发送测试通知
          </button>
        </div>
        <p v-if="testNotice" :class="testNotice.ok ? 'sb-notice' : 'sb-field-error'" role="alert">
          {{ testNotice.message }}
        </p>
      </section>

      <section class="sb-panel" aria-labelledby="sb-reminder-rules-title">
        <h2 id="sb-reminder-rules-title">到期提醒规则</h2>
        <form novalidate @submit.prevent="save">
          <fieldset class="sb-field-grid" :disabled="store.saving">
            <div class="sb-field sb-field-wide">
              <label class="sb-toggle">
                <input
                  v-model="draft.enabled"
                  type="checkbox"
                  name="enabled"
                  @change="onToggleEnabled"
                />
                <span class="sb-toggle-copy">
                  <span class="sb-toggle-title">开启系统到期提醒</span>
                  <span class="sb-toggle-desc">
                    仅对「在用」且未静音的订阅发送提醒；同一提醒节点仅发送一次。
                  </span>
                </span>
              </label>
            </div>

            <div class="sb-field sb-field-wide">
              <span>提醒提前天数</span>
              <div class="sb-day-options" role="group" aria-label="提醒提前天数">
                <button
                  v-for="day in leadDayOptions"
                  :key="day"
                  class="sb-day-chip"
                  type="button"
                  :aria-pressed="draft.leadDays.includes(day)"
                  @click="toggleLeadDay(day)"
                >
                  {{ leadDayLabel(day) }}
                </button>
              </div>
              <p v-if="errors.leadDays" class="sb-field-error">{{ errors.leadDays }}</p>
            </div>

            <FormField
              name="reminderTime"
              label="每日提醒时间"
              hint="UTC+8"
              :error="errors.reminderTime"
            >
              <template #default="{ control }">
                <input v-bind="control" v-model="draft.reminderTime" type="time" required />
              </template>
            </FormField>
          </fieldset>

          <p v-if="saveError" class="sb-field-error sb-save-error" role="alert">
            {{ saveError }}
          </p>

          <div class="sb-modal-actions">
            <button class="sb-action sb-action-primary" type="submit" :disabled="store.saving">
              {{ store.saving ? '正在保存…' : '保存设置' }}
            </button>
          </div>
        </form>
      </section>

      <section class="sb-panel" aria-labelledby="sb-muted-list-title">
        <h2 id="sb-muted-list-title">单项静音订阅</h2>
        <p class="sb-settings-desc">已归档订阅已自动停止提醒；以下为当前在用但已单独静音的订阅：</p>
        <ul v-if="mutedSubscriptions.length" class="sb-muted-list">
          <li v-for="item in mutedSubscriptions" :key="item.id">
            <RouterLink
              class="sb-muted-link"
              :to="{ name: 'detail', params: { id: item.id }, query: overviewQuery(store.filter) }"
            >
              <span>{{ item.name }}</span>
              <span class="sb-muted-action">前往管理</span>
            </RouterLink>
          </li>
        </ul>
        <p v-else class="sb-settings-empty">当前没有静音的在用订阅。</p>
      </section>
    </div>
  </section>
</template>

<style scoped>
.sb-settings-desc {
  margin-top: 8px;
  color: var(--sb-muted);
  font-size: 13px;
}
.sb-settings-actions {
  margin-top: 12px;
}
.sb-settings-empty {
  margin-top: 10px;
  color: var(--sb-muted);
  font-size: 13px;
}
.sb-muted-list {
  margin-top: 10px;
  padding: 0;
  list-style: none;
}
.sb-muted-list li + li {
  border-top: 1px solid var(--sb-line);
}
.sb-muted-link {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 0;
  font-size: 13px;
  font-weight: 600;
}
.sb-muted-action {
  color: var(--sb-accent);
  font-size: 12px;
}
</style>

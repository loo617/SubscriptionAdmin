<script setup lang="ts">
import { nextTick, reactive, ref, watch } from 'vue'
import { formatTime } from '../domain/format'
import { createRenewalDraft, type RenewalFieldErrors, type RenewalInput } from '../domain/schema'
import { daysUntil, type Clock } from '../domain/time'
import { cycleLabels, type Subscription } from '../domain/types'
import { useShortcuts } from '../platform/shortcuts'
import DateTimeField from './DateTimeField.vue'
import FormField from './FormField.vue'
import MoneyField from './MoneyField.vue'

const props = defineProps<{
  open: boolean
  subscription: Subscription
  clock: Clock
  saving?: boolean
  onConfirm: (
    input: RenewalInput,
  ) => Promise<{ ok: boolean; errors?: RenewalFieldErrors; error?: string }>
}>()

const emit = defineEmits<{ close: [] }>()
const form = ref<HTMLFormElement>()
const draft = reactive<RenewalInput>({
  renewedAt: '',
  nextExpiresAt: '',
  amount: '',
  note: '',
})
const errors = ref<RenewalFieldErrors>({})
const submitError = ref('')

watch(
  () => props.open,
  async (isOpen) => {
    if (!isOpen) return
    Object.assign(draft, createRenewalDraft(props.subscription, props.clock))
    errors.value = {}
    submitError.value = ''
    await nextTick()
    form.value?.querySelector<HTMLElement>('input')?.focus()
  },
)

function clearFieldError(event: Event) {
  const field = (event.target as HTMLElement).dataset.field as keyof RenewalInput | undefined
  if (field) delete errors.value[field]
}

async function submit() {
  if (props.saving) return
  submitError.value = ''
  const result = await props.onConfirm({ ...draft })
  if (result.ok) {
    emit('close')
    return
  }
  errors.value = result.errors ?? {}
  submitError.value = result.error ?? ''
  await nextTick()
  form.value
    ?.querySelector<HTMLElement>('[aria-invalid="true"]:not(:disabled), [data-save-error]')
    ?.focus()
}

useShortcuts((event) => {
  if (!props.open || props.saving) return
  if (event.key === 'Escape') {
    event.preventDefault()
    emit('close')
  }
})
</script>

<template>
  <div v-if="open" class="sb-modal-backdrop" @click.self="!saving && emit('close')">
    <section
      class="sb-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sb-confirm-renewal-title"
    >
      <div class="sb-modal-header">
        <h2 id="sb-confirm-renewal-title">确认已续费</h2>
      </div>
      <div class="sb-modal-summary">
        <p>
          当前到期：<strong>{{ formatTime(subscription.expiresAt) }}</strong
          >（{{ cycleLabels[subscription.cycle] }}）
        </p>
        <p v-if="daysUntil(subscription.expiresAt, clock) < 0">
          该订阅已过期，如已跨越多个周期，可手动调整下期到期时间。
        </p>
      </div>
      <form ref="form" novalidate @submit.prevent="submit" @input="clearFieldError">
        <fieldset class="sb-field-grid" :disabled="saving">
          <DateTimeField
            v-model="draft.nextExpiresAt"
            name="nextExpiresAt"
            label="下期到期"
            :error="errors.nextExpiresAt"
            :time-optional="subscription.kind === 'server'"
          />
          <MoneyField v-model="draft.amount" label="本次实付金额（¥）" :error="errors.amount" />
          <FormField name="renewedAt" label="续费日期" hint="UTC+8" :error="errors.renewedAt">
            <template #default="{ control }">
              <input
                v-bind="control"
                v-model="draft.renewedAt"
                type="date"
                min="1900-01-01"
                max="9999-12-31"
                required
              />
            </template>
          </FormField>
          <FormField name="note" label="续费备注" hint="选填" :error="errors.note" wide>
            <template #default="{ control }">
              <input
                v-bind="control"
                v-model="draft.note"
                type="text"
                maxlength="120"
                placeholder="例如 官网活动续费 / 账单号"
              />
            </template>
          </FormField>
        </fieldset>
        <p
          v-if="submitError"
          class="sb-field-error sb-save-error"
          role="alert"
          tabindex="-1"
          data-save-error
        >
          {{ submitError }}
        </p>
        <div class="sb-modal-actions">
          <button class="sb-action" type="button" :disabled="saving" @click="emit('close')">
            取消
          </button>
          <button class="sb-action sb-action-primary" type="submit" :disabled="saving">
            {{ saving ? '正在保存…' : '确认续费' }}
          </button>
        </div>
      </form>
    </section>
  </div>
</template>

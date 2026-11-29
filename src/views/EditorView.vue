<script setup lang="ts">
import { ArrowLeft } from 'lucide-vue-next'
import { nextTick, reactive, ref } from 'vue'
import { onBeforeRouteLeave, useRouter } from 'vue-router'
import DateTimeField from '../components/DateTimeField.vue'
import FormField from '../components/FormField.vue'
import MoneyField from '../components/MoneyField.vue'
import SelectField from '../components/SelectField.vue'
import { createDraft, type EditorInput, type FieldErrors } from '../domain/schema'
import {
  cycleLabels,
  cycles,
  kindLabels,
  kinds,
  renewLabels,
  renewModes,
  resetLabels,
  resetPeriods,
} from '../domain/types'
import { hasCommand, useShortcuts } from '../platform/shortcuts'
import { filterQuery } from '../router/navigation'
import { useSubscriptionStore } from '../stores/subscriptions'
import MissingView from './MissingView.vue'

const props = defineProps<{ id?: string }>()
const router = useRouter()
const store = useSubscriptionStore()
const previous = props.id ? store.byId(props.id) : undefined
const draft = reactive(createDraft(store.filter, previous))
const errors = ref<FieldErrors>({})
const form = ref<HTMLFormElement>()
const title = props.id ? '编辑订阅' : '新增订阅'

store.saveError = ''
onBeforeRouteLeave(() => !store.saving)

function cancel() {
  if (store.saving) return
  const back = router.options.history.state.back
  const source = typeof back === 'string' ? router.resolve(back) : undefined
  if (source?.name === 'home' || source?.name === 'detail') {
    router.back()
  } else {
    const query = filterQuery(store.filter)
    void router.replace(
      props.id ? { name: 'detail', params: { id: props.id }, query } : { name: 'home', query },
    )
  }
}

function clearFieldError(event: Event) {
  const field = (event.target as HTMLElement).dataset.field as keyof EditorInput | undefined
  if (!field) return
  delete errors.value[field]
  if (field === 'total') delete errors.value.remaining
  if (field === 'kind') errors.value = {}
}

async function save() {
  if (store.saving) return
  const result = await store.save(draft, props.id)
  if (result.ok) {
    const filter = store.filter === result.subscription.kind ? store.filter : 'all'
    await router.replace({
      name: 'detail',
      params: { id: result.subscription.id },
      query: filterQuery(filter),
    })
    return
  }

  errors.value = result.errors ?? {}
  await nextTick()
  form.value
    ?.querySelector<HTMLElement>('[aria-invalid="true"]:not(:disabled), [data-save-error]')
    ?.focus()
}

useShortcuts((event) => {
  if (!form.value) return
  if (event.key === 'Escape') {
    event.preventDefault()
    cancel()
    return
  }
  const target = event.target
  const inputEnter =
    event.key === 'Enter' &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.altKey &&
    target instanceof HTMLInputElement &&
    target.form === form.value &&
    (target.type === 'text' || target.type === 'number')
  if (hasCommand(event, 's') || inputEnter) {
    event.preventDefault()
    if (!store.saving) form.value.requestSubmit()
  }
})
</script>

<template>
  <section v-if="!id || previous" aria-labelledby="sb-editor-title">
    <button class="sb-back" type="button" :disabled="store.saving" @click="cancel">
      <ArrowLeft aria-hidden="true" />{{ id ? '订阅详情' : '订阅总览' }}
    </button>
    <form
      ref="form"
      class="sb-editor-form"
      novalidate
      @submit.prevent="save"
      @input="clearFieldError"
    >
      <div class="sb-page-heading sb-editor-heading">
        <h1 id="sb-editor-title" tabindex="-1">{{ title }}</h1>
      </div>
      <div class="sb-editor-grid">
        <section class="sb-panel" aria-labelledby="sb-form-basics">
          <h2 id="sb-form-basics">订阅信息</h2>
          <fieldset class="sb-field-grid" :disabled="store.saving" aria-labelledby="sb-form-basics">
            <SelectField
              v-model="draft.kind"
              name="kind"
              label="订阅类型"
              :labels="kindLabels"
              :options="kinds"
              :error="errors.kind"
            />
            <FormField name="name" label="订阅名称" :error="errors.name">
              <template #default="{ control }">
                <input
                  v-bind="control"
                  v-model="draft.name"
                  type="text"
                  maxlength="80"
                  placeholder="例如 香港 VPS"
                  required
                />
              </template>
            </FormField>
            <FormField name="context" label="备注" hint="选填" :error="errors.context" wide>
              <template #default="{ control }">
                <input
                  v-bind="control"
                  v-model="draft.context"
                  type="text"
                  maxlength="120"
                  placeholder="例如 生产环境"
                />
              </template>
            </FormField>
            <DateTimeField
              v-model="draft.expiresAt"
              name="expiresAt"
              label="到期"
              :error="errors.expiresAt"
              :time-optional="draft.kind === 'server'"
            />
            <SelectField
              v-model="draft.cycle"
              name="cycle"
              label="订阅周期"
              :labels="cycleLabels"
              :options="cycles"
              :error="errors.cycle"
            />
            <MoneyField v-model="draft.amount" :error="errors.amount" />
          </fieldset>
        </section>

        <section
          :hidden="draft.kind !== 'server'"
          class="sb-panel"
          aria-labelledby="sb-form-server"
        >
          <h2 id="sb-form-server">续费设置</h2>
          <fieldset
            class="sb-field-grid"
            :disabled="draft.kind !== 'server' || store.saving"
            aria-labelledby="sb-form-server"
          >
            <SelectField
              v-model="draft.renew"
              name="renew"
              label="续费方式"
              :labels="renewLabels"
              :options="renewModes"
              :error="errors.renew"
              wide
            />
          </fieldset>
        </section>
        <section :hidden="draft.kind !== 'token'" class="sb-panel" aria-labelledby="sb-form-token">
          <h2 id="sb-form-token">额度与重置</h2>
          <fieldset
            class="sb-field-grid"
            :disabled="draft.kind !== 'token' || store.saving"
            aria-labelledby="sb-form-token"
          >
            <FormField name="total" label="总额度" hint="Credits" :error="errors.total">
              <template #default="{ control }">
                <input
                  v-bind="control"
                  v-model="draft.total"
                  type="text"
                  inputmode="numeric"
                  required
                />
              </template>
            </FormField>
            <FormField name="remaining" label="剩余额度" hint="Credits" :error="errors.remaining">
              <template #default="{ control }">
                <input
                  v-bind="control"
                  v-model="draft.remaining"
                  type="text"
                  inputmode="numeric"
                  required
                />
              </template>
            </FormField>
            <DateTimeField
              v-model="draft.resetAt"
              name="resetAt"
              label="下次重置"
              :error="errors.resetAt"
            />
            <SelectField
              v-model="draft.period"
              name="period"
              label="重置周期"
              hint="选填"
              :labels="resetLabels"
              :options="resetPeriods"
              :error="errors.period"
              wide
              optional
            />
          </fieldset>
        </section>
      </div>
      <p
        v-if="store.saveError"
        class="sb-field-error sb-save-error"
        role="alert"
        tabindex="-1"
        data-save-error
      >
        {{ store.saveError }}
      </p>
      <div class="sb-form-actions">
        <button class="sb-action" type="button" :disabled="store.saving" @click="cancel">
          取消
        </button>
        <button class="sb-action sb-action-primary" type="submit" :disabled="store.saving">
          {{ store.saving ? '正在保存…' : '保存订阅' }}
        </button>
      </div>
    </form>
  </section>
  <MissingView v-else />
</template>

import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { clock, createRepository } from '../data'
import type { SubscriptionRepository } from '../data/repository'
import { editorSchema, toSubscription, type EditorInput, type FieldErrors } from '../domain/schema'
import { sortByExpiry } from '../domain/sort'
import { summarize } from '../domain/summary'
import { currentDate, fixedClock } from '../domain/time'
import type { Filter, Subscription } from '../domain/types'

type SaveResult = { ok: true; subscription: Subscription } | { ok: false; errors?: FieldErrors }

function newId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()

  // Some WebViews expose getRandomValues on their custom scheme, but require HTTPS for randomUUID.
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export const useSubscriptionStore = defineStore('subscriptions', () => {
  const items = ref<Subscription[]>([])
  const loaded = ref(false)
  const loading = ref(false)
  const saving = ref(false)
  const loadError = ref('')
  const saveError = ref('')
  const savedNotice = ref<{ id: string; message: string } | null>(null)
  const filter = ref<Filter>('all')
  const today = ref(currentDate(clock))
  let repository: SubscriptionRepository | undefined

  const sorted = computed(() => sortByExpiry(items.value))
  const visible = computed(() =>
    filter.value === 'all'
      ? sorted.value
      : sorted.value.filter((item) => item.kind === filter.value),
  )
  const dayClock = computed(() => fixedClock(`${today.value}T00:00:00+08:00`))
  const summary = computed(() => summarize(sorted.value, dayClock.value))
  const byId = (id: string) => items.value.find((item) => item.id === id)

  function refreshDate() {
    today.value = currentDate(clock)
  }

  async function load() {
    if (loading.value || saving.value) return
    loading.value = true
    loadError.value = ''
    try {
      repository ??= createRepository()
      items.value = await repository.list()
      loaded.value = true
    } catch (error) {
      console.error('Could not load subscriptions', error)
      loadError.value = '无法读取本机订阅，请重试。'
    } finally {
      loading.value = false
    }
  }

  async function save(input: EditorInput, id?: string): Promise<SaveResult> {
    if (saving.value || !loaded.value || !repository) return { ok: false }

    saveError.value = ''
    const parsed = editorSchema.safeParse(input)
    if (!parsed.success) {
      const errors: FieldErrors = {}
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as keyof EditorInput
        errors[field] ??= issue.message
      }
      return { ok: false, errors }
    }

    saving.value = true
    try {
      const previous = id ? byId(id) : undefined
      if (id && !previous) throw new Error('Subscription no longer exists')

      const subscription = toSubscription(parsed.data, previous, id ?? newId(), clock)
      await repository.upsert(subscription)
      try {
        items.value = await repository.list()
      } catch (error) {
        // The write committed. Reflect it immediately so a failed read cannot cause a duplicate retry.
        console.error('Could not reload subscriptions after saving', error)
        items.value = [...items.value.filter((item) => item.id !== subscription.id), subscription]
      }
      savedNotice.value = { id: subscription.id, message: id ? '订阅已保存' : '订阅已新增' }
      return { ok: true, subscription }
    } catch (error) {
      console.error('Could not save subscription', error)
      saveError.value = '保存失败，填写的内容已保留。请重试。'
      return { ok: false }
    } finally {
      saving.value = false
    }
  }

  return {
    items,
    loaded,
    loading,
    saving,
    loadError,
    saveError,
    savedNotice,
    filter,
    today,
    dayClock,
    sorted,
    visible,
    summary,
    byId,
    refreshDate,
    load,
    save,
  }
})

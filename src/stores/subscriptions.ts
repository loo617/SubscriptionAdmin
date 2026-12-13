import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { clock as defaultClock, createRepository } from '../data'
import type { SubscriptionRepository } from '../data/repository'
import { findDueReminders } from '../domain/reminders'
import {
  editorSchema,
  parseRenewalInput,
  reminderSettingsSchema,
  toSubscription,
  type EditorInput,
  type FieldErrors,
  type RenewalFieldErrors,
  type RenewalInput,
  type ReminderSettingsErrors,
} from '../domain/schema'
import { sortArchived, sortByExpiry } from '../domain/sort'
import { summarize } from '../domain/summary'
import { currentDate, fixedClock, shiftChargeDate, toIso8601Cst, type Clock } from '../domain/time'
import {
  defaultReminderSettings,
  type Filter,
  type ReminderLog,
  type ReminderSettings,
  type RenewalRecord,
  type StatusView,
  type Subscription,
} from '../domain/types'
import {
  createNotificationDriver,
  type NotificationDriver,
  type NotificationPermissionState,
} from '../platform/notifications'

type SaveResult = { ok: true; subscription: Subscription } | { ok: false; errors?: FieldErrors }
type RenewalResult =
  | { ok: true; subscription: Subscription; record: RenewalRecord }
  | { ok: false; errors?: RenewalFieldErrors; error?: string }
type SettingsResult =
  | { ok: true; settings: ReminderSettings }
  | { ok: false; errors?: ReminderSettingsErrors; error?: string }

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
  const renewals = ref<Record<string, RenewalRecord[]>>({})
  const reminderSettings = ref<ReminderSettings>({
    ...defaultReminderSettings,
    leadDays: [...defaultReminderSettings.leadDays],
  })
  const reminderLogs = ref<ReminderLog[]>([])
  const notificationPermission = ref<NotificationPermissionState>('unsupported')
  const loaded = ref(false)
  const loading = ref(false)
  const saving = ref(false)
  const loadError = ref('')
  const saveError = ref('')
  const actionError = ref('')
  const savedNotice = ref<{
    target: 'detail' | 'home' | 'settings'
    id?: string
    message: string
  } | null>(null)
  const filter = ref<Filter>('all')
  const statusView = ref<StatusView>('active')

  let repository: SubscriptionRepository | undefined
  let notificationDriver: NotificationDriver | undefined
  let activeClock: Clock = defaultClock
  let checkingReminders = false

  const today = ref(currentDate(activeClock))

  const activeSorted = computed(() =>
    sortByExpiry(items.value.filter((item) => item.status === 'active')),
  )
  const archivedSorted = computed(() =>
    sortArchived(items.value.filter((item) => item.status === 'archived')),
  )
  const activeCount = computed(() => activeSorted.value.length)
  const archivedCount = computed(() => archivedSorted.value.length)
  const sorted = computed(() =>
    statusView.value === 'archived' ? archivedSorted.value : activeSorted.value,
  )
  const visible = computed(() =>
    filter.value === 'all'
      ? sorted.value
      : sorted.value.filter((item) => item.kind === filter.value),
  )
  const dayClock = computed(() => fixedClock(`${today.value}T00:00:00+08:00`))
  const summary = computed(() => summarize(activeSorted.value, dayClock.value))
  const byId = (id: string) => items.value.find((item) => item.id === id)
  const renewalsFor = (id: string): RenewalRecord[] => renewals.value[id] ?? []

  function groupRenewals(records: readonly RenewalRecord[]): Record<string, RenewalRecord[]> {
    const grouped: Record<string, RenewalRecord[]> = {}
    for (const record of records) {
      grouped[record.subscriptionId] ??= []
      grouped[record.subscriptionId].push(record)
    }
    return grouped
  }

  function configureDependencies(deps: {
    repository?: SubscriptionRepository
    notificationDriver?: NotificationDriver
    clock?: Clock
  }) {
    if (deps.repository) repository = deps.repository
    if (deps.notificationDriver) notificationDriver = deps.notificationDriver
    if (deps.clock) {
      activeClock = deps.clock
      today.value = currentDate(activeClock)
    }
  }

  function ensureNotificationDriver(): NotificationDriver {
    notificationDriver ??= createNotificationDriver()
    return notificationDriver
  }

  function refreshDate() {
    today.value = currentDate(activeClock)
  }

  async function refreshNotificationPermission() {
    notificationPermission.value = await ensureNotificationDriver().getPermission()
    return notificationPermission.value
  }

  async function requestNotificationPermission() {
    notificationPermission.value = await ensureNotificationDriver().requestPermission()
    if (notificationPermission.value === 'granted') {
      await checkReminders()
    }
    return notificationPermission.value
  }

  async function sendTestNotification(): Promise<{ ok: boolean; message: string }> {
    const driver = ensureNotificationDriver()
    let permission = await driver.getPermission()
    if (permission === 'prompt') {
      permission = await driver.requestPermission()
    }
    notificationPermission.value = permission
    if (permission === 'unsupported') {
      return { ok: false, message: '当前环境不支持系统通知，请在 macOS 桌面应用中测试。' }
    }
    if (permission === 'denied') {
      return { ok: false, message: '通知权限已被拒绝，请在 macOS 系统设置中允许「续订簿」通知。' }
    }
    const sent = await driver.send({
      title: '续订簿测试通知',
      body: '系统到期提醒已就绪，到达设定时间后将主动提醒即将到期的订阅。',
    })
    return sent
      ? { ok: true, message: '测试通知已发送。' }
      : { ok: false, message: '发送测试通知失败，请检查系统通知设置。' }
  }

  async function checkReminders() {
    if (checkingReminders || !loaded.value || !repository) return
    checkingReminders = true
    try {
      const due = findDueReminders(
        items.value,
        reminderSettings.value,
        reminderLogs.value,
        activeClock,
      )
      if (due.length === 0) return

      const driver = ensureNotificationDriver()
      const permission = await driver.getPermission()
      notificationPermission.value = permission
      if (permission !== 'granted') return

      for (const candidate of due) {
        const sent = await driver.send({
          title: candidate.title,
          body: candidate.body,
          subscriptionId: candidate.subscription.id,
        })
        if (!sent) continue
        const log: ReminderLog = {
          subscriptionId: candidate.subscription.id,
          expiresAt: candidate.subscription.expiresAt,
          leadDays: candidate.leadDays,
          sentAt: toIso8601Cst(activeClock.now()),
        }
        await repository.markReminderSent(log)
        reminderLogs.value = [...reminderLogs.value, log]
      }
    } catch (error) {
      console.error('Could not check due reminders', error)
    } finally {
      checkingReminders = false
    }
  }

  async function load() {
    if (loading.value || saving.value) return
    loading.value = true
    loadError.value = ''
    try {
      repository ??= createRepository()
      const [loadedItems, loadedRenewals, loadedSettings, loadedLogs] = await Promise.all([
        repository.list(),
        repository.listAllRenewals(),
        repository.getReminderSettings(),
        repository.listReminderLogs(),
      ])
      items.value = loadedItems
      renewals.value = groupRenewals(loadedRenewals)
      reminderSettings.value = loadedSettings
      reminderLogs.value = loadedLogs
      await refreshNotificationPermission()
      loaded.value = true
      await checkReminders()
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

      const subscription = toSubscription(parsed.data, previous, id ?? newId(), activeClock)
      await repository.upsert(subscription)
      try {
        items.value = await repository.list()
      } catch (error) {
        // The write committed. Reflect it immediately so a failed read cannot cause a duplicate retry.
        console.error('Could not reload subscriptions after saving', error)
        items.value = [...items.value.filter((item) => item.id !== subscription.id), subscription]
      }
      savedNotice.value = {
        target: 'detail',
        id: subscription.id,
        message: id ? '订阅已保存' : '订阅已新增',
      }
      await checkReminders()
      return { ok: true, subscription }
    } catch (error) {
      console.error('Could not save subscription', error)
      saveError.value = '保存失败，填写的内容已保留。请重试。'
      return { ok: false }
    } finally {
      saving.value = false
    }
  }

  async function confirmRenewal(id: string, input: RenewalInput): Promise<RenewalResult> {
    if (saving.value || !loaded.value || !repository) return { ok: false }
    const previous = byId(id)
    if (!previous) return { ok: false, error: '找不到这条订阅。' }

    const parsed = parseRenewalInput(input, previous)
    if (!parsed.ok) return { ok: false, errors: parsed.errors }

    saving.value = true
    actionError.value = ''
    try {
      const nowIso = toIso8601Cst(activeClock.now())
      const nextCharge = shiftChargeDate(
        previous.expiresAt,
        parsed.data.nextExpiresAt,
        previous.charge,
      )
      const updated: Subscription = {
        ...previous,
        expiresAt: parsed.data.nextExpiresAt,
        ...(nextCharge ? { charge: nextCharge } : {}),
        updatedAt: nowIso,
      }
      const record: RenewalRecord = {
        id: newId(),
        subscriptionId: previous.id,
        renewedAt: parsed.data.renewedAt,
        previousExpiresAt: previous.expiresAt,
        nextExpiresAt: parsed.data.nextExpiresAt,
        amountCents: parsed.data.amount,
        note: parsed.data.note,
        createdAt: nowIso,
      }

      await repository.addRenewal(updated, record)
      items.value = [...items.value.filter((item) => item.id !== updated.id), updated]
      renewals.value = {
        ...renewals.value,
        [updated.id]: [record, ...(renewals.value[updated.id] ?? [])],
      }
      savedNotice.value = {
        target: 'detail',
        id: updated.id,
        message: '已确认续费，到期时间已顺延',
      }
      await checkReminders()
      return { ok: true, subscription: updated, record }
    } catch (error) {
      console.error('Could not confirm renewal', error)
      return { ok: false, error: '确认续费失败，请重试。' }
    } finally {
      saving.value = false
    }
  }

  async function archive(id: string): Promise<boolean> {
    if (saving.value || !loaded.value || !repository) return false
    const previous = byId(id)
    if (!previous || previous.status === 'archived') return false

    saving.value = true
    actionError.value = ''
    try {
      const nowIso = toIso8601Cst(activeClock.now())
      const updated: Subscription = {
        ...previous,
        status: 'archived',
        archivedAt: nowIso,
        updatedAt: nowIso,
      }
      await repository.upsert(updated)
      items.value = [...items.value.filter((item) => item.id !== updated.id), updated]
      savedNotice.value = {
        target: 'detail',
        id: updated.id,
        message: '订阅已归档',
      }
      return true
    } catch (error) {
      console.error('Could not archive subscription', error)
      actionError.value = '归档失败，请重试。'
      return false
    } finally {
      saving.value = false
    }
  }

  async function restore(id: string): Promise<boolean> {
    if (saving.value || !loaded.value || !repository) return false
    const previous = byId(id)
    if (!previous || previous.status === 'active') return false

    saving.value = true
    actionError.value = ''
    try {
      const nowIso = toIso8601Cst(activeClock.now())
      const updated: Subscription = {
        ...previous,
        status: 'active',
        archivedAt: undefined,
        updatedAt: nowIso,
      }
      await repository.upsert(updated)
      items.value = [...items.value.filter((item) => item.id !== updated.id), updated]
      savedNotice.value = {
        target: 'detail',
        id: updated.id,
        message: '订阅已恢复为在用',
      }
      await checkReminders()
      return true
    } catch (error) {
      console.error('Could not restore subscription', error)
      actionError.value = '恢复失败，请重试。'
      return false
    } finally {
      saving.value = false
    }
  }

  async function toggleMuteReminder(id: string): Promise<boolean> {
    if (saving.value || !loaded.value || !repository) return false
    const previous = byId(id)
    if (!previous) return false

    saving.value = true
    actionError.value = ''
    try {
      const nowIso = toIso8601Cst(activeClock.now())
      const updated: Subscription = {
        ...previous,
        muteReminder: !previous.muteReminder,
        updatedAt: nowIso,
      }
      await repository.upsert(updated)
      items.value = [...items.value.filter((item) => item.id !== updated.id), updated]
      savedNotice.value = {
        target: 'detail',
        id: updated.id,
        message: updated.muteReminder ? '已静音此订阅提醒' : '已开启此订阅提醒',
      }
      if (!updated.muteReminder) {
        await checkReminders()
      }
      return true
    } catch (error) {
      console.error('Could not toggle mute reminder', error)
      actionError.value = '更新提醒状态失败，请重试。'
      return false
    } finally {
      saving.value = false
    }
  }

  async function remove(id: string): Promise<boolean> {
    if (saving.value || !loaded.value || !repository) return false
    saving.value = true
    actionError.value = ''
    try {
      await repository.delete(id)
      items.value = items.value.filter((item) => item.id !== id)
      const nextRenewals = { ...renewals.value }
      delete nextRenewals[id]
      renewals.value = nextRenewals
      reminderLogs.value = reminderLogs.value.filter((log) => log.subscriptionId !== id)
      savedNotice.value = {
        target: 'home',
        message: '订阅已永久删除',
      }
      return true
    } catch (error) {
      console.error('Could not delete subscription', error)
      actionError.value = '删除失败，请重试。'
      return false
    } finally {
      saving.value = false
    }
  }

  async function updateReminderSettings(next: ReminderSettings): Promise<SettingsResult> {
    if (saving.value || !loaded.value || !repository) return { ok: false }

    const parsed = reminderSettingsSchema.safeParse(next)
    if (!parsed.success) {
      const errors: ReminderSettingsErrors = {}
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as keyof ReminderSettings
        errors[field] ??= issue.message
      }
      return { ok: false, errors }
    }

    saving.value = true
    try {
      const nowIso = toIso8601Cst(activeClock.now())
      await repository.saveReminderSettings(parsed.data, nowIso)
      reminderSettings.value = parsed.data
      savedNotice.value = {
        target: 'settings',
        message: '提醒设置已保存',
      }
      if (parsed.data.enabled) {
        await checkReminders()
      }
      return { ok: true, settings: parsed.data }
    } catch (error) {
      console.error('Could not save reminder settings', error)
      return { ok: false, error: '保存提醒设置失败，请重试。' }
    } finally {
      saving.value = false
    }
  }

  function onOpenSubscription(handler: (subscriptionId: string) => void) {
    return ensureNotificationDriver().onOpenSubscription(handler)
  }

  return {
    items,
    renewals,
    reminderSettings,
    reminderLogs,
    notificationPermission,
    loaded,
    loading,
    saving,
    loadError,
    saveError,
    actionError,
    savedNotice,
    filter,
    statusView,
    today,
    dayClock,
    activeSorted,
    archivedSorted,
    activeCount,
    archivedCount,
    sorted,
    visible,
    summary,
    byId,
    renewalsFor,
    configureDependencies,
    refreshDate,
    refreshNotificationPermission,
    requestNotificationPermission,
    sendTestNotification,
    checkReminders,
    load,
    save,
    confirmRenewal,
    archive,
    restore,
    toggleMuteReminder,
    remove,
    updateReminderSettings,
    onOpenSubscription,
  }
})

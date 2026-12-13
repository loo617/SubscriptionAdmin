import {
  defaultReminderSettings,
  type ReminderLog,
  type ReminderSettings,
  type RenewalRecord,
  type Subscription,
} from '../domain/types'
import type { SubscriptionRepository } from './repository'

export const storageKey = 'renewbook:subscriptions:v1'
type SubscriptionStorage = Pick<Storage, 'getItem' | 'setItem'>

function normalizeSubscription(raw: Subscription): Subscription {
  const status = raw.status === 'archived' ? 'archived' : 'active'
  return {
    ...raw,
    status,
    archivedAt: status === 'archived' ? raw.archivedAt : undefined,
    muteReminder: Boolean(raw.muteReminder),
  }
}

export class MemoryRepository implements SubscriptionRepository {
  private items: Subscription[]
  private renewals: RenewalRecord[] = []
  private reminderSettings: ReminderSettings = {
    ...defaultReminderSettings,
    leadDays: [...defaultReminderSettings.leadDays],
  }
  private reminderLogs: ReminderLog[] = []

  constructor(
    initial: readonly Subscription[] = [],
    private readonly storage?: SubscriptionStorage,
    private readonly key = storageKey,
  ) {
    this.items = structuredClone(initial.map(normalizeSubscription))
  }

  private read(): Subscription[] {
    const stored = this.storage?.getItem(this.key)
    if (stored == null) return structuredClone(this.items)
    const value: unknown = JSON.parse(stored)
    if (!Array.isArray(value)) throw new Error('Invalid subscriptions data')
    return (value as Subscription[]).map(normalizeSubscription)
  }

  private readJson<T>(suffix: string, fallback: T): T {
    const stored = this.storage?.getItem(`${this.key}:${suffix}`)
    if (stored == null) return structuredClone(fallback)
    return JSON.parse(stored) as T
  }

  private writeJson(suffix: string, value: unknown) {
    this.storage?.setItem(`${this.key}:${suffix}`, JSON.stringify(value))
  }

  async list() {
    return this.read()
  }

  async get(id: string) {
    return this.read().find((item) => item.id === id) ?? null
  }

  async upsert(subscription: Subscription) {
    const normalized = normalizeSubscription(subscription)
    const items = this.read()
    const index = items.findIndex(({ id }) => id === normalized.id)
    if (index < 0) items.push(normalized)
    else items[index] = normalized

    this.storage?.setItem(this.key, JSON.stringify(items))
    this.items = structuredClone(items)
  }

  async delete(id: string) {
    const items = this.read().filter((item) => item.id !== id)
    this.storage?.setItem(this.key, JSON.stringify(items))
    this.items = structuredClone(items)

    const renewals = this.readJson<RenewalRecord[]>('renewals', this.renewals).filter(
      (record) => record.subscriptionId !== id,
    )
    this.writeJson('renewals', renewals)
    this.renewals = structuredClone(renewals)

    const logs = this.readJson<ReminderLog[]>('reminder-logs', this.reminderLogs).filter(
      (log) => log.subscriptionId !== id,
    )
    this.writeJson('reminder-logs', logs)
    this.reminderLogs = structuredClone(logs)
  }

  async listRenewals(subscriptionId: string) {
    return (await this.listAllRenewals()).filter(
      (record) => record.subscriptionId === subscriptionId,
    )
  }

  async listAllRenewals() {
    const records = this.readJson<RenewalRecord[]>('renewals', this.renewals)
    return records.sort(
      (a, b) => b.renewedAt.localeCompare(a.renewedAt) || b.createdAt.localeCompare(a.createdAt),
    )
  }

  async addRenewal(subscription: Subscription, record: RenewalRecord) {
    await this.upsert(subscription)
    const renewals = this.readJson<RenewalRecord[]>('renewals', this.renewals)
    renewals.push(record)
    this.writeJson('renewals', renewals)
    this.renewals = structuredClone(renewals)
  }

  async getReminderSettings() {
    return this.readJson<ReminderSettings>('reminder-settings', this.reminderSettings)
  }

  async saveReminderSettings(settings: ReminderSettings) {
    const next: ReminderSettings = {
      enabled: settings.enabled,
      leadDays: [...settings.leadDays],
      reminderTime: settings.reminderTime,
    }
    this.writeJson('reminder-settings', next)
    this.reminderSettings = structuredClone(next)
  }

  async listReminderLogs() {
    return this.readJson<ReminderLog[]>('reminder-logs', this.reminderLogs)
  }

  async markReminderSent(log: ReminderLog) {
    const logs = this.readJson<ReminderLog[]>('reminder-logs', this.reminderLogs)
    const exists = logs.some(
      (item) =>
        item.subscriptionId === log.subscriptionId &&
        item.expiresAt === log.expiresAt &&
        item.leadDays === log.leadDays,
    )
    if (exists) return
    logs.push(log)
    this.writeJson('reminder-logs', logs)
    this.reminderLogs = structuredClone(logs)
  }
}

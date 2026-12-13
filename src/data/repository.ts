import type { ReminderLog, ReminderSettings, RenewalRecord, Subscription } from '../domain/types'

export interface SubscriptionRepository {
  list(): Promise<Subscription[]>
  get(id: string): Promise<Subscription | null>
  upsert(subscription: Subscription): Promise<void>
  delete(id: string): Promise<void>
  listRenewals(subscriptionId: string): Promise<RenewalRecord[]>
  listAllRenewals(): Promise<RenewalRecord[]>
  addRenewal(subscription: Subscription, record: RenewalRecord): Promise<void>
  getReminderSettings(): Promise<ReminderSettings>
  saveReminderSettings(settings: ReminderSettings, updatedAt: string): Promise<void>
  listReminderLogs(): Promise<ReminderLog[]>
  markReminderSent(log: ReminderLog): Promise<void>
}

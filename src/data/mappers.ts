import {
  defaultReminderSettings,
  type Cycle,
  type Kind,
  type ReminderLog,
  type ReminderSettings,
  type RenewalRecord,
  type RenewMode,
  type Subscription,
  type SubscriptionStatus,
} from '../domain/types'

export interface SubscriptionRow {
  id: string
  kind: Kind
  name: string
  context: string
  expires_at: string
  cycle: Cycle
  amount_cents: number
  renew: RenewMode
  charge_date: string | null
  status: SubscriptionStatus
  archived_at: string | null
  mute_reminder: number
  created_at: string
  updated_at: string
}

export function fromRow(row: SubscriptionRow): Subscription {
  const status: SubscriptionStatus = row.status === 'archived' ? 'archived' : 'active'
  const base = {
    id: row.id,
    name: row.name,
    context: row.context,
    expiresAt: row.expires_at,
    cycle: row.cycle,
    amountCents: row.amount_cents,
    renew: row.renew,
    ...(row.charge_date ? { charge: row.charge_date } : {}),
    status,
    ...(status === 'archived' && row.archived_at ? { archivedAt: row.archived_at } : {}),
    muteReminder: Boolean(row.mute_reminder),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
  return row.kind === 'server' ? { ...base, kind: 'server' } : { ...base, kind: 'token' }
}

export function toRow(item: Subscription): SubscriptionRow {
  return {
    id: item.id,
    kind: item.kind,
    name: item.name,
    context: item.context,
    expires_at: item.expiresAt,
    cycle: item.cycle,
    amount_cents: item.amountCents,
    renew: item.renew,
    charge_date: item.charge ?? null,
    status: item.status,
    archived_at: item.status === 'archived' ? (item.archivedAt ?? null) : null,
    mute_reminder: item.muteReminder ? 1 : 0,
    created_at: item.createdAt,
    updated_at: item.updatedAt,
  }
}

export interface RenewalRecordRow {
  id: string
  subscription_id: string
  renewed_at: string
  previous_expires_at: string
  next_expires_at: string
  amount_cents: number
  note: string
  created_at: string
}

export function fromRenewalRow(row: RenewalRecordRow): RenewalRecord {
  return {
    id: row.id,
    subscriptionId: row.subscription_id,
    renewedAt: row.renewed_at,
    previousExpiresAt: row.previous_expires_at,
    nextExpiresAt: row.next_expires_at,
    amountCents: row.amount_cents,
    note: row.note,
    createdAt: row.created_at,
  }
}

export function toRenewalRow(record: RenewalRecord): RenewalRecordRow {
  return {
    id: record.id,
    subscription_id: record.subscriptionId,
    renewed_at: record.renewedAt,
    previous_expires_at: record.previousExpiresAt,
    next_expires_at: record.nextExpiresAt,
    amount_cents: record.amountCents,
    note: record.note,
    created_at: record.createdAt,
  }
}

export interface ReminderSettingsRow {
  id: number
  enabled: number
  lead_days: string
  reminder_time: string
  updated_at: string
}

export function fromReminderSettingsRow(row?: ReminderSettingsRow | null): ReminderSettings {
  if (!row) return { ...defaultReminderSettings, leadDays: [...defaultReminderSettings.leadDays] }
  let leadDays: number[] = [...defaultReminderSettings.leadDays]
  try {
    const parsed: unknown = JSON.parse(row.lead_days)
    if (Array.isArray(parsed)) {
      leadDays = parsed.filter((value): value is number => Number.isInteger(value))
    }
  } catch {
    // Keep default leadDays on malformed JSON
  }
  return {
    enabled: Boolean(row.enabled),
    leadDays,
    reminderTime: row.reminder_time || defaultReminderSettings.reminderTime,
  }
}

export interface ReminderLogRow {
  subscription_id: string
  expires_at: string
  lead_days: number
  sent_at: string
}

export function fromReminderLogRow(row: ReminderLogRow): ReminderLog {
  return {
    subscriptionId: row.subscription_id,
    expiresAt: row.expires_at,
    leadDays: row.lead_days,
    sentAt: row.sent_at,
  }
}

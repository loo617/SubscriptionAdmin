import Database from '@tauri-apps/plugin-sql'
import type { ReminderLog, ReminderSettings, RenewalRecord, Subscription } from '../domain/types'
import {
  fromReminderLogRow,
  fromReminderSettingsRow,
  fromRenewalRow,
  fromRow,
  toRenewalRow,
  toRow,
  type ReminderLogRow,
  type ReminderSettingsRow,
  type RenewalRecordRow,
  type SubscriptionRow,
} from './mappers'
import type { SubscriptionRepository } from './repository'

export class SqliteRepository implements SubscriptionRepository {
  // The native plugin preloads and migrates this database before the window starts.
  private readonly db = Database.get('sqlite:subscriptions.db')

  async list() {
    const rows = await this.db.select<SubscriptionRow[]>(
      'SELECT * FROM subscriptions ORDER BY expires_at',
    )
    return rows.map(fromRow)
  }

  async get(id: string) {
    const [row] = await this.db.select<SubscriptionRow[]>(
      'SELECT * FROM subscriptions WHERE id = $1',
      [id],
    )
    return row ? fromRow(row) : null
  }

  async upsert(subscription: Subscription) {
    const row = toRow(subscription)
    await this.db.execute(
      `INSERT INTO subscriptions (
        id, kind, name, context, expires_at, cycle, amount_cents, renew, charge_date,
        status, archived_at, mute_reminder, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
      ON CONFLICT(id) DO UPDATE SET
        kind = excluded.kind, name = excluded.name, context = excluded.context,
        expires_at = excluded.expires_at, cycle = excluded.cycle, amount_cents = excluded.amount_cents,
        renew = excluded.renew, charge_date = excluded.charge_date,
        status = excluded.status, archived_at = excluded.archived_at,
        mute_reminder = excluded.mute_reminder, updated_at = excluded.updated_at`,
      [
        row.id,
        row.kind,
        row.name,
        row.context,
        row.expires_at,
        row.cycle,
        row.amount_cents,
        row.renew,
        row.charge_date,
        row.status,
        row.archived_at,
        row.mute_reminder,
        row.created_at,
        row.updated_at,
      ],
    )
  }

  async delete(id: string) {
    await this.db.execute('DELETE FROM reminder_logs WHERE subscription_id = $1', [id])
    await this.db.execute('DELETE FROM renewal_records WHERE subscription_id = $1', [id])
    await this.db.execute('DELETE FROM subscriptions WHERE id = $1', [id])
  }

  async listRenewals(subscriptionId: string) {
    const rows = await this.db.select<RenewalRecordRow[]>(
      'SELECT * FROM renewal_records WHERE subscription_id = $1 ORDER BY renewed_at DESC, created_at DESC',
      [subscriptionId],
    )
    return rows.map(fromRenewalRow)
  }

  async listAllRenewals() {
    const rows = await this.db.select<RenewalRecordRow[]>(
      'SELECT * FROM renewal_records ORDER BY renewed_at DESC, created_at DESC',
    )
    return rows.map(fromRenewalRow)
  }

  async addRenewal(subscription: Subscription, record: RenewalRecord) {
    await this.upsert(subscription)
    const row = toRenewalRow(record)
    await this.db.execute(
      `INSERT INTO renewal_records (
        id, subscription_id, renewed_at, previous_expires_at, next_expires_at,
        amount_cents, note, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        row.id,
        row.subscription_id,
        row.renewed_at,
        row.previous_expires_at,
        row.next_expires_at,
        row.amount_cents,
        row.note,
        row.created_at,
      ],
    )
  }

  async getReminderSettings() {
    const [row] = await this.db.select<ReminderSettingsRow[]>(
      'SELECT * FROM reminder_settings WHERE id = 1',
    )
    return fromReminderSettingsRow(row)
  }

  async saveReminderSettings(settings: ReminderSettings, updatedAt: string) {
    await this.db.execute(
      `INSERT INTO reminder_settings (id, enabled, lead_days, reminder_time, updated_at)
       VALUES (1, $1, $2, $3, $4)
       ON CONFLICT(id) DO UPDATE SET
         enabled = excluded.enabled,
         lead_days = excluded.lead_days,
         reminder_time = excluded.reminder_time,
         updated_at = excluded.updated_at`,
      [
        settings.enabled ? 1 : 0,
        JSON.stringify(settings.leadDays),
        settings.reminderTime,
        updatedAt,
      ],
    )
  }

  async listReminderLogs() {
    const rows = await this.db.select<ReminderLogRow[]>('SELECT * FROM reminder_logs')
    return rows.map(fromReminderLogRow)
  }

  async markReminderSent(log: ReminderLog) {
    await this.db.execute(
      `INSERT OR IGNORE INTO reminder_logs (subscription_id, expires_at, lead_days, sent_at)
       VALUES ($1, $2, $3, $4)`,
      [log.subscriptionId, log.expiresAt, log.leadDays, log.sentAt],
    )
  }
}

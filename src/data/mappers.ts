import type { Cycle, Kind, RenewMode, ResetPeriod, Subscription } from '../domain/types'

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
  quota_total: number | null
  quota_remaining: number | null
  quota_reset_at: string | null
  quota_reset_period: ResetPeriod | null
  created_at: string
  updated_at: string
}

export function fromRow(row: SubscriptionRow): Subscription {
  const base = {
    id: row.id,
    name: row.name,
    context: row.context,
    expiresAt: row.expires_at,
    cycle: row.cycle,
    amountCents: row.amount_cents,
    ...(row.charge_date ? { charge: row.charge_date } : {}),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
  if (row.kind === 'server') return { ...base, kind: 'server', renew: row.renew }

  if (row.quota_total === null || row.quota_remaining === null || row.quota_reset_at === null) {
    throw new Error(`Missing quota for subscription ${row.id}`)
  }
  return {
    ...base,
    kind: 'token',
    renew: 'auto',
    quota: {
      total: row.quota_total,
      remaining: row.quota_remaining,
      resetAt: row.quota_reset_at,
      ...(row.quota_reset_period ? { period: row.quota_reset_period } : {}),
    },
  }
}

export function toRow(item: Subscription): SubscriptionRow {
  const quota = item.kind === 'token' ? item.quota : undefined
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
    quota_total: quota?.total ?? null,
    quota_remaining: quota?.remaining ?? null,
    quota_reset_at: quota?.resetAt ?? null,
    quota_reset_period: quota?.period ?? null,
    created_at: item.createdAt,
    updated_at: item.updatedAt,
  }
}

import type { Cycle, Kind, RenewMode, Subscription } from '../domain/types'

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
  return {
    ...base,
    kind: 'token',
    renew: 'auto',
  }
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
    created_at: item.createdAt,
    updated_at: item.updatedAt,
  }
}

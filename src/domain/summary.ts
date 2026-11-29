import { daysUntil, type Clock } from './time'
import type { Subscription, TokenQuota } from './types'

export function summarize(items: readonly Subscription[], clock: Clock) {
  const dueInMonth: { id: string; days: number }[] = []
  let dueSoon = 0
  let manual = 0
  let amountCents = 0n

  for (const item of items) {
    const days = daysUntil(item.expiresAt, clock)
    if (days < 0 || days > 30) continue
    dueInMonth.push({ id: item.id, days })
    if (item.renew !== 'off') amountCents += BigInt(item.amountCents)
    if (days <= 7) {
      dueSoon++
      if (item.renew === 'manual') manual++
    }
  }

  return { dueInMonth, dueSoon, manual, amountCents }
}

export function quotaPercent(quota: TokenQuota): number {
  return Math.round((quota.remaining / quota.total) * 100)
}

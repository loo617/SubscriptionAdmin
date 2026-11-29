import { fixedClock } from '../domain/time'
import type { Subscription } from '../domain/types'

const timestamp = '2026-11-28T12:00:00+08:00'
export const demoClock = fixedClock(timestamp)
const recorded = { createdAt: timestamp, updatedAt: timestamp }

export const demoSubscriptions: Subscription[] = [
  {
    ...recorded,
    id: 'hong-kong',
    kind: 'server',
    name: '香港 VPS',
    context: '生产环境',
    expiresAt: '2026-12-02T23:59:00+08:00',
    cycle: 'yearly',
    amountCents: 36000,
    renew: 'manual',
  },
  {
    ...recorded,
    id: 'atlas',
    kind: 'token',
    name: 'Atlas Token Plan',
    context: 'Pro 套餐',
    expiresAt: '2026-12-04T23:59:00+08:00',
    cycle: 'monthly',
    amountCents: 9900,
    renew: 'auto',
    charge: '2026-12-04',
    quota: {
      total: 50000,
      remaining: 28400,
      resetAt: '2026-11-30T00:00:00+08:00',
      period: 'weekly',
    },
  },
  {
    ...recorded,
    id: 'singapore',
    kind: 'server',
    name: '新加坡 VPS',
    context: '测试环境',
    expiresAt: '2026-12-09T23:59:00+08:00',
    cycle: 'monthly',
    amountCents: 6800,
    renew: 'auto',
    charge: '2026-12-07',
  },
  {
    ...recorded,
    id: 'nova',
    kind: 'token',
    name: 'Nova Token Plan',
    context: 'Team 套餐',
    expiresAt: '2026-12-15T23:59:00+08:00',
    cycle: 'monthly',
    amountCents: 12900,
    renew: 'auto',
    charge: '2026-12-14',
    quota: {
      total: 100000,
      remaining: 73000,
      resetAt: '2026-12-15T08:00:00+08:00',
      period: 'monthly',
    },
  },
  {
    ...recorded,
    id: 'backup',
    kind: 'server',
    name: '备份服务器',
    context: '归档存储',
    expiresAt: '2027-01-09T23:59:00+08:00',
    cycle: 'yearly',
    amountCents: 48000,
    renew: 'manual',
  },
]

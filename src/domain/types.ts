export const kinds = ['server', 'token'] as const
export const cycles = ['weekly', 'monthly', 'quarterly', 'semiannual', 'yearly'] as const
export const renewModes = ['manual', 'auto', 'off'] as const
export const resetPeriods = ['daily', 'weekly', 'monthly'] as const

export type Kind = (typeof kinds)[number]
export type Filter = 'all' | Kind
export type Cycle = (typeof cycles)[number]
export type RenewMode = (typeof renewModes)[number]
export type ResetPeriod = (typeof resetPeriods)[number]

export const kindLabels = { server: '服务器', token: 'Token Plan' }
export const cycleLabels = {
  weekly: '周付',
  monthly: '月付',
  quarterly: '季付',
  semiannual: '半年付',
  yearly: '年付',
}
export const renewLabels = { manual: '手动续费', auto: '自动续费', off: '到期不续费' }
export const renewTones = { manual: 'warm', auto: 'green', off: 'accent' }
export const resetLabels = { daily: '每日', weekly: '每周', monthly: '每月' }

interface SubscriptionBase {
  id: string
  name: string
  context: string
  expiresAt: string
  cycle: Cycle
  amountCents: number
  charge?: string
  createdAt: string
  updatedAt: string
}

export interface ServerSubscription extends SubscriptionBase {
  kind: 'server'
  renew: RenewMode
}

export interface TokenQuota {
  total: number
  remaining: number
  resetAt: string
  period?: ResetPeriod
}

export interface TokenSubscription extends SubscriptionBase {
  kind: 'token'
  renew: 'auto'
  quota: TokenQuota
}

export type Subscription = ServerSubscription | TokenSubscription

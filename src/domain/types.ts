export const kinds = ['server', 'token'] as const
export const cycles = ['weekly', 'monthly', 'quarterly', 'semiannual', 'yearly'] as const
export const renewModes = ['manual', 'auto', 'off'] as const
export const subscriptionStatuses = ['active', 'archived'] as const
export const leadDayOptions = [30, 14, 7, 3, 1, 0] as const

export type Kind = (typeof kinds)[number]
export type Filter = 'all' | Kind
export type Cycle = (typeof cycles)[number]
export type RenewMode = (typeof renewModes)[number]
export type SubscriptionStatus = (typeof subscriptionStatuses)[number]
export type StatusView = SubscriptionStatus

export const kindLabels = { server: '服务器', token: 'Token Plan' }
export const cycleLabels = {
  weekly: '周付',
  monthly: '月付',
  quarterly: '季付',
  semiannual: '半年付',
  yearly: '年付',
}
export const renewLabels = { manual: '手动续费', auto: '自动续费', off: '到期不续费' }
export const renewTones = { manual: 'warm', auto: 'green', off: 'muted' } as const
export const statusLabels = { active: '在用', archived: '已归档' }

interface SubscriptionBase {
  id: string
  name: string
  context: string
  expiresAt: string
  cycle: Cycle
  amountCents: number
  renew: RenewMode
  charge?: string
  status: SubscriptionStatus
  archivedAt?: string
  muteReminder: boolean
  createdAt: string
  updatedAt: string
}

export interface ServerSubscription extends SubscriptionBase {
  kind: 'server'
}

export interface TokenSubscription extends SubscriptionBase {
  kind: 'token'
}

export type Subscription = ServerSubscription | TokenSubscription

export interface RenewalRecord {
  id: string
  subscriptionId: string
  renewedAt: string
  previousExpiresAt: string
  nextExpiresAt: string
  amountCents: number
  note: string
  createdAt: string
}

export interface ReminderSettings {
  enabled: boolean
  leadDays: number[]
  reminderTime: string
}

export const defaultReminderSettings: ReminderSettings = {
  enabled: false,
  leadDays: [7, 3, 0],
  reminderTime: '09:00',
}

export interface ReminderLog {
  subscriptionId: string
  expiresAt: string
  leadDays: number
  sentAt: string
}

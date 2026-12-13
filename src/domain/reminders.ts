import { formatCents, formatDate, formatTime } from './format'
import { sortByExpiry } from './sort'
import { currentTimeHHmm, daysUntil, type Clock } from './time'
import { cycleLabels, type ReminderLog, type ReminderSettings, type Subscription } from './types'

export interface ReminderCandidate {
  subscription: Subscription
  leadDays: number
  title: string
  body: string
}

export function buildReminderMessage(
  subscription: Subscription,
  leadDays: number,
): { title: string; body: string } {
  const timing = leadDays === 0 ? '今天到期' : `${leadDays} 天后到期`

  if (subscription.renew === 'off') {
    return {
      title: `${subscription.name} ${timing}（到期不续费）`,
      body: `已设到期不续费，请确认是否备份数据/停服。服务到期：${formatTime(subscription.expiresAt)}。`,
    }
  }

  if (subscription.renew === 'manual') {
    return {
      title: `${subscription.name} ${timing}`,
      body: `需手动续费，每期 ¥${formatCents(subscription.amountCents)}（${cycleLabels[subscription.cycle]}）。服务到期：${formatTime(subscription.expiresAt)}。`,
    }
  }

  const chargeNote = subscription.charge ? `，预计扣款 ${formatDate(subscription.charge)}` : ''
  return {
    title: `${subscription.name} ${timing}`,
    body: `已设自动续费，每期 ¥${formatCents(subscription.amountCents)}（${cycleLabels[subscription.cycle]}）${chargeNote}。服务到期：${formatTime(subscription.expiresAt)}。`,
  }
}

export function findDueReminders(
  subscriptions: readonly Subscription[],
  settings: ReminderSettings,
  logs: readonly ReminderLog[],
  clock: Clock,
): ReminderCandidate[] {
  if (!settings.enabled || settings.leadDays.length === 0) return []
  if (currentTimeHHmm(clock) < settings.reminderTime) return []

  const sent = new Set(logs.map((log) => `${log.subscriptionId}|${log.expiresAt}|${log.leadDays}`))
  const leadSet = new Set(settings.leadDays)
  const due: Subscription[] = []
  const leadById = new Map<string, number>()

  for (const item of subscriptions) {
    if (item.status !== 'active' || item.muteReminder) continue
    const days = daysUntil(item.expiresAt, clock)
    if (!leadSet.has(days)) continue
    const key = `${item.id}|${item.expiresAt}|${days}`
    if (sent.has(key)) continue
    due.push(item)
    leadById.set(item.id, days)
  }

  return sortByExpiry(due).map((subscription) => {
    const leadDays = leadById.get(subscription.id)!
    const message = buildReminderMessage(subscription, leadDays)
    return { subscription, leadDays, ...message }
  })
}

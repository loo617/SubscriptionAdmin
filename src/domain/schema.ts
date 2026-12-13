import { z } from 'zod'
import { formatCents } from './format'
import {
  currentDate,
  fromDateInputValue,
  fromInputValue,
  nextExpiryDate,
  toIso8601Cst,
  type Clock,
} from './time'
import {
  cycles,
  leadDayOptions,
  renewModes,
  type Filter,
  type Kind,
  type ReminderSettings,
  type Subscription,
} from './types'

const requiredTime = z.string().transform((value, ctx) => {
  const iso = fromInputValue(value)
  if (iso) return iso
  ctx.addIssue({ code: 'custom', message: '请输入有效的日期和时分。' })
  return z.NEVER
})

const optionalServerTime = z.preprocess(
  (value) =>
    typeof value === 'string' ? value.replace(/^(\d{4}-\d{2}-\d{2})T?$/, '$1T23:59') : value,
  requiredTime,
)

const optionalChargeDate = z.string().transform((value, ctx) => {
  const trimmed = value.trim()
  if (!trimmed) return undefined
  const parsed = fromDateInputValue(trimmed)
  if (parsed) return parsed
  ctx.addIssue({ code: 'custom', message: '请输入有效的预计扣款日期。' })
  return z.NEVER
})

const requiredDate = z.string().transform((value, ctx) => {
  const parsed = fromDateInputValue(value.trim())
  if (parsed) return parsed
  ctx.addIssue({ code: 'custom', message: '请输入有效的日期。' })
  return z.NEVER
})

const amount = z
  .string()
  .regex(/^\d+(\.\d{1,2})?$/, '请输入非负金额，最多两位小数。')
  .transform((value) => {
    const [yuan, fraction = ''] = value.split('.')
    return Number(`${yuan}${fraction.padEnd(2, '0')}`)
  })
  .refine(Number.isSafeInteger, '金额超出可保存的范围。')

const basics = z.object({
  name: z.string().trim().min(1, '请输入订阅名称。').max(80, '订阅名称最多 80 字。'),
  context: z.string().trim().max(120, '备注最多 120 字。'),
  cycle: z.enum(cycles, { error: '请选择订阅周期。' }),
  amount,
  renew: z.enum(renewModes, { error: '请选择续费方式。' }),
  charge: optionalChargeDate,
  muteReminder: z.boolean(),
})

const serverSchema = basics.extend({
  kind: z.literal('server'),
  expiresAt: optionalServerTime,
})

const tokenSchema = basics.extend({
  kind: z.literal('token'),
  expiresAt: requiredTime,
})

export const editorSchema = z.discriminatedUnion('kind', [serverSchema, tokenSchema])

export interface EditorInput {
  kind: Kind
  name: string
  context: string
  expiresAt: string
  cycle: string
  amount: string
  renew: string
  charge: string
  muteReminder: boolean
}

export type FieldErrors = Partial<Record<keyof EditorInput, string>>

export function createDraft(filter: Filter, previous?: Subscription): EditorInput {
  const kind = previous?.kind ?? (filter === 'token' ? 'token' : 'server')
  return {
    kind,
    name: previous?.name ?? '',
    context: previous?.context ?? '',
    expiresAt: previous?.expiresAt.slice(0, 16) ?? '',
    cycle: previous?.cycle ?? 'monthly',
    amount: previous ? formatCents(previous.amountCents, false) : '',
    renew: previous?.renew ?? (kind === 'token' ? 'auto' : 'manual'),
    charge: previous?.charge ?? '',
    muteReminder: previous?.muteReminder ?? false,
  }
}

export function toSubscription(
  input: z.output<typeof editorSchema>,
  previous: Subscription | undefined,
  id: string,
  clock: Clock,
): Subscription {
  const updatedAt = toIso8601Cst(clock.now())
  const base = {
    id,
    name: input.name,
    context: input.context,
    expiresAt: input.expiresAt,
    cycle: input.cycle,
    amountCents: input.amount,
    renew: input.renew,
    ...(input.charge ? { charge: input.charge } : {}),
    status: previous?.status ?? ('active' as const),
    ...(previous?.status === 'archived' && previous.archivedAt
      ? { archivedAt: previous.archivedAt }
      : {}),
    muteReminder: input.muteReminder,
    createdAt: previous?.createdAt ?? updatedAt,
    updatedAt,
  }
  return input.kind === 'server' ? { ...base, kind: 'server' } : { ...base, kind: 'token' }
}

export interface RenewalInput {
  renewedAt: string
  nextExpiresAt: string
  amount: string
  note: string
}

export type RenewalFieldErrors = Partial<Record<keyof RenewalInput, string>>

export function createRenewalDraft(subscription: Subscription, clock: Clock): RenewalInput {
  return {
    renewedAt: currentDate(clock),
    nextExpiresAt: nextExpiryDate(subscription.expiresAt, subscription.cycle).slice(0, 16),
    amount: formatCents(subscription.amountCents, false),
    note: '',
  }
}

export function parseRenewalInput(
  input: RenewalInput,
  subscription: Subscription,
):
  | { ok: true; data: { renewedAt: string; nextExpiresAt: string; amount: number; note: string } }
  | { ok: false; errors: RenewalFieldErrors } {
  const schema = z
    .object({
      renewedAt: requiredDate,
      nextExpiresAt: subscription.kind === 'server' ? optionalServerTime : requiredTime,
      amount,
      note: z.string().trim().max(120, '备注最多 120 字。'),
    })
    .superRefine((val, ctx) => {
      if (Date.parse(val.nextExpiresAt) <= Date.parse(subscription.expiresAt)) {
        ctx.addIssue({
          code: 'custom',
          path: ['nextExpiresAt'],
          message: '新到期时间须晚于当前到期时间。',
        })
      }
    })

  const parsed = schema.safeParse(input)
  if (parsed.success) return { ok: true, data: parsed.data }

  const errors: RenewalFieldErrors = {}
  for (const issue of parsed.error.issues) {
    const field = issue.path[0] as keyof RenewalInput
    errors[field] ??= issue.message
  }
  return { ok: false, errors }
}

const allowedLeadDays = new Set<number>(leadDayOptions)

export const reminderSettingsSchema = z
  .object({
    enabled: z.boolean(),
    leadDays: z
      .array(z.number().int())
      .transform((days) =>
        [...new Set(days.filter((day) => allowedLeadDays.has(day)))].sort((a, b) => b - a),
      ),
    reminderTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, '请输入有效的提醒时间。'),
  })
  .superRefine((val, ctx) => {
    if (val.enabled && val.leadDays.length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['leadDays'],
        message: '开启提醒后请至少选择一个提醒时间点。',
      })
    }
  })

export type ReminderSettingsErrors = Partial<Record<keyof ReminderSettings, string>>

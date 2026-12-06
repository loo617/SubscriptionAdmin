import { z } from 'zod'
import { formatCents } from './format'
import { fromInputValue, toIso8601Cst, type Clock } from './time'
import { cycles, renewModes, type Filter, type Kind, type Subscription } from './types'

const requiredTime = z.string().transform((value, ctx) => {
  const iso = fromInputValue(value)
  if (iso) return iso
  ctx.addIssue({ code: 'custom', message: '请输入有效的日期和时分。' })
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
})

const serverSchema = basics.extend({
  kind: z.literal('server'),
  expiresAt: z.preprocess(
    (value) =>
      typeof value === 'string' ? value.replace(/^(\d{4}-\d{2}-\d{2})T?$/, '$1T23:59') : value,
    requiredTime,
  ),
  renew: z.enum(renewModes, { error: '请选择续费方式。' }),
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
}

export type FieldErrors = Partial<Record<keyof EditorInput, string>>

export function createDraft(filter: Filter, previous?: Subscription): EditorInput {
  return {
    kind: previous?.kind ?? (filter === 'token' ? 'token' : 'server'),
    name: previous?.name ?? '',
    context: previous?.context ?? '',
    expiresAt: previous?.expiresAt.slice(0, 16) ?? '',
    cycle: previous?.cycle ?? 'monthly',
    amount: previous ? formatCents(previous.amountCents, false) : '',
    renew: previous?.kind === 'server' ? previous.renew : 'manual',
  }
}

export function toSubscription(
  input: z.output<typeof editorSchema>,
  previous: Subscription | undefined,
  id: string,
  clock: Clock,
): Subscription {
  const updatedAt = toIso8601Cst(clock.now())
  const renew = input.kind === 'server' ? input.renew : 'auto'
  const charge =
    previous?.kind === input.kind && previous.expiresAt === input.expiresAt && renew === 'auto'
      ? previous.charge
      : undefined
  const base = {
    id,
    name: input.name,
    context: input.context,
    expiresAt: input.expiresAt,
    cycle: input.cycle,
    amountCents: input.amount,
    ...(charge ? { charge } : {}),
    createdAt: previous?.createdAt ?? updatedAt,
    updatedAt,
  }
  if (input.kind === 'server') return { ...base, kind: 'server', renew }
  return {
    ...base,
    kind: 'token',
    renew: 'auto',
  }
}

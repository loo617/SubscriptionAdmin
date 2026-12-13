import { describe, expect, it } from 'vitest'
import { demoClock, demoSubscriptions } from '../../src/data/demo'
import { formatCents } from '../../src/domain/format'
import { buildReminderMessage, findDueReminders } from '../../src/domain/reminders'
import {
  createDraft,
  createRenewalDraft,
  editorSchema,
  parseRenewalInput,
  reminderSettingsSchema,
  toSubscription,
} from '../../src/domain/schema'
import { sortArchived, sortByExpiry } from '../../src/domain/sort'
import { summarize } from '../../src/domain/summary'
import {
  addMonthsClamped,
  dateAfter,
  daysUntil,
  fixedClock,
  fromDateInputValue,
  fromInputValue,
  nextExpiryDate,
  shiftChargeDate,
} from '../../src/domain/time'
import type {
  ReminderLog,
  ReminderSettings,
  ServerSubscription,
  Subscription,
  TokenSubscription,
} from '../../src/domain/types'

const server = demoSubscriptions.find(
  (item): item is ServerSubscription => item.kind === 'server' && item.renew === 'auto',
)!
const atlas = demoSubscriptions.find(
  (item): item is TokenSubscription => item.kind === 'token' && item.id === 'atlas',
)!

describe('UTC+8 dates and sorting', () => {
  it('uses the local calendar date near midnight', () => {
    const expiry = '2026-11-29T00:01:00+08:00'
    expect(daysUntil(expiry, fixedClock('2026-11-28T15:59:00Z'))).toBe(1)
    expect(daysUntil(expiry, fixedClock('2026-11-28T16:00:00Z'))).toBe(0)
    expect(daysUntil(expiry, fixedClock('2026-11-29T15:59:00Z'))).toBe(0)
    expect(daysUntil(expiry, fixedClock('2026-11-29T16:00:00Z'))).toBe(-1)
  })

  it.each(['2026-02-29T00:00', '2026-11-31T08:00', '2026-12-01T24:00', '2026-12-01T8:00'])(
    'rejects invalid input %s',
    (value) => {
      expect(fromInputValue(value)).toBeNull()
    },
  )

  it.each(['2026-02-29', '2026-11-31', '1899-12-31', '2026-12'])(
    'rejects invalid date input %s',
    (value) => {
      expect(fromDateInputValue(value)).toBeNull()
    },
  )

  it('accepts a valid leap date and sorts by day, time and name', () => {
    expect(fromInputValue('2028-02-29T07:30')).toBe('2028-02-29T07:30:00+08:00')
    expect(fromDateInputValue('2028-02-29')).toBe('2028-02-29')
    const subs = [
      { ...server, id: 'new-year', expiresAt: '2027-01-01T00:00:00+08:00' },
      { ...server, id: 'late', expiresAt: '2026-12-31T23:59:00+08:00' },
      { ...server, id: 'b', name: 'B', expiresAt: '2026-12-31T10:00:00+08:00' },
      { ...server, id: 'a', name: 'A', expiresAt: '2026-12-31T10:00:00+08:00' },
    ]
    expect(sortByExpiry(subs).map(({ id }) => id)).toEqual(['a', 'b', 'late', 'new-year'])
    expect(subs[0].id).toBe('new-year')
  })

  it('sorts archived subscriptions by archivedAt descending', () => {
    const subs = [
      {
        ...server,
        id: 'old',
        status: 'archived' as const,
        archivedAt: '2026-11-20T10:00:00+08:00',
      },
      {
        ...server,
        id: 'new',
        status: 'archived' as const,
        archivedAt: '2026-11-28T10:00:00+08:00',
      },
    ]
    expect(sortArchived(subs).map(({ id }) => id)).toEqual(['new', 'old'])
  })
})

describe('summary and formatting', () => {
  it('reproduces the prototype overview', () => {
    expect(demoSubscriptions.map((item) => daysUntil(item.expiresAt, demoClock))).toEqual([
      4, 6, 11, 17, 42,
    ])
    expect(summarize(demoSubscriptions, demoClock)).toMatchObject({
      dueSoon: 2,
      manual: 1,
      amountCents: 65600n,
    })
  })

  it('includes day 0, 7 and 30 and excludes nonrenewing and archived items', () => {
    const dates = [-1, 0, 7, 8, 30, 31]
    const items: Subscription[] = dates.map((days): ServerSubscription => ({
      ...server,
      id: String(days),
      expiresAt: `${dateAfter('2026-11-28', days)}T00:00:00+08:00`,
      amountCents: 100,
      renew: days === 7 ? 'off' : 'manual',
    }))
    items.push({
      ...atlas,
      id: 'token-off',
      expiresAt: '2026-12-01T10:00:00+08:00',
      amountCents: 9900,
      renew: 'off',
    })
    items.push({
      ...server,
      id: 'archived-item',
      expiresAt: '2026-11-29T10:00:00+08:00',
      amountCents: 50000,
      renew: 'manual',
      status: 'archived',
      archivedAt: '2026-11-28T10:00:00+08:00',
    })
    expect(summarize(items, demoClock)).toEqual({
      amountCents: 300n,
      dueSoon: 3,
      manual: 1,
      dueInMonth: [0, 7, 8, 30]
        .map((days) => ({ id: String(days), days }))
        .concat([{ id: 'token-off', days: 3 }]),
    })
  })

  it('formats zero, whole yuan, cents and totals beyond the safe integer range', () => {
    expect(formatCents(0)).toBe('0')
    expect(formatCents(123400)).toBe('1,234')
    expect(formatCents(123401)).toBe('1,234.01')
    expect(formatCents(123450, false)).toBe('1234.50')
    expect(formatCents(18014398509481982n)).toBe('180,143,985,094,819.82')
  })
})

describe('subscription editor schema', () => {
  const serverDraft = createDraft('all', server)
  const tokenDraft = createDraft('all', atlas)

  it.each(['-1', '1.001', '1e3', '90071992547409.92'])('rejects invalid amount %s', (amount) => {
    expect(editorSchema.safeParse({ ...serverDraft, amount }).success).toBe(false)
  })

  it('accepts zero, exact cents, optional server time and trimmed text', () => {
    expect(
      editorSchema.parse({
        ...serverDraft,
        name: ' Server ',
        expiresAt: '2027-01-02T',
        amount: '0',
      }),
    ).toMatchObject({ name: 'Server', expiresAt: '2027-01-02T23:59:00+08:00', amount: 0 })
    expect(editorSchema.parse({ ...serverDraft, amount: '90071992547409.91' }).amount).toBe(
      Number.MAX_SAFE_INTEGER,
    )
    expect(editorSchema.safeParse({ ...serverDraft, name: '   ' }).success).toBe(false)
  })

  it('supports all renew modes and charge date editing for both server and Token Plan', () => {
    for (const renew of ['manual', 'auto', 'off'] as const) {
      const parsed = editorSchema.parse({ ...tokenDraft, renew, charge: '2026-12-01' })
      const saved = toSubscription(parsed, atlas, atlas.id, demoClock)
      expect(saved.renew).toBe(renew)
      expect(saved.charge).toBe('2026-12-01')
    }
    const cleared = editorSchema.parse({ ...tokenDraft, charge: '   ', muteReminder: true })
    const savedCleared = toSubscription(cleared, atlas, atlas.id, demoClock)
    expect(savedCleared.charge).toBeUndefined()
    expect(savedCleared.muteReminder).toBe(true)

    expect(editorSchema.safeParse({ ...tokenDraft, charge: '2026-02-30' }).success).toBe(false)
    expect(editorSchema.safeParse({ ...tokenDraft, expiresAt: '2026-12-04T' }).success).toBe(false)
  })
})

describe('renewal calculation and validation', () => {
  it('computes next expiry dates across cycles and month-end boundaries', () => {
    expect(nextExpiryDate('2026-11-28T10:30:00+08:00', 'weekly')).toBe('2026-12-05T10:30:00+08:00')
    expect(addMonthsClamped('2026-01-31', 1)).toBe('2026-02-28')
    expect(addMonthsClamped('2028-01-31', 1)).toBe('2028-02-29')
    expect(addMonthsClamped('2026-03-31', 1)).toBe('2026-04-30')
    expect(nextExpiryDate('2026-01-31T23:59:00+08:00', 'monthly')).toBe('2026-02-28T23:59:00+08:00')
    expect(nextExpiryDate('2026-01-31T23:59:00+08:00', 'quarterly')).toBe(
      '2026-04-30T23:59:00+08:00',
    )
    expect(nextExpiryDate('2026-03-31T23:59:00+08:00', 'semiannual')).toBe(
      '2026-09-30T23:59:00+08:00',
    )
    expect(nextExpiryDate('2028-02-29T23:59:00+08:00', 'yearly')).toBe('2029-02-28T23:59:00+08:00')
    expect(
      shiftChargeDate('2026-12-09T23:59:00+08:00', '2027-01-09T23:59:00+08:00', '2026-12-07'),
    ).toBe('2027-01-07')
    expect(
      shiftChargeDate('2026-12-09T23:59:00+08:00', '2027-01-09T23:59:00+08:00', undefined),
    ).toBeUndefined()
  })

  it('validates renewal confirmation input', () => {
    const draft = createRenewalDraft(atlas, demoClock)
    expect(draft).toEqual({
      renewedAt: '2026-11-28',
      nextExpiresAt: '2027-01-04T23:59',
      amount: '99',
      note: '',
    })
    expect(parseRenewalInput(draft, atlas)).toEqual({
      ok: true,
      data: {
        renewedAt: '2026-11-28',
        nextExpiresAt: '2027-01-04T23:59:00+08:00',
        amount: 9900,
        note: '',
      },
    })
    const invalid = parseRenewalInput({ ...draft, nextExpiresAt: '2026-12-04T23:59' }, atlas)
    expect(invalid.ok).toBe(false)
    if (!invalid.ok) {
      expect(invalid.errors.nextExpiresAt).toBe('新到期时间须晚于当前到期时间。')
    }
  })
})

describe('reminders', () => {
  const settings: ReminderSettings = {
    enabled: true,
    leadDays: [7, 3, 0],
    reminderTime: '09:00',
  }

  it('respects global switch, reminder time, status, mute, and deduplication', () => {
    const items: TokenSubscription[] = [
      {
        ...atlas,
        id: 'due-in-3',
        expiresAt: '2026-12-01T23:59:00+08:00',
        renew: 'off',
      },
      {
        ...atlas,
        id: 'muted',
        expiresAt: '2026-12-01T23:59:00+08:00',
        muteReminder: true,
      },
      {
        ...atlas,
        id: 'archived',
        expiresAt: '2026-12-01T23:59:00+08:00',
        status: 'archived',
        archivedAt: '2026-11-28T08:00:00+08:00',
      },
    ]

    expect(
      findDueReminders(
        items,
        { ...settings, enabled: false },
        [],
        fixedClock('2026-11-28T10:00:00+08:00'),
      ),
    ).toEqual([])

    expect(findDueReminders(items, settings, [], fixedClock('2026-11-28T08:59:00+08:00'))).toEqual(
      [],
    )

    const due = findDueReminders(items, settings, [], fixedClock('2026-11-28T09:00:00+08:00'))
    expect(due).toHaveLength(1)
    expect(due[0].subscription.id).toBe('due-in-3')
    expect(due[0].leadDays).toBe(3)
    expect(due[0].body).toContain('已设到期不续费，请确认是否备份数据/停服')

    const logs: ReminderLog[] = [
      {
        subscriptionId: 'due-in-3',
        expiresAt: '2026-12-01T23:59:00+08:00',
        leadDays: 3,
        sentAt: '2026-11-28T09:00:00+08:00',
      },
    ]
    expect(
      findDueReminders(items, settings, logs, fixedClock('2026-11-28T10:00:00+08:00')),
    ).toEqual([])

    const renewed = [
      {
        ...items[0],
        expiresAt: '2027-01-01T23:59:00+08:00',
      },
    ]
    const dueNextCycle = findDueReminders(
      renewed,
      settings,
      logs,
      fixedClock('2026-12-29T09:05:00+08:00'),
    )
    expect(dueNextCycle).toHaveLength(1)
  })

  it('builds distinct messages and validates reminder settings', () => {
    expect(buildReminderMessage({ ...server, renew: 'manual' }, 0).body).toContain('需手动续费')
    expect(buildReminderMessage({ ...server, renew: 'auto' }, 7).body).toContain('预计扣款')
    expect(
      reminderSettingsSchema.safeParse({ enabled: true, leadDays: [], reminderTime: '09:00' })
        .success,
    ).toBe(false)
    expect(
      reminderSettingsSchema.parse({
        enabled: true,
        leadDays: [0, 7, 0, 99],
        reminderTime: '09:00',
      }).leadDays,
    ).toEqual([7, 0])
  })
})

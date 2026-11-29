import { describe, expect, it } from 'vitest'
import { demoClock, demoSubscriptions } from '../../src/data/demo'
import { formatCents } from '../../src/domain/format'
import { createDraft, editorSchema, toSubscription } from '../../src/domain/schema'
import { sortByExpiry } from '../../src/domain/sort'
import { quotaPercent, summarize } from '../../src/domain/summary'
import { dateAfter, daysUntil, fixedClock, fromInputValue } from '../../src/domain/time'
import type { ServerSubscription, TokenSubscription } from '../../src/domain/types'

const server = demoSubscriptions.find(
  (item): item is ServerSubscription => item.kind === 'server' && item.renew === 'auto',
)!
const atlas = demoSubscriptions.find(
  (item): item is TokenSubscription => item.kind === 'token' && item.id === 'atlas',
)!
const nova = demoSubscriptions.find(
  (item): item is TokenSubscription => item.kind === 'token' && item.id === 'nova',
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

  it('accepts a valid leap date and sorts by day, time and name', () => {
    expect(fromInputValue('2028-02-29T07:30')).toBe('2028-02-29T07:30:00+08:00')
    const subs = [
      { ...server, id: 'new-year', expiresAt: '2027-01-01T00:00:00+08:00' },
      { ...server, id: 'late', expiresAt: '2026-12-31T23:59:00+08:00' },
      { ...server, id: 'b', name: 'B', expiresAt: '2026-12-31T10:00:00+08:00' },
      { ...server, id: 'a', name: 'A', expiresAt: '2026-12-31T10:00:00+08:00' },
    ]
    expect(sortByExpiry(subs).map(({ id }) => id)).toEqual(['a', 'b', 'late', 'new-year'])
    expect(subs[0].id).toBe('new-year')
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
    expect(quotaPercent(atlas.quota)).toBe(57)
    expect(quotaPercent(nova.quota)).toBe(73)
  })

  it('includes day 0, 7 and 30 and excludes nonrenewing amounts', () => {
    const dates = [-1, 0, 7, 8, 30, 31]
    const items = dates.map((days): ServerSubscription => ({
      ...server,
      id: String(days),
      expiresAt: `${dateAfter('2026-11-28', days)}T00:00:00+08:00`,
      amountCents: 100,
      renew: days === 7 ? 'off' : 'manual',
    }))
    expect(summarize(items, demoClock)).toEqual({
      amountCents: 300n,
      dueSoon: 2,
      manual: 1,
      dueInMonth: [0, 7, 8, 30].map((days) => ({ id: String(days), days })),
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

  it('validates quota bounds and requires both dates and times for Token Plans', () => {
    expect(editorSchema.parse({ ...tokenDraft, remaining: '0' })).toMatchObject({ remaining: 0 })
    const invalid = editorSchema.safeParse({ ...tokenDraft, total: '1', remaining: '2' })
    expect(invalid.error?.issues[0]).toMatchObject({
      path: ['remaining'],
      message: '剩余额度不能大于总额度。',
    })
    for (const patch of [
      { total: '0' },
      { remaining: '-1' },
      { remaining: '0.1' },
      { total: '9007199254740992' },
      { expiresAt: '2026-12-04T' },
      { resetAt: '2026-11-30T' },
    ]) {
      expect(editorSchema.safeParse({ ...tokenDraft, ...patch }).success).toBe(false)
    }
  })

  it('retains a charge only for unchanged type and expiry with automatic renewal', () => {
    const edit = (patch: Partial<typeof serverDraft>, previous = server) =>
      toSubscription(
        editorSchema.parse({ ...serverDraft, ...patch }),
        previous,
        server.id,
        demoClock,
      )
    expect(edit({ amount: '0' }).charge).toBe(server.charge)
    expect(edit({ expiresAt: '2026-12-09T23:58' }).charge).toBeUndefined()
    expect(edit({ renew: 'off' }).charge).toBeUndefined()
    const switched = editorSchema.parse({ ...tokenDraft, expiresAt: serverDraft.expiresAt })
    expect(toSubscription(switched, server, server.id, demoClock).charge).toBeUndefined()
    expect(toSubscription(switched, undefined, 'new', demoClock).charge).toBeUndefined()
    expect(
      toSubscription(
        editorSchema.parse({ ...tokenDraft, resetAt: '2026-12-10T23:00' }),
        atlas,
        atlas.id,
        demoClock,
      ).charge,
    ).toBe(atlas.charge)
  })
})

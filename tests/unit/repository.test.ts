import { expect, it } from 'vitest'
import { demoSubscriptions } from '../../src/data/demo'
import { fromRow, toRow } from '../../src/data/mappers'
import { MemoryRepository } from '../../src/data/memory-repository'
import type { RenewalRecord, Subscription } from '../../src/domain/types'

it('round-trips both subscription types, renew modes, lifecycle and mute fields', () => {
  for (const item of demoSubscriptions) expect(fromRow(toRow(item))).toEqual(item)
  expect(toRow(demoSubscriptions[0])).toMatchObject({
    charge_date: null,
    status: 'active',
    archived_at: null,
    mute_reminder: 0,
  })
  const token = demoSubscriptions.find((item) => item.kind === 'token')!
  const updatedToken: Subscription = {
    ...token,
    renew: 'off',
    amountCents: 0,
    status: 'archived',
    archivedAt: '2026-11-28T15:00:00+08:00',
    muteReminder: true,
  }
  expect(fromRow(toRow(updatedToken))).toEqual(updatedToken)
})

it('returns isolated records, persists renewals/reminders, and cascades deletes', async () => {
  const storeMap = new Map<string, string>()
  const storage = {
    getItem: (key: string) => storeMap.get(key) ?? null,
    setItem: (key: string, value: string) => {
      storeMap.set(key, value)
    },
  }
  const first = new MemoryRepository(demoSubscriptions, storage)
  const [existing] = await first.list()
  existing.name = '本地服务器'
  expect((await first.get(existing.id))?.name).not.toBe(existing.name)

  const record: RenewalRecord = {
    id: 'r1',
    subscriptionId: existing.id,
    renewedAt: '2026-11-28',
    previousExpiresAt: existing.expiresAt,
    nextExpiresAt: '2027-12-02T23:59:00+08:00',
    amountCents: 36000,
    note: '续费一年',
    createdAt: '2026-11-28T12:00:00+08:00',
  }
  await first.addRenewal({ ...existing, expiresAt: record.nextExpiresAt }, record)
  await first.saveReminderSettings({ enabled: true, leadDays: [7, 0], reminderTime: '08:30' })
  await first.markReminderSent({
    subscriptionId: existing.id,
    expiresAt: record.nextExpiresAt,
    leadDays: 7,
    sentAt: '2027-11-25T08:30:00+08:00',
  })

  const restarted = new MemoryRepository([], storage)
  expect((await restarted.get(existing.id))?.expiresAt).toBe(record.nextExpiresAt)
  expect(await restarted.listRenewals(existing.id)).toEqual([record])
  expect(await restarted.getReminderSettings()).toEqual({
    enabled: true,
    leadDays: [7, 0],
    reminderTime: '08:30',
  })
  expect(await restarted.listReminderLogs()).toHaveLength(1)

  await restarted.delete(existing.id)
  expect(await restarted.get(existing.id)).toBeNull()
  expect(await restarted.listRenewals(existing.id)).toEqual([])
  expect(await restarted.listReminderLogs()).toEqual([])
})

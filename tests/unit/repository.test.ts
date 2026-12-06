import { expect, it } from 'vitest'
import { demoSubscriptions } from '../../src/data/demo'
import { fromRow, toRow } from '../../src/data/mappers'
import { MemoryRepository } from '../../src/data/memory-repository'

it('round-trips both subscription types and preserves nullable charge dates', () => {
  for (const item of demoSubscriptions) expect(fromRow(toRow(item))).toEqual(item)
  expect(toRow(demoSubscriptions[0])).toMatchObject({
    charge_date: null,
  })
  const token = demoSubscriptions.find((item) => item.kind === 'token')!
  const freeToken = { ...token, amountCents: 0 }
  expect(fromRow(toRow(freeToken))).toEqual(freeToken)
})

it('returns isolated records and atomically upserts a record for later sessions', async () => {
  let serialized: string | null = null
  const storage = {
    getItem: () => serialized,
    setItem: (_: string, value: string) => {
      serialized = value
    },
  }
  const first = new MemoryRepository(demoSubscriptions, storage)
  const [existing] = await first.list()
  existing.name = '本地服务器'
  expect((await first.get(existing.id))?.name).not.toBe(existing.name)
  await first.upsert(existing)
  await first.upsert({ ...existing, id: 'additional', amountCents: 0 })

  const restarted = new MemoryRepository([], storage)
  expect(await restarted.get(existing.id)).toEqual(existing)
  expect((await restarted.get('additional'))?.amountCents).toBe(0)
  expect(await restarted.get('missing')).toBeNull()
  expect(await restarted.list()).toHaveLength(demoSubscriptions.length + 1)
})

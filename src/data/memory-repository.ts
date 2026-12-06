import type { Subscription } from '../domain/types'
import type { SubscriptionRepository } from './repository'

export const storageKey = 'renewbook:subscriptions:v1'
type SubscriptionStorage = Pick<Storage, 'getItem' | 'setItem'>

export class MemoryRepository implements SubscriptionRepository {
  private items: Subscription[]

  constructor(
    initial: readonly Subscription[] = [],
    private readonly storage?: SubscriptionStorage,
    private readonly key = storageKey,
  ) {
    this.items = structuredClone([...initial])
  }

  private read(): Subscription[] {
    const stored = this.storage?.getItem(this.key)
    if (stored == null) return structuredClone(this.items)
    const value: unknown = JSON.parse(stored)
    if (!Array.isArray(value)) throw new Error('Invalid subscriptions data')
    return value as Subscription[]
  }

  async list() {
    return this.read()
  }

  async get(id: string) {
    return this.read().find((item) => item.id === id) ?? null
  }

  async upsert(subscription: Subscription) {
    const items = this.read()
    const index = items.findIndex(({ id }) => id === subscription.id)
    if (index < 0) items.push(subscription)
    else items[index] = subscription

    this.storage?.setItem(this.key, JSON.stringify(items))
    this.items = structuredClone(items)
  }
}

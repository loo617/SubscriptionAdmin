import type { Subscription } from '../domain/types'

export interface SubscriptionRepository {
  list(): Promise<Subscription[]>
  get(id: string): Promise<Subscription | null>
  upsert(subscription: Subscription): Promise<void>
}

import { isTauri } from '@tauri-apps/api/core'
import { systemClock } from '../domain/time'
import { demoClock, demoSubscriptions } from './demo'
import { MemoryRepository, storageKey } from './memory-repository'
import type { SubscriptionRepository } from './repository'
import { SqliteRepository } from './sqlite-repository'

export const isDemo = import.meta.env.VITE_DEMO === '1'
export const clock = isDemo ? demoClock : systemClock

export function createRepository(): SubscriptionRepository {
  if (isTauri() && !isDemo) return new SqliteRepository()
  return isDemo
    ? new MemoryRepository(demoSubscriptions, localStorage, `${storageKey}:demo`)
    : new MemoryRepository([], localStorage)
}

import type { Subscription } from './types'

const names = new Intl.Collator('zh-CN')

export function sortByExpiry(items: readonly Subscription[]): Subscription[] {
  return [...items].sort(
    (a, b) =>
      a.expiresAt.localeCompare(b.expiresAt) ||
      names.compare(a.name, b.name) ||
      a.id.localeCompare(b.id),
  )
}

export function sortArchived(items: readonly Subscription[]): Subscription[] {
  return [...items].sort(
    (a, b) =>
      (b.archivedAt ?? '').localeCompare(a.archivedAt ?? '') ||
      b.updatedAt.localeCompare(a.updatedAt) ||
      b.expiresAt.localeCompare(a.expiresAt) ||
      names.compare(a.name, b.name) ||
      a.id.localeCompare(b.id),
  )
}

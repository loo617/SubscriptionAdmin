import type { Router } from 'vue-router'
import type { Filter } from '../domain/types'

export function readFilter(value: unknown): Filter {
  return value === 'server' || value === 'token' ? value : 'all'
}

export function filterQuery(filter: Filter) {
  return filter === 'all' ? {} : { kind: filter }
}

export function goToOverview(router: Router, filter: Filter) {
  const target = { name: 'home', query: filterQuery(filter) }
  if (router.options.history.state.back === router.resolve(target).fullPath) router.back()
  else void router.replace(target)
}

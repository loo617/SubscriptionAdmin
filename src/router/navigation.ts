import type { Router } from 'vue-router'
import type { Filter, StatusView } from '../domain/types'

export function readFilter(value: unknown): Filter {
  return value === 'server' || value === 'token' ? value : 'all'
}

export function readStatusView(value: unknown): StatusView {
  return value === 'archived' ? 'archived' : 'active'
}

export function filterQuery(filter: Filter) {
  return filter === 'all' ? {} : { kind: filter }
}

export function overviewQuery(filter: Filter, status: StatusView = 'active') {
  return {
    ...(filter === 'all' ? {} : { kind: filter }),
    ...(status === 'archived' ? { status: 'archived' } : {}),
  }
}

export function goToOverview(router: Router, filter: Filter, status: StatusView = 'active') {
  const target = { name: 'home', query: overviewQuery(filter, status) }
  if (router.options.history.state.back === router.resolve(target).fullPath) router.back()
  else void router.replace(target)
}

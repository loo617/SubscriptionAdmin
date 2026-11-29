import dayjs from 'dayjs'
import utc from 'dayjs/plugin/utc'

dayjs.extend(utc)

const CST_OFFSET = 480
const DAY_MS = 86_400_000

export interface Clock {
  now(): Date
}

export const systemClock: Clock = { now: () => new Date() }
export const fixedClock = (iso: string): Clock => ({ now: () => new Date(iso) })

export function toIso8601Cst(date: Date): string {
  return dayjs(date).utcOffset(CST_OFFSET).format('YYYY-MM-DDTHH:mm:ssZ')
}

export function fromInputValue(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) || value < '1900-01-01T00:00') {
    return null
  }
  const iso = `${value}:00+08:00`
  const date = new Date(iso)
  // The round trip rejects dates that Date normalizes, including February 30 and 24:00.
  return Number.isFinite(date.getTime()) && toIso8601Cst(date) === iso ? iso : null
}

export function currentDate(clock: Clock): string {
  return toIso8601Cst(clock.now()).slice(0, 10)
}

export function dateAfter(date: string, days: number): string {
  return dayjs.utc(date).add(days, 'day').format('YYYY-MM-DD')
}

export function daysUntil(expiresAt: string, clock: Clock): number {
  return (Date.parse(expiresAt.slice(0, 10)) - Date.parse(currentDate(clock))) / DAY_MS
}

import dayjs from 'dayjs'
import utc from 'dayjs/plugin/utc'
import type { Cycle } from './types'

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

export function fromDateInputValue(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '1900-01-01') {
    return null
  }
  return fromInputValue(`${value}T00:00`) ? value : null
}

export function currentDate(clock: Clock): string {
  return toIso8601Cst(clock.now()).slice(0, 10)
}

export function currentTimeHHmm(clock: Clock): string {
  return toIso8601Cst(clock.now()).slice(11, 16)
}

export function dateAfter(date: string, days: number): string {
  return dayjs.utc(date).add(days, 'day').format('YYYY-MM-DD')
}

export function daysUntil(expiresAt: string, clock: Clock): number {
  return (Date.parse(expiresAt.slice(0, 10)) - Date.parse(currentDate(clock))) / DAY_MS
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

export function addMonthsClamped(date: string, months: number): string {
  const [year, month, day] = date.slice(0, 10).split('-').map(Number)
  const totalMonths = year * 12 + (month - 1) + months
  const nextYear = Math.floor(totalMonths / 12)
  const nextMonth = (totalMonths % 12) + 1
  const nextDay = Math.min(day, daysInMonth(nextYear, nextMonth))
  return `${String(nextYear).padStart(4, '0')}-${String(nextMonth).padStart(2, '0')}-${String(nextDay).padStart(2, '0')}`
}

export function nextExpiryDate(expiresAt: string, cycle: Cycle): string {
  const date = expiresAt.slice(0, 10)
  const suffix = expiresAt.slice(10)
  let nextDate: string
  switch (cycle) {
    case 'weekly':
      nextDate = dateAfter(date, 7)
      break
    case 'monthly':
      nextDate = addMonthsClamped(date, 1)
      break
    case 'quarterly':
      nextDate = addMonthsClamped(date, 3)
      break
    case 'semiannual':
      nextDate = addMonthsClamped(date, 6)
      break
    case 'yearly':
      nextDate = addMonthsClamped(date, 12)
      break
  }
  return `${nextDate}${suffix}`
}

export function shiftChargeDate(
  previousExpiresAt: string,
  nextExpiresAt: string,
  previousCharge?: string,
): string | undefined {
  if (!previousCharge) return undefined
  const offsetDays = Math.round(
    (Date.parse(previousCharge) - Date.parse(previousExpiresAt.slice(0, 10))) / DAY_MS,
  )
  return dateAfter(nextExpiresAt.slice(0, 10), offsetDays)
}

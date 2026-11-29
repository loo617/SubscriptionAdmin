const quantity = new Intl.NumberFormat('zh-CN')

export function formatQuantity(value: number): string {
  return quantity.format(value)
}

export function formatCents(cents: number | bigint, grouped = true): string {
  const exact = BigInt(cents)
  const yuan = exact / 100n
  const fraction = exact % 100n
  const whole = grouped ? quantity.format(yuan) : String(yuan)
  return fraction === 0n ? whole : `${whole}.${String(fraction).padStart(2, '0')}`
}

export function formatDate(iso: string, includeYear = true): string {
  const [year, month, day] = iso.slice(0, 10).split('-').map(Number)
  return `${includeYear ? `${year} 年 ` : ''}${month} 月 ${day} 日`
}

export function formatTime(iso: string, includeYear = true): string {
  return `${formatDate(iso, includeYear)} ${iso.slice(11, 16)}`
}

export function shortDate(iso: string): string {
  return `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`
}

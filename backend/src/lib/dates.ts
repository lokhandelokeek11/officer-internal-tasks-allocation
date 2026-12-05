import { config } from '../config'

export function calendarToday(timeZone = config.timezone): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

export function parseDateOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`)
}

export function formatDateOnly(value: Date): string {
  return value.toISOString().slice(0, 10)
}

export function addDays(dateString: string, days: number): string {
  const date = parseDateOnly(dateString)
  date.setUTCDate(date.getUTCDate() + days)
  return formatDateOnly(date)
}

export function startOfWeek(dateString: string): string {
  const date = parseDateOnly(dateString)
  const day = date.getUTCDay()
  const diff = day === 0 ? 6 : day - 1
  date.setUTCDate(date.getUTCDate() - diff)
  return formatDateOnly(date)
}

export function startOfMonth(dateString: string): string {
  return `${dateString.slice(0, 8)}01`
}

export function dateOnlyInZone(value: Date, timeZone = config.timezone): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(value)
}

export function eachDate(from: string, to: string): string[] {
  const dates: string[] = []
  let cursor = from
  while (cursor <= to) {
    dates.push(cursor)
    cursor = addDays(cursor, 1)
    if (dates.length > 400) break
  }
  return dates
}

export function eachMonth(from: string, to: string): string[] {
  const months: string[] = []
  let cursor = from.slice(0, 7)
  const end = to.slice(0, 7)
  while (cursor <= end && months.length < 36) {
    months.push(cursor)
    const [yearText, monthText] = cursor.split('-')
    const year = Number(yearText)
    const month = Number(monthText)
    cursor = month === 12 ? `${year + 1}-01` : `${year}-${String(month + 1).padStart(2, '0')}`
  }
  return months
}

export function todayDate(): Date {
  return parseDateOnly(calendarToday())
}

export type TrendRange = '7d' | '30d' | '90d'
export type AnalyticsPeriod = 'today' | 'week' | 'month' | '30d' | '90d' | 'custom'

export function trendWindow(range: TrendRange, today = calendarToday()): { from: string; to: string } {
  const days = range === '7d' ? 6 : range === '30d' ? 29 : 89
  return { from: addDays(today, -days), to: today }
}

export function periodWindow(
  period: AnalyticsPeriod,
  from: string | undefined,
  to: string | undefined,
  today = calendarToday(),
): { from: string; to: string } {
  switch (period) {
    case 'today':
      return { from: today, to: today }
    case 'week':
      return { from: startOfWeek(today), to: today }
    case 'month':
      return { from: startOfMonth(today), to: today }
    case '30d':
      return { from: addDays(today, -29), to: today }
    case '90d':
      return { from: addDays(today, -89), to: today }
    case 'custom':
      return { from: from ?? today, to: to ?? today }
    default:
      return { from: addDays(today, -29), to: today }
  }
}

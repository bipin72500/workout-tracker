/**
 * Local-timezone YYYY-MM-DD helpers.
 * Never rely on raw UTC toISOString().slice(0, 10), which shifts dates near midnight.
 */

export function getLocalDateKey(input: Date | string = new Date()): string {
  if (typeof input === 'string') {
    if (/^\d{4}-\d{2}-\d{2}$/.test(input)) return input
    const d = new Date(input)
    if (Number.isNaN(d.getTime())) return getLocalDateKey(new Date())
    return formatDateParts(d.getFullYear(), d.getMonth(), d.getDate())
  }
  return formatDateParts(input.getFullYear(), input.getMonth(), input.getDate())
}

function formatDateParts(year: number, monthZeroBased: number, day: number): string {
  return `${year}-${String(monthZeroBased + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/**
 * Parse a YYYY-MM-DD key into a local Date anchored at 12:00 PM (avoids DST boundary shifts).
 */
export function parseLocalDateKey(key: string): Date {
  const parts = key.slice(0, 10).split('-').map(Number)
  if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
    return new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0, 0)
  }
  const d = new Date(key)
  d.setHours(12, 0, 0, 0)
  return d
}

/**
 * Build an ISO timestamp representing the given local YYYY-MM-DD date at the current time-of-day
 * (or noon when far from today), so sessions logged on a selected calendar date always map back
 * to that exact local YYYY-MM-DD date.
 */
export function toIsoOnLocalDate(dateKey: string): string {
  const now = new Date()
  const todayKey = getLocalDateKey(now)
  if (dateKey === todayKey) {
    return now.toISOString()
  }
  const d = parseLocalDateKey(dateKey)
  d.setHours(now.getHours(), now.getMinutes(), now.getSeconds(), 0)
  return d.toISOString()
}

export function addDaysToKey(key: string, days: number): string {
  const d = parseLocalDateKey(key)
  d.setDate(d.getDate() + days)
  return getLocalDateKey(d)
}

/**
 * Returns 7 YYYY-MM-DD keys (Mon–Sun) containing the anchor date.
 */
export function getWeekStripKeys(anchorKey: string): string[] {
  const anchor = parseLocalDateKey(anchorKey)
  const day = anchor.getDay() // 0 = Sun, 1 = Mon...
  const diffToMonday = day === 0 ? -6 : 1 - day
  const monday = new Date(anchor)
  monday.setDate(anchor.getDate() + diffToMonday)
  return Array.from({ length: 7 }, (_, i) => {
    const dt = new Date(monday)
    dt.setDate(monday.getDate() + i)
    return getLocalDateKey(dt)
  })
}

export function formatHeaderDate(key: string): string {
  const d = parseLocalDateKey(key)
  const weekday = d.toLocaleDateString('en-GB', { weekday: 'short' })
  const day = d.getDate()
  const month = d.toLocaleDateString('en-GB', { month: 'short' })
  const year = d.getFullYear()
  return `${weekday}, ${day} ${month} ${year}`
}

export function formatMonthYear(year: number, monthZeroBased: number): string {
  return new Date(year, monthZeroBased, 15, 12, 0, 0).toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
  })
}

export function formatShortKey(key: string): string {
  const d = parseLocalDateKey(key)
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

export function getWeekdayLetter(key: string): string {
  return parseLocalDateKey(key).toLocaleDateString('en-GB', { weekday: 'short' }).slice(0, 1)
}

export function getWeekdayShort(key: string): string {
  return parseLocalDateKey(key).toLocaleDateString('en-GB', { weekday: 'short' })
}

export function getDayNumber(key: string): number {
  return parseLocalDateKey(key).getDate()
}

export interface MonthCell {
  key: string
  day: number | null
  isToday: boolean
}

/**
 * Monday-first calendar grid cells for a given year & 0-based month.
 */
export function getMonthGridCells(year: number, monthZeroBased: number): MonthCell[] {
  const todayKey = getLocalDateKey()
  const firstJsDay = new Date(year, monthZeroBased, 1, 12).getDay() // 0 Sun..6 Sat
  const leadPads = firstJsDay === 0 ? 6 : firstJsDay - 1 // Mon = 0..Sun = 6
  const daysInMonth = new Date(year, monthZeroBased + 1, 0, 12).getDate()
  const cells: MonthCell[] = []

  for (let i = 0; i < leadPads; i += 1) {
    cells.push({ key: `pad_${year}_${monthZeroBased}_${i}`, day: null, isToday: false })
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const key = formatDateParts(year, monthZeroBased, day)
    cells.push({ key, day, isToday: key === todayKey })
  }
  return cells
}

export function getCutoffDateKey(timeframe: '7D' | '1M' | '3M' | 'All'): string {
  const today = getLocalDateKey()
  if (timeframe === '7D') return addDaysToKey(today, -6)
  if (timeframe === '1M') return addDaysToKey(today, -29)
  if (timeframe === '3M') return addDaysToKey(today, -89)
  return '0000-01-01'
}

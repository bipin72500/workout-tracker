/**
 * Local-timezone YYYY-MM-DD helpers.
 * Never rely on raw UTC toISOString().slice(0, 10), which shifts dates near midnight.
 */
export function getLocalDateKey(input: Date | string = new Date()): string {
  if (typeof input === 'string') {
    if (/^\d{4}-\d{2}-\d{2}$/.test(input)) return input
    const d = new Date(input)
    if (Number.isNaN(d.getTime())) return getLocalDateKey(new Date())
    return formatParts(d.getFullYear(), d.getMonth(), d.getDate())
  }
  return formatParts(input.getFullYear(), input.getMonth(), input.getDate())
}

function formatParts(year: number, monthZeroBased: number, day: number): string {
  return `${year}-${String(monthZeroBased + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function parseLocalDateKey(key: string): Date {
  const parts = key.slice(0, 10).split('-').map(Number)
  if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
    return new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0, 0)
  }
  const d = new Date(key)
  d.setHours(12, 0, 0, 0)
  return d
}

export function formatDateDisplay(key: string): string {
  const d = parseLocalDateKey(key)
  return d.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function formatDateShort(key: string): string {
  const d = parseLocalDateKey(key)
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

export function addDaysToKey(key: string, days: number): string {
  const d = parseLocalDateKey(key)
  d.setDate(d.getDate() + days)
  return getLocalDateKey(d)
}

export function getCutoffDateKey(tf: '1M' | '3M' | '6M' | 'All'): string {
  const today = getLocalDateKey()
  if (tf === '1M') return addDaysToKey(today, -30)
  if (tf === '3M') return addDaysToKey(today, -91)
  if (tf === '6M') return addDaysToKey(today, -182)
  return '0000-01-01'
}

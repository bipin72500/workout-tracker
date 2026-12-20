import type { UnitPref } from '../types/database'

const KG_TO_LBS = 2.2046226218

export function fromKg(weightKg: number, unit: UnitPref): number {
  if (unit === 'lbs') {
    return Math.round(weightKg * KG_TO_LBS * 2) / 2
  }
  return Math.round(weightKg * 100) / 100
}

export function toKg(displayWeight: number, unit: UnitPref): number {
  if (unit === 'lbs') {
    return Math.round((displayWeight / KG_TO_LBS) * 100) / 100
  }
  return Math.round(displayWeight * 100) / 100
}

export function formatWeight(weightKg: number, unit: UnitPref, includeUnit = false): string {
  const val = fromKg(weightKg, unit)
  const formatted = Number.isInteger(val)
    ? String(val)
    : val.toFixed(val % 0.5 === 0 ? 1 : 2).replace(/\.?0+$/, '')
  return includeUnit ? `${formatted} ${unit}` : formatted
}

export function formatIncrement(incrementKg: number, unit: UnitPref): string {
  if (unit === 'lbs') {
    const lbs = Math.round(incrementKg * KG_TO_LBS * 2) / 2
    return `${lbs} lbs`
  }
  return `${incrementKg} kg`
}

export function formatVolume(volumeKg: number, unit: UnitPref): string {
  const val = unit === 'lbs' ? volumeKg * KG_TO_LBS : volumeKg
  if (val >= 1000) {
    return `${(val / 1000).toFixed(val >= 10000 ? 1 : 2)}k ${unit}`
  }
  return `${Math.round(val).toLocaleString()} ${unit}`
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds))
  const hrs = Math.floor(safe / 3600)
  const mins = Math.floor((safe % 3600) / 60)
  const secs = safe % 60
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  }
  return `${mins}:${String(secs).padStart(2, '0')}`
}

export function formatDurationShort(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds))
  const hrs = Math.floor(safe / 3600)
  const mins = Math.floor((safe % 3600) / 60)
  if (hrs > 0) return `${hrs}h ${mins}m`
  if (mins > 0) return `${mins}m`
  return `${safe}s`
}

export function formatRestTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds))
  const mins = Math.floor(safe / 60)
  const secs = safe % 60
  return `${mins}:${String(secs).padStart(2, '0')}`
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso)
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function formatFullDate(iso: string): string {
  const date = new Date(iso)
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function toLocalDateKey(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function stepDisplayWeight(currentKg: number, deltaKg: number, unit: UnitPref): number {
  if (unit === 'lbs') {
    const currentLbs = fromKg(currentKg, 'lbs')
    const deltaLbs = deltaKg >= 5 ? 10 : deltaKg >= 2.5 ? 5 : 2.5
    const nextLbs = Math.max(0, currentLbs + (deltaKg > 0 ? deltaLbs : -deltaLbs))
    return toKg(nextLbs, 'lbs')
  }
  return Math.max(0, Math.round((currentKg + deltaKg) * 100) / 100)
}

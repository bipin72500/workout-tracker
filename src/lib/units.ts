import type { UnitPref } from '../types/database'

const KG_TO_LBS = 2.2046226218

/**
 * Convert canonical kg (stored as numeric(8,3) in Postgres) to display unit.
 */
export function fromKg(weightKg: number, unit: UnitPref): number {
  if (unit === 'lbs') {
    return Math.round(weightKg * KG_TO_LBS * 2) / 2
  }
  return Math.round(weightKg * 1000) / 1000
}

/**
 * Convert display weight to canonical kg with 3-decimal precision
 * so kg <-> lbs round-trips avoid micro-plate drift.
 */
export function toKg(displayWeight: number, unit: UnitPref): number {
  if (unit === 'lbs') {
    return Math.round((displayWeight / KG_TO_LBS) * 1000) / 1000
  }
  return Math.round(displayWeight * 1000) / 1000
}

export function formatWeight(weightKg: number, unit: UnitPref, includeUnit = false): string {
  const val = fromKg(weightKg, unit)
  const formatted = Number.isInteger(val)
    ? String(val)
    : val.toFixed(3).replace(/\.?0+$/, '')
  return includeUnit ? `${formatted} ${unit}` : formatted
}

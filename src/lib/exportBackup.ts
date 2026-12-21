import { getLocalDateKey } from './dateUtils'
import type { SavedLocalDraft } from './draftStorage'
import type { UnitPref, WorkoutDay, WorkoutSession } from '../types/database'

export interface IronLogBackupJson {
  schema_version: 1
  exported_at: string
  unit_at_export: UnitPref
  workout_days: WorkoutDay[]
  workout_sessions: WorkoutSession[]
  unsaved_local_drafts?: SavedLocalDraft[]
}

/**
 * RFC-4180 cell escaping + spreadsheet formula-injection neutralization for text fields.
 */
export function escapeCsvCell(value: string, isTextField = true): string {
  let str = String(value ?? '')
  if (isTextField && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export function buildBackupJson(
  days: WorkoutDay[],
  sessions: WorkoutSession[],
  unit: UnitPref,
  unsavedDrafts: SavedLocalDraft[] = []
): IronLogBackupJson {
  return {
    schema_version: 1,
    exported_at: new Date().toISOString(),
    unit_at_export: unit,
    workout_days: days,
    workout_sessions: sessions,
    ...(unsavedDrafts.length > 0 ? { unsaved_local_drafts: unsavedDrafts } : {}),
  }
}

export function buildSessionsCsv(sessions: WorkoutSession[]): string {
  const header = 'session_id,log_date,day_name,week_number,sync_state,exercise_name,set_number,weight,unit,reps'
  const lines = [header]

  const ordered = [...sessions].sort(
    (a, b) => a.log_date.localeCompare(b.log_date) || a.created_at.localeCompare(b.created_at)
  )

  for (const s of ordered) {
    const sets = [...(s.sets ?? [])].sort(
      (a, b) => a.exercise_name.localeCompare(b.exercise_name) || a.set_number - b.set_number
    )
    for (const st of sets) {
      lines.push(
        [
          escapeCsvCell(s.id, false),
          escapeCsvCell(s.log_date, false),
          escapeCsvCell(s.day_name, true),
          escapeCsvCell(String(s.week_number), false),
          escapeCsvCell(s.syncState ?? 'synced', false),
          escapeCsvCell(st.exercise_name, true),
          escapeCsvCell(String(st.set_number), false),
          escapeCsvCell(String(Math.round(st.weight * 1000) / 1000), false),
          'kg',
          escapeCsvCell(String(st.reps), false),
        ].join(',')
      )
    }
  }

  return lines.join('\r\n') + '\r\n'
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function makeBackupFilename(ext: 'json' | 'csv'): string {
  const dateKey = getLocalDateKey()
  return ext === 'json'
    ? `ironlog-backup-${dateKey}.json`
    : `ironlog-workouts-${dateKey}.csv`
}

import type {
  BodyMetric,
  BodyweightLog,
  CustomExercise,
  CustomFood,
  DietLog,
  RecoveryLog,
  Routine,
  SleepLog,
  UnitPref,
  WorkoutSession,
} from '../types/database'
import { getLocalDateKey } from './dateUtils'
import { fromKg } from './units'

function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
  URL.revokeObjectURL(url)
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const str = String(value ?? '')
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export function exportBackupJson(payload: {
  unit: UnitPref
  routines: Routine[]
  customExercises: CustomExercise[]
  sessions: WorkoutSession[]
  bodyweightLogs: BodyweightLog[]
  recoveryLogs?: RecoveryLog[]
  customFoods?: CustomFood[]
  dietLogs?: DietLog[]
  sleepLogs?: SleepLog[]
  bodyMetrics?: BodyMetric[]
}): void {
  const dateStamp = getLocalDateKey()
  const data = {
    app: 'IronLog',
    version: 2,
    exported_at: new Date().toISOString(),
    unit_pref: payload.unit,
    ...payload,
  }
  triggerDownload(
    `ironlog-backup-${dateStamp}.json`,
    JSON.stringify(data, null, 2),
    'application/json'
  )
}

export function exportLogsCsv(sessions: WorkoutSession[], unit: UnitPref): void {
  const dateStamp = getLocalDateKey()
  const header = [
    'Date',
    'Routine',
    'Duration (min)',
    'Exercise',
    'Muscle Group',
    'Set #',
    'Set Type',
    `Weight (${unit})`,
    'Reps',
    'RIR',
    'Weight PR',
    'Rep PR',
    'e1RM PR',
    'Session Notes',
  ]

  const rows: string[] = [header.map(escapeCsvCell).join(',')]

  for (const session of [...sessions].sort(
    (a, b) => new Date(b.started_at).getTime() - new Date(a.started_at).getTime()
  )) {
    const dateStr = getLocalDateKey(session.started_at)
    const durationMin = Math.round(session.duration_seconds / 60)
    for (const ex of session.exercises ?? []) {
      for (const s of ex.sets ?? []) {
        if (!s.completed) continue
        rows.push(
          [
            dateStr,
            session.routine_name,
            durationMin,
            ex.exercise_name,
            ex.muscle_group,
            s.set_number,
            s.set_type,
            fromKg(s.weight_kg, unit),
            s.reps,
            s.rir ?? '',
            s.is_pr_weight ? 'Yes' : 'No',
            s.is_pr_reps ? 'Yes' : 'No',
            s.is_pr_e1rm ? 'Yes' : 'No',
            session.notes ?? '',
          ]
            .map(escapeCsvCell)
            .join(',')
        )
      }
    }
  }

  triggerDownload(`ironlog-workout-logs-${dateStamp}.csv`, rows.join('\n'), 'text/csv;charset=utf-8;')
}

export interface UnifiedDiaryCsvRow {
  date: string
  workoutSummary: string
  totalVolume: number
  calories: number
  proteinG: number
  carbsG: number
  fatsG: number
  sleepHours: number | null
  recoveryIndex: number | null
  weightDisplay: number | null
  bmi: number | null
}

export function exportDiaryCsv(rows: UnifiedDiaryCsvRow[], unit: UnitPref): void {
  const dateStamp = getLocalDateKey()
  const header = [
    'Date',
    'Workout',
    `Volume (${unit})`,
    'Calories (kcal)',
    'Protein (g)',
    'Carbs (g)',
    'Fats (g)',
    'Sleep (hrs)',
    'Recovery (%)',
    `Weight (${unit})`,
    'BMI',
  ]
  const csvRows = [header.map(escapeCsvCell).join(',')]
  for (const r of rows) {
    csvRows.push(
      [
        r.date,
        r.workoutSummary,
        r.totalVolume,
        r.calories,
        r.proteinG,
        r.carbsG,
        r.fatsG,
        r.sleepHours ?? '',
        r.recoveryIndex ?? '',
        r.weightDisplay ?? '',
        r.bmi ?? '',
      ]
        .map(escapeCsvCell)
        .join(',')
    )
  }
  triggerDownload(`ironlog-diary-${dateStamp}.csv`, csvRows.join('\n'), 'text/csv;charset=utf-8;')
}

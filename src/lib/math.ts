import { parseLocalDateKey } from './dateUtils'
import { fromKg } from './units'
import type { Timeframe, UnitPref, WorkoutSession, WorkoutSet } from '../types/database'
import { getCutoffDateKey } from './dateUtils'

/**
 * Hybrid e1RM:
 * - Epley for <= 10 reps: w * (1 + r / 30)
 * - Brzycki for > 10 reps: w * (36 / (37 - min(r, 36)))
 */
export function calculateE1RM(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0
  if (reps === 1) return Math.round(weightKg * 10) / 10
  if (reps <= 10) return Math.round(weightKg * (1 + reps / 30) * 10) / 10
  const safeReps = Math.min(reps, 36)
  return Math.round(weightKg * (36 / (37 - safeReps)) * 10) / 10
}

/**
 * Auto-compute 1-based Week Number relative to the user's earliest logged session.
 */
export function computeWeekNumber(logDate: string, sessions: WorkoutSession[]): number {
  if (sessions.length === 0) return 1
  let earliest = logDate
  for (const s of sessions) {
    if (s.log_date < earliest) earliest = s.log_date
  }
  const diffDays = Math.floor(
    (parseLocalDateKey(logDate).getTime() - parseLocalDateKey(earliest).getTime()) / 86400000
  )
  if (diffDays <= 0) return 1
  return Math.floor(diffDays / 7) + 1
}

/**
 * Returns the latest session's best set (highest e1RM, fallback heaviest) for an exercise — strictly read-only.
 */
export function getLastBestSet(
  sessions: WorkoutSession[],
  exerciseName: string
): { weight: number; reps: number; logDate: string; e1rm: number } | null {
  const target = exerciseName.trim().toLowerCase()
  const sorted = [...sessions].sort(
    (a, b) => b.log_date.localeCompare(a.log_date) || b.created_at.localeCompare(a.created_at)
  )

  for (const session of sorted) {
    const matching = (session.sets ?? []).filter(
      (st) => st.exercise_name.trim().toLowerCase() === target && (st.weight > 0 || st.reps > 0)
    )
    if (matching.length === 0) continue

    let best: WorkoutSet = matching[0]
    let bestE1 = calculateE1RM(best.weight, best.reps)
    for (const st of matching) {
      const e1 = calculateE1RM(st.weight, st.reps)
      if (e1 > bestE1 || (e1 === bestE1 && st.weight > best.weight)) {
        best = st
        bestE1 = e1
      }
    }
    return {
      weight: best.weight,
      reps: best.reps,
      logDate: session.log_date,
      e1rm: bestE1,
    }
  }
  return null
}

/**
 * Detect whether a specific set is a personal best (Weight or e1RM) across all prior sets.
 */
export function isSetPersonalBest(
  allSessions: WorkoutSession[],
  exerciseName: string,
  weight: number,
  reps: number,
  excludeSessionId?: string
): boolean {
  if (weight <= 0 || reps <= 0) return false
  const target = exerciseName.trim().toLowerCase()
  let prevBestWeight = 0
  let prevBestE1rm = 0
  let hasPrior = false

  for (const s of allSessions) {
    if (excludeSessionId && s.id === excludeSessionId) continue
    for (const st of s.sets ?? []) {
      if (st.exercise_name.trim().toLowerCase() !== target) continue
      if (st.weight <= 0 && st.reps <= 0) continue
      hasPrior = true
      if (st.weight > prevBestWeight) prevBestWeight = st.weight
      const e1 = calculateE1RM(st.weight, st.reps)
      if (e1 > prevBestE1rm) prevBestE1rm = e1
    }
  }
  if (!hasPrior) return false
  return weight > prevBestWeight || calculateE1RM(weight, reps) > prevBestE1rm
}

export interface ProgressionPoint {
  date: string
  label: string
  weekLabel: string
  weight: number
  reps: number
  e1rm: number
  weightTrend: number
  repsTrend: number
  e1rmTrend: number
}

function addRollingTrend(values: number[], window = 3): number[] {
  return values.map((_, idx) => {
    const start = Math.max(0, idx - window + 1)
    const slice = values.slice(start, idx + 1)
    const avg = slice.reduce((a, b) => a + b, 0) / slice.length
    return Math.round(avg * 10) / 10
  })
}

export function buildExerciseProgression(
  sessions: WorkoutSession[],
  exerciseName: string,
  timeframe: Timeframe,
  unit: UnitPref
): {
  points: ProgressionPoint[]
  bestWeight: number
  bestE1rm: number
  latestWeight: number
  latestReps: number
  latestE1rm: number
  deltaE1rm: number | null
  note: { tone: 'positive' | 'calm'; text: string }
} {
  const target = exerciseName.trim().toLowerCase()
  const cutoff = getCutoffDateKey(timeframe)
  const raw: Array<{ date: string; label: string; weekLabel: string; weight: number; reps: number; e1rm: number }> = []

  const sorted = [...sessions]
    .filter((s) => s.log_date >= cutoff)
    .sort((a, b) => a.log_date.localeCompare(b.log_date) || a.created_at.localeCompare(b.created_at))

  for (const session of sorted) {
    const sets = (session.sets ?? []).filter(
      (st) => st.exercise_name.trim().toLowerCase() === target && (st.weight > 0 || st.reps > 0)
    )
    if (sets.length === 0) continue

    let bestWeightKg = 0
    let bestE1rmKg = 0
    let repsAtBest = 0

    for (const st of sets) {
      if (st.weight > bestWeightKg) bestWeightKg = st.weight
      const e1 = calculateE1RM(st.weight, st.reps)
      if (e1 >= bestE1rmKg) {
        bestE1rmKg = e1
        repsAtBest = st.reps
      }
    }

    const d = parseLocalDateKey(session.log_date)
    raw.push({
      date: session.log_date,
      label: d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
      weekLabel: `W${session.week_number}`,
      weight: Math.round(fromKg(bestWeightKg, unit) * 10) / 10,
      reps: repsAtBest,
      e1rm: Math.round(fromKg(bestE1rmKg, unit) * 10) / 10,
    })
  }

  const wtTrends = addRollingTrend(raw.map((r) => r.weight))
  const repTrends = addRollingTrend(raw.map((r) => r.reps))
  const e1Trends = addRollingTrend(raw.map((r) => r.e1rm))

  const points: ProgressionPoint[] = raw.map((r, i) => ({
    ...r,
    weightTrend: wtTrends[i],
    repsTrend: repTrends[i],
    e1rmTrend: e1Trends[i],
  }))

  if (points.length === 0) {
    return {
      points: [],
      bestWeight: 0,
      bestE1rm: 0,
      latestWeight: 0,
      latestReps: 0,
      latestE1rm: 0,
      deltaE1rm: null,
      note: { tone: 'calm', text: 'Log this exercise to start your trend.' },
    }
  }

  const bestWeight = Math.max(...points.map((p) => p.weight))
  const bestE1rm = Math.max(...points.map((p) => p.e1rm))
  const latest = points[points.length - 1]
  const prev = points.length >= 2 ? points[points.length - 2] : null
  const deltaE1rm = prev ? Math.round((latest.e1rm - prev.e1rm) * 10) / 10 : null

  let note: { tone: 'positive' | 'calm'; text: string } = {
    tone: 'calm',
    text: 'Baseline recorded — your next session will show progress here.',
  }
  if (deltaE1rm !== null) {
    if (deltaE1rm > 0) {
      note = {
        tone: 'positive',
        text: `Up +${deltaE1rm} ${unit} estimated max from last time.`,
      }
    } else if (deltaE1rm === 0) {
      note = {
        tone: 'calm',
        text: 'Holding steady — ready for a small bump when it feels right.',
      }
    } else {
      note = {
        tone: 'calm',
        text: 'Lighter session — no rush, your baseline is safe.',
      }
    }
  }

  return {
    points,
    bestWeight,
    bestE1rm,
    latestWeight: latest.weight,
    latestReps: latest.reps,
    latestE1rm: latest.e1rm,
    deltaE1rm,
    note,
  }
}

export function getAllLoggedExerciseNames(sessions: WorkoutSession[]): string[] {
  const set = new Set<string>()
  for (const s of sessions) {
    for (const st of s.sets ?? []) {
      if (st.exercise_name.trim()) set.add(st.exercise_name.trim())
    }
  }
  return [...set].sort((a, b) => a.localeCompare(b))
}

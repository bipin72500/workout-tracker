import { fromKg } from './units'
import type { UnitPref, WorkoutSession, WorkoutSet } from '../types/database'

export interface SetDraftInput {
  exercise_name: string
  weight: number // canonical kg
  reps: number
}

export interface NormalizedSetInput extends SetDraftInput {
  set_number: number
}

export interface OutlierWarning {
  exercise_name: string
  set_number: number
  reason: string
}

/**
 * Drops blank/invalid rows, trims exercise names, and assigns clean 1..N set_numbers per exercise.
 */
export function filterAndRenumberSets(
  rows: Array<{ exercise_name: string; weightRaw: string; repsRaw: string }>,
  toKgFn: (val: number) => number
): NormalizedSetInput[] {
  const counters = new Map<string, number>()
  const out: NormalizedSetInput[] = []

  for (const row of rows) {
    const name = row.exercise_name.trim()
    if (!name) continue

    const wRaw = row.weightRaw.trim()
    const rRaw = row.repsRaw.trim()
    if (wRaw === '' && rRaw === '') continue

    const wVal = wRaw === '' ? 0 : parseFloat(wRaw)
    const rVal = rRaw === '' ? 0 : parseInt(rRaw, 10)
    if (!Number.isFinite(wVal) || wVal < 0 || !Number.isFinite(rVal) || rVal < 0) continue
    if (wVal === 0 && rVal === 0) continue

    const key = name.toLowerCase()
    const nextNum = (counters.get(key) ?? 0) + 1
    counters.set(key, nextNum)

    out.push({
      exercise_name: name,
      set_number: nextNum,
      weight: toKgFn(wVal),
      reps: rVal,
    })
  }

  return out
}

/**
 * True when weight (within 0.01 kg tolerance) and reps are unchanged.
 * Used to skip redundant Supabase writes and keep egress minimal.
 */
export function isSetUnchanged(
  original: Pick<WorkoutSet, 'weight' | 'reps'>,
  next: Pick<WorkoutSet, 'weight' | 'reps'>
): boolean {
  return Math.abs(original.weight - next.weight) < 0.01 && original.reps === next.reps
}

/**
 * Returns only the sets whose weight or reps changed vs. the original snapshot.
 */
export function diffChangedSets(
  original: WorkoutSet[],
  next: WorkoutSet[]
): WorkoutSet[] {
  const byId = new Map<string, WorkoutSet>()
  for (const st of original) byId.set(st.id, st)

  const changed: WorkoutSet[] = []
  for (const st of next) {
    const prev = byId.get(st.id)
    if (!prev || !isSetUnchanged(prev, st)) {
      changed.push(st)
    }
  }
  return changed
}

/**
 * Returns the user's highest previously logged weight (in kg) for an exercise.
 */
export function getUsualMaxWeightKg(
  sessions: WorkoutSession[],
  exerciseName: string,
  excludeSessionId?: string
): number {
  const target = exerciseName.trim().toLowerCase()
  let maxKg = 0
  for (const s of sessions) {
    if (excludeSessionId && s.id === excludeSessionId) continue
    for (const st of s.sets ?? []) {
      if (st.exercise_name.trim().toLowerCase() !== target) continue
      if (st.weight > maxKg) maxKg = st.weight
    }
  }
  return maxKg
}

/**
 * Checks sets for extreme outliers relative to the user's own history:
 * - weight > 2x usual max weight (when prior max > 0)
 * - reps > 50
 */
export function detectOutliers(
  sets: Array<{ exercise_name: string; set_number: number; weight: number; reps: number }>,
  sessions: WorkoutSession[],
  unit: UnitPref,
  excludeSessionId?: string
): OutlierWarning[] {
  const warnings: OutlierWarning[] = []
  const maxCache = new Map<string, number>()

  for (const st of sets) {
    const key = st.exercise_name.trim().toLowerCase()
    if (!maxCache.has(key)) {
      maxCache.set(key, getUsualMaxWeightKg(sessions, st.exercise_name, excludeSessionId))
    }
    const usualMaxKg = maxCache.get(key) ?? 0

    if (usualMaxKg > 0 && st.weight > usualMaxKg * 2) {
      const entered = Math.round(fromKg(st.weight, unit) * 10) / 10
      const usual = Math.round(fromKg(usualMaxKg, unit) * 10) / 10
      warnings.push({
        exercise_name: st.exercise_name,
        set_number: st.set_number,
        reason: `${entered} ${unit} is over 2× your usual best (${usual} ${unit})`,
      })
    } else if (st.reps > 50) {
      warnings.push({
        exercise_name: st.exercise_name,
        set_number: st.set_number,
        reason: `${st.reps} reps looks unusually high — double-check?`,
      })
    }
  }

  return warnings
}

/**
 * Simple timestamp guard helper for 300ms double-click protection.
 */
export function shouldAllowAction(lastRunMs: { current: number }, cooldownMs = 300): boolean {
  const now = Date.now()
  if (now - lastRunMs.current < cooldownMs) return false
  lastRunMs.current = now
  return true
}

/**
 * Trim whitespace, collapse internal spaces, and reuse canonical casing
 * from known exercise names (case-insensitive match).
 */
export function canonicalizeExerciseName(name: string, knownNames: string[]): string {
  const cleaned = name.trim().replace(/\s+/g, ' ')
  if (!cleaned) return ''
  const target = cleaned.toLowerCase()
  for (const existing of knownNames) {
    const trimmed = existing.trim().replace(/\s+/g, ' ')
    if (trimmed && trimmed.toLowerCase() === target) return trimmed
  }
  return cleaned
}

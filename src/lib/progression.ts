import type {
  ActiveSetDraft,
  ProgressionRecommendation,
  SetLog,
  UnitPref,
  WorkoutSession,
} from '../types/database'
import { formatIncrement, formatWeight } from './units'

/**
 * Epley Estimated 1RM Formula: weight * (1 + reps / 30)
 */
export function calculateE1RM(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0
  if (reps === 1) return Math.round(weightKg * 100) / 100
  return Math.round(weightKg * (1 + reps / 30) * 100) / 100
}

export interface ExerciseSessionSnapshot {
  sessionId: string
  startedAt: string
  workingSets: SetLog[]
  topSet: { weight_kg: number; reps: number; rir: number | null; e1rm: number }
  totalVolumeKg: number
}

/**
 * Extract chronological (newest-first) snapshots for a given exercise name.
 */
export function getExerciseHistory(
  sessions: WorkoutSession[],
  exerciseName: string,
  excludeSessionId?: string
): ExerciseSessionSnapshot[] {
  const target = exerciseName.trim().toLowerCase()
  const snapshots: ExerciseSessionSnapshot[] = []

  const sorted = [...sessions]
    .filter((s) => s.id !== excludeSessionId)
    .sort((a, b) => new Date(b.started_at).getTime() - new Date(a.started_at).getTime())

  for (const session of sorted) {
    const exLog = (session.exercises ?? []).find(
      (e) => e.exercise_name.trim().toLowerCase() === target
    )
    if (!exLog) continue

    const workingSets = (exLog.sets ?? [])
      .filter((s) => s.completed && s.set_type === 'working' && s.reps > 0)
      .sort((a, b) => a.set_number - b.set_number)

    if (workingSets.length === 0) continue

    let topSet = {
      weight_kg: workingSets[0].weight_kg,
      reps: workingSets[0].reps,
      rir: workingSets[0].rir,
      e1rm: calculateE1RM(workingSets[0].weight_kg, workingSets[0].reps),
    }

    let totalVolumeKg = 0
    for (const s of workingSets) {
      totalVolumeKg += s.weight_kg * s.reps
      const e1rm = calculateE1RM(s.weight_kg, s.reps)
      if (e1rm > topSet.e1rm || (e1rm === topSet.e1rm && s.weight_kg > topSet.weight_kg)) {
        topSet = { weight_kg: s.weight_kg, reps: s.reps, rir: s.rir, e1rm }
      }
    }

    snapshots.push({
      sessionId: session.id,
      startedAt: session.started_at,
      workingSets,
      topSet,
      totalVolumeKg,
    })
  }

  return snapshots
}

export interface ExerciseRecords {
  bestWeightKg: number
  bestE1rmKg: number
  bestRepsByWeight: Record<string, number>
}

export function normalizeWeightKey(weightKg: number): string {
  return (Math.round(weightKg * 10) / 10).toFixed(1)
}

export function computeHistoricalRecords(snapshots: ExerciseSessionSnapshot[]): ExerciseRecords {
  let bestWeightKg = 0
  let bestE1rmKg = 0
  const bestRepsByWeight: Record<string, number> = {}

  for (const snap of snapshots) {
    for (const s of snap.workingSets) {
      if (s.weight_kg > bestWeightKg) bestWeightKg = s.weight_kg
      const e1rm = calculateE1RM(s.weight_kg, s.reps)
      if (e1rm > bestE1rmKg) bestE1rmKg = e1rm
      const key = normalizeWeightKey(s.weight_kg)
      if (s.reps > (bestRepsByWeight[key] ?? 0)) {
        bestRepsByWeight[key] = s.reps
      }
    }
  }

  return { bestWeightKg, bestE1rmKg, bestRepsByWeight }
}

/**
 * Deterministic Double Progression + RIR Auto-Coach Engine
 */
export function evaluateProgression(params: {
  sessions: WorkoutSession[]
  exerciseName: string
  targetRepMin: number
  targetRepMax: number
  targetRir: number
  isToFailure: boolean
  weightIncrementKg: number
  unit: UnitPref
  excludeSessionId?: string
}): ProgressionRecommendation {
  const {
    sessions,
    exerciseName,
    targetRepMin,
    targetRepMax,
    targetRir,
    isToFailure,
    weightIncrementKg,
    unit,
    excludeSessionId,
  } = params

  const snapshots = getExerciseHistory(sessions, exerciseName, excludeSessionId)
  const records = computeHistoricalRecords(snapshots)

  if (snapshots.length === 0) {
    const rirLabel = isToFailure ? 'Failure (0 RIR)' : `${targetRir} RIR`
    return {
      status: 'baseline',
      headline: 'Establish Baseline',
      message: `No cloud history yet. Pick a challenging weight for ${targetRepMin}–${targetRepMax} reps @ ${rirLabel}.`,
      suggestedWeightKg: null,
      suggestedReps: targetRepMin,
      hasFatigueAlert: false,
      fatigueMessage: null,
      lastSessionDate: null,
      lastTopSet: null,
      ...records,
    }
  }

  const last = snapshots[0]
  const lastWeight = last.topSet.weight_kg
  const allowedRir = isToFailure ? 0 : targetRir

  // Fatigue check: performance (top set e1RM OR total working volume) declined 2 consecutive sessions
  let hasFatigueAlert = false
  let fatigueMessage: string | null = null
  if (snapshots.length >= 3) {
    const [s0, s1, s2] = snapshots
    const dipped1 = s0.topSet.e1rm < s1.topSet.e1rm - 0.1 || (s0.topSet.e1rm <= s1.topSet.e1rm && s0.totalVolumeKg < s1.totalVolumeKg * 0.96)
    const dipped2 = s1.topSet.e1rm < s2.topSet.e1rm - 0.1 || (s1.topSet.e1rm <= s2.topSet.e1rm && s1.totalVolumeKg < s2.totalVolumeKg * 0.96)
    if (dipped1 && dipped2) {
      hasFatigueAlert = true
      fatigueMessage =
        'Fatigue check: Performance dipped 2 sessions in a row. Check recovery/sleep or consider a lighter deload set.'
    }
  }

  // Rule 1: All working sets met or exceeded top of rep range at or better than target RIR
  // "at or better than target RIR": recorded RIR <= targetRir + 0.5 (or null -> assumed on-target)
  // Better phrasing: if user hit targetRepMax with RIR <= targetRir (they pushed close enough to failure), OR even had spare RIR at max reps!
  // In hypertrophy double progression, hitting targetRepMax with good form and targetRIR (or more reps in reserve, meaning it felt even easier) means ready to progress!
  const allMetTopReps = last.workingSets.every((s) => s.reps >= targetRepMax)
  const allMetRir = last.workingSets.every((s) => {
    if (s.rir === null || s.rir === undefined) return true
    if (isToFailure) return s.rir <= 0.5
    return s.rir <= allowedRir + 1
  })
  const anyBelowMin = last.workingSets.some((s) => s.reps < targetRepMin)

  if (allMetTopReps && allMetRir) {
    const newWeightKg = Math.round((lastWeight + weightIncrementKg) * 100) / 100
    return {
      status: 'increase',
      headline: 'Increase Weight',
      message: `Progress: Add +${formatIncrement(weightIncrementKg, unit)} (try ${formatWeight(newWeightKg, unit, true)}) and aim for ${targetRepMin} reps.`,
      suggestedWeightKg: newWeightKg,
      suggestedReps: targetRepMin,
      hasFatigueAlert,
      fatigueMessage,
      lastSessionDate: last.startedAt,
      lastTopSet: last.topSet,
      ...records,
    }
  }

  if (anyBelowMin) {
    return {
      status: 'hold',
      headline: 'Consolidate Form',
      message: `Hold Weight: Maintain ${formatWeight(lastWeight, unit, true)} with controlled form until hitting ${targetRepMin}+ reps.`,
      suggestedWeightKg: lastWeight,
      suggestedReps: targetRepMin,
      hasFatigueAlert,
      fatigueMessage,
      lastSessionDate: last.startedAt,
      lastTopSet: last.topSet,
      ...records,
    }
  }

  const nextRepTarget = Math.min(targetRepMax, last.topSet.reps + 1)
  return {
    status: 'push_reps',
    headline: 'Push Reps',
    message: `Push Reps: Keep ${formatWeight(lastWeight, unit, true)} and beat last session by +1 rep on at least one set.`,
    suggestedWeightKg: lastWeight,
    suggestedReps: nextRepTarget,
    hasFatigueAlert,
    fatigueMessage,
    lastSessionDate: last.startedAt,
    lastTopSet: last.topSet,
    ...records,
  }
}

/**
 * Evaluate PR flags for a single candidate set against historical cloud records
 * (only marks PRs when there is meaningful completed data and history exists,
 * or beats previous session sets / baseline > 0).
 */
export function evaluateSetPR(
  set: Pick<ActiveSetDraft, 'weight_kg' | 'reps' | 'set_type'>,
  records: ExerciseRecords,
  hasHistory: boolean
): { is_pr_weight: boolean; is_pr_reps: boolean; is_pr_e1rm: boolean } {
  if (set.set_type !== 'working' || set.reps <= 0 || set.weight_kg <= 0 || !hasHistory) {
    return { is_pr_weight: false, is_pr_reps: false, is_pr_e1rm: false }
  }

  const e1rm = calculateE1RM(set.weight_kg, set.reps)
  const key = normalizeWeightKey(set.weight_kg)
  const prevBestRepsAtWeight = records.bestRepsByWeight[key]

  const is_pr_weight = set.weight_kg > records.bestWeightKg + 0.01
  const is_pr_reps = prevBestRepsAtWeight !== undefined && set.reps > prevBestRepsAtWeight
  const is_pr_e1rm = e1rm > records.bestE1rmKg + 0.05

  return { is_pr_weight, is_pr_reps, is_pr_e1rm }
}

export function getPreviousSetsForExercise(
  sessions: WorkoutSession[],
  exerciseName: string,
  excludeSessionId?: string
): Array<{ weight_kg: number; reps: number; rir: number | null; set_type: string }> {
  const target = exerciseName.trim().toLowerCase()
  const sorted = [...sessions]
    .filter((s) => s.id !== excludeSessionId)
    .sort((a, b) => new Date(b.started_at).getTime() - new Date(a.started_at).getTime())

  for (const session of sorted) {
    const exLog = (session.exercises ?? []).find(
      (e) => e.exercise_name.trim().toLowerCase() === target
    )
    if (!exLog || !exLog.sets || exLog.sets.length === 0) continue
    return [...exLog.sets]
      .filter((s) => s.completed)
      .sort((a, b) => a.set_number - b.set_number)
      .map((s) => ({
        weight_kg: s.weight_kg,
        reps: s.reps,
        rir: s.rir,
        set_type: s.set_type,
      }))
  }
  return []
}

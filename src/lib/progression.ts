import type {
  ActiveSetDraft,
  ProgressionRecommendation,
  SetLog,
  UnitPref,
  WorkoutSession,
} from '../types/database'
import { formatIncrement, formatWeight } from './units'

/**
 * Hybrid scientific Estimated 1RM:
 * - Epley for ≤10 reps: weight * (1 + reps / 30)
 * - Brzycki for >10 reps: weight * (36 / (37 - reps))  (capped at 35 reps)
 */
export function calculateE1RM(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0
  if (reps === 1) return Math.round(weightKg * 100) / 100
  const est =
    reps <= 10
      ? weightKg * (1 + reps / 30)
      : weightKg * (36 / (37 - Math.min(reps, 35)))
  return Math.round(est * 100) / 100
}

/**
 * Smooth moving-average helper for chart trendlines so daily noise feels calm.
 */
export function addMovingAverage<T extends object, OutKey extends string = 'trend'>(
  points: T[],
  key: keyof T,
  outputKey: OutKey = 'trend' as OutKey,
  windowSize = 3
): Array<T & Record<OutKey, number>> {
  return points.map((pt, idx) => {
    const start = Math.max(0, idx - windowSize + 1)
    let sum = 0
    let count = 0
    for (let i = start; i <= idx; i += 1) {
      const val = Number(points[i][key])
      if (Number.isFinite(val)) {
        sum += val
        count += 1
      }
    }
    const avg = count > 0 ? Math.round((sum / count) * 10) / 10 : 0
    return { ...pt, [outputKey]: avg } as T & Record<OutKey, number>
  })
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
 * Calm, supportive comparison delta between today's input and last recorded top set.
 */
export function computeSessionDelta(
  currentWeightKg: number,
  currentReps: number,
  lastTopSet: { weight_kg: number; reps: number } | null,
  unit: UnitPref
): { label: string; tone: 'emerald' | 'neutral' | 'gentle' } | null {
  if (!lastTopSet || (currentWeightKg <= 0 && currentReps <= 0)) return null

  const weightDiff = currentWeightKg - lastTopSet.weight_kg
  const repDiff = currentReps - lastTopSet.reps

  if (weightDiff > 0.05) {
    return {
      label: `+${formatWeight(weightDiff, unit, true)} from last time`,
      tone: 'emerald',
    }
  }
  if (Math.abs(weightDiff) <= 0.05 && repDiff > 0) {
    return {
      label: `+${repDiff} rep${repDiff === 1 ? '' : 's'} from last time`,
      tone: 'emerald',
    }
  }
  if (Math.abs(weightDiff) <= 0.05 && repDiff === 0) {
    return {
      label: 'Matched last session — steady baseline',
      tone: 'neutral',
    }
  }
  return {
    label: 'Lighter/recovery session — no rush, your baseline is safe.',
    tone: 'gentle',
  }
}

/**
 * Gentle, Scientific Double Progression + RIR Engine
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
    const rirLabel = isToFailure ? 'Failure' : `${targetRir} RIR`
    return {
      status: 'baseline',
      headline: 'First Entry',
      message: `Log what feels solid today (${targetRepMin}–${targetRepMax} reps @ ${rirLabel}). IronLog remembers it for next time.`,
      deltaLabel: null,
      isPositive: false,
      suggestedWeightKg: null,
      suggestedReps: targetRepMin,
      hasRecoveryNote: false,
      recoveryNote: null,
      lastSessionDate: null,
      lastTopSet: null,
      ...records,
    }
  }

  const last = snapshots[0]
  const lastWeight = last.topSet.weight_kg
  const allowedRir = isToFailure ? 0 : targetRir

  // Gentle recovery observation if 2 consecutive sessions dipped slightly
  let hasRecoveryNote = false
  let recoveryNote: string | null = null
  if (snapshots.length >= 3) {
    const [s0, s1, s2] = snapshots
    const dipped1 =
      s0.topSet.e1rm < s1.topSet.e1rm - 0.1 ||
      (s0.topSet.e1rm <= s1.topSet.e1rm && s0.totalVolumeKg < s1.totalVolumeKg * 0.96)
    const dipped2 =
      s1.topSet.e1rm < s2.topSet.e1rm - 0.1 ||
      (s1.topSet.e1rm <= s2.topSet.e1rm && s1.totalVolumeKg < s2.totalVolumeKg * 0.96)
    if (dipped1 && dipped2) {
      hasRecoveryNote = true
      recoveryNote =
        'Lighter/recovery trend over the last 2 sessions — no rush, your baseline is safe. Prioritize sleep or a smooth controlled set today.'
    }
  }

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
      headline: 'Ready to Bump',
      message: `Steady hold cleared — ready for +${formatIncrement(weightIncrementKg, unit)} (${formatWeight(newWeightKg, unit, true)}) when it feels right.`,
      deltaLabel: `+${formatIncrement(weightIncrementKg, unit)} suggested`,
      isPositive: true,
      suggestedWeightKg: newWeightKg,
      suggestedReps: targetRepMin,
      hasRecoveryNote,
      recoveryNote,
      lastSessionDate: last.startedAt,
      lastTopSet: last.topSet,
      ...records,
    }
  }

  if (hasRecoveryNote && anyBelowMin) {
    return {
      status: 'recovery',
      headline: 'Recovery Pace',
      message: `Lighter/recovery session — no rush, your baseline is safe at ${formatWeight(lastWeight, unit, true)}.`,
      deltaLabel: 'Recovery note',
      isPositive: false,
      suggestedWeightKg: lastWeight,
      suggestedReps: targetRepMin,
      hasRecoveryNote,
      recoveryNote,
      lastSessionDate: last.startedAt,
      lastTopSet: last.topSet,
      ...records,
    }
  }

  if (anyBelowMin) {
    return {
      status: 'steady',
      headline: 'Steady Hold',
      message: `Steady hold at ${formatWeight(lastWeight, unit, true)} — ready for a small bump when ${targetRepMin}+ reps feel smooth.`,
      deltaLabel: 'Consolidating',
      isPositive: false,
      suggestedWeightKg: lastWeight,
      suggestedReps: targetRepMin,
      hasRecoveryNote,
      recoveryNote,
      lastSessionDate: last.startedAt,
      lastTopSet: last.topSet,
      ...records,
    }
  }

  const nextRepTarget = Math.min(targetRepMax, last.topSet.reps + 1)
  return {
    status: 'push_reps',
    headline: 'Build Reps',
    message: `Keep ${formatWeight(lastWeight, unit, true)} and reach for ${nextRepTarget} reps when it feels right.`,
    deltaLabel: '+1 rep goal',
    isPositive: false,
    suggestedWeightKg: lastWeight,
    suggestedReps: nextRepTarget,
    hasRecoveryNote,
    recoveryNote,
    lastSessionDate: last.startedAt,
    lastTopSet: last.topSet,
    ...records,
  }
}

/**
 * Evaluate PR flags for a single candidate set against historical cloud records.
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

export interface ExerciseChartPoint {
  date: string
  isoDate: string
  weight: number
  reps: number
  e1rm: number
  volume: number
  weightTrend?: number
  repsTrend?: number
  e1rmTrend?: number
}

/**
 * Build chronological chart points with smooth moving-average trendlines for any exercise.
 */
export function buildExerciseChartPoints(
  sessions: WorkoutSession[],
  exerciseName: string,
  unit: UnitPref,
  cutoffMs = 0
): ExerciseChartPoint[] {
  const target = exerciseName.trim().toLowerCase()
  const chronological = [...sessions]
    .filter((s) => new Date(s.started_at).getTime() >= cutoffMs)
    .sort((a, b) => new Date(a.started_at).getTime() - new Date(b.started_at).getTime())

  const raw: ExerciseChartPoint[] = []
  const factor = unit === 'lbs' ? 2.2046226218 : 1

  for (const s of chronological) {
    const ex = (s.exercises ?? []).find((e) => e.exercise_name.trim().toLowerCase() === target)
    if (!ex) continue
    const working = (ex.sets ?? []).filter(
      (st) => st.completed && st.set_type === 'working' && st.reps > 0
    )
    if (working.length === 0) continue

    let top = working[0]
    let maxE1 = calculateE1RM(working[0].weight_kg, working[0].reps)
    let maxW = working[0].weight_kg
    let totalVol = 0

    for (const st of working) {
      totalVol += st.weight_kg * st.reps
      if (st.weight_kg > maxW) maxW = st.weight_kg
      const e1 = calculateE1RM(st.weight_kg, st.reps)
      if (e1 > maxE1) {
        maxE1 = e1
        top = st
      }
    }

    const d = new Date(s.started_at)
    raw.push({
      date: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      isoDate: s.started_at,
      weight: Math.round(maxW * factor * 10) / 10,
      reps: top.reps,
      e1rm: Math.round(maxE1 * factor * 10) / 10,
      volume: Math.round(totalVol * factor),
    })
  }

  return addMovingAverage(
    addMovingAverage(
      addMovingAverage(raw, 'weight', 'weightTrend', 3),
      'reps',
      'repsTrend',
      3
    ),
    'e1rm',
    'e1rmTrend',
    3
  )
}

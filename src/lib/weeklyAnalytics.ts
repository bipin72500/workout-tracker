import { addMovingAverage, calculateE1RM } from './progression'
import { fromKg, toLocalDateKey } from './units'
import {
  normalizeMuscleGroup,
  type BodyweightLog,
  type MuscleGroup,
  type RecoveryLog,
  type UnitPref,
  type WeeklyTimeframe,
  type WorkoutSession,
} from '../types/database'

/**
 * Compute 1-based Training Week number relative to the split/block start date.
 * Dates before blockStartDate gracefully fall back to Week 1 (or calendar grouping if needed).
 */
export function computeTrainingWeek(
  sessionIsoOrDate: string,
  blockStartDate?: string | null
): number {
  const sessionMs = parseLocalDateStart(sessionIsoOrDate).getTime()
  const baseStr = blockStartDate || toLocalDateKey(new Date())
  const baseMs = parseLocalDateStart(baseStr).getTime()
  const diffDays = Math.floor((sessionMs - baseMs) / 86400000)
  if (diffDays <= 0) return 1
  return Math.floor(diffDays / 7) + 1
}

function parseLocalDateStart(input: string): Date {
  // Handle YYYY-MM-DD directly as local date to avoid UTC off-by-one shifts
  const datePart = input.slice(0, 10)
  const parts = datePart.split('-').map(Number)
  if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
    return new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0)
  }
  const d = new Date(input)
  d.setHours(0, 0, 0, 0)
  return d
}

/**
 * Optional BMI helper when user enters both body weight and height.
 */
export function computeBmi(
  weightKg: number | null | undefined,
  heightCm: number | null | undefined
): { value: number; label: string } | null {
  if (!weightKg || !heightCm || weightKg <= 0 || heightCm <= 0) return null
  const heightM = heightCm / 100
  const value = Math.round((weightKg / (heightM * heightM)) * 10) / 10
  let label = 'Healthy range'
  if (value < 18.5) label = 'Lean / under 18.5'
  else if (value >= 25 && value < 30) label = 'Athletic / above 25'
  else if (value >= 30) label = 'Above 30'
  return { value, label }
}

/**
 * Compute gentle 0–100% Recovery Index from whichever optional biodata fields were logged.
 * Returns null when NO biodata inputs were provided (never invents fake scores).
 */
export function computeRecoveryIndex(
  log: Pick<RecoveryLog, 'sleep_hours' | 'sleep_quality' | 'energy_level' | 'soreness_level'> | null | undefined
): number | null {
  if (!log) return null

  const components: Array<{ score: number; weight: number }> = []

  if (log.sleep_hours !== null && log.sleep_hours !== undefined && log.sleep_hours > 0) {
    // 7.5–9h yields ~94–100%, tapering smoothly below 7.5h
    const normalized = Math.min(1, log.sleep_hours / 8)
    components.push({ score: Math.round(normalized * 100), weight: 0.35 })
  }

  if (log.sleep_quality !== null && log.sleep_quality !== undefined) {
    const score = Math.round(((Math.min(5, Math.max(1, log.sleep_quality)) - 1) / 4) * 100)
    components.push({ score, weight: 0.2 })
  }

  if (log.energy_level !== null && log.energy_level !== undefined) {
    const score = Math.round(((Math.min(5, Math.max(1, log.energy_level)) - 1) / 4) * 100)
    components.push({ score, weight: 0.25 })
  }

  if (log.soreness_level !== null && log.soreness_level !== undefined) {
    // Lower soreness (1) = fresher (100%); high soreness (5) = taxed (0%)
    const score = Math.round(((5 - Math.min(5, Math.max(1, log.soreness_level))) / 4) * 100)
    components.push({ score, weight: 0.2 })
  }

  if (components.length === 0) return null

  const totalWeight = components.reduce((acc, c) => acc + c.weight, 0)
  const weightedSum = components.reduce((acc, c) => acc + c.score * c.weight, 0)
  return Math.round(weightedSum / totalWeight)
}

export function getSessionWeekNumber(
  session: WorkoutSession,
  fallbackBlockStartDate?: string | null
): number {
  if (session.training_week && session.training_week >= 1) {
    return session.training_week
  }
  return computeTrainingWeek(session.started_at, session.block_start_date ?? fallbackBlockStartDate)
}

/* =====================================================================
 * READ-ONLY WEEK-BY-WEEK COMPARISON PER EXERCISE
 * ===================================================================== */
export interface ExerciseWeekSnapshot {
  week: number
  label: string
  dateLabel: string
  bestWeightDisplay: number
  bestWeightKg: number
  bestReps: number
  bestE1rmDisplay: number
  bestE1rmKg: number
  totalVolumeDisplay: number
  workingSetsCount: number
  setsSummary: string[]
}

export function buildExerciseWeekComparison(
  sessions: WorkoutSession[],
  exerciseName: string,
  unit: UnitPref,
  fallbackBlockStartDate?: string | null
): ExerciseWeekSnapshot[] {
  const target = exerciseName.trim().toLowerCase()
  const byWeek = new Map<number, ExerciseWeekSnapshot & { rawVolKg: number; latestMs: number }>()

  const sorted = [...sessions].sort(
    (a, b) => new Date(a.started_at).getTime() - new Date(b.started_at).getTime()
  )

  for (const session of sorted) {
    const ex = (session.exercises ?? []).find(
      (e) => e.exercise_name.trim().toLowerCase() === target
    )
    if (!ex) continue

    const working = (ex.sets ?? [])
      .filter((s) => s.completed && s.set_type === 'working' && (s.reps > 0 || s.weight_kg > 0))
      .sort((a, b) => a.set_number - b.set_number)

    if (working.length === 0) continue

    const week = getSessionWeekNumber(session, fallbackBlockStartDate)
    const sessionMs = new Date(session.started_at).getTime()
    const dateLabel = new Date(session.started_at).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    })

    const existing = byWeek.get(week) ?? {
      week,
      label: `Week ${week}`,
      dateLabel,
      bestWeightDisplay: 0,
      bestWeightKg: 0,
      bestReps: 0,
      bestE1rmDisplay: 0,
      bestE1rmKg: 0,
      totalVolumeDisplay: 0,
      workingSetsCount: 0,
      setsSummary: [],
      rawVolKg: 0,
      latestMs: 0,
    }

    for (const s of working) {
      const e1 = calculateE1RM(s.weight_kg, s.reps)
      if (s.weight_kg > existing.bestWeightKg) {
        existing.bestWeightKg = s.weight_kg
        existing.bestWeightDisplay = Number(fromKg(s.weight_kg, unit).toFixed(1))
      }
      if (e1 > existing.bestE1rmKg) {
        existing.bestE1rmKg = e1
        existing.bestE1rmDisplay = Number(fromKg(e1, unit).toFixed(1))
        existing.bestReps = s.reps
      }
      existing.rawVolKg += s.weight_kg * s.reps
      existing.workingSetsCount += 1
      const wDisp = Number(fromKg(s.weight_kg, unit).toFixed(1))
      existing.setsSummary.push(`${wDisp}×${s.reps}${s.rir !== null ? ` @${s.rir}` : ''}`)
    }

    if (sessionMs >= existing.latestMs) {
      existing.latestMs = sessionMs
      existing.dateLabel = dateLabel
    }

    const factor = unit === 'lbs' ? 2.2046226218 : 1
    existing.totalVolumeDisplay = Math.round(existing.rawVolKg * factor)
    byWeek.set(week, existing)
  }

  return [...byWeek.values()]
    .sort((a, b) => a.week - b.week)
    .map(({ rawVolKg: _r, latestMs: _l, ...rest }) => rest)
}

/* =====================================================================
 * AUTOMATIC WEEKLY STRENGTH & RECOVERY ANALYSIS ENGINE
 * ===================================================================== */
export interface WeeklyDataPoint {
  week: number
  label: string
  strengthScore: number // Best e1RM (display unit) for filter or averaged top lifts
  strengthTrend: number // Smooth 3-week moving average
  wowChangePct: number | null
  volume: number // Total tonnage (display unit)
  sessionsCount: number
  recoveryIndex: number | null // 0–100% when biodata logged
  sleepHours: number | null
  energyLevel: number | null
  sorenessLevel: number | null
  avgBodyweight: number | null
}

export interface WeeklyInsight {
  tone: 'positive' | 'steady' | 'gentle' | 'baseline'
  title: string
  message: string
}

export interface WeeklyAnalysisResult {
  weeks: WeeklyDataPoint[]
  latestWeek: WeeklyDataPoint | null
  previousWeek: WeeklyDataPoint | null
  latestStrengthWowPct: number | null
  avgRecoveryIndex: number | null
  muscleVolume: Array<{ muscle: MuscleGroup; volume: number }>
  splitDayVolume: Array<{ splitDay: string; volume: number; sessions: number }>
  insight: WeeklyInsight
}

function getWeeksLimit(tf: WeeklyTimeframe): number {
  if (tf === '4W') return 4
  if (tf === '8W') return 8
  if (tf === '12W') return 12
  return Infinity
}

export function buildWeeklyAnalysis(params: {
  sessions: WorkoutSession[]
  recoveryLogs: RecoveryLog[]
  bodyweightLogs: BodyweightLog[]
  blockStartDate?: string | null
  unit: UnitPref
  timeframe: WeeklyTimeframe
  exerciseFilter?: string // '' = all exercises
  splitFilter?: string // '' = all split days
}): WeeklyAnalysisResult {
  const {
    sessions,
    recoveryLogs,
    bodyweightLogs,
    blockStartDate,
    unit,
    timeframe,
    exerciseFilter = '',
    splitFilter = '',
  } = params

  const factor = unit === 'lbs' ? 2.2046226218 : 1
  const exFilterLower = exerciseFilter.trim().toLowerCase()
  const splitFilterLower = splitFilter.trim().toLowerCase()

  const weekBuckets = new Map<
    number,
    {
      bestE1rmByExercise: Map<string, number>
      volumeKg: number
      sessionsCount: number
      recoveryScores: number[]
      sleepValues: number[]
      energyValues: number[]
      sorenessValues: number[]
      bodyweightsKg: number[]
    }
  >()

  const getBucket = (week: number) => {
    let b = weekBuckets.get(week)
    if (!b) {
      b = {
        bestE1rmByExercise: new Map(),
        volumeKg: 0,
        sessionsCount: 0,
        recoveryScores: [],
        sleepValues: [],
        energyValues: [],
        sorenessValues: [],
        bodyweightsKg: [],
      }
      weekBuckets.set(week, b)
    }
    return b
  }

  // Filter sessions first by splitFilter if active
  const matchingSessions = sessions.filter((s) =>
    splitFilterLower ? s.routine_name.trim().toLowerCase() === splitFilterLower : true
  )

  // Determine earliest session date if blockStartDate isn't provided or sessions precede it
  let effectiveStartDate = blockStartDate ?? null
  if (!effectiveStartDate && sessions.length > 0) {
    const earliest = [...sessions].sort(
      (a, b) => new Date(a.started_at).getTime() - new Date(b.started_at).getTime()
    )[0]
    effectiveStartDate = toLocalDateKey(earliest.started_at)
  }

  // Track muscle & split-day volume across the visible timeframe
  const sessionEntries: Array<{ week: number; session: WorkoutSession }> = matchingSessions.map((s) => ({
    week: getSessionWeekNumber(s, effectiveStartDate),
    session: s,
  }))

  // Determine max week so timeframe filter (4W/8W/12W) keeps the most recent N weeks
  const allWeekNums = new Set<number>()
  for (const e of sessionEntries) allWeekNums.add(e.week)
  for (const r of recoveryLogs) allWeekNums.add(computeTrainingWeek(r.logged_date, effectiveStartDate))

  const sortedAllWeeks = [...allWeekNums].sort((a, b) => a - b)
  const limit = getWeeksLimit(timeframe)
  const visibleWeekSet = new Set(
    Number.isFinite(limit) ? sortedAllWeeks.slice(-limit) : sortedAllWeeks
  )

  const muscleVolMap = new Map<MuscleGroup, number>()
  const splitVolMap = new Map<string, { volumeKg: number; sessions: number }>()

  for (const { week, session } of sessionEntries) {
    if (!visibleWeekSet.has(week)) continue
    const bucket = getBucket(week)
    let matchedExerciseInSession = false

    for (const ex of session.exercises ?? []) {
      const exNameLower = ex.exercise_name.trim().toLowerCase()
      if (exFilterLower && exNameLower !== exFilterLower) continue

      const working = (ex.sets ?? []).filter(
        (st) => st.completed && st.set_type === 'working' && (st.reps > 0 || st.weight_kg > 0)
      )
      if (working.length === 0) continue

      matchedExerciseInSession = true
      const muscle = normalizeMuscleGroup(ex.muscle_group)

      for (const st of working) {
        const setVol = st.weight_kg * st.reps
        bucket.volumeKg += setVol
        muscleVolMap.set(muscle, (muscleVolMap.get(muscle) ?? 0) + setVol)

        const e1 = calculateE1RM(st.weight_kg, st.reps)
        const prevBest = bucket.bestE1rmByExercise.get(exNameLower) ?? 0
        if (e1 > prevBest) {
          bucket.bestE1rmByExercise.set(exNameLower, e1)
        }
      }
    }

    if (matchedExerciseInSession) {
      bucket.sessionsCount += 1
      const splitInfo = splitVolMap.get(session.routine_name) ?? { volumeKg: 0, sessions: 0 }
      splitInfo.volumeKg += exFilterLower
        ? (session.exercises ?? [])
            .filter((e) => e.exercise_name.trim().toLowerCase() === exFilterLower)
            .reduce(
              (acc, e) =>
                acc +
                (e.sets ?? [])
                  .filter((st) => st.completed && st.set_type === 'working')
                  .reduce((sum, st) => sum + st.weight_kg * st.reps, 0),
              0
            )
        : session.total_volume_kg
      splitInfo.sessions += 1
      splitVolMap.set(session.routine_name, splitInfo)
    }
  }

  // Merge optional recovery logs
  for (const log of recoveryLogs) {
    const week = computeTrainingWeek(log.logged_date, effectiveStartDate)
    if (!visibleWeekSet.has(week)) continue
    const bucket = getBucket(week)
    const idx = computeRecoveryIndex(log)
    if (idx !== null) bucket.recoveryScores.push(idx)
    if (log.sleep_hours !== null && log.sleep_hours > 0) bucket.sleepValues.push(Number(log.sleep_hours))
    if (log.energy_level !== null) bucket.energyValues.push(Number(log.energy_level))
    if (log.soreness_level !== null) bucket.sorenessValues.push(Number(log.soreness_level))
    if (log.bodyweight_kg !== null && log.bodyweight_kg > 0) bucket.bodyweightsKg.push(Number(log.bodyweight_kg))
  }

  // Merge bodyweight logs into weekly averages
  for (const bw of bodyweightLogs) {
    const week = computeTrainingWeek(bw.logged_date, effectiveStartDate)
    if (!visibleWeekSet.has(week)) continue
    const bucket = getBucket(week)
    bucket.bodyweightsKg.push(Number(bw.weight_kg))
  }

  const avg = (arr: number[]): number | null =>
    arr.length === 0 ? null : Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 10) / 10

  const rawPoints: Array<Omit<WeeklyDataPoint, 'strengthTrend' | 'wowChangePct'>> = [
    ...weekBuckets.entries(),
  ]
    .sort(([a], [b]) => a - b)
    .map(([week, b]) => {
      const e1rms = [...b.bestE1rmByExercise.values()]
      // When filtering to one exercise, strengthScore = best e1RM. Across all, mean of best e1RM per exercise keeps scale stable.
      const strengthKg =
        e1rms.length > 0
          ? exFilterLower
            ? Math.max(...e1rms)
            : e1rms.reduce((acc, v) => acc + v, 0) / e1rms.length
          : 0

      return {
        week,
        label: `W${week}`,
        strengthScore: Math.round(strengthKg * factor * 10) / 10,
        volume: Math.round(b.volumeKg * factor),
        sessionsCount: b.sessionsCount,
        recoveryIndex: avg(b.recoveryScores) !== null ? Math.round(avg(b.recoveryScores)!) : null,
        sleepHours: avg(b.sleepValues),
        energyLevel: avg(b.energyValues),
        sorenessLevel: avg(b.sorenessValues),
        avgBodyweight:
          avg(b.bodyweightsKg) !== null
            ? Math.round(avg(b.bodyweightsKg)! * factor * 10) / 10
            : null,
      }
    })

  // Compute week-over-week % change + 3-week moving average trendline
  const withWow = rawPoints.map((pt, idx) => {
    let wowChangePct: number | null = null
    if (idx > 0 && rawPoints[idx - 1].strengthScore > 0 && pt.strengthScore > 0) {
      wowChangePct =
        Math.round(
          ((pt.strengthScore - rawPoints[idx - 1].strengthScore) / rawPoints[idx - 1].strengthScore) *
            1000
        ) / 10
    }
    return { ...pt, wowChangePct }
  })

  const weeks: WeeklyDataPoint[] = addMovingAverage(
    withWow,
    'strengthScore',
    'strengthTrend',
    3
  )

  const trainingWeeks = weeks.filter((w) => w.sessionsCount > 0)
  const latestWeek = trainingWeeks.length > 0 ? trainingWeeks[trainingWeeks.length - 1] : null
  const previousWeek =
    trainingWeeks.length >= 2 ? trainingWeeks[trainingWeeks.length - 2] : null

  const latestStrengthWowPct =
    latestWeek && previousWeek && previousWeek.strengthScore > 0
      ? Math.round(
          ((latestWeek.strengthScore - previousWeek.strengthScore) / previousWeek.strengthScore) *
            1000
        ) / 10
      : null

  const recoveryVals = weeks.map((w) => w.recoveryIndex).filter((v): v is number => v !== null)
  const avgRecoveryIndex =
    recoveryVals.length > 0
      ? Math.round(recoveryVals.reduce((a, b) => a + b, 0) / recoveryVals.length)
      : null

  // Plain-language, calm & scientific insight card
  const insight = buildInsightCard({
    trainingWeeks,
    latestWeek,
    latestStrengthWowPct,
    recoveryLogs,
    effectiveStartDate,
  })

  const muscleVolume = [...muscleVolMap.entries()]
    .map(([muscle, volKg]) => ({ muscle, volume: Math.round(volKg * factor) }))
    .sort((a, b) => b.volume - a.volume)

  const splitDayVolume = [...splitVolMap.entries()]
    .map(([splitDay, info]) => ({
      splitDay,
      volume: Math.round(info.volumeKg * factor),
      sessions: info.sessions,
    }))
    .sort((a, b) => b.volume - a.volume)

  return {
    weeks,
    latestWeek,
    previousWeek,
    latestStrengthWowPct,
    avgRecoveryIndex,
    muscleVolume,
    splitDayVolume,
    insight,
  }
}

function buildInsightCard(params: {
  trainingWeeks: WeeklyDataPoint[]
  latestWeek: WeeklyDataPoint | null
  latestStrengthWowPct: number | null
  recoveryLogs: RecoveryLog[]
  effectiveStartDate: string | null
}): WeeklyInsight {
  const { trainingWeeks, latestWeek, latestStrengthWowPct } = params

  if (!latestWeek) {
    return {
      tone: 'baseline',
      title: 'Weekly baseline ready',
      message: 'Log your first session (and optional recovery check-in) to unlock weekly strength and readiness insights.',
    }
  }

  if (trainingWeeks.length < 2 || latestStrengthWowPct === null) {
    return {
      tone: 'baseline',
      title: `Week ${latestWeek.week} logged`,
      message: 'Your baseline is saved. Next week’s sessions will automatically unlock week-over-week progression insights.',
    }
  }

  const latestRec = latestWeek.recoveryIndex
  const lowSleep = latestWeek.sleepHours !== null && latestWeek.sleepHours < 6.5
  const highSoreness = latestWeek.sorenessLevel !== null && latestWeek.sorenessLevel >= 4
  const taxedRecovery = (latestRec !== null && latestRec < 60) || lowSleep || highSoreness

  // Check if strength dipped across the latest 2 training week intervals
  const prevTwoDip =
    trainingWeeks.length >= 3 &&
    trainingWeeks[trainingWeeks.length - 1].strengthScore <
      trainingWeeks[trainingWeeks.length - 2].strengthScore &&
    trainingWeeks[trainingWeeks.length - 2].strengthScore <
      trainingWeeks[trainingWeeks.length - 3].strengthScore

  if (latestStrengthWowPct >= 1) {
    const recoverySuffix =
      latestRec !== null
        ? latestRec >= 65
          ? ' Recovery looks solid.'
          : ' Keep sleep steady to hold this momentum.'
        : ''
    return {
      tone: 'positive',
      title: 'Strong progression',
      message: `Strong progression (+${latestStrengthWowPct}% e1RM this week).${recoverySuffix}`,
    }
  }

  if ((prevTwoDip || latestStrengthWowPct < -2) && taxedRecovery) {
    return {
      tone: 'gentle',
      title: 'Recovery check',
      message:
        'Recovery looks slightly taxed; consider a lighter week or extra sleep before pushing weight.',
    }
  }

  if (prevTwoDip) {
    return {
      tone: 'gentle',
      title: 'Easy recovery pace',
      message:
        'Slightly lighter stretch across the last couple of weeks — no rush, your baseline is safe.',
    }
  }

  return {
    tone: 'steady',
    title: 'Consolidating gains',
    message: 'Consolidating gains — holding your baseline smoothly.',
  }
}

/* =====================================================================
 * SIMPLE SMART HELPERS: 7-day rolling weight avg + maintenance calories
 * ===================================================================== */
export function computeRollingWeightAverage<T extends { date: string; weight: number }>(
  points: T[],
  windowDays = 7
): Array<T & { smoothWeight: number }> {
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date))
  return sorted.map((pt) => {
    const endMs = parseLocalDateStart(pt.date).getTime()
    const startMs = endMs - (windowDays - 1) * 86400000
    const inWindow = sorted.filter((other) => {
      const ms = parseLocalDateStart(other.date).getTime()
      return ms >= startMs && ms <= endMs
    })
    const avgVal =
      inWindow.reduce((sum, item) => sum + item.weight, 0) / Math.max(1, inWindow.length)
    return {
      ...pt,
      smoothWeight: Math.round(avgVal * 10) / 10,
    }
  })
}

/**
 * Estimates daily maintenance calories from real calorie + body weight logs.
 * Returns null until at least 14 days span, 5+ logged diet days, and 2+ weigh-ins exist.
 */
export function estimateMaintenanceCalories(params: {
  dailyCalories: Array<{ date: string; calories: number }>
  dailyWeightsKg: Array<{ date: string; weightKg: number }>
}): { calories: number; avgIntake: number; weeklyWeightDeltaKg: number } | null {
  const calSorted = [...params.dailyCalories]
    .filter((d) => d.calories > 0)
    .sort((a, b) => a.date.localeCompare(b.date))
  const wtSorted = [...params.dailyWeightsKg]
    .filter((w) => w.weightKg > 0)
    .sort((a, b) => a.date.localeCompare(b.date))

  if (calSorted.length < 5 || wtSorted.length < 2) return null

  const firstWt = wtSorted[0]
  const lastWt = wtSorted[wtSorted.length - 1]
  const spanDays =
    (parseLocalDateStart(lastWt.date).getTime() - parseLocalDateStart(firstWt.date).getTime()) /
    86400000

  if (spanDays < 14) return null

  const firstMs = parseLocalDateStart(firstWt.date).getTime()
  const lastMs = parseLocalDateStart(lastWt.date).getTime()
  const inRangeCals = calSorted.filter((c) => {
    const ms = parseLocalDateStart(c.date).getTime()
    return ms >= firstMs && ms <= lastMs
  })

  if (inRangeCals.length < 5) return null

  const avgIntake = Math.round(
    inRangeCals.reduce((acc, c) => acc + c.calories, 0) / inRangeCals.length
  )

  // Average earliest & latest 2 weigh-ins when available to reduce water noise
  const startAvgKg =
    wtSorted.length >= 4 ? (wtSorted[0].weightKg + wtSorted[1].weightKg) / 2 : firstWt.weightKg
  const endAvgKg =
    wtSorted.length >= 4
      ? (wtSorted[wtSorted.length - 1].weightKg + wtSorted[wtSorted.length - 2].weightKg) / 2
      : lastWt.weightKg

  const weightDeltaKg = endAvgKg - startAvgKg
  const dailyEnergyDelta = (weightDeltaKg * 7700) / spanDays
  const rawMaintenance = Math.round((avgIntake - dailyEnergyDelta) / 25) * 25

  if (rawMaintenance < 1200 || rawMaintenance > 6000) return null

  const weeklyWeightDeltaKg = Math.round((weightDeltaKg / spanDays) * 7 * 100) / 100
  return { calories: rawMaintenance, avgIntake, weeklyWeightDeltaKg }
}

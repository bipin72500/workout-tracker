import { calculateE1RM } from './math'
import { fromKg } from './units'
import type { UnitPref, WorkoutSession } from '../types/database'

export interface CoachInsight {
  tone: 'positive' | 'calm'
  label: string
  text: string
}

interface SessionSummary {
  logDate: string
  bestWeightKg: number
  bestRepsAtTop: number
  bestE1rmKg: number
}

function roundToHalf(value: number): number {
  return Math.round(value * 2) / 2
}

/**
 * 100% local mini-AI coach (zero external API calls).
 * Analyzes the signed-in user's history for an exercise and returns 1–2 concise, calm insights.
 */
export function getCoachInsights(
  sessions: WorkoutSession[],
  exerciseName: string,
  unit: UnitPref
): CoachInsight[] {
  const target = exerciseName.trim().toLowerCase()
  if (!target) return []

  const sorted = [...sessions].sort(
    (a, b) => a.log_date.localeCompare(b.log_date) || a.created_at.localeCompare(b.created_at)
  )

  const history: SessionSummary[] = []
  for (const s of sorted) {
    const sets = (s.sets ?? []).filter(
      (st) => st.exercise_name.trim().toLowerCase() === target && (st.weight > 0 || st.reps > 0)
    )
    if (sets.length === 0) continue

    let bestWeightKg = 0
    let bestE1rmKg = 0
    let bestRepsAtTop = 0

    for (const st of sets) {
      if (st.weight > bestWeightKg) {
        bestWeightKg = st.weight
        bestRepsAtTop = st.reps
      } else if (st.weight === bestWeightKg && st.reps > bestRepsAtTop) {
        bestRepsAtTop = st.reps
      }
      const e1 = calculateE1RM(st.weight, st.reps)
      if (e1 > bestE1rmKg) bestE1rmKg = e1
    }

    history.push({
      logDate: s.log_date,
      bestWeightKg,
      bestRepsAtTop,
      bestE1rmKg,
    })
  }

  if (history.length === 0) return []

  if (history.length === 1) {
    return [
      {
        tone: 'calm',
        label: 'Baseline',
        text: 'Log one more session for this lift to unlock progression cues.',
      },
    ]
  }

  const insights: CoachInsight[] = []
  const latest = history[history.length - 1]
  const prev = history[history.length - 2]
  const allTimeBestE1rm = Math.max(...history.map((h) => h.bestE1rmKg))
  const stepDisplay = unit === 'lbs' ? 5 : 2.5

  // 1) Primary readiness / trend insight
  const recentWindow = history.slice(-3)
  const oldestRecent = recentWindow[0]
  const deltaRecentDisplay = Math.round(fromKg(latest.bestE1rmKg - oldestRecent.bestE1rmKg, unit) * 10) / 10
  const maxRecent = Math.max(...recentWindow.map((h) => h.bestE1rmKg))
  const minRecent = Math.min(...recentWindow.map((h) => h.bestE1rmKg))
  const flatRatio = maxRecent > 0 ? (maxRecent - minRecent) / maxRecent : 0

  if (latest.bestWeightKg > 0 && latest.bestRepsAtTop >= 10 && latest.bestE1rmKg >= prev.bestE1rmKg) {
    const nextWeight = roundToHalf(fromKg(latest.bestWeightKg, unit) + stepDisplay)
    insights.push({
      tone: 'positive',
      label: 'Ready to progress',
      text: `+${stepDisplay} ${unit} next session (try ${nextWeight} ${unit} for clean reps).`,
    })
  } else if (deltaRecentDisplay >= (unit === 'lbs' ? 2 : 1)) {
    insights.push({
      tone: 'positive',
      label: 'Momentum',
      text: `Up +${deltaRecentDisplay} ${unit} estimated 1RM over your last ${recentWindow.length} sessions.`,
    })
  } else if (recentWindow.length >= 3 && latest.bestE1rmKg < prev.bestE1rmKg && prev.bestE1rmKg < oldestRecent.bestE1rmKg) {
    insights.push({
      tone: 'calm',
      label: 'Recovery cue',
      text: 'Lighter stretch lately — extra sleep or a slightly lighter session is totally fine.',
    })
  } else if (recentWindow.length >= 3 && flatRatio <= 0.025) {
    insights.push({
      tone: 'calm',
      label: 'Steady hold',
      text: 'Holding a solid baseline — aim for +1 rep on your top set when ready.',
    })
  } else if (latest.bestE1rmKg < prev.bestE1rmKg) {
    insights.push({
      tone: 'calm',
      label: 'Recovery cue',
      text: 'Slightly lighter than last time — no rush, your baseline is safe.',
    })
  } else {
    insights.push({
      tone: 'calm',
      label: 'Steady',
      text: 'Consistent work — keep matching or nudging reps up by 1 when it feels crisp.',
    })
  }

  // 2) Secondary concise cue (max 2 insights total)
  const gapKg = allTimeBestE1rm - latest.bestE1rmKg
  const gapRatio = allTimeBestE1rm > 0 ? gapKg / allTimeBestE1rm : 0
  if (allTimeBestE1rm > 0 && gapKg === 0 && latest.bestE1rmKg > prev.bestE1rmKg) {
    insights.push({
      tone: 'positive',
      label: 'New best',
      text: `All-time high e1RM (${Math.round(fromKg(allTimeBestE1rm, unit) * 10) / 10} ${unit}).`,
    })
  } else if (allTimeBestE1rm > 0 && gapKg > 0 && gapRatio <= 0.03) {
    const gapDisplay = Math.round(fromKg(gapKg, unit) * 10) / 10
    insights.push({
      tone: 'calm',
      label: 'Near PR',
      text: `Within ${gapDisplay} ${unit} of your all-time estimated 1RM.`,
    })
  } else if (history.length >= 4) {
    insights.push({
      tone: 'calm',
      label: 'Consistency',
      text: `${history.length} sessions logged — steady repetition drives long-term gains.`,
    })
  }

  return insights.slice(0, 2)
}

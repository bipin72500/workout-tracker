import { memo, useMemo } from 'react'
import { buildExerciseWeekComparison } from '../lib/weeklyAnalytics'
import type { UnitPref, WorkoutSession } from '../types/database'

interface WeekComparisonViewProps {
  sessions: WorkoutSession[]
  exerciseName: string
  unit: UnitPref
  blockStartDate?: string | null
}

/**
 * Strictly read-only Week 1 vs Week 2 vs Week 3 comparison strip.
 * Never auto-fills or mutates today's blank entry boxes.
 */
export const WeekComparisonView = memo(function WeekComparisonView({
  sessions,
  exerciseName,
  unit,
  blockStartDate,
}: WeekComparisonViewProps) {
  const weeks = useMemo(
    () => buildExerciseWeekComparison(sessions, exerciseName, unit, blockStartDate),
    [sessions, exerciseName, unit, blockStartDate]
  )

  if (weeks.length === 0) {
    return (
      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
        No weekly comparison data yet. Once logged, Week 1, Week 2, Week 3 will appear side-by-side here.
      </p>
    )
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
          Week-by-Week (Read-only)
        </span>
        <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
          {weeks.length} {weeks.length === 1 ? 'week' : 'weeks'}
        </span>
      </div>

      <div className="scroll-x-contain flex gap-2.5 overflow-x-auto pb-1">
        {weeks.map((wk, idx) => {
          const prev = idx > 0 ? weeks[idx - 1] : null
          const e1rmDelta =
            prev && prev.bestE1rmDisplay > 0
              ? Math.round((wk.bestE1rmDisplay - prev.bestE1rmDisplay) * 10) / 10
              : null

          return (
            <div
              key={wk.week}
              className="min-w-[148px] shrink-0 rounded-xl border p-3"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-semibold">{wk.label}</span>
                <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  {wk.dateLabel}
                </span>
              </div>

              <div className="tabular-nums mt-1.5 text-sm font-semibold">
                {wk.bestWeightDisplay} {unit} × {wk.bestReps}
              </div>

              <div className="tabular-nums mt-0.5 flex items-center gap-1.5 text-[11px]">
                <span style={{ color: 'var(--text-muted)' }}>
                  e1RM {wk.bestE1rmDisplay}
                </span>
                {e1rmDelta !== null && e1rmDelta > 0 && (
                  <span style={{ color: 'var(--accent-emerald-text)' }}>
                    +{e1rmDelta}
                  </span>
                )}
              </div>

              <div className="tabular-nums mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Vol {wk.totalVolumeDisplay.toLocaleString()} {unit} · {wk.workingSetsCount}s
              </div>

              {wk.setsSummary.length > 0 && (
                <div
                  className="tabular-nums mt-2 border-t pt-1.5 text-[10px] leading-relaxed"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                >
                  {wk.setsSummary.slice(0, 4).join('  ·  ')}
                  {wk.setsSummary.length > 4 ? ` +${wk.setsSummary.length - 4}` : ''}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
})

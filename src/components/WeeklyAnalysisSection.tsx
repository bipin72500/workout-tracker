import { memo, useMemo, useState } from 'react'
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Activity, HeartPulse, TrendingUp } from 'lucide-react'
import { useTheme } from '../contexts/ThemeContext'
import { buildWeeklyAnalysis } from '../lib/weeklyAnalytics'
import type {
  BodyweightLog,
  RecoveryLog,
  UnitPref,
  WeeklyTimeframe,
  WorkoutSession,
} from '../types/database'

interface WeeklyAnalysisSectionProps {
  sessions: WorkoutSession[]
  recoveryLogs: RecoveryLog[]
  bodyweightLogs: BodyweightLog[]
  blockStartDate: string | null | undefined
  trainingBlockName: string | null | undefined
  unit: UnitPref
}

const WEEKLY_TIMEFRAMES: WeeklyTimeframe[] = ['4W', '8W', '12W', 'All']

export const WeeklyAnalysisSection = memo(function WeeklyAnalysisSection({
  sessions,
  recoveryLogs,
  bodyweightLogs,
  blockStartDate,
  trainingBlockName,
  unit,
}: WeeklyAnalysisSectionProps) {
  const { theme } = useTheme()
  const [timeframe, setTimeframe] = useState<WeeklyTimeframe>('8W')
  const [exerciseFilter, setExerciseFilter] = useState<string>('')
  const [splitFilter, setSplitFilter] = useState<string>('')

  const exerciseOptions = useMemo(() => {
    const set = new Set<string>()
    for (const s of sessions) {
      for (const ex of s.exercises ?? []) {
        if ((ex.sets ?? []).some((st) => st.completed && st.set_type === 'working')) {
          set.add(ex.exercise_name)
        }
      }
    }
    return [...set].sort((a, b) => a.localeCompare(b))
  }, [sessions])

  const splitOptions = useMemo(() => {
    const set = new Set<string>()
    for (const s of sessions) {
      if (s.routine_name?.trim()) set.add(s.routine_name)
    }
    return [...set].sort((a, b) => a.localeCompare(b))
  }, [sessions])

  const analysis = useMemo(
    () =>
      buildWeeklyAnalysis({
        sessions,
        recoveryLogs,
        bodyweightLogs,
        blockStartDate,
        unit,
        timeframe,
        exerciseFilter,
        splitFilter,
      }),
    [sessions, recoveryLogs, bodyweightLogs, blockStartDate, unit, timeframe, exerciseFilter, splitFilter]
  )

  const chartStyles = useMemo(() => {
    const isDark = theme === 'dark'
    return {
      grid: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(17,17,19,0.07)',
      tick: { fill: isDark ? '#8E8E93' : '#6C6C73', fontSize: 11 },
      emerald: isDark ? '#10B981' : '#059669',
      bar: isDark ? 'rgba(16,185,129,0.22)' : 'rgba(5,150,105,0.20)',
      trend: isDark ? 'rgba(245,245,247,0.52)' : 'rgba(17,17,19,0.42)',
      recovery: isDark ? '#93C5FD' : '#2563EB',
      tooltip: {
        backgroundColor: isDark ? '#17171C' : '#FFFFFF',
        borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(17,17,19,0.12)',
        borderRadius: '12px',
        color: isDark ? '#F5F5F7' : '#111113',
        fontSize: '12px',
        boxShadow: 'none',
      },
    }
  }, [theme])

  const hasRecoveryData = useMemo(
    () => analysis.weeks.some((w) => w.recoveryIndex !== null),
    [analysis.weeks]
  )

  const insightStyle =
    analysis.insight.tone === 'positive'
      ? {
          backgroundColor: 'var(--accent-emerald-soft)',
          borderColor: 'var(--accent-emerald-border)',
          color: 'var(--accent-emerald-text)',
        }
      : {
          backgroundColor: 'var(--accent-calm-soft)',
          borderColor: 'var(--accent-calm-border)',
          color: 'var(--accent-calm-text)',
        }

  return (
    <section className="space-y-4" aria-label="Weekly strength and recovery analysis">
      {/* Section Header + Timeframe Pills */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
            <Activity className="h-4.5 w-4.5" style={{ color: 'var(--accent-emerald)' }} aria-hidden="true" />
            Weekly Analysis
          </h2>
          <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
            {trainingBlockName || 'Block 1'}
            {blockStartDate ? ` · started ${blockStartDate}` : ''}
          </p>
        </div>

        <div
          className="inline-flex rounded-xl border p-1"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          role="group"
          aria-label="Weekly analysis timeframe"
        >
          {WEEKLY_TIMEFRAMES.map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => setTimeframe(tf)}
              aria-pressed={timeframe === tf}
              className="min-h-[36px] rounded-lg px-3 text-xs font-medium transition-colors"
              style={
                timeframe === tf
                  ? { backgroundColor: 'var(--bg-surface-muted)', color: 'var(--text-primary)' }
                  : { color: 'var(--text-muted)' }
              }
            >
              {tf}
            </button>
          ))}
        </div>
      </div>

      {/* Plain-Language Calm Insight Card */}
      <div className="rounded-2xl border px-4 py-3.5" style={insightStyle} role="status">
        <p className="text-xs font-semibold uppercase tracking-wider opacity-85">
          {analysis.insight.title}
        </p>
        <p className="mt-1 text-sm leading-relaxed" style={{ color: 'var(--text-primary)' }}>
          {analysis.insight.message}
        </p>
      </div>

      {/* Weekly KPI strip */}
      <div className="grid grid-cols-3 gap-3">
        <div className="surface-card p-3.5">
          <span className="text-[11px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Strength Score
          </span>
          <div className="tabular-nums mt-1 text-lg font-semibold sm:text-xl">
            {analysis.latestWeek && analysis.latestWeek.strengthScore > 0
              ? `${analysis.latestWeek.strengthScore} ${unit}`
              : '—'}
          </div>
          {analysis.latestStrengthWowPct !== null && (
            <span
              className="tabular-nums text-[11px] font-medium"
              style={{
                color:
                  analysis.latestStrengthWowPct > 0
                    ? 'var(--accent-emerald-text)'
                    : 'var(--text-muted)',
              }}
            >
              {analysis.latestStrengthWowPct > 0 ? '+' : ''}
              {analysis.latestStrengthWowPct}% WoW
            </span>
          )}
        </div>

        <div className="surface-card p-3.5">
          <span className="text-[11px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Weekly Vol
          </span>
          <div className="tabular-nums mt-1 text-lg font-semibold sm:text-xl">
            {analysis.latestWeek
              ? `${analysis.latestWeek.volume.toLocaleString()} ${unit}`
              : '—'}
          </div>
          <span className="tabular-nums text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {analysis.latestWeek ? `Week ${analysis.latestWeek.week}` : 'No data yet'}
          </span>
        </div>

        <div className="surface-card p-3.5">
          <span className="text-[11px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Recovery
          </span>
          <div className="tabular-nums mt-1 text-lg font-semibold sm:text-xl">
            {analysis.avgRecoveryIndex !== null ? `${analysis.avgRecoveryIndex}%` : '—'}
          </div>
          <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {analysis.avgRecoveryIndex !== null ? 'avg check-in' : 'optional'}
          </span>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <select
          value={exerciseFilter}
          onChange={(e) => setExerciseFilter(e.target.value)}
          aria-label="Filter weekly chart by exercise"
          className="min-h-[42px] flex-1 rounded-xl border px-3 text-xs font-medium"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          <option value="">All Exercises (avg best e1RM)</option>
          {exerciseOptions.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>

        <select
          value={splitFilter}
          onChange={(e) => setSplitFilter(e.target.value)}
          aria-label="Filter weekly chart by split day"
          className="min-h-[42px] flex-1 rounded-xl border px-3 text-xs font-medium"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          <option value="">All Split Days</option>
          {splitOptions.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </div>

      {/* Chart 1: Week-by-Week Strength & Volume */}
      <div className="surface-card cv-card pan-y-card p-4 sm:p-5">
        <div className="mb-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <TrendingUp className="h-4 w-4" style={{ color: 'var(--accent-emerald)' }} aria-hidden="true" />
            Week-by-Week Strength &amp; Volume
          </h3>
          <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
            Weekly tonnage bars overlaid with best e1RM &amp; 3-week moving average.
          </p>
        </div>

        <div className="h-60 w-full" role="img" aria-label="Composed chart of weekly volume bars and e1RM strength trendline">
          {analysis.weeks.length === 0 ? (
            <div className="flex h-full items-center justify-center rounded-xl border border-dashed px-4 text-center text-xs" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
              Log a workout to populate week-by-week strength and tonnage trends.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={analysis.weeks} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartStyles.grid} vertical={false} />
                <XAxis dataKey="label" tick={chartStyles.tick} stroke={chartStyles.grid} />
                <YAxis yAxisId="vol" orientation="right" tick={chartStyles.tick} stroke={chartStyles.grid} />
                <YAxis yAxisId="str" tick={chartStyles.tick} stroke={chartStyles.grid} domain={['auto', 'auto']} />
                <Tooltip
                  contentStyle={chartStyles.tooltip}
                  formatter={(value, name) => {
                    if (name === 'volume') return [`${Number(value).toLocaleString()} ${unit}`, 'Volume']
                    if (name === 'strengthTrend') return [`${value} ${unit}`, '3-Wk Avg e1RM']
                    return [`${value} ${unit}`, 'Best e1RM']
                  }}
                />
                <Bar
                  yAxisId="vol"
                  dataKey="volume"
                  fill={chartStyles.bar}
                  radius={[6, 6, 0, 0]}
                  maxBarSize={36}
                  isAnimationActive={false}
                />
                <Line
                  yAxisId="str"
                  type="monotone"
                  dataKey="strengthTrend"
                  stroke={chartStyles.trend}
                  strokeWidth={1.75}
                  strokeDasharray="4 4"
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  yAxisId="str"
                  type="monotone"
                  dataKey="strengthScore"
                  stroke={chartStyles.emerald}
                  strokeWidth={2.25}
                  dot={{ r: 3.5, fill: chartStyles.emerald, strokeWidth: 0 }}
                  activeDot={{ r: 5.5, fill: chartStyles.emerald }}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Chart 2: Recovery vs. Strength Overlay */}
      <div className="surface-card cv-card pan-y-card p-4 sm:p-5">
        <div className="mb-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <HeartPulse className="h-4 w-4" style={{ color: chartStyles.recovery }} aria-hidden="true" />
            Recovery vs. Strength Overlay
          </h3>
          <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
            See how optional sleep, energy &amp; soreness align with weekly strength shifts.
          </p>
        </div>

        <div className="h-56 w-full" role="img" aria-label="Overlay chart comparing Recovery Index percentage with weekly Strength Score">
          {!hasRecoveryData ? (
            <div className="flex h-full items-center justify-center rounded-xl border border-dashed px-4 text-center text-xs" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
              Log an optional Recovery Check-in on the Workout tab to overlay sleep &amp; readiness with strength.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={analysis.weeks} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartStyles.grid} vertical={false} />
                <XAxis dataKey="label" tick={chartStyles.tick} stroke={chartStyles.grid} />
                <YAxis yAxisId="rec" orientation="right" domain={[0, 100]} tick={chartStyles.tick} stroke={chartStyles.grid} />
                <YAxis yAxisId="str" tick={chartStyles.tick} stroke={chartStyles.grid} domain={['auto', 'auto']} />
                <Tooltip
                  contentStyle={chartStyles.tooltip}
                  formatter={(value, name) => {
                    if (name === 'recoveryIndex') return [`${value}%`, 'Recovery Index']
                    return [`${value} ${unit}`, 'Strength Score (e1RM)']
                  }}
                />
                <Line
                  yAxisId="rec"
                  type="monotone"
                  dataKey="recoveryIndex"
                  stroke={chartStyles.recovery}
                  strokeWidth={2}
                  connectNulls
                  dot={{ r: 3.5, fill: chartStyles.recovery, strokeWidth: 0 }}
                  isAnimationActive={false}
                />
                <Line
                  yAxisId="str"
                  type="monotone"
                  dataKey="strengthScore"
                  stroke={chartStyles.emerald}
                  strokeWidth={2.25}
                  connectNulls
                  dot={{ r: 3.5, fill: chartStyles.emerald, strokeWidth: 0 }}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Per Split Day Tonnage Summary */}
      {analysis.splitDayVolume.length > 0 && (
        <div className="surface-card cv-card pan-y-card p-4 sm:p-5">
          <h3 className="text-sm font-semibold">Volume by Split Day ({timeframe})</h3>
          <div className="mt-3 divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {analysis.splitDayVolume.map((row) => (
              <div
                key={row.splitDay}
                className="flex items-center justify-between gap-3 py-2.5 text-sm"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div className="min-w-0">
                  <span className="font-medium">{row.splitDay}</span>
                  <span className="ml-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                    {row.sessions} {row.sessions === 1 ? 'session' : 'sessions'}
                  </span>
                </div>
                <span className="tabular-nums font-medium" style={{ color: 'var(--text-secondary)' }}>
                  {row.volume.toLocaleString()} {unit}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  )
})

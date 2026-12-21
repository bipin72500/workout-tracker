import { memo, useMemo, useState } from 'react'
import {
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { ErrorBoundary } from '../components/ErrorBoundary'
import { useTheme } from '../contexts/ThemeContext'
import { buildExerciseProgression, getAllLoggedExerciseNames } from '../lib/math'
import { getCoachInsights } from '../lib/smartCoach'
import type { ChartMetric, Timeframe, UnitPref, WorkoutSession } from '../types/database'

interface ProgressPageProps {
  sessions: WorkoutSession[]
  unit: UnitPref
}

const TIMEFRAMES: Timeframe[] = ['1M', '3M', '6M', 'All']
const METRICS: Array<{ id: ChartMetric; label: string }> = [
  { id: 'e1rm', label: 'e1RM' },
  { id: 'weight', label: 'Weight' },
  { id: 'reps', label: 'Reps' },
]

export const ProgressPage = memo(function ProgressPage({ sessions, unit }: ProgressPageProps) {
  const { theme } = useTheme()
  const [timeframe, setTimeframe] = useState<Timeframe>('3M')
  const [metric, setMetric] = useState<ChartMetric>('e1rm')
  const [selectedExercise, setSelectedExercise] = useState('')

  const exerciseNames = useMemo(() => getAllLoggedExerciseNames(sessions), [sessions])
  const activeExercise =
    selectedExercise && exerciseNames.includes(selectedExercise)
      ? selectedExercise
      : exerciseNames[0] ?? ''

  const data = useMemo(
    () =>
      activeExercise
        ? buildExerciseProgression(sessions, activeExercise, timeframe, unit)
        : null,
    [sessions, activeExercise, timeframe, unit]
  )

  const insights = useMemo(
    () => (activeExercise ? getCoachInsights(sessions, activeExercise, unit) : []),
    [sessions, activeExercise, unit]
  )

  const chartStyle = useMemo(() => {
    const isDark = theme === 'dark'
    return {
      grid: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(17,17,19,0.07)',
      tick: { fill: isDark ? '#8E8E93' : '#6C6C73', fontSize: 11 },
      emerald: isDark ? '#10B981' : '#059669',
      trend: isDark ? 'rgba(245,245,247,0.45)' : 'rgba(17,17,19,0.38)',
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

  const valueKey = metric === 'e1rm' ? 'e1rm' : metric === 'weight' ? 'weight' : 'reps'
  const trendKey = metric === 'e1rm' ? 'e1rmTrend' : metric === 'weight' ? 'weightTrend' : 'repsTrend'
  const unitSuffix = metric === 'reps' ? 'reps' : unit

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Progress</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
            Track Weight, Reps, and estimated 1RM with a smooth trendline.
          </p>
        </div>

        <div
          className="inline-flex rounded-xl border p-1"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          role="group"
          aria-label="Timeframe"
        >
          {TIMEFRAMES.map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => setTimeframe(tf)}
              aria-pressed={timeframe === tf}
              className="min-h-[40px] rounded-lg px-3.5 text-xs font-medium transition active:scale-[0.98]"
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
      </header>

      {/* Exercise Picker + Metric Toggle */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <select
          value={activeExercise}
          onChange={(e) => setSelectedExercise(e.target.value)}
          disabled={exerciseNames.length === 0}
          aria-label="Select exercise"
          className="min-h-[44px] flex-1 rounded-xl border px-3.5 text-sm font-medium"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          {exerciseNames.length === 0 ? (
            <option value="">No logged exercises yet</option>
          ) : (
            exerciseNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))
          )}
        </select>

        <div
          className="grid grid-cols-3 rounded-xl border p-1 sm:w-auto"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          role="group"
          aria-label="Metric"
        >
          {METRICS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMetric(m.id)}
              aria-pressed={metric === m.id}
              className="min-h-[40px] rounded-lg px-3 text-xs font-medium transition active:scale-[0.98]"
              style={
                metric === m.id
                  ? { backgroundColor: 'var(--bg-surface-muted)', color: 'var(--text-primary)' }
                  : { color: 'var(--text-muted)' }
              }
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Quiet KPI Strip */}
      {data && data.points.length > 0 && (
        <>
          <div className="grid grid-cols-3 gap-2.5">
            <div className="surface-card p-3.5">
              <span className="block text-[10px] font-medium uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Best {unit === 'kg' ? 'kg' : 'lbs'}
              </span>
              <span className="tabular-nums mt-1 block text-lg font-semibold">
                {data.bestWeight} {unit}
              </span>
            </div>
            <div className="surface-card p-3.5">
              <span className="block text-[10px] font-medium uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Best e1RM
              </span>
              <span className="tabular-nums mt-1 block text-lg font-semibold" style={{ color: 'var(--accent-emerald-text)' }}>
                {data.bestE1rm} {unit}
              </span>
            </div>
            <div className="surface-card p-3.5">
              <span className="block text-[10px] font-medium uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Latest
              </span>
              <span className="tabular-nums mt-1 block text-lg font-semibold">
                {data.latestWeight} × {data.latestReps}
              </span>
            </div>
          </div>

          {/* Local mini-AI: 1–2 concise, calm insights */}
          {insights.length > 0 && (
            <div className="space-y-2" aria-label="Local training insights">
              {insights.map((ins, i) => (
                <div
                  key={`${ins.label}_${i}`}
                  className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 rounded-2xl border px-4 py-3 text-xs leading-relaxed"
                  style={
                    ins.tone === 'positive'
                      ? {
                          backgroundColor: 'var(--accent-emerald-soft)',
                          borderColor: 'var(--accent-emerald-border)',
                          color: 'var(--accent-emerald-text)',
                        }
                      : {
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-secondary)',
                        }
                  }
                >
                  <span className="font-semibold">{ins.label}</span>
                  <span className="tabular-nums">{ins.text}</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Minimal Recharts Progression Chart */}
      <ErrorBoundary compact label="Progression Chart">
        <section className="surface-card min-w-0 p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="truncate text-sm font-semibold">
              {activeExercise || 'Weekly Progression'}
            </h2>
            <span className="shrink-0 text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Solid = actual · Dashed = trend
            </span>
          </div>

          <div className="h-[240px] w-full min-w-0" role="img" aria-label={`Progression chart for ${activeExercise}`}>
            {!data || data.points.length === 0 ? (
              <div
                className="flex h-full items-center justify-center rounded-xl border border-dashed px-4 text-center text-xs"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
              >
                Log a workout to see your weekly progression trendline.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <ComposedChart data={data.points} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chartStyle.grid} vertical={false} />
                  <XAxis dataKey="label" tick={chartStyle.tick} stroke={chartStyle.grid} />
                  <YAxis tick={chartStyle.tick} stroke={chartStyle.grid} domain={['auto', 'auto']} />
                  <Tooltip
                    contentStyle={chartStyle.tooltip}
                    formatter={(val, name) => {
                      const label = name === trendKey ? 'Smooth Trend' : metric === 'e1rm' ? 'Est. 1RM' : metric === 'weight' ? 'Weight' : 'Reps'
                      return [`${val} ${unitSuffix}`, label]
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey={trendKey}
                    stroke={chartStyle.trend}
                    strokeWidth={1.75}
                    strokeDasharray="4 4"
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey={valueKey}
                    stroke={chartStyle.emerald}
                    strokeWidth={2.4}
                    dot={{ r: 3.5, fill: chartStyle.emerald, strokeWidth: 0 }}
                    activeDot={{ r: 5.5, fill: chartStyle.emerald }}
                    isAnimationActive={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>
      </ErrorBoundary>
    </div>
  )
})

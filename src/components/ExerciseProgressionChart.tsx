import { memo, useMemo, useState } from 'react'
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useTheme } from '../contexts/ThemeContext'
import { buildExerciseChartPoints } from '../lib/progression'
import type { Timeframe, UnitPref, WorkoutSession } from '../types/database'

export type ChartMetric = 'e1rm' | 'weight' | 'reps'

interface ExerciseProgressionChartProps {
  sessions: WorkoutSession[]
  exerciseName: string
  unit: UnitPref
  compact?: boolean
  defaultMetric?: ChartMetric
  defaultTimeframe?: Timeframe
  hideTimeframe?: boolean
  externalTimeframe?: Timeframe
}

const TIMEFRAMES: Timeframe[] = ['1M', '3M', '6M', 'All']

function getCutoffMs(tf: Timeframe): number {
  const now = Date.now()
  if (tf === '1M') return now - 31 * 86400 * 1000
  if (tf === '3M') return now - 92 * 86400 * 1000
  if (tf === '6M') return now - 183 * 86400 * 1000
  return 0
}

export const ExerciseProgressionChart = memo(function ExerciseProgressionChart({
  sessions,
  exerciseName,
  unit,
  compact = false,
  defaultMetric = 'e1rm',
  defaultTimeframe = '3M',
  hideTimeframe = false,
  externalTimeframe,
}: ExerciseProgressionChartProps) {
  const { theme } = useTheme()
  const [metric, setMetric] = useState<ChartMetric>(defaultMetric)
  const [localTimeframe, setLocalTimeframe] = useState<Timeframe>(defaultTimeframe)
  const timeframe = externalTimeframe ?? localTimeframe

  const points = useMemo(() => {
    if (!exerciseName) return []
    return buildExerciseChartPoints(sessions, exerciseName, unit, getCutoffMs(timeframe))
  }, [sessions, exerciseName, unit, timeframe])

  const trendKey =
    metric === 'e1rm' ? 'e1rmTrend' : metric === 'weight' ? 'weightTrend' : 'repsTrend'

  const chartStyles = useMemo(() => {
    const isDark = theme === 'dark'
    const grid = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(17,17,19,0.07)'
    const axis = isDark ? '#8E8E93' : '#6C6C73'
    const emerald = isDark ? '#10B981' : '#059669'
    const trend = isDark ? 'rgba(245,245,247,0.48)' : 'rgba(17,17,19,0.42)'
    return {
      grid,
      emerald,
      trend,
      tick: { fill: axis, fontSize: 11 },
      tooltip: {
        backgroundColor: isDark ? '#17171C' : '#FFFFFF',
        borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(17,17,19,0.12)',
        borderRadius: '12px',
        color: isDark ? '#F5F5F7' : '#111113',
        fontSize: '12px',
        boxShadow: 'none',
      },
      dot: { r: 3.5, fill: emerald, strokeWidth: 0 },
      activeDot: { r: 5.5, fill: emerald, strokeWidth: 0 },
    }
  }, [theme])

  const unitSuffix = metric === 'reps' ? ' reps' : ` ${unit}`
  const metricLabel =
    metric === 'e1rm' ? 'Est. 1RM' : metric === 'weight' ? 'Weight' : 'Reps'

  // Subtle summary delta across visible window
  const deltaSummary = useMemo(() => {
    if (points.length < 2) return null
    const first = Number(points[0][metric])
    const last = Number(points[points.length - 1][metric])
    const diff = Math.round((last - first) * 10) / 10
    if (diff > 0) return { text: `+${diff}${unitSuffix} (${timeframe})`, positive: true }
    if (diff === 0) return { text: `Steady (${timeframe})`, positive: false }
    return { text: `${diff}${unitSuffix} · recovery pace`, positive: false }
  }, [points, metric, unitSuffix, timeframe])

  return (
    <div className="space-y-3">
      {/* Minimal controls row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="inline-flex rounded-xl border p-0.5"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-input)' }}
          role="group"
          aria-label="Chart metric"
        >
          {(
            [
              ['weight', 'Weight'],
              ['reps', 'Reps'],
              ['e1rm', 'e1RM'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setMetric(key)}
              aria-pressed={metric === key}
              className="min-h-[34px] rounded-lg px-2.5 text-xs font-medium transition-colors"
              style={
                metric === key
                  ? { backgroundColor: 'var(--bg-surface-elevated)', color: 'var(--text-primary)' }
                  : { color: 'var(--text-muted)' }
              }
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {deltaSummary && !compact && (
            <span
              className="tabular-nums text-xs font-medium"
              style={{
                color: deltaSummary.positive
                  ? 'var(--accent-emerald-text)'
                  : 'var(--text-muted)',
              }}
            >
              {deltaSummary.text}
            </span>
          )}

          {!hideTimeframe && (
            <div
              className="inline-flex rounded-xl border p-0.5"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-input)' }}
              role="group"
              aria-label="Chart timeframe"
            >
              {TIMEFRAMES.map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => setLocalTimeframe(tf)}
                  aria-pressed={timeframe === tf}
                  className="min-h-[34px] rounded-lg px-2 text-xs font-medium transition-colors"
                  style={
                    timeframe === tf
                      ? { backgroundColor: 'var(--bg-surface-elevated)', color: 'var(--text-primary)' }
                      : { color: 'var(--text-muted)' }
                  }
                >
                  {tf}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Chart */}
      <div
        className={compact ? 'h-44 w-full' : 'h-60 w-full'}
        role="img"
        aria-label={`${metricLabel} progression chart with moving average for ${exerciseName}`}
      >
        {points.length === 0 ? (
          <div
            className="flex h-full items-center justify-center rounded-xl border border-dashed px-4 text-center text-xs"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
          >
            Log a session to start plotting {exerciseName}.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={points} margin={{ top: 8, right: 10, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={chartStyles.grid} vertical={false} />
              <XAxis dataKey="date" tick={chartStyles.tick} stroke={chartStyles.grid} />
              <YAxis tick={chartStyles.tick} stroke={chartStyles.grid} domain={['auto', 'auto']} />
              <Tooltip
                contentStyle={chartStyles.tooltip}
                formatter={(value, name) => [
                  `${value}${unitSuffix}`,
                  name === trendKey ? 'Moving Avg' : metricLabel,
                ]}
              />
              {/* Smooth moving-average trendline */}
              {points.length >= 2 && (
                <Line
                  type="monotone"
                  dataKey={trendKey}
                  stroke={chartStyles.trend}
                  strokeWidth={1.75}
                  strokeDasharray="4 4"
                  dot={false}
                  activeDot={false}
                  isAnimationActive={false}
                />
              )}
              {/* Actual logged series */}
              <Line
                type="monotone"
                dataKey={metric}
                stroke={chartStyles.emerald}
                strokeWidth={2.25}
                dot={chartStyles.dot}
                activeDot={chartStyles.activeDot}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Subtle legend */}
      {points.length >= 2 && (
        <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--text-muted)' }}>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-3 rounded-full" style={{ backgroundColor: chartStyles.emerald }} />
              {metricLabel}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0 w-3 border-t border-dashed" style={{ borderColor: chartStyles.trend }} />
              3-session avg
            </span>
          </div>
          {metric === 'e1rm' && <span>Epley ≤10 · Brzycki &gt;10</span>}
        </div>
      )}
    </div>
  )
})

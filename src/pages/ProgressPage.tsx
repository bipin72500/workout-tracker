import { useMemo, useState, type FormEvent } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Calendar, Flame, Plus, Scale, Trash2, TrendingUp } from 'lucide-react'
import { useTheme } from '../contexts/ThemeContext'
import { useToast } from '../contexts/ToastContext'
import { calculateE1RM } from '../lib/progression'
import { formatShortDate, formatVolume, formatWeight, fromKg, toKg, toLocalDateKey } from '../lib/units'
import {
  MUSCLE_GROUPS,
  type BodyweightLog,
  type Timeframe,
  type UnitPref,
  type WorkoutSession,
} from '../types/database'

interface ProgressPageProps {
  sessions: WorkoutSession[]
  bodyweightLogs: BodyweightLog[]
  unit: UnitPref
  onAddBodyweight: (input: { logged_date: string; weight_kg: number; notes?: string }) => Promise<void>
  onDeleteBodyweight: (id: string) => Promise<void>
}

const TIMEFRAMES: Timeframe[] = ['1M', '3M', '6M', 'All']

function getCutoffTimestamp(tf: Timeframe): number {
  const now = Date.now()
  if (tf === '1M') return now - 31 * 86400 * 1000
  if (tf === '3M') return now - 92 * 86400 * 1000
  if (tf === '6M') return now - 183 * 86400 * 1000
  return 0
}

function getWeekStartKey(iso: string): string {
  const d = new Date(iso)
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? -6 : 1)
  const monday = new Date(d.setDate(diff))
  monday.setHours(0, 0, 0, 0)
  return toLocalDateKey(monday)
}

export function ProgressPage({
  sessions,
  bodyweightLogs,
  unit,
  onAddBodyweight,
  onDeleteBodyweight,
}: ProgressPageProps) {
  const { theme } = useTheme()
  const { showToast } = useToast()

  const [timeframe, setTimeframe] = useState<Timeframe>('3M')
  const [metric, setMetric] = useState<'e1rm' | 'weight' | 'volume'>('e1rm')

  // Bodyweight form
  const [bwDate, setBwDate] = useState(() => toLocalDateKey(new Date()))
  const [bwValue, setBwValue] = useState('')
  const [bwNotes, setBwNotes] = useState('')
  const [savingBw, setSavingBw] = useState(false)

  const filteredSessions = useMemo(() => {
    const cutoff = getCutoffTimestamp(timeframe)
    return sessions
      .filter((s) => new Date(s.started_at).getTime() >= cutoff)
      .sort((a, b) => new Date(a.started_at).getTime() - new Date(b.started_at).getTime())
  }, [sessions, timeframe])

  // Exercise names logged in sessions
  const loggedExerciseNames = useMemo(() => {
    const names = new Set<string>()
    for (const s of sessions) {
      for (const ex of s.exercises ?? []) {
        if ((ex.sets ?? []).some((st) => st.completed && st.set_type === 'working')) {
          names.add(ex.exercise_name)
        }
      }
    }
    return [...names].sort((a, b) => a.localeCompare(b))
  }, [sessions])

  const [selectedExercise, setSelectedExercise] = useState<string>('')
  const activeExercise =
    selectedExercise && loggedExerciseNames.includes(selectedExercise)
      ? selectedExercise
      : loggedExerciseNames[0] ?? ''

  // Exercise Progression Chart data
  const exerciseChartData = useMemo(() => {
    if (!activeExercise) return []
    const points: Array<{
      date: string
      weight: number
      e1rm: number
      volume: number
    }> = []

    for (const s of filteredSessions) {
      const ex = (s.exercises ?? []).find((e) => e.exercise_name === activeExercise)
      if (!ex) continue
      const working = (ex.sets ?? []).filter((st) => st.completed && st.set_type === 'working' && st.reps > 0)
      if (working.length === 0) continue

      let maxWeight = 0
      let maxE1rm = 0
      let totalVol = 0
      for (const st of working) {
        if (st.weight_kg > maxWeight) maxWeight = st.weight_kg
        const e1 = calculateE1RM(st.weight_kg, st.reps)
        if (e1 > maxE1rm) maxE1rm = e1
        totalVol += st.weight_kg * st.reps
      }

      points.push({
        date: formatShortDate(s.started_at),
        weight: Number(fromKg(maxWeight, unit).toFixed(1)),
        e1rm: Number(fromKg(maxE1rm, unit).toFixed(1)),
        volume: Math.round(unit === 'lbs' ? totalVol * 2.20462 : totalVol),
      })
    }
    return points
  }, [activeExercise, filteredSessions, unit])

  // Weekly tonnage bar chart
  const weeklyVolumeData = useMemo(() => {
    const map = new Map<string, { week: string; volume: number; sessions: number }>()
    for (const s of filteredSessions) {
      const key = getWeekStartKey(s.started_at)
      const prev = map.get(key) ?? { week: formatShortDate(key), volume: 0, sessions: 0 }
      const vol = unit === 'lbs' ? s.total_volume_kg * 2.20462 : s.total_volume_kg
      prev.volume = Math.round(prev.volume + vol)
      prev.sessions += 1
      map.set(key, prev)
    }
    return [...map.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, val]) => val)
  }, [filteredSessions, unit])

  // Muscle group weekly working sets (average per week in timeframe, or last 7 days when enough data)
  const muscleDistributionData = useMemo(() => {
    const counts = new Map<string, number>()
    for (const m of MUSCLE_GROUPS) counts.set(m, 0)

    const weekSet = new Set<string>()
    for (const s of filteredSessions) {
      weekSet.add(getWeekStartKey(s.started_at))
      for (const ex of s.exercises ?? []) {
        const wSets = (ex.sets ?? []).filter((st) => st.completed && st.set_type === 'working').length
        counts.set(ex.muscle_group, (counts.get(ex.muscle_group) ?? 0) + wSets)
      }
    }
    const weeks = Math.max(1, weekSet.size)
    return MUSCLE_GROUPS.map((muscle) => ({
      muscle: muscle.replace('Back Thickness', 'Back Thick').replace('Back Width', 'Back Width'),
      fullMuscle: muscle,
      setsPerWeek: Number(((counts.get(muscle) ?? 0) / weeks).toFixed(1)),
      totalSets: counts.get(muscle) ?? 0,
    })).filter((d) => d.totalSets > 0)
  }, [filteredSessions])

  // 8-week consistency heatmap (56 days)
  const heatmapData = useMemo(() => {
    const setsByDate = new Map<string, number>()
    for (const s of sessions) {
      const k = toLocalDateKey(s.started_at)
      setsByDate.set(k, (setsByDate.get(k) ?? 0) + s.completed_sets)
    }
    const days: Array<{ key: string; label: string; sets: number }> = []
    const today = new Date()
    today.setHours(12, 0, 0, 0)
    for (let i = 55; i >= 0; i -= 1) {
      const d = new Date(today.getTime() - i * 86400 * 1000)
      const key = toLocalDateKey(d)
      days.push({
        key,
        label: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        sets: setsByDate.get(key) ?? 0,
      })
    }
    return days
  }, [sessions])

  // Workout streak (consecutive weeks with >= 1 workout or active days)
  const streakWeeks = useMemo(() => {
    const activeWeeks = new Set(sessions.map((s) => getWeekStartKey(s.started_at)))
    let streak = 0
    const d = new Date()
    for (let i = 0; i < 52; i += 1) {
      const key = getWeekStartKey(d.toISOString())
      if (activeWeeks.has(key)) {
        streak += 1
        d.setDate(d.getDate() - 7)
      } else if (i === 0) {
        // allow current week in progress
        d.setDate(d.getDate() - 7)
      } else {
        break
      }
    }
    return streak
  }, [sessions])

  // Bodyweight chart
  const filteredBw = useMemo(() => {
    const cutoff = getCutoffTimestamp(timeframe)
    return bodyweightLogs
      .filter((b) => new Date(b.logged_date).getTime() >= cutoff)
      .sort((a, b) => a.logged_date.localeCompare(b.logged_date))
      .map((b) => ({
        ...b,
        dateLabel: formatShortDate(`${b.logged_date}T12:00:00`),
        displayWeight: Number(fromKg(b.weight_kg, unit).toFixed(1)),
      }))
  }, [bodyweightLogs, timeframe, unit])

  const handleAddBw = async (e: FormEvent) => {
    e.preventDefault()
    const num = parseFloat(bwValue)
    if (!Number.isFinite(num) || num <= 0) {
      showToast('Enter a valid body weight.', 'warning')
      return
    }
    setSavingBw(true)
    try {
      await onAddBodyweight({
        logged_date: bwDate,
        weight_kg: toKg(num, unit),
        notes: bwNotes.trim() || undefined,
      })
      setBwValue('')
      setBwNotes('')
      showToast('Body weight saved to cloud', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save body weight.', 'error')
    } finally {
      setSavingBw(false)
    }
  }

  // Memoized theme-aware chart styling to avoid unnecessary Recharts re-renders
  const chartTheme = useMemo(() => {
    const gridColor = theme === 'dark' ? '#23232A' : '#E2E4E9'
    const axisColor = theme === 'dark' ? '#93939E' : '#5F646F'
    const emeraldColor = theme === 'dark' ? '#10B981' : '#059669'
    const tooltipBg = theme === 'dark' ? '#1A1A20' : '#FFFFFF'
    const tooltipBorder = theme === 'dark' ? '#32323C' : '#CBD0D8'
    const textColor = theme === 'dark' ? '#F4F4F5' : '#09090B'
    return {
      gridColor,
      axisColor,
      emeraldColor,
      tickStyle: { fill: axisColor, fontSize: 11 },
      tooltipStyle: {
        backgroundColor: tooltipBg,
        borderColor: tooltipBorder,
        borderRadius: '12px',
        color: textColor,
        fontSize: '12px',
      },
      dotStyle: { r: 4, fill: emeraldColor, strokeWidth: 0 },
      activeDotStyle: { r: 6, fill: emeraldColor },
    }
  }, [theme])
  const { gridColor, emeraldColor, tickStyle, tooltipStyle, dotStyle, activeDotStyle } = chartTheme
  const [showAllBw, setShowAllBw] = useState(false)

  const totalTonnageInWindow = useMemo(
    () => filteredSessions.reduce((acc, s) => acc + s.total_volume_kg, 0),
    [filteredSessions]
  )
  const latestBw = bodyweightLogs[0] ?? null

  const exerciseChartNode = useMemo(() => {
    if (exerciseChartData.length === 0) {
      return (
        <div className="flex h-full items-center justify-center rounded-xl border border-dashed text-sm" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
          Log a workout (or seed 3 weeks of sample data in Settings) to see strength trends.
        </div>
      )
    }
    return (
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={exerciseChartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
          <XAxis dataKey="date" tick={tickStyle} stroke={gridColor} />
          <YAxis tick={tickStyle} stroke={gridColor} domain={['auto', 'auto']} />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(value) => [`${value} ${unit}`, metric === 'e1rm' ? 'Est. 1RM' : metric === 'weight' ? 'Top Set' : 'Total Volume']}
          />
          <Line
            type="monotone"
            dataKey={metric}
            stroke={emeraldColor}
            strokeWidth={2.5}
            isAnimationActive={false}
            dot={dotStyle}
            activeDot={activeDotStyle}
          />
        </LineChart>
      </ResponsiveContainer>
    )
  }, [exerciseChartData, gridColor, tickStyle, tooltipStyle, unit, metric, emeraldColor, dotStyle, activeDotStyle])

  const weeklyVolumeChartNode = useMemo(() => {
    if (weeklyVolumeData.length === 0) {
      return (
        <div className="flex h-full items-center justify-center rounded-xl border border-dashed text-sm" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
          No sessions in this timeframe.
        </div>
      )
    }
    return (
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={weeklyVolumeData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
          <XAxis dataKey="week" tick={tickStyle} stroke={gridColor} />
          <YAxis tick={tickStyle} stroke={gridColor} />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(value) => [`${Number(value).toLocaleString()} ${unit}`, 'Volume']}
          />
          <Bar
            dataKey="volume"
            fill={emeraldColor}
            radius={[8, 8, 0, 0]}
            maxBarSize={44}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    )
  }, [weeklyVolumeData, gridColor, tickStyle, tooltipStyle, unit, emeraldColor])

  const muscleChartNode = useMemo(() => {
    if (muscleDistributionData.length === 0) {
      return (
        <div className="flex h-full items-center justify-center rounded-xl border border-dashed text-sm" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
          Complete workouts to see muscle group balance.
        </div>
      )
    }
    return (
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={muscleDistributionData}
          layout="vertical"
          margin={{ top: 4, right: 18, left: 12, bottom: 4 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
          <XAxis type="number" tick={tickStyle} stroke={gridColor} />
          <YAxis
            type="category"
            dataKey="muscle"
            width={84}
            tick={tickStyle}
            stroke={gridColor}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(value) => [`${value} sets/wk`, 'Working sets']}
          />
          <Bar
            dataKey="setsPerWeek"
            fill={emeraldColor}
            radius={[0, 8, 8, 0]}
            maxBarSize={22}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    )
  }, [muscleDistributionData, gridColor, tickStyle, tooltipStyle, emeraldColor])

  const bodyweightChartNode = useMemo(() => {
    if (filteredBw.length === 0) {
      return (
        <div className="flex h-full items-center justify-center rounded-xl border border-dashed text-sm" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
          Log your first weigh-in above to track your trend.
        </div>
      )
    }
    return (
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={filteredBw} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id="bwFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={emeraldColor} stopOpacity={0.28} />
              <stop offset="95%" stopColor={emeraldColor} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
          <XAxis dataKey="dateLabel" tick={tickStyle} stroke={gridColor} />
          <YAxis tick={tickStyle} stroke={gridColor} domain={['dataMin - 1', 'dataMax + 1']} />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(value) => [`${value} ${unit}`, 'Body Weight']}
          />
          <Area
            type="monotone"
            dataKey="displayWeight"
            stroke={emeraldColor}
            strokeWidth={2.5}
            fill="url(#bwFill)"
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    )
  }, [filteredBw, gridColor, tickStyle, tooltipStyle, unit, emeraldColor])

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Progress &amp; Analytics</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
            Real-time strength trends, volume balance, consistency, and body weight.
          </p>
        </div>

        {/* Timeframe filter */}
        <div
          className="inline-flex rounded-xl border p-1"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          role="group"
          aria-label="Chart timeframe filter"
        >
          {TIMEFRAMES.map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => setTimeframe(tf)}
              aria-pressed={timeframe === tf}
              className="min-h-[38px] rounded-lg px-3.5 text-xs font-semibold transition-colors"
              style={
                timeframe === tf
                  ? { backgroundColor: 'var(--accent-emerald)', color: '#FFFFFF' }
                  : { color: 'var(--text-secondary)' }
              }
            >
              {tf}
            </button>
          ))}
        </div>
      </header>

      {/* Top KPI row */}
      <section className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
        <div className="surface-card p-3.5 sm:p-4">
          <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--text-muted)' }}>
            <Flame className="h-3.5 w-3.5" style={{ color: 'var(--accent-emerald)' }} aria-hidden="true" />
            <span>Volume ({timeframe})</span>
          </div>
          <div className="tabular-nums mt-1 text-lg font-bold sm:text-2xl">
            {formatVolume(totalTonnageInWindow, unit)}
          </div>
        </div>
        <div className="surface-card p-3.5 sm:p-4">
          <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--text-muted)' }}>
            <Calendar className="h-3.5 w-3.5" style={{ color: 'var(--accent-emerald)' }} aria-hidden="true" />
            <span>Streak</span>
          </div>
          <div className="tabular-nums mt-1 text-lg font-bold sm:text-2xl">
            {streakWeeks} {streakWeeks === 1 ? 'wk' : 'wks'}
          </div>
        </div>
        <div className="surface-card p-3.5 sm:p-4">
          <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--text-muted)' }}>
            <Scale className="h-3.5 w-3.5" style={{ color: 'var(--accent-emerald)' }} aria-hidden="true" />
            <span>Body Wt</span>
          </div>
          <div className="tabular-nums mt-1 text-lg font-bold sm:text-2xl">
            {latestBw ? formatWeight(latestBw.weight_kg, unit, true) : '—'}
          </div>
        </div>
      </section>

      {/* 1. Exercise Progression Chart */}
      <section className="surface-card cv-card pan-y-card p-4 sm:p-5" aria-label="Exercise progression chart">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold">
              <TrendingUp className="h-4.5 w-4.5" style={{ color: 'var(--accent-emerald)' }} aria-hidden="true" />
              Exercise Progression
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Estimated 1RM uses the Epley formula: weight × (1 + reps / 30).
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              value={activeExercise}
              onChange={(e) => setSelectedExercise(e.target.value)}
              aria-label="Select exercise for progression chart"
              disabled={loggedExerciseNames.length === 0}
              className="min-h-[40px] max-w-full rounded-xl border px-3 text-xs font-semibold sm:max-w-[220px]"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              {loggedExerciseNames.length === 0 ? (
                <option value="">No logged exercises</option>
              ) : (
                loggedExerciseNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))
              )}
            </select>

            <div className="inline-flex rounded-xl border p-0.5" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-input)' }}>
              {(
                [
                  ['e1rm', 'e1RM'],
                  ['weight', 'Top Wt'],
                  ['volume', 'Volume'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setMetric(key)}
                  className="min-h-[34px] rounded-lg px-2.5 text-xs font-semibold transition-colors"
                  style={
                    metric === key
                      ? { backgroundColor: 'var(--bg-surface-elevated)', color: 'var(--accent-emerald-text)' }
                      : { color: 'var(--text-muted)' }
                  }
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 h-64 w-full" role="img" aria-label={`Line chart showing ${metric} progression for ${activeExercise}`}>
          {exerciseChartNode}
        </div>
      </section>

      {/* 2. Weekly Volume + Consistency Heatmap */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="surface-card cv-card pan-y-card p-4 sm:p-5" aria-label="Weekly tonnage chart">
          <h2 className="text-base font-bold">Weekly Volume ({unit})</h2>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Total working set tonnage aggregated per week.
          </p>
          <div className="mt-4 h-56 w-full" role="img" aria-label="Bar chart of weekly tonnage volume">
            {weeklyVolumeChartNode}
          </div>
        </section>

        <section className="surface-card cv-card pan-y-card p-4 sm:p-5" aria-label="8-week consistency heatmap">
          <h2 className="text-base font-bold">8-Week Consistency</h2>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Daily completed sets across the last 56 days.
          </p>
          <div className="mt-4 grid grid-cols-7 gap-1.5" role="grid" aria-label="Workout consistency calendar">
            {heatmapData.map((day) => {
              const bg =
                day.sets === 0
                  ? 'var(--bg-surface-muted)'
                  : day.sets < 8
                    ? theme === 'dark'
                      ? 'rgba(16, 185, 129, 0.32)'
                      : 'rgba(5, 150, 105, 0.28)'
                    : day.sets < 15
                      ? theme === 'dark'
                        ? 'rgba(16, 185, 129, 0.62)'
                        : 'rgba(5, 150, 105, 0.62)'
                      : emeraldColor
              return (
                <div
                  key={day.key}
                  role="gridcell"
                  title={`${day.label}: ${day.sets} sets`}
                  aria-label={`${day.label}: ${day.sets} completed sets`}
                  className="aspect-square rounded-md"
                  style={{ backgroundColor: bg }}
                />
              )
            })}
          </div>
          <div className="mt-3 flex items-center justify-end gap-1.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
            <span>Less</span>
            <span className="h-3 w-3 rounded-xs" style={{ backgroundColor: 'var(--bg-surface-muted)' }} />
            <span className="h-3 w-3 rounded-xs" style={{ backgroundColor: theme === 'dark' ? 'rgba(16,185,129,0.32)' : 'rgba(5,150,105,0.28)' }} />
            <span className="h-3 w-3 rounded-xs" style={{ backgroundColor: theme === 'dark' ? 'rgba(16,185,129,0.62)' : 'rgba(5,150,105,0.62)' }} />
            <span className="h-3 w-3 rounded-xs" style={{ backgroundColor: emeraldColor }} />
            <span>More</span>
          </div>
        </section>
      </div>

      {/* 3. Muscle Group Volume Distribution */}
      <section className="surface-card cv-card pan-y-card p-4 sm:p-5" aria-label="Muscle group weekly volume distribution">
        <h2 className="text-base font-bold">Muscle Group Distribution (Sets / Week)</h2>
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          Average weekly working sets per muscle group to track hypertrophy balance and recovery.
        </p>
        <div className="mt-4 h-64 w-full" role="img" aria-label="Horizontal bar chart of weekly working sets per muscle group">
          {muscleChartNode}
        </div>
      </section>

      {/* 4. Body Weight Tracker */}
      <section className="surface-card cv-card pan-y-card p-4 sm:p-5" aria-label="Body weight tracker">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold">
              <Scale className="h-4.5 w-4.5" style={{ color: 'var(--accent-emerald)' }} aria-hidden="true" />
              Body Weight Trend
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Saved securely in your Supabase cloud account.
            </p>
          </div>
        </div>

        {/* Log form */}
        <form onSubmit={handleAddBw} className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-12">
          <input
            type="date"
            value={bwDate}
            onChange={(e) => setBwDate(e.target.value)}
            aria-label="Weigh-in date"
            className="tabular-nums min-h-[44px] rounded-xl border px-3 text-sm sm:col-span-3"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          />
          <input
            type="number"
            inputMode="decimal"
            step="0.1"
            min="20"
            max="400"
            value={bwValue}
            onChange={(e) => setBwValue(e.target.value)}
            placeholder={`Weight (${unit})`}
            aria-label={`Body weight in ${unit}`}
            className="tabular-nums min-h-[44px] rounded-xl border px-3 text-sm sm:col-span-3"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          />
          <input
            type="text"
            value={bwNotes}
            onChange={(e) => setBwNotes(e.target.value)}
            placeholder="Note (optional)"
            aria-label="Body weight note"
            className="min-h-[44px] rounded-xl border px-3 text-sm sm:col-span-4"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          />
          <button
            type="submit"
            disabled={savingBw}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-semibold text-white disabled:opacity-60 sm:col-span-2"
            style={{ backgroundColor: 'var(--accent-emerald)' }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{savingBw ? 'Saving' : 'Log'}</span>
          </button>
        </form>

        <div className="mt-4 h-52 w-full" role="img" aria-label="Area chart of body weight trend">
          {bodyweightChartNode}
        </div>

        {/* Recent weigh-ins (flat inline list — no nested scroll trap) */}
        {bodyweightLogs.length > 0 && (
          <div className="mt-4 space-y-2">
            <div className="divide-y rounded-xl border" style={{ borderColor: 'var(--border-subtle)' }}>
              {(showAllBw ? bodyweightLogs : bodyweightLogs.slice(0, 6)).map((b) => (
                <div key={b.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="min-w-0">
                    <span className="tabular-nums font-medium">{formatShortDate(`${b.logged_date}T12:00:00`)}</span>
                    {b.notes && (
                      <span className="ml-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                        {b.notes}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="tabular-nums font-semibold">{formatWeight(b.weight_kg, unit, true)}</span>
                    <button
                      type="button"
                      onClick={() => onDeleteBodyweight(b.id)}
                      className="btn-touch flex h-8 w-8 items-center justify-center rounded-lg"
                      style={{ color: 'var(--text-muted)' }}
                      aria-label={`Delete weigh-in for ${b.logged_date}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            {bodyweightLogs.length > 6 && (
              <button
                type="button"
                onClick={() => setShowAllBw((prev) => !prev)}
                className="min-h-[40px] w-full rounded-xl border text-xs font-semibold transition-opacity hover:opacity-80"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              >
                {showAllBw ? 'Show fewer' : `Show all ${bodyweightLogs.length} weigh-ins`}
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  )
}

import { memo, useMemo, useState } from 'react'
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  BarChart3,
  Download,
  FileSpreadsheet,
  Moon,
  Scale,
  Sparkles,
  Table2,
  Trash2,
  TrendingUp,
  UtensilsCrossed,
} from 'lucide-react'
import { ErrorBoundary } from '../components/ErrorBoundary'
import { ExerciseProgressionChart } from '../components/ExerciseProgressionChart'
import { WeeklyAnalysisSection } from '../components/WeeklyAnalysisSection'
import { Modal } from '../components/ui/Modal'
import { useTheme } from '../contexts/ThemeContext'
import { useToast } from '../contexts/ToastContext'
import { addDaysToKey, formatShortKey, getCutoffDateKey, getLocalDateKey } from '../lib/dateUtils'
import { exportBackupJson, exportDiaryCsv, exportLogsCsv, type UnifiedDiaryCsvRow } from '../lib/exportUtils'
import { calculateE1RM } from '../lib/progression'
import { formatDurationShort, formatVolume, formatWeight, fromKg, toKg } from '../lib/units'
import {
  computeBmi,
  computeRecoveryIndex,
  computeRollingWeightAverage,
  estimateMaintenanceCalories,
} from '../lib/weeklyAnalytics'
import type {
  BodyMetric,
  BodyweightLog,
  CustomExercise,
  CustomFood,
  DiaryTimeframe,
  DietLog,
  RecoveryLog,
  Routine,
  SetLog,
  SleepLog,
  Timeframe,
  UnitPref,
  WorkoutSession,
} from '../types/database'

interface TrackPageProps {
  sessions: WorkoutSession[]
  routines: Routine[]
  customExercises: CustomExercise[]
  customFoods: CustomFood[]
  dietLogs: DietLog[]
  sleepLogs: SleepLog[]
  recoveryLogs: RecoveryLog[]
  bodyMetrics: BodyMetric[]
  bodyweightLogs: BodyweightLog[]
  profileHeightCm: number | null
  macroTargets: {
    calories?: number | null
    protein_g?: number | null
  }
  blockStartDate: string | null | undefined
  trainingBlockName: string | null | undefined
  unit: UnitPref
  onJumpToDate: (dateKey: string) => void
  onInlineEditSet: (
    sessionId: string,
    setId: string,
    patch: { weight_kg: number; reps: number; rir: number | null }
  ) => Promise<void>
  onDeleteSession: (id: string) => Promise<void>
  onDeleteDietLog: (id: string) => Promise<void>
  onDeleteSleepLog: (id: string) => Promise<void>
  onDeleteBodyMetric: (id: string) => Promise<void>
}

const TIMEFRAMES: DiaryTimeframe[] = ['7D', '1M', '3M', 'All']

export const TrackPage = memo(function TrackPage({
  sessions,
  routines,
  customExercises,
  customFoods,
  dietLogs,
  sleepLogs,
  recoveryLogs,
  bodyMetrics,
  bodyweightLogs,
  profileHeightCm,
  macroTargets,
  blockStartDate,
  trainingBlockName,
  unit,
  onJumpToDate,
  onInlineEditSet,
  onDeleteSession,
  onDeleteDietLog,
  onDeleteSleepLog,
  onDeleteBodyMetric,
}: TrackPageProps) {
  const { theme } = useTheme()
  const { showToast } = useToast()
  const [view, setView] = useState<'graph' | 'normal'>('graph')
  const [timeframe, setTimeframe] = useState<DiaryTimeframe>('1M')
  const [selectedExercise, setSelectedExercise] = useState<string>('')
  const [inspectDate, setInspectDate] = useState<string | null>(null)
  const [editingSet, setEditingSet] = useState<{ setId: string; field: 'weight' | 'reps' } | null>(null)
  const [editingVal, setEditingVal] = useState('')

  const cutoffKey = useMemo(() => getCutoffDateKey(timeframe), [timeframe])

  const exChartTimeframe: Timeframe =
    timeframe === '7D' ? '1M' : timeframe === '1M' ? '1M' : timeframe === '3M' ? '3M' : 'All'

  // Merge legacy bodyweight_logs + new body_metrics (prefer body_metrics for same date)
  const mergedBodyByDate = useMemo(() => {
    const map = new Map<string, { id?: string; source: 'metric' | 'legacy'; weight_kg: number; height_cm: number | null; bmi: number | null }>()
    for (const bw of bodyweightLogs) {
      map.set(bw.logged_date, {
        source: 'legacy',
        weight_kg: bw.weight_kg,
        height_cm: profileHeightCm,
        bmi: computeBmi(bw.weight_kg, profileHeightCm)?.value ?? null,
      })
    }
    for (const m of bodyMetrics) {
      const h = m.height_cm ?? profileHeightCm
      map.set(m.log_date, {
        id: m.id,
        source: 'metric',
        weight_kg: m.weight_kg,
        height_cm: h,
        bmi: m.bmi ?? computeBmi(m.weight_kg, h)?.value ?? null,
      })
    }
    return map
  }, [bodyweightLogs, bodyMetrics, profileHeightCm])

  // Merge legacy recovery_logs + new sleep_logs (prefer sleep_logs for same date)
  const mergedSleepByDate = useMemo(() => {
    const map = new Map<string, { id?: string; source: 'sleep' | 'legacy'; sleep_hours: number | null; recovery_index: number | null; energy_level: number | null; soreness_level: number | null }>()
    for (const r of recoveryLogs) {
      map.set(r.logged_date, {
        source: 'legacy',
        sleep_hours: r.sleep_hours,
        recovery_index: computeRecoveryIndex(r),
        energy_level: r.energy_level,
        soreness_level: r.soreness_level,
      })
    }
    for (const s of sleepLogs) {
      map.set(s.log_date, {
        id: s.id,
        source: 'sleep',
        sleep_hours: s.sleep_hours,
        recovery_index: s.recovery_index ?? computeRecoveryIndex(s),
        energy_level: s.energy_level,
        soreness_level: s.soreness_level,
      })
    }
    return map
  }, [recoveryLogs, sleepLogs])

  // Group sessions & diet logs by local YYYY-MM-DD
  const sessionsByDate = useMemo(() => {
    const map = new Map<string, WorkoutSession[]>()
    for (const s of sessions) {
      const key = getLocalDateKey(s.started_at)
      const list = map.get(key) ?? []
      list.push(s)
      map.set(key, list)
    }
    return map
  }, [sessions])

  const dietByDate = useMemo(() => {
    const map = new Map<string, { items: DietLog[]; calories: number; protein: number; carbs: number; fats: number }>()
    for (const d of dietLogs) {
      const cur = map.get(d.log_date) ?? { items: [], calories: 0, protein: 0, carbs: 0, fats: 0 }
      cur.items.push(d)
      cur.calories += d.calories
      cur.protein += d.protein_g
      cur.carbs += d.carbs_g
      cur.fats += d.fats_g
      map.set(d.log_date, cur)
    }
    return map
  }, [dietLogs])

  // Unified chronological rows filtered by timeframe
  const unifiedRows = useMemo(() => {
    const keys = new Set<string>()
    for (const k of sessionsByDate.keys()) keys.add(k)
    for (const k of dietByDate.keys()) keys.add(k)
    for (const k of mergedSleepByDate.keys()) keys.add(k)
    for (const k of mergedBodyByDate.keys()) keys.add(k)

    const factor = unit === 'lbs' ? 2.2046226218 : 1
    return [...keys]
      .filter((k) => k >= cutoffKey)
      .sort((a, b) => b.localeCompare(a))
      .map((date) => {
        const daySessions = sessionsByDate.get(date) ?? []
        const diet = dietByDate.get(date) ?? null
        const sleep = mergedSleepByDate.get(date) ?? null
        const body = mergedBodyByDate.get(date) ?? null
        const volumeKg = daySessions.reduce((acc, s) => acc + s.total_volume_kg, 0)
        const bestE1rmKg = daySessions.reduce((best, s) => {
          for (const ex of s.exercises ?? []) {
            for (const st of ex.sets ?? []) {
              if (st.completed && st.set_type === 'working') {
                const e1 = calculateE1RM(st.weight_kg, st.reps)
                if (e1 > best) best = e1
              }
            }
          }
          return best
        }, 0)

        return {
          date,
          dateLabel: formatShortKey(date),
          sessions: daySessions,
          workoutSummary: daySessions.map((s) => s.routine_name).join(', '),
          volumeDisplay: Math.round(volumeKg * factor),
          bestE1rmDisplay: bestE1rmKg > 0 ? Math.round(fromKg(bestE1rmKg, unit) * 10) / 10 : null,
          diet,
          sleep,
          body,
          weightDisplay: body ? Number(fromKg(body.weight_kg, unit).toFixed(1)) : null,
        }
      })
  }, [sessionsByDate, dietByDate, mergedSleepByDate, mergedBodyByDate, cutoffKey, unit])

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

  const activeExercise =
    selectedExercise && loggedExerciseNames.includes(selectedExercise)
      ? selectedExercise
      : loggedExerciseNames[0] ?? ''

  // Graph series (chronological ascending)
  const dietSeries = useMemo(
    () =>
      [...unifiedRows]
        .reverse()
        .filter((r) => r.diet !== null)
        .map((r) => ({
          label: r.dateLabel,
          calories: Math.round(r.diet!.calories),
          protein: Math.round(r.diet!.protein * 10) / 10,
        })),
    [unifiedRows]
  )

  const sleepStrengthSeries = useMemo(
    () =>
      [...unifiedRows]
        .reverse()
        .filter((r) => r.sleep !== null || r.bestE1rmDisplay !== null)
        .map((r) => ({
          label: r.dateLabel,
          recovery: r.sleep?.recovery_index ?? null,
          sleepHrs: r.sleep?.sleep_hours ?? null,
          strength: r.bestE1rmDisplay,
        })),
    [unifiedRows]
  )

  const bodySeries = useMemo(() => {
    const raw = [...unifiedRows]
      .reverse()
      .filter((r) => r.body !== null)
      .map((r) => ({
        date: r.date,
        label: r.dateLabel,
        weight: r.weightDisplay ?? 0,
        bmi: r.body?.bmi ?? null,
      }))
    return computeRollingWeightAverage(raw, 7)
  }, [unifiedRows])

  // Silent smart math: estimate daily maintenance calories across all logged food + weight history
  const maintenanceEstimate = useMemo(() => {
    const dailyCalories = [...dietByDate.entries()].map(([date, info]) => ({
      date,
      calories: info.calories,
    }))
    const dailyWeightsKg = [...mergedBodyByDate.entries()].map(([date, info]) => ({
      date,
      weightKg: info.weight_kg,
    }))
    return estimateMaintenanceCalories({ dailyCalories, dailyWeightsKg })
  }, [dietByDate, mergedBodyByDate])

  // Simple "This Week vs Last Week" digest across all 4 pillars
  const weeklyDigest = useMemo(() => {
    const todayKey = getLocalDateKey()
    const curStart = addDaysToKey(todayKey, -6)
    const prevStart = addDaysToKey(todayKey, -13)
    const prevEnd = addDaysToKey(todayKey, -7)

    const factor = unit === 'lbs' ? 2.2046226218 : 1
    const inRange = (k: string, start: string, end: string) => k >= start && k <= end

    const curSessions = sessions.filter((s) => inRange(getLocalDateKey(s.started_at), curStart, todayKey))
    const prevSessions = sessions.filter((s) => inRange(getLocalDateKey(s.started_at), prevStart, prevEnd))

    const curVol = Math.round(curSessions.reduce((a, s) => a + s.total_volume_kg, 0) * factor)
    const prevVol = Math.round(prevSessions.reduce((a, s) => a + s.total_volume_kg, 0) * factor)

    const curDietDays = [...dietByDate.entries()].filter(([k]) => inRange(k, curStart, todayKey))
    const avgCal =
      curDietDays.length > 0
        ? Math.round(curDietDays.reduce((a, [, d]) => a + d.calories, 0) / curDietDays.length)
        : null
    const avgProt =
      curDietDays.length > 0
        ? Math.round(curDietDays.reduce((a, [, d]) => a + d.protein, 0) / curDietDays.length)
        : null

    const curSleep = [...mergedSleepByDate.entries()]
      .filter(([k, s]) => inRange(k, curStart, todayKey) && s.sleep_hours !== null)
      .map(([, s]) => s.sleep_hours as number)
    const avgSleep =
      curSleep.length > 0
        ? Math.round((curSleep.reduce((a, b) => a + b, 0) / curSleep.length) * 10) / 10
        : null

    return {
      workouts: curSessions.length,
      workoutsDiff: curSessions.length - prevSessions.length,
      vol: curVol,
      volDiffPct: prevVol > 0 ? Math.round(((curVol - prevVol) / prevVol) * 100) : null,
      avgCal,
      avgProt,
      avgSleep,
    }
  }, [sessions, dietByDate, mergedSleepByDate, unit])

  // Calm, plain-English Gentle Insights across Workout + Sleep + Diet
  const gentleInsights = useMemo(() => {
    const notes: string[] = []
    const sleepVals = unifiedRows
      .map((r) => r.sleep?.recovery_index)
      .filter((v): v is number => typeof v === 'number')
    const avgRec =
      sleepVals.length > 0 ? Math.round(sleepVals.reduce((a, b) => a + b, 0) / sleepVals.length) : null

    const protVals = unifiedRows.filter((r) => r.diet).map((r) => r.diet!.protein)
    const avgProt =
      protVals.length > 0 ? Math.round(protVals.reduce((a, b) => a + b, 0) / protVals.length) : null

    const workoutsCount = unifiedRows.reduce((acc, r) => acc + r.sessions.length, 0)

    if (workoutsCount > 0) {
      notes.push(`${workoutsCount} workout${workoutsCount > 1 ? 's' : ''} logged in this period.`)
    }
    if (avgRec !== null) {
      notes.push(
        avgRec >= 70
          ? `You've been well rested (${avgRec}% avg) — great base for building strength.`
          : `Rest averaged ${avgRec}% recently — no rush, lighter sessions and extra sleep help.`
      )
    }
    if (avgProt !== null) {
      const target = macroTargets.protein_g
      if (target && target > 0) {
        notes.push(
          avgProt >= target * 0.9
            ? `Protein averaged ${avgProt}g/day — right near your ${target}g goal.`
            : `Protein averaged ${avgProt}g/day (goal ${target}g) — small boosts help recovery.`
        )
      } else {
        notes.push(`Protein averaged ${avgProt}g/day on logged days.`)
      }
    }
    if (maintenanceEstimate) {
      notes.push(
        `Your body maintains around ${maintenanceEstimate.calories.toLocaleString()} kcal/day (estimated from your food & weight logs).`
      )
    }
    if (notes.length === 0) {
      notes.push('Log workouts, food, sleep, or body weight in Today to see simple, smart insights here.')
    }
    return notes
  }, [unifiedRows, macroTargets.protein_g, maintenanceEstimate])

  const chartTheme = useMemo(() => {
    const isDark = theme === 'dark'
    return {
      grid: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(17,17,19,0.07)',
      tick: { fill: isDark ? '#8E8E93' : '#6C6C73', fontSize: 11 },
      emerald: isDark ? '#10B981' : '#059669',
      amber: '#D9A05B',
      slate: '#8B9BB4',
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

  const handleExportDiaryCsv = () => {
    const csvRows: UnifiedDiaryCsvRow[] = unifiedRows.map((r) => ({
      date: r.date,
      workoutSummary: r.workoutSummary,
      totalVolume: r.volumeDisplay,
      calories: r.diet ? Math.round(r.diet.calories) : 0,
      proteinG: r.diet ? Math.round(r.diet.protein * 10) / 10 : 0,
      carbsG: r.diet ? Math.round(r.diet.carbs * 10) / 10 : 0,
      fatsG: r.diet ? Math.round(r.diet.fats * 10) / 10 : 0,
      sleepHours: r.sleep?.sleep_hours ?? null,
      recoveryIndex: r.sleep?.recovery_index ?? null,
      weightDisplay: r.weightDisplay,
      bmi: r.body?.bmi ?? null,
    }))
    exportDiaryCsv(csvRows, unit)
    showToast('Diary CSV exported', 'success')
  }

  // Synthesized recovery logs including new sleepLogs for WeeklyAnalysisSection
  const combinedRecoveryLogs = useMemo<RecoveryLog[]>(() => {
    const map = new Map<string, RecoveryLog>()
    for (const r of recoveryLogs) map.set(r.logged_date, r)
    for (const s of sleepLogs) {
      map.set(s.log_date, {
        id: s.id,
        user_id: s.user_id,
        session_id: null,
        logged_date: s.log_date,
        sleep_hours: s.sleep_hours,
        sleep_quality: s.sleep_quality,
        energy_level: s.energy_level,
        soreness_level: s.soreness_level,
        bodyweight_kg: mergedBodyByDate.get(s.log_date)?.weight_kg ?? null,
        notes: s.notes,
        is_sample: false,
        created_at: s.created_at,
        updated_at: s.updated_at,
      })
    }
    return [...map.values()]
  }, [recoveryLogs, sleepLogs, mergedBodyByDate])

  const combinedBodyweightLogs = useMemo<BodyweightLog[]>(() => {
    const map = new Map<string, BodyweightLog>()
    for (const b of bodyweightLogs) map.set(b.logged_date, b)
    for (const m of bodyMetrics) {
      map.set(m.log_date, {
        id: m.id,
        user_id: m.user_id,
        logged_date: m.log_date,
        weight_kg: m.weight_kg,
        notes: m.notes,
        is_sample: false,
        created_at: m.created_at,
      })
    }
    return [...map.values()]
  }, [bodyweightLogs, bodyMetrics])

  const inspectedRow = useMemo(
    () => (inspectDate ? unifiedRows.find((r) => r.date === inspectDate) ?? null : null),
    [inspectDate, unifiedRows]
  )

  return (
    <div className="space-y-5">
      {/* Header + View Switch + Timeframe */}
      <header className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Track</h1>
            <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
              Workout, diet, sleep, and body analytics in one calm view.
            </p>
          </div>

          <div
            className="inline-flex rounded-xl border p-1"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            role="group"
            aria-label="Track view mode"
          >
            <button
              type="button"
              onClick={() => setView('graph')}
              aria-pressed={view === 'graph'}
              className="flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors"
              style={
                view === 'graph'
                  ? { backgroundColor: 'var(--bg-surface-muted)', color: 'var(--text-primary)' }
                  : { color: 'var(--text-muted)' }
              }
            >
              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
              Graph
            </button>
            <button
              type="button"
              onClick={() => setView('normal')}
              aria-pressed={view === 'normal'}
              className="flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors"
              style={
                view === 'normal'
                  ? { backgroundColor: 'var(--bg-surface-muted)', color: 'var(--text-primary)' }
                  : { color: 'var(--text-muted)' }
              }
            >
              <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
              Normal
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            className="inline-flex rounded-xl border p-1"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            role="group"
            aria-label="Timeframe filter"
          >
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => setTimeframe(tf)}
                aria-pressed={timeframe === tf}
                className="min-h-[36px] rounded-lg px-3.5 text-xs font-medium transition-colors"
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

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleExportDiaryCsv}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => {
                exportBackupJson({
                  unit,
                  routines,
                  customExercises,
                  sessions,
                  bodyweightLogs,
                  recoveryLogs,
                  customFoods,
                  dietLogs,
                  sleepLogs,
                  bodyMetrics,
                })
                showToast('Full JSON backup exported', 'success')
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              JSON
            </button>
          </div>
        </div>
      </header>

      {/* Simple "This Week" Snapshot across all 4 pillars */}
      <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-4" aria-label="This week summary">
        <div className="surface-card p-3.5">
          <span className="text-[10px] font-medium uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Workouts (7d)
          </span>
          <div className="tabular-nums mt-1 text-lg font-semibold">
            {weeklyDigest.workouts}
          </div>
          <span className="tabular-nums text-[11px]" style={{ color: weeklyDigest.workoutsDiff > 0 ? 'var(--accent-emerald-text)' : 'var(--text-muted)' }}>
            {weeklyDigest.workoutsDiff > 0
              ? `↑ +${weeklyDigest.workoutsDiff} vs last wk`
              : weeklyDigest.workoutsDiff < 0
                ? `↓ ${weeklyDigest.workoutsDiff} vs last wk`
                : '→ Same as last wk'}
          </span>
        </div>
        <div className="surface-card p-3.5">
          <span className="text-[10px] font-medium uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Weight Lifted
          </span>
          <div className="tabular-nums mt-1 text-lg font-semibold">
            {weeklyDigest.vol > 0 ? `${weeklyDigest.vol.toLocaleString()} ${unit}` : '—'}
          </div>
          <span className="tabular-nums text-[11px]" style={{ color: (weeklyDigest.volDiffPct ?? 0) > 0 ? 'var(--accent-emerald-text)' : 'var(--text-muted)' }}>
            {weeklyDigest.volDiffPct !== null
              ? `${weeklyDigest.volDiffPct > 0 ? '↑ +' : weeklyDigest.volDiffPct < 0 ? '↓ ' : '→ '}${weeklyDigest.volDiffPct}% vs last wk`
              : 'Last 7 days'}
          </span>
        </div>
        <div className="surface-card p-3.5">
          <span className="text-[10px] font-medium uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Avg Food
          </span>
          <div className="tabular-nums mt-1 text-lg font-semibold">
            {weeklyDigest.avgCal !== null ? `${weeklyDigest.avgCal} kcal` : '—'}
          </div>
          <span className="tabular-nums text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {weeklyDigest.avgProt !== null ? `${weeklyDigest.avgProt}g protein / day` : 'No meals yet'}
          </span>
        </div>
        <div className="surface-card p-3.5">
          <span className="text-[10px] font-medium uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Avg Sleep
          </span>
          <div className="tabular-nums mt-1 text-lg font-semibold">
            {weeklyDigest.avgSleep !== null ? `${weeklyDigest.avgSleep} hrs` : '—'}
          </div>
          <span className="tabular-nums text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {maintenanceEstimate ? `Maint. ~${maintenanceEstimate.calories} kcal` : 'Last 7 days'}
          </span>
        </div>
      </section>

      {/* Gentle combined Insights strip */}
      <section
        className="surface-card flex items-start gap-3 p-4"
        style={{ backgroundColor: 'var(--bg-surface-elevated)' }}
        aria-label="Gentle combined insights"
      >
        <Sparkles className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--accent-emerald)' }} aria-hidden="true" />
        <div className="space-y-1 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          {gentleInsights.map((line, i) => (
            <p key={i}>{line}</p>
          ))}
        </div>
      </section>

      {view === 'graph' ? (
        <div className="space-y-5">
          {/* 1. Weekly Strength & Volume Analysis (reuses existing WeeklyAnalysisSection) */}
          <ErrorBoundary compact label="Weekly Analysis">
            <WeeklyAnalysisSection
              sessions={sessions}
              recoveryLogs={combinedRecoveryLogs}
              bodyweightLogs={combinedBodyweightLogs}
              blockStartDate={blockStartDate}
              trainingBlockName={trainingBlockName}
              unit={unit}
            />
          </ErrorBoundary>

          {/* 2. Exercise Progression (e1RM + Moving Average) */}
          <ErrorBoundary compact label="Exercise Chart">
            <section className="surface-card min-w-0 p-4 sm:p-5">
              <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="flex items-center gap-2 text-base font-semibold">
                    <TrendingUp className="h-4 w-4" style={{ color: 'var(--accent-emerald)' }} aria-hidden="true" />
                    Exercise Progression
                  </h2>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Estimated strength with a smooth trendline.
                  </p>
                </div>
                <select
                  value={activeExercise}
                  onChange={(e) => setSelectedExercise(e.target.value)}
                  disabled={loggedExerciseNames.length === 0}
                  aria-label="Select exercise"
                  className="min-h-[42px] rounded-xl border px-3 text-xs font-medium"
                  style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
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
              </div>
              <ExerciseProgressionChart
                sessions={sessions}
                exerciseName={activeExercise}
                unit={unit}
                hideTimeframe
                externalTimeframe={exChartTimeframe}
              />
            </section>
          </ErrorBoundary>

          {/* 3. Daily Calories & Protein Trend */}
          <ErrorBoundary compact label="Food Chart">
            <section className="surface-card min-w-0 p-4 sm:p-5">
              <h2 className="flex items-center gap-2 text-base font-semibold">
                <UtensilsCrossed className="h-4 w-4" style={{ color: chartTheme.amber }} aria-hidden="true" />
                Calories &amp; Protein Trend
              </h2>
              <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                Daily calorie bars alongside protein intake (g).
              </p>
              <div className="mt-4 h-[220px] w-full min-w-0" role="img" aria-label="Daily calories and protein chart">
                {dietSeries.length === 0 ? (
                  <EmptyChartState text="Log meals on any date in Today to see your nutrition trend." />
                ) : (
                  <ResponsiveContainer width="100%" height={220}>
                    <ComposedChart data={dietSeries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.grid} vertical={false} />
                      <XAxis dataKey="label" tick={chartTheme.tick} stroke={chartTheme.grid} />
                      <YAxis yAxisId="cal" tick={chartTheme.tick} stroke={chartTheme.grid} domain={[0, 'auto']} />
                      <YAxis yAxisId="prot" orientation="right" tick={chartTheme.tick} stroke={chartTheme.grid} domain={[0, 'auto']} />
                      <Tooltip contentStyle={chartTheme.tooltip} />
                      {macroTargets.calories ? (
                        <ReferenceLine yAxisId="cal" y={macroTargets.calories} stroke={chartTheme.amber} strokeDasharray="4 4" />
                      ) : null}
                      <Bar yAxisId="cal" dataKey="calories" name="Calories (kcal)" fill={chartTheme.amber} fillOpacity={0.55} radius={[5, 5, 0, 0]} maxBarSize={28} isAnimationActive={false} />
                      <Line yAxisId="prot" type="monotone" dataKey="protein" name="Protein (g)" stroke={chartTheme.emerald} strokeWidth={2.2} dot={{ r: 3 }} isAnimationActive={false} />
                    </ComposedChart>
                  </ResponsiveContainer>
                )}
              </div>
            </section>
          </ErrorBoundary>

          {/* 4. Rest vs Strength + 5. Body Weight & Trend */}
          <div className="grid gap-4 lg:grid-cols-2">
            <ErrorBoundary compact label="Sleep Chart">
              <section className="surface-card min-w-0 p-4 sm:p-5">
                <h2 className="flex items-center gap-2 text-base font-semibold">
                  <Moon className="h-4 w-4" style={{ color: chartTheme.slate }} aria-hidden="true" />
                  Rest vs. Strength
                </h2>
                <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                  How rested you are (%) alongside your estimated strength ({unit}).
                </p>
                <div className="mt-4 h-[220px] w-full min-w-0" role="img" aria-label="Rest vs strength overlay chart">
                  {sleepStrengthSeries.length === 0 ? (
                    <EmptyChartState text="Log sleep or workouts to view this chart." />
                  ) : (
                    <ResponsiveContainer width="100%" height={220}>
                      <ComposedChart data={sleepStrengthSeries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.grid} vertical={false} />
                        <XAxis dataKey="label" tick={chartTheme.tick} stroke={chartTheme.grid} />
                        <YAxis yAxisId="rec" domain={[0, 100]} tick={chartTheme.tick} stroke={chartTheme.grid} />
                        <YAxis yAxisId="str" orientation="right" domain={['auto', 'auto']} tick={chartTheme.tick} stroke={chartTheme.grid} />
                        <Tooltip contentStyle={chartTheme.tooltip} />
                        <Bar yAxisId="rec" dataKey="recovery" name="Rested (%)" fill={chartTheme.slate} fillOpacity={0.5} radius={[5, 5, 0, 0]} maxBarSize={24} isAnimationActive={false} />
                        <Line yAxisId="str" type="monotone" dataKey="strength" name={`Est. Strength (${unit})`} stroke={chartTheme.emerald} strokeWidth={2.2} connectNulls dot={{ r: 3 }} isAnimationActive={false} />
                      </ComposedChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </section>
            </ErrorBoundary>

            <ErrorBoundary compact label="Weight Chart">
              <section className="surface-card min-w-0 p-4 sm:p-5">
                <h2 className="flex items-center gap-2 text-base font-semibold">
                  <Scale className="h-4 w-4" style={{ color: chartTheme.emerald }} aria-hidden="true" />
                  Body Weight &amp; Trend
                </h2>
                <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                  Daily weigh-ins ({unit}) with a calm 7-day smooth average line.
                </p>
                <div className="mt-4 h-[220px] w-full min-w-0" role="img" aria-label="Body weight and 7-day smooth average chart">
                  {bodySeries.length === 0 ? (
                    <EmptyChartState text="Log body weight in Today to track your trend." />
                  ) : (
                    <ResponsiveContainer width="100%" height={220}>
                      <ComposedChart data={bodySeries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.grid} vertical={false} />
                        <XAxis dataKey="label" tick={chartTheme.tick} stroke={chartTheme.grid} />
                        <YAxis yAxisId="wt" domain={['auto', 'auto']} tick={chartTheme.tick} stroke={chartTheme.grid} />
                        <YAxis yAxisId="bmi" orientation="right" domain={['auto', 'auto']} tick={chartTheme.tick} stroke={chartTheme.grid} />
                        <Tooltip contentStyle={chartTheme.tooltip} />
                        <Line yAxisId="wt" type="monotone" dataKey="weight" name={`Daily Weight (${unit})`} stroke={chartTheme.slate} strokeWidth={1.6} dot={{ r: 2.5 }} isAnimationActive={false} />
                        <Line yAxisId="wt" type="monotone" dataKey="smoothWeight" name={`7-Day Avg (${unit})`} stroke={chartTheme.emerald} strokeWidth={2.4} dot={false} isAnimationActive={false} />
                        <Line yAxisId="bmi" type="monotone" dataKey="bmi" name="BMI" stroke={chartTheme.amber} strokeWidth={1.4} strokeDasharray="4 3" connectNulls dot={false} isAnimationActive={false} />
                      </ComposedChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </section>
            </ErrorBoundary>
          </div>
        </div>
      ) : (
        /* Normal View: Stacked vertical cards on mobile (zero horizontal scroll/overlap), crisp table on desktop */
        <ErrorBoundary compact label="History">
          <section className="space-y-3" aria-label="Chronological fitness history">
            {unifiedRows.length === 0 ? (
              <div className="surface-card p-8 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                No entries in this period yet. Log anything on the Today tab to build your history.
              </div>
            ) : (
              <>
                {/* Mobile stacked date cards */}
                <div className="space-y-3 md:hidden">
                  {unifiedRows.map((row) => (
                    <article
                      key={row.date}
                      className="surface-card space-y-3 p-4"
                    >
                      <div className="flex items-center justify-between gap-2 border-b pb-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
                        <span className="tabular-nums text-sm font-semibold">{row.dateLabel}</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setInspectDate(row.date)}
                            className="min-h-[38px] rounded-xl border px-3 text-xs font-medium"
                            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                          >
                            Manage
                          </button>
                          <button
                            type="button"
                            onClick={() => onJumpToDate(row.date)}
                            className="min-h-[38px] rounded-xl border px-3 text-xs font-medium"
                            style={{ borderColor: 'var(--accent-emerald-border)', color: 'var(--accent-emerald-text)' }}
                          >
                            Edit
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <span className="block text-[10px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                            Workout
                          </span>
                          <span className="tabular-nums mt-0.5 block font-medium">
                            {row.sessions.length > 0 ? row.workoutSummary : '—'}
                          </span>
                          {row.sessions.length > 0 && (
                            <span className="tabular-nums block text-[11px]" style={{ color: 'var(--text-muted)' }}>
                              {formatVolume(
                                row.sessions.reduce((a, s) => a + s.total_volume_kg, 0),
                                unit
                              )}
                            </span>
                          )}
                        </div>
                        <div>
                          <span className="block text-[10px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                            Food
                          </span>
                          <span className="tabular-nums mt-0.5 block font-medium">
                            {row.diet ? `${Math.round(row.diet.calories)} kcal` : '—'}
                          </span>
                          {row.diet && (
                            <span className="tabular-nums block text-[11px]" style={{ color: 'var(--text-muted)' }}>
                              {row.diet.protein.toFixed(0)}g protein
                            </span>
                          )}
                        </div>
                        <div>
                          <span className="block text-[10px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                            Sleep
                          </span>
                          <span className="tabular-nums mt-0.5 block font-medium">
                            {row.sleep?.sleep_hours != null ? `${row.sleep.sleep_hours} hrs` : '—'}
                            {row.sleep?.recovery_index != null ? ` · ${row.sleep.recovery_index}%` : ''}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[10px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                            Weight
                          </span>
                          <span className="tabular-nums mt-0.5 block font-medium">
                            {row.body ? formatWeight(row.body.weight_kg, unit, true) : '—'}
                            {row.body?.bmi != null ? ` · BMI ${row.body.bmi}` : ''}
                          </span>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>

                {/* Desktop table */}
                <div className="surface-card hidden overflow-hidden md:block">
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr
                          className="border-b text-[11px] font-medium uppercase tracking-wider"
                          style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                        >
                          <th className="px-4 py-3">Date</th>
                          <th className="px-3 py-3">Workout</th>
                          <th className="px-3 py-3">Food (kcal / P)</th>
                          <th className="px-3 py-3">Sleep / Rest</th>
                          <th className="px-3 py-3">Weight / BMI</th>
                          <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                        {unifiedRows.map((row) => (
                          <tr key={row.date} className="transition-colors hover:bg-[var(--bg-surface-elevated)]">
                            <td className="tabular-nums px-4 py-3 font-medium whitespace-nowrap">
                              {row.dateLabel}
                            </td>
                            <td className="px-3 py-3">
                              {row.sessions.length > 0 ? (
                                <div>
                                  <span className="font-medium">{row.workoutSummary}</span>
                                  <span className="tabular-nums block text-[11px]" style={{ color: 'var(--text-muted)' }}>
                                    {formatVolume(
                                      row.sessions.reduce((a, s) => a + s.total_volume_kg, 0),
                                      unit
                                    )}
                                  </span>
                                </div>
                              ) : (
                                <span style={{ color: 'var(--text-muted)' }}>—</span>
                              )}
                            </td>
                            <td className="tabular-nums px-3 py-3">
                              {row.diet ? (
                                <div>
                                  <span className="font-medium">{Math.round(row.diet.calories)} kcal</span>
                                  <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>
                                    P {row.diet.protein.toFixed(0)} · C {row.diet.carbs.toFixed(0)} · F {row.diet.fats.toFixed(0)}
                                  </span>
                                </div>
                              ) : (
                                <span style={{ color: 'var(--text-muted)' }}>—</span>
                              )}
                            </td>
                            <td className="tabular-nums px-3 py-3">
                              {row.sleep ? (
                                <div>
                                  <span className="font-medium">
                                    {row.sleep.sleep_hours !== null ? `${row.sleep.sleep_hours}h` : '—'}
                                  </span>
                                  {row.sleep.recovery_index !== null && (
                                    <span
                                      className="ml-1.5 rounded-full px-1.5 py-0.5 text-[10px]"
                                      style={{ backgroundColor: 'var(--accent-calm-soft)', color: 'var(--accent-calm-text)' }}
                                    >
                                      {row.sleep.recovery_index}%
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span style={{ color: 'var(--text-muted)' }}>—</span>
                              )}
                            </td>
                            <td className="tabular-nums px-3 py-3">
                              {row.body ? (
                                <div>
                                  <span className="font-medium">{formatWeight(row.body.weight_kg, unit, true)}</span>
                                  {row.body.bmi !== null && (
                                    <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>
                                      BMI {row.body.bmi}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span style={{ color: 'var(--text-muted)' }}>—</span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setInspectDate(row.date)}
                                  className="min-h-[34px] rounded-lg border px-2.5 text-[11px] font-medium"
                                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                                >
                                  Manage
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onJumpToDate(row.date)}
                                  className="min-h-[34px] rounded-lg border px-2.5 text-[11px] font-medium"
                                  style={{ borderColor: 'var(--accent-emerald-border)', color: 'var(--accent-emerald-text)' }}
                                >
                                  Edit
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}

          <div className="surface-card px-4 py-3 text-right">
            <button
              type="button"
              onClick={() => {
                exportLogsCsv(sessions, unit)
                showToast('Workout set logs CSV exported', 'success')
              }}
              className="text-xs font-medium transition-opacity hover:opacity-80"
              style={{ color: 'var(--text-muted)' }}
            >
              Download detailed set-by-set workout CSV →
            </button>
          </div>
          </section>
        </ErrorBoundary>
      )}

      {/* Manage Day Modal (inline delete individual entries) */}
      <Modal
        open={Boolean(inspectedRow)}
        onClose={() => setInspectDate(null)}
        title={inspectedRow ? formatShortKey(inspectedRow.date) : ''}
        subtitle="Review or delete logged entries for this date."
        maxWidthClass="max-w-lg"
      >
        {inspectedRow && (
          <div className="space-y-4 text-xs">
            {/* Workouts (tap any weight or reps to fix typos inline) */}
            {inspectedRow.sessions.length > 0 && (
              <div className="space-y-2.5">
                <p className="font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                  Workouts (tap weight or reps to edit)
                </p>
                {inspectedRow.sessions.map((s) => (
                  <div key={s.id} className="space-y-2 rounded-xl border p-3" style={{ borderColor: 'var(--border-subtle)' }}>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-medium">{s.routine_name}</p>
                        <p className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
                          {s.completed_sets} sets · {formatVolume(s.total_volume_kg, unit)} · {formatDurationShort(s.duration_seconds)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void onDeleteSession(s.id)}
                        className="btn-touch flex h-9 w-9 items-center justify-center rounded-lg"
                        style={{ color: 'var(--text-muted)' }}
                        aria-label={`Delete workout ${s.routine_name}`}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    {(s.exercises ?? []).map((ex) => {
                      const doneSets = (ex.sets ?? []).filter((st) => st.completed)
                      if (doneSets.length === 0) return null
                      return (
                        <div key={ex.id} className="border-t pt-2" style={{ borderColor: 'var(--border-subtle)' }}>
                          <p className="mb-1 text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                            {ex.exercise_name}
                          </p>
                          <div className="space-y-1">
                            {doneSets.map((st: SetLog) => {
                              const editWt = editingSet?.setId === st.id && editingSet.field === 'weight'
                              const editReps = editingSet?.setId === st.id && editingSet.field === 'reps'
                              const commit = async (field: 'weight' | 'reps') => {
                                setEditingSet(null)
                                const num = field === 'weight' ? parseFloat(editingVal) : parseInt(editingVal, 10)
                                if (!Number.isFinite(num) || num < 0) return
                                const nextWt = field === 'weight' ? toKg(num, unit) : st.weight_kg
                                const nextReps = field === 'reps' ? num : st.reps
                                if (Math.abs(nextWt - st.weight_kg) < 0.01 && nextReps === st.reps) return
                                await onInlineEditSet(s.id, st.id, {
                                  weight_kg: nextWt,
                                  reps: nextReps,
                                  rir: st.rir,
                                })
                              }
                              return (
                                <div key={st.id} className="tabular-nums flex items-center gap-2 text-[11px]">
                                  <span className="w-8" style={{ color: 'var(--text-muted)' }}>#{st.set_number}</span>
                                  {editWt ? (
                                    <input
                                      type="number"
                                      inputMode="decimal"
                                      step="0.5"
                                      autoFocus
                                      value={editingVal}
                                      onChange={(e) => setEditingVal(e.target.value)}
                                      onBlur={() => void commit('weight')}
                                      onKeyDown={(e) => { if (e.key === 'Enter') void commit('weight') }}
                                      className="h-8 w-20 rounded-lg border px-2 text-center font-semibold"
                                      style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--accent-emerald-border)', color: 'var(--text-primary)' }}
                                    />
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingSet({ setId: st.id, field: 'weight' })
                                        setEditingVal(String(fromKg(st.weight_kg, unit)))
                                      }}
                                      className="rounded-lg border px-2 py-1 font-medium hover:border-[var(--border-strong)]"
                                      style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-input)' }}
                                    >
                                      {formatWeight(st.weight_kg, unit, true)}
                                    </button>
                                  )}
                                  <span style={{ color: 'var(--text-muted)' }}>×</span>
                                  {editReps ? (
                                    <input
                                      type="number"
                                      inputMode="numeric"
                                      autoFocus
                                      value={editingVal}
                                      onChange={(e) => setEditingVal(e.target.value)}
                                      onBlur={() => void commit('reps')}
                                      onKeyDown={(e) => { if (e.key === 'Enter') void commit('reps') }}
                                      className="h-8 w-16 rounded-lg border px-2 text-center font-semibold"
                                      style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--accent-emerald-border)', color: 'var(--text-primary)' }}
                                    />
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingSet({ setId: st.id, field: 'reps' })
                                        setEditingVal(String(st.reps))
                                      }}
                                      className="rounded-lg border px-2 py-1 font-medium hover:border-[var(--border-strong)]"
                                      style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-input)' }}
                                    >
                                      {st.reps} reps
                                    </button>
                                  )}
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ))}
              </div>
            )}

            {/* Diet entries */}
            {inspectedRow.diet && inspectedRow.diet.items.length > 0 && (
              <div className="space-y-2">
                <p className="font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Diet</p>
                {inspectedRow.diet.items.map((d) => (
                  <div key={d.id} className="flex items-center justify-between rounded-xl border p-3" style={{ borderColor: 'var(--border-subtle)' }}>
                    <div>
                      <p className="font-medium">{d.food_name} ({d.meal_type})</p>
                      <p className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
                        {Math.round(d.calories)} kcal · P {d.protein_g}g · C {d.carbs_g}g · F {d.fats_g}g
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onDeleteDietLog(d.id)}
                      className="btn-touch flex h-9 w-9 items-center justify-center rounded-lg"
                      style={{ color: 'var(--accent-danger-text)' }}
                      aria-label={`Delete ${d.food_name}`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Sleep */}
            {inspectedRow.sleep?.source === 'sleep' && inspectedRow.sleep.id && (
              <div className="flex items-center justify-between rounded-xl border p-3" style={{ borderColor: 'var(--border-subtle)' }}>
                <div>
                  <p className="font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Sleep</p>
                  <p className="tabular-nums mt-0.5 font-medium">
                    {inspectedRow.sleep.sleep_hours ?? '—'} hrs · Recovery {inspectedRow.sleep.recovery_index ?? '—'}%
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void onDeleteSleepLog(inspectedRow.sleep!.id!)}
                  className="btn-touch flex h-9 w-9 items-center justify-center rounded-lg"
                  style={{ color: 'var(--accent-danger-text)' }}
                  aria-label="Delete sleep log"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* Body */}
            {inspectedRow.body?.source === 'metric' && inspectedRow.body.id && (
              <div className="flex items-center justify-between rounded-xl border p-3" style={{ borderColor: 'var(--border-subtle)' }}>
                <div>
                  <p className="font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Body</p>
                  <p className="tabular-nums mt-0.5 font-medium">
                    {formatWeight(inspectedRow.body.weight_kg, unit, true)}
                    {inspectedRow.body.bmi ? ` · BMI ${inspectedRow.body.bmi}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void onDeleteBodyMetric(inspectedRow.body!.id!)}
                  className="btn-touch flex h-9 w-9 items-center justify-center rounded-lg"
                  style={{ color: 'var(--accent-danger-text)' }}
                  aria-label="Delete body metric"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                const target = inspectedRow.date
                setInspectDate(null)
                onJumpToDate(target)
              }}
              className="min-h-[44px] w-full rounded-xl px-4 text-xs font-semibold text-white"
              style={{ backgroundColor: 'var(--accent-emerald)' }}
            >
              Open {formatShortKey(inspectedRow.date)} in Today Diary
            </button>
          </div>
        )}
      </Modal>
    </div>
  )
})

function EmptyChartState({ text }: { text: string }) {
  return (
    <div
      className="flex h-full items-center justify-center rounded-xl border border-dashed px-4 text-center text-xs"
      style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
    >
      {text}
    </div>
  )
}

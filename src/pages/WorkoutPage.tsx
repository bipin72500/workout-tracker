import { memo, useEffect, useMemo, useState } from 'react'
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  GripVertical,
  LineChart as LineChartIcon,
  Minus,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { ExercisePickerModal } from '../components/ExercisePickerModal'
import { ExerciseProgressionChart } from '../components/ExerciseProgressionChart'
import { RecoveryCheckIn } from '../components/RecoveryCheckIn'
import { WeekComparisonView } from '../components/WeekComparisonView'
import { Modal } from '../components/ui/Modal'
import { useToast } from '../contexts/ToastContext'
import {
  computeHistoricalRecords,
  computeSessionDelta,
  evaluateProgression,
  evaluateSetPR,
  getExerciseHistory,
  getPreviousSetsForExercise,
} from '../lib/progression'
import {
  formatDuration,
  formatShortDate,
  formatVolume,
  formatWeight,
  fromKg,
  stepDisplayWeight,
  toKg,
  toLocalDateKey,
} from '../lib/units'
import { computeTrainingWeek } from '../lib/weeklyAnalytics'
import type {
  ActiveExerciseDraft,
  ActiveSetDraft,
  ActiveWorkoutDraft,
  BodyweightLog,
  CustomExercise,
  ExerciseTemplate,
  MuscleGroup,
  RecoveryLog,
  Routine,
  SetType,
  UnitPref,
  WorkoutSession,
} from '../types/database'

interface WorkoutPageProps {
  routines: Routine[]
  sessions: WorkoutSession[]
  customExercises: CustomExercise[]
  recoveryLogs: RecoveryLog[]
  bodyweightLogs: BodyweightLog[]
  splitStartDate: string
  trainingBlockName: string
  heightCm: number | null
  unit: UnitPref
  defaultRestSeconds: number
  activeDraft: ActiveWorkoutDraft | null
  onChangeDraft: (draft: ActiveWorkoutDraft | null) => void
  onStartRoutine: (routine: Routine | null, initialExercise?: ExerciseTemplate) => void
  onFinishWorkout: () => Promise<void>
  onDiscardWorkout: () => void
  onSetCompleted: (restSeconds: number, exerciseName: string) => void
  onCreateCustomExercise: (input: {
    name: string
    muscle_group: MuscleGroup
    equipment: string
    default_increment_kg: number
    notes?: string
  }) => Promise<CustomExercise>
  onDeleteCustomExercise: (id: string) => Promise<void>
  onSaveRecoveryLog: (input: {
    logged_date: string
    sleep_hours: number | null
    sleep_quality: number | null
    energy_level: number | null
    soreness_level: number | null
    bodyweight_kg: number | null
    notes?: string | null
  }) => Promise<void>
  onStartNewBlock: (name: string, startDate: string) => Promise<void>
  onGoToRoutines: () => void
  onSeedSampleData: () => Promise<void>
  finishing: boolean
}

const SessionElapsedClock = memo(function SessionElapsedClock({ startedAt }: { startedAt: string }) {
  const [elapsedSeconds, setElapsedSeconds] = useState(() =>
    Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000))
  )

  useEffect(() => {
    const tick = () => {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000)))
    }
    const startId = window.setTimeout(tick, 0)
    const id = window.setInterval(tick, 1000)
    return () => {
      window.clearTimeout(startId)
      window.clearInterval(id)
    }
  }, [startedAt])

  return (
    <span className="tabular-nums inline-flex items-center gap-1" style={{ color: 'var(--text-secondary)' }}>
      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
      {formatDuration(elapsedSeconds)}
    </span>
  )
})

function nextSetType(current: SetType): SetType {
  if (current === 'working') return 'warmup'
  if (current === 'warmup') return 'drop'
  return 'working'
}

export function WorkoutPage({
  routines,
  sessions,
  customExercises,
  recoveryLogs,
  bodyweightLogs,
  splitStartDate,
  trainingBlockName,
  heightCm,
  unit,
  defaultRestSeconds,
  activeDraft,
  onChangeDraft,
  onStartRoutine,
  onFinishWorkout,
  onDiscardWorkout,
  onSetCompleted,
  onCreateCustomExercise,
  onDeleteCustomExercise,
  onSaveRecoveryLog,
  onStartNewBlock,
  onGoToRoutines,
  onSeedSampleData,
  finishing,
}: WorkoutPageProps) {
  const { showToast } = useToast()
  const [pickerOpen, setPickerOpen] = useState(false)
  const [quickStartPickerOpen, setQuickStartPickerOpen] = useState(false)
  const [swapExerciseId, setSwapExerciseId] = useState<string | null>(null)
  const [expandedChartIds, setExpandedChartIds] = useState<Record<string, boolean>>({})
  const [dragArmedIndex, setDragArmedIndex] = useState<number | null>(null)
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const [seeding, setSeeding] = useState(false)
  const [poppingSetId, setPoppingSetId] = useState<string | null>(null)
  const [newBlockOpen, setNewBlockOpen] = useState(false)
  const [blockNameDraft, setBlockNameDraft] = useState(trainingBlockName)

  const todayKey = useMemo(() => toLocalDateKey(new Date()), [])
  const currentWeek = useMemo(
    () => computeTrainingWeek(new Date().toISOString(), splitStartDate),
    [splitStartDate]
  )
  const todayRecoveryLog = useMemo(
    () => recoveryLogs.find((r) => r.logged_date === todayKey) ?? null,
    [recoveryLogs, todayKey]
  )
  const todayBodyweight = useMemo(
    () => bodyweightLogs.find((b) => b.logged_date === todayKey) ?? null,
    [bodyweightLogs, todayKey]
  )

  // Memoize progression evaluations across active exercises (strictly read-only reference)
  const progressionByExerciseId = useMemo(() => {
    const map = new Map<string, ReturnType<typeof evaluateProgression>>()
    if (!activeDraft) return map
    for (const ex of activeDraft.exercises) {
      map.set(
        ex.id,
        evaluateProgression({
          sessions,
          exerciseName: ex.exercise_name,
          targetRepMin: ex.target_rep_min,
          targetRepMax: ex.target_rep_max,
          targetRir: ex.target_rir,
          isToFailure: ex.is_to_failure,
          weightIncrementKg: ex.weight_increment_kg,
          unit,
        })
      )
    }
    return map
  }, [activeDraft, sessions, unit])

  const launcherStats = useMemo(() => {
    const sevenDaysAgo = Date.now() - 7 * 86400 * 1000
    const weekSessions = sessions.filter((s) => new Date(s.started_at).getTime() >= sevenDaysAgo)
    const weekVolume = weekSessions.reduce((acc, s) => acc + s.total_volume_kg, 0)
    const totalPrs = sessions.reduce((acc, s) => acc + s.pr_count, 0)
    return {
      workoutsThisWeek: weekSessions.length,
      weekVolume,
      totalPrs,
      lastSession: sessions[0] ?? null,
    }
  }, [sessions])

  const liveTotals = useMemo(() => {
    if (!activeDraft) return { completedSets: 0, totalSets: 0, volumeKg: 0, prCount: 0 }
    let completedSets = 0
    let totalSets = 0
    let volumeKg = 0
    let prCount = 0
    for (const ex of activeDraft.exercises) {
      for (const s of ex.sets) {
        totalSets += 1
        if (s.completed) {
          completedSets += 1
          if (s.set_type !== 'warmup') volumeKg += s.weight_kg * s.reps
          if (s.is_pr_weight || s.is_pr_reps || s.is_pr_e1rm) prCount += 1
        }
      }
    }
    return { completedSets, totalSets, volumeKg, prCount }
  }, [activeDraft])

  const updateExercise = (exId: string, updater: (ex: ActiveExerciseDraft) => ActiveExerciseDraft) => {
    if (!activeDraft) return
    onChangeDraft({
      ...activeDraft,
      lastModifiedAt: new Date().toISOString(),
      exercises: activeDraft.exercises.map((ex) => (ex.id === exId ? updater(ex) : ex)),
    })
  }

  const updateSet = (exId: string, setId: string, patch: Partial<ActiveSetDraft>) => {
    updateExercise(exId, (ex) => ({
      ...ex,
      sets: ex.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)),
    }))
  }

  const toggleCompleteSet = (ex: ActiveExerciseDraft, s: ActiveSetDraft) => {
    const nextCompleted = !s.completed
    let prFlags = { is_pr_weight: false, is_pr_reps: false, is_pr_e1rm: false }

    if (nextCompleted) {
      const history = getExerciseHistory(sessions, ex.exercise_name)
      const records = computeHistoricalRecords(history)
      prFlags = evaluateSetPR(s, records, history.length > 0)

      setPoppingSetId(s.id)
      window.setTimeout(() => setPoppingSetId((prev) => (prev === s.id ? null : prev)), 220)

      const prLabels: string[] = []
      if (prFlags.is_pr_weight) prLabels.push('Weight PR')
      if (prFlags.is_pr_reps) prLabels.push('Rep PR')
      if (prFlags.is_pr_e1rm) prLabels.push('e1RM PR')

      if (prLabels.length > 0) {
        showToast(
          `${prLabels.join(' · ')} — ${ex.exercise_name} (${formatWeight(s.weight_kg, unit, true)} × ${s.reps})`,
          'pr',
          4200
        )
      }

      onSetCompleted(ex.default_rest_seconds, ex.exercise_name)
    }

    updateSet(ex.id, s.id, {
      completed: nextCompleted,
      completed_at: nextCompleted ? new Date().toISOString() : null,
      ...prFlags,
    })
  }

  // STRICT ZERO AUTO-FILL: newly added sets always start completely blank/manual
  const handleAddSet = (ex: ActiveExerciseDraft) => {
    const prevSets = getPreviousSetsForExercise(sessions, ex.exercise_name)
    const nextIdx = ex.sets.length
    const newSet: ActiveSetDraft = {
      id: `set_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      set_number: nextIdx + 1,
      set_type: 'working',
      weight_kg: 0,
      reps: 0,
      rir: null,
      completed: false,
      is_pr_weight: false,
      is_pr_reps: false,
      is_pr_e1rm: false,
      completed_at: null,
      previous: prevSets[nextIdx]
        ? {
            weight_kg: prevSets[nextIdx].weight_kg,
            reps: prevSets[nextIdx].reps,
            rir: prevSets[nextIdx].rir,
          }
        : null,
    }
    updateExercise(ex.id, (cur) => ({ ...cur, sets: [...cur.sets, newSet] }))
  }

  const handleDeleteSet = (ex: ActiveExerciseDraft, setId: string) => {
    if (ex.sets.length <= 1) {
      showToast('Keep at least one set or remove the exercise.', 'info', 2000)
      return
    }
    updateExercise(ex.id, (cur) => ({
      ...cur,
      sets: cur.sets
        .filter((s) => s.id !== setId)
        .map((s, idx) => ({ ...s, set_number: idx + 1 })),
    }))
  }

  const moveExercise = (fromIdx: number, toIdx: number) => {
    if (!activeDraft || fromIdx === toIdx || toIdx < 0 || toIdx >= activeDraft.exercises.length) return
    const next = [...activeDraft.exercises]
    const [item] = next.splice(fromIdx, 1)
    next.splice(toIdx, 0, item)
    onChangeDraft({ ...activeDraft, exercises: next, lastModifiedAt: new Date().toISOString() })
  }

  // STRICT ZERO AUTO-FILL: picked/swapped exercises always start blank/manual (read-only previous stored only for reference)
  const handlePickExercise = (template: ExerciseTemplate) => {
    if (!activeDraft) return
    const prevSets = getPreviousSetsForExercise(sessions, template.name)

    const initialSets: ActiveSetDraft[] = Array.from({ length: 3 }, (_, idx) => {
      const prevWorking = prevSets.filter((p) => p.set_type === 'working')
      const prev = prevWorking[idx] ?? prevWorking[prevWorking.length - 1] ?? null
      return {
        id: `set_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
        set_number: idx + 1,
        set_type: 'working',
        weight_kg: 0,
        reps: 0,
        rir: null,
        completed: false,
        is_pr_weight: false,
        is_pr_reps: false,
        is_pr_e1rm: false,
        completed_at: null,
        previous: prev ? { weight_kg: prev.weight_kg, reps: prev.reps, rir: prev.rir } : null,
      }
    })

    if (swapExerciseId) {
      updateExercise(swapExerciseId, (old) => ({
        ...old,
        exercise_name: template.name,
        muscle_group: template.muscle_group,
        weight_increment_kg: template.default_increment_kg,
        form_notes: template.notes ?? null,
        sets: initialSets.slice(0, Math.max(1, old.sets.length)),
      }))
      showToast(`Swapped to ${template.name}`, 'info', 2000)
      setSwapExerciseId(null)
    } else {
      const newEx: ActiveExerciseDraft = {
        id: `ex_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        exercise_name: template.name,
        muscle_group: template.muscle_group,
        target_sets: 3,
        target_rep_min: 8,
        target_rep_max: 12,
        target_rir: 1,
        is_to_failure: false,
        weight_increment_kg: template.default_increment_kg,
        default_rest_seconds: defaultRestSeconds,
        form_notes: template.notes ?? null,
        sets: initialSets,
      }
      onChangeDraft({
        ...activeDraft,
        exercises: [...activeDraft.exercises, newEx],
        lastModifiedAt: new Date().toISOString(),
      })
    }
  }

  const handleSeed = async () => {
    setSeeding(true)
    try {
      await onSeedSampleData()
      showToast('Loaded 3 weeks of sample sessions', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load sample data.', 'error')
    } finally {
      setSeeding(false)
    }
  }

  /* =====================================================================
   * LAUNCHER VIEW (Quiet, Memory-First Entry + Optional Recovery Check-in)
   * ===================================================================== */
  if (!activeDraft) {
    const trainingRoutines = routines.filter((r) => !r.is_rest_day)
    return (
      <div className="space-y-6">
        <header className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Today</h1>
                <span
                  className="tabular-nums rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  {trainingBlockName} · Week {currentWeek}
                </span>
              </div>
              <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
                Manual blank inputs every session. Past records appear strictly as read-only reference.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setBlockNameDraft(trainingBlockName)
                setNewBlockOpen(true)
              }}
              className="min-h-[38px] rounded-xl border px-3 text-xs font-medium transition-colors hover:border-[var(--border-strong)]"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              New Block
            </button>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={() => setQuickStartPickerOpen(true)}
              className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl px-5 text-sm font-semibold text-white transition-transform active:scale-[0.99]"
              style={{ backgroundColor: 'var(--accent-emerald)' }}
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              Log an Exercise (357+)
            </button>
            <button
              type="button"
              onClick={() => onStartRoutine(null)}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border px-5 text-sm font-medium transition-colors hover:border-[var(--border-strong)]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Empty Session
            </button>
          </div>
        </header>

        {/* Optional Pre-Session Biodata Recovery Check-in */}
        <RecoveryCheckIn
          todayDate={todayKey}
          existingLog={todayRecoveryLog}
          todayBodyweight={todayBodyweight}
          heightCm={heightCm}
          unit={unit}
          onSave={onSaveRecoveryLog}
        />

        {/* Quiet minimal metrics */}
        <section className="grid grid-cols-3 gap-3" aria-label="Training summary">
          <div className="surface-card px-4 py-3.5">
            <span className="text-[11px] font-medium uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              7 Days
            </span>
            <div className="tabular-nums mt-1 text-xl font-semibold sm:text-2xl">
              {launcherStats.workoutsThisWeek}
            </div>
          </div>
          <div className="surface-card px-4 py-3.5">
            <span className="text-[11px] font-medium uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Volume
            </span>
            <div className="tabular-nums mt-1 text-xl font-semibold sm:text-2xl">
              {formatVolume(launcherStats.weekVolume, unit)}
            </div>
          </div>
          <div className="surface-card px-4 py-3.5">
            <span className="text-[11px] font-medium uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              PRs
            </span>
            <div
              className="tabular-nums mt-1 text-xl font-semibold sm:text-2xl"
              style={{ color: launcherStats.totalPrs > 0 ? 'var(--accent-emerald-text)' : 'var(--text-primary)' }}
            >
              {launcherStats.totalPrs}
            </div>
          </div>
        </section>

        {/* Split Days (order & names ONLY) */}
        <section className="space-y-3" aria-labelledby="routines-launcher-heading">
          <div className="flex items-center justify-between">
            <h2 id="routines-launcher-heading" className="text-sm font-semibold tracking-tight">
              Your Split Days
            </h2>
            <button
              type="button"
              onClick={onGoToRoutines}
              className="text-xs font-medium transition-opacity hover:opacity-80"
              style={{ color: 'var(--text-muted)' }}
            >
              Manage →
            </button>
          </div>

          {trainingRoutines.length === 0 ? (
            <div className="surface-card p-6 text-center sm:p-8">
              <h3 className="text-base font-medium">Start with your split or sample history</h3>
              <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                Tap <strong>Log an Exercise</strong> above to start right away, build your custom split, or load 3 weeks of sample sessions to preview charts.
              </p>
              <div className="mt-5 flex flex-col justify-center gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={() => void handleSeed()}
                  disabled={seeding}
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-5 text-sm font-medium disabled:opacity-60"
                  style={{
                    borderColor: 'var(--accent-emerald-border)',
                    backgroundColor: 'var(--accent-emerald-soft)',
                    color: 'var(--accent-emerald-text)',
                  }}
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>{seeding ? 'Loading...' : 'Load 3 Weeks of Sample Data'}</span>
                </button>
                <button
                  type="button"
                  onClick={onGoToRoutines}
                  className="flex min-h-[44px] items-center justify-center rounded-xl border px-5 text-sm font-medium"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                >
                  Create Split
                </button>
              </div>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {routines.map((routine) => {
                if (routine.is_rest_day) {
                  return (
                    <div
                      key={routine.id}
                      className="surface-card cv-card pan-y-card flex items-center justify-between gap-3 px-5 py-4"
                    >
                      <div>
                        <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                          {routine.split_name} · Rest
                        </span>
                        <h3 className="mt-0.5 text-base font-medium">{routine.name}</h3>
                        {routine.notes && (
                          <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                            {routine.notes}
                          </p>
                        )}
                      </div>
                    </div>
                  )
                }

                const exercises = routine.exercises ?? []

                return (
                  <article
                    key={routine.id}
                    className="surface-card cv-card pan-y-card flex flex-col justify-between p-5 transition-colors hover:border-[var(--border-strong)]"
                  >
                    <div>
                      <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {routine.split_name}
                      </span>
                      <h3 className="mt-0.5 text-lg font-semibold tracking-tight">{routine.name}</h3>

                      <ul className="mt-3.5 space-y-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {exercises.slice(0, 4).map((ex) => (
                          <li key={ex.id} className="truncate">
                            {ex.exercise_name}
                          </li>
                        ))}
                        {exercises.length > 4 && (
                          <li style={{ color: 'var(--text-muted)' }}>+{exercises.length - 4} more</li>
                        )}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={() => onStartRoutine(routine)}
                      className="mt-5 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border text-sm font-medium transition-colors hover:border-[var(--accent-emerald-border)]"
                      style={{
                        backgroundColor: 'var(--bg-surface-elevated)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                      Start {routine.name}
                    </button>
                  </article>
                )
              })}
            </div>
          )}
        </section>

        {launcherStats.lastSession && (
          <section className="surface-card flex items-center justify-between gap-3 px-5 py-4">
            <div>
              <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Last session
              </span>
              <p className="mt-0.5 text-sm font-medium">
                {launcherStats.lastSession.routine_name} ·{' '}
                <span style={{ color: 'var(--text-muted)' }}>
                  {formatShortDate(launcherStats.lastSession.started_at)}
                </span>
              </p>
            </div>
            <div className="tabular-nums text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
              {formatVolume(launcherStats.lastSession.total_volume_kg, unit)}
            </div>
          </section>
        )}

        <ExercisePickerModal
          open={quickStartPickerOpen}
          onClose={() => setQuickStartPickerOpen(false)}
          title="Pick Exercise to Log"
          customExercises={customExercises}
          unit={unit}
          onSelect={(template) => onStartRoutine(null, template)}
          onCreateCustom={onCreateCustomExercise}
          onDeleteCustom={onDeleteCustomExercise}
        />

        <Modal
          open={newBlockOpen}
          onClose={() => setNewBlockOpen(false)}
          title="Start New Training Block"
          subtitle="Resets your training week counter to Week 1 starting today."
          maxWidthClass="max-w-sm"
        >
          <div className="space-y-4">
            <label className="block">
              <span className="mb-1 block text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                New Block Name
              </span>
              <input
                type="text"
                value={blockNameDraft}
                onChange={(e) => setBlockNameDraft(e.target.value)}
                placeholder="e.g., Block 2"
                className="min-h-[44px] w-full rounded-xl border px-3 text-sm"
                style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
            </label>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setNewBlockOpen(false)}
                className="min-h-[44px] flex-1 rounded-xl border text-sm font-medium"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const nextName = blockNameDraft.trim() || `Block ${currentWeek > 1 ? 2 : 1}`
                  await onStartNewBlock(nextName, todayKey)
                  setNewBlockOpen(false)
                }}
                className="min-h-[44px] flex-1 rounded-xl text-sm font-semibold text-white"
                style={{ backgroundColor: 'var(--accent-emerald)' }}
              >
                Start Week 1
              </button>
            </div>
          </div>
        </Modal>
      </div>
    )
  }

  /* =====================================================================
   * ACTIVE SESSION (Zero Auto-Fill, Read-Only Week Comparison & Recovery)
   * ===================================================================== */
  const activeWeekNum = activeDraft.training_week ?? currentWeek

  return (
    <div className="space-y-4">
      {/* Live Session Header (solid surface on GPU layer — zero scroll blur) */}
      <header
        className="surface-card gpu-sticky sticky top-[52px] z-20 px-4 py-3 lg:top-4"
        style={{ backgroundColor: 'var(--bg-surface)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-base font-semibold tracking-tight sm:text-lg">
                {activeDraft.routine_name}
              </h1>
              <span
                className="tabular-nums shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium"
                style={{
                  backgroundColor: 'var(--bg-surface-muted)',
                  color: 'var(--text-secondary)',
                }}
              >
                W{activeWeekNum}
              </span>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
              <SessionElapsedClock startedAt={activeDraft.started_at} />
              <span className="tabular-nums">
                {liveTotals.completedSets}/{liveTotals.totalSets} sets
              </span>
              <span className="tabular-nums">{formatVolume(liveTotals.volumeKg, unit)}</span>
              {liveTotals.prCount > 0 && (
                <span className="tabular-nums font-medium" style={{ color: 'var(--accent-emerald-text)' }}>
                  {liveTotals.prCount} PR{liveTotals.prCount > 1 ? 's' : ''}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmDiscard(true)}
              className="btn-touch rounded-xl border px-3 text-xs font-medium transition-opacity hover:opacity-80"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
              aria-label="Discard active session"
            >
              Discard
            </button>
            <button
              type="button"
              disabled={finishing || liveTotals.completedSets === 0}
              onClick={() => void onFinishWorkout()}
              className="btn-touch rounded-xl px-4 text-sm font-semibold text-white transition-transform active:scale-[0.98] disabled:opacity-45"
              style={{ backgroundColor: 'var(--accent-emerald)' }}
            >
              {finishing ? 'Saving...' : 'Finish'}
            </button>
          </div>
        </div>
      </header>

      {/* Collapsible Pre-Session Recovery Check-in */}
      <RecoveryCheckIn
        todayDate={todayKey}
        existingLog={todayRecoveryLog}
        todayBodyweight={todayBodyweight}
        heightCm={heightCm}
        unit={unit}
        onSave={onSaveRecoveryLog}
      />

      {/* Focused Exercise Cards (inputs blank/manual; reference strictly read-only) */}
      <div className="space-y-4">
        {activeDraft.exercises.length === 0 ? (
          <div className="surface-card p-8 text-center">
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              Add an exercise to log your weight and reps manually.
            </p>
            <button
              type="button"
              onClick={() => {
                setSwapExerciseId(null)
                setPickerOpen(true)
              }}
              className="mt-4 inline-flex min-h-[46px] items-center gap-2 rounded-xl px-5 text-sm font-semibold text-white"
              style={{ backgroundColor: 'var(--accent-emerald)' }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Exercise
            </button>
          </div>
        ) : (
          activeDraft.exercises.map((ex, exIdx) => {
            const rec =
              progressionByExerciseId.get(ex.id) ??
              evaluateProgression({
                sessions,
                exerciseName: ex.exercise_name,
                targetRepMin: ex.target_rep_min,
                targetRepMax: ex.target_rep_max,
                targetRir: ex.target_rir,
                isToFailure: ex.is_to_failure,
                weightIncrementKg: ex.weight_increment_kg,
                unit,
              })

            const isChartOpen = Boolean(expandedChartIds[ex.id])
            const workingNumberMap = new Map<string, number>()
            let workingCounter = 0
            for (const s of ex.sets) {
              if (s.set_type === 'working') {
                workingCounter += 1
                workingNumberMap.set(s.id, workingCounter)
              }
            }

            const latestActiveSet =
              [...ex.sets].reverse().find((s) => s.completed && s.set_type === 'working') ??
              ex.sets.find((s) => s.set_type === 'working' && (s.weight_kg > 0 || s.reps > 0)) ??
              null
            const liveDelta = latestActiveSet
              ? computeSessionDelta(latestActiveSet.weight_kg, latestActiveSet.reps, rec.lastTopSet, unit)
              : null

            const isDragTarget = dragOverIndex === exIdx && dragIndex !== exIdx

            return (
              <article
                key={ex.id}
                draggable={dragArmedIndex === exIdx}
                onDragStart={() => setDragIndex(exIdx)}
                onDragOver={(e) => {
                  e.preventDefault()
                  if (dragOverIndex !== exIdx) setDragOverIndex(exIdx)
                }}
                onDragLeave={() => setDragOverIndex(null)}
                onDrop={(e) => {
                  e.preventDefault()
                  if (dragIndex !== null) moveExercise(dragIndex, exIdx)
                  setDragIndex(null)
                  setDragOverIndex(null)
                  setDragArmedIndex(null)
                }}
                onDragEnd={() => {
                  setDragIndex(null)
                  setDragOverIndex(null)
                  setDragArmedIndex(null)
                }}
                className="surface-card cv-card pan-y-card overflow-hidden transition-colors"
                style={{
                  borderColor: isDragTarget ? 'var(--accent-emerald)' : 'var(--border-subtle)',
                }}
              >
                {/* 1. Exercise Name + read-only Last memory line */}
                <div className="flex items-start gap-2 px-4 pt-4">
                  <div
                    onMouseDown={() => setDragArmedIndex(exIdx)}
                    onMouseUp={() => setDragArmedIndex(null)}
                    onPointerDown={() => setDragArmedIndex(exIdx)}
                    onPointerUp={() => setDragArmedIndex(null)}
                    className="drag-handle mt-1 hidden cursor-grab text-[var(--text-muted)] active:cursor-grabbing sm:block"
                    title="Drag to reorder"
                    aria-hidden="true"
                  >
                    <GripVertical className="h-4.5 w-4.5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <h2 className="text-base font-semibold tracking-tight sm:text-lg">
                      {ex.exercise_name}
                    </h2>

                    <p className="tabular-nums mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                      {rec.lastTopSet
                        ? `Last: ${formatWeight(rec.lastTopSet.weight_kg, unit, true)} × ${rec.lastTopSet.reps} reps${rec.lastTopSet.rir !== null ? ` @${rec.lastTopSet.rir}` : ''} (read-only)`
                        : 'No previous record yet — enter today manually'}
                    </p>
                  </div>

                  {/* Subtle icon actions */}
                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedChartIds((prev) => ({ ...prev, [ex.id]: !prev[ex.id] }))
                      }
                      aria-expanded={isChartOpen}
                      aria-label={`${isChartOpen ? 'Hide' : 'Show'} week comparison and chart for ${ex.exercise_name}`}
                      className="btn-touch flex items-center justify-center rounded-xl transition-colors"
                      style={{
                        color: isChartOpen ? 'var(--accent-emerald-text)' : 'var(--text-muted)',
                        backgroundColor: isChartOpen ? 'var(--accent-emerald-soft)' : 'transparent',
                      }}
                      title="Week comparison & chart"
                    >
                      <LineChartIcon className="h-4 w-4" aria-hidden="true" />
                    </button>
                    {exIdx > 0 && (
                      <button
                        type="button"
                        onClick={() => moveExercise(exIdx, exIdx - 1)}
                        className="btn-touch flex items-center justify-center rounded-xl sm:min-w-[36px]"
                        style={{ color: 'var(--text-muted)' }}
                        aria-label={`Move ${ex.exercise_name} up`}
                      >
                        <ArrowUp className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                    {exIdx < activeDraft.exercises.length - 1 && (
                      <button
                        type="button"
                        onClick={() => moveExercise(exIdx, exIdx + 1)}
                        className="btn-touch flex items-center justify-center rounded-xl sm:min-w-[36px]"
                        style={{ color: 'var(--text-muted)' }}
                        aria-label={`Move ${ex.exercise_name} down`}
                      >
                        <ArrowDown className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setSwapExerciseId(ex.id)
                        setPickerOpen(true)
                      }}
                      className="btn-touch flex items-center justify-center rounded-xl sm:min-w-[36px]"
                      style={{ color: 'var(--text-muted)' }}
                      aria-label={`Swap ${ex.exercise_name}`}
                      title="Swap exercise"
                    >
                      <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeDraft({
                          ...activeDraft,
                          exercises: activeDraft.exercises.filter((item) => item.id !== ex.id),
                          lastModifiedAt: new Date().toISOString(),
                        })
                      }
                      className="btn-touch flex items-center justify-center rounded-xl sm:min-w-[36px]"
                      style={{ color: 'var(--text-muted)' }}
                      aria-label={`Remove ${ex.exercise_name}`}
                      title="Remove exercise"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* 2. Clean blank manual Weight & Reps inputs */}
                <div className="scroll-x-contain mt-3.5 overflow-x-auto px-2.5 sm:px-4">
                  <table className="w-full min-w-[320px] border-separate border-spacing-y-1.5 text-left">
                    <thead>
                      <tr className="text-[11px] font-medium uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                        <th className="w-10 pb-1 text-center">Set</th>
                        <th className="w-[116px] pb-1 text-center sm:w-[132px]">Weight ({unit})</th>
                        <th className="w-[68px] pb-1 text-center sm:w-[76px]">Reps</th>
                        <th className="w-[54px] pb-1 text-center">RIR</th>
                        <th className="w-12 pb-1 text-center">Done</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ex.sets.map((s) => {
                        const badgeText =
                          s.set_type === 'warmup'
                            ? 'W'
                            : s.set_type === 'drop'
                              ? 'D'
                              : String(workingNumberMap.get(s.id) ?? s.set_number)

                        const hasPr = s.completed && (s.is_pr_weight || s.is_pr_reps || s.is_pr_e1rm)

                        return (
                          <tr
                            key={s.id}
                            className={`transition-colors ${hasPr ? 'animate-pr-pulse' : ''}`}
                            style={{
                              backgroundColor: s.completed ? 'var(--accent-emerald-soft)' : 'transparent',
                            }}
                          >
                            <td className="rounded-l-xl py-1 pl-1 text-center align-middle">
                              <button
                                type="button"
                                onClick={() => updateSet(ex.id, s.id, { set_type: nextSetType(s.set_type) })}
                                className="tabular-nums mx-auto flex h-10 w-10 items-center justify-center rounded-xl text-xs font-semibold transition-transform active:scale-95"
                                style={
                                  s.set_type === 'warmup'
                                    ? { backgroundColor: 'var(--accent-amber-soft)', color: 'var(--accent-amber-text)' }
                                    : { backgroundColor: 'var(--bg-surface-muted)', color: 'var(--text-secondary)' }
                                }
                                title="Tap to cycle set type (Working / Warm-up / Drop)"
                                aria-label={`Set ${badgeText}, ${s.set_type}. Tap to change.`}
                              >
                                {badgeText}
                              </button>
                            </td>

                            <td className="px-1 py-1 align-middle">
                              <div
                                className="flex items-center overflow-hidden rounded-xl border"
                                style={{
                                  backgroundColor: 'var(--bg-input)',
                                  borderColor: 'var(--border-subtle)',
                                }}
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateSet(ex.id, s.id, {
                                      weight_kg: stepDisplayWeight(s.weight_kg, -ex.weight_increment_kg, unit),
                                    })
                                  }
                                  className="flex h-11 w-8 shrink-0 items-center justify-center transition-opacity hover:opacity-75"
                                  style={{ color: 'var(--text-muted)' }}
                                  aria-label="Decrease weight"
                                >
                                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                                <input
                                  type="number"
                                  inputMode="decimal"
                                  step="0.5"
                                  min="0"
                                  value={s.weight_kg === 0 ? '' : fromKg(s.weight_kg, unit)}
                                  onChange={(e) => {
                                    const raw = parseFloat(e.target.value)
                                    updateSet(ex.id, s.id, {
                                      weight_kg: Number.isFinite(raw) ? toKg(Math.max(0, raw), unit) : 0,
                                    })
                                  }}
                                  placeholder="—"
                                  aria-label={`Set ${badgeText} weight in ${unit}`}
                                  className="tabular-nums h-11 w-full min-w-[44px] bg-transparent text-center text-sm font-semibold focus:outline-none"
                                  style={{ color: 'var(--text-primary)' }}
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateSet(ex.id, s.id, {
                                      weight_kg: stepDisplayWeight(s.weight_kg, ex.weight_increment_kg, unit),
                                    })
                                  }
                                  className="flex h-11 w-8 shrink-0 items-center justify-center transition-opacity hover:opacity-75"
                                  style={{ color: 'var(--text-muted)' }}
                                  aria-label="Increase weight"
                                >
                                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </td>

                            <td className="px-1 py-1 align-middle">
                              <input
                                type="number"
                                inputMode="numeric"
                                min="0"
                                max="200"
                                value={s.reps === 0 ? '' : s.reps}
                                onChange={(e) => {
                                  const raw = parseInt(e.target.value, 10)
                                  updateSet(ex.id, s.id, { reps: Number.isFinite(raw) ? Math.max(0, raw) : 0 })
                                }}
                                placeholder="—"
                                aria-label={`Set ${badgeText} reps`}
                                className="tabular-nums h-11 w-full rounded-xl border text-center text-sm font-semibold"
                                style={{
                                  backgroundColor: 'var(--bg-input)',
                                  borderColor: 'var(--border-subtle)',
                                  color: 'var(--text-primary)',
                                }}
                              />
                            </td>

                            <td className="px-1 py-1 align-middle">
                              <select
                                value={s.rir === null ? '' : String(s.rir)}
                                onChange={(e) =>
                                  updateSet(ex.id, s.id, {
                                    rir: e.target.value === '' ? null : Number(e.target.value),
                                  })
                                }
                                aria-label={`Set ${badgeText} reps in reserve`}
                                className="tabular-nums h-11 w-full rounded-xl border px-1 text-center text-xs font-medium"
                                style={{
                                  backgroundColor: 'var(--bg-input)',
                                  borderColor: 'var(--border-subtle)',
                                  color: 'var(--text-secondary)',
                                }}
                              >
                                <option value="">—</option>
                                <option value="0">0</option>
                                <option value="1">1</option>
                                <option value="2">2</option>
                                <option value="3">3</option>
                                <option value="4">4+</option>
                              </select>
                            </td>

                            <td className="rounded-r-xl py-1 pr-1 text-center align-middle">
                              <button
                                type="button"
                                onClick={() => toggleCompleteSet(ex, s)}
                                aria-pressed={s.completed}
                                aria-label={`Mark set ${badgeText} ${s.completed ? 'incomplete' : 'complete'}`}
                                className={`btn-touch mx-auto flex h-11 w-11 items-center justify-center rounded-xl border transition-transform active:scale-95 ${
                                  poppingSetId === s.id ? 'animate-set-pop' : ''
                                }`}
                                style={
                                  s.completed
                                    ? {
                                        backgroundColor: 'var(--accent-emerald)',
                                        borderColor: 'var(--accent-emerald)',
                                        color: '#FFFFFF',
                                      }
                                    : {
                                        backgroundColor: 'var(--bg-surface-muted)',
                                        borderColor: 'var(--border-subtle)',
                                        color: 'var(--text-muted)',
                                      }
                                }
                              >
                                <Check className="h-4.5 w-4.5" strokeWidth={2.5} aria-hidden="true" />
                              </button>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>

                  {/* Add / remove set */}
                  <div className="mt-2 flex items-center justify-between gap-2 px-1">
                    <button
                      type="button"
                      onClick={() => handleAddSet(ex)}
                      className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-dashed text-xs font-medium transition-opacity hover:opacity-85"
                      style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Add Set
                    </button>
                    {ex.sets.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteSet(ex, ex.sets[ex.sets.length - 1].id)}
                        className="min-h-[40px] rounded-xl px-3 text-xs transition-opacity hover:opacity-80"
                        style={{ color: 'var(--text-muted)' }}
                        aria-label={`Remove last set of ${ex.exercise_name}`}
                      >
                        Remove last
                      </button>
                    )}
                  </div>
                </div>

                {/* 3. Subtle single-line progression note + Week comparison toggle */}
                <div
                  className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2.5 text-xs"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <p
                    className="min-w-0 flex-1 leading-snug"
                    style={{
                      color:
                        liveDelta?.tone === 'emerald' || rec.status === 'increase'
                          ? 'var(--accent-emerald-text)'
                          : 'var(--accent-calm-text)',
                    }}
                  >
                    {liveDelta
                      ? liveDelta.label
                      : rec.hasRecoveryNote && rec.recoveryNote
                        ? rec.recoveryNote
                        : rec.message}
                  </p>

                  <button
                    type="button"
                    onClick={() =>
                      setExpandedChartIds((prev) => ({ ...prev, [ex.id]: !prev[ex.id] }))
                    }
                    className="inline-flex min-h-[32px] shrink-0 items-center gap-1 text-xs font-medium transition-opacity hover:opacity-80"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <span>{isChartOpen ? 'Hide weeks' : 'Weeks & Trend'}</span>
                    {isChartOpen ? (
                      <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>

                {/* 4. Expandable Read-Only Week-by-Week Comparison + Moving-Average Chart */}
                {isChartOpen && (
                  <div
                    className="space-y-4 border-t px-4 py-4"
                    style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface-elevated)' }}
                  >
                    <WeekComparisonView
                      sessions={sessions}
                      exerciseName={ex.exercise_name}
                      unit={unit}
                      blockStartDate={splitStartDate}
                    />
                    <ExerciseProgressionChart
                      sessions={sessions}
                      exerciseName={ex.exercise_name}
                      unit={unit}
                      compact
                    />
                  </div>
                )}
              </article>
            )
          })
        )}
      </div>

      {/* Add exercise + Session Notes */}
      <div className="space-y-3 pt-1">
        <button
          type="button"
          onClick={() => {
            setSwapExerciseId(null)
            setPickerOpen(true)
          }}
          className="surface-card flex min-h-[50px] w-full items-center justify-center gap-2 text-sm font-medium transition-colors hover:border-[var(--accent-emerald-border)]"
          style={{ color: 'var(--accent-emerald-text)' }}
        >
          <Plus className="h-4.5 w-4.5" aria-hidden="true" />
          Add Exercise (357+ or Create)
        </button>

        <div className="surface-card p-4">
          <label
            htmlFor="session-notes"
            className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider"
            style={{ color: 'var(--text-muted)' }}
          >
            Session Notes
          </label>
          <textarea
            id="session-notes"
            rows={2}
            value={activeDraft.notes}
            onChange={(e) => onChangeDraft({ ...activeDraft, notes: e.target.value })}
            placeholder="How did today feel? Notes carry into your history."
            className="w-full rounded-xl border px-3 py-2 text-sm"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
        </div>
      </div>

      <ExercisePickerModal
        open={pickerOpen}
        onClose={() => {
          setPickerOpen(false)
          setSwapExerciseId(null)
        }}
        title={swapExerciseId ? 'Swap Exercise' : 'Add Exercise'}
        customExercises={customExercises}
        unit={unit}
        onSelect={handlePickExercise}
        onCreateCustom={onCreateCustomExercise}
        onDeleteCustom={onDeleteCustomExercise}
      />

      <Modal
        open={confirmDiscard}
        onClose={() => setConfirmDiscard(false)}
        title="Discard Session?"
        subtitle="Unsaved entries in this session will be cleared."
        maxWidthClass="max-w-sm"
      >
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => setConfirmDiscard(false)}
            className="min-h-[44px] flex-1 rounded-xl border text-sm font-medium"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
          >
            Keep Logging
          </button>
          <button
            type="button"
            onClick={() => {
              setConfirmDiscard(false)
              onDiscardWorkout()
            }}
            className="min-h-[44px] flex-1 rounded-xl text-sm font-semibold text-white"
            style={{ backgroundColor: 'var(--accent-danger)' }}
          >
            Discard
          </button>
        </div>
      </Modal>
    </div>
  )
}

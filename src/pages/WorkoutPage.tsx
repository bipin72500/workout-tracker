import { memo, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Check,
  Clock,
  Copy,
  Dumbbell,
  Flame,
  GripVertical,
  Minus,
  Play,
  Plus,
  Sparkles,
  Trash2,
  TrendingUp,
  Trophy,
  Zap,
} from 'lucide-react'
import { ExercisePickerModal } from '../components/ExercisePickerModal'
import { Modal } from '../components/ui/Modal'
import { useToast } from '../contexts/ToastContext'
import {
  evaluateProgression,
  evaluateSetPR,
  getExerciseHistory,
  computeHistoricalRecords,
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
} from '../lib/units'
import type {
  ActiveExerciseDraft,
  ActiveSetDraft,
  ActiveWorkoutDraft,
  CustomExercise,
  ExerciseTemplate,
  MuscleGroup,
  Routine,
  SetType,
  UnitPref,
  WorkoutSession,
} from '../types/database'

interface WorkoutPageProps {
  routines: Routine[]
  sessions: WorkoutSession[]
  customExercises: CustomExercise[]
  unit: UnitPref
  defaultRestSeconds: number
  activeDraft: ActiveWorkoutDraft | null
  onChangeDraft: (draft: ActiveWorkoutDraft | null) => void
  onStartRoutine: (routine: Routine | null) => void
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
    <span className="tabular-nums inline-flex items-center gap-1 font-medium" style={{ color: 'var(--text-secondary)' }}>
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
  onGoToRoutines,
  onSeedSampleData,
  finishing,
}: WorkoutPageProps) {
  const { showToast } = useToast()
  const [pickerOpen, setPickerOpen] = useState(false)
  const [swapExerciseId, setSwapExerciseId] = useState<string | null>(null)
  const [dragArmedIndex, setDragArmedIndex] = useState<number | null>(null)
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const [seeding, setSeeding] = useState(false)
  const [poppingSetId, setPoppingSetId] = useState<string | null>(null)

  // Memoize progression evaluations so typing in a set input never recomputes unrelated exercises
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

  // Quick launcher summary stats
  const launcherStats = useMemo(() => {
    const now = Date.now()
    const sevenDaysAgo = now - 7 * 86400 * 1000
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

  // Live active workout totals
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

  const updateSet = (
    exId: string,
    setId: string,
    patch: Partial<ActiveSetDraft>
  ) => {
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
      window.setTimeout(() => setPoppingSetId((prev) => (prev === s.id ? null : prev)), 260)

      const prLabels: string[] = []
      if (prFlags.is_pr_weight) prLabels.push('Weight PR')
      if (prFlags.is_pr_reps) prLabels.push('Rep PR')
      if (prFlags.is_pr_e1rm) prLabels.push('e1RM PR')

      if (prLabels.length > 0) {
        showToast(
          `${prLabels.join(' + ')} on ${ex.exercise_name} (${formatWeight(s.weight_kg, unit, true)} × ${s.reps})!`,
          'pr',
          4600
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

  const handleCopyPreviousSet = (ex: ActiveExerciseDraft, s: ActiveSetDraft) => {
    if (!s.previous) return
    updateSet(ex.id, s.id, {
      weight_kg: s.previous.weight_kg,
      reps: s.previous.reps,
      rir: s.previous.rir,
    })
    showToast(`Copied previous: ${formatWeight(s.previous.weight_kg, unit, true)} × ${s.previous.reps}`, 'info', 2000)
  }

  const handleAddSet = (ex: ActiveExerciseDraft) => {
    const last = ex.sets[ex.sets.length - 1]
    const prevSets = getPreviousSetsForExercise(sessions, ex.exercise_name)
    const nextIdx = ex.sets.length
    const newSet: ActiveSetDraft = {
      id: `set_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      set_number: nextIdx + 1,
      set_type: 'working',
      weight_kg: last ? last.weight_kg : 0,
      reps: last ? last.reps : ex.target_rep_min,
      rir: last ? last.rir : ex.is_to_failure ? 0 : ex.target_rir,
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
      showToast('Keep at least one set or remove the exercise.', 'info', 2200)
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

  const handlePickExercise = (template: ExerciseTemplate) => {
    if (!activeDraft) return
    const prevSets = getPreviousSetsForExercise(sessions, template.name)
    const rec = evaluateProgression({
      sessions,
      exerciseName: template.name,
      targetRepMin: 8,
      targetRepMax: 12,
      targetRir: 1,
      isToFailure: false,
      weightIncrementKg: template.default_increment_kg,
      unit,
    })

    const initialSets: ActiveSetDraft[] = Array.from({ length: 3 }, (_, idx) => {
      const prev = prevSets[idx] ?? null
      return {
        id: `set_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
        set_number: idx + 1,
        set_type: 'working',
        weight_kg: rec.suggestedWeightKg ?? prev?.weight_kg ?? 0,
        reps: prev?.reps ?? 10,
        rir: prev?.rir ?? 1,
        completed: false,
        is_pr_weight: false,
        is_pr_reps: false,
        is_pr_e1rm: false,
        completed_at: null,
        previous: prev
          ? { weight_kg: prev.weight_kg, reps: prev.reps, rir: prev.rir }
          : null,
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
      showToast(`Swapped to ${template.name}`, 'info', 2200)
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
      showToast('Loaded 3 weeks of Push/Pull/Legs sample data!', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to seed sample data.', 'error')
    } finally {
      setSeeding(false)
    }
  }

  /* =====================================================================
   * LAUNCHER VIEW (No active workout)
   * ===================================================================== */
  if (!activeDraft) {
    const trainingRoutines = routines.filter((r) => !r.is_rest_day)
    return (
      <div className="space-y-6">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Ready to Train</h1>
            <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
              Double progression targets load automatically from your Supabase cloud history.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onStartRoutine(null)}
            className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white transition active:scale-[0.99]"
            style={{ backgroundColor: 'var(--accent-emerald)' }}
          >
            <Plus className="h-4.5 w-4.5" aria-hidden="true" />
            <span>Start Empty Workout</span>
          </button>
        </header>

        {/* Quick stats strip */}
        <section className="grid grid-cols-3 gap-2.5 sm:gap-3.5" aria-label="Training summary">
          <div className="surface-card p-3.5 sm:p-4">
            <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              Last 7 Days
            </span>
            <div className="tabular-nums mt-1 text-xl font-bold sm:text-2xl">
              {launcherStats.workoutsThisWeek}
            </div>
            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              sessions
            </span>
          </div>
          <div className="surface-card p-3.5 sm:p-4">
            <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              Weekly Volume
            </span>
            <div className="tabular-nums mt-1 text-xl font-bold sm:text-2xl">
              {formatVolume(launcherStats.weekVolume, unit)}
            </div>
            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              tonnage lifted
            </span>
          </div>
          <div className="surface-card p-3.5 sm:p-4">
            <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              Total PRs
            </span>
            <div className="tabular-nums mt-1 text-xl font-bold sm:text-2xl" style={{ color: 'var(--accent-emerald-text)' }}>
              {launcherStats.totalPrs}
            </div>
            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              cloud records
            </span>
          </div>
        </section>

        {/* Routines grid */}
        <section className="space-y-3" aria-labelledby="routines-launcher-heading">
          <div className="flex items-center justify-between">
            <h2 id="routines-launcher-heading" className="text-base font-semibold">
              Your Split Days
            </h2>
            <button
              type="button"
              onClick={onGoToRoutines}
              className="text-xs font-semibold hover:underline"
              style={{ color: 'var(--accent-emerald-text)' }}
            >
              Manage Splits →
            </button>
          </div>

          {trainingRoutines.length === 0 ? (
            <div className="surface-card p-6 text-center sm:p-8">
              <div
                className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl"
                style={{ backgroundColor: 'var(--accent-emerald-soft)', color: 'var(--accent-emerald)' }}
              >
                <Dumbbell className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="text-base font-semibold">No workout routines yet</h3>
              <p className="mx-auto mt-1 max-w-sm text-sm" style={{ color: 'var(--text-muted)' }}>
                Build your custom Push/Pull/Legs or Upper/Lower split, or load 3 weeks of realistic sample data to explore every chart and Auto-Coach rule right away.
              </p>
              <div className="mt-5 flex flex-col justify-center gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={handleSeed}
                  disabled={seeding}
                  className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white disabled:opacity-60"
                  style={{ backgroundColor: 'var(--accent-emerald)' }}
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>{seeding ? 'Loading Sample Data...' : 'Load 3 Weeks of Sample Data'}</span>
                </button>
                <button
                  type="button"
                  onClick={onGoToRoutines}
                  className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border px-5 text-sm font-semibold"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                >
                  Create Custom Split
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
                      className="surface-card flex items-center justify-between gap-3 p-4 opacity-80"
                    >
                      <div>
                        <span
                          className="text-[11px] font-semibold uppercase tracking-wider"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {routine.split_name} · Rest Day
                        </span>
                        <h3 className="mt-0.5 text-base font-semibold">{routine.name}</h3>
                        {routine.notes && (
                          <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                            {routine.notes}
                          </p>
                        )}
                      </div>
                      <span
                        className="shrink-0 rounded-full px-3 py-1 text-xs font-medium"
                        style={{ backgroundColor: 'var(--bg-surface-muted)', color: 'var(--text-muted)' }}
                      >
                        Recovery
                      </span>
                    </div>
                  )
                }

                const exercises = routine.exercises ?? []
                const increaseReadyCount = exercises.filter((ex) => {
                  const rec = evaluateProgression({
                    sessions,
                    exerciseName: ex.exercise_name,
                    targetRepMin: ex.target_rep_min,
                    targetRepMax: ex.target_rep_max,
                    targetRir: ex.target_rir,
                    isToFailure: ex.is_to_failure,
                    weightIncrementKg: Number(ex.weight_increment_kg),
                    unit,
                  })
                  return rec.status === 'increase'
                }).length

                const fatigueCount = exercises.filter((ex) => {
                  const rec = evaluateProgression({
                    sessions,
                    exerciseName: ex.exercise_name,
                    targetRepMin: ex.target_rep_min,
                    targetRepMax: ex.target_rep_max,
                    targetRir: ex.target_rir,
                    isToFailure: ex.is_to_failure,
                    weightIncrementKg: Number(ex.weight_increment_kg),
                    unit,
                  })
                  return rec.hasFatigueAlert
                }).length

                return (
                  <article key={routine.id} className="surface-card flex flex-col justify-between p-4 transition hover:border-[var(--border-strong)]">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                            {routine.split_name}
                          </span>
                          <h3 className="mt-0.5 text-lg font-bold tracking-tight">{routine.name}</h3>
                        </div>
                        <div className="flex flex-wrap justify-end gap-1.5">
                          {increaseReadyCount > 0 && (
                            <span
                              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                              style={{
                                backgroundColor: 'var(--accent-emerald-soft)',
                                color: 'var(--accent-emerald-text)',
                              }}
                            >
                              <TrendingUp className="h-3 w-3" aria-hidden="true" />
                              {increaseReadyCount} ready
                            </span>
                          )}
                          {fatigueCount > 0 && (
                            <span
                              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                              style={{
                                backgroundColor: 'var(--accent-amber-soft)',
                                color: 'var(--accent-amber-text)',
                              }}
                            >
                              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                              {fatigueCount} fatigue
                            </span>
                          )}
                        </div>
                      </div>

                      <ul className="mt-3 space-y-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {exercises.slice(0, 4).map((ex) => (
                          <li key={ex.id} className="flex items-center justify-between gap-2">
                            <span className="truncate">{ex.exercise_name}</span>
                            <span className="tabular-nums shrink-0" style={{ color: 'var(--text-muted)' }}>
                              {ex.target_sets} × {ex.target_rep_min}–{ex.target_rep_max}
                            </span>
                          </li>
                        ))}
                        {exercises.length > 4 && (
                          <li style={{ color: 'var(--text-muted)' }}>+{exercises.length - 4} more exercises</li>
                        )}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={() => onStartRoutine(routine)}
                      className="mt-4 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white transition active:scale-[0.99]"
                      style={{ backgroundColor: 'var(--accent-emerald)' }}
                    >
                      <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                      <span>Start {routine.name}</span>
                    </button>
                  </article>
                )
              })}
            </div>
          )}
        </section>

        {launcherStats.lastSession && (
          <section className="surface-card flex items-center justify-between gap-3 p-4">
            <div>
              <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                Last Completed Session
              </span>
              <p className="mt-0.5 text-sm font-semibold">
                {launcherStats.lastSession.routine_name} ·{' '}
                <span style={{ color: 'var(--text-muted)' }}>
                  {formatShortDate(launcherStats.lastSession.started_at)}
                </span>
              </p>
            </div>
            <div className="tabular-nums text-right text-sm font-semibold" style={{ color: 'var(--accent-emerald-text)' }}>
              {formatVolume(launcherStats.lastSession.total_volume_kg, unit)}
            </div>
          </section>
        )}
      </div>
    )
  }

  /* =====================================================================
   * ACTIVE WORKOUT LOGGER (Hero Screen)
   * ===================================================================== */
  return (
    <div className="space-y-4">
      {/* Live Session Header (solid surface on GPU layer — no expensive scroll-frame blur) */}
      <header
        className="surface-card gpu-sticky sticky top-[52px] z-20 p-3.5 shadow-md lg:top-4"
        style={{ backgroundColor: 'var(--bg-surface)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold tracking-tight">{activeDraft.routine_name}</h1>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
              <SessionElapsedClock startedAt={activeDraft.started_at} />
              <span className="tabular-nums inline-flex items-center gap-1">
                <Check className="h-3.5 w-3.5" style={{ color: 'var(--accent-emerald)' }} aria-hidden="true" />
                {liveTotals.completedSets}/{liveTotals.totalSets} sets
              </span>
              <span className="tabular-nums inline-flex items-center gap-1">
                <Flame className="h-3.5 w-3.5" style={{ color: 'var(--accent-emerald)' }} aria-hidden="true" />
                {formatVolume(liveTotals.volumeKg, unit)}
              </span>
              {liveTotals.prCount > 0 && (
                <span className="tabular-nums inline-flex items-center gap-1 font-semibold" style={{ color: 'var(--accent-emerald-text)' }}>
                  <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                  {liveTotals.prCount} PR{liveTotals.prCount > 1 ? 's' : ''}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmDiscard(true)}
              className="btn-touch rounded-xl border px-3 text-xs font-semibold transition-opacity hover:opacity-80"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
              aria-label="Discard active workout"
            >
              Discard
            </button>
            <button
              type="button"
              disabled={finishing || liveTotals.completedSets === 0}
              onClick={onFinishWorkout}
              className="btn-touch rounded-xl px-4 text-sm font-semibold text-white transition-transform active:scale-[0.98] disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent-emerald)' }}
            >
              {finishing ? 'Saving...' : 'Finish'}
            </button>
          </div>
        </div>
      </header>

      {/* Exercise Cards */}
      <div className="space-y-4">
        {activeDraft.exercises.length === 0 ? (
          <div className="surface-card p-8 text-center">
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              Add your first exercise to start logging sets.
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

            const workingNumberMap = new Map<string, number>()
            let workingCounter = 0
            for (const s of ex.sets) {
              if (s.set_type === 'working') {
                workingCounter += 1
                workingNumberMap.set(s.id, workingCounter)
              }
            }

            const bannerStyle =
              rec.status === 'increase'
                ? {
                    backgroundColor: 'var(--accent-emerald-soft)',
                    borderColor: 'var(--accent-emerald-border)',
                    color: 'var(--accent-emerald-text)',
                  }
                : rec.status === 'push_reps'
                  ? {
                      backgroundColor: 'var(--accent-info-soft)',
                      borderColor: 'rgba(59, 130, 246, 0.28)',
                      color: 'var(--accent-info-text)',
                    }
                  : rec.status === 'hold'
                    ? {
                        backgroundColor: 'var(--accent-amber-soft)',
                        borderColor: 'var(--accent-amber-border)',
                        color: 'var(--accent-amber-text)',
                      }
                    : {
                        backgroundColor: 'var(--bg-surface-muted)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-secondary)',
                      }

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
                {/* Exercise Card Header */}
                <div className="flex items-start gap-2 px-3.5 pt-3.5 sm:px-4 sm:pt-4">
                  <div
                    onMouseDown={() => setDragArmedIndex(exIdx)}
                    onMouseUp={() => setDragArmedIndex(null)}
                    onPointerDown={() => setDragArmedIndex(exIdx)}
                    onPointerUp={() => setDragArmedIndex(null)}
                    className="drag-handle mt-1 hidden cursor-grab text-[var(--text-muted)] active:cursor-grabbing sm:block"
                    title="Drag to reorder"
                    aria-hidden="true"
                  >
                    <GripVertical className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold tracking-tight sm:text-lg">
                        {ex.exercise_name}
                      </h2>
                      <span
                        className="rounded-md px-2 py-0.5 text-[11px] font-medium"
                        style={{ backgroundColor: 'var(--bg-surface-muted)', color: 'var(--text-secondary)' }}
                      >
                        {ex.muscle_group}
                      </span>
                    </div>
                    <p className="tabular-nums mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                      Target: {ex.target_sets} × {ex.target_rep_min}–{ex.target_rep_max} reps @{' '}
                      {ex.is_to_failure ? 'Failure' : `${ex.target_rir} RIR`} · Rest {ex.default_rest_seconds}s
                    </p>
                    {ex.form_notes && (
                      <p className="mt-1 text-xs italic" style={{ color: 'var(--text-muted)' }}>
                        Cue: {ex.form_notes}
                      </p>
                    )}
                  </div>

                  {/* Quick card actions */}
                  <div className="flex shrink-0 items-center gap-0.5">
                    {exIdx > 0 && (
                      <button
                        type="button"
                        onClick={() => moveExercise(exIdx, exIdx - 1)}
                        className="btn-touch flex items-center justify-center rounded-lg sm:min-w-[36px] sm:min-h-[36px]"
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
                        className="btn-touch flex items-center justify-center rounded-lg sm:min-w-[36px] sm:min-h-[36px]"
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
                      className="btn-touch flex items-center justify-center rounded-lg sm:min-w-[36px] sm:min-h-[36px]"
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
                      className="btn-touch flex items-center justify-center rounded-lg sm:min-w-[36px] sm:min-h-[36px]"
                      style={{ color: 'var(--text-muted)' }}
                      aria-label={`Remove ${ex.exercise_name}`}
                      title="Remove exercise"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Smart Auto-Coach Target Banner */}
                <div className="mt-3 space-y-2 px-3.5 sm:px-4">
                  <div
                    className="flex items-start gap-2.5 rounded-xl border px-3 py-2 text-xs leading-relaxed sm:text-[13px]"
                    style={bannerStyle}
                  >
                    {rec.status === 'increase' ? (
                      <TrendingUp className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <Zap className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    )}
                    <div>
                      <span className="font-semibold">Today&apos;s Target · {rec.headline}: </span>
                      <span>{rec.message}</span>
                    </div>
                  </div>

                  {rec.hasFatigueAlert && rec.fatigueMessage && (
                    <div
                      className="flex items-start gap-2.5 rounded-xl border px-3 py-2 text-xs leading-relaxed sm:text-[13px]"
                      style={{
                        backgroundColor: 'var(--accent-amber-soft)',
                        borderColor: 'var(--accent-amber-border)',
                        color: 'var(--accent-amber-text)',
                      }}
                      role="alert"
                    >
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{rec.fatigueMessage}</span>
                    </div>
                  )}
                </div>

                {/* Formatted Set Table */}
                <div className="scroll-x-contain mt-3 overflow-x-auto px-2 pb-3 sm:px-4 sm:pb-4">
                  <table className="w-full min-w-[340px] border-separate border-spacing-y-1.5 text-left">
                    <thead>
                      <tr className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                        <th className="w-10 pb-1 text-center">Set</th>
                        <th className="pb-1 pl-1">Prev</th>
                        <th className="w-[104px] pb-1 text-center sm:w-[118px]">{unit.toUpperCase()}</th>
                        <th className="w-[62px] pb-1 text-center sm:w-[70px]">Reps</th>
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

                        const badgeStyle =
                          s.set_type === 'warmup'
                            ? { backgroundColor: 'var(--accent-amber-soft)', color: 'var(--accent-amber-text)' }
                            : s.set_type === 'drop'
                              ? { backgroundColor: 'var(--accent-info-soft)', color: 'var(--accent-info-text)' }
                              : { backgroundColor: 'var(--bg-surface-muted)', color: 'var(--text-primary)' }

                        const hasPr = s.completed && (s.is_pr_weight || s.is_pr_reps || s.is_pr_e1rm)

                        return (
                          <tr
                            key={s.id}
                            className={`transition-colors ${hasPr ? 'animate-pr-pulse' : ''}`}
                            style={{
                              backgroundColor: s.completed ? 'var(--accent-emerald-soft)' : 'transparent',
                            }}
                          >
                            {/* Set badge (tap to cycle W / Working / D) */}
                            <td className="rounded-l-xl py-1 pl-1 text-center align-middle">
                              <button
                                type="button"
                                onClick={() => updateSet(ex.id, s.id, { set_type: nextSetType(s.set_type) })}
                                className="tabular-nums mx-auto flex h-9 w-9 items-center justify-center rounded-lg text-xs font-bold transition active:scale-95"
                                style={badgeStyle}
                                title="Tap to cycle set type (Working / Warm-up / Drop)"
                                aria-label={`Set ${badgeText}, type ${s.set_type}. Tap to change set type.`}
                              >
                                {badgeText}
                              </button>
                            </td>

                            {/* Previous cloud-logged set + Copy Previous tap */}
                            <td className="py-1 pl-1 align-middle">
                              {s.previous ? (
                                <button
                                  type="button"
                                  onClick={() => handleCopyPreviousSet(ex, s)}
                                  className="tabular-nums inline-flex min-h-[36px] items-center gap-1 rounded-lg px-1.5 text-left text-xs transition hover:opacity-100"
                                  style={{ color: 'var(--text-muted)' }}
                                  title="Tap to copy previous set"
                                  aria-label={`Copy previous ${formatWeight(s.previous.weight_kg, unit)} ${unit} times ${s.previous.reps} reps`}
                                >
                                  <span>
                                    {formatWeight(s.previous.weight_kg, unit)}×{s.previous.reps}
                                    {s.previous.rir !== null ? ` @${s.previous.rir}` : ''}
                                  </span>
                                  <Copy className="hidden h-3 w-3 opacity-60 sm:inline" aria-hidden="true" />
                                </button>
                              ) : (
                                <span className="px-1.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                                  —
                                </span>
                              )}
                              {hasPr && (
                                <div className="mt-0.5 flex flex-wrap gap-1 px-1">
                                  {s.is_pr_weight && (
                                    <span className="rounded px-1 text-[9px] font-bold uppercase" style={{ backgroundColor: 'var(--accent-emerald)', color: '#fff' }}>
                                      WT PR
                                    </span>
                                  )}
                                  {s.is_pr_reps && (
                                    <span className="rounded px-1 text-[9px] font-bold uppercase" style={{ backgroundColor: 'var(--accent-emerald)', color: '#fff' }}>
                                      REP PR
                                    </span>
                                  )}
                                  {s.is_pr_e1rm && (
                                    <span className="rounded px-1 text-[9px] font-bold uppercase" style={{ backgroundColor: 'var(--accent-emerald)', color: '#fff' }}>
                                      1RM PR
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>

                            {/* Weight input with quick - / + steppers */}
                            <td className="px-0.5 py-1 align-middle">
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
                                  className="flex h-10 w-7 shrink-0 items-center justify-center transition hover:opacity-75"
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
                                  placeholder="0"
                                  aria-label={`Set ${badgeText} weight in ${unit}`}
                                  className="tabular-nums h-10 w-full min-w-[40px] bg-transparent text-center text-sm font-semibold focus:outline-none"
                                  style={{ color: 'var(--text-primary)' }}
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateSet(ex.id, s.id, {
                                      weight_kg: stepDisplayWeight(s.weight_kg, ex.weight_increment_kg, unit),
                                    })
                                  }
                                  className="flex h-10 w-7 shrink-0 items-center justify-center transition hover:opacity-75"
                                  style={{ color: 'var(--text-muted)' }}
                                  aria-label="Increase weight"
                                >
                                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </td>

                            {/* Reps input */}
                            <td className="px-0.5 py-1 align-middle">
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
                                placeholder="0"
                                aria-label={`Set ${badgeText} reps`}
                                className="tabular-nums h-10 w-full rounded-xl border text-center text-sm font-semibold"
                                style={{
                                  backgroundColor: 'var(--bg-input)',
                                  borderColor: 'var(--border-subtle)',
                                  color: 'var(--text-primary)',
                                }}
                              />
                            </td>

                            {/* RIR select */}
                            <td className="px-0.5 py-1 align-middle">
                              <select
                                value={s.rir === null ? '' : String(s.rir)}
                                onChange={(e) =>
                                  updateSet(ex.id, s.id, {
                                    rir: e.target.value === '' ? null : Number(e.target.value),
                                  })
                                }
                                aria-label={`Set ${badgeText} reps in reserve`}
                                className="tabular-nums h-10 w-full rounded-xl border px-1 text-center text-xs font-semibold"
                                style={{
                                  backgroundColor: 'var(--bg-input)',
                                  borderColor: 'var(--border-subtle)',
                                  color: 'var(--text-primary)',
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

                            {/* Complete ✓ + Delete */}
                            <td className="rounded-r-xl py-1 pr-1 text-center align-middle">
                              <div className="flex items-center justify-center gap-0.5">
                                <button
                                  type="button"
                                  onClick={() => toggleCompleteSet(ex, s)}
                                  aria-pressed={s.completed}
                                  aria-label={`Mark set ${badgeText} as ${s.completed ? 'incomplete' : 'complete'}`}
                                  className={`btn-touch flex h-11 w-11 items-center justify-center rounded-xl border transition active:scale-95 ${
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
                                  <Check className="h-5 w-5" strokeWidth={2.5} aria-hidden="true" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>

                  {/* Footer buttons: + Add Set & remove last */}
                  <div className="mt-2 flex items-center justify-between gap-2 px-1">
                    <button
                      type="button"
                      onClick={() => handleAddSet(ex)}
                      className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-dashed text-xs font-semibold transition hover:opacity-90"
                      style={{
                        borderColor: 'var(--border-strong)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      Add Set
                    </button>
                    {ex.sets.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteSet(ex, ex.sets[ex.sets.length - 1].id)}
                        className="flex min-h-[42px] items-center justify-center gap-1 rounded-xl px-3 text-xs font-medium transition hover:opacity-80"
                        style={{ color: 'var(--text-muted)' }}
                        aria-label={`Remove last set of ${ex.exercise_name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Remove last</span>
                      </button>
                    )}
                  </div>
                </div>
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
          className="surface-card flex min-h-[50px] w-full items-center justify-center gap-2 text-sm font-semibold transition hover:border-[var(--accent-emerald-border)]"
          style={{ color: 'var(--accent-emerald-text)' }}
        >
          <Plus className="h-4.5 w-4.5" aria-hidden="true" />
          Add Exercise
        </button>

        <div className="surface-card p-3.5">
          <label htmlFor="session-notes" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Session Notes
          </label>
          <textarea
            id="session-notes"
            rows={2}
            value={activeDraft.notes}
            onChange={(e) => onChangeDraft({ ...activeDraft, notes: e.target.value })}
            placeholder="Energy level, sleep, pumps, or cues for next session..."
            className="w-full rounded-xl border px-3 py-2 text-sm"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
        </div>
      </div>

      {/* Exercise Picker / Swap Modal */}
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

      {/* Confirm Discard Modal */}
      <Modal
        open={confirmDiscard}
        onClose={() => setConfirmDiscard(false)}
        title="Discard Active Workout?"
        subtitle="Your unsaved sets in this session will be cleared."
        maxWidthClass="max-w-sm"
      >
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => setConfirmDiscard(false)}
            className="min-h-[44px] flex-1 rounded-xl border text-sm font-semibold"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
          >
            Keep Lifting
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

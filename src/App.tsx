import { useCallback, useEffect, useMemo, useState } from 'react'
import { AuthScreen } from './components/AuthScreen'
import type { DayIndicators } from './components/DateNavigator'
import { ErrorBoundary } from './components/ErrorBoundary'
import { FinishSummaryModal } from './components/FinishSummaryModal'
import { Layout } from './components/Layout'
import { RestTimerBar } from './components/RestTimerBar'
import { SetupScreen } from './components/SetupScreen'
import { PageSkeleton } from './components/ui/Skeleton'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { ThemeProvider } from './contexts/ThemeContext'
import { ToastProvider, useToast } from './contexts/ToastContext'
import { useRestTimer } from './hooks/useRestTimer'
import { getLocalDateKey, toIsoOnLocalDate } from './lib/dateUtils'
import { getPreviousSetsForExercise } from './lib/progression'
import { isSupabaseConfigured } from './lib/supabase'
import {
  clearActiveDraft,
  clearAllUserCaches,
  enqueuePendingWorkout,
  loadActiveDraft,
  loadPendingSyncQueue,
  removePendingWorkout,
  saveActiveDraft,
} from './lib/syncQueue'
import { formatWeight } from './lib/units'
import { computeTrainingWeek } from './lib/weeklyAnalytics'
import { RoutinesPage } from './pages/RoutinesPage'
import { SettingsPage } from './pages/SettingsPage'
import { TodayPage } from './pages/TodayPage'
import { TrackPage } from './pages/TrackPage'
import { WorkoutPage } from './pages/WorkoutPage'
import {
  clearSampleData,
  createCustomExercise,
  createCustomFood,
  createDietLog,
  deleteBodyMetric,
  deleteCustomExercise,
  deleteDietLog,
  deleteRoutine,
  deleteSleepLog,
  deleteWorkoutSession,
  duplicateRoutine,
  fetchBodyMetrics,
  fetchBodyweightLogs,
  fetchCustomExercises,
  fetchCustomFoods,
  fetchDietLogs,
  fetchRecoveryLogs,
  fetchRoutines,
  fetchSleepLogs,
  fetchWorkoutSessions,
  reorderRoutines,
  resetAllUserData,
  saveCompletedWorkoutDraft,
  saveRoutine,
  seedSampleData,
  updateDietLog,
  updateSingleSetLog,
  upsertBodyMetric,
  upsertRecoveryLog,
  upsertSleepLog,
  type SaveRoutineExerciseInput,
} from './services/cloudApi'
import type {
  ActiveExerciseDraft,
  ActiveSetDraft,
  ActiveWorkoutDraft,
  BodyMetric,
  BodyweightLog,
  CustomExercise,
  CustomFood,
  DietLog,
  ExerciseTemplate,
  MuscleGroup,
  NavTab,
  RecoveryLog,
  Routine,
  SessionSummaryResult,
  SleepLog,
  WorkoutSession,
} from './types/database'

function AuthenticatedApp() {
  const { user, profile, patchProfile, refreshProfile } = useAuth()
  const { showToast } = useToast()

  const userId = user!.id
  const unit = profile?.unit_pref ?? 'kg'
  const defaultRestSeconds = profile?.default_rest_seconds ?? 120
  const splitStartDate = profile?.split_start_date ?? getLocalDateKey()
  const trainingBlockName = profile?.training_block_name ?? 'Block 1'
  const heightCm = profile?.height_cm ?? null

  // Always open on Today's live local date
  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalDateKey())
  const [activeTab, setActiveTab] = useState<NavTab>('today')
  const [loadingData, setLoadingData] = useState(true)
  const [dataError, setDataError] = useState<string | null>(null)

  const [routines, setRoutines] = useState<Routine[]>([])
  const [customExercises, setCustomExercises] = useState<CustomExercise[]>([])
  const [customFoods, setCustomFoods] = useState<CustomFood[]>([])
  const [sessions, setSessions] = useState<WorkoutSession[]>([])
  const [dietLogs, setDietLogs] = useState<DietLog[]>([])
  const [sleepLogs, setSleepLogs] = useState<SleepLog[]>([])
  const [bodyMetrics, setBodyMetrics] = useState<BodyMetric[]>([])
  const [bodyweightLogs, setBodyweightLogs] = useState<BodyweightLog[]>([])
  const [recoveryLogs, setRecoveryLogs] = useState<RecoveryLog[]>([])

  const [activeDraft, setActiveDraft] = useState<ActiveWorkoutDraft | null>(() => loadActiveDraft(userId))
  const [pendingQueue, setPendingQueue] = useState<ActiveWorkoutDraft[]>(() => loadPendingSyncQueue(userId))
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  )
  const [finishing, setFinishing] = useState(false)
  const [summaryModal, setSummaryModal] = useState<SessionSummaryResult | null>(null)

  const restTimer = useRestTimer({
    soundEnabled: profile?.rest_sound_enabled ?? true,
    vibrateEnabled: profile?.rest_vibrate_enabled ?? true,
    onFinish: (exerciseLabel) => {
      showToast(`Rest complete — ready for your next set of ${exerciseLabel}!`, 'info', 4000)
    },
  })

  const refreshAllCloudData = useCallback(async () => {
    setDataError(null)
    try {
      const [r, c, cf, s, dl, sl, bm, b, rec] = await Promise.all([
        fetchRoutines(userId),
        fetchCustomExercises(userId),
        fetchCustomFoods(userId),
        fetchWorkoutSessions(userId),
        fetchDietLogs(userId),
        fetchSleepLogs(userId),
        fetchBodyMetrics(userId),
        fetchBodyweightLogs(userId),
        fetchRecoveryLogs(userId),
      ])
      setRoutines(r)
      setCustomExercises(c)
      setCustomFoods(cf)
      setSessions(s)
      setDietLogs(dl)
      setSleepLogs(sl)
      setBodyMetrics(bm)
      setBodyweightLogs(b)
      setRecoveryLogs(rec)
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Could not load cloud data. Check that supabase/schema.sql has been run.'
      setDataError(msg)
    } finally {
      setLoadingData(false)
    }
  }, [userId])

  useEffect(() => {
    void refreshAllCloudData()
  }, [refreshAllCloudData])

  // Subtle dot indicators for Month Calendar & horizontal Week Strip across all 4 pillars
  const indicatorsByDate = useMemo(() => {
    const map = new Map<string, DayIndicators>()
    const mark = (date: string, field: keyof DayIndicators) => {
      const cur = map.get(date) ?? {}
      cur[field] = true
      map.set(date, cur)
    }
    for (const s of sessions) mark(getLocalDateKey(s.started_at), 'workout')
    for (const d of dietLogs) mark(d.log_date, 'diet')
    for (const sl of sleepLogs) mark(sl.log_date, 'sleep')
    for (const r of recoveryLogs) mark(r.logged_date, 'sleep')
    for (const m of bodyMetrics) mark(m.log_date, 'body')
    for (const b of bodyweightLogs) mark(b.logged_date, 'body')
    return map
  }, [sessions, dietLogs, sleepLogs, recoveryLogs, bodyMetrics, bodyweightLogs])

  // Date-bound slices for TodayPage
  const sessionsForDate = useMemo(
    () => sessions.filter((s) => getLocalDateKey(s.started_at) === selectedDate),
    [sessions, selectedDate]
  )
  const dietLogsForDate = useMemo(
    () => dietLogs.filter((d) => d.log_date === selectedDate),
    [dietLogs, selectedDate]
  )
  const sleepLogForDate = useMemo(
    () => sleepLogs.find((s) => s.log_date === selectedDate) ?? null,
    [sleepLogs, selectedDate]
  )
  const bodyMetricForDate = useMemo(
    () => bodyMetrics.find((m) => m.log_date === selectedDate) ?? null,
    [bodyMetrics, selectedDate]
  )

  const handleChangeDraft = useCallback(
    (draft: ActiveWorkoutDraft | null) => {
      setActiveDraft(draft)
      if (draft) {
        saveActiveDraft(userId, draft)
      } else {
        clearActiveDraft(userId)
      }
    },
    [userId]
  )

  const flushSyncQueue = useCallback(async () => {
    const queue = loadPendingSyncQueue(userId)
    if (queue.length === 0) return

    let synced = 0
    for (const draft of queue) {
      try {
        await saveCompletedWorkoutDraft(userId, draft)
        removePendingWorkout(userId, draft.sessionId)
        synced += 1
      } catch {
        break
      }
    }
    setPendingQueue(loadPendingSyncQueue(userId))
    if (synced > 0) {
      showToast(`Synced ${synced} queued workout${synced > 1 ? 's' : ''} to Supabase Cloud!`, 'success')
      await refreshAllCloudData()
    }
  }, [userId, refreshAllCloudData, showToast])

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true)
      void flushSyncQueue()
    }
    const onOffline = () => setIsOnline(false)

    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [flushSyncQueue])

  // Start routine, empty session, or single exercise bound strictly to selectedDate — ZERO AUTO-FILL
  const handleStartRoutine = useCallback(
    (routine: Routine | null, initialExercise?: ExerciseTemplate) => {
      const buildDraftExercise = (spec: {
        idSuffix: string
        exercise_name: string
        muscle_group: MuscleGroup
        target_sets: number
        target_rep_min: number
        target_rep_max: number
        target_rir: number
        is_to_failure: boolean
        weight_increment_kg: number
        default_rest_seconds: number
        form_notes: string | null
      }): ActiveExerciseDraft => {
        const prevSets = getPreviousSetsForExercise(sessions, spec.exercise_name)
        const prevWorking = prevSets.filter((p) => p.set_type === 'working')

        const sets: ActiveSetDraft[] = Array.from({ length: spec.target_sets }, (_, idx) => {
          const prev = prevWorking[idx] ?? prevWorking[prevWorking.length - 1] ?? null
          return {
            id: `set_${Date.now()}_${spec.idSuffix}_${idx}`,
            set_number: idx + 1,
            set_type: 'working',
            // STRICT ZERO AUTO-FILL: inputs start blank/manual; previous is read-only reference only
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

        return {
          id: `ex_${spec.idSuffix}_${Date.now()}`,
          exercise_name: spec.exercise_name,
          muscle_group: spec.muscle_group,
          target_sets: spec.target_sets,
          target_rep_min: spec.target_rep_min,
          target_rep_max: spec.target_rep_max,
          target_rir: spec.target_rir,
          is_to_failure: spec.is_to_failure,
          weight_increment_kg: spec.weight_increment_kg,
          default_rest_seconds: spec.default_rest_seconds,
          form_notes: spec.form_notes,
          sets,
        }
      }

      let exercises: ActiveExerciseDraft[] = []
      if (routine) {
        exercises = (routine.exercises ?? []).map((ex) =>
          buildDraftExercise({
            idSuffix: ex.id,
            exercise_name: ex.exercise_name,
            muscle_group: ex.muscle_group,
            target_sets: ex.target_sets,
            target_rep_min: ex.target_rep_min,
            target_rep_max: ex.target_rep_max,
            target_rir: ex.target_rir,
            is_to_failure: ex.is_to_failure,
            weight_increment_kg: Number(ex.weight_increment_kg),
            default_rest_seconds: ex.default_rest_seconds,
            form_notes: ex.form_notes,
          })
        )
      } else if (initialExercise) {
        exercises = [
          buildDraftExercise({
            idSuffix: 'quick',
            exercise_name: initialExercise.name,
            muscle_group: initialExercise.muscle_group,
            target_sets: 3,
            target_rep_min: 8,
            target_rep_max: 12,
            target_rir: 1,
            is_to_failure: false,
            weight_increment_kg: initialExercise.default_increment_kg,
            default_rest_seconds: defaultRestSeconds,
            form_notes: initialExercise.notes ?? null,
          }),
        ]
      }

      const startedAt = toIsoOnLocalDate(selectedDate)
      const trainingWeek = computeTrainingWeek(selectedDate, splitStartDate)

      const draft: ActiveWorkoutDraft = {
        sessionId: `draft_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        routine_id: routine?.id ?? null,
        routine_name: routine?.name ?? (initialExercise ? initialExercise.name : 'Workout Session'),
        started_at: startedAt,
        notes: '',
        training_block_name: trainingBlockName,
        training_week: trainingWeek,
        block_start_date: splitStartDate,
        exercises,
        pendingSync: false,
        lastModifiedAt: new Date().toISOString(),
      }
      handleChangeDraft(draft)
      setActiveTab('workout')
    },
    [sessions, defaultRestSeconds, selectedDate, splitStartDate, trainingBlockName, handleChangeDraft]
  )

  const handleFinishWorkout = async () => {
    if (!activeDraft) return
    setFinishing(true)
    const durationSeconds = Math.max(
      1,
      Math.floor((Date.now() - new Date(activeDraft.lastModifiedAt || activeDraft.started_at).getTime()) / 1000)
    )

    let totalVolumeKg = 0
    let completedSets = 0
    const prAchievements: SessionSummaryResult['prAchievements'] = []
    const progressionWins: string[] = []

    for (const ex of activeDraft.exercises) {
      const workingDone = ex.sets.filter((s) => s.completed && s.set_type === 'working')
      for (const s of ex.sets) {
        if (!s.completed) continue
        completedSets += 1
        if (s.set_type !== 'warmup') totalVolumeKg += s.weight_kg * s.reps
        if (s.is_pr_weight) {
          prAchievements.push({
            exerciseName: ex.exercise_name,
            kind: 'Weight PR',
            detail: `${formatWeight(s.weight_kg, unit, true)} × ${s.reps}`,
          })
        }
        if (s.is_pr_reps) {
          prAchievements.push({
            exerciseName: ex.exercise_name,
            kind: 'Rep PR',
            detail: `${formatWeight(s.weight_kg, unit, true)} × ${s.reps}`,
          })
        }
        if (s.is_pr_e1rm) {
          prAchievements.push({
            exerciseName: ex.exercise_name,
            kind: 'e1RM PR',
            detail: `${formatWeight(s.weight_kg, unit, true)} × ${s.reps}`,
          })
        }
      }

      if (workingDone.length > 0 && workingDone.every((s) => s.reps >= ex.target_rep_max)) {
        progressionWins.push(
          `${ex.exercise_name}: Ready to add +${formatWeight(ex.weight_increment_kg, unit, true)} next session.`
        )
      }
    }

    let savedOfflineQueued = false
    try {
      await saveCompletedWorkoutDraft(userId, activeDraft)
      await refreshAllCloudData()
    } catch {
      enqueuePendingWorkout(userId, activeDraft)
      setPendingQueue(loadPendingSyncQueue(userId))
      savedOfflineQueued = true
    } finally {
      restTimer.skipTimer()
      handleChangeDraft(null)
      setFinishing(false)
      setSummaryModal({
        sessionId: activeDraft.sessionId,
        routineName: activeDraft.routine_name,
        durationSeconds,
        totalVolumeKg,
        completedSets,
        prAchievements,
        progressionWins,
        savedOfflineQueued,
      })
    }
  }

  const handleSaveRoutine = async (input: {
    id?: string
    name: string
    split_name: string
    day_order: number
    is_rest_day: boolean
    notes: string | null
    exercises: SaveRoutineExerciseInput[]
  }) => {
    await saveRoutine(userId, input)
    setRoutines(await fetchRoutines(userId))
  }

  const handleCreateCustomExercise = async (input: {
    name: string
    muscle_group: MuscleGroup
    equipment: string
    default_increment_kg: number
    notes?: string
  }) => {
    const created = await createCustomExercise(userId, input)
    setCustomExercises((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)))
    return created
  }

  const handleDeleteCustomExercise = async (id: string) => {
    await deleteCustomExercise(userId, id)
    setCustomExercises((prev) => prev.filter((c) => c.id !== id))
  }

  return (
    <Layout
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      hasActiveWorkout={Boolean(activeDraft)}
      isOnline={isOnline}
      pendingSyncCount={pendingQueue.length}
      onRetrySync={() => void flushSyncQueue()}
    >
      {dataError && (
        <div
          className="mb-4 rounded-xl border p-3.5 text-sm"
          style={{
            backgroundColor: 'var(--accent-amber-soft)',
            borderColor: 'var(--accent-amber-border)',
            color: 'var(--accent-amber-text)',
          }}
          role="alert"
        >
          <p className="font-semibold">Cloud database notice</p>
          <p className="mt-1 text-xs leading-relaxed opacity-90">{dataError}</p>
          <button
            type="button"
            onClick={() => void refreshAllCloudData()}
            className="mt-2 min-h-[36px] rounded-lg border px-3 text-xs font-semibold"
            style={{ borderColor: 'var(--accent-amber-border)' }}
          >
            Retry Sync
          </button>
        </div>
      )}

      {loadingData ? (
        <PageSkeleton />
      ) : (
        <>
          {activeTab === 'today' && (
            <ErrorBoundary compact label="Today">
              <TodayPage
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              indicatorsByDate={indicatorsByDate}
              profile={profile}
              unit={unit}
              splitStartDate={splitStartDate}
              trainingBlockName={trainingBlockName}
              routines={routines}
              activeDraft={activeDraft}
              sessionsForDate={sessionsForDate}
              dietLogsForDate={dietLogsForDate}
              customFoods={customFoods}
              sleepLogForDate={sleepLogForDate}
              bodyMetricForDate={bodyMetricForDate}
              onOpenWorkout={(routine) => {
                if (routine) handleStartRoutine(routine)
                else setActiveTab('workout')
              }}
              onResumeActiveWorkout={() => setActiveTab('workout')}
              onAddDietLog={async (input) => {
                const created = await createDietLog(userId, input)
                setDietLogs((prev) => [...prev, created])
              }}
              onUpdateDietLog={async (id, patch) => {
                const updated = await updateDietLog(userId, id, patch)
                setDietLogs((prev) => prev.map((d) => (d.id === id ? updated : d)))
              }}
              onDeleteDietLog={async (id) => {
                await deleteDietLog(userId, id)
                setDietLogs((prev) => prev.filter((d) => d.id !== id))
              }}
              onCreateCustomFood={async (input) => {
                const created = await createCustomFood(userId, input)
                setCustomFoods((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)))
                return created
              }}
              onSaveSleepLog={async (input) => {
                const saved = await upsertSleepLog(userId, input)
                setSleepLogs((prev) => {
                  const rest = prev.filter((s) => s.log_date !== saved.log_date)
                  return [saved, ...rest].sort((a, b) => b.log_date.localeCompare(a.log_date))
                })
              }}
              onDeleteSleepLog={async (id) => {
                await deleteSleepLog(userId, id)
                setSleepLogs((prev) => prev.filter((s) => s.id !== id))
              }}
              onSaveBodyMetric={async (input) => {
                const saved = await upsertBodyMetric(userId, input)
                setBodyMetrics((prev) => {
                  const rest = prev.filter((m) => m.log_date !== saved.log_date)
                  return [saved, ...rest].sort((a, b) => b.log_date.localeCompare(a.log_date))
                })
              }}
              onDeleteBodyMetric={async (id) => {
                await deleteBodyMetric(userId, id)
                setBodyMetrics((prev) => prev.filter((m) => m.id !== id))
              }}
            />
            </ErrorBoundary>
          )}

          {activeTab === 'workout' && (
            <ErrorBoundary compact label="Workout">
              <WorkoutPage
              selectedDate={selectedDate}
              onChangeDate={() => setActiveTab('today')}
              routines={routines}
              sessions={sessions}
              customExercises={customExercises}
              recoveryLogs={recoveryLogs}
              bodyweightLogs={bodyweightLogs}
              splitStartDate={splitStartDate}
              trainingBlockName={trainingBlockName}
              heightCm={heightCm}
              unit={unit}
              defaultRestSeconds={defaultRestSeconds}
              activeDraft={activeDraft}
              onChangeDraft={handleChangeDraft}
              onStartRoutine={handleStartRoutine}
              onFinishWorkout={handleFinishWorkout}
              onDiscardWorkout={() => {
                restTimer.skipTimer()
                handleChangeDraft(null)
                showToast('Workout discarded', 'info', 2000)
              }}
              onSetCompleted={(secs, exName) => restTimer.startTimer(secs, exName)}
              onCreateCustomExercise={handleCreateCustomExercise}
              onDeleteCustomExercise={handleDeleteCustomExercise}
              onSaveRecoveryLog={async (input) => {
                await upsertRecoveryLog(userId, input)
                setRecoveryLogs(await fetchRecoveryLogs(userId))
              }}
              onStartNewBlock={async (name, startDate) => {
                await patchProfile({ training_block_name: name, split_start_date: startDate })
                showToast(`Started ${name}`, 'success')
              }}
              onGoToRoutines={() => setActiveTab('routines')}
              onSeedSampleData={async () => {
                await seedSampleData(userId)
                await refreshAllCloudData()
              }}
              finishing={finishing}
            />
            </ErrorBoundary>
          )}

          {activeTab === 'routines' && (
            <ErrorBoundary compact label="Splits">
              <RoutinesPage
              routines={routines}
              customExercises={customExercises}
              unit={unit}
              defaultRestSeconds={defaultRestSeconds}
              splitStartDate={splitStartDate}
              trainingBlockName={trainingBlockName}
              onStartNewBlock={async (name, startDate) => {
                await patchProfile({ training_block_name: name, split_start_date: startDate })
                showToast(`Updated plan: ${name}`, 'success')
              }}
              onSaveRoutine={handleSaveRoutine}
              onDuplicateRoutine={async (r) => {
                await duplicateRoutine(userId, r, routines.length)
                setRoutines(await fetchRoutines(userId))
              }}
              onReorderRoutines={async (orderedIds) => {
                await reorderRoutines(userId, orderedIds)
                setRoutines(await fetchRoutines(userId))
              }}
              onDeleteRoutine={async (id) => {
                await deleteRoutine(userId, id)
                setRoutines((prev) => prev.filter((r) => r.id !== id))
              }}
              onStartRoutine={handleStartRoutine}
              onCreateCustomExercise={handleCreateCustomExercise}
              onDeleteCustomExercise={handleDeleteCustomExercise}
            />
            </ErrorBoundary>
          )}

          {activeTab === 'track' && (
            <ErrorBoundary compact label="Track">
              <TrackPage
              sessions={sessions}
              routines={routines}
              customExercises={customExercises}
              customFoods={customFoods}
              dietLogs={dietLogs}
              sleepLogs={sleepLogs}
              recoveryLogs={recoveryLogs}
              bodyMetrics={bodyMetrics}
              bodyweightLogs={bodyweightLogs}
              profileHeightCm={heightCm}
              macroTargets={{
                calories: profile?.daily_calories_target,
                protein_g: profile?.daily_protein_target_g,
              }}
              blockStartDate={splitStartDate}
              trainingBlockName={trainingBlockName}
              unit={unit}
              onJumpToDate={(dateKey) => {
                setSelectedDate(dateKey)
                setActiveTab('today')
              }}
              onInlineEditSet={async (sessionId, setId, patch) => {
                const previous = sessions
                let nextVolumeKg = 0
                const optimistic = sessions.map((session) => {
                  if (session.id !== sessionId) return session
                  let volume = 0
                  const exercises = (session.exercises ?? []).map((ex) => ({
                    ...ex,
                    sets: (ex.sets ?? []).map((st) => {
                      const next = st.id === setId ? { ...st, ...patch } : st
                      if (next.completed && next.set_type !== 'warmup') {
                        volume += next.weight_kg * next.reps
                      }
                      return next
                    }),
                  }))
                  nextVolumeKg = Math.round(volume * 100) / 100
                  return { ...session, total_volume_kg: nextVolumeKg, exercises }
                })
                setSessions(optimistic)
                try {
                  await updateSingleSetLog(userId, setId, sessionId, patch, nextVolumeKg)
                  showToast('Saved', 'success', 1400)
                } catch (err) {
                  setSessions(previous)
                  showToast(
                    err instanceof Error ? `Reverted — ${err.message}` : 'Sync failed — change reverted.',
                    'error',
                    3500
                  )
                }
              }}
              onDeleteSession={async (id) => {
                await deleteWorkoutSession(userId, id)
                setSessions((prev) => prev.filter((s) => s.id !== id))
              }}
              onDeleteDietLog={async (id) => {
                await deleteDietLog(userId, id)
                setDietLogs((prev) => prev.filter((d) => d.id !== id))
              }}
              onDeleteSleepLog={async (id) => {
                await deleteSleepLog(userId, id)
                setSleepLogs((prev) => prev.filter((s) => s.id !== id))
              }}
              onDeleteBodyMetric={async (id) => {
                await deleteBodyMetric(userId, id)
                setBodyMetrics((prev) => prev.filter((m) => m.id !== id))
              }}
            />
            </ErrorBoundary>
          )}

          {activeTab === 'settings' && (
            <ErrorBoundary compact label="Settings">
              <SettingsPage
              routines={routines}
              customExercises={customExercises}
              customFoods={customFoods}
              sessions={sessions}
              dietLogs={dietLogs}
              sleepLogs={sleepLogs}
              bodyMetrics={bodyMetrics}
              bodyweightLogs={bodyweightLogs}
              recoveryLogs={recoveryLogs}
              onSeedSampleData={async () => {
                await seedSampleData(userId)
                await refreshAllCloudData()
              }}
              onClearSampleData={async () => {
                await clearSampleData(userId)
                await refreshAllCloudData()
              }}
              onResetAllData={async () => {
                await resetAllUserData(userId)
                clearAllUserCaches(userId)
                restTimer.skipTimer()
                setRoutines([])
                setCustomExercises([])
                setCustomFoods([])
                setSessions([])
                setDietLogs([])
                setSleepLogs([])
                setBodyMetrics([])
                setBodyweightLogs([])
                setRecoveryLogs([])
                setActiveDraft(null)
                setPendingQueue([])
                setSummaryModal(null)
                setDataError(null)
                setSelectedDate(getLocalDateKey())
                await refreshProfile()
                showToast('All personal data cleared — fresh start ready.', 'success', 3200)
              }}
            />
            </ErrorBoundary>
          )}
        </>
      )}

      <RestTimerBar
        isActive={restTimer.isActive}
        remainingSeconds={restTimer.remainingSeconds}
        progress={restTimer.progress}
        label={restTimer.label}
        onAdjust={restTimer.adjustTimer}
        onSkip={restTimer.skipTimer}
      />

      <FinishSummaryModal
        summary={summaryModal}
        unit={unit}
        onClose={() => setSummaryModal(null)}
        onViewHistory={() => {
          setSummaryModal(null)
          setActiveTab('track')
        }}
      />
    </Layout>
  )
}

function AppGate() {
  const { user, loading } = useAuth()

  if (!isSupabaseConfigured) {
    return <SetupScreen />
  }

  if (loading) {
    return (
      <main
        className="flex min-h-dvh items-center justify-center p-6"
        style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
      >
        <div className="flex flex-col items-center gap-3">
          <img src="/icon.svg" alt="" className="h-12 w-12 rounded-2xl" />
          <p className="text-sm font-medium" style={{ color: 'var(--text-muted)' }}>
            Connecting to Supabase Cloud...
          </p>
        </div>
      </main>
    )
  }

  if (!user) {
    return <AuthScreen />
  }

  return <AuthenticatedApp />
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <AppGate />
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  )
}

import { useCallback, useEffect, useState } from 'react'
import { AuthScreen } from './components/AuthScreen'
import { FinishSummaryModal } from './components/FinishSummaryModal'
import { Layout } from './components/Layout'
import { RestTimerBar } from './components/RestTimerBar'
import { SetupScreen } from './components/SetupScreen'
import { PageSkeleton } from './components/ui/Skeleton'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { ThemeProvider } from './contexts/ThemeContext'
import { ToastProvider, useToast } from './contexts/ToastContext'
import { useRestTimer } from './hooks/useRestTimer'
import { evaluateProgression, getPreviousSetsForExercise } from './lib/progression'
import { isSupabaseConfigured } from './lib/supabase'
import {
  clearActiveDraft,
  enqueuePendingWorkout,
  loadActiveDraft,
  loadPendingSyncQueue,
  removePendingWorkout,
  saveActiveDraft,
} from './lib/syncQueue'
import { formatWeight } from './lib/units'
import { HistoryPage } from './pages/HistoryPage'
import { ProgressPage } from './pages/ProgressPage'
import { RoutinesPage } from './pages/RoutinesPage'
import { SettingsPage } from './pages/SettingsPage'
import { WorkoutPage } from './pages/WorkoutPage'
import {
  clearSampleData,
  createCustomExercise,
  deleteBodyweightLog,
  deleteCustomExercise,
  deleteRoutine,
  deleteWorkoutSession,
  duplicateRoutine,
  fetchBodyweightLogs,
  fetchCustomExercises,
  fetchRoutines,
  fetchWorkoutSessions,
  reorderRoutines,
  saveCompletedWorkoutDraft,
  saveRoutine,
  seedSampleData,
  updateSessionNotesAndSets,
  upsertBodyweightLog,
  type SaveRoutineExerciseInput,
} from './services/cloudApi'
import type {
  ActiveExerciseDraft,
  ActiveSetDraft,
  ActiveWorkoutDraft,
  BodyweightLog,
  CustomExercise,
  MuscleGroup,
  NavTab,
  Routine,
  SessionSummaryResult,
  WorkoutSession,
} from './types/database'

function AuthenticatedApp() {
  const { user, profile } = useAuth()
  const { showToast } = useToast()

  const userId = user!.id
  const unit = profile?.unit_pref ?? 'kg'
  const defaultRestSeconds = profile?.default_rest_seconds ?? 120

  const [activeTab, setActiveTab] = useState<NavTab>('workout')
  const [loadingData, setLoadingData] = useState(true)
  const [dataError, setDataError] = useState<string | null>(null)

  const [routines, setRoutines] = useState<Routine[]>([])
  const [customExercises, setCustomExercises] = useState<CustomExercise[]>([])
  const [sessions, setSessions] = useState<WorkoutSession[]>([])
  const [bodyweightLogs, setBodyweightLogs] = useState<BodyweightLog[]>([])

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
      const [r, c, s, b] = await Promise.all([
        fetchRoutines(userId),
        fetchCustomExercises(userId),
        fetchWorkoutSessions(userId),
        fetchBodyweightLogs(userId),
      ])
      setRoutines(r)
      setCustomExercises(c)
      setSessions(s)
      setBodyweightLogs(b)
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

  // Persist active workout draft strictly in memory + sessionStorage during workout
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

  // Flush queued workouts when reconnecting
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
        // leave remaining items queued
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

  // Start routine or empty workout with smart Auto-Coach pre-fills
  const handleStartRoutine = useCallback(
    (routine: Routine | null) => {
      const exercises: ActiveExerciseDraft[] = routine
        ? (routine.exercises ?? []).map((ex) => {
            const prevSets = getPreviousSetsForExercise(sessions, ex.exercise_name)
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

            const sets: ActiveSetDraft[] = Array.from({ length: ex.target_sets }, (_, idx) => {
              const prevWorking = prevSets.filter((p) => p.set_type === 'working')
              const prev = prevWorking[idx] ?? prevWorking[prevWorking.length - 1] ?? null
              const suggestedWt = rec.suggestedWeightKg ?? prev?.weight_kg ?? 0
              const suggestedReps =
                rec.status === 'increase' ? ex.target_rep_min : prev?.reps ?? ex.target_rep_min

              return {
                id: `set_${Date.now()}_${ex.id}_${idx}`,
                set_number: idx + 1,
                set_type: 'working',
                weight_kg: suggestedWt,
                reps: suggestedReps,
                rir: ex.is_to_failure ? 0 : ex.target_rir,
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

            return {
              id: `ex_${ex.id}_${Date.now()}`,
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
              sets,
            }
          })
        : []

      const draft: ActiveWorkoutDraft = {
        sessionId: `draft_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        routine_id: routine?.id ?? null,
        routine_name: routine?.name ?? 'Custom Workout',
        started_at: new Date().toISOString(),
        notes: '',
        exercises,
        pendingSync: false,
        lastModifiedAt: new Date().toISOString(),
      }
      handleChangeDraft(draft)
      setActiveTab('workout')
      showToast(`Started ${draft.routine_name}`, 'info', 2200)
    },
    [sessions, unit, handleChangeDraft, showToast]
  )

  const handleFinishWorkout = async () => {
    if (!activeDraft) return
    setFinishing(true)
    const durationSeconds = Math.max(
      1,
      Math.floor((Date.now() - new Date(activeDraft.started_at).getTime()) / 1000)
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
          `${ex.exercise_name}: Ready to add +${formatWeight(ex.weight_increment_kg, unit, true)} next session!`
        )
      }
    }

    let savedOfflineQueued = false
    try {
      await saveCompletedWorkoutDraft(userId, activeDraft)
      await refreshAllCloudData()
    } catch {
      // Weak gym signal: queue safely in sessionStorage until reconnect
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
          <p className="mt-1 text-xs leading-relaxed opacity-90">
            {dataError}
          </p>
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
          {activeTab === 'workout' && (
            <WorkoutPage
              routines={routines}
              sessions={sessions}
              customExercises={customExercises}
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
              onGoToRoutines={() => setActiveTab('routines')}
              onSeedSampleData={async () => {
                await seedSampleData(userId)
                await refreshAllCloudData()
              }}
              finishing={finishing}
            />
          )}

          {activeTab === 'routines' && (
            <RoutinesPage
              routines={routines}
              customExercises={customExercises}
              unit={unit}
              defaultRestSeconds={defaultRestSeconds}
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
          )}

          {activeTab === 'progress' && (
            <ProgressPage
              sessions={sessions}
              bodyweightLogs={bodyweightLogs}
              unit={unit}
              onAddBodyweight={async (input) => {
                await upsertBodyweightLog(userId, input)
                setBodyweightLogs(await fetchBodyweightLogs(userId))
              }}
              onDeleteBodyweight={async (id) => {
                await deleteBodyweightLog(userId, id)
                setBodyweightLogs((prev) => prev.filter((b) => b.id !== id))
              }}
            />
          )}

          {activeTab === 'history' && (
            <HistoryPage
              sessions={sessions}
              unit={unit}
              onUpdateSession={async (session, notes, editedSets) => {
                await updateSessionNotesAndSets(userId, session, notes, editedSets)
                setSessions(await fetchWorkoutSessions(userId))
              }}
              onDeleteSession={async (sessionId) => {
                await deleteWorkoutSession(userId, sessionId)
                setSessions((prev) => prev.filter((s) => s.id !== sessionId))
              }}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsPage
              routines={routines}
              customExercises={customExercises}
              sessions={sessions}
              bodyweightLogs={bodyweightLogs}
              onSeedSampleData={async () => {
                await seedSampleData(userId)
                await refreshAllCloudData()
              }}
              onClearSampleData={async () => {
                await clearSampleData(userId)
                await refreshAllCloudData()
              }}
            />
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
          setActiveTab('history')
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
        className="flex min-h-screen items-center justify-center p-6"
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

import { useCallback, useEffect, useMemo, useState } from 'react'
import { AuthScreen } from './components/AuthScreen'
import { ErrorBoundary } from './components/ErrorBoundary'
import { Layout } from './components/Layout'
import { SetupScreen } from './components/SetupScreen'
import { SwUpdateBanner } from './components/SwUpdateBanner'
import { SyncQueueModal } from './components/SyncQueueModal'
import { PageSkeleton } from './components/ui/Skeleton'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { ThemeProvider } from './contexts/ThemeContext'
import { ToastProvider, useToast } from './contexts/ToastContext'
import { useOfflineSync } from './hooks/useOfflineSync'
import { listLocalDraftsForUser } from './lib/draftStorage'
import {
  buildBackupJson,
  buildSessionsCsv,
  makeBackupFilename,
  triggerFileDownload,
} from './lib/exportBackup'
import { isSetUnchanged } from './lib/smartFilter'
import { isSupabaseConfigured } from './lib/supabase'
import { applyQueuedMutationsToSessions, createClientId } from './lib/syncQueue'
import { HistoryPage } from './pages/HistoryPage'
import { LogPage } from './pages/LogPage'
import { ProgressPage } from './pages/ProgressPage'
import { SplitPage } from './pages/SplitPage'
import {
  createWorkoutDay,
  deleteWorkoutDay,
  fetchSessionsWithSets,
  fetchWorkoutDays,
  updateWorkoutDay,
} from './services/logbookApi'
import type { NavTab, UnitPref, WorkoutDay, WorkoutSession, WorkoutSet } from './types/database'

function readUnitPref(userId: string): UnitPref {
  try {
    const val = window.localStorage.getItem(`ironlog_unit_${userId}`)
    if (val === 'lbs' || val === 'kg') return val
  } catch {
    // ignore
  }
  return 'kg'
}

function sortSessions(list: WorkoutSession[]): WorkoutSession[] {
  return [...list].sort(
    (a, b) => b.log_date.localeCompare(a.log_date) || b.created_at.localeCompare(a.created_at)
  )
}

function LogbookApp({ userId, userEmail }: { userId: string; userEmail: string | null }) {
  const { signOut } = useAuth()
  const { showToast } = useToast()

  const [activeTab, setActiveTab] = useState<NavTab>('log')
  const [logView, setLogView] = useState<'log' | 'history'>('log')
  const [unit, setUnit] = useState<UnitPref>(() => readUnitPref(userId))
  const [days, setDays] = useState<WorkoutDay[]>([])
  const [serverSessions, setServerSessions] = useState<WorkoutSession[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [syncModalOpen, setSyncModalOpen] = useState(false)
  const [unsavedDraftCount, setUnsavedDraftCount] = useState(
    () => listLocalDraftsForUser(userId).length
  )

  const refresh = useCallback(async () => {
    setError(null)
    try {
      const [d, s] = await Promise.all([
        fetchWorkoutDays(userId),
        fetchSessionsWithSets(userId),
      ])
      setDays(d)
      setServerSessions(s)
    } catch (err) {
      // If offline with cached/queued workouts, keep UI usable quietly
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setError(null)
      } else {
        setError(
          err instanceof Error
            ? err.message
            : 'Could not load your logbook. Verify supabase/schema.sql has been run.'
        )
      }
    } finally {
      setLoading(false)
    }
  }, [userId])

  const sync = useOfflineSync({
    userId,
    onSynced: () => {
      void refresh()
    },
    onPermanentError: (_m, message) => {
      showToast(`Sync needs attention: ${message}`, 'warning', 4500)
    },
  })

  useEffect(() => {
    void refresh()
  }, [refresh])

  // Merged projection: server snapshot + user-scoped offline queue overlay
  const sessions = useMemo(
    () => applyQueuedMutationsToSessions(serverSessions, sync.queue),
    [serverSessions, sync.queue]
  )

  const handleToggleUnit = () => {
    setUnit((prev) => {
      const next: UnitPref = prev === 'kg' ? 'lbs' : 'kg'
      try {
        window.localStorage.setItem(`ironlog_unit_${userId}`, next)
      } catch {
        // ignore
      }
      showToast(`Units switched to ${next.toUpperCase()}`, 'info', 1400)
      return next
    })
  }

  const handleSignOut = async () => {
    try {
      await signOut()
      setDays([])
      setServerSessions([])
      showToast('Signed out', 'info', 1600)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not sign out.', 'error')
    }
  }

  const handleExportJson = () => {
    const drafts = listLocalDraftsForUser(userId)
    const backup = buildBackupJson(days, sessions, unit, drafts)
    triggerFileDownload(
      makeBackupFilename('json'),
      JSON.stringify(backup, null, 2),
      'application/json'
    )
    showToast(`Exported ${sessions.length} session${sessions.length === 1 ? '' : 's'} (JSON)`, 'success', 2000)
  }

  const handleExportCsv = () => {
    const csv = buildSessionsCsv(sessions)
    triggerFileDownload(makeBackupFilename('csv'), csv, 'text/csv;charset=utf-8')
    showToast(`Exported ${sessions.length} session${sessions.length === 1 ? '' : 's'} (CSV)`, 'success', 2000)
  }

  const handleSyncNow = async () => {
    const res = await sync.flushQueue({ forceFailed: true })
    if (res.synced > 0) {
      showToast(`Synced ${res.synced} item${res.synced === 1 ? '' : 's'}`, 'success', 2000)
    } else if (!sync.isOnline) {
      showToast('Still offline — will sync when connected.', 'info', 2200)
    }
  }

  return (
    <Layout
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      unit={unit}
      onToggleUnit={handleToggleUnit}
      userEmail={userEmail}
      onSignOut={() => void handleSignOut()}
      isOnline={sync.isOnline}
      isSyncing={sync.isSyncing}
      pendingCount={sync.pendingCount}
      failedCount={sync.failedCount}
      unsavedDraftCount={unsavedDraftCount}
      onOpenSyncQueue={() => setSyncModalOpen(true)}
      onSyncNow={handleSyncNow}
      onExportJson={handleExportJson}
      onExportCsv={handleExportCsv}
      hasSessions={sessions.length > 0}
    >
      {error && (
        <div
          className="mb-4 rounded-xl border p-3.5 text-xs"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-primary)',
          }}
          role="alert"
        >
          <p className="font-semibold">Cloud sync issue</p>
          <p className="mt-1" style={{ color: 'var(--text-muted)' }}>
            {error}
          </p>
          <button
            type="button"
            onClick={() => void refresh()}
            className="mt-2 min-h-[44px] rounded-xl border px-4 text-xs font-medium transition active:scale-[0.98]"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <PageSkeleton />
      ) : (
        <>
          {activeTab === 'log' && (
            <div className="space-y-5">
              {/* Clean segmented switch inside Log tab: Log | History */}
              <div
                className="grid grid-cols-2 rounded-2xl border p-1"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
                role="tablist"
                aria-label="Log view"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={logView === 'log'}
                  onClick={() => setLogView('log')}
                  className="min-h-[44px] rounded-xl text-sm font-medium transition active:scale-[0.98]"
                  style={
                    logView === 'log'
                      ? {
                          backgroundColor: 'var(--bg-surface-muted)',
                          color: 'var(--text-primary)',
                        }
                      : { color: 'var(--text-muted)' }
                  }
                >
                  Log Workout
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={logView === 'history'}
                  onClick={() => setLogView('history')}
                  className="tabular-nums min-h-[44px] rounded-xl text-sm font-medium transition active:scale-[0.98]"
                  style={
                    logView === 'history'
                      ? {
                          backgroundColor: 'var(--bg-surface-muted)',
                          color: 'var(--text-primary)',
                        }
                      : { color: 'var(--text-muted)' }
                  }
                >
                  History{sessions.length > 0 ? ` (${sessions.length})` : ''}
                </button>
              </div>

              {logView === 'log' ? (
                <ErrorBoundary compact label="Log">
                  <LogPage
                    userId={userId}
                    days={days}
                    sessions={sessions}
                    unit={unit}
                    onDraftCountChange={setUnsavedDraftCount}
                    onSaveSession={async (input) => {
                      const sessionId = createClientId()
                      const nowIso = new Date().toISOString()
                      const payload = {
                        id: sessionId,
                        log_date: input.log_date,
                        day_name: input.day_name.trim(),
                        week_number: input.week_number,
                        created_at: nowIso,
                        sets: input.sets.map((st) => ({
                          id: createClientId(),
                          exercise_name: st.exercise_name.trim(),
                          set_number: st.set_number,
                          weight: st.weight,
                          reps: st.reps,
                        })),
                      }
                      const outcome = await sync.enqueue({
                        id: createClientId(),
                        user_id: userId,
                        created_at: nowIso,
                        attempts: 0,
                        next_retry_at: 0,
                        status: 'pending',
                        kind: 'save_session',
                        payload,
                      })
                      if (outcome === 'synced' && !sync.idbAvailable) {
                        const savedSession: WorkoutSession = {
                          id: payload.id,
                          user_id: userId,
                          log_date: payload.log_date,
                          day_name: payload.day_name,
                          week_number: payload.week_number,
                          created_at: payload.created_at,
                          syncState: 'synced',
                          sets: payload.sets.map((st) => ({
                            ...st,
                            session_id: payload.id,
                            user_id: userId,
                            created_at: payload.created_at,
                          })),
                        }
                        setServerSessions((curr) =>
                          sortSessions([savedSession, ...curr.filter((s) => s.id !== savedSession.id)])
                        )
                      }
                      return outcome
                    }}
                    onGoToSplit={() => setActiveTab('split')}
                    onSaved={() => setLogView('history')}
                  />
                </ErrorBoundary>
              ) : (
                <ErrorBoundary compact label="History">
                  <HistoryPage
                    sessions={sessions}
                    unit={unit}
                    onUpdateSet={async (setId, sessionId, patch) => {
                      const currentSet = sessions
                        .find((s) => s.id === sessionId)
                        ?.sets?.find((st) => st.id === setId)
                      if (currentSet && isSetUnchanged(currentSet, patch)) return

                      const outcome = await sync.enqueue({
                        id: createClientId(),
                        user_id: userId,
                        created_at: new Date().toISOString(),
                        attempts: 0,
                        next_retry_at: 0,
                        status: 'pending',
                        kind: 'update_set',
                        payload: { set_id: setId, session_id: sessionId, ...patch },
                      })
                      if (outcome === 'synced' && !sync.idbAvailable) {
                        setServerSessions((curr) =>
                          curr.map((s) =>
                            s.id !== sessionId
                              ? s
                              : {
                                  ...s,
                                  sets: (s.sets ?? []).map((st) =>
                                    st.id === setId ? { ...st, ...patch } : st
                                  ),
                                }
                          )
                        )
                      }
                    }}
                    onAddSet={async (input) => {
                      const newSetId = createClientId()
                      const nowIso = new Date().toISOString()
                      const outcome = await sync.enqueue({
                        id: createClientId(),
                        user_id: userId,
                        created_at: nowIso,
                        attempts: 0,
                        next_retry_at: 0,
                        status: 'pending',
                        kind: 'add_set',
                        payload: { id: newSetId, ...input },
                      })
                      if (outcome === 'synced' && !sync.idbAvailable) {
                        const created: WorkoutSet = {
                          id: newSetId,
                          session_id: input.session_id,
                          user_id: userId,
                          exercise_name: input.exercise_name.trim(),
                          set_number: input.set_number,
                          weight: input.weight,
                          reps: input.reps,
                          created_at: nowIso,
                        }
                        setServerSessions((curr) =>
                          curr.map((s) => {
                            if (s.id !== input.session_id) return s
                            const others = (s.sets ?? []).filter((st) => st.id !== created.id)
                            return {
                              ...s,
                              sets: [...others, created].sort((a, b) => a.set_number - b.set_number),
                            }
                          })
                        )
                      }
                    }}
                    onDeleteSet={async (setId, sessionId) => {
                      const deletedSet = sessions
                        .find((s) => s.id === sessionId)
                        ?.sets?.find((st) => st.id === setId)

                      const outcome = await sync.enqueue({
                        id: createClientId(),
                        user_id: userId,
                        created_at: new Date().toISOString(),
                        attempts: 0,
                        next_retry_at: 0,
                        status: 'pending',
                        kind: 'delete_set',
                        payload: { set_id: setId, session_id: sessionId },
                      })
                      if (outcome === 'synced' && !sync.idbAvailable) {
                        setServerSessions((curr) =>
                          curr.map((s) =>
                            s.id !== sessionId
                              ? s
                              : { ...s, sets: (s.sets ?? []).filter((st) => st.id !== setId) }
                          )
                        )
                      }

                      if (deletedSet) {
                        showToast('Set deleted', 'info', 4800, {
                          label: 'Undo',
                          onClick: () => {
                            // Functional state update — never restores stale unrelated deletions!
                            setServerSessions((curr) =>
                              curr.map((s) => {
                                if (s.id !== sessionId) return s
                                const existing = s.sets ?? []
                                if (existing.some((st) => st.id === deletedSet.id)) return s
                                return {
                                  ...s,
                                  sets: [...existing, deletedSet].sort(
                                    (a, b) => a.set_number - b.set_number
                                  ),
                                }
                              })
                            )
                            void sync.enqueue({
                              id: createClientId(),
                              user_id: userId,
                              created_at: new Date().toISOString(),
                              attempts: 0,
                              next_retry_at: 0,
                              status: 'pending',
                              kind: 'add_set',
                              payload: {
                                id: deletedSet.id,
                                session_id: deletedSet.session_id,
                                exercise_name: deletedSet.exercise_name,
                                set_number: deletedSet.set_number,
                                weight: deletedSet.weight,
                                reps: deletedSet.reps,
                              },
                            })
                          },
                        })
                      }
                    }}
                    onDeleteSession={async (sessionId) => {
                      const deletedSession = sessions.find((s) => s.id === sessionId)

                      const outcome = await sync.enqueue({
                        id: createClientId(),
                        user_id: userId,
                        created_at: new Date().toISOString(),
                        attempts: 0,
                        next_retry_at: 0,
                        status: 'pending',
                        kind: 'delete_session',
                        payload: { session_id: sessionId },
                      })
                      if (outcome === 'synced' && !sync.idbAvailable) {
                        setServerSessions((curr) => curr.filter((s) => s.id !== sessionId))
                      }

                      if (deletedSession) {
                        showToast('Session deleted', 'info', 4800, {
                          label: 'Undo',
                          onClick: () => {
                            // Functional state update — never resurrects other deleted sessions!
                            setServerSessions((curr) => {
                              if (curr.some((s) => s.id === deletedSession.id)) return curr
                              return sortSessions([...curr, { ...deletedSession, syncState: 'synced' }])
                            })
                            void sync.enqueue({
                              id: createClientId(),
                              user_id: userId,
                              created_at: new Date().toISOString(),
                              attempts: 0,
                              next_retry_at: 0,
                              status: 'pending',
                              kind: 'save_session',
                              payload: {
                                id: deletedSession.id,
                                log_date: deletedSession.log_date,
                                day_name: deletedSession.day_name,
                                week_number: deletedSession.week_number,
                                created_at: deletedSession.created_at,
                                sets: (deletedSession.sets ?? []).map((st) => ({
                                  id: st.id,
                                  exercise_name: st.exercise_name,
                                  set_number: st.set_number,
                                  weight: st.weight,
                                  reps: st.reps,
                                })),
                              },
                            })
                          },
                        })
                      }
                    }}
                  />
                </ErrorBoundary>
              )}
            </div>
          )}

          {activeTab === 'split' && (
            <ErrorBoundary compact label="My Split">
              <SplitPage
                days={days}
                sessions={sessions}
                onCreateDay={async (name, exercises) => {
                  const created = await createWorkoutDay(userId, name, exercises)
                  setDays((prev) => [...prev, created])
                }}
                onUpdateDay={async (id, name, exercises) => {
                  const updated = await updateWorkoutDay(userId, id, name, exercises)
                  setDays((prev) => prev.map((d) => (d.id === id ? updated : d)))
                }}
                onDeleteDay={async (id) => {
                  await deleteWorkoutDay(userId, id)
                  setDays((prev) => prev.filter((d) => d.id !== id))
                }}
              />
            </ErrorBoundary>
          )}

          {activeTab === 'progress' && (
            <ErrorBoundary compact label="Progress">
              <ProgressPage sessions={sessions} unit={unit} />
            </ErrorBoundary>
          )}
        </>
      )}

      <SyncQueueModal
        open={syncModalOpen}
        onClose={() => setSyncModalOpen(false)}
        queue={sync.queue}
        isOnline={sync.isOnline}
        isSyncing={sync.isSyncing}
        idbAvailable={sync.idbAvailable}
        onSyncNow={handleSyncNow}
        onDiscard={sync.discardMutation}
        onExportJson={handleExportJson}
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
          <img src="/icon.svg" alt="" className="h-11 w-11 rounded-2xl" />
          <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Connecting to IronLog...
          </p>
        </div>
      </main>
    )
  }

  if (!user) {
    return <AuthScreen />
  }

  // Keying by user.id guarantees zero React state leakage when switching accounts on shared devices
  return <LogbookApp key={user.id} userId={user.id} userEmail={user.email ?? null} />
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <SwUpdateBanner />
          <AppGate />
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  )
}

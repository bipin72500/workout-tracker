import { useCallback, useEffect, useState } from 'react'
import { AuthScreen } from './components/AuthScreen'
import { ErrorBoundary } from './components/ErrorBoundary'
import { Layout } from './components/Layout'
import { SetupScreen } from './components/SetupScreen'
import { PageSkeleton } from './components/ui/Skeleton'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { ThemeProvider } from './contexts/ThemeContext'
import { ToastProvider, useToast } from './contexts/ToastContext'
import { isSupabaseConfigured } from './lib/supabase'
import { HistoryPage } from './pages/HistoryPage'
import { LogPage } from './pages/LogPage'
import { ProgressPage } from './pages/ProgressPage'
import { SplitPage } from './pages/SplitPage'
import {
  addWorkoutSetToSession,
  createWorkoutDay,
  deleteWorkoutDay,
  deleteWorkoutSession,
  deleteWorkoutSet,
  fetchSessionsWithSets,
  fetchWorkoutDays,
  saveWorkoutSession,
  updateWorkoutDay,
  updateWorkoutSet,
} from './services/logbookApi'
import type { NavTab, UnitPref, WorkoutDay, WorkoutSession } from './types/database'

function readUnitPref(userId: string): UnitPref {
  try {
    const val = window.localStorage.getItem(`ironlog_unit_${userId}`)
    if (val === 'lbs' || val === 'kg') return val
  } catch {
    // ignore
  }
  return 'kg'
}

function LogbookApp({ userId, userEmail }: { userId: string; userEmail: string | null }) {
  const { signOut } = useAuth()
  const { showToast } = useToast()

  const [activeTab, setActiveTab] = useState<NavTab>('log')
  const [unit, setUnit] = useState<UnitPref>(() => readUnitPref(userId))
  const [days, setDays] = useState<WorkoutDay[]>([])
  const [sessions, setSessions] = useState<WorkoutSession[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setError(null)
    try {
      const [d, s] = await Promise.all([
        fetchWorkoutDays(userId),
        fetchSessionsWithSets(userId),
      ])
      setDays(d)
      setSessions(s)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not load your logbook. Verify supabase/schema.sql has been run.'
      )
    } finally {
      setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    void refresh()
  }, [refresh])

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
      setSessions([])
      showToast('Signed out', 'info', 1600)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not sign out.', 'error')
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
            className="mt-2 min-h-[38px] rounded-xl border px-3 text-xs font-medium"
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
            <ErrorBoundary compact label="Log">
              <LogPage
                days={days}
                sessions={sessions}
                unit={unit}
                onSaveSession={async (input) => {
                  const saved = await saveWorkoutSession(userId, input)
                  setSessions((prev) =>
                    [saved, ...prev].sort(
                      (a, b) => b.log_date.localeCompare(a.log_date) || b.created_at.localeCompare(a.created_at)
                    )
                  )
                }}
                onGoToSplit={() => setActiveTab('split')}
                onSaved={() => setActiveTab('history')}
              />
            </ErrorBoundary>
          )}

          {activeTab === 'history' && (
            <ErrorBoundary compact label="History">
              <HistoryPage
                sessions={sessions}
                unit={unit}
                onUpdateSet={async (setId, sessionId, patch) => {
                  const previous = sessions
                  setSessions((curr) =>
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
                  try {
                    await updateWorkoutSet(userId, setId, patch)
                  } catch (err) {
                    setSessions(previous)
                    throw err
                  }
                }}
                onAddSet={async (input) => {
                  const created = await addWorkoutSetToSession(userId, input)
                  setSessions((curr) =>
                    curr.map((s) =>
                      s.id !== input.session_id
                        ? s
                        : { ...s, sets: [...(s.sets ?? []), created] }
                    )
                  )
                }}
                onDeleteSet={async (setId, sessionId) => {
                  const previous = sessions
                  setSessions((curr) =>
                    curr.map((s) =>
                      s.id !== sessionId
                        ? s
                        : { ...s, sets: (s.sets ?? []).filter((st) => st.id !== setId) }
                    )
                  )
                  try {
                    await deleteWorkoutSet(userId, setId)
                  } catch (err) {
                    setSessions(previous)
                    showToast(err instanceof Error ? err.message : 'Could not delete set.', 'error')
                  }
                }}
                onDeleteSession={async (sessionId) => {
                  await deleteWorkoutSession(userId, sessionId)
                  setSessions((curr) => curr.filter((s) => s.id !== sessionId))
                }}
              />
            </ErrorBoundary>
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
          <AppGate />
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  )
}

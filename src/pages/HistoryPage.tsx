import { useMemo, useState } from 'react'
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Flame,
  List,
  Trash2,
  Trophy,
} from 'lucide-react'
import { Modal } from '../components/ui/Modal'
import { useToast } from '../contexts/ToastContext'
import {
  formatDurationShort,
  formatFullDate,
  formatVolume,
  formatWeight,
  fromKg,
  toKg,
  toLocalDateKey,
} from '../lib/units'
import type { UnitPref, WorkoutSession } from '../types/database'

interface HistoryPageProps {
  sessions: WorkoutSession[]
  unit: UnitPref
  onUpdateSession: (
    session: WorkoutSession,
    notes: string,
    editedSets: Record<string, { weight_kg: number; reps: number; rir: number | null }>
  ) => Promise<void>
  onDeleteSession: (sessionId: string) => Promise<void>
}

export function HistoryPage({
  sessions,
  unit,
  onUpdateSession,
  onDeleteSession,
}: HistoryPageProps) {
  const { showToast } = useToast()
  const [view, setView] = useState<'list' | 'calendar'>('list')
  const [monthCursor, setMonthCursor] = useState(() => {
    const d = new Date()
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })
  const [selectedSession, setSelectedSession] = useState<WorkoutSession | null>(null)
  const [editMode, setEditMode] = useState(false)
  const [editNotes, setEditNotes] = useState('')
  const [editedSets, setEditedSets] = useState<
    Record<string, { weight_kg: number; reps: number; rir: number | null }>
  >({})
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const sessionsByDate = useMemo(() => {
    const map = new Map<string, WorkoutSession[]>()
    for (const s of sessions) {
      const k = toLocalDateKey(s.started_at)
      const list = map.get(k) ?? []
      list.push(s)
      map.set(k, list)
    }
    return map
  }, [sessions])

  const calendarCells = useMemo(() => {
    const year = monthCursor.getFullYear()
    const month = monthCursor.getMonth()
    const firstDayOfWeek = new Date(year, month, 1).getDay() // 0 Sun..6 Sat
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const cells: Array<{ key: string; day: number | null; sessions: WorkoutSession[] }> = []

    for (let i = 0; i < firstDayOfWeek; i += 1) {
      cells.push({ key: `pad_${i}`, day: null, sessions: [] })
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const dt = new Date(year, month, d)
      const key = toLocalDateKey(dt)
      cells.push({ key, day: d, sessions: sessionsByDate.get(key) ?? [] })
    }
    return cells
  }, [monthCursor, sessionsByDate])

  const openSession = (session: WorkoutSession) => {
    setSelectedSession(session)
    setEditMode(false)
    setEditNotes(session.notes ?? '')
    setEditedSets({})
  }

  const handleSaveEdits = async () => {
    if (!selectedSession) return
    setSaving(true)
    try {
      await onUpdateSession(selectedSession, editNotes, editedSets)
      showToast('Session updated in cloud', 'success')
      setSelectedSession(null)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update session.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!selectedSession) return
    setDeleting(true)
    try {
      await onDeleteSession(selectedSession.id)
      showToast('Session deleted from cloud', 'info')
      setSelectedSession(null)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete session.', 'error')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Workout History</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
            {sessions.length} cloud-saved {sessions.length === 1 ? 'session' : 'sessions'} across all devices.
          </p>
        </div>

        <div
          className="inline-flex rounded-xl border p-1"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          role="group"
          aria-label="History view mode"
        >
          <button
            type="button"
            onClick={() => setView('list')}
            aria-pressed={view === 'list'}
            className="flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition"
            style={
              view === 'list'
                ? { backgroundColor: 'var(--accent-emerald)', color: '#FFFFFF' }
                : { color: 'var(--text-secondary)' }
            }
          >
            <List className="h-4 w-4" aria-hidden="true" />
            List
          </button>
          <button
            type="button"
            onClick={() => setView('calendar')}
            aria-pressed={view === 'calendar'}
            className="flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition"
            style={
              view === 'calendar'
                ? { backgroundColor: 'var(--accent-emerald)', color: '#FFFFFF' }
                : { color: 'var(--text-secondary)' }
            }
          >
            <CalendarDays className="h-4 w-4" aria-hidden="true" />
            Calendar
          </button>
        </div>
      </header>

      {sessions.length === 0 ? (
        <div className="surface-card p-8 text-center">
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            No completed workouts yet. Finish your first session from the Workout tab to see it logged here.
          </p>
        </div>
      ) : view === 'calendar' ? (
        <section className="surface-card p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setMonthCursor((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))}
              className="btn-touch flex items-center justify-center rounded-xl border"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              aria-label="Previous month"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <h2 className="text-base font-bold">
              {monthCursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
            </h2>
            <button
              type="button"
              onClick={() => setMonthCursor((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))}
              className="btn-touch flex items-center justify-center rounded-xl border"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              aria-label="Next month"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="mb-1.5 grid grid-cols-7 text-center text-[11px] font-semibold uppercase" style={{ color: 'var(--text-muted)' }}>
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarCells.map((cell) => {
              if (cell.day === null) return <div key={cell.key} />
              const hasWorkouts = cell.sessions.length > 0
              return (
                <button
                  key={cell.key}
                  type="button"
                  disabled={!hasWorkouts}
                  onClick={() => {
                    if (cell.sessions[0]) openSession(cell.sessions[0])
                  }}
                  className="flex min-h-[52px] flex-col items-center justify-center rounded-xl border text-xs transition disabled:opacity-55 sm:min-h-[60px]"
                  style={
                    hasWorkouts
                      ? {
                          backgroundColor: 'var(--accent-emerald-soft)',
                          borderColor: 'var(--accent-emerald-border)',
                          color: 'var(--accent-emerald-text)',
                        }
                      : {
                          backgroundColor: 'var(--bg-surface-elevated)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-muted)',
                        }
                  }
                  aria-label={`${cell.day}: ${cell.sessions.length} workout${cell.sessions.length === 1 ? '' : 's'}`}
                >
                  <span className="tabular-nums font-semibold">{cell.day}</span>
                  {hasWorkouts && (
                    <span className="mt-1 h-1.5 w-1.5 rounded-full" style={{ backgroundColor: 'var(--accent-emerald)' }} />
                  )}
                </button>
              )
            })}
          </div>
        </section>
      ) : (
        <div className="space-y-3">
          {sessions.map((session) => (
            <button
              key={session.id}
              type="button"
              onClick={() => openSession(session)}
              className="surface-card cv-history-card pan-y-card block w-full p-4 text-left transition-colors hover:border-[var(--border-strong)] sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold tracking-tight sm:text-lg">
                    {session.routine_name}
                  </h2>
                  <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                    {formatFullDate(session.started_at)}
                    {session.is_sample && ' · Sample'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  {session.pr_count > 0 && (
                    <span
                      className="tabular-nums inline-flex items-center gap-1 rounded-full px-2.5 py-0.5"
                      style={{
                        backgroundColor: 'var(--accent-emerald-soft)',
                        color: 'var(--accent-emerald-text)',
                      }}
                    >
                      <Trophy className="h-3 w-3" aria-hidden="true" />
                      {session.pr_count} PR{session.pr_count > 1 ? 's' : ''}
                    </span>
                  )}
                </div>
              </div>

              <div className="tabular-nums mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
                  {formatDurationShort(session.duration_seconds)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Flame className="h-3.5 w-3.5" style={{ color: 'var(--accent-emerald)' }} aria-hidden="true" />
                  {formatVolume(session.total_volume_kg, unit)}
                </span>
                <span>{session.completed_sets} sets</span>
              </div>

              {(session.exercises ?? []).length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {(session.exercises ?? []).map((ex) => (
                    <span
                      key={ex.id}
                      className="rounded-md px-2 py-0.5 text-[11px]"
                      style={{ backgroundColor: 'var(--bg-surface-muted)', color: 'var(--text-secondary)' }}
                    >
                      {ex.exercise_name}
                    </span>
                  ))}
                </div>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Session Inspection / Edit Modal */}
      <Modal
        open={Boolean(selectedSession)}
        onClose={() => setSelectedSession(null)}
        title={selectedSession?.routine_name ?? 'Session Details'}
        subtitle={selectedSession ? formatFullDate(selectedSession.started_at) : undefined}
        maxWidthClass="max-w-xl"
      >
        {selectedSession && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="surface-card-elevated p-2.5">
                <div className="tabular-nums text-base font-bold">{formatDurationShort(selectedSession.duration_seconds)}</div>
                <div style={{ color: 'var(--text-muted)' }}>Duration</div>
              </div>
              <div className="surface-card-elevated p-2.5">
                <div className="tabular-nums text-base font-bold">{formatVolume(selectedSession.total_volume_kg, unit)}</div>
                <div style={{ color: 'var(--text-muted)' }}>Tonnage</div>
              </div>
              <div className="surface-card-elevated p-2.5">
                <div className="tabular-nums text-base font-bold">{selectedSession.completed_sets}</div>
                <div style={{ color: 'var(--text-muted)' }}>Sets</div>
              </div>
            </div>

            {editMode ? (
              <div>
                <label htmlFor="edit-session-notes" className="mb-1 block text-xs font-semibold uppercase" style={{ color: 'var(--text-muted)' }}>
                  Session Notes
                </label>
                <textarea
                  id="edit-session-notes"
                  rows={2}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full rounded-xl border px-3 py-2 text-sm"
                  style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                />
              </div>
            ) : (
              selectedSession.notes && (
                <p className="rounded-xl px-3 py-2 text-sm" style={{ backgroundColor: 'var(--bg-surface-muted)', color: 'var(--text-secondary)' }}>
                  {selectedSession.notes}
                </p>
              )
            )}

            <div className="space-y-3">
              {(selectedSession.exercises ?? []).map((ex) => (
                <div key={ex.id} className="rounded-xl border p-3" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface-elevated)' }}>
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="text-sm font-bold">{ex.exercise_name}</h3>
                    <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {ex.muscle_group}
                    </span>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    {(ex.sets ?? []).map((s) => {
                      const edited = editedSets[s.id]
                      const weightKg = edited ? edited.weight_kg : s.weight_kg
                      const reps = edited ? edited.reps : s.reps
                      const rir = edited ? edited.rir : s.rir
                      return (
                        <div key={s.id} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5" style={{ backgroundColor: 'var(--bg-surface)' }}>
                          <span className="tabular-nums font-semibold" style={{ color: s.set_type === 'warmup' ? 'var(--accent-amber-text)' : 'var(--text-secondary)' }}>
                            {s.set_type === 'warmup' ? 'W' : s.set_type === 'drop' ? 'D' : s.set_number}
                          </span>
                          {editMode ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                step="0.5"
                                value={fromKg(weightKg, unit)}
                                onChange={(e) => {
                                  const v = parseFloat(e.target.value)
                                  setEditedSets((prev) => ({
                                    ...prev,
                                    [s.id]: {
                                      weight_kg: Number.isFinite(v) ? toKg(Math.max(0, v), unit) : 0,
                                      reps,
                                      rir,
                                    },
                                  }))
                                }}
                                aria-label="Edit weight"
                                className="tabular-nums h-8 w-16 rounded border px-1.5 text-center"
                                style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                              />
                              <span>×</span>
                              <input
                                type="number"
                                value={reps}
                                onChange={(e) => {
                                  const v = parseInt(e.target.value, 10)
                                  setEditedSets((prev) => ({
                                    ...prev,
                                    [s.id]: {
                                      weight_kg: weightKg,
                                      reps: Number.isFinite(v) ? Math.max(0, v) : 0,
                                      rir,
                                    },
                                  }))
                                }}
                                aria-label="Edit reps"
                                className="tabular-nums h-8 w-12 rounded border px-1 text-center"
                                style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                              />
                            </div>
                          ) : (
                            <span className="tabular-nums flex-1">
                              {formatWeight(weightKg, unit, true)} × {reps}
                              {rir !== null ? ` @ ${rir} RIR` : ''}
                            </span>
                          )}

                          {!editMode && (s.is_pr_weight || s.is_pr_reps || s.is_pr_e1rm) && (
                            <span
                              className="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase"
                              style={{ backgroundColor: 'var(--accent-emerald-soft)', color: 'var(--accent-emerald-text)' }}
                            >
                              PR
                            </span>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              {editMode ? (
                <>
                  <button
                    type="button"
                    onClick={() => setEditMode(false)}
                    className="min-h-[44px] flex-1 rounded-xl border text-sm font-semibold"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSaveEdits}
                    className="min-h-[44px] flex-1 rounded-xl text-sm font-semibold text-white disabled:opacity-60"
                    style={{ backgroundColor: 'var(--accent-emerald)' }}
                  >
                    {saving ? 'Saving...' : 'Save Changes'}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setEditMode(true)}
                    className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border text-sm font-semibold"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                  >
                    <Edit3 className="h-4 w-4" aria-hidden="true" />
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={handleDelete}
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-semibold disabled:opacity-60"
                    style={{ backgroundColor: 'var(--accent-danger-soft)', color: 'var(--accent-danger-text)' }}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    {deleting ? 'Deleting...' : 'Delete'}
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}

import { useMemo, useState } from 'react'
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  LineChart as LineChartIcon,
  List,
  Trash2,
} from 'lucide-react'
import { ExerciseProgressionChart } from '../components/ExerciseProgressionChart'
import { WeekComparisonView } from '../components/WeekComparisonView'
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
import { getSessionWeekNumber } from '../lib/weeklyAnalytics'
import type { SetLog, UnitPref, WorkoutSession } from '../types/database'

interface HistoryPageProps {
  sessions: WorkoutSession[]
  blockStartDate: string | null | undefined
  unit: UnitPref
  onInlineEditSet: (
    sessionId: string,
    setId: string,
    patch: { weight_kg: number; reps: number; rir: number | null }
  ) => Promise<void>
  onUpdateSessionNotes: (session: WorkoutSession, notes: string) => Promise<void>
  onDeleteSession: (sessionId: string) => Promise<void>
}

export function HistoryPage({
  sessions,
  blockStartDate,
  unit,
  onInlineEditSet,
  onUpdateSessionNotes,
  onDeleteSession,
}: HistoryPageProps) {
  const { showToast } = useToast()
  const [view, setView] = useState<'list' | 'calendar'>('list')
  const [monthCursor, setMonthCursor] = useState(() => {
    const d = new Date()
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null)
  const [editingCell, setEditingCell] = useState<{ setId: string; field: 'weight' | 'reps' } | null>(null)
  const [draftVal, setDraftVal] = useState('')
  const [expandedCharts, setExpandedCharts] = useState<Record<string, boolean>>({})
  const [notesDraft, setNotesDraft] = useState('')
  const [deleting, setDeleting] = useState(false)

  // Always derive selectedSession from live sessions state so optimistic inline edits show instantaneously
  const selectedSession = useMemo(
    () => (selectedSessionId ? sessions.find((s) => s.id === selectedSessionId) ?? null : null),
    [sessions, selectedSessionId]
  )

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
    const firstDayOfWeek = new Date(year, month, 1).getDay()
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
    setSelectedSessionId(session.id)
    setNotesDraft(session.notes ?? '')
    setEditingCell(null)
    setExpandedCharts({})
  }

  const startInlineEdit = (s: SetLog, field: 'weight' | 'reps') => {
    setEditingCell({ setId: s.id, field })
    setDraftVal(field === 'weight' ? String(fromKg(s.weight_kg, unit)) : String(s.reps))
  }

  const commitInlineEdit = async (session: WorkoutSession, s: SetLog) => {
    if (!editingCell || editingCell.setId !== s.id) return
    const { field } = editingCell
    setEditingCell(null)

    const parsed = field === 'weight' ? parseFloat(draftVal) : parseInt(draftVal, 10)
    if (!Number.isFinite(parsed) || parsed < 0) return

    const nextWeightKg = field === 'weight' ? toKg(parsed, unit) : s.weight_kg
    const nextReps = field === 'reps' ? parsed : s.reps

    if (Math.abs(nextWeightKg - s.weight_kg) < 0.01 && nextReps === s.reps) return

    await onInlineEditSet(session.id, s.id, {
      weight_kg: nextWeightKg,
      reps: nextReps,
      rir: s.rir,
    })
  }

  const handleSaveNotes = async () => {
    if (!selectedSession) return
    if ((selectedSession.notes ?? '') === notesDraft.trim()) return
    try {
      await onUpdateSessionNotes(selectedSession, notesDraft)
      showToast('Note saved', 'success', 1800)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save note.', 'error')
    }
  }

  const handleDelete = async () => {
    if (!selectedSession) return
    setDeleting(true)
    try {
      await onDeleteSession(selectedSession.id)
      showToast('Session deleted', 'info')
      setSelectedSessionId(null)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete session.', 'error')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">History</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
            {sessions.length} saved {sessions.length === 1 ? 'session' : 'sessions'} · tap any set to edit inline.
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
            className="flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium transition-colors"
            style={
              view === 'list'
                ? { backgroundColor: 'var(--bg-surface-muted)', color: 'var(--text-primary)' }
                : { color: 'var(--text-muted)' }
            }
          >
            <List className="h-3.5 w-3.5" aria-hidden="true" />
            List
          </button>
          <button
            type="button"
            onClick={() => setView('calendar')}
            aria-pressed={view === 'calendar'}
            className="flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium transition-colors"
            style={
              view === 'calendar'
                ? { backgroundColor: 'var(--bg-surface-muted)', color: 'var(--text-primary)' }
                : { color: 'var(--text-muted)' }
            }
          >
            <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
            Calendar
          </button>
        </div>
      </header>

      {sessions.length === 0 ? (
        <div className="surface-card p-8 text-center">
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            No completed sessions yet. Finish your first workout to start building your history.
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
            <h2 className="text-sm font-semibold">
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

          <div className="mb-1.5 grid grid-cols-7 text-center text-[11px] font-medium uppercase" style={{ color: 'var(--text-muted)' }}>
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
                  className="flex min-h-[50px] flex-col items-center justify-center rounded-xl border text-xs transition-colors disabled:opacity-50 sm:min-h-[58px]"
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
                  <span className="tabular-nums font-medium">{cell.day}</span>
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
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold tracking-tight">{session.routine_name}</h2>
                  <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                    <span className="tabular-nums font-medium" style={{ color: 'var(--text-secondary)' }}>
                      Week {getSessionWeekNumber(session, blockStartDate)}
                    </span>
                    {' · '}
                    {formatFullDate(session.started_at)}
                    {session.training_block_name ? ` · ${session.training_block_name}` : ''}
                    {session.is_sample && ' · Sample'}
                  </p>
                </div>

                {session.pr_count > 0 && (
                  <span
                    className="tabular-nums shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                    style={{
                      backgroundColor: 'var(--accent-emerald-soft)',
                      color: 'var(--accent-emerald-text)',
                    }}
                  >
                    {session.pr_count} PR{session.pr_count > 1 ? 's' : ''}
                  </span>
                )}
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
                <span style={{ color: 'var(--text-muted)' }}>{session.completed_sets} sets</span>
              </div>

              {(session.exercises ?? []).length > 0 && (
                <p className="mt-2.5 truncate text-xs" style={{ color: 'var(--text-muted)' }}>
                  {(session.exercises ?? []).map((ex) => ex.exercise_name).join(' · ')}
                </p>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Session Inspection + Instant Inline Edit Modal */}
      <Modal
        open={Boolean(selectedSession)}
        onClose={() => {
          setEditingCell(null)
          setSelectedSessionId(null)
        }}
        title={selectedSession?.routine_name ?? 'Session'}
        subtitle={
          selectedSession
            ? `${formatFullDate(selectedSession.started_at)} · Tap any weight or reps to edit`
            : undefined
        }
        maxWidthClass="max-w-xl"
      >
        {selectedSession && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
              <div className="surface-card-elevated p-3">
                <div className="tabular-nums text-base font-semibold">
                  {formatDurationShort(selectedSession.duration_seconds)}
                </div>
                <div style={{ color: 'var(--text-muted)' }}>Duration</div>
              </div>
              <div className="surface-card-elevated p-3">
                <div className="tabular-nums text-base font-semibold">
                  {formatVolume(selectedSession.total_volume_kg, unit)}
                </div>
                <div style={{ color: 'var(--text-muted)' }}>Volume</div>
              </div>
              <div className="surface-card-elevated p-3">
                <div className="tabular-nums text-base font-semibold">{selectedSession.completed_sets}</div>
                <div style={{ color: 'var(--text-muted)' }}>Sets</div>
              </div>
            </div>

            <div>
              <label htmlFor="history-session-notes" className="sr-only">
                Session note
              </label>
              <input
                id="history-session-notes"
                type="text"
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                onBlur={() => void handleSaveNotes()}
                placeholder="Add a note for this session..."
                className="min-h-[42px] w-full rounded-xl border px-3 text-sm"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>

            <div className="space-y-3">
              {(selectedSession.exercises ?? []).map((ex) => {
                const isChartOpen = Boolean(expandedCharts[ex.id])
                return (
                  <div
                    key={ex.id}
                    className="rounded-xl border p-3.5"
                    style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface-elevated)' }}
                  >
                    <div className="mb-2.5 flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold">{ex.exercise_name}</h3>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedCharts((prev) => ({ ...prev, [ex.id]: !prev[ex.id] }))
                        }
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2 text-[11px] font-medium transition-colors"
                        style={{
                          color: isChartOpen ? 'var(--accent-emerald-text)' : 'var(--text-muted)',
                          backgroundColor: isChartOpen ? 'var(--accent-emerald-soft)' : 'transparent',
                        }}
                      >
                        <LineChartIcon className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isChartOpen ? 'Hide' : 'Trend'}</span>
                      </button>
                    </div>

                    <div className="space-y-1.5 text-xs">
                      {(ex.sets ?? []).map((s) => {
                        const isEditingWeight =
                          editingCell?.setId === s.id && editingCell.field === 'weight'
                        const isEditingReps =
                          editingCell?.setId === s.id && editingCell.field === 'reps'

                        return (
                          <div
                            key={s.id}
                            className="flex min-h-[42px] items-center justify-between gap-2 rounded-lg px-2.5 py-1"
                            style={{ backgroundColor: 'var(--bg-surface)' }}
                          >
                            <span
                              className="tabular-nums w-6 font-medium"
                              style={{
                                color:
                                  s.set_type === 'warmup'
                                    ? 'var(--accent-amber-text)'
                                    : 'var(--text-muted)',
                              }}
                            >
                              {s.set_type === 'warmup' ? 'W' : s.set_type === 'drop' ? 'D' : s.set_number}
                            </span>

                            <div className="flex flex-1 items-center gap-1.5">
                              {isEditingWeight ? (
                                <input
                                  type="number"
                                  inputMode="decimal"
                                  step="0.5"
                                  autoFocus
                                  value={draftVal}
                                  onChange={(e) => setDraftVal(e.target.value)}
                                  onBlur={() => void commitInlineEdit(selectedSession, s)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') void commitInlineEdit(selectedSession, s)
                                    if (e.key === 'Escape') setEditingCell(null)
                                  }}
                                  aria-label={`Edit weight in ${unit}`}
                                  className="tabular-nums h-9 w-20 rounded-lg border px-2 text-center text-sm font-semibold"
                                  style={{
                                    backgroundColor: 'var(--bg-input)',
                                    borderColor: 'var(--accent-emerald)',
                                    color: 'var(--text-primary)',
                                  }}
                                />
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => startInlineEdit(s, 'weight')}
                                  className="tabular-nums min-h-[34px] rounded-lg px-2 font-medium transition-colors hover:bg-[var(--bg-surface-muted)]"
                                  style={{ color: 'var(--text-primary)' }}
                                  title="Tap to edit weight"
                                >
                                  {formatWeight(s.weight_kg, unit, true)}
                                </button>
                              )}

                              <span style={{ color: 'var(--text-muted)' }}>×</span>

                              {isEditingReps ? (
                                <input
                                  type="number"
                                  inputMode="numeric"
                                  autoFocus
                                  value={draftVal}
                                  onChange={(e) => setDraftVal(e.target.value)}
                                  onBlur={() => void commitInlineEdit(selectedSession, s)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') void commitInlineEdit(selectedSession, s)
                                    if (e.key === 'Escape') setEditingCell(null)
                                  }}
                                  aria-label="Edit reps"
                                  className="tabular-nums h-9 w-16 rounded-lg border px-2 text-center text-sm font-semibold"
                                  style={{
                                    backgroundColor: 'var(--bg-input)',
                                    borderColor: 'var(--accent-emerald)',
                                    color: 'var(--text-primary)',
                                  }}
                                />
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => startInlineEdit(s, 'reps')}
                                  className="tabular-nums min-h-[34px] rounded-lg px-2 font-medium transition-colors hover:bg-[var(--bg-surface-muted)]"
                                  style={{ color: 'var(--text-primary)' }}
                                  title="Tap to edit reps"
                                >
                                  {s.reps} reps
                                </button>
                              )}

                              {s.rir !== null && (
                                <span className="tabular-nums text-[11px]" style={{ color: 'var(--text-muted)' }}>
                                  @{s.rir}
                                </span>
                              )}
                            </div>

                            {(s.is_pr_weight || s.is_pr_reps || s.is_pr_e1rm) && (
                              <span
                                className="rounded px-1.5 py-0.5 text-[10px] font-medium"
                                style={{
                                  backgroundColor: 'var(--accent-emerald-soft)',
                                  color: 'var(--accent-emerald-text)',
                                }}
                              >
                                PR
                              </span>
                            )}
                          </div>
                        )
                      })}
                    </div>

                    {isChartOpen && (
                      <div className="mt-3 space-y-4 border-t pt-3" style={{ borderColor: 'var(--border-subtle)' }}>
                        <WeekComparisonView
                          sessions={sessions}
                          exerciseName={ex.exercise_name}
                          unit={unit}
                          blockStartDate={blockStartDate}
                        />
                        <ExerciseProgressionChart
                          sessions={sessions}
                          exerciseName={ex.exercise_name}
                          unit={unit}
                          compact
                        />
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleDelete()}
                className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-medium disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--accent-danger-soft)',
                  color: 'var(--accent-danger-text)',
                }}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                {deleting ? 'Deleting...' : 'Delete Session'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}

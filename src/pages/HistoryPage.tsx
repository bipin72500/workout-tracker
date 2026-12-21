import { memo, useRef, useState } from 'react'
import { Check, Plus, Trash2, X } from 'lucide-react'
import { useToast } from '../contexts/ToastContext'
import { formatDateDisplay } from '../lib/dateUtils'
import {
  detectOutliers,
  isSetUnchanged,
  shouldAllowAction,
  type OutlierWarning,
} from '../lib/smartFilter'
import { formatWeight, fromKg, toKg } from '../lib/units'
import type { UnitPref, WorkoutSession, WorkoutSet } from '../types/database'

interface HistoryPageProps {
  sessions: WorkoutSession[]
  unit: UnitPref
  onUpdateSet: (setId: string, sessionId: string, patch: { weight: number; reps: number }) => Promise<void>
  onAddSet: (input: {
    session_id: string
    exercise_name: string
    set_number: number
    weight: number
    reps: number
  }) => Promise<void>
  onDeleteSet: (setId: string, sessionId: string) => Promise<void>
  onDeleteSession: (sessionId: string) => Promise<void>
}

interface PendingOutlierConfirm {
  label: string
  warning: OutlierWarning
  onConfirm: () => Promise<void>
}

export const HistoryPage = memo(function HistoryPage({
  sessions,
  unit,
  onUpdateSet,
  onAddSet,
  onDeleteSet,
  onDeleteSession,
}: HistoryPageProps) {
  const { showToast } = useToast()
  const [editing, setEditing] = useState<{ setId: string; field: 'weight' | 'reps' } | null>(null)
  const [draftVal, setDraftVal] = useState('')
  const [addingFor, setAddingFor] = useState<{ sessionId: string; exerciseName: string; nextNum: number } | null>(null)
  const [newWeight, setNewWeight] = useState('')
  const [newReps, setNewReps] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [pendingOutlier, setPendingOutlier] = useState<PendingOutlierConfirm | null>(null)
  const lastActionRef = useRef(0)
  const deleteResetRef = useRef<number | null>(null)

  const startEdit = (st: WorkoutSet, field: 'weight' | 'reps') => {
    if (isSaving) return
    setPendingOutlier(null)
    setEditing({ setId: st.id, field })
    setDraftVal(field === 'weight' ? String(fromKg(st.weight, unit)) : String(st.reps))
  }

  const executeUpdate = async (
    sessionId: string,
    st: WorkoutSet,
    nextWeight: number,
    nextReps: number
  ) => {
    if (isSaving) return
    setIsSaving(true)
    try {
      await onUpdateSet(st.id, sessionId, { weight: nextWeight, reps: nextReps })
      showToast('Saved', 'success', 1200)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update set.', 'error')
    } finally {
      setIsSaving(false)
    }
  }

  const commitEdit = async (sessionId: string, st: WorkoutSet) => {
    if (!editing || editing.setId !== st.id) return
    const { field } = editing
    setEditing(null)

    const raw = draftVal.trim()
    const parsed = field === 'weight' ? parseFloat(raw) : parseInt(raw, 10)
    if (!Number.isFinite(parsed) || parsed < 0) return

    const nextWeight = field === 'weight' ? toKg(parsed, unit) : st.weight
    const nextReps = field === 'reps' ? parsed : st.reps
    if (isSetUnchanged(st, { weight: nextWeight, reps: nextReps })) return

    const flagged = detectOutliers(
      [{ exercise_name: st.exercise_name, set_number: st.set_number, weight: nextWeight, reps: nextReps }],
      sessions,
      unit,
      sessionId
    )
    if (flagged.length > 0) {
      setPendingOutlier({
        label: st.exercise_name,
        warning: flagged[0],
        onConfirm: async () => {
          setPendingOutlier(null)
          await executeUpdate(sessionId, st, nextWeight, nextReps)
        },
      })
      return
    }

    await executeUpdate(sessionId, st, nextWeight, nextReps)
  }

  const executeAddSet = async (
    sessionId: string,
    exerciseName: string,
    nextNum: number,
    weightKg: number,
    reps: number
  ) => {
    if (isSaving) return
    setIsSaving(true)
    try {
      await onAddSet({
        session_id: sessionId,
        exercise_name: exerciseName,
        set_number: nextNum,
        weight: weightKg,
        reps,
      })
      setAddingFor(null)
      setNewWeight('')
      setNewReps('')
      showToast('Saved', 'success', 1200)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not add set.', 'error')
    } finally {
      setIsSaving(false)
    }
  }

  const handleSaveNewSet = async () => {
    if (!addingFor || isSaving || !shouldAllowAction(lastActionRef, 300)) return
    const wVal = newWeight.trim() === '' ? 0 : parseFloat(newWeight)
    const rVal = newReps.trim() === '' ? 0 : parseInt(newReps, 10)
    if (!Number.isFinite(wVal) || wVal < 0 || !Number.isFinite(rVal) || rVal < 0) return
    if (wVal === 0 && rVal === 0) return

    const weightKg = toKg(wVal, unit)
    const { sessionId, exerciseName, nextNum } = addingFor
    const flagged = detectOutliers(
      [{ exercise_name: exerciseName, set_number: nextNum, weight: weightKg, reps: rVal }],
      sessions,
      unit,
      sessionId
    )
    if (flagged.length > 0) {
      setPendingOutlier({
        label: exerciseName,
        warning: flagged[0],
        onConfirm: async () => {
          setPendingOutlier(null)
          await executeAddSet(sessionId, exerciseName, nextNum, weightKg, rVal)
        },
      })
      return
    }

    await executeAddSet(sessionId, exerciseName, nextNum, weightKg, rVal)
  }

  const handleDeleteSessionClick = async (session: WorkoutSession) => {
    if (isSaving || !shouldAllowAction(lastActionRef, 300)) return
    if (confirmDeleteId !== session.id) {
      setConfirmDeleteId(session.id)
      if (deleteResetRef.current) window.clearTimeout(deleteResetRef.current)
      deleteResetRef.current = window.setTimeout(() => setConfirmDeleteId(null), 4000)
      return
    }
    setConfirmDeleteId(null)
    if (deleteResetRef.current) window.clearTimeout(deleteResetRef.current)
    setIsSaving(true)
    try {
      await onDeleteSession(session.id)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete.', 'error')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">History</h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
          Tap any weight or rep to edit inline. Deleted items can be undone.
        </p>
      </header>

      {/* Calm inline outlier confirmation for inline edits */}
      {pendingOutlier && (
        <div
          className="surface-card-elevated space-y-2.5 p-4"
          style={{ borderColor: 'var(--accent-amber-border)' }}
          role="status"
        >
          <p className="text-xs font-semibold" style={{ color: 'var(--accent-amber-text)' }}>
            Double-check {pendingOutlier.label}
          </p>
          <p className="tabular-nums text-xs" style={{ color: 'var(--text-secondary)' }}>
            {pendingOutlier.warning.reason}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPendingOutlier(null)}
              className="min-h-[44px] flex-1 rounded-xl border px-3 text-xs font-medium transition active:scale-[0.98]"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={() => void pendingOutlier.onConfirm()}
              className="min-h-[44px] flex-1 rounded-xl px-3 text-xs font-semibold text-white transition active:scale-[0.98] disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent-emerald)' }}
            >
              Save anyway
            </button>
          </div>
        </div>
      )}

      {sessions.length === 0 ? (
        <div className="surface-card p-8 text-center">
          <p className="text-sm font-medium">No workouts logged yet</p>
          <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            Save your first post-workout session from Log Workout.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {sessions.map((session) => {
            // Group sets cleanly case-insensitively using canonical casing
            const groups = new Map<string, { label: string; sets: WorkoutSet[] }>()
            for (const st of session.sets ?? []) {
              const key = st.exercise_name.trim().replace(/\s+/g, ' ').toLowerCase()
              const existing = groups.get(key)
              if (existing) {
                existing.sets.push(st)
              } else {
                groups.set(key, { label: st.exercise_name.trim(), sets: [st] })
              }
            }
            const armed = confirmDeleteId === session.id

            return (
              <article key={session.id} className="surface-card cv-history-card pan-y-card space-y-4 p-4 sm:p-5">
                <div className="flex items-start justify-between gap-2 border-b pb-3" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-base font-semibold tracking-tight">
                        {session.day_name}
                      </h2>
                      <span
                        className="tabular-nums rounded-full px-2 py-0.5 text-[10px] font-medium"
                        style={{
                          backgroundColor: 'var(--bg-surface-muted)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        Week {session.week_number}
                      </span>
                      {session.syncState === 'pending' && (
                        <span
                          className="rounded-full border px-2 py-0.5 text-[10px] font-medium"
                          style={{
                            backgroundColor: 'var(--accent-amber-soft)',
                            borderColor: 'var(--accent-amber-border)',
                            color: 'var(--accent-amber-text)',
                          }}
                        >
                          Pending sync
                        </span>
                      )}
                      {session.syncState === 'failed' && (
                        <span
                          className="rounded-full border px-2 py-0.5 text-[10px] font-medium"
                          style={{
                            backgroundColor: 'var(--accent-amber-soft)',
                            borderColor: 'var(--accent-amber-border)',
                            color: 'var(--accent-amber-text)',
                          }}
                        >
                          Needs sync
                        </span>
                      )}
                    </div>
                    <p className="tabular-nums mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                      {formatDateDisplay(session.log_date)} · {(session.sets ?? []).length} sets
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => void handleDeleteSessionClick(session)}
                    className="flex min-h-[44px] shrink-0 items-center justify-center rounded-xl border px-3 text-xs font-medium transition active:scale-[0.98] disabled:opacity-45"
                    style={
                      armed
                        ? {
                            backgroundColor: 'var(--accent-calm-soft)',
                            borderColor: 'var(--border-strong)',
                            color: 'var(--text-primary)',
                          }
                        : {
                            borderColor: 'transparent',
                            color: 'var(--text-muted)',
                          }
                    }
                    aria-label={armed ? `Confirm delete ${session.day_name}` : `Delete ${session.day_name} session`}
                  >
                    {armed ? <span>Confirm?</span> : <Trash2 className="h-4 w-4" />}
                  </button>
                </div>

                <div className="space-y-4">
                  {[...groups.values()].map(({ label: exName, sets: exSets }) => {
                    const isAddingHere =
                      addingFor?.sessionId === session.id &&
                      addingFor.exerciseName.toLowerCase() === exName.toLowerCase()
                    const maxNum = exSets.reduce((m, s) => Math.max(m, s.set_number), exSets.length)

                    return (
                      <div key={exName} className="space-y-2">
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                            {exName}
                          </h3>
                          <button
                            type="button"
                            onClick={() => {
                              setAddingFor({
                                sessionId: session.id,
                                exerciseName: exName,
                                nextNum: maxNum + 1,
                              })
                              setNewWeight('')
                              setNewReps('')
                            }}
                            className="inline-flex min-h-[40px] items-center gap-1 rounded-lg px-2.5 text-xs font-medium transition active:scale-[0.98]"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Set</span>
                          </button>
                        </div>

                        <div className="space-y-1.5">
                          {exSets.map((st, idx) => {
                            const editW = editing?.setId === st.id && editing.field === 'weight'
                            const editR = editing?.setId === st.id && editing.field === 'reps'

                            return (
                              <div
                                key={st.id}
                                className="grid grid-cols-[32px_1fr_16px_1fr_36px] items-center gap-2 text-sm"
                              >
                                <span
                                  className="tabular-nums text-center text-xs"
                                  style={{ color: 'var(--text-muted)' }}
                                >
                                  {idx + 1}
                                </span>

                                {editW ? (
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    autoFocus
                                    value={draftVal}
                                    onFocus={(e) => e.currentTarget.select()}
                                    onChange={(e) => setDraftVal(e.target.value)}
                                    onBlur={() => void commitEdit(session.id, st)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') void commitEdit(session.id, st)
                                      if (e.key === 'Escape') setEditing(null)
                                    }}
                                    aria-label="Edit weight"
                                    className="tabular-nums min-h-[44px] w-full rounded-xl border px-2 text-center font-semibold"
                                    style={{
                                      backgroundColor: 'var(--bg-input)',
                                      borderColor: 'var(--accent-emerald-border)',
                                      color: 'var(--text-primary)',
                                    }}
                                  />
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => startEdit(st, 'weight')}
                                    className="tabular-nums min-h-[44px] rounded-xl border px-2 text-center font-medium transition-colors hover:border-[var(--border-strong)]"
                                    style={{
                                      backgroundColor: 'var(--bg-input)',
                                      borderColor: 'var(--border-subtle)',
                                      color: 'var(--text-primary)',
                                    }}
                                  >
                                    {formatWeight(st.weight, unit, true)}
                                  </button>
                                )}

                                <span className="text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                                  ×
                                </span>

                                {editR ? (
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    autoFocus
                                    value={draftVal}
                                    onFocus={(e) => e.currentTarget.select()}
                                    onChange={(e) => setDraftVal(e.target.value)}
                                    onBlur={() => void commitEdit(session.id, st)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') void commitEdit(session.id, st)
                                      if (e.key === 'Escape') setEditing(null)
                                    }}
                                    aria-label="Edit reps"
                                    className="tabular-nums min-h-[44px] w-full rounded-xl border px-2 text-center font-semibold"
                                    style={{
                                      backgroundColor: 'var(--bg-input)',
                                      borderColor: 'var(--accent-emerald-border)',
                                      color: 'var(--text-primary)',
                                    }}
                                  />
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => startEdit(st, 'reps')}
                                    className="tabular-nums min-h-[44px] rounded-xl border px-2 text-center font-medium transition-colors hover:border-[var(--border-strong)]"
                                    style={{
                                      backgroundColor: 'var(--bg-input)',
                                      borderColor: 'var(--border-subtle)',
                                      color: 'var(--text-primary)',
                                    }}
                                  >
                                    {st.reps} reps
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => void onDeleteSet(st.id, session.id)}
                                  className="flex h-11 w-9 items-center justify-center rounded-xl"
                                  style={{ color: 'var(--text-muted)' }}
                                  aria-label={`Delete set ${idx + 1} of ${exName}`}
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )
                          })}

                          {isAddingHere && (
                            <div className="grid grid-cols-[32px_1fr_16px_1fr_36px] items-center gap-2 pt-1">
                              <span
                                className="tabular-nums text-center text-xs"
                                style={{ color: 'var(--accent-emerald-text)' }}
                              >
                                +
                              </span>
                              <input
                                type="text"
                                inputMode="decimal"
                                autoFocus
                                value={newWeight}
                                onFocus={(e) => e.currentTarget.select()}
                                onChange={(e) => setNewWeight(e.target.value)}
                                placeholder={unit}
                                className="tabular-nums min-h-[44px] w-full rounded-xl border px-2 text-center text-sm font-medium"
                                style={{
                                  backgroundColor: 'var(--bg-input)',
                                  borderColor: 'var(--accent-emerald-border)',
                                  color: 'var(--text-primary)',
                                }}
                              />
                              <span className="text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                                ×
                              </span>
                              <input
                                type="text"
                                inputMode="numeric"
                                value={newReps}
                                onFocus={(e) => e.currentTarget.select()}
                                onChange={(e) => setNewReps(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') void handleSaveNewSet()
                                }}
                                placeholder="reps"
                                className="tabular-nums min-h-[44px] w-full rounded-xl border px-2 text-center text-sm font-medium"
                                style={{
                                  backgroundColor: 'var(--bg-input)',
                                  borderColor: 'var(--accent-emerald-border)',
                                  color: 'var(--text-primary)',
                                }}
                              />
                              <button
                                type="button"
                                onClick={() => void handleSaveNewSet()}
                                className="flex h-11 w-9 items-center justify-center rounded-xl text-white"
                                style={{ backgroundColor: 'var(--accent-emerald)' }}
                                aria-label="Save new set"
                              >
                                <Check className="h-4 w-4" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
})

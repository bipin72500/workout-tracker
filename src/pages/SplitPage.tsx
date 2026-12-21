import { memo, useMemo, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2, X } from 'lucide-react'
import { ExerciseSelectModal } from '../components/ExerciseSelectModal'
import { Modal } from '../components/ui/Modal'
import { useToast } from '../contexts/ToastContext'
import { BUILTIN_EXERCISES } from '../data/exercises'
import { canonicalizeExerciseName, shouldAllowAction } from '../lib/smartFilter'
import type { WorkoutDay, WorkoutSession } from '../types/database'

interface SplitPageProps {
  days: WorkoutDay[]
  sessions: WorkoutSession[]
  onCreateDay: (dayName: string, exercises: string[]) => Promise<void>
  onUpdateDay: (dayId: string, dayName: string, exercises: string[]) => Promise<void>
  onDeleteDay: (dayId: string) => Promise<void>
}

export const SplitPage = memo(function SplitPage({
  days,
  sessions,
  onCreateDay,
  onUpdateDay,
  onDeleteDay,
}: SplitPageProps) {
  const { showToast } = useToast()

  const [editorOpen, setEditorOpen] = useState(false)
  const [editingDayId, setEditingDayId] = useState<string | null>(null)
  const [dayName, setDayName] = useState('')
  const [exercises, setExercises] = useState<string[]>([])
  const [pickerOpen, setPickerOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [confirmDeleteDay, setConfirmDeleteDay] = useState<WorkoutDay | null>(null)
  const lastActionRef = useRef(0)

  const knownCanonicalNames = useMemo(() => {
    const names = new Set<string>(BUILTIN_EXERCISES.map((e) => e.name))
    for (const d of days) {
      for (const ex of d.exercises) names.add(ex)
    }
    for (const s of sessions) {
      for (const st of s.sets ?? []) names.add(st.exercise_name)
    }
    return [...names]
  }, [days, sessions])

  const knownCustomNames = useMemo(() => {
    const names = new Set<string>()
    for (const d of days) {
      for (const ex of d.exercises) names.add(ex)
    }
    for (const s of sessions) {
      for (const st of s.sets ?? []) names.add(st.exercise_name)
    }
    return [...names]
  }, [days, sessions])

  const openNew = () => {
    setEditingDayId(null)
    setDayName('')
    setExercises([])
    setEditorOpen(true)
  }

  const openEdit = (day: WorkoutDay) => {
    setEditingDayId(day.id)
    setDayName(day.day_name)
    setExercises([...day.exercises])
    setEditorOpen(true)
  }

  const moveExercise = (from: number, to: number) => {
    if (to < 0 || to >= exercises.length) return
    setExercises((prev) => {
      const next = [...prev]
      const [item] = next.splice(from, 1)
      next.splice(to, 0, item)
      return next
    })
  }

  const handleSave = async () => {
    if (saving || !shouldAllowAction(lastActionRef, 300)) return
    const cleanName = dayName.trim()
    if (!cleanName) {
      showToast('Enter a name for this workout day.', 'info')
      return
    }
    setSaving(true)
    try {
      if (editingDayId) {
        await onUpdateDay(editingDayId, cleanName, exercises)
        showToast('Saved', 'success', 1400)
      } else {
        await onCreateDay(cleanName, exercises)
        showToast('Saved', 'success', 1400)
      }
      setEditorOpen(false)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save workout day.', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">My Split</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
            Save your workout days and exercise order. Weights &amp; reps always start blank.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 text-sm font-semibold text-white transition active:scale-[0.98]"
          style={{ backgroundColor: 'var(--accent-emerald)' }}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>New Day</span>
        </button>
      </header>

      {days.length === 0 ? (
        <div className="surface-card space-y-3 p-8 text-center">
          <p className="text-sm font-medium">No workout days saved yet</p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Create your first day (like Push, Pull, Legs, or Upper Body) to start logging fast.
          </p>
          <button
            type="button"
            onClick={openNew}
            className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-5 text-sm font-semibold text-white"
            style={{ backgroundColor: 'var(--accent-emerald)' }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Create First Day</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {days.map((day) => (
            <article key={day.id} className="surface-card cv-card p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate text-base font-semibold tracking-tight">{day.day_name}</h2>
                  <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                    {day.exercises.length} exercise{day.exercises.length === 1 ? '' : 's'}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(day)}
                    className="btn-touch flex items-center justify-center rounded-xl border"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-secondary)',
                    }}
                    aria-label={`Edit ${day.day_name}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteDay(day)}
                    className="btn-touch flex items-center justify-center rounded-xl border"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-muted)',
                    }}
                    aria-label={`Delete ${day.day_name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {day.exercises.length > 0 && (
                <ol
                  className="mt-3 divide-y rounded-xl border"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-surface-elevated)',
                  }}
                >
                  {day.exercises.map((ex, i) => (
                    <li key={`${day.id}_${ex}_${i}`} className="flex items-center gap-3 px-3.5 py-2.5 text-sm">
                      <span
                        className="tabular-nums w-5 text-center text-xs font-medium"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {i + 1}
                      </span>
                      <span className="truncate">{ex}</span>
                    </li>
                  ))}
                </ol>
              )}
            </article>
          ))}
        </div>
      )}

      {/* Split Day Editor Modal */}
      <Modal
        open={editorOpen}
        onClose={() => !saving && setEditorOpen(false)}
        title={editingDayId ? 'Edit Workout Day' : 'New Workout Day'}
        subtitle="Add exercises in the order you train them."
        maxWidthClass="max-w-lg"
      >
        <div className="space-y-4">
          <label className="block">
            <span
              className="mb-1.5 block text-xs font-medium uppercase tracking-wider"
              style={{ color: 'var(--text-muted)' }}
            >
              Day Name
            </span>
            <input
              type="text"
              value={dayName}
              onChange={(e) => setDayName(e.target.value)}
              placeholder="e.g., Push Day, Pull Day, Legs"
              autoFocus
              className="min-h-[46px] w-full rounded-xl border px-3.5 text-sm font-medium"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </label>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span
                className="text-xs font-medium uppercase tracking-wider"
                style={{ color: 'var(--text-muted)' }}
              >
                Exercises ({exercises.length})
              </span>
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border px-3 text-xs font-medium"
                style={{
                  borderColor: 'var(--accent-emerald-border)',
                  backgroundColor: 'var(--accent-emerald-soft)',
                  color: 'var(--accent-emerald-text)',
                }}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Exercise</span>
              </button>
            </div>

            {exercises.length === 0 ? (
              <div
                className="rounded-xl border border-dashed p-5 text-center text-xs"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
              >
                Tap &quot;Add Exercise&quot; to search or create your own.
              </div>
            ) : (
              <ul
                className="divide-y rounded-xl border"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                {exercises.map((ex, idx) => (
                  <li key={`${ex}_${idx}`} className="flex items-center justify-between gap-2 px-3 py-2">
                    <span className="min-w-0 flex-1 truncate text-sm">
                      <span
                        className="tabular-nums mr-2 text-xs"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {idx + 1}.
                      </span>
                      {ex}
                    </span>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveExercise(idx, idx - 1)}
                        className="btn-touch flex h-10 w-9 items-center justify-center rounded-lg disabled:opacity-30"
                        style={{ color: 'var(--text-muted)' }}
                        aria-label={`Move ${ex} up`}
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === exercises.length - 1}
                        onClick={() => moveExercise(idx, idx + 1)}
                        className="btn-touch flex h-10 w-9 items-center justify-center rounded-lg disabled:opacity-30"
                        style={{ color: 'var(--text-muted)' }}
                        aria-label={`Move ${ex} down`}
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setExercises((prev) => prev.filter((_, i) => i !== idx))}
                        className="btn-touch flex h-10 w-9 items-center justify-center rounded-lg"
                        style={{ color: 'var(--text-muted)' }}
                        aria-label={`Remove ${ex}`}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => setEditorOpen(false)}
              className="min-h-[44px] rounded-xl border px-4 text-sm font-medium"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="min-h-[44px] rounded-xl px-5 text-sm font-semibold text-white disabled:opacity-55"
              style={{ backgroundColor: 'var(--accent-emerald)' }}
            >
              {saving ? 'Saving...' : 'Save Day'}
            </button>
          </div>
        </div>
      </Modal>

      <ExerciseSelectModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Add to Split Day"
        knownCustomNames={knownCustomNames}
        onSelect={(name) =>
          setExercises((prev) => [
            ...prev,
            canonicalizeExerciseName(name, knownCanonicalNames),
          ])
        }
      />

      {/* Confirm Delete Modal */}
      <Modal
        open={Boolean(confirmDeleteDay)}
        onClose={() => setConfirmDeleteDay(null)}
        title="Delete workout day?"
        subtitle="Past logged sessions in History will stay intact."
        maxWidthClass="max-w-sm"
      >
        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={() => setConfirmDeleteDay(null)}
            className="min-h-[44px] rounded-xl border px-4 text-sm font-medium"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={async () => {
              if (!confirmDeleteDay || saving || !shouldAllowAction(lastActionRef, 300)) return
              setSaving(true)
              try {
                await onDeleteDay(confirmDeleteDay.id)
                showToast('Workout day deleted', 'info', 1800)
              } catch (err) {
                showToast(err instanceof Error ? err.message : 'Could not delete.', 'error')
              } finally {
                setSaving(false)
                setConfirmDeleteDay(null)
              }
            }}
            className="min-h-[44px] rounded-xl border px-4 text-sm font-medium transition active:scale-[0.98] disabled:opacity-50"
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          >
            Delete
          </button>
        </div>
      </Modal>
    </div>
  )
})

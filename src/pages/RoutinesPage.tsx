import { useState, type FormEvent } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Edit3,
  Layers,
  Play,
  Plus,
  Trash2,
} from 'lucide-react'
import { ExercisePickerModal } from '../components/ExercisePickerModal'
import { Modal } from '../components/ui/Modal'
import { useToast } from '../contexts/ToastContext'
import { formatIncrement, toLocalDateKey } from '../lib/units'
import { computeTrainingWeek } from '../lib/weeklyAnalytics'
import type { SaveRoutineExerciseInput } from '../services/cloudApi'
import {
  MUSCLE_GROUPS,
  normalizeMuscleGroup,
  type CustomExercise,
  type ExerciseTemplate,
  type MuscleGroup,
  type Routine,
  type UnitPref,
} from '../types/database'

interface RoutinesPageProps {
  routines: Routine[]
  customExercises: CustomExercise[]
  unit: UnitPref
  defaultRestSeconds: number
  splitStartDate: string
  trainingBlockName: string
  onStartNewBlock: (name: string, startDate: string) => Promise<void>
  onSaveRoutine: (input: {
    id?: string
    name: string
    split_name: string
    day_order: number
    is_rest_day: boolean
    notes: string | null
    exercises: SaveRoutineExerciseInput[]
  }) => Promise<void>
  onDuplicateRoutine: (routine: Routine) => Promise<void>
  onReorderRoutines: (orderedIds: string[]) => Promise<void>
  onDeleteRoutine: (routineId: string) => Promise<void>
  onStartRoutine: (routine: Routine) => void
  onCreateCustomExercise: (input: {
    name: string
    muscle_group: MuscleGroup
    equipment: string
    default_increment_kg: number
    notes?: string
  }) => Promise<CustomExercise>
  onDeleteCustomExercise: (id: string) => Promise<void>
}

interface EditableExercise extends SaveRoutineExerciseInput {
  tempId: string
}

export function RoutinesPage({
  routines,
  customExercises,
  unit,
  defaultRestSeconds,
  splitStartDate,
  trainingBlockName,
  onStartNewBlock,
  onSaveRoutine,
  onDuplicateRoutine,
  onReorderRoutines,
  onDeleteRoutine,
  onStartRoutine,
  onCreateCustomExercise,
  onDeleteCustomExercise,
}: RoutinesPageProps) {
  const { showToast } = useToast()
  const [editorOpen, setEditorOpen] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [blockModalOpen, setBlockModalOpen] = useState(false)
  const [blockNameDraft, setBlockNameDraft] = useState(trainingBlockName)
  const [blockDateDraft, setBlockDateDraft] = useState(splitStartDate)
  const [savingBlock, setSavingBlock] = useState(false)
  const currentWeek = computeTrainingWeek(new Date().toISOString(), splitStartDate)

  // Editor state
  const [editingId, setEditingId] = useState<string | undefined>(undefined)
  const [name, setName] = useState('')
  const [splitName, setSplitName] = useState('Custom Split')
  const [isRestDay, setIsRestDay] = useState(false)
  const [notes, setNotes] = useState('')
  const [exercises, setExercises] = useState<EditableExercise[]>([])
  const [error, setError] = useState<string | null>(null)

  const openNew = (restDay = false) => {
    setEditingId(undefined)
    setName(restDay ? 'Rest & Recovery' : '')
    setSplitName(routines[0]?.split_name ?? 'My Split')
    setIsRestDay(restDay)
    setNotes('')
    setExercises([])
    setError(null)
    setEditorOpen(true)
  }

  const openEdit = (routine: Routine) => {
    setEditingId(routine.id)
    setName(routine.name)
    setSplitName(routine.split_name)
    setIsRestDay(routine.is_rest_day)
    setNotes(routine.notes ?? '')
    setExercises(
      (routine.exercises ?? []).map((ex, idx) => ({
        tempId: ex.id,
        exercise_name: ex.exercise_name,
        muscle_group: normalizeMuscleGroup(ex.muscle_group),
        target_sets: ex.target_sets,
        target_rep_min: ex.target_rep_min,
        target_rep_max: ex.target_rep_max,
        target_rir: ex.target_rir,
        is_to_failure: ex.is_to_failure,
        weight_increment_kg: Number(ex.weight_increment_kg),
        default_rest_seconds: ex.default_rest_seconds,
        form_notes: ex.form_notes,
        position: idx,
      }))
    )
    setError(null)
    setEditorOpen(true)
  }

  const handleAddTemplate = (t: ExerciseTemplate) => {
    setExercises((prev) => [
      ...prev,
      {
        tempId: `tmp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        exercise_name: t.name,
        muscle_group: t.muscle_group,
        target_sets: 3,
        target_rep_min: 8,
        target_rep_max: 12,
        target_rir: 1,
        is_to_failure: false,
        weight_increment_kg: t.default_increment_kg,
        default_rest_seconds: defaultRestSeconds,
        form_notes: t.notes ?? null,
        position: prev.length,
      },
    ])
  }

  const updateExercise = (tempId: string, patch: Partial<EditableExercise>) => {
    setExercises((prev) => prev.map((e) => (e.tempId === tempId ? { ...e, ...patch } : e)))
  }

  const moveExercise = (idx: number, delta: -1 | 1) => {
    const nextIdx = idx + delta
    if (nextIdx < 0 || nextIdx >= exercises.length) return
    const copy = [...exercises]
    const [moved] = copy.splice(idx, 1)
    copy.splice(nextIdx, 0, moved)
    setExercises(copy.map((e, i) => ({ ...e, position: i })))
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!name.trim()) {
      setError('Please give this routine day a name.')
      return
    }
    if (!isRestDay && exercises.length === 0) {
      setError('Add at least one exercise, or toggle "Rest Day".')
      return
    }
    for (const ex of exercises) {
      if (ex.target_rep_max < ex.target_rep_min) {
        setError(`${ex.exercise_name}: Max reps must be ≥ min reps.`)
        return
      }
    }

    setSaving(true)
    try {
      const existing = routines.find((r) => r.id === editingId)
      await onSaveRoutine({
        id: editingId,
        name: name.trim(),
        split_name: splitName.trim() || 'Custom Split',
        day_order: existing ? existing.day_order : routines.length,
        is_rest_day: isRestDay,
        notes: notes.trim() || null,
        exercises: exercises.map(({ tempId: _ignored, ...rest }, idx) => ({
          ...rest,
          position: idx,
        })),
      })
      showToast(editingId ? 'Routine updated in cloud' : 'Routine created in cloud', 'success')
      setEditorOpen(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save routine.')
    } finally {
      setSaving(false)
    }
  }

  const handleMoveRoutine = async (idx: number, delta: -1 | 1) => {
    const target = idx + delta
    if (target < 0 || target >= routines.length) return
    const ids = routines.map((r) => r.id)
    const [moved] = ids.splice(idx, 1)
    ids.splice(target, 0, moved)
    await onReorderRoutines(ids)
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Splits &amp; Blocks</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
            Day names &amp; exercise order only — workout inputs always start blank.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => openNew(true)}
            className="min-h-[44px] rounded-xl border px-3.5 text-sm font-semibold transition-opacity hover:opacity-85"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
          >
            + Rest Day
          </button>
          <button
            type="button"
            onClick={() => openNew(false)}
            className="flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 text-sm font-semibold text-white transition-transform active:scale-[0.98]"
            style={{ backgroundColor: 'var(--accent-emerald)' }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Split Day
          </button>
        </div>
      </header>

      {/* Active Training Block / Cycle */}
      <section className="surface-card flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold">{trainingBlockName}</span>
            <span
              className="tabular-nums rounded-full px-2 py-0.5 text-[11px] font-medium"
              style={{
                backgroundColor: 'var(--accent-emerald-soft)',
                color: 'var(--accent-emerald-text)',
              }}
            >
              Week {currentWeek}
            </span>
          </div>
          <p className="tabular-nums mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
            Started {splitStartDate} · sessions auto-tag to their training week
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setBlockNameDraft(trainingBlockName)
            setBlockDateDraft(splitStartDate)
            setBlockModalOpen(true)
          }}
          className="min-h-[40px] rounded-xl border px-3.5 text-xs font-medium transition-colors hover:border-[var(--border-strong)]"
          style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
        >
          Manage Block / New Cycle
        </button>
      </section>

      <Modal
        open={blockModalOpen}
        onClose={() => setBlockModalOpen(false)}
        title="Training Block / Cycle"
        subtitle="Set your split start date or start a fresh Week 1 cycle."
        maxWidthClass="max-w-sm"
      >
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1 block text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              Block Name
            </span>
            <input
              type="text"
              value={blockNameDraft}
              onChange={(e) => setBlockNameDraft(e.target.value)}
              placeholder="e.g., Block 2 — Hypertrophy"
              className="min-h-[44px] w-full rounded-xl border px-3 text-sm"
              style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              Week 1 Start Date
            </span>
            <input
              type="date"
              value={blockDateDraft}
              onChange={(e) => setBlockDateDraft(e.target.value)}
              className="tabular-nums min-h-[44px] w-full rounded-xl border px-3 text-sm"
              style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
          </label>
          <div className="flex flex-col gap-2 pt-1">
            <button
              type="button"
              disabled={savingBlock}
              onClick={async () => {
                setSavingBlock(true)
                try {
                  await onStartNewBlock(blockNameDraft.trim() || 'Block 1', blockDateDraft || toLocalDateKey(new Date()))
                  setBlockModalOpen(false)
                } finally {
                  setSavingBlock(false)
                }
              }}
              className="min-h-[44px] w-full rounded-xl text-sm font-semibold text-white disabled:opacity-60"
              style={{ backgroundColor: 'var(--accent-emerald)' }}
            >
              {savingBlock ? 'Saving...' : 'Save Block Settings'}
            </button>
            <button
              type="button"
              disabled={savingBlock}
              onClick={async () => {
                setSavingBlock(true)
                try {
                  const today = toLocalDateKey(new Date())
                  const nextNum = /\d+/.exec(trainingBlockName)
                    ? `Block ${Number(/\d+/.exec(trainingBlockName)![0]) + 1}`
                    : `${trainingBlockName} (New)`
                  await onStartNewBlock(nextNum, today)
                  setBlockModalOpen(false)
                } finally {
                  setSavingBlock(false)
                }
              }}
              className="min-h-[44px] w-full rounded-xl border text-xs font-medium disabled:opacity-60"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              Start Fresh Week 1 Today
            </button>
          </div>
        </div>
      </Modal>

      {routines.length === 0 ? (
        <div className="surface-card p-8 text-center">
          <div
            className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl"
            style={{ backgroundColor: 'var(--bg-surface-muted)', color: 'var(--text-muted)' }}
          >
            <Layers className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-base font-semibold">Build your first workout split</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm" style={{ color: 'var(--text-muted)' }}>
            Create Push/Pull/Legs, Upper/Lower, or any custom day rotation saved directly to Supabase.
          </p>
          <button
            type="button"
            onClick={() => openNew(false)}
            className="mt-4 inline-flex min-h-[46px] items-center gap-2 rounded-xl px-5 text-sm font-semibold text-white"
            style={{ backgroundColor: 'var(--accent-emerald)' }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create Routine Day
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {routines.map((routine, idx) => (
            <article key={routine.id} className="surface-card cv-card pan-y-card p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider"
                      style={{ backgroundColor: 'var(--bg-surface-muted)', color: 'var(--text-muted)' }}
                    >
                      Day {idx + 1} · {routine.split_name}
                    </span>
                    {routine.is_rest_day && (
                      <span
                        className="rounded-md px-2 py-0.5 text-[11px] font-semibold"
                        style={{ backgroundColor: 'var(--accent-amber-soft)', color: 'var(--accent-amber-text)' }}
                      >
                        Rest Day
                      </span>
                    )}
                  </div>
                  <h2 className="mt-1.5 text-lg font-bold tracking-tight">{routine.name}</h2>
                  {routine.notes && (
                    <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                      {routine.notes}
                    </p>
                  )}
                </div>

                {/* Routine actions */}
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleMoveRoutine(idx, -1)}
                    className="btn-touch flex items-center justify-center rounded-xl disabled:opacity-30"
                    style={{ color: 'var(--text-muted)' }}
                    aria-label={`Move ${routine.name} up`}
                  >
                    <ArrowUp className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === routines.length - 1}
                    onClick={() => handleMoveRoutine(idx, 1)}
                    className="btn-touch flex items-center justify-center rounded-xl disabled:opacity-30"
                    style={{ color: 'var(--text-muted)' }}
                    aria-label={`Move ${routine.name} down`}
                  >
                    <ArrowDown className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(routine)}
                    className="btn-touch flex items-center justify-center rounded-xl"
                    style={{ color: 'var(--text-secondary)' }}
                    aria-label={`Edit ${routine.name}`}
                  >
                    <Edit3 className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await onDuplicateRoutine(routine)
                      showToast(`Duplicated ${routine.name}`, 'success')
                    }}
                    className="btn-touch flex items-center justify-center rounded-xl"
                    style={{ color: 'var(--text-secondary)' }}
                    aria-label={`Duplicate ${routine.name}`}
                  >
                    <Copy className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await onDeleteRoutine(routine.id)
                      showToast(`Deleted ${routine.name}`, 'info')
                    }}
                    className="btn-touch flex items-center justify-center rounded-xl"
                    style={{ color: 'var(--accent-danger-text)' }}
                    aria-label={`Delete ${routine.name}`}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {!routine.is_rest_day && (routine.exercises ?? []).length > 0 && (
                <>
                  <div className="mt-3 divide-y rounded-xl border" style={{ borderColor: 'var(--border-subtle)' }}>
                    {(routine.exercises ?? []).map((ex) => (
                      <div
                        key={ex.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-sm"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <div className="min-w-0">
                          <span className="font-medium">{ex.exercise_name}</span>
                          <span className="ml-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                            {ex.muscle_group}
                          </span>
                        </div>
                        <div className="tabular-nums flex items-center gap-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
                          <span>
                            {ex.target_sets} × {ex.target_rep_min}–{ex.target_rep_max}
                          </span>
                          <span style={{ color: 'var(--text-muted)' }}>·</span>
                          <span>{ex.is_to_failure ? 'Failure' : `${ex.target_rir} RIR`}</span>
                          <span style={{ color: 'var(--text-muted)' }}>·</span>
                          <span>+{formatIncrement(Number(ex.weight_increment_kg), unit)}</span>
                          <span style={{ color: 'var(--text-muted)' }}>·</span>
                          <span>{ex.default_rest_seconds}s</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => onStartRoutine(routine)}
                    className="mt-3.5 flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-white transition active:scale-[0.98]"
                    style={{ backgroundColor: 'var(--accent-emerald)' }}
                  >
                    <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                    Start {routine.name}
                  </button>
                </>
              )}
            </article>
          ))}
        </div>
      )}

      {/* Routine Builder Modal */}
      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editingId ? 'Edit Routine Day' : 'Create Routine Day'}
        subtitle="Changes sync directly to your Supabase cloud account."
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error && (
            <div
              className="rounded-xl border px-3 py-2 text-sm"
              style={{
                backgroundColor: 'var(--accent-danger-soft)',
                borderColor: 'var(--accent-danger)',
                color: 'var(--accent-danger-text)',
              }}
              role="alert"
            >
              {error}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="routine-name" className="mb-1 block text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Day Name
              </label>
              <input
                id="routine-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Push A, Upper Body, Legs"
                className="min-h-[44px] w-full rounded-xl border px-3.5 text-sm"
                style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
            </div>

            <div>
              <label htmlFor="routine-split" className="mb-1 block text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Split Name
              </label>
              <input
                id="routine-split"
                type="text"
                value={splitName}
                onChange={(e) => setSplitName(e.target.value)}
                placeholder="e.g., 6-Day PPL, Upper/Lower"
                className="min-h-[44px] w-full rounded-xl border px-3.5 text-sm"
                style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
            </div>
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl border px-3.5"
            style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface-elevated)' }}
          >
            <span className="text-sm font-medium">Mark as Rest / Recovery Day</span>
            <input
              type="checkbox"
              checked={isRestDay}
              onChange={(e) => setIsRestDay(e.target.checked)}
              className="h-5 w-5 accent-emerald-500"
            />
          </label>

          <div>
            <label htmlFor="routine-notes" className="mb-1 block text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Notes (optional)
            </label>
            <input
              id="routine-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={isRestDay ? '8k steps, stretch, sleep...' : 'Focus cues for this training day...'}
              className="min-h-[44px] w-full rounded-xl border px-3.5 text-sm"
              style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
          </div>

          {!isRestDay && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Exercises ({exercises.length})</h3>
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-white"
                  style={{ backgroundColor: 'var(--accent-emerald)' }}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add Exercise
                </button>
              </div>

              {exercises.length === 0 ? (
                <div
                  className="rounded-xl border border-dashed py-6 text-center text-sm"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--text-muted)' }}
                >
                  Tap <strong>Add Exercise</strong> to build this workout day.
                </div>
              ) : (
                <div className="space-y-3">
                  {exercises.map((ex, idx) => (
                    <div
                      key={ex.tempId}
                      className="space-y-2.5 rounded-xl border p-3"
                      style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface-elevated)' }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="font-semibold text-sm">{ex.exercise_name}</span>
                        </div>
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveExercise(idx, -1)}
                            className="btn-touch flex h-9 w-9 items-center justify-center rounded-lg disabled:opacity-30"
                            style={{ color: 'var(--text-muted)' }}
                            aria-label="Move exercise up"
                          >
                            <ArrowUp className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === exercises.length - 1}
                            onClick={() => moveExercise(idx, 1)}
                            className="btn-touch flex h-9 w-9 items-center justify-center rounded-lg disabled:opacity-30"
                            style={{ color: 'var(--text-muted)' }}
                            aria-label="Move exercise down"
                          >
                            <ArrowDown className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setExercises((prev) => prev.filter((item) => item.tempId !== ex.tempId))}
                            className="btn-touch flex h-9 w-9 items-center justify-center rounded-lg"
                            style={{ color: 'var(--accent-danger-text)' }}
                            aria-label={`Remove ${ex.exercise_name}`}
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                        <label className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                          Muscle
                          <select
                            value={ex.muscle_group}
                            onChange={(e) => updateExercise(ex.tempId, { muscle_group: e.target.value as MuscleGroup })}
                            className="mt-1 min-h-[38px] w-full rounded-lg border px-2 text-xs font-medium"
                            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                          >
                            {MUSCLE_GROUPS.map((m) => (
                              <option key={m} value={m}>
                                {m}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                          Sets
                          <input
                            type="number"
                            min={1}
                            max={15}
                            value={ex.target_sets}
                            onChange={(e) => updateExercise(ex.tempId, { target_sets: Math.max(1, Number(e.target.value) || 1) })}
                            className="tabular-nums mt-1 min-h-[38px] w-full rounded-lg border px-2 text-xs font-medium"
                            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                          />
                        </label>

                        <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                          Rep Range
                          <div className="mt-1 flex items-center gap-1">
                            <input
                              type="number"
                              min={1}
                              max={50}
                              aria-label="Minimum target reps"
                              value={ex.target_rep_min}
                              onChange={(e) => updateExercise(ex.tempId, { target_rep_min: Math.max(1, Number(e.target.value) || 1) })}
                              className="tabular-nums min-h-[38px] w-full rounded-lg border px-1.5 text-center text-xs font-medium"
                              style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                            />
                            <span>–</span>
                            <input
                              type="number"
                              min={1}
                              max={60}
                              aria-label="Maximum target reps"
                              value={ex.target_rep_max}
                              onChange={(e) => updateExercise(ex.tempId, { target_rep_max: Math.max(1, Number(e.target.value) || 1) })}
                              className="tabular-nums min-h-[38px] w-full rounded-lg border px-1.5 text-center text-xs font-medium"
                              style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                            />
                          </div>
                        </div>

                        <label className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                          Target RIR
                          <select
                            value={ex.is_to_failure ? 'failure' : String(ex.target_rir)}
                            onChange={(e) => {
                              if (e.target.value === 'failure') {
                                updateExercise(ex.tempId, { is_to_failure: true, target_rir: 0 })
                              } else {
                                updateExercise(ex.tempId, { is_to_failure: false, target_rir: Number(e.target.value) })
                              }
                            }}
                            className="mt-1 min-h-[38px] w-full rounded-lg border px-2 text-xs font-medium"
                            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                          >
                            <option value="failure">Failure (0)</option>
                            <option value="0">0 RIR</option>
                            <option value="1">1 RIR</option>
                            <option value="2">2 RIR</option>
                            <option value="3">3 RIR</option>
                          </select>
                        </label>

                        <label className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                          Step Increment
                          <select
                            value={ex.weight_increment_kg}
                            onChange={(e) => updateExercise(ex.tempId, { weight_increment_kg: Number(e.target.value) })}
                            className="tabular-nums mt-1 min-h-[38px] w-full rounded-lg border px-2 text-xs font-medium"
                            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                          >
                            <option value={1.25}>{formatIncrement(1.25, unit)}</option>
                            <option value={2.5}>{formatIncrement(2.5, unit)}</option>
                            <option value={5}>{formatIncrement(5, unit)}</option>
                          </select>
                        </label>

                        <label className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                          Rest Timer
                          <select
                            value={ex.default_rest_seconds}
                            onChange={(e) => updateExercise(ex.tempId, { default_rest_seconds: Number(e.target.value) })}
                            className="tabular-nums mt-1 min-h-[38px] w-full rounded-lg border px-2 text-xs font-medium"
                            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                          >
                            <option value={60}>60s</option>
                            <option value={75}>75s</option>
                            <option value={90}>90s</option>
                            <option value={120}>120s (2m)</option>
                            <option value={150}>150s (2.5m)</option>
                            <option value={180}>180s (3m)</option>
                            <option value={240}>240s (4m)</option>
                          </select>
                        </label>
                      </div>

                      <input
                        type="text"
                        value={ex.form_notes ?? ''}
                        onChange={(e) => updateExercise(ex.tempId, { form_notes: e.target.value })}
                        placeholder="Pinned form cue (optional)"
                        aria-label={`Form notes for ${ex.exercise_name}`}
                        className="min-h-[36px] w-full rounded-lg border px-2.5 text-xs"
                        style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setEditorOpen(false)}
              className="min-h-[46px] flex-1 rounded-xl border text-sm font-semibold"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[46px] flex-1 rounded-xl text-sm font-semibold text-white disabled:opacity-60"
              style={{ backgroundColor: 'var(--accent-emerald)' }}
            >
              {saving ? 'Saving...' : 'Save Routine'}
            </button>
          </div>
        </form>
      </Modal>

      <ExercisePickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        customExercises={customExercises}
        unit={unit}
        onSelect={handleAddTemplate}
        onCreateCustom={onCreateCustomExercise}
        onDeleteCustom={onDeleteCustomExercise}
      />
    </div>
  )
}

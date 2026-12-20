import { useMemo, useState, type FormEvent } from 'react'
import { Plus, Search, Trash2 } from 'lucide-react'
import { mergeExercises } from '../lib/exercises'
import {
  MUSCLE_GROUPS,
  type CustomExercise,
  type ExerciseTemplate,
  type MuscleGroup,
  type UnitPref,
} from '../types/database'
import { formatIncrement } from '../lib/units'
import { Modal } from './ui/Modal'

interface ExercisePickerModalProps {
  open: boolean
  onClose: () => void
  title?: string
  customExercises: CustomExercise[]
  unit: UnitPref
  onSelect: (exercise: ExerciseTemplate) => void
  onCreateCustom: (input: {
    name: string
    muscle_group: MuscleGroup
    equipment: string
    default_increment_kg: number
    notes?: string
  }) => Promise<CustomExercise>
  onDeleteCustom?: (id: string) => Promise<void>
}

const EQUIPMENT_OPTIONS = ['Barbell', 'Dumbbell', 'Cable', 'Machine', 'Bodyweight', 'Smith Machine', 'Kettlebell']

export function ExercisePickerModal({
  open,
  onClose,
  title = 'Add Exercise',
  customExercises,
  unit,
  onSelect,
  onCreateCustom,
  onDeleteCustom,
}: ExercisePickerModalProps) {
  const [query, setQuery] = useState('')
  const [selectedMuscle, setSelectedMuscle] = useState<'All' | MuscleGroup>('All')
  const [creating, setCreating] = useState(false)

  // Custom exercise form state
  const [newName, setNewName] = useState('')
  const [newMuscle, setNewMuscle] = useState<MuscleGroup>('Chest')
  const [newEquipment, setNewEquipment] = useState('Barbell')
  const [newIncrement, setNewIncrement] = useState(2.5)
  const [newNotes, setNewNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const allExercises = useMemo(() => {
    const mapped: ExerciseTemplate[] = customExercises.map((c) => ({
      name: c.name,
      muscle_group: c.muscle_group,
      equipment: c.equipment,
      default_increment_kg: Number(c.default_increment_kg),
      notes: c.notes ?? undefined,
      isCustom: true,
      customId: c.id,
    }))
    return mergeExercises(mapped)
  }, [customExercises])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return allExercises.filter((ex) => {
      if (selectedMuscle !== 'All' && ex.muscle_group !== selectedMuscle) return false
      if (!q) return true
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.muscle_group.toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q)
      )
    })
  }, [allExercises, query, selectedMuscle])

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault()
    setFormError(null)
    if (!newName.trim()) {
      setFormError('Exercise name is required.')
      return
    }
    setSaving(true)
    try {
      const saved = await onCreateCustom({
        name: newName.trim(),
        muscle_group: newMuscle,
        equipment: newEquipment,
        default_increment_kg: newIncrement,
        notes: newNotes.trim() || undefined,
      })
      onSelect({
        name: saved.name,
        muscle_group: saved.muscle_group,
        equipment: saved.equipment,
        default_increment_kg: Number(saved.default_increment_kg),
        notes: saved.notes ?? undefined,
        isCustom: true,
        customId: saved.id,
      })
      setNewName('')
      setNewNotes('')
      setCreating(false)
      onClose()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save custom exercise.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        setCreating(false)
        onClose()
      }}
      title={creating ? 'Create Custom Exercise' : title}
      subtitle={creating ? 'Saved to your cloud account across devices' : `${allExercises.length} exercises available`}
      maxWidthClass="max-w-xl"
    >
      {creating ? (
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <div
              className="rounded-xl border px-3 py-2 text-sm"
              style={{
                backgroundColor: 'var(--accent-danger-soft)',
                borderColor: 'var(--accent-danger)',
                color: 'var(--accent-danger-text)',
              }}
              role="alert"
            >
              {formError}
            </div>
          )}

          <div>
            <label htmlFor="custom-ex-name" className="mb-1.5 block text-sm font-medium">
              Exercise Name
            </label>
            <input
              id="custom-ex-name"
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g., Converging Chest Press"
              className="min-h-[44px] w-full rounded-xl border px-3.5 text-sm"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="custom-ex-muscle" className="mb-1.5 block text-sm font-medium">
                Muscle Group
              </label>
              <select
                id="custom-ex-muscle"
                value={newMuscle}
                onChange={(e) => setNewMuscle(e.target.value as MuscleGroup)}
                className="min-h-[44px] w-full rounded-xl border px-3 text-sm"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                {MUSCLE_GROUPS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="custom-ex-equip" className="mb-1.5 block text-sm font-medium">
                Equipment
              </label>
              <select
                id="custom-ex-equip"
                value={newEquipment}
                onChange={(e) => setNewEquipment(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border px-3 text-sm"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                {EQUIPMENT_OPTIONS.map((eq) => (
                  <option key={eq} value={eq}>
                    {eq}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="custom-ex-inc" className="mb-1.5 block text-sm font-medium">
                Default Step
              </label>
              <select
                id="custom-ex-inc"
                value={newIncrement}
                onChange={(e) => setNewIncrement(Number(e.target.value))}
                className="min-h-[44px] w-full rounded-xl border px-3 text-sm"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value={1.25}>{formatIncrement(1.25, unit)}</option>
                <option value={2.5}>{formatIncrement(2.5, unit)}</option>
                <option value={5}>{formatIncrement(5, unit)}</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="custom-ex-notes" className="mb-1.5 block text-sm font-medium">
              Pinned Form Cue (optional)
            </label>
            <textarea
              id="custom-ex-notes"
              rows={2}
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="Seat height, elbow path, tempo..."
              className="w-full rounded-xl border px-3.5 py-2.5 text-sm"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="min-h-[44px] flex-1 rounded-xl border text-sm font-semibold"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              Back
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] flex-1 rounded-xl text-sm font-semibold text-white disabled:opacity-60"
              style={{ backgroundColor: 'var(--accent-emerald)' }}
            >
              {saving ? 'Saving...' : 'Save & Select'}
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-3.5">
          {/* Search + Create button */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search exercises..."
                aria-label="Search exercises"
                className="min-h-[44px] w-full rounded-xl border pl-9 pr-3 text-sm"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setNewName(query.trim())
                setCreating(true)
              }}
              className="btn-touch inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold text-white"
              style={{ backgroundColor: 'var(--accent-emerald)' }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Custom</span>
            </button>
          </div>

          {/* Muscle filter chips */}
          <div className="scroll-x-contain flex gap-1.5 overflow-x-auto pb-1">
            {(['All', ...MUSCLE_GROUPS] as const).map((group) => {
              const active = selectedMuscle === group
              return (
                <button
                  key={group}
                  type="button"
                  onClick={() => setSelectedMuscle(group)}
                  className="min-h-[36px] shrink-0 rounded-full border px-3 text-xs font-semibold transition"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--accent-emerald-soft)',
                          borderColor: 'var(--accent-emerald-border)',
                          color: 'var(--accent-emerald-text)',
                        }
                      : {
                          backgroundColor: 'var(--bg-surface-muted)',
                          borderColor: 'transparent',
                          color: 'var(--text-secondary)',
                        }
                  }
                >
                  {group}
                </button>
              )
            })}
          </div>

          {/* Results (single scroll container via Modal body; content-visibility keeps 55+ rows crisp) */}
          <div className="space-y-1.5">
            {filtered.length === 0 ? (
              <div className="py-8 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
                No matching exercises. Tap <strong>Custom</strong> to add it to your cloud library.
              </div>
            ) : (
              filtered.map((ex) => (
                <div
                  key={`${ex.isCustom ? 'c' : 'b'}_${ex.name}`}
                  className="cv-row pan-y-card flex items-center gap-2 rounded-xl border p-1"
                  style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface-elevated)' }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(ex)
                      onClose()
                    }}
                    className="flex min-h-[48px] flex-1 flex-col items-start justify-center rounded-lg px-3 py-1.5 text-left transition hover:opacity-85"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold">{ex.name}</span>
                      {ex.isCustom && (
                        <span
                          className="rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
                          style={{
                            backgroundColor: 'var(--accent-emerald-soft)',
                            color: 'var(--accent-emerald-text)',
                          }}
                        >
                          Custom
                        </span>
                      )}
                    </div>
                    <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      {ex.muscle_group} · {ex.equipment} · +{formatIncrement(ex.default_increment_kg, unit)}
                    </span>
                  </button>
                  {ex.isCustom && ex.customId && onDeleteCustom && (
                    <button
                      type="button"
                      onClick={() => onDeleteCustom(ex.customId!)}
                      className="btn-touch flex items-center justify-center rounded-lg"
                      style={{ color: 'var(--text-muted)' }}
                      aria-label={`Delete custom exercise ${ex.name}`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </Modal>
  )
}

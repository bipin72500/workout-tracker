import { useMemo, useState } from 'react'
import { Plus, Search, Trash2 } from 'lucide-react'
import { fuzzyScoreExercise, mergeExercises } from '../data/exercises'
import { formatIncrement } from '../lib/units'
import {
  MUSCLE_GROUPS,
  normalizeMuscleGroup,
  type CustomExercise,
  type ExerciseTemplate,
  type MuscleGroup,
  type UnitPref,
} from '../types/database'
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

export function ExercisePickerModal({
  open,
  onClose,
  title = 'Choose Exercise',
  customExercises,
  unit,
  onSelect,
  onCreateCustom,
  onDeleteCustom,
}: ExercisePickerModalProps) {
  const [query, setQuery] = useState('')
  const [selectedMuscle, setSelectedMuscle] = useState<'All' | MuscleGroup>('All')

  // Instant inline custom create flow
  const [quickCreateOpen, setQuickCreateOpen] = useState(false)
  const [quickMuscle, setQuickMuscle] = useState<MuscleGroup>('Full Body')
  const [quickSaving, setQuickSaving] = useState(false)
  const [quickError, setQuickError] = useState<string | null>(null)

  const allExercises = useMemo(() => {
    const mapped: ExerciseTemplate[] = customExercises.map((c) => ({
      name: c.name,
      muscle_group: normalizeMuscleGroup(c.muscle_group),
      equipment: c.equipment,
      default_increment_kg: Number(c.default_increment_kg),
      notes: c.notes ?? undefined,
      isCustom: true,
      customId: c.id,
    }))
    return mergeExercises(mapped)
  }, [customExercises])

  const trimmedQuery = query.trim()

  const filtered = useMemo(() => {
    const results: Array<{ ex: ExerciseTemplate; score: number }> = []
    for (const ex of allExercises) {
      if (selectedMuscle !== 'All' && normalizeMuscleGroup(ex.muscle_group) !== selectedMuscle) {
        continue
      }
      const score = fuzzyScoreExercise(ex, trimmedQuery)
      if (score > 0) {
        results.push({ ex, score })
      }
    }
    if (trimmedQuery) {
      results.sort((a, b) => b.score - a.score || a.ex.name.localeCompare(b.ex.name))
    }
    return results.map((r) => r.ex)
  }, [allExercises, trimmedQuery, selectedMuscle])

  const hasExactMatch = useMemo(() => {
    if (!trimmedQuery) return true
    const lower = trimmedQuery.toLowerCase()
    return allExercises.some((ex) => ex.name.trim().toLowerCase() === lower)
  }, [allExercises, trimmedQuery])

  const handleResetAndClose = () => {
    setQuery('')
    setQuickCreateOpen(false)
    setQuickError(null)
    onClose()
  }

  const handleInstantCreate = async (muscleChoice: MuscleGroup) => {
    if (!trimmedQuery) return
    setQuickError(null)
    setQuickSaving(true)
    try {
      const saved = await onCreateCustom({
        name: trimmedQuery,
        muscle_group: muscleChoice,
        equipment: 'Custom',
        default_increment_kg: 2.5,
      })
      onSelect({
        name: saved.name,
        muscle_group: normalizeMuscleGroup(saved.muscle_group),
        equipment: saved.equipment,
        default_increment_kg: Number(saved.default_increment_kg),
        notes: saved.notes ?? undefined,
        isCustom: true,
        customId: saved.id,
      })
      handleResetAndClose()
    } catch (err) {
      setQuickError(err instanceof Error ? err.message : 'Could not save custom exercise.')
    } finally {
      setQuickSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={handleResetAndClose}
      title={title}
      subtitle={`${allExercises.length} exercises · try shortcuts like "incline db", "rdl", "ohp"`}
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-3.5">
        {/* Search bar */}
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
            style={{ color: 'var(--text-muted)' }}
            aria-hidden="true"
          />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setQuickCreateOpen(false)
              setQuickError(null)
            }}
            placeholder="Search or type any exercise name..."
            aria-label="Search or create exercise"
            className="min-h-[46px] w-full rounded-xl border pl-10 pr-4 text-sm"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
        </div>

        {/* Smooth horizontal muscle-group filter pills */}
        <div className="scroll-x-contain flex gap-1.5 overflow-x-auto pb-1">
          {(['All', ...MUSCLE_GROUPS] as const).map((group) => {
            const active = selectedMuscle === group
            return (
              <button
                key={group}
                type="button"
                onClick={() => setSelectedMuscle(group)}
                aria-pressed={active}
                className="min-h-[36px] shrink-0 rounded-full border px-3 text-xs font-medium transition-colors"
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

        {/* Zero Dead-End One-Tap Instant Custom Create */}
        {trimmedQuery && !hasExactMatch && (
          <div
            className="rounded-xl border p-3"
            style={{
              backgroundColor: 'var(--accent-emerald-soft)',
              borderColor: 'var(--accent-emerald-border)',
            }}
          >
            {quickError && (
              <p className="mb-2 text-xs" style={{ color: 'var(--accent-danger-text)' }} role="alert">
                {quickError}
              </p>
            )}

            {!quickCreateOpen ? (
              <button
                type="button"
                onClick={() => {
                  setQuickMuscle(selectedMuscle === 'All' ? 'Full Body' : selectedMuscle)
                  setQuickCreateOpen(true)
                }}
                className="flex min-h-[44px] w-full items-center gap-2 text-left text-sm font-semibold"
                style={{ color: 'var(--accent-emerald-text)' }}
              >
                <Plus className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                <span className="truncate">Create &ldquo;{trimmedQuery}&rdquo;</span>
              </button>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                    Save &ldquo;{trimmedQuery}&rdquo;
                  </span>
                  <button
                    type="button"
                    disabled={quickSaving}
                    onClick={() => void handleInstantCreate(quickMuscle)}
                    className="min-h-[38px] shrink-0 rounded-xl px-4 text-xs font-semibold text-white disabled:opacity-60"
                    style={{ backgroundColor: 'var(--accent-emerald)' }}
                  >
                    {quickSaving ? 'Saving...' : 'Save & Use'}
                  </button>
                </div>

                <div>
                  <p className="mb-1.5 text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                    Optional: pick muscle group
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {MUSCLE_GROUPS.map((m) => {
                      const active = quickMuscle === m
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setQuickMuscle(m)}
                          aria-pressed={active}
                          className="min-h-[32px] rounded-full border px-2.5 text-[11px] font-medium transition-colors"
                          style={
                            active
                              ? {
                                  backgroundColor: 'var(--accent-emerald)',
                                  borderColor: 'var(--accent-emerald)',
                                  color: '#FFFFFF',
                                }
                              : {
                                  backgroundColor: 'var(--bg-surface)',
                                  borderColor: 'var(--border-subtle)',
                                  color: 'var(--text-secondary)',
                                }
                          }
                        >
                          {m}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Exercise list (single Modal scroll container + content-visibility: auto for 60fps) */}
        <div className="space-y-1.5">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
              {trimmedQuery
                ? `Tap "Create" above to add "${trimmedQuery}" to your cloud library.`
                : 'No exercises in this filter.'}
            </div>
          ) : (
            filtered.map((ex) => (
              <div
                key={`${ex.isCustom ? 'c' : 'b'}_${ex.name}`}
                className="cv-row pan-y-card flex items-center gap-1 rounded-xl border p-1 transition-colors hover:border-[var(--border-strong)]"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface-elevated)',
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelect(ex)
                    handleResetAndClose()
                  }}
                  className="flex min-h-[48px] flex-1 flex-col items-start justify-center rounded-lg px-3 py-1.5 text-left"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                      {ex.name}
                    </span>
                    {ex.isCustom && (
                      <span
                        className="rounded px-1.5 py-0.5 text-[10px] font-medium"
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
                    onClick={() => void onDeleteCustom(ex.customId!)}
                    className="btn-touch flex items-center justify-center rounded-lg transition-opacity hover:opacity-80"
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
    </Modal>
  )
}

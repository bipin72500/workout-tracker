import { useMemo, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import { BUILTIN_EXERCISES, fuzzyScoreExercise } from '../data/exercises'
import { MUSCLE_GROUPS, type ExerciseTemplate, type MuscleGroup } from '../types/database'
import { Modal } from './ui/Modal'

interface ExerciseSelectModalProps {
  open: boolean
  onClose: () => void
  title?: string
  knownCustomNames: string[]
  onSelect: (exerciseName: string) => void
}

export function ExerciseSelectModal({
  open,
  onClose,
  title = 'Add Exercise',
  knownCustomNames,
  onSelect,
}: ExerciseSelectModalProps) {
  const [query, setQuery] = useState('')
  const [selectedMuscle, setSelectedMuscle] = useState<'All' | MuscleGroup>('All')

  const allExercises = useMemo<ExerciseTemplate[]>(() => {
    const builtinNames = new Set(BUILTIN_EXERCISES.map((e) => e.name.trim().toLowerCase()))
    const customItems: ExerciseTemplate[] = []
    for (const raw of knownCustomNames) {
      const clean = raw.trim()
      if (!clean || builtinNames.has(clean.toLowerCase())) continue
      builtinNames.add(clean.toLowerCase())
      customItems.push({
        name: clean,
        muscle_group: 'Full Body',
        equipment: 'Custom',
        default_increment_kg: 2.5,
        isCustom: true,
      })
    }
    return [...customItems, ...BUILTIN_EXERCISES]
  }, [knownCustomNames])

  const trimmed = query.trim()

  const filtered = useMemo(() => {
    const results: Array<{ ex: ExerciseTemplate; score: number }> = []
    for (const ex of allExercises) {
      if (selectedMuscle !== 'All' && ex.muscle_group !== selectedMuscle) continue
      const score = fuzzyScoreExercise(ex, trimmed)
      if (score > 0) results.push({ ex, score })
    }
    if (trimmed) {
      results.sort((a, b) => b.score - a.score || a.ex.name.localeCompare(b.ex.name))
    }
    return results.slice(0, 80).map((r) => r.ex)
  }, [allExercises, trimmed, selectedMuscle])

  const exactMatch = useMemo(() => {
    if (!trimmed) return true
    const lower = trimmed.toLowerCase()
    return allExercises.some((e) => e.name.trim().toLowerCase() === lower)
  }, [allExercises, trimmed])

  const handleChoose = (name: string) => {
    onSelect(name.trim())
    setQuery('')
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        setQuery('')
        onClose()
      }}
      title={title}
      subtitle="Search 350+ exercises or create your own in one tap."
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
            style={{ color: 'var(--text-muted)' }}
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search bench, squat, curl, incline db..."
            aria-label="Search exercises"
            autoFocus
            className="min-h-[46px] w-full rounded-xl border pl-10 pr-4 text-sm"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
        </div>

        {/* Horizontal muscle pills */}
        <div className="scroll-x-contain flex gap-1.5 overflow-x-auto pb-1">
          {(['All', ...MUSCLE_GROUPS] as const).map((group) => {
            const active = selectedMuscle === group
            return (
              <button
                key={group}
                type="button"
                onClick={() => setSelectedMuscle(group)}
                className="min-h-[36px] shrink-0 whitespace-nowrap rounded-full border px-3 text-[11px] font-medium"
                style={
                  active
                    ? {
                        backgroundColor: 'var(--bg-surface-muted)',
                        borderColor: 'var(--border-strong)',
                        color: 'var(--text-primary)',
                      }
                    : { borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }
                }
              >
                {group}
              </button>
            )
          })}
        </div>

        {/* Instant 1-tap custom create */}
        {trimmed.length > 0 && !exactMatch && (
          <button
            type="button"
            onClick={() => handleChoose(trimmed)}
            className="flex min-h-[48px] w-full items-center gap-2 rounded-xl border border-dashed px-4 text-left text-sm font-medium"
            style={{
              borderColor: 'var(--accent-emerald-border)',
              backgroundColor: 'var(--accent-emerald-soft)',
              color: 'var(--accent-emerald-text)',
            }}
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Create &quot;{trimmed}&quot;</span>
          </button>
        )}

        {/* Exercise list (content-visibility: auto in safe non-table list) */}
        <div
          className="divide-y rounded-xl border"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          {filtered.length === 0 ? (
            <div className="p-6 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
              No match found. Tap Create above to use &quot;{trimmed}&quot;.
            </div>
          ) : (
            filtered.map((ex) => (
              <button
                key={ex.name}
                type="button"
                onClick={() => handleChoose(ex.name)}
                className="cv-row flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-[var(--bg-surface-elevated)]"
              >
                <div className="min-w-0">
                  <span className="block truncate text-sm font-medium">{ex.name}</span>
                  <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {ex.muscle_group} · {ex.equipment}
                  </span>
                </div>
                <Plus className="h-4 w-4 shrink-0" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
              </button>
            ))
          )}
        </div>
      </div>
    </Modal>
  )
}

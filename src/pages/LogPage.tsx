import { memo, useMemo, useRef, useState } from 'react'
import { Check, Plus, Trash2, X } from 'lucide-react'
import { ExerciseSelectModal } from '../components/ExerciseSelectModal'
import { useToast } from '../contexts/ToastContext'
import { formatDateDisplay, getLocalDateKey } from '../lib/dateUtils'
import { computeWeekNumber, getLastBestSet, isSetPersonalBest } from '../lib/math'
import {
  detectOutliers,
  filterAndRenumberSets,
  shouldAllowAction,
  type OutlierWarning,
} from '../lib/smartFilter'
import { formatWeight, toKg } from '../lib/units'
import type { UnitPref, WorkoutDay, WorkoutSession } from '../types/database'

interface DraftSetRow {
  id: string
  weight: string // blank string by default — STRICT ZERO AUTO-FILL
  reps: string   // blank string by default — STRICT ZERO AUTO-FILL
}

interface DraftExerciseBlock {
  id: string
  exercise_name: string
  sets: DraftSetRow[]
}

interface LogPageProps {
  days: WorkoutDay[]
  sessions: WorkoutSession[]
  unit: UnitPref
  onSaveSession: (input: {
    log_date: string
    day_name: string
    week_number: number
    sets: Array<{ exercise_name: string; set_number: number; weight: number; reps: number }>
  }) => Promise<void>
  onGoToSplit: () => void
  onSaved: () => void
}

function makeBlankSet(): DraftSetRow {
  return {
    id: `s_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    weight: '',
    reps: '',
  }
}

export const LogPage = memo(function LogPage({
  days,
  sessions,
  unit,
  onSaveSession,
  onGoToSplit,
  onSaved,
}: LogPageProps) {
  const { showToast } = useToast()

  const [logDate, setLogDate] = useState(() => getLocalDateKey())
  const [selectedDayName, setSelectedDayName] = useState<string>('')
  const [blocks, setBlocks] = useState<DraftExerciseBlock[]>([])
  const [pickerOpen, setPickerOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [outliers, setOutliers] = useState<OutlierWarning[]>([])
  const lastSaveRef = useRef(0)

  const weekNumber = useMemo(
    () => computeWeekNumber(logDate, sessions),
    [logDate, sessions]
  )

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

  const loadDay = (day: WorkoutDay) => {
    setSelectedDayName(day.day_name)
    setOutliers([])
    setBlocks(
      day.exercises.map((name, idx) => ({
        id: `ex_${day.id}_${idx}_${Date.now()}`,
        exercise_name: name,
        // STRICT ZERO AUTO-FILL: 3 blank rows ready for post-workout entry
        sets: [makeBlankSet(), makeBlankSet(), makeBlankSet()],
      }))
    )
  }

  const addExerciseBlock = (name: string) => {
    if (!selectedDayName) setSelectedDayName('Workout')
    setOutliers([])
    setBlocks((prev) => [
      ...prev,
      {
        id: `ex_extra_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        exercise_name: name,
        sets: [makeBlankSet(), makeBlankSet()],
      },
    ])
  }

  const updateSetField = (
    blockId: string,
    setId: string,
    field: 'weight' | 'reps',
    value: string
  ) => {
    if (outliers.length > 0) setOutliers([])
    setBlocks((prev) =>
      prev.map((b) =>
        b.id !== blockId
          ? b
          : {
              ...b,
              sets: b.sets.map((st) => (st.id !== setId ? st : { ...st, [field]: value })),
            }
      )
    )
  }

  const addSetRow = (blockId: string) => {
    setBlocks((prev) =>
      prev.map((b) => (b.id !== blockId ? b : { ...b, sets: [...b.sets, makeBlankSet()] }))
    )
  }

  const removeSetRow = (blockId: string, setId: string) => {
    if (outliers.length > 0) setOutliers([])
    setBlocks((prev) =>
      prev.map((b) =>
        b.id !== blockId ? b : { ...b, sets: b.sets.filter((st) => st.id !== setId) }
      )
    )
  }

  const removeExerciseBlock = (blockId: string) => {
    if (outliers.length > 0) setOutliers([])
    setBlocks((prev) => prev.filter((b) => b.id !== blockId))
  }

  const filledSets = useMemo(() => {
    const rawRows = blocks.flatMap((b) =>
      b.sets.map((st) => ({
        exercise_name: b.exercise_name,
        weightRaw: st.weight,
        repsRaw: st.reps,
      }))
    )
    return filterAndRenumberSets(rawRows, (val) => toKg(val, unit))
  }, [blocks, unit])

  const commitSave = async (skipOutlierCheck: boolean) => {
    if (isSaving || !shouldAllowAction(lastSaveRef, 300)) return
    if (filledSets.length === 0) {
      showToast('Enter at least one set before saving.', 'info')
      return
    }

    if (!skipOutlierCheck) {
      const flagged = detectOutliers(filledSets, sessions, unit)
      if (flagged.length > 0) {
        setOutliers(flagged)
        return
      }
    }

    const dayLabel = selectedDayName.trim() || 'Workout'
    setIsSaving(true)
    setOutliers([])
    try {
      const prCount = filledSets.filter((st) =>
        isSetPersonalBest(sessions, st.exercise_name, st.weight, st.reps)
      ).length

      await onSaveSession({
        log_date: logDate,
        day_name: dayLabel,
        week_number: weekNumber,
        sets: filledSets,
      })

      setBlocks([])
      setSelectedDayName('')
      showToast(
        prCount > 0
          ? `Saved · ${prCount} new best${prCount > 1 ? 's' : ''}`
          : `Saved (${filledSets.length} sets)`,
        prCount > 0 ? 'pr' : 'success',
        2600
      )
      onSaved()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save workout.', 'error')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Header + local YYYY-MM-DD date */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">Log Workout</h1>
            <span
              className="tabular-nums rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-muted)',
              }}
            >
              Week {weekNumber}
            </span>
          </div>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
            {formatDateDisplay(logDate)} · Enter what you lifted after your session.
          </p>
        </div>

        <label className="block sm:w-44">
          <span className="sr-only">Workout date</span>
          <input
            type="date"
            value={logDate}
            onChange={(e) => setLogDate(e.target.value || getLocalDateKey())}
            className="tabular-nums min-h-[44px] w-full rounded-xl border px-3 text-sm"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
        </label>
      </header>

      {/* Pick a saved Workout Day */}
      {blocks.length === 0 ? (
        <section className="space-y-3" aria-label="Choose workout day">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Choose a Day from Your Split
            </h2>
            <button
              type="button"
              onClick={onGoToSplit}
              className="text-xs font-medium"
              style={{ color: 'var(--accent-emerald-text)' }}
            >
              Edit Split
            </button>
          </div>

          {days.length === 0 ? (
            <div className="surface-card space-y-3 p-8 text-center">
              <p className="text-sm font-medium">Set up your split first</p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Save your workout days (like Push, Pull, Legs) once, then log in seconds every day.
              </p>
              <div className="flex flex-col justify-center gap-2 pt-1 sm:flex-row">
                <button
                  type="button"
                  onClick={onGoToSplit}
                  className="min-h-[44px] rounded-xl px-5 text-sm font-semibold text-white"
                  style={{ backgroundColor: 'var(--accent-emerald)' }}
                >
                  Create My Split
                </button>
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="min-h-[44px] rounded-xl border px-5 text-sm font-medium"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                >
                  Log Single Exercise
                </button>
              </div>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {days.map((day) => (
                <button
                  key={day.id}
                  type="button"
                  onClick={() => loadDay(day)}
                  className="surface-card pan-y-card flex min-h-[76px] flex-col items-start justify-center p-4 text-left transition-colors hover:border-[var(--border-strong)]"
                >
                  <span className="text-base font-semibold tracking-tight">{day.day_name}</span>
                  <span className="mt-1 line-clamp-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                    {day.exercises.length > 0 ? day.exercises.join(' · ') : 'No exercises yet'}
                  </span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="flex min-h-[76px] items-center justify-center gap-2 rounded-2xl border border-dashed p-4 text-sm font-medium transition-colors hover:border-[var(--border-strong)]"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Quick Single Exercise</span>
              </button>
            </div>
          )}
        </section>
      ) : (
        /* Active Post-Workout Form (Zero Auto-Fill) */
        <div className="space-y-4">
          <div className="surface-card flex flex-wrap items-center justify-between gap-2 px-4 py-3">
            <div className="min-w-0">
              <p className="truncate text-base font-semibold">{selectedDayName}</p>
              <p className="tabular-nums text-xs" style={{ color: 'var(--text-muted)' }}>
                {filledSets.length} set{filledSets.length === 1 ? '' : 's'} entered
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setBlocks([])
                setSelectedDayName('')
              }}
              className="min-h-[40px] rounded-xl border px-3 text-xs font-medium"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
            >
              Change Day
            </button>
          </div>

          {blocks.map((block) => {
            const last = getLastBestSet(sessions, block.exercise_name)
            return (
              <article key={block.id} className="surface-card cv-card pan-y-card space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="truncate text-base font-semibold tracking-tight">
                      {block.exercise_name}
                    </h2>
                    <p className="tabular-nums mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                      {last
                        ? `Last: ${formatWeight(last.weight, unit, true)} × ${last.reps}`
                        : 'First time logging'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeExerciseBlock(block.id)}
                    className="btn-touch flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                    style={{ color: 'var(--text-muted)' }}
                    aria-label={`Remove ${block.exercise_name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                {/* Column labels */}
                <div
                  className="grid grid-cols-[36px_1fr_1fr_36px] items-center gap-2 px-0.5 text-[11px] font-medium uppercase tracking-wider"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <span className="text-center">Set</span>
                  <span className="text-center">Weight ({unit})</span>
                  <span className="text-center">Reps</span>
                  <span className="sr-only">Delete</span>
                </div>

                {/* Blank set rows */}
                <div className="space-y-2">
                  {block.sets.map((st, idx) => (
                    <div
                      key={st.id}
                      className="grid grid-cols-[36px_1fr_1fr_36px] items-center gap-2"
                    >
                      <span
                        className="tabular-nums flex h-11 items-center justify-center rounded-xl text-xs font-semibold"
                        style={{
                          backgroundColor: 'var(--bg-surface-muted)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {idx + 1}
                      </span>
                      <input
                        type="text"
                        inputMode="decimal"
                        enterKeyHint="next"
                        value={st.weight}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) => updateSetField(block.id, st.id, 'weight', e.target.value)}
                        placeholder="—"
                        aria-label={`${block.exercise_name} set ${idx + 1} weight in ${unit}`}
                        className="tabular-nums min-h-[46px] w-full rounded-xl border px-3 text-center text-base font-semibold"
                        style={{
                          backgroundColor: 'var(--bg-input)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      />
                      <input
                        type="text"
                        inputMode="numeric"
                        enterKeyHint="next"
                        value={st.reps}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) => updateSetField(block.id, st.id, 'reps', e.target.value)}
                        placeholder="—"
                        aria-label={`${block.exercise_name} set ${idx + 1} reps`}
                        className="tabular-nums min-h-[46px] w-full rounded-xl border px-3 text-center text-base font-semibold"
                        style={{
                          backgroundColor: 'var(--bg-input)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      />
                      <button
                        type="button"
                        disabled={block.sets.length <= 1}
                        onClick={() => removeSetRow(block.id, st.id)}
                        className="flex h-11 w-9 items-center justify-center rounded-xl disabled:opacity-25"
                        style={{ color: 'var(--text-muted)' }}
                        aria-label={`Remove set ${idx + 1}`}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => addSetRow(block.id)}
                  className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-dashed text-xs font-medium"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add Set</span>
                </button>
              </article>
            )
          })}

          {/* Calm inline outlier confirmation before saving */}
          {outliers.length > 0 && (
            <div
              className="surface-card-elevated space-y-2.5 p-4"
              style={{ borderColor: 'var(--accent-amber-border)' }}
              role="status"
            >
              <p className="text-xs font-semibold" style={{ color: 'var(--accent-amber-text)' }}>
                Double-check before saving
              </p>
              <ul className="space-y-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                {outliers.slice(0, 3).map((w, i) => (
                  <li key={`${w.exercise_name}_${w.set_number}_${i}`} className="tabular-nums">
                    <span className="font-medium">{w.exercise_name}</span> (Set {w.set_number}): {w.reason}
                  </li>
                ))}
              </ul>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setOutliers([])}
                  className="min-h-[44px] flex-1 rounded-xl border px-3 text-xs font-medium transition active:scale-[0.98]"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                >
                  Edit
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void commitSave(true)}
                  className="min-h-[44px] flex-1 rounded-xl px-3 text-xs font-semibold text-white transition active:scale-[0.98] disabled:opacity-50"
                  style={{ backgroundColor: 'var(--accent-emerald)' }}
                >
                  Save anyway
                </button>
              </div>
            </div>
          )}

          {/* Bottom-reachable action bar */}
          <div className="flex flex-col gap-2.5 pt-2 sm:flex-row">
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-2xl border text-sm font-medium transition active:scale-[0.98]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Exercise</span>
            </button>
            <button
              type="button"
              disabled={isSaving || filledSets.length === 0}
              onClick={() => void commitSave(false)}
              className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-45"
              style={{ backgroundColor: 'var(--accent-emerald)' }}
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>{isSaving ? 'Saving...' : `Save Workout (${filledSets.length})`}</span>
            </button>
          </div>
        </div>
      )}

      <ExerciseSelectModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Add Exercise"
        knownCustomNames={knownCustomNames}
        onSelect={addExerciseBlock}
      />
    </div>
  )
})

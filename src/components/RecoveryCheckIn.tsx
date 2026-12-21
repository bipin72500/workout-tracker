import { memo, useEffect, useState } from 'react'
import { ChevronDown, ChevronUp, HeartPulse } from 'lucide-react'
import { useToast } from '../contexts/ToastContext'
import { formatWeight, fromKg, toKg, toLocalDateKey } from '../lib/units'
import { computeBmi, computeRecoveryIndex } from '../lib/weeklyAnalytics'
import type { BodyweightLog, RecoveryLog, UnitPref } from '../types/database'

interface RecoveryCheckInProps {
  todayDate?: string
  existingLog: RecoveryLog | null
  todayBodyweight: BodyweightLog | null
  heightCm: number | null | undefined
  unit: UnitPref
  onSave: (input: {
    logged_date: string
    sleep_hours: number | null
    sleep_quality: number | null
    energy_level: number | null
    soreness_level: number | null
    bodyweight_kg: number | null
    notes?: string | null
  }) => Promise<void>
}

const SCALE = [1, 2, 3, 4, 5] as const

export const RecoveryCheckIn = memo(function RecoveryCheckIn({
  todayDate,
  existingLog,
  todayBodyweight,
  heightCm,
  unit,
  onSave,
}: RecoveryCheckInProps) {
  const { showToast } = useToast()
  const dateKey = todayDate ?? toLocalDateKey(new Date())

  const [open, setOpen] = useState(false)
  const [sleepHours, setSleepHours] = useState<string>('')
  const [sleepQuality, setSleepQuality] = useState<number | null>(null)
  const [energyLevel, setEnergyLevel] = useState<number | null>(null)
  const [sorenessLevel, setSorenessLevel] = useState<number | null>(null)
  const [bodyweightInput, setBodyweightInput] = useState<string>('')
  const [saving, setSaving] = useState(false)

  // Hydrate strictly from today's ALREADY-SAVED record (never pre-fill from past days)
  useEffect(() => {
    setSleepHours(existingLog?.sleep_hours != null ? String(existingLog.sleep_hours) : '')
    setSleepQuality(existingLog?.sleep_quality ?? null)
    setEnergyLevel(existingLog?.energy_level ?? null)
    setSorenessLevel(existingLog?.soreness_level ?? null)
    const linkedBw = existingLog?.bodyweight_kg ?? todayBodyweight?.weight_kg ?? null
    setBodyweightInput(linkedBw != null ? String(fromKg(linkedBw, unit)) : '')
  }, [existingLog, todayBodyweight, unit])

  const parsedSleep = sleepHours.trim() === '' ? null : Number(sleepHours)
  const parsedBwKg =
    bodyweightInput.trim() === '' || !Number.isFinite(Number(bodyweightInput))
      ? null
      : toKg(Math.max(0, Number(bodyweightInput)), unit)

  const liveScore = computeRecoveryIndex({
    sleep_hours: parsedSleep !== null && Number.isFinite(parsedSleep) ? parsedSleep : null,
    sleep_quality: sleepQuality,
    energy_level: energyLevel,
    soreness_level: sorenessLevel,
  })

  const liveBmi = computeBmi(parsedBwKg ?? todayBodyweight?.weight_kg ?? null, heightCm)

  const handleSave = async () => {
    if (
      parsedSleep === null &&
      sleepQuality === null &&
      energyLevel === null &&
      sorenessLevel === null &&
      parsedBwKg === null
    ) {
      showToast('Enter at least one optional field to save.', 'info', 2200)
      return
    }
    if (parsedSleep !== null && (!Number.isFinite(parsedSleep) || parsedSleep < 0 || parsedSleep > 24)) {
      showToast('Sleep hours must be between 0 and 24.', 'info')
      return
    }

    setSaving(true)
    try {
      await onSave({
        logged_date: dateKey,
        sleep_hours: parsedSleep,
        sleep_quality: sleepQuality,
        energy_level: energyLevel,
        soreness_level: sorenessLevel,
        bodyweight_kg: parsedBwKg,
      })
      showToast('Recovery check-in saved', 'success', 2000)
      setOpen(false)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save check-in.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const savedScore = computeRecoveryIndex(existingLog)

  return (
    <section
      className="surface-card pan-y-card overflow-hidden"
      aria-label="Optional recovery check-in"
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--bg-surface-elevated)]"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <HeartPulse
            className="h-4 w-4 shrink-0"
            style={{
              color:
                savedScore !== null && savedScore >= 70
                  ? 'var(--accent-emerald)'
                  : 'var(--text-muted)',
            }}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <span className="text-sm font-medium">Recovery Check-in</span>
            <span className="ml-2 text-xs" style={{ color: 'var(--text-muted)' }}>
              {savedScore !== null
                ? `${savedScore}% readiness${existingLog?.sleep_hours ? ` · ${existingLog.sleep_hours}h` : ''}`
                : 'Optional'}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {savedScore !== null && (
            <span
              className="tabular-nums rounded-full px-2.5 py-0.5 text-[11px] font-medium"
              style={{
                backgroundColor:
                  savedScore >= 70 ? 'var(--accent-emerald-soft)' : 'var(--accent-calm-soft)',
                color:
                  savedScore >= 70 ? 'var(--accent-emerald-text)' : 'var(--accent-calm-text)',
              }}
            >
              {savedScore}%
            </span>
          )}
          {open ? (
            <ChevronUp className="h-4 w-4" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
          )}
        </div>
      </button>

      {open && (
        <div
          className="space-y-4 border-t px-4 py-4"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface-elevated)' }}
        >
          {/* Sleep duration + optional body weight / BMI */}
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Sleep (hrs)
              </span>
              <input
                type="number"
                inputMode="decimal"
                step="0.5"
                min="0"
                max="24"
                value={sleepHours}
                onChange={(e) => setSleepHours(e.target.value)}
                placeholder="e.g., 7.5"
                className="tabular-nums min-h-[44px] w-full rounded-xl border px-3 text-sm"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Body Wt ({unit})
              </span>
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                min="0"
                max="500"
                value={bodyweightInput}
                onChange={(e) => setBodyweightInput(e.target.value)}
                placeholder="Optional"
                className="tabular-nums min-h-[44px] w-full rounded-xl border px-3 text-sm"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </label>
          </div>

          {liveBmi && (
            <p className="tabular-nums text-xs" style={{ color: 'var(--text-muted)' }}>
              Linked BMI: <strong style={{ color: 'var(--text-secondary)' }}>{liveBmi.value}</strong> ({liveBmi.label})
              {todayBodyweight && (
                <span> · Today&apos;s weigh-in {formatWeight(todayBodyweight.weight_kg, unit, true)}</span>
              )}
            </p>
          )}

          {/* 1–5 Rating Rows */}
          <ScalePicker
            label="Sleep Quality"
            lowHint="Restless"
            highHint="Deep"
            value={sleepQuality}
            onChange={setSleepQuality}
          />
          <ScalePicker
            label="Energy / Readiness"
            lowHint="Low"
            highHint="Sharp"
            value={energyLevel}
            onChange={setEnergyLevel}
          />
          <ScalePicker
            label="Muscle Soreness"
            lowHint="Fresh"
            highHint="Sore"
            value={sorenessLevel}
            onChange={setSorenessLevel}
          />

          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="tabular-nums text-xs" style={{ color: 'var(--text-muted)' }}>
              {liveScore !== null ? `Recovery Index: ${liveScore}%` : 'All fields optional'}
            </span>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="min-h-[42px] rounded-xl px-5 text-xs font-semibold text-white transition-transform active:scale-[0.98] disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent-emerald)' }}
            >
              {saving ? 'Saving...' : 'Save Check-in'}
            </button>
          </div>
        </div>
      )}
    </section>
  )
})

function ScalePicker({
  label,
  lowHint,
  highHint,
  value,
  onChange,
}: {
  label: string
  lowHint: string
  highHint: string
  value: number | null
  onChange: (next: number | null) => void
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-[11px]">
        <span className="font-medium uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
          {label}
        </span>
        <span style={{ color: 'var(--text-muted)' }}>
          1 {lowHint} · 5 {highHint}
        </span>
      </div>
      <div className="grid grid-cols-5 gap-1.5" role="group" aria-label={label}>
        {SCALE.map((n) => {
          const active = value === n
          return (
            <button
              key={n}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(active ? null : n)}
              className="tabular-nums min-h-[44px] rounded-xl border text-sm font-medium transition-colors"
              style={
                active
                  ? {
                      backgroundColor: 'var(--accent-emerald-soft)',
                      borderColor: 'var(--accent-emerald-border)',
                      color: 'var(--accent-emerald-text)',
                    }
                  : {
                      backgroundColor: 'var(--bg-input)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-secondary)',
                    }
              }
            >
              {n}
            </button>
          )
        })}
      </div>
    </div>
  )
}

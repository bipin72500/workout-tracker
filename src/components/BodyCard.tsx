import { memo, useEffect, useState } from 'react'
import { Scale, Trash2 } from 'lucide-react'
import { useToast } from '../contexts/ToastContext'
import { formatWeight, fromKg, toKg } from '../lib/units'
import { computeBmi } from '../lib/weeklyAnalytics'
import type { BodyMetric, UnitPref } from '../types/database'

interface BodyCardProps {
  selectedDate: string
  existingMetric: BodyMetric | null
  profileHeightCm: number | null
  unit: UnitPref
  onSave: (input: {
    log_date: string
    height_cm: number | null
    weight_kg: number
    bmi: number | null
    notes?: string | null
  }) => Promise<void>
  onDelete: (id: string) => Promise<void>
}

export const BodyCard = memo(function BodyCard({
  selectedDate,
  existingMetric,
  profileHeightCm,
  unit,
  onSave,
  onDelete,
}: BodyCardProps) {
  const { showToast } = useToast()
  const [heightInput, setHeightInput] = useState('')
  const [weightInput, setWeightInput] = useState('')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)

  // Hydrate strictly from selectedDate's own saved record (zero auto-fill of weight from past dates)
  useEffect(() => {
    setHeightInput(existingMetric?.height_cm != null ? String(existingMetric.height_cm) : '')
    setWeightInput(existingMetric ? String(fromKg(existingMetric.weight_kg, unit)) : '')
    setNotes(existingMetric?.notes ?? '')
  }, [existingMetric, selectedDate, unit])

  const parsedHeight = heightInput.trim() === '' ? null : Number(heightInput)
  const effectiveHeight =
    parsedHeight !== null && Number.isFinite(parsedHeight) && parsedHeight > 0
      ? parsedHeight
      : profileHeightCm
  const parsedWeight = weightInput.trim() === '' ? null : Number(weightInput)
  const weightKg =
    parsedWeight !== null && Number.isFinite(parsedWeight) && parsedWeight > 0
      ? toKg(parsedWeight, unit)
      : null

  const bmiInfo = computeBmi(weightKg, effectiveHeight)

  const handleSave = async () => {
    if (!weightKg || weightKg <= 0) {
      showToast('Enter a valid body weight.', 'info')
      return
    }
    if (parsedHeight !== null && (!Number.isFinite(parsedHeight) || parsedHeight < 80 || parsedHeight > 260)) {
      showToast('Height must be between 80 and 260 cm.', 'info')
      return
    }
    setSaving(true)
    try {
      await onSave({
        log_date: selectedDate,
        height_cm: parsedHeight ?? profileHeightCm ?? null,
        weight_kg: weightKg,
        bmi: bmiInfo?.value ?? null,
        notes: notes.trim() || null,
      })
      showToast('Body metric saved', 'success', 1800)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save body metric.', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="surface-card cv-card pan-y-card p-4 sm:p-5" aria-label="Body and BMI tracker">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Scale className="h-4.5 w-4.5" style={{ color: 'var(--text-secondary)' }} aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold tracking-tight">Body &amp; BMI</h2>
            <p className="tabular-nums text-xs" style={{ color: 'var(--text-muted)' }}>
              {existingMetric
                ? `${formatWeight(existingMetric.weight_kg, unit, true)}${existingMetric.bmi ? ` · BMI ${existingMetric.bmi}` : ''}`
                : 'Manual weigh-in for this date'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {bmiInfo && (
            <span
              className="tabular-nums rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-surface-elevated)',
                color: 'var(--text-secondary)',
              }}
            >
              BMI {bmiInfo.value} · {bmiInfo.label}
            </span>
          )}
          {existingMetric && (
            <button
              type="button"
              onClick={() => void onDelete(existingMetric.id)}
              className="btn-touch flex h-9 w-9 items-center justify-center rounded-xl"
              style={{ color: 'var(--text-muted)' }}
              aria-label="Delete body metric for this date"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12">
        <label className="block sm:col-span-3">
          <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Height (cm)
          </span>
          <input
            type="number"
            inputMode="decimal"
            step="0.5"
            min="80"
            max="260"
            value={heightInput}
            onChange={(e) => setHeightInput(e.target.value)}
            placeholder={profileHeightCm ? `${profileHeightCm} (profile)` : 'e.g., 175'}
            className="tabular-nums min-h-[44px] w-full rounded-xl border px-3 text-sm"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          />
        </label>

        <label className="block sm:col-span-3">
          <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Weight ({unit})
          </span>
          <input
            type="number"
            inputMode="decimal"
            step="0.1"
            min="20"
            max="400"
            value={weightInput}
            onChange={(e) => setWeightInput(e.target.value)}
            placeholder="Enter weight"
            className="tabular-nums min-h-[44px] w-full rounded-xl border px-3 text-sm"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          />
        </label>

        <label className="block sm:col-span-4">
          <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Note (optional)
          </span>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Morning fasted..."
            className="min-h-[44px] w-full rounded-xl border px-3 text-sm"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          />
        </label>

        <div className="flex items-end sm:col-span-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="min-h-[44px] w-full rounded-xl px-4 text-xs font-semibold text-white transition-transform active:scale-[0.98] disabled:opacity-50"
            style={{ backgroundColor: 'var(--accent-emerald)' }}
          >
            {saving ? 'Saving' : existingMetric ? 'Update' : 'Save'}
          </button>
        </div>
      </div>
    </section>
  )
})

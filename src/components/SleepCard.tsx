import { memo, useEffect, useState } from 'react'
import { Moon, Trash2 } from 'lucide-react'
import { useToast } from '../contexts/ToastContext'
import { computeRecoveryIndex } from '../lib/weeklyAnalytics'
import type { SleepLog } from '../types/database'

interface SleepCardProps {
  selectedDate: string
  existingLog: SleepLog | null
  onSave: (input: {
    log_date: string
    sleep_hours: number | null
    sleep_quality: number | null
    energy_level: number | null
    soreness_level: number | null
    recovery_index: number | null
    notes?: string | null
  }) => Promise<void>
  onDelete: (id: string) => Promise<void>
}

const SCALE = [1, 2, 3, 4, 5] as const

export const SleepCard = memo(function SleepCard({
  selectedDate,
  existingLog,
  onSave,
  onDelete,
}: SleepCardProps) {
  const { showToast } = useToast()
  const [hours, setHours] = useState('')
  const [quality, setQuality] = useState<number | null>(null)
  const [energy, setEnergy] = useState<number | null>(null)
  const [soreness, setSoreness] = useState<number | null>(null)
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)

  // Strictly hydrate ONLY from the selectedDate's own saved record (zero auto-fill from past dates)
  useEffect(() => {
    setHours(existingLog?.sleep_hours != null ? String(existingLog.sleep_hours) : '')
    setQuality(existingLog?.sleep_quality ?? null)
    setEnergy(existingLog?.energy_level ?? null)
    setSoreness(existingLog?.soreness_level ?? null)
    setNotes(existingLog?.notes ?? '')
  }, [existingLog, selectedDate])

  const parsedHours = hours.trim() === '' ? null : Number(hours)
  const liveRecovery = computeRecoveryIndex({
    sleep_hours: parsedHours !== null && Number.isFinite(parsedHours) ? parsedHours : null,
    sleep_quality: quality,
    energy_level: energy,
    soreness_level: soreness,
  })

  const handleSave = async () => {
    if (
      parsedHours === null &&
      quality === null &&
      energy === null &&
      soreness === null &&
      !notes.trim()
    ) {
      showToast('Enter sleep hours or at least one rating.', 'info')
      return
    }
    if (parsedHours !== null && (!Number.isFinite(parsedHours) || parsedHours < 0 || parsedHours > 24)) {
      showToast('Sleep hours must be between 0 and 24.', 'info')
      return
    }
    setSaving(true)
    try {
      await onSave({
        log_date: selectedDate,
        sleep_hours: parsedHours,
        sleep_quality: quality,
        energy_level: energy,
        soreness_level: soreness,
        recovery_index: liveRecovery,
        notes: notes.trim() || null,
      })
      showToast('Sleep & recovery saved', 'success', 1800)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save sleep log.', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="surface-card cv-card pan-y-card p-4 sm:p-5" aria-label="Sleep and recovery">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Moon className="h-4.5 w-4.5" style={{ color: '#8B9BB4' }} aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold tracking-tight">Sleep &amp; Rest</h2>
            <p className="tabular-nums text-xs" style={{ color: 'var(--text-muted)' }}>
              {liveRecovery !== null
                ? liveRecovery >= 75
                  ? `Well rested (${liveRecovery}%)`
                  : liveRecovery >= 50
                    ? `Steady rest (${liveRecovery}%)`
                    : `Take it easy today (${liveRecovery}%)`
                : 'Log hours slept & how you feel'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {liveRecovery !== null && (
            <span
              className="tabular-nums rounded-full px-2.5 py-0.5 text-[11px] font-medium"
              style={{
                backgroundColor:
                  liveRecovery >= 70 ? 'var(--accent-emerald-soft)' : 'var(--accent-calm-soft)',
                color:
                  liveRecovery >= 70 ? 'var(--accent-emerald-text)' : 'var(--accent-calm-text)',
              }}
            >
              {liveRecovery}%
            </span>
          )}
          {existingLog && (
            <button
              type="button"
              onClick={() => void onDelete(existingLog.id)}
              className="btn-touch flex h-9 w-9 items-center justify-center rounded-xl"
              style={{ color: 'var(--text-muted)' }}
              aria-label="Delete sleep log for this date"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 space-y-3.5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Sleep Duration (hrs)
            </span>
            <input
              type="number"
              inputMode="decimal"
              step="0.5"
              min="0"
              max="24"
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              placeholder="e.g., 7.5"
              className="tabular-nums min-h-[44px] w-full rounded-xl border px-3 text-sm"
              style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Note (optional)
            </span>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Deep sleep, late caffeine..."
              className="min-h-[44px] w-full rounded-xl border px-3 text-sm"
              style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
          </label>
        </div>

        <RatingRow label="Sleep Quality" low="Restless" high="Deep" value={quality} onChange={setQuality} />
        <RatingRow label="Energy / Readiness" low="Low" high="Sharp" value={energy} onChange={setEnergy} />
        <RatingRow label="Muscle Soreness" low="Fresh" high="Sore" value={soreness} onChange={setSoreness} />

        <div className="flex justify-end pt-1">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="min-h-[44px] rounded-xl px-5 text-xs font-semibold text-white transition-transform active:scale-[0.98] disabled:opacity-50"
            style={{ backgroundColor: 'var(--accent-emerald)' }}
          >
            {saving ? 'Saving...' : existingLog ? 'Update Sleep' : 'Save Sleep'}
          </button>
        </div>
      </div>
    </section>
  )
})

function RatingRow({
  label,
  low,
  high,
  value,
  onChange,
}: {
  label: string
  low: string
  high: string
  value: number | null
  onChange: (v: number | null) => void
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-[11px]">
        <span className="font-medium uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
          {label}
        </span>
        <span style={{ color: 'var(--text-muted)' }}>
          1 {low} · 5 {high}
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

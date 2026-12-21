import { Timer, X } from 'lucide-react'
import { formatRestTime } from '../lib/units'

interface RestTimerBarProps {
  isActive: boolean
  remainingSeconds: number
  progress: number
  label: string
  onAdjust: (deltaSeconds: number) => void
  onSkip: () => void
}

export function RestTimerBar({
  isActive,
  remainingSeconds,
  progress,
  label,
  onAdjust,
  onSkip,
}: RestTimerBarProps) {
  if (!isActive) return null

  return (
    <div
      className="fixed inset-x-3 z-40 mx-auto max-w-lg overflow-hidden rounded-2xl border lg:bottom-6 lg:left-auto lg:right-6 lg:mx-0 lg:w-[360px]"
      style={{
        bottom: 'calc(72px + env(safe-area-inset-bottom))',
        backgroundColor: 'var(--bg-surface-elevated)',
        borderColor: 'var(--accent-emerald-border)',
      }}
      role="region"
      aria-label="Rest timer"
    >
      {/* Top progress track (GPU-composited transform: scaleX) */}
      <div className="h-1 w-full overflow-hidden" style={{ backgroundColor: 'var(--bg-surface-muted)' }}>
        <div
          className="h-full w-full origin-left transition-transform duration-200 ease-linear"
          style={{
            transform: `scaleX(${Math.min(1, Math.max(0, progress))})`,
            backgroundColor: 'var(--accent-emerald)',
          }}
        />
      </div>

      <div className="flex items-center gap-3 px-3.5 py-2.5">
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
          style={{ backgroundColor: 'var(--accent-emerald-soft)', color: 'var(--accent-emerald)' }}
        >
          <Timer className="h-5 w-5" aria-hidden="true" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <span
              className="tabular-nums text-xl font-bold tracking-tight"
              style={{ color: 'var(--text-primary)' }}
              aria-live="off"
            >
              {formatRestTime(remainingSeconds)}
            </span>
            <span className="truncate text-xs" style={{ color: 'var(--text-muted)' }}>
              {label}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => onAdjust(-15)}
            className="btn-touch tabular-nums rounded-xl border px-2.5 text-xs font-semibold transition active:scale-95"
            style={{
              backgroundColor: 'var(--bg-surface-muted)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
            aria-label="Subtract 15 seconds from rest timer"
          >
            -15s
          </button>
          <button
            type="button"
            onClick={() => onAdjust(15)}
            className="btn-touch tabular-nums rounded-xl border px-2.5 text-xs font-semibold transition active:scale-95"
            style={{
              backgroundColor: 'var(--bg-surface-muted)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
            aria-label="Add 15 seconds to rest timer"
          >
            +15s
          </button>
          <button
            type="button"
            onClick={onSkip}
            className="btn-touch flex items-center justify-center rounded-xl transition hover:opacity-80"
            style={{ backgroundColor: 'var(--accent-emerald)', color: '#fff' }}
            aria-label="Skip rest timer"
          >
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  )
}

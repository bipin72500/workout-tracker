import { CloudOff, RefreshCw, AlertCircle } from 'lucide-react'

interface SyncStatusBadgeProps {
  isOnline: boolean
  isSyncing: boolean
  pendingCount: number
  failedCount: number
  onClick: () => void
  fullWidth?: boolean
}

export function SyncStatusBadge({
  isOnline,
  isSyncing,
  pendingCount,
  failedCount,
  onClick,
  fullWidth = false,
}: SyncStatusBadgeProps) {
  const total = pendingCount + failedCount
  if (isOnline && total === 0 && !isSyncing) return null

  const label = isSyncing
    ? `Syncing ${Math.max(1, pendingCount)}`
    : failedCount > 0
      ? `${failedCount} needs sync`
      : pendingCount > 0
        ? isOnline
          ? `${pendingCount} pending`
          : `Offline · ${pendingCount}`
        : 'Offline'

  const isAmber = failedCount > 0 || pendingCount > 0

  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-[11px] font-medium transition active:scale-[0.98] ${fullWidth ? 'w-full min-h-[40px]' : ''}`}
      style={
        isAmber
          ? {
              backgroundColor: 'var(--accent-amber-soft)',
              borderColor: 'var(--accent-amber-border)',
              color: 'var(--accent-amber-text)',
            }
          : {
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-muted)',
            }
      }
      aria-label={`Sync status: ${label}. Tap to view queue.`}
    >
      {isSyncing ? (
        <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
      ) : failedCount > 0 ? (
        <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <CloudOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      )}
      <span className="tabular-nums whitespace-nowrap">{label}</span>
    </button>
  )
}

import { useRef, useState } from 'react'
import { Download, RefreshCw, Trash2 } from 'lucide-react'
import { describeMutation } from '../lib/syncQueue'
import type { QueuedMutation } from '../types/database'
import { Modal } from './ui/Modal'

interface SyncQueueModalProps {
  open: boolean
  onClose: () => void
  queue: QueuedMutation[]
  isOnline: boolean
  isSyncing: boolean
  idbAvailable: boolean
  onSyncNow: () => Promise<void>
  onDiscard: (id: string) => Promise<void>
  onExportJson: () => void
}

export function SyncQueueModal({
  open,
  onClose,
  queue,
  isOnline,
  isSyncing,
  idbAvailable,
  onSyncNow,
  onDiscard,
  onExportJson,
}: SyncQueueModalProps) {
  const [armedId, setArmedId] = useState<string | null>(null)
  const resetRef = useRef<number | null>(null)

  const handleDiscardClick = async (id: string) => {
    if (armedId !== id) {
      setArmedId(id)
      if (resetRef.current) window.clearTimeout(resetRef.current)
      resetRef.current = window.setTimeout(() => setArmedId(null), 4000)
      return
    }
    setArmedId(null)
    if (resetRef.current) window.clearTimeout(resetRef.current)
    await onDiscard(id)
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Sync Queue"
      subtitle={
        isOnline
          ? queue.length === 0
            ? 'Everything is synced to the cloud.'
            : `${queue.length} unsynced item${queue.length === 1 ? '' : 's'} waiting to sync.`
          : 'You are offline. Changes stay safe on this device.'
      }
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        {!idbAvailable && (
          <div
            className="rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed"
            style={{
              backgroundColor: 'var(--accent-amber-soft)',
              borderColor: 'var(--accent-amber-border)',
              color: 'var(--accent-amber-text)',
            }}
          >
            Offline storage is blocked in this browser mode. Keep your connection active or export a backup before closing.
          </div>
        )}

        {queue.length === 0 ? (
          <div
            className="rounded-xl border border-dashed p-6 text-center text-xs"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
          >
            No pending changes.
          </div>
        ) : (
          <ul
            className="divide-y rounded-xl border"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            {queue.map((item) => {
              const info = describeMutation(item)
              const armed = armedId === item.id
              return (
                <li key={item.id} className="flex items-start justify-between gap-3 px-3.5 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{info.title}</p>
                    <p className="tabular-nums mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                      {info.detail}
                    </p>
                    <p
                      className="mt-1 text-[11px]"
                      style={{
                        color:
                          item.status === 'failed'
                            ? 'var(--accent-amber-text)'
                            : 'var(--text-muted)',
                      }}
                    >
                      {item.status === 'failed'
                        ? item.last_error || 'Could not sync — review or discard.'
                        : isSyncing
                          ? 'Syncing...'
                          : item.attempts > 0
                            ? `Retrying (attempt ${item.attempts})`
                            : 'Queued for sync'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDiscardClick(item.id)}
                    className="flex min-h-[40px] shrink-0 items-center justify-center rounded-xl border px-2.5 text-xs font-medium transition active:scale-[0.98]"
                    style={
                      armed
                        ? {
                            backgroundColor: 'var(--accent-calm-soft)',
                            borderColor: 'var(--border-strong)',
                            color: 'var(--text-primary)',
                          }
                        : {
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-muted)',
                          }
                    }
                    aria-label={armed ? `Confirm discard ${info.title}` : `Discard ${info.title}`}
                  >
                    {armed ? <span>Discard?</span> : <Trash2 className="h-4 w-4" aria-hidden="true" />}
                  </button>
                </li>
              )
            })}
          </ul>
        )}

        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={onExportJson}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition active:scale-[0.98]"
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            disabled={!isOnline || isSyncing || queue.length === 0}
            onClick={() => void onSyncNow()}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white transition active:scale-[0.98] disabled:opacity-45"
            style={{ backgroundColor: 'var(--accent-emerald)' }}
          >
            <RefreshCw className={`h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{isSyncing ? 'Syncing...' : 'Sync now'}</span>
          </button>
        </div>
      </div>
    </Modal>
  )
}

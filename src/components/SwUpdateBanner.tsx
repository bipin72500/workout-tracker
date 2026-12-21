import { useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'

/**
 * Calm non-blocking banner shown when a new service worker is waiting.
 * Tapping Refresh posts SKIP_WAITING and reloads cleanly once active.
 */
export function SwUpdateBanner() {
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null)

  useEffect(() => {
    if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return

    let active = true
    let reloading = false

    const handleControllerChange = () => {
      if (reloading) return
      reloading = true
      window.location.reload()
    }

    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange)

    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((reg) => {
        if (!active) return
        if (reg.waiting && navigator.serviceWorker.controller) {
          setWaitingWorker(reg.waiting)
        }
        reg.addEventListener('updatefound', () => {
          const installing = reg.installing
          if (!installing) return
          installing.addEventListener('statechange', () => {
            if (
              installing.state === 'installed' &&
              navigator.serviceWorker.controller &&
              active
            ) {
              setWaitingWorker(installing)
            }
          })
        })
      })
      .catch(() => {
        // SW registration is optional if blocked/unsupported
      })

    return () => {
      active = false
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange)
    }
  }, [])

  if (!waitingWorker) return null

  return (
    <div
      className="fixed inset-x-0 top-3 z-[70] flex justify-center px-4"
      style={{ top: 'calc(12px + env(safe-area-inset-top))' }}
      role="status"
      aria-live="polite"
    >
      <div
        className="flex items-center gap-3 rounded-2xl border px-4 py-2 text-xs font-medium"
        style={{
          backgroundColor: 'var(--bg-surface-elevated)',
          borderColor: 'var(--accent-emerald-border)',
          color: 'var(--text-primary)',
        }}
      >
        <span>Update available</span>
        <button
          type="button"
          onClick={() => waitingWorker.postMessage({ type: 'SKIP_WAITING' })}
          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-white transition active:scale-[0.98]"
          style={{ backgroundColor: 'var(--accent-emerald)' }}
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>
    </div>
  )
}

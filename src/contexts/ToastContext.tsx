import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { AlertTriangle, CheckCircle2, Info, Trophy, X } from 'lucide-react'

export type ToastKind = 'success' | 'pr' | 'warning' | 'error' | 'info'

export interface ToastAction {
  label: string
  onClick: () => void
}

interface ToastItem {
  id: string
  kind: ToastKind
  message: string
  action?: ToastAction
}

interface ToastContextValue {
  showToast: (
    message: string,
    kind?: ToastKind,
    durationMs?: number,
    action?: ToastAction
  ) => void
  announce: (message: string) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [liveMessage, setLiveMessage] = useState('')

  const announce = useCallback((message: string) => {
    setLiveMessage('')
    window.requestAnimationFrame(() => setLiveMessage(message))
  }, [])

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const showToast = useCallback(
    (
      message: string,
      kind: ToastKind = 'info',
      durationMs = 3400,
      action?: ToastAction
    ) => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
      setToasts((prev) => [...prev.slice(-2), { id, kind, message, action }])
      announce(message)
      window.setTimeout(() => removeToast(id), durationMs)
    },
    [announce, removeToast]
  )

  return (
    <ToastContext.Provider value={{ showToast, announce }}>
      {children}
      {/* Screen-reader live region for subtle confirmations */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveMessage}
      </div>

      {/* Visual toast stack positioned cleanly above safe-area bottom nav on mobile */}
      <div
        className="pointer-events-none fixed inset-x-0 z-[80] flex flex-col items-center gap-2 px-4 lg:bottom-6 lg:top-auto"
        style={{ bottom: 'calc(80px + env(safe-area-inset-bottom))' }}
        aria-live="polite"
      >
        {toasts.map((toast) => {
          const isEmerald = toast.kind === 'success' || toast.kind === 'pr'
          const isAmber = toast.kind === 'warning'
          const isError = toast.kind === 'error'
          return (
            <div
              key={toast.id}
              role={isError ? 'alert' : 'status'}
              className="pointer-events-auto animate-slide-up flex w-full max-w-sm items-center gap-2.5 rounded-2xl border px-4 py-2.5 text-sm font-medium"
              style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                borderColor: isEmerald
                  ? 'var(--accent-emerald-border)'
                  : isAmber
                    ? 'var(--accent-amber-border)'
                    : isError
                      ? 'var(--border-strong)'
                      : 'var(--border-strong)',
                color: 'var(--text-primary)',
              }}
            >
              {toast.kind === 'pr' && (
                <Trophy className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-emerald)' }} aria-hidden="true" />
              )}
              {toast.kind === 'success' && (
                <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-emerald)' }} aria-hidden="true" />
              )}
              {toast.kind === 'warning' && (
                <AlertTriangle className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-amber)' }} aria-hidden="true" />
              )}
              {toast.kind === 'error' && (
                <AlertTriangle className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-calm)' }} aria-hidden="true" />
              )}
              {toast.kind === 'info' && (
                <Info className="h-4 w-4 shrink-0" style={{ color: 'var(--text-secondary)' }} aria-hidden="true" />
              )}
              <span className="flex-1 leading-snug">{toast.message}</span>
              {toast.action && (
                <button
                  type="button"
                  onClick={() => {
                    toast.action?.onClick()
                    removeToast(toast.id)
                  }}
                  className="min-h-[34px] shrink-0 rounded-lg border px-2.5 text-xs font-semibold transition active:scale-[0.98]"
                  style={{
                    backgroundColor: 'var(--accent-emerald-soft)',
                    borderColor: 'var(--accent-emerald-border)',
                    color: 'var(--accent-emerald-text)',
                  }}
                >
                  {toast.action.label}
                </button>
              )}
              <button
                type="button"
                onClick={() => removeToast(toast.id)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg opacity-70 transition hover:opacity-100 active:scale-[0.98]"
                aria-label="Dismiss notification"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside ToastProvider')
  return ctx
}

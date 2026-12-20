import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { AlertTriangle, CheckCircle2, Info, Trophy, X } from 'lucide-react'

export type ToastKind = 'success' | 'pr' | 'warning' | 'error' | 'info'

interface ToastItem {
  id: string
  kind: ToastKind
  message: string
}

interface ToastContextValue {
  showToast: (message: string, kind?: ToastKind, durationMs?: number) => void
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
    (message: string, kind: ToastKind = 'info', durationMs = 3600) => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
      setToasts((prev) => [...prev.slice(-3), { id, kind, message }])
      announce(message)
      window.setTimeout(() => removeToast(id), durationMs)
    },
    [announce, removeToast]
  )

  return (
    <ToastContext.Provider value={{ showToast, announce }}>
      {children}
      {/* Screen-reader live region for rest timer & PR notifications */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveMessage}
      </div>

      {/* Visual toast stack */}
      <div
        className="pointer-events-none fixed inset-x-0 top-4 z-[80] flex flex-col items-center gap-2 px-4"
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
              className="pointer-events-auto animate-slide-up flex max-w-md items-center gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg backdrop-blur-md"
              style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                borderColor: isEmerald
                  ? 'var(--accent-emerald-border)'
                  : isAmber
                    ? 'var(--accent-amber-border)'
                    : isError
                      ? 'var(--accent-danger)'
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
                <AlertTriangle className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-danger)' }} aria-hidden="true" />
              )}
              {toast.kind === 'info' && (
                <Info className="h-4 w-4 shrink-0" style={{ color: 'var(--text-secondary)' }} aria-hidden="true" />
              )}
              <span className="flex-1 leading-snug">{toast.message}</span>
              <button
                type="button"
                onClick={() => removeToast(toast.id)}
                className="rounded-lg p-1 opacity-70 transition hover:opacity-100"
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

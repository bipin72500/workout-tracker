import { type ReactNode } from 'react'
import {
  BarChart3,
  CalendarDays,
  CloudCheck,
  CloudOff,
  Dumbbell,
  Layers,
  Moon,
  RefreshCw,
  Settings,
  Sun,
} from 'lucide-react'
import { useTheme } from '../contexts/ThemeContext'
import type { NavTab } from '../types/database'

interface LayoutProps {
  activeTab: NavTab
  onSelectTab: (tab: NavTab) => void
  hasActiveWorkout: boolean
  isOnline: boolean
  pendingSyncCount: number
  onRetrySync: () => void
  children: ReactNode
}

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof Dumbbell }> = [
  { id: 'today', label: 'Today', icon: CalendarDays },
  { id: 'workout', label: 'Workout', icon: Dumbbell },
  { id: 'routines', label: 'Splits', icon: Layers },
  { id: 'track', label: 'Track', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
]

export function Layout({
  activeTab,
  onSelectTab,
  hasActiveWorkout,
  isOnline,
  pendingSyncCount,
  onRetrySync,
  children,
}: LayoutProps) {
  const { theme, toggleTheme } = useTheme()

  return (
    <div className="min-h-dvh" style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}>
      {/* Desktop Sidebar */}
      <aside
        className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r lg:flex"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        aria-label="Primary sidebar navigation"
      >
        <div className="flex items-center gap-3 px-5 py-5">
          <img src="/icon.svg" alt="" className="h-9 w-9 rounded-xl" />
          <div className="min-w-0">
            <span className="block text-base font-bold tracking-tight">IronLog</span>
            <span className="block text-xs" style={{ color: 'var(--text-muted)' }}>
              Hypertrophy Cloud
            </span>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-2" aria-label="Main">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTab(id)}
                aria-current={active ? 'page' : undefined}
                className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition-colors"
                style={
                  active
                    ? {
                        backgroundColor: 'var(--accent-emerald-soft)',
                        color: 'var(--accent-emerald-text)',
                      }
                    : { color: 'var(--text-secondary)' }
                }
              >
                <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                <span className="flex-1 text-left">{label}</span>
                {id === 'workout' && hasActiveWorkout && (
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: 'var(--accent-emerald)' }}
                    title="Workout in progress"
                    aria-label="Active workout"
                  />
                )}
              </button>
            )
          })}
        </nav>

        <div className="space-y-2 border-t p-3" style={{ borderColor: 'var(--border-subtle)' }}>
          {pendingSyncCount > 0 ? (
            <button
              type="button"
              onClick={onRetrySync}
              className="flex min-h-[44px] w-full items-center gap-2 rounded-xl border px-3 text-xs font-medium"
              style={{
                backgroundColor: 'var(--accent-amber-soft)',
                borderColor: 'var(--accent-amber-border)',
                color: 'var(--accent-amber-text)',
              }}
            >
              <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Sync {pendingSyncCount} queued</span>
            </button>
          ) : (
            <div
              className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs"
              style={{ color: isOnline ? 'var(--text-muted)' : 'var(--accent-amber-text)' }}
            >
              {isOnline ? (
                <CloudCheck className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-emerald)' }} aria-hidden="true" />
              ) : (
                <CloudOff className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{isOnline ? 'Cloud synced' : 'Offline — queuing sets'}</span>
            </div>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition-opacity hover:opacity-85"
            style={{ backgroundColor: 'var(--bg-surface-muted)', color: 'var(--text-secondary)' }}
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
            <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Fixed Top Header (exact h-14 = 56px, solid opaque background) */}
      <header
        className="fixed inset-x-0 top-0 z-30 flex h-14 items-center justify-between border-b px-4 lg:hidden"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <img src="/icon.svg" alt="" className="h-7 w-7 shrink-0 rounded-lg" />
          <span className="text-base font-bold tracking-tight">IronLog</span>
          {pendingSyncCount > 0 && (
            <button
              type="button"
              onClick={onRetrySync}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold"
              style={{
                backgroundColor: 'var(--accent-amber-soft)',
                borderColor: 'var(--accent-amber-border)',
                color: 'var(--accent-amber-text)',
              }}
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              {pendingSyncCount} queued
            </button>
          )}
          {!isOnline && pendingSyncCount === 0 && (
            <span
              className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium"
              style={{ backgroundColor: 'var(--accent-amber-soft)', color: 'var(--accent-amber-text)' }}
            >
              <CloudOff className="h-3 w-3" aria-hidden="true" />
              Offline
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          className="btn-touch flex shrink-0 items-center justify-center rounded-xl transition-opacity hover:opacity-85"
          style={{ color: 'var(--text-secondary)' }}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
        >
          {theme === 'dark' ? <Sun className="h-5 w-5" aria-hidden="true" /> : <Moon className="h-5 w-5" aria-hidden="true" />}
        </button>
      </header>

      {/* Main Content (exact header + bottom nav clearance, zero overlap) */}
      <main className="lg:pl-60">
        <div
          className="mx-auto w-full max-w-5xl px-3.5 pt-[72px] sm:px-6 lg:pb-16 lg:pt-8"
          style={{ paddingBottom: 'calc(88px + env(safe-area-inset-bottom))' }}
        >
          {children}
        </div>
      </main>

      {/* Mobile Fixed Bottom Navigation (solid opaque, safe-area aware, exact 64px height) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t lg:hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          paddingBottom: 'env(safe-area-inset-bottom)',
        }}
        aria-label="Mobile bottom navigation"
      >
        <div className="mx-auto grid h-16 max-w-lg grid-cols-5">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTab(id)}
                aria-current={active ? 'page' : undefined}
                className="relative flex h-16 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium"
                style={{
                  color: active ? 'var(--accent-emerald-text)' : 'var(--text-muted)',
                }}
              >
                {active && (
                  <span
                    className="absolute top-0 h-0.5 w-8 rounded-full"
                    style={{ backgroundColor: 'var(--accent-emerald)' }}
                    aria-hidden="true"
                  />
                )}
                <span className="relative">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  {id === 'workout' && hasActiveWorkout && (
                    <span
                      className="absolute -right-1 -top-1 h-2 w-2 rounded-full"
                      style={{ backgroundColor: 'var(--accent-emerald)' }}
                    />
                  )}
                </span>
                <span>{label}</span>
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}

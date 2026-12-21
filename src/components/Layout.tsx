import { useState, type ReactNode } from 'react'
import { BarChart3, Layers, LogOut, Moon, NotebookPen, Settings, Sun } from 'lucide-react'
import { useTheme } from '../contexts/ThemeContext'
import { Modal } from './ui/Modal'
import type { NavTab, UnitPref } from '../types/database'

interface LayoutProps {
  activeTab: NavTab
  onSelectTab: (tab: NavTab) => void
  unit: UnitPref
  onToggleUnit: () => void
  userEmail: string | null
  onSignOut: () => void
  children: ReactNode
}

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof NotebookPen }> = [
  { id: 'log', label: 'Log', icon: NotebookPen },
  { id: 'split', label: 'Split', icon: Layers },
  { id: 'progress', label: 'Progress', icon: BarChart3 },
]

export function Layout({
  activeTab,
  onSelectTab,
  unit,
  onToggleUnit,
  userEmail,
  onSignOut,
  children,
}: LayoutProps) {
  const { theme, toggleTheme } = useTheme()
  const [settingsOpen, setSettingsOpen] = useState(false)

  return (
    <div
      className="min-h-dvh"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      {/* Desktop Sidebar */}
      <aside
        className="fixed inset-y-0 left-0 z-30 hidden w-56 flex-col border-r lg:flex"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        aria-label="Primary sidebar navigation"
      >
        <div className="flex items-center gap-2.5 px-5 py-5">
          <img src="/icon.svg" alt="" className="h-8 w-8 rounded-lg" />
          <div className="min-w-0">
            <span className="block text-base font-semibold tracking-tight">IronLog</span>
            <span className="block truncate text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Post-workout logbook
            </span>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-2" aria-label="Main navigation">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTab(id)}
                aria-current={active ? 'page' : undefined}
                className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition active:scale-[0.98]"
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
                <span>{label}</span>
              </button>
            )
          })}
        </nav>

        <div className="border-t p-3" style={{ borderColor: 'var(--border-subtle)' }}>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 text-sm font-medium transition active:scale-[0.98]"
            style={{ color: 'var(--text-secondary)' }}
          >
            <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">Settings</span>
          </button>
        </div>
      </aside>

      {/* Mobile Fixed Top Header (solid opaque h-14 = 56px, safe-area top, discreet Settings icon) */}
      <header
        className="fixed inset-x-0 top-0 z-30 flex items-center justify-between border-b px-4 lg:hidden"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-subtle)',
          paddingTop: 'env(safe-area-inset-top)',
          minHeight: 'calc(56px + env(safe-area-inset-top))',
        }}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <img src="/icon.svg" alt="" className="h-7 w-7 shrink-0 rounded-lg" />
          <span className="truncate text-base font-semibold tracking-tight">IronLog</span>
        </div>

        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          className="btn-touch flex items-center justify-center rounded-xl transition active:scale-[0.98]"
          style={{ color: 'var(--text-secondary)' }}
          aria-label="Open settings"
        >
          <Settings className="h-5 w-5" aria-hidden="true" />
        </button>
      </header>

      {/* Main Content */}
      <main className="lg:pl-56">
        <div
          className="mx-auto w-full max-w-3xl px-4 sm:px-6 lg:pb-16 lg:pt-8"
          style={{
            paddingTop: 'calc(72px + env(safe-area-inset-top))',
            paddingBottom: 'calc(88px + env(safe-area-inset-bottom))',
          }}
        >
          {children}
        </div>
      </main>

      {/* Mobile Fixed Bottom Nav (3 clean tabs, solid opaque 64px + safe-area) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t lg:hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          paddingBottom: 'env(safe-area-inset-bottom)',
        }}
        aria-label="Mobile bottom navigation"
      >
        <div className="mx-auto grid h-16 max-w-lg grid-cols-3">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTab(id)}
                aria-current={active ? 'page' : undefined}
                className="relative flex h-16 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition active:scale-[0.98]"
                style={{
                  color: active ? 'var(--accent-emerald-text)' : 'var(--text-muted)',
                }}
              >
                {active && (
                  <span
                    className="absolute top-0 h-0.5 w-10 rounded-full"
                    style={{ backgroundColor: 'var(--accent-emerald)' }}
                    aria-hidden="true"
                  />
                )}
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            )
          })}
        </div>
      </nav>

      {/* Clean Settings Modal */}
      <Modal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Settings"
        subtitle={userEmail ?? 'Signed in'}
        maxWidthClass="max-w-sm"
      >
        <div className="space-y-3">
          <div
            className="flex items-center justify-between rounded-xl border px-3.5 py-2.5"
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div>
              <p className="text-sm font-medium">Weight unit</p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Stored safely in kg in the cloud
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleUnit}
              className="min-h-[44px] min-w-[68px] rounded-xl border px-3 text-xs font-semibold uppercase transition active:scale-[0.98]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              aria-label={`Switch weight unit to ${unit === 'kg' ? 'lbs' : 'kg'}`}
            >
              {unit}
            </button>
          </div>

          <div
            className="flex items-center justify-between rounded-xl border px-3.5 py-2.5"
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div>
              <p className="text-sm font-medium">Appearance</p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {theme === 'dark' ? 'Quiet charcoal dark' : 'Clean minimal light'}
              </p>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              className="flex min-h-[44px] min-w-[68px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition active:scale-[0.98]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setSettingsOpen(false)
              onSignOut()
            }}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border text-sm font-medium transition active:scale-[0.98]"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </Modal>
    </div>
  )
}

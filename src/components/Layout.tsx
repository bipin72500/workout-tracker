import { useState, type ReactNode } from 'react'
import { BarChart3, Download, Layers, LogOut, Moon, NotebookPen, RefreshCw, Settings, Sun } from 'lucide-react'
import { useTheme } from '../contexts/ThemeContext'
import { SyncStatusBadge } from './SyncStatusBadge'
import { Modal } from './ui/Modal'
import type { NavTab, UnitPref } from '../types/database'

interface LayoutProps {
  activeTab: NavTab
  onSelectTab: (tab: NavTab) => void
  unit: UnitPref
  onToggleUnit: () => void
  userEmail: string | null
  onSignOut: () => void
  isOnline: boolean
  isSyncing: boolean
  pendingCount: number
  failedCount: number
  unsavedDraftCount: number
  onOpenSyncQueue: () => void
  onSyncNow: () => Promise<void>
  onExportJson: () => void
  onExportCsv: () => void
  hasSessions: boolean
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
  isOnline,
  isSyncing,
  pendingCount,
  failedCount,
  unsavedDraftCount,
  onOpenSyncQueue,
  onSyncNow,
  onExportJson,
  onExportCsv,
  hasSessions,
  children,
}: LayoutProps) {
  const { theme, toggleTheme } = useTheme()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [confirmSignOut, setConfirmSignOut] = useState(false)

  const totalUnsynced = pendingCount + failedCount

  const closeSettings = () => {
    setConfirmSignOut(false)
    setSettingsOpen(false)
  }

  const handleSignOutClick = () => {
    if (totalUnsynced > 0) {
      setConfirmSignOut(true)
      return
    }
    closeSettings()
    onSignOut()
  }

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

        <div className="space-y-2 border-t p-3" style={{ borderColor: 'var(--border-subtle)' }}>
          <SyncStatusBadge
            isOnline={isOnline}
            isSyncing={isSyncing}
            pendingCount={pendingCount}
            failedCount={failedCount}
            onClick={onOpenSyncQueue}
            fullWidth
          />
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

      {/* Mobile Fixed Top Header (solid opaque h-14 = 56px, safe-area top) */}
      <header
        className="fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-2 border-b px-4 lg:hidden"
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

        <div className="flex shrink-0 items-center gap-1.5">
          <SyncStatusBadge
            isOnline={isOnline}
            isSyncing={isSyncing}
            pendingCount={pendingCount}
            failedCount={failedCount}
            onClick={onOpenSyncQueue}
          />
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="btn-touch flex items-center justify-center rounded-xl transition active:scale-[0.98]"
            style={{ color: 'var(--text-secondary)' }}
            aria-label="Open settings"
          >
            <Settings className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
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
        onClose={closeSettings}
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

          {/* Data & Backup (works offline) */}
          <div
            className="space-y-2.5 rounded-xl border px-3.5 py-3"
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div>
              <p className="text-sm font-medium">Data &amp; Backup</p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {totalUnsynced > 0 || unsavedDraftCount > 0
                  ? `Includes ${totalUnsynced > 0 ? `${totalUnsynced} pending sync` : ''}${totalUnsynced > 0 && unsavedDraftCount > 0 ? ' and ' : ''}${unsavedDraftCount > 0 ? `${unsavedDraftCount} unsaved draft` : ''}.`
                  : 'Download your workouts anytime — works offline.'}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onExportJson}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition active:scale-[0.98]"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Export JSON</span>
              </button>
              <button
                type="button"
                disabled={!hasSessions}
                onClick={onExportCsv}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition active:scale-[0.98] disabled:opacity-45"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          {confirmSignOut ? (
            <div
              className="space-y-2.5 rounded-xl border p-3.5"
              style={{
                backgroundColor: 'var(--accent-amber-soft)',
                borderColor: 'var(--accent-amber-border)',
              }}
              role="status"
            >
              <p className="text-xs font-semibold" style={{ color: 'var(--accent-amber-text)' }}>
                {totalUnsynced} unsynced item{totalUnsynced === 1 ? '' : 's'} on this device
              </p>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                If you sign out now, they stay private and wait safely for your next sign-in on this device.
              </p>
              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => setConfirmSignOut(false)}
                  className="min-h-[44px] w-full rounded-xl px-3 text-xs font-semibold text-white transition active:scale-[0.98]"
                  style={{ backgroundColor: 'var(--accent-emerald)' }}
                >
                  Keep signed in
                </button>
                <button
                  type="button"
                  disabled={!isOnline || isSyncing}
                  onClick={() => void onSyncNow()}
                  className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition active:scale-[0.98] disabled:opacity-45"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} aria-hidden="true" />
                  <span>{isSyncing ? 'Syncing...' : 'Sync now'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    closeSettings()
                    onSignOut()
                  }}
                  className="min-h-[44px] w-full rounded-xl border px-3 text-xs font-medium transition active:scale-[0.98]"
                  style={{
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  Sign out anyway
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleSignOutClick}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border text-sm font-medium transition active:scale-[0.98]"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          )}
        </div>
      </Modal>
    </div>
  )
}

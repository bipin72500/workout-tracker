import { CheckCircle2, CloudOff, Clock, Flame, TrendingUp, Trophy } from 'lucide-react'
import { formatDurationShort, formatVolume } from '../lib/units'
import type { SessionSummaryResult, UnitPref } from '../types/database'
import { Modal } from './ui/Modal'

interface FinishSummaryModalProps {
  summary: SessionSummaryResult | null
  unit: UnitPref
  onClose: () => void
  onViewHistory: () => void
}

export function FinishSummaryModal({
  summary,
  unit,
  onClose,
  onViewHistory,
}: FinishSummaryModalProps) {
  if (!summary) return null

  return (
    <Modal
      open={Boolean(summary)}
      onClose={onClose}
      title="Workout Complete"
      subtitle={summary.routineName}
      maxWidthClass="max-w-md"
    >
      <div className="space-y-5">
        <div
          className="flex items-center gap-3 rounded-2xl border p-4"
          style={{
            backgroundColor: summary.savedOfflineQueued
              ? 'var(--accent-amber-soft)'
              : 'var(--accent-emerald-soft)',
            borderColor: summary.savedOfflineQueued
              ? 'var(--accent-amber-border)'
              : 'var(--accent-emerald-border)',
          }}
        >
          {summary.savedOfflineQueued ? (
            <CloudOff className="h-6 w-6 shrink-0" style={{ color: 'var(--accent-amber)' }} aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-6 w-6 shrink-0" style={{ color: 'var(--accent-emerald)' }} aria-hidden="true" />
          )}
          <div className="text-sm">
            <p className="font-semibold">
              {summary.savedOfflineQueued ? 'Queued safely — will sync online' : 'Saved to Supabase Cloud'}
            </p>
            <p style={{ color: 'var(--text-secondary)' }}>
              {summary.savedOfflineQueued
                ? 'Network dropped briefly. Your sets are preserved and will sync automatically.'
                : 'Your history, PRs, and Auto-Coach targets are updated.'}
            </p>
          </div>
        </div>

        {/* Core metrics */}
        <div className="grid grid-cols-3 gap-2.5 text-center">
          <div className="surface-card-elevated p-3">
            <Clock className="mx-auto mb-1 h-4 w-4" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
            <div className="tabular-nums text-lg font-bold">{formatDurationShort(summary.durationSeconds)}</div>
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Duration</div>
          </div>
          <div className="surface-card-elevated p-3">
            <Flame className="mx-auto mb-1 h-4 w-4" style={{ color: 'var(--accent-emerald)' }} aria-hidden="true" />
            <div className="tabular-nums text-lg font-bold">{formatVolume(summary.totalVolumeKg, unit)}</div>
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Tonnage</div>
          </div>
          <div className="surface-card-elevated p-3">
            <Trophy className="mx-auto mb-1 h-4 w-4" style={{ color: 'var(--accent-amber)' }} aria-hidden="true" />
            <div className="tabular-nums text-lg font-bold">{summary.prAchievements.length}</div>
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>New PRs</div>
          </div>
        </div>

        {/* PR Achievements */}
        {summary.prAchievements.length > 0 && (
          <div>
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--accent-emerald-text)' }}>
              <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
              Personal Records Broken
            </h3>
            <ul className="space-y-1.5">
              {summary.prAchievements.map((pr, idx) => (
                <li
                  key={`${pr.exerciseName}_${pr.kind}_${idx}`}
                  className="flex items-center justify-between rounded-xl border px-3 py-2 text-sm"
                  style={{
                    backgroundColor: 'var(--bg-surface-elevated)',
                    borderColor: 'var(--accent-emerald-border)',
                  }}
                >
                  <div className="min-w-0">
                    <span className="font-semibold">{pr.exerciseName}</span>
                    <span className="ml-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                      {pr.detail}
                    </span>
                  </div>
                  <span
                    className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold"
                    style={{
                      backgroundColor: 'var(--accent-emerald-soft)',
                      color: 'var(--accent-emerald-text)',
                    }}
                  >
                    {pr.kind}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Progression wins */}
        {summary.progressionWins.length > 0 && (
          <div>
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
              Next Session Progression Ready
            </h3>
            <ul className="space-y-1.5 text-sm">
              {summary.progressionWins.map((win, idx) => (
                <li
                  key={idx}
                  className="rounded-xl px-3 py-2"
                  style={{ backgroundColor: 'var(--bg-surface-muted)', color: 'var(--text-secondary)' }}
                >
                  {win}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex gap-2.5 pt-1">
          <button
            type="button"
            onClick={onViewHistory}
            className="min-h-[46px] flex-1 rounded-xl border text-sm font-semibold"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
          >
            View History
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] flex-1 rounded-xl text-sm font-semibold text-white"
            style={{ backgroundColor: 'var(--accent-emerald)' }}
          >
            Done
          </button>
        </div>
      </div>
    </Modal>
  )
}

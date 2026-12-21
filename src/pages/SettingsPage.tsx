import { useState } from 'react'
import {
  Database,
  Download,
  FileSpreadsheet,
  LogOut,
  Moon,
  RotateCcw,
  Sparkles,
  Sun,
  Trash2,
  User,
  Volume2,
  Vibrate,
} from 'lucide-react'
import { Modal } from '../components/ui/Modal'
import { useAuth } from '../contexts/AuthContext'
import { useTheme } from '../contexts/ThemeContext'
import { useToast } from '../contexts/ToastContext'
import { exportBackupJson, exportLogsCsv } from '../lib/exportUtils'
import type {
  BodyMetric,
  BodyweightLog,
  CustomExercise,
  CustomFood,
  DietLog,
  RecoveryLog,
  Routine,
  SleepLog,
  UnitPref,
  WorkoutSession,
} from '../types/database'

interface SettingsPageProps {
  routines: Routine[]
  customExercises: CustomExercise[]
  customFoods: CustomFood[]
  sessions: WorkoutSession[]
  dietLogs: DietLog[]
  sleepLogs: SleepLog[]
  bodyMetrics: BodyMetric[]
  bodyweightLogs: BodyweightLog[]
  recoveryLogs: RecoveryLog[]
  onSeedSampleData: () => Promise<void>
  onClearSampleData: () => Promise<void>
  onResetAllData: () => Promise<void>
}

export function SettingsPage({
  routines,
  customExercises,
  customFoods,
  sessions,
  dietLogs,
  sleepLogs,
  bodyMetrics,
  bodyweightLogs,
  recoveryLogs,
  onSeedSampleData,
  onClearSampleData,
  onResetAllData,
}: SettingsPageProps) {
  const { user, profile, patchProfile, signOut } = useAuth()
  const { theme, setTheme } = useTheme()
  const { showToast } = useToast()

  const [displayName, setDisplayName] = useState(profile?.display_name ?? '')
  const [heightInput, setHeightInput] = useState(
    profile?.height_cm != null ? String(profile.height_cm) : ''
  )
  const [calTarget, setCalTarget] = useState(
    profile?.daily_calories_target != null ? String(profile.daily_calories_target) : ''
  )
  const [protTarget, setProtTarget] = useState(
    profile?.daily_protein_target_g != null ? String(profile.daily_protein_target_g) : ''
  )
  const [carbTarget, setCarbTarget] = useState(
    profile?.daily_carbs_target_g != null ? String(profile.daily_carbs_target_g) : ''
  )
  const [fatTarget, setFatTarget] = useState(
    profile?.daily_fats_target_g != null ? String(profile.daily_fats_target_g) : ''
  )
  const [savingName, setSavingName] = useState(false)
  const [savingTargets, setSavingTargets] = useState(false)
  const [seeding, setSeeding] = useState(false)
  const [clearing, setClearing] = useState(false)
  const [resetModalOpen, setResetModalOpen] = useState(false)
  const [resetConfirmText, setResetConfirmText] = useState('')
  const [resetting, setResetting] = useState(false)

  const unit: UnitPref = profile?.unit_pref ?? 'kg'
  const sampleCount =
    sessions.filter((s) => s.is_sample).length +
    routines.filter((r) => r.is_sample).length +
    bodyweightLogs.filter((b) => b.is_sample).length +
    recoveryLogs.filter((r) => r.is_sample).length

  const totalPersonalRecords =
    sessions.length +
    routines.length +
    customExercises.length +
    customFoods.length +
    dietLogs.length +
    sleepLogs.length +
    bodyMetrics.length +
    bodyweightLogs.length +
    recoveryLogs.length

  const triggerJsonBackup = () => {
    exportBackupJson({
      unit,
      routines,
      customExercises,
      sessions,
      bodyweightLogs,
      recoveryLogs,
      customFoods,
      dietLogs,
      sleepLogs,
      bodyMetrics,
    })
    showToast('JSON backup downloaded', 'success')
  }

  const triggerCsvExport = () => {
    exportLogsCsv(sessions, unit)
    showToast('CSV workout logs downloaded', 'success')
  }

  const handleConfirmReset = async () => {
    if (resetConfirmText.trim() !== 'RESET') return
    setResetting(true)
    try {
      await onResetAllData()
      setHeightInput('')
      setCalTarget('')
      setProtTarget('')
      setCarbTarget('')
      setFatTarget('')
      setResetConfirmText('')
      setResetModalOpen(false)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not reset data.', 'error')
    } finally {
      setResetting(false)
    }
  }

  const handleSaveName = async () => {
    setSavingName(true)
    try {
      const parsedHeight = heightInput.trim() === '' ? null : Number(heightInput)
      if (parsedHeight !== null && (!Number.isFinite(parsedHeight) || parsedHeight < 80 || parsedHeight > 260)) {
        showToast('Height must be between 80 and 260 cm.', 'info')
        setSavingName(false)
        return
      }
      await patchProfile({
        display_name: displayName.trim() || 'Athlete',
        height_cm: parsedHeight,
      })
      showToast('Profile saved', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save profile.', 'error')
    } finally {
      setSavingName(false)
    }
  }

  const handleSaveMacroTargets = async () => {
    setSavingTargets(true)
    try {
      const parseOpt = (v: string) => (v.trim() === '' ? null : Number(v))
      const cal = parseOpt(calTarget)
      const p = parseOpt(protTarget)
      const c = parseOpt(carbTarget)
      const f = parseOpt(fatTarget)
      if ([cal, p, c, f].some((n) => n !== null && (!Number.isFinite(n) || n < 0))) {
        showToast('Macro targets must be valid positive numbers.', 'info')
        return
      }
      await patchProfile({
        daily_calories_target: cal !== null ? Math.round(cal) : null,
        daily_protein_target_g: p,
        daily_carbs_target_g: c,
        daily_fats_target_g: f,
      })
      showToast('Daily nutrition targets saved', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save targets.', 'error')
    } finally {
      setSavingTargets(false)
    }
  }

  const handleUnitChange = async (next: UnitPref) => {
    try {
      await patchProfile({ unit_pref: next })
      showToast(`Switched units to ${next.toUpperCase()}`, 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update unit preference.', 'error')
    }
  }

  const handleRestDefaultChange = async (seconds: number) => {
    try {
      await patchProfile({ default_rest_seconds: seconds })
      showToast(`Default rest timer set to ${seconds}s`, 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update default rest timer.', 'error')
    }
  }

  const handleSeed = async () => {
    setSeeding(true)
    try {
      await onSeedSampleData()
      showToast('Seeded 3 weeks of Push/Pull/Legs sample data into Supabase!', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to seed sample data.', 'error')
    } finally {
      setSeeding(false)
    }
  }

  const handleClearSample = async () => {
    setClearing(true)
    try {
      await onClearSampleData()
      showToast('Sample data cleared. Your real workouts remain untouched.', 'info')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to clear sample data.', 'error')
    } finally {
      setClearing(false)
    }
  }

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
          Preferences, cloud backups, sample test data, and account controls.
        </p>
      </header>

      {/* Account */}
      <section className="surface-card space-y-4 p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <User className="h-4.5 w-4.5" style={{ color: 'var(--accent-emerald)' }} aria-hidden="true" />
          <h2 className="text-base font-bold">Account</h2>
        </div>

        <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
          Signed in as <strong style={{ color: 'var(--text-primary)' }}>{user?.email}</strong>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Your display name"
            aria-label="Display name"
            className="min-h-[44px] rounded-xl border px-3.5 text-sm sm:col-span-6"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          />
          <input
            type="number"
            inputMode="decimal"
            min={80}
            max={260}
            step="0.5"
            value={heightInput}
            onChange={(e) => setHeightInput(e.target.value)}
            placeholder="Height cm (BMI)"
            aria-label="Height in centimeters for optional BMI calculation"
            className="tabular-nums min-h-[44px] rounded-xl border px-3.5 text-sm sm:col-span-3"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          />
          <button
            type="button"
            disabled={savingName}
            onClick={() => void handleSaveName()}
            className="min-h-[44px] rounded-xl px-5 text-sm font-semibold text-white disabled:opacity-60 sm:col-span-3"
            style={{ backgroundColor: 'var(--accent-emerald)' }}
          >
            {savingName ? 'Saving...' : 'Save'}
          </button>
        </div>
      </section>

      {/* Training & Appearance Preferences */}
      <section className="surface-card space-y-4 p-4 sm:p-5">
        <h2 className="text-base font-bold">Preferences</h2>

        {/* Units */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium">Weight Unit</p>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Stored canonically in kg; converts all logs &amp; charts seamlessly.
            </p>
          </div>
          <div className="inline-flex rounded-xl border p-1" style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}>
            {(['kg', 'lbs'] as const).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => handleUnitChange(u)}
                aria-pressed={unit === u}
                className="min-h-[38px] min-w-[54px] rounded-lg px-3 text-xs font-bold uppercase transition"
                style={
                  unit === u
                    ? { backgroundColor: 'var(--accent-emerald)', color: '#FFFFFF' }
                    : { color: 'var(--text-secondary)' }
                }
              >
                {u}
              </button>
            ))}
          </div>
        </div>

        {/* Theme */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4" style={{ borderColor: 'var(--border-subtle)' }}>
          <div>
            <p className="text-sm font-medium">Appearance</p>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              High-contrast obsidian dark mode or crisp light mode.
            </p>
          </div>
          <div className="inline-flex rounded-xl border p-1" style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              aria-pressed={theme === 'dark'}
              className="flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition"
              style={
                theme === 'dark'
                  ? { backgroundColor: 'var(--bg-surface-elevated)', color: 'var(--text-primary)' }
                  : { color: 'var(--text-muted)' }
              }
            >
              <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              Dark
            </button>
            <button
              type="button"
              onClick={() => setTheme('light')}
              aria-pressed={theme === 'light'}
              className="flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition"
              style={
                theme === 'light'
                  ? { backgroundColor: 'var(--bg-surface-elevated)', color: 'var(--text-primary)' }
                  : { color: 'var(--text-muted)' }
              }
            >
              <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              Light
            </button>
          </div>
        </div>

        {/* Rest timer defaults */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4" style={{ borderColor: 'var(--border-subtle)' }}>
          <div>
            <p className="text-sm font-medium">Default Rest Timer</p>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Used for newly added exercises.
            </p>
          </div>
          <select
            value={profile?.default_rest_seconds ?? 120}
            onChange={(e) => handleRestDefaultChange(Number(e.target.value))}
            aria-label="Default rest timer duration"
            className="tabular-nums min-h-[42px] rounded-xl border px-3 text-sm font-semibold"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          >
            <option value={60}>60 seconds</option>
            <option value={90}>90 seconds</option>
            <option value={120}>120 seconds (2 min)</option>
            <option value={150}>150 seconds (2.5 min)</option>
            <option value={180}>180 seconds (3 min)</option>
            <option value={240}>240 seconds (4 min)</option>
          </select>
        </div>

        <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 border-t pt-4" style={{ borderColor: 'var(--border-subtle)' }}>
          <span className="flex items-center gap-2 text-sm font-medium">
            <Volume2 className="h-4 w-4" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
            Rest timer audio chime
          </span>
          <input
            type="checkbox"
            checked={profile?.rest_sound_enabled ?? true}
            onChange={(e) => patchProfile({ rest_sound_enabled: e.target.checked })}
            className="h-5 w-5 accent-emerald-500"
          />
        </label>

        <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-sm font-medium">
            <Vibrate className="h-4 w-4" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
            Rest timer vibration alert
          </span>
          <input
            type="checkbox"
            checked={profile?.rest_vibrate_enabled ?? true}
            onChange={(e) => patchProfile({ rest_vibrate_enabled: e.target.checked })}
            className="h-5 w-5 accent-emerald-500"
          />
        </label>
      </section>

      {/* Testing / Sample Data */}
      <section className="surface-card space-y-3 p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <Database className="h-4.5 w-4.5" style={{ color: 'var(--accent-emerald)' }} aria-hidden="true" />
          <h2 className="text-base font-bold">Sample Test Data</h2>
        </div>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          Seed 3 weeks of realistic Push/Pull/Legs workouts, PRs, body weight entries, and an example fatigue-alert dip directly into your Supabase account to test every chart and Auto-Coach recommendation.
        </p>
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeed}
            className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-white disabled:opacity-60"
            style={{ backgroundColor: 'var(--accent-emerald)' }}
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            {seeding ? 'Seeding Cloud Data...' : 'Seed 3 Weeks of Sample Data'}
          </button>
          <button
            type="button"
            disabled={clearing || sampleCount === 0}
            onClick={handleClearSample}
            className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold disabled:opacity-45"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--accent-danger-text)' }}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            {clearing ? 'Clearing...' : `Clear Sample Data${sampleCount > 0 ? ` (${sampleCount})` : ''}`}
          </button>
        </div>
      </section>

      {/* Optional Daily Nutrition Targets */}
      <section className="surface-card space-y-3 p-4 sm:p-5">
        <h2 className="text-base font-bold">Daily Nutrition Targets (Optional)</h2>
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          Leave blank if you prefer open tracking. Shown as calm progress bars in the Diet calculator.
        </p>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          <input
            type="number"
            inputMode="numeric"
            min={500}
            max={12000}
            value={calTarget}
            onChange={(e) => setCalTarget(e.target.value)}
            placeholder="kcal"
            aria-label="Daily calorie target"
            className="tabular-nums min-h-[44px] rounded-xl border px-3 text-sm"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          />
          <input
            type="number"
            inputMode="decimal"
            min={0}
            value={protTarget}
            onChange={(e) => setProtTarget(e.target.value)}
            placeholder="Protein g"
            aria-label="Daily protein target in grams"
            className="tabular-nums min-h-[44px] rounded-xl border px-3 text-sm"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          />
          <input
            type="number"
            inputMode="decimal"
            min={0}
            value={carbTarget}
            onChange={(e) => setCarbTarget(e.target.value)}
            placeholder="Carbs g"
            aria-label="Daily carbs target in grams"
            className="tabular-nums min-h-[44px] rounded-xl border px-3 text-sm"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          />
          <input
            type="number"
            inputMode="decimal"
            min={0}
            value={fatTarget}
            onChange={(e) => setFatTarget(e.target.value)}
            placeholder="Fats g"
            aria-label="Daily fats target in grams"
            className="tabular-nums min-h-[44px] rounded-xl border px-3 text-sm"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          />
          <button
            type="button"
            disabled={savingTargets}
            onClick={() => void handleSaveMacroTargets()}
            className="col-span-2 min-h-[44px] rounded-xl px-4 text-sm font-semibold text-white disabled:opacity-60 sm:col-span-1"
            style={{ backgroundColor: 'var(--accent-emerald)' }}
          >
            {savingTargets ? 'Saving...' : 'Save'}
          </button>
        </div>
      </section>

      {/* Data Export */}
      <section className="surface-card space-y-3 p-4 sm:p-5">
        <h2 className="text-base font-bold">Data Portability</h2>
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          Download a complete snapshot of your workouts, diet, sleep, and body metrics anytime.
        </p>
        <div className="grid gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={triggerJsonBackup}
            className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition hover:opacity-85"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export Backup (JSON)
          </button>
          <button
            type="button"
            onClick={triggerCsvExport}
            className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition hover:opacity-85"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          >
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            Export Logs (CSV)
          </button>
        </div>
      </section>

      {/* Calm Reset All Data */}
      <section className="surface-card space-y-3 p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <RotateCcw className="h-4 w-4" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
          <h2 className="text-base font-semibold">Reset All Data</h2>
        </div>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          Clear your personal logs, splits, custom items, and local cache to start fresh. Your account stays signed in and all built-in exercise and food catalogs remain available.
        </p>
        <button
          type="button"
          onClick={() => {
            setResetConfirmText('')
            setResetModalOpen(true)
          }}
          className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border px-4 text-sm font-medium transition-opacity hover:opacity-85 sm:w-auto sm:px-5"
          style={{
            backgroundColor: 'var(--bg-surface-elevated)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-primary)',
          }}
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Reset All Data</span>
        </button>
      </section>

      {/* Sign out */}
      <section className="pt-1">
        <button
          type="button"
          onClick={async () => {
            await signOut()
            showToast('Signed out', 'info')
          }}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition hover:opacity-90"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Sign Out
        </button>
      </section>

      {/* Calm Two-Step Reset Confirmation Modal */}
      <Modal
        open={resetModalOpen}
        onClose={() => {
          if (resetting) return
          setResetModalOpen(false)
          setResetConfirmText('')
        }}
        title="Reset all personal data"
        subtitle="A calm fresh start — save a backup first if you'd like to keep a copy."
        maxWidthClass="max-w-lg"
      >
        <div className="space-y-4">
          {/* Step 1: Pre-reset backup export prompt */}
          <div
            className="space-y-2.5 rounded-xl border p-3.5"
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <p className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
              1. Save a backup first (recommended)
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={triggerJsonBackup}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-opacity hover:opacity-85"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Export JSON
              </button>
              <button
                type="button"
                onClick={triggerCsvExport}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-opacity hover:opacity-85"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                Export CSV
              </button>
            </div>
          </div>

          {/* Scope summary (calm, factual, no harsh red banners) */}
          <div
            className="space-y-1.5 rounded-xl border p-3.5 text-xs leading-relaxed"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <p>
              This removes your personal Supabase entries{totalPersonalRecords > 0 ? ` (${totalPersonalRecords} records)` : ''}:
            </p>
            <p style={{ color: 'var(--text-muted)' }}>
              Workout sessions &amp; sets, diet logs, sleep &amp; recovery logs, body weight &amp; BMI metrics, custom exercises, custom foods, split/block settings, macro targets, and local/offline session cache.
            </p>
            <p className="pt-1" style={{ color: 'var(--accent-emerald-text)' }}>
              Kept intact: your signed-in account and the built-in 357+ exercise and 224+ food catalogs.
            </p>
          </div>

          {/* Step 2: Type RESET */}
          <label className="block space-y-1.5">
            <span className="block text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
              2. Type <span className="tabular-nums rounded px-1.5 py-0.5 font-mono" style={{ backgroundColor: 'var(--bg-surface-muted)' }}>RESET</span> to confirm
            </span>
            <input
              type="text"
              value={resetConfirmText}
              onChange={(e) => setResetConfirmText(e.target.value)}
              placeholder="Type RESET"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              aria-label="Type RESET to confirm resetting all personal data"
              className="min-h-[46px] w-full rounded-xl border px-3.5 text-sm font-medium tracking-wide"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: resetConfirmText.trim() === 'RESET' ? 'var(--border-strong)' : 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </label>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={resetting}
              onClick={() => {
                setResetModalOpen(false)
                setResetConfirmText('')
              }}
              className="min-h-[44px] rounded-xl border px-4 text-xs font-medium disabled:opacity-50"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={resetting || resetConfirmText.trim() !== 'RESET'}
              onClick={() => void handleConfirmReset()}
              className="min-h-[44px] rounded-xl border px-5 text-xs font-semibold transition-opacity disabled:opacity-35"
              style={{
                backgroundColor:
                  resetConfirmText.trim() === 'RESET' ? 'var(--text-primary)' : 'var(--bg-surface-muted)',
                borderColor: 'var(--border-strong)',
                color:
                  resetConfirmText.trim() === 'RESET' ? 'var(--bg-canvas)' : 'var(--text-muted)',
              }}
            >
              {resetting ? 'Resetting...' : 'Reset All Data'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

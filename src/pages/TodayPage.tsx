import { memo, useMemo } from 'react'
import { ArrowRight, Dumbbell, Play, Trophy } from 'lucide-react'
import { BodyCard } from '../components/BodyCard'
import { DateNavigator, type DayIndicators } from '../components/DateNavigator'
import { DietCard } from '../components/DietCard'
import { SleepCard } from '../components/SleepCard'
import { formatDurationShort, formatVolume } from '../lib/units'
import { computeTrainingWeek } from '../lib/weeklyAnalytics'
import type {
  ActiveWorkoutDraft,
  BodyMetric,
  CustomFood,
  DietLog,
  MealType,
  Profile,
  Routine,
  SleepLog,
  UnitPref,
  WorkoutSession,
} from '../types/database'

interface TodayPageProps {
  selectedDate: string
  onSelectDate: (dateKey: string) => void
  indicatorsByDate: Map<string, DayIndicators>
  profile: Profile | null
  unit: UnitPref
  splitStartDate: string
  trainingBlockName: string
  routines: Routine[]
  activeDraft: ActiveWorkoutDraft | null
  sessionsForDate: WorkoutSession[]
  dietLogsForDate: DietLog[]
  customFoods: CustomFood[]
  sleepLogForDate: SleepLog | null
  bodyMetricForDate: BodyMetric | null
  onOpenWorkout: (routine?: Routine | null) => void
  onResumeActiveWorkout: () => void
  onAddDietLog: (input: {
    log_date: string
    meal_type: MealType
    food_name: string
    serving_label: string
    quantity: number
    calories: number
    protein_g: number
    carbs_g: number
    fats_g: number
    base_calories: number
    base_protein_g: number
    base_carbs_g: number
    base_fats_g: number
  }) => Promise<void>
  onUpdateDietLog: (
    id: string,
    patch: { quantity: number; calories: number; protein_g: number; carbs_g: number; fats_g: number }
  ) => Promise<void>
  onDeleteDietLog: (id: string) => Promise<void>
  onCreateCustomFood: (input: {
    name: string
    category?: string
    serving_label: string
    calories: number
    protein_g: number
    carbs_g: number
    fats_g: number
  }) => Promise<CustomFood>
  onSaveSleepLog: (input: {
    log_date: string
    sleep_hours: number | null
    sleep_quality: number | null
    energy_level: number | null
    soreness_level: number | null
    recovery_index: number | null
    notes?: string | null
  }) => Promise<void>
  onDeleteSleepLog: (id: string) => Promise<void>
  onSaveBodyMetric: (input: {
    log_date: string
    height_cm: number | null
    weight_kg: number
    bmi: number | null
    notes?: string | null
  }) => Promise<void>
  onDeleteBodyMetric: (id: string) => Promise<void>
}

export const TodayPage = memo(function TodayPage({
  selectedDate,
  onSelectDate,
  indicatorsByDate,
  profile,
  unit,
  splitStartDate,
  trainingBlockName,
  routines,
  activeDraft,
  sessionsForDate,
  dietLogsForDate,
  customFoods,
  sleepLogForDate,
  bodyMetricForDate,
  onOpenWorkout,
  onResumeActiveWorkout,
  onAddDietLog,
  onUpdateDietLog,
  onDeleteDietLog,
  onCreateCustomFood,
  onSaveSleepLog,
  onDeleteSleepLog,
  onSaveBodyMetric,
  onDeleteBodyMetric,
}: TodayPageProps) {
  const weekNum = useMemo(
    () => computeTrainingWeek(selectedDate, splitStartDate),
    [selectedDate, splitStartDate]
  )

  const splitDays = useMemo(
    () => routines.filter((r) => !r.is_rest_day),
    [routines]
  )

  const dayFoodTotals = useMemo(
    () =>
      dietLogsForDate.reduce(
        (acc, l) => ({ calories: acc.calories + l.calories, protein: acc.protein + l.protein_g }),
        { calories: 0, protein: 0 }
      ),
    [dietLogsForDate]
  )

  return (
    <div className="space-y-5">
      <DateNavigator
        selectedDate={selectedDate}
        onSelectDate={onSelectDate}
        indicatorsByDate={indicatorsByDate}
        weekLabel={`${trainingBlockName} · Week ${weekNum}`}
      />

      {/* Calm At-a-Glance 4-pillar strip */}
      <section
        className="grid grid-cols-2 gap-2 sm:grid-cols-4"
        aria-label="Daily summary"
      >
        <div className="surface-card px-3.5 py-2.5">
          <span className="block text-[10px] font-medium uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Workout
          </span>
          <span
            className="tabular-nums mt-0.5 block truncate text-xs font-semibold"
            style={{ color: sessionsForDate.length > 0 ? 'var(--accent-emerald-text)' : 'var(--text-secondary)' }}
          >
            {sessionsForDate.length > 0
              ? `Done (${sessionsForDate.length})`
              : activeDraft
                ? 'In progress'
                : 'Not logged'}
          </span>
        </div>
        <div className="surface-card px-3.5 py-2.5">
          <span className="block text-[10px] font-medium uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Food
          </span>
          <span className="tabular-nums mt-0.5 block truncate text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
            {dietLogsForDate.length > 0
              ? `${Math.round(dayFoodTotals.calories)} kcal · ${Math.round(dayFoodTotals.protein)}g P`
              : 'Not logged'}
          </span>
        </div>
        <div className="surface-card px-3.5 py-2.5">
          <span className="block text-[10px] font-medium uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Sleep
          </span>
          <span className="tabular-nums mt-0.5 block truncate text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
            {sleepLogForDate?.sleep_hours != null
              ? `${sleepLogForDate.sleep_hours} hrs`
              : sleepLogForDate
                ? 'Logged'
                : 'Not logged'}
          </span>
        </div>
        <div className="surface-card px-3.5 py-2.5">
          <span className="block text-[10px] font-medium uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Weight
          </span>
          <span className="tabular-nums mt-0.5 block truncate text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
            {bodyMetricForDate
              ? `${Math.round(bodyMetricForDate.weight_kg * (unit === 'lbs' ? 2.20462 : 1) * 10) / 10} ${unit}`
              : 'Not logged'}
          </span>
        </div>
      </section>

      {/* Pillar 1: Date-Bound Workout Card */}
      <section className="surface-card cv-card pan-y-card p-4 sm:p-5" aria-label="Workout pillar">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Dumbbell className="h-4.5 w-4.5" style={{ color: 'var(--accent-emerald)' }} aria-hidden="true" />
            <div>
              <h2 className="text-base font-semibold tracking-tight">Workout</h2>
              <p className="tabular-nums text-xs" style={{ color: 'var(--text-muted)' }}>
                {sessionsForDate.length > 0
                  ? `${sessionsForDate.length} session${sessionsForDate.length > 1 ? 's' : ''} logged`
                  : activeDraft
                    ? 'Active draft in progress'
                    : 'No workout logged for this date'}
              </p>
            </div>
          </div>

          {activeDraft ? (
            <button
              type="button"
              onClick={onResumeActiveWorkout}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white transition-transform active:scale-[0.98]"
              style={{ backgroundColor: 'var(--accent-emerald)' }}
            >
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              <span>Resume Session</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onOpenWorkout(null)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-medium transition-opacity hover:opacity-85"
              style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Log Workout</span>
            </button>
          )}
        </div>

        {/* Logged sessions for selected date */}
        {sessionsForDate.length > 0 && (
          <div className="mt-4 space-y-2.5">
            {sessionsForDate.map((sess) => (
              <div
                key={sess.id}
                className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface-elevated)' }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold">{sess.routine_name}</span>
                    {sess.pr_count > 0 && (
                      <span
                        className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium"
                        style={{ backgroundColor: 'var(--accent-emerald-soft)', color: 'var(--accent-emerald-text)' }}
                      >
                        <Trophy className="h-2.5 w-2.5" aria-hidden="true" />
                        {sess.pr_count} PR{sess.pr_count > 1 ? 's' : ''}
                      </span>
                    )}
                  </div>
                  <p className="tabular-nums mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                    {sess.completed_sets} sets · {formatVolume(sess.total_volume_kg, unit)} · {formatDurationShort(sess.duration_seconds)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenWorkout(null)}
                  className="btn-touch flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                  style={{ color: 'var(--text-muted)' }}
                  aria-label="Open Workout tab"
                >
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Quick-launch split day pills (strictly zero auto-fill) */}
        {!activeDraft && splitDays.length > 0 && (
          <div className="scroll-x-contain mt-3.5 flex gap-2 overflow-x-auto pb-0.5">
            {splitDays.slice(0, 6).map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => onOpenWorkout(r)}
                className="shrink-0 min-h-[38px] rounded-xl border px-3 text-xs font-medium whitespace-nowrap transition-colors hover:bg-[var(--bg-surface-elevated)]"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              >
                {r.name}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Pillar 2: Date-Bound Diet Calculator */}
      <DietCard
        selectedDate={selectedDate}
        logs={dietLogsForDate}
        customFoods={customFoods}
        targets={{
          calories: profile?.daily_calories_target,
          protein_g: profile?.daily_protein_target_g,
          carbs_g: profile?.daily_carbs_target_g,
          fats_g: profile?.daily_fats_target_g,
        }}
        onAddLog={onAddDietLog}
        onUpdateLog={onUpdateDietLog}
        onDeleteLog={onDeleteDietLog}
        onCreateCustomFood={onCreateCustomFood}
      />

      {/* Pillar 3: Date-Bound Sleep & Recovery */}
      <SleepCard
        selectedDate={selectedDate}
        existingLog={sleepLogForDate}
        onSave={onSaveSleepLog}
        onDelete={onDeleteSleepLog}
      />

      {/* Pillar 4: Date-Bound Body / BMI */}
      <BodyCard
        selectedDate={selectedDate}
        existingMetric={bodyMetricForDate}
        profileHeightCm={profile?.height_cm ?? null}
        unit={unit}
        onSave={onSaveBodyMetric}
        onDelete={onDeleteBodyMetric}
      />
    </div>
  )
})

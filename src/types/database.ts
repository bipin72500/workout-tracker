export type UnitPref = 'kg' | 'lbs'

export type MuscleGroup =
  | 'Chest'
  | 'Lats'
  | 'Mid-Back'
  | 'Front Delts'
  | 'Side Delts'
  | 'Rear Delts'
  | 'Biceps'
  | 'Triceps'
  | 'Forearms'
  | 'Quads'
  | 'Hamstrings'
  | 'Glutes'
  | 'Calves'
  | 'Core'
  | 'Traps'
  | 'Adductors'
  | 'Abductors'
  | 'Full Body'
  // Legacy values preserved for 100% backward compatibility with existing Supabase rows
  | 'Back Width'
  | 'Back Thickness'
  | 'Shoulders'
  | 'Abs'

export const MUSCLE_GROUPS: MuscleGroup[] = [
  'Chest',
  'Lats',
  'Mid-Back',
  'Front Delts',
  'Side Delts',
  'Rear Delts',
  'Biceps',
  'Triceps',
  'Forearms',
  'Quads',
  'Hamstrings',
  'Glutes',
  'Calves',
  'Core',
  'Traps',
  'Adductors',
  'Abductors',
  'Full Body',
]

export function normalizeMuscleGroup(group: string): MuscleGroup {
  if (group === 'Back Width') return 'Lats'
  if (group === 'Back Thickness') return 'Mid-Back'
  if (group === 'Shoulders') return 'Side Delts'
  if (group === 'Abs') return 'Core'
  if ((MUSCLE_GROUPS as string[]).includes(group)) return group as MuscleGroup
  return 'Full Body'
}

export type SetType = 'warmup' | 'working' | 'drop'

export type NavTab = 'today' | 'workout' | 'routines' | 'track' | 'settings'

export type Timeframe = '1M' | '3M' | '6M' | 'All'

export type DiaryTimeframe = '7D' | '1M' | '3M' | 'All'

export type WeeklyTimeframe = '4W' | '8W' | '12W' | 'All'

export type MealType = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack'

export const MEAL_TYPES: MealType[] = ['Breakfast', 'Lunch', 'Dinner', 'Snack']

export interface Profile {
  id: string
  email: string | null
  display_name: string
  unit_pref: UnitPref
  default_rest_seconds: number
  rest_sound_enabled: boolean
  rest_vibrate_enabled: boolean
  split_start_date?: string | null
  training_block_name?: string | null
  height_cm?: number | null
  daily_calories_target?: number | null
  daily_protein_target_g?: number | null
  daily_carbs_target_g?: number | null
  daily_fats_target_g?: number | null
  created_at: string
  updated_at: string
}

export interface CustomExercise {
  id: string
  user_id: string
  name: string
  muscle_group: MuscleGroup
  equipment: string
  default_increment_kg: number
  notes: string | null
  created_at: string
}

export interface RoutineExercise {
  id: string
  user_id: string
  routine_id: string
  exercise_name: string
  muscle_group: MuscleGroup
  target_sets: number
  target_rep_min: number
  target_rep_max: number
  target_rir: number
  is_to_failure: boolean
  weight_increment_kg: number
  default_rest_seconds: number
  form_notes: string | null
  position: number
  created_at: string
}

export interface Routine {
  id: string
  user_id: string
  name: string
  split_name: string
  day_order: number
  is_rest_day: boolean
  notes: string | null
  is_sample: boolean
  created_at: string
  updated_at: string
  exercises?: RoutineExercise[]
}

export interface SetLog {
  id: string
  user_id: string
  exercise_log_id: string
  set_number: number
  set_type: SetType
  weight_kg: number
  reps: number
  rir: number | null
  completed: boolean
  is_pr_weight: boolean
  is_pr_reps: boolean
  is_pr_e1rm: boolean
  completed_at: string | null
  created_at: string
}

export interface ExerciseLog {
  id: string
  user_id: string
  session_id: string
  exercise_name: string
  muscle_group: MuscleGroup
  position: number
  target_rep_min: number
  target_rep_max: number
  target_rir: number
  is_to_failure: boolean
  weight_increment_kg: number
  default_rest_seconds: number
  form_notes: string | null
  created_at: string
  sets?: SetLog[]
}

export interface WorkoutSession {
  id: string
  user_id: string
  routine_id: string | null
  routine_name: string
  started_at: string
  ended_at: string | null
  duration_seconds: number
  total_volume_kg: number
  completed_sets: number
  pr_count: number
  notes: string | null
  is_sample: boolean
  training_block_name?: string | null
  training_week?: number | null
  block_start_date?: string | null
  created_at: string
  exercises?: ExerciseLog[]
}

export interface BodyweightLog {
  id: string
  user_id: string
  logged_date: string
  weight_kg: number
  notes: string | null
  is_sample: boolean
  created_at: string
}

export interface RecoveryLog {
  id: string
  user_id: string
  session_id: string | null
  logged_date: string
  sleep_hours: number | null
  sleep_quality: number | null
  energy_level: number | null
  soreness_level: number | null
  bodyweight_kg: number | null
  notes: string | null
  is_sample: boolean
  created_at: string
  updated_at: string
}

export interface CustomFood {
  id: string
  user_id: string
  name: string
  category: string
  serving_label: string
  serving_grams: number | null
  calories: number
  protein_g: number
  carbs_g: number
  fats_g: number
  created_at: string
}

export interface DietLog {
  id: string
  user_id: string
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
  notes: string | null
  created_at: string
  updated_at: string
}

export interface SleepLog {
  id: string
  user_id: string
  log_date: string
  sleep_hours: number | null
  sleep_quality: number | null
  energy_level: number | null
  soreness_level: number | null
  recovery_index: number | null
  notes: string | null
  created_at: string
  updated_at: string
}

export interface BodyMetric {
  id: string
  user_id: string
  log_date: string
  height_cm: number | null
  weight_kg: number
  bmi: number | null
  notes: string | null
  created_at: string
  updated_at: string
}

export interface ExerciseTemplate {
  name: string
  muscle_group: MuscleGroup
  equipment: string
  default_increment_kg: number
  notes?: string
  aliases?: string[]
  isCustom?: boolean
  customId?: string
}

/* Active (in-progress) workout draft stored in memory + sessionStorage sync queue */
export interface ActiveSetDraft {
  id: string
  set_number: number
  set_type: SetType
  weight_kg: number
  reps: number
  rir: number | null
  completed: boolean
  is_pr_weight: boolean
  is_pr_reps: boolean
  is_pr_e1rm: boolean
  completed_at: string | null
  previous?: {
    weight_kg: number
    reps: number
    rir: number | null
  } | null
}

export interface ActiveExerciseDraft {
  id: string
  exercise_name: string
  muscle_group: MuscleGroup
  target_sets: number
  target_rep_min: number
  target_rep_max: number
  target_rir: number
  is_to_failure: boolean
  weight_increment_kg: number
  default_rest_seconds: number
  form_notes: string | null
  sets: ActiveSetDraft[]
}

export interface ActiveWorkoutDraft {
  sessionId: string
  routine_id: string | null
  routine_name: string
  started_at: string
  notes: string
  training_block_name?: string | null
  training_week?: number | null
  block_start_date?: string | null
  exercises: ActiveExerciseDraft[]
  pendingSync: boolean
  lastModifiedAt: string
}

/* Gentle, scientific Progression Engine output */
export type ProgressionStatus = 'increase' | 'push_reps' | 'steady' | 'recovery' | 'baseline'

export interface ProgressionRecommendation {
  status: ProgressionStatus
  headline: string
  message: string
  deltaLabel: string | null
  isPositive: boolean
  suggestedWeightKg: number | null
  suggestedReps: number
  hasRecoveryNote: boolean
  recoveryNote: string | null
  lastSessionDate: string | null
  lastTopSet: { weight_kg: number; reps: number; rir: number | null; e1rm: number } | null
  bestWeightKg: number
  bestE1rmKg: number
  bestRepsByWeight: Record<string, number>
}

export interface SessionSummaryResult {
  sessionId: string
  routineName: string
  durationSeconds: number
  totalVolumeKg: number
  completedSets: number
  prAchievements: Array<{
    exerciseName: string
    kind: 'Weight PR' | 'Rep PR' | 'e1RM PR'
    detail: string
  }>
  progressionWins: string[]
  savedOfflineQueued: boolean
}

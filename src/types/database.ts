export type UnitPref = 'kg' | 'lbs'

export type NavTab = 'log' | 'history' | 'split' | 'progress'

export type Timeframe = '1M' | '3M' | '6M' | 'All'

export type ChartMetric = 'e1rm' | 'weight' | 'reps'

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

/* =====================================================================
 * EXACT 3 SUPABASE TABLES
 * ===================================================================== */
export interface WorkoutDay {
  id: string
  user_id: string
  day_name: string
  exercises: string[]
  created_at: string
  updated_at: string
}

export interface WorkoutSet {
  id: string
  session_id: string
  user_id: string
  exercise_name: string
  set_number: number
  weight: number // canonical kg
  reps: number
  created_at: string
}

export interface WorkoutSession {
  id: string
  user_id: string
  log_date: string // local YYYY-MM-DD
  day_name: string
  week_number: number
  created_at: string
  sets?: WorkoutSet[]
}

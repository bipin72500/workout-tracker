import type { MuscleGroup, SetType } from '../types/database'

export interface SeedRoutineSpec {
  name: string
  split_name: string
  day_order: number
  is_rest_day: boolean
  notes: string
  exercises: Array<{
    exercise_name: string
    muscle_group: MuscleGroup
    target_sets: number
    target_rep_min: number
    target_rep_max: number
    target_rir: number
    is_to_failure: boolean
    weight_increment_kg: number
    default_rest_seconds: number
    form_notes: string
  }>
}

export const SAMPLE_ROUTINES: SeedRoutineSpec[] = [
  {
    name: 'Push A',
    split_name: '6-Day PPL',
    day_order: 0,
    is_rest_day: false,
    notes: 'Upper chest bias, controlled eccentrics.',
    exercises: [
      {
        exercise_name: 'Incline Dumbbell Press',
        muscle_group: 'Chest',
        target_sets: 3,
        target_rep_min: 8,
        target_rep_max: 10,
        target_rir: 1,
        is_to_failure: false,
        weight_increment_kg: 2.5,
        default_rest_seconds: 150,
        form_notes: '30° bench angle, deep stretch at bottom.',
      },
      {
        exercise_name: 'Barbell Bench Press',
        muscle_group: 'Chest',
        target_sets: 3,
        target_rep_min: 6,
        target_rep_max: 8,
        target_rir: 1,
        is_to_failure: false,
        weight_increment_kg: 2.5,
        default_rest_seconds: 180,
        form_notes: 'Leg drive, slight arch, touch lower chest.',
      },
      {
        exercise_name: 'Cable Lateral Raise',
        muscle_group: 'Shoulders',
        target_sets: 3,
        target_rep_min: 12,
        target_rep_max: 15,
        target_rir: 0,
        is_to_failure: true,
        weight_increment_kg: 1.25,
        default_rest_seconds: 90,
        form_notes: 'Pulley at wrist height, slow sweep.',
      },
      {
        exercise_name: 'Overhead Cable Triceps Extension',
        muscle_group: 'Triceps',
        target_sets: 3,
        target_rep_min: 10,
        target_rep_max: 14,
        target_rir: 1,
        is_to_failure: false,
        weight_increment_kg: 1.25,
        default_rest_seconds: 90,
        form_notes: 'Keep elbows tucked, full long-head stretch.',
      },
    ],
  },
  {
    name: 'Pull A',
    split_name: '6-Day PPL',
    day_order: 1,
    is_rest_day: false,
    notes: 'Lat width + mid-back density.',
    exercises: [
      {
        exercise_name: 'Lat Pulldown (Wide Grip)',
        muscle_group: 'Back Width',
        target_sets: 3,
        target_rep_min: 8,
        target_rep_max: 12,
        target_rir: 1,
        is_to_failure: false,
        weight_increment_kg: 2.5,
        default_rest_seconds: 120,
        form_notes: 'Chest tall, drive elbows down to ribs.',
      },
      {
        exercise_name: 'Chest-Supported T-Bar Row',
        muscle_group: 'Back Thickness',
        target_sets: 3,
        target_rep_min: 8,
        target_rep_max: 12,
        target_rir: 1,
        is_to_failure: false,
        weight_increment_kg: 2.5,
        default_rest_seconds: 150,
        form_notes: 'Pause 1s at peak contraction.',
      },
      {
        exercise_name: 'Face Pulls',
        muscle_group: 'Back Thickness',
        target_sets: 2,
        target_rep_min: 12,
        target_rep_max: 16,
        target_rir: 1,
        is_to_failure: false,
        weight_increment_kg: 1.25,
        default_rest_seconds: 75,
        form_notes: 'Thumbs back, hold external rotation.',
      },
      {
        exercise_name: 'Incline Dumbbell Curl',
        muscle_group: 'Biceps',
        target_sets: 3,
        target_rep_min: 10,
        target_rep_max: 12,
        target_rir: 0,
        is_to_failure: true,
        weight_increment_kg: 1.25,
        default_rest_seconds: 90,
        form_notes: 'Pin elbows behind torso for deep stretch.',
      },
    ],
  },
  {
    name: 'Legs A',
    split_name: '6-Day PPL',
    day_order: 2,
    is_rest_day: false,
    notes: 'Quads + hamstring stretch bias.',
    exercises: [
      {
        exercise_name: 'Hack Squat',
        muscle_group: 'Quads',
        target_sets: 3,
        target_rep_min: 8,
        target_rep_max: 10,
        target_rir: 1,
        is_to_failure: false,
        weight_increment_kg: 5,
        default_rest_seconds: 180,
        form_notes: 'Full depth, hips pinned to pad.',
      },
      {
        exercise_name: 'Romanian Deadlift (Barbell)',
        muscle_group: 'Hamstrings',
        target_sets: 3,
        target_rep_min: 8,
        target_rep_max: 10,
        target_rir: 1,
        is_to_failure: false,
        weight_increment_kg: 5,
        default_rest_seconds: 180,
        form_notes: 'Push hips back, bar hugs thighs.',
      },
      {
        exercise_name: 'Seated Leg Extension',
        muscle_group: 'Quads',
        target_sets: 2,
        target_rep_min: 12,
        target_rep_max: 15,
        target_rir: 0,
        is_to_failure: true,
        weight_increment_kg: 2.5,
        default_rest_seconds: 90,
        form_notes: '2s eccentric, pause at top.',
      },
      {
        exercise_name: 'Standing Calf Raise',
        muscle_group: 'Calves',
        target_sets: 3,
        target_rep_min: 10,
        target_rep_max: 15,
        target_rir: 1,
        is_to_failure: false,
        weight_increment_kg: 2.5,
        default_rest_seconds: 75,
        form_notes: '2s pause in bottom stretch.',
      },
      {
        exercise_name: 'Cable Rope Crunch',
        muscle_group: 'Abs',
        target_sets: 3,
        target_rep_min: 12,
        target_rep_max: 15,
        target_rir: 1,
        is_to_failure: false,
        weight_increment_kg: 2.5,
        default_rest_seconds: 75,
        form_notes: 'Round spine bringing ribs to pelvis.',
      },
    ],
  },
  {
    name: 'Rest & Recovery',
    split_name: '6-Day PPL',
    day_order: 3,
    is_rest_day: true,
    notes: '8k–10k steps, hydration, 7.5+ hrs sleep.',
    exercises: [],
  },
]

export interface SeedSetSpec {
  set_type: SetType
  weight_kg: number
  reps: number
  rir: number | null
  is_pr_weight?: boolean
  is_pr_reps?: boolean
  is_pr_e1rm?: boolean
}

export interface SeedSessionSpec {
  daysAgo: number
  routineIndex: number
  durationSeconds: number
  notes: string
  exerciseSets: Record<string, SeedSetSpec[]>
}

/**
 * 3 weeks of realistic Push/Pull/Legs progression showcasing ALL Auto-Coach states:
 * - Incline Dumbbell Press: Hit 10/10/10 @ 1 RIR last session -> triggers "Increase Weight"
 * - Barbell Bench Press: 80kg -> 77.5kg -> 75kg (2 consecutive dips) -> triggers amber "Fatigue check"
 * - Lat Pulldown: Moving up inside 8–12 range -> triggers "Push Reps"
 * - Hack Squat & RDL: Smooth progressive overload with real PRs!
 */
export const SAMPLE_SESSIONS: SeedSessionSpec[] = [
  // Week 1
  {
    daysAgo: 20,
    routineIndex: 0,
    durationSeconds: 3420,
    notes: 'Solid baseline push session.',
    exerciseSets: {
      'Incline Dumbbell Press': [
        { set_type: 'warmup', weight_kg: 17.5, reps: 10, rir: 4 },
        { set_type: 'working', weight_kg: 27.5, reps: 9, rir: 1 },
        { set_type: 'working', weight_kg: 27.5, reps: 8, rir: 1 },
        { set_type: 'working', weight_kg: 27.5, reps: 8, rir: 1 },
      ],
      'Barbell Bench Press': [
        { set_type: 'working', weight_kg: 80, reps: 8, rir: 1 },
        { set_type: 'working', weight_kg: 80, reps: 7, rir: 1 },
        { set_type: 'working', weight_kg: 80, reps: 7, rir: 0 },
      ],
      'Cable Lateral Raise': [
        { set_type: 'working', weight_kg: 7.5, reps: 13, rir: 0 },
        { set_type: 'working', weight_kg: 7.5, reps: 12, rir: 0 },
        { set_type: 'working', weight_kg: 7.5, reps: 12, rir: 0 },
      ],
      'Overhead Cable Triceps Extension': [
        { set_type: 'working', weight_kg: 22.5, reps: 11, rir: 1 },
        { set_type: 'working', weight_kg: 22.5, reps: 11, rir: 1 },
        { set_type: 'working', weight_kg: 22.5, reps: 10, rir: 1 },
      ],
    },
  },
  {
    daysAgo: 18,
    routineIndex: 1,
    durationSeconds: 3300,
    notes: 'Great lat mind-muscle connection.',
    exerciseSets: {
      'Lat Pulldown (Wide Grip)': [
        { set_type: 'warmup', weight_kg: 40, reps: 10, rir: 4 },
        { set_type: 'working', weight_kg: 62.5, reps: 10, rir: 1 },
        { set_type: 'working', weight_kg: 62.5, reps: 9, rir: 1 },
        { set_type: 'working', weight_kg: 62.5, reps: 9, rir: 1 },
      ],
      'Chest-Supported T-Bar Row': [
        { set_type: 'working', weight_kg: 50, reps: 10, rir: 1 },
        { set_type: 'working', weight_kg: 50, reps: 10, rir: 1 },
        { set_type: 'working', weight_kg: 50, reps: 9, rir: 1 },
      ],
      'Face Pulls': [
        { set_type: 'working', weight_kg: 20, reps: 14, rir: 1 },
        { set_type: 'working', weight_kg: 20, reps: 13, rir: 1 },
      ],
      'Incline Dumbbell Curl': [
        { set_type: 'working', weight_kg: 12.5, reps: 10, rir: 0 },
        { set_type: 'working', weight_kg: 12.5, reps: 10, rir: 0 },
        { set_type: 'working', weight_kg: 12.5, reps: 9, rir: 0 },
      ],
    },
  },
  {
    daysAgo: 16,
    routineIndex: 2,
    durationSeconds: 3780,
    notes: 'Deep hack squats, calves burned.',
    exerciseSets: {
      'Hack Squat': [
        { set_type: 'warmup', weight_kg: 60, reps: 8, rir: 4 },
        { set_type: 'working', weight_kg: 105, reps: 9, rir: 1 },
        { set_type: 'working', weight_kg: 105, reps: 8, rir: 1 },
        { set_type: 'working', weight_kg: 105, reps: 8, rir: 1 },
      ],
      'Romanian Deadlift (Barbell)': [
        { set_type: 'working', weight_kg: 90, reps: 9, rir: 1 },
        { set_type: 'working', weight_kg: 90, reps: 8, rir: 1 },
        { set_type: 'working', weight_kg: 90, reps: 8, rir: 1 },
      ],
      'Seated Leg Extension': [
        { set_type: 'working', weight_kg: 55, reps: 13, rir: 0 },
        { set_type: 'working', weight_kg: 55, reps: 12, rir: 0 },
      ],
      'Standing Calf Raise': [
        { set_type: 'working', weight_kg: 60, reps: 12, rir: 1 },
        { set_type: 'working', weight_kg: 60, reps: 12, rir: 1 },
        { set_type: 'working', weight_kg: 60, reps: 11, rir: 1 },
      ],
      'Cable Rope Crunch': [
        { set_type: 'working', weight_kg: 32.5, reps: 14, rir: 1 },
        { set_type: 'working', weight_kg: 32.5, reps: 13, rir: 1 },
        { set_type: 'working', weight_kg: 32.5, reps: 12, rir: 1 },
      ],
    },
  },
  // Week 2
  {
    daysAgo: 13,
    routineIndex: 0,
    durationSeconds: 3510,
    notes: 'Incline felt strong; flat bench slightly tired.',
    exerciseSets: {
      'Incline Dumbbell Press': [
        { set_type: 'warmup', weight_kg: 17.5, reps: 10, rir: 4 },
        { set_type: 'working', weight_kg: 27.5, reps: 10, rir: 1, is_pr_reps: true, is_pr_e1rm: true },
        { set_type: 'working', weight_kg: 27.5, reps: 9, rir: 1 },
        { set_type: 'working', weight_kg: 27.5, reps: 9, rir: 1 },
      ],
      'Barbell Bench Press': [
        { set_type: 'working', weight_kg: 80, reps: 7, rir: 0 },
        { set_type: 'working', weight_kg: 80, reps: 6, rir: 0 },
        { set_type: 'working', weight_kg: 77.5, reps: 6, rir: 0 },
      ],
      'Cable Lateral Raise': [
        { set_type: 'working', weight_kg: 7.5, reps: 14, rir: 0, is_pr_reps: true, is_pr_e1rm: true },
        { set_type: 'working', weight_kg: 7.5, reps: 13, rir: 0 },
        { set_type: 'working', weight_kg: 7.5, reps: 13, rir: 0 },
      ],
      'Overhead Cable Triceps Extension': [
        { set_type: 'working', weight_kg: 22.5, reps: 12, rir: 1, is_pr_reps: true, is_pr_e1rm: true },
        { set_type: 'working', weight_kg: 22.5, reps: 12, rir: 1 },
        { set_type: 'working', weight_kg: 22.5, reps: 11, rir: 1 },
      ],
    },
  },
  {
    daysAgo: 11,
    routineIndex: 1,
    durationSeconds: 3260,
    notes: 'Added reps across pulldowns & rows.',
    exerciseSets: {
      'Lat Pulldown (Wide Grip)': [
        { set_type: 'warmup', weight_kg: 40, reps: 10, rir: 4 },
        { set_type: 'working', weight_kg: 65, reps: 9, rir: 1, is_pr_weight: true },
        { set_type: 'working', weight_kg: 65, reps: 9, rir: 1 },
        { set_type: 'working', weight_kg: 65, reps: 8, rir: 1 },
      ],
      'Chest-Supported T-Bar Row': [
        { set_type: 'working', weight_kg: 52.5, reps: 10, rir: 1, is_pr_weight: true, is_pr_e1rm: true },
        { set_type: 'working', weight_kg: 52.5, reps: 9, rir: 1 },
        { set_type: 'working', weight_kg: 52.5, reps: 9, rir: 1 },
      ],
      'Face Pulls': [
        { set_type: 'working', weight_kg: 20, reps: 15, rir: 1, is_pr_reps: true, is_pr_e1rm: true },
        { set_type: 'working', weight_kg: 20, reps: 15, rir: 1 },
      ],
      'Incline Dumbbell Curl': [
        { set_type: 'working', weight_kg: 12.5, reps: 11, rir: 0, is_pr_reps: true, is_pr_e1rm: true },
        { set_type: 'working', weight_kg: 12.5, reps: 10, rir: 0 },
        { set_type: 'working', weight_kg: 12.5, reps: 10, rir: 0 },
      ],
    },
  },
  {
    daysAgo: 9,
    routineIndex: 2,
    durationSeconds: 3840,
    notes: 'Hack squat PR! RDLs felt locked in.',
    exerciseSets: {
      'Hack Squat': [
        { set_type: 'warmup', weight_kg: 60, reps: 8, rir: 4 },
        { set_type: 'working', weight_kg: 110, reps: 9, rir: 1, is_pr_weight: true, is_pr_e1rm: true },
        { set_type: 'working', weight_kg: 110, reps: 8, rir: 1 },
        { set_type: 'working', weight_kg: 110, reps: 8, rir: 1 },
      ],
      'Romanian Deadlift (Barbell)': [
        { set_type: 'working', weight_kg: 95, reps: 9, rir: 1, is_pr_weight: true, is_pr_e1rm: true },
        { set_type: 'working', weight_kg: 95, reps: 8, rir: 1 },
        { set_type: 'working', weight_kg: 95, reps: 8, rir: 1 },
      ],
      'Seated Leg Extension': [
        { set_type: 'working', weight_kg: 57.5, reps: 13, rir: 0, is_pr_weight: true, is_pr_e1rm: true },
        { set_type: 'working', weight_kg: 57.5, reps: 12, rir: 0 },
      ],
      'Standing Calf Raise': [
        { set_type: 'working', weight_kg: 62.5, reps: 13, rir: 1, is_pr_weight: true, is_pr_e1rm: true },
        { set_type: 'working', weight_kg: 62.5, reps: 12, rir: 1 },
        { set_type: 'working', weight_kg: 62.5, reps: 12, rir: 1 },
      ],
      'Cable Rope Crunch': [
        { set_type: 'working', weight_kg: 35, reps: 13, rir: 1, is_pr_weight: true, is_pr_e1rm: true },
        { set_type: 'working', weight_kg: 35, reps: 12, rir: 1 },
        { set_type: 'working', weight_kg: 35, reps: 12, rir: 1 },
      ],
    },
  },
  // Week 3 (most recent)
  {
    daysAgo: 5,
    routineIndex: 0,
    durationSeconds: 3600,
    notes: 'Incline topped out the range! Front delts fatigued on flat bench.',
    exerciseSets: {
      'Incline Dumbbell Press': [
        { set_type: 'warmup', weight_kg: 17.5, reps: 10, rir: 4 },
        { set_type: 'working', weight_kg: 27.5, reps: 10, rir: 1 },
        { set_type: 'working', weight_kg: 27.5, reps: 10, rir: 1 },
        { set_type: 'working', weight_kg: 27.5, reps: 10, rir: 1 },
      ],
      'Barbell Bench Press': [
        { set_type: 'working', weight_kg: 75, reps: 6, rir: 0 },
        { set_type: 'working', weight_kg: 75, reps: 5, rir: 0 },
        { set_type: 'working', weight_kg: 75, reps: 5, rir: 0 },
      ],
      'Cable Lateral Raise': [
        { set_type: 'working', weight_kg: 7.5, reps: 15, rir: 0, is_pr_reps: true, is_pr_e1rm: true },
        { set_type: 'working', weight_kg: 7.5, reps: 15, rir: 0 },
        { set_type: 'working', weight_kg: 7.5, reps: 15, rir: 0 },
      ],
      'Overhead Cable Triceps Extension': [
        { set_type: 'working', weight_kg: 22.5, reps: 14, rir: 1, is_pr_reps: true, is_pr_e1rm: true },
        { set_type: 'working', weight_kg: 22.5, reps: 14, rir: 1 },
        { set_type: 'working', weight_kg: 22.5, reps: 14, rir: 1 },
      ],
    },
  },
  {
    daysAgo: 3,
    routineIndex: 1,
    durationSeconds: 3390,
    notes: 'Pulldowns feeling crisp; almost ready for 67.5 kg.',
    exerciseSets: {
      'Lat Pulldown (Wide Grip)': [
        { set_type: 'warmup', weight_kg: 42.5, reps: 10, rir: 4 },
        { set_type: 'working', weight_kg: 65, reps: 11, rir: 1, is_pr_reps: true, is_pr_e1rm: true },
        { set_type: 'working', weight_kg: 65, reps: 10, rir: 1 },
        { set_type: 'working', weight_kg: 65, reps: 9, rir: 1 },
      ],
      'Chest-Supported T-Bar Row': [
        { set_type: 'working', weight_kg: 52.5, reps: 11, rir: 1, is_pr_reps: true, is_pr_e1rm: true },
        { set_type: 'working', weight_kg: 52.5, reps: 10, rir: 1 },
        { set_type: 'working', weight_kg: 52.5, reps: 10, rir: 1 },
      ],
      'Face Pulls': [
        { set_type: 'working', weight_kg: 21.25, reps: 14, rir: 1, is_pr_weight: true },
        { set_type: 'working', weight_kg: 21.25, reps: 13, rir: 1 },
      ],
      'Incline Dumbbell Curl': [
        { set_type: 'working', weight_kg: 12.5, reps: 12, rir: 0, is_pr_reps: true, is_pr_e1rm: true },
        { set_type: 'working', weight_kg: 12.5, reps: 11, rir: 0 },
        { set_type: 'working', weight_kg: 12.5, reps: 11, rir: 0 },
      ],
    },
  },
  {
    daysAgo: 1,
    routineIndex: 2,
    durationSeconds: 3720,
    notes: 'Huge leg day energy! Ready to progress RDLs soon.',
    exerciseSets: {
      'Hack Squat': [
        { set_type: 'warmup', weight_kg: 60, reps: 8, rir: 4 },
        { set_type: 'working', weight_kg: 110, reps: 10, rir: 1, is_pr_reps: true, is_pr_e1rm: true },
        { set_type: 'working', weight_kg: 110, reps: 10, rir: 1 },
        { set_type: 'working', weight_kg: 110, reps: 10, rir: 1 },
      ],
      'Romanian Deadlift (Barbell)': [
        { set_type: 'working', weight_kg: 95, reps: 10, rir: 1, is_pr_reps: true, is_pr_e1rm: true },
        { set_type: 'working', weight_kg: 95, reps: 9, rir: 1 },
        { set_type: 'working', weight_kg: 95, reps: 9, rir: 1 },
      ],
      'Seated Leg Extension': [
        { set_type: 'working', weight_kg: 57.5, reps: 15, rir: 0, is_pr_reps: true, is_pr_e1rm: true },
        { set_type: 'working', weight_kg: 57.5, reps: 14, rir: 0 },
      ],
      'Standing Calf Raise': [
        { set_type: 'working', weight_kg: 62.5, reps: 14, rir: 1, is_pr_reps: true, is_pr_e1rm: true },
        { set_type: 'working', weight_kg: 62.5, reps: 13, rir: 1 },
        { set_type: 'working', weight_kg: 62.5, reps: 13, rir: 1 },
      ],
      'Cable Rope Crunch': [
        { set_type: 'working', weight_kg: 35, reps: 15, rir: 1, is_pr_reps: true, is_pr_e1rm: true },
        { set_type: 'working', weight_kg: 35, reps: 14, rir: 1 },
        { set_type: 'working', weight_kg: 35, reps: 14, rir: 1 },
      ],
    },
  },
]

export const SAMPLE_BODYWEIGHT: Array<{ daysAgo: number; weight_kg: number; notes: string }> = [
  { daysAgo: 20, weight_kg: 76.8, notes: 'Morning weigh-in' },
  { daysAgo: 17, weight_kg: 76.5, notes: '' },
  { daysAgo: 14, weight_kg: 76.4, notes: 'Steady lean trend' },
  { daysAgo: 11, weight_kg: 76.2, notes: '' },
  { daysAgo: 8, weight_kg: 76.0, notes: 'After leg day' },
  { daysAgo: 5, weight_kg: 75.8, notes: '' },
  { daysAgo: 2, weight_kg: 75.6, notes: 'Morning weigh-in' },
  { daysAgo: 0, weight_kg: 75.5, notes: 'New 3-week low!' },
]

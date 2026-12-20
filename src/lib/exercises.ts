import type { ExerciseTemplate } from '../types/database'

export const BUILTIN_EXERCISES: ExerciseTemplate[] = [
  // Chest
  { name: 'Barbell Bench Press', muscle_group: 'Chest', equipment: 'Barbell', default_increment_kg: 2.5, notes: 'Retract scapulae, controlled touch to lower chest, drive feet.' },
  { name: 'Incline Dumbbell Press', muscle_group: 'Chest', equipment: 'Dumbbell', default_increment_kg: 2.5, notes: '30° bench angle, deep stretch at bottom, elbow path ~45°.' },
  { name: 'Incline Barbell Bench Press', muscle_group: 'Chest', equipment: 'Barbell', default_increment_kg: 2.5, notes: 'Lower to upper chest, keep wrists stacked over elbows.' },
  { name: 'Machine Chest Press', muscle_group: 'Chest', equipment: 'Machine', default_increment_kg: 2.5, notes: 'Seat height aligned with mid-chest, pause briefly at stretch.' },
  { name: 'Cable Chest Fly (Low to High)', muscle_group: 'Chest', equipment: 'Cable', default_increment_kg: 1.25, notes: 'Keep slight elbow bend, squeeze upper pecs at top.' },
  { name: 'Pec Deck Fly', muscle_group: 'Chest', equipment: 'Machine', default_increment_kg: 2.5, notes: 'Control the eccentric for 2s, avoid shoulder roll.' },
  { name: 'Weighted Dips (Chest)', muscle_group: 'Chest', equipment: 'Bodyweight', default_increment_kg: 2.5, notes: 'Slight forward torso lean, controlled depth.' },
  { name: 'Flat Dumbbell Press', muscle_group: 'Chest', equipment: 'Dumbbell', default_increment_kg: 2.5, notes: 'Full stretch below chest level, press smoothly.' },

  // Back Width
  { name: 'Weighted Pull-Ups', muscle_group: 'Back Width', equipment: 'Bodyweight', default_increment_kg: 1.25, notes: 'Full dead hang, drive elbows down toward hips.' },
  { name: 'Lat Pulldown (Wide Grip)', muscle_group: 'Back Width', equipment: 'Cable', default_increment_kg: 2.5, notes: 'Chest tall, initiate with lats, no excessive swing.' },
  { name: 'Single-Arm Cable Pulldown', muscle_group: 'Back Width', equipment: 'Cable', default_increment_kg: 1.25, notes: 'Align cable with lat fibers, full overhead stretch.' },
  { name: 'Neutral-Grip Lat Pulldown', muscle_group: 'Back Width', equipment: 'Cable', default_increment_kg: 2.5, notes: 'Pull handles to upper chest, squeeze lats.' },
  { name: 'Straight-Arm Cable Pullover', muscle_group: 'Back Width', equipment: 'Cable', default_increment_kg: 1.25, notes: 'Hinge slightly, drag bar toward thighs keeping elbows soft.' },
  { name: 'Assisted Pull-Ups', muscle_group: 'Back Width', equipment: 'Machine', default_increment_kg: 2.5, notes: 'Control descent all the way to full stretch.' },

  // Back Thickness
  { name: 'Chest-Supported T-Bar Row', muscle_group: 'Back Thickness', equipment: 'Machine', default_increment_kg: 2.5, notes: 'Let scapulae protract at bottom, squeeze hard at top.' },
  { name: 'Seated Cable Row (Neutral)', muscle_group: 'Back Thickness', equipment: 'Cable', default_increment_kg: 2.5, notes: 'Keep torso steady, pause 1s at sternum.' },
  { name: 'Barbell Bent-Over Row', muscle_group: 'Back Thickness', equipment: 'Barbell', default_increment_kg: 2.5, notes: '45° torso angle, brace core, pull to lower ribcage.' },
  { name: 'Single-Arm Dumbbell Row', muscle_group: 'Back Thickness', equipment: 'Dumbbell', default_increment_kg: 2.5, notes: 'Brace free hand on bench, drive elbow to hip pocket.' },
  { name: 'Machine High Row', muscle_group: 'Back Thickness', equipment: 'Machine', default_increment_kg: 2.5, notes: 'Flare elbows slightly to bias upper back & rhomboids.' },
  { name: 'Face Pulls', muscle_group: 'Back Thickness', equipment: 'Cable', default_increment_kg: 1.25, notes: 'Lead with thumbs back, pause at external rotation.' },

  // Shoulders
  { name: 'Seated Dumbbell Shoulder Press', muscle_group: 'Shoulders', equipment: 'Dumbbell', default_increment_kg: 2.5, notes: 'Bench at ~75°, elbows slightly forward in scapular plane.' },
  { name: 'Overhead Barbell Press', muscle_group: 'Shoulders', equipment: 'Barbell', default_increment_kg: 2.5, notes: 'Squeeze glutes & brace core, press straight overhead.' },
  { name: 'Cable Lateral Raise', muscle_group: 'Shoulders', equipment: 'Cable', default_increment_kg: 1.25, notes: 'Cable set to wrist height, sweep outward slowly.' },
  { name: 'Dumbbell Lateral Raise', muscle_group: 'Shoulders', equipment: 'Dumbbell', default_increment_kg: 1.25, notes: 'Slight forward lean, raise in scapular plane, zero heave.' },
  { name: 'Rear Delt Cable Fly', muscle_group: 'Shoulders', equipment: 'Cable', default_increment_kg: 1.25, notes: 'Sweep out wide without pinching shoulder blades too early.' },
  { name: 'Reverse Pec Deck', muscle_group: 'Shoulders', equipment: 'Machine', default_increment_kg: 2.5, notes: 'Think about pushing walls away with the backs of hands.' },
  { name: 'Machine Shoulder Press', muscle_group: 'Shoulders', equipment: 'Machine', default_increment_kg: 2.5, notes: 'Control down to ear level before pressing smoothly.' },

  // Biceps
  { name: 'Incline Dumbbell Curl', muscle_group: 'Biceps', equipment: 'Dumbbell', default_increment_kg: 1.25, notes: '45° bench, elbows pinned behind torso for deep stretch.' },
  { name: 'EZ-Bar Preacher Curl', muscle_group: 'Biceps', equipment: 'Barbell', default_increment_kg: 1.25, notes: 'Full extension without snapping elbows, smooth squeeze.' },
  { name: 'Bayesian Cable Curl', muscle_group: 'Biceps', equipment: 'Cable', default_increment_kg: 1.25, notes: 'Step forward of pulley to keep tension in lengthened range.' },
  { name: 'Dumbbell Hammer Curl', muscle_group: 'Biceps', equipment: 'Dumbbell', default_increment_kg: 1.25, notes: 'Neutral wrist, avoid rocking torso.' },
  { name: 'Standing Barbell Curl', muscle_group: 'Biceps', equipment: 'Barbell', default_increment_kg: 1.25, notes: 'Pin elbows to ribs, 2s lowering phase.' },

  // Triceps
  { name: 'Overhead Cable Triceps Extension', muscle_group: 'Triceps', equipment: 'Cable', default_increment_kg: 1.25, notes: 'Keep elbows tucked, full stretch behind head.' },
  { name: 'Cable Rope Pushdown', muscle_group: 'Triceps', equipment: 'Cable', default_increment_kg: 1.25, notes: 'Lock elbows at sides, spread rope at full extension.' },
  { name: 'EZ-Bar Skull Crusher', muscle_group: 'Triceps', equipment: 'Barbell', default_increment_kg: 1.25, notes: 'Lower slightly behind forehead for long-head stretch.' },
  { name: 'JM Press / Close-Grip Bench', muscle_group: 'Triceps', equipment: 'Barbell', default_increment_kg: 2.5, notes: 'Hands shoulder-width, keep elbows tracked in.' },
  { name: 'Single-Arm Cable Pushdown', muscle_group: 'Triceps', equipment: 'Cable', default_increment_kg: 1.25, notes: 'Drive arm straight down aligned with humerus.' },

  // Quads
  { name: 'Barbell Back Squat', muscle_group: 'Quads', equipment: 'Barbell', default_increment_kg: 5, notes: 'Full brace, sit between hips, knees track over toes.' },
  { name: 'Hack Squat', muscle_group: 'Quads', equipment: 'Machine', default_increment_kg: 5, notes: 'Low foot placement for max knee flexion, keep hips pinned.' },
  { name: '45° Leg Press', muscle_group: 'Quads', equipment: 'Machine', default_increment_kg: 5, notes: 'Full controlled depth without tailbone tucking off pad.' },
  { name: 'Seated Leg Extension', muscle_group: 'Quads', equipment: 'Machine', default_increment_kg: 2.5, notes: 'Align knee with pivot, 1s squeeze at top, 2s eccentric.' },
  { name: 'Bulgarian Split Squat', muscle_group: 'Quads', equipment: 'Dumbbell', default_increment_kg: 2.5, notes: 'Upright torso for quad bias, steady front foot pressure.' },
  { name: 'Pendulum Squat', muscle_group: 'Quads', equipment: 'Machine', default_increment_kg: 2.5, notes: 'Control the bottom stretch before driving up smoothly.' },

  // Hamstrings
  { name: 'Romanian Deadlift (Barbell)', muscle_group: 'Hamstrings', equipment: 'Barbell', default_increment_kg: 5, notes: 'Push hips straight back, keep bar close to legs, soft knees.' },
  { name: 'Dumbbell Romanian Deadlift', muscle_group: 'Hamstrings', equipment: 'Dumbbell', default_increment_kg: 2.5, notes: 'Stop when hips stop traveling back; stretch hamstrings.' },
  { name: 'Seated Leg Curl', muscle_group: 'Hamstrings', equipment: 'Machine', default_increment_kg: 2.5, notes: 'Lock thigh pad down tightly, full stretch at extension.' },
  { name: 'Lying Leg Curl', muscle_group: 'Hamstrings', equipment: 'Machine', default_increment_kg: 2.5, notes: 'Keep hips pressed into pad throughout the curl.' },
  { name: 'Hip Thrust (Barbell)', muscle_group: 'Hamstrings', equipment: 'Barbell', default_increment_kg: 5, notes: 'Chin tucked, pause 1s at full hip extension.' },
  { name: 'Good Mornings (Smith/Barbell)', muscle_group: 'Hamstrings', equipment: 'Barbell', default_increment_kg: 2.5, notes: 'Neutral spine, slow hinge to deep hamstring tension.' },

  // Calves
  { name: 'Standing Calf Raise', muscle_group: 'Calves', equipment: 'Machine', default_increment_kg: 2.5, notes: '2s pause in deep bottom stretch, drive through big toe.' },
  { name: 'Seated Calf Raise', muscle_group: 'Calves', equipment: 'Machine', default_increment_kg: 2.5, notes: 'Full range of motion, eliminate bounce at bottom.' },
  { name: 'Leg Press Calf Raise', muscle_group: 'Calves', equipment: 'Machine', default_increment_kg: 5, notes: 'Straight knees, slow controlled stretch and peak.' },

  // Abs
  { name: 'Cable Rope Crunch', muscle_group: 'Abs', equipment: 'Cable', default_increment_kg: 2.5, notes: 'Round spine bringing ribs to pelvis, hips stay locked.' },
  { name: 'Hanging Leg Raise', muscle_group: 'Abs', equipment: 'Bodyweight', default_increment_kg: 1.25, notes: 'Posterior pelvic tilt at top, avoid swinging.' },
  { name: 'Decline Weighted Crunch', muscle_group: 'Abs', equipment: 'Bodyweight', default_increment_kg: 2.5, notes: 'Hold plate high, exhale and curl vertebrae slowly.' },
  { name: 'Ab Wheel Rollout', muscle_group: 'Abs', equipment: 'Bodyweight', default_increment_kg: 1.25, notes: 'Keep glutes tight and lower back flat throughout.' },
]

export function mergeExercises(custom: ExerciseTemplate[]): ExerciseTemplate[] {
  const seen = new Set<string>()
  const merged: ExerciseTemplate[] = []

  for (const item of [...custom, ...BUILTIN_EXERCISES]) {
    const key = item.name.trim().toLowerCase()
    if (!seen.has(key)) {
      seen.add(key)
      merged.push(item)
    }
  }
  return merged.sort((a, b) => a.name.localeCompare(b.name))
}

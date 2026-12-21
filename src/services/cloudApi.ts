import { getLocalDateKey } from '../lib/dateUtils'
import { SAMPLE_BODYWEIGHT, SAMPLE_ROUTINES, SAMPLE_SESSIONS } from '../lib/seedData'
import { supabase } from '../lib/supabase'
import type {
  ActiveWorkoutDraft,
  BodyMetric,
  BodyweightLog,
  CustomExercise,
  CustomFood,
  DietLog,
  ExerciseLog,
  MealType,
  MuscleGroup,
  Profile,
  RecoveryLog,
  Routine,
  RoutineExercise,
  SetLog,
  SleepLog,
  WorkoutSession,
} from '../types/database'

function requireClient() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.')
  }
  return supabase
}

/* =====================================================================
 * PROFILE
 * ===================================================================== */
export async function fetchOrCreateProfile(userId: string, email: string | null): Promise<Profile> {
  const client = requireClient()
  const { data, error } = await client
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle()

  if (error) throw error
  if (data) return data as Profile

  const defaultName = email ? email.split('@')[0] : 'Athlete'
  const { data: created, error: insertError } = await client
    .from('profiles')
    .upsert({
      id: userId,
      email,
      display_name: defaultName,
      unit_pref: 'kg',
      default_rest_seconds: 120,
      rest_sound_enabled: true,
      rest_vibrate_enabled: true,
    })
    .select('*')
    .single()

  if (insertError) throw insertError
  return created as Profile
}

export async function updateProfile(
  userId: string,
  patch: Partial<
    Pick<
      Profile,
      | 'display_name'
      | 'unit_pref'
      | 'default_rest_seconds'
      | 'rest_sound_enabled'
      | 'rest_vibrate_enabled'
      | 'split_start_date'
      | 'training_block_name'
      | 'height_cm'
      | 'daily_calories_target'
      | 'daily_protein_target_g'
      | 'daily_carbs_target_g'
      | 'daily_fats_target_g'
    >
  >
): Promise<Profile> {
  const client = requireClient()
  const { data, error } = await client
    .from('profiles')
    .update(patch)
    .eq('id', userId)
    .select('*')
    .single()
  if (error) throw error
  return data as Profile
}

/* =====================================================================
 * CUSTOM EXERCISES
 * ===================================================================== */
export async function fetchCustomExercises(userId: string): Promise<CustomExercise[]> {
  const client = requireClient()
  const { data, error } = await client
    .from('custom_exercises')
    .select('*')
    .eq('user_id', userId)
    .order('name', { ascending: true })
  if (error) throw error
  return (data ?? []) as CustomExercise[]
}

export async function createCustomExercise(
  userId: string,
  input: {
    name: string
    muscle_group: MuscleGroup
    equipment: string
    default_increment_kg: number
    notes?: string
  }
): Promise<CustomExercise> {
  const client = requireClient()
  const { data, error } = await client
    .from('custom_exercises')
    .insert({
      user_id: userId,
      name: input.name.trim(),
      muscle_group: input.muscle_group,
      equipment: input.equipment,
      default_increment_kg: input.default_increment_kg,
      notes: input.notes?.trim() || null,
    })
    .select('*')
    .single()
  if (error) throw error
  return data as CustomExercise
}

export async function deleteCustomExercise(userId: string, id: string): Promise<void> {
  const client = requireClient()
  const { error } = await client
    .from('custom_exercises')
    .delete()
    .eq('id', id)
    .eq('user_id', userId)
  if (error) throw error
}

/* =====================================================================
 * ROUTINES & ROUTINE EXERCISES
 * ===================================================================== */
export async function fetchRoutines(userId: string): Promise<Routine[]> {
  const client = requireClient()
  const [{ data: routinesData, error: rErr }, { data: exData, error: eErr }] = await Promise.all([
    client
      .from('routines')
      .select('*')
      .eq('user_id', userId)
      .order('day_order', { ascending: true })
      .order('created_at', { ascending: true }),
    client
      .from('routine_exercises')
      .select('*')
      .eq('user_id', userId)
      .order('position', { ascending: true }),
  ])

  if (rErr) throw rErr
  if (eErr) throw eErr

  const byRoutine = new Map<string, RoutineExercise[]>()
  for (const ex of (exData ?? []) as RoutineExercise[]) {
    const list = byRoutine.get(ex.routine_id) ?? []
    list.push(ex)
    byRoutine.set(ex.routine_id, list)
  }

  return ((routinesData ?? []) as Routine[]).map((r) => ({
    ...r,
    exercises: (byRoutine.get(r.id) ?? []).sort((a, b) => a.position - b.position),
  }))
}

export interface SaveRoutineExerciseInput {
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
}

export async function saveRoutine(
  userId: string,
  input: {
    id?: string
    name: string
    split_name: string
    day_order: number
    is_rest_day: boolean
    notes: string | null
    exercises: SaveRoutineExerciseInput[]
  }
): Promise<Routine> {
  const client = requireClient()
  let routineId = input.id

  if (routineId) {
    const { error: uErr } = await client
      .from('routines')
      .update({
        name: input.name.trim(),
        split_name: input.split_name.trim() || 'Custom Split',
        day_order: input.day_order,
        is_rest_day: input.is_rest_day,
        notes: input.notes?.trim() || null,
      })
      .eq('id', routineId)
      .eq('user_id', userId)
    if (uErr) throw uErr

    // Replace routine exercises cleanly
    const { error: delErr } = await client
      .from('routine_exercises')
      .delete()
      .eq('routine_id', routineId)
      .eq('user_id', userId)
    if (delErr) throw delErr
  } else {
    const { data: created, error: cErr } = await client
      .from('routines')
      .insert({
        user_id: userId,
        name: input.name.trim(),
        split_name: input.split_name.trim() || 'Custom Split',
        day_order: input.day_order,
        is_rest_day: input.is_rest_day,
        notes: input.notes?.trim() || null,
        is_sample: false,
      })
      .select('*')
      .single()
    if (cErr) throw cErr
    routineId = created.id as string
  }

  if (!input.is_rest_day && input.exercises.length > 0) {
    const rows = input.exercises.map((ex, idx) => ({
      user_id: userId,
      routine_id: routineId,
      exercise_name: ex.exercise_name,
      muscle_group: ex.muscle_group,
      target_sets: ex.target_sets,
      target_rep_min: ex.target_rep_min,
      target_rep_max: ex.target_rep_max,
      target_rir: ex.target_rir,
      is_to_failure: ex.is_to_failure,
      weight_increment_kg: ex.weight_increment_kg,
      default_rest_seconds: ex.default_rest_seconds,
      form_notes: ex.form_notes?.trim() || null,
      position: idx,
    }))
    const { error: exErr } = await client.from('routine_exercises').insert(rows)
    if (exErr) throw exErr
  }

  const routines = await fetchRoutines(userId)
  const saved = routines.find((r) => r.id === routineId)
  if (!saved) throw new Error('Saved routine could not be reloaded.')
  return saved
}

export async function reorderRoutines(userId: string, orderedIds: string[]): Promise<void> {
  const client = requireClient()
  await Promise.all(
    orderedIds.map((id, idx) =>
      client.from('routines').update({ day_order: idx }).eq('id', id).eq('user_id', userId)
    )
  )
}

export async function duplicateRoutine(userId: string, source: Routine, nextOrder: number): Promise<Routine> {
  return saveRoutine(userId, {
    name: `${source.name} (Copy)`,
    split_name: source.split_name,
    day_order: nextOrder,
    is_rest_day: source.is_rest_day,
    notes: source.notes,
    exercises: (source.exercises ?? []).map((ex, idx) => ({
      exercise_name: ex.exercise_name,
      muscle_group: ex.muscle_group,
      target_sets: ex.target_sets,
      target_rep_min: ex.target_rep_min,
      target_rep_max: ex.target_rep_max,
      target_rir: ex.target_rir,
      is_to_failure: ex.is_to_failure,
      weight_increment_kg: ex.weight_increment_kg,
      default_rest_seconds: ex.default_rest_seconds,
      form_notes: ex.form_notes,
      position: idx,
    })),
  })
}

export async function deleteRoutine(userId: string, routineId: string): Promise<void> {
  const client = requireClient()
  const { error } = await client
    .from('routines')
    .delete()
    .eq('id', routineId)
    .eq('user_id', userId)
  if (error) throw error
}

/* =====================================================================
 * WORKOUT SESSIONS, EXERCISE LOGS, SET LOGS
 * ===================================================================== */
export async function fetchWorkoutSessions(userId: string): Promise<WorkoutSession[]> {
  const client = requireClient()
  const [
    { data: sessionsData, error: sErr },
    { data: exLogsData, error: eErr },
    { data: setLogsData, error: stErr },
  ] = await Promise.all([
    client
      .from('workout_sessions')
      .select('*')
      .eq('user_id', userId)
      .order('started_at', { ascending: false }),
    client
      .from('exercise_logs')
      .select('*')
      .eq('user_id', userId)
      .order('position', { ascending: true }),
    client
      .from('set_logs')
      .select('*')
      .eq('user_id', userId)
      .order('set_number', { ascending: true }),
  ])

  if (sErr) throw sErr
  if (eErr) throw eErr
  if (stErr) throw stErr

  const setsByExLog = new Map<string, SetLog[]>()
  for (const s of (setLogsData ?? []) as SetLog[]) {
    const list = setsByExLog.get(s.exercise_log_id) ?? []
    list.push({
      ...s,
      weight_kg: Number(s.weight_kg),
      rir: s.rir === null ? null : Number(s.rir),
    })
    setsByExLog.set(s.exercise_log_id, list)
  }

  const exBySession = new Map<string, ExerciseLog[]>()
  for (const ex of (exLogsData ?? []) as ExerciseLog[]) {
    const list = exBySession.get(ex.session_id) ?? []
    list.push({
      ...ex,
      weight_increment_kg: Number(ex.weight_increment_kg),
      sets: (setsByExLog.get(ex.id) ?? []).sort((a, b) => a.set_number - b.set_number),
    })
    exBySession.set(ex.session_id, list)
  }

  return ((sessionsData ?? []) as WorkoutSession[]).map((s) => ({
    ...s,
    total_volume_kg: Number(s.total_volume_kg),
    exercises: (exBySession.get(s.id) ?? []).sort((a, b) => a.position - b.position),
  }))
}

export async function saveCompletedWorkoutDraft(
  userId: string,
  draft: ActiveWorkoutDraft
): Promise<WorkoutSession> {
  const client = requireClient()
  const endedAt = new Date().toISOString()
  const durationSeconds = Math.max(
    1,
    Math.floor((new Date(endedAt).getTime() - new Date(draft.started_at).getTime()) / 1000)
  )

  let totalVolumeKg = 0
  let completedSets = 0
  let prCount = 0

  for (const ex of draft.exercises) {
    for (const s of ex.sets) {
      if (!s.completed) continue
      completedSets += 1
      if (s.set_type !== 'warmup') {
        totalVolumeKg += s.weight_kg * s.reps
      }
      if (s.is_pr_weight || s.is_pr_reps || s.is_pr_e1rm) {
        prCount += 1
      }
    }
  }

  const { data: sessionRow, error: sErr } = await client
    .from('workout_sessions')
    .insert({
      user_id: userId,
      routine_id: draft.routine_id,
      routine_name: draft.routine_name,
      started_at: draft.started_at,
      ended_at: endedAt,
      duration_seconds: durationSeconds,
      total_volume_kg: Math.round(totalVolumeKg * 100) / 100,
      completed_sets: completedSets,
      pr_count: prCount,
      notes: draft.notes.trim() || null,
      is_sample: false,
      training_block_name: draft.training_block_name ?? null,
      training_week: draft.training_week ?? null,
      block_start_date: draft.block_start_date ?? null,
    })
    .select('*')
    .single()

  if (sErr) throw sErr
  const sessionId = sessionRow.id as string

  const activeExercises = draft.exercises.filter((ex) => ex.sets.some((s) => s.completed))
  for (let i = 0; i < activeExercises.length; i += 1) {
    const ex = activeExercises[i]
    const { data: exRow, error: exErr } = await client
      .from('exercise_logs')
      .insert({
        user_id: userId,
        session_id: sessionId,
        exercise_name: ex.exercise_name,
        muscle_group: ex.muscle_group,
        position: i,
        target_rep_min: ex.target_rep_min,
        target_rep_max: ex.target_rep_max,
        target_rir: ex.target_rir,
        is_to_failure: ex.is_to_failure,
        weight_increment_kg: ex.weight_increment_kg,
        default_rest_seconds: ex.default_rest_seconds,
        form_notes: ex.form_notes,
      })
      .select('id')
      .single()

    if (exErr) throw exErr
    const exLogId = exRow.id as string

    const completedRows = ex.sets
      .filter((s) => s.completed)
      .map((s, idx) => ({
        user_id: userId,
        exercise_log_id: exLogId,
        set_number: idx + 1,
        set_type: s.set_type,
        weight_kg: s.weight_kg,
        reps: s.reps,
        rir: s.rir,
        completed: true,
        is_pr_weight: s.is_pr_weight,
        is_pr_reps: s.is_pr_reps,
        is_pr_e1rm: s.is_pr_e1rm,
        completed_at: s.completed_at ?? endedAt,
      }))

    if (completedRows.length > 0) {
      const { error: setErr } = await client.from('set_logs').insert(completedRows)
      if (setErr) throw setErr
    }
  }

  return sessionRow as WorkoutSession
}

export async function updateSessionNotesAndSets(
  userId: string,
  session: WorkoutSession,
  notes: string,
  editedSets: Record<string, { weight_kg: number; reps: number; rir: number | null }>
): Promise<void> {
  const client = requireClient()

  let totalVolumeKg = 0
  const updates: Array<Promise<unknown>> = []

  for (const ex of session.exercises ?? []) {
    for (const s of ex.sets ?? []) {
      const edited = editedSets[s.id]
      const w = edited ? edited.weight_kg : s.weight_kg
      const r = edited ? edited.reps : s.reps
      const rir = edited ? edited.rir : s.rir
      if (s.completed && s.set_type !== 'warmup') {
        totalVolumeKg += w * r
      }
      if (edited) {
        updates.push(
          Promise.resolve(
            client
              .from('set_logs')
              .update({ weight_kg: w, reps: r, rir })
              .eq('id', s.id)
              .eq('user_id', userId)
          )
        )
      }
    }
  }

  updates.push(
    Promise.resolve(
      client
        .from('workout_sessions')
        .update({
          notes: notes.trim() || null,
          total_volume_kg: Math.round(totalVolumeKg * 100) / 100,
        })
        .eq('id', session.id)
        .eq('user_id', userId)
    )
  )

  await Promise.all(updates)
}

export async function updateSingleSetLog(
  userId: string,
  setId: string,
  sessionId: string,
  patch: { weight_kg: number; reps: number; rir?: number | null },
  newSessionVolumeKg: number
): Promise<void> {
  const client = requireClient()
  const [{ error: setErr }, { error: sessErr }] = await Promise.all([
    client
      .from('set_logs')
      .update({
        weight_kg: patch.weight_kg,
        reps: patch.reps,
        ...(patch.rir !== undefined ? { rir: patch.rir } : {}),
      })
      .eq('id', setId)
      .eq('user_id', userId),
    client
      .from('workout_sessions')
      .update({
        total_volume_kg: Math.round(newSessionVolumeKg * 100) / 100,
      })
      .eq('id', sessionId)
      .eq('user_id', userId),
  ])
  if (setErr) throw setErr
  if (sessErr) throw sessErr
}

export async function deleteWorkoutSession(userId: string, sessionId: string): Promise<void> {
  const client = requireClient()
  const { error } = await client
    .from('workout_sessions')
    .delete()
    .eq('id', sessionId)
    .eq('user_id', userId)
  if (error) throw error
}

/* =====================================================================
 * BODYWEIGHT LOGS
 * ===================================================================== */
export async function fetchBodyweightLogs(userId: string): Promise<BodyweightLog[]> {
  const client = requireClient()
  const { data, error } = await client
    .from('bodyweight_logs')
    .select('*')
    .eq('user_id', userId)
    .order('logged_date', { ascending: false })
  if (error) throw error
  return ((data ?? []) as BodyweightLog[]).map((row) => ({
    ...row,
    weight_kg: Number(row.weight_kg),
  }))
}

export async function upsertBodyweightLog(
  userId: string,
  input: { logged_date: string; weight_kg: number; notes?: string }
): Promise<BodyweightLog> {
  const client = requireClient()
  const { data, error } = await client
    .from('bodyweight_logs')
    .upsert(
      {
        user_id: userId,
        logged_date: input.logged_date,
        weight_kg: input.weight_kg,
        notes: input.notes?.trim() || null,
        is_sample: false,
      },
      { onConflict: 'user_id,logged_date' }
    )
    .select('*')
    .single()
  if (error) throw error
  return { ...(data as BodyweightLog), weight_kg: Number(data.weight_kg) }
}

export async function deleteBodyweightLog(userId: string, id: string): Promise<void> {
  const client = requireClient()
  const { error } = await client
    .from('bodyweight_logs')
    .delete()
    .eq('id', id)
    .eq('user_id', userId)
  if (error) throw error
}

/* =====================================================================
 * SEED & CLEAR 3 WEEKS OF SAMPLE DATA
 * ===================================================================== */
export async function seedSampleData(userId: string): Promise<void> {
  const client = requireClient()
  // Clear existing sample records first so repeated clicks stay clean & idempotent
  await clearSampleData(userId)

  const createdRoutineIds: string[] = []

  // 1. Insert sample routines + exercises
  for (const spec of SAMPLE_ROUTINES) {
    const { data: rRow, error: rErr } = await client
      .from('routines')
      .insert({
        user_id: userId,
        name: spec.name,
        split_name: spec.split_name,
        day_order: spec.day_order,
        is_rest_day: spec.is_rest_day,
        notes: spec.notes,
        is_sample: true,
      })
      .select('id')
      .single()

    if (rErr) throw rErr
    createdRoutineIds.push(rRow.id as string)

    if (spec.exercises.length > 0) {
      const { error: exErr } = await client.from('routine_exercises').insert(
        spec.exercises.map((ex, idx) => ({
          user_id: userId,
          routine_id: rRow.id,
          exercise_name: ex.exercise_name,
          muscle_group: ex.muscle_group,
          target_sets: ex.target_sets,
          target_rep_min: ex.target_rep_min,
          target_rep_max: ex.target_rep_max,
          target_rir: ex.target_rir,
          is_to_failure: ex.is_to_failure,
          weight_increment_kg: ex.weight_increment_kg,
          default_rest_seconds: ex.default_rest_seconds,
          form_notes: ex.form_notes,
          position: idx,
        }))
      )
      if (exErr) throw exErr
    }
  }

  // 2. Insert 3 weeks of Push/Pull/Legs sessions
  const now = Date.now()
  for (const sess of SAMPLE_SESSIONS) {
    const routineSpec = SAMPLE_ROUTINES[sess.routineIndex]
    const routineId = createdRoutineIds[sess.routineIndex]
    const startedAtDate = new Date(now - sess.daysAgo * 86400 * 1000)
    startedAtDate.setHours(18, 0, 0, 0)
    const endedAtDate = new Date(startedAtDate.getTime() + sess.durationSeconds * 1000)

    let totalVolume = 0
    let completedSets = 0
    let prCount = 0

    for (const sets of Object.values(sess.exerciseSets)) {
      for (const s of sets) {
        completedSets += 1
        if (s.set_type !== 'warmup') totalVolume += s.weight_kg * s.reps
        if (s.is_pr_weight || s.is_pr_reps || s.is_pr_e1rm) prCount += 1
      }
    }

    const { data: sRow, error: sErr } = await client
      .from('workout_sessions')
      .insert({
        user_id: userId,
        routine_id: routineId,
        routine_name: routineSpec.name,
        started_at: startedAtDate.toISOString(),
        ended_at: endedAtDate.toISOString(),
        duration_seconds: sess.durationSeconds,
        total_volume_kg: Math.round(totalVolume * 100) / 100,
        completed_sets: completedSets,
        pr_count: prCount,
        notes: sess.notes,
        is_sample: true,
      })
      .select('id')
      .single()

    if (sErr) throw sErr

    for (let i = 0; i < routineSpec.exercises.length; i += 1) {
      const exSpec = routineSpec.exercises[i]
      const sets = sess.exerciseSets[exSpec.exercise_name]
      if (!sets || sets.length === 0) continue

      const { data: exLog, error: elErr } = await client
        .from('exercise_logs')
        .insert({
          user_id: userId,
          session_id: sRow.id,
          exercise_name: exSpec.exercise_name,
          muscle_group: exSpec.muscle_group,
          position: i,
          target_rep_min: exSpec.target_rep_min,
          target_rep_max: exSpec.target_rep_max,
          target_rir: exSpec.target_rir,
          is_to_failure: exSpec.is_to_failure,
          weight_increment_kg: exSpec.weight_increment_kg,
          default_rest_seconds: exSpec.default_rest_seconds,
          form_notes: exSpec.form_notes,
        })
        .select('id')
        .single()

      if (elErr) throw elErr

      const { error: setErr } = await client.from('set_logs').insert(
        sets.map((s, idx) => ({
          user_id: userId,
          exercise_log_id: exLog.id,
          set_number: idx + 1,
          set_type: s.set_type,
          weight_kg: s.weight_kg,
          reps: s.reps,
          rir: s.rir,
          completed: true,
          is_pr_weight: Boolean(s.is_pr_weight),
          is_pr_reps: Boolean(s.is_pr_reps),
          is_pr_e1rm: Boolean(s.is_pr_e1rm),
          completed_at: endedAtDate.toISOString(),
        }))
      )
      if (setErr) throw setErr
    }
  }

  // 3. Upsert sample bodyweight logs
  const bwRows = SAMPLE_BODYWEIGHT.map((b) => {
    const d = new Date(now - b.daysAgo * 86400 * 1000)
    const dateKey = getLocalDateKey(d)
    return {
      user_id: userId,
      logged_date: dateKey,
      weight_kg: b.weight_kg,
      notes: b.notes || null,
      is_sample: true,
    }
  })

  const { error: bwErr } = await client
    .from('bodyweight_logs')
    .upsert(bwRows, { onConflict: 'user_id,logged_date' })
  if (bwErr) throw bwErr
}

/* =====================================================================
 * RECOVERY BIODATA LOGS (optional pre-session check-ins)
 * ===================================================================== */
export async function fetchRecoveryLogs(userId: string): Promise<RecoveryLog[]> {
  const client = requireClient()
  const { data, error } = await client
    .from('recovery_logs')
    .select('*')
    .eq('user_id', userId)
    .order('logged_date', { ascending: false })
  if (error) throw error
  return ((data ?? []) as RecoveryLog[]).map((row) => ({
    ...row,
    sleep_hours: row.sleep_hours === null ? null : Number(row.sleep_hours),
    sleep_quality: row.sleep_quality === null ? null : Number(row.sleep_quality),
    energy_level: row.energy_level === null ? null : Number(row.energy_level),
    soreness_level: row.soreness_level === null ? null : Number(row.soreness_level),
    bodyweight_kg: row.bodyweight_kg === null ? null : Number(row.bodyweight_kg),
  }))
}

export async function upsertRecoveryLog(
  userId: string,
  input: {
    logged_date: string
    session_id?: string | null
    sleep_hours: number | null
    sleep_quality: number | null
    energy_level: number | null
    soreness_level: number | null
    bodyweight_kg: number | null
    notes?: string | null
  }
): Promise<RecoveryLog> {
  const client = requireClient()
  const { data, error } = await client
    .from('recovery_logs')
    .upsert(
      {
        user_id: userId,
        logged_date: input.logged_date,
        session_id: input.session_id ?? null,
        sleep_hours: input.sleep_hours,
        sleep_quality: input.sleep_quality,
        energy_level: input.energy_level,
        soreness_level: input.soreness_level,
        bodyweight_kg: input.bodyweight_kg,
        notes: input.notes?.trim() || null,
        is_sample: false,
      },
      { onConflict: 'user_id,logged_date' }
    )
    .select('*')
    .single()
  if (error) throw error
  const row = data as RecoveryLog
  return {
    ...row,
    sleep_hours: row.sleep_hours === null ? null : Number(row.sleep_hours),
    sleep_quality: row.sleep_quality === null ? null : Number(row.sleep_quality),
    energy_level: row.energy_level === null ? null : Number(row.energy_level),
    soreness_level: row.soreness_level === null ? null : Number(row.soreness_level),
    bodyweight_kg: row.bodyweight_kg === null ? null : Number(row.bodyweight_kg),
  }
}

export async function deleteRecoveryLog(userId: string, id: string): Promise<void> {
  const client = requireClient()
  const { error } = await client
    .from('recovery_logs')
    .delete()
    .eq('id', id)
    .eq('user_id', userId)
  if (error) throw error
}

export async function clearSampleData(userId: string): Promise<void> {
  const client = requireClient()
  await Promise.all([
    client.from('workout_sessions').delete().eq('user_id', userId).eq('is_sample', true),
    client.from('routines').delete().eq('user_id', userId).eq('is_sample', true),
    client.from('bodyweight_logs').delete().eq('user_id', userId).eq('is_sample', true),
    client.from('recovery_logs').delete().eq('user_id', userId).eq('is_sample', true),
  ])
}

/* =====================================================================
 * CUSTOM FOODS
 * ===================================================================== */
function mapCustomFood(row: Record<string, unknown>): CustomFood {
  return {
    ...(row as unknown as CustomFood),
    serving_grams: row.serving_grams === null ? null : Number(row.serving_grams),
    calories: Number(row.calories),
    protein_g: Number(row.protein_g),
    carbs_g: Number(row.carbs_g),
    fats_g: Number(row.fats_g),
  }
}

export async function fetchCustomFoods(userId: string): Promise<CustomFood[]> {
  const client = requireClient()
  const { data, error } = await client
    .from('custom_foods')
    .select('*')
    .eq('user_id', userId)
    .order('name', { ascending: true })
  if (error) throw error
  return (data ?? []).map((r) => mapCustomFood(r as Record<string, unknown>))
}

export async function createCustomFood(
  userId: string,
  input: {
    name: string
    category?: string
    serving_label: string
    serving_grams?: number | null
    calories: number
    protein_g: number
    carbs_g: number
    fats_g: number
  }
): Promise<CustomFood> {
  const client = requireClient()
  const { data, error } = await client
    .from('custom_foods')
    .insert({
      user_id: userId,
      name: input.name.trim(),
      category: input.category?.trim() || 'Custom',
      serving_label: input.serving_label.trim() || '1 serving',
      serving_grams: input.serving_grams ?? null,
      calories: input.calories,
      protein_g: input.protein_g,
      carbs_g: input.carbs_g,
      fats_g: input.fats_g,
    })
    .select('*')
    .single()
  if (error) throw error
  return mapCustomFood(data as Record<string, unknown>)
}

export async function deleteCustomFood(userId: string, id: string): Promise<void> {
  const client = requireClient()
  const { error } = await client
    .from('custom_foods')
    .delete()
    .eq('id', id)
    .eq('user_id', userId)
  if (error) throw error
}

/* =====================================================================
 * DIET LOGS (date-bound meal entries)
 * ===================================================================== */
function mapDietLog(row: Record<string, unknown>): DietLog {
  return {
    ...(row as unknown as DietLog),
    quantity: Number(row.quantity),
    calories: Number(row.calories),
    protein_g: Number(row.protein_g),
    carbs_g: Number(row.carbs_g),
    fats_g: Number(row.fats_g),
    base_calories: Number(row.base_calories),
    base_protein_g: Number(row.base_protein_g),
    base_carbs_g: Number(row.base_carbs_g),
    base_fats_g: Number(row.base_fats_g),
  }
}

export async function fetchDietLogs(userId: string): Promise<DietLog[]> {
  const client = requireClient()
  const { data, error } = await client
    .from('diet_logs')
    .select('*')
    .eq('user_id', userId)
    .order('log_date', { ascending: false })
    .order('created_at', { ascending: true })
  if (error) throw error
  return (data ?? []).map((r) => mapDietLog(r as Record<string, unknown>))
}

export async function createDietLog(
  userId: string,
  input: {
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
    notes?: string | null
  }
): Promise<DietLog> {
  const client = requireClient()
  const { data, error } = await client
    .from('diet_logs')
    .insert({
      user_id: userId,
      log_date: input.log_date,
      meal_type: input.meal_type,
      food_name: input.food_name.trim(),
      serving_label: input.serving_label,
      quantity: input.quantity,
      calories: input.calories,
      protein_g: input.protein_g,
      carbs_g: input.carbs_g,
      fats_g: input.fats_g,
      base_calories: input.base_calories,
      base_protein_g: input.base_protein_g,
      base_carbs_g: input.base_carbs_g,
      base_fats_g: input.base_fats_g,
      notes: input.notes?.trim() || null,
    })
    .select('*')
    .single()
  if (error) throw error
  return mapDietLog(data as Record<string, unknown>)
}

export async function updateDietLog(
  userId: string,
  id: string,
  patch: {
    meal_type?: MealType
    quantity: number
    calories: number
    protein_g: number
    carbs_g: number
    fats_g: number
  }
): Promise<DietLog> {
  const client = requireClient()
  const { data, error } = await client
    .from('diet_logs')
    .update(patch)
    .eq('id', id)
    .eq('user_id', userId)
    .select('*')
    .single()
  if (error) throw error
  return mapDietLog(data as Record<string, unknown>)
}

export async function deleteDietLog(userId: string, id: string): Promise<void> {
  const client = requireClient()
  const { error } = await client
    .from('diet_logs')
    .delete()
    .eq('id', id)
    .eq('user_id', userId)
  if (error) throw error
}

/* =====================================================================
 * SLEEP LOGS (date-bound sleep & recovery)
 * ===================================================================== */
function mapSleepLog(row: Record<string, unknown>): SleepLog {
  return {
    ...(row as unknown as SleepLog),
    sleep_hours: row.sleep_hours === null ? null : Number(row.sleep_hours),
    sleep_quality: row.sleep_quality === null ? null : Number(row.sleep_quality),
    energy_level: row.energy_level === null ? null : Number(row.energy_level),
    soreness_level: row.soreness_level === null ? null : Number(row.soreness_level),
    recovery_index: row.recovery_index === null ? null : Number(row.recovery_index),
  }
}

export async function fetchSleepLogs(userId: string): Promise<SleepLog[]> {
  const client = requireClient()
  const { data, error } = await client
    .from('sleep_logs')
    .select('*')
    .eq('user_id', userId)
    .order('log_date', { ascending: false })
  if (error) throw error
  return (data ?? []).map((r) => mapSleepLog(r as Record<string, unknown>))
}

export async function upsertSleepLog(
  userId: string,
  input: {
    log_date: string
    sleep_hours: number | null
    sleep_quality: number | null
    energy_level: number | null
    soreness_level: number | null
    recovery_index: number | null
    notes?: string | null
  }
): Promise<SleepLog> {
  const client = requireClient()
  const { data, error } = await client
    .from('sleep_logs')
    .upsert(
      {
        user_id: userId,
        log_date: input.log_date,
        sleep_hours: input.sleep_hours,
        sleep_quality: input.sleep_quality,
        energy_level: input.energy_level,
        soreness_level: input.soreness_level,
        recovery_index: input.recovery_index,
        notes: input.notes?.trim() || null,
      },
      { onConflict: 'user_id,log_date' }
    )
    .select('*')
    .single()
  if (error) throw error
  return mapSleepLog(data as Record<string, unknown>)
}

export async function deleteSleepLog(userId: string, id: string): Promise<void> {
  const client = requireClient()
  const { error } = await client
    .from('sleep_logs')
    .delete()
    .eq('id', id)
    .eq('user_id', userId)
  if (error) throw error
}

/* =====================================================================
 * BODY METRICS (date-bound height, weight & BMI)
 * ===================================================================== */
function mapBodyMetric(row: Record<string, unknown>): BodyMetric {
  return {
    ...(row as unknown as BodyMetric),
    height_cm: row.height_cm === null ? null : Number(row.height_cm),
    weight_kg: Number(row.weight_kg),
    bmi: row.bmi === null ? null : Number(row.bmi),
  }
}

export async function fetchBodyMetrics(userId: string): Promise<BodyMetric[]> {
  const client = requireClient()
  const { data, error } = await client
    .from('body_metrics')
    .select('*')
    .eq('user_id', userId)
    .order('log_date', { ascending: false })
  if (error) throw error
  return (data ?? []).map((r) => mapBodyMetric(r as Record<string, unknown>))
}

export async function upsertBodyMetric(
  userId: string,
  input: {
    log_date: string
    height_cm: number | null
    weight_kg: number
    bmi: number | null
    notes?: string | null
  }
): Promise<BodyMetric> {
  const client = requireClient()
  const { data, error } = await client
    .from('body_metrics')
    .upsert(
      {
        user_id: userId,
        log_date: input.log_date,
        height_cm: input.height_cm,
        weight_kg: input.weight_kg,
        bmi: input.bmi,
        notes: input.notes?.trim() || null,
      },
      { onConflict: 'user_id,log_date' }
    )
    .select('*')
    .single()
  if (error) throw error
  return mapBodyMetric(data as Record<string, unknown>)
}

export async function deleteBodyMetric(userId: string, id: string): Promise<void> {
  const client = requireClient()
  const { error } = await client
    .from('body_metrics')
    .delete()
    .eq('id', id)
    .eq('user_id', userId)
  if (error) throw error
}

/* =====================================================================
 * RESET ALL PERSONAL USER DATA (keeps account & built-in catalogs intact)
 * ===================================================================== */
export async function resetAllUserData(userId: string): Promise<Profile> {
  const client = requireClient()
  const todayKey = getLocalDateKey()

  // Delete all personal tables scoped strictly to user_id (FK cascades clear exercise_logs, set_logs, routine_exercises)
  const results = await Promise.all([
    client.from('workout_sessions').delete().eq('user_id', userId),
    client.from('routines').delete().eq('user_id', userId),
    client.from('custom_exercises').delete().eq('user_id', userId),
    client.from('custom_foods').delete().eq('user_id', userId),
    client.from('diet_logs').delete().eq('user_id', userId),
    client.from('sleep_logs').delete().eq('user_id', userId),
    client.from('body_metrics').delete().eq('user_id', userId),
    client.from('bodyweight_logs').delete().eq('user_id', userId),
    client.from('recovery_logs').delete().eq('user_id', userId),
  ])

  const failed = results.find((r) => r.error)
  if (failed?.error) throw failed.error

  // Reset split config and optional diary targets on profile while preserving auth account & preferences
  return updateProfile(userId, {
    split_start_date: todayKey,
    training_block_name: 'Block 1',
    height_cm: null,
    daily_calories_target: null,
    daily_protein_target_g: null,
    daily_carbs_target_g: null,
    daily_fats_target_g: null,
  })
}

import { supabase } from '../lib/supabase'
import type { WorkoutDay, WorkoutSession, WorkoutSet } from '../types/database'

function requireClient() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.')
  }
  return supabase
}

/* =====================================================================
 * 1. WORKOUT_DAYS (User's saved split)
 * ===================================================================== */
export async function fetchWorkoutDays(userId: string): Promise<WorkoutDay[]> {
  const client = requireClient()
  const { data, error } = await client
    .from('workout_days')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: true })
  if (error) throw error
  return ((data ?? []) as WorkoutDay[]).map((d) => ({
    ...d,
    exercises: Array.isArray(d.exercises) ? d.exercises : [],
  }))
}

export async function createWorkoutDay(
  userId: string,
  dayName: string,
  exercises: string[]
): Promise<WorkoutDay> {
  const client = requireClient()
  const { data, error } = await client
    .from('workout_days')
    .insert({
      user_id: userId,
      day_name: dayName.trim(),
      exercises,
    })
    .select('*')
    .single()
  if (error) throw error
  return data as WorkoutDay
}

export async function updateWorkoutDay(
  userId: string,
  dayId: string,
  dayName: string,
  exercises: string[]
): Promise<WorkoutDay> {
  const client = requireClient()
  const { data, error } = await client
    .from('workout_days')
    .update({
      day_name: dayName.trim(),
      exercises,
    })
    .eq('id', dayId)
    .eq('user_id', userId)
    .select('*')
    .single()
  if (error) throw error
  return data as WorkoutDay
}

export async function deleteWorkoutDay(userId: string, dayId: string): Promise<void> {
  const client = requireClient()
  const { error } = await client
    .from('workout_days')
    .delete()
    .eq('id', dayId)
    .eq('user_id', userId)
  if (error) throw error
}

/* =====================================================================
 * 2. WORKOUT_SESSIONS + 3. WORKOUT_SETS
 * ===================================================================== */
export async function fetchSessionsWithSets(userId: string): Promise<WorkoutSession[]> {
  const client = requireClient()
  const [{ data: sessData, error: sErr }, { data: setsData, error: stErr }] = await Promise.all([
    client
      .from('workout_sessions')
      .select('*')
      .eq('user_id', userId)
      .order('log_date', { ascending: false })
      .order('created_at', { ascending: false }),
    client
      .from('workout_sets')
      .select('*')
      .eq('user_id', userId)
      .order('set_number', { ascending: true }),
  ])

  if (sErr) throw sErr
  if (stErr) throw stErr

  const setsBySession = new Map<string, WorkoutSet[]>()
  for (const raw of (setsData ?? []) as WorkoutSet[]) {
    const st: WorkoutSet = {
      ...raw,
      weight: Number(raw.weight),
      reps: Number(raw.reps),
      set_number: Number(raw.set_number),
    }
    const list = setsBySession.get(st.session_id) ?? []
    list.push(st)
    setsBySession.set(st.session_id, list)
  }

  return ((sessData ?? []) as WorkoutSession[]).map((s) => ({
    ...s,
    week_number: Number(s.week_number),
    sets: (setsBySession.get(s.id) ?? []).sort((a, b) => a.set_number - b.set_number),
  }))
}

export async function saveWorkoutSession(
  userId: string,
  input: {
    log_date: string
    day_name: string
    week_number: number
    sets: Array<{ exercise_name: string; set_number: number; weight: number; reps: number }>
  }
): Promise<WorkoutSession> {
  const client = requireClient()

  const { data: sessionRow, error: sErr } = await client
    .from('workout_sessions')
    .insert({
      user_id: userId,
      log_date: input.log_date,
      day_name: input.day_name.trim(),
      week_number: input.week_number,
    })
    .select('*')
    .single()
  if (sErr) throw sErr

  const sessionId = sessionRow.id as string
  let savedSets: WorkoutSet[] = []

  if (input.sets.length > 0) {
    const rows = input.sets.map((st) => ({
      session_id: sessionId,
      user_id: userId,
      exercise_name: st.exercise_name.trim(),
      set_number: st.set_number,
      weight: st.weight,
      reps: st.reps,
    }))
    const { data: insertedSets, error: stErr } = await client
      .from('workout_sets')
      .upsert(rows, { onConflict: 'session_id,exercise_name,set_number' })
      .select('*')
    if (stErr) throw stErr
    savedSets = ((insertedSets ?? []) as WorkoutSet[]).map((r) => ({
      ...r,
      weight: Number(r.weight),
      reps: Number(r.reps),
    }))
  }

  return {
    ...(sessionRow as WorkoutSession),
    sets: savedSets,
  }
}

export async function updateWorkoutSet(
  userId: string,
  setId: string,
  patch: { weight?: number; reps?: number }
): Promise<WorkoutSet> {
  const client = requireClient()
  const payload: { weight?: number; reps?: number } = {}
  if (patch.weight !== undefined) payload.weight = patch.weight
  if (patch.reps !== undefined) payload.reps = patch.reps

  const { data, error } = await client
    .from('workout_sets')
    .update(payload)
    .eq('id', setId)
    .eq('user_id', userId)
    .select('*')
    .single()
  if (error) throw error
  return {
    ...(data as WorkoutSet),
    weight: Number(data.weight),
    reps: Number(data.reps),
  }
}

export async function addWorkoutSetToSession(
  userId: string,
  input: {
    session_id: string
    exercise_name: string
    set_number: number
    weight: number
    reps: number
  }
): Promise<WorkoutSet> {
  const client = requireClient()
  const { data, error } = await client
    .from('workout_sets')
    .upsert(
      {
        user_id: userId,
        session_id: input.session_id,
        exercise_name: input.exercise_name.trim(),
        set_number: input.set_number,
        weight: input.weight,
        reps: input.reps,
      },
      { onConflict: 'session_id,exercise_name,set_number' }
    )
    .select('*')
    .single()
  if (error) throw error
  return {
    ...(data as WorkoutSet),
    weight: Number(data.weight),
    reps: Number(data.reps),
  }
}

export async function restoreWorkoutSet(userId: string, set: WorkoutSet): Promise<WorkoutSet> {
  const client = requireClient()
  const { data, error } = await client
    .from('workout_sets')
    .upsert(
      {
        id: set.id,
        user_id: userId,
        session_id: set.session_id,
        exercise_name: set.exercise_name.trim(),
        set_number: set.set_number,
        weight: set.weight,
        reps: set.reps,
      },
      { onConflict: 'id' }
    )
    .select('*')
    .single()
  if (error) throw error
  return {
    ...(data as WorkoutSet),
    weight: Number(data.weight),
    reps: Number(data.reps),
  }
}

export async function deleteWorkoutSet(userId: string, setId: string): Promise<void> {
  const client = requireClient()
  const { error } = await client
    .from('workout_sets')
    .delete()
    .eq('id', setId)
    .eq('user_id', userId)
  if (error) throw error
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

export async function restoreWorkoutSession(
  userId: string,
  session: WorkoutSession
): Promise<WorkoutSession> {
  const client = requireClient()
  const { data: sessRow, error: sErr } = await client
    .from('workout_sessions')
    .upsert(
      {
        id: session.id,
        user_id: userId,
        log_date: session.log_date,
        day_name: session.day_name.trim(),
        week_number: session.week_number,
      },
      { onConflict: 'id' }
    )
    .select('*')
    .single()
  if (sErr) throw sErr

  let restoredSets: WorkoutSet[] = []
  const origSets = session.sets ?? []
  if (origSets.length > 0) {
    const rows = origSets.map((st) => ({
      id: st.id,
      session_id: session.id,
      user_id: userId,
      exercise_name: st.exercise_name.trim(),
      set_number: st.set_number,
      weight: st.weight,
      reps: st.reps,
    }))
    const { data: setsData, error: stErr } = await client
      .from('workout_sets')
      .upsert(rows, { onConflict: 'id' })
      .select('*')
    if (stErr) throw stErr
    restoredSets = ((setsData ?? []) as WorkoutSet[]).map((r) => ({
      ...r,
      weight: Number(r.weight),
      reps: Number(r.reps),
    }))
  }

  return {
    ...(sessRow as WorkoutSession),
    sets: restoredSets.sort((a, b) => a.set_number - b.set_number),
  }
}

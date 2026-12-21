import type { QueuedMutation, WorkoutSession, WorkoutSet } from '../types/database'

const BACKOFF_STEPS_MS = [3000, 10000, 30000, 120000, 300000]

/**
 * Generates a RFC-4122 v4 UUID using crypto.randomUUID when available.
 */
export function createClientId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID()
  }
  const bytes = new Uint8Array(16)
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < 16; i += 1) bytes[i] = Math.floor(Math.random() * 256)
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

/**
 * Exponential retry delay capped at 5 minutes with mild ±15% jitter.
 */
export function computeBackoffMs(attempts: number, rand: () => number = Math.random): number {
  const idx = Math.max(0, Math.min(BACKOFF_STEPS_MS.length - 1, attempts - 1))
  const base = BACKOFF_STEPS_MS[idx]
  const factor = 0.85 + rand() * 0.3
  return Math.round(base * factor)
}

/**
 * Distinguish transient network/5xx errors (safe to retry) from permanent 4xx/validation errors.
 */
export function classifySyncError(err: unknown): 'retryable' | 'permanent' {
  if (!err || typeof err !== 'object') return 'retryable'

  const e = err as { code?: string; status?: number; message?: string; name?: string }
  const code = String(e.code ?? '')
  const status = typeof e.status === 'number' ? e.status : undefined
  const message = String(e.message ?? '').toLowerCase()

  if (e.name === 'TypeError' || message.includes('failed to fetch') || message.includes('network')) {
    return 'retryable'
  }
  if (status === 0 || status === 408 || status === 429 || (status !== undefined && status >= 500)) {
    return 'retryable'
  }
  // Postgres validation / constraint / permission errors won't succeed on blind retry
  if (code.startsWith('22') || code === '23505' || code === '23503' || code === '23514' || code === '42501') {
    return 'permanent'
  }
  if (status !== undefined && status >= 400 && status < 500) {
    return 'permanent'
  }
  return 'retryable'
}

export function getSyncErrorMessage(err: unknown): string {
  if (err instanceof Error && err.message) return err.message
  if (err && typeof err === 'object' && 'message' in err) {
    return String((err as { message: unknown }).message)
  }
  return 'Sync failed — check your connection and try again.'
}

/**
 * Coalesces a pending FIFO queue (oldest -> newest) for minimal egress and zero stale conflicts.
 */
export function coalesceQueue(mutations: QueuedMutation[]): QueuedMutation[] {
  const result: QueuedMutation[] = []

  for (const m of mutations) {
    if (m.status === 'failed') {
      result.push(m)
      continue
    }

    if (m.kind === 'delete_session') {
      const targetId = m.payload.session_id
      const saveIdx = result.findIndex(
        (x) => x.status === 'pending' && x.kind === 'save_session' && x.payload.id === targetId
      )
      // Drop any pending child mutations targeting this session
      for (let i = result.length - 1; i >= 0; i -= 1) {
        const x = result[i]
        if (x.status !== 'pending') continue
        if (
          (x.kind === 'update_set' || x.kind === 'add_set' || x.kind === 'delete_set') &&
          x.payload.session_id === targetId
        ) {
          result.splice(i, 1)
        }
      }
      if (saveIdx !== -1) {
        // Session never reached the server — cancel both save and delete!
        const updatedIdx = result.findIndex(
          (x) => x.status === 'pending' && x.kind === 'save_session' && x.payload.id === targetId
        )
        if (updatedIdx !== -1) result.splice(updatedIdx, 1)
        continue
      }
      result.push(m)
      continue
    }

    if (m.kind === 'update_set') {
      // Fold into pending save_session if present
      const saveIdx = result.findIndex(
        (x) => x.status === 'pending' && x.kind === 'save_session' && x.payload.id === m.payload.session_id
      )
      if (saveIdx !== -1) {
        const save = result[saveIdx] as Extract<QueuedMutation, { kind: 'save_session' }>
        const nextSets = save.payload.sets.map((st) =>
          st.id !== m.payload.set_id
            ? st
            : {
                ...st,
                ...(m.payload.weight !== undefined ? { weight: m.payload.weight } : {}),
                ...(m.payload.reps !== undefined ? { reps: m.payload.reps } : {}),
              }
        )
        result[saveIdx] = { ...save, payload: { ...save.payload, sets: nextSets } }
        continue
      }

      // Fold into pending add_set if present
      const addIdx = result.findIndex(
        (x) => x.status === 'pending' && x.kind === 'add_set' && x.payload.id === m.payload.set_id
      )
      if (addIdx !== -1) {
        const add = result[addIdx] as Extract<QueuedMutation, { kind: 'add_set' }>
        result[addIdx] = {
          ...add,
          payload: {
            ...add.payload,
            ...(m.payload.weight !== undefined ? { weight: m.payload.weight } : {}),
            ...(m.payload.reps !== undefined ? { reps: m.payload.reps } : {}),
          },
        }
        continue
      }

      // Merge multiple updates to the same set
      const updIdx = result.findIndex(
        (x) => x.status === 'pending' && x.kind === 'update_set' && x.payload.set_id === m.payload.set_id
      )
      if (updIdx !== -1) {
        const prev = result[updIdx] as Extract<QueuedMutation, { kind: 'update_set' }>
        result[updIdx] = {
          ...prev,
          payload: { ...prev.payload, ...m.payload },
        }
        continue
      }

      result.push(m)
      continue
    }

    if (m.kind === 'delete_set') {
      // Remove any pending update_set for this set
      for (let i = result.length - 1; i >= 0; i -= 1) {
        const x = result[i]
        if (x.status === 'pending' && x.kind === 'update_set' && x.payload.set_id === m.payload.set_id) {
          result.splice(i, 1)
        }
      }

      // Cancel pending add_set if never synced yet
      const addIdx = result.findIndex(
        (x) => x.status === 'pending' && x.kind === 'add_set' && x.payload.id === m.payload.set_id
      )
      if (addIdx !== -1) {
        result.splice(addIdx, 1)
        continue
      }

      // Remove directly from pending save_session if never synced yet
      const saveIdx = result.findIndex(
        (x) => x.status === 'pending' && x.kind === 'save_session' && x.payload.id === m.payload.session_id
      )
      if (saveIdx !== -1) {
        const save = result[saveIdx] as Extract<QueuedMutation, { kind: 'save_session' }>
        const nextSets = save.payload.sets.filter((st) => st.id !== m.payload.set_id)
        result[saveIdx] = { ...save, payload: { ...save.payload, sets: nextSets } }
        continue
      }

      result.push(m)
      continue
    }

    if (m.kind === 'add_set') {
      // Fold into pending save_session if present
      const saveIdx = result.findIndex(
        (x) => x.status === 'pending' && x.kind === 'save_session' && x.payload.id === m.payload.session_id
      )
      if (saveIdx !== -1) {
        const save = result[saveIdx] as Extract<QueuedMutation, { kind: 'save_session' }>
        const withoutDup = save.payload.sets.filter((st) => st.id !== m.payload.id)
        result[saveIdx] = {
          ...save,
          payload: {
            ...save.payload,
            sets: [
              ...withoutDup,
              {
                id: m.payload.id,
                exercise_name: m.payload.exercise_name,
                set_number: m.payload.set_number,
                weight: m.payload.weight,
                reps: m.payload.reps,
              },
            ],
          },
        }
        continue
      }
      result.push(m)
      continue
    }

    result.push(m)
  }

  return result
}

function sortSessions(list: WorkoutSession[]): WorkoutSession[] {
  return [...list].sort(
    (a, b) => b.log_date.localeCompare(a.log_date) || b.created_at.localeCompare(a.created_at)
  )
}

/**
 * Pure projection: overlays unsynced mutations onto server sessions so reloading
 * offline or mid-sync always shows accurate pending state without duplicates.
 */
export function applyQueuedMutationsToSessions(
  serverSessions: WorkoutSession[],
  queue: QueuedMutation[]
): WorkoutSession[] {
  let next: WorkoutSession[] = serverSessions.map((s) => ({
    ...s,
    syncState: 'synced' as const,
    sets: (s.sets ?? []).map((st) => ({ ...st })),
  }))

  for (const m of queue) {
    const badgeState: 'pending' | 'failed' = m.status === 'failed' ? 'failed' : 'pending'

    if (m.kind === 'save_session') {
      const p = m.payload
      const sets: WorkoutSet[] = p.sets.map((st) => ({
        id: st.id,
        session_id: p.id,
        user_id: m.user_id,
        exercise_name: st.exercise_name,
        set_number: st.set_number,
        weight: st.weight,
        reps: st.reps,
        created_at: p.created_at,
      }))
      const session: WorkoutSession = {
        id: p.id,
        user_id: m.user_id,
        log_date: p.log_date,
        day_name: p.day_name,
        week_number: p.week_number,
        created_at: p.created_at,
        sets: sets.sort((a, b) => a.set_number - b.set_number),
        syncState: badgeState,
      }
      next = [session, ...next.filter((s) => s.id !== p.id)]
    } else if (m.kind === 'update_set') {
      next = next.map((s) =>
        s.id !== m.payload.session_id
          ? s
          : {
              ...s,
              syncState: badgeState === 'failed' || s.syncState === 'failed' ? 'failed' : 'pending',
              sets: (s.sets ?? []).map((st) =>
                st.id !== m.payload.set_id
                  ? st
                  : {
                      ...st,
                      ...(m.payload.weight !== undefined ? { weight: m.payload.weight } : {}),
                      ...(m.payload.reps !== undefined ? { reps: m.payload.reps } : {}),
                    }
              ),
            }
      )
    } else if (m.kind === 'add_set') {
      const p = m.payload
      next = next.map((s) => {
        if (s.id !== p.session_id) return s
        const others = (s.sets ?? []).filter((st) => st.id !== p.id)
        const added: WorkoutSet = {
          id: p.id,
          session_id: p.session_id,
          user_id: m.user_id,
          exercise_name: p.exercise_name,
          set_number: p.set_number,
          weight: p.weight,
          reps: p.reps,
          created_at: m.created_at,
        }
        return {
          ...s,
          syncState: badgeState === 'failed' || s.syncState === 'failed' ? 'failed' : 'pending',
          sets: [...others, added].sort((a, b) => a.set_number - b.set_number),
        }
      })
    } else if (m.kind === 'delete_set') {
      next = next.map((s) =>
        s.id !== m.payload.session_id
          ? s
          : {
              ...s,
              syncState: badgeState === 'failed' || s.syncState === 'failed' ? 'failed' : 'pending',
              sets: (s.sets ?? []).filter((st) => st.id !== m.payload.set_id),
            }
      )
    } else if (m.kind === 'delete_session') {
      next = next.filter((s) => s.id !== m.payload.session_id)
    }
  }

  return sortSessions(next)
}

export function describeMutation(m: QueuedMutation): { title: string; detail: string } {
  if (m.kind === 'save_session') {
    const count = m.payload.sets.length
    return {
      title: m.payload.day_name,
      detail: `${m.payload.log_date} · ${count} set${count === 1 ? '' : 's'}`,
    }
  }
  if (m.kind === 'add_set') {
    return { title: `Add set · ${m.payload.exercise_name}`, detail: `Set ${m.payload.set_number}` }
  }
  if (m.kind === 'update_set') {
    return { title: 'Edit set', detail: 'Updated weight or reps' }
  }
  if (m.kind === 'delete_set') {
    return { title: 'Delete set', detail: 'Pending removal' }
  }
  return { title: 'Delete session', detail: 'Pending removal' }
}

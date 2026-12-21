import type { ActiveWorkoutDraft } from '../types/database'

const ACTIVE_DRAFT_PREFIX = 'ironlog_active_draft_'
const PENDING_QUEUE_PREFIX = 'ironlog_pending_queue_'

// In-memory cache paired with sessionStorage strictly for active-workout network resilience
const memoryDrafts = new Map<string, ActiveWorkoutDraft>()
const memoryQueues = new Map<string, ActiveWorkoutDraft[]>()

function safeSessionGet(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key)
  } catch {
    return null
  }
}

function safeSessionSet(key: string, value: string): void {
  try {
    window.sessionStorage.setItem(key, value)
  } catch {
    // Ignore storage quota / private mode failures
  }
}

function safeSessionRemove(key: string): void {
  try {
    window.sessionStorage.removeItem(key)
  } catch {
    // Ignore
  }
}

export function loadActiveDraft(userId: string): ActiveWorkoutDraft | null {
  const cached = memoryDrafts.get(userId)
  if (cached) return cached

  const raw = safeSessionGet(`${ACTIVE_DRAFT_PREFIX}${userId}`)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as ActiveWorkoutDraft
    memoryDrafts.set(userId, parsed)
    return parsed
  } catch {
    return null
  }
}

export function saveActiveDraft(userId: string, draft: ActiveWorkoutDraft): void {
  memoryDrafts.set(userId, draft)
  safeSessionSet(`${ACTIVE_DRAFT_PREFIX}${userId}`, JSON.stringify(draft))
}

export function clearActiveDraft(userId: string): void {
  memoryDrafts.delete(userId)
  safeSessionRemove(`${ACTIVE_DRAFT_PREFIX}${userId}`)
}

export function loadPendingSyncQueue(userId: string): ActiveWorkoutDraft[] {
  const cached = memoryQueues.get(userId)
  if (cached) return cached

  const raw = safeSessionGet(`${PENDING_QUEUE_PREFIX}${userId}`)
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw) as ActiveWorkoutDraft[]
    memoryQueues.set(userId, parsed)
    return parsed
  } catch {
    return []
  }
}

export function enqueuePendingWorkout(userId: string, draft: ActiveWorkoutDraft): void {
  const queue = loadPendingSyncQueue(userId).filter((d) => d.sessionId !== draft.sessionId)
  const next = [...queue, { ...draft, pendingSync: true, lastModifiedAt: new Date().toISOString() }]
  memoryQueues.set(userId, next)
  safeSessionSet(`${PENDING_QUEUE_PREFIX}${userId}`, JSON.stringify(next))
}

export function removePendingWorkout(userId: string, sessionId: string): void {
  const next = loadPendingSyncQueue(userId).filter((d) => d.sessionId !== sessionId)
  memoryQueues.set(userId, next)
  if (next.length === 0) {
    safeSessionRemove(`${PENDING_QUEUE_PREFIX}${userId}`)
  } else {
    safeSessionSet(`${PENDING_QUEUE_PREFIX}${userId}`, JSON.stringify(next))
  }
}

export function clearAllUserCaches(userId: string): void {
  memoryDrafts.delete(userId)
  memoryQueues.delete(userId)
  safeSessionRemove(`${ACTIVE_DRAFT_PREFIX}${userId}`)
  safeSessionRemove(`${PENDING_QUEUE_PREFIX}${userId}`)
}

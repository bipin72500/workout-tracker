export interface DraftSetRow {
  id: string
  weight: string
  reps: string
}

export interface DraftExerciseBlock {
  id: string
  exercise_name: string
  sets: DraftSetRow[]
}

export interface SavedLocalDraft {
  user_id: string
  log_date: string
  day_name: string
  blocks: DraftExerciseBlock[]
  updated_at: string
}

function daySlug(dayName: string): string {
  const clean = dayName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')
  return clean || 'workout'
}

export function makeDraftKey(userId: string, logDate: string, dayName: string): string {
  return `ironlog_draft_${userId}_${logDate}_${daySlug(dayName)}`
}

export function hasDraftValues(blocks: DraftExerciseBlock[]): boolean {
  return blocks.some((b) =>
    b.sets.some((st) => st.weight.trim() !== '' || st.reps.trim() !== '')
  )
}

export function saveLocalDraft(
  userId: string,
  logDate: string,
  dayName: string,
  blocks: DraftExerciseBlock[]
): void {
  try {
    const key = makeDraftKey(userId, logDate, dayName)
    if (!hasDraftValues(blocks)) {
      window.localStorage.removeItem(key)
      return
    }
    const payload: SavedLocalDraft = {
      user_id: userId,
      log_date: logDate,
      day_name: dayName,
      blocks,
      updated_at: new Date().toISOString(),
    }
    window.localStorage.setItem(key, JSON.stringify(payload))
  } catch {
    // Ignore quota / private browsing restrictions
  }
}

export function loadLocalDraft(
  userId: string,
  logDate: string,
  dayName: string
): SavedLocalDraft | null {
  try {
    const raw = window.localStorage.getItem(makeDraftKey(userId, logDate, dayName))
    if (!raw) return null
    const parsed = JSON.parse(raw) as SavedLocalDraft
    if (
      !parsed ||
      parsed.user_id !== userId ||
      parsed.log_date !== logDate ||
      !Array.isArray(parsed.blocks)
    ) {
      return null
    }
    return parsed
  } catch {
    return null
  }
}

export function clearLocalDraft(userId: string, logDate: string, dayName: string): void {
  try {
    window.localStorage.removeItem(makeDraftKey(userId, logDate, dayName))
  } catch {
    // ignore
  }
}

export function listLocalDraftsForUser(userId: string): SavedLocalDraft[] {
  const prefix = `ironlog_draft_${userId}_`
  const drafts: SavedLocalDraft[] = []
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i)
      if (!k || !k.startsWith(prefix)) continue
      const raw = window.localStorage.getItem(k)
      if (!raw) continue
      const parsed = JSON.parse(raw) as SavedLocalDraft
      if (parsed && parsed.user_id === userId && Array.isArray(parsed.blocks)) {
        drafts.push(parsed)
      }
    }
  } catch {
    // ignore
  }
  return drafts.sort((a, b) => b.updated_at.localeCompare(a.updated_at))
}

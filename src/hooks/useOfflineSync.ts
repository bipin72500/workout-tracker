import { useCallback, useEffect, useRef, useState } from 'react'
import { isIndexedDbAvailable, loadUserQueue, replaceUserQueue } from '../lib/indexedDbQueue'
import {
  classifySyncError,
  coalesceQueue,
  computeBackoffMs,
  getSyncErrorMessage,
} from '../lib/syncQueue'
import {
  addWorkoutSetToSession,
  deleteWorkoutSession,
  deleteWorkoutSet,
  saveWorkoutSessionAtomic,
  updateWorkoutSet,
} from '../services/logbookApi'
import type { QueuedMutation } from '../types/database'

interface UseOfflineSyncOptions {
  userId: string
  onSynced?: () => void
  onPermanentError?: (mutation: QueuedMutation, message: string) => void
}

async function executeMutation(userId: string, m: QueuedMutation): Promise<void> {
  if (m.kind === 'save_session') {
    await saveWorkoutSessionAtomic(m.payload)
    return
  }
  if (m.kind === 'update_set') {
    await updateWorkoutSet(userId, m.payload.set_id, {
      ...(m.payload.weight !== undefined ? { weight: m.payload.weight } : {}),
      ...(m.payload.reps !== undefined ? { reps: m.payload.reps } : {}),
    })
    return
  }
  if (m.kind === 'add_set') {
    await addWorkoutSetToSession(userId, m.payload)
    return
  }
  if (m.kind === 'delete_set') {
    await deleteWorkoutSet(userId, m.payload.set_id)
    return
  }
  await deleteWorkoutSession(userId, m.payload.session_id)
}

export function useOfflineSync({ userId, onSynced, onPermanentError }: UseOfflineSyncOptions) {
  const [queue, setQueue] = useState<QueuedMutation[]>([])
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  )
  const [isSyncing, setIsSyncing] = useState(false)
  const [idbAvailable, setIdbAvailable] = useState(() => isIndexedDbAvailable())
  const [loaded, setLoaded] = useState(false)

  const queueRef = useRef<QueuedMutation[]>([])
  const flushingRef = useRef(false)
  const activeUserRef = useRef(userId)
  const timerRef = useRef<number | null>(null)
  const onSyncedRef = useRef(onSynced)
  const onPermanentErrorRef = useRef(onPermanentError)

  useEffect(() => {
    activeUserRef.current = userId
  }, [userId])

  useEffect(() => {
    onSyncedRef.current = onSynced
    onPermanentErrorRef.current = onPermanentError
  }, [onSynced, onPermanentError])

  const persistQueue = useCallback(
    async (next: QueuedMutation[]) => {
      const coalesced = coalesceQueue(next)
      queueRef.current = coalesced
      setQueue(coalesced)
      if (!isIndexedDbAvailable()) {
        setIdbAvailable(false)
        return
      }
      try {
        await replaceUserQueue(userId, coalesced)
        setIdbAvailable(true)
      } catch {
        // Private browsing or blocked IndexedDB — keep in-memory copy alive
        setIdbAvailable(false)
      }
    },
    [userId]
  )

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const flushQueue = useCallback(
    async (options?: { forceFailed?: boolean }) => {
      if (flushingRef.current) return { synced: 0, remaining: queueRef.current.length }
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return { synced: 0, remaining: queueRef.current.length }
      }

      clearTimer()
      let working = queueRef.current.map((item) =>
        options?.forceFailed && item.status === 'failed'
          ? { ...item, status: 'pending' as const, next_retry_at: 0, last_error: undefined }
          : item
      )
      if (working.every((i) => i.status !== 'pending')) {
        return { synced: 0, remaining: working.length }
      }

      flushingRef.current = true
      setIsSyncing(true)
      let syncedCount = 0
      const now = Date.now()

      try {
        // Process strictly FIFO for this user_id
        for (const item of [...working]) {
          if (activeUserRef.current !== userId) break
          if (item.status !== 'pending') continue
          if (!options?.forceFailed && item.next_retry_at > now) {
            break
          }

          try {
            await executeMutation(userId, item)
            working = working.filter((x) => x.id !== item.id)
            syncedCount += 1
            await persistQueue(working)
          } catch (err) {
            const kind = classifySyncError(err)
            const msg = getSyncErrorMessage(err)
            if (kind === 'permanent') {
              const failedItem: QueuedMutation = {
                ...item,
                attempts: item.attempts + 1,
                status: 'failed',
                last_error: msg,
              }
              working = working.map((x) => (x.id === item.id ? failedItem : x))
              await persistQueue(working)
              onPermanentErrorRef.current?.(failedItem, msg)
              // Continue processing unrelated later items so one bad entry doesn't block all syncs
            } else {
              const nextAttempts = item.attempts + 1
              const delayMs = computeBackoffMs(nextAttempts)
              const retryItem: QueuedMutation = {
                ...item,
                attempts: nextAttempts,
                next_retry_at: Date.now() + delayMs,
                last_error: msg,
              }
              working = working.map((x) => (x.id === item.id ? retryItem : x))
              await persistQueue(working)
              break
            }
          }
        }

        if (syncedCount > 0 && activeUserRef.current === userId) {
          onSyncedRef.current?.()
        }
      } finally {
        flushingRef.current = false
        setIsSyncing(false)
      }

      return { synced: syncedCount, remaining: working.length }
    },
    [userId, persistQueue, clearTimer]
  )

  // Schedule next automatic retry for pending items
  useEffect(() => {
    clearTimer()
    if (!isOnline || isSyncing) return
    const nextPending = queue.find((m) => m.status === 'pending')
    if (!nextPending) return
    const delay = Math.max(500, nextPending.next_retry_at - Date.now())
    timerRef.current = window.setTimeout(() => {
      void flushQueue()
    }, delay)
    return clearTimer
  }, [queue, isOnline, isSyncing, flushQueue, clearTimer])

  // Initial load from IndexedDB strictly for this user_id
  useEffect(() => {
    let cancelled = false
    async function init() {
      if (!isIndexedDbAvailable()) {
        setIdbAvailable(false)
        setLoaded(true)
        return
      }
      try {
        const rows = await loadUserQueue(userId)
        if (cancelled) return
        const coalesced = coalesceQueue(rows)
        queueRef.current = coalesced
        setQueue(coalesced)
        setIdbAvailable(true)
        setLoaded(true)
        if (coalesced.some((m) => m.status === 'pending') && navigator.onLine) {
          void flushQueue({ forceFailed: false })
        }
      } catch {
        if (cancelled) return
        setIdbAvailable(false)
        setLoaded(true)
      }
    }
    void init()
    return () => {
      cancelled = true
    }
  }, [userId, flushQueue])

  // Listen to online / offline / visibilitychange
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true)
      void flushQueue()
    }
    const handleOffline = () => setIsOnline(false)
    const handleVisible = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        void flushQueue()
      }
    }
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    document.addEventListener('visibilitychange', handleVisible)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      document.removeEventListener('visibilitychange', handleVisible)
    }
  }, [flushQueue])

  const enqueue = useCallback(
    async (mutation: QueuedMutation): Promise<'synced' | 'queued' | 'failed'> => {
      // If IndexedDB is unavailable and online, attempt direct write first
      if (!isIndexedDbAvailable() && navigator.onLine) {
        try {
          await executeMutation(userId, mutation)
          return 'synced'
        } catch (err) {
          if (classifySyncError(err) === 'permanent') {
            throw err
          }
          // Fall through to in-memory queue so user doesn't immediately lose data
        }
      }

      const next = coalesceQueue([...queueRef.current, mutation])
      await persistQueue(next)

      if (navigator.onLine) {
        await flushQueue()
        const stillThere = queueRef.current.find((m) => m.id === mutation.id)
        if (!stillThere) return 'synced'
        return stillThere.status === 'failed' ? 'failed' : 'queued'
      }
      return 'queued'
    },
    [userId, persistQueue, flushQueue]
  )

  const discardMutation = useCallback(
    async (id: string) => {
      const next = queueRef.current.filter((m) => m.id !== id)
      await persistQueue(next)
    },
    [persistQueue]
  )

  const pendingCount = queue.filter((m) => m.status === 'pending').length
  const failedCount = queue.filter((m) => m.status === 'failed').length

  return {
    queue,
    loaded,
    isOnline,
    isSyncing,
    idbAvailable,
    pendingCount,
    failedCount,
    totalCount: queue.length,
    enqueue,
    flushQueue,
    discardMutation,
  }
}

import type { QueuedMutation } from '../types/database'

const DB_NAME = 'ironlog_offline_v1'
const DB_VERSION = 1
const STORE_NAME = 'sync_queue'

export function isIndexedDbAvailable(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined'
  } catch {
    return false
  }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!isIndexedDbAvailable()) {
      reject(new Error('IndexedDB unavailable'))
      return
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' })
        store.createIndex('by_user_id', 'user_id', { unique: false })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('Could not open offline database'))
  })
}

export async function loadUserQueue(userId: string): Promise<QueuedMutation[]> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly')
    const index = tx.objectStore(STORE_NAME).index('by_user_id')
    const req = index.getAll(userId)
    req.onsuccess = () => {
      const rows = (req.result ?? []) as QueuedMutation[]
      rows.sort((a, b) => a.created_at.localeCompare(b.created_at))
      resolve(rows)
    }
    req.onerror = () => reject(req.error ?? new Error('Could not read offline queue'))
    tx.oncomplete = () => db.close()
    tx.onerror = () => db.close()
  })
}

export async function replaceUserQueue(userId: string, nextQueue: QueuedMutation[]): Promise<void> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    const index = store.index('by_user_id')
    const keysReq = index.getAllKeys(userId)

    keysReq.onsuccess = () => {
      for (const key of keysReq.result ?? []) {
        store.delete(key)
      }
      for (const item of nextQueue) {
        if (item.user_id === userId) {
          store.put(item)
        }
      }
    }
    keysReq.onerror = () => reject(keysReq.error ?? new Error('Could not update offline queue'))
    tx.oncomplete = () => {
      db.close()
      resolve()
    }
    tx.onerror = () => {
      db.close()
      reject(tx.error ?? new Error('Could not commit offline queue'))
    }
  })
}

export async function countUserPending(userId: string): Promise<number> {
  try {
    const rows = await loadUserQueue(userId)
    return rows.length
  } catch {
    return 0
  }
}

const CACHE_NAME = 'ironlog-shell-v3'
const SHELL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon.svg',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-192-maskable.png',
  '/icon-512-maskable.png',
]

const SUPABASE_PATH_PREFIXES = ['/auth/', '/rest/', '/storage/', '/realtime/', '/functions/', '/graphql/']

function isBypassRequest(request, url) {
  if (request.method !== 'GET') return true
  if (url.origin !== self.location.origin) return true
  if (url.pathname === '/sw.js') return true
  if (SUPABASE_PATH_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) return true
  return false
}

// Install cleanly WITHOUT forced skipWaiting so active tabs don't break lazy chunks.
// The app shows a calm "Update available — Refresh" banner that posts SKIP_WAITING.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS))
  )
})

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)

  if (isBypassRequest(request, url)) return

  if (request.mode === 'navigate' || url.pathname === '/manifest.json') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
          }
          return response
        })
        .catch(async () => {
          if (request.mode === 'navigate') {
            return (
              (await caches.match('/index.html')) ||
              (await caches.match('/')) ||
              Response.error()
            )
          }
          return (await caches.match(request)) || Response.error()
        })
    )
    return
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached
      return fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
          }
          return response
        })
        .catch(() => Response.error())
    })
  )
})

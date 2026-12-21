const CACHE_NAME = 'ironlog-shell-v2'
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
  // Never intercept cross-origin requests (Supabase API, auth, Google Fonts CDN, etc.)
  if (url.origin !== self.location.origin) return true
  // Never cache the service worker script itself
  if (url.pathname === '/sw.js') return true
  // Extra guard in case Supabase is ever reverse-proxied on the same origin
  if (SUPABASE_PATH_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) return true
  return false
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .then(() => self.skipWaiting())
  )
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

  // Network-first for HTML navigations & manifest so updates arrive cleanly while working offline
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

  // Cache-first for same-origin static shell assets (hashed JS/CSS bundles and icons)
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

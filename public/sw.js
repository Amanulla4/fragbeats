const CACHE_NAME = 'fragbeats-v3'
const APP_SHELL = ['/', '/manifest.json', '/favicon.svg', '/icon-192.png']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  )
})

function save(request, response) {
  if (response.status !== 200) return
  const copy = response.clone()
  caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  // Every page is the same file: newest first, saved copy when offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          // Clip pages carry the preview of that one clip.
          if (!url.pathname.startsWith('/clip/') && response.headers.get('content-type')?.includes('text/html')) save('/', response)
          return response
        })
        .catch(() => caches.match('/'))
    )
    return
  }

  // These file names change with every version, so a saved copy is never old.
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(request).then(
        (saved) =>
          saved ||
          fetch(request).then((response) => {
            save(request, response)
            return response
          })
      )
    )
  }
})

// Sent by the send-push function, also when the app is closed.
self.addEventListener('push', (event) => {
  let message = {}
  try {
    message = event.data.json()
  } catch {
    // Shows the general text below.
  }

  event.waitUntil(
    self.registration.showNotification(message.title || 'FragBeats', {
      body: message.body || 'Something new is waiting for you.',
      icon: '/icon-192.png',
      badge: '/badge-96.png',
      tag: message.tag,
      data: { url: message.url },
    })
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = event.notification.data?.url || '/notifications'

  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((windows) => {
      const open = windows[0]
      return open ? open.focus().then(() => open.navigate(url)) : self.clients.openWindow(url)
    })
  )
})

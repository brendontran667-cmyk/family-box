self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
self.addEventListener('push', (event) => {
  if (!event.data) return
  let payload
  try {
    payload = event.data.json()
  } catch {
    payload = { notification: { body: event.data.text() } }
  }
  const notification = payload.notification || payload.data || {}
  const title = notification.title || 'TN Spa & Beauty'
  const body = notification.body || 'Bạn có cập nhật mới.'
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/lotus-192.png',
      badge: '/lotus-192.png',
      data: { url: payload.fcmOptions?.link || payload.data?.link || '/' },
    }),
  )
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = event.notification.data?.url || '/'
  event.waitUntil(self.clients.openWindow(url))
})

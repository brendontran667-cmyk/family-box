self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
async function updateBadge() {
  try {
    if (!self.navigator.setAppBadge) return
    const notifications = await self.registration.getNotifications()
    if (notifications.length) await self.navigator.setAppBadge(notifications.length)
    else await self.navigator.clearAppBadge()
  } catch {}
}
function safeLink(value) {
  try {
    const url = new URL(value || '/', self.location.origin)
    if (url.origin === self.location.origin && ['/', '/admin', '/partner', '/ktv/'].includes(url.pathname))
      return url.href
  } catch {}
  return self.location.origin + '/'
}
self.addEventListener('push', (event) => {
  if (!event.data) return
  let payload
  try {
    payload = event.data.json()
  } catch {
    payload = { notification: { body: event.data.text() } }
  }
  const notification = payload.notification || payload.data || {}
  const url = safeLink(payload.data?.link || payload.fcmOptions?.link)
  const app = { '/admin': 'admin', '/partner': 'partner', '/ktv/': 'team' }[new URL(url).pathname] || 'guest'
  const title = notification.title || 'TN Spa & Beauty'
  const body = notification.body || 'Bạn có cập nhật mới.'
  event.waitUntil((async () => {
    await self.registration.showNotification(title, {
      body,
      icon: '/install/' + app + '/192.png?role=1',
      badge: '/lotus-192.png',
      data: { url },
    })
    await updateBadge()
  })())
})
self.addEventListener('notificationclose', (event) => event.waitUntil(updateBadge()))
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = safeLink(event.notification.data?.url)
  event.waitUntil((async () => {
    await updateBadge()
    const target = new URL(url)
    for (const client of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) {
      const existing = new URL(client.url)
      if (existing.origin === target.origin && existing.pathname === target.pathname) {
        await client.focus()
        const booking=target.searchParams.get('booking')
        if(booking && /^[a-f0-9-]{36}$/.test(booking)){
          client.postMessage({booking})
          return
        }
        if (target.pathname === '/' && target.searchParams.has('rebook')) {
          client.postMessage({ rebook: target.searchParams.get('rebook') })
          return
        }
        client.postMessage(target.pathname === '/admin' && target.searchParams.get('view') === 'reviews' ? 'open-reviews' : 'open-appointments')
        return
      }
    }
    await self.clients.openWindow(url)
  })())
})

// Same worker source for two origins. Never cache account, admin or booking responses.
const team = self.location.pathname.endsWith('/ktv/sw.js')
const admin = self.location.pathname.endsWith('/admin-sw.js')
const scope = self.registration.scope
self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()))
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return
  const url = new URL(event.request.url)
  if (
    url.origin !== self.location.origin ||
    url.pathname !== new URL(admin ? 'admin' : './', scope).pathname
  )
    return
  event.respondWith(
    fetch(event.request).catch(
      () =>
        new Response(
          '<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TN Spa</title><main style="font:17px system-ui;color:#144b40;padding:10vh 8vw"><h1>TN Spa</h1><p>Chưa có kết nối mạng. Hãy kết nối lại để xem lịch mới nhất.</p><a href="' +
            (admin ? '/admin' : './') +
            '">Thử lại</a></main></html>',
          { headers: { 'Content-Type': 'text/html;charset=utf-8', 'Cache-Control': 'no-store' } },
        ),
    ),
  )
})
async function updateBadge() {
  if (!self.navigator.setAppBadge) return
  try {
    const notifications = await self.registration.getNotifications()
    if (notifications.length) await self.navigator.setAppBadge(notifications.length)
    else await self.navigator.clearAppBadge()
  } catch {}
}
self.addEventListener('notificationclose', (event) => event.waitUntil(updateBadge()))
self.addEventListener('push', (event) => {
  let body = 'Mở ứng dụng để xem cập nhật lịch hẹn.'
  try {
    const data = event.data.json()
    if (typeof data.body === 'string') body = data.body
  } catch {}
  event.waitUntil(
    self.registration
      .showNotification(
        team ? 'TN Spa · Ca làm' : admin ? 'TN Spa · Quản trị' : 'TN Spa & Beauty',
        {
          body,
          lang: 'vi',
          icon: new URL((admin ? 'admin-' : '') + 'lotus-192.png', scope).href,
        },
      )
      .then(updateBadge),
  )
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    (async () => {
      await updateBadge()
      const target = new URL(team ? './' : admin ? 'admin' : './?history=1', scope)
      for (const page of await self.clients.matchAll({ type: 'window' })) {
        const url = new URL(page.url)
        if (url.origin === target.origin && url.pathname === target.pathname) {
          await page.focus()
          page.postMessage('open-appointments')
          return
        }
      }
      await self.clients.openWindow(target.href)
    })(),
  )
})

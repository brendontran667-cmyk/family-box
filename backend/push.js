import { buildPushPayload } from '@block65/webcrypto-web-push'
import { check, limit, derive } from './auth.js'

function keys(env) {
  const { privateKey, publicKey } = JSON.parse(env.PUSH_VAPID || '{}')
  check(privateKey && publicKey, 503, 'Chưa cấu hình thông báo trên máy chủ.')
  return { privateKey, publicKey, subject: 'https://brendontran667-cmyk.github.io/family-box/' }
}

// Accept only browser push services. Never follow an endpoint redirect.
export function validEndpoint(value) {
  if (typeof value !== 'string' || value.length > 2048) return false
  try {
    const u = new URL(value)
    if (
      u.protocol !== 'https:' ||
      u.port ||
      u.username ||
      u.password ||
      u.hash ||
      u.href !== value ||
      u.pathname.length < 2
    )
      return false
    return (
      (u.hostname === 'fcm.googleapis.com' && /^\/(fcm\/send|wp)\//.test(u.pathname)) ||
      u.hostname === 'web.push.apple.com' ||
      u.hostname.endsWith('.push.apple.com') ||
      (u.hostname === 'updates.push.services.mozilla.com' && u.pathname.startsWith('/wpush/')) ||
      u.hostname.endsWith('.notify.windows.com')
    )
  } catch {
    return false
  }
}
async function validate(sub) {
  const p = sub?.keys?.p256dh,
    auth = sub?.keys?.auth
  check(
    validEndpoint(sub?.endpoint) &&
      typeof p === 'string' &&
      typeof auth === 'string' &&
      /^[A-Za-z0-9_-]{87}$/.test(p) &&
      /^[A-Za-z0-9_-]{22}$/.test(auth),
    400,
    'Thông tin thiết bị không hợp lệ.',
  )
  const raw = Uint8Array.from(atob(p.replaceAll('-', '+').replaceAll('_', '/')), (c) =>
    c.charCodeAt(0),
  )
  try {
    await crypto.subtle.importKey('raw', raw, { name: 'ECDH', namedCurve: 'P-256' }, false, [])
  } catch {
    check(false, 400, 'Khóa thiết bị không hợp lệ.')
  }
  return { endpoint: sub.endpoint, keys: { p256dh: p, auth } }
}
async function send(env, device, body) {
  if (!validEndpoint(device.endpoint)) return 410
  let phase = 'encrypt'
  try {
    const init = await buildPushPayload(
      { data: { body }, options: { ttl: 1800, urgency: 'high' } },
      device,
      keys(env),
    )
    delete init.headers['content-length']
    phase = 'send'
    // Workers supports manual redirects. Never forward VAPID credentials.
    const response = await fetch(device.endpoint, {
      method: 'POST',
      headers: init.headers,
      body: init.body,
      redirect: 'manual',
      signal: AbortSignal.timeout(7000),
    })
    if (!response.ok) console.error('Push provider', response.status)
    return response.status
  } catch (error) {
    // Do not log device URLs or authentication headers.
    console.error('Web Push', phase, error.name)
    return phase === 'encrypt' ? -1 : 0
  }
}

export async function pushSettings(env, user, admin, body, now) {
  const { publicKey } = keys(env)
  if (!body) return { publicKey }
  const { action, subscription } = body
  check(
    ['enable', 'disable', 'status', 'test'].includes(action),
    400,
    'Kiểm tra thao tác thông báo.',
  )
  const key =
    'pushDevices/' + (typeof admin === 'string' ? admin : admin ? 'owner' : 'u-' + user.id)
  await limit(env, 'push:' + action + ':' + user.id, action === 'test' ? 5 : 60, 600000, now)
  const device = await validate(subscription)
  const snapshot = await env.store.snapshot(key)
  const devices = snapshot?.data.devices || []
  const same = (d) => d.endpoint === device.endpoint
  const known = devices.find(same)
  const active =
    !!known && known.keys.auth === device.keys.auth && known.keys.p256dh === device.keys.p256dh
  if (action === 'status') return { active }
  if (action === 'test') {
    check(active, 409, 'Hãy bật thông báo trước.')
    const status = await send(env, known, 'Thông báo thử đã đến thiết bị của bạn.').catch(() => 0)
    check(
      status >= 200 && status < 300,
      400,
      status === -1
        ? 'Chưa mã hóa được thông báo.'
        : status === 0
          ? 'Không kết nối được dịch vụ thông báo.'
          : 'Dịch vụ thông báo trả mã ' + status + '. Hãy tắt rồi bật lại thông báo.',
    )
    return { active: true }
  }
  const keep = devices.filter((d) => !same(d))
  if (action === 'enable') keep.push(device)
  if (action === 'enable' || active)
    await env.store.commit([[key, { devices: keep.slice(-5) }, snapshot?.time ?? false]])
  return { active: action === 'enable' }
}

export async function technicianChannel(env, t) {
  const hash = await derive(env, 'tn-spa-tech:' + t.id + ':' + t.loginEmail)
  return 'tech-' + Array.from(hash, (x) => x.toString(16).padStart(2, '0')).join('')
}
export async function alertTechnician(env, row, message) {
  const id = row.detail?.techId
  if (id == null) return
  const c = await env.store.get('system/business')
  const t = c?.staff.find((x) => x.id === id && x.active && x.loginEmail)
  if (t) return deliver(env, await technicianChannel(env, t), message)
}
export async function deliver(env, id, message) {
  const key = 'pushDevices/' + id
  const snap = await env.store.snapshot(key)
  if (!snap) return
  const devices = snap.data.devices
  const results = await Promise.all(devices.map((x) => send(env, x, message).catch(() => 0)))
  const remaining = devices.filter((_, i) => ![404, 410].includes(results[i]))
  if (remaining.length < devices.length)
    await env.store.commit([[key, { devices: remaining }, snap.time]])
  if (results.some((code) => ![404, 410].includes(code) && (code < 200 || code >= 300)))
    throw Error('Push delivery')
}
export async function broadcast(env, row, event, actor) {
  if (!env.PUSH_VAPID) return
  // Customer and operator subscriptions are separate even on the owner's own account.
  const tasks = [deliver(env, 'u-' + row.customer, event + '. Mở ứng dụng để xem lịch.')]
  if (row.detail?.techId != null && !row.paidAt)
    tasks.push(
      alertTechnician(
        env,
        row,
        row.status === 'cancelled'
          ? 'Lịch được phân đã bị hủy.'
          : row.change
            ? 'Khách đề nghị đổi giờ.'
            : event === 'Đã xác nhận lịch'
              ? 'Bạn có ca mới. Mở ứng dụng để phản hồi.'
              : event,
      ),
    )
  if (!actor)
    tasks.push(
      deliver(
        env,
        'owner',
        row.status === 'pending' && !row.change
          ? 'Có yêu cầu đặt lịch mới.'
          : row.status === 'cancelled'
            ? 'Khách đã hủy lịch.'
            : 'Khách đề nghị đổi giờ.',
      ),
    )
  const results = await Promise.allSettled(tasks)
  if (results.some((x) => x.status === 'rejected')) console.error('Không gửi đủ thông báo lịch hẹn')
}

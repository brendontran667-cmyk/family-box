import { check, limit } from './auth.js'

const publicPage = 'https://tn-spa-bmt-667.web.app'
const tokenValid = (token) =>
  typeof token === 'string' && token.length >= 100 && token.length <= 4096
const notificationLink = (recipient, view) =>
  publicPage +
  (recipient === 'owner'
    ? view === 'reviews'
      ? '/admin?view=reviews'
      : '/admin?view=orders'
    : recipient.startsWith('partner-')
      ? '/partner'
      : recipient.startsWith('tech-')
        ? '/ktv/'
        : '/?history=1' + (view?.rebook ? '&rebook=' + encodeURIComponent(view.rebook) : ''))

async function send(env, token, body, recipient, view) {
  try {
    const url = new URL(notificationLink(recipient, view))
    if (/^[0-9a-f-]{36}$/.test(view?.booking)) url.searchParams.set('booking', view.booking)
    const link = url.href
    await env.messaging.send({
      token,
      notification: { title: 'TN Spa & Beauty', body },
      data: { link },
      webpush: { fcmOptions: { link } },
    })
    return true
  } catch (error) {
    const code = error?.code || ''
    if (
      code.includes('registration-token-not-registered') ||
      code.includes('invalid-registration-token')
    )
      return false
    console.error('FCM delivery', code || error?.name || 'Error')
    throw Error('FCM delivery')
  }
}

export async function pushSettings(env, user, admin, body, now) {
  const firebaseConfig = JSON.parse(env.FIREBASE_WEB)
  const key =
    'pushDevices/' + (typeof admin === 'string' ? admin : admin ? 'owner' : 'u-' + user.id)
  await limit(
    env,
    'push:' + (body?.action || 'status') + ':' + user.id,
    body?.action === 'test' ? 5 : 60,
    600000,
    now,
  )
  if (!body) return { firebaseConfig }
  const { action, token } = body
  check(
    ['enable', 'disable', 'status', 'test'].includes(action),
    400,
    'Kiểm tra thao tác thông báo.',
  )
  check(tokenValid(token), 400, 'Mã thiết bị không hợp lệ.')
  const snapshot = await env.store.snapshot(key)
  const devices = Array.isArray(snapshot?.data.devices)
    ? snapshot.data.devices.filter((x) => typeof x === 'string')
    : []
  const active = devices.includes(token)
  if (action === 'status') return { active }
  if (action === 'test') {
    check(active, 409, 'Hãy bật thông báo trước.')
    await send(
      env,
      token,
      'Thông báo thử đã đến thiết bị của bạn.',
      key.slice('pushDevices/'.length),
    )
    return { active: true }
  }
  const keep = devices.filter((item) => item !== token)
  if (action === 'enable') keep.push(token)
  if (action === 'enable' || active)
    await env.store.commit([[key, { devices: keep.slice(-5) }, snapshot?.time ?? false]])
  return { active: action === 'enable' }
}

export async function technicianChannel(_env, t) {
  return 'tech-' + t.id + (t.pushGeneration ? '-' + t.pushGeneration : '')
}
import { members } from './group.js'
export async function alertTechnician(env, row, message, ids = members(row)) {
  if (!ids.length) return []
  const c = await env.store.get('system/business')
  const staff = c?.staff.filter((x) => ids.includes(x.id) && x.active && x.loginEmail) ?? []
  return Promise.all(
    staff.map(async (t) =>
      deliver(env, await technicianChannel(env, t), message, { booking: row.id }),
    ),
  )
}
export async function deliver(env, id, message, view) {
  const key = 'pushDevices/' + id
  const snap = await env.store.snapshot(key)
  if (!snap) return 0
  const devices = Array.isArray(snap.data.devices)
    ? snap.data.devices.filter((x) => typeof x === 'string')
    : []
  const results = await Promise.allSettled(
    devices.map((token) =>
      send(env, token, message, id, view).catch((error) => {
        if (
          error.code?.includes('registration-token-not-registered') ||
          error.code?.includes('invalid-registration-token')
        )
          return false
        throw error
      }),
    ),
  )
  const remaining = devices.filter((_, i) => results[i].status === 'rejected' || results[i].value)
  if (remaining.length !== devices.length)
    await env.store.commit([[key, { devices: remaining }, snap.time]]).catch(() => {})
  const accepted = results.filter((x) => x.status === 'fulfilled' && x.value).length
  if (!accepted && results.some((x) => x.status === 'rejected')) throw Error('FCM unavailable')
  return accepted
}
export const partnerChannel = (role) =>
  'partner-' + role.spaId + '-' + (role.channel || role.updated_at)
async function alertPartners(env, row, event) {
  const access = await env.store.get('system/access')
  const team = (access?.users ?? []).filter(
    (r) => r.active && r.role === 'partner' && r.spaId === row.detail.spaId,
  )
  if (!team.length) return
  const config = await env.store.get('system/business')
  if (!config.spas.some((s) => s.active && s.id === row.detail.spaId)) return
  await Promise.all(
    team.map((r) =>
      deliver(env, partnerChannel(r), event + ' · Mở lịch hẹn của tiệm.', { booking: row.id }),
    ),
  )
}
export async function broadcast(env, row, event, actor) {
  const tasks = [
    deliver(env, 'u-' + row.customer, event + '. Mở ứng dụng để xem lịch.', { booking: row.id }),
  ]
  if (row.mode === 'spa' && row.detail?.spaId != null && !actor)
    tasks.push(alertPartners(env, row, event))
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
        { booking: row.id },
      ),
    )
  const results = await Promise.allSettled(tasks)
  if (results.some((x) => x.status === 'rejected')) console.error('Không gửi đủ thông báo lịch hẹn')
}

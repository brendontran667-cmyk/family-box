import { createRemoteJWKSet, jwtVerify } from 'jose'
import { members, stage } from './group.js'
const waiting = b => members(b).filter(id => ['offered', 'accepted'].includes(stage(b, id)))
import { expirePending } from './orders.js'
import { check } from './auth.js'
import { dateOptions, timestamp } from '../src/booking.ts'
import { alertTechnician, deliver } from './push.js'
import { notifyWaitlist } from './waitlist.js'

const issuer = 'https://token.actions.githubusercontent.com'
const publicKeys = createRemoteJWKSet(new URL(issuer + '/.well-known/jwks'))
const repo = 'brendontran667-cmyk/family-box'
export function validRunner(p) {
  return (
    p.repository === repo &&
    p.ref === 'refs/heads/main' &&
    p.workflow_ref === repo + '/.github/workflows/ktv-reminders.yml@refs/heads/main' &&
    ['schedule', 'workflow_dispatch', 'push'].includes(p.event_name)
  )
}
export async function authorizeClock(request) {
  const token = request.headers.get('Authorization')?.match(/^Bearer (\S+)$/)?.[1]
  check(token && token.length < 16000, 401, 'Yêu cầu xác thực.')
  const verified = await jwtVerify(token, publicKeys, {
    issuer,
    audience: 'tn-spa-bmt-667-ktv-reminders',
    algorithms: ['RS256'],
    maxTokenAge: '10m',
  }).catch(() => null)
  check(verified && validRunner(verified.payload), 403, 'Tác vụ không hợp lệ.')
}

export async function setReturnReminder(store, customer, id, day, now) {
  const key = 'bookings/' + id
  const row = await store.get(key)
  check(row?.customer === customer && row.status === 'confirmed' && row.paidAt &&
    row.mode === 'spa' && row.detail?.spaId != null, 404, 'Không tìm thấy buổi đã thanh toán.')
  if (day !== null) {
    check(dateOptions(now, 31).slice(1).includes(day), 400, 'Hãy chọn một ngày trong 30 ngày tới.')
    const devices = await store.get('pushDevices/u-' + customer)
    check(devices?.devices?.length, 409, 'Hãy bật thông báo trước.')
  }
  const updated = { ...row }
  if (day === null) {
    delete updated.remindDay
    delete updated.returnDue
  } else {
    updated.remindDay = day
    updated.returnDue = timestamp(day, '09:00')
  }
  await store.save([key, updated, true])
  return { day }
}

async function sendReturnReminders(env, now) {
  const store = env.store
  const due = await store.query('bookings', 'returnDue', 'LESS_THAN_OR_EQUAL', now)
  for (const item of due.filter(b => b.returnDue && b.returnDue <= now).slice(0, 10)) {
    await store.begin()
    const key = 'bookings/' + item.id
    const row = await store.get(key)
    if (!row || row.returnDue !== item.returnDue) continue
    const { returnDue, remindDay, ...claimed } = row
    const history = await store.query('bookings', 'customer', 'EQUAL', row.customer)
    const booked = history.some(b => b.id !== row.id && b.mode === 'spa' &&
      b.detail?.spaId === row.detail.spaId && b.created_at >= row.paidAt &&
      (b.paidAt || (b.start_at > now && ['pending', 'confirmed'].includes(b.status))))
    if (booked || now - returnDue > 86400000) {
      await store.save([key, claimed, true])
      continue
    }
    await store.save([key, { ...claimed, reminderSentAt: now }, true])
    try {
      await deliver(env, 'u-' + row.customer, 'Đến ngày bạn chọn đặt lại. Xem lịch trống của tiệm và kỹ thuật viên lần trước.', { rebook: row.id })
    } catch {
      await store.begin()
      const current = await store.get(key)
      if (current?.reminderSentAt === now && !current.returnDue)
        await store.save([key, { ...current, returnDue, remindDay }, true])
    }
  }
}

// Limit each tick to one small batch. Claim with the same guard as order changes.
export async function reminders(env, now) {
  const store = env.store
  await store.begin()
  const orders = await store.query('bookings', 'start_at', 'GREATER_THAN', now)
  const due = orders
    .filter(
      (b) =>
        b.start_at <= now + 3600000 &&
        b.status === 'confirmed' &&
        !b.paidAt &&
        b.detail?.techId != null &&
        waiting(b).length > 0 &&
        b.remindedStart !== b.start_at,
    )
    .sort((a, b) => a.start_at - b.start_at)
    .slice(0, 5)
  if (due.length) {
    await store.save(
      ...due.map((b) => ['bookings/' + b.id, { ...b, remindedStart: b.start_at }, true]),
    )
    const sent = await Promise.allSettled(
      due.map((b) =>
        alertTechnician(env, b, 'Bạn có ca sắp tới. Mở ứng dụng để xem giờ và địa điểm.', waiting(b)),
      ),
    )
    for (const [i, outcome] of sent.entries()) {
      if (outcome.status === 'fulfilled') continue
      const key = 'bookings/' + due[i].id
      await store.begin()
      const current = await store.get(key)
      if (current?.remindedStart === due[i].start_at)
        await store.save([key, { ...current, remindedStart: null }, true])
    }
    check(
      sent.every((r) => r.status === 'fulfilled'),
      503,
      'Chưa gửi được toàn bộ lời nhắc.',
    )
  }
  await expirePending(store, now)
  await sendReturnReminders(env, now)
  const waitlist = await notifyWaitlist(env, now, 5)
  return { ok: true, waitlist }
}

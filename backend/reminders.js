import { createRemoteJWKSet, jwtVerify } from 'jose'
import { members, stage } from './group.js'
const waiting = b => members(b).filter(id => ['offered', 'accepted'].includes(stage(b, id)))
import { expirePending } from './orders.js'
import { check } from './auth.js'
import { alertTechnician } from './push.js'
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
  const waitlist = await notifyWaitlist(env, now, 5)
  return { ok: true, waitlist }
}

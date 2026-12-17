import { check, derive, limit } from './auth.js'
import { members, stage } from './group.js'

function eligible(b, id, now) {
  return (
    b.status === 'confirmed' &&
    !b.paidAt &&
    !(b.change?.expiresAt > now) &&
    members(b).includes(id) &&
    stage(b, id) === 'arrived' &&
    now >= b.start_at - 900000 &&
    now < b.end_at
  )
}

async function code(env, b, id) {
  const arrival =
    id === b.detail.techId ? b.progressTimes?.arrived : b.teamProgress?.[id]?.times?.arrived
  const bytes = await derive(
    env,
    JSON.stringify(['start-v1', b.id, b.customer, id, b.start_at, arrival]),
  )
  return String(new DataView(bytes.buffer).getUint32(0) % 1000000).padStart(6, '0')
}

export async function guestCodes(env, b, now) {
  return Promise.all(
    members(b)
      .filter((id) => eligible(b, id, now))
      .map(async (id) => ({
        name: b.detail.groupAssignments?.find((x) => x.techId === id)?.name ?? b.technician,
        techId: id,
        code: await code(env, b, id),
        expires: b.end_at,
      })),
  )
}

export async function verifyStart(env, b, id, value, now) {
  check(eligible(b, id, now), 409, 'Ngoài giờ bắt đầu ca. Hãy liên hệ điều phối.')
  await limit(env, 'start:' + b.id + ':' + id, 5, 300000, now)
  check(
    value === (await code(env, b, id)),
    400,
    'Sai mã. Xem mã 6 số trong Lịch của tôi trên máy khách.',
  )
}

export async function ownerStart(store, user, { id, revision, techId, reason }, now) {
  check(
    typeof id === 'string' &&
      /^[0-9a-f-]{36}$/.test(id) &&
      typeof reason === 'string' &&
      reason.trim().length >= 5 &&
      reason.length <= 180,
    400,
    'Nhập lý do từ 5 đến 180 ký tự.',
  )
  await store.begin()
  const key = 'bookings/' + id
  const b = await store.get(key)
  check(
    b && b.updated_at === revision && eligible(b, techId, now),
    409,
    'Ca không còn đủ điều kiện.',
  )
  if (techId === b.detail.techId) {
    b.progress = 'started'
    b.progressTimes = { ...b.progressTimes, started: now }
  } else {
    const p = b.teamProgress[techId]
    p.stage = 'started'
    p.times = { ...p.times, started: now }
  }
  b.updated_at = Math.max(now, revision + 1)
  await store.save(
    [key, b, true],
    [
      'audit/' + crypto.randomUUID(),
      {
        actor: user.email,
        event: 'Bắt đầu ngoại lệ KTV ' + techId + ' · ' + reason.trim(),
        ref: id,
        at: now,
      },
      false,
    ],
  )
  return { ok: true }
}

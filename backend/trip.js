import { check } from './auth.js'
import { settings } from './business.js'

export async function trip(env, user, id, role, body, now) {
  const row = await env.store.get('bookings/' + id)
  check(
    row?.status === 'confirmed' &&
      !row.paidAt &&
      row.end_at > now &&
      !['offered', 'refused', 'finished'].includes(row.progress) &&
      row.progress,
    404,
    'Bản đồ chưa mở.',
  )
  const config = await settings(env)
  const tech = config.staff.find((t) => t.active && t.id === row.detail.techId)
  check(
    role === 'owner' ||
      (role === 'guest'
        ? row.customer === user.id
        : role === 'team' && !!tech?.loginEmail && tech.loginEmail === user.email),
    403,
    'Bạn không tham gia ca này.',
  )
  const key = 'tripPoints/' + id
  const started = row.progressTimes?.travel
  if (body) {
    check(
      role === 'team' && row.mode === 'home' && row.progress === 'travel' && started,
      409,
      'Chỉ chia sẻ khi đang di chuyển.',
    )
    if (body.stop === true) {
      const prior = await env.store.snapshot(key)
      if (prior && prior.data.session === body.session)
        await env.store.commit([[key, null, prior.time]])
      return []
    }
    const { lat, lng } = body
    check(
      Number.isFinite(lat) && Math.abs(lat) <= 85 && Number.isFinite(lng) && Math.abs(lng) <= 180,
      400,
      'Vị trí không hợp lệ.',
    )
    const session = typeof body.session === 'string' ? body.session.slice(0, 36) : ''
    await env.store.commit([
      [
        key,
        {
          lat,
          lng,
          at: now,
          started,
          tech: tech.id,
          session,
          generation: tech.pushGeneration ?? '',
        },
      ],
    ])
  }
  const position = row.progress === 'travel' ? await env.store.get(key) : null
  const spa = config.spas.find((s) => s.id === row.detail.spaId)
  const points = []
  function add(label, p, at) {
    if (Number.isFinite(p?.lat) && Number.isFinite(p?.lng))
      points.push({ label, lat: p.lat, lng: p.lng, ...(at ? { at } : {}) })
  }
  if (row.mode === 'home') add('Điểm hẹn của khách', row)
  else add(spa?.name || 'Tiệm', spa)
  if (
    position &&
    tech?.loginEmail &&
    (position.generation ?? '') === (tech.pushGeneration ?? '') &&
    position.started === started &&
    position.tech === tech?.id &&
    position.at > now - 120000
  )
    add('KTV đang di chuyển', position, position.at)
  return points
}

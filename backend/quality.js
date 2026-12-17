import { check } from './auth.js'
import { field } from './business.js'
import { deliver } from './push.js'

// Always derive identities from the confirmed assignment, never from a submitted name.
export function reviewers(b) {
  const d = b.detail || {}
  return d.groupAssignments?.length
    ? d.groupAssignments
    : [{ techId: d.techId ?? null, name: b.technician, image: d.techImage ?? null }]
}

export async function submitReview(env, id, user, body, now) {
  const store = env.store
  const [r, b] = await Promise.all([store.get('receipts/' + id), store.get('bookings/' + id)])
  check(
    r &&
      b?.customer === user &&
      b.status === 'confirmed' &&
      b.end_at <= now &&
      b.end_at > now - 30 * 86400000,
    409,
    'Chưa hoàn thành, đã đánh giá hoặc đã quá hạn.',
  )
  const techId = body.techId === undefined ? (r.tech_id ?? null) : body.techId
  const member = reviewers(b).find((m) => m.techId === techId)
  check(member, 400, 'Kỹ thuật viên không thuộc lịch hẹn.')
  const reviews =
    r.reviews ??
    (r.stars
      ? [
          {
            tech_id: r.tech_id ?? null,
            tech: r.tech,
            stars: r.stars,
            comment: r.comment,
            reviewed_at: r.reviewed_at,
          },
        ]
      : [])
  check(
    !reviews.some((x) => x.tech_id === techId),
    409,
    'Chưa hoàn thành, đã đánh giá hoặc đã quá hạn.',
  )
  const scores = {}
  for (const key of ['skill', 'attitude', 'punctuality', 'hygiene']) {
    const value = body.scores?.[key]
    if (value == null) continue
    check(Number.isInteger(value) && value >= 1 && value <= 5, 400, 'Chọn từ 1 đến 5 sao.')
    scores[key] = value
  }
  check(body.again == null || typeof body.again === 'boolean', 400, 'Lựa chọn không hợp lệ.')
  const entry = {
    tech_id: techId,
    tech: member.name || r.tech,
    stars: body.stars,
    scores,
    again: body.again ?? null,
    spaComment: b.mode==='spa' ? field(body.spaComment,0,500,'nhận xét cho tiệm') : '',
    ...(body.publicNote ? { publicNote: field(body.publicNote, 1, 240, 'chia sẻ công khai') } : {}),
    comment: field(body.comment, 0, 500, 'nội dung'),
    reviewed_at: now,
  }
  const all = [...reviews, entry]
  const summary = all.map((x) => ({ techId: x.tech_id, stars: x.stars }))
  // Keep the indexed stars field for the existing Firestore query.
  const stars = Math.round((all.reduce((n, x) => n + x.stars, 0) / all.length) * 10) / 10
  await store.save(
    ['receipts/' + id, { ...r, stars, reviews: all, reviewed_at: now }, true],
    ['bookings/' + id, { ...b, stars, reviewedTechs: summary }, true],
  )
  if (entry.stars <= 3) {
    await deliver(
      env,
      'owner',
      'Có đánh giá ' + entry.stars + '/5 sao. Mở mục Đánh giá để xem chi tiết.',
      'reviews',
    ).catch(() => console.error('Không gửi được cảnh báo đánh giá'))
  }
  return { booking: id }
}

export async function favoriteTechs(store, user, body) {
  const key = 'favoriteTechs/' + user
  const snap = await store.snapshot(key)
  const items = snap?.data.items ?? []
  if (!body) return items
  check(
    Number.isSafeInteger(body.techId) && typeof body.enabled === 'boolean',
    400,
    'KTV không hợp lệ.',
  )
  const next = items.filter((x) => x.techId !== body.techId)
  if (body.enabled) {
    check(
      typeof body.booking === 'string' && /^[a-f0-9-]{36}$/.test(body.booking),
      400,
      'Kiểm tra lịch hẹn.',
    )
    const b = await store.get('bookings/' + body.booking)
    check(b?.customer === user && b.paidAt, 403, 'Kiểm tra lịch hẹn.')
    const m = reviewers(b).find((x) => x.techId === body.techId)
    check(m && next.length < 100, 400, 'KTV không hợp lệ.')
    next.unshift({
      techId: m.techId,
      name: m.name,
      image: m.image,
      mode: b.mode,
      area: b.area,
      service: b.service,
      duration: b.duration,
      spaId: m.spaId ?? b.detail?.spaId ?? null,
    })
  }
  await store.commit([[key, { items: next }, snap?.time ?? false]])
  return next
}

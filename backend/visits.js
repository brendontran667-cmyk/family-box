import { check } from './auth.js'
import { settings } from './business.js'
import { availableTimes } from './matching.js'
import { timestamp } from '../src/booking.ts'
import { anyStage } from './group.js'
import { addonAllowed } from '../src/service-rules.ts'

export function extraLines(c, b) {
  const extras = b.extras ?? []
  check(
    Array.isArray(extras) &&
      extras.length <= 4 &&
      (!extras.length || ((b.partySize ?? b.groupSize ?? 1) === 1 && c.staff.length > 0)),
    400,
    'Chỉ ghép tối đa 5 dịch vụ cho một khách.',
  )
  const ids = new Set([b.service])
  return extras.map((line) => {
    const s = c.services.find((x) => x.id === line?.service)
    const i = s?.minutes.indexOf(line?.duration)
    check(
      s?.active &&
        addonAllowed(c.services.find(x => x.id === b.service), s, b.mode) &&
        !ids.has(s.id) &&
        s.unit !== 'cặp' &&
        i >= 0 &&
        s[b.mode + 'Available'] !== false,
      400,
      'Dịch vụ thêm không hợp lệ hoặc đã có trong đơn.',
    )
    const spa = b.mode === 'spa' ? c.spas[b.spaId] : null
    check(!spa || spa.services.includes(s.id), 409, 'Tiệm không cung cấp dịch vụ thêm.')
    ids.add(s.id)
    const price =
      spa?.prices?.find((p) => p.service === s.id && p.duration === line.duration)?.price ??
      s[b.mode][i]
    check(Number.isSafeInteger(price) && price >= 0, 400, 'Chưa có giá dịch vụ.')
    return { service: s.id, duration: line.duration, name: s.name, price }
  })
}
export async function extendVisit(env, user, id, input, now) {
  const store = env.store,
    key = 'bookings/' + id,
    row = await store.get(key)
  check(
    row &&
      row.customer === user.id &&
      ['confirmed', 'pending'].includes(row.status) &&
      !row.paidAt &&
      !row.detail?.series &&
      !(row.change?.expiresAt > now) &&
      !row.redemption &&
      row.start_at > now &&
      !anyStage(row, ['travel', 'arrived', 'started', 'finished']) &&
      input.previous === row.price,
    409,
    'Ca đã thay đổi hoặc không thể thêm dịch vụ.',
  )
  const c = await settings(env),
    b = { ...row, ...row.detail }
  const old = b.extras ?? []
  const last = extraLines(c, { ...b, extras: [...old, input.line] }).at(-1)
  check(last.price === input.amount, 409, 'Giá đã đổi. Vui lòng xem lại.')
  const extras = [...old, last],
    duration = b.duration + last.duration,
    end = row.start_at + duration * 60000
  const slots = await availableTimes(
    env,
    c,
    { ...b, extras, duration, primaryDuration: b.primaryDuration ?? b.duration },
    now,
    b.lat == null ? null : b,
    id,
  )
  check(
    slots[0]?.options.some((x) => x.techId === (b.techId ?? b.preferred) && x.spaId === b.spaId),
    409,
    'Không đủ thời gian, phòng hoặc KTV phù hợp.',
  )
  const mine = await store.query('bookings', 'customer', 'EQUAL', user.id)
  check(
    !mine.some(
      (x) =>
        x.id !== id &&
        ['confirmed', 'pending'].includes(x.status) &&
        x.start_at < end &&
        x.end_at > row.start_at,
    ),
    409,
    'Trùng lịch khác của bạn.',
  )
  await store.save(
    [
      key,
      {
        ...row,
        duration,
        end_at: end,
        price: b.price + last.price,
        updated_at: now,
        detail: {
          ...row.detail,
          extras,
          label: b.label + ' + ' + last.name,
          primaryDuration: b.primaryDuration ?? b.duration,
          basePrice: (b.basePrice ?? b.price) + last.price,
        },
      },
      true,
    ],
    [
      'audit/' + crypto.randomUUID(),
      {
        at: now,
        actor: 'Khách',
        event: 'Đồng ý thêm ' + last.name + ' · ' + last.price + 'đ',
        ref: id,
      },
      false,
    ],
  )
  return { ok: true }
}
export async function weekly(env, customer, b, now, create) {
  check(
    typeof b.requestKey === 'string' &&
      /^[0-9a-f-]{36}$/.test(b.requestKey) &&
      Number.isInteger(b.weeks) &&
      b.weeks >= 2 &&
      b.weeks <= 8 &&
      !b.extras?.length &&
      !b.pointsUse &&
      !b.promoCode &&
      (b.partySize ?? 1) === 1 &&
      Number.isFinite(timestamp(b.day, '00:00')),
    400,
    'Lặp 2–8 tuần cho một khách, một dịch vụ, không kèm ưu đãi.',
  )
  const store = env.store,
    changes = [],
    rows = []
  const prior = (await store.query('bookings', 'customer', 'EQUAL', customer)).filter(
    (x) => x.detail?.series === b.requestKey,
  )
  if (prior.length) return { series: prior.map((x) => x.day) }
  const staged = { ...env, store: { ...store, save: async (...writes) => changes.push(...writes) } }
  for (let i = 0; i < b.weeks; i++) {
    const day = new Date(Date.parse(b.day + 'T00:00:00Z') + i * 604800000)
      .toISOString()
      .slice(0, 10)
    try {
      const result = await create(
        staged,
        customer,
        { ...b, day, requestKey: i ? crypto.randomUUID() : b.requestKey },
        now,
        { id: b.requestKey, index: i },
      )
      rows.push(result.day)
    } catch (e) {
      if (e.status) e.message = day + ' · ' + e.message
      throw e
    }
  }
  check(
    changes.length === b.weeks && changes.every(([k]) => k.startsWith('bookings/')),
    409,
    'Hãy kiểm tra lại chuỗi lịch.',
  )
  await store.save(...changes)
  return { series: rows }
}

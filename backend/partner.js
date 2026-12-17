import { check, limit } from './auth.js'
import { field, settings, saveSettings, toMinutes } from './business.js'
import { nextId } from './records.js'
import { list, decide, collect } from './orders.js'
import { move, observe } from './phase4.js'
import { working } from './matching.js'
import { outstanding } from './settlements.js'
import { roleFor } from './access.js'
import { deliver, pushSettings, partnerChannel } from './push.js'

const denied = 'Tài khoản chưa được cấp quyền cho tiệm này.'
const valid = (ok, message = 'Kiểm tra thông tin đã nhập.') => check(ok, 400, message)
const pick = (row, keys) =>
  Object.fromEntries(
    keys
      .split(' ')
      .filter((k) => Object.hasOwn(row, k))
      .map((k) => [k, row[k]]),
  )
const calendar = 'open close week off shifts'
const profile = 'name image bio years services ' + calendar
const shopFields = 'name address phone lat lng rooms image logo gallery accepting ' + calendar
const belongs = (b, id) => b?.mode === 'spa' && b.detail?.spaId === id
const available = (c) => c.services.filter((s) => s.active && s.spaAvailable !== false)
const audit = (user, event, ref, now) => [
  'audit/' + crypto.randomUUID(),
  { actor: user.email, event, ref, at: now },
  false,
]
const matchId = (id) => typeof id === 'string' && /^[0-9a-f-]{36}$/.test(id)
const isDate = (d) =>
  typeof d === 'string' &&
  /^\d{4}-\d\d-\d\d$/.test(d) &&
  Number.isFinite(Date.parse(d)) &&
  new Date(d).toISOString().slice(0, 10) === d
function validSchedule(x) {
  const clock = (v) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v)
  const hours = (s) => clock(s.open) && clock(s.close) && s.open < s.close
  valid(
    hours(x) &&
      Array.isArray(x.week) &&
      x.week.length &&
      x.week.every((n) => Number.isInteger(n) && n >= 0 && n < 7),
    'Kiểm tra ngày và giờ mở cửa.',
  )
  valid(Array.isArray(x.off) && x.off.length <= 366 && x.off.every(isDate), 'Kiểm tra ngày nghỉ.')
  valid(
    Array.isArray(x.shifts) &&
      x.shifts.length <= 100 &&
      x.shifts.every((s) => s && isDate(s.day) && hours(s)),
    'Kiểm tra ca theo ngày.',
  )
  x.shifts = x.shifts.map((s) => pick(s, 'day open close'))
}
const photo = (key, old) =>
  valid(
    typeof key === 'string' && (!key || key === old || key.startsWith('data:image/')),
    'Chọn lại ảnh của tiệm.',
  )
function validateServices(ids, c) {
  const allowed = new Set(available(c).map((x) => x.id))
  valid(
    Array.isArray(ids) &&
      ids.length > 0 &&
      ids.length === new Set(ids).size &&
      ids.every((id) => allowed.has(id)),
    'Chọn ít nhất một dịch vụ tại spa.',
  )
}
function staffView(t, s) {
  const p = s.profiles?.find((v) => v.id === t.id)
  return {
    ...pick(t, profile),
    ...pick(p ?? {}, profile),
    id: t.id,
    paused: t.paused || !!p?.paused,
    linked: !!t.loginEmail,
    globalPause: !!t.paused,
  }
}
async function dashboard(env, c, s, user, now) {
  const [all, receipts, proposals] = await Promise.all([
    list(env, null, now, true),
    env.store.query('receipts', 'spa_id', 'EQUAL', s.id),
    env.store.query('serviceProposals', 'spaId', 'EQUAL', s.id),
  ])
  const orders = all
    .filter((b) => b.mode === 'spa' && b.spaId === s.id)
    .map((b) => ({
      ...pick(
        b,
        'id day hour start_at end_at name phone label price duration status updated_at paidAt groupSize groupAssignments teamProgress progress technician preferred change refusal suggested',
      ),
      options: (b.options ?? []).filter((o) => o.spaId === s.id).map((o) => pick(o, 'techId name')),
    }))
  const income = receipts
    .filter((r) => r.mode === 'spa' && r.spa_id === s.id)
    .map((r) => ({
      ...pick(
        r,
        'booking day paid_at service tech tech_id amount tip tech_amount spa_amount platform returnFee holder settled_at transfers splits due',
      ),
      balances: Object.fromEntries(['tech', 'spa', 'platform'].map((p) => [p, outstanding(r, p)])),
      reviews: (r.reviews ?? (r.stars ? [r] : [])).map((v) =>
        pick(v, 'tech tech_id stars scores again reviewed_at reply spaComment'),
      ),
    }))
    .sort((a, b) => b.paid_at - a.paid_at)
  const people = new Map()
  for (const b of all)
    if (b.mode === 'spa' && b.spaId === s.id && b.paidAt && b.customer)
      people.set(b.customer, (people.get(b.customer) || 0) + 1)
  const zone = c.areas.find((a) => a.id === s.area)
  return {
    version: c.version,
    email: user.email,
    area: zone?.name,
    shop: { ...pick(s, shopFields + ' id services prices') },
    services: available(c).map((v) => pick(v, 'id name minutes spa unit category')),
    staff: c.staff
      .filter(
        (t) =>
          t.active && t.spas.includes(s.id) && !s.profiles?.find((p) => p.id === t.id)?.removed,
      )
      .map((t) => staffView(t, s)),
    orders,
    income,
    proposals,
    customers: people.size,
    returning: [...people.values()].filter((v) => v > 1).length,
  }
}
async function configure(env, c, s, body, now, user) {
  check(body.version === c.version, 409, 'Dữ liệu đã thay đổi. Hãy tải lại.')
  const data = body.data
  valid(data && typeof data === 'object')
  const future = (await env.store.query('bookings', 'end_at', 'GREATER_THAN', now)).filter(
    (b) => belongs(b, s.id) && ['confirmed', 'pending'].includes(b.status),
  )
  const conflicts = 'Thay đổi ảnh hưởng lịch đang có. Hãy xử lý lịch trước.'
  if (body.action === 'shop') {
    const changes = pick(data, shopFields)
    for (const k of ['image', 'logo']) if (k in changes) photo(changes[k], s[k])
    if ('gallery' in changes) {
      valid(Array.isArray(changes.gallery) && changes.gallery.length <= 8)
      for (const key of changes.gallery) photo(key, (s.gallery ?? []).includes(key) ? key : null)
    }
    if ('accepting' in changes) valid(typeof changes.accepting === 'boolean')
    if ('phone' in changes)
      valid(typeof changes.phone === 'string' && /^[0-9 +().-]{0,24}$/.test(changes.phone))
    for (const k of ['lat', 'lng'])
      if (k in changes && changes[k] != null)
        valid(Number.isFinite(changes[k]) && Math.abs(changes[k]) <= (k === 'lat' ? 85 : 180))
    if ('lat' in changes || 'lng' in changes)
      valid(
        (changes.lat == null) === (changes.lng == null),
        'Điền cả hai tọa độ hoặc để trống cả hai.',
      )
    const oldRooms = s.rooms
    Object.assign(s, { shifts: [], ...s, ...changes })
    validSchedule(s)
    for (const b of future) {
      check(working(s, b.day, b.hour, toMinutes(b.hour) + b.duration), 409, conflicts)
      if (s.rooms < oldRooms)
        check(
          future
            .filter((x) => x.start_at <= b.start_at && x.end_at + c.setup * 60000 > b.start_at)
            .reduce((n, x) => n + (x.detail.groupSize || 1), 0) <= s.rooms,
          409,
          conflicts,
        )
    }
  } else if (body.action === 'services') {
    validateServices(data.services, c)
    check(
      future.every((b) => data.services.includes(b.service)),
      409,
      conflicts,
    )
    valid(
      Array.isArray(data.prices) &&
        data.prices.every(
          (p) =>
            p &&
            data.services.includes(p.service) &&
            c.services.find((x) => x.id === p.service)?.minutes.includes(p.duration),
        ),
    )
    s.services = data.services
    s.prices = data.prices.map((p) => pick(p, 'service duration price'))
  } else {
    const create = body.action === 'addStaff'
    const t = create
      ? null
      : c.staff.find((t) => t.id === data.id && t.active && t.spas.includes(s.id))
    check(create || t, 403, denied)
    const id = create ? nextId(c, 'staff') : t.id
    const old = s.profiles?.find((p) => p.id === id)
    check(!old?.removed, 403, denied)
    const assigned = future.filter(
      (b) =>
        (b.detail.groupAssignments ?? b.detail.groupTechs ?? []).some((m) => m.techId === id) ||
        b.detail.techId === id ||
        b.detail.preferred === id,
    )
    const p = { id, removed: body.action === 'removeStaff' }
    if (p.removed) check(!assigned.length, 409, conflicts)
    else {
      Object.assign(p, {
        shifts: [],
        off: [],
        ...pick(data, profile),
        paused: data.paused === true,
      })
      p.name = field(p.name, 1, 80, 'tên KTV')
      p.bio = field(p.bio, 0, 300, 'giới thiệu')
      valid(Number.isInteger(p.years) && p.years >= 0 && p.years <= 65)
      if (p.image !== undefined) photo(p.image, old?.image ?? t?.image)
      validateServices(p.services, c)
      validSchedule(p)
      check(
        assigned.every(
          (b) =>
            !p.paused &&
            p.services.includes(b.service) &&
            working({ ...p, active: true }, b.day, b.hour, toMinutes(b.hour) + b.duration),
        ),
        409,
        conflicts,
      )
      if (create) {
        const zone = c.areas.find((a) => a.id === s.area)
        c.staff.push({
          ...pick(p, profile),
          id,
          spas: [s.id],
          areas: [s.area],
          active: true,
          home: false,
          share: null,
          phone: '',
          loginEmail: '',
          lat: zone.lat,
          lng: zone.lng,
        })
      }
    }
    if (create) delete p.image
    if (p.removed && (t.home || t.spas.length > 1)) t.spas = t.spas.filter((sid) => sid !== s.id)
    else if (p.removed) t.active = false
    s.profiles = [...(s.profiles ?? []).filter((x) => x.id !== id), ...(p.removed ? [] : [p])]
  }
  const save = env.store.save
  env.store.save = (...writes) =>
    save(...writes, audit(user, 'Đối tác · ' + body.action, 'spa-' + s.id, now))
  await saveSettings(env, c)
  return { ok: true }
}
export async function proposals(store, body, user, now) {
  if (!body) return store.query('serviceProposals')
  valid(matchId(body.id) && ['accepted', 'declined'].includes(body.status))
  const key = 'serviceProposals/' + body.id
  const old = await store.get(key)
  check(old?.status === 'pending', 409, 'Đề xuất đã được xử lý.')
  await store.save(
    [key, { ...old, status: body.status, note: field(body.note, 0, 240, 'phản hồi') }, true],
    audit(user, 'Xử lý đề xuất', body.id, now),
  )
  return { ok: true }
}
export async function partner(env, user, body, now, push = false) {
  const store = env.store
  if (body && !push) await store.begin()
  const role = await roleFor(store, user.email)
  check(role?.role === 'partner', 403, denied)
  const c = await settings(env),
    s = c.spas.find((x) => x.active && x.id === role.spaId)
  check(s, 403, denied)
  if (push) return pushSettings(env, user, partnerChannel(role), body, now)
  if (!body) return dashboard(env, c, s, user, now)
  check(body.spaId === s.id, 403, denied)
  await limit(env, 'partner:' + user.id, 90, 600000, now)
  const { action, id } = body
  if (['shop', 'services', 'staff', 'addStaff', 'removeStaff'].includes(action))
    return configure(env, c, s, body, now, user)
  if (action === 'propose') {
    const key = crypto.randomUUID()
    const request = {
      id: key,
      spaId: s.id,
      name: field(body.name, 2, 120, 'tên dịch vụ'),
      description: field(body.description, 2, 500, 'nội dung'),
      at: now,
      status: 'pending',
    }
    await store.save(
      ['serviceProposals/' + key, request, false],
      audit(user, 'Đề xuất dịch vụ', key, now),
    )
    return { ok: true }
  }
  valid(matchId(id))
  const b = await store.get('bookings/' + id)
  check(belongs(b, s.id), 403, denied)
  if (action === 'reply') {
    const r = await store.get('receipts/' + id)
    check(r?.spa_id === s.id && r.mode === 'spa', 403, denied)
    const reviews =
      r.reviews ?? (r.stars ? [pick(r, 'stars tech tech_id reviewed_at comment')] : [])
    const v = reviews.find((v) => v.tech_id === body.techId)
    check(v && !v.reply, 409, 'Không tìm thấy đánh giá hoặc đã trả lời.')
    v.reply = field(body.text, 1, 500, 'phản hồi')
    const replies = [...(b.partnerReplies ?? []), { techId: v.tech_id, text: v.reply }]
    await store.save(
      ['receipts/' + id, { ...r, reviews }, true],
      ['bookings/' + id, { ...b, partnerReplies: replies }, true],
      audit(user, 'Phản hồi đánh giá', id, now),
    )
    await deliver(env, 'u-' + b.customer, 'Tiệm đã phản hồi đánh giá của bạn.').catch(() => {})
    return { ok: true }
  }
  check(body.revision === b.updated_at, 409, 'Lịch đã thay đổi. Hãy tải lại.')
  observe(env, '/partner/' + id + '/' + action, user.email, now)
  if (action === 'collect')
    return collect(env, id, { holder: 'spa', tip: body.tip, amount: body.amount }, now)
  if (action === 'move') return move(env, id, null, { approve: body.approve, ref: body.ref }, now)
  if (action === 'confirmed' || action === 'declined') {
    if (action === 'confirmed')
      check(
        c.staff.some((t) => t.active && t.id === body.techId && t.spas.includes(s.id)),
        403,
        denied,
      )
    return decide(env, id, { status: action, techId: body.techId, spaId: s.id }, now)
  }
  check(false, 403, denied)
}

import { reviewReminder } from './phase4.js'
import { check, limit } from './auth.js'
import { settings, saveSettings, toMinutes } from './business.js'
import { working } from './matching.js'
import { collect } from './orders.js'
import { deliver, pushSettings, technicianChannel } from './push.js'
import { dateOptions } from '../src/booking.ts'

import { outstanding, parties } from './settlements.js'
export const stages = {
  offered: 'Chờ KTV nhận',
  accepted: 'Đã nhận ca',
  travel: 'Đang di chuyển',
  arrived: 'Đã đến',
  started: 'Đang thực hiện',
  finished: 'Đã hoàn thành',
  refused: 'KTV từ chối · Cần phân lại',
}
const next = {
  offered: ['accepted', 'refused'],
  accepted: ['travel', 'arrived'],
  travel: ['arrived'],
  arrived: ['started'],
  started: ['finished'],
}
const error = 'Lịch đã thay đổi. Hãy tải lại.'
const assigned = (b, t) => b.status === 'confirmed' && b.detail?.techId === t.id
const state = (b) => (b.paidAt ? 'finished' : b.progress || 'offered')
function appointment(b, now) {
  const stage = state(b)
  const visible = !['offered', 'finished'].includes(stage) && b.end_at > now - 3600000
  return {
    id: b.id,
    revision: b.updated_at,
    day: b.day,
    hour: b.hour,
    start: b.start_at,
    end: b.end_at,
    stage,
    change: !!b.change,
    mode: b.mode,
    area: b.area,
    service: b.detail.label,
    duration: b.duration,
    price: b.price,
    paid: !!b.paidAt,
    place: b.mode === 'spa' ? b.venue : visible ? b.address : null,
    ...(visible ? { name: b.name, phone: b.phone, lat: b.lat, lng: b.lng } : {}),
  }
}
async function dashboard(env, c, t, now) {
  const [bookings, receipts] = await Promise.all([
    env.store.query('bookings', 'end_at', 'GREATER_THAN', now - 7 * 86400000),
    env.store.query('receipts', 'tech_id', 'EQUAL', t.id),
  ])
  const orders = bookings
    .filter((b) => assigned(b, t))
    .sort((a, b) => a.start_at - b.start_at)
    .map((b) => appointment(b, now))
  return {
    name: t.name,
    brand: c.brand,
    city: c.city,
    dispatchPhone: c.phone,
    ready: !t.paused,
    version: c.version,
    orders,
    calendar: { open: t.open, close: t.close, week: t.week, off: t.off, shifts: t.shifts },
    income: receipts
      .filter((r) => r.tech_id === t.id)
      .sort((a, b) => b.paid_at - a.paid_at)
      .map((r) => ({
        id: r.booking,
        day: r.day,
        service: r.service,
        commission: r.tech_amount - r.tip,
        tip: r.tip,
        amount: r.tech_amount,
        settled: r.settled_at,
        due: r.due,
        holder: r.holder,
        payable:
          r.holder === 'tech'
            ? Object.keys(parties).reduce((sum, p) => sum + outstanding(r, p), 0)
            : 0,
        receivable: r.holder && r.holder !== 'tech' ? outstanding(r, 'tech') : 0,
      })),
  }
}
function record(user, event, ref, now) {
  return ['audit/' + crypto.randomUUID(), { actor: user.email, event, at: now, ref }, false]
}
async function calendar(env, c, t, body, now) {
  const { day, open, close, kind } = body
  check(
    dateOptions(now, 60).includes(day) && ['off', 'shift', 'reset'].includes(kind),
    400,
    'Chọn ngày trong 60 ngày tới.',
  )
  t.off = t.off.filter((d) => d !== day)
  t.shifts = t.shifts.filter((s) => s.day !== day)
  if (kind === 'off') t.off.push(day)
  if (kind === 'shift') {
    const time = (x) => typeof x === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(x)
    check(
      time(open) && time(close) && open < close && open >= c.open && close <= c.close,
      400,
      'Chọn ca trong giờ hoạt động ' + c.open + ' – ' + c.close + '.',
    )
    t.shifts.push({ day, open, close })
  }
  const busy = await env.store.query('bookings', 'end_at', 'GREATER_THAN', now)
  check(
    !busy.some(
      (b) =>
        assigned(b, t) && b.day === day && !working(t, day, b.hour, toMinutes(b.hour) + b.duration),
    ),
    409,
    'Đã có lịch trong ca này. Hãy liên hệ điều phối trước khi đổi ca.',
  )
}
export async function technician(env, user, path, body, now) {
  const store = env.store
  if (body && path !== '/team/push') await store.begin()
  const c = await settings(env)
  const t = c.staff.find((s) => s.active && s.loginEmail === user.email)
  check(t, 403, 'Email chưa được liên kết với hồ sơ KTV đang hoạt động. Hãy liên hệ chủ spa.')
  if (path === '/team/push')
    return pushSettings(env, user, await technicianChannel(env, t), body, now)
  if (!body && path === '/team') return dashboard(env, c, t, now)
  check(body && path === '/team', 404, 'Yêu cầu không hợp lệ.')
  await limit(env, 'team:' + user.id, 60, 600000, now)
  const action = body.action
  const save = store.save
  if (['ready', 'calendar'].includes(action)) {
    check(body.version === c.version, 409, 'Ca làm đã thay đổi. Hãy tải lại.')
    if (action === 'ready') {
      check(typeof body.ready === 'boolean', 400, 'Kiểm tra trạng thái.')
      t.paused = !body.ready
    } else await calendar(env, c, t, body, now)
    store.save = (...writes) =>
      save(
        ...writes,
        record(
          user,
          action === 'ready'
            ? t.paused
              ? 'Tạm ngừng nhận lịch'
              : 'Mở nhận lịch'
            : 'Đổi ca ' + body.day,
          'KTV-' + t.id,
          now,
        ),
      )
    await saveSettings(env, c)
    return { ok: true }
  }
  check(typeof body.id === 'string' && /^[0-9a-f-]{36}$/.test(body.id), 400, error)
  const key = 'bookings/' + body.id
  const b = await store.get(key)
  check(
    b && assigned(b, t) && b.updated_at === body.revision && !b.paidAt && !b.change,
    409,
    'Lịch không khả dụng hoặc có yêu cầu đổi giờ. Liên hệ điều phối.',
  )
  const previous = state(b)
  check(next[previous]?.includes(action), 409, error)
  check(
    b.end_at > now || ['started', 'arrived', 'travel'].includes(previous),
    409,
    'Ca đã qua. Hãy liên hệ điều phối.',
  )
  if (['travel', 'arrived', 'started'].includes(action))
    check(b.start_at - now <= 7200000, 409, 'Chỉ cập nhật hành trình trong hai giờ trước ca.')
  if (action === 'started')
    check(b.start_at - now <= 15 * 60000, 409, 'Chỉ bắt đầu sớm tối đa 15 phút.')
  if (action === 'finished')
    check(now >= b.end_at, 409, 'Chưa hết thời lượng. Nếu kết thúc sớm hãy báo điều phối.')
  const row = {
    ...b,
    updated_at: now,
    progress: action,
    progressTimes: { ...b.progressTimes, [action]: now },
  }
  if (action === 'refused') {
    const reason = typeof body.reason === 'string' ? body.reason.trim() : ''
    check(reason.length >= 2 && reason.length <= 180, 400, 'Nhập lý do từ chối.')
    const { techId, techShare, spaShare, ...rest } = b.detail
    Object.assign(row, {
      status: 'pending',
      technician: null,
      technician_key: null,
      venue: null,
      venue_key: null,
      refusal: { techId: t.id, name: t.name, reason },
      detail: { ...rest, preferred: null, suggested: null },
    })
  }
  const audit = record(user, stages[action], b.id, now)
  if (action === 'finished') {
    check(['tech', 'desk'].includes(body.payment), 400, 'Xác nhận ai thu tiền.')
    if (body.payment === 'tech') {
      check(body.amount === b.price, 400, 'Số tiền thu phải bằng giá dịch vụ.')
      store.save = (...writes) =>
        save(...writes.map((w) => (w[0] === key ? [key, { ...row, paidAt: now }, true] : w)), audit)
      await collect(env, b.id, { amount: body.amount, tip: body.tip, holder: 'tech' }, now)
    } else await save([key, { ...row, deskCollection: true }, true], audit)
  } else await save([key, row, true], audit)
  {
    const message =
      action === 'refused'
        ? 'Spa đang phân công lại kỹ thuật viên.'
        : action === 'finished' && body.payment === 'tech'
          ? reviewReminder(row)
          : stages[action]
    await Promise.allSettled([
      deliver(env, 'owner', stages[action]),
      deliver(env, 'u-' + b.customer, message),
    ])
  }
  return { ok: true }
}

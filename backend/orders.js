import { timestamp, services } from '../src/booking.ts'
import { check, limit } from './auth.js'
import { settings, field } from './business.js'
import {
  availableTimes,
  candidates,
  distance,
  normalize,
  schedule,
  venueName,
  validateSearch,
} from './matching.js'

const fields = 'id,mode,area,service,duration,day,hour,price,status,technician,venue,address,detail'
const versionSQL = 'COALESCE((SELECT version FROM business WHERE id=1),0)=?'
function unpack(row) {
  const { detail, ...b } = row
  const d = JSON.parse(detail || '{}')
  return { ...b, ...d, label: d.label || services[b.service]?.name || 'Dịch vụ' }
}
function serviceArea(c, b) {
  const zone = c.areas.find(
    (a) => a.active && a.name === b.area && (b.areaId == null || b.areaId === a.id),
  )
  if (zone && (b.lat == null || distance(zone, b) <= zone.radius)) return zone
}
export async function list(env, customer, now, all = false) {
  await env.DB.prepare('DELETE FROM bookings WHERE end_at<?')
    .bind(now - 30 * 86400000)
    .run()
  const extra = `,(SELECT paid_at FROM receipts WHERE booking=bookings.id) AS paidAt,
 (SELECT stars FROM reviews WHERE booking=bookings.id) AS stars`
  if (customer) {
    const result = await env.DB.prepare(
      `SELECT ${fields}${extra} FROM bookings WHERE customer=? ORDER BY created_at DESC LIMIT 100`,
    )
      .bind(customer)
      .all()
    return result.results.map((row) => {
      const { techShare, spaShare, ...safe } = unpack(row)
      return safe
    })
  }
  const sql = `SELECT ${fields},name,phone,lat,lng,start_at,end_at${extra} FROM bookings WHERE `
  const result = all
    ? await env.DB.prepare(sql + '1 ORDER BY start_at DESC').all()
    : await env.DB.prepare(
        sql + "status IN ('pending','confirmed') AND start_at>? ORDER BY start_at,created_at",
      )
        .bind(now)
        .all()
  const c = await settings(env)
  const busy = await schedule(env, now, now + 32 * 86400000)
  return result.results.map((row) => {
    const b = unpack(row)
    if (b.status === 'pending' && b.start_at > now) {
      const area = serviceArea(c, b)
      b.options =
        area?.active && c.services[b.service]?.active
          ? candidates(c, b, busy, b.lat == null ? null : b, area.id)
          : []
    }
    return b
  })
}
export async function create(env, customer, b, now) {
  const { mode, area, service, duration, day, hour, requestKey } = b
  check(
    typeof requestKey === 'string' && /^[0-9a-f-]{36}$/.test(requestKey),
    400,
    'Thiếu mã yêu cầu.',
  )
  const previous = async () => {
    const row = await env.DB.prepare(
      `SELECT ${fields} FROM bookings WHERE customer=? AND request_key=?`,
    )
      .bind(customer, requestKey)
      .first()
    if (row) {
      const { techShare, spaShare, ...safe } = unpack(row)
      return safe
    }
  }
  const existing = await previous()
  if (existing) return existing
  await limit(env, 'submit:' + customer, 12, 3600000, now)
  const c = await settings(env)
  check(
    b.version === c.version || (b.version == null && c.version === 0),
    409,
    'Bảng dịch vụ đã thay đổi. Vui lòng tải lại trang.',
  )
  const zone = validateSearch(c, b, now)
  const item = c.services[service]
  if (mode === 'spa' && c.spas.length)
    check(Number.isInteger(b.spaId) && c.spas[b.spaId]?.active, 400, 'Vui lòng chọn tiệm.')
  const override =
    mode === 'spa'
      ? c.spas[b.spaId]?.prices.find((p) => p.service === service && p.duration === duration)
      : null
  const total = override?.price ?? item[mode][item.minutes.indexOf(duration)]
  check(total === b.price, 409, 'Giá đã thay đổi. Vui lòng tải lại trang.')
  const name = field(b.name, 2, 80, 'họ tên')
  const phone = field(b.phone, 9, 20, 'số điện thoại').replace(/[ .-]/g, '').replace(/^\+84/, '0')
  check(/^0[35789]\d{8}$/.test(phone), 400, 'Hãy nhập số di động Việt Nam gồm 10 chữ số.')
  const home = mode === 'home'
  const address = home ? field(b.address, 6, 200, 'địa chỉ') : null
  const pin = home && (b.lat != null || b.lng != null)

  check(
    typeof hour === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(hour),
    400,
    'Kiểm tra giờ đặt.',
  )
  const options = (await availableTimes(env, c, b, now, pin ? b : null))[0]?.options
  check(
    options?.length,
    c.staff.length || c.spas.length ? 409 : 400,
    'Giờ này không còn trống. Hãy chọn lại.',
  )
  const chosen = options.find((o) => b.techId == null || o.techId === b.techId)
  check(
    chosen && (b.spaId == null || chosen.spaId === b.spaId),
    409,
    'Kỹ thuật viên hoặc spa không còn trống.',
  )
  const spa = c.spas[chosen.spaId]
  const detail = JSON.stringify({
    label: item.name,
    photo: item.photo,
    city: c.city,
    areaId: zone.id,
    spaId: chosen.spaId,
    suggested: chosen.name ?? null,
    preferred: chosen.techId,
    requestedVenue: spa ? venueName(spa) : null,
    policy: { early: c.early, late: c.late, fee: c.fee, lateFee: c.lateFee },
  })
  const start = timestamp(day, hour)
  const end = start + duration * 60000
  // Recheck capacity in the INSERT itself so two concurrent submissions cannot race.
  await env.DB.prepare(
    `INSERT INTO bookings
    (id,customer,request_key,mode,area,service,duration,day,hour,start_at,end_at,price,name,phone,address,lat,lng,created_at,updated_at,detail)
    SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?
    ,? WHERE ${versionSQL} AND NOT EXISTS (SELECT 1 FROM bookings WHERE customer=? AND status IN ('pending','confirmed') AND start_at<? AND end_at>?)
    AND (SELECT COUNT(*) FROM bookings WHERE customer=? AND status='pending' AND start_at>?)<3
    ON CONFLICT(customer,request_key) DO NOTHING`,
  )
    .bind(
      crypto.randomUUID(),
      customer,
      requestKey,
      mode,
      area,
      service,
      duration,
      day,
      hour,
      start,
      end,
      total,
      name,
      phone,
      address,
      pin ? b.lat : null,
      pin ? b.lng : null,
      now,
      now,
      detail,
      c.version,
      customer,
      end,
      start,
      customer,
      now,
    )
    .run()
  const result = await previous()
  check(
    result,
    409,
    'Lịch bị trùng, cấu hình đã đổi hoặc đủ 3 yêu cầu chờ duyệt. Vui lòng tải lại.',
  )
  return result
}
export async function cancel(env, customer, id, now) {
  const result = await env.DB.prepare(
    `UPDATE bookings SET status='cancelled',updated_at=?
    WHERE customer=? AND id=? AND status IN ('pending','confirmed') AND start_at>? RETURNING id`,
  )
    .bind(now, customer, id, now)
    .first()
  check(result, 409, 'Lịch đã thay đổi hoặc đã qua. Hãy tải lại danh sách.')
  return result
}

export async function decide(env, id, body, now) {
  const reject = body.status === 'declined'
  check(reject || body.status === 'confirmed', 400, 'Trạng thái không hợp lệ.')
  const row = await env.DB.prepare(
    "SELECT * FROM bookings WHERE id=? AND status='pending' AND start_at>?",
  )
    .bind(id, now)
    .first()
  check(row, 409, 'Đơn đã thay đổi hoặc quá giờ.')
  if (reject) {
    const result = await env.DB.prepare(
      "UPDATE bookings SET status='declined',updated_at=? WHERE id=? AND status='pending' RETURNING id",
    )
      .bind(now, id)
      .first()
    check(result, 409, 'Đơn đã thay đổi.')
    return result
  }
  const c = await settings(env)
  const b = unpack(row)
  const zone = serviceArea(c, b)
  check(
    zone && c.services[b.service]?.active,
    409,
    'Địa chỉ ngoài khu vực phục vụ hoặc dịch vụ đang tạm ngừng.',
  )
  const options = candidates(
    c,
    b,
    await schedule(env, b.start_at, b.end_at),
    b.lat == null ? null : b,
    zone.id,
  )
  const o = options.find(
    (x) => x.techId === (body.techId ?? null) && x.spaId === (body.spaId ?? null),
  )
  check(o, 409, 'Không còn ca phù hợp hoặc bị trùng lịch.')
  const tech = c.staff.find((t) => t.id === o.techId),
    spa = c.spas[o.spaId]
  const technician = tech?.name ?? field(body.technician, 2, 90, 'tên kỹ thuật viên')
  const venue =
    b.mode === 'home'
      ? null
      : spa
        ? venueName(spa)
        : field(body.venue, 8, 200, 'tên và địa chỉ spa')
  const detail = JSON.stringify({
    ...JSON.parse(row.detail || '{}'),
    techId: o.techId,
    spaId: o.spaId,
    techShare: tech?.share ?? c.share,
    spaShare: spa?.share ?? 0,
  })
  const gap = c.setup * 60000,
    travel = c.travel * 60000
  // Approval, room capacity, shift version and travel conflicts are checked in one write.
  const result = await env.DB.prepare(
    `UPDATE bookings SET status='confirmed',technician=?,venue=?,technician_key=?,venue_key=?,updated_at=?,detail=?
 WHERE id=? AND status='pending' AND ${versionSQL} AND NOT EXISTS (
 SELECT 1 FROM bookings AS busy WHERE busy.status='confirmed'
 AND (busy.technician_key=? OR json_extract(busy.detail,'$.techId')=?)
 AND busy.end_at + CASE WHEN busy.mode='home' OR ?='home' THEN ? ELSE ? END > ?
 AND busy.start_at - CASE WHEN busy.mode='home' OR ?='home' THEN ? ELSE ? END < ?)
 AND (SELECT COUNT(*) FROM bookings AS rooms WHERE rooms.status='confirmed' AND rooms.mode='spa'
 AND (rooms.venue_key=? OR json_extract(rooms.detail,'$.spaId')=?) AND rooms.end_at+?>? AND rooms.start_at-?<?)<?
 RETURNING id`,
  )
    .bind(
      technician,
      venue,
      normalize(technician),
      normalize(venue),
      now,
      detail,
      id,
      c.version,
      normalize(technician),
      o.techId,
      b.mode,
      travel,
      gap,
      b.start_at,
      b.mode,
      travel,
      gap,
      b.end_at,
      normalize(venue),
      o.spaId,
      gap,
      b.start_at,
      gap,
      b.end_at,
      spa?.rooms ?? 1,
    )
    .first()
  check(result, 409, 'Cấu hình, phòng hoặc ca đã thay đổi. Vui lòng tải lại.')
  return result
}
export async function collect(env, id, body, now) {
  const row = await env.DB.prepare(
    "SELECT * FROM bookings WHERE id=? AND status='confirmed' AND end_at<=?",
  )
    .bind(id, now)
    .first()
  check(row, 409, 'Chỉ ghi nhận đơn đã xác nhận và đã qua giờ kết thúc.')
  const b = unpack(row)
  check(
    Number.isInteger(body.tip) && body.tip >= 0 && body.tip <= 100000000 && body.amount === b.price,
    400,
    'Hãy kiểm tra số tiền và tip.',
  )
  const rate = b.techShare ?? (await settings(env)).share
  const tech = Math.round((b.price * rate) / 100)
  const spa = Math.round((b.price * (b.spaShare ?? 0)) / 100)
  const day = new Date(now + 7 * 3600000).toISOString().slice(0, 10)
  const record = await env.DB.prepare(
    `INSERT INTO receipts
 (booking,day,paid_at,mode,service,area,tech,tech_id,venue,spa_id,amount,tip,tech_amount,spa_amount,platform)
 VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(booking) DO NOTHING RETURNING booking`,
  )
    .bind(
      id,
      day,
      now,
      b.mode,
      b.label,
      b.area,
      b.technician,
      b.techId ?? null,
      b.venue,
      b.spaId ?? null,
      b.price,
      body.tip,
      tech + body.tip,
      spa,
      b.price - tech - spa,
    )
    .first()
  check(record, 409, 'Đơn đã ghi thu.')
  return record
}
export async function settle(env, id, now) {
  const result = await env.DB.prepare(
    'UPDATE receipts SET settled_at=? WHERE booking=? AND settled_at IS NULL RETURNING booking',
  )
    .bind(now, id)
    .first()
  check(result, 409, 'Không có phiếu thu chưa đối soát.')
  return result
}
export async function review(env, id, user, body, now) {
  check(
    Number.isInteger(body.stars) && body.stars >= 1 && body.stars <= 5,
    400,
    'Chọn từ 1 đến 5 sao.',
  )
  const result = await env.DB.prepare(
    `INSERT INTO reviews (booking,stars,comment,created_at)
 SELECT id,?,?,? FROM bookings JOIN receipts ON id=receipts.booking
 WHERE customer=? AND id=? AND status='confirmed' AND end_at<=? AND end_at>?
 ON CONFLICT(booking) DO NOTHING RETURNING booking`,
  )
    .bind(
      body.stars,
      field(body.comment, 0, 500, 'nội dung'),
      now,
      user,
      id,
      now,
      now - 30 * 86400000,
    )
    .first()
  check(result, 409, 'Chưa hoàn thành, đã đánh giá hoặc đã quá hạn.')
  return result
}
export async function report(env, month) {
  check(/^\d{4}-(0[1-9]|1[0-2])$/.test(month), 400, 'Chọn tháng.')
  return (
    await env.DB.prepare(
      `SELECT receipts.*,stars,comment FROM receipts LEFT JOIN reviews USING(booking)
 WHERE day>=? AND day<=? ORDER BY paid_at DESC`,
    )
      .bind(month + '-01', month + '-31')
      .all()
  ).results
}
export async function cancelByOwner(env, id, now) {
  const row = await env.DB.prepare(
    `UPDATE bookings SET status='cancelled',updated_at=?
 WHERE id=? AND status='confirmed' AND NOT EXISTS(SELECT 1 FROM receipts WHERE booking=bookings.id) RETURNING id`,
  )
    .bind(now, id)
    .first()
  check(row, 409, 'Đơn đã thay đổi hoặc đã ghi thu.')
  return row
}

import { available, price, timestamp, validPoint } from '../src/booking.ts'
import { check, limit } from './auth.js'

const fields = 'id,mode,area,service,duration,day,hour,price,status,technician,venue,address'
function field(input, min, max, label) {
  const value = typeof input === 'string' ? input.normalize('NFC').trim().replace(/\s+/g, ' ') : ''
  check(
    value.length >= min && value.length <= max && !/[\u0000-\u001f]/.test(value),
    400,
    'Kiểm tra ' + label + '.',
  )
  return value
}
export async function list(env, customer, now) {
  // Keep contact information for up to 30 days after the appointment, purged on access.
  await env.DB.prepare('DELETE FROM bookings WHERE end_at<?')
    .bind(now - 30 * 86400000)
    .run()
  if (customer)
    return (
      await env.DB.prepare(
        `SELECT ${fields} FROM bookings WHERE customer=? ORDER BY created_at DESC LIMIT 100`,
      )
        .bind(customer)
        .all()
    ).results
  return (
    await env.DB.prepare(
      `SELECT ${fields},name,phone,lat,lng FROM bookings
    WHERE status IN ('pending','confirmed') AND start_at>? ORDER BY start_at,created_at`,
    )
      .bind(now)
      .all()
  ).results
}
export async function create(env, customer, b, now) {
  const { mode, area, service, duration, day, hour, requestKey } = b
  check(
    typeof requestKey === 'string' && /^[0-9a-f-]{36}$/.test(requestKey),
    400,
    'Thiếu mã yêu cầu.',
  )
  const previous = () =>
    env.DB.prepare(`SELECT ${fields} FROM bookings WHERE customer=? AND request_key=?`)
      .bind(customer, requestKey)
      .first()
  const existing = await previous()
  if (existing) return existing
  await limit(env, 'submit:' + customer, 12, 3600000, now)
  check(available(b, now), 400, 'Giờ hoặc dịch vụ không hợp lệ. Hãy chọn lại lịch.')
  const total = price(service, mode, duration)
  check(total === b.price, 409, 'Giá đã thay đổi. Vui lòng tải lại trang.')
  const name = field(b.name, 2, 80, 'họ tên')
  const phone = field(b.phone, 9, 20, 'số điện thoại').replace(/[ .-]/g, '').replace(/^\+84/, '0')
  check(/^0[35789]\d{8}$/.test(phone), 400, 'Hãy nhập số di động Việt Nam gồm 10 chữ số.')
  const home = mode === 'home'
  const address = home ? field(b.address, 6, 200, 'địa chỉ') : null
  const pin = home && (b.lat != null || b.lng != null)
  if (pin)
    check(validPoint(b.lat, b.lng), 400, 'Ghim nằm ngoài khu vực phục vụ. Vui lòng chọn lại.')
  const start = timestamp(day, hour)
  const end = start + duration * 60000
  // Recheck capacity in the INSERT itself so two concurrent submissions cannot race.
  await env.DB.prepare(
    `INSERT INTO bookings
    (id,customer,request_key,mode,area,service,duration,day,hour,start_at,end_at,price,name,phone,address,lat,lng,created_at,updated_at)
    SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?
    WHERE NOT EXISTS (SELECT 1 FROM bookings WHERE customer=? AND status IN ('pending','confirmed') AND start_at<? AND end_at>?)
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
    'Bạn đã có lịch trùng giờ hoặc đủ 3 yêu cầu chờ duyệt. Hãy kiểm tra Lịch hẹn của tôi.',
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
  const b = await env.DB.prepare(
    "SELECT * FROM bookings WHERE id=? AND status='pending' AND start_at>?",
  )
    .bind(id, now)
    .first()
  check(b, 409, 'Đơn đã thay đổi hoặc quá giờ.')
  const tech = reject ? null : field(body.technician, 2, 90, 'tên kỹ thuật viên')
  const venue = reject || b.mode === 'home' ? null : field(body.venue, 8, 200, 'tên và địa chỉ spa')
  const normalize = (v) => v?.toLocaleLowerCase('vi') ?? null
  const techKey = normalize(tech),
    venueKey = normalize(venue)
  // One room per venue for now. A technician needs 45 min for travel, 15 min at a spa.
  const result = await env.DB.prepare(
    `UPDATE bookings SET status=?, technician=?,venue=?,technician_key=?,venue_key=?,updated_at=?
    WHERE id=? AND status='pending' AND NOT EXISTS (
      SELECT 1 FROM bookings AS busy WHERE busy.status='confirmed' AND (
        (busy.technician_key=? AND busy.end_at + CASE WHEN busy.mode='home' OR ?='home' THEN 2700000 ELSE 900000 END > ?
          AND busy.start_at - CASE WHEN busy.mode='home' OR ?='home' THEN 2700000 ELSE 900000 END < ?)
        OR (busy.venue_key=? AND busy.end_at+900000>? AND busy.start_at-900000<?)
      )
    ) RETURNING id`,
  )
    .bind(
      body.status,
      tech,
      venue,
      techKey,
      venueKey,
      now,
      id,
      techKey,
      b.mode,
      b.start_at,
      b.mode,
      b.end_at,
      venueKey,
      b.start_at,
      b.end_at,
    )
    .first()
  check(result, 409, 'Đơn đã thay đổi hoặc kỹ thuật viên, phòng spa bị trùng lịch.')
  return result
}

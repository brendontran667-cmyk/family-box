import { timestamp, dateOptions } from '../src/booking.ts'
import { check } from './auth.js'
import { toMinutes } from './business.js'
import { primaryAllowed } from '../src/service-rules.ts'

export const normalize = (s) =>
  s?.normalize('NFC').toLowerCase().trim().replace(/\s+/g, ' ') ?? null
import {km as distance} from './allocation.js'
export {distance}
export const venueName = (s) => s.name + ' · ' + s.address
export function validateSearch(c, b, now) {
  const area = c.areas.find((a) => a.active && a.name === b.area)
  const service = c.services.find((s) => s.id === b.service)
  check(c.accepting, 409, 'Đang tạm ngừng nhận lịch.')
  check(
    area &&
      Number.isInteger(b.service) &&
      service?.active &&
      primaryAllowed(service, b.mode) &&
      service?.[b.mode + 'Available'] !== false &&
      (service.unit !== 'cặp' || b.partySize === 2) &&
      service.minutes.includes(b.primaryDuration??b.duration) &&
      ['home', 'spa'].includes(b.mode) &&
      dateOptions(now, c.days).includes(b.day),
    400,
    'Dịch vụ, khu vực hoặc ngày đã thay đổi. Hãy tải lại trang.',
  )
  return area
}
export function working(p, day, hour, end) {
  if (!p.active || p.off.includes(day)) return false
  const shifts = p.shifts?.filter((s) => s.day === day) ?? []
  if (shifts.length) return shifts.some((s) => hour >= s.open && end <= toMinutes(s.close))
  return (
    p.week.includes(new Date(day + 'T00:00Z').getUTCDay()) &&
    hour >= p.open &&
    end <= toMinutes(p.close)
  )
}
export async function schedule(env, from, to) {
  if (env.store) {
    const [rows, holds] = await Promise.all([
      env.store.query('bookings', 'end_at', 'GREATER_THAN', from - 86400000),
      env.store.query('holds', 'start_at', 'GREATER_THAN', from - 86400000),
    ])
    const booked = rows
      .filter((b) => b.status === 'confirmed' && b.start_at < to + 86400000)
      .map((b) => ({ ...b, ...b.detail }))
    const reserved = holds
      .filter(
        (hold) =>
          hold.expires_at > Date.now() && hold.start_at < to + 86400000 && hold.end_at > from - 86400000,
      )
      .map((hold) => ({ ...hold, status: 'confirmed' }))
    return [...booked, ...reserved]
  }
  return (
    await env.DB.prepare(
      `SELECT day,mode,start_at,end_at,technician_key,venue_key,
 json_extract(detail,'$.techId') AS techId,json_extract(detail,'$.spaId') AS spaId
 FROM bookings WHERE status='confirmed' AND end_at>? AND start_at<?`,
    )
      .bind(from - 86400000, to + 86400000)
      .all()
  ).results
}
export function candidates(c, b, busy, point, areaId) {
  const home = b.mode === 'home'
  const start = timestamp(b.day, b.hour),
    end = toMinutes(b.hour) + b.duration
  const overlaps = (other) => {
    const gap = 60000 * (home || other.mode === 'home' ? c.travel : c.setup)
    return other.start_at < start + b.duration * 60000 + gap && other.end_at + gap > start
  }
  const near = busy.filter(overlaps)
  const places =
    home || !c.spas.length
      ? [null]
      : c.spas.filter(
          (s) =>
            (b.spaId == null || b.spaId === s.id) &&
            s.area === areaId &&
            s.services.includes(b.service) && (b.extras??[]).every(x=>s.services.includes(x.service)) &&
            working(s, b.day, b.hour, end) &&
            near.filter(
              (o) =>
                o.mode === 'spa' && (o.spaId === s.id || o.venue_key === normalize(venueName(s))),
            ).length + (b.partySize ?? b.groupSize ?? 1) <= s.rooms,
        )
  const options = []
  for (const spa of places) {
    if (!c.staff.length) {
      options.push({ spaId: spa?.id ?? null, techId: null })
      continue
    }
    for (const original of c.staff) {
      const profile=spa?.profiles?.find(p=>p.id===original.id)
      if(profile?.removed||profile?.paused||original.paused||!original.active||original.off.includes(b.day))continue
      if(profile&&original.shifts?.some(x=>x.day===b.day)&&!working(original,b.day,b.hour,end))continue
      const t=profile?{...original,...profile}:original
      if (
        t.paused ||
        !t.areas.includes(areaId) ||
        !t.services.includes(b.service) || !(b.extras??[]).every(x=>t.services.includes(x.service)&&c.services.some(s=>s.active&&s.id===x.service&&s.minutes.includes(x.duration)&&s[b.mode+'Available']!==false)) ||
        !working(t, b.day, b.hour, end) ||
        (home ? !t.home : !spa || !t.spas.includes(spa.id)) ||
        near.some((o) => o.techId === t.id || o.technician_key === normalize(t.name))
      )
        continue
      options.push({
        spaId: spa?.id ?? null,
        techId: t.id,
        name: t.name,
        image: t.image,
        bio:
          t.bio ||
          'Dịch vụ phụ trách · ' +
            c.services
              .filter((s) => s.active && t.services.includes(s.id))
              .map((s) => s.name)
              .join(', '),
        years: t.years,
        km: home && point ? distance(t, point) : null,
      })
    }
  }
  return options.sort((a, b) => (a.km ?? 0) - (b.km ?? 0))
}
export async function availableTimes(env, c, b, now, point, excludeId) {
  const area = validateSearch(c, b, now)
  if (point)
    check(
      Number.isFinite(point.lat) &&
        Number.isFinite(point.lng) &&
        Math.abs(point.lat) <= 85 &&
        Math.abs(point.lng) <= 180 &&
        distance(area, point) <= area.radius,
      400,
      'Ghim nằm ngoài bán kính phục vụ.',
    )
  const start = timestamp(b.day, '00:00')
  const busy = (await schedule(env, start, start + 86400000)).filter(
    (x) => !excludeId || (x.id !== excludeId && x.booking !== excludeId),
  )
  const result = []
  for (let i = toMinutes(c.open); i + b.duration <= toMinutes(c.close); i += c.step) {
    const hour = String(Math.floor(i / 60)).padStart(2, '0') + ':' + String(i % 60).padStart(2, '0')
    if (
      (b.hour && b.hour !== hour) ||
      timestamp(b.day, hour) < now + (b.mode === 'home' ? c.homeLead : c.spaLead) * 60000
    )
      continue
    const options = candidates(c, { ...b, hour }, busy, point, area.id)
      .filter(o=>excludeId||o.spaId==null||c.spas[o.spaId]?.accepting!==false)
    if (options.length) result.push({ hour, options })
  }
  return result
}
export async function availability(env, c, b, now) {
  const result = await availableTimes(env, c, {...b,primaryDuration:undefined,extras:[]}, now)
  const ratings = env.store
    ? await ratingsFor(env.store)
    : (
        await env.DB.prepare(
          `SELECT tech_id,COUNT(*) AS count,ROUND(AVG(stars),1) AS stars
 FROM receipts JOIN reviews USING(booking) WHERE tech_id IS NOT NULL GROUP BY tech_id`,
        ).all()
      ).results
  const lookup = new Map(ratings.map((r) => [r.tech_id, r]))
  for (const slot of result)
    for (const option of slot.options) {
      const rating = lookup.get(option.techId)
      if (rating) Object.assign(option, { rating: rating.stars, count: rating.count })
    }
  return { version: c.version, slots: result }
}

export async function ratingsFor(store) {
  const map = new Map()
  for (const r of await store.query('receipts', 'stars', 'GREATER_THAN', 0)) {
    for (const item of r.reviews ?? [r]) {
      if (item.tech_id == null) continue
      const x = map.get(item.tech_id) ?? { tech_id: item.tech_id, count: 0, stars: 0 }
      x.count++
      x.stars += item.stars
      map.set(item.tech_id, x)
    }
  }
  return [...map.values()].map((r) => ({ ...r, stars: Math.round((r.stars * 10) / r.count) / 10 }))
}

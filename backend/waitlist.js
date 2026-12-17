import { check } from './auth.js'
import { settings } from './business.js'
import { availableTimes, validateSearch } from './matching.js'
import { timestamp } from '../src/booking.ts'
import { deliver } from './push.js'

function groupFits(slot, row, c) {
  if (row.techId != null && !slot.options.some(option => option.techId === row.techId)) return false
  const size = row.partySize ?? 1
  if (size <= 1) return true
  const bySpa = new Map()
  for (const option of slot.options) {
    if (option.techId == null) continue
    const key = row.mode === 'spa' ? option.spaId : null
    const techs = bySpa.get(key) ?? new Set()
    techs.add(option.techId)
    bySpa.set(key, techs)
  }
  return [...bySpa].some(([spaId, techs]) =>
    techs.size >= size &&
    (row.mode !== 'spa' || (c.spas.find((spa) => spa.id === spaId)?.rooms ?? 0) >= size),
  )
}

export async function listWaitlist(store, customer, now) {
  const rows = await store.query('waitlists', 'customer', 'EQUAL', customer)
  return rows
    .filter((row) => row.expires_at > now && !row.notified_at)
    .sort((a, b) => a.created_at - b.created_at)
    .map(({ id, mode, area, service, duration, day, hour, partySize, spaId,techId,created_at }) => ({
      id,
      mode,
      area,
      service,
      duration,
      day,
      hour,
      partySize,spaId,techId,
      created_at,
    }))
}

export async function addWaitlist(env, customer, body, now) {
  const store = env.store
  const devices = await store.get('pushDevices/u-' + customer)
  check(devices?.devices?.some((item) => typeof item === 'string'), 400, 'Hãy bật thông báo trên ứng dụng trước khi theo dõi giờ trống.')
  const c = await settings(env)
  const { mode, area, service, duration, day, hour, spaId, techId, partySize = 1 } = body
  check(Number.isInteger(partySize) && partySize >= 1 && partySize <= 4, 400, 'Nhóm đặt tối đa 4 khách.')
  const query = { mode, area, service, duration, day, hour: hour || '', spaId, techId, partySize }
  validateSearch(c, query, now)
  check(
    hour == null || hour === '' || (typeof hour === 'string' && /^\d\d:\d\d$/.test(hour)),
    400,
    'Kiểm tra giờ hẹn.',
  )
  check(
    day === new Date(day + 'T00:00:00Z').toISOString().slice(0, 10),
    400,
    'Chọn ngày cần theo dõi.',
  )
  if(hour)check(/^([01]\d|2[0-3]):[0-5]\d$/.test(hour)&&timestamp(day,hour)>now,400,'Chọn giờ chưa qua.')
  const available = await availableTimes(env, c, query, now)
  check(
    !available.some((slot) => (!hour || slot.hour === hour) && groupFits(slot, query, c)),
    409,
    'Hiện đã có giờ phù hợp. Hãy chọn giờ để đặt lịch.',
  )
  const prior = (await store.query('waitlists', 'customer', 'EQUAL', customer)).filter(
    (row) => row.expires_at > now && !row.notified_at,
  )
  const duplicate = prior.find(
    (row) =>
      row.mode === mode &&
      row.area === area &&
      row.service === service &&
      row.duration === duration &&
      row.day === day &&
      row.hour === (hour || '') &&
      row.spaId === (spaId ?? null) && (row.techId ?? null) === (techId ?? null) && row.partySize === partySize,
  )
  if (duplicate) return { id: duplicate.id, existing: true }
  check(prior.length < 5, 409, 'Bạn đang theo dõi tối đa 5 khung giờ.')
  const id = crypto.randomUUID()
  const row = {
    id,
    customer,
    mode,
    area,
    service,
    duration,
    day,
    hour: hour || '',
    spaId: spaId ?? null,
    techId: techId ?? null,
    partySize,
    created_at: now,
    expires_at: hour ? timestamp(day,hour) : timestamp(day, '23:59') + 60000,
    notified_at: null,
  }
  await store.save(['waitlists/' + id, row, false])
  return { id }
}

export async function removeWaitlist(store, customer, id) {
  const key = 'waitlists/' + id
  const row = await store.get(key)
  check(row?.customer === customer, 404, 'Không tìm thấy yêu cầu theo dõi.')
  await store.save([key, null, true])
  return { id }
}

export async function notifyWaitlist(env, now, maximum = 5) {
  const store = env.store
  const [c, rows] = await Promise.all([
    settings(env),
    store.query('waitlists', 'expires_at', 'GREATER_THAN', now),
  ])
  const eligible = rows
    .filter((row) => !row.notified_at)
    .sort((a, b) => a.created_at - b.created_at)
  // Rotate batches so a full first group cannot starve later requests.
  const offset=eligible.length?Math.floor(now/600000)*maximum%eligible.length:0
  const active=eligible.slice(offset).concat(eligible.slice(0,offset)).slice(0,maximum)
  const ready = []
  for (const row of active) {
    try { validateSearch(c,row,now) }
    catch(e){ if(e.status===400||e.status===409)continue;throw e }
    const slots = await availableTimes(
      env,
      c,
      { ...row, hour: row.hour || '' },
      now,
    )
    const slot = slots.find((item) => (!row.hour || item.hour === row.hour) && groupFits(item, row, c))
    if (slot) ready.push({ row, hour: slot.hour })
  }
  if (!ready.length) return { checked: active.length, sent: 0 }
  await store.begin()
  const writes = []
  for (const { row, hour } of ready) {
    const current = await store.snapshot('waitlists/' + row.id)
    if (!current || current.data.notified_at || current.data.expires_at <= now) continue
    writes.push([
      'waitlists/' + row.id,
      { ...current.data, notified_at: now, available_hour: hour },
      current.time,
    ])
  }
  if (!writes.length) return { checked: active.length, sent: 0 }
  await store.save(...writes)
  const sent = await Promise.allSettled(
    writes.map(([, row]) =>
      deliver(
        env,
        'u-' + row.customer,
        'Có giờ massage phù hợp vào ' + row.available_hour + ' ngày ' + row.day + '. Mở TN Spa để đặt lịch.',
      ),
    ),
  )
  return { checked: active.length, sent: sent.filter((result) => result.status === 'fulfilled').length }
}

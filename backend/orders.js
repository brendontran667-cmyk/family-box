import {metrics,prioritize,finalize} from './club.js'
import {extraLines} from './visits.js'
import { guestCodes } from './start.js'
import { submitReview } from './quality.js'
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
import { quoteBooking } from './promotions.js'

const fields = 'created_at,id,mode,area,service,duration,day,hour,price,status,technician,venue,address,detail'
import { anyStage, stage } from './group.js'
const versionSQL = 'COALESCE((SELECT version FROM business WHERE id=1),0)=?'
function unpack(row) {
  const { detail, ...b } = row
  const d = typeof detail === 'string' ? JSON.parse(detail) : (detail ?? {})
  return { ...b, ...d, label: d.label || services[b.service]?.name || 'Dịch vụ' }
}
function serviceArea(c, b) {
  const zone = c.areas.find(
    (a) => a.active && a.name === b.area && (b.areaId == null || b.areaId === a.id),
  )
  if (zone && (b.lat == null || distance(zone, b) <= zone.radius)) return zone
}
export async function list(env, customer, now, all = false) {
  if (env.store) {
    const rows = customer
      ? await forCustomer(env.store, customer)
      : await env.store.query('bookings', 'end_at', 'GREATER_THAN', now - 30 * 86400000)
    const recent = rows.filter((row) => row.end_at > now - 30 * 86400000 ||
      (customer && (row.remindDay || row.reminderSentAt > now - 7 * 86400000)))
    if (customer){
      const payout=recent.some(b=>b.status==='confirmed' && !b.paidAt)?await env.store.get('system/payout'):null
      return Promise.all(recent
        .sort((a, b) => b.created_at - a.created_at)
        .slice(0, 100)
        .map(async row => ({...forGuest(row, now),
          ...(payout?.enabled && row.status==='confirmed' && !row.paidAt ? {payout:{bank:payout.bank,account:payout.account,recipient:payout.recipient}}:{}),
          startCodes:await guestCodes(env,row,now)})))
    }
    const selected = all
      ? recent.sort((a, b) => b.start_at - a.start_at)
      : recent
          .filter((b) => ['pending', 'confirmed'].includes(b.status) && b.start_at > now)
          .sort((a, b) => a.start_at - b.start_at)
    const busy = recent.filter((b) => b.status === 'confirmed').map(unpack)
    const holds = await env.store.query('holds', 'end_at', 'GREATER_THAN', now - 86400000)
    busy.push(...holds.filter(h => h.expires_at > now))
    const c=await settings(env)
    const results=withOptions(selected,c,busy,now)
    if(results.some(b=>b.options?.length)){
      const stats=await metrics(env.store,c,now)
      for(const b of results)if(b.options)b.options=prioritize(b.options,stats)
    }
    return results
  }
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
      const { techShare, spaShare, returnFee, reminderPending, ...safe } = unpack(row)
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
  return withOptions(result.results, c, busy, now)
}
function withOptions(rows, c, busy, now) {
  return rows.map((row) => {
    const b = unpack(row)
    if (b.status === 'pending' && b.start_at > now) {
      const area = serviceArea(c, b)
      b.options =
        area?.active && c.services.some((s) => s.id === b.service && s.active)
          ? candidates(c, b, busy.filter(x => x.booking !== b.id), b.lat == null ? null : b, area.id).filter(x => !(b.groupSize > 1 && b.refusal?.techId === x.techId))
          : []
    }
    return b
  })
}
function forGuest(row, now = Date.now()) {
  const {
    id,
    mode,
    area,
    service,
    duration,
    day,
    hour,
    price,
    status,
    technician,
    venue,
    address,
    paidAt,
    stars,
    detail,
  } = row
  const { techShare, spaShare, returnFee, reminderPending, ...safe } = unpack({
    id,
    mode,
    area,
    service,
    duration,
    day,
    hour,
    price,
    status,
    technician,
    venue,
    address,
    paidAt,
    stars,
    detail,
  })
  return {
    ...safe,
    ...(row.redemption?{redemption:row.redemption}:{}),
    ...(safe.groupAssignments?.length > 1 ? {groupAssignments: safe.groupAssignments.map(x =>
      ({...x, stage: stage(row, x.techId)}))} : {}),
    partnerReplies:row.partnerReplies,
    ...(row.remindDay ? { remindDay: row.remindDay } : {}),
    expiredAt: row.expiredAt,
    reviewedTechs: row.reviewedTechs,
    created_at: row.created_at,
    progress: row.progress,
    change: row.change?.expiresAt > now
      ? { day: row.change.day, hour: row.change.hour, expiresAt: row.change.expiresAt }
      : null,
    moveNotice:
      row.change && row.change.expiresAt <= now
        ? 'Thời gian giữ giờ mới đã hết. Lịch cũ vẫn được giữ.'
        : row.moveNotice,
  }
}
function forCustomer(store, customer) {
  return store.query('bookings', 'customer', 'EQUAL', customer)
}
function allocateGroup(options, size, mode, c) {
  if (size === 1) return options.slice(0, 1)
  const groups = new Map()
  for (const option of options) {
    if (option.techId == null) continue
    const key = mode === 'spa' ? option.spaId : null
    const list = groups.get(key) ?? []
    if (!list.some((item) => item.techId === option.techId)) list.push(option)
    groups.set(key, list)
  }
  const selected = [...groups.entries()].find(([spaId, list]) =>
    list.length >= size &&
    (mode !== 'spa' || (c.spas.find((spa) => spa.id === spaId)?.rooms ?? 0) >= size),
  )?.[1]
  return selected?.slice(0, size) ?? []
}
import {share,allocation} from './allocation.js'
export async function create(env, customer, b, now,series=null) {
  b={...b,primaryDuration:undefined,groupSize:undefined,extras:env.store?b.extras??[]:[]}
  const { mode, area, service, duration:primaryDuration, day, hour, requestKey } = b
  check(
    typeof requestKey === 'string' && /^[0-9a-f-]{36}$/.test(requestKey),
    400,
    'Thiếu mã yêu cầu.',
  )
  if (env.store) check(b.terms === '2026-12-v2', 400, 'Hãy đọc và đồng ý điều khoản mới nhất.')
  const mine = env.store ? await forCustomer(env.store, customer) : null
  const previous = async () => {
    if (mine) {
      const prior = mine.find((row) => row.request_key === requestKey)
      return prior && forGuest(prior)
    }
    const row = await env.DB.prepare(
      `SELECT ${fields} FROM bookings WHERE customer=? AND request_key=?`,
    )
      .bind(customer, requestKey)
      .first()
    if (row) {
      const { techShare, spaShare, returnFee, reminderPending, ...safe } = unpack(row)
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
  if(series?.index)c.days+=series.index*7
  const duration=primaryDuration
  const zone = validateSearch(c, b, now)
  const extras=extraLines(c,b)
  const combined=duration+extras.reduce((n,x)=>n+x.duration,0)
  const partySize = b.partySize ?? 1
  check(Number.isInteger(partySize) && partySize >= 1 && partySize <= 4, 400, 'Nhóm đặt tối đa 4 khách.')
  const item = c.services.find((s) => s.id === service)
  if (mode === 'spa' && c.spas.length)
    check(Number.isInteger(b.spaId) && c.spas[b.spaId]?.active, 400, 'Vui lòng chọn tiệm.')
  const override =
    mode === 'spa'
      ? c.spas[b.spaId]?.prices.find((p) => p.service === service && p.duration === duration)
      : null
  const total = override?.price ?? item[mode][item.minutes.indexOf(duration)]
  const quote = env.store
    ? await quoteBooking(env, customer, b, now)
    : {
        basePrice: total,
        promoCode: '',
        promoDiscount: 0,
        pointsBalance: 0,
        pointsUsed: 0,
        pointsDiscount: 0,
        total,
      }
  check(
    (b.basePrice ?? b.price) === quote.basePrice && b.price === quote.total,
    409,
    'Giá, điểm thưởng hoặc mã khuyến mãi đã thay đổi. Vui lòng tải lại trang.',
  )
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
  const options = (await availableTimes(env, c, {...b,primaryDuration,duration:combined,extras}, now, pin ? b : null))[0]?.options
  check(
    options?.length,
    c.staff.length || c.spas.length ? 409 : 400,
    'Giờ này không còn trống. Hãy chọn lại.',
  )
  const assignments = allocateGroup(
    b.techId == null ? options : [
      ...options.filter(o=>o.techId===b.techId),
      ...options.filter(o=>o.techId!==b.techId),
    ],
    partySize,
    mode,
    c,
  )
  const chosen = assignments[0]
  check(
    chosen && (b.techId == null || chosen.techId === b.techId) && assignments.length === partySize && (b.spaId == null || chosen.spaId === b.spaId),
    409,
    'Kỹ thuật viên hoặc spa không còn trống.',
  )
  const spa = c.spas[chosen.spaId]
  const detail = JSON.stringify({
    reviewLocale: ['en','ko','zh-CN'].includes(b.reviewLocale) ? b.reviewLocale : 'vi',
    label: [item.name,...extras.map(x=>x.name)].join(' + '),
    ...(series?{series:series.id,week:series.index+1}:{}),
    ...(extras.length?{extras,primaryDuration}:{}),
    photo: item.photo,
    city: c.city,
    areaId: zone.id,
    spaId: chosen.spaId,
    requestedTech:b.techId??null,
    suggested: chosen.name ?? null,
    preferred: chosen.techId,
    groupSize: partySize,
    groupTechs: assignments.map((option) => ({
      techId: option.techId,
      name: option.name ?? null,
      image: option.image ?? null,
      spaId: option.spaId,
    })),
    basePrice: quote.basePrice,
    promoCode: quote.promoCode,
    promoDiscount: quote.promoDiscount,
    pointsUsed: quote.pointsUsed,
    pointsDiscount: quote.pointsDiscount,
    requestedVenue: spa ? venueName(spa) : null,
    policy: { early: c.early, late: c.late, fee: c.fee, lateFee: c.lateFee },
  })
  const start = timestamp(day, hour)
  const end = start + combined * 60000
  if (env.store) {
    const live = mine.filter((o) => ['pending', 'confirmed'].includes(o.status))
    check(
      !live.some((o) => o.start_at < end && o.end_at > start) &&
        live.filter((o) => o.status === 'pending' && o.start_at > now).length < 3,
      409,
      'Lịch bị trùng hoặc đã đủ 3 yêu cầu chờ duyệt.',
    )
    const row = {
      id: crypto.randomUUID(),
      customer,
      request_key: requestKey,
      terms: b.terms,
      acceptedAt: now,
      mode,
      area,
      service,
      duration:combined,
      day,
      hour,
      start_at: start,
      end_at: end,
      price: quote.total,
      name,
      phone,
      address,
      lat: pin ? b.lat : null,
      lng: pin ? b.lng : null,
      status: 'pending',
      technician: null,
      venue: null,
      created_at: now,
      updated_at: now,
      detail: JSON.parse(detail),
    }
    const writes = [['bookings/' + row.id, row, false]]
    if (quote.pointsUsed) {
      const profile = await env.store.snapshot('customers/' + customer)
      check(profile && profile.data.points >= quote.pointsUsed, 409, 'Điểm thưởng vừa thay đổi. Hãy thử lại.')
      writes.push([
        'customers/' + customer,
        { ...profile.data, points: profile.data.points - quote.pointsUsed },
        profile.time,
      ])
    }
    if (quote.promoCode) {
      const promo = await env.store.snapshot('promotions/' + quote.promoCode)
      check(promo?.data.active && (!promo.data.maxUses || promo.data.uses < promo.data.maxUses), 409, 'Mã đã hết lượt dùng.')
      writes.push([
        'promotions/' + quote.promoCode,
        { ...promo.data, uses: promo.data.uses + 1 },
        promo.time,
      ])
    }
    await env.store.save(...writes)
    if(!series&&partySize===1&&c.staff.length){
      try{
        const assigned=await automatic(env,row,now)
        if(assigned)return forGuest(assigned)
      }catch{console.warn('Giữ đơn chờ duyệt thủ công')}
    }
    return forGuest(row)
  }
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
  if (env.store) {
    const row = await env.store.get('bookings/' + id)
    check(
      row &&
        row.customer === customer &&
        !anyStage(row, ['started', 'finished']) &&
        ['pending', 'confirmed'].includes(row.status) &&
        row.start_at > now,
      409,
      'Lịch đã thay đổi hoặc đã qua. Hãy tải lại danh sách.',
    )
    return updateOrder(env.store, row, { status: 'cancelled' }, now)
  }
  const result = await env.DB.prepare(
    `UPDATE bookings SET status='cancelled',updated_at=?
    WHERE customer=? AND id=? AND status IN ('pending','confirmed') AND start_at>? RETURNING id`,
  )
    .bind(now, customer, id, now)
    .first()
  check(result, 409, 'Lịch đã thay đổi hoặc đã qua. Hãy tải lại danh sách.')
  return result
}

async function updateOrder(store, row, patch, now) {
  const writes = [['bookings/' + row.id, { ...row, ...patch, updated_at: now }, true]]
  if (patch.status || ('change' in patch && !patch.change)) {
    writes.push(['holds/' + row.id, null])
    const groupHolds = (await store.query('holds', 'booking', 'EQUAL', row.id)).filter(
      (hold) => hold.id !== row.id,
    )
    for (const hold of groupHolds) writes.push(['holds/' + hold.id, null])
  }
  if (['cancelled', 'declined'].includes(patch.status) && !row.paidAt) {
    if(row.redemption){
      const pass=await store.get('passes/'+row.redemption.id)
      if(pass?.hold===row.id)writes.push(['passes/'+pass.id,{...pass,hold:null},true])
      writes[0][1].redemption=null
    }
    const detail = row.detail ?? {}
    if (detail.pointsUsed) {
      const profile = await store.snapshot('customers/' + row.customer)
      if (profile)
        writes.push([
          'customers/' + row.customer,
          { ...profile.data, points: (profile.data.points ?? 0) + detail.pointsUsed },
          profile.time,
        ])
    }
    if (detail.promoCode) {
      const promo = await store.snapshot('promotions/' + detail.promoCode)
      if (promo)
        writes.push([
          'promotions/' + detail.promoCode,
          { ...promo.data, uses: Math.max(0, promo.data.uses - 1) },
          promo.time,
        ])
    }
  }
  await store.save(...writes)
  return { id: row.id }
}
async function hasPaidVisit(env, row, spaId) {
  if (row.mode !== 'spa' || spaId == null) return false
  if (env.store) {
    const history = await forCustomer(env.store, row.customer)
    return history.some(previous =>
      previous.id !== row.id && previous.mode === 'spa' && previous.status === 'confirmed' &&
      previous.paidAt && previous.paidAt <= row.created_at && previous.detail?.spaId === spaId)
  }
  return !!(await env.DB.prepare(
    `SELECT 1 FROM bookings b JOIN receipts r ON b.id=r.booking
     WHERE b.customer=? AND b.id<>? AND b.mode='spa' AND b.status='confirmed'
     AND r.spa_id=? AND r.paid_at<=? LIMIT 1`
  ).bind(row.customer, row.id, spaId, row.created_at).first())
}

export async function decide(env, id, body, now) {
  const reject = body.status === 'declined'
  check(reject || body.status === 'confirmed', 400, 'Trạng thái không hợp lệ.')
  const row = env.store
    ? await env.store.get('bookings/' + id)
    : await env.DB.prepare("SELECT * FROM bookings WHERE id=? AND status='pending' AND start_at>?")
        .bind(id, now)
        .first()
  check(row?.status === 'pending' && row.start_at > now, 409, 'Đơn đã thay đổi hoặc quá giờ.')
  if (row.change?.expiresAt <= now) row.change = null
  check(!row.change, 409, 'Hãy xử lý yêu cầu đổi giờ trước.')
  if (reject) {
    if (env.store) return updateOrder(env.store, row, { status: 'declined' }, now)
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
    zone && c.services.some((s) => s.id === b.service && s.active),
    409,
    'Địa chỉ ngoài khu vực phục vụ hoặc dịch vụ đang tạm ngừng.',
  )
  const busy = await schedule(env, b.start_at, b.end_at)
  const options = candidates(c, b, busy, b.lat == null ? null : b, zone.id)
  const o = options.find(
    (x) => x.techId === (body.techId ?? null) && x.spaId === (body.spaId ?? null),
  )
  check(o, 409, 'Không còn ca phù hợp hoặc bị trùng lịch.')
  const tech = c.staff.find((t) => t.id === o.techId),
    spa = c.spas[o.spaId]
  const technician = o.name ?? tech?.name ?? field(body.technician, 2, 90, 'tên kỹ thuật viên')
  const venue =
    b.mode === 'home'
      ? null
      : spa
        ? venueName(spa)
        : field(body.venue, 8, 200, 'tên và địa chỉ spa')
  const trial = spa?.returnTrialStart
  const start = trial && timestamp(trial, '00:00')
  const inTrial = !trial || (row.created_at >= start && row.created_at < start + 30 * 86400000)
  const returning = b.returnFee != null || (inTrial && await hasPaidVisit(env, row, o.spaId))
  const returnFee = returning ? (b.returnFee ?? c.returnFee ?? 5) : null
  const detail = JSON.stringify({
    ...(env.store ? row.detail : JSON.parse(row.detail || '{}')),
    techId: o.techId,
    spaId: o.spaId,
    ...(returning ? { returnFee } : {}),
    techShare: returning ? 50 : (tech?.share ?? c.share),
    spaShare: returning ? 50 - returnFee : (spa?.share ?? 0),
  })
  const gap = c.setup * 60000,
    travel = c.travel * 60000
  if (env.store) {
    let rooms = 0
    const size = row.detail?.groupSize ?? 1
    const preferred = new Set(row.detail?.groupTechs?.map(x => x.techId))
    const others = options.filter(x => x.spaId === o.spaId && x.techId != null &&
      x.techId !== o.techId && x.techId !== row.refusal?.techId)
      .sort((a,b) => Number(preferred.has(b.techId)) - Number(preferred.has(a.techId)))
    const selectedOptions = [o, ...others].slice(0, size)
    check(selectedOptions.length === size && (size === 1 || (o.techId != null && o.techId !== row.refusal?.techId)),
      409, 'Nhóm không còn đủ kỹ thuật viên tại cùng một địa điểm.')
    for (const other of busy) {
      const buffer = other.mode === 'home' || b.mode === 'home' ? travel : gap
      if (other.end_at + buffer > b.start_at && other.start_at - buffer < b.end_at) {
        check(
          other.technician_key !== normalize(technician) &&
            (o.techId == null || other.techId !== o.techId),
          409,
          'Kỹ thuật viên đã có lịch.',
        )
      }
      if (
        b.mode === 'spa' &&
        other.mode === 'spa' &&
        other.end_at + gap > b.start_at &&
        other.start_at - gap < b.end_at &&
        (other.venue_key === normalize(venue) || (o.spaId != null && other.spaId === o.spaId))
      )
        rooms++
    }
    check(b.mode !== 'spa' || rooms + size <= (spa?.rooms ?? 1), 409, 'Tiệm không đủ phòng cho cả nhóm.')
    for (const option of selectedOptions) {
      const memberTech = c.staff.find((item) => item.id === option.techId)
      for (const other of busy) {
        const buffer = other.mode === 'home' || b.mode === 'home' ? travel : gap
        if (other.end_at + buffer > b.start_at && other.start_at - buffer < b.end_at)
          check(
            other.technician_key !== normalize(memberTech?.name) && other.techId !== option.techId,
            409,
            'Một kỹ thuật viên trong nhóm vừa có lịch khác.',
          )
      }
    }
    const groupAssignments = selectedOptions.map((option) => {
      const memberTech = c.staff.find((item) => item.id === option.techId)
      return { techId: option.techId, name: option.name ?? memberTech?.name ?? null, image: option.image ?? memberTech?.image ?? null, spaId: option.spaId }
    })
    const writes = [
      ['bookings/' + row.id, {
        ...row,
        status: 'confirmed',
        progress: tech?.loginEmail ? 'offered' : null,
        progressTimes: {},
        refusal: null,
        remindedStart: null, reminderPending:null,
        technician,
        venue,
        technician_key: normalize(technician),
        venue_key: normalize(venue),
        teamProgress: {}, detail: { ...JSON.parse(detail), groupAssignments, groupTechs: groupAssignments },
        updated_at: now,
      }, true],
    ]
    for (const option of selectedOptions.slice(1)) {
      const memberTech = c.staff.find((item) => item.id === option.techId)
      const holdId = row.id + '-group-' + option.techId
      writes.push(['holds/' + holdId, {
        id: holdId,
        booking: row.id,
        groupMember: true,
        mode: b.mode,
        spaId: option.spaId,
        techId: option.techId,
        technician_key: normalize(memberTech?.name),
        venue_key: normalize(venue),
        start_at: b.start_at,
        end_at: b.end_at,
        expires_at: b.end_at + Math.max(gap, travel),
      }])
    }
    await env.store.save(...writes)
    return { id: row.id }
  }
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
  const row = env.store
    ? await env.store.get('bookings/' + id)
    : await env.DB.prepare("SELECT * FROM bookings WHERE id=? AND status='confirmed' AND end_at<=?")
        .bind(id, now)
        .first()
  check(
    row?.status === 'confirmed' && row.end_at <= now && !row.paidAt,
    409,
    'Chỉ ghi nhận đơn đã xác nhận và đã qua giờ kết thúc.',
  )
  const b = unpack(row)
  check(
    Number.isInteger(body.tip) && body.tip >= 0 && body.tip <= 100000000 && body.amount === b.price,
    400,
    'Hãy kiểm tra số tiền và tip.',
  )
  const rate = b.techShare ?? (await settings(env)).share
  const {tech,spa}=allocation(b.price,rate,b.spaShare??0,b.returnFee)
  const pointsEarned = Math.floor(b.price / 10000)
  const day = new Date(now + 7 * 3600000).toISOString().slice(0, 10)
  if (env.store) {
    const holder = body.holder
    check(holder==='platform',400,'Chỉ chủ nền tảng nhận tiền dịch vụ và tip.')
    const members = b.groupAssignments ?? []

    const splits = members.length > 1 ? members.map(({ techId, name }, i) => ({
      techId, name, commission: share(tech, members.length, i), tip: share(body.tip, members.length, i),
    })) : []
    const receipt = {
      splits,
      centralized:true,
      holder,
      due: now + 7 * 86400000,
      booking: id,
      day,
      paid_at: now,
      mode: b.mode,
      service: b.label,
      area: b.area,
      tech: b.technician,
      tech_id: b.techId ?? null,
      venue: b.venue,
      spa_id: b.spaId ?? null,
      amount: b.price,
      prepaid:row.redemption?.amount??0,
      base_amount: b.basePrice ?? b.price,
      promo_code: b.promoCode ?? '',
      discount: (b.promoDiscount ?? 0) + (b.pointsDiscount ?? 0),
      points_used: b.pointsUsed ?? 0,
      points_earned: pointsEarned,
      tip: body.tip,
      tech_amount: tech + body.tip,
      spa_amount: spa,
      platform: b.price - tech - spa,
      ...(b.returnFee != null ? { returnFee: b.returnFee } : {}),
      settled_at: tech + body.tip + spa === 0 ? now : null,
    }
    const writes = [
      ['receipts/' + id, receipt, false],
      ...splits.slice(1).map(x => ['teamIncome/' + id + '-' + x.techId, { booking: id, tech_id: x.techId }, false]),
      [
        'bookings/' + id,
        { ...row, paidAt: now, detail: { ...(row.detail ?? {}), pointsEarned } },
        true,
      ],
    ]
    receipt.prepaidCost=await finalize(env.store,row,body,writes,now)
    if (pointsEarned) {
      const profile = await env.store.snapshot('customers/' + row.customer)
      if (profile)
        writes.push([
          'customers/' + row.customer,
          { ...profile.data, points: (profile.data.points ?? 0) + pointsEarned },
          profile.time,
        ])
    }
    await env.store.save(...writes)
    return { booking: id }
  }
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
import { transfer } from './settlements.js'
export async function settle(env, id, now, body = {}) {
  if (env.store) {
    const r = await env.store.get('receipts/' + id)
    check(r && !r.settled_at, 409, 'Không có phiếu thu chưa đối soát.')
    check(!r.centralized || body.party!==undefined,400,'Cần ghi từng khoản chuyển kèm chứng từ.')
    await env.store.save([
      'receipts/' + id,
      body.party !== undefined ? transfer(r, body, now) : { ...r, settled_at: now },
      true,
    ])
    return { booking: id }
  }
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
  if (env.store) return submitReview(env,id,user,body,now)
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
  if (env.store)
    return (await env.store.query('receipts', 'day', 'GREATER_THAN_OR_EQUAL', month + '-01'))
      .filter((r) => r.day.startsWith(month + '-'))
      .sort((a, b) => b.paid_at - a.paid_at)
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
  if (env.store) {
    const row = await env.store.get('bookings/' + id)
    check(row?.status === 'confirmed' && !row.paidAt && !anyStage(row, ['started','finished']), 409, 'Đơn đã thay đổi hoặc đã ghi thu.')
    return updateOrder(env.store, row, { status: 'cancelled' }, now)
  }
  const row = await env.DB.prepare(
    `UPDATE bookings SET status='cancelled',updated_at=?
 WHERE id=? AND status='confirmed' AND NOT EXISTS(SELECT 1 FROM receipts WHERE booking=bookings.id) RETURNING id`,
  )
    .bind(now, id)
    .first()
  check(row, 409, 'Đơn đã thay đổi hoặc đã ghi thu.')
  return row
}

export async function expirePending(store, now) {
  const pending = await store.query('bookings', 'status', 'EQUAL', 'pending')
  for (const item of pending.filter(b => b.start_at <= now).sort((a,b) => a.start_at - b.start_at).slice(0, 25)) {
    await store.begin()
    const row = await store.get('bookings/' + item.id)
    if (row?.status === 'pending' && !row.paidAt && row.start_at <= now)
      await updateOrder(store, row, { status: 'declined', expiredAt: now, change: null }, now)
  }
}

async function automatic(env,row,now){
 const store=env.store
 if(!(await store.get('system/dispatch'))?.enabled)return
 await store.begin()
 if(!(await store.get('system/dispatch'))?.enabled)return
 const latest=await store.get('bookings/'+row.id)
 if(latest?.updated_at!==row.updated_at||latest?.status!=='pending'||latest?.refusal)return
 const c=await settings(env),b=unpack(latest)
 if(!c.accepting||b.mode==='spa'&&c.spas[b.spaId]?.accepting===false)return
 const area=serviceArea(c,b)
 if(!area||b.mode==='home'&&b.lat==null)return
 const options=candidates(c,b,await schedule(env,row.start_at,row.end_at),b.lat==null?null:b,area.id)
 .filter(o=>c.staff.find(t=>t.id===o.techId)?.loginEmail&&(b.requestedTech==null||b.requestedTech===o.techId))
 if(!options.length)return
 const best=prioritize(options,await metrics(store,c,now))[0]
 await decide(env,row.id,{status:'confirmed',techId:best.techId,spaId:best.spaId},now)
 await store.commit([['audit/'+crypto.randomUUID(),{ref:row.id,event:'Tự giao · '+best.name+' · '+best.score,actor:'Hệ thống',at:now},false]])
 return store.get('bookings/'+row.id)
}

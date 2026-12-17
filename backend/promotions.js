import {extraLines} from './visits.js'
import { primaryAllowed } from '../src/service-rules.ts'
import { check } from './auth.js'
import { settings } from './business.js'
import { timestamp } from '../src/booking.ts'

const codeOK = (value) => typeof value === 'string' && /^[A-Z0-9][A-Z0-9-]{2,23}$/.test(value)

export async function managePromotions(store, input, now) {
  if (!input) {
    const rows = await store.query('promotions')
    return rows
      .sort((a, b) => a.code.localeCompare(b.code))
      .map(({ code, type, value, maxUses, uses, expiresAt, active, published }) => ({
        published: published === true,
        code,
        type,
        value,
        maxUses,
        uses,
        expiresAt,
        active,
      }))
  }
  const code = typeof input.code === 'string' ? input.code.trim().toUpperCase() : ''
  check(codeOK(code), 400, 'Mã cần dài 3–24 ký tự, chỉ gồm chữ, số và dấu gạch ngang.')
  if (input.remove) {
    const old = await store.snapshot('promotions/' + code)
    check(old, 404, 'Không tìm thấy mã giảm giá.')
    await store.save(['promotions/' + code, null, old.time])
    return { code, removed: true }
  }
  check(['fixed', 'percent'].includes(input.type), 400, 'Chọn giảm tiền hoặc giảm phần trăm.')
  check(
    Number.isSafeInteger(input.value) && input.value > 0 && input.value <= 100000000 &&
      (input.type !== 'percent' || input.value <= 100),
    400,
    'Giá trị giảm không hợp lệ.',
  )
  check(Number.isSafeInteger(input.maxUses) && input.maxUses >= 0 && input.maxUses <= 1000000, 400, 'Số lượt dùng không hợp lệ.')
  check(typeof input.active === 'boolean', 400, 'Trạng thái mã không hợp lệ.')
  const key = 'promotions/' + code
  const old = await store.snapshot(key)
  const row = {
    code,
    type: input.type,
    value: input.value,
    maxUses: input.maxUses,
    uses: old?.data.uses ?? 0,
    expiresAt: Number.isSafeInteger(input.expiresAt) ? input.expiresAt : null,
    published: input.published === true,
    active: input.active,
    updated_at: now,
  }
  await store.save([key, row, old?.time ?? false])
  return row
}

export async function quoteBooking(env, customer, booking, now) {
  const c = await settings(env)
  const { mode, area, service, duration, day, spaId } = booking
  const partySize = booking.partySize ?? 1
  check(Number.isInteger(partySize) && partySize >= 1 && partySize <= 4, 400, 'Nhóm đặt tối đa 4 khách.')
  check(['home', 'spa'].includes(mode), 400, 'Chọn nơi sử dụng dịch vụ.')
  check(
    c.areas.some((item) => item.active && item.name === area) &&
      c.services.some((item) => item.id === service && item.active && primaryAllowed(item, mode) &&
        item[mode + 'Available'] !== false && item.minutes.includes(duration)),
    400,
    'Dịch vụ hoặc khu vực không hợp lệ.',
  )
  check(typeof day === 'string' && timestamp(day, '00:00') > now - 86400000, 400, 'Chọn ngày hợp lệ.')
  const item = c.services.find((entry) => entry.id === service)
  if (mode === 'spa' && c.spas.some((spa) => spa.active))
    check(Number.isInteger(spaId) && c.spas[spaId]?.active, 400, 'Vui lòng chọn tiệm.')
  const override =
    mode === 'spa'
      ? c.spas[spaId]?.prices.find((price) => price.service === service && price.duration === duration)
      : null
  if (item.unit === 'cặp') check(partySize === 2, 400, 'Combo cặp đôi dành cho 2 khách.')
  const basePrice = extraLines(c,booking).reduce((n,x)=>n+x.price,0) + (override?.price ?? item[mode][item.minutes.indexOf(duration)]) * (item.unit === 'cặp' ? 1 : partySize)
  const promoCode = typeof booking.promoCode === 'string' ? booking.promoCode.trim().toUpperCase() : ''
  let promo = null
  let promoDiscount = 0
  if (promoCode) {
    check(codeOK(promoCode), 400, 'Mã giảm giá không hợp lệ.')
    promo = await env.store.get('promotions/' + promoCode)
    check(
      promo?.active && (!promo.expiresAt || promo.expiresAt > now) &&
        (!promo.maxUses || promo.uses < promo.maxUses),
      400,
      'Mã không hợp lệ, đã hết hạn hoặc hết lượt dùng.',
    )
    promoDiscount = promo.type === 'fixed' ? Math.min(basePrice, promo.value) : Math.floor((basePrice * promo.value) / 100)
  }
  const profile = await env.store.get('customers/' + customer)
  const pointsBalance = profile?.points ?? 0
  const requestedPoints = booking.pointsUse ?? 0
  check(
    Number.isSafeInteger(requestedPoints) && requestedPoints >= 0 && requestedPoints % 100 === 0,
    400,
    'Điểm dùng cần theo bội số 100.',
  )
  check(requestedPoints <= pointsBalance, 400, 'Bạn không đủ điểm thưởng.')
  const pointsDiscount = Math.min(requestedPoints * 100, Math.max(0, basePrice - promoDiscount))
  const pointsUsed = Math.floor(pointsDiscount / 10000) * 100
  return {
    basePrice,
    promoCode: promo?.code ?? '',
    promoDiscount,
    pointsBalance,
    pointsUsed,
    pointsDiscount: pointsUsed * 100,
    total: basePrice - promoDiscount - pointsUsed * 100,
  }
}

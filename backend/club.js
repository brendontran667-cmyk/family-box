import { check, limit } from './auth.js'
import { settings } from './business.js'
import { reviewRows } from './review-stats.js'
import { members } from './group.js'
const validId = (x) => typeof x === 'string' && /^[a-f0-9-]{36}$/.test(x)
const codeOK = (s) => typeof s === 'string' && /^[A-F0-9]{12}$/.test(s)
const random = () => crypto.randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase()
const tiers = ['Đồng', 'Bạc', 'Vàng', 'Kim cương', 'VIP']
export function membership(paid) {
  const steps = [0, 2000000, 5000000, 10000000, 20000000]
  const i = steps.filter((x) => paid >= x).length - 1
  return { paid, tier: tiers[i], next: steps[i + 1] ?? null }
}
export async function club(env, user, b, now) {
  const s = env.store,
    id = user.id,
    key = 'members/' + id
  let m
  if (b) {
    await limit(env, 'member:' + id, 30, 3600000, now)
    await s.begin()
    m = await s.get(key)
    check(['join', 'apply', 'refer'].includes(b.action), 400, 'Thao tác không hợp lệ.')
    if (b.action === 'join' && !m) {
      m = { code: random(), id }
      await s.save([key, m, false], ['memberCodes/' + m.code, m, false])
    } else if (b.action === 'refer') {
      const ref = codeOK(b.code) && (await s.get('memberCodes/' + b.code))
      check(
        m &&
          !m.ref &&
          ref &&
          ref.id !== id &&
          !(await s.query('bookings', 'customer', 'EQUAL', id)).some((x) => x.paidAt),
        409,
        'Mã không hợp lệ hoặc bạn đã có giao dịch.',
      )
      await s.save([key, { ...m, ref: ref.id }, true])
    } else if (b.action === 'apply') {
      const row = validId(b.booking) && (await s.get('bookings/' + b.booking))
      check(
        row?.customer === id && row.status === 'confirmed' && !row.paidAt,
        409,
        'Ca không còn áp dụng được.',
      )
      const changes = []
      if (row.redemption) {
        const w = await s.get('passes/' + row.redemption.id)
        check(!b.pass && w?.hold === row.id, 409, 'Hủy lựa chọn cũ trước.')
        changes.push(['passes/' + w.id, { ...w, hold: null }, true])
        row.redemption = null
      } else {
        const w = validId(b.pass) && (await s.get('passes/' + b.pass))
        check(
          w &&
            w.customer === id &&
            !w.hold &&
            w.balance > 0 &&
            row.price > 0 &&
            (!w.until || w.until > Math.max(now, row.start_at)) &&
            !(row.change?.expiresAt > now),
          409,
          'Gói đã hết hạn, đang giữ cho ca khác hoặc không đủ số dư.',
        )
        const gift = w.kind === 'gift'
        check(
          gift ||
            (w.service === row.service &&
              w.duration === row.duration &&
              !row.detail.extras?.length &&
              (row.detail.groupSize ?? 1) === 1),
          409,
          'Gói chỉ dùng cho đúng dịch vụ và thời lượng của một khách.',
        )
        const amount = Math.min(row.price, gift ? w.balance : w.credit)
        row.redemption = { id: w.id, name: w.name, amount, units: gift ? amount : 1 }
        changes.push(['passes/' + w.id, { ...w, hold: row.id }, true])
      }
      await s.save(['bookings/' + row.id, row, true], ...changes)
    }
    return { ok: true }
  }
  m = await s.get(key)
  const paid = (await s.query('bookings', 'customer', 'EQUAL', id)).filter((x) => x.paidAt)
  const passes = await s.query('passes', 'customer', 'EQUAL', id)
  const referrals = await s.query('referrals', 'ref', 'EQUAL', id)
  return {
    points: (await s.get('customers/'+id))?.points ?? 0,
    ...membership(paid.reduce((n, x) => n + x.price, 0)),
    code: m?.code ?? '',
    canRefer: !paid.length && !m?.ref,
    invited: referrals.length,
    passes: passes.map(
      ({ id, code, name, kind, balance, until, hold, credit, duration, service }) => ({
        id,
        code,
        name,
        kind,
        balance,
        until,
        hold,
        credit,
        duration,
        service,
      }),
    ),
    plans: (await s.query('plans')).filter((x) => x.active),
  }
}
export async function finalize(s, row, body, writes, now) {
  let prepaidCost = 0
  const r = row.redemption
  check(
    (body.prepaid ?? 0) === (r?.amount ?? 0),
    409,
    'Số tiền trả trước đã thay đổi. Hãy tải lại.',
  )
  if (r) {
    const w = await s.get('passes/' + r.id)
    check(
      w?.hold === row.id && w.customer === row.customer && w.balance >= r.units,
      409,
      'Cần kiểm tra lại số dư.',
    )
    const portion = (units) => Number((BigInt(w.price) * BigInt(units)) / BigInt(w.units))
    prepaidCost = portion(w.balance) - portion(w.balance - r.units)
    writes.push(
      ['passes/' + w.id, { ...w, balance: w.balance - r.units, hold: null }, true],
      [
        'passLedger/' + row.id,
        { id: w.id, at: now, units: -r.units, amount: r.amount, prepaidCost, booking: row.id },
        false,
      ],
    )
  }
  const m = await s.get('members/' + row.customer)
  if (m?.ref && !(await s.get('referrals/' + row.customer)))
    writes.push(['referrals/' + row.customer, { ref: m.ref, at: now, booking: row.id }, false])
  return prepaidCost
}
export function performance(c, orders, receipts, now) {
  const reviews = reviewRows(receipts)
  return c.staff.map((t) => {
    const jobs = orders.filter((b) => members(b).includes(t.id) && b.status === 'confirmed')
    const done = jobs.filter((b) => b.paidAt).length
    const eligible =
      jobs.filter((b) => b.end_at <= now || b.paidAt).length +
      orders.filter((b) => b.refusal?.techId === t.id).length
    const ratings = reviews.filter((r) => r.tech_id === t.id)
    const stars = ratings.length ? ratings.reduce((n, r) => n + r.stars, 0) / ratings.length : 0
    const rate = eligible ? done / eligible : 0
    const level =
      done >= 50 && ratings.length >= 10 && stars >= 4.8 && rate >= 0.95
        ? 3
        : done >= 15 && ratings.length >= 5 && stars >= 4.5 && rate >= 0.9
          ? 2
          : 1
    return {
      id: t.id,
      name: t.name,
      done,
      rate,
      stars,
      count: ratings.length,
      level,
      load: jobs.filter((b) => b.end_at > now && !b.paidAt).length,
    }
  })
}
export function prioritize(options, stats) {
  return options
    .map((o) => {
      const t = stats.find((t) => t.id === o.techId)
      const score =
        20 +
        (o.km == null ? 15 : 30 / (1 + o.km / 5)) +
        (t?.stars || 3) * 5 +
        (t?.rate ?? 0) * 15 +
        10 / (1 + (t?.load ?? 0))
      return { ...o, score: Math.round(score * 10) / 10 }
    })
    .sort((a, b) => b.score - a.score)
}
export async function metrics(s, c, now) {
  return performance(
    c,
    await s.query('bookings', 'end_at', 'GREATER_THAN', now - 90 * 86400000),
    await s.query('receipts', 'paid_at', 'GREATER_THAN', now - 90 * 86400000),
    now,
  )
}
const positive = (n, max = 1e9) => Number.isSafeInteger(n) && n > 0 && n <= max
export async function manageClub(env, user, b, now) {
  const s = env.store
  if (b) await s.begin()
  const c = await settings(env)
  const cfg = (await s.get('system/dispatch')) ?? { enabled: false, levels: {} }
  if (!b)
    return {
      cfg,
      team: await metrics(s, c, now),
      plans: await s.query('plans'),
      passes: await s.query('passes'),
      ledger: await s.query('passLedger'),
    }
  let event,
    ref = crypto.randomUUID(),
    writes = []
  if (b.action === 'dispatch' || b.action === 'level') {
    if (b.action === 'dispatch') {
      check(typeof b.enabled === 'boolean', 400, 'Chọn chế độ.')
      cfg.enabled = b.enabled
      event = b.enabled ? 'Bật tự giao ca' : 'Tắt tự giao ca'
    } else {
      const t = (await metrics(s, c, now)).find((t) => t.id === b.tech)
      check(
        t && t.level > (cfg.levels[t.id] ?? 1) && b.level === t.level,
        409,
        'Chưa đủ tiêu chí hoặc đã duyệt.',
      )
      cfg.levels[t.id] = t.level
      event = 'Nâng bậc ' + t.name + ' lên ' + t.level
    }
    writes.push(['system/dispatch', cfg])
  } else if (b.action === 'plan') {
    const { name, kind, price, credit, units, days, service, duration } = b
    check(
      typeof name === 'string' &&
        name.trim().length >= 2 &&
        name.length <= 80 &&
        ['month', 'visits', 'gift'].includes(kind) &&
        positive(price) &&
        positive(credit) &&
        Number.isInteger(days) &&
        days >= 0 &&
        days <= 3650,
      400,
      'Kiểm tra tên, hạn dùng và số tiền.',
    )
    const gift = kind === 'gift'
    check(
      gift ||
        (positive(units, 1000) &&
          c.services.some(
            (x) => x.id === service && x.active && x.minutes.includes(duration) && x.unit !== 'cặp',
          )),
      400,
      'Chọn số lượt và dịch vụ.',
    )
    const plan = {
      id: ref,
      name: name.trim(),
      kind,
      price,
      credit,
      units: gift ? credit : units,
      days: kind === 'month' ? 0 : days,
      service: gift ? null : service,
      duration: gift ? null : duration,
      active: true,
    }
    event = 'Tạo gói ' + name
    writes.push(['plans/' + ref, plan, false])
  } else if (b.action === 'refund') {
    const w = validId(b.id) && (await s.get('passes/' + b.id))
    check(
      w &&
        !w.hold &&
        w.balance > 0 &&
        w.balance === b.balance &&
        positive(b.amount, Number((BigInt(w.price) * BigInt(w.balance)) / BigInt(w.units))) &&
        b.confirm === true,
      409,
      'Kiểm tra khoản hoàn và số dư chưa dùng.',
    )
    ref = w.id
    event = 'Đã hoàn ' + b.amount + 'đ và đóng ' + w.code
    writes.push(
      ['passes/' + w.id, { ...w, balance: 0, refund: b.amount }, true],
      [
        'passLedger/refund-' + w.id,
        { id: w.id, at: now, refund: b.amount, units: -w.balance },
        false,
      ],
    )
  } else {
    const plan = validId(b.plan) && (await s.get('plans/' + b.plan))
    check(plan, 404, 'Không tìm thấy gói.')
    if (b.action === 'issue' || !plan.active) {
      check(
        plan.kind === 'gift' ||
          c.services.some(
            (x) => x.id === plan.service && x.active && x.minutes.includes(plan.duration),
          ),
        409,
        'Dịch vụ của gói không còn hoạt động.',
      )
    }
    if (b.action === 'toggle') {
      event = 'Đổi trạng thái ' + plan.name
      writes.push(['plans/' + plan.id, { ...plan, active: !plan.active }, true])
    } else {
      const member = codeOK(b.code) && (await s.get('memberCodes/' + b.code))
      check(
        b.action === 'issue' &&
          plan.active &&
          member &&
          b.received === plan.price &&
          typeof b.reference === 'string' &&
          /^[A-Z0-9_-]{6,48}$/.test(b.reference),
        409,
        'Kiểm tra mã thành viên, mã giao dịch và tiền đã nhận.',
      )
      const until =
        plan.kind === 'month' ? nextMonth(now) : plan.days ? now + plan.days * 86400000 : null
      const pass = {
        ...plan,
        id: ref,
        plan: plan.id,
        customer: member.id,
        member: member.code,
        code: random(),
        at: now,
        until,
        balance: plan.units,
        reference: b.reference,
      }
      event = 'Đã thu ' + plan.price + 'đ · ' + pass.code
      writes.push(
        ['passes/' + ref, pass, false],
        [
          'passLedger/issue-' + b.reference,
          { id: ref, at: now, received: plan.price, units: plan.units },
          false,
        ],
      )
    }
  }
  await s.save(...writes, [
    'audit/' + crypto.randomUUID(),
    { at: now, ref, event, actor: user.email },
    false,
  ])
  return { ok: true }
}
export function nextMonth(now) {
  const date = new Date(now + 25200000),
    day = date.getUTCDate()
  date.setUTCDate(1)
  date.setUTCMonth(date.getUTCMonth() + 1)
  date.setUTCDate(
    Math.min(
      day,
      new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate(),
    ),
  )
  return +date - 25200000
}

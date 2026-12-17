import { check } from './auth.js'
import { totals, localDay, debts } from './daily.js'
export async function closing(store, day, body, now, actor) {
  const time = Date.parse(day + 'T00:00:00+07:00')
  check(
    /^\d{4}-\d\d-\d\d$/.test(day) && Number.isFinite(time) && localDay(time) === day && time <= now,
    400,
    'Chọn ngày hợp lệ.',
  )
  const key = 'dailyClosings/' + day
  const [rows, previous] = await Promise.all([
    store.query('receipts', 'day', 'EQUAL', day),
    store.get(key),
  ])
  const summary = totals(rows)
  const fingerprint = JSON.stringify(
    rows
      .map((r) => [
        r.booking,
        r.amount,
        r.tip,
        r.prepaid ?? 0,
        r.tech_amount,
        r.spa_amount,
        r.platform,
      ])
      .sort(([a], [b]) => a.localeCompare(b)),
  )
  const hash = Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(fingerprint))),
  ).join('-')
  let closed = previous
  if (body) {
    check(!summary.errors.length, 409, 'Cần xử lý chênh lệch trước khi chốt.')
    check(
      body.hash === hash && body.revision === (previous?.revision ?? 0) && previous?.hash !== hash,
      409,
      'Số liệu đã thay đổi hoặc đã chốt. Tải lại sổ.',
    )
    closed = { day, summary, hash, revision: (previous?.revision ?? 0) + 1, at: now, actor }
    await store.save([key, closed], ['closingLog/' + day + '-' + closed.revision, closed, false])
    return { closed }
  }
  const open = await store.query('receipts', 'settled_at', 'IS_NULL')
  return { rows, summary, hash, closed, debts: debts(open, now) }
}

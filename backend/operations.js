import { check } from './auth.js'
import { report } from './orders.js'

export async function costs(env, month, entry) {
  check(/^\d{4}-(0[1-9]|1[0-2])$/.test(month), 400, 'Chọn tháng.')
  if (entry) {
    const { id, amount, day, label } = entry
    check(
      typeof id === 'string' &&
        /^[a-f0-9-]{36}$/.test(id) &&
        Number.isSafeInteger(amount) &&
        amount > 0 &&
        amount <= 1e10 &&
        typeof label === 'string' &&
        label.trim().length >= 2 &&
        label.length <= 100 &&
        typeof day === 'string' &&
        day.startsWith(month + '-') &&
        /^\d{4}-\d\d-\d\d$/.test(day) &&
        Number.isFinite(Date.parse(day)) &&
        new Date(day).toISOString().slice(0, 10) === day,
      400,
      'Kiểm tra ngày, số tiền và nội dung chi.',
    )
    const key = 'expenses/' + id,
      value = { id, amount, day, label: label.trim(), month }
    const old = await env.store.get(key)
    if (!old) await env.store.commit([[key, value, false]])
    else
      check(
        Object.keys(value).every((k) => value[k] === old[k]),
        409,
        'Mã khoản chi đã được dùng.',
      )
  }
  const [entries, receipts] = await Promise.all([
    env.store.query('expenses', 'month', 'EQUAL', month),
    report(env, month),
  ])
  const revenue = receipts.reduce((total, r) => total + r.platform+(r.prepaidCost??0)-(r.prepaid??0), 0)
  return {
    entries: entries.sort((a, b) => b.day.localeCompare(a.day)),
    revenue,
    net: revenue - entries.reduce((total, e) => total + e.amount, 0),
  }
}

export async function directory(env) {
  const [customers, bookings] = await Promise.all([
    env.store.query('customers'),
    env.store.query('bookings'),
  ])
  const profiles = new Map(
    customers.map((c) => [
      c.id,
      { id: c.id, email: c.email, name: '', phone: '', cancelled:0, visits: 0, sales: 0, last: 0 },
    ]),
  )
  for (const b of bookings) {
    const c = profiles.get(b.customer)
    if (!c) continue
    if (b.created_at >= c.last)
      Object.assign(c, { name: b.name, phone: b.phone, last: b.created_at })
    if (b.status==='cancelled') c.cancelled++
    else if (b.paidAt) {
      c.visits++
      c.sales += b.price
    }
  }
  return [...profiles.values()].sort((a, b) => b.last - a.last)
}

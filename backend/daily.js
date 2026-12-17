import { allocations, outstanding } from './settlements.js'
export const localDay = (ms) => new Date(ms + 25200000).toISOString().slice(0, 10)
export function readiness(c) {
  const valid = new Set(
    c.services.filter((s) => s.active && s.spaAvailable !== false).map((s) => s.id),
  )
  const items = []
  for (const t of c.staff.filter((t) => t.active)) {
    const missing = []
    if (!t.image) missing.push('ảnh')
    if (!t.loginEmail) missing.push('tài khoản')
    if (!t.week?.length || !t.open || !t.close || t.open >= t.close) missing.push('lịch làm việc')
    if (!t.services?.length) missing.push('dịch vụ')
    items.push({ view: 'staff', name: t.name, missing })
  }
  for (const s of c.spas) {
    const missing = []
    if (!s.active || s.accepting === false) missing.push('chưa mở lịch')
    if (!c.areas.some((a) => a.active && a.id === s.area)) missing.push('khu vực hoạt động')
    if (!Number.isFinite(s.lat) || !Number.isFinite(s.lng) || (!s.lat && !s.lng))
      missing.push('tọa độ')
    if (!(s.rooms > 0)) missing.push('phòng')
    const services = s.services.filter((id) => valid.has(id))
    if (!services.length) missing.push('dịch vụ đang mở')
    const team = c.staff.filter(
      (t) =>
        t.active &&
        t.areas?.includes(s.area) &&
        t.spas.includes(s.id) &&
        t.week?.some((d) => s.week?.includes(d)) &&
        t.open < s.close &&
        t.close > s.open,
    )
    const gaps = services.filter((id) => !team.some((t) => t.services.includes(id)))
    if (!team.length) missing.push('KTV trùng ca')
    else if (gaps.length) missing.push(gaps.length + ' dịch vụ chưa có KTV')
    items.push({ view: 'spas', name: s.name, missing })
  }
  return items
}
export function mismatch(r) {
  const fields = [r.amount, r.tip, r.tech_amount, r.spa_amount, r.platform, r.prepaid ?? 0]
  if (
    !fields.every((x) => Number.isSafeInteger(x) && x >= 0) ||
    r.prepaid > r.amount ||
    r.amount + r.tip !== r.tech_amount + r.spa_amount + r.platform
  )
    return true
  const sum = (k) => r.splits.reduce((s, v) => s + v[k], 0)
  if (r.splits?.length && (sum('tip') !== r.tip || sum('commission') + r.tip !== r.tech_amount))
    return true
  if (!r.centralized) return false
  const sent = r.transfers ?? []
  if (
    r.holder !== 'platform' ||
    sent.some(
      (t) => !['tech', 'spa'].includes(t.party) || !Number.isSafeInteger(t.amount) || t.amount <= 0,
    )
  )
    return true
  const paid = (party, id) =>
    sent
      .filter((t) => t.party === party && (id == null || t.techId === id))
      .reduce((s, t) => s + t.amount, 0)
  return (
    paid('tech') > r.tech_amount ||
    paid('spa') > r.spa_amount ||
    !!(r.settled_at && paid('tech') + paid('spa') !== r.tech_amount + r.spa_amount) ||
    !!(
      r.splits?.length &&
      (r.splits.some((x) => paid('tech', x.techId) > x.commission + x.tip) ||
        sent.some((t) => t.party === 'tech' && !r.splits.some((x) => x.techId === t.techId)))
    )
  )
}
export function totals(rows) {
  const sum = (k) => rows.reduce((s, r) => s + (r[k] ?? 0), 0)
  return {
    count: rows.length,
    cash: sum('amount') + sum('tip') - sum('prepaid'),
    prepaid: sum('prepaid'),
    tips: sum('tip'),
    tech: sum('tech_amount'),
    spa: sum('spa_amount'),
    platform: sum('platform'),
    errors: rows.filter(mismatch).map((r) => r.booking),
  }
}
export function debts(rows, now) {
  const result = new Map()
  function add(p, id, name, balance, due) {
    if (!(balance > 0)) return
    const key = p + ':' + (id ?? name)
    const d = result.get(key) ?? { key, name, party: p, balance: 0, due: 0 }
    d.balance += balance
    if (due && due <= now) d.due += balance
    result.set(key, d)
  }
  for (const r of rows) {
    if (r.settled_at || r.holder !== 'platform') continue
    add('spa', r.spa_id, r.venue, outstanding(r, 'spa'), r.due)
    for (const t of allocations(r))
      add('tech', t.tech_id, t.tech, t.balance ?? outstanding(t, 'tech'), r.due)
  }
  return [...result.values()].sort((a, b) => b.due - a.due || b.balance - a.balance)
}

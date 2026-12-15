import { check } from './auth.js'
import { settings } from './business.js'
import { keys } from './media.js'
import { photoWrites } from './firestore.js'

// A one-time, all-or-nothing copy from the previous read-only bindings.
// Never import session hashes, refresh tokens, OTP secrets or transient limits.
async function snapshot(env) {
  const read = async (sql) => (await env.DB.prepare(sql).all()).results
  const [config, users, orders, receipts, reviews] = await Promise.all([
    settings(env),
    read('SELECT id,created_at,last_step FROM customers'),
    read('SELECT * FROM bookings'),
    read('SELECT * FROM receipts'),
    read('SELECT * FROM reviews'),
  ])
  const writes = [
    ['system/guard', { revision: 0 }, false],
    ['system/business', config, false],
  ]
  for (const u of users) writes.push(['legacy/' + u.id, u, false])
  for (const r of receipts) {
    const review = reviews.find((x) => x.booking === r.booking)
    if (review)
      Object.assign(r, {
        stars: review.stars,
        comment: review.comment,
        reviewed_at: review.created_at,
      })
    writes.push(['receipts/' + r.booking, r, false])
  }
  for (const row of orders) {
    const receipt = receipts.find((r) => r.booking === row.id)
    const data = {
      ...row,
      detail: JSON.parse(row.detail || '{}'),
      paidAt: receipt?.paid_at,
      stars: receipt?.stars,
    }
    writes.push(['bookings/' + row.id, data, false])
  }
  for (const key of keys(config)) {
    const obj = await env.BUCKET.get('images/' + key)
    check(obj, 503, 'Không tìm thấy ảnh cần chuyển.')
    const bytes = new Uint8Array(await new Response(obj.body).arrayBuffer())
    writes.push(...photoWrites(key, bytes))
  }
  check(writes.length <= 450, 503, 'Cần chia dữ liệu thành từng phần trước khi chuyển.')
  return writes
}
export async function importLegacy(env, store) {
  if (await store.get('system/guard')) return
  const writes = await snapshot(env)
  try {
    await store.commit(writes)
  } catch (e) {
    if (e.status !== 409 || !(await store.get('system/guard'))) throw e
  }
}

// Compare all values, not just row counts. Only a pass/fail result can
// leave the Worker. Run only during the short cutover window.
export async function verifyImport(env, store) {
  const canonical = (x) =>
    JSON.stringify(x, (_, v) => {
      if (v instanceof Uint8Array) return Array.from(v)
      if (v && typeof v === 'object' && !Array.isArray(v))
        return Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, v[k]]),
        )
      return v
    })
  const expected = await snapshot(env)
  for (const [key, data] of expected) {
    const actual = await store.get(key)
    if (canonical(data) !== canonical(actual)) return false
  }
  return true
}

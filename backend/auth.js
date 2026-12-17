const utf8 = new TextEncoder()
export function check(ok, status, message) {
  if (!ok) throw Object.assign(new Error(message), { status })
}
const hex = (bytes) => Array.from(bytes, (n) => n.toString(16).padStart(2, '0')).join('')
const random = (n) => crypto.getRandomValues(new Uint8Array(n))
async function sign(key, data, hash = 'SHA-256') {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash }, false, ['sign'])
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, data))
}
export const derive = (env, label) =>
  sign(utf8.encode(env.AUTH_KEY), utf8.encode(label))
const seed = async (env, id) => (await derive(env, 'totp:v1:' + id)).slice(0, 20)
const digest = async (env, token) => hex(await derive(env, 'session:' + token))
function base32(bytes) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  let value = 0,
    bits = 0,
    result = ''
  for (const byte of bytes) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5) {
      bits -= 5
      result += alphabet[(value >> bits) & 31]
    }
  }
  return result
}
// RFC 6238, SHA-1, six digits, 30 second time steps.
export async function totp(secret, step) {
  const data = new DataView(new ArrayBuffer(8))
  data.setBigUint64(0, BigInt(step))
  const mac = await sign(secret, data.buffer, 'SHA-1')
  const value = new DataView(mac.buffer).getUint32(mac[19] & 15) & 0x7fffffff
  return String(value % 1000000).padStart(6, '0')
}
export async function limit(env, key, maximum, windowMs, now) {
  const bucket = hex(await derive(env, 'rate:' + key))
  if (env.store) return env.store.rate(bucket, maximum, windowMs, now)
  const row = await env.DB.prepare(
    `INSERT INTO limits (bucket,hits,expires_at) VALUES (?,1,?)
    ON CONFLICT(bucket) DO UPDATE SET hits=CASE WHEN expires_at<=? THEN 1 ELSE hits+1 END,
    expires_at=CASE WHEN expires_at<=? THEN excluded.expires_at ELSE expires_at END
    RETURNING hits`,
  )
    .bind(bucket, now + windowMs, now, now)
    .first()
  check(row.hits <= maximum, 429, 'Bạn đã thử quá nhiều lần. Vui lòng thử lại sau ít phút.')
}
export async function register(env, ip, now) {
  await limit(env, 'signup:' + ip, 10, 600000, now)
  const id = hex(random(8)).toUpperCase()
  await env.DB.batch([
    env.DB.prepare('DELETE FROM limits WHERE expires_at <= ?').bind(now),
    env.DB.prepare('DELETE FROM customers WHERE last_step=-1 AND created_at <= ?').bind(
      now - 600000,
    ),
    env.DB.prepare('INSERT INTO customers (id,created_at) VALUES (?,?)').bind(id, now),
  ])
  return { id, secret: base32(await seed(env, id)) }
}
async function verifyCode(env, ip, body, now) {
  const { id, code } = body
  check(
    typeof id === 'string' &&
      /^[0-9A-F]{16}$/.test(id) &&
      typeof code === 'string' &&
      /^\d{6}$/.test(code),
    400,
    'Kiểm tra mã tài khoản và mã OTP 6 số.',
  )
  await limit(env, 'login:' + ip, 60, 300000, now)
  await limit(env, 'account:' + id, 6, 300000, now)
  const key = await seed(env, id)
  const current = Math.floor(now / 30000)
  const steps = [current, current - 1, current + 1]
  const codes = await Promise.all(steps.map((t) => totp(key, t)))
  const step = steps[codes.indexOf(code)]
  const invalid = 'Mã không đúng, đã dùng hoặc đã hết hạn. Hãy dùng mã mới trên Authenticator.'
  check(step !== undefined, env.store ? 400 : 401, invalid)
  return { id, step, invalid }
}
export async function linkLegacy(env, ip, body, now, customer) {
  const { id, step, invalid } = await verifyCode(env, ip, body, now)
  const doc = 'legacy/' + id
  const legacy = await env.store.get(doc)
  check(legacy && legacy.last_step >= 0 && legacy.last_step < step && !legacy.linked, 400, invalid)
  const rows = await env.store.query('bookings', 'customer', 'EQUAL', id)
  await env.store.save(
    [doc, { ...legacy, linked: customer, linked_step: step, last_step: -1 }],
    ...rows.map((b) => ['bookings/' + b.id, { ...b, customer }]),
  )
  return { count: rows.length }
}
export async function verify(env, ip, body, now) {
  const { id, step, invalid } = await verifyCode(env, ip, body, now)
  const token = hex(random(32))
  const expires = now + 12 * 3600000
  // Claim a time step and replace the old session atomically.
  const user = await env.DB.prepare(
    `UPDATE customers SET last_step=?,session_hash=?,expires_at=?
    WHERE id=? AND last_step<? AND (last_step>=0 OR created_at>?) RETURNING id`,
  )
    .bind(step, await digest(env, token), expires, id, step, now - 600000)
    .first()
  check(user, 401, invalid)
  return { id, token, expires }
}
export async function identify(env, request, now) {
  const token = request.headers.get('X-FamilyBox-Session')
  const message = 'Phiên đã hết hạn. Hãy đăng nhập lại.'
  check(token && /^[0-9a-f]{64}$/.test(token), 401, message)
  const hash = await digest(env, token)
  const row = await env.DB.prepare('SELECT id FROM customers WHERE session_hash=? AND expires_at>?')
    .bind(hash, now)
    .first()
  check(row, 401, message)
  return { id: row.id, hash }
}

import test from 'node:test'
import assert from 'node:assert/strict'
import worker from '../backend/worker.js'
import { totp } from '../backend/auth.js'
import { dateOptions } from '../src/booking.ts'
import { database } from './db.mjs'
import { otp } from './otp.mjs'
const host = 'https://api.example.test'
const owner = {
  'oai-authenticated-user-id': 'owner',
  'oai-authenticated-user-email': 'owner@example.test',
  Origin: host,
}
const order = (patch = {}) => ({
  requestKey: crypto.randomUUID(),
  mode: 'home',
  area: 'Quận 1',
  service: 0,
  duration: 90,
  price: 640000,
  day: dateOptions(Date.now())[1],
  hour: '10:00',
  name: 'Khách thử',
  phone: '0900000000',
  address: 'Địa chỉ thử nghiệm',
  lat: 10.78,
  lng: 106.7,
  ...patch,
})
const confirmed = { status: 'confirmed', technician: 'An', venue: 'Spa thử nghiệm, phòng 1' }
function app() {
  const env = database()
  async function call(path, body, token, headers = {}) {
    const response = await worker.fetch(
      new Request(host + path, {
        method: body ? 'POST' : 'GET',
        headers: {
          'Content-Type': 'application/json',
          'X-FamilyBox-Session': token || '',
          ...headers,
        },
        body: JSON.stringify(body),
      }),
      env,
    )
    return { status: response.status, body: await response.json() }
  }
  async function login() {
    const {
      body: { id, secret },
    } = await call('/register', {})
    const code = otp(secret)
    const {
      body: { token },
    } = await call('/verify', { id, code })
    assert.ok(token)
    return { id, code, token }
  }
  return { call, login, env }
}
test('RFC 6238 vector at 59 seconds, truncated to six digits', async () => {
  assert.equal(await totp(new TextEncoder().encode('12345678901234567890'), 1), '287082')
})
test('rejects OTP replay, brute force, expired sessions and cross-origin admin requests', async () => {
  const { login, call, env } = app()
  const { token, id, code } = await login()
  assert.equal((await call('/verify', { id, code })).status, 401)
  for (let i = 0; i < 5; i++) await call('/verify', { id, code })
  assert.equal((await call('/verify', { id, code })).status, 429)
  assert.equal((await call('/ops', undefined, token)).status, 403)
  assert.equal(
    (await call('/ops', undefined, token, { ...owner, Origin: 'https://example.com' })).status,
    403,
  )
  assert.equal(
    (await call('/bookings', undefined, token, { Origin: 'https://example.com' })).status,
    403,
  )
  env.DB.prepare('UPDATE customers SET expires_at=0').run()
  assert.equal((await call('/bookings', undefined, token)).status, 401)
})
test('requires OTP, checks input on server, deduplicates and isolates accounts', async () => {
  const { call, login } = app()
  const { token } = await login()
  assert.equal((await call('/bookings', order())).status, 401)
  for (const patch of [
    { lat: 0 },
    { lng: '106.7' },
    { name: '' },
    { address: null },
    { phone: '09000' },
    { service: 999 },
    { day: '2020-01-01' },
    { hour: '02:00' },
    { duration: 40 },
    { mode: 'walk' },
  ])
    assert.equal((await call('/bookings', order(patch), token)).status, 400)
  assert.equal((await call('/bookings', order({ price: 1 }), token)).status, 409)
})
test('deduplicates concurrent submissions and limits access to the owner', async () => {
  const { call, login } = app()
  const { token } = await login()
  const other = (await login()).token
  const b = order()
  const [{ body: first }, { body: next }] = await Promise.all([
    call('/bookings', b, token),
    call('/bookings', b, token),
  ])
  assert.equal(first.status, 'pending')
  assert.equal(first.id, next.id)
  assert.equal((await call('/bookings', order(), token)).status, 409)
  assert.deepEqual((await call('/bookings', undefined, other)).body, [])
  const url = '/bookings/' + first.id + '/cancel'
  assert.equal((await call(url, {}, other)).status, 409)
  assert.equal((await call(url, {}, token)).status, 200)
  assert.equal((await call('/bookings', undefined, token)).body[0].status, 'cancelled')
  await call('/logout', {}, token)
  assert.equal((await call('/bookings', undefined, token)).status, 401)
})
test('owner approval checks actual conflicts for both technician travel and spa room setup', async () => {
  const { call, login } = app()
  const book = async (patch) => {
    const token = (await login()).token
    const { body: b } = await call('/bookings', order(patch), token)
    return (data) => call('/ops/' + b.id, data, undefined, owner)
  }
  const home = await book({})
  const spa = await book({ mode: 'spa', hour: '12:00', price: 560000 })
  const next = await book({ mode: 'spa', hour: '12:00', price: 560000 })
  assert.equal((await home(confirmed)).status, 200)
  assert.equal((await home(confirmed)).status, 409)
  assert.equal((await spa(confirmed)).status, 409)
  assert.equal((await spa({ ...confirmed, technician: 'Bình' })).status, 200)
  assert.equal((await next({ ...confirmed, technician: 'Châu' })).status, 409)
  assert.equal((await next({ status: 'declined' })).status, 200)
  const { body: rows } = await call('/ops', undefined, undefined, owner)
  assert.equal(rows.length, 2)
  assert.equal(rows[1].lat, null)
  assert.equal(rows[1].address, null)
})

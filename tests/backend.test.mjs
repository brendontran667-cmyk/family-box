import { initialAdminView } from '../backend/admin-view.js'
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
  area: 'TP. Buôn Ma Thuột',
  service: 0,
  duration: 90,
  price: 640000,
  day: dateOptions(Date.now())[1],
  hour: '10:00',
  name: 'Khách thử',
  phone: '0900000000',
  address: 'Địa chỉ thử nghiệm',
  lat: 12.684,
  lng: 108.05,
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
    { lng: '108.05' },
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
async function configured() {
  const api = app()
  const { call } = api
  const admin = (path, data) => call('/ops/' + path, data, undefined, owner)
  const c = (await admin('config')).body
  const week = {
    open: '09:00',
    close: '18:00',
    active: true,
    week: [0, 1, 2, 3, 4, 5, 6],
    off: [],
    services: [0],
  }
  c.spas = [
    { ...week, id: 0, name: 'Tiệm thử', address: 'Địa chỉ kiểm thử', area: 0, rooms: 1, share: 10 },
  ]
  c.staff = [0, 1].map((id) => ({
    ...week,
    id,
    name: 'KTV ' + id,
    home: true,
    areas: [0],
    share: 68,
    lat: 12.684,
    lng: id ? 108.051 : 108.08,
    spas: [0],
    shifts: [],
    phone: 'Riêng tư',
    years: 2,
    bio: 'Thử',
  }))
  const result = await admin('config', c)
  assert.equal(result.status, 200, JSON.stringify(result.body))
  return { ...api, c: result.body, admin }
}
test('business settings are private, versioned and update public prices', async () => {
  const { call, admin, c } = await configured()
  assert.equal((await call('/ops/config')).status, 403)
  assert.equal((await admin('config', { ...c, version: 0 })).status, 409)
  assert.equal((await admin('config', { ...c, share: 95 })).status, 400)
  const data = (await call('/catalog')).body
  assert.equal(data.services[0].home[0], 480000)
  assert.ok(!JSON.stringify(data).includes('Riêng tư'))
  assert.equal(data.staff, undefined)
  c.services[0].home[0] = 550000
  const newer = await admin('config', c)
  assert.equal(newer.body.version, 2)
  assert.equal((await call('/catalog')).body.services[0].home[0], 550000)
})
test('admin sign-in escapes branding and returns to the selected customization page', async () => {
  const { admin, env, c } = await configured()
  c.brand = 'An & <Mộc>'
  await admin('config', c)
  const html = await (await worker.fetch(new Request(host + '/admin?view=appearance'), env)).text()
  assert.match(html, /An &amp; &lt;Mộc&gt;/)
  assert.match(html, /Trang đăng nhập email/)
  const sections = { appearance: 'Giao diện', reviews: 'Đánh giá', orders: 'Đơn' }
  assert.equal(initialAdminView('?view=appearance', sections), 'appearance')
  assert.equal(initialAdminView('?view=reviews', sections), 'reviews')
  for (const query of ['', '?view=constructor', '?view=https://example.org'])
    assert.equal(initialAdminView(query, sections), 'orders')
  assert.doesNotMatch(html, /<script/)
})
const pixel =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRocAAAAASUVORK5CYII='
test('theme updates reject invalid colors and images and keep existing settings on a storage error', async () => {
  const { call, c, admin, env } = await configured()
  for (const patch of [
    { background: 'invalid' },
    { primary: 'url(foo)' },
    { font: 'test' },
    { hero: 'https://example.org/image.jpg' },
    { hero: 'data:image/jpeg;base64,SGVsbG8=' },
    { hero: 'data:image/svg+xml;base64,PHN2Zz4=' },
    { logo: 'bad' },
    { focus: 101 },
    { note: 'x'.repeat(91) },
  ]) {
    assert.equal((await admin('config', { ...c, theme: { ...c.theme, ...patch } })).status, 400)
  }
  const upload = { ...c, theme: { ...c.theme, logo: pixel, hero: pixel } }
  assert.equal((await call('/ops/config', upload)).status, 403)
  const put = env.BUCKET.put
  let firstKey
  env.BUCKET.put = async (key, bytes) => {
    if (firstKey) throw new Error('Simulated storage failure')
    firstKey = key
    await put(key, bytes)
  }
  assert.equal((await admin('config', upload)).status, 500)
  assert.equal(await env.BUCKET.get(firstKey), null)
  assert.deepEqual((await admin('config')).body, c)
})
test('portrait delivery respects activation, owner access, deletion and old configuration versions', async () => {
  const { c, admin, env, call } = await configured()
  c.staff[0].image = pixel
  const next = (await admin('config', c)).body
  const key = next.staff[0].image
  assert.match(key, /\.png$/)
  const get = (path, headers = {}) => worker.fetch(new Request(host + path + key, { headers }), env)
  const photo = await get('/media/')
  assert.equal(photo.status, 200)
  assert.equal(photo.headers.get('Content-Type'), 'image/png')
  assert.equal(Buffer.from(await photo.arrayBuffer()).toString('base64'), pixel.split(',')[1])
  assert.equal((await get('/ops/media/')).status, 403)
  const slot = (await call('/availability', order())).body.slots[0]
  assert.equal(slot.options.find((o) => o.techId === 0).image, key)
  assert.equal((await admin('config', c)).status, 409)
  next.staff[0].active = false
  const updated = (await admin('config', next)).body
  assert.equal((await get('/media/')).status, 404)
  assert.equal((await get('/ops/media/', owner)).status, 200)
  assert.equal(
    (await admin('config/delete', { type: 'staff', id: 0, version: updated.version })).status,
    200,
  )
  assert.equal((await get('/ops/media/', owner)).status, 404)
  assert.equal(await env.BUCKET.get('images/' + key), null)
})
test('deletion is owner-only, checks type and version and cannot be bypassed by saving a shorter list', async () => {
  const { call, admin, c } = await configured()
  const request = { type: 'staff', id: 0, version: 1 }
  const path = '/ops/config/delete'
  assert.equal((await call(path, request)).status, 403)
  assert.equal(
    (await call(path, request, undefined, { ...owner, Origin: 'https://example.com' })).status,
    403,
  )
  const remove = (change) => admin('config/delete', { ...request, ...change })
  assert.equal((await remove({ type: 'unknown' })).status, 400)
  assert.equal((await remove({ id: '0' })).status, 400)
  assert.equal((await remove({ id: 9 })).status, 404)
  assert.equal((await remove({ version: 0 })).status, 409)
  assert.equal((await admin('config', { ...c, staff: c.staff.slice(1) })).status, 400)
  assert.deepEqual((await admin('config')).body, c)
  const [a, b] = await Promise.all([remove({}), remove({ id: 1 })])
  assert.deepEqual([a.status, b.status].sort(), [200, 409])
  assert.equal((await admin('config')).body.staff.length, 1)
  assert.equal((await admin('config', c)).status, 409)
})
test('area deletion protects dependencies and keeps the remaining spa and staff references valid', async () => {
  const { call, admin, c } = await configured()
  const remove = (version, id) => admin('config/delete', { type: 'areas', id, version })
  assert.match((await remove(1, 0)).body.error, /duy nhất/)
  c.areas.push({ ...c.areas[0], id: 1, name: 'Khu B' })
  assert.equal((await admin('config', c)).status, 200)
  assert.match((await remove(2, 0)).body.error, /Tiệm thử/)
  c.spas[0].area = 1
  assert.equal((await admin('config', { ...c, version: 2 })).status, 200)
  assert.match((await remove(3, 0)).body.error, /KTV 0/)
  for (const t of c.staff) t.areas = [1]
  assert.equal((await admin('config', { ...c, version: 3 })).status, 200)
  const next = (await remove(4, 0)).body
  assert.deepEqual(
    next.areas.map((a) => a.id),
    [1],
  )
  const data = (await call('/catalog')).body
  assert.deepEqual(data.areas, next.areas)
  assert.equal(data.spas[0].area, 1)
  assert.equal((await call('/availability', order())).status, 400)
  const search = order({ area: 'Khu B', mode: 'spa', spaId: 0 })
  assert.equal((await call('/availability', search)).body.slots[0].options.length, 2)
  next.spas[0].area = 0
  assert.equal((await admin('config', next)).status, 400)
  next.spas[0].area = 1
  next.staff[0].areas = [0]
  assert.equal((await admin('config', next)).status, 400)
  next.staff[0].areas = [1]
  next.areas.push({ ...c.areas[0], id: 2 })
  assert.equal((await admin('config', next)).status, 200)
})
test('a pending or ongoing appointment prevents deletion, cancellation releases the area', async () => {
  const { call, login } = app()
  const admin = (path, data) => call('/ops/' + path, data, undefined, owner)
  const c = (await admin('config')).body
  c.areas.push({ ...c.areas[0], id: 1, name: 'Khu dự phòng' })
  await admin('config', c)
  const { token } = await login()
  const booking = (await call('/bookings', order({ version: 1 }), token)).body
  const remove = () => admin('config/delete', { type: 'areas', id: 0, version: 1 })
  assert.match((await remove()).body.error, /Điều phối/)
  assert.equal((await admin(booking.id, confirmed)).status, 200)
  assert.equal((await remove()).status, 409)
  assert.equal((await admin(booking.id + '/cancel', {})).status, 200)
  assert.equal((await remove()).status, 200)
  const history = (await call('/bookings', undefined, token)).body
  assert.equal(history[0].area, booking.area)
  assert.equal(history[0].status, 'cancelled')
})
test('deleting technicians never shifts appointments, payment splits or ratings onto another person', async () => {
  const { call, admin, login, env, c } = await configured()
  const { token } = await login()
  const remove = (version, id) => admin('config/delete', { type: 'staff', id, version })
  const b = (await call('/bookings', order({ version: 1, techId: 1 }), token)).body
  assert.equal((await remove(1, 1)).status, 409)
  assert.deepEqual((await remove(1, 0)).body.staff, [c.staff[1]])
  assert.deepEqual(
    (await admin('orders')).body[0].options.map((o) => o.techId),
    [1],
  )
  assert.equal((await admin(b.id, { status: 'confirmed', techId: 1 })).status, 200)
  assert.equal((await remove(2, 1)).status, 409)
  env.DB.prepare('UPDATE bookings SET start_at=?,end_at=? WHERE id=?')
    .bind(Date.now() - 7200000, Date.now() - 5000, b.id)
    .run()
  const empty = (await remove(2, 1)).body
  assert.deepEqual(empty.staff, [])
  assert.equal((await call('/catalog')).body.managedStaff, false)
  assert.equal((await admin(b.id + '/collect', { amount: b.price, tip: 0 })).status, 200)
  assert.equal((await call('/bookings/' + b.id + '/review', { stars: 5 }, token)).status, 200)
  const report = (await admin('report?month=' + dateOptions(Date.now())[0].slice(0, 7))).body
  assert.equal(report[0].tech, 'KTV 1')
  assert.equal(report[0].tech_amount, Math.round(b.price * 0.68))
  assert.equal(report[0].stars, 5)
  empty.staff = [c.staff[1]]
  empty.nextIds = { staff: 1 }
  assert.equal((await admin('config', empty)).status, 400)
  empty.staff[0].id = 2
  assert.equal((await admin('config', empty)).status, 200)
  const result = (await call('/availability', order())).body.slots[0].options[0]
  assert.equal(result.techId, 2)
  assert.equal(result.rating, undefined)
})
test('relocates the renamed zone once and preserves partner data, prices and future owner edits', async () => {
  const { call, admin, c, env } = await configured()
  delete c.locationVersion
  c.city = 'TP.HCM'
  const original = { lat: 10.7758, lng: 106.7009 }
  Object.assign(c.areas[0], original, { radius: 6 })
  c.areas.push({ ...original, id: 1, name: 'Quận 3', active: false, radius: 12 })
  Object.assign(c.staff[0], original)
  c.services[0].home[0] = 555000
  env.DB.prepare('UPDATE business SET version=8,config=? WHERE id=1').bind(JSON.stringify(c)).run()
  const [first, second] = await Promise.all([call('/catalog'), admin('config')])
  const data = first.body
  const current = second.body
  assert.equal(data.version, 9)
  assert.equal(current.version, 9)
  assert.equal(data.city, 'Buôn Ma Thuột, Đắk Lắk')
  assert.deepEqual(data.areas, [
    { id: 0, name: 'TP. Buôn Ma Thuột', active: true, lat: 12.68449, lng: 108.05087, radius: 6 },
  ])
  assert.equal(current.areas[1].active, false)
  assert.equal(current.staff[0].lng, data.areas[0].lng)
  assert.deepEqual(current.staff[1], c.staff[1])
  assert.deepEqual(current.spas, c.spas)
  assert.deepEqual(current.services, c.services)
  assert.equal((await admin('config', { ...c, version: 8 })).status, 409)
  current.city = 'Đắk Lắk'
  current.areas[0].lat = 12.681
  assert.equal((await admin('config', current)).status, 200)
  const after = (await call('/catalog')).body
  assert.equal(after.version, 10)
  assert.equal(after.city, current.city)
  assert.equal(after.areas[0].lat, 12.681)
})
test('only serves Buôn Ma Thuột and rechecks the radius before approving a pending pin', async () => {
  const { call, login } = app()
  const { token } = await login()
  const admin = (path, data) => call('/ops/' + path, data, undefined, owner)
  const c = (await admin('config')).body
  assert.equal(c.areas.length, 1)
  assert.equal(c.areas[0].radius, 5)
  for (const mode of ['home', 'spa']) {
    const outside = order({ mode, area: 'Quận 1' })
    assert.equal((await call('/availability', outside)).status, 400)
    assert.equal((await call('/bookings', outside, token)).status, 400)
  }
  for (const point of [
    { lat: 10.7758, lng: 106.7009 },
    { lat: 12.735, lng: 108.05 },
  ])
    assert.equal((await call('/bookings', order(point), token)).status, 400)
  const booking = (await call('/bookings', order({ lat: 12.71 }), token)).body
  assert.equal(booking.status, 'pending')
  assert.equal(booking.city, 'Buôn Ma Thuột, Đắk Lắk')
  c.areas[0].radius = 1
  c.city = 'Đắk Lắk'
  assert.equal((await admin('config', c)).status, 200)
  assert.deepEqual((await admin('orders')).body[0].options, [])
  assert.equal((await admin(booking.id, confirmed)).status, 409)
  assert.equal((await call('/bookings', undefined, token)).body[0].city, booking.city)
})
test('nearest eligible technician, days off, shift overrides and pending price snapshots', async () => {
  const { call, admin, c, login } = await configured()
  const { token } = await login()
  const b = order({ version: 1 })
  const { body: req } = await call('/bookings', b, token)
  assert.equal(req.suggested, 'KTV 1')
  const ops = (await admin('orders')).body
  assert.equal(ops[0].options[0].techId, 1)
  c.staff[1].off = [b.day]
  c.staff[0].shifts = [{ day: b.day, open: '12:00', close: '14:00' }]
  c.services[0].home[1] = 740000
  c.services[0].name = 'Tên mới'
  await admin('config', c)
  assert.equal((await call('/availability', b)).body.slots.length, 0)
  assert.equal((await admin(req.id, { status: 'confirmed', techId: 1 })).status, 409)
  const same = (await call('/bookings', undefined, token)).body[0]
  assert.equal(same.price, 640000)
  assert.equal(same.label, 'Massage toàn thân')
  assert.equal((await call('/bookings', order({ hour: '12:00', version: 1 }), token)).status, 409)
  const result = (await call('/availability', { ...b, hour: '12:00' })).body
  assert.deepEqual(
    result.slots[0].options.map((t) => t.techId),
    [0],
  )
})
test('room capacity, cash settlement, immutable splits, verified ratings, no duplicate receipts', async () => {
  const { call, admin, c, login, env } = await configured()
  const { token } = await login(),
    other = (await login()).token
  const b = order({ version: 1, mode: 'spa', spaId: 0, techId: 0, price: 560000 })
  const { body: r } = await call('/bookings', b, token)
  const { body: next } = await call('/bookings', { ...b, techId: 1 }, other)
  assert.equal((await admin(r.id, { status: 'confirmed', techId: 0, spaId: 0 })).status, 200)
  assert.equal((await admin(next.id, { status: 'confirmed', techId: 1, spaId: 0 })).status, 409)
  assert.equal((await call('/availability', b)).body.slots.length, 0)
  const payment = { amount: b.price, tip: 50000 },
    path = r.id + '/collect'
  assert.equal((await admin(path, payment)).status, 409)
  c.staff[0].share = 60
  await admin('config', c)
  env.DB.prepare('UPDATE bookings SET start_at=?,end_at=? WHERE id=?')
    .bind(Date.now() - 7200000, Date.now() - 5000, r.id)
    .run()
  const review = '/bookings/' + r.id + '/review'
  assert.equal((await call(review, { stars: 4 }, token)).status, 409)
  assert.equal((await admin(path, { amount: 1000, tip: 0 })).status, 400)
  assert.equal((await admin(path, payment)).status, 200)
  assert.equal((await admin(path, payment)).status, 409)
  assert.equal((await call(review, { stars: 4 }, other)).status, 409)
  assert.equal((await call(review, { stars: 6 }, token)).status, 400)
  assert.equal((await call(review, { stars: 5, comment: 'Tốt' }, token)).status, 200)
  assert.equal((await call(review, { stars: 1 }, token)).status, 409)
  const report = (await admin('report?month=' + dateOptions(Date.now())[0].slice(0, 7))).body
  assert.equal(report.length, 1)
  assert.deepEqual(
    [report[0].tech_amount, report[0].spa_amount, report[0].platform, report[0].stars],
    [430800, 56000, 123200, 5],
  )
  assert.equal((await admin(r.id + '/settle', {})).status, 200)
  assert.equal((await admin(r.id + '/settle', {})).status, 409)
  const ratings = (await call('/availability', { ...b, hour: '14:00' })).body
  assert.equal(ratings.slots[0].options[0].rating, 5)
})

test('delete a service from a fresh catalog, preserve IDs and history and block live appointments', async () => {
  const { call, login } = app()
  const admin = (path, data) => call('/ops/' + path, data, undefined, owner)
  const remove = (version, id) => admin('config/delete', { type: 'services', version, id })
  const { token } = await login()
  const b = (await call('/bookings', order(), token)).body
  assert.equal((await remove(0, 0)).status, 409)
  const c = (await remove(0, 1)).body
  assert.deepEqual(
    c.services.map((s) => s.id),
    [0, 2, 3],
  )
  assert.equal((await admin(b.id, confirmed)).status, 200)
  assert.equal((await remove(1, 0)).status, 409)
  await admin(b.id + '/cancel', {})
  assert.equal((await remove(1, 0)).status, 200)
  const history = (await call('/bookings', undefined, token)).body
  assert.equal(history[0].label, b.label)
  assert.equal(history[0].price, b.price)
  const catalog = (await call('/catalog')).body
  assert.deepEqual(catalog.services[1], { id: 1, active: false })
  assert.equal(catalog.services[2].name, 'Massage chân')
  assert.equal((await call('/availability', order())).status, 400)
  assert.equal(
    (await call('/bookings', order({ service: 2, duration: 60, price: 360000, version: 2 }), token))
      .status,
    201,
  )
  const next = (await remove(2, 3)).body
  assert.match((await remove(3, 2)).body.error, /ít nhất/)
  next.services.push({ ...c.services[0], id: 4 })
  assert.equal((await admin('config', next)).status, 200)
})
test('deleting a service unlinks spa prices and assignments without orphaning partners', async () => {
  const { admin, c } = await configured()
  const remove = (version) => admin('config/delete', { type: 'services', id: 0, version })
  assert.match((await remove(1)).body.error, /Tiệm thử/)
  for (const p of [...c.spas, ...c.staff]) p.services = [0, 2]
  c.spas[0].prices = [
    { service: 0, duration: 60, price: 555000 },
    { service: 2, duration: 60, price: 345000 },
  ]
  await admin('config', c)
  const next = (await remove(2)).body
  assert.deepEqual(next.staff[1].services, [2])
  assert.deepEqual(next.spas[0].services, [2])
  assert.deepEqual(next.spas[0].prices, [c.spas[0].prices[1]])
  assert.deepEqual((await admin('config', next)).body.spas[0].prices, next.spas[0].prices)
})

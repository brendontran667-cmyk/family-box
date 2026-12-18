import test from 'node:test'
import assert from 'node:assert/strict'
import { fixture, actor, config } from './firebase-fixture.mjs'
import { firestore } from '../backend/firestore.js'
import { importLegacy } from '../backend/migrate.js'
import { dateOptions, timestamp } from '../src/booking.ts'
import { candidates, distance } from '../backend/matching.js'
import { overdue, allocations, transfer, techKey, outstanding } from '../backend/settlements.js'
import { assets } from '../pwa/assets.mjs'
import { appAsset } from '../backend/owner-settings.js'
import { guestCodes, verifyStart } from '../backend/start.js'

async function setup(t) {
  const { env, call, user } = await fixture(t)
  env.FIREBASE_WEB = config
  const store = firestore(env)
  await importLegacy(env, store)
  env.DB = null
  const [owner, a, b, dispatch] = await Promise.all(
    ['owner', 'guest', 'other', 'dispatch'].map((x) => user(x)),
  )
  const ops = (path, body) => call('/ops/' + path, owner, body)
  await call('/identity', a, {})
  return { store, env: { ...env, store }, owner, a, b, dispatch, ops, call, user }
}
const day = dateOptions(Date.now())[1]
const job = { day, hour: '10:00', service: 0, duration: 60, mode: 'home' }
const staff = [0, 1, 2].map((id) => ({
  id,
  name: 'Mai ' + id,
  loginEmail: 'staff' + id + '@example.test',
  home: true,
  active: true,
  services: [0],
  areas: [0],
  spas: [0],
  week: [0, 1, 2, 3, 4, 5, 6],
  off: [],
  shifts: [],
  open: '08:00',
  close: '20:00',
  lat: 12.68,
  lng: 108.08 - id * 0.01,
  share: 68,
}))
test('travel, setup and straight line order at both exact thresholds', () => {
  const c = {
    staff,
    services: [],
    travel: 37,
    setup: 12,
    spas: [{ ...staff[0], area: 0, rooms: 3 }],
  }
  const point = { lat: 12.68, lng: 108.06 }
  const options = (mode, other, minutes) =>
    candidates(
      c,
      { ...job, mode },
      [{ mode: other, start_at: 0, end_at: timestamp(day, '10:00') - 60000 * minutes, techId: 0 }],
      point,
      0,
    ).map((o) => o.techId)
  for (const [mode, other, gap] of [
    ['spa', 'spa', 12],
    ['home', 'spa', 37],
    ['spa', 'home', 37],
    ['home', 'home', 37],
  ]) {
    assert.ok(!options(mode, other, gap - 1).includes(0))
    assert.ok(options(mode, other, gap).includes(0))
  }
  assert.deepEqual(options('home', 'home', 37), [2, 1, 0])
})

test('combo price, boundary at creation and approval, group refusal, replacement and pause', async (t) => {
  const { store, a, b, call, ops, user } = await setup(t)
  const c = (await ops('config')).data
  c.staff = staff.map((x) => ({ ...x, spas: [], bio: '', years: 2, phone: '' }))
  c.services[0].unit = 'cặp'
  const point = { lat: c.areas[0].lat + 0.02, lng: c.areas[0].lng }
  c.areas[0].radius = distance(c.areas[0], point)
  const write = () => store.commit([['system/business', c]])
  await write()
  const book = (extra) =>
    call('/bookings', a, {
      ...job,
      version: c.version,
      terms: '2026-12-v2',
      requestKey: crypto.randomUUID(),
      partySize: 2,
      price: 480000,
      area: c.areas[0].name,
      techId: 0,
      phone: '0900000000',
      name: 'Test',
      address: 'Test address',
      ...point,
      ...extra,
    })
  assert.equal((await book({ lat: point.lat + 0.001 })).status, 400)
  assert.equal((await book({ partySize: 1 })).status, 400)
  const result = await book({})
  assert.equal(result.status, 201, JSON.stringify(result.data))
  const { id } = result.data
  const get = () => store.get('bookings/' + id)
  assert.equal((await get()).price, 480000)
  const approve = () => ops(id, { techId: 0, status: 'confirmed' })
  const radius = c.areas[0].radius
  c.areas[0].radius -= 0.01
  await write()
  assert.equal((await approve()).status, 409)
  c.areas[0].radius = radius
  await write()
  assert.equal((await approve()).status, 200)
  const refused = (await get()).detail.groupAssignments[1].techId
  const secondary = await user('staff' + refused)
  const holds = () => store.query('holds', 'booking', 'EQUAL', id)
  assert.equal((await holds()).length, 1)
  assert.equal(
    (
      await call('/team', secondary, {
        id,
        revision: (await get()).updated_at,
        action: 'refused',
        reason: 'Ốm',
      })
    ).status,
    200,
  )
  assert.equal((await holds()).length, 0)
  assert.equal((await approve()).status, 200)
  assert.equal((await get()).detail.groupAssignments.length, 2)
  assert.notEqual((await holds())[0].techId, refused)
  c.areas[0].radius = 5
  await write()
  const lead = await user('staff0')
  const dashboard = async () => (await call('/team', lead)).data
  assert.equal(
    (
      await call('/team', lead, {
        action: 'ready',
        ready: false,
        version: (await dashboard()).version,
      })
    ).status,
    200,
  )
  assert.equal((await dashboard()).orders.length, 1)
  assert.ok(
    !candidates(await store.get('system/business'), job, [], null, 0).some((x) => x.techId === 0),
  )
  assert.deepEqual((await call('/bookings', b)).data, [])
  for (const action of ['move', 'cancel', 'review'])
    assert.ok(
      (await call('/bookings/' + id + '/' + action, b, { day, hour: '12:00', stars: 5 })).status >=
        400,
    )
})

test('central receipts split exact totals, individual partial transfers, deadlines and old debt', () => {
  const r = {
    centralized: true,
    holder: 'platform',
    tech_amount: 105,
    amount: 153,
    spa_amount: 27,
    platform: 26,
    tip: 5,
    due: 99,
    splits: [
      { techId: 0, name: 'An', commission: 50, tip: 3 },
      { techId: 1, name: 'An', commission: 50, tip: 2 },
    ],
  }
  const rows = allocations(r)
  assert.notEqual(techKey(rows[0]), techKey(rows[1]))
  for (const k of ['amount', 'tip', 'tech_amount', 'spa_amount', 'platform'])
    assert.equal(rows[0][k] + rows[1][k], r[k])
  assert.deepEqual(
    [98, 99, 100].map((n) => overdue(r, n)),
    [false, false, true],
  )
  const pay = (r, amount, techId, reference) =>
    transfer(r, { party: 'tech', amount, techId, reference }, 100)
  const one = pay(r, 41, 1, 'CK1')
  assert.deepEqual(
    allocations(one).map((x) => x.balance),
    [53, 11],
  )
  assert.throws(() => pay(one, 12, 1, 'CK2'))
  assert.throws(() => pay(one, 1, 0, 'CK1'))
  const two = pay(pay(one, 11, 1, 'CK2'), 53, 0, 'CK3')
  assert.ok(!two.settled_at)
  assert.equal(
    overdue(transfer(two, { party: 'spa', amount: 27, reference: 'CK4' }, 101), 102),
    false,
  )
  for (const holder of ['tech', 'spa', 'platform']) {
    const legacy = { ...r, holder, centralized: false }
    const party = holder === 'tech' ? 'spa' : 'tech'
    const next = transfer(legacy, { party, amount: 10, reference: 'old' }, 100)
    assert.equal(outstanding(next, holder), 0)
    assert.equal(outstanding(next, party), outstanding(legacy, party) - 10)
  }
})

test('owner bank settings, scoped guest, revoked dispatcher, private CRM and monthly costs', async (t) => {
  const { a, b, ops, store, call, dispatch, user } = await setup(t)
  const staff = await user('staff0')
  await ops('access', { role: 'dispatcher', email: 'dispatch@example.test' })
  assert.equal((await call('/ops/orders', dispatch)).status, 200)
  const id = crypto.randomUUID(),
    now = Date.now()
  for (const token of [a, b, dispatch, staff]) {
    for (const path of ['payout', 'directory', 'appIcon', 'report'])
      assert.equal((await call('/ops/' + path, token)).status, 403)
    for (const path of [id + '/collect', id + '/settle', 'start-exception', 'payout'])
      assert.equal((await call('/ops/' + path, token, {})).status, 403)
  }
  await ops('access', { email: 'dispatch@example.test', remove: true })
  assert.equal((await call('/ops/orders', dispatch)).status, 403)
  const pay = {
    enabled: true,
    bank: 'Test Bank',
    account: '00123456',
    recipient: 'TEST ONLY',
    version: 0,
  }
  assert.equal((await ops('payout', { ...pay, account: '0000000000' })).status, 400)
  assert.equal((await ops('payout', pay)).status, 200)
  assert.equal((await ops('payout', pay)).status, 409)
  const row = {
    ...job,
    id,
    customer: actor('guest'),
    status: 'confirmed',
    name: 'Sample',
    phone: '0900000000',
    price: 1000,
    created_at: now,
    start_at: now,
    end_at: now + 10000,
    detail: {},
  }
  await store.commit([
    ['bookings/' + id, row],
    ['bookings/c', { ...row, id: 'c', status: 'cancelled' }],
    ['bookings/p', { ...row, id: 'p', paidAt: now }],
    ['receipts/p', { day: '2026-12-05', platform: 100 }],
    ['receipts/q', { day: '2027-01-01', platform: 200 }],
  ])
  const list = (await call('/bookings', a)).data
  assert.deepEqual(
    list.filter((x) => x.payout).map((x) => x.payout.account),
    [pay.account],
  )
  assert.deepEqual((await call('/bookings', b)).data, [])
  const [profile] = (await ops('directory')).data
  assert.deepEqual([profile.visits, profile.cancelled, profile.sales], [1, 1, 1000])
  const costs = (
    await ops('costs?month=2026-12', {
      id: crypto.randomUUID(),
      label: 'Chi phí',
      amount: 35,
      day: '2026-12-03',
    })
  ).data
  assert.equal(costs.net, 65)
  const second = await user('guest')
  await call('/favorites', a, { enabled: true, service: 0 })
  assert.deepEqual((await call('/favorites', second)).data, [0])
  assert.deepEqual((await call('/favorites', b)).data, [])
  await call('/favorites', second, { enabled: false, service: 0 })
  assert.deepEqual((await call('/favorites', a)).data, [])
})

test('start expiry, rate limit, owner exception with audit', async (t) => {
  const { env, ops, store } = await setup(t)
  const now = Date.now(),
    id = crypto.randomUUID()
  const row = {
    id,
    customer: 'guest',
    status: 'confirmed',
    updated_at: now,
    start_at: now,
    end_at: now + 60000,
    progress: 'arrived',
    detail: { techId: 0 },
  }
  await store.commit([['bookings/' + id, row]])
  assert.deepEqual(await guestCodes(env, row, row.end_at), [])
  assert.deepEqual(await guestCodes(env, row, now - 900001), [])
  for (let i = 0; i < 5; i++)
    await assert.rejects(verifyStart(env, row, 0, 'wrong', now), { status: 400 })
  await assert.rejects(verifyStart(env, row, 0, 'wrong', now), { status: 429 })
  const body = { id, revision: now, techId: 0, reason: 'Khách xác nhận tại chỗ' }
  assert.equal((await ops('start-exception', body)).status, 200)
  assert.equal((await ops('start-exception', body)).status, 409)
  assert.ok((await store.query('audit')).some((x) => x.ref === id && x.event.includes(body.reason)))
})

test('all four manifests use versioned PNGs with original scopes, then reset', async (t) => {
  const { store, ops } = await setup(t)
  const files = assets()
  const images = Object.fromEntries(
    [180, 192, 512].map((n) => [n, files['lotus-' + n + '.png'].toString('base64')]),
  )
  assert.equal((await ops('appIcon', { images, version: 0 })).status, 200)
  for (const app of ['guest', 'admin', 'team', 'partner']) {
    const manifest = await (await appAsset(store, '/install/' + app + '/app.webmanifest')).json()
    for (const icon of manifest.icons) {
      assert.ok(icon.src.endsWith(app === 'guest' ? '?v=1' : '?v=role-0'))
      const png = await appAsset(store, icon.src.split('?')[0])
      if (app === 'guest') assert.equal(Buffer.from(await png.arrayBuffer()).readUInt32BE(16), parseInt(icon.sizes))
      else assert.equal(png.headers.get('Location'), '/portal-icons/' + app + '-' + parseInt(icon.sizes) + '.png')
    }
  }
  assert.equal((await ops('appIcon?app=team', { images, version: 0 })).status, 200)
  assert.equal((await appAsset(store, '/install/team/192.png')).status, 200)
  assert.equal((await appAsset(store, '/install/admin/192.png')).status, 302)
  assert.equal((await ops('appIcon?app=team', { reset: true, version: 1 })).status, 200)
  assert.equal((await appAsset(store, '/install/guest/192.png')).status, 200)
  assert.equal((await ops('appIcon', { reset: true, version: 1 })).status, 200)
  assert.equal((await appAsset(store, '/install/guest/180.png')).status, 302)
})

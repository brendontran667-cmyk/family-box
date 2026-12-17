import test from 'node:test'
import assert from 'node:assert/strict'
import { fixture, config } from './firebase-fixture.mjs'
import { firestore } from '../backend/firestore.js'
import { importLegacy } from '../backend/migrate.js'
import { reminders, validRunner } from '../backend/reminders.js'
import { dateOptions } from '../src/booking.ts'

test('KTV access, shifts, assignment, reminder, refusal, progress, payment and revocation', async (t) => {
  const { env, call, user } = await fixture(t)
  env.FIREBASE_WEB = config
  const store = firestore(env)
  await importLegacy(env, store)
  env.DB = null
  const owner = await user('owner'),
    ana = await user('ana'),
    guest = await user('guest'),
    other = await user('other')
  const ops = (path, body) => call('/ops/' + path, owner, body)
  const team = async (body, code = 200, token = ana) => {
    const r = await call('/team', token, body)
    assert.equal(r.status, code, JSON.stringify(r.data))
    return r.data
  }
  await team(undefined, 403, guest)
  assert.equal((await call('/internal/ktv-reminders', guest, {})).status, 401)
  const c = (await ops('config')).data
  c.staff = ['ana', 'other'].map((name, id) => ({
    id,
    name,
    loginEmail: name + '@example.test',
    open: '09:00',
    close: '18:00',
    active: true,
    week: [0, 1, 2, 3, 4, 5, 6],
    off: [],
    services: [0],
    home: true,
    lat: 12.684,
    lng: 108.08,
    areas: [0],
    share: 68,
    spas: [],
    shifts: [],
    years: 2,
    phone: '',
    bio: '',
  }))
  const set = await ops('config', c)
  assert.equal(set.status, 200, JSON.stringify(set.data))
  const day = dateOptions(Date.now())[1]
  const change = async (body, code) => team({ version: (await team()).version, ...body }, code)
  await change({ action: 'ready', ready: false })
  assert.equal((await team()).ready, false)
  await change({ action: 'ready', ready: true })
  await change({ action: 'calendar', kind: 'off', day })
  assert.ok((await team()).calendar.off.includes(day))
  await change({ action: 'calendar', kind: 'shift', day, open: '09:00', close: '17:00' })
  await call('/identity', guest, {})
  const book = await call('/bookings', guest, {
    version: (await team()).version,
    terms: '2026-12-v2',
    requestKey: crypto.randomUUID(),
    mode: 'home',
    area: 'TP. Buôn Ma Thuột',
    service: 0,
    duration: 60,
    price: 480000,
    day,
    hour: '10:00',
    name: 'Guest',
    phone: '0900000000',
    address: 'Địa chỉ thử',
  })
  assert.equal(book.status, 201, JSON.stringify(book.data))
  const id = book.data.id,
    key = 'bookings/' + id
  const assign = async () => {
    const r = await ops(id, { status: 'confirmed', techId: 0 })
    assert.equal(r.status, 200, JSON.stringify(r.data))
  }
  await assign()
  await change({ action: 'calendar', kind: 'off', day }, 409)
  const job = async () => (await team()).orders[0]
  assert.equal((await job()).phone, undefined)
  assert.equal((await job()).place, null)
  const act = async (action, extra = {}, code = 200, token) =>
    team({ action, id, revision: (await job()).revision, ...extra }, code, token)
  await act('accepted', {}, 409, other)
  await act('refused', { reason: 'Trùng ca' })
  assert.equal((await team()).orders.length, 0)
  assert.equal((await store.get(key)).status, 'pending')
  await assign()
  await act('accepted')
  assert.equal((await job()).place, 'Địa chỉ thử')
  await act('started', {}, 409)
  const now = Date.now()
  await store.commit([
    [key, { ...(await store.get(key)), start_at: now + 300000, end_at: now + 3900000 }],
  ])
  const clock = { ...env, store, PUSH_VAPID: 'mock' }
  await reminders(clock, now)
  const first = await store.snapshot(key)
  assert.ok((await store.query('audit')).some(x=>x.ref===id&&x.event.includes('nhắc ca')))
  assert.equal(first.data.remindedStart, now + 300000)
  await reminders(clock, now)
  assert.equal((await store.snapshot(key)).time, first.time)
  for (const step of ['travel', 'arrived']) await act(step)
  const codes=async()=> (await call('/bookings',guest)).data[0].startCodes
  const [{code}]=await codes()
  assert.match(code,/^[0-9]{6}$/)
  await act('started',{code:'wrong'},400)
  await act('started',{code})
  await act('started',{code},409)
  assert.deepEqual(await codes(),[])
  const cash = { payment: 'tech', amount: 480000, tip: 10000 }
  await act('finished', cash, 409)
  await store.commit([
    [key, { ...(await store.get(key)), start_at: now - 3601000, end_at: now - 1000 }],
  ])
  assert.equal((await job()).phone,undefined)
  assert.equal((await job()).place,null)
  await act('finished',cash,400)
  await act('finished',{payment:'platform'})
  assert.equal((await team()).income.length,0)
  assert.equal((await ops(id+'/collect',{holder:'platform',amount:480000,tip:10000})).status,200)
  await act('finished', cash, 409)
  assert.equal((await team()).income[0].amount, 336400)
  assert.equal((await team(undefined, 200, other)).income.length, 0)
  assert.equal((await job()).phone, undefined)
  const after = (await ops('config')).data
  await store.commit([['pushDevices/tech-0',{devices:['old-phone']}]])
  after.staff[0].loginEmail = ''
  assert.equal((await ops('config', after)).status, 200)
  await team(undefined, 403)
  assert.ok(!await store.get('pushDevices/tech-0'))
  assert.ok((await store.get('system/business')).staff[0].pushGeneration)
  assert.ok((await store.query('audit')).some(x=>x.ref==='KTV-0'&&x.event.includes('Thu hồi')))
})
test('only the named main-branch workflow runs reminders', () => {
  const repository = 'brendontran667-cmyk/family-box',
    ref = 'refs/heads/main'
  const claims = {
    repository,
    ref,
    event_name: 'schedule',
    workflow_ref: repository + '/.github/workflows/ktv-reminders.yml@' + ref,
  }
  assert.ok(validRunner(claims))
  assert.ok(!validRunner({ ...claims, event_name: 'pull_request' }))
  assert.ok(!validRunner({ ...claims, repository: 'other' }))
})

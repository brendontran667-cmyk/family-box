import test from 'node:test'
import assert from 'node:assert/strict'
import { fixture, actor, config } from './firebase-fixture.mjs'
import { firestore } from '../backend/firestore.js'
import { settings, saveSettings } from '../backend/business.js'
import { database } from './db.mjs'
import { tnServices } from '../backend/tn-catalog.js'
import { extraLines } from '../backend/visits.js'
import { validateSearch } from '../backend/matching.js'
import { dateOptions } from '../src/booking.ts'

class AuthFake {
  users = new Map()
  async listUsers() { return { users: [...this.users.values()] } }
  async getUser(uid) {
    if (!this.users.has(uid)) throw Object.assign(Error(), { code: 'auth/user-not-found' })
    return structuredClone(this.users.get(uid))
  }
  async createUser(data) {
    if ([...this.users.values()].some(u => u.email === data.email))
      throw Object.assign(Error(), { code: 'auth/email-already-exists' })
    const { password, ...fields } = data
    const user = { uid: crypto.randomUUID(), ...fields }
    this.users.set(user.uid, user)
    return structuredClone(user)
  }
  async updateUser(uid, data) {
    const user = await this.getUser(uid)
    if (data.email && [...this.users.values()].some(u => u.uid !== uid && u.email === data.email))
      throw Object.assign(Error(), { code: 'auth/email-already-exists' })
    const { password, ...fields } = data
    Object.assign(user, fields)
    this.users.set(uid, user)
    return structuredClone(user)
  }
  async revokeRefreshTokens() {}
  async deleteUser(uid) { this.users.delete(uid) }
}
async function setup(t) {
  const f = await fixture(t)
  const c = await settings(f.env)
  c.services.push(...tnServices(4))
  c.spas = [{ id: 0, name: 'Tiệm A', active: true, area: 0, services: c.services.map(s => s.id) }]
  c.staff = [{ id: 0, name: 'KTV A', active: true, home: true, spas: [0] }]
  f.env.FIREBASE_WEB = config
  f.env.authAdmin = new AuthFake()
  f.env.store = firestore(f.env)
  await f.env.store.commit([
    ['system/guard', { revision: 0 }, false],
    ['system/business', c, false],
    ['system/access', { users: [] }, false],
  ])
  const owner = await f.user('owner'), guest = await f.user('guest')
  f.env.authAdmin.users.set(actor('owner'), { uid: actor('owner'), email: 'owner@example.test', emailVerified: true })
  return { ...f, owner, guest, c, store: f.env.store }
}
const account = (patch = {}) => ({ action: 'create', email: 'tech@example.test', name: 'KTV A',
  password: 'temporary-pass-123', role: 'technician', techId: 0, disabled: false, ...patch })

test('owner manages Firebase accounts, links roles, protects owner and revokes access', async t => {
  const { call, owner, guest, store, env } = await setup(t)
  const api = (body) => call('/ops/accounts', owner, body)
  assert.equal((await call('/ops/accounts', guest)).status, 403)
  assert.equal((await call('/ops/accounts', guest, account())).status, 403)
  assert.equal((await api(account({ email: 'owner@example.test' }))).status, 400)
  assert.equal((await api(account({ password: 'short' }))).status, 400)
  assert.equal((await api(account())).status, 200)
  assert.equal((await api(account())).status, 409)
  const created = (await api()).data.users.find(u => u.email === 'tech@example.test')
  assert.equal(created.role, 'technician')
  assert.equal(created.verified, true)
  assert.equal(created.disabled, false)
  assert.ok(!JSON.stringify((await api()).data).includes('temporary-pass'))
  assert.equal((await store.get('system/business')).staff[0].loginEmail, 'tech@example.test')
  assert.equal((await api({ action: 'delete', uid: actor('owner') })).status, 403)
  assert.equal((await api({ ...account({ email: 'new@example.test', role: 'partner', spaId: 0 }),
    action: 'update', uid: created.uid, password: '' })).status, 200)
  assert.equal((await store.get('system/business')).staff[0].loginEmail, '')
  assert.equal((await store.get('system/access')).users[0].role, 'partner')
  assert.equal((await api({ action: 'delete', uid: created.uid })).status, 200)
  assert.equal(env.authAdmin.users.has(created.uid), false)
  assert.deepEqual((await store.get('system/access')).users, [])
})

test('spa deletion blocks live bookings and sole assignments, revokes partners and preserves IDs', async t => {
  const { call, owner, store, c } = await setup(t)
  const api = (body) => call('/ops/config/delete', owner, body)
  const now = Date.now(), id = crypto.randomUUID()
  await store.commit([['bookings/' + id, { id, mode: 'spa', status: 'confirmed', start_at: now + 10000,
    end_at: now + 60000, detail: { spaId: 0 } }, false]])
  assert.equal((await api({ type: 'spas', id: 0, version: 0 })).status, 409)
  await store.commit([['bookings/' + id, { id, mode: 'spa', status: 'cancelled', start_at: now + 10000,
    end_at: now + 60000, detail: { spaId: 0 } }]])
  c.staff[0].home = false
  await store.commit([['system/business', c]])
  assert.equal((await api({ type: 'spas', id: 0, version: 0 })).status, 409)
  c.staff[0].home = true
  await store.commit([['system/business', c], ['system/access', { users: [
    { email: 'partner@example.test', role: 'partner', spaId: 0, active: true, channel: 'abc' },
  ] }]])
  const result = await api({ type: 'spas', id: 0, version: 0 })
  assert.equal(result.status, 200)
  assert.equal(result.data.spas[0].id, 0)
  assert.equal(result.data.spas[0].deleted, true)
  assert.deepEqual(result.data.staff[0].spas, [])
  assert.deepEqual((await store.get('system/access')).users, [])
  assert.equal((await store.get('bookings/' + id)).status, 'cancelled')
  assert.equal((await call('/catalog')).data.spas.length, 0)
})

test('home add-ons cannot be primary or attached to non-body visits', async t => {
  const { call, store } = await setup(t)
  const c = await settings({ store })
  const named = (name) => c.services.find(s => s.name === name)
  for (const name of ['Cắt tóc Nam', 'Cạo mặt', 'Ráy tai', 'Đánh mắt', 'Se lỗ gèn',
    'Làm móng tay + chân', 'Chà hồng gót chân', 'Chăm sóc da mặt cơ bản']) {
    assert.equal(named(name).homeAddon, true, name)
  }
  const addon = named('Cắt tóc Nam'), body = named('Body thư giãn'), nonbody = named('Massage chân')
  const b = { mode: 'home', area: c.areas[0].name, service: addon.id, duration: addon.minutes[0],
    day: dateOptions(Date.now(), c.days)[1] }
  assert.throws(() => validateSearch(c, b, Date.now()), { status: 400 })
  assert.doesNotThrow(() => validateSearch(c, { ...b, mode: 'spa' }, Date.now()))
  const extras = [{ service: addon.id, duration: addon.minutes[0] }]
  assert.throws(() => extraLines(c, { mode: 'home', service: nonbody.id, extras }), { status: 400 })
  assert.equal(extraLines(c, { mode: 'home', service: body.id, extras })[0].service, addon.id)
  assert.equal(extraLines(c, { mode: 'spa', service: nonbody.id, extras, spaId: 0 })[0].service, addon.id)
  assert.equal((await call('/availability', null, b)).status, 400)
})

test('unpriced add-on drafts stay private until the available mode has a price', async () => {
  const env = database()
  const c = await settings(env)
  const item = { ...c.services[0], id: 4, name: 'Nặn mụn', active: false,
    homeAddon: true, homeBody: false, homeAvailable: true, spaAvailable: false,
    minutes: [30], home: [0], spa: [0] }
  const saved = await saveSettings(env, { version: c.version, serviceOnly: true, item })
  await assert.rejects(saveSettings(env, { version: saved.version, serviceOnly: true,
    item: { ...item, active: true } }), { status: 400 })
  const live = await saveSettings(env, { version: saved.version, serviceOnly: true,
    item: { ...item, active: true, home: [80000] } })
  assert.equal(live.services.find(s => s.id === 4).homeAddon, true)
  assert.equal(live.services.find(s => s.id === 4).spa[0], 0)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { SignJWT, exportJWK, generateKeyPair } from 'jose'
import { database } from './db.mjs'
import { otp } from './otp.mjs'
import { dateOptions } from '../src/booking.ts'
import { firestore, photoWrites, photos } from '../backend/firestore.js'
import { importLegacy, verifyImport } from '../backend/migrate.js'
import worker from '../backend/worker.js'

const projectId = 'tn-spa-bmt-667'
const host = 'https://spa.example.test'
const options = { projectId, apiKey: 'test' }
const config = JSON.stringify(options)
const serviceId = 'o0Elew4L5xZAn9CPgwNx1P882eU2'
const actor = (s) => s.padEnd(28, 'x')

async function fixture(t) {
  const { publicKey, privateKey } = await generateKeyPair('RS256')
  const jwk = { ...(await exportJWK(publicKey)), kid: 'one', alg: 'RS256' }
  const docs = new Map(),
    users = new Map()
  let revision = 0
  const getPath = (name) => name.split('/documents/')[1]
  const number = (v) => v?.stringValue ?? Number(v?.integerValue)
  const env = database()
  const user = async (name, verified = true) => {
    const email = name + '@example.test'
    const id = actor(name)
    const token = await new SignJWT({
      email,
      auth_time: Math.floor(Date.now() / 1000),
      email_verified: verified,
      firebase: { sign_in_provider: 'password' },
    })
      .setAudience(projectId)
      .setIssuer('https://securetoken.google.com/' + projectId)
      .setSubject(id)
      .setIssuedAt()
      .setExpirationTime('1h')
      .setProtectedHeader({ alg: 'RS256', kid: 'one' })
      .sign(privateKey)
    users.set(token, { email, localId: id, emailVerified: verified })
    return token
  }
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    const path = String(url)
    if (path.includes('googleapis.com/service_accounts/')) return Response.json({ keys: [jwk] })
    const data = opts.body ? JSON.parse(opts.body) : null
    if (path === 'https://api.resend.com/emails') {
      env.mail.push({ data, key: opts.headers['Idempotency-Key'] })
      return Response.json({}, { status: env.failMail ? 429 : 200 })
    }
    if (path.includes('accounts:lookup')) return Response.json({ users: [users.get(data.idToken)] })
    if (path.includes('accounts:signInWithPassword'))
      return Response.json({ localId: serviceId, idToken: 'test' })
    assert.ok(path.startsWith('https://firestore.googleapis.com/'))
    if (path.endsWith(':commit')) {
      for (const w of data.writes) {
        const before = docs.get(getPath(w.update?.name || w.delete))
        const pre = w.currentDocument
        if (
          pre &&
          (pre.updateTime ? pre.updateTime !== before?.updateTime : pre.exists !== !!before)
        )
          return Response.json({ error: { status: 'FAILED_PRECONDITION' } }, { status: 409 })
      }
      for (const w of data.writes) {
        if (w.delete) docs.delete(getPath(w.delete))
        else docs.set(getPath(w.update.name), { ...w.update, updateTime: 'test-' + ++revision })
      }
      return Response.json({})
    }
    if (path.endsWith(':runQuery')) {
      const q = data.structuredQuery
      const f = q.where?.fieldFilter
      const rows = [...docs.entries()].filter(([k, r]) => {
        if (!k.startsWith(q.from[0].collectionId + '/')) return false
        if (!f) return true
        const n = number(r.fields[f.field.fieldPath]),
          v = number(f.value)
        return f.op === 'EQUAL' ? n === v : f.op === 'GREATER_THAN' ? n > v : n >= v
      })
      return Response.json(rows.map(([, document]) => ({ document })))
    }
    const d = docs.get(getPath(path))
    return d ? Response.json(d) : Response.json({}, { status: 404 })
  })
  async function call(path, session, body) {
    const res = await worker.fetch(
      new Request(host + path, {
        method: body ? 'POST' : 'GET',
        headers: {
          Origin: host,
          'Content-Type': 'application/json',
          'X-FamilyBox-Session': session || '',
          'oai-authenticated-user-email': env.OWNER_EMAIL,
          'oai-authenticated-user-id': 'owner',
        },
        body: body ? JSON.stringify(body) : undefined,
      }),
      env,
    )
    return { status: res.status, data: await res.json() }
  }
  return { env, call, user, docs, users }
}
test('migrate once, verify Firebase tokens, link legacy, book, collect, review and delete', async (t) => {
  const { env, call, user, docs, users } = await fixture(t)
  const { data: member } = await call('/register', null, {})
  env.DB.prepare('UPDATE customers SET last_step=1 WHERE id=?').bind(member.id).run()
  const legacyId = crypto.randomUUID()
  env.DB.prepare(
    `INSERT INTO bookings(id,customer,request_key,mode,area,service,duration,day,hour,start_at,end_at,price,name,phone,created_at,updated_at,status)
 VALUES (?,?,'sample','spa','a',1,60,'2026-10-12','12:00',?,?,460000,'test','0900000000',0,0,'cancelled')`,
  )
    .bind(legacyId, member.id, Date.now() - 3900000, Date.now() - 20000)
    .run()
  env.FIREBASE_WEB = config
  const store = firestore(env)
  await importLegacy(env, store)
  await importLegacy(env, store)
  assert.equal(docs.size, 4)
  assert.equal(await verifyImport(env, store), true)
  assert.equal((await store.get('legacy/' + member.id)).session_hash, undefined)
  env.DB = null
  const who = await user('guest'),
    admin = await user('owner'),
    other = await user('other'),
    unverified = await user('unverified', false)
  const ops = (path, body) => call('/ops/' + path, admin, body)
  assert.equal((await call('/ops/config')).status, 401)
  assert.equal((await call('/ops/push', who, { action: 'enable' })).status, 403)
  assert.equal((await call('/push', unverified)).status, 403)
  assert.equal((await call('/push')).status, 401)
  assert.equal((await call('/ops/config', who)).status, 403)
  assert.equal((await call('/bookings', unverified)).status, 403)
  assert.equal((await call('/bookings', 'forged')).status, 401)
  assert.equal((await call('/identity', who, {})).status, 200)
  assert.equal((await store.get('customers/' + actor('guest'))).email, 'guest@example.test')
  assert.equal((await call('/register', null, {})).status, 401)
  assert.deepEqual((await call('/favorites', who, { service: 2, enabled: true })).data, [2])
  assert.deepEqual((await call('/favorites', other)).data, [])
  assert.deepEqual((await call('/favorites', who)).data, [2])
  assert.equal((await call('/favorites', who, { service: 100, enabled: true })).status, 409)
  assert.deepEqual((await call('/favorites', who, { service: 2, enabled: false })).data, [])
  const link = { id: member.id, code: otp(member.secret) }
  assert.deepEqual((await call('/link-legacy', who, link)).data, { count: 1 })
  assert.equal((await call('/link-legacy', other, link)).status, 400)
  assert.equal((await call('/bookings', who)).data[0].id, legacyId)
  const b = {
    version: 0,
    terms: '2026-12-v1',
    requestKey: crypto.randomUUID(),
    mode: 'home',
    area: 'TP. Buôn Ma Thuột',
    service: 0,
    duration: 60,
    price: 480000,
    day: dateOptions(Date.now())[1],
    hour: '10:00',
    name: 'Guest',
    phone: '0900000000',
    address: 'Địa chỉ thử',
  }
  assert.equal((await call('/availability', null, b)).status, 200)
  assert.equal((await call('/bookings', unverified, b)).status, 403)
  assert.equal((await call('/bookings', who, { ...b, terms: null })).status, 400)
  Object.assign(env, { RESEND_API_KEY: 'mock', RESEND_FROM: 'test@example.test', mail: [] })
  const booking = await call('/bookings', who, b)
  assert.equal(booking.status, 201)
  const id = booking.data.id
  assert.equal((await call('/bookings', who, b)).data.id, id)
  assert.equal(env.mail.length, 2)
  assert.notEqual(env.mail[0].key, env.mail[1].key)
  assert.deepEqual(env.mail[0].data.to, ['guest@example.test'])
  assert.ok(!JSON.stringify(env.mail).includes(b.phone))
  assert.ok(!JSON.stringify(env.mail).includes(b.address))
  assert.equal(
    (await call('/bookings', who, { ...b, requestKey: crypto.randomUUID() })).status,
    409,
  )
  assert.equal((await call('/bookings/' + id + '/cancel', other, {})).status, 409)
  assert.deepEqual((await call('/bookings', other)).data, [])
  assert.equal((await ops('orders')).data[0].id, id)
  assert.equal((await ops('config/delete', { type: 'services', id: 0, version: 0 })).status, 409)
  assert.equal((await ops(id, { status: 'confirmed', technician: 'An' })).status, 200)
  env.failMail = true
  const req = { hour: '12:00', day: b.day }
  assert.equal((await call('/bookings/' + id + '/move', other, req)).status, 409)
  assert.equal((await call('/bookings/' + id + '/move', who, req)).status, 200)
  const held = await store.get('bookings/' + id)
  assert.equal(held.hour, b.hour)
  assert.ok((await ops('audit')).data.logs.some((x) => x.actor === 'Resend'))
  env.failMail = false
  assert.equal((await ops(id + '/move', { approve: true, ref: 'stale' })).status, 409)
  assert.equal((await ops(id + '/move', { approve: true, ref: held.change.ref })).status, 200)
  const row = await store.get('bookings/' + id)
  assert.equal(row.hour, '12:00')
  assert.equal(row.status, 'confirmed')
  assert.equal((await call('/ops/audit', who)).status, 403)
  assert.ok((await ops('audit')).data.logs.some((l) => l.event === 'Đã duyệt đổi giờ'))
  await store.commit([
    ['bookings/' + id, { ...row, start_at: Date.now() - 4000000, end_at: Date.now() - 1000 }],
  ])
  assert.equal((await ops(id + '/collect', { amount: 480000, tip: 10000 })).status, 400)
  assert.equal(
    (await ops(id + '/collect', { amount: 480000, tip: 10000, holder: 'spa' })).status,
    200,
  )
  assert.equal((await store.get('receipts/' + id)).holder, 'spa')
  assert.equal((await ops(id + '/settle', {})).status, 200)
  assert.equal((await ops(id + '/settle', {})).status, 409)
  assert.equal(
    (await call('/bookings/' + id + '/review', who, { stars: 5, comment: 'Tốt' })).status,
    200,
  )
  const removed = (await ops('config/delete', { type: 'services', id: 0, version: 0 })).data
  assert.equal(removed.services[0].id, 1)
  const first = (await call('/bookings', who)).data[0]
  assert.equal(first.label, 'Massage toàn thân')
  assert.equal(first.techShare, undefined)
  assert.equal(first.stars, 5)
  const report = await ops('report?month=' + dateOptions(Date.now())[0].slice(0, 7))
  assert.equal(report.data[0].stars, 5)
  const a = firestore(env),
    c = firestore(env)
  await Promise.all([a.begin(), c.begin()])
  await a.save(['system/business', removed])
  await assert.rejects(c.save(['system/business', removed]), (e) => e.status === 409)
  const bytes = new Uint8Array(700500).fill(15)
  await store.commit(photoWrites('file.jpg', bytes))
  assert.deepEqual((await photos(store).get('images/file.jpg')).body, bytes)
  users.get(admin).disabled = true
  assert.equal((await ops('config')).status, 401)
})

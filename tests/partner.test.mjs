import test from 'node:test'
import assert from 'node:assert/strict'
import { fixture, config } from './firebase-fixture.mjs'
import { firestore } from '../backend/firestore.js'
import { importLegacy } from '../backend/migrate.js'
import { dateOptions } from '../src/booking.ts'

test('partner configuration, scoped staff, catalog, hours, permissions and revocation', async (t) => {
  const { env, call, user } = await fixture(t)
  env.FIREBASE_WEB = config
  const db = firestore(env)
  await importLegacy(env, db)
  env.DB = null
  const [owner, a, b, guest] = await Promise.all(['owner', 'a', 'b', 'guest'].map((n) => user(n)))
  const req = async (path, auth, body, status = 200) => {
    const r = await call(path, auth, body)
    assert.equal(r.status, status, path + ' ' + JSON.stringify(r.data).slice(0, 200))
    return r.data
  }
  const ops = (path, body) => req('/ops/' + path, owner, body)
  const configData = await ops('config')
  const week = {
    active: true,
    open: '09:00',
    close: '20:00',
    week: [0, 1, 2, 3, 4, 5, 6],
    off: [],
    shifts: [],
    services: [0],
    phone: '',
  }
  configData.spas = [0, 1].map((id) => ({
    ...week,
    id,
    name: 'Tiệm ' + id,
    rooms: 3,
    share: 20,
    area: 0,
    address: 'Địa chỉ ' + id,
  }))
  configData.staff = [0, 1].map((id) => ({
    ...week,
    id,
    name: 'KTV ' + id,
    spas: [id],
    home: true,
    areas: [0],
    share: 60,
    lat: 12.684,
    lng: 108.08,
    years: 2,
    bio: '',
    loginEmail: 'staff' + id + '@example.test',
  }))
  await ops('config', configData)
  for (const [spaId, email] of ['a@example.test', 'b@example.test'].entries())
    await ops('access', { email, role: 'partner', spaId })
  const api = (body, status = 200, token = a) => req('/partner/api', token, body, status)
  const read = () => api()
  const edit = async (action, data, status = 200) =>
    api({ action, data, spaId: 0, version: (await read()).version }, status)
  await api(undefined, 403, guest)
  await req('/ops/config', a, configData, 403)
  await req('/ops/access', a, undefined, 403)
  const first = await read()
  assert.equal(first.shop.id, 0)
  assert.deepEqual(
    first.staff.map((x) => x.id),
    [0],
  )
  assert.ok(!JSON.stringify(first).includes('staff0@example.test'))
  await api({ action: 'shop', spaId: 1, version: first.version, data: { name: 'Bad' } }, 403)
  await edit('shop', {
    name: 'Sen',
    rooms: 4,
    share: 1,
    phone: '0900000000',
    lat: 12.68,
    lng: 108.08,
  })
  await api({ action: 'shop', spaId: 0, version: first.version, data: { name: 'Lost' } }, 409)
  assert.equal((await ops('config')).spas[0].share, 20)
  assert.equal((await api(undefined, 200, b)).shop.name, 'Tiệm 1')
  await edit('staff', { id: 1 }, 403)
  await edit('shop', { logo: 'foreign.jpg' }, 400)
  const png =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/a2kAAAAASUVORK5CYII='
  await edit('shop', { logo: png, gallery: [png] })
  assert.equal((await read()).shop.gallery.length, 1)
  const person = {
    ...week,
    years: 3,
    bio: 'Chăm sóc',
    name: 'KTV mới',
    share: 100,
    loginEmail: 'bad@example.test',
  }
  await edit('addStaff', person)
  const added = (await read()).staff.at(-1)
  assert.equal(added.linked, false)
  await edit('removeStaff', { id: added.id })
  assert.equal((await read()).staff.length, 1)
  await edit('services', { services: [0], prices: [{ service: 0, duration: 60, price: 345000 }] })
  await edit('staff', { ...person, name: 'Mai', id: 0 })
  assert.equal((await ops('config')).staff[0].name, 'KTV 0')
  await api({ action: 'propose', spaId: 0, name: 'Dịch vụ mới', description: 'Liệu trình 45 phút' })
  assert.equal((await api(undefined, 200, b)).proposals.length, 0)
  const proposal = (await ops('proposals'))[0]
  await ops('proposals', { id: proposal.id, status: 'accepted' })
  assert.equal((await read()).proposals[0].status, 'accepted')
  const day = dateOptions(Date.now())[1]
  const q = {
    mode: 'spa',
    spaId: 0,
    service: 0,
    area: configData.areas[0].name,
    duration: 60,
    day,
    hour: '10:00',
  }
  const slots = async () => (await req('/availability', guest, q)).slots
  assert.equal((await slots())[0].options[0].name, 'Mai')
  await edit('shop', { accepting: false })
  assert.equal((await slots()).length, 0)
  await edit('shop', { accepting: true })
  await edit('staff', { ...person, id: 0, off: [day] })
  assert.equal((await slots()).length, 0)
  await edit('staff', { ...person, id: 0, name: 'Mai' })
  const sent = []
  env.messaging = { send: async (msg) => sent.push(msg.webpush.fcmOptions.link) }
  await req('/partner/push', a, { action: 'enable', token: 'a'.repeat(130) })
  await req('/partner/push', b, { action: 'enable', token: 'b'.repeat(130) })
  await req('/identity', guest, {})
  const { id } = await req(
    '/bookings',
    guest,
    {
      ...q,
      version: (await read()).version,
      terms: '2026-12-v2',
      requestKey: crypto.randomUUID(),
      price: 345000,
      techId: 0,
      phone: '0900000000',
      name: 'Khách thử',
    },
    201,
  )
  assert.deepEqual(sent, ['https://tn-spa-bmt-667.web.app/partner?booking='+id])
  assert.equal((await api(undefined, 200, b)).orders.length, 0)
  await edit('removeStaff', { id: 0 }, 409)
  const act = async (action, extra = {}, status = 200) =>
    api({ action, spaId: 0, id, revision: (await read()).orders[0].updated_at, ...extra }, status)
  for (const action of ['confirmed', 'declined', 'move', 'collect', 'reply'])
    await api({ action, spaId: 1, id }, 403, b)
  await act('confirmed', { techId: 1 }, 403)
  await act('confirmed', { techId: 0 })
  assert.equal((await read()).orders[0].technician, 'Mai')
  await edit('shop', { accepting: false })
  assert.equal((await slots()).length, 0)
  assert.equal((await read()).orders[0].status, 'confirmed')
  await edit('shop', { off: [day] }, 409)
  await edit('shop', { accepting: true })
  await req('/bookings/' + id + '/move', guest, { day, hour: '12:00' })
  await act('move', { approve: true, ref: (await read()).orders[0].change.ref })
  const key = 'bookings/' + id
  await db.commit([
    [key, { ...(await db.get(key)), start_at: Date.now() - 3601000, end_at: Date.now() - 1000 }],
  ])
  await act('collect', { amount: 345000, tip: 1000, holder: 'tech' },403)
  await act('collect', { amount: 345000, tip: 1000 }, 403)
  await ops(id+'/collect',{holder:'platform',amount:345000,tip:1000})
  await req('/bookings/' + id + '/review', guest, {
    stars: 4,
    techId: 0,
    comment: 'private comment',
    spaComment: 'for spa',
  })
  const view = await read()
  assert.equal(view.income[0].holder, 'platform')
  assert.equal(view.income[0].reviews[0].spaComment, 'for spa')
  assert.ok(!JSON.stringify(view).includes('private comment'))
  assert.equal((await api(undefined, 200, b)).income.length, 0)
  await act('reply', { techId: 0, text: 'Cảm ơn bạn' })
  assert.equal((await req('/bookings', guest))[0].partnerReplies[0].text, 'Cảm ơn bạn')
  await act('reply', { techId: 0, text: 'duplicate' }, 409)
  await edit('removeStaff', { id: 0 })
  const staff = (await ops('config')).staff[0]
  assert.equal(staff.home, true)
  assert.equal(staff.active, true)
  assert.deepEqual(staff.spas, [])
  await ops('access', { email: 'a@example.test', remove: true })
  await api(undefined, 403)
  await req('/partner/push', a, undefined, 403)
})

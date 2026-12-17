import test from 'node:test'
import assert from 'node:assert/strict'
import { fixture, config } from './firebase-fixture.mjs'
import { firestore } from '../backend/firestore.js'
import { importLegacy } from '../backend/migrate.js'
import { dateOptions } from '../src/booking.ts'
import { membership, prioritize, performance, nextMonth } from '../backend/club.js'
import { manifest } from '../scripts/firestore-backup.mjs'

async function setup(t) {
  const { env, call, user } = await fixture(t)
  env.FIREBASE_WEB = config
  const store = firestore(env)
  await importLegacy(env, store)
  env.DB = null
  const owner = await user('owner'),
    guest = await user('guest', true, 'google.com'),
    other = await user('other')
  async function req(path, body, status = 200, token = path.startsWith('/ops/') ? owner : guest) {
    const result = await call(path, token, body)
    assert.equal(result.status, status, path + ' ' + JSON.stringify(result.data.error))
    return result.data
  }
  let c = await req('/ops/config')
  const week = {
    open: '08:00',
    close: '20:00',
    active: true,
    week: [0, 1, 2, 3, 4, 5, 6],
    off: [],
    shifts: [],
    services: [0, 1, 2],
    phone: '',
  }
  c.spas = [
    { ...week, id: 0, name: 'Spa mẫu', address: 'Địa chỉ thử', area: 0, rooms: 2, share: 20 },
  ]
  c.staff = [
    {
      ...week,
      id: 0,
      name: 'KTV mẫu',
      areas: [0],
      spas: [0],
      home: true,
      share: 70,
      years: 2,
      bio: '',
      lat: 12.684,
      lng: 108.08,
      loginEmail: 'tech@example.test',
    },
  ]
  c.services[0].spa[0] = 500000
  c = await req('/ops/config', c)
  const days = dateOptions(Date.now(), 60)
  const booking = () => ({
    version: c.version,
    terms: '2026-12-v2',
    requestKey: crypto.randomUUID(),
    mode: 'spa',
    spaId: 0,
    techId: 0,
    price: 500000,
    day: days[2],
    hour: '10:00',
    area: c.areas[0].name,
    service: 0,
    duration: 60,
    name: 'Khách thử',
    phone: '0900000000',
  })
  const assign = (id) => req('/ops/' + id, { status: 'confirmed', techId: 0, spaId: 0 })
  const past = async (id) => {
    const k = 'bookings/' + id
    await store.commit([
      [k, { ...(await store.get(k)), start_at: Date.now() - 4000000, end_at: Date.now() - 1000 }],
    ])
  }
  return { req, store, c, guest, other, booking, assign, past, days, user }
}
test('Google login still requires verified account, tiers count paid services and referral credited once', async (t) => {
  const { req, other, booking, assign, past, user } = await setup(t)
  await req('/membership', undefined, 403, await user('unverified', false, 'google.com'))
  await req('/membership', undefined, 401, await user('unknown', true, 'other.com'))
  await req('/membership', { action: 'join' })
  await req('/membership', { action: 'join' }, 200, other)
  const member = (token) => req('/membership', undefined, 200, token)
  await req('/membership', { action: 'refer', code: (await member()).code }, 409)
  const code = (await member(other)).code
  await req('/membership', { action: 'refer', code })
  await req('/membership', { action: 'refer', code }, 409)
  const { id } = await req('/bookings', booking(), 201)
  await assign(id)
  await past(id)
  assert.equal((await member(other)).invited, 0)
  const pay = { amount: 500000, holder: 'platform', tip: 50000 }
  await req('/ops/' + id + '/collect', pay)
  await req('/ops/' + id + '/collect', pay, 409)
  assert.equal((await member(other)).invited, 1)
  assert.equal((await member()).paid, 500000)
  assert.deepEqual(
    [0, 2, 5, 10, 20].map((n) => membership(n * 1e6).tier),
    ['Đồng', 'Bạc', 'Vàng', 'Kim cương', 'VIP'],
  )
})
test('atomic weekly appointments reject conflicts, reject extras, and support individual cancellation', async (t) => {
  const { req, store, booking } = await setup(t)
  const b = { ...booking(), weeks: 8 }
  await req('/bookings', { ...b, extras: [{ service: 1, duration: 60 }] }, 400)
  const r = await req('/bookings', b, 201)
  assert.equal(r.series.length, 8)
  assert.equal((await req('/bookings', b, 201)).series.length, 8)
  const rows = await store.query('bookings')
  assert.equal(rows.length, 8)
  await req('/bookings/' + rows[0].id + '/extra', {}, 409)
  await req('/bookings/' + rows[0].id + '/cancel', {})
  await req('/bookings', { ...booking(), weeks: 2 }, 409)
  assert.equal((await store.query('bookings')).length, 8)
})
test('sequential services reprice server-side, revalidate schedule and block extending into another booking', async (t) => {
  const { req, booking, c, store, assign, other } = await setup(t)
  const b = booking(),
    line = { service: 1, duration: c.services[1].minutes[0] },
    amt = c.services[1].spa[0]
  const v = { ...b, extras: [line] }
  await req('/bookings', v, 409)
  const quote = await req('/quote', v)
  assert.equal(quote.total, 500000 + amt)
  const { id } = await req('/bookings', { ...v, price: quote.total }, 201)
  await assign(id)
  const row = await store.get('bookings/' + id)
  assert.equal(row.duration, 60 + line.duration)
  const add = {
    previous: quote.total,
    line: { service: 2, duration: 60 },
    amount: c.services[2].spa[0],
  }
  await req('/bookings/' + id + '/extra', add, 409, other)
  await req('/bookings/' + id + '/extra', add)
  assert.equal((await store.get('bookings/' + id)).price, quote.total + add.amount)
  await req('/bookings/' + id + '/extra', add, 409)
  await req('/bookings', { ...booking(), hour: '12:00' }, 409, other)
})
for (const kind of ['month', 'visits', 'gift'])
  test(
    kind + ' pass · issue once, release, consume, prevent double spend and refund',
    async (t) => {
      const { req, booking, assign, other, store, past } = await setup(t)
      const admin = (body, status = 200) => req('/ops/club', body, status)
      await req('/ops/club', undefined, 403, other)
      await req('/membership', { action: 'join' })
      const member = await req('/membership')
      await admin({
        action: 'plan',
        kind,
        name: 'Gói thử',
        price: 900000,
        credit: kind === 'gift' ? 900000 : 450000,
        units: 2,
        days: 90,
        service: 0,
        duration: 60,
      })
      const plan = (await admin()).plans[0].id
      const issue = {
        action: 'issue',
        code: member.code,
        plan,
        reference: 'REF0001',
        received: 900000,
      }
      await admin(issue)
      await admin(issue, 409)
      const w = (await req('/membership')).passes[0]
      assert.equal((await req('/membership', undefined, 200, other)).passes.length, 0)
      let { id } = await req('/bookings', booking(), 201)
      await assign(id)
      const apply = () => ({ action: 'apply', booking: id, pass: w.id })
      await req('/membership', apply())
      await req('/bookings/' + id + '/cancel', {})
      assert.equal((await store.get('passes/' + w.id)).hold, null)
      id = (await req('/bookings', booking(), 201)).id
      await assign(id)
      await req('/membership', apply())
      await past(id)
      const payment = { holder: 'platform', tip: 0, amount: 500000 }
      await req('/ops/' + id + '/collect', payment, 409)
      await req('/ops/' + id + '/collect', {
        ...payment,
        prepaid: kind === 'gift' ? 500000 : 450000,
      })
      assert.equal(
        (await store.get('receipts/' + id)).prepaidCost,
        kind === 'gift' ? 500000 : 450000,
      )
      const balance = kind === 'gift' ? 400000 : 1
      assert.equal((await store.get('passes/' + w.id)).balance, balance)
      const refund = { action: 'refund', balance, id: w.id, amount: 400000, confirm: true }
      await admin(refund)
      await admin(refund, 409)
      assert.equal((await store.get('passes/' + w.id)).balance, 0)
    },
  )
test('opt-in assignment and therapist progression are separate from commission', async (t) => {
  const { req, booking, store, c } = await setup(t)
  assert.equal((await req('/ops/club')).cfg.enabled, false)
  await req('/ops/club', { action: 'dispatch', enabled: true })
  const b = await req('/bookings', booking(), 201)
  assert.equal(b.status, 'confirmed')
  assert.equal((await store.get('bookings/' + b.id)).detail.techShare, 70)
  const orders = Array.from({ length: 16 }, () => ({
    paidAt: 1,
    detail: { techId: 0 },
    status: 'confirmed',
  }))
  const stats = performance(
    c,
    orders,
    orders.map(() => ({ tech_id: 0, stars: 5 })),
    2,
  )
  assert.equal(stats[0].level, 2)
  assert.equal(
    prioritize(
      [
        { km: 20, techId: 1 },
        { km: 1, techId: 0 },
      ],
      stats,
    )[0].techId,
    0,
  )
  await req('/ops/club', { action: 'level', level: 3, tech: 0 }, 409)
})
test('calendar months clamp to Vietnam end of month and recovery inventory hides data', () => {
  assert.equal(nextMonth(Date.parse('2028-01-31T02:00:00Z')), Date.parse('2028-02-29T02:00:00Z'))
  assert.deepEqual(
    manifest([
      ['system/guard', {}],
      ['members/private', { id: 'private' }],
    ]),
    { documents: 2, collections: { system: 1, members: 1 } },
  )
})

test('prepaid value follows selling price, not face value, and a held pass cannot be reused', async (t) => {
  const { req, booking, assign, store, past } = await setup(t)
  await req('/membership', { action: 'join' })
  const { code } = await req('/membership')
  await req('/ops/club', {
    action: 'plan',
    kind: 'gift',
    name: 'Quà thử',
    credit: 1000000,
    price: 800000,
    days: 0,
  })
  const plan = (await req('/ops/club')).plans[0].id
  await req('/ops/club', { action: 'issue', code, plan, received: 800000, reference: 'SAMPLE-001' })
  const pass = (await req('/membership')).passes[0].id
  const a = await req('/bookings', booking(), 201)
  const b = await req('/bookings', { ...booking(), hour: '14:00' }, 201)
  await assign(a.id)
  await assign(b.id)
  const apply = (booking) => ({ action: 'apply', booking, pass })
  await req('/membership', apply(a.id))
  await req('/membership', apply(b.id), 409)
  await req(
    '/ops/club',
    { action: 'refund', id: pass, balance: 1000000, confirm: true, amount: 800000 },
    409,
  )
  await past(a.id)
  await req('/ops/' + a.id + '/collect', {
    holder: 'platform',
    tip: 0,
    amount: 500000,
    prepaid: 500000,
  })
  const receipt = await store.get('receipts/' + a.id)
  assert.equal(receipt.prepaidCost, 400000)
  const pnl = await req('/ops/costs?month=' + receipt.day.slice(0, 7))
  assert.equal(pnl.revenue, receipt.platform - 100000)
  await req('/membership', apply(b.id))
})
test('level recommendation requires owner approval and keeps the rate', async (t) => {
  const { req, store } = await setup(t)
  const now = Date.now()
  await store.commit(
    Array.from({ length: 15 }, (_, i) => [
      [
        'bookings/test' + i,
        { paidAt: now, end_at: now, status: 'confirmed', detail: { techId: 0 } },
      ],
      ['receipts/test' + i, { paid_at: now, tech_id: 0, stars: 5 }],
    ]).flat(),
  )
  const report = await req('/ops/club')
  assert.equal(report.team[0].level, 2)
  assert.equal(report.cfg.levels[0], undefined)
  await req('/ops/club', { action: 'level', tech: 0, level: 2 })
  assert.equal((await req('/ops/club')).cfg.levels[0], 2)
  assert.equal((await req('/ops/config')).staff[0].share, 70)
})

test('appearance-only Firebase save preserves business data and blocks stale or unauthorized changes',async t=>{
 const {req,c,guest}=await setup(t)
 const patch={appearanceOnly:true,version:c.version,brand:'TN Spa',theme:{...c.theme,headline:'Hãy để chúng tôi',emphasis:'chăm sóc bạn!',intro:'Nội dung mới',note:'Tin mới',primary:'#992233',background:'#101820',focus:0,benefits:false},services:[],staff:[],spas:[],share:99}
 await req('/ops/config',patch,403,guest)
 await req('/ops/config',{...patch,theme:{...patch.theme,primary:'invalid'}},400)
 const result=await req('/ops/config',patch)
 for(const key of ['services','staff','spas','share','areas'])assert.deepEqual(result[key],c[key])
 const live=await req('/catalog',undefined,200,guest)
 assert.deepEqual(live.theme,patch.theme)
 assert.equal(live.brand,patch.brand)
 assert.equal(live.version,c.version+1)
 await req('/ops/config',patch,409)
})

test('3A owner can restore only retained branding and cannot inject history',async t=>{
 const {req,c,guest}=await setup(t)
 const changed=await req('/ops/config',{version:c.version,appearanceOnly:true,brand:c.brand,theme:{...c.theme,ctaTitle:'Đặt hôm nay',spaVisible:false},appearanceHistory:[{version:-1}]})
 assert.equal(changed.appearanceHistory[0].version,c.version)
 const live=await req('/catalog',undefined,200,guest)
 assert.equal(live.theme.spaVisible,false)
 assert.equal(live.appearanceHistory,undefined)
 await req('/ops/config',{version:changed.version,appearanceOnly:true,restoreVersion:-1},409)
 const restored=await req('/ops/config',{version:changed.version,appearanceOnly:true,restoreVersion:c.version})
 assert.deepEqual(restored.theme,c.theme)
 assert.deepEqual(restored.staff,c.staff)
})
test('3A daily close is owner-only and rejects stale or duplicate submissions',async t=>{
 const {req,guest,store}=await setup(t)
 const day=dateOptions(Date.now())[0],path='/ops/daily?day='+day
 await req(path,undefined,403,guest)
 const before=await req(path)
 const body={hash:before.hash,revision:0}
 await store.begin()
 await store.save(['receipts/test',{booking:'test',day,paid_at:Date.now(),holder:'platform',centralized:true,amount:120,tech_amount:80,tip:10,platform:20,spa_amount:30,settled_at:null,due:1}])
 await req(path,body,409)
 const fresh=await req(path)
 assert.equal(fresh.summary.cash,130)
 assert.equal(fresh.debts.reduce((s,x)=>s+x.due,0),110)
 body.hash=fresh.hash
 assert.equal((await req(path,body)).closed.revision,1)
 await req(path,body,409)
 assert.equal((await req(path)).closed.hash,fresh.hash)
})

test('service translations, steps, photos and prices survive Firebase saves, check roles and stale writes',async t=>{
 const {req,c,guest}=await setup(t)
 const row=c.services[0], id=row.id
 const image='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII='
 Object.assign(row,{gallery:[image,image,image],steps:[{vi:'Bước đầu',en:'Step one',ko:'시작','zh-CN':'开始'}],notes:'Lưu ý riêng',benefits:'Thư giãn',audience:'Khách mới',details:{en:{name:'First visit',notes:'Check first'}}})
 await req('/ops/config',c,403,guest)
 const saved=await req('/ops/config',c)
 await req('/ops/config',c,409)
 const live=await req('/catalog',undefined,200,guest)
 assert.equal(live.services[id].gallery.length,3)
 assert.equal(JSON.stringify(live.services[id]).includes('base64'),false)
 for(const k of ['steps','notes','benefits','audience','details','minutes','spa','home'])assert.deepEqual(live.services[id][k],row[k])
 for(const bad of [{steps:[{vi:' '}]},{steps:[{vi:'Test',en:123}]},{gallery:['https://invalid.example']},{gallery:Array(7).fill(image)},{details:{en:{notes:'x'.repeat(601)}}}]){
  const broken=structuredClone(saved)
  Object.assign(broken.services[0],bad)
  await req('/ops/config',broken,400)
 }
 const old=structuredClone(saved)
 delete old.services[0].steps
 const kept=await req('/ops/config',old)
 assert.deepEqual(kept.services[0].steps,row.steps)
 kept.services[0].steps=[]
 const cleared=await req('/ops/config',kept)
 assert.deepEqual(cleared.services[0].steps,[])
})

test('service-only updates preserve assignments, separate prices and unrelated settings',async t=>{
 const {req,c,guest}=await setup(t)
 const item={...c.services[0],steps:[{vi:'Một',ko:'하나'}],spa:c.services[0].spa.map(x=>x+1000)}
 const patch={version:c.version,serviceOnly:true,item,staff:[],spas:[],brand:'ignored'}
 await req('/ops/config',patch,403,guest)
 await req('/ops/config',{...patch,item:{...item,spa:[]}},400)
 await req('/ops/config',{...patch,item:{...item,name:c.services[1].name}},400)
 const saved=await req('/ops/config',patch)
 assert.deepEqual(saved.services[0],item)
 assert.deepEqual(saved.services.slice(1),c.services.slice(1))
 for(const key of ['staff','spas','areas','theme','brand','share'])assert.deepEqual(saved[key],c[key])
 await req('/ops/config',patch,409)
})
